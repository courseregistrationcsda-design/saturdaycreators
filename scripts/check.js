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

const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..');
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

/* ── 5. The refund promise, the phone, and the person who answers ─────── */
section('5. Refund policy, phone and registrar agree everywhere');

const R = PROGRAM.refund;
ok(
  `Refund applies before the ${R.lastCoveredSession + 1}rd session ("${R.headline}")`,
  R.lastCoveredSession === 2
);
ok(`Refund returns ${R.refundPercent}% of tuition`, R.refundPercent === 50);
ok(
  'Fees screen has a Refund Policy term carrying the refund body',
  PROGRAM.promoTerms.some((t) => /Refund Policy/i.test(t.title) && t.body === R.body)
);
/* 50% is now the policy, so the contradiction check is the other way round:
   nothing may promise a *full* refund, and no second withdrawal rule may
   exist alongside this one. */
ok(
  'No clause promises a refund beyond the 50% policy',
  !/full refund|100% refund|refund the sessions you have not used/i.test(
    JSON.stringify(PROGRAM.promoTerms) + R.body + R.short + R.long
  )
);
ok(
  'Only one withdrawal policy exists',
  PROGRAM.promoTerms.filter((t) => /refund|withdraw|dropout/i.test(t.title)).length === 1
);

/* A PH mobile is written 0925 787 4791 locally and +639257874791 for tel:.
   The leading 0 is replaced by the country code, so compare without it. */
const digits = (v) => String(v || '').replace(/\D/g, '');
const local = digits(PROGRAM.school.phoneDisplay).replace(/^0/, '');
const dial = digits(PROGRAM.school.phoneDial).replace(/^63/, '');
ok(
  `Phone ${PROGRAM.school.phoneDisplay} dials as ${PROGRAM.school.phoneDial}`,
  local === dial && dial.length === 10 && digits(PROGRAM.school.phoneDial).startsWith('63'),
  `local ${local} vs dial ${dial}`
);
ok(
  'Registrar names are set',
  PROGRAM.school.contacts.length >= 2 &&
    PROGRAM.school.contacts.every((c) => c.name && c.name.split(' ').length >= 2)
);

/* Each caller reaches the person they asked for. The school used to publish
   one number for both registrars; a parent who asked for Noelle got "she is
   not here" and rang off. */
const byName = (n) => PROGRAM.school.contacts.find((c) => c.name.startsWith(n));
ok(
  'Noelle has her own number',
  byName('Noelle') && byName('Noelle').phone === '0956 5977 279',
  byName('Noelle') && byName('Noelle').phone
);
ok(
  'Jofel keeps the main line',
  byName('Jofel') && byName('Jofel').phone === PROGRAM.school.phoneDisplay,
  byName('Jofel') && byName('Jofel').phone
);
ok(
  'The two registrars have different numbers',
  byName('Noelle').phone !== byName('Jofel').phone
);
ok(
  'Every registrar number dials itself',
  PROGRAM.school.contacts.every((c) => {
    const l = String(c.phone || '').replace(/\D/g, '').replace(/^0/, '');
    const d = String(c.phoneDial || '').replace(/\D/g, '').replace(/^63/, '');
    return l === d && l.length === 10 && String(c.phoneDial).startsWith('+63');
  }),
  'a phone/phoneDial pair disagrees'
);
ok(
  'The main line is one of the registrars, not a stray third number',
  PROGRAM.school.contacts.some((c) => c.phone === PROGRAM.school.phoneDisplay)
);
ok(
  'Facebook page link is the school page',
  /^https:\/\/www\.facebook\.com\/CordilleraSchoolofDigitalArts/.test(PROGRAM.school.facebook)
);
ok(
  'Messenger opens a chat on the same page',
  PROGRAM.school.messenger === 'https://m.me/CordilleraSchoolofDigitalArts',
  PROGRAM.school.messenger
);
/* The address is the one the site, the emails and the mailto: all use. Pin it
   so a stray "enrollment" spelling cannot creep back in. */
ok(
  'The enrollment inbox is horizonenrollments.csda@gmail.com',
  PROGRAM.school.email === 'horizonenrollments.csda@gmail.com'
);
/* Only real links matter — `placeholder="parent@email.com"` on an input is
   sample text, not an address. */
