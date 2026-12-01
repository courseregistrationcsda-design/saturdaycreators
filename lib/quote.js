/* ══════════════════════════════════════════════════════════════════════════
   THE FEE ENGINE

   Shared by the page and by the email functions, so the total a parent reads
   on screen is the same total CSDA receives by email.

     browser → <script src="/lib/quote.js">   → window.Quote
     server  → const Quote = require('../lib/quote')
   ══════════════════════════════════════════════════════════════════════════ */

(function (root, factory) {
  const PROGRAM =
    typeof module === 'object' && module.exports
      ? require('../data/program.js')
      : root.PROGRAM;
  const Quote = factory(PROGRAM);
  if (typeof module === 'object' && module.exports) module.exports = Quote;
  if (root) root.Quote = Quote;
})(typeof self !== 'undefined' ? self : this, function (PROGRAM) {
  'use strict';

  const { fees, sessionsPerTerm, holidays } = PROGRAM;

  const DAY = 86400000;
  const iso = (d) => new Date(d.getTime() - d.getTimezoneOffset() * 0).toISOString().slice(0, 10);
  const parseISO = (s) => new Date(s + 'T00:00:00Z');
  const addDays = (d, n) => new Date(d.getTime() + n * DAY);

  /* ── Dates ───────────────────────────────────────────────────────────── */

  /** A date in words, e.g. "January 9, 2027" — always UTC so it never slips a day. */
  function longDate(value) {
    const d = typeof value === 'string' ? parseISO(value) : value;
    return d.toLocaleDateString('en-PH', {
      timeZone: 'UTC',
      month: 'long',
      day: 'numeric',
      year: 'numeric'
    });
  }

  function shortDate(value) {
    const d = typeof value === 'string' ? parseISO(value) : value;
    return d.toLocaleDateString('en-PH', {
      timeZone: 'UTC',
      month: 'short',
      day: 'numeric',
      year: 'numeric'
    });
  }

  /** A date without the year — "Jan 23". For tight one-line copy. */
  function dayMonth(value) {
    const d = typeof value === 'string' ? parseISO(value) : value;
    return d.toLocaleDateString('en-PH', {
      timeZone: 'UTC',
      month: 'short',
      day: 'numeric'
    });
  }

  function weekday(value) {
    const d = typeof value === 'string' ? parseISO(value) : value;
    return d.toLocaleDateString('en-PH', { timeZone: 'UTC', weekday: 'short' });
  }

  /* ── The term calendar ───────────────────────────────────────────────────
     Walk forward one week at a time from the advertised first Saturday.
     Holidays are skipped and reported; the mid-term break simply means that
     one advertised Saturday is not a class. The result is always exactly
     `sessionsPerTerm` real dates.
     ───────────────────────────────────────────────────────────────────── */
  function termCalendar(term) {
    const dates = [];
    const skipped = []; // { date, holiday }
    const breaks = new Set(term.breaks || []);
    let cursor = parseISO(term.first);
    let guard = 0;

    while (dates.length < sessionsPerTerm && guard < 60) {
      const key = iso(cursor);
      if (breaks.has(key)) {
        skipped.push({ date: key, rest: true });
      } else if (holidays[key]) {
        skipped.push({ date: key, holiday: holidays[key] });
      } else {
        dates.push(key);
      }
      cursor = addDays(cursor, 7);
      guard += 1;
    }

    return {
      n: term.n,
      title: term.title,
      first: dates[0],
      last: dates[dates.length - 1],
      dates,
      skipped,
      start: parseISO(dates[0]),
      end: parseISO(dates[dates.length - 1])
    };
  }

  const calendars = {};
  PROGRAM.terms.forEach((t) => {
    calendars[t.n] = termCalendar(t);
  });

  /** The calendar for a term number (1–4). */
  const calendar = (n) => calendars[n] || calendars[1];

  /** How many days until a term's first session. Negative once it has begun. */
  function daysUntil(n, now) {
    const today = now ? new Date(now) : new Date();
    const start = new Date(calendar(n).first + 'T00:00:00+08:00');
    return Math.ceil((start - today) / DAY);
  }

  /* ── Money ───────────────────────────────────────────────────────────── */

  const peso = (n) => fees.currency + Math.round(Number(n) || 0).toLocaleString('en-PH');

  /** Round to the nearest whole peso — no centavos on any CSDA price. */
  const round = (n) => Math.round(Number(n) || 0);

  /* ── Promo availability ──────────────────────────────────────────────────
     The early bird is the only offer tied to a date. It runs for 15 days from
     the day its term is published, and switches itself off the moment that
     window closes — so nobody can select an expired promo, and no code has to
     be edited on the day the light changes.

     The window is computed by lib/phase.js. Requiring it here would be a
     circular import (phase requires quote for the calendar), so it is loaded
     lazily on the server and read from `window` in the browser.

     The optional `term` argument scopes the offer to a term. Without one we
     use the term that is enrollable today, and fall back to the price book's
     own advertised deadline when no term is open at all.
     ───────────────────────────────────────────────────────────────────── */
  function phaseEngine() {
    if (typeof module === 'object' && module.exports) {
      // eslint-disable-next-line global-require
      return require('./phase.js');
    }
    return (typeof window !== 'undefined' && window.Phase) || null;
  }

  function earlyBirdOpen(now, term) {
    const PH = phaseEngine();
    const today = iso_manila(now);

    if (PH) {
      const t = term || PH.enrollableTerm(now);
      if (t) return PH.earlyBird(t, now).open;
    }

    /* No enrollable term: the advertised deadline still applies to the price
       book so the Fees screen does not suddenly show a discount nobody can
       take. */
    return today <= fees.earlyBird.deadline;
  }

  /** Today's date in Manila, as YYYY-MM-DD. */
  function iso_manila(now) {
    const d = now ? new Date(now) : new Date();
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Manila',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    }).formatToParts(d);
    const get = (t) => (parts.find((p) => p.type === t) || {}).value;
    return `${get('year')}-${get('month')}-${get('day')}`;
  }

  /* ── Plans a family can choose ───────────────────────────────────────────
     One promo per student (non-stackable), so each student picks exactly one
     of these. Prices are the advertised flat prices wherever a bundle exists,
     and are calculated from the base rate only for the sibling discount.
     ───────────────────────────────────────────────────────────────────── */
  const PLANS = [
    {
      id: 'earlybird',
      label: 'Early Bird · 15% off, 1 term',
      terms: 1,
      sessions: sessionsPerTerm,
      price: () => fees.earlyBird.price,
      regular: () => fees.singleTerm,
      available: () => earlyBirdOpen(),
      badge: 'Save ' + peso(fees.earlyBird.save),
      blurb: 'One term, paid on or before ' + fees.earlyBird.deadlineLabel + '.'
    },
    {
      id: 'single',
      label: 'Single term · regular rate',
      terms: 1,
      sessions: sessionsPerTerm,
      price: () => fees.singleTerm,
      regular: () => fees.singleTerm,
      available: () => true,
      badge: peso(fees.singleTerm),
      blurb: 'One term of eight sessions at the regular rate.'
    },
    {
      id: 'combo2',
      label: '2-Term Combo · 12.5% off',
      terms: 2,
      sessions: fees.twoTermCombo.sessions,
      price: () => fees.twoTermCombo.price,
      regular: () => fees.twoTermCombo.regular,
      available: () => true,
      badge: 'Save ' + peso(fees.twoTermCombo.save),
      blurb: 'Terms 1 and 2 together — sixteen sessions.'
    },
    {
      id: 'year4',
      label: 'Full-Year Journey · 4 terms',
      terms: 4,
      sessions: fees.fullYear.sessions,
      price: () => fees.fullYear.price,
      regular: () => fees.fullYear.regular,
      available: () => true,
      badge: 'Save ' + peso(fees.fullYear.save),
      blurb: 'The whole year — all four terms, thirty-two sessions.'
    },
    {
      id: 'legacy2',
      label: 'CSDA Legacy · 20% off, 2 terms',
      terms: 2,
      sessions: fees.twoTermCombo.sessions,
      price: () => fees.legacy.twoTerms,
      regular: () => fees.twoTermCombo.regular,
      available: () => true,
      badge: 'Returning families',
      blurb:
        'For students with a sibling or immediate family member who previously enrolled in CSDA.',
      requiresLegacy: true
    },
    {
      id: 'legacy4',
      label: 'CSDA Legacy · 20% off, 4 terms',
      terms: 4,
      sessions: fees.fullYear.sessions,
      price: () => fees.legacy.fourTerms,
      regular: () => fees.fullYear.regular,
      available: () => true,
      badge: 'Returning families',
      blurb:
        'Four terms at the legacy rate — for students with a sibling or immediate family member who previously enrolled in CSDA.',
      requiresLegacy: true
    },
    {
      id: 'sibling',
      label: 'Sibling Bundle · 10% off 2nd child',
      terms: 1,
      sessions: sessionsPerTerm,
      price: () => round(fees.singleTerm * (1 - fees.sibling.percent / 100)),
      regular: () => fees.singleTerm,
      available: () => true,
      badge: '2nd child',
      blurb: 'For the second child in the same term. The first child pays their own plan.',
      siblingOnly: true
    }
  ];

  const plan = (id) => PLANS.find((p) => p.id === id) || PLANS.find((p) => p.id === 'single');

  /** The plans a first child may pick (the sibling rate belongs to the 2nd child). */
  function plansForFirstChild(now) {
    return PLANS.filter((p) => !p.siblingOnly && p.available(now));
  }

  /* ── Payment plans (how a total is split) ────────────────────────────── */
  const PAYMENT_PLANS = [
    { id: 'full', label: 'Full payment', meta: 'One payment', pct: [100] },
    { id: 'two', label: 'Two installments', meta: '50 / 50', pct: [50, 50] },
    { id: 'three', label: 'Three stages', meta: '50 / 30 / 20', pct: [50, 30, 20] }
  ];

  const paymentPlan = (id) => PAYMENT_PLANS.find((p) => p.id === id) || PAYMENT_PLANS[0];

  /* ── The quote ───────────────────────────────────────────────────────────
     selection = {
       planId: 'earlybird' | 'single' | 'combo2' | ... ,
       siblings: 0 | 1            how many extra children at the sibling rate,
       paymentPlanId: 'full' | 'two' | 'three',
       testDrive: boolean         first-session test drive instead of a term
     }
     Returns every number the page and the email need, with the maths visible.
     ───────────────────────────────────────────────────────────────────── */
  function buildQuote(selection, now) {
    const sel = selection || {};
    const chosen = plan(sel.planId);
    const siblings = Math.max(0, Math.min(3, Number(sel.siblings) || 0));
    const lines = [];

    if (sel.testDrive) {
      const drive = fees.firstSessionTestDrive;
      lines.push({
        id: 'testdrive',
        label: 'First-Session Test Drive',
        detail:
          peso(fees.payAsYouGoPerSession) +
          ' covers Session 1 + ' +
          peso(fees.administrativeFee) +
          ' reservation',
        price: drive,
        regular: drive,
        saving: 0,
        sessions: 1,
        terms: 0
      });
      return finish(lines, 'full', sel, true);
    }

    lines.push({
      id: chosen.id,
      label: chosen.label,
      detail: chosen.blurb,
      price: chosen.price(),
      regular: chosen.regular(),
      saving: Math.max(0, chosen.regular() - chosen.price()),
      sessions: chosen.sessions,
      terms: chosen.terms
    });

    // A sibling bundle is one extra student on the 2nd-child rate, per term.
    const sib = plan('sibling');
    for (let i = 0; i < siblings; i += 1) {
      lines.push({
        id: 'sibling',
        label: 'Sibling ' + (i + 2) + ' · ' + sib.label,
        detail: sib.blurb,
        price: sib.price(),
        regular: sib.regular(),
        saving: Math.max(0, sib.regular() - sib.price()),
        sessions: sessionsPerTerm,
        terms: 1
      });
    }

    return finish(lines, sel.paymentPlanId, sel, false);
  }

  /** Add up the lines, split the total and describe the schedule. */
  function finish(lines, paymentPlanId, sel, isTestDrive) {
    const subtotal = lines.reduce((sum, l) => sum + l.price, 0);
    const regular = lines.reduce((sum, l) => sum + l.regular, 0);
    const saving = Math.max(0, regular - subtotal);
    const chosenPayment = paymentPlan(paymentPlanId);
    const terms = lines.reduce((sum, l) => sum + (l.terms || 0), 0);
    const sessions = lines.reduce((sum, l) => sum + (l.sessions || 0), 0);

    // Split in whole pesos; the last stage absorbs any rounding.
    const parts = [];
    let allocated = 0;
    chosenPayment.pct.forEach((pct, index) => {
      const isLast = index === chosenPayment.pct.length - 1;
      const amount = isLast ? subtotal - allocated : round((subtotal * pct) / 100);
      allocated += amount;
      parts.push({ pct, amount });
    });

    const firstTerm = sel.planId === 'combo2' || sel.planId === 'legacy2' || sel.planId === 'year4' || sel.planId === 'legacy4' ? 1 : 1;
    const cal = calendar(firstTerm);
    const dueLabels = dueDates(chosenPayment.pct.length, cal);

    return {
      lines,
      subtotal,
      regular,
      saving,
      savingPercent: regular ? Math.round((saving / regular) * 100) : 0,
      total: subtotal,
      perSession: sessions ? round(subtotal / sessions) : 0,
      terms,
      sessions,
      isTestDrive,
      paymentPlan: chosenPayment,
      parts: parts.map((p, i) => ({ ...p, due: dueLabels[i] })),
      calendar: cal,
      planId: sel.planId || 'single',
      siblings: sel.siblings || 0
    };
  }

  /* ── When each payment falls due ─────────────────────────────────────────
     The first payment is not tied to a calendar date: a seat cannot be paid
     for before it is verified. Stage 1 falls due once a registrar has called
     and confirmed, never later than the first session.
     ───────────────────────────────────────────────────────────────────── */
  const GRACE_DAYS = 3;

  function dueDates(stages, cal) {
    const before = (n) => addDays(parseISO(cal.dates[n - 1]), -1);
    const first = {
      label: 'On confirmation',
      note: 'within ' + GRACE_DAYS + ' days of the registrar’s call',
      latest: cal.first
    };
    if (stages === 1) return [first];
    if (stages === 2) return [first, { label: 'Before session 5', note: shortDate(before(5)) }];
    return [
      first,
      { label: 'Before session 6', note: shortDate(before(6)) },
      { label: 'Before session 8', note: shortDate(before(8)) }
    ];
  }

  /* ── A short, phone-readable reference number ────────────────────────── */
  function reference(prefix) {
    const stamp = Date.now().toString(36).toUpperCase().slice(-5);
    const rand = Math.random().toString(36).toUpperCase().slice(2, 6);
    return (prefix || 'BCR') + '-' + stamp + '-' + rand;
  }

  return {
    // dates
    iso,
    parseISO,
    addDays,
    longDate,
    shortDate,
    weekday,
    calendar,
    daysUntil,
    todayManila: iso_manila,
    // money
    peso,
    round,
    // promos & plans
    PLANS,
    PAYMENT_PLANS,
    plan,
    paymentPlan,
    plansForFirstChild,
    earlyBirdOpen,
    dayMonth,
    buildQuote,
    reference,
    GRACE_DAYS
  };
});
