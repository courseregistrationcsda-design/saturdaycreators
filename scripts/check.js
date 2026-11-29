#!/usr/bin/env node
'use strict';

/**
 * A plain-language sanity check for the whole app.
 *
 *   npm run check
 *
 * It proves, without a browser, that:
 *   · every term lands on exactly 8 real class dates, as printed on the poster
 *   · the published prices still match the arithmetic
 *   · every payment split adds up to the total, in whole pesos
 *   · the quote the parent sees is the quote the email receives
 *   · a sample enrollment produces both emails without throwing
 *
 * Run it after editing data/program.js.
 */

const path = require('path');
const PROGRAM = require('../data/program.js');
const Quote = require('../lib/quote.js');

let failures = 0;

function ok(label, condition, detail) {
  if (condition) {
    console.log(`  \x1b[32m✓\x1b[0m ${label}`);
  } else {
    failures += 1;
    console.log(`  \x1b[31m✗ ${label}\x1b[0m${detail ? '\n      ' + detail : ''}`);
  }
}

function section(title) {
  console.log(`\n\x1b[1m${title}\x1b[0m`);
}

/* ── 1. The calendar ─────────────────────────────────────────────────── */
section('1. The term calendar (8 sessions per term)');

PROGRAM.terms.forEach((term) => {
  const cal = Quote.calendar(term.n);
  const first = Quote.shortDate(cal.first);
  const last = Quote.shortDate(cal.last);
  const onSaturday = cal.dates.every((d) => new Date(d + 'T00:00:00Z').getUTCDay() === 6);
  const unique = new Set(cal.dates).size === cal.dates.length;

  ok(
    `Term ${term.n} ${term.title}: ${first} → ${last} (${cal.dates.length} sessions)`,
    cal.dates.length === PROGRAM.sessionsPerTerm && onSaturday && unique,
    'Expected 8 unique Saturdays.'
  );
});

/* ── 2. Published prices ─────────────────────────────────────────────── */
section('2. Published prices still match the arithmetic');

const F = PROGRAM.fees;
const pctOff = (regular, percent) => Math.round(regular * (1 - percent / 100));

ok(
  `Early bird ${Quote.peso(F.earlyBird.price)} = ${Quote.peso(F.singleTerm)} − 15%`,
  F.earlyBird.price === pctOff(F.singleTerm, 15),
  `Computed ${Quote.peso(pctOff(F.singleTerm, 15))}`
);
ok(
  `Early bird saving ${Quote.peso(F.earlyBird.save)} = ${Quote.peso(F.singleTerm)} − ${Quote.peso(F.earlyBird.price)}`,
  F.earlyBird.save === F.singleTerm - F.earlyBird.price
);
ok(
  `Single term ${Quote.peso(F.singleTerm)} = 8 × ${Quote.peso(F.basePerSession)}`,
  F.singleTerm === PROGRAM.sessionsPerTerm * F.basePerSession
);
ok(
  `2-Term Combo ${Quote.peso(F.twoTermCombo.price)} saves ${Quote.peso(F.twoTermCombo.save)}`,
  F.twoTermCombo.save === F.twoTermCombo.regular - F.twoTermCombo.price
);
ok(
  `Full-Year ${Quote.peso(F.fullYear.price)} saves ${Quote.peso(F.fullYear.save)}`,
  F.fullYear.save === F.fullYear.regular - F.fullYear.price
);
ok(
  `Legacy 20%: ${Quote.peso(F.legacy.twoTerms)} (2 terms) & ${Quote.peso(F.legacy.fourTerms)} (4 terms)`,
  F.legacy.twoTerms === Math.round(F.twoTermCombo.regular * 0.8) &&
    F.legacy.fourTerms === Math.round(F.fullYear.regular * 0.8),
  `Computed ${Quote.peso(Math.round(F.twoTermCombo.regular * 0.8))} / ${Quote.peso(Math.round(F.fullYear.regular * 0.8))}`
);
ok(
  'Test drive splits into ₱650 session + ₱350 admin',
  F.payAsYouGoPerSession + F.administrativeFee === F.firstSessionTestDrive
);