const mailtos = require('fs')
  .readFileSync(require('path').join(__dirname, '..', 'index.html'), 'utf8')
  .match(/mailto:[^"'?&\s]+/gi) || [];
ok(
  `Every mailto: points at that inbox (${mailtos.length} found)`,
  mailtos.length > 0 &&
    mailtos.every((m) => decodeURIComponent(m.slice(7)) === PROGRAM.school.email),
  mailtos.join(', ')
);

const familyMail = studentConfirmation(registration);
ok('Family email names the refund promise', familyMail.html.includes(R.headline));
ok('Family email carries the phone number', familyMail.html.includes(PROGRAM.school.phoneDisplay));
ok(
  'Family email names a person to look for',
  PROGRAM.school.contacts.every((c) => familyMail.html.includes(c.name))
);
ok('Family email has a tap-to-call link', familyMail.html.includes(`tel:${PROGRAM.school.phoneDial}`));

/* ── 6. Brand assets keep their transparency ─────────────────────────── */
section('6. The logo keeps its alpha channel');

/* The mark is cut out of the paper. Re-saving it with .convert('RGB') flattens
   the transparent surround to black and puts a dark box in the app bar — which
   is what happened once already. */
const webpAlpha = (file) => {
  const buf = require('fs').readFileSync(require('path').join(__dirname, '..', file));
  const riff = buf.toString('ascii', 0, 4) === 'RIFF';
  const webp = buf.toString('ascii', 8, 12) === 'WEBP';
  const at = buf.indexOf('VP8X');
  if (at === -1) return { riff, webp, alpha: null };
  return { riff, webp, alpha: Boolean(buf[at + 8] & 0x10) };
};

['/assets/csda-logo-260.webp', '/assets/csda-logo.webp'].forEach((file) => {
  const info = webpAlpha(file);
  ok(`${file} keeps its alpha channel`, info.riff && info.webp && info.alpha === true, JSON.stringify(info));
});

/* ── 7. Term artwork exists at every size the markup asks for ────────── */
section('7. Term artwork is present at every size');

const root = ROOT; // §7 predates the module-level aliases above

PROGRAM.terms.forEach((t) => {
  ['image', 'thumb', 'wide'].forEach((key) => {
    const file = require('path').join(root, t[key]);
    ok(
      `Term ${t.n} ${key}: ${t[key].split('/').pop()}`,
      fs.existsSync(file) && fs.statSync(file).size > 4000,
      `${t[key]} missing or suspiciously small`
    );
  });
  ok(`Term ${t.n} has a focal point for the crop`, /^center \d{1,3}%$/.test(t.focus || ''));
});

/* ── 8. The pool ─────────────────────────────────────────────────────── */
section('8. The pool captures a future term');

const { poolNotification, poolConfirmation } = require('../lib/templates.js');

const Phase = require('../lib/phase.js');
const future = PROGRAM.terms.find((t) => Phase.of(t).joinable);
const poolMessage = poolNotification({
  term: future,
  studentName: 'Ana Bautista',
  parentPhone: '0917 123 4567',
  parentEmail: 'maria@example.com',
  studentEmail: 'ana@example.com',
  submittedAt: 'Nov 29, 2026'
});

ok('Pool email renders', typeof poolMessage.html === 'string' && poolMessage.html.length > 600);
ok(
  'Pool email names the term it is pooling for',
  poolMessage.html.includes(future.title) && poolMessage.html.includes(String(future.n))
);
ok('Pool email carries the parent phone', poolMessage.html.includes('0917 123 4567'));
ok('Pool email carries both emails', poolMessage.html.includes('maria@example.com') && poolMessage.html.includes('ana@example.com'));
ok(
  'Pool email has a tap-to-call link with the country code',
  poolMessage.html.includes('tel:+639171234567'),
  (poolMessage.html.match(/tel:[^"']+/) || ['none'])[0]
);
ok(
  'Pool email has its own reference prefix',
  /^BCP-/.test(poolMessage.reference),
  poolMessage.reference
);
ok(
  'No pool entry can target a term that is already taking enrollments',
  !!future && !Phase.of(future).enrollable
);

/* The parent's acknowledgement. Before this existed the school was the only
   recipient, so someone who handed over their email heard nothing back —
   while the screen told them a registrar would call. */
const poolAck = poolConfirmation({
  term: future,
  studentName: 'Ana Bautista',
  parentPhone: '0917 123 4567',
  parentEmail: 'maria@example.com',
  submittedAt: 'Nov 29, 2026',
  reference: poolMessage.reference
});

ok(
  'The pool parent gets an acknowledgement, not just the school',
  poolAck.to === 'maria@example.com',
  'to=' + poolAck.to
);
ok(
  'The acknowledgement is not sent to the school as well',
  !String(poolAck.to).includes('horizonenrollments'),
  poolAck.to
);
ok(
  'The acknowledgement replies to the school, not to the parent',
  poolAck.replyTo === PROGRAM.school.email,
  String(poolAck.replyTo)
);
ok(
  'Both pool messages quote the same reference',
  poolAck.reference === poolMessage.reference,
  poolAck.reference
);
ok(
  'The acknowledgement tells the parent who to ring if we go quiet',
  poolAck.html.includes(PROGRAM.school.phoneDisplay) && poolAck.text.includes(PROGRAM.school.phoneDisplay),
  PROGRAM.school.phoneDisplay
);
ok(
  'The acknowledgement says the term has not opened',
  /not opened/i.test(poolAck.html),
  'states it plainly'
);
ok(
  'The acknowledgement does not promise an automatic notification',
  !/email you|notify you|alert you|we will email/i.test(poolAck.html),
  'no promise the system cannot keep'
);
ok(
  'The school copy still carries the internal call prompt the parent must not see',
  /Call the parent|when it does/i.test(poolMessage.html)
);
ok(
  'api/pool.js sends both messages in one round trip',
  (() => {
    const src = fs.readFileSync(path.join(ROOT, 'api', 'pool.js'), 'utf8');
    return src.includes('poolConfirmation(') && /Promise\.all/.test(src);
  })()
);

/* ── 9. Promo clock ──────────────────────────────────────────────────── */
section('9. The early-bird clock switches itself off');

ok('Open before January 3, 2027', Quote.earlyBirdOpen(new Date('2027-01-02T10:00:00+08:00')));
ok('Still open on January 3, 2027', Quote.earlyBirdOpen(new Date('2027-01-03T23:00:00+08:00')));
ok('Closed on January 4, 2027', !Quote.earlyBirdOpen(new Date('2027-01-04T10:00:00+08:00')));

/* ── 10. The enrollment clock ────────────────────────────────────────── */
section('10. The enrollment clock opens, warns, closes and rolls over');

const T1 = PROGRAM.terms[0];
const T2 = PROGRAM.terms[1];
const T3 = PROGRAM.terms[2];

/* A date helper so every assertion reads as a real day. */
const on = (d) => new Date(d + 'T10:00:00+08:00');
const phaseOn = (term, d) => Phase.of(term, on(d)).phase;
const ebOn = (term, d) => Phase.earlyBird(term, on(d));

/* ── The four windows ── */

ok(
  'A term is not enrollable before it is published',
  phaseOn(T2, '2026-12-01') === 'planned',
  phaseOn(T2, '2026-12-01')
);
ok(
  'A published term is enrollable',
  phaseOn(T1, '2026-12-01') === 'open',
  phaseOn(T1, '2026-12-01')
);
ok(
  'The 7-day notice starts exactly 7 days before session 1',
  phaseOn(T1, '2027-01-02') === 'late-window' && phaseOn(T1, '2027-01-01') === 'open',
  'Jan 1 = ' + phaseOn(T1, '2027-01-01') + ', Jan 2 = ' + phaseOn(T1, '2027-01-02')
);
ok(
  'A term that has started is in late enrollment, not closed',
  phaseOn(T1, '2027-01-09') === 'late',
  phaseOn(T1, '2027-01-09')
);
ok(
  'Enrollment shuts the day session 3 begins',
  phaseOn(T1, '2027-01-22') === 'late' && phaseOn(T1, '2027-01-23') === 'closed',
  'Jan 22 = ' + phaseOn(T1, '2027-01-22') + ', Jan 23 = ' + phaseOn(T1, '2027-01-23')
);
ok(
  'A closed term is never enrollable',
  !Phase.of(T1, on('2027-01-23')).enrollable && !Phase.of(T1, on('2027-02-20')).enrollable
);
ok(
  'A finished term is done, not closed',
  phaseOn(T1, '2027-03-07') === 'done',
  phaseOn(T1, '2027-03-07')
);

/* ── The notice is exactly 7 days wide ── */

const noticeDays = [];
for (let i = 0; i < 21; i += 1) {
  const d = Phase._isoUTC(Phase._addDays(new Date('2026-12-30T00:00:00Z'), i));
  if (Phase.of(T1, on(d)).notice) noticeDays.push(d);
}
ok(
  'The late notice shows on 7 days and no more',
  noticeDays.length === 7,
  noticeDays.length + ' days: ' + noticeDays[0] + ' → ' + noticeDays[noticeDays.length - 1]
);
ok(
  'The notice ends the day classes begin',
  noticeDays[noticeDays.length - 1] === '2027-01-08',
  noticeDays[noticeDays.length - 1]
);

/* ── The handover ── */

ok(
  'Term 2 alone is enrollable on the day Term 1 closes',
  !Phase.of(T1, on('2027-01-23')).enrollable && Phase.of(T2, on('2027-01-23')).enrollable
);
ok(
  'A term is published the day the previous term closes',
  Phase.publishedOn(T2) === Phase.closeDate(T1) && Phase.publishedOn(T2) === '2027-01-23',
  Phase.publishedOn(T2)
);
ok(
  'Term 3 is published the day Term 2 closes',
  Phase.publishedOn(T3) === Phase.closeDate(T2),
  Phase.publishedOn(T3)
);
ok(
  'Exactly one term is enrollable at a time',
  [on('2026-12-01'), on('2027-01-15'), on('2027-02-10'), on('2027-04-20')].every(
    (d) => PROGRAM.terms.filter((t) => Phase.of(t, d).enrollable).length <= 1
  )
);

/* ── The early bird runs 15 days from publication ── */

const ebT2 = ebOn(T2, '2027-01-23');
ok(
  'The early bird opens on publication day',
  ebT2.open && ebT2.publishedOn === '2027-01-23',
  ebT2.publishedOn + ' → ' + ebT2.closesOn
);
ok(
  'The early bird lasts 15 days inclusive',
  ebT2.closesOn === '2027-02-06',
  ebT2.closesOn
);
ok(
  'The early bird is live on its last day',
  ebOn(T2, '2027-02-06').open
);
ok(
  'The early bird is dead the day after',
  !ebOn(T2, '2027-02-07').open
);
ok(
  "Term 1 keeps the extended deadline families were shown",
  ebOn(T1, '2027-01-03').open && !ebOn(T1, '2027-01-04').open,
  ebOn(T1, '2027-01-04').closesOn
);
ok(
  'A closed promo is not offered anywhere',
  !Quote.earlyBirdOpen(on('2027-01-04'), T1) && !Quote.earlyBirdOpen(on('2027-02-07'), T2)
);
ok(
  'The next term takes the promo over, not the closed one',
  Quote.earlyBirdOpen(on('2027-01-25')) && Phase.activeTerm(on('2027-01-25')).n === 2
);

/* ── Nobody can enroll in a shut term ── */

ok(
  'A closed term refuses the pool as well',
  !Phase.of(T1, on('2027-01-23')).joinable
);
ok(
  'Late entry pays the full fee — no promo applies',
  !Phase.earlyBird(T1, on('2027-01-15')).open && PROGRAM.fees.singleTerm === 5200
);
ok(
  'Every term has a resolvable publication date',
  PROGRAM.terms.every((t) => /^\d{4}-\d{2}-\d{2}$/.test(Phase.publishedOn(t)))
);

/* ── 11. Elements that hide themselves stay hidden ───────────────────── */
section('11. Every self-hiding element beats its own display rule');

const css = fs.readFileSync(path.join(ROOT, 'assets/css/style.css'), 'utf8');
const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');

/* Any element carrying `hidden` that also gets a `display` from a class rule
   will stay visible unless the rule is restated for [hidden]. The late notice
   shipped exactly this bug: an empty bar sat on Home for the 355 days a year
   outside the 7-day window. */
const hiddenTags = html.match(/<[a-z]+[^>]*\shidden[\s>][^>]*>/g) || [];
const classed = hiddenTags
  .map((tag) => (tag.match(/class="([^"]+)"/) || [])[1])
  .filter(Boolean)
  .flatMap((c) => c.split(/\s+/))
  .filter(Boolean);

const guarded = new Set(
  (css.match(/\.([a-z0-9_-]+)\[hidden\]/g) || []).map((m) =>
    m.replace('.', '').replace('[hidden]', '')
  )
);

/* Classes that already set display and have no [hidden] guard. */
const risky = [...new Set(classed)]
  .filter((c) => new RegExp('\\.' + c + '\\s*\\{[^}]*display:').test(css))
  .filter((c) => !guarded.has(c));

ok(
  'No hidden element keeps a display rule without a [hidden] guard',
  risky.length === 0,
  risky.length ? 'missing guard: .' + risky.join(', .') : 'all guarded'
);
ok('The late notice has its guard', guarded.has('notice'));
ok('The term stack has its guard', guarded.has('stack'));
ok('The screens have their guard', guarded.has('screen'));

/* ── 12. The confirmation email ───────────────────────────────────────── */
section('12. The confirmation email carries what was chosen and what was computed');

const reg = {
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
  siblingName: '',
  siblingGrade: '',
  legacy: false,
  quote: Quote.buildQuote({ planId: 'combo2', paymentPlanId: 'two', siblings: 0, testDrive: false }),
  planId: 'combo2',
  paymentPlanId: 'two',
  submittedAt: 'Dec 1, 2026'
};
const mail = studentConfirmation(reg);
const mailHtml = mail.html;
const mailText = mail.text;

ok('The confirmation renders', mailHtml.length > 5000);
ok('It echoes what the parent selected', mailHtml.includes('WHAT YOU SELECTED') || mailHtml.includes('What you selected'));
ok('It shows what was computed', /what we computed/i.test(mailHtml));
ok('The name on the record appears', mailHtml.includes('Mariel Bautista'));
ok('The mobile on the record appears', mailHtml.includes('0917 123 4567'));
ok('The notes are carried through', mailHtml.includes('Mild allergy to chalk dust'));

/* No raw markup anywhere — detailRow escaped a coloured figure in the first draft. */
ok(
  'No escaped markup leaks into the rendered email',
  !/&lt;span|&lt;strong/.test(mailHtml) && !/<span style="color:#025e46[^>]*>&lt;/.test(mailHtml),
  'found an escaped tag'
);

/* The arithmetic is the quote's, not a retyped figure. */
ok('The total matches the quote', mailHtml.includes(Quote.peso(reg.quote.total)));
ok('The list price matches', mailHtml.includes('10,400'));
ok('The discount figure matches', mailHtml.includes('1,300'));
ok(
  'A 12.5% plan is not rounded to 13%',
  mailHtml.includes('12.5%') && !mailHtml.includes('13% off'),
  'percent shown: ' + (mailHtml.match(/\d+(\.\d)?% off/g) || ['none']).join(', ')
);
ok(
  'The instalments match the quote',
  reg.quote.parts.every((part) => mailHtml.includes(Quote.peso(part.amount)))
);

/* The four resources, blank in data, must degrade to a sentence. */
['Class link', 'Software', 'Drive folder', 'Discord'].forEach((label) => {
  ok(
    `The ${label} row is present and never blank`,
    mailHtml.includes(label) && /sent by your registrar/i.test(mailHtml)
  );
});
ok(
  'No placeholder URL is printed for an unset resource',
  !/href="(?!https?:\/\/|mailto:|tel:)[^"]*"/.test(mailHtml)
);

/* The hotline must come from data, not be retyped. */
ok('The hotline number is the one in data', mailHtml.includes(PROGRAM.school.phoneDisplay));
ok('The hotline names the registrars', mailHtml.includes('Noelle Quitos') && mailHtml.includes('Jofel Valencia'));
ok('The hotline carries a dialable link', mailHtml.includes('tel:+639257874791'));

/* Both registrars, both dialable. A name without its own number sends the
   parent back to the person they did not ask for. */
PROGRAM.school.contacts.forEach((c) => {
  ok(
    `The hotline carries a dial link for ${c.name}`,
    mailHtml.includes(`tel:${c.phoneDial}`) && mailHtml.includes(c.phone),
    `${c.phoneDial} missing`
  );
});
ok(
  'The plain-text hotline pairs each name with its number',
  mailText.includes(`Noelle Quitos on 0956 5977 279`) &&
    mailText.includes(`Jofel Valencia on ${PROGRAM.school.phoneDisplay}`),
  'a name is printed without its number'
);
ok('The hotline carries the inbox', mailHtml.includes(PROGRAM.school.email));
ok('The hotline carries Messenger', mailHtml.includes(PROGRAM.school.messenger));

/* The plain-text twin must agree with the HTML. */
ok('The plain-text twin carries the total', mailText.includes(Quote.peso(reg.quote.total)));
ok('The plain-text twin carries the hotline', mailText.includes(PROGRAM.school.phoneDisplay));
ok('The plain-text twin carries the resources', /Class link:/.test(mailText));
ok('The plain-text twin carries the absence route', /ABSENCE/.test(mailText));

/* ── 13. The kicker is never wrapped twice ───────────────────────────── */
section('13. Term kickers carry their own parentheses');

const poolMail = require('../lib/templates.js').poolNotification({
  term: PROGRAM.terms[1],
  studentName: 'Mariel Bautista',
  parentPhone: '0917 123 4567',
  parentEmail: 'maria.bautista@example.com',
  studentEmail: '',
  submittedAt: 'Dec 1, 2026'
});

PROGRAM.terms.forEach((t) => {
  const doubled = new RegExp('\\(' + t.kicker.replace(/[()]/g, '\\$&').replace(/^\(/, '\\(') + '\\)');
  ok(
    `Term ${t.n} kicker is not double-wrapped`,
    !poolMail.html.includes('((' + t.kicker.replace(/^\(/, '') + ')'),
    'kicker: ' + t.kicker
  );
});
ok(
  'The pool email still names the kicker',
  poolMail.html.includes('(Create It!)'),
  (poolMail.html.match(/Term 2 · Illustrated?[^<]*/) || ['none'])[0]
);

/* ── 14. The sample emails on disk are current ───────────────────────── */
section('14. The published email samples match the live templates');

const sampleDir = path.join(ROOT, 'samples');
const samples = fs.existsSync(sampleDir) ? fs.readdirSync(sampleDir).filter((f) => f.endsWith('.html')) : [];

ok('The samples directory exists', samples.length > 0, samples.length + ' files');
/* index.html is a hand-written landing page, not a rendered sample. */
const renderedSamples = samples.filter((f) => f !== 'index.html');
ok(
  'Every rendered sample carries its subject line',
  renderedSamples.length > 0 &&
    renderedSamples.every((f) => /<b>Subject:<\/b>/.test(fs.readFileSync(path.join(sampleDir, f), 'utf8'))),
  renderedSamples.filter((f) => !/<b>Subject:<\/b>/.test(fs.readFileSync(path.join(sampleDir, f), 'utf8'))).join(', ') ||
    'all present'
);
ok(
  'No sample prints a placeholder URL',
  renderedSamples.every((f) => {
    const body = fs.readFileSync(path.join(sampleDir, f), 'utf8');
    return !/href="(#|javascript:|about:)/.test(body);
  })
);
ok(
  'The enrollment sample is the one the template produces today',
  (() => {
    const file = path.join(sampleDir, '1-enrollment-confirmation.html');
    if (!fs.existsSync(file)) return false;
    const body = fs.readFileSync(file, 'utf8');
    return body.includes('Mariel Bautista') && body.includes('BCR-K4M2-9XQZ') && /what we computed/i.test(body);
  })()
);
ok(
  'The samples index lists every file',
  (() => {
    const idx = path.join(sampleDir, 'index.html');
    if (!fs.existsSync(idx)) return false;
    const body = fs.readFileSync(idx, 'utf8');
    return samples.filter((f) => f !== 'index.html').every((f) => body.includes(f));
  })()
);

/* ── 15. Payment, Discord and email structure ────────────────────────── */
section('15. Payment details, the Discord hop, and no broken email markup');

const pay = PROGRAM.payment;

ok('The bank is named', pay.bank.name === 'Security Bank Corporation', pay.bank.name);
ok('The account name is the school', /Cordillera School of Digital Arts/.test(pay.bank.accountName));
ok(
  'The account number is exact',
  pay.bank.accountNumber === '0000007820893',
  pay.bank.accountNumber
);
ok(
  'The call to the registrar comes before any payment step',
  /Call the registrar/.test(pay.steps[0]) && /deposit|transfer/i.test(pay.steps.join(' '))
);
ok(
  'A warning against paying first is present',
  /do not send money|before you have spoken/i.test(pay.warning)
);

const confMail = require('../lib/templates.js').studentConfirmation(reg);

ok('The confirmation carries the bank', confMail.html.includes('Security Bank Corporation'));
ok('The confirmation carries the account number', confMail.html.includes('0000007820893'));
ok('The confirmation carries the call-first warning', /before you send money/i.test(confMail.html));
ok(
  'The confirmation tells them to reply with a screenshot',
  /screenshot/i.test(confMail.html) && /reply/i.test(confMail.html)
);
ok(
  'The payment block comes after the seat is confirmed by call',
  confMail.html.indexOf('registrar has called and confirmed the seat') <
    confMail.html.indexOf('Security Bank Corporation')
);
ok(
  'The plain-text twin carries the bank too',
  mailText.includes('Security Bank Corporation') && mailText.includes('0000007820893')
);

/* Discord: configured, and reached through the hop rather than printed raw. */
ok(
  'The Discord invite is configured',
  /^https:\/\/discord\.gg\/[A-Za-z0-9]+$/.test(PROGRAM.resources.discord),
  PROGRAM.resources.discord
);
ok(
  'The email links the hop, not the raw invite',
  confMail.html.includes('/go/discord') && !confMail.html.includes('discord.gg/auw6AT5pXV')
);
ok('The hop has a handler', fs.existsSync(path.join(ROOT, 'api/go-discord.js')));
ok('The class hop has a handler', fs.existsSync(path.join(ROOT, 'api/go-class.js')));

/* A blank class link must stay a sentence, never a 404 button. */
ok(
  'A blank class link is not turned into a link',
  !PROGRAM.resources.classLink && !confMail.html.includes('/go/class')
);

/* ── Structural: an emailed table must never nest directly in another ──
   A <table> placed straight inside a parent table, with no <td> between
   them, is invalid and the browser hoists it out of the 600px card. That is
   exactly what happened to "what we computed" in the first build. */
const rendered = require('../lib/templates.js');
const structural = [
  ['confirmation', confMail.html],
  ['pool', require('../lib/templates.js').poolNotification({
    term: PROGRAM.terms[1],
    studentName: 'A B',
    parentPhone: '0917 123 4567',
    parentEmail: 'a@b.com',
    studentEmail: '',
    submittedAt: 'x'
  }).html],
];

structural.forEach(([name, body]) => {
  ok(
    `No table nests directly inside another (${name})`,
    !/<table[^>]*>\s*<table/i.test(body),
    'found <table> immediately followed by <table>'
  );
});

/* ── 16. The samples are reproducible ────────────────────────────────────
   They used to carry a freshly generated reference on every build, so
   `node samples/build.js` dirtied the tree even when nothing had changed —
   which makes a real drift indistinguishable from noise. */
section('16. Rebuilding the samples twice produces the same bytes');

const crypto = require('crypto');
const sampleFiles = fs
  .readdirSync(path.join(ROOT, 'samples'))
  .filter((f) => f.endsWith('.html'))
  .sort();

const digest = () =>
  sampleFiles
    .map((f) => crypto.createHash('sha1').update(fs.readFileSync(path.join(ROOT, 'samples', f))).digest('hex'))
    .join('|');

/* Build twice here rather than comparing against whatever is on disk: this
   assertion is about reproducibility, not staleness. §14 owns staleness. */
const buildSamples = () =>
  require('child_process').execFileSync(process.execPath, [path.join(ROOT, 'samples', 'build.js')], {
    stdio: 'ignore'
  });

buildSamples();
const before = digest();
buildSamples();
const after = digest();

ok('A rebuild is byte-identical', before === after, 'build.js still emits random values');
ok('Every sample carries a pinned reference', sampleFiles.every((f) => {
  const body = fs.readFileSync(path.join(ROOT, 'samples', f), 'utf8');
  return !/BC[PRA]-[A-Z0-9]{5}-[A-Z0-9]{4}/.test(body) || /-K4M2-9XQZ/.test(body);
}));

/* ── 17. The reply instruction is safe to give ───────────────────────────
   The family email tells a parent to reply with their payment screenshot.
   That is only a usable instruction if Reply goes to the school. If the
   Reply-To ever drifts back to the sender or the parent, the parent follows
   the instructions and their receipt goes nowhere. */
section('17. A reply to the confirmation reaches the school');

const family = require('../lib/templates.js').studentConfirmation(reg);
const school = require('../lib/templates.js').schoolNotification({ ...reg, legacy: false });

ok(
  'The confirmation replies to the school inbox',
  family.replyTo === PROGRAM.school.email,
  family.replyTo || '(no reply-to set)'
);
ok(
  'The confirmation is addressed to the parent',
  family.to === reg.parentEmail,
  family.to
);
ok(
  'The school copy replies to the parent',
  school.replyTo === reg.parentEmail,
  school.replyTo || '(no reply-to set)'
);
ok(
  'Both directions go to somebody a human reads',
  [family.replyTo, school.replyTo].every((a) => a && a.includes('@'))
);
ok(
  'The reply instruction is in the email that carries it',
  /Reply to this email/i.test(family.html) && /Reply to this email/i.test(family.text)
);
ok(
  'The site does not tell anyone to reply to an email they cannot see',
  !/reply to this email/i.test(JSON.stringify(PROGRAM.payment.stepsSite))
);

/* The email names both registrars with both numbers, so a parent who calls
   gets the person they asked for. */
ok(
  'Both registrars and both numbers are in the confirmation',
  PROGRAM.school.contacts.every((c) => family.html.includes(c.name) && family.html.includes(c.phone))
);

/* ── 18. Deliverability: the message a filter actually reads ─────────────
   Inbox-versus-spam cannot be asserted — no test can know what Gmail decides.
   What CAN be asserted is that the message carries the things a filter needs
   and none of the things known to sink it. That is the difference between a
   hope and a control. */
section('18. Every email carries a plain-text part, and the sender is real');

const EM = require('../lib/email.js');
const emailCfg = EM.getConfig();

/* A shared resend.dev address is Resend's own, not the school's. Sending an
   enrollment confirmation from it is a spam filing waiting to happen. */
ok(
  'The sender is never a shared resend.dev address',
  !/resend\.dev$/i.test(EM.splitAddress(EM.resolveResendFrom({ ...emailCfg, resendFrom: '' })).email || ''),
  'the fallback sender is onboarding@resend.dev'
);
ok(
  'Without RESEND_FROM the fallback sender is the school address',
  EM.splitAddress(EM.resolveResendFrom({ fromName: 'CSDA', user: '', resendFrom: '' })).email ===
    PROGRAM.school.email
);
ok(
  'A configured RESEND_FROM still wins',
  EM.splitAddress(
    EM.resolveResendFrom({ fromName: 'CSDA', user: 'a@b.com', resendFrom: 'CSDA <enroll@csda.ph>' })
  ).email === 'enroll@csda.ph'
);

/* The text part: present, substantial, addressed, signed and opted out. */
const plainFamily = require('../lib/templates.js').studentConfirmation(reg);
const familyPlain = EM.buildPlainText({ ...plainFamily, to: reg.parentEmail, config: emailCfg });
const schoolPlain = EM.buildPlainText({
  ...school,
  to: emailCfg.schoolEmail,
  config: emailCfg
});

ok('The family plain-text part exists', familyPlain.length > 600, `${familyPlain.length} chars`);
ok(
  'The family plain-text part greets the parent by name',
  /^Hello [A-Z][a-z]+,\n\n/.test(familyPlain),
  familyPlain.split('\n')[0]
);
ok(
  'The plain-text part carries the figures a filter and a parent both need',
  familyPlain.includes('₱9,100') && familyPlain.includes('BCR-'),
  'total or reference missing'
);
ok(
  'The plain-text part is signed by the school',
  familyPlain.includes(PROGRAM.school.name) &&
    familyPlain.includes(PROGRAM.school.email) &&
    familyPlain.includes(PROGRAM.school.phoneDisplay)
);
ok(
  'The family plain-text part says why they are receiving it',
  /You receive this because/i.test(familyPlain) && /not you/i.test(familyPlain)
);
ok(
  'The school copy reads as an operational notice, not a newsletter',
  /operational notification/i.test(schoolPlain) && !/You receive this because someone/i.test(schoolPlain)
);
ok(
  'The school copy does not greet the school by name',
  !/^Hello /.test(schoolPlain),
  schoolPlain.split('\n')[0]
);
ok(
  'No plain-text part is empty and none repeats a blank line more than once',
  [familyPlain, schoolPlain].every((t) => t.trim().length > 0 && !/\n{3}/.test(t))
);

/* List-Unsubscribe: what a provider wants to see before trusting a sender with
   the inbox. Absent on the school's own operational notice, where it would be
   a promise the school cannot keep. */
const familyHeaders = EM.unsubscribeHeaders({ ...plainFamily, reason: 'student-confirmation' }, emailCfg);
ok(
  'A family email carries List-Unsubscribe pointing at a real inbox',
  /^<mailto:.+@.+>$/.test(familyHeaders['List-Unsubscribe'] || ''),
  familyHeaders['List-Unsubscribe']
);
/* RFC 8058: one-click is only valid when List-Unsubscribe carries an HTTP(S)
   URL to POST to. This app has no unsubscribe endpoint and stores nothing
   server-side, so it must not advertise the capability. The previous version
   of this check required the header unconditionally, which pinned a malformed
   claim in place. */
ok(
  'With no HTTP endpoint, one-click is not advertised',
  !familyHeaders['List-Unsubscribe-Post'],
  'List-Unsubscribe-Post must be absent when List-Unsubscribe is a mailto'
);
ok(
  'Any one-click claim would name an HTTP URL to POST to',
  !familyHeaders['List-Unsubscribe-Post'] ||
    /https?:\/\//.test(familyHeaders['List-Unsubscribe'] || ''),
  familyHeaders['List-Unsubscribe']
);
ok(
  'The mailto target is a real inbox a person can act on',
  /^<mailto:[^@]+@[^>]+>$/.test(familyHeaders['List-Unsubscribe'] || ''),
  familyHeaders['List-Unsubscribe']
);
ok(
  'The school copy offers no unsubscribe it cannot honour',
  Object.keys(EM.unsubscribeHeaders({ ...school, reason: 'school-notification' }, emailCfg)).length === 0
);

/* The greeting must not be a mangled address. */
ok(
  'A name is derived from an address only as a fallback',
  EM.humanNameFromEmail('maria.bautista@example.com') === 'Maria Bautista',
  EM.humanNameFromEmail('maria.bautista@example.com')
);
ok(
  'A role address is never greeted as a person',
  ['no-reply@x.com', 'enrollments@x.com', 'admin@x.com', 'j+dela@x.com'].every(
    (a) => EM.humanNameFromEmail(a) === ''
  ),
  'a machine address would read "Hello No Reply"'
);

/* Misconfiguration must be loud, not silent. */
const problems = EM.deliverabilityReport({ ...emailCfg, dryRun: false, user: '', pass: '' });
ok('A missing SMTP credential is reported as a problem', problems.length >= 1, JSON.stringify(problems));

/* ── 19. The envelope, and the truth told to the browser ─────────────────
   Two bugs got past this suite because nothing here ever looked at what a
   transport is actually handed, or at what the browser is told when one of
   the two emails fails:
     · `cc` was carried in the envelope object and dropped by the SMTP path,
       so a second registrar was silently never copied.
     · A failed *registrar* copy made the parent's confirmation screen say the
       email might not arrive, and offer to re-send it — while it was already
       in their inbox.
   These assert both, without sending anything. */
section('19. The envelope is honoured, and the browser is told the truth');

const EMAIL = require('../lib/email.js');

/* Capture what each provider would put on the wire, by swapping the transport
   factory for one call. */
const captured = { smtp: [], resend: [] };

const realRequire = require('module').prototype.require;
const fakeTransport = {
  sendMail(o) {
    captured.smtp.push(o);
    return Promise.resolve({ messageId: 'check-1' });
  }
};

const Module = require('module');
const originalLoad = Module._load;
Module._load = function patched(request) {
  if (request === 'nodemailer') return { createTransport: () => fakeTransport };
  return originalLoad.apply(this, arguments);
};

/* Clear the module-level transport cache so the stub is used. */
delete require.cache[require.resolve('../lib/email.js')];
const EM2 = require('../lib/email.js');

process.env.SMTP_USER = 'horizonenrollments.csda@gmail.com';
process.env.SMTP_PASS = 'x';
process.env.EMAIL_PROVIDER = 'smtp';
process.env.ADMIN_EMAILS = 'second.registrar@csda.example';
delete process.env.EMAIL_DRY_RUN;

/* The suite is synchronous up to here, and stays synchronous: the send is
   awaited at the bottom so `ok()` still tallies into the same run. */
const sendPromise = EM2.sendMail({
  to: 'parent@example.com',
  cc: 'second.registrar@csda.example',
  replyTo: 'horizonenrollments.csda@gmail.com',
  subject: 'Check',
  html: '<p>Hello</p>',
  text: 'Hello',
  kind: 'school',
  reason: 'check'
});

/* ── 20. The confirmation screen points at the spam folder ───────────────
   The one place a parent learns to check Spam is the screen they land on the
   moment they enroll. It must say so, it must be tied to whether anything was
   actually sent, and it must not push the reference number down. */
section('20. The confirmation screen says where else to look');

const htmlSrc = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const cssSrc = fs.readFileSync(path.join(ROOT, 'assets', 'css', 'style.css'), 'utf8');
const jsSrc = fs.readFileSync(path.join(ROOT, 'assets', 'js', 'app.js'), 'utf8');

ok('The confirmation screen has a spam note', /id="doneSpam"/.test(htmlSrc));
ok(
  'It names both places mail hides',
  /Spam/.test(htmlSrc) && /Promotions/.test(htmlSrc)
);
ok(
  'It says what to do about it',
  /Not spam/.test(htmlSrc.replace(/<[^>]+>/g, ''))
);
ok('The note starts hidden', /id="doneSpam"[\s\S]{0,40}hidden/.test(htmlSrc) || /hidden[\s\S]{0,20}id="doneSpam"/.test(htmlSrc));
ok(
  'Its hidden state cannot be beaten by a display rule',
  /\.done__spam\[hidden\]\s*\{[^}]*display:\s*none/.test(cssSrc),
  'a class display would win over [hidden]'
);
ok(
  'It is shown only when the confirmation was sent',
  /spam\.hidden\s*=\s*!data\.emailSent/.test(jsSrc),
  'the note must not send a parent hunting for mail that was never sent'
);
ok(
  'The note sits above the reference number',
  htmlSrc.indexOf('id="doneSpam"') < htmlSrc.indexOf('class="done__ref"')
);

/* ── 21. The legal pages match their source, and are linked ──────────────
   terms.html and privacy.html are rendered from TERMS.md and PRIVACY.md by
   scripts/build-docs.js. Two copies of a legal document is how they drift;
   this re-renders and compares bytes, so an edit to the markdown without a
   rebuild fails here rather than shipping a stale page. */
section('21. The legal pages are current and reachable');

const docsBuild = require('./build-docs.js');

ok(
  'terms.html and privacy.html both exist',
  docsBuild.DOCS.every((d) => fs.existsSync(path.join(ROOT, d.html))),
  docsBuild.DOCS.map((d) => d.html).join(', ')
);

docsBuild.DOCS.forEach((d) => {
  const onDisk = fs.readFileSync(path.join(ROOT, d.html), 'utf8');
  const fresh = docsBuild.render(d);
  ok(
    `${d.html} is up to date with ${d.md}`,
    onDisk === fresh,
    onDisk === fresh ? 'byte-identical' : 'STALE — run `node scripts/build-docs.js`'
  );
});

ok(
  'The site links to both legal pages',
  htmlSrc.includes('href="terms.html"') && htmlSrc.includes('href="privacy.html"'),
  'terms.html + privacy.html'
);

/* The facts that must never drift out of the published pages, checked
   against program data rather than against the prose. */
const termsPage = fs.readFileSync(path.join(ROOT, 'terms.html'), 'utf8');
const privacyPage = fs.readFileSync(path.join(ROOT, 'privacy.html'), 'utf8');

ok(
  'terms.html states the refund rule the quote computes',
  termsPage.includes('50%') && /3rd session/i.test(termsPage)
);
ok(
  'terms.html carries both registrar numbers',
  PROGRAM.school.contacts.every((c) => termsPage.includes(c.phone)),
  PROGRAM.school.contacts.map((c) => c.phone).join(' · ')
);
ok(
  'terms.html says a seat is not booked until a registrar calls',
  /not a booking|not reserved until/i.test(termsPage)
);
ok(
  'terms.html carries the real bank account, not a placeholder',
  termsPage.includes('0000007820893') && !/000000000000/.test(termsPage)
);
ok(
  'privacy.html cites the statute that actually applies',
  /10173/.test(privacyPage) && /Data Privacy Act/i.test(privacyPage)
);
ok(
  'privacy.html states that nothing is stored server-side',
  /no database|not written to a database|nothing is stored/i.test(privacyPage)
);
ok(
  'privacy.html discloses the absence of cookies and analytics',
  /no cookies/i.test(privacyPage)
);
ok(
  'Neither page claims to have been reviewed by counsel',
  /draft for legal review/i.test(termsPage) && /draft for legal review/i.test(privacyPage),
  'an unreviewed policy published as final is its own exposure'
);

/* ── 22. The payment sequence strip matches the steps it summarises ──────
   .pay-flow is a short label per step. A label with no step, or a step with
   no label, means the scannable version is lying about the order. */
section('22. The payment sequence cannot drift from the payment steps');

{
  const pay = PROGRAM.payment;
  const flow = pay.stepsFlow || [];
  const site = pay.stepsSite && pay.stepsSite.length ? pay.stepsSite : pay.steps;

  ok('The sequence strip exists', flow.length > 0, flow.length + ' labels');
  ok(
    'Every step has a label',
    flow.length === site.length,
    `${flow.length} labels vs ${site.length} steps`
  );
  ok(
    'The first step is Call — the call-before-you-pay rule, in one word',
    flow[0] === 'Call',
    flow[0]
  );
  ok(
    'The last step is Reply — payment is only matched once we have it',
    flow[flow.length - 1] === 'Reply',
    flow[flow.length - 1]
  );
  ok(
    'The page renders the strip above the collapsed panel',
    /id="payFlow"/.test(htmlSrc) &&
      htmlSrc.indexOf('id="payFlow"') < htmlSrc.indexOf('id="paySteps"')
  );
  ok(
    'The strip is drawn from program data, not typed into the page',
    /stepsFlow/.test(jsSrc)
  );
}

/* ── 23. The fonts are ours ──────────────────────────────────────────────
   Self-hosting removes a third-party request that runs before first paint
   and tells a font CDN a visitor arrived. The subsets matter: latin-ext is
   what carries U+20B1, the peso sign, and this site prints it on every
   price — dropping that file would silently push every amount into a
   fallback face. */
section('23. The fonts are self-hosted, peso sign included');

{
  const fontsCss = path.join(ROOT, 'assets', 'fonts', 'fonts.css');
  const faces = fs.existsSync(fontsCss) ? fs.readFileSync(fontsCss, 'utf8') : '';

  ok('A shared fonts.css exists', faces.includes('@font-face'));
  ok(
    'index.html makes no request to a font CDN',
    !/fonts\.googleapis|fonts\.gstatic/.test(htmlSrc),
    'Google Fonts removed'
  );
  ok(
    'The legal pages make no request to a font CDN either',
    !/fonts\.googleapis|fonts\.gstatic/.test(
      ['terms.html', 'privacy.html']
        .map((f) => (fs.existsSync(path.join(ROOT, f)) ? fs.readFileSync(path.join(ROOT, f), 'utf8') : ''))
        .join('')
    )
  );
  ok(
    'Both faces the stylesheet asks for are declared',
    /font-family: 'Archivo'/.test(faces) && /font-family: 'Inter'/.test(faces)
  );
  ok(
    'The declared names match the tokens the stylesheet uses',
    /--display: 'Archivo'/.test(cssSrc) && /--sans: 'Inter'/.test(cssSrc)
  );
  ok(
    'Fraunces is no longer requested anywhere — --serif had no uses',
    !/Fraunces/.test(htmlSrc) && !/fonts\.googleapis/.test(htmlSrc)
  );

  const files = ['archivo-latin-wdth-normal.woff2', 'archivo-latin-ext-wdth-normal.woff2',
                 'inter-latin-wght-normal.woff2', 'inter-latin-ext-wght-normal.woff2'];
  const missing = files.filter((f) => !fs.existsSync(path.join(ROOT, 'assets', 'fonts', f)));
  ok('All four font files are present', missing.length === 0, missing.join(', ') || files.length + ' files');

  ok(
    'The latin-ext subset is shipped — it carries the peso sign U+20B1',
    faces.includes('latin-ext') && /U\+20A0-20AB,U\+20AD-20C0/.test(faces),
    'without it every price falls back to a system font'
  );
  ok(
    'Archivo keeps its width axis — .hero__title sets font-stretch: 115%',
    /font-stretch:\s*62%\s+125%/.test(faces) && /font-stretch:\s*115%/.test(cssSrc)
  );
  ok(
    'font-display: swap is set, so text never renders invisible while loading',
    (faces.match(/font-display: swap/g) || []).length >= 4
  );
}

section('25. Focus rings are drawn inside the containers that clip');

{
  /* The global ring is 3px of outline at a 2px offset — 5px of reach.
     `.acc` clips at its padding box so content cannot escape its 16px
     corner, and the summary sits flush against it (gap 0), so a ring drawn
     outside was cut on three sides and read as an underline rather than a
     ring. `.tab` had the same problem along the bottom of `.phone`: the tab
     bar only pads its bottom with env(safe-area-inset-bottom), which is 0
     without a home indicator, leaving the tab flush with the frame. Both now
     draw the ring inside, where offset + width lands at -1px. */
  const ring = /:focus-visible\s*\{\s*outline:\s*([\d.]+)px\s+solid/.exec(cssSrc);
  const ringW = ring ? parseFloat(ring[1]) : NaN;
  ok('The global focus ring width is declared once', Number.isFinite(ringW), 'expected 3px');

  /* A ring fits when its outer edge (offset + width) is at or inside the
     element's own border box — then no ancestor can clip it. */
  const fits = (re) => {
    const m = re.exec(cssSrc);
    if (!m) return { pass: false, detail: 'rule missing' };
    const reach = parseFloat(m[1]) + ringW;
    return { pass: reach <= 0, detail: `offset ${m[1]}px + ${ringW}px = ${reach}px` };
  };

  const acc = fits(/\.acc > summary:focus-visible\s*\{[^}]*outline-offset:\s*(-?[\d.]+)px/s);
  ok('The accordion summary ring lands inside the clipping card', acc.pass, acc.detail);

  const tab = fits(/\.tab:focus-visible\s*\{[^}]*outline-offset:\s*(-?[\d.]+)px/s);
  ok('The tab ring lands inside .phone', tab.pass, tab.detail);

  ok(
    '.acc still clips — the summary fix is calibrated to that',
    /\.acc\s*\{[^}]*overflow:\s*hidden/s.test(cssSrc)
  );
  ok(
    '.phone still clips — the tab fix is calibrated to that',
    /\.phone\s*\{[^}]*overflow:\s*hidden/s.test(cssSrc)
  );
  ok(
    'The tab bar only pads its bottom with the safe-area inset, so without one a tab sits flush',
    /padding-bottom:\s*env\(safe-area-inset-bottom\)/.test(cssSrc)
  );
}

section('26. The wide layout: full-bleed frame, top navigation, tablet & desktop grids');

{
  /* The relayout ships as a handful of media blocks. Collect every block
     whose prelude matches a query exactly, so these assertions test the
     rules that actually ship — not a comment. */
  const blocks = (query) => {
    const out = [];
    const re = /@media([^\{]*)\{/g;
    let m;
    while ((m = re.exec(cssSrc))) {
      let depth = 1;
      let i = re.lastIndex;
      while (i < cssSrc.length && depth > 0) {
        if (cssSrc[i] === '{') depth++;
        else if (cssSrc[i] === '}') depth--;
        i++;
      }
      if (m[1].trim() === query) out.push(cssSrc.slice(re.lastIndex, i - 1));
      re.lastIndex = i;
    }
    return out.join('\n');
  };

  const rule = (src, sel) => {
    const m = new RegExp(sel + '\\s*\\{([^}]*)\\}').exec(src);
    return m ? m[1] : null;
  };

  const wide = blocks('(min-width: 700px)');
  ok('The wide gate exists — 700px, the same gate the frame has always had', wide.length > 0);

  /* The frame: full bleed at the gate — the viewport, not a card. */
  const phoneRules = [...wide.matchAll(/\.phone\s*\{([^}]*)\}/g)].map((m) => m[1]);
  const frame = phoneRules.find((r) => /width\s*:/.test(r));
  ok('Full bleed: the frame is the viewport — width: 100%, no px cap',
    !!frame && /width:\s*100%/.test(frame) && !/min\(/.test(frame),
    frame ? frame.replace(/\s+/g, ' ').trim().slice(0, 90) : 'no width rule in the gate'
  );
  ok('The card is gone at the gate — no radius, no shadow, height fills the dvh',
    phoneRules.some((r) => /border-radius:\s*0/.test(r) && /box-shadow:\s*none/.test(r)) &&
    phoneRules.some((r) => /height:\s*100dvh/.test(r)));
  ok('The shell stops padding at the gate — nothing between the app and the viewport edge',
    (() => { const s = rule(wide, '\\.app-shell'); return !!s && /padding:\s*0/.test(s) && /background:\s*var\(--paper\)/.test(s); })());
  ok('The card caption stays hidden — no fixed note floating over the full-bleed app',
    !/\.shell-note\s*\{\s*display:\s*block/.test(wide));

  /* Navigation (R34): bottom bar ≤768, ONE sticky top bar >768, no rail. */
  const top = blocks('(min-width: 768px)');
  ok('The top-navigation gate exists at 768px — width-only, no orientation (R35)', top.length > 0);
  const topPhone = rule(top, '\\.phone');
  ok('At >768 the frame becomes a three-cell grid — brand | nav | utility, capped at 1400',
    !!topPhone && /display:\s*grid/.test(topPhone) &&
    /grid-template-columns:\s*auto minmax\(0, 1fr\) auto/.test(topPhone) &&
    /max-width:\s*1400px/.test(topPhone) &&
    /grid-template-rows:\s*var\(--bar\)/.test(topPhone));
  const topTab = rule(top, '\\.tabbar');
  ok('The four tabs move into that top row — the same element, never a second bar',
    !!topTab && /grid-column:\s*2/.test(topTab) && /grid-row:\s*1/.test(topTab));
  ok('The top bar is sticky, z50 and bar-height, and drops the bottom safe-area',
    !!topTab && /position:\s*sticky/.test(topTab) && /top:\s*0/.test(topTab) &&
    /z-index:\s*50/.test(topTab) && /height:\s*var\(--bar\)/.test(topTab) &&
    !/env\(safe-area-inset-bottom\)/.test(topTab));
  ok('The viewport spans all three cells below the bar',
    /\.viewport\s*\{[^}]*grid-column:\s*1\s*\/\s*4[^}]*grid-row:\s*2/.test(top));
  ok('The bar keeps one emphasis — berry Enroll tile below the gate, text tab plus a 44px pill above it',
    /tab--cta\s*\{[^}]*background:\s*var\(--berry\)/.test(cssSrc) &&
    !/tab--cta::before/.test(cssSrc) &&
    /tab--cta span\s*\{[^}]*color:\s*#fff/.test(cssSrc) &&
    /\.tabbar svg\s*\{\s*display:\s*none/.test(top) &&
    /\.tab--cta,\s*\.tab--cta span[\s\S]*?\{[^}]*background:\s*none/.test(top) &&
    /\.top-utility\s*\{[^}]*height:\s*44px[^}]*padding:\s*0 18px[^}]*border-radius:\s*10px/.test(top));
  ok('The bottom bar keeps its base below the gate — 60px + safe area, the only bar ≤767 (R35)',
    /\.tabbar\s*\{[^}]*height:\s*calc\(var\(--tabs\) \+ env\(safe-area-inset-bottom\)\)/.test(cssSrc));
  ok('No rail anywhere — the landscape rail gate and its var(--rail) grid are gone',
    !/@media \(min-width: 700px\) and \(orientation: landscape\)/.test(cssSrc) &&
    !/grid-template-columns:\s*var\(--rail\)/.test(cssSrc) &&
    !/left:\s*var\(--rail\)/.test(cssSrc));

  /* Measure and the button's note. */
  const measure = /screen-lede[^{]*\{([^}]*)\}/.exec(wide);
  ok('Prose is capped at the wide gate (640px ≈ 75 characters)',
    !!measure && /max-width:\s*640px/.test(measure[1]));
  const note = rule(wide, '\\.cta-note');
  ok('The CTA note takes the button\u2019s measure so it stays under the button',
    !!note && /max-width:\s*460px/.test(note));

  /* Containers and reflows. */
  const tablet = blocks('(min-width: 768px)');
  ok('The tablet container — 1180 cap, centred, 24px sides',
    /\.pad\s*\{[^}]*max-width:\s*1180px[^}]*margin-inline:\s*auto[^}]*padding-inline:\s*24px/.test(tablet));
  ok('Term cards go 2\u00d72 at \u2265768 — exactly two columns, never auto-fit',
    /\.term-grid\s*\{[^}]*repeat\(2/.test(tablet));
  ok('Bundles go 2-up at \u2265768 with a 24px gutter',
    /\.bundle-list\s*\{[^}]*repeat\(2, minmax\(0, 1fr\)\)[^}]*gap:\s*24px/.test(tablet));
  ok('The eight sessions reflow to two columns',
    /\.sessions\s*\{[^}]*repeat\(2/.test(wide));
  const heroRules = [...wide.matchAll(/\.hero__art\s*\{([^}]*)\}/g)].map((m) => m[1]);
  ok('The hero artwork crops instead of stretching (object-fit: cover)',
    heroRules.some((r) => /object-fit:\s*cover/.test(r)),
    heroRules.length ? `${heroRules.length} rule(s) in the gate` : 'no rule in the gate'
  );

  /* The enrollment workspace. */
  const wizard = blocks('(min-width: 900px)');
  ok('At \u2265900px the wizard splits 62/38 \u2014 form left, summary right',
    /\.wizard\s*\{[^}]*display:\s*grid[^}]*grid-template-columns:\s*62fr 38fr/.test(wizard) &&
    /gap:\s*32px/.test(wizard));
  ok('The foot dissolves so the total can park in the right column',
    /\.wizard__foot\s*\{\s*display:\s*contents/.test(wizard));
  const total = rule(wizard, '\\.total-bar');
  ok('The total becomes a sticky summary card at top: 84px',
    !!total && /position:\s*sticky/.test(total) && /top:\s*84px/.test(total) &&
    /grid-column:\s*2/.test(total));
  ok('No full-width bottom total bar survives at \u2265900',
    !/grid-column:\s*1\s*\/\s*3/.test(wizard));
  ok('The reassurance badge ships hidden and appears only in the \u2265900 summary',
    /\.total-bar__reassure\s*\{\s*display:\s*none/.test(cssSrc) &&
    /\.total-bar__reassure\s*\{[^}]*display:\s*block/.test(wizard));
  const facts = blocks('(min-width: 1000px)');
  ok('The four facts go 4-up only at \u22651000px, where each cell beats the phone\u2019s 2\u00d72 (~213px once the shell stops padding)',
    /\.stat-grid\s*\{[^}]*repeat\(4/.test(facts));

  /* The desktop gate. */
  const desk = blocks('(min-width: 1024px)');
  ok('The desktop container — 1180 cap, 32px sides',
    /\.pad\s*\{[^}]*max-width:\s*1180px[^}]*padding-inline:\s*32px/.test(desk));
  ok('Term cards go four-up at \u22651024 \u2014 the tablet 2\u00d72 gives way',
    /\.term-grid\s*\{[^}]*repeat\(4/.test(desk));
  ok('The term detail reads as a 600px column on desktop',
    /\.stack \.pad\s*\{\s*max-width:\s*600px/.test(desk));
  ok('No horizontal scrollbar can exist \u2014 clip on html and body',
    /html\s*\{[^}]*overflow-x:\s*clip/.test(cssSrc) &&
    /body\s*\{[^}]*overflow-x:\s*clip/.test(cssSrc));

  const desk1400 = blocks('(min-width: 1400px)');
  ok('The desktop gate exists at \u22651400px \u2014 where the price rows take a measure',
    desk1400.length > 0);
  ok('Price rows take a 1100px measure instead of stretching across the column',
    /\.plans,\s*\.bundle-list\s*\{\s*max-width:\s*1100px/.test(desk1400));

  /* Paper. */
  const printPhone = rule(blocks('print'), '\\.phone');
  ok('Print renders the frame as a plain column',
    !!printPhone && /display:\s*block/.test(printPhone));

  /* The calibration the overlays depend on. */
  ok('The stack still starts from inset:0 — overlays are frame-anchored again',
    /\.stack\s*\{\s*position:\s*absolute;\s*inset:\s*0;/s.test(cssSrc));
  ok('The tablist no longer flips orientation \u2014 the rail it announced is gone',
    !/matchMedia\('\(min-width: 700px\) and \(orientation: landscape\)'\)/.test(jsSrc));
}

/* ── The landing page, per the R31 brief ───────────────────────────────── */

section('27. The landing page: header, home content, portrait');

{
  /* Header: logo and back only. The pushed stack header keeps its own
     kicker/title (the term detail must say what it is) — the assertion
     is scoped to the MAIN header element. */
  const mainBar = (/<header class="app-bar">[\s\S]*?<\/header>/.exec(htmlSrc) || [''])[0];
  ok('The header keeps the school logo', /class="app-bar__logo"/.test(mainBar));
  ok('The main header carries no title, eyebrow or 2027 pill',
    !/app-bar__title|app-bar__pill/.test(mainBar));
  ok('The app no longer writes to the removed header elements',
    !/appBarTitle|appBarKicker|appBarPill/.test(jsSrc) &&
    /Back to Home/.test(jsSrc) && !/Back to Terms/.test(jsSrc) && /stackOrigin = 'home'/.test(jsSrc) &&
    /screen === 'home' \|\| screen === 'done' \|\| screen === 'terms'/.test(jsSrc));

  /* The landing page's two removals. */
  ok('The term boxes are off the landing page — the home cards are the doors now',
    !/id="homeTerms"/.test(htmlSrc) && !/The year, term by term/.test(htmlSrc));
  ok('The inquiry card is off the landing page — Help keeps the registrars',
    !/id="inquiryHome"/.test(htmlSrc) && /id="contactWho"/.test(htmlSrc));

  /* The second door is gone: one primary CTA, cards open a syllabus. */
  ok('No text link under Reserve — one primary CTA, no Terms tab, home cards open a term',
    !/id="exploreTerms"/.test(htmlSrc) && !/class="text-link"/.test(htmlSrc) &&
    /Reserve a Creative Seat/.test(htmlSrc) && !/data-screen-go="terms"/.test(htmlSrc) &&
    /data-term="1"/.test(htmlSrc) && /data-term="4"/.test(htmlSrc) &&
    !/class="term-chip[^"]*"[^>]*data-screen-go="terms"/.test(htmlSrc));

  /* Art-to-title distance. */
  const intro = /\.hero__intro\s*\{([^}]*)\}/.exec(cssSrc);
  ok('The artwork and the title keep a 24px gap — the old -4px kiss is gone',
    !!intro && /margin-top:\s*0/.test(intro[1]) && /padding:\s*24px/.test(intro[1]));

  /* Portrait centres the landing, at any width. */
  const portrait = (/@media\s*\(orientation:\s*portrait\)\s*\{([\s\S]*?)\n\}/.exec(cssSrc) || [, ''])[1];
  ok('A portrait gate exists — held upright, the landing centres',
    portrait.length > 0);
  ok('In portrait every landing element aligns to the centre column',
    /#screen-home\s*\{[^}]*text-align:\s*center/.test(portrait) &&
    /#screen-home\s*\.cta-note[^{}]*\{[^}]*margin-inline:\s*auto/.test(portrait));
}

/* ── Result ──────────────────────────────────────────────────────────── */
/* ── 28. The absence slip is gone; the landing carries one CTA ──────────
   R32: the slip was removed end to end — UI, endpoint, template, samples.
   The enrollment emails still carry the absence route (§12 keeps the
   /ABSENCE/ assertion), so nothing earlier is weakened: the gate simply
   no longer exists to bypass. The landing's secondary text link is now
   removed too — Reserve alone stands in .cta-pair__lead, on the same
   .pad rhythm, with no orphan styles left behind. */
section('28. The absence slip is gone and the landing carries one CTA');

ok('No absence slip form on the page', !/id="slipCard"/.test(htmlSrc));
ok('No absence endpoint file', !fs.existsSync(path.join(ROOT, 'api', 'absence.js')));
ok('No absence route on the server',
  !/api[\\/]absence/.test(fs.readFileSync(path.join(ROOT, 'server.js'), 'utf8')));
ok('No absence template is exported', !require('../lib/templates.js').absenceSlip);
ok('The landing wraps its single CTA lead in the pair container',
  /class="cta-pair"[\s\S]*?class="cta-pair__lead"[\s\S]*?Reserve a Creative Seat/.test(htmlSrc) &&
  !/id="exploreTerms"/.test(htmlSrc));
ok('No orphan secondary-action styles — no landscape row override survives',
  !/#exploreTerms/.test(cssSrc) && !/\.text-link/.test(cssSrc) &&
  !/@media \(orientation: landscape\)\s*\{\s*#screen-home \.cta-pair\s*\{[^}]*flex-direction:\s*row/.test(cssSrc) &&
  !/margin-left:\s*calc\(-1 \* var\(--rail\)\)/.test(cssSrc));
ok('The landing keeps a fluid rhythm between bands — 7px floor, 20px cap',
  /#screen-home \.pad > \* \+ \*[\s\S]{0,160}margin-top:\s*clamp\(7px, 1\.15dvh, 20px\)/.test(cssSrc));
ok('The absence route still rides in the enrollment email', /ABSENCE/.test(mailText));

/* ── 29. The landing locks to the viewport; fullscreen is one gesture away
   R33: Home is a dashboard — it fills the dvh chain and never scrolls
   (the artwork flexes instead), landscape splits art | content, the
   first gesture plus a floating pill toggle fullscreen, and the
   manifest installs it as a fullscreen app. */
section('29. The home screen is a viewport-locked dashboard with fullscreen');

ok('Home clips instead of scrolling',
  /#screen-home\s*\{[^}]*overflow:\s*hidden/.test(cssSrc));
ok('Home lays out as a flex column inside the frame dvh chain',
  /#screen-home\s*\{[^}]*display:\s*flex[^}]*flex-direction:\s*column/.test(cssSrc) &&
  /\.app-shell\s*\{[^}]*min-height:\s*100dvh/.test(cssSrc));
ok('The artwork is the shock absorber — flex:1, min-height:0, object-cover',
  /#screen-home \.hero__art\s*\{[^}]*flex:\s*1 1 auto[^}]*min-height:\s*0[^}]*object-fit:\s*cover/.test(cssSrc));
ok('Landscape splits copy | art (R35: text left, art right) — the art is pinned to its grid area',
  /grid-template-areas:\s*"intro art"\s*"pad\s+art"/.test(cssSrc) &&
  /@media \(orientation: landscape\)[\s\S]*?#screen-home \.hero__art\s*\{[^}]*grid-area:\s*art/.test(cssSrc));
/* Minimal high-conversion flow: from ≥768 the landing is a twelve-track grid
   — the copy column and the artwork share one 20px plate on rows 1–2, six
   tracks each; the four worlds take rows 4–5 full width and nothing else
   stands between them and the practical row; the facts, the countdown and the
   Early-Bird card close as three equal cells on row 6, the footnote on 7.
   `.pad` and `.home-foot` are display:contents there, so their padding is
   gone with their boxes and #screen-home itself carries the bottom air. */
ok('The landing opens on a full-bleed hero stage, the worlds band between, and pads the foot',
  /@media \(min-width: 768px\)[\s\S]*?#screen-home\s*\{[^}]*grid-template-columns:\s*repeat\(12, minmax\(0, 1fr\)\)/.test(cssSrc) &&
  /#screen-home \.hero__stage\s*\{[^}]*grid-column:\s*1 \/ 13[^}]*grid-row:\s*1 \/ 3[^}]*min-height:\s*0/.test(cssSrc) &&
  /@media \(min-width: 768px\) and \(orientation: landscape\)[\s\S]*?#screen-home \.hero__backdrop\s*\{[^}]*position:\s*relative[^}]*height:\s*100%[^}]*overflow:\s*visible/.test(cssSrc) &&
  /#screen-home \.home-foot \.promo-card\s*\{[^}]*grid-column:\s*9 \/ 13[^}]*grid-row:\s*6/.test(cssSrc) &&
  /#screen-home \.worlds-head\s*\{[^}]*grid-column:\s*1 \/ 13[^}]*grid-row:\s*4/.test(cssSrc) &&
  /@media \(min-width: 768px\)[\s\S]*?#screen-home\s*\{[^}]*padding-bottom:\s*48px/.test(cssSrc) &&
  /@media \(min-width: 768px\)[\s\S]*?#screen-home\s*\{[^}]*grid-auto-rows:\s*max-content[^}]*height:\s*auto[^}]*overflow-y:\s*auto/.test(cssSrc) &&
  /#screen-home \.home-foot \.footnote\s*\{[^}]*grid-row:\s*7/.test(cssSrc) &&
  /#screen-home \.home-foot \.footnote\s*\{[^}]*margin-top:\s*28px/.test(cssSrc));
ok('The hero art sits uncut at natural aspect in its own column, on the parallax vars',
  /@media \(min-width: 768px\) and \(orientation: landscape\)[\s\S]*?#screen-home \.hero__art\s*\{[^}]*object-fit:\s*contain[^}]*object-position:\s*center center/.test(cssSrc) &&
  /--px-hero-x/.test(cssSrc) && /deviceorientation/.test(jsSrc) && /requestPermission/.test(jsSrc));
ok('At ≥768 the pad and the closing band dissolve into the copy column',
  /#screen-home \.pad\s*\{\s*display:\s*contents/.test(cssSrc) &&
  /#screen-home \.pad\s*\{[^}]*overflow:\s*visible/.test(cssSrc) &&
  /#screen-home \.home-foot\s*\{\s*display:\s*contents/.test(cssSrc) &&
  /#screen-home \.home-foot\s*\{[^}]*position:\s*static/.test(cssSrc));
ok('Band 5 stretches its three cells level — the width-gated 4-up stops at the hero',
  /#screen-home \.stat-grid--facts\s*\{[^}]*grid-template-columns:\s*repeat\(2/.test(cssSrc) &&
  /#screen-home \.stat-grid--facts,\s*#screen-home #countdown,\s*#screen-home \.home-foot \.promo-card\s*\{\s*align-self:\s*stretch/.test(cssSrc) &&
  /#screen-home \.stat-grid--facts,\s*#screen-home #countdown,\s*#screen-home \.home-foot \.promo-card\s*\{[^}]*height:\s*auto[^}]*max-height:\s*none/.test(cssSrc) &&
  /#screen-home #countdown,\s*#screen-home \.home-foot \.promo-card\s*\{[^}]*overflow:\s*visible/.test(cssSrc));
ok('Short viewports tighten on the dvh instead of scrolling',
  /@media \(max-height: 480px\)/.test(cssSrc) &&
  /#screen-home \.hero__title\s*\{[^}]*font-size:\s*clamp\(/.test(cssSrc));
ok('The closing bands keep their home and park under the art in landscape',
  /class="home-foot"/.test(htmlSrc) &&
  /class="promo-card"/.test((/<div class="home-foot">[\s\S]*?<\/div>/.exec(htmlSrc) || [''])[0]) &&
  /@media \(orientation: landscape\)[\s\S]*?#screen-home \.home-foot\s*\{[^}]*position:\s*absolute/.test(cssSrc) &&
  /#screen-home \.promo-card__foot\s*\{[^}]*order:\s*4/.test(cssSrc) &&
  /#screen-home \.home-foot \.promo-card > svg\s*\{[^}]*order:\s*3/.test(cssSrc));
ok('The intro never shrinks — the art alone flexes, so they cannot overlap',
  /#screen-home \.hero__intro\s*\{[^}]*flex:\s*none/.test(cssSrc) &&
  /#screen-home \.hero__art\s*\{[^}]*flex:\s*1 1 auto/.test(cssSrc));
ok('The floating toggle is pinned above the nav — 16px right, 84px up, z50',
  /\.fs-toggle\s*\{[^}]*right:\s*16px[^}]*bottom:\s*84px[^}]*z-index:\s*50/.test(cssSrc));
ok('The toggle is a semi-transparent dark pill, blurred',
  /\.fs-toggle\s*\{[^}]*background:\s*rgba\(23, 23, 23, 0\.75\)[\s\S]*?backdrop-filter:\s*blur\(12px\)/.test(cssSrc));
ok('The toggle markup ships with both icons and an accessible name',
  /id="fsToggle"[^>]*aria-label="Enter fullscreen"/.test(htmlSrc) &&
  /href="#i-max"/.test(htmlSrc) && /id="i-max"/.test(htmlSrc) && /id="i-min"/.test(htmlSrc));
ok('The first gesture asks for fullscreen and paints the state back',
  /requestFullscreen/.test(jsSrc) && /fullscreenchange/.test(jsSrc) &&
  /addEventListener\('pointerdown', fsAuto/.test(jsSrc));
{
  const mf = fs.existsSync(path.join(ROOT, 'manifest.webmanifest'))
    ? fs.readFileSync(path.join(ROOT, 'manifest.webmanifest'), 'utf8') : '';
  ok('The manifest installs fullscreen with a standalone override',
    /"display":\s*"fullscreen"/.test(mf) && /"standalone"/.test(mf));
  ok('The page links the manifest', /rel="manifest"/.test(htmlSrc));
  ok('The server types the manifest for the install prompt',
    /\.webmanifest':\s*'application\/manifest\+json'/.test(
      fs.readFileSync(path.join(ROOT, 'server.js'), 'utf8')));
  ok('The install icons exist at 192 and 512',
    fs.existsSync(path.join(ROOT, 'assets', 'icons', 'icon-192.png')) &&
    fs.existsSync(path.join(ROOT, 'assets', 'icons', 'icon-512.png')));
}

async function report() {
  const result = await sendPromise;
  const env = captured.smtp[0] || {};

  ok('The SMTP envelope carries the cc it was given', env.cc === 'second.registrar@csda.example', env.cc || '(dropped)');
  ok('The SMTP envelope carries the text part', typeof env.text === 'string' && env.text.length > 0);
  ok('The SMTP envelope carries the HTML part', typeof env.html === 'string' && env.html.length > 0);
  ok('The SMTP send is reported as successful', result.ok === true, JSON.stringify(result));

  Module._load = originalLoad;
  delete require.cache[require.resolve('../lib/email.js')];

  /* ── The response tells the truth about the family's copy ─────────────
     Drive the real handler twice: both sends succeed, then only the
     registrar's fails. The browser's `emailSent` must follow the PARENT's
     copy, not the school's — otherwise a parent holding a confirmation is
     told it may not have arrived. */
  await runResponseChecks();
  printResult();
}

async function runResponseChecks() {
  const Module2 = require('module');
  const origLoad2 = Module2._load;
  const capturedFail = [];

  const simulateHandler = (failWhich) =>
    new Promise((resolve) => {
      /* Fresh handler + fresh email module, with a transport that can fail. */
      Object.keys(require.cache)
        .filter((k) => /lib[\\/](email|templates)\.js|api[\\/]enroll\.js/.test(k))
        .forEach((k) => delete require.cache[k]);

      const stub = {
        sendMail(o) {
          capturedFail.push(o);
          const isSchool = /horizonenrollments/.test(String(o.to));
          if ((failWhich === 'school' && isSchool) || (failWhich === 'parent' && !isSchool)) {
            return Promise.reject(new Error('simulated failure'));
          }
          return Promise.resolve({ messageId: 'x' });
        }
      };
      Module2._load = function (request) {
        if (request === 'nodemailer') return { createTransport: () => stub };
        return origLoad2.apply(this, arguments);
      };

      process.env.EMAIL_PROVIDER = 'smtp';
      process.env.SMTP_USER = 'horizonenrollments.csda@gmail.com';
      process.env.SMTP_PASS = 'x';
      process.env.SCHOOL_EMAIL = 'horizonenrollments.csda@gmail.com';
      process.env.ADMIN_EMAILS = '';
      delete process.env.EMAIL_DRY_RUN;

      const handler = require('../api/enroll.js');
      const res = {
        statusCode: 0,
        body: null,
        setHeader() {},
        status(c) {
          this.statusCode = c;
          return this;
        },
        json(b) {
          this.body = b;
          restore();
          resolve(b);
          return this;
        },
        end() {
          restore();
          resolve({ ok: false });
        }
      };
      const req = {
        method: 'POST',
        headers: { origin: '', 'content-type': 'application/json' },
        socket: { remoteAddress: '10.0.0.' + Math.floor(Math.random() * 250) },
        body: {
          studentName: 'Check Student',
          ageBracket: 'Juniors (8–11 yrs old)',
          age: '10',
          grade: 'Grade 5',
          parentName: 'Check Parent',
          parentPhone: '0917 000 0000',
          parentEmail: 'check.parent@example.com',
          studentEmail: '',
          notes: '',
          planId: 'combo2',
          paymentPlanId: 'two',
          terms: ['creative-writing', 'illustration']
        }
      };
      /* Silence the handler's logging for exactly this run: restore the
         moment its last act (res.json / end) lands. A `.finally` here
         raced the next simulation and un-silenced it mid-flight, leaking
         handler logs (and, since R35's Terminal forward, its fetch
         errors) into the suite output. */
      const log = console.log;
      const warn = console.warn;
      const err = console.error;
      const restore = () => {
        console.log = log;
        console.warn = warn;
        console.error = err;
      };
      console.log = console.warn = console.error = () => {};
      Promise.resolve(handler(req, res)).catch(() => {
        restore();
        resolve({ ok: false });
      });
    });

  const bothOk = await simulateHandler('none');
  ok('When both send, the browser is told the confirmation was sent', bothOk.emailSent === true, String(bothOk.emailSent));

  const schoolFails = await simulateHandler('school');
  ok(
    'A failed registrar copy does NOT deny the parent their confirmation',
    schoolFails.emailSent === true,
    `emailSent=${schoolFails.emailSent}`
  );

  const parentFails = await simulateHandler('parent');
  ok(
    'A failed parent copy is reported honestly',
    parentFails.emailSent === false && parentFails.queued === true,
    `emailSent=${parentFails.emailSent}, queued=${parentFails.queued}`
  );

  Module2._load = origLoad2;
  Object.keys(require.cache)
    .filter((k) => /lib[\\/](email|templates)\.js|api[\\/]enroll\.js/.test(k))
    .forEach((k) => delete require.cache[k]);
}

/* ═══════════════════════════════════════════════════════════════════════
   31. R35 — the unified contract: gates, copy, floors, a11y, draft
   ═══════════════════════════════════════════════════════════════════════ */
section('31. R35 — the unified contract ships: copy, floors, a11y, draft');

/* Copy the contract names. */
ok('The logo links home (#home), not out to Facebook',
  /id="logoLink"[^>]*href="#home"/.test(htmlSrc) &&
  !/id="logoLink"[^>]*target="_blank"/.test(htmlSrc) &&
  !/logoLink'\)\.href = S\.facebook/.test(jsSrc) &&
  !/on Facebook \(opens Facebook in a new tab\)/.test(htmlSrc));
ok('The hero CTA is "Reserve a Creative Seat" with the one-working-day helper',
  /Reserve a Creative Seat/.test(htmlSrc) &&
  /a registrar contacts you within 1 working day/.test(htmlSrc) &&
  /Send my enrolment request/.test(jsSrc) &&
  /data-term-enroll>Reserve a Creative Seat<\/button>/.test(jsSrc) &&
  !/Request this seat/.test(jsSrc) &&
  /wizard\.termN = term\.n/.test(jsSrc) &&
  /wizard\.planId = Q\.earlyBirdOpen\(\) \? 'earlybird' : 'single'/.test(jsSrc));
ok('The idea-first masthead, one worlds band and the trimmed copy hold the flow',
  !/Explore the 4 terms/.test(htmlSrc) && !/id="exploreTerms"/.test(htmlSrc) &&
  /id="homeTitle">The world is full of ideas\.</.test(htmlSrc) &&
  /class="hero__answer">Let&rsquo;s make something of them\.</.test(htmlSrc) &&
  /class="band-head__t">Four creative worlds\. One big adventure\.</.test(htmlSrc) &&
  /class="hero__sub">Hands-on Saturday creative studio for Grades 4–10 \(Ages 8–16\) in Baguio &amp; Online\.</.test(htmlSrc) &&
  /class="hero__modality">Saturdays, 9 AM–12 NN · Baguio &amp; Online · No payment required to inquire</.test(htmlSrc) &&
  /#screen-home \.term-strip\s*\{[^}]*grid-row:\s*5[^}]*repeat\(2, minmax\(0, 1fr\)\)/.test(cssSrc) &&
  /<span class="term-chip__d">Turn raw ideas into original stories and comic strips\.</.test(htmlSrc) &&
  /<span class="term-chip__d">Craft bold posters, logos, and visual brand marks\.</.test(htmlSrc) &&
  /class="term-chip__art"/.test(htmlSrc) && /term-1-320\.webp/.test(htmlSrc) && /term-4\.webp/.test(htmlSrc) &&
  /data-home-status="1"/.test(htmlSrc) && /\.term-chip__art\s*\{[^}]*aspect-ratio:\s*16 \/ 10[^}]*overflow:\s*hidden/.test(cssSrc) &&
  /Output: Zines &amp; Journals/.test(htmlSrc) && /Output: GRADSHOW!/.test(htmlSrc) &&
  /@media \(min-width: 1024px\)[\s\S]*?#screen-home \.term-strip\s*\{[^}]*repeat\(4, minmax\(0, 1fr\)\)/.test(cssSrc) &&
  /@media \(min-width: 1024px\)[\s\S]*?#screen-home\s*\{[^}]*padding-bottom:\s*56px/.test(cssSrc) &&
  /@media \(orientation: landscape\) and \(max-width: 767px\)[\s\S]*?#screen-home \.worlds-head,/.test(cssSrc));
ok('The modality line stands on Home and Fees — 20 F2F seats · unlimited online · Grades 4–10',
  (htmlSrc.match(/class="hero__modality"|class="fees-modality"/g) || []).length === 2 &&
  /20 F2F seats \u00b7 unlimited online \u00b7 Grades 4\u201310/.test(htmlSrc));
ok('Bring-a-friend spells the arithmetic — ₱500 + ₱650 = ₱1,150 (save ₱150)',
  /₱500 \+ ₱650 = ₱1,150/.test(htmlSrc) && /save ₱150/.test(htmlSrc));
ok('The age helper states the typical range without tightening the bracket',
  /typical ages 8\u201316 for Grades 4\u201310/.test(htmlSrc) &&
  /Age must be 6\u201319/.test(htmlSrc) &&
  /Number\(age\.value\) >= 6 && Number\(age\.value\) <= 19/.test(jsSrc));
ok('Payment is a preference, not a fee gate',
  /Preferred payment option \(confirmed with registrar\)/.test(htmlSrc));
ok('Consent carries the zero-upfront promise',
  /Zero upfront charge here/.test(htmlSrc));
ok('The parent-email helper asks for the address the receipt goes to',
  /f-email-hint/.test(htmlSrc));
ok('Terms, OFW and trust copy all stand',
  /class="terms-note"/.test(htmlSrc) &&
  (htmlSrc.match(/class="ofw-note"/g) || []).length === 2 &&
  /class="trust-strip"/.test(htmlSrc));
ok('Fees pairs up — feature card left, bundles right (R35 answer: pair)',
  /class="fees-pair"/.test(htmlSrc) &&
  /\.fees-pair\s*\{[^}]*grid-template-columns:\s*minmax\(0, 1fr\) minmax\(0, 1fr\)/.test(cssSrc));
ok('The Legacy pair is renamed and folded into the drawer',
  /Legacy · 2 terms/.test(jsSrc) && /Legacy · full year/.test(jsSrc) &&
  /id="planMoreOptions"/.test(htmlSrc));

/* The plan default and the bar's empty state. */
ok('No silent plan default — the bar reads "Select a plan" until one is chosen',
  /planId: null/.test(jsSrc) &&
  /'Select a plan'/.test(jsSrc) &&
  /if \(step === 2\)[\s\S]*?wizard\.planId \|\| wizard\.testDrive/.test(jsSrc));

/* Siblings: one field-set per child, up to four, itemised total. */
ok('Sibling fields render one card per child — name, grade and bracket each',
  /sib-card/.test(jsSrc) && /siblingBracket\$\{k\}|siblingBracket' \+ k|siblingBracket\${k}/.test(jsSrc) ||
  (/sib-card/.test(jsSrc) && /siblingBracket/.test(jsSrc)));
ok('The stepper runs to four and the payload keeps every child',
  /Math\.min\(4, n\)/.test(jsSrc) &&
  /\[name="siblingName"\][\s\S]*?\.join\(', '\)/.test(jsSrc));
ok('The bar itemises the sibling arithmetic — 10% sibling rate, named children',
  /10% sibling rate/.test(jsSrc));

/* The draft. */
ok('The wizard draft is keyed and saved on this device',
  /csda_saturday_draft_v1/.test(jsSrc) &&
  /localStorage\.setItem\(\s*DRAFT_KEY/.test(jsSrc) &&
  /id="draftNote"/.test(htmlSrc));
ok('The draft clears on reset and is never written after a submit',
  /localStorage\.removeItem\(DRAFT_KEY\)/.test(jsSrc) &&
  /if \(state\.submitted\) return;/.test(jsSrc));

/* Accessibility wiring. */
ok('Every invalid field flips aria-invalid, with the error wired by describedby',
  /aria-invalid.*bad \? 'true' : 'false'|bad \? 'true' : 'false'/.test(jsSrc) &&
  /aria-describedby/.test(jsSrc) &&
  /role="status"/.test(htmlSrc));
ok('The tab bar is a real tablist — role, aria-selected and aria-current follow the screen',
  /role="tablist"/.test(htmlSrc) &&
  /aria-selected/.test(jsSrc) &&
  /document\.body\.dataset\.screen = screen/.test(jsSrc) &&
  /aria-current/.test(jsSrc) &&
  ((/<nav class="tabbar"[\s\S]*?<\/nav>/.exec(htmlSrc) || [''])[0].match(/data-screen-go=/g) || []).length === 4 &&
  /hash === 'terms'\) hash = 'home'/.test(jsSrc) && /show\('home', true\)/.test(jsSrc));
ok('All six screens are tabpanels', (htmlSrc.match(/id="screen-[a-z]+"[^>]*role="tabpanel"/g) || []).length === 6);
ok('Escape closes a pushed view through history.back()',
  /key === 'Escape'[\s\S]*?history\.back\(\)/.test(jsSrc));

/* Type floors and non-colour indicators. */
ok('The 13px floor covers labels, hints and errors; inputs sit at 16; legal at 12',
  /\.field label,[\s\S]*?\.consent \{[\s\S]*?font-size:\s*13px/.test(cssSrc) &&
  /\.field input,\s*\.field select,\s*\.field textarea\s*\{[^}]*font-size:\s*16px/.test(cssSrc) &&
  !/\.field input,[^}]*font-size:\s*1[0-5]px/.test(cssSrc) &&
  /\.footnote,[\s\S]*?\.footnote--legal \{[\s\S]*?font-size:\s*12px/.test(cssSrc) &&
  /\.tab \{[\s\S]*?font-size:\s*13px/.test(cssSrc));
ok('Selection never rides on colour alone — 2px ring plus a check badge',
  /border-width:\s*2px/.test(cssSrc) &&
  /:has\(input:checked\)::after[\s\S]*?\\2713/.test(cssSrc));
ok('The Enroll bar steps aside inside the wizard (≤767)',
  /body\[data-screen="enroll"\] \.tabbar \{[\s\S]*?display:\s*none/.test(cssSrc));

/* The countdown hydrates inline — no "—" flash before the script boots. */
ok('The countdown paints from an inline sync script before the app boots',
  (() => {
    const at = htmlSrc.indexOf('2027-01-09T09:00:00+08:00');
    return at > 0 && /textContent = /.test(htmlSrc.slice(at, at + 900));
  })());

/* One refund rule, three bullets, rendered from the single source. */
ok('The refund ships as three bold-trigger bullets from PROGRAM.refund',
  Array.isArray(PROGRAM.refund.bullets) &&
  PROGRAM.refund.bullets.length === 3 &&
  PROGRAM.refund.bullets.map((b) => b.t).join('|') ===
    'Before Session 3|On or after Session 3|Zero upfront charge here' &&
  /refundBullets\(P\.refund\)/.test(jsSrc) &&
  /refundBullets\(R\)/.test(jsSrc));

function printResult() {
console.log('');
if (failures) {
  console.log(`\x1b[31m${failures} check${failures === 1 ? '' : 's'} failed.\x1b[0m\n`);
  process.exit(1);
}
console.log('\x1b[32mAll checks passed.\x1b[0m  The page, the quote and the emails agree.\n');
}

report().catch((err) => {
  console.error('check suite crashed:', err && err.message);
  process.exit(1);
});
