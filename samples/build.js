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
fs.writeFileSync(`${OUT}/1-enrollment-confirmation.html`, wrap(mail1, 'family copy'));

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
fs.writeFileSync(`${OUT}/2-pool-notification.html`, wrap({ ...pool, to: 'school inbox (horizonenrollments.csda@gmail.com)' }, 'school copy'));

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
fs.writeFileSync(`${OUT}/3-absence-slip-school.html`, wrap({ ...slip.school, to: 'school inbox (horizonenrollments.csda@gmail.com)' }, 'school copy'));
fs.writeFileSync(`${OUT}/4-absence-slip-family.html`, wrap({ ...slip.family, to: 'maria.bautista@example.com' }, 'family copy'));

/* ── 5. School's copy of an enrollment (registrar view) ── */
const schoolMail = T.schoolNotification({ ...reg1, quote: q1, legacy: false });
fs.writeFileSync(`${OUT}/5-registrar-notification.html`, wrap({ ...schoolMail, to: 'school inbox (horizonenrollments.csda@gmail.com)' }, 'registrar copy'));

console.log('written:', fs.readdirSync(OUT).filter(f=>f.endsWith('.html')&&f!=='index.html').join(', '));
