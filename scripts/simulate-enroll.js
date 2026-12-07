'use strict';

/* ══════════════════════════════════════════════════════════════════════════
   ENROLLMENT SIMULATION — a report, not a test

   Drives the REAL api/enroll.js handler against a capture stub: a fake SMTP
   transport that records exactly what nodemailer would have put on the wire.

   Nothing is mocked away. The quote is rebuilt server-side, the templates
   render, the code paths that choose a channel and a recipient run, and the
   JSON the browser would receive is the real response object.

   Deliberately NOT a test: no asserts, no exit code. The point is to read
   what a parent and a registrar would actually receive, and to notice when
   something is wrong with it.

     node scripts/simulate-enroll.js              # normal enrollment
     node scripts/simulate-enroll.js --fail-parent # parent copy fails
     node scripts/simulate-enroll.js --fail-admin  # school copy fails

   Writes /tmp/enroll-report.md
   ══════════════════════════════════════════════════════════════════════════ */

const path = require('path');
const fs = require('fs');

const ROOT = path.join(__dirname, '..');
const PROGRAM = require(path.join(ROOT, 'data', 'program.js'));
const Quote = require(path.join(ROOT, 'lib', 'quote.js'));

/* Guard: this script replaces nodemailer with a recorder. It must never be
   the thing that runs in production and silently swallows an enrollment. */
if (process.env.NODE_ENV === 'production' || process.env.VERCEL_ENV === 'production') {
  console.error('simulate-enroll.js is a simulation and refuses to run in production.');
  process.exit(1);
}

const MODE = process.argv.includes('--fail-parent')
  ? 'fail-parent'
  : process.argv.includes('--fail-admin')
    ? 'fail-admin'
    : 'ok';

/* ── The capture stub ────────────────────────────────────────────────────
   Stands in for nodemailer.createTransport(). Records the envelope and the
   rendered bodies, and can be told to fail one recipient so the degraded
   paths can be seen too. */
const sent = [];

const fakeTransport = {
  sendMail(options) {
    const to = String(options.to || '');
    const fails =
      (MODE === 'fail-parent' && /maria\.bautista@/.test(to)) ||
      (MODE === 'fail-admin' && /horizonenrollments|registrar/.test(to));
    if (fails) {
      const err = new Error('Simulated SMTP 550: mailbox unavailable');
      err.code = 'EENVELOPE';
      throw err;
    }
    sent.push({
      at: new Date().toISOString(),
      from: options.from,
      to,
      cc: options.cc || '',
      replyTo: options.replyTo || '',
      subject: options.subject,
      headers: options.headers || {},
      html: options.html || '',
      text: options.text || ''
    });
    return Promise.resolve({ messageId: `sim-${sent.length}` });
  }
};

/* Intercept nodemailer before lib/email.js lazily requires it. */
const Module = require('module');
const originalLoad = Module._load;
Module._load = function patched(request, parent, isMain) {
  if (request === 'nodemailer') {
    return { createTransport: () => fakeTransport };
  }
  return originalLoad.call(this, request, parent, isMain);
};

/* ── The environment this "deployment" runs with ─────────────────────────
   Gmail SMTP, exactly as EMAIL-SETUP.md describes, with a second registrar
   watching. Settings come from the real config reader, not from constants
   in this file. */
process.env.EMAIL_PROVIDER = 'smtp';
process.env.SMTP_USER = 'horizonenrollments.csda@gmail.com';
process.env.SMTP_PASS = 'simulated-app-password';
process.env.SCHOOL_EMAIL = 'horizonenrollments.csda@gmail.com';
process.env.ADMIN_EMAILS = 'noelle.quitos@csda.example';
process.env.MAIL_FROM_NAME = 'Cordillera School of Digital Arts';
process.env.EMAIL_DRY_RUN = 'false';
process.env.ALLOWED_ORIGIN = 'https://saturdaycreators.vercel.app';

const handler = require(path.join(ROOT, 'api', 'enroll.js'));

/* ── A request and a response, shaped like Vercel's ──────────────────────*/
function fakeRes() {
  const res = {
    statusCode: 200,
    headers: {},
    body: null,
    setHeader(k, v) {
      this.headers[k.toLowerCase()] = v;
    },
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    },
    end() {
      this.finished = true;
    }
  };
  return res;
}

const req = {
  method: 'POST',
  headers: {
    origin: 'https://saturdaycreators.vercel.app',
    'content-type': 'application/json',
    'x-forwarded-for': '203.177.0.1'
  },
  socket: { remoteAddress: '203.177.0.1' },
  body: {
    studentName: 'Mariel Bautista',
    ageBracket: 'Juniors (8–11 yrs old)',
    age: '10',
    grade: 'Grade 5',
    parentName: 'Maria Bautista',
    parentPhone: '0917 123 4567',
    parentEmail: 'maria.bautista@example.com',
    studentEmail: 'mariel@example.com',
    notes: 'Mild allergy to chalk dust.',
    planId: 'combo2',
    paymentPlanId: 'two',
    terms: ['creative-writing', 'illustration'],
    website: '' // honeypot, left empty by a human
  }
};

