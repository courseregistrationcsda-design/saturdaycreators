/* ══════════════════════════════════════════════════════════════════════════
   THE ENROLLMENT CLOCK

   WHEN is a term open, and WHEN is its early bird running?

   Both used to be hardcoded: `terms[].open` was a hand-flipped boolean and the
   early bird was one fixed date. They are now worked out from the calendar,
   so the site keeps itself current without an edit on the day the lights change.

     browser → <script src="/lib/phase.js">   → window.Phase
     server  → const Phase = require('../lib/phase')

   ── The three dates that matter ─────────────────────────────────────────
     publishedOn   the day a term opens for enrollment. The early bird starts
                   here and runs for `earlyBirdDays`.
     session 1     classes begin. The last `lateWindowDays` before it carry
                   the late-enrollment notice.
     session 3     the door closes. Session 1 and 2 are late-enrollable at the
                   full fee; once session 3 has begun the term takes no more
                   enrollments and the NEXT term's countdown starts instead.

   ── The phases ──────────────────────────────────────────────────────────
     planned       Before publication. Pool only — no price, no countdown.
     open          Published, session 1 not yet run. Enrollable. The early
                   bird is live for its first 15 days and expires by itself.
     late-window   The last 7 days before session 1. Still `open`, plus the
                   notice: "classes start in N days, late enrollment closes…"
     late          Session 1 has run, session 3 has not. Enrollable at the
                   FULL term fee — no promo, no pro-rate.
     closed        Session 3 has begun. No more enrollments this round.
     done          The term is over.

   ── How a term inherits its publication date ────────────────────────────
     A term with no explicit `publishedOn` publishes the day the PREVIOUS
     term closes — i.e. the day the previous term's session 3 runs. That is
     the "close enrollments until the next round, then the next term opens
     its countdown" handover, done by the calendar instead of by hand.

     Term 1 has no predecessor, so it carries an explicit date: the day this
     site went live.
   ══════════════════════════════════════════════════════════════════════════ */

