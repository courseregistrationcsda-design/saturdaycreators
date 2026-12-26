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

const AGE_BRACKETS = ['Juniors (8–11 yrs old)', 'Teens (12 and up)'];
const VALID_GRADES = ['Grade 4', 'Grade 5', 'Grade 6', 'Grade 7', 'Grade 8', 'Grade 9', 'Grade 10'];

let cachedDeps = null;

function moduleLoadError(modulePath) {
  const err = new Error('ERR_MODULE_LOAD: ' + modulePath);
  err.moduleLoad = modulePath;
  return err;
}

function loadDeps() {
  if (cachedDeps) return cachedDeps;
  let email;
  let templates;
  let Quote;
  let program;
  try {
    email = require('../lib/email');
  } catch (err) {
    throw moduleLoadError('../lib/email');
  }
  try {
    templates = require('../lib/templates');
  } catch (err) {
    throw moduleLoadError('../lib/templates');
  }
  try {
    Quote = require('../lib/quote');
  } catch (err) {
    throw moduleLoadError('../lib/quote');
  }
  try {
    program = require('../data/program');
  } catch (err) {
    throw moduleLoadError('../data/program');
  }
  cachedDeps = { email, templates, Quote, program };
  return cachedDeps;
}

/* The registrar inbox this workflow replies to and authenticates with —
   the receipt's Reply-To, the mailto: button and The Terminal's
   `source_email` are all this one address, so replies thread with the row. */
