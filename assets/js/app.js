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
    done: { title: 'Enrollment', kicker: 'Seat request received', pill: '✓' }
  };

  const TAB_ORDER = ['home', 'fees', 'enroll', 'help'];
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
    document.body.dataset.screen = screen;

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

    // App bar: back button only. The title, kicker and pill elements were
    // removed from the header (the logo is the bar's only identity now);
    // every screen carries its own heading in the content instead.
    $('#appBack').hidden = screen === 'home' || screen === 'done' || screen === 'terms';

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

    if (target.hasAttribute('data-trial-go')) {
      wizard.planId = Q.earlyBirdOpen() ? 'earlybird' : 'single';
      const box = $('#testDrive');
      if (box && box.checked) {
        box.checked = false;
        box.dispatchEvent(new Event('change', { bubbles: true }));
      }
      renderPlans();
    }
    const pickedTerm = target.dataset.termGo;
    if (pickedTerm) {
      wizard.termN = Number(pickedTerm);
      wizard.planId = Q.earlyBirdOpen() ? 'earlybird' : 'single';
      const tdBox = $('#testDrive');
      if (tdBox && tdBox.checked) {
        tdBox.checked = false;
        tdBox.dispatchEvent(new Event('change', { bubbles: true }));
      }
      renderPlans();
      paintPickedTerm();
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
  let stackOrigin = 'home';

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
    stackOrigin = 'home';
    const backLabel = 'Back to Home';
    $('#stackBackLabel').textContent = backLabel;
    $('#stackBack').setAttribute('aria-label', backLabel);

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
        <button class="btn btn--berry" type="button" data-term-enroll>Reserve a Creative Seat</button>
        <button class="btn btn--ghost" type="button" id="termFees">See the fees</button>`;
      cta.querySelector('[data-term-enroll]').addEventListener('click', () => {
        wizard.termN = term.n;
        wizard.planId = Q.earlyBirdOpen() ? 'earlybird' : 'single';
        renderPlans();
        paintPickedTerm();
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

  $('#stackBack').addEventListener('click', () => {
    if (state.screen !== stackOrigin) {
      closeStack(true);
      show(stackOrigin, true);
      return;
    }
    closeStack();
  });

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

  $('#shareBuddy').addEventListener('click', async () => {
    const btn = $('#shareBuddy');
    const url = new URL(location.href);
    url.search = '';
    url.hash = '';
    url.searchParams.set('utm_source', 'buddy');
    url.searchParams.set('utm_medium', 'referral');
    url.searchParams.set('utm_campaign', 'bring-a-friend');
    const text =
      'Bring a friend or classmate — Saturday creative classes at Cordillera School ' +
      'of Digital Arts, Baguio. Grab a seat together, or try a ₱500 + ₱650 Buddy Session.';
    try {
      if (navigator.share) {
        await navigator.share({ title: 'Bring a friend', text, url: url.href });
        return;
      }
      throw new Error('no-share');
    } catch (error) {
      if (error && error.name === 'AbortError') return;
      try {
        await writeClipboard(url.href);
        const label = btn.textContent;
        btn.textContent = 'Copied!';
        document.addEventListener('pointerdown', () => { btn.textContent = label; }, { once: true, passive: true });
      } catch (copyError) {
        toast(url.href);
      }
    }
  });

  function printPage(kind) {
    document.body.dataset.print = kind;
    window.print();
  }
  $('#printFees').addEventListener('click', () => printPage('fees'));
  $('#printTerm').addEventListener('click', () => printPage('term'));
  window.addEventListener('afterprint', () => {
    delete document.body.dataset.print;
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
    $('#refundBody').innerHTML = refundBullets(R);
    $('#refundClaim').textContent = R.claim;
  }

  /* The one refund rule (R35): the same three scannable bullets on Fees,
     in the Help FAQ and above the consent line — one source, one voice. */
  function refundBullets(R) {
    return (
      '<ul>' +
      R.bullets.map((b) => `<li><b>${b.t}:</b> ${b.b}</li>`).join('') +
      '</ul>'
    );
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
    // The home term boxes are gone — the Terms screen is the dedicated
    // calendar, and renderHome now keeps only the facts, the notice and
    // the promo teaser below.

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

  function hydrateHomeStatuses() {
    $$('[data-home-status]').forEach((el) => {
      const term = P.terms.find((t) => t.n === Number(el.dataset.homeStatus));
      if (!term) return;
      el.textContent = statusLabel(term);
      el.classList.toggle('term-chip__status--soon', !phaseOf(term).enrollable);
    });
  }

  hydrateHomeStatuses();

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
      a: refundBullets(P.refund)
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

    /* The logo links to #home in the markup (R35); Facebook lives in
       Help and the footer contacts, where families look for it. */
    const messenger = $('#contactMessenger');
    if (messenger && S.messenger) messenger.href = S.messenger;
  }

  function renderFaq() {
    const lede = $('#faqLede');
    if (lede) lede.textContent = `The ${FAQ.length} questions families ask us most.`;

    $('#faqList').innerHTML = FAQ.map(
      (f, i) => `
      <details${i === 0 ? ' open' : ''}>
        <summary>${f.q}</summary>
        <div class="faq-a">${f.a}</div>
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
    planId: null,   /* no plan chosen yet — the bar says "Select a plan" */
    termN: null,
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
        planId: wizard.planId || 'single',   /* display gates on planId */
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
    legacy2: ['Legacy · 2 terms', '20% off two terms'],
    legacy4: ['Legacy · full year', '20% off the full year'],
    sibling: ['Sibling Bundle', '10% off the second child']
  };

  function planName(p) {
    const pair = PLAN_NAMES[p.id] || [p.label, ''];
    return `<span>${pair[0]}</span><em>${pair[1]}</em>`;
  }

  function planCard(p) {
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
  }

  function paintPickedTerm() {
    const note = $('#pickedTermNote');
    if (!note) return;
    const term = P.terms.find((t) => t.n === wizard.termN);
    note.hidden = !term;
    note.textContent = term ? `Term ${term.n} · ${term.title} preselected — your plan is chosen below.` : '';
  }

  function renderPlans() {
    const now = new Date();
    const byId = (id) => Q.PLANS.find((pl) => pl.id === id);
    const eb = byId('earlybird');
    const single = byId('single');
    const ebOpen = !!(eb && eb.available(now));

    /* One Single Term card: Early Bird while the window is open (regular
       rate shown for reference), the regular rate after it closes. Never
       two identically named rows. */
    let lead;
    if (ebOpen) {
      const price = eb.price();
      lead = `
        <label class="plan" for="plan-earlybird">
          <input type="radio" id="plan-earlybird" name="plan" value="earlybird" ${wizard.planId === 'earlybird' ? 'checked' : ''} />
          <span class="plan__dot" aria-hidden="true"></span>
          <span class="plan__t">
            <span class="plan__l"><span>Single term</span><em>Early Bird · 15% off</em></span>
            <span class="plan__d">${eb.blurb}</span>
          </span>
          <span class="plan__p"><b>${money(price)}</b><small>save ${money(eb.regular() - price)}</small></span>
        </label>`;
    } else {
      lead = planCard(single);
    }

    $('#planOptions').innerHTML = [lead, planCard(byId('combo2')), planCard(byId('year4'))]
      .filter(Boolean)
      .join('');
    /* The drawer holds the Legacy pair; the Test Drive switch sits openly
       below the plan list in the markup. */
    $('#planMoreOptions').innerHTML = [planCard(byId('legacy2')), planCard(byId('legacy4'))]
      .filter(Boolean)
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
    const planLabel = q.isTestDrive
      ? 'First-Session Test Drive'
      : wizard.planId
        ? Q.plan(wizard.planId).label
        : 'Select a plan';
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
    const planChosen = !!(wizard.planId || wizard.testDrive);
    $('#totalBarValue').textContent = planChosen ? money(q.total) : 'Select a plan';
    $('#totalBarNote').hidden = !wizard.testDrive;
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
      const sibNames = $$('#siblingFields [name="siblingName"]')
        .map((el) => el.value.trim())
        .filter(Boolean);
      const head =
        sibNames.length === q.siblings
          ? `Child 1 + ${sibNames.join(' + ')}`
          : 'Child 1 + the siblings';
      why.innerHTML =
        `<b>${money(base)}</b> for Child 1 + ` +
        `<b>${money(each)}</b> × ${q.siblings} sibling${q.siblings > 1 ? 's' : ''}` +
        ` (10% sibling rate) · ${escapeHtml(head)}` +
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
    if (bootDone) saveDraft(true);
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
    $('#wizardNext').textContent = state.step === 4 ? 'Send my enrolment request' : 'Continue';

    $('#formAlert').classList.remove('show');
    $('.wizard__scroll').scrollTop = 0;
    if (state.step === 4) refresh();
  }

  /* ── Validation per step ─────────────────────────────────────────────── */
  function markField(input, bad) {
    const field = input.closest('.field');
    if (field) field.classList.toggle('has-error', bad);
    if (input && input.setAttribute) input.setAttribute('aria-invalid', bad ? 'true' : 'false');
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
      $$('input[name="ageBracket"]').forEach((r) =>
        r.setAttribute('aria-invalid', bracket ? 'false' : 'true')
      );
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

    if (step === 2) {
      /* No silent default: the bar reads "Select a plan" until a plan (or
         the Test Drive) is actually chosen. */
      const chosen = wizard.planId || wizard.testDrive;
      if (!chosen) {
        const first =
          $('#planOptions input:not(:disabled)') ||
          $('#planMoreOptions input:not(:disabled)');
        if (first) bad.push(first);
      }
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

      const consent = $('#f-consent');
      consent.setAttribute('aria-invalid', consent.checked ? 'false' : 'true');
      if (!consent.checked) bad.push(consent);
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
    $$('[aria-invalid="true"]').forEach((el) => el.setAttribute('aria-invalid', 'false'));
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
    const more = $('#planMoreOptions');
    [plans, more].forEach((el) => {
      if (!el) return;
      el.style.opacity = wizard.testDrive ? '0.45' : '';
      el.style.pointerEvents = wizard.testDrive ? 'none' : '';
    });
    if (wizard.testDrive) {
      [plans, more].forEach((el) => {
        if (!el) return;
        el.querySelectorAll('input[type="radio"]').forEach((r) => {
          r.checked = false;
        });
      });
    }
    if (!wizard.testDrive) {
      wizard.planId = Q.earlyBirdOpen() ? 'earlybird' : 'single';
      renderPlans();
    }
    refresh();
  });

  $('#legacy').addEventListener('change', (e) => {
    wizard.legacy = e.target.checked;
  });

  /* ── Siblings ────────────────────────────────────────────────────────── */
  function setSiblings(n, flash) {
    wizard.siblings = Math.max(0, Math.min(4, n));
    $('#sibValue').textContent = wizard.siblings;
    $('#sibMinus').disabled = wizard.siblings === 0;
    $('#sibPlus').disabled = wizard.siblings === 4;
    const box = $('#siblingFields');
    box.hidden = wizard.siblings === 0;
    if (wizard.siblings === 0) {
      box.innerHTML = '';
    } else {
      const words = ['Second', 'Third', 'Fourth', 'Fifth'];
      const grades = ['Grade 4', 'Grade 5', 'Grade 6', 'Grade 7', 'Grade 8', 'Grade 9', 'Grade 10'];
      box.innerHTML = Array.from({ length: wizard.siblings }, (_, i) => {
        const k = i + 1;
        const suf = k === 1 ? '' : String(k);
        return `
        <div class="sib-card">
          <span class="sib-card__k">${words[i]} child</span>
          <div class="field">
            <label for="f-sib-name${suf}">Child's name</label>
            <input id="f-sib-name${suf}" name="siblingName" type="text" placeholder="Ana Dela Cruz" />
          </div>
          <div class="field">
            <label for="f-sib-grade${suf}">Grade</label>
            <select id="f-sib-grade${suf}" name="siblingGrade">
              <option value="">Choose</option>
              ${grades.map((g) => `<option>${g}</option>`).join('')}
            </select>
          </div>
          <div class="field">
            <span class="field__k" id="sib-br-k${suf}">Bracket</span>
            <div class="pill-row" role="radiogroup" aria-labelledby="sib-br-k${suf}">
              <label class="pill" for="sib-br-j${suf}">
                <input type="radio" id="sib-br-j${suf}" name="siblingBracket${k}" value="Junior (8–11 yrs)" />
                <span>Junior<small>8–11</small></span>
              </label>
              <label class="pill" for="sib-br-t${suf}">
                <input type="radio" id="sib-br-t${suf}" name="siblingBracket${k}" value="Teen (12 and up)" />
                <span>Teen<small>12+</small></span>
              </label>
            </div>
          </div>
        </div>`;
      }).join('');
    }
    refresh();
    if (flash && bootDone) saveDraft(true);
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
      siblingName: $$('#siblingFields [name="siblingName"]')
        .map((el) => el.value.trim())
        .filter(Boolean)
        .join(', '),
      siblingGrade: $$('#siblingFields [name="siblingGrade"]')
        .map((el) => el.value)
        .filter(Boolean)
        .join(', '),
      siblingBracket: $$('#siblingFields [name^="siblingBracket"]:checked')
        .map((el) => el.value)
        .join(', '),
      planId: wizard.planId || (wizard.testDrive ? 'testdrive' : 'single'),
      notes: withSource($('#f-notes').value.trim()),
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
        const serverMsg = data.error || data.message || '';
        const friendly =
          serverMsg && serverMsg !== 'Origin not allowed'
            ? serverMsg
            : res.status === 403
              ? 'This form can only be sent from the official website. Please open saturdaycreators.vercel.app and try again.'
              : res.status === 429
                ? 'Too many attempts — please wait a minute and try again.'
                : res.status === 502
                  ? 'Could not send your confirmation email right now — please call 0956 5977 279 or try again.'
                  : res.status === 500
                    ? 'Our server hit a problem sending that (HTTP 500) — please call 0956 5977 279 or try again.'
                    : 'Something went wrong. Please try again.';
        throw new Error(friendly);
      }

      showDone(data, payload, q);
    } catch (error) {
      const alert = $('#formAlert');
      alert.classList.add('show');
      const raw = (error && error.message) || '';
      const unreachable =
        raw === 'Failed to fetch' || raw === 'Load failed' || raw.includes('NetworkError');
      alert.textContent =
        unreachable || !raw
          ? 'We could not reach the enrollment server. Check your connection and try again, or email horizonenrollments.csda@gmail.com and we will reserve the seat.'
          : raw;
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
    wizard.planId = null;
    wizard.termN = null;
    $('#sibValue').textContent = '0';
    $('#sibMinus').disabled = true;
    $('#sibPlus').disabled = false;
    $('#siblingFields').hidden = true;
    $('#siblingFields').innerHTML = '';
    const drawer = $('#planMore');
    if (drawer) drawer.open = false;
    try {
      localStorage.removeItem(DRAFT_KEY);
      clearTimeout(draftTimer);
    } catch (e) { /* private mode */ }
    $('#testDrive').checked = false;
    $('#legacy').checked = false;
    $('#planOptions').style.opacity = '';
    $('#planOptions').style.pointerEvents = '';
    paintPickedTerm();
    renderPlans();
    renderPayments();
    refresh();
    setStep(1);
  }

  /* ══════════════════════════════════════════════════════════════════════
     DRAFT (R35) — the wizard remembers itself on this device
     ══════════════════════════════════════════════════════════════════════ */
  const DRAFT_KEY = 'csda_saturday_draft_v1';
  let draftTimer = 0;
  let bootDone = false;

  function flashDraftNote() {
    const note = $('#draftNote');
    if (!note) return;
    note.hidden = false;
    clearTimeout(note._hide);
    note._hide = setTimeout(() => {
      note.hidden = true;
    }, 2500);
  }

  function saveDraft(flash) {
    if (state.submitted) return;
    try {
      const fields = {};
      $$('#enrollForm [name]').forEach((el) => {
        let v;
        if (el.type === 'radio') {
          if (!el.checked) return;
          v = el.value;
        } else if (el.type === 'checkbox') {
          v = !!el.checked;
        } else {
          v = el.value;
        }
        if (el.name in fields) fields[el.name] = [].concat(fields[el.name], v);
        else fields[el.name] = v;
      });
      localStorage.setItem(
        DRAFT_KEY,
        JSON.stringify({
          v: 1,
          step: state.step,
          siblings: wizard.siblings,
          planId: wizard.planId,
          termN: wizard.termN,
          paymentPlanId: wizard.paymentPlanId,
          testDrive: wizard.testDrive,
          legacy: wizard.legacy,
          fields
        })
      );
      if (flash) flashDraftNote();
    } catch (e) { /* private mode, quota — the draft is a courtesy */ }
  }

  function scheduleDraft() {
    clearTimeout(draftTimer);
    draftTimer = setTimeout(() => saveDraft(false), 400);
  }

  function restoreDraft() {
    let saved = null;
    try {
      saved = JSON.parse(localStorage.getItem(DRAFT_KEY) || 'null');
    } catch (e) {
      saved = null;
    }
    if (!saved || saved.v !== 1) return;
    wizard.planId = saved.planId || null;
    wizard.termN = saved.termN || null;
    paintPickedTerm();
    wizard.paymentPlanId = saved.paymentPlanId || 'full';
    wizard.testDrive = false;
    wizard.legacy = !!saved.legacy;
    setSiblings(Math.max(0, Math.min(4, saved.siblings || 0)));
    const td = $('#testDrive');
    if (td) td.checked = wizard.testDrive;
    const lg = $('#legacy');
    if (lg) lg.checked = wizard.legacy;
    const f = saved.fields || {};
    Object.keys(f).forEach((name) => {
      const raw = f[name];
      const list = Array.isArray(raw) ? raw : [raw];
      const nodes = $$(`[name="${name}"]`);
      nodes.forEach((node, idx) => {
        const v = list[idx] !== undefined ? list[idx] : list[0];
        if (node.type === 'radio') node.checked = node.value === v;
        else if (node.type === 'checkbox') node.checked = !!v;
        else if (v !== undefined && v !== null) node.value = v;
      });
    });
    if (saved.step && saved.step > 1) setStep(saved.step);
    flashDraftNote();
  }

  $('#enrollForm').addEventListener('input', scheduleDraft);
  $('#enrollForm').addEventListener('change', scheduleDraft);

  /* Every field's error (and hint) is wired for screen readers up front:
     aria-invalid flips in markField, the description is already there. */
  $$('.field').forEach((field) => {
    const err = field.querySelector('.field__error');
    const ctrls = field.querySelectorAll('input, select, textarea');
    if (!err || !ctrls.length) return;
    const main = ctrls[0];
    if (!err.id && main.id) err.id = main.id + '-error';
    const hint = field.querySelector('.field__hint');
    if (hint && !hint.id && main.id) hint.id = main.id + '-hint';
    const ids = [hint && hint.id, err && err.id].filter(Boolean).join(' ');
    if (ids) ctrls.forEach((c) => c.setAttribute('aria-describedby', ids));
  });

  /* Escape closes a pushed term drawer the same way Back does — through
     history, so popstate stays the single source of truth. */
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && state.stackOpen) {
      e.preventDefault();
      history.back();
    }
  });

  /* ══════════════════════════════════════════════════════════════════════
     BOOT
     ══════════════════════════════════════════════════════════════════════ */
  renderHome();
  renderContact();
  restoreDraft();
  $('#enrollRefund').innerHTML = refundBullets(P.refund);
  renderPlans();
  renderPayments();
  renderFaq();
  renderPayment();
  renderFees();
  startCountdown();
  refresh();
  setStep(1);
  bootDone = true;

  /* ── Fullscreen (R33) ──────────────────────────────────────────────────
     The app behaves like a dashboard: the first real gesture anywhere
     asks for fullscreen (browsers require the gesture — a bare timer
     would be rejected), the floating pill is the manual counterpart,
     and once the user leaves on purpose we never force them back in.
     Every request may fail silently: embedded frames and browsers
     without the API simply stay windowed. */
  const fsBtn = $('#fsToggle');

  function fsPaint() {
    if (!fsBtn) return;
    const on = !!document.fullscreenElement;
    fsBtn.setAttribute('aria-pressed', String(on));
    fsBtn.setAttribute('aria-label', on ? 'Exit fullscreen' : 'Enter fullscreen');
    const use = fsBtn.querySelector('use');
    if (use) use.setAttribute('href', on ? '#i-min' : '#i-max');
  }

  let fsEntered = false; // fullscreen was reached at least once
  let fsByUser = false;  // the user left on purpose — never re-force

  function fsRequest() {
    const el = document.documentElement;
    const req = el.requestFullscreen || el.webkitRequestFullscreen;
    if (!req) return;
    try {
      Promise.resolve(req.call(el)).then(() => { fsEntered = true; }).catch(() => {});
    } catch (e) { /* no gesture, no API, an iframe that says no — stay windowed */ }
  }

  function fsExit() {
    const exit = document.exitFullscreen || document.webkitExitFullscreen;
    if (!exit) return;
    try {
      Promise.resolve(exit.call(document)).catch(() => {});
    } catch (e) { /* nothing to exit */ }
  }

  // The first gesture arms the auto-entry; later gestures only re-ask
  // until the first success, and never after a manual exit.
  function fsAuto() {
    if (fsEntered || fsByUser) return;
    fsRequest();
  }
  document.addEventListener('pointerdown', fsAuto, { passive: true });
  document.addEventListener('keydown', fsAuto, { passive: true });

  function fsChanged() {
    if (!document.fullscreenElement && (fsEntered || fsByUser)) fsByUser = true;
    fsPaint();
  }
  document.addEventListener('fullscreenchange', fsChanged);
  document.addEventListener('webkitfullscreenchange', fsChanged);

  if (fsBtn) {
    fsBtn.addEventListener('click', () => {
      if (document.fullscreenElement) {
        fsByUser = true;
        fsExit();
      } else {
        fsRequest();
      }
    });
  }
  fsPaint();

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
      show('home', true);
      openTerm(n);
      return;
    }
    if (hash === 'terms') hash = 'home';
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

  // The tab bar's orientation: always horizontal now — it is a bottom bar
  // up to 768px and a top bar above it (R34; the landscape rail it used
  // to announce is gone). role="tablist" defaults to horizontal, so
  // there is nothing to declare.

  // Keep the shell honest when the on-screen keyboard opens on a phone.
  if (window.visualViewport) {
    window.visualViewport.addEventListener('resize', () => {
      document.documentElement.style.setProperty(
        '--vvh',
        window.visualViewport.height + 'px'
      );
    });
  }

  const QI_WANTERS_PHONE = { call: true, whatsapp: true };
  const QI_VIBER = 'viber://chat?number=%2B639565977279';
  const QI_DEEP = {
    call: () => ({
      href: 'tel:+639565977279',
      label: 'Call 0956 5977 279 now',
      external: false
    }),
    messenger: () => ({
      href: P.school.messenger,
      label: 'Message CSDA on Messenger',
      external: true
    }),
    whatsapp: (ref, question) => ({
      href: 'https://wa.me/639565977279?text=' +
        encodeURIComponent('Ref ' + ref + ' — ' + question).slice(0, 700),
      label: 'Continue on WhatsApp',
      external: true
    }),
    email: (ref, question) => ({
      href: 'mailto:' + P.school.email + '?subject=' +
        encodeURIComponent('Quick inquiry ' + ref) +
        '&body=' + encodeURIComponent(ref + '\n\n' + question),
      label: 'Open your mail app',
      external: false
    })
  };

  let qiChannel = 'call';
  let qiState = 'idle';
  let qiTrigger = null;
  let qiBusy = false;

  const qiBox = $('#quickInquiry');
  const qiGlide = (() => {
    const tabs = $('.qi__tabs');
    if (!tabs) return null;
    const bar = document.createElement('span');
    bar.className = 'qi__glide';
    tabs.appendChild(bar);
    if (typeof ResizeObserver === 'function') {
      const ro = new ResizeObserver(() => qiPaint());
      ro.observe(tabs);
      $$('.qi__tab', tabs).forEach((tab) => ro.observe(tab));
    }
    return bar;
  })();

  function qiPaint() {
    if (!qiGlide) return;
    const tab = $('.qi__tab.is-active');
    if (!tab || !tab.offsetWidth) {
      qiGlide.style.width = '0px';
      return;
    }
    qiGlide.style.width = tab.offsetWidth + 'px';
    qiGlide.style.transform = 'translateX(' + tab.offsetLeft + 'px)';
  }

  function qiSetState(next) {
    qiState = next;
    if (qiBox) qiBox.dataset.state = next;
  }

  function qiAlert(text) {
    const box = $('#qiAlert');
    if (!box) return;
    if (!text) {
      box.hidden = true;
      box.textContent = '';
      return;
    }
    box.hidden = false;
    box.textContent = text;
  }

  function qiPanel() {
    return $('#qi-panel-' + qiChannel);
  }

  function qiSelect(channel) {
    if (!QI_DEEP[channel]) channel = 'call';
    qiChannel = channel;

    $$('.qi__tab').forEach((tab) => {
      const on = tab.dataset.qiTab === channel;
      tab.classList.toggle('is-active', on);
      tab.setAttribute('aria-selected', on ? 'true' : 'false');
      tab.tabIndex = on ? 0 : -1;
    });

    $$('.qi__panel').forEach((panel) => {
      const on = panel.dataset.qiPanel === channel;
      panel.hidden = !on;
      panel.classList.toggle('is-active', on);
    });

    qiAlert('');
    if (qiState === 'success') qiShowForm();
    qiPaint();
    if (qiState !== 'submitting') qiSetState('channel-selected');
  }

  function qiFocusables() {
    return $$('a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled])', qiBox)
      .filter((el) => !el.closest('[hidden]') && el.offsetParent !== null);
  }

  function qiTrap(e) {
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopImmediatePropagation();
      qiClose();
      return;
    }
    if (e.key !== 'Tab') return;
    const items = qiFocusables();
    if (!items.length) return;
    const first = items[0];
    const last = items[items.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus({ preventScroll: true });
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus({ preventScroll: true });
    }
  }

  function qiOpen(channel, trigger) {
    if (!qiBox) return;
    qiTrigger = trigger || document.activeElement;
    qiBox.hidden = false;
    qiBox.setAttribute('aria-hidden', 'false');
    document.body.classList.add('qi-open');
    qiShowForm();
    qiSelect(channel || qiChannel);
    requestAnimationFrame(() => {
      qiPaint();
      const field = qiPanel() && qiPanel().querySelector('input, textarea');
      if (field) field.focus({ preventScroll: true });
    });
    document.addEventListener('keydown', qiTrap, true);
  }

  function qiClose() {
    if (!qiBox || qiBox.hidden || qiBusy) return;
    qiBox.hidden = true;
    qiBox.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('qi-open');
    document.removeEventListener('keydown', qiTrap, true);
    qiSetState('idle');
    if (qiTrigger && document.contains(qiTrigger)) qiTrigger.focus({ preventScroll: true });
  }

  function qiShowForm() {
    const form = $('#qiForm');
    const done = $('#qiDone');
    if (form) form.hidden = false;
    if (done) done.hidden = true;
    qiAlert('');
  }

  function qiCollect() {
    const panel = qiPanel();
    const value = (name) => {
      const field = panel && panel.querySelector('[name="' + name + '"]');
      return field ? field.value.trim() : '';
    };
    const picked = panel && panel.querySelector('input[type="radio"]:checked');
    const packs = panel ? $$('input[name="pack"]:checked', panel).map((box) => box.value) : [];
    const honey = $('#qi-website');

    return {
      channel: qiChannel,
      name: value('name'),
      phone: value('phone'),
      email: value('email'),
      handle: value('handle'),
      question: value('question'),
      time: picked && qiChannel === 'call' ? picked.value : '',
      topic: picked && qiChannel !== 'call' ? picked.value : '',
      pack: qiChannel === 'email' ? packs : [],
      website: honey ? honey.value : ''
    };
  }

  function qiValidate(values) {
    const panel = qiPanel();
    const bad = [];
    const flag = (name, isBad) => {
      const field = panel && panel.querySelector('[name="' + name + '"]');
      if (field) markField(field, isBad);
      if (isBad) bad.push(field);
    };

    flag('name', values.name.length < 2);
    flag('question', values.question.length < 5);
    flag('phone', QI_WANTERS_PHONE[qiChannel] && values.phone.replace(/\D/g, '').length < 7);
    flag('email', qiChannel === 'email' && !EMAIL_RE.test(values.email));
    ['handle', 'time', 'topic'].forEach((name) => {
      const field = panel && panel.querySelector('[name="' + name + '"]');
      if (field) markField(field, false);
    });

    return bad;
  }

  const QI_ALT = {
    call: () => ({ href: 'sms:+639565977279', label: 'Text 0956 5977 279 instead' }),
    whatsapp: () => ({ href: QI_VIBER, label: 'Open in Viber' })
  };

  const QI_REPLY = {
    call: (ref) => 'A registrar will call or text the number you gave. Quote ' + ref + ' if you write back.',
    messenger: (ref) => 'A registrar will answer in Messenger. Open the chat below and quote ' + ref + '.',
    whatsapp: (ref) => 'A registrar will answer on WhatsApp or Viber. Quote ' + ref + ' in the chat.',
    email: (ref) => 'A registrar will reply from ' + P.school.email + '. Quote ' + ref + ' if you write back.'
  };

  function qiSuccess(reference) {
    const form = $('#qiForm');
    const done = $('#qiDone');
    const ref = $('#qiRef');
    const cta = $('#qiCta');
    const label = $('#qiCtaLabel');
    const line = $('#qiDoneLine');

    if (ref) ref.textContent = reference;
    if (line) line.textContent = QI_REPLY[qiChannel](reference);

    const deep = QI_DEEP[qiChannel](reference, lastQiQuestion);
    if (cta && deep) {
      cta.href = deep.href;
      cta.hidden = false;
      cta.target = deep.external ? '_blank' : '';
      cta.rel = deep.external ? 'noopener noreferrer' : '';
      if (label) label.textContent = deep.label;
    }
    const second = $('#qiCta2');
    const secondLabel = $('#qiCta2Label');
    const alt = QI_ALT[qiChannel] ? QI_ALT[qiChannel](reference, lastQiQuestion) : null;
    if (second) {
      second.hidden = !alt;
      if (alt) {
        second.href = alt.href;
        second.target = /^https:/.test(alt.href) ? '_blank' : '';
        second.rel = /^https:/.test(alt.href) ? 'noopener noreferrer' : '';
        if (secondLabel) secondLabel.textContent = alt.label;
      }
    }
    if (form) form.hidden = true;
    if (done) done.hidden = false;
    if (qiBox) qiBox.dataset.reference = reference;
    qiSetState('success');
    if (cta) cta.focus({ preventScroll: true });
  }

  let lastQiQuestion = '';

  $$('[data-qi-open]').forEach((trigger) => {
    trigger.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      qiOpen(trigger.dataset.qiOpen || 'call', trigger);
    });
  });

  const qiCloseBtn = $('#qiClose');
  if (qiCloseBtn) qiCloseBtn.addEventListener('click', qiClose);
  $$('.qi__scrim, [data-qi-close]').forEach((scrim) => scrim.addEventListener('click', qiClose));

  $$('.qi__tab').forEach((tab) => {
    tab.addEventListener('click', () => qiSelect(tab.dataset.qiTab));
    tab.addEventListener('keydown', (e) => {
      const tabs = $$('.qi__tab');
      const at = tabs.indexOf(tab);
      let next = -1;
      if (e.key === 'ArrowRight') next = (at + 1) % tabs.length;
      if (e.key === 'ArrowLeft') next = (at - 1 + tabs.length) % tabs.length;
      if (e.key === 'Home') next = 0;
      if (e.key === 'End') next = tabs.length - 1;
      if (next < 0) return;
      e.preventDefault();
      qiSelect(tabs[next].dataset.qiTab);
      tabs[next].focus({ preventScroll: true });
    });
  });

  const qiQuestion = $('#qi-mes-question');
  if (qiQuestion) {
    qiQuestion.addEventListener('input', () => {
      const bubble = $('#qiPreview');
      if (bubble) bubble.textContent = qiQuestion.value.trim() || 'My question is…';
    });
  }

  const qiForm = $('#qiForm');
  if (qiForm) {
    qiForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (qiBusy) return;

      const values = qiCollect();
      const bad = qiValidate(values);

      if (bad.length) {
        qiSetState('validation-error');
        qiAlert(bad.length === 1
          ? 'One detail needs checking before this can reach a registrar.'
          : bad.length + ' details need checking before this can reach a registrar.');
        if (bad[0]) bad[0].focus({ preventScroll: false });
        return;
      }

      lastQiQuestion = values.question;

      const button = $('#qiSubmit');
      const label = button ? button.textContent.trim() : '';
      qiBusy = true;
      qiSetState('submitting');
      if (button) {
        button.disabled = true;
        button.setAttribute('aria-busy', 'true');
        button.textContent = 'Sending…';
      }

      try {
        const res = await fetch('/api/quick-inquiry', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ...values, question: withSource(values.question) })
        });
        const data = await res.json().catch(() => ({}));

        if (!res.ok || !data.ok) {
          const fields = data.fields || {};
          const panel = qiPanel();
          Object.keys(fields).forEach((name) => {
            const field = panel && panel.querySelector('[name="' + name + '"]');
            if (field) markField(field, true);
          });
          qiSetState(res.status === 429 ? 'rate-limited' : 'network-error');
          qiAlert(data.error || 'That did not reach a registrar. Please try again.');
          return;
        }

        qiSuccess(data.reference);
      } catch (error) {
        qiSetState('network-error');
        qiAlert('(Fetch error: ' + ((error && error.message) || 'network') + ') — you can still call 0956 5977 279.');
      } finally {
        qiBusy = false;
        if (button) {
          button.disabled = false;
          button.removeAttribute('aria-busy');
          button.textContent = label || 'Send inquiry';
        }
      }
    });
  }

  const qiCopy = $('#qiCopy');
  if (qiCopy) {
    qiCopy.addEventListener('click', async () => {
      const text = ($('#qiRef') || {}).textContent || '';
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
        qiCopy.textContent = 'Copied';
      } catch (error) {
        toast(text);
      }
    });
  }

  const qiAgain = $('#qiAgain');
  if (qiAgain) {
    qiAgain.addEventListener('click', () => {
      qiShowForm();
      qiSetState('channel-selected');
      const first = qiPanel() && qiPanel().querySelector('input, textarea');
      if (first) first.focus({ preventScroll: true });
    });
  }

  window.addEventListener('resize', () => qiPaint());

  if (qiBox) qiBox.dataset.state = 'idle';

  function captureSource() {
    let stored = null;
    try {
      stored = JSON.parse(sessionStorage.getItem('csda-source') || 'null');
    } catch (e) {
      stored = null;
    }
    let params = {};
    try {
      params = Object.fromEntries(new URLSearchParams(location.search));
    } catch (e) {
      params = {};
    }
    const pick = (k) => (params[k] ? String(params[k]).slice(0, 60) : '');
    const merged = {
      source: pick('utm_source') || (stored && stored.source) || '',
      medium: pick('utm_medium') || (stored && stored.medium) || '',
      campaign: pick('utm_campaign') || (stored && stored.campaign) || '',
      referrer: (stored && stored.referrer) || ''
    };
    if (!merged.referrer && document.referrer) {
      try {
        merged.referrer = new URL(document.referrer).hostname;
      } catch (e) {
        merged.referrer = '';
      }
    }
    if (merged.source || merged.medium || merged.campaign || merged.referrer) {
      try {
        sessionStorage.setItem('csda-source', JSON.stringify(merged));
      } catch (e) {}
    }
    return merged;
  }
  const sourceTag = (() => {
    const s = captureSource();
    const parts = [s.source, s.medium, s.campaign].filter(Boolean);
    if (s.referrer && s.referrer !== s.source) parts.push(s.referrer);
    return parts.length ? `[Source: ${parts.join(' / ')}]` : '';
  })();
  function withSource(text) {
    const t = (text || '').trim();
    if (!sourceTag || t.includes(sourceTag)) return t;
    return t ? `${t} ${sourceTag}` : sourceTag;
  }

  (function heroParallax() {
    const screen = document.getElementById('screen-home');
    if (!screen) return;
    const wide = window.matchMedia('(min-width: 768px)');
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
    let tx = 0;
    let ty = 0;
    let cx = 0;
    let cy = 0;
    let raf = null;
    let restBeta = null;
    let gyroOn = false;
    let permAsked = false;
    let touchId = null;
    let startX = 0;
    let startY = 0;
    let scrollY = 0;
    let scrollUi = 0;
    function active() {
      return wide.matches && !calm.matches;
    }
    function clampUnit(v) {
      return Math.max(-1, Math.min(1, v));
    }
    function paint() {
      screen.style.setProperty('--px-hero-x', cx.toFixed(2) + 'px');
      screen.style.setProperty('--px-hero-y', cy.toFixed(2) + 'px');
      screen.style.setProperty('--px-ui-x', (-0.35 * cx).toFixed(2) + 'px');
      screen.style.setProperty('--px-ui-y', (-0.35 * cy).toFixed(2) + 'px');
      screen.style.setProperty('--px-scroll-y', scrollY.toFixed(2) + 'px');
      screen.style.setProperty('--px-scroll-ui', scrollUi.toFixed(2) + 'px');
    }
    function tick() {
      cx += (tx - cx) * 0.12;
      cy += (ty - cy) * 0.12;
      if (Math.abs(tx - cx) < 0.02 && Math.abs(ty - cy) < 0.02) {
        cx = tx;
        cy = ty;
        paint();
        raf = null;
        return;
      }
      paint();
      raf = requestAnimationFrame(tick);
    }
    function kick() {
      if (!raf) raf = requestAnimationFrame(tick);
    }
    function reset() {
      tx = 0;
      ty = 0;
      cx = 0;
      cy = 0;
      touchId = null;
      scrollY = 0;
      scrollUi = 0;
      if (raf) cancelAnimationFrame(raf);
      raf = null;
      paint();
    }
    screen.addEventListener('pointermove', (event) => {
      if (!active()) return;
      if (event.pointerType && event.pointerType !== 'mouse' && event.pointerType !== 'pen') return;
      const rect = screen.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      tx = clampUnit(((event.clientX - rect.left) / rect.width) * 2 - 1) * 16;
      ty = clampUnit(((event.clientY - rect.top) / rect.height) * 2 - 1) * 11;
      kick();
    });
    screen.addEventListener('pointerleave', () => {
      if (!active()) return;
      tx = 0;
      ty = 0;
      kick();
    });
    screen.addEventListener('touchstart', (event) => {
      if (!active()) return;
      const t = event.changedTouches && event.changedTouches[0];
      if (!t) return;
      touchId = t.identifier;
      startX = t.clientX;
      startY = t.clientY;
    }, { passive: true });
    screen.addEventListener('touchmove', (event) => {
      if (!active() || touchId === null) return;
      const list = event.changedTouches;
      for (let i = 0; i < list.length; i++) {
        if (list[i].identifier !== touchId) continue;
        tx = Math.max(-16, Math.min(16, list[i].clientX - startX));
        ty = Math.max(-12, Math.min(12, list[i].clientY - startY));
        kick();
      }
    }, { passive: true });
    function endTouch(event) {
      if (!active()) return;
      const list = event.changedTouches;
      for (let i = 0; i < list.length; i++) {
        if (list[i].identifier === touchId) touchId = null;
      }
      if (touchId === null) {
        tx = 0;
        ty = 0;
        kick();
      }
    }
    screen.addEventListener('touchend', endTouch, { passive: true });
    screen.addEventListener('touchcancel', endTouch, { passive: true });
    function onScroll() {
      if (!active()) return;
      const st = Math.max(0, screen.scrollTop || window.scrollY || 0);
      scrollY = Math.min(24, st * 0.08);
      scrollUi = Math.max(-4, Math.min(0, -st * 0.015));
      paint();
    }
    screen.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('scroll', onScroll, { passive: true });
    function onTilt(event) {
      if (!active()) return;
      if (touchId !== null) return;
      const gamma = event.gamma;
      const beta = event.beta;
      if (gamma === null || gamma === undefined) return;
      if (restBeta === null && beta !== null && beta !== undefined) restBeta = beta;
      tx = clampUnit(gamma / 30) * 16;
      ty = restBeta === null || beta === null || beta === undefined ? 0 : clampUnit((beta - restBeta) / 25) * 11;
      kick();
    }
    function attachGyro() {
      if (gyroOn) return;
      gyroOn = true;
      window.addEventListener('deviceorientation', onTilt);
    }
    function askGyro() {
      if (gyroOn || permAsked) return;
      if (typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function') {
        permAsked = true;
        DeviceOrientationEvent.requestPermission().then((state) => {
          if (state === 'granted') attachGyro();
        }).catch(() => {});
      } else {
        attachGyro();
      }
    }
    window.addEventListener('pointerdown', askGyro, { passive: true });
    window.addEventListener('touchstart', askGyro, { passive: true });
    function sync() {
      if (!active()) reset();
    }
    if (typeof wide.addEventListener === 'function') wide.addEventListener('change', sync);
    if (typeof calm.addEventListener === 'function') calm.addEventListener('change', sync);
  })();

})();