/* ── 3. Quotes add up ────────────────────────────────────────────────── */
section('3. Every plan splits into whole pesos that add up');

Quote.PLANS.forEach((plan) => {
  Quote.PAYMENT_PLANS.forEach((payment) => {
    const q = Quote.buildQuote({ planId: plan.id, paymentPlanId: payment.id });
    const sum = q.parts.reduce((total, part) => total + part.amount, 0);
    const whole = q.parts.every((part) => Number.isInteger(part.amount));
    ok(
      `${plan.id} · ${payment.id} → ${Quote.peso(q.total)} in ${q.parts.length} → ${sum === q.total && whole ? 'adds up' : 'MISMATCH'}`,
      sum === q.total && whole,
      `parts ${q.parts.map((p) => p.amount).join(' + ')} = ${sum}`
    );
  });
});

const withSibling = Quote.buildQuote({ planId: 'single', siblings: 2, paymentPlanId: 'two' });
ok(
  `Sibling bundle: ${Quote.peso(F.singleTerm)} + 2 × ${Quote.peso(Math.round(F.singleTerm * 0.9))} = ${Quote.peso(withSibling.total)}`,
  withSibling.lines.length === 3 && withSibling.total === F.singleTerm + 2 * Math.round(F.singleTerm * 0.9)
);

const drive = Quote.buildQuote({ testDrive: true });
ok(`Test drive quote is ${Quote.peso(F.firstSessionTestDrive)}`, drive.total === F.firstSessionTestDrive);

/* ── 4. The email receives the same quote ────────────────────────────── */
section('4. The emails are built from the same numbers');

const { schoolNotification, studentConfirmation } = require('../lib/templates.js');

const quote = Quote.buildQuote({ planId: 'earlybird', paymentPlanId: 'two' });
const registration = {
  reference: Quote.reference('BCR'),
  studentName: 'Ana Bautista',
  ageBracket: 'Juniors (8–11 yrs old)',
  age: '10',
  grade: 'Grade 5',
  parentName: 'Maria Bautista',
  parentPhone: '0917 123 4567',
  parentEmail: 'maria@example.com',
  studentEmail: '',
  notes: 'First time joining.',
  siblingName: '',
  siblingGrade: '',
  legacy: false,
  quote,
  planId: 'earlybird',
  paymentPlanId: 'two',
  submittedAt: 'Nov 29, 2026, 9:00 AM'
};

try {
  const school = schoolNotification(registration);
  const family = studentConfirmation(registration);
  ok('School notification renders', typeof school.html === 'string' && school.html.length > 800);
  ok('Family confirmation renders', typeof family.html === 'string' && family.html.length > 800);
  ok(
    `Both emails quote the same total (${Quote.peso(quote.total)})`,
    school.html.includes(Quote.peso(quote.total)) && family.html.includes(Quote.peso(quote.total))
  );
  ok('Family email carries the reference number', family.html.includes(registration.reference));
  ok(
    'Family email lists all eight session dates',
    Quote.calendar(1).dates.every((d) => family.html.includes(Quote.longDate(d)))
  );
} catch (error) {
  ok('Emails render without throwing', false, error.message);
}

/* ── 5. Promo clock ──────────────────────────────────────────────────── */
section('5. The early-bird clock switches itself off');

ok('Open before December 15, 2026', Quote.earlyBirdOpen(new Date('2026-12-14T10:00:00+08:00')));
ok('Closed on December 16, 2026', !Quote.earlyBirdOpen(new Date('2026-12-16T10:00:00+08:00')));

/* ── Result ──────────────────────────────────────────────────────────── */
console.log('');
if (failures) {
  console.log(`\x1b[31m${failures} check${failures === 1 ? '' : 's'} failed.\x1b[0m\n`);
  process.exit(1);
}
console.log('\x1b[32mAll checks passed.\x1b[0m  The page, the quote and the emails agree.\n');
