'use strict';

/**
 * POST /api/pool
 *
 * "Add to the pool" for a term that has not opened yet. The visitor leaves the
 * student's name plus the parent's number and email; a registrar calls when
 * the term opens. Emails the school inbox — nothing is stored server-side.
 *
 * Body: { term, studentName, parentPhone, parentEmail, studentEmail?, website? }
 */

let moduleLoadError = null;
let emailLib = null;
let templatesLib = null;
let Phase = null;
try {
  emailLib = require('../lib/email');
} catch (err) {
  moduleLoadError = '../lib/email';
}
try {
  templatesLib = require('../lib/templates');
} catch (err) {
  moduleLoadError = moduleLoadError || '../lib/templates';
}
try {
  Phase = require('../lib/phase.js');
} catch (err) {
  moduleLoadError = moduleLoadError || '../lib/phase.js';
}
const { isValidEmail, clean, getConfig, sendMail, PROGRAM } = emailLib || {};
const { poolNotification, poolConfirmation } = templatesLib || {};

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
  const permitted = !origin || origin === allowedOrigin;

  if (origin && origin === allowedOrigin) {
    res.setHeader('Access-Control-Allow-Origin', origin);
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

function nowManila() {
  return new Date().toLocaleString('en-PH', {
    timeZone: 'Asia/Manila',
    dateStyle: 'medium',
    timeStyle: 'short'
  });
}

async function handlePool(req, res) {
  if (moduleLoadError) {
    res.status(502).json({
      ok: false,
      error: `Could not complete submission (ERR_MODULE_LOAD: ${moduleLoadError})`,
      code: 'ERR_MODULE_LOAD',
      module: moduleLoadError
    });
    return;
  }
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
  const parentPhone = clean(body.parentPhone, 30);
  const parentEmail = clean(body.parentEmail, 254);
  const studentEmail = clean(body.studentEmail, 254);
  const termNo = Number(body.term) || 0;

  /* Only a term that exists, and only one that cannot be enrolled in yet —
     the pool is for the future, not a second way into a term already taking
     enrollments. `Phase` decides that from the calendar. */
  const term = PROGRAM.terms.find((t) => t.n === termNo);

  if (!term) {
    res.status(400).json({ ok: false, error: 'Please choose a term.', fields: { term: true } });
    return;
  }

  const phase = Phase.of(term);

  if (phase.enrollable) {
    res.status(400).json({
      ok: false,
      error: `Term ${term.n} is open for enrollment — please use the enrollment form.`,
      fields: { term: true }
    });
    return;
  }

  const errors = {};
  if (studentName.length < 2) errors.studentName = "Enter the student's full name.";
  if (parentPhone.replace(/\D/g, '').length < 7) {
    errors.parentPhone = 'Enter a number a registrar can call.';
  }
  if (!isValidEmail(parentEmail)) errors.parentEmail = 'Enter a valid parent email.';
  if (studentEmail && !isValidEmail(studentEmail)) {
    errors.studentEmail = 'Enter a valid student email, or leave it blank.';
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
    term,
    studentName,
    parentPhone,
    parentEmail,
    studentEmail,
    submittedAt: nowManila()
  };

  /* Two messages, one round trip — the same shape enrollment uses. The
     registrar's copy carries the phone number to call and the "call them"
     button; the parent's copy is the acknowledgement they never used to
     get, and it carries the reference they will quote back to us.

     They stay separate on purpose: putting both addresses on one message
     would hand each party the other's address, and the school copy contains
     the internal prompt to make the call. */
  let message;
  let schoolResult;
  let parentResult;

  try {
    message = poolNotification(entry);
    const confirmation = poolConfirmation(entry);
    const to = message.to === 'school' ? config.schoolEmail : message.to;

    [schoolResult, parentResult] = await Promise.all([
      sendMail({ ...message, to, reason: 'pool' }),
      sendMail({ ...confirmation, reason: 'pool-confirmation' })
    ]);
  } catch (err) {
    const msg = err && err.message ? err.message : 'mail phase failed';
    console.error('[pool] mail phase failed', { term: term.n, error: msg });
    schoolResult = { ok: false, error: msg };
    parentResult = { ok: false, error: msg };
    message = { reference: null };
  }

  /* The browser's wording is about the parent's copy, so `emailSent` judges
     that one — a registrar-copy failure must not tell the parent their
     acknowledgement failed when it arrived. */
  if (!parentResult.ok) {
    console.warn('[pool] parent acknowledgement failed — entry accepted anyway', {
      term: term.n,
      to: entry.parentEmail,
      schoolOk: schoolResult.ok,
      error: parentResult.error
    });
  }
  if (!schoolResult.ok) {
    console.warn('[pool] registrar copy failed — entry accepted, parent unaffected', {
      term: term.n,
      error: schoolResult.error
    });
  }

  console.log('[pool] done', {
    term: term.n,
    schoolOk: schoolResult.ok,
    parentOk: parentResult.ok,
    dryRun: config.dryRun
  });

  res.status(200).json({
    ok: true,
    emailSent: parentResult.ok,
    reference: message.reference,
    message: `You are in the pool for Term ${term.n}.`
  });
}

module.exports = async function handler(req, res) {
  try {
    await handlePool(req, res);
  } catch (err) {
    console.error('[pool] unhandled error', {
      error: err && err.message ? err.message : String(err)
    });
    if (!res.headersSent && !res.writableEnded) {
      res.status(502).json({
        ok: false,
        error: 'Could not complete submission (ERR_POOL_FAILED)',
        code: 'ERR_POOL_FAILED'
      });
    }
  }
};