const REGISTRAR_INBOX = 'courseregistration.csda@gmail.com';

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
  const allowedOrigin = config.allowedOrigin || 'https://saturdaycreators.vercel.app';
  const vercelUrl = process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : '';
  const previewOrigin =
    ((process.env.VERCEL_ENV === 'preview' || vercelUrl !== '') &&
      /^https:\/\/saturdaycreators-[a-z0-9-]+\.vercel\.app$/.test(origin)) ||
    (vercelUrl !== '' && origin === vercelUrl);
  const permitted = !origin || origin === allowedOrigin || previewOrigin;

  if (origin && permitted) {
    res.setHeader('Access-Control-Allow-Origin', origin);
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

async function handleEnroll(req, res) {
  const deps = loadDeps();
  const { isValidEmail, clean, getConfig, sendMail, deliverabilityReport } = deps.email;
  const { schoolNotification, studentConfirmation } = deps.templates;
  const Quote = deps.Quote;
  const PROGRAM = deps.program;
  const VALID_PLANS = Quote.PLANS.map((p) => p.id);
  const VALID_PAYMENTS = Quote.PAYMENT_PLANS.map((p) => p.id);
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
  let schoolResult;
  let studentResult;
  let schoolMessage;
  let studentMessage;
  let studentChannel;
  let mailCode = '';

  try {
  schoolMessage = schoolNotification(registration);
  studentMessage = studentConfirmation(registration);

  const schoolTo = schoolMessage.to === 'school' ? config.schoolEmail : schoolMessage.to;

  /* When both Resend and Gmail are configured but no domain is verified,
     Resend can only reach the school's own address. Alert the school through
     Resend (most reliable) and reach the family through Gmail. */
  studentChannel = config.split ? 'smtp' : undefined;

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
  [schoolResult, studentResult] = await Promise.all([
    sendMail({
      ...schoolMessage,
      to: schoolTo,
      cc: config.adminEmails.length ? config.adminEmails.join(',') : undefined,
      reason: 'school-notification'
    }),
    sendMail({
      ...studentMessage,
      replyTo: REGISTRAR_INBOX,
      reason: 'student-confirmation',
      channel: studentChannel
    })
  ]);
  } catch (err) {
    const msg = err && err.message ? err.message : 'mail phase failed';
    console.error('[enroll] mail phase failed', { reference: registration.reference, error: msg });
    mailCode = /not configured|smtp|resend|credential|auth/i.test(msg) ? 'ERR_MAIL_CONFIG' : 'ERR_MAIL_SEND';
    schoolResult = { ok: false, error: msg };
    studentResult = { ok: false, error: msg };
    schoolMessage = schoolMessage || {};
    studentMessage = studentMessage || { subject: '', text: '' };
  }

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

  // ── Forward to The Terminal ───────────────────────────────────────────
  /* No secret travels with this request: The Terminal authenticates the
     source via `app_id` + `source_email` (APPROVED_SOURCE_EMAILS). The
     payload mirrors the receipt just emailed to the family — reference_id,
     the exact figures from the server-side quote, and the initial_email
     thread seed (subject, message id, plain-text body) — so the Enrollment
     Report and the live email thread land together. Only production
     deployments forward — the local verification suite must never create
     real Terminal rows. A slow or broken receiver costs at most the 5 s
     abort below and can never delay the confirmation. */
  if (process.env.VERCEL_ENV === 'production') {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    try {
      const terminalRes = await fetch(
        process.env.TERMINAL_CATCH_URL || 'https://theterminal-lake.vercel.app/api/catch',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            app_id: 'saturdaycreators',
            app_source: 'Saturday Creators',
            source_email: REGISTRAR_INBOX,
            submission_type: 'Enrollment',
            reference_id: registration.reference,
            client_name: registration.parentName || registration.studentName,
            client_email: registration.parentEmail,
            client_phone: registration.parentPhone,
            student: registration.studentName,
            parent: registration.parentName,
            email: registration.parentEmail,
            phone: registration.parentPhone,
            program: `${PROGRAM.program.name} — ${PROGRAM.program.edition}`,
            plan: quote.isTestDrive ? 'First-Session Test Drive' : Quote.plan(quote.planId).label,
            mode: PROGRAM.program.mode,
            schedule:
              `${quote.sessions} × ${PROGRAM.program.weekday} ${PROGRAM.program.time}` +
              ` · ${Quote.longDate(quote.calendar.first)} – ${Quote.longDate(quote.calendar.last)}`,
            paymentPlan: quote.paymentPlan.label,
            grossSubtotal: quote.regular,
            discountAmount: quote.saving,
            discountLabel:
              quote.saving > 0
                ? quote.lines
                    .filter((l) => l.saving > 0)
                    .map((l) => l.label.replace(/^Sibling \d+ · /, '').split('·')[0].trim())
                    .join(' + ')
                : '',
            total: quote.total,
            courses: [
              {
                course: `${PROGRAM.program.name} — ${PROGRAM.program.edition}`,
                rate: quote.total
              }
            ],
            paymentSchedule: quote.parts.map((p, i) => ({
              stageNumber: i + 1,
              stage: p.due.label,
              dueDate: p.due.note || (p.due.latest ? `latest ${Quote.shortDate(p.due.latest)}` : ''),
              share: `${p.pct}%`,
              amountDue: p.amount
            })),
            initial_email: {
              direction: 'outbound',
              from: REGISTRAR_INBOX,
              reply_to: REGISTRAR_INBOX,
              to: registration.parentEmail,
              subject: studentMessage.subject,
              message_id: studentResult.messageId || '',
              body_text: studentMessage.text
            }
          }),
          signal: controller.signal
        }
      );

      if (!terminalRes.ok) {
        const errBody = await terminalRes.text();
        console.error('[enroll] terminal forward failed', terminalRes.status, errBody);
      } else {
        console.log('[enroll] forwarded to terminal', registration.reference);
      }
    } catch (err) {
      console.error('[enroll] terminal forward error', err && err.message ? err.message : err);
    } finally {
      clearTimeout(timer);
    }
  }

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
      ...(mailCode ? { code: mailCode } : {}),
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
}

module.exports = async function handler(req, res) {
  try {
    await handleEnroll(req, res);
  } catch (err) {
    console.error('[enroll] unhandled error', {
      error: err && err.message ? err.message : String(err)
    });
    if (!res.headersSent && !res.writableEnded) {
      if (err && err.moduleLoad) {
        res.status(502).json({
          ok: false,
          error: `Could not complete submission (ERR_MODULE_LOAD: ${err.moduleLoad})`,
          code: 'ERR_MODULE_LOAD',
          module: err.moduleLoad
        });
      } else {
        res.status(502).json({
          ok: false,
          error: 'Could not complete submission (ERR_ENROLL_FAILED)',
          code: 'ERR_ENROLL_FAILED'
        });
      }
    }
  }
};
