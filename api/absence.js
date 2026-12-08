'use strict';

/**
 * POST /api/absence
 *
 * An absence slip. A parent tells us the student, the date and the reason; the
 * school gets it by email. Nothing is stored server-side — same contract as
 * /api/enroll and /api/pool.
 *
 * Body: { studentName, absenceDate, reason, reference, studentEmail?, website? }
 *
 * Two emails go out when a student email is given: the school's copy and a
 * copy to the family, so the parent has a record that the slip was sent.
 *
 * ── Why the reference is required ────────────────────────────────────────
 * An absence slip is for enrolled families, not for anyone who wanders onto
 * the page. The reference is the enrollment number from the confirmation
 * email (BCR-…), and it is now compulsory.
 *
 * What that buys, stated exactly: it proves the sender holds a
 * well-formed enrollment reference. It does NOT prove the reference was
 * issued by us, because nothing is stored server-side — there is no list to
 * look it up in. Verification of the number itself stays where it is for
 * every other part of this app: the registrar reads the slip, sees the
 * reference, and checks it against their own records.
 */

const { isValidEmail, clean, getConfig, sendMail, PROGRAM } = require('../lib/email');
const { absenceSlip } = require('../lib/templates');

const hits = new Map();
const WINDOW_MS = 60 * 1000;
const MAX_PER_WINDOW = 5;

function rateLimited(ip) {
  const now = Date.now();
  const entry = hits.get(ip);
  if (!entry || now - entry.start > WINDOW_MS) {
    hits.set(ip, { start: now, count: 1 });
    return false;
  }
  entry.count += 1;
  return entry.count > MAX_PER_WINDOW;
}

function applyCors(req, res, config) {
  const origin = req.headers.origin || '';
  const allowAll = !config.allowedOrigin;
  const permitted = allowAll || origin === config.allowedOrigin;

  if (permitted) {
    res.setHeader('Access-Control-Allow-Origin', allowAll ? '*' : origin);
    res.setHeader('Vary', 'Origin');
  }
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  return permitted;
}

function readBody(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  if (typeof req.body === 'string' && req.body.length) {
    try {
      return JSON.parse(req.body);
    } catch (error) {
      return {};
    }
  }
  return {};
}

/* Enrollment references come from Quote.reference('BCR'): BCR- plus five
   base36 characters of timestamp, a dash, then four of randomness. Case is
   normalised because a parent retyping from an email will not preserve it. */
const ENROLLMENT_REF = /^BCR-[A-Z0-9]{4,6}-[A-Z0-9]{4,6}$/;

function normaliseReference(raw) {
  return String(raw || '').trim().toUpperCase().replace(/\s+/g, '');
}

function nowManila() {
  return new Date().toLocaleString('en-PH', {
    timeZone: 'Asia/Manila',
    dateStyle: 'medium',
    timeStyle: 'short'
  });
}

/* A class day is a Saturday, so the date must be one. Checked against the
   real calendar so a parent cannot slip a Tuesday or a skipped week. */
function isClassDay(dateISO) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateISO)) return false;
  const d = new Date(dateISO + 'T00:00:00Z');
  if (Number.isNaN(d.getTime())) return false;
  if (d.getUTCDay() !== 6) return false;
  return PROGRAM.terms.some((term) => {
    const { calendar } = require('../lib/quote');
    return calendar(term.n).dates.includes(dateISO);
  });
}

function describeClassDay(dateISO) {
  const { calendar } = require('../lib/quote');
  for (const term of PROGRAM.terms) {
    const cal = calendar(term.n);
    if (cal.dates.includes(dateISO)) {
      /* No date here: the family email already opens with the date, and the
         registrar's copy has its own Date row. Repeating it reads like a bug. */
      return `Term ${term.n} · ${term.title}`;
    }
  }
  return null;
}

module.exports = async function handler(req, res) {
  const config = getConfig();

  if (!applyCors(req, res, config)) {
    res.status(403).json({ ok: false, error: 'Origin not allowed' });
    return;
  }

  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST, OPTIONS');
    res.status(405).json({ ok: false, error: 'Method not allowed' });
    return;
  }

  const ip =
    (req.headers['x-forwarded-for'] || '').split(',')[0].trim() ||
    (req.socket && req.socket.remoteAddress) ||
    'unknown';

  if (rateLimited(ip)) {
    res.status(429).json({ ok: false, error: 'Too many requests. Please wait a minute and try again.' });
    return;
  }

  const body = readBody(req);

  const studentName = clean(body.studentName, 100);
  const absenceDate = clean(body.absenceDate, 10);
  const reason = clean(body.reason, 600);
  const studentEmail = clean(body.studentEmail, 254);
  const reference = clean(body.reference, 40);

  const errors = {};

  const enrollmentRef = normaliseReference(reference);

  if (studentName.length < 2) errors.studentName = "Enter the student's full name.";
  if (!enrollmentRef) {
    errors.reference =
      'Enter the enrollment reference from your confirmation email — it starts BCR-.';
  } else if (!ENROLLMENT_REF.test(enrollmentRef)) {
    errors.reference =
      'That does not look like an enrollment reference. It looks like BCR-XXXXX-XXXX.';
  }
  if (!isClassDay(absenceDate)) {
    errors.absenceDate = 'Choose a scheduled class date — classes run on Saturdays.';
  }
  if (reason.length < 4) errors.reason = 'Give a short reason, even one word.';
  if (studentEmail && !isValidEmail(studentEmail)) {
    errors.studentEmail = 'Enter a valid email, or leave it blank.';
  }

  if (Object.keys(errors).length) {
    res.status(400).json({ ok: false, error: 'Please check the highlighted fields.', fields: errors });
    return;
  }

  // Honeypot: answer as if it worked, and say nothing.
  if (clean(body.website, 100)) {
    res.status(200).json({ ok: true, emailSent: false, reference: null });
    return;
  }

  const entry = {
    studentName,
    absenceDate,
    reason,
    studentEmail,
    reference: enrollmentRef,
    classOf: describeClassDay(absenceDate),
    submittedAt: nowManila()
  };

  const message = absenceSlip(entry);

  /* The school always hears. The family hears only if we have an address. */
  const schoolResult = await sendMail({
    ...message.school,
    to: config.schoolEmail,
    replyTo: entry.studentEmail || config.schoolEmail,
    reason: 'absence'
  });

  let familyResult = { ok: false, skipped: true };
  if (entry.studentEmail) {
    familyResult = await sendMail({
      ...message.family,
      to: entry.studentEmail,
      replyTo: PROGRAM.school.email,
      reason: 'absence-copy'
    });
  }

  console.log('[absence] done', {
    date: absenceDate,
    school: schoolResult.ok,
    family: familyResult.ok,
    dryRun: config.dryRun
  });

  res.status(200).json({
    ok: true,
    emailSent: schoolResult.ok,
    reference: message.reference,
    message: `Absence noted for ${studentName} on ${entry.absenceDate}.`
  });
};
