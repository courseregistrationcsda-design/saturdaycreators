'use strict';

/**
 * simulate-pool.js — does a pool participant ever hear from us again?
 *
 * The pool form promises "a registrar will call you when it opens". This
 * drives the real POST /api/pool handler, records every message that leaves
 * it, then goes looking for the mechanism that would deliver a later alert.
 *
 * It answers three questions with evidence rather than opinion:
 *   1. What is emailed at the moment someone joins the pool?
 *   2. Is the joining parent among the recipients?
 *   3. When the term opens, what fires?
 *
 * Run:  npm run simulate:pool
 */

const path = require('path');
const fs = require('fs');

const ROOT = path.join(__dirname, '..');
const PROGRAM = require(path.join(ROOT, 'data', 'program.js'));
const Phase = require(path.join(ROOT, 'lib', 'phase.js'));

if (process.env.NODE_ENV === 'production' || process.env.VERCEL_ENV === 'production') {
  console.error('simulate-pool.js is a simulation and refuses to run in production.');
  process.exit(1);
}

/* ── The capture stub ──────────────────────────────────────────────────── */
const sent = [];
const fakeTransport = {
  sendMail(options) {
    sent.push({
      to: String(options.to || ''),
      cc: options.cc || '',
      replyTo: options.replyTo || '',
      subject: options.subject || '',
      text: options.text || ''
    });
    return Promise.resolve({ messageId: `sim-${sent.length}` });
  }
};

const Module = require('module');
const originalLoad = Module._load;
Module._load = function patched(request, parent, isMain) {
  if (request === 'nodemailer') return { createTransport: () => fakeTransport };
  return originalLoad.call(this, request, parent, isMain);
};

process.env.EMAIL_PROVIDER = 'smtp';
process.env.SMTP_USER = 'horizonenrollments.csda@gmail.com';
process.env.SMTP_PASS = 'simulated-app-password';
process.env.SCHOOL_EMAIL = 'horizonenrollments.csda@gmail.com';
process.env.EMAIL_DRY_RUN = 'false';
process.env.ALLOWED_ORIGIN = 'https://saturdaycreators.vercel.app';

const handler = require(path.join(ROOT, 'api', 'pool.js'));

