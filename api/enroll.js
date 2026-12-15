'use strict';

/**
 * POST /api/enroll
 *
 * Receives an enrollment from the page, then:
 *   1. emails the school inbox (SCHOOL_EMAIL, defaults to the CSDA address)
 *   2. emails the parent a confirmation with their reference and schedule
 *
 * Returns { ok, reference, emailSent } so the page can tell the family the
 * truth about whether the confirmation actually went out.
 */

const { isValidEmail, clean, getConfig, sendMail, deliverabilityReport } = require('../lib/email');
const { schoolNotification, studentConfirmation } = require('../lib/templates');
const Quote = require('../lib/quote');

const AGE_BRACKETS = ['Juniors (8–11 yrs old)', 'Teens (12 and up)'];
const VALID_GRADES = ['Grade 4', 'Grade 5', 'Grade 6', 'Grade 7', 'Grade 8', 'Grade 9', 'Grade 10'];
const VALID_PLANS = Quote.PLANS.map((p) => p.id);
const VALID_PAYMENTS = Quote.PAYMENT_PLANS.map((p) => p.id);

/** Cheap in-memory throttle. Per warm instance only — a speed bump, not a wall. */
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
  // Vercel parses JSON bodies automatically.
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

function nowManila() {
  return new Date().toLocaleString('en-PH', {
    timeZone: 'Asia/Manila',
    dateStyle: 'medium',
    timeStyle: 'short'
  });
}

/**
 * Forward the enrollment to The Terminal — POST TERMINAL_CATCH_URL
 * (fallback: the shared catcher) with TERMINAL_INGEST_KEY in BOTH the
 * `x-terminal-key` header and an `Authorization: Bearer` token, so
 * whichever one `/api/catch` checks succeeds (see
 * The-Terminal/app/api/catch/route.ts).
 *
 * Columns verified against The-Terminal first — README ("id, app_id,
 * is_read, status, created_at, registrar_notes … raw_payload plus any
 * submission-specific fields"), app/page.tsx (rows filter on `app_id`,
 * the drawer renders `raw_payload`) and the catch route (reads
 * `payload.email` for its auto-reply) — so the flat keys are only:
 * `app_id`, `full_name`, `email`, `phone`, `message`. Everything else
 * — every submitted form field, submission_type, and the registration
 * extras (BCR reference, server-computed quote, submittedAt) — rides
 * inside the `raw_payload` JSONB, which accepts any shape and therefore
 * cannot 400 the insert on an unknown column.
 *
 * Runs right after the emails are out, awaited with a short timeout so the
 * forward (and its logs) complete before the response returns — Vercel can
 * freeze a function the moment the response is sent. Any failure — a
 * non-2xx status with its `res.text()`, or a network error — is logged to
 * console.error for the Runtime Logs and then swallowed: the family's
 * confirmation must never depend on the registrar's workspace being
 * reachable.
 */
