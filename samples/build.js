#!/usr/bin/env node
'use strict';

/* ══════════════════════════════════════════════════════════════════════════
   Build the email samples.

   Renders every message the site can send, with a fictional family, into
   samples/*.html. Open samples/index.html to read them.

     node samples/build.js

   Nothing here sends mail. `check.js` §14 asserts the output still matches
   the live templates, so a stale sample fails the build.
   ══════════════════════════════════════════════════════════════════════════ */

const fs = require('fs');
const path = require('path');

const Q = require(path.join(__dirname, '..', 'lib', 'quote.js'));
const T = require(path.join(__dirname, '..', 'lib', 'templates.js'));
const OUT = __dirname;

const header = (m) => `<!--
  SAMPLE — not sent to anyone.
  Subject: ${m.subject}
  To:      ${m.to}
  Reply-To: ${m.replyTo || '(school inbox)'}
-->
`;

/* The text/plain part, rendered exactly as sendMail builds it. Shown under the
   HTML so a reader can see what a spam filter — and a text-only client — is
   actually given. This is where the inbox-versus-spam work is visible. */
const E = require(path.join(__dirname, '..', 'lib', 'email.js'));

/* The same two functions sendMail uses, so the sample cannot drift from the
   message a parent receives. */
const withPlain = (m, to, reason) => {
  const config = E.getConfig();
  const plain = E.buildPlainText({ ...m, to, config, reason });
  const headers = E.unsubscribeHeaders({ ...m, reason }, config);
  return { ...m, plain, headers };
};

const esc = (v) =>
  String(v === null || v === undefined ? '' : v)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

const plainPanel = (m, plain, headers) => {
  const rows = Object.entries(headers || {})
    .map(([k, v]) => `<div><b>${esc(k)}:</b> ${esc(v)}</div>`)
    .join('');
  return `
<div style="max-width:660px;margin:18px auto 0;padding:0 14px;">
  <div style="background:#fffaf4;border:1px solid #e9e0d4;border-radius:12px;padding:16px 18px;">
    <div style="font-size:10.5px;letter-spacing:.18em;text-transform:uppercase;color:#7b7270;font-weight:700;margin-bottom:10px;">
      The plain-text part — what the inbox actually receives
    </div>
    ${rows ? `<div style="font-size:12px;color:#3f3a38;margin-bottom:10px;">${rows}</div>` : ''}
    <pre style="margin:0;white-space:pre-wrap;word-break:break-word;font:400 12.5px/1.55 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;color:#2b1622;">${esc(plain)}</pre>
  </div>
</div>`;
};

const wrap = (m, note) => `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${m.subject}</title></head>
<body style="margin:0;background:#e9e4dc;">
<div style="max-width:660px;margin:0 auto;padding:18px 14px 0;font-family:-apple-system,Segoe UI,Roboto,Arial,sans-serif;">
  <div style="background:#2b1622;color:#fff;border-radius:12px;padding:14px 18px;margin-bottom:14px;">
    <div style="font-size:10.5px;letter-spacing:.18em;text-transform:uppercase;color:#e6b9cd;font-weight:700;">Sample email &middot; ${note}</div>
    <div style="font-size:14px;margin-top:6px;"><b>Subject:</b> ${m.subject}</div>
    <div style="font-size:14px;"><b>To:</b> ${m.to}</div>
    <div style="font-size:14px;"><b>Reply-To:</b> ${m.replyTo || '(school inbox)'}</div>
  </div>
</div>
${m.html.replace('<!DOCTYPE html>', '').replace(/<\/?html[^>]*>/g, '').replace(/<head>[\s\S]*?<\/head>/, '').replace(/<\/?body[^>]*>/g, '')}
${plainPanel(m, m.plain || '', m.headers)}
</body></html>`;

/* ── 1. Enrollment confirmation, 2-Term Combo on two instalments ── */
const q1 = Q.buildQuote({ planId: 'combo2', paymentPlanId: 'two', siblings: 0, testDrive: false });
const reg1 = {
  reference: 'BCR-K4M2-9XQZ',
  studentName: 'Mariel Bautista',
  ageBracket: 'Juniors (8–11)',
  age: '10',
  grade: '5',
  parentName: 'Maria Bautista',
  parentPhone: '0917 123 4567',
  parentEmail: 'maria.bautista@example.com',
  studentEmail: 'mariel@example.com',
  notes: 'Mild allergy to chalk dust.',
  siblingName: '', siblingGrade: '', legacy: false,
  quote: q1, planId: 'combo2', paymentPlanId: 'two', submittedAt: 'Dec 1, 2026, 5:18 PM'
};
const mail1 = T.studentConfirmation(reg1);
fs.writeFileSync(
  `${OUT}/1-enrollment-confirmation.html`,
  wrap(withPlain(mail1, 'maria.bautista@example.com', 'student-confirmation'), 'family copy')
);

/* ── 2. Pool confirmation (a term not open yet) ── */
const pool = T.poolNotification({
  term: require(path.join(__dirname, '..', 'data', 'program.js')).terms[1],
  studentName: 'Mariel Bautista',
  parentPhone: '0917 123 4567',
  parentEmail: 'maria.bautista@example.com',
  studentEmail: 'mariel@example.com',
  reference: 'BCP-K4M2-9XQZ',
  submittedAt: 'Dec 1, 2026, 5:22 PM'
});
fs.writeFileSync(`${OUT}/2-pool-notification.html`, wrap(withPlain(pool, 'school inbox (horizonenrollments.csda@gmail.com)', 'pool'), 'school copy'));

/* ── 3. Absence slip, both copies ── */
const slip = T.absenceSlip({
  studentName: 'Mariel Bautista',
  absenceDate: '2027-01-16',
  reason: 'Fever',
  studentEmail: 'maria.bautista@example.com',
  reference: 'BCR-K4M2-9XQZ',
  referenceCode: 'BCA-K4M2-9XQZ',
  classOf: 'Term 1 · Creative Writing',
  submittedAt: 'Dec 1, 2026, 5:30 PM'
});
fs.writeFileSync(`${OUT}/3-absence-slip-school.html`, wrap(withPlain(slip.school, 'school inbox (horizonenrollments.csda@gmail.com)', 'absence'), 'school copy'));
fs.writeFileSync(`${OUT}/4-absence-slip-family.html`, wrap(withPlain(slip.family, 'maria.bautista@example.com', 'absence-copy'), 'family copy'));

/* ── 5. School's copy of an enrollment (registrar view) ── */
const schoolMail = T.schoolNotification({ ...reg1, quote: q1, legacy: false });
fs.writeFileSync(`${OUT}/5-registrar-notification.html`, wrap(withPlain(schoolMail, 'school inbox (horizonenrollments.csda@gmail.com)', 'school-notification'), 'registrar copy'));

console.log('written:', fs.readdirSync(OUT).filter(f=>f.endsWith('.html')&&f!=='index.html').join(', '));