(function (root, factory) {
  const PROGRAM =
    typeof module === 'object' && module.exports
      ? require('../data/program.js')
      : root.PROGRAM;

  /* The calendar lives in the quote engine. The browser has it as
     window.Quote; the server requires it directly. */
  const Quote =
    typeof module === 'object' && module.exports
      ? require('./quote.js')
      : root.Quote;

  const Phase = factory(PROGRAM, Quote);
  if (typeof module === 'object' && module.exports) module.exports = Phase;
  if (root) root.Phase = Phase;
})(typeof self !== 'undefined' ? self : this, function (PROGRAM, Quote) {
  'use strict';

  const DAY = 86400000;

  /* Every window in ONE place. Change a rule here, not in five files. */
  const RULES = {
    /* Days before session 1 that the late-enrollment notice appears. */
    lateWindowDays: 7,
    /* Once this session has begun, the term takes no more enrollments.
       3 means sessions 1 and 2 remain openable. */
    closeAfterSession: 3,
    /* How long the early bird runs, from publication. */
    earlyBirdDays: 15
  };

  /* ── Dates ───────────────────────────────────────────────────────────── */

  const parseISO = (s) => new Date(s + 'T00:00:00Z');
  const isoUTC = (d) => d.toISOString().slice(0, 10);
  const addDays = (d, n) => new Date(d.getTime() + n * DAY);
  const daysBetween = (from, to) => Math.round((to - from) / DAY);

  /** Today in Manila, as YYYY-MM-DD. Never trust the device's timezone. */
  function today(now) {
    return Quote.todayManila(now);
  }

  const calendarOf = (term) => Quote.calendar(term.n);

  /** The date session `n` runs. Clamped to the last date in the term. */
  function sessionDate(term, n) {
    const dates = calendarOf(term).dates;
    return dates[Math.min(n - 1, dates.length - 1)];
  }

  /** The date a term closes: the day its `closeAfterSession` session runs. */
  function closeDate(term) {
    return sessionDate(term, RULES.closeAfterSession);
  }

  /**
   * The day a term opens for enrollment.
   * Explicit `publishedOn` wins; otherwise it is the day the previous term
   * closed. Term 1 has no predecessor, so it must carry its own.
   */
  function publishedOn(term) {
    if (term.publishedOn) return term.publishedOn;
    const idx = PROGRAM.terms.findIndex((t) => t.n === term.n);
    const prev = PROGRAM.terms[idx - 1];
    if (prev) return closeDate(prev);
    return term.first; // last resort: open on day one
  }

  /* ── The phase ───────────────────────────────────────────────────────── */

  /**
   * Where is this term today?
   * @returns {{
   *   n:number, phase:string, enrollable:boolean, joinable:boolean,
   *   notice:boolean, publishedOn:string, opensOn:string, closesOn:string,
   *   daysUntilOpen:number, daysUntilClose:number, daysPublished:number,
   *   message:string
   * }}
   */
  function of(term, now) {
    const cal = calendarOf(term);
    const todayISO = today(now);
    const nowDate = parseISO(todayISO);

    const published = publishedOn(term);
    const firstDate = parseISO(cal.first);
    const closes = closeDate(term);

    const daysUntilOpen = daysBetween(nowDate, firstDate);
    const daysUntilClose = daysBetween(nowDate, parseISO(closes));
    const daysPublished = daysBetween(parseISO(published), nowDate);
    /* How many sessions have actually run, so copy can say "session 1 has
       run" vs "sessions 1–2 have run" without guessing. */
    const sessionsRun = cal.dates.filter((d) => d <= todayISO).length;

    let phase;
    if (todayISO > cal.last) {
      phase = 'done';
    } else if (todayISO >= closes) {
      phase = 'closed';
    } else if (todayISO >= cal.first) {
      phase = 'late';
    } else if (todayISO < published) {
      phase = 'planned';
    } else if (daysUntilOpen <= RULES.lateWindowDays) {
      phase = 'late-window';
    } else {
      phase = 'open';
    }

    /* Enrollable from publication until session 3 begins. */
    const enrollable = phase === 'open' || phase === 'late-window' || phase === 'late';
    /* The pool is for a term that cannot be enrolled in yet. Once it is
       published and enrollable, pooling it would demote the visitor to a
       wish list, so the pool disappears. */
    const joinable = phase === 'planned';
    /* The notice belongs to the last 7 days only. */
    const notice = phase === 'late-window';

    return {
      n: term.n,
      phase,
      enrollable,
      joinable,
      notice,
      publishedOn: published,
      opensOn: cal.first,
      closesOn: closes,
      daysUntilOpen,
      daysUntilClose,
      daysPublished,
      sessionsRun,
      message: messageFor(term, phase, daysUntilOpen, daysUntilClose, cal)
    };
  }

  const plural = (n, word) => n + ' ' + word + (n === 1 ? '' : 's');

  function messageFor(term, phase, daysUntilOpen, daysUntilClose, cal) {
    const name = 'Term ' + term.n + ' · ' + term.title;
    const opens = Quote.shortDate(cal.first);
    const closes = Quote.shortDate(closeDate(term));

    switch (phase) {
      case 'late-window':
        return (
          (daysUntilOpen <= 0
            ? 'Classes start today'
            : 'Classes start in ' + plural(daysUntilOpen, 'day')) +
          '. Late enrollment for ' + name + ' closes ' + closes + '.'
        );
      case 'late':
        return (
          'Late enrollment is open for ' + name + ' for ' +
          plural(Math.max(daysUntilClose, 0), 'more day') +
          ', until session ' + RULES.closeAfterSession + ' on ' + closes +
          '. The full term fee applies.'
        );
      case 'closed':
        return (
          name + ' is no longer taking enrollments. Session ' +
          RULES.closeAfterSession + ' has begun, so new seats open again with the next round.'
        );
      case 'done':
        return name + ' has finished.';
      case 'planned':
        return name + ' opens for enrollment on ' + Quote.shortDate(publishedOn(term)) + '.';
      default:
        return 'Enrollment is open for ' + name + ', starting ' + opens + '.';
    }
  }

  /* ── The early bird ──────────────────────────────────────────────────── */

  /**
   * The early bird runs for `earlyBirdDays` from publication, inclusive.
   * It needs no cron: comparing today to the computed window closes it.
   */
  function earlyBird(term, now) {
    /* An advertised deadline wins over the computed window, so a date already
       promised to families never moves underneath them. */
    if (term && term.earlyBirdUntil) {
      const t = today(now);
      return {
        publishedOn: publishedOn(term),
        closesOn: term.earlyBirdUntil,
        open: t <= term.earlyBirdUntil && of(term, now).enrollable,
        daysLeft: Math.max(daysBetween(parseISO(t), parseISO(term.earlyBirdUntil)), 0),
        overridden: true
      };
    }

    const start = publishedOn(term);
    const last = isoUTC(addDays(parseISO(start), RULES.earlyBirdDays - 1));
    const todayISO = today(now);

    return {
      publishedOn: start,
      closesOn: last,
      open: todayISO <= last && of(term, now).enrollable,
      daysLeft: Math.max(daysBetween(parseISO(todayISO), parseISO(last)), 0)
    };
  }

  /* ── Which term is "the" term? ───────────────────────────────────────────
     Three different questions, three different answers. Do not collapse them.
     ───────────────────────────────────────────────────────────────────── */

  /** The term a visitor can enroll in right now. */
  function enrollableTerm(now) {
    return PROGRAM.terms.find((t) => of(t, now).enrollable) || null;
  }

  /** The term to feature on Home: the enrollable one, else the next planned. */
  function activeTerm(now) {
    return (
      enrollableTerm(now) ||
      PROGRAM.terms.find((t) => of(t, now).joinable) ||
      PROGRAM.terms[PROGRAM.terms.length - 1]
    );
  }

  /** The next term that cannot be enrolled in yet — the one the pool is for. */
  function nextTerm(now) {
    return PROGRAM.terms.find((t) => of(t, now).joinable) || null;
  }

  /** Any term in its 7-day late window, if one is. */
  function noticeTerm(now) {
    return PROGRAM.terms.find((t) => of(t, now).notice) || null;
  }

  /** Every term with its phase attached — for grids and checks. */
  function all(now) {
    return PROGRAM.terms.map((t) => Object.assign({}, t, { phase: of(t, now) }));
  }

  return {
    RULES,
    of,
    all,
    earlyBird,
    publishedOn,
    closeDate,
    sessionDate,
    enrollableTerm,
    activeTerm,
    nextTerm,
    noticeTerm,
    today,
    /* exported for the checks */
    _addDays: addDays,
    _isoUTC: isoUTC
  };
});