/* Silence the handler's own console noise, but keep it for the report. */
const logLines = [];
const realLog = console.log;
const realWarn = console.warn;
console.log = (...a) => logLines.push(['log', a.map(String).join(' ')]);
console.warn = (...a) => logLines.push(['warn', a.map(String).join(' ')]);
console.error = (...a) => logLines.push(['error', a.map(String).join(' ')]);

/* ── Run it ──────────────────────────────────────────────────────────────*/
(async () => {
  const started = Date.now();
  const res = fakeRes();
  let thrown = null;
  try {
    await handler(req, res);
  } catch (err) {
    thrown = err;
  }
  const elapsed = Date.now() - started;

  console.log = realLog;
  console.warn = realWarn;
  console.error = realWarn;

  const config = require(path.join(ROOT, 'lib', 'email.js')).getConfig();

  /* ── Analysis ──────────────────────────────────────────────────────── */
  const byKind = (re) => sent.find((m) => re.test(m.to));

  const admin = byKind(/horizonenrollments\.csda@gmail\.com/);
  const parent = byKind(/maria\.bautista@example\.com/);

  const checks = [];
  /* A degraded run is *supposed* to miss a message. Marking that as a failure
     would bury the real ones, and an operator reading ❌ should be looking at a
     bug, not at the failure they asked the script to simulate. */
  const t = (name, pass, detail, expectedToFail) =>
    checks.push({ name, pass, detail, expected: Boolean(expectedToFail) && !pass });

  t('The handler returned without throwing', !thrown, thrown ? thrown.message : 'none');
  t('HTTP 200 to the browser', res.statusCode === 200, `status ${res.statusCode}`);
  t('A reference was issued', /^BCR-[A-Z0-9]{5}-[A-Z0-9]{4}$/.test(res.body.reference || ''), res.body.reference);
  t('Two messages were sent', sent.length === 2, `${sent.length} captured`, MODE !== 'ok');

  if (admin) {
    t('Admin copy reached the school inbox', true, admin.to);
    t(
      'Admin copy is from the school account',
      /horizonenrollments\.csda@gmail\.com/.test(admin.from),
      admin.from
    );
    t(
      'Admin replies go to the parent',
      admin.replyTo === 'maria.bautista@example.com',
      admin.replyTo || '(none)'
    );
    t(
      'The second watcher was copied',
      /noelle\.quitos@csda\.example/.test(admin.cc),
      admin.cc || '(no cc)'
    );
    t('Admin copy has a distinct subject prefix', /^\[Bookreative\]/.test(admin.subject), admin.subject);
    t('Admin copy has a plain-text part', admin.text.length > 400, `${admin.text.length} chars`);
    t('Admin copy carries the note for staff', /chalk dust/.test(admin.html), 'staff note present');
    t(
      'Admin copy does NOT leak an unsubscribe it cannot honour',
      !admin.headers['List-Unsubscribe'],
      JSON.stringify(admin.headers)
    );
  } else {
    t('Admin copy reached the school inbox', false, 'no message captured', MODE === 'fail-admin');
  }

  if (parent) {
    t('Parent copy reached the parent', true, parent.to);
    t(
      'Parent copy replies to the school inbox',
      parent.replyTo === 'horizonenrollments.csda@gmail.com',
      parent.replyTo || '(none)'
    );
    t('Parent copy is addressed to the parent alone', !/noelle/.test(parent.cc), parent.cc || '(no cc)');
    /* The parent typed the note, so echoing it back to them is correct. What
       must never appear is the registrar's own material: the staff-facing note
       block, the "next step" instruction, the legacy flag, the quoted total. */
    t(
      'Parent copy carries none of the registrar-only fields',
      ['Notes from the parent', 'Next step: call the parent', 'Legacy family', 'Quoted total'].every(
        (k) => !parent.html.includes(k)
      ),
      'no internal block leaked'
    );
    t(
      'Parent copy echoes their own note back unchanged',
      parent.html.includes('Mild allergy to chalk dust.'),
      "the parents' own words, not staff commentary"
    );
    t('Parent copy has a plain-text part', parent.text.length > 600, `${parent.text.length} chars`);
    t('Parent copy carries List-Unsubscribe', !!parent.headers['List-Unsubscribe'], parent.headers['List-Unsubscribe'] || '(none)');
    t('Parent copy carries the total', /\u20b19,100/.test(parent.html), '₱9,100');
    t(
      'Parent copy carries the bank details',
      /0000007820893/.test(parent.html) && /Security Bank/.test(parent.html),
      'account present'
    );
    t(
      'Parent copy carries both registrars and both numbers',
      PROGRAM.school.contacts.every((c) => parent.html.includes(c.name) && parent.html.includes(c.phone)),
      PROGRAM.school.contacts.map((c) => `${c.name} ${c.phone}`).join(' · ')
    );
    t('Parent copy carries no raw Discord invite', !/discord\.gg\//.test(parent.html), 'hop only');
  } else {
    t('Parent copy reached the parent', false, 'no message captured', MODE === 'fail-parent');
  }

  t(
    'The browser was told the truth about delivery',
    res.body.emailSent === Boolean(parent),
    `emailSent=${res.body.emailSent}, parent copy ${parent ? 'sent' : 'not sent'}`
  );

  /* ── Report ────────────────────────────────────────────────────────── */
  const md = [];
  const tick = (c) => (c.pass ? '✅' : c.expected ? '⚠️ expected' : '❌');
  const esc = (v) => String(v || '').replace(/\|/g, '\\|');

  md.push(`# Enrollment simulation — ${MODE === 'ok' ? 'normal run' : MODE}`);
  md.push('');
  md.push(`Run against the real \`api/enroll.js\` handler with a capture transport.`);
  md.push(`Completed in **${elapsed} ms**. ${sent.length} message(s) captured.`);
  md.push('');
  md.push('## What the browser received');
  md.push('');
  md.push('```json');
  md.push(JSON.stringify(res.body, null, 2));
  md.push('```');
  md.push('');
  md.push('## Who received what');
  md.push('');
  md.push('| | Admin copy | Parent copy |');
  md.push('|---|---|---|');
  md.push(`| **Sent to** | ${esc(admin && admin.to) || '— not sent —'} | ${esc(parent && parent.to) || '— not sent —'} |`);
  md.push(`| **From** | ${esc(admin && admin.from) || '—'} | ${esc(parent && parent.from) || '—'} |`);
  md.push(`| **cc** | ${esc(admin && admin.cc) || '(none)'} | ${esc(parent && parent.cc) || '(none)'} |`);
  md.push(`| **Reply-To** | ${esc(admin && admin.replyTo) || '—'} | ${esc(parent && parent.replyTo) || '—'} |`);
  md.push(`| **Subject** | ${esc(admin && admin.subject) || '—'} | ${esc(parent && parent.subject) || '—'} |`);
  md.push(`| **HTML body** | ${admin ? admin.html.length + ' chars' : '—'} | ${parent ? parent.html.length + ' chars' : '—'} |`);
  md.push(`| **Text body** | ${admin ? admin.text.length + ' chars' : '—'} | ${parent ? parent.text.length + ' chars' : '—'} |`);
  md.push(`| **List-Unsubscribe** | ${admin && admin.headers['List-Unsubscribe'] ? 'present' : 'absent (deliberate)'} | ${parent && parent.headers['List-Unsubscribe'] ? 'present' : 'absent'} |`);
  md.push('');
  md.push('## Checks');
  md.push('');
  md.push('| | Check | Detail |');
  md.push('|---|---|---|');
  checks.forEach((c) => md.push(`| ${tick(c)} | ${c.name} | ${esc(c.detail)} |`));
  md.push('');
  const failed = checks.filter((c) => !c.pass && !c.expected);
  const expected = checks.filter((c) => c.expected);
  md.push(
    `**${checks.length - failed.length - expected.length} of ${checks.length} passed, ` +
      `${expected.length} expected to miss because a failure was simulated, ` +
      `${failed.length} genuine problem(s).**`
  );
  md.push('');

  md.push('## The server log this run produced');
  md.push('');
  md.push('```');
  logLines.forEach(([lvl, line]) => md.push(`[${lvl}] ${line}`));
  md.push('```');
  md.push('');

  if (parent) {
    md.push('## The plain-text part the parent actually receives');
    md.push('');
    md.push('```');
    md.push(parent.text);
    md.push('```');
    md.push('');
  }
  if (admin) {
    md.push('## The plain-text part the registrar actually receives');
    md.push('');
    md.push('```');
    md.push(admin.text);
    md.push('```');
    md.push('');
  }

  md.push('## Configuration in force');
  md.push('');
  md.push('| Setting | Value |');
  md.push('|---|---|');
  md.push(`| provider | \`${config.provider}\` |`);
  md.push(`| from | \`${process.env.MAIL_FROM_NAME} <${config.user}>\` |`);
  md.push(`| SCHOL_EMAIL | \`${config.schoolEmail}\` |`);
  md.push(`| ADMIN_EMAILS | \`${config.adminEmails.join(', ') || '(none)'}\` |`);
  md.push(`| dryRun | \`${config.dryRun}\` |`);
  md.push('');

  fs.writeFileSync('/tmp/enroll-report.md', md.join('\n'));
  fs.writeFileSync('/tmp/enroll-capture.json', JSON.stringify({ mode: MODE, response: res.body, sent, checks }, null, 2));

  console.log(md.join('\n'));
  if (failed.length) process.exitCode = 0; // a report, not a test
})();