async function forwardToTerminal(formFields, registration) {
  const url = process.env.TERMINAL_CATCH_URL || 'https://theterminal-lake.vercel.app/api/catch';
  const key = process.env.TERMINAL_INGEST_KEY || '';
  const student = clean(formFields.studentName, 100) || 'student';

  const submission = {
    app_id: 'saturdaycreators',
    full_name: clean(formFields.parentName, 100),
    email: clean(formFields.parentEmail, 254),
    phone: clean(formFields.parentPhone, 30),
    message: formFields.notes
      ? `Enrollment request — ${student} · ${clean(formFields.notes, 400)}`
      : `Enrollment request — ${student}`,
    raw_payload: {
      ...formFields,
      app_source: 'saturdaycreators',
      submission_type: 'enrollment',
      reference: registration.reference,
      quote: registration.quote,
      submittedAt: registration.submittedAt
    }
  };

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-terminal-key': key,
        Authorization: `Bearer ${key}`
      },
      body: JSON.stringify(submission),
      signal: controller.signal
    });

    if (!response.ok) {
      const text = await response.text().catch(() => '');
      console.error('[enroll] terminal forward failed', {
        reference: registration.reference,
        status: response.status,
        text: text.slice(0, 2000)
      });
      return;
    }

    console.log('[enroll] terminal forward ok', {
      reference: registration.reference,
      status: response.status
    });
  } catch (error) {
    console.error('[enroll] terminal forward error', {
      reference: registration.reference,
      error: (error && error.message) || String(error)
    });
  } finally {
    clearTimeout(timer);
  }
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

  // ── Validate ──────────────────────────────────────────────────────────
  const studentName = clean(body.studentName, 100);
  const ageBracket = clean(body.ageBracket, 40);
  const age = clean(body.age, 3);
  const grade = clean(body.grade, 20);
  const parentName = clean(body.parentName, 100);
  const parentPhone = clean(body.parentPhone, 30);
  const parentEmail = clean(body.parentEmail, 254);
  const studentEmail = clean(body.studentEmail, 254);
  const notes = clean(body.notes, 800);
  const siblingName = clean(body.siblingName, 100);
  const siblingGrade = clean(body.siblingGrade, 20);
  const legacy = body.legacy === true;

  const planId = VALID_PLANS.includes(String(body.planId)) ? String(body.planId) : 'single';
  const paymentPlanId = VALID_PAYMENTS.includes(String(body.paymentPlanId))
    ? String(body.paymentPlanId)
    : 'full';
  const siblings = Math.max(0, Math.min(3, Number(body.siblings) || 0));
  const testDrive = body.testDrive === true;

  /* The quote is rebuilt on the server from the submitted choices, so the
     price in the email cannot be forged by editing the page. The figure the
     page displayed is carried along only to flag a mismatch for the school. */
  const quote = Quote.buildQuote({ planId, paymentPlanId, siblings, testDrive });
  const quotedOnPage =
    Number.isFinite(Number(body.total)) && Number(body.total) > 0 ? Math.round(Number(body.total)) : null;

  const errors = {};

  if (studentName.length < 2) errors.studentName = 'Please enter the student’s full name.';
  if (!AGE_BRACKETS.includes(ageBracket)) {
    errors.ageBracket = 'Please choose Juniors (8–11) or Teens (12 and up).';
  }
  if (!VALID_GRADES.includes(grade)) errors.grade = 'Please choose a grade from 4 to 10.';
  if (parentName.length < 2) errors.parentName = 'Please enter the parent or guardian’s name.';
  if (clean(parentPhone, 30).replace(/\D/g, '').length < 7) {
    errors.parentPhone = 'Please enter a mobile number we can call.';
  }
  if (!isValidEmail(parentEmail)) errors.parentEmail = 'Please enter a valid parent email address.';
  if (studentEmail && !isValidEmail(studentEmail)) {
    errors.studentEmail = 'Please enter a valid student email address, or leave it blank.';
  }
  if ((planId === 'legacy2' || planId === 'legacy4') && !legacy) {
    errors.legacy = 'The Legacy Bundle is for families who previously enrolled in CSDA.';
  }

  if (Object.keys(errors).length) {
    res.status(400).json({ ok: false, error: 'Please check the highlighted fields.', fields: errors });
    return;
  }

  // Honeypot: a hidden field humans never fill in.
  if (clean(body.website, 100)) {
    res.status(200).json({ ok: true, reference: Quote.reference('BCR'), emailSent: false });
    return;
  }

  const registration = {
    reference: Quote.reference('BCR'),
    studentName,
    ageBracket,
    age,
    grade,
    parentName,
    parentPhone,
    parentEmail,
    studentEmail,
    notes,
    siblingName,
    siblingGrade,
    legacy,
    quote,
    planId,
    paymentPlanId,
    quotedOnPage,
    mismatch: quotedOnPage !== null && quotedOnPage !== quote.total,
    submittedAt: nowManila()
  };

  console.log('[enroll] received', {
    reference: registration.reference,
    plan: planId,
    payment: paymentPlanId,
    testDrive,
    total: quote.total,
    mismatch: registration.mismatch
  });

  // ── Send both emails ──────────────────────────────────────────────────
  const schoolMessage = schoolNotification(registration);
  const studentMessage = studentConfirmation(registration);

  const schoolTo = schoolMessage.to === 'school' ? config.schoolEmail : schoolMessage.to;

  /* When both Resend and Gmail are configured but no domain is verified,
     Resend can only reach the school's own address. Alert the school through
     Resend (most reliable) and reach the family through Gmail. */
  const studentChannel = config.split ? 'smtp' : undefined;

  /* Say once, in the log, what will decide whether this mail is trusted. */
  deliverabilityReport(config);

  /* Both go out together, in one round trip. The family gets the confirmation
     and the registrar gets the internal copy at the same moment — nobody is
     waiting on the other.

     They stay two messages on purpose. The registrar's copy carries the notes
     the parent typed for staff, and a "call the parent" button; the family's
     does not. Putting both addresses on one message would hand each party the
     other's address and show the parent the staff note about their own child.
     `ADMIN_EMAILS` adds a second watcher to the school copy as a cc. */
  const [schoolResult, studentResult] = await Promise.all([
    sendMail({
      ...schoolMessage,
      to: schoolTo,
      cc: config.adminEmails.length ? config.adminEmails.join(',') : undefined,
      reason: 'school-notification'
    }),
    sendMail({ ...studentMessage, reason: 'student-confirmation', channel: studentChannel })
  ]);

  /* A second watcher who is not copied is a silent failure: the school thinks
     two people saw the enrollment and only one did. */
  if (config.adminEmails.length && !schoolResult.ok) {
    console.warn('[enroll] admin copy failed', {
      reference: registration.reference,
      admins: config.adminEmails,
      error: schoolResult.error
    });
  }

  console.log('[enroll] done', {
    reference: registration.reference,
    schoolOk: schoolResult.ok,
    studentOk: studentResult.ok,
    schoolChannel: config.provider,
    studentChannel: studentChannel || config.provider,
    adminsCopied: config.adminEmails.length,
    dryRun: config.dryRun
  });

  /* The registrar's workspace gets the same enrollment as JSON — alongside
     the emails, right after the enrollment is processed, and never able to
     break the flow above. `body` is the raw form submission, verbatim. */
  await forwardToTerminal(body, registration);

  /* The family's copy is what the browser's wording is about, so the browser
     tells the truth about that one. Judging it by the school's copy was wrong:
     when only the registrar copy failed, the parent who had already received
     their confirmation was told "the email confirmation may follow separately"
     and offered a "send the details yourself" link — telling them to re-send
     something they were holding. */
  if (!studentResult.ok) {
    console.warn('[enroll] student confirmation failed — reference issued anyway', {
      reference: registration.reference,
      to: parentEmail,
      schoolOk: schoolResult.ok,
      error: studentResult.error
    });

    res.status(200).json({
      ok: true,
      reference: registration.reference,
      emailSent: false,
      queued: true,
      total: quote.total,
      message: 'Enrollment received.'
    });
    return;
  }

  /* If the registrar's copy failed the enrollment is still recorded, and the
     operator needs to know loudly — but the family is unaffected and must not
     be told otherwise. */
  if (!schoolResult.ok) {
    console.warn('[enroll] registrar copy failed — enrollment accepted, family unaffected', {
      reference: registration.reference,
      provider: config.provider,
      configured:
        config.provider === 'resend'
          ? Boolean(config.resendKey) && !config.dryRun
          : Boolean(process.env.SMTP_USER && process.env.SMTP_PASS) && !config.dryRun,
      error: schoolResult.error
    });

    /* Still a 200 with the confirmation reported sent: it was. */
  }

  res.status(200).json({
    ok: true,
    reference: registration.reference,
    emailSent: true,
    total: quote.total,
    message: `Confirmation sent to ${parentEmail}.`
  });
};