function fakeRes() {
  return {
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
}

/* Silence the handler's own logging, keep it for the report. */
const logLines = [];
const real = { log: console.log, warn: console.warn, error: console.error };
console.log = (...a) => logLines.push(a.map(String).join(' '));
console.warn = (...a) => logLines.push(a.map(String).join(' '));
console.error = (...a) => logLines.push(a.map(String).join(' '));

const PARENT = 'pool.parent@example.com';
const PHONE = '0917 555 0100';

/* A term that is genuinely not open yet — the pool exists for exactly this. */
const futureTerm =
  PROGRAM.terms.find((t) => !Phase.of(t).enrollable && t.n > 1) || PROGRAM.terms[1];

const req = {
  method: 'POST',
  headers: {
    origin: 'https://saturdaycreators.vercel.app',
    'content-type': 'application/json',
    'x-forwarded-for': '203.177.0.9'
  },
  socket: { remoteAddress: '203.177.0.9' },
  body: {
    term: futureTerm.n,
    studentName: 'Miguel Bautista',
    parentPhone: PHONE,
    parentEmail: PARENT,
    studentEmail: 'miguel@example.com',
    website: ''
  }
};

const results = [];
const ok = (label, pass, detail) => {
  results.push({ label, pass, detail });
  console.log(`${pass ? 'PASS' : 'FAIL'}  ${label}${detail ? ` — ${detail}` : ''}`);
};

(async () => {
  const res = fakeRes();
  let thrown = null;
  try {
    await handler(req, res);
  } catch (err) {
    thrown = err;
  }
  console.log = real.log;
  console.warn = real.warn;
  console.error = real.error;

  console.log('══════════════════════════════════════════════════════════');
  console.log('  POOL NOTIFICATION SIMULATION');
  console.log('══════════════════════════════════════════════════════════');
  console.log(`\nTerm sign-up for : Term ${futureTerm.n} · ${futureTerm.title}`);
  console.log(`Phase            : ${Phase.of(futureTerm).state || Phase.of(futureTerm).phase || 'not open'}`);
  console.log(`HTTP status      : ${res.statusCode}`);
  console.log(`Response         : ${JSON.stringify(res.body)}`);
  if (thrown) console.log(`Threw            : ${thrown.message}`);

  /* ── 1. What actually left the building ──────────────────────────────── */
  console.log(`\n── Messages sent: ${sent.length} ──`);
  sent.forEach((m, i) => {
    console.log(`  [${i + 1}] to=${m.to}`);
    console.log(`      replyTo=${m.replyTo}`);
    console.log(`      subject=${m.subject}`);
  });

  /* ── 2. Did the parent who signed up get anything? ───────────────────── */
  const parentAddressed = sent.filter(
    (m) =>
      m.to.toLowerCase().includes(PARENT) ||
      (m.replyTo || '').toLowerCase() === PARENT.toLowerCase()
  );
  const parentIsRecipient = sent.some((m) => m.to.toLowerCase().includes(PARENT));

  ok(
    'The school is told someone joined the pool',
    sent.some((m) => m.to.includes('horizonenrollments.csda@gmail.com')),
    sent.length ? `yes — ${sent[0].to}` : 'nothing sent at all'
  );
  ok(
    'The parent who signed up gets an acknowledgement',
    parentIsRecipient,
    parentIsRecipient
      ? 'yes'
      : `GAP — ${sent.length} message(s) sent, none to ${PARENT}`
  );

  /* ── 3. What fires when the term opens? ──────────────────────────────── */
  console.log('\n── Searching for the mechanism that would alert a later date ──');

  const vercelRaw = fs.readFileSync(path.join(ROOT, 'vercel.json'), 'utf8');
  const vercel = JSON.parse(vercelRaw);
  const hasCron = Boolean(vercel.crons && vercel.crons.length);
  ok(
    'vercel.json schedules a job that could fire on a future date',
    hasCron,
    hasCron ? 'crons present' : 'GAP — no crons key at all'
  );

  const apiFiles = fs
    .readdirSync(path.join(ROOT, 'api'))
    .filter((f) => f.endsWith('.js'));
  const apiSource = apiFiles
    .map((f) => fs.readFileSync(path.join(ROOT, 'api', f), 'utf8'))
    .join('\n');

  /* Anything that would walk a stored list of pool sign-ups and mail it. */
  const notifyPattern = /pool.*(notify|alert|broadcast|mail)|(?:notify|alert|broadcast).*pool/i;
  ok(
    'A route exists that mails pool participants later',
    notifyPattern.test(apiSource),
    notifyPattern.test(apiSource)
      ? 'found'
      : `GAP — none of the ${apiFiles.length} routes mention it`
  );

  /* Storage: you cannot notify a list you did not keep. */
  const libDir = path.join(ROOT, 'lib');
  const storeSource = fs
    .readdirSync(libDir)
    .filter((f) => f.endsWith('.js'))
    .map((f) => fs.readFileSync(path.join(libDir, f), 'utf8'))
    .join('\n');
  const writes = (storeSource.match(/appendFileSync|writeFileSync|createWriteStream|mkdirSync/g) || [])
    .length;
  ok(
    'The pool keeps a list it could notify later',
    writes > 0,
    writes > 0 ? `${writes} write call(s)` : 'GAP — lib/ writes nothing to disk'
  );

  /* The phase engine is pure date arithmetic — it computes, it does not send. */
  const phaseSrc = fs.readFileSync(path.join(ROOT, 'lib', 'phase.js'), 'utf8');
  const phaseSends = /sendMail|sendVia|fetch\(|https?:\/\//.test(phaseSrc);
  ok(
    'When a phase changes, something is triggered',
    phaseSends,
    phaseSends
      ? 'it does'
      : 'GAP — phase.js is pure date arithmetic: it compares, it never sends'
  );

  /* ── What the parent was told ────────────────────────────────────────── */
  console.log('\n── What the parent was told, in the browser ──');
  const appSrc = fs.readFileSync(path.join(ROOT, 'assets', 'js', 'app.js'), 'utf8');
  /* 320 chars was enough before the message named the email and the fallback
     number; the wording is longer now, so the window grows with it. The
     assertion below is unchanged — only the slice that feeds it. */
  const m = appSrc.match(/out\.textContent = data\.reference\s*\?([\s\S]{0,1400}?)toast\(/);
  if (m) console.log('  ' + m[1].replace(/\s+/g, ' ').trim().slice(0, 300));

  const promisesEmail = /email|inbox|sent you/i.test(m ? m[1] : '');
  ok(
    'The success message promises an email',
    promisesEmail,
    promisesEmail
      ? 'it does'
      : 'it promises a phone call, not an email — honest, but nothing triggers it'
  );

  /* ── Verdict ─────────────────────────────────────────────────────────── */
  const failed = results.filter((r) => !r.pass);
  console.log('\n══════════════════════════════════════════════════════════');
  console.log(
    `  ${results.length - failed.length}/${results.length} assertions passed`
  );
  console.log('══════════════════════════════════════════════════════════');

  /* Write the report artifact. */
  const lines = [];
  lines.push('# Pool notification simulation');
  lines.push('');
  lines.push(`Term: **${futureTerm.n} · ${futureTerm.title}**`);
  lines.push(`HTTP: **${res.statusCode}** · response \`${JSON.stringify(res.body)}\``);
  lines.push('');
  lines.push('## Messages that left the handler');
  lines.push('');
  if (!sent.length) lines.push('_None._');
  sent.forEach((m2, i) => {
    lines.push(`${i + 1}. **To:** \`${m2.to}\` · **Reply-To:** \`${m2.replyTo}\``);
    lines.push(`   **Subject:** ${m2.subject}`);
  });
  lines.push('');
  lines.push('## Assertions');
  lines.push('');
  lines.push('| | Result | Detail |');
  lines.push('|---|---|---|');
  results.forEach((r) => {
    lines.push(`| ${r.label} | ${r.pass ? 'PASS' : 'FAIL'} | ${r.detail || '—'} |`);
  });
  lines.push('');
  fs.writeFileSync('/tmp/pool-report.md', lines.join('\n'));
  console.log('\nWrote /tmp/pool-report.md');

  process.exit(failed.length ? 1 : 0);
})().catch((e) => {
  console.log = real.log;
  console.error = real.error;
  console.error('SIMULATION CRASHED:', e);
  process.exit(2);
});
