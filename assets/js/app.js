/* ══════════════════════════════════════════════════════════════════════════
   CSDA · BOOKREATIVE EDITION — the app

   Structure
     · A shell with five screens. Exactly one is visible at a time, so the
       visitor is never handed the whole brochure in one scroll.
     · A pushed screen (`.stack`) slides over the shell for a single term,
       like pushing a view in a native app.
     · A four-step enrollment wizard with a running total pinned to the foot.

   Data
     Everything comes from /data/program.js and /lib/quote.js — the same two
     files the email functions read, so the numbers cannot disagree.
   ══════════════════════════════════════════════════════════════════════════ */

(function () {
  'use strict';

  const P = window.PROGRAM;
  const Q = window.Quote;
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));

  const money = Q.peso;
  const term1 = P.terms[0];
  const EMAIL_RE = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}$/;

  function prefersReducedMotion() {
    try {
      return typeof window.matchMedia === 'function'
        ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
        : false;
    } catch (error) {
      return false;
    }
  }

  /* ══ The enrollment clock ══════════════════════════════════════════════
     Whether a term is open, in its late window, or shut is worked out from
     the calendar by lib/phase.js — not from a hand-flipped flag. Everything
     below asks `PH` rather than reading a boolean.
     ══════════════════════════════════════════════════════════════════════ */
  const PH = window.Phase;

  /** The phase record for a term, computed once per render. */
  const phaseOf = (term) => PH.of(term);

  /** The badge a term card wears. Reads the phase, never a boolean. */
  function statusLabel(term) {
    switch (phaseOf(term).phase) {
      case 'planned':     return 'Coming soon';
      case 'open':        return 'Now enrolling';
      case 'late-window': return 'Closing soon';
      case 'late':        return 'Late enrollment';
      case 'closed':      return 'Enrollment closed';
      default:            return 'Finished';
    }
  }

  /* ══ Toast ═════════════════════════════════════════════════════════════ */
  let toastTimer;
  function toast(message) {
    const el = $('#toast');
    if (!el) return;
    el.textContent = message;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 2600);
  }

  /* ══════════════════════════════════════════════════════════════════════
     THE SHELL
     ══════════════════════════════════════════════════════════════════════ */
  const SCREENS = {
    home: { title: 'Creative Digital Arts', kicker: 'Bookreative Edition', pill: '2027' },
    terms: { title: 'The four terms', kicker: '2027 programme', pill: '4 terms' },
    fees: { title: 'Fees', kicker: 'Term bundles', pill: 'Per term' },
    enroll: { title: 'Enroll', kicker: 'Term 1 · Creative Writing', pill: '' },
    help: { title: 'Questions', kicker: 'Good to know', pill: 'FAQ' },
    done: { title: 'Enrollment', kicker: 'Seat reserved', pill: '✓' }
  };

  const TAB_ORDER = ['home', 'terms', 'fees', 'enroll', 'help'];
  const state = {
    screen: 'home',
    stackOpen: false,
    step: 1,
    submitted: false
  };

  /** Show a tab screen. `fromPop` skips history work when a popstate did it. */
  function show(screen, fromPop) {
    if (!SCREENS[screen]) return;

    // A tab tap always dismisses a pushed term view.
    if (state.stackOpen && !fromPop) closeStack(true);

    const previous = state.screen;
    state.screen = screen;

    $$('.screen').forEach((el) => {
      const active = el.dataset.screen === screen;
      el.hidden = !active;
      el.classList.remove('is-entering');
      if (active && previous !== screen && !prefersReducedMotion()) {
        // Force a reflow so the animation restarts even if it just ran.
        void el.offsetWidth;
        el.classList.add('is-entering');
      }
      if (active) el.scrollTop = 0;
    });

    // App bar
    const meta = SCREENS[screen];
    $('#appBarTitle').textContent = meta.title;
    $('#appBarKicker').textContent = meta.kicker;
    // The fees badge states the live offer rather than printing a peso glyph.
    $('#appBarPill').textContent =
      screen === 'fees' ? (Q.earlyBirdOpen() ? 'Save 15%' : 'Per term') : meta.pill;
    $('#appBack').hidden = screen === 'home' || screen === 'done';

    // Tab bar
    $$('.tab').forEach((tab) => {
      const active = tab.dataset.screenGo === screen;
      tab.classList.toggle('is-active', active);
      tab.setAttribute('aria-selected', active ? 'true' : 'false');
      if (active) tab.setAttribute('aria-current', 'page');
      else tab.removeAttribute('aria-current');
    });

    // The tab bar has nothing to do on the confirmation screen.
    $('#tabbar').style.display = screen === 'done' ? 'none' : '';

    // Opening the wizard after a completed enrollment starts a fresh one,
    // so a second child never inherits the first child's details.
    if (screen === 'enroll') {
      if (state.submitted) {
        state.submitted = false;
        resetWizard(true);
      }
      requestAnimationFrame(sizeWizard);
    }

    if (screen === 'fees') renderFeesIfNeeded();
    if (screen === 'terms') renderTermGridIfNeeded();

    if (!fromPop) {
      try {
        // Loading straight onto a screen replaces the entry so the first Back
        // press leaves the app; every later tap pushes its own entry.
        history[history.state ? 'pushState' : 'replaceState']({ screen }, '', '#' + screen);
      } catch (error) {
        /* file:// and some embedded webviews block history — never fatal. */
      }
    }
  }

  function go(screen) {
    show(screen);
  }

  document.addEventListener('click', (e) => {
    const target = e.target.closest('[data-screen-go]');
    if (!target) return;
    e.preventDefault();
    const to = target.dataset.screenGo;
    go(to);

    /* "Try one Saturday" on the Fees screen opens the wizard with the Test
       Drive already switched on, so the choice is remembered rather than
       asked for twice. It does not skip step 1: the student still has to be
       named before anything else can be validated. */
    if (target.hasAttribute('data-trial-go')) {
      const box = $('#testDrive');
      if (box && !box.checked) {
        box.checked = true;
        box.dispatchEvent(new Event('change', { bubbles: true }));
        toast(`Test Drive selected — ${money(P.fees.firstSessionTestDrive)} for Session 1`);
      }
    }
  });

  $('#appBack').addEventListener('click', () => go('home'));

  window.addEventListener('popstate', (e) => {
    if (state.stackOpen) {
      closeStack(true);
      return;
    }
    const to = (e.state && e.state.screen) || 'home';
    show(to, true);
  });

  /* ══════════════════════════════════════════════════════════════════════
     THE PUSHED TERM SCREEN
     ══════════════════════════════════════════════════════════════════════ */
  let lastFocus = null;

  /* `moveFocus` is only true when the term was opened by a deliberate
     interaction. On a cold deep link (#term-2 pasted or shared) there has been
     no interaction, and focusing Back paints a focus ring on first load that
     looks like a bug. The ring is still drawn for keyboard users, because that
     path goes through a real click. */
  function openTerm(n, moveFocus) {
    const term = P.terms.find((t) => t.n === n);
    if (!term) return;

    const cal = Q.calendar(term.n);
    lastFocus = document.activeElement;

    const stack = $('#stack');
    stack.style.setProperty('--tone', term.accent);

    $('#stackKicker').textContent = `Term ${term.n} · ${term.status}`;
    $('#stackTitle').textContent = term.title;

    /* A real <img> inside the band, so the drift is one promoted transform —
       a background-image would repaint the photo every frame. */
    const art = $('#tdArt');
    art.style.backgroundImage = 'none';
    art.innerHTML =
      `<img class="term-hero__zoom" src="${term.wide || term.image}" alt="" width="960" height="592" ` +
      `fetchpriority="high" decoding="async" ` +
      `style="object-position:${term.focus || 'center'}" />` +
      `<span class="term-hero__tag">Term ${term.n}</span>`;

    $('#tdKick').textContent = term.kicker;
    $('#tdTitle').textContent = term.title;
    $('#tdBlurb').textContent = term.blurb;
    $('#tdOutput').textContent = term.output;

    $('#tdFacts').innerHTML = `
      <div><p class="k">Sessions</p><p class="v">8</p></div>
      <div><p class="k">Runs</p><p class="v">${term.dates.replace(', 2027', '')}</p></div>
      <div><p class="k">When</p><p class="v">Sat · 9–12</p></div>`;

    $('#tdSessions').innerHTML = term.outline
      .map(
        (s, i) => `
      <details class="session"${i === 0 ? ' open' : ''}>
        <summary class="session__btn">
          <span class="session__n">${i + 1}</span>
          <span class="session__t">${s.topic}</span>
          <span class="session__plus" aria-hidden="true"></span>
        </summary>
        <div class="session__panel"><p>${s.work}</p></div>
      </details>`
      )
      .join('');

    const cta = $('#tdCta');
    const ph = phaseOf(term);
    if (ph.enrollable) {
      cta.innerHTML = `
        <button class="btn btn--berry" type="button" data-term-enroll>Reserve a seat in Term ${term.n}</button>
        <button class="btn btn--ghost" type="button" id="termFees">See the fees</button>`;
      cta.querySelector('[data-term-enroll]').addEventListener('click', () => {
        goFromStack('enroll');
      });
      cta.querySelector('#termFees').addEventListener('click', () => {
        goFromStack('fees');
      });
      $('#tdNote').textContent = `${Q.longDate(cal.first)} – ${Q.longDate(cal.last)} · 8 Saturdays · 9:00 am – 12:00 pm.`;

      /* During the late sessions the early bird is gone and the seat is
         still full price. State it before they tap, not after. */
      if (ph.phase === 'late') {
        const note = document.createElement('p');
        note.className = 'td-late';
        const ran = ph.sessionsRun;
        note.innerHTML =
          `<b>Late enrollment.</b> ${ran === 1 ? 'Session 1 has' : `Sessions 1–${ran} have`} already run. ` +
          `The full term fee of ${money(P.fees.singleTerm)} applies — the early bird closed before classes began. ` +
          `Enrollment shuts when session ${PH.RULES.closeAfterSession} begins on ${Q.longDate(ph.closesOn)}.`;
        cta.insertBefore(note, cta.firstChild);
      }
    } else if (!ph.joinable) {
      /* Closed or done. Neither an enroll button nor a pool form is honest
         here — point at the term that IS taking enrollments (preferred), else
         the next one that takes names at all. */
      const next =
        PH.enrollableTerm() ||
        P.terms.find((t) => phaseOf(t).joinable && t.n > term.n) ||
        P.terms.find((t) => phaseOf(t).joinable);
      cta.innerHTML = `
        <div class="td-closed">
          <p class="td-closed__h">
            <b>${
              ph.phase === 'done'
                ? `Term ${term.n} has finished.`
                : `Enrollment for Term ${term.n} has closed.`
            }</b>
          </p>
          <p class="td-closed__b">
            ${
              ph.phase === 'done'
                ? 'The class ran its eight Saturdays and finished with a printed zine, a gallery hang, a bound storybook or a designed cover.'
                : `Session ${PH.RULES.closeAfterSession} began on ${Q.longDate(ph.closesOn)}, so no new seats open for this round.`
            }
            ${
              next && phaseOf(next).enrollable
                ? `Seats are open now for Term ${next.n} · ${next.title}.`
                : next
                  ? `Term ${next.n} · ${next.title} is taking names for the next round.`
                  : ''
            }
          </p>
        </div>`;

      if (next) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'btn btn--berry';
        btn.textContent = phaseOf(next).enrollable
          ? `Enroll in Term ${next.n}`
          : `Join the pool for Term ${next.n}`;
        btn.addEventListener('click', () => openTerm(next.n, true));
        cta.appendChild(btn);
      }

      const call = document.createElement('a');
      call.className = 'btn btn--ghost';
      call.href = `tel:${P.school.phoneDial}`;
      call.textContent = `Call ${P.school.phoneDisplay}`;
      cta.appendChild(call);

      $('#tdNote').textContent = `${Q.longDate(cal.first)} – ${Q.longDate(cal.last)} · 8 Saturdays · 9:00 am – 12:00 pm.`;
    } else {
      const prev = P.terms.find((t) => t.n === term.n - 1);
      cta.innerHTML = `
        <p class="pool__lede">
          This term has not opened yet. Leave the student's details and we will pool them for
          ${term.title} — a registrar calls the contact number you give here when the term opens.
        </p>

        <form class="pool" id="poolForm" novalidate>
          <div class="pool__field">
            <label for="pool-student">Student full name <span class="req">*</span></label>
            <input id="pool-student" name="studentName" type="text" autocomplete="name"
                   placeholder="e.g. Juan Dela Cruz" maxlength="100" required />
            <span class="pool__err" data-for="studentName">Enter the student's full name.</span>
          </div>

          <div class="pool__field">
            <label for="pool-phone">Parent contact number <span class="req">*</span></label>
            <input id="pool-phone" name="parentPhone" type="tel" inputmode="tel" autocomplete="tel"
                   placeholder="e.g. 0917 123 4567" maxlength="30" required />
            <span class="pool__err" data-for="parentPhone">Enter a number a registrar can call.</span>
          </div>

          <div class="pool__field">
            <label for="pool-parent-email">Parent email <span class="req">*</span></label>
            <input id="pool-parent-email" name="parentEmail" type="email" inputmode="email"
                   autocomplete="email" placeholder="parent@email.com" maxlength="254" required />
            <span class="pool__err" data-for="parentEmail">Enter a valid parent email.</span>
          </div>

          <div class="pool__field">
            <label for="pool-student-email">Student email <span class="opt">optional</span></label>
            <input id="pool-student-email" name="studentEmail" type="email" inputmode="email"
                   autocomplete="email" placeholder="student@email.com" maxlength="254" />
            <span class="pool__err" data-for="studentEmail">Enter a valid student email, or leave it blank.</span>
          </div>

          <div class="honeypot" aria-hidden="true">
            <label for="pool-website">Website</label>
            <input id="pool-website" name="website" type="text" tabindex="-1" autocomplete="off" />
          </div>

          <button class="btn btn--pool btn--block btn--lg" type="submit" id="poolSubmit">
            Add to the pool
            <svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true"><use href="#i-plus" /></svg>
          </button>
          <p class="pool__ok" id="poolOk" role="status"></p>
        </form>

        <p class="pool__next">
          Don't wait to get started —
          <button type="button" class="pool__link" data-term-enroll>enroll in Term 1 first</button>
        </p>`;
      cta.querySelector('[data-term-enroll]').addEventListener('click', () => {
        goFromStack('enroll');
      });
      bindPool(term, prev);
      $('#tdNote').textContent = `Opens after Term ${term.n - 1}. ${Q.longDate(cal.first)} – ${Q.longDate(cal.last)}.`;
    }

    sharingTerm = term.n;

    stack.hidden = false;
    stack.setAttribute('aria-hidden', 'false');
    stack.classList.remove('is-closing');
    $('#stackScroll').scrollTop = 0;
    state.stackOpen = true;
    if (moveFocus) $('#stackBack').focus({ preventScroll: true });

    try {
      history.pushState({ stack: n, screen: state.screen }, '', '#term-' + n);
    } catch (error) {
      /* ignore */
    }
  }

  function closeStack(fromPop) {
    if (!state.stackOpen) return;
    const stack = $('#stack');
    stack.hidden = true;
    stack.setAttribute('aria-hidden', 'true');
    state.stackOpen = false;

    if (lastFocus && document.contains(lastFocus)) lastFocus.focus({ preventScroll: true });
    if (!fromPop) {
      try {
        history.back();
      } catch (error) {
        /* ignore */
      }
    }
  }

  /* "See the fees" and "Reserve a seat" sit inside the pushed term. Closing it
     with `history.back()` queues a popstate that lands *after* the next screen
     has been shown, and re-shows the screen we came from — which is why "See
     the fees" used to land on Terms. Replace the term's history entry with the
     destination instead: one entry, nothing left in flight. */
  function goFromStack(screen) {
    const stack = $('#stack');
    stack.hidden = true;
    stack.setAttribute('aria-hidden', 'true');
    state.stackOpen = false;

    show(screen, true); // fromPop: show() must not write its own entry
    try {
      history.replaceState({ screen }, '', '#' + screen);
    } catch (error) {
      /* file:// and some embedded webviews block history — never fatal. */
    }
  }

  $('#stackBack').addEventListener('click', () => closeStack());

  /* ── Share one term ─────────────────────────────────────────────────────
     A parent deciding with a partner sends the term they are looking at. The
     native sheet is offered first, because on a phone that is the shortest
     path to Messenger; the clipboard is the fallback, and reading the link
     aloud is the last resort. */
  let sharingTerm = null;
  $('#shareTerm').addEventListener('click', async () => {
    const n = sharingTerm;
    const term = P.terms.find((t) => t.n === n) || P.activeTerm;
    const url = `${location.origin}${location.pathname}#term-${term.n}`;
    const title = `Term ${term.n} · ${term.title}`;
    const text =
      `${title} (${term.dates}) — Creative Digital Arts Program, Cordillera School of ` +
      `Digital Arts. Saturdays 9–12nn in Baguio. ${money(P.fees.earlyBird.price)} per term ` +
      `while the early bird is open — with a 50% refund before the 3rd session.`;

    try {
      if (navigator.share) {
        await navigator.share({ title, text, url });
        return;
      }
      throw new Error('no-share');
    } catch (error) {
      // A dismissed share sheet is not a failure worth reporting.
      if (error && error.name === 'AbortError') return;
      try {
        await writeClipboard(url);
        toast('Link copied — paste it in Messenger');
      } catch (copyError) {
        toast(url);
      }
    }
  });

  /** Clipboard with the old execCommand path for webviews that lack the API. */
  async function writeClipboard(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
      return;
    }
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(area);
    if (!ok) throw new Error('copy-failed');
  }

  /* ── The pool ───────────────────────────────────────────────────────────
     For a term that has not opened. The visitor leaves the student's details
     and a registrar calls when it does — the same promise Term 1 makes, kept
     for the two terms that are still months away. */
  function bindPool(term, prev) {
    const form = $('#poolForm');
    if (!form) return;

    const out = $('#poolOk');
    const setError = (name, bad) => {
      const field = $(`.pool__field:has([name="${name}"])`);
      if (field) field.classList.toggle('has-error', bad);
    };

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      out.classList.remove('show', 'is-bad');

      const payload = {
        term: term.n,
        studentName: $('#pool-student').value.trim(),
        parentPhone: $('#pool-phone').value.trim(),
        parentEmail: $('#pool-parent-email').value.trim(),
        studentEmail: $('#pool-student-email').value.trim(),
        website: $('#pool-website').value
      };

      const bad = [];
      if (payload.studentName.length < 2) bad.push('studentName');
      if (payload.parentPhone.replace(/\D/g, '').length < 7) bad.push('parentPhone');
      if (!EMAIL_RE.test(payload.parentEmail)) bad.push('parentEmail');
      if (payload.studentEmail && !EMAIL_RE.test(payload.studentEmail)) bad.push('studentEmail');

      ['studentName', 'parentPhone', 'parentEmail', 'studentEmail'].forEach((n) => setError(n, false));

      if (bad.length) {
        bad.forEach((n) => setError(n, true));
        const first = form.querySelector(`[name="${bad[0]}"]`);
        if (first) first.focus({ preventScroll: false });
        out.classList.add('show', 'is-bad');
        out.textContent =
          bad.length === 1 ? 'One detail needs checking.' : `${bad.length} details need checking.`;
        return;
      }

      const button = $('#poolSubmit');
      const label = button.innerHTML;
      button.disabled = true;
      button.textContent = 'Adding…';

      try {
        const res = await fetch('/api/pool', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data.ok) {
          if (data.fields) Object.keys(data.fields).forEach((n) => setError(n, true));
          throw new Error(data.error || 'Could not add you just now.');
        }

        form.reset();
        out.classList.add('show');
        /* The promise "a registrar will call" is kept by a person, not a
           scheduler — nothing is stored and no notification is sent when the
           term opens. Giving the number here means an unkept promise has a
           way for the parent to chase it instead of just waiting. */
        const ring = P.school.phoneDisplay;
        out.textContent = data.reference
          ? `You're in the pool for Term ${term.n} · ${term.title}. A confirmation is on its ` +
            `way to ${payload.parentEmail}, and a registrar will call ${payload.parentPhone} ` +
            `when it opens — reference ${data.reference}. If you have not heard from us, ` +
            `call ${ring}.`
          : `You're in the pool for Term ${term.n} · ${term.title}. A confirmation is on its ` +
            `way to ${payload.parentEmail}, and a registrar will call ${payload.parentPhone} ` +
            `when it opens. If you have not heard from us, call ${ring}.`;
        toast('Added to the pool');
      } catch (error) {
        out.classList.add('show', 'is-bad');
        out.textContent = error.message || 'Could not add you just now.';
      } finally {
        button.disabled = false;
        button.innerHTML = label;
      }
    });
  }

  /* ══════════════════════════════════════════════════════════════════════
     HOME + TERMS RENDERING
     ══════════════════════════════════════════════════════════════════════ */
  /* ── How to pay ─────────────────────────────────────────────────────────
     Rendered from PROGRAM.payment, so the account number exists in exactly
     one place and the call-first rule cannot drift between the page and the
     confirmation email. */
  function renderPayment() {
    const P = window.PROGRAM.payment;
    const warn = $('#payWarning');
    const steps = $('#paySteps');
    const bank = $('#payBank');
    if (!warn || !steps || !bank) return;

    warn.textContent = P.warning;
    /* The page says "email it to us"; the email says "reply to this email".
       Same instruction, different medium — do not reuse one string for both. */
    const list = P.stepsSite && P.stepsSite.length ? P.stepsSite : P.steps;
    steps.innerHTML = list.map((step) => `<li>${step}</li>`).join('');

    /* The scannable version of the same order, always on screen. */
    const flow = $('#payFlow');
    if (flow) {
      flow.innerHTML = (P.stepsFlow || [])
        .map(
          (label, i) =>
            `<li class="pay-flow__i"><b>${i + 1}</b><span>${label}</span></li>`
        )
        .join('');
    }
    bank.innerHTML = [
      ['Bank', P.bank.name],
      ['Account name', P.bank.accountName],
      ['Account number', P.bank.accountNumber]
    ]
      .map(([k, v]) => `<div class="pay-bank__row"><dt>${k}</dt><dd>${v}</dd></div>`)
      .join('');

    /* Where the screenshot actually goes. Named here rather than in step 5 so
       the address is a link, and so it cannot drift from program.js. */
    const send = $('#paySend');
    if (send) {
      const mail = window.PROGRAM.school.email;
      send.innerHTML =
        'Send the screenshot to <a class="pay-note__link" href="mailto:' +
        mail +
        '">' +
        mail +
        '</a>, or message the school on Messenger. A reference number, if you have one, goes in the subject.';
    }
  }

  /* ── At a glance ────────────────────────────────────────────────────────
     The strip under the hero. Rendered rather than hard-coded so the price
     follows the early-bird clock and the venue follows program.js. */
  function renderFacts() {
    const g = P.atAGlance;
    /* Early bird counts only while the featured term is enrollable AND its
       15-day window is live. A closed promo must not show a discounted price. */
    const term = PH.activeTerm();
    const open = term ? PH.earlyBird(term).open : false;

    $('#factPrice').textContent = open ? money(P.fees.earlyBird.price) : money(P.fees.singleTerm);
    $('#factWhen').textContent = g.when;
    $('#factVenue').textContent = g.venue;
    $('#factWho').textContent = g.who;
  }

  /* ── The refund, stated once in full on the Fees screen ───────────────── */
  function renderRefund() {
    const R = P.refund;
    $('#refundBody').textContent = R.body;
    $('#refundClaim').textContent = R.claim;
  }

  /* The late-enrollment notice. Appears for exactly the 7 days before a
     term's first session, and disappears by itself afterwards. */
  function renderNotice() {
    const box = $('#lateNotice');
    if (!box) return;
    const term = PH.noticeTerm();

    if (!term) {
      box.hidden = true;
      return;
    }

    const ph = phaseOf(term);
    box.hidden = false;
    box.style.setProperty('--tone', term.accent);
    /* One short clause. It must never wrap or overflow: the inquiry card sits
       ~50px below this row and the fold is unforgiving on a 360px phone. The
       start date is not repeated here — the countdown card below already
       counts to it in 40px digits. */
    $('#lateNoticeText').textContent =
      `${ph.daysUntilOpen <= 0 ? 'Late enrollment' : 'Term ' + term.n + ' late enrollment'} · closes ${Q.dayMonth(ph.closesOn)}`;
    box.setAttribute(
      'aria-label',
      `Late enrollment. Term ${term.n}, ${term.title}, starts ${Q.longDate(ph.opensOn)}. ` +
        `Enrollment closes when session ${PH.RULES.closeAfterSession} begins on ${Q.longDate(ph.closesOn)}. Open the enrollment form.`
    );
    box.onclick = () => go('enroll');
  }

  function renderHome() {
    renderFacts();
    renderNotice();
    $('#homeTerms').innerHTML = P.terms
      .map((t) => {
        const ph = phaseOf(t);
        const live = ph.enrollable ? '<span class="dot-live"><i></i>Open</span>' : '';
        return `
        <button class="term-row term-row--${t.n} ${ph.enrollable ? '' : 'term-row--locked'}"
                type="button" data-term="${t.n}" style="--tone:${t.accent};--soft:${t.accent}14"
                aria-label="Term ${t.n}, ${t.title}, ${t.dates}. ${ph.enrollable ? 'Open.' : 'Not open yet.'}">
          <span class="term-row__art">
            <img src="${t.thumb}" srcset="${t.thumb} 320w, ${t.image} 480w" sizes="58px"
                 alt="" width="768" height="1376" loading="lazy" decoding="async" />
            <span class="term-row__n">T${t.n}</span>
          </span>
          <span class="term-row__body">
            <span class="term-row__t">${t.title} ${live}</span>
            <span class="term-row__d">${t.dates}</span>
            <span class="term-row__o">★ ${t.output}</span>
          </span>
          <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><use href="#i-chev" /></svg>
        </button>`;
      })
      .join('');

    // Promo teaser mirrors the live early-bird state.
    const eb = P.fees.earlyBird;
    const promoTerm = PH.activeTerm();
    const window = promoTerm ? PH.earlyBird(promoTerm) : { open: false };

    $('#promoPrice').textContent = money(window.open ? eb.price : eb.regular);
    $('#promoNote').textContent = window.open
      ? `per term until ${Q.longDate(window.closesOn)} — save ${money(eb.save)}`
      : `per term · ${money(P.fees.basePerSession)} per session`;
  }

  let termGridReady = false;
  function renderTermGridIfNeeded() {
    if (termGridReady) return;
    termGridReady = true;

    $('#termGrid').innerHTML = P.terms
      .map(
        (t) => `
      <button class="term-card term-card--${t.n} ${phaseOf(t).enrollable ? '' : 'term-card--locked'}" type="button"
              data-term="${t.n}" style="--tone:${t.accent};--soft:${t.accent}14"
              aria-label="Term ${t.n}, ${t.title}, ${t.dates}. Open.">
        <span class="term-card__art">
          <img src="${t.thumb}" srcset="${t.thumb} 320w, ${t.image} 480w"
                 sizes="(min-width: 520px) 440px, 92vw"
                 alt="" width="768" height="1376" loading="lazy" decoding="async" />
          <span class="term-card__tab">Term ${t.n}</span>
          <span class="term-card__status ${phaseOf(t).enrollable ? '' : 'term-card__status--soon'}">${statusLabel(t)}</span>
        </span>
        <span class="term-card__body">
          <span class="term-card__title">${t.title} <small>${t.kicker}</small></span>
          <span class="term-card__meta"><span><b>${t.dates.replace(', 2027', '')}</b><em>· 2027</em></span><span>Saturdays · 9–12nn</span></span>
          <span class="term-card__out">★ Output: ${t.output}</span>
        </span>
      </button>`
      )
      .join('');
  }

  document.addEventListener('click', (e) => {
    const trigger = e.target.closest('[data-term]');
    if (trigger) openTerm(Number(trigger.dataset.term), true);
  });

  /* ══════════════════════════════════════════════════════════════════════
     FEES
     ══════════════════════════════════════════════════════════════════════ */
  let feesReady = false;

  function renderFeesIfNeeded() {
    if (feesReady) return;
    feesReady = true;
    renderFees();
  }

  function renderFees() {
    const F = P.fees;
    const eb = F.earlyBird;
    const open = Q.earlyBirdOpen();

    renderRefund();

    $('#phTag').textContent = open ? `Early bird · 15% off` : `Regular rate`;
    $('#phNow').textContent = money(open ? eb.price : eb.regular);
    $('#phWas').innerHTML = open
      ? `<s>${money(eb.regular)}</s> per term · 8 sessions`
      : `per term · 8 sessions · ${money(F.basePerSession)} per session`;
    $('#phSave').textContent = open
      ? `Save ${money(eb.save)} · must enroll and pay on or before ${eb.deadlineLabel}`
      : `Single term at the regular rate. The early bird has closed.`;

    // Bundles
    $('#bundleList').innerHTML = [
      {
        t: '2-Term Combo',
        d: '16 sessions · 12.5% off',
        p: F.twoTermCombo.price,
        save: `save ${money(F.twoTermCombo.save)}`
      },
      {
        t: 'Full-Year Journey',
        d: '32 sessions · all four terms',
        p: F.fullYear.price,
        save: `save ${money(F.fullYear.save)}`
      }
    ]
      .map(
        (b) => `
      <button class="bundle" type="button" data-plan-go="${b.t === '2-Term Combo' ? 'combo2' : 'year4'}">
        <span class="bundle__body">
          <span class="bundle__t">${b.t}</span>
          <span class="bundle__d">${b.d}</span>
        </span>
        <span class="bundle__p"><b>${money(b.p)}</b><small>${b.save}</small></span>
        <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" style="color:var(--line-strong)"><use href="#i-chev" /></svg>
      </button>`
      )
      .join('');

    $$('[data-plan-go]').forEach((button) => {
      button.addEventListener('click', () => {
        wizard.planId = button.dataset.planGo;
        renderPlans();
        go('enroll');
        setTimeout(() => setStep(2), 60);
      });
    });

    // Special discounts
    const rows = [
      {
        n: 'Early Bird',
        tag: '15% off',
        b: `Limited slots. Must enroll and pay on or before ${eb.deadlineLabel}.`,
        p: money(eb.price)
      },
      {
        n: '2-Term Combo',
        tag: '12.5% off',
        b: `16 sessions across two terms. Regular ${money(F.twoTermCombo.regular)}.`,
        p: money(F.twoTermCombo.price)
      },
      {
        n: 'Full-Year Journey',
        tag: '4 terms',
        b: `32 sessions. Regular ${money(F.fullYear.regular)}.`,
        p: money(F.fullYear.price)
      },
      {
        n: 'Sibling Bundle',
        tag: '10% off',
        b: 'On the second child’s single-term enrollment.',
        p: money(Math.round(F.singleTerm * 0.9))
      },
      {
        n: 'CSDA Legacy',
        tag: '20% off',
        b: 'For families with a sibling or immediate family member who previously enrolled. Minimum two terms.',
        p: money(F.legacy.twoTerms)
      }
    ];

    $('#discountList').innerHTML = rows
      .map(
        (r) => `
      <div class="disc">
        <div class="disc__n">${r.n}<span>${r.tag}</span></div>
        <div class="disc__p">${r.p}</div>
        <div class="disc__b">${r.b}</div>
      </div>`
      )
      .join('');

    // Walk-in & trial
    $('#walkinList').innerHTML = [
      {
        t: 'Regular walk-in',
        p: money(F.payAsYouGoPerSession),
        b: 'Per session, subject to slot availability and prioritised after full-term enrollees.'
      },
      {
        t: 'Bring-a-friend',
        p: `${money(F.friendWalkIn.homeschooler)} + ${money(F.friendWalkIn.friend)}`,
        b: 'One Saturday, together: the homeschooler and a non-homeschooler friend.'
      }
    ]
      .map(
        (w) => `
      <div class="walkin">
        <div class="walkin__t"><b>${w.t}</b><span>${w.p}</span></div>
        <p>${w.b}</p>
      </div>`
      )
      .join('');

    // Promo terms
    $('#promoTermsList').innerHTML = P.promoTerms
      .map(
        (t, i) => `
      <div class="pt">
        <span class="pt__n">${i + 1}</span>
        <div><strong>${t.title}</strong><p>${t.body}</p></div>
      </div>`
      )
      .join('');
  }

  /* ══════════════════════════════════════════════════════════════════════
     HELP
     ══════════════════════════════════════════════════════════════════════ */
  const FAQ = [
    /* The refund is the question with money attached, so it opens the list
       rather than sitting seventh. The answer is generated from
       PROGRAM.refund, so the policy has one source. */
    {
      q: 'What is the refund policy?',
      a: P.refund.long
    },
    {
      q: 'Is my child too young — or too old?',
      a: 'Term 1 is open to Juniors (8–11) and Teens (12 and up). Both run at the same time on the same Saturday morning, so a family with one of each does a single drop-off. The classes are taught simultaneously, not combined.'
    },
    {
      q: 'Do we buy art materials or software?',
      a: 'No. Materials, tools, the classroom and the drawing tablets are part of the term fee. Students bring a notebook and their ideas. Where a term uses software, it is free and your child can keep using it at home.'
    },
    {
      q: 'What if we miss a Saturday?',
      a: 'Students are strongly encouraged to avoid absences so they stay on track with the term output. If a session falls on a public holiday it is cancelled and the remaining dates move a week later — the term still runs eight sessions. The published dates already account for the mid-term break and every skipped holiday.'
    },
    {
      q: 'How does payment actually work?',
      a: 'Nothing is charged on this site. A registrar calls to verify the enrollment, then emails the payment instructions and the official CSDA registration form. Every payment is receipted — do not send money without a receipt to match it.'
    },
    {
      q: 'Can we change our mind after the first session?',
      a: 'Yes — that is what the ₱1,000 First-Session Test Drive is for. If you enroll in a bundle afterwards, the full ₱1,000 comes off your balance. If you do not continue, ₱650 covers the attended session and ₱350 is a non-refundable administrative slot fee.'
    },
    {
      q: 'We are not a homeschool family. Can we join?',
      a: 'The program is designed for homeschoolers in Grades 4–10, and the Bring-a-Friend Walk-In Promo exists for a non-homeschooler friend attending the same day. Talk to us about a full term.'
    },
    {
      q: 'Is this credited in our homeschool records?',
      a: 'The program is TLE-ICT aligned. CSDA issues a certificate for each term completed, and the year-end GRADSHOW! closes the full four-term journey.'
    }
  ];

  /* The contact card and the logo link are data, not markup: two registrars
     with their own numbers, one Facebook page, all in program.js. */
  function renderContact() {
    const S = P.school;
    const tel = (c) => c.phoneDial || String(c.phone || '').replace(/\s/g, '');
    const people = (S.contacts || []).filter((c) => c.name && c.phone);

    /* Two registrars with two numbers. Each slot is its own tap target, so a
       parent who wants Noelle is never dialled through to Jofel. Both cards
       are filled from the same array — one source, two mirrors. */
    const slots = [
      { link: '#inquiryLine1', number: '#inquiryPhone', name: '#inquiryWho1', who: '#contactWho', phone: '#contactPhone' },
      { link: '#inquiryLine2', number: '#inquiryPhone2', name: '#inquiryWho2', who: '#contactWho2', phone: '#contactPhone2' }
    ];

    slots.forEach((slot, i) => {
      const person = people[i];
      [$(slot.link), $(slot.phone)].forEach((el) => {
        if (!el) return;
        if (person) {
          el.href = `tel:${tel(person)}`;
          el.hidden = false;
        } else {
          el.hidden = true;
        }
      });
      const num = $(slot.number);
      if (num) num.textContent = person ? person.phone : '';
      const name = $(slot.name);
      if (name) name.textContent = person ? person.name : '';
      const who = $(slot.who);
      if (who) {
        who.textContent = person ? `${person.name}${person.role ? ' · ' + person.role.toLowerCase() : ''}` : '';
        who.hidden = !person;
      }
    });


    /* A mailto: with a subject and a prompt body opens a draft rather than an
       empty compose window, so the message is one line away from sending. */
    const mail = $('#contactMail');
    if (mail && S.email) {
      const subject = 'Inquiry · Creative Digital Arts Program';
      const body =
        'Hello CSDA,\n\n' +
        "I'd like to ask about [topic].\n\n" +
        "Student's grade: \n" +
        'Mobile: \n\n' +
        'Thank you!';
      mail.href = `mailto:${S.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
      const text = $('#contactMailText');
      if (text) text.textContent = S.email;
    }

    if (S.facebook) $('#logoLink').href = S.facebook;
    const messenger = $('#contactMessenger');
    if (messenger && S.messenger) messenger.href = S.messenger;
  }

  /* ══════════════════════════════════════════════════════════════════════
     THE ABSENCE SLIP
     A parent picks one of the real class Saturdays, says why, and sends. The
     date list is built from the same calendars the term screens use, so it
     cannot offer a Tuesday or a skipped week.
     ══════════════════════════════════════════════════════════════════════ */
  function bindAbsenceSlip() {
    const form = $('#slipForm');
    if (!form) return;

    /* Every scheduled class Saturday across the four terms, grouped by term,
       and only dates that have not already passed. */
    const select = $('#slip-date');
    const todayISO = PH.today();
    const groups = P.terms
      .map((term) => {
        const cal = Q.calendar(term.n);
        const dates = cal.dates.filter((d) => d >= todayISO);
        return { term, dates };
      })
      .filter((g) => g.dates.length);

    if (!select) return;

    if (!groups.length) {
      select.innerHTML = '<option value="">No upcoming classes</option>';
      select.disabled = true;
    } else {
      select.innerHTML =
        '<option value="">Choose the Saturday…</option>' +
        groups
          .map(
            (g) =>
              `<optgroup label="Term ${g.term.n} · ${g.term.title}">` +
              g.dates.map((d) => `<option value="${d}">${Q.longDate(d)}</option>`).join('') +
              '</optgroup>'
          )
          .join('');
    }

    const out = $('#slipOk');
    const setError = (name, bad) => {
      const field = $(`.pool__field:has([name="${name}"])`);
      if (field) field.classList.toggle('has-error', bad);
    };

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      out.classList.remove('show', 'is-bad');

      const payload = {
        /* Uppercased here because a parent retyping from an email will not
           preserve case, and the server normalises the same way. */
        reference: $('#slip-ref').value.trim().toUpperCase().replace(/\s+/g, ''),
        studentName: $('#slip-name').value.trim(),
        absenceDate: select.value,
        reason: $('#slip-reason').value.trim(),
        studentEmail: $('#slip-email').value.trim(),
        website: $('#slip-website').value
      };

      /* Same rule the server applies. Mirrored, not trusted — the server is
         the one that actually enforces it. */
      const REF_RE = /^BCR-[A-Z0-9]{4,6}-[A-Z0-9]{4,6}$/;

      const bad = [];
      if (!payload.reference) bad.push('reference');
      else if (!REF_RE.test(payload.reference)) bad.push('reference');
      if (payload.studentName.length < 2) bad.push('studentName');
      if (!payload.absenceDate) bad.push('absenceDate');
      if (payload.reason.length < 4) bad.push('reason');
      if (payload.studentEmail && !EMAIL_RE.test(payload.studentEmail)) bad.push('studentEmail');

      ['reference', 'studentName', 'absenceDate', 'reason', 'studentEmail'].forEach((n) =>
        setError(n, false)
      );

      if (bad.length) {
        bad.forEach((n) => setError(n, true));
        const first = form.querySelector(`[name="${bad[0]}"]`);
        if (first) first.focus({ preventScroll: false });
        out.classList.add('show', 'is-bad');
        out.textContent =
          bad.length === 1 ? 'One detail needs checking.' : `${bad.length} details need checking.`;
        return;
      }

      const button = $('#slipSubmit');
      const label = button.textContent;
      button.disabled = true;
      button.textContent = 'Sending…';

      try {
        const res = await fetch('/api/absence', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data.ok) {
          if (data.fields) Object.keys(data.fields).forEach((n) => setError(n, true));
          throw new Error(data.error || 'Could not send the slip just now.');
        }

        const who = payload.studentName.split(' ')[0];
        form.reset();
        out.classList.add('show');
        out.textContent = payload.studentEmail
          ? `Absence sent for ${who} on ${Q.longDate(payload.absenceDate)}. A copy is on its way to ${payload.studentEmail}.`
          : `Absence sent for ${who} on ${Q.longDate(payload.absenceDate)}. The recording will be posted online.`;
        toast('Absence slip sent');
      } catch (error) {
        out.classList.add('show', 'is-bad');
        out.textContent = error.message || 'Could not send the slip just now.';
      } finally {
        button.disabled = false;
        button.textContent = label;
      }
    });
  }

  function renderFaq() {
    const lede = $('#faqLede');
    if (lede) lede.textContent = `The ${FAQ.length} questions families ask us most.`;

    $('#faqList').innerHTML = FAQ.map(
      (f, i) => `
      <details${i === 0 ? ' open' : ''}>
        <summary>${f.q}</summary>
        <p>${f.a}</p>
      </details>`
    ).join('');
  }

  /* ══════════════════════════════════════════════════════════════════════
     COUNTDOWN
     ══════════════════════════════════════════════════════════════════════ */
  function startCountdown() {
    /* The countdown follows the calendar, not Term 1 forever: once a term
       starts, it rolls to the next one still ahead of us. */
    const upcoming = P.terms.find((t) => phaseOf(t).daysUntilOpen > 0) || P.terms[0];
    const upCal = Q.calendar(upcoming.n);
    const target = new Date(upCal.first + 'T09:00:00+08:00');

    const kEl = $('#countdownK');
    const dEl = $('#countdownTerm');
    if (kEl) kEl.textContent = `Term ${upcoming.n} ${phaseOf(upcoming).phase === 'late-window' ? 'starts' : 'opens'}`;
    if (dEl) dEl.textContent = `${upcoming.title} · ${Q.shortDate(upCal.first)}`;
    const cells = { d: $('#cd-d'), h: $('#cd-h'), m: $('#cd-m'), s: $('#cd-s') };
    const box = $('#countdown');
    const pad = (n) => String(n).padStart(2, '0');

    /* The rule at style.css:4347 disables CSS animation under
       prefers-reduced-motion, but no stylesheet can reach a JS timer. A
       figure changing every second is motion for anyone with a vestibular
       disorder, so the tick itself is gated here: with reduced motion on the
       seconds field holds at 00 and the rest updates once a minute. */
    const reduceMotion =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    function tick() {
      const diff = target - Date.now();
      if (diff <= 0) {
        box.classList.add('is-done');
        $('.countdown__k', box).textContent = `Term ${upcoming.n} is running`;
        cells.d.textContent = cells.h.textContent = cells.m.textContent = cells.s.textContent = '00';
        return;
      }
      const s = Math.floor(diff / 1000);
      cells.d.textContent = pad(Math.floor(s / 86400));
      cells.h.textContent = pad(Math.floor((s % 86400) / 3600));
      cells.m.textContent = pad(Math.floor((s % 3600) / 60));
      cells.s.textContent = reduceMotion ? '00' : pad(s % 60);
    }

    tick();
    setInterval(tick, reduceMotion ? 60000 : 1000);
  }

  /* ══════════════════════════════════════════════════════════════════════
     THE WIZARD
     ══════════════════════════════════════════════════════════════════════ */
  const wizard = {
    planId: Q.earlyBirdOpen() ? 'earlybird' : 'single',
    paymentPlanId: 'full',
    siblings: 0,
    testDrive: false,
    legacy: false
  };

  const STEP_TITLES = {
    1: 'Who is enrolling?',
    2: 'Choose a plan',
    3: 'How will it be paid?',
    4: 'Parent & review'
  };

  const quote = () =>
    Q.buildQuote(
      {
        planId: wizard.planId,
        paymentPlanId: wizard.paymentPlanId,
        siblings: wizard.siblings,
        testDrive: wizard.testDrive
      },
      new Date()
    );

  /** The wizard lives inside a flex screen, so its scroll area needs a height. */
  function sizeWizard() {
    const wiz = $('#wizard');
    if (wiz) wiz.style.height = '100%';
  }

  /** Plans are named in the picker and their discount rides on its own line. */
  const PLAN_NAMES = {
    earlybird: ['Early Bird', '15% off one term'],
    single: ['Single term', 'Regular rate'],
    combo2: ['2-Term Combo', '12.5% off two terms'],
    year4: ['Full-Year Journey', 'All four terms'],
    legacy2: ['CSDA Legacy', '20% off two terms'],
    legacy4: ['CSDA Legacy', '20% off the full year'],
    sibling: ['Sibling Bundle', '10% off the second child']
  };

  function planName(p) {
    const pair = PLAN_NAMES[p.id] || [p.label, ''];
    return `<span>${pair[0]}</span><em>${pair[1]}</em>`;
  }

  function renderPlans() {
    const plans = Q.PLANS.filter((p) => !p.siblingOnly);
    $('#planOptions').innerHTML = plans
      .map((p) => {
        const available = p.available(new Date());
        const price = p.price();
        const saving = p.regular() - price;
        const checked = p.id === wizard.planId && available ? 'checked' : '';
        return `
        <label class="plan ${available ? '' : 'is-off'}" for="plan-${p.id}">
          <input type="radio" id="plan-${p.id}" name="plan" value="${p.id}" ${checked} ${available ? '' : 'disabled'} />
          <span class="plan__dot" aria-hidden="true"></span>
          <span class="plan__t">
            <span class="plan__l">${planName(p)}</span>
            <span class="plan__d">${available ? p.blurb : 'Closed — the early-bird window ended.'}</span>
          </span>
          <span class="plan__p"><b>${money(price)}</b><small>${saving > 0 ? 'save ' + money(saving) : 'per term'}</small></span>
        </label>`;
      })
      .join('');
  }

  function renderPayments() {
    $('#paymentOptions').innerHTML = Q.PAYMENT_PLANS.map(
      (p) => `
      <label class="pill" for="pay-${p.id}">
        <input type="radio" id="pay-${p.id}" name="payment" value="${p.id}" ${p.id === wizard.paymentPlanId ? 'checked' : ''} />
        <span>${p.id === 'full' ? 'Full' : p.id === 'two' ? 'Two halves' : 'Three stages'}<small>${p.id === 'full' ? 'One payment' : p.meta}</small></span>
      </label>`
    ).join('');
  }

  function renderSchedule() {
    const q = quote();
    $('#schedulePreview').innerHTML = q.parts
      .map(
        (part, i) => `
      <div class="schedule__row">
        <div class="schedule__l"><b>${i + 1} · ${part.due.label}</b><span>${part.due.note || (part.due.latest ? 'latest ' + Q.shortDate(part.due.latest) : '')}</span></div>
        <div class="schedule__p">${money(part.amount)}</div>
      </div>`
      )
      .join('');
  }

  function renderReview() {
    const q = quote();
    const planLabel = q.isTestDrive ? 'First-Session Test Drive' : Q.plan(wizard.planId).label;
    const student = $('#f-student').value.trim() || '—';
    const bracket = ($('input[name="ageBracket"]:checked') || {}).value || '—';
    $('#review').innerHTML = `
      <p class="review__k">Your enrollment</p>
      <div class="review__row"><span>Student</span><b>${escapeHtml(student)}</b></div>
      <div class="review__row"><span>Bracket</span><b>${escapeHtml(bracket)}</b></div>
      <div class="review__row"><span>Plan</span><b>${escapeHtml(planLabel)}</b></div>
      <div class="review__row"><span>Payment</span><b>${escapeHtml(q.paymentPlan.label)} · ${q.parts.length} payment${q.parts.length > 1 ? 's' : ''}</b></div>
      ${q.siblings ? `<div class="review__row"><span>Siblings</span><b>+${q.siblings}</b></div>` : ''}
      <div class="review__total"><span>Total</span><b>${money(q.total)}</b></div>
      ${q.saving ? `<p class="review__save">You save ${money(q.saving)}${q.savingPercent ? ' · ' + q.savingPercent + '% off' : ''}</p>` : ''}`;
  }

  function escapeHtml(value) {
    return String(value === null || value === undefined ? '' : value).replace(
      /[&<>"']/g,
      (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])
    );
  }

  function renderTotal() {
    const q = quote();
    $('#totalBarValue').textContent = money(q.total);
    const save = $('#totalBarSave');
    if (q.saving > 0) {
      save.hidden = false;
      save.textContent = `save ${money(q.saving)}`;
    } else {
      save.hidden = true;
    }

    /* Two children means the total roughly doubles. Show the arithmetic in
       the bar itself, so the jump is explained at the moment it happens. */
    const why = $('#totalBarWhy');
    if (q.siblings > 0 && q.lines.length > 1) {
      const first = q.lines[0];
      const sib = q.lines[1];
      why.hidden = false;
      const each = sib.price !== undefined ? sib.price : sib.amount;
      const base = first.price !== undefined ? first.price : first.amount;
      why.innerHTML =
        `<b>${money(base)}</b> for the first child + ` +
        `<b>${money(each)}</b> × ${q.siblings} sibling${q.siblings > 1 ? 's' : ''}` +
        (q.saving ? ' · one promo per student' : '');
    } else {
      why.hidden = true;
      why.textContent = '';
    }

    $('#legacyRow').hidden = !String(wizard.planId).startsWith('legacy');
  }

  function refresh() {
    renderSchedule();
    renderTotal();
    renderReview();
  }

  let previousStep = 1;

  function setStep(step) {
    state.step = Math.max(1, Math.min(4, step));
    $('#wizard').scrollTop = 0;
    const back = state.step < previousStep;
    $$('.step').forEach((el) => {
      const active = Number(el.dataset.step) === state.step;
      el.classList.toggle('is-active', active);
      el.classList.toggle('is-back', active && back);
    });
    previousStep = state.step;

    $$('#wizardSteps i').forEach((bar, i) => {
      bar.classList.toggle('done', i + 1 < state.step);
      bar.classList.toggle('on', i + 1 === state.step);
    });

    $('#wizardCount').textContent = `Step ${state.step} of 4`;
    $('#wizardSteps').setAttribute('aria-label', `Step ${state.step} of 4`);
    $('#wizardSteps').setAttribute('role', 'progressbar');
    $('#wizardSteps').setAttribute('aria-valuemin', '1');
    $('#wizardSteps').setAttribute('aria-valuemax', '4');
    $('#wizardSteps').setAttribute('aria-valuenow', String(state.step));
    $('#enrollTitle').textContent = STEP_TITLES[state.step];
    $('#wizardBack').hidden = state.step === 1;
    $('#wizardNext').textContent = state.step === 4 ? 'Reserve the seat' : 'Continue';

    $('#formAlert').classList.remove('show');
    $('.wizard__scroll').scrollTop = 0;
    if (state.step === 4) refresh();
  }

  /* ── Validation per step ─────────────────────────────────────────────── */
  function markField(input, bad) {
    const field = input.closest('.field');
    if (field) field.classList.toggle('has-error', bad);
  }

  function validateStep(step) {
    const bad = [];

    if (step === 1) {
      const name = $('#f-student');
      const nameOk = name.value.trim().length >= 2;
      markField(name, !nameOk);
      if (!nameOk) bad.push(name);

      const bracket = $('input[name="ageBracket"]:checked');
      const bracketField = $('input[name="ageBracket"]').closest('.field');
      bracketField.classList.toggle('has-error', !bracket);
      if (!bracket) bad.push($('#br-junior'));

      const grade = $('#f-grade');
      markField(grade, !grade.value);
      if (!grade.value) bad.push(grade);

      const age = $('#f-age');
      const ageOk = !age.value || (Number(age.value) >= 6 && Number(age.value) <= 19);
      markField(age, !ageOk);
      if (!ageOk) bad.push(age);

      const studentEmail = $('#f-student-email');
      const emailOk = !studentEmail.value.trim() || EMAIL_RE.test(studentEmail.value.trim());
      markField(studentEmail, !emailOk);
      if (!emailOk) bad.push(studentEmail);
    }

    if (step === 4) {
      const parent = $('#f-parent');
      const parentOk = parent.value.trim().length >= 2;
      markField(parent, !parentOk);
      if (!parentOk) bad.push(parent);

      const phone = $('#f-phone');
      const phoneOk = phone.value.replace(/\D/g, '').length >= 7;
      markField(phone, !phoneOk);
      if (!phoneOk) bad.push(phone);

      const email = $('#f-email');
      const emailValid = EMAIL_RE.test(email.value.trim());
      markField(email, !emailValid);
      if (!emailValid) bad.push(email);

      if (!$('#f-consent').checked) bad.push($('#f-consent'));
    }

    if (bad.length) {
      const first = bad[0];
      if (first && first.focus) first.focus({ preventScroll: false });
      const alert = $('#formAlert');
      alert.classList.add('show');
      alert.textContent =
        bad.length === 1
          ? 'One detail needs checking before we continue.'
          : `${bad.length} details need checking before we continue.`;
      // The field errors and the line above the button say it already; a toast
      // on top of them would just cover the step heading.
      return false;
    }

    $('#formAlert').classList.remove('show');
    return true;
  }

  function clearErrors() {
    $$('.field.has-error').forEach((f) => f.classList.remove('has-error'));
    $('#formAlert').classList.remove('show');
  }

  $('#wizardNext').addEventListener('click', async () => {
    if (state.step < 4) {
      if (!validateStep(state.step)) return;
      clearErrors();
      setStep(state.step + 1);
      return;
    }
    if (!validateStep(4)) return;
    await submitEnrollment();
  });

  $('#wizardBack').addEventListener('click', () => setStep(state.step - 1));

  /* ── Plan & payment changes (delegated once) ─────────────────────────── */
  document.addEventListener('change', (e) => {
    const input = e.target;
    if (!(input instanceof HTMLInputElement)) return;

    if (input.name === 'plan') {
      wizard.planId = input.value;
      if (!String(input.value).startsWith('legacy')) {
        wizard.legacy = false;
        $('#legacy').checked = false;
      }
      refresh();
      return;
    }

    if (input.name === 'payment') {
      wizard.paymentPlanId = input.value;
      refresh();
    }
  });

  $('#testDrive').addEventListener('change', (e) => {
    wizard.testDrive = e.target.checked;
    const plans = $('#planOptions');
    plans.style.opacity = wizard.testDrive ? '0.45' : '';
    plans.style.pointerEvents = wizard.testDrive ? 'none' : '';
    refresh();
  });

  $('#legacy').addEventListener('change', (e) => {
    wizard.legacy = e.target.checked;
  });

  /* ── Siblings ────────────────────────────────────────────────────────── */
  function setSiblings(n) {
    wizard.siblings = Math.max(0, Math.min(3, n));
    $('#sibValue').textContent = wizard.siblings;
    $('#sibMinus').disabled = wizard.siblings === 0;
    $('#sibPlus').disabled = wizard.siblings === 3;
    $('#siblingFields').hidden = wizard.siblings === 0;
    refresh();
  }

  $('#sibMinus').addEventListener('click', () => setSiblings(wizard.siblings - 1));
  $('#sibPlus').addEventListener('click', () => setSiblings(wizard.siblings + 1));

  /* ── Submit ──────────────────────────────────────────────────────────── */
  async function submitEnrollment() {
    const q = quote();
    const button = $('#wizardNext');
    const label = button.textContent;

    const payload = {
      studentName: $('#f-student').value.trim(),
      ageBracket: ($('input[name="ageBracket"]:checked') || {}).value || '',
      age: $('#f-age').value.trim(),
      grade: $('#f-grade').value,
      studentEmail: $('#f-student-email').value.trim(),
      parentName: $('#f-parent').value.trim(),
      parentPhone: $('#f-phone').value.trim(),
      parentEmail: $('#f-email').value.trim(),
      siblingName: wizard.siblings ? $('#f-sib-name').value.trim() : '',
      siblingGrade: wizard.siblings ? $('#f-sib-grade').value : '',
      notes: $('#f-notes').value.trim(),
      planId: wizard.planId,
      paymentPlanId: wizard.paymentPlanId,
      siblings: wizard.siblings,
      testDrive: wizard.testDrive,
      legacy: wizard.legacy,
      total: q.total,
      website: $('#f-website').value
    };

    button.disabled = true;
    button.textContent = 'Sending…';

    try {
      const res = await fetch('/api/enroll', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json().catch(() => ({}));

      if (!res.ok || !data.ok) {
        if (data.fields) {
          const firstKey = Object.keys(data.fields)[0];
          const input =
            firstKey === 'ageBracket' ? $('#br-junior') : $(`[name="${firstKey}"]`);
          if (input) {
            // Jump to whichever step owns the field the server rejected.
            const onStep4 = ['parentName', 'parentPhone', 'parentEmail', 'consent'].includes(firstKey);
            setStep(onStep4 ? 4 : 1);
            // The step has to be painted before the field can be marked.
            requestAnimationFrame(() => {
              markField(input, true);
              input.focus({ preventScroll: false });
            });
          }
        }
        throw new Error(data.error || 'Something went wrong. Please try again.');
      }

      showDone(data, payload, q);
    } catch (error) {
      const alert = $('#formAlert');
      alert.classList.add('show');
      alert.textContent =
        (error && error.message) ||
        'We could not send the form. Please email horizonenrollments.csda@gmail.com and we will reserve the seat.';
    } finally {
      button.disabled = false;
      button.textContent = label;
    }
  }

  function showDone(data, payload, q) {
    $('#doneRef').textContent = data.reference;

    /* Point a parent at the spam folder only when something was actually
       sent. When delivery failed we already show the "send it yourself" link
       below, and telling someone to hunt through Spam for a message that was
       never delivered is worse than saying nothing. */
    const spam = $('#doneSpam');
    if (spam) spam.hidden = !data.emailSent;

    $('#doneMessage').textContent = data.emailSent
      ? `Your confirmation is on its way to ${payload.parentEmail}. A registrar will call ${payload.parentPhone} to confirm the seat and send the official form.`
      : `Your seat is held. A registrar will call ${payload.parentPhone} to confirm. The email confirmation may follow separately.`;

    const mail = $('#doneMail');
    if (!data.emailSent) {
      const subject = encodeURIComponent(`Enrollment ${data.reference} · ${payload.studentName}`);
      const body = encodeURIComponent(
        `Reference: ${data.reference}\nStudent: ${payload.studentName}\nBracket: ${payload.ageBracket}\nGrade: ${payload.grade}\nPlan: ${Q.plan(wizard.planId).label}\nTotal: ${money(q.total)}\nParent: ${payload.parentName} · ${payload.parentPhone}\n\nPlease confirm our seat.`
      );
      mail.hidden = false;
      mail.innerHTML = `No email yet? <a href="mailto:${P.school.email}?subject=${subject}&body=${body}">Send the details yourself</a> — the reference above is all we need.`;
    } else {
      mail.hidden = true;
    }

    state.submitted = true;
    // No toast here — the confirmation screen is the message.
    go('done');
  }

  $('#copyRef').addEventListener('click', async () => {
    const text = $('#doneRef').textContent;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        const area = document.createElement('textarea');
        area.value = text;
        area.setAttribute('readonly', '');
        area.style.position = 'fixed';
        area.style.opacity = '0';
        document.body.appendChild(area);
        area.select();
        document.execCommand('copy');
        document.body.removeChild(area);
      }
      toast('Reference copied');
      $('#copyRef').textContent = 'Copied';
      setTimeout(() => ($('#copyRef').textContent = 'Copy'), 1800);
    } catch (error) {
      toast(text);
    }
  });

  $('#enrollAnother').addEventListener('click', () => {
    resetWizard(true);
    go('enroll');
  });


  function resetWizard(clearFields) {
    clearErrors();
    if (clearFields) $('#enrollForm').reset();
    wizard.siblings = 0;
    wizard.testDrive = false;
    wizard.legacy = false;
    wizard.paymentPlanId = 'full';
    wizard.planId = Q.earlyBirdOpen() ? 'earlybird' : 'single';
    $('#sibValue').textContent = '0';
    $('#sibMinus').disabled = true;
    $('#sibPlus').disabled = false;
    $('#siblingFields').hidden = true;
    $('#testDrive').checked = false;
    $('#legacy').checked = false;
    $('#planOptions').style.opacity = '';
    $('#planOptions').style.pointerEvents = '';
    renderPlans();
    renderPayments();
    refresh();
    setStep(1);
  }

  /* ══════════════════════════════════════════════════════════════════════
     BOOT
     ══════════════════════════════════════════════════════════════════════ */
  renderHome();
  renderContact();
  renderPlans();
  renderPayments();
  renderFaq();
  renderPayment();
  bindAbsenceSlip();
  renderFees();
  startCountdown();
  refresh();
  setStep(1);

  /* ── Deep links: #fees, #terms, #term-3 ────────────────────────────────
     Handled once at boot for a cold load, and again on every `hashchange`
     so that a link shared into an already-open tab still lands. The share
     button makes that the common case, not an edge case. */
  function routeHash(hash) {
    if (/^term-[1-4]$/.test(hash)) {
      const n = Number(hash.split('-')[1]);
      renderTermGridIfNeeded();
      if (state.stackOpen) {
        // Already on a term: swap it rather than stacking a second one.
        closeStack(true);
      }
      show('terms', true);
      openTerm(n);
      return;
    }
    if (SCREENS[hash] && hash !== 'done') {
      if (state.stackOpen) closeStack(true);
      if (hash === 'fees') renderFeesIfNeeded();
      show(hash, true);
    }
  }

  const bootHash = location.hash.replace('#', '');
  if (bootHash) routeHash(bootHash);

  window.addEventListener('hashchange', () => {
    const hash = location.hash.replace('#', '');
    if (!hash) return;
    routeHash(hash);
  });

  // The tab bar becomes a left rail at the wide gate (≥700px). A
  // role="tablist" defaults to aria-orientation="horizontal", so the
  // declared orientation has to follow the layout or assistive tech
  // announces the rail the wrong way round.
  const wideGate = window.matchMedia('(min-width: 700px)');
  const syncTabOrientation = () => {
    $('#tabbar').setAttribute(
      'aria-orientation',
      wideGate.matches ? 'vertical' : 'horizontal'
    );
  };
  syncTabOrientation();
  wideGate.addEventListener('change', syncTabOrientation);

  // Keep the shell honest when the on-screen keyboard opens on a phone.
  if (window.visualViewport) {
    window.visualViewport.addEventListener('resize', () => {
      document.documentElement.style.setProperty(
        '--vvh',
        window.visualViewport.height + 'px'
      );
    });
  }
})();
