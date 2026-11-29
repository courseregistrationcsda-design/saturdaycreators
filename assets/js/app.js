/* ══════════════════════════════════════════════════════════════════════════
   CSDA · BOOKREATIVE EDITION — page logic

   Everything on this page is rendered from two shared files:
     /data/program.js  — the content and the prices
     /lib/quote.js     — the fee engine (also used by the emails)

   No number is typed into the HTML. Change a price in program.js and the
   page, the quote, the email and the receipt all move together.
   ══════════════════════════════════════════════════════════════════════════ */

(function () {
  'use strict';

  const P = window.PROGRAM;
  const Q = window.Quote;
  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));

  const money = Q.peso;
  const term1 = P.terms[0];

  /* Some embedded browsers and older WebViews have no matchMedia at all.
     Asking the question must never take the whole page down with it. */
  function prefersReducedMotion() {
    try {
      return typeof window.matchMedia === 'function'
        ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
        : false;
    } catch (error) {
      return false;
    }
  }

  /* ── Reveal on scroll ────────────────────────────────────────────────────
     Anything with .reveal fades up once, when it first comes into view.
     Called again after each render pass so generated cards animate too.
     ────────────────────────────────────────────────────────────────────── */
  let revealObserver = null;

  function armReveal(elements) {
    const list = Array.from(elements || []);
    if (!list.length) return;

    if (!('IntersectionObserver' in window) || prefersReducedMotion()) {
      list.forEach((el) => el.classList.add('in'));
      return;
    }

    if (!revealObserver) {
      revealObserver = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              entry.target.classList.add('in');
              revealObserver.unobserve(entry.target);
            }
          });
        },
        { rootMargin: '0px 0px -6% 0px', threshold: 0.05 }
      );
    }

    list.forEach((el) => {
      if (!el.classList.contains('in')) revealObserver.observe(el);
    });
  }

  /* ── Splash + reveal ─────────────────────────────────────────────────── */
  (function intro() {
    const splash = $('#splash');
    const reduce = prefersReducedMotion();
    const hold = reduce ? 0 : 520;

    function done() {
      document.body.classList.remove('is-loading');
      if (splash) splash.classList.add('gone');
      document.body.classList.add('loaded');
    }

    armReveal($$('.reveal'));

    if (reduce) {
      done();
    } else {
      window.addEventListener('load', () => setTimeout(done, hold), { once: true });
      // Never let a slow font or image trap the page behind the splash.
      setTimeout(done, hold + 2200);
    }

    // Elements inserted later by the renderers are armed by armReveal(),
    // which lives outside this function so the two passes never race.
  })();

  /* ── Sticky bar + mobile nav ─────────────────────────────────────────── */
  (function chrome() {
    const topbar = $('#topbar');
    const navToggle = $('#navToggle');
    const topnav = $('#topnav');
    const mobileCta = $('#mobileCta');

    const onScroll = () => {
      const y = window.scrollY;
      topbar.classList.toggle('stuck', y > 8);
      if (mobileCta) {
        // Show it once the reader is past the hero, hide it over the form so it
        // never covers the submit button on a phone.
        const enroll = document.getElementById('enroll').getBoundingClientRect();
        const form = document.getElementById('enrollForm').getBoundingClientRect();
        const overForm = form.top < window.innerHeight - 40 && form.bottom > 60;
        mobileCta.classList.toggle('show', y > 620 && enroll.top > window.innerHeight * 0.5 && !overForm);
      }
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });

    navToggle.addEventListener('click', () => {
      const open = topnav.classList.toggle('open');
      navToggle.setAttribute('aria-expanded', String(open));
      navToggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    });

    topnav.addEventListener('click', (e) => {
      if (e.target.closest('a')) {
        topnav.classList.remove('open');
        navToggle.setAttribute('aria-expanded', 'false');
      }
    });

    // Highlight the section you are reading.
    const links = $$('#topnav a');
    const sections = links
      .map((a) => document.querySelector(a.getAttribute('href')))
      .filter(Boolean);
    if ('IntersectionObserver' in window) {
      const spy = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (!entry.isIntersecting) return;
            links.forEach((a) =>
              a.classList.toggle('is-current', a.getAttribute('href') === '#' + entry.target.id)
            );
          });
        },
        { rootMargin: '-45% 0px -50% 0px' }
      );
      sections.forEach((s) => spy.observe(s));
    }

    $('#year').textContent = new Date().getFullYear();
  })();

  /* ── Toast ───────────────────────────────────────────────────────────── */
  let toastTimer;
  function toast(message) {
    const el = $('#toast');
    el.textContent = message;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 3200);
  }

  /* ── Countdown ───────────────────────────────────────────────────────── */
  (function countdown() {
    const band = $('#countdown-band');
    const title = $('#countdown-title');
    const target = new Date(Q.calendar(1).first + 'T09:00:00+08:00');
    const cells = { d: $('#cd-d'), h: $('#cd-h'), m: $('#cd-m'), s: $('#cd-s') };
    const pad = (n) => String(n).padStart(2, '0');

    function tick() {
      const diff = target - Date.now();
      if (diff <= 0) {
        band.classList.add('is-done');
        $('.countdown-band__k', band).textContent = 'Term 1 is running';
        title.textContent = 'Creative Writing · ' + Q.longDate(Q.calendar(1).first);
        cells.d.textContent = '00';
        cells.h.textContent = '00';
        cells.m.textContent = '00';
        cells.s.textContent = '00';
        return;
      }
      const secs = Math.floor(diff / 1000);
      cells.d.textContent = pad(Math.floor(secs / 86400));
      cells.h.textContent = pad(Math.floor((secs % 86400) / 3600));
      cells.m.textContent = pad(Math.floor((secs % 3600) / 60));
      cells.s.textContent = pad(secs % 60);
    }

    tick();
    setInterval(tick, 1000);
  })();

  /* ── Term cards ──────────────────────────────────────────────────────── */
  function renderTerms() {
    const grid = $('#termsGrid');
    grid.innerHTML = P.terms
      .map((t) => {
        const cal = Q.calendar(t.n);
        return `
        <article class="term-card term-card--${t.n} ${t.open ? '' : 'term-card--locked'} reveal"
                data-term="${t.n}" style="--d:${0.04 * t.n}s" role="button" tabindex="0"
                aria-label="Term ${t.n}: ${t.title}, ${t.status}. Open details.">
          <div class="term-card__art">
            <span class="term-card__tab">Term ${t.n}</span>
            <span class="term-card__status ${t.open ? '' : 'term-card__status--soon'}">
              <i aria-hidden="true"></i>${t.open ? 'Now enrolling' : 'Coming soon'}
            </span>
            <img src="${t.image}" alt="Illustration for ${t.title}." width="768" height="1376" loading="lazy" />
          </div>
          <div class="term-card__body">
            <h3 class="term-card__title">${t.title}</h3>
            <p class="term-card__kicker">${t.kicker}</p>
            <ul class="term-card__bullets">${t.bullets.map((b) => `<li>${b}</li>`).join('')}</ul>
            <span class="term-card__output">★ Output: ${t.output}</span>
            <span class="term-card__dates">${t.dates}</span>
            <span class="term-card__hint">${t.open ? 'Open the sessions' : 'Preview the sessions'} <span class="arrow" aria-hidden="true">→</span></span>
          </div>
        </article>`;
      })
      .join('');

    grid.addEventListener('click', (e) => {
      const card = e.target.closest('.term-card');
      if (card) openTerm(Number(card.dataset.term));
    });
    grid.addEventListener('keydown', (e) => {
      const card = e.target.closest('.term-card');
      if (!card) return;
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        openTerm(Number(card.dataset.term));
      }
    });
  }

  /* ── Sessions accordion (shared by page + modal) ──────────────────────── */
  function sessionsMarkup(term) {
    return term.outline
      .map(
        (s, i) => `
      <details class="session"${i === 0 ? ' open' : ''}>
        <summary class="session__btn" style="list-style:none">
          <span class="session__n" aria-hidden="true">${i + 1}</span>
          <span class="session__topic">${s.topic}</span>
          <span class="session__plus" aria-hidden="true"></span>
        </summary>
        <div class="session__panel">
          <p>${s.work}</p>
        </div>
      </details>`
      )
      .join('');
  }

  function renderTerm1Outline() {
    $('#term1Outline').innerHTML = sessionsMarkup(term1);
  }

  /* ── Fee cards, discounts, walk-ins, promo terms ─────────────────────── */
  function renderFees() {
    const F = P.fees;
    const eb = F.earlyBird;
    const ebOpen = Q.earlyBirdOpen();

    const cards = [
      {
        feature: true,
        flag: 'Early bird · 15% off',
        label: 'One term · early bird',
        price: eb.price,
        was: eb.regular,
        unit: 'per term · 8 sessions',
        save: `Save ${money(eb.save)} · ${money(eb.price / 8)} per session`,
        desc: [
          `Must enroll and pay on or before <strong>${eb.deadlineLabel}</strong>.`,
          'Limited slots.',
          'One promo per student.'
        ],
        cta: 'Reserve at this rate',
        target: '#enroll'
      },
      {
        label: '2-Term Combo · 12.5% off',
        price: F.twoTermCombo.price,
        was: F.twoTermCombo.regular,
        unit: '16 sessions · two terms',
        save: `Save ${money(F.twoTermCombo.save)}`,
        desc: ['Terms 1 and 2 back to back.', `Works out to ${money(F.twoTermCombo.price / 16)} per session.`],
        cta: 'Choose the combo',
        target: '#enroll'
      },
      {
        label: 'Full-Year Journey · 4 terms',
        price: F.fullYear.price,
        was: F.fullYear.regular,
        unit: '32 sessions · the whole year',
        save: `Save ${money(F.fullYear.save)}`,
        desc: [
          `All four terms, ending in the GRADSHOW!`,
          `Works out to ${money(F.fullYear.price / 32)} per session.`
        ],
        cta: 'Take the whole year',
        target: '#enroll'
      }
    ];

    $('#feeGrid').innerHTML = cards
      .map(
        (c) => `
      <article class="fee-card reveal ${c.feature ? 'fee-card--feature' : ''}">
        ${c.flag ? `<span class="fee-card__flag">${c.flag}</span>` : ''}
        <p class="fee-card__label">${c.label}</p>
        <p class="fee-card__price">${money(c.price)}<small>${c.unit}</small></p>
        <p class="fee-card__was"><s>${money(c.was)}</s> <span>regular</span></p>
        <p class="fee-card__save">${c.save}</p>
        <div class="fee-card__desc"><ul>${c.desc.map((d) => `<li>${d}</li>`).join('')}</ul></div>
        <div class="fee-card__cta">
          <a class="btn ${c.feature ? 'btn--berry' : 'btn--ghost'} btn--block" href="${c.target}">${c.cta}</a>
        </div>
      </article>`
      )
      .join('');

    // Regular rate card appended under the grid as a quiet note.
    const regular = document.createElement('p');
    regular.className = 'reveal';
    regular.style.cssText = 'margin-top:22px;font-size:13.5px;color:var(--muted);text-align:center';
    regular.innerHTML = `Single term at the regular rate: <strong>${money(F.singleTerm)}</strong> for 8 sessions
      (${money(F.basePerSession)} per session). ${ebOpen ? `The early-bird rate of ${money(eb.price)} applies until ${eb.deadlineLabel}.` : 'The early-bird window has closed.'}`;
    $('#feeGrid').after(regular);

    // ── Special discounts ──
    const rows = [
      {
        name: 'Early Bird',
        tag: '15% off',
        body: `Limited slots! Must enroll and pay on or before ${eb.deadlineLabel}.`,
        math: money(eb.price),
        sub: `Regular ${money(eb.regular)} · save ${money(eb.save)}`
      },
      {
        name: '2-Term Combo',
        tag: '12.5% off',
        body: 'Two consecutive terms at the combo rate.',
        math: money(F.twoTermCombo.price),
        sub: '16 sessions · save ' + money(F.twoTermCombo.save)
      },
      {
        name: 'Full-Year Journey',
        tag: '4 terms',
        body: 'All four terms, thirty-two sessions, one price.',
        math: money(F.fullYear.price),
        sub: `Regular ${money(F.fullYear.regular)} · save ${money(F.fullYear.save)}`
      },
      {
        name: 'Sibling Bundle',
        tag: '10% off',
        body: F.sibling.note,
        math: money(Math.round(F.singleTerm * 0.9)),
        sub: `2nd child · regular ${money(F.singleTerm)}`
      },
      {
        name: 'CSDA Legacy Bundle',
        tag: '20% off',
        body: F.legacy.note,
        math: money(F.legacy.twoTerms),
        sub: `2 terms · 4 terms ${money(F.legacy.fourTerms)}`
      }
    ];

    $('#discountList').innerHTML = rows
      .map(
        (r) => `
      <div class="discount">
        <div class="discount__name">${r.name}<span>${r.tag}</span></div>
        <div class="discount__body">${r.body}</div>
        <div class="discount__math">${r.math}<small>${r.sub}</small></div>
      </div>`
      )
      .join('');

    // ── Walk-in & trial ──
    $('#walkinGrid').innerHTML = [
      {
        title: 'Regular walk-in',
        amount: money(F.payAsYouGoPerSession),
        body: 'Per session, subject to slot availability. Walk-in slots are limited per Saturday and prioritised after full-term enrollees.'
      },
      {
        title: 'Bring-a-Friend walk-in',
        amount: money(F.friendWalkIn.homeschooler) + ' + ' + money(F.friendWalkIn.friend),
        body: `${money(F.friendWalkIn.homeschooler)} for the homeschooler + ${money(F.friendWalkIn.friend)} for a non-homeschooler friend attending on the same day.`
      },
      {
        title: 'First-session test drive',
        amount: money(F.firstSessionTestDrive),
        body: 'A reservation that covers Session 1. If you enroll in a bundle afterwards, the full amount is deducted from your balance.'
      }
    ]
      .map(
        (w) => `
      <div class="walkin__card reveal">
        <h4>${w.title}</h4>
        <p class="amount">${w.amount}</p>
        <p>${w.body}</p>
      </div>`
      )
      .join('');

    // ── Promo terms ──
    $('#promoTermsList').innerHTML = P.promoTerms
      .map(
        (t, i) => `
      <div class="promo-term">
        <span class="promo-term__n">${i + 1}</span>
        <div class="promo-term__body"><strong>${t.title}</strong><p>${t.body}</p></div>
      </div>`
      )
      .join('');
  }

  /* ── Term 1 side card numbers ────────────────────────────────────────── */
  function renderSideCard() {
    const eb = P.fees.earlyBird;
    const open = Q.earlyBirdOpen();
    $('#sidePriceLabel').textContent = open ? 'Early bird · 15% off' : 'Regular rate';
    $('#sidePriceNow').textContent = money(open ? eb.price : eb.regular);
    const was = $('#sidePriceWas');
    was.textContent = money(eb.regular);
    was.style.display = open ? '' : 'none';
    $('#sideSave').textContent = open ? `You save ${money(eb.save)}` : `8 sessions · ${money(P.fees.basePerSession)}/session`;
    $('#sideDeadline').textContent = eb.deadlineLabel;
  }

  /* ── Footer terms ────────────────────────────────────────────────────── */
  function renderFooter() {
    $('#footerTerms').innerHTML = P.terms
      .map((t) => `<li><a href="#terms" data-term="${t.n}">Term ${t.n} · ${t.title}</a></li>`)
      .join('');
    $('#footerTerms').addEventListener('click', (e) => {
      const a = e.target.closest('[data-term]');
      if (a) {
        e.preventDefault();
        openTerm(Number(a.dataset.term));
      }
    });
  }

  /* ── Enrollment state ────────────────────────────────────────────────── */
  const state = {
    planId: Q.earlyBirdOpen() ? 'earlybird' : 'single',
    paymentPlanId: 'full',
    siblings: 0,
    testDrive: false,
    legacy: false
  };

  const currentQuote = () =>
    Q.buildQuote(
      {
        planId: state.planId,
        paymentPlanId: state.paymentPlanId,
        siblings: state.siblings,
        testDrive: state.testDrive
      },
      new Date()
    );

  /* ── Plan picker ─────────────────────────────────────────────────────── */
  function renderPlanOptions() {
    const wrap = $('#planOptions');
    const plans = Q.PLANS.filter((p) => !p.siblingOnly);

    wrap.innerHTML = plans
      .map((p) => {
        const open = p.available(new Date());
        const price = p.price();
        const saving = p.regular() - price;
        const checked = p.id === state.planId ? 'checked' : '';
        const disabled = open ? '' : 'disabled';
        return `
        <label class="plan-opt ${open ? '' : 'is-disabled'}" for="plan-${p.id}">
          <input type="radio" id="plan-${p.id}" name="plan" value="${p.id}" ${checked} ${disabled} />
          <span class="plan-opt__dot" aria-hidden="true"></span>
          <span>
            <span class="plan-opt__label">${p.label}</span>
            <span class="plan-opt__desc">${open ? p.blurb : 'Closed — the early-bird window ended ' + P.fees.earlyBird.deadlineLabel + '.'}</span>
          </span>
          <span class="plan-opt__price">${money(price)}<small>${saving > 0 ? 'save ' + money(saving) : open ? 'per term' : 'closed'}</small></span>
        </label>`;
      })
      .join('');

  }

  /* ── Payment pills ───────────────────────────────────────────────────── */
  function renderPaymentOptions() {
    const wrap = $('#paymentOptions');
    wrap.innerHTML = Q.PAYMENT_PLANS.map(
      (p) => `
      <label class="pill-opt" for="pay-${p.id}">
        <input type="radio" id="pay-${p.id}" name="payment" value="${p.id}" ${p.id === state.paymentPlanId ? 'checked' : ''} />
        <span>${p.label}<small>${p.meta}</small></span>
      </label>`
    ).join('');

  }

  /* ── Plan + payment changes (delegated once) ─────────────────────────── */
  function bindPlanEvents() {
    document.addEventListener('change', (e) => {
      const input = e.target;
      if (!(input instanceof HTMLInputElement)) return;

      if (input.name === 'plan') {
        state.planId = input.value;
        const isLegacy = input.value.startsWith('legacy');
        if (!isLegacy) state.legacy = false;
        $('#legacyRow').hidden = !isLegacy;
        $('#legacy').checked = state.legacy;
        sync();
        return;
      }

      if (input.name === 'payment') {
        state.paymentPlanId = input.value;
        sync();
      }
    });
  }

  /* ── Test drive + siblings ───────────────────────────────────────────── */
  function bindExtras() {
    $('#testDrive').addEventListener('change', (e) => {
      state.testDrive = e.target.checked;
      $('#planOptions').style.opacity = state.testDrive ? '0.5' : '';
      $('#planOptions').style.pointerEvents = state.testDrive ? 'none' : '';
      sync();
    });

    $('#legacy').addEventListener('change', (e) => {
      state.legacy = e.target.checked;
      sync();
    });

    const minus = $('#sibMinus');
    const plus = $('#sibPlus');
    const value = $('#sibValue');

    function setSiblings(n) {
      state.siblings = Math.max(0, Math.min(3, n));
      value.textContent = state.siblings;
      minus.disabled = state.siblings === 0;
      plus.disabled = state.siblings === 3;
      const show = state.siblings > 0;
      $('#siblingNameField').hidden = !show;
      $('#siblingGradeField').hidden = !show;
      sync();
    }

    minus.addEventListener('click', () => setSiblings(state.siblings - 1));
    plus.addEventListener('click', () => setSiblings(state.siblings + 1));
    setSiblings(0);
  }

  /* ── Render the quote ────────────────────────────────────────────────── */
  function renderQuote() {
    const q = currentQuote();

    $('#quoteLines').innerHTML = q.lines
      .map(
        (l) => `
        <li>
          <span class="l">${l.label}<small>${l.detail}</small></span>
          <span class="p">${money(l.price)}</span>
        </li>`
      )
      .join('');

    $('#quoteTotal').textContent = money(q.total);

    const saving = $('#quoteSaving');
    if (q.saving > 0) {
      saving.hidden = false;
      saving.textContent = `You save ${money(q.saving)}${q.savingPercent ? ` · ${q.savingPercent}% off` : ''}`;
    } else {
      saving.hidden = true;
    }

    $('#quoteParts').innerHTML = q.parts
      .map(
        (p, i) => `
        <li>
          <span>${i + 1} · ${p.due.label}<span>${p.due.note || (p.due.latest ? 'latest ' + Q.shortDate(p.due.latest) : '')}</span></span>
          <b>${money(p.amount)}</b>
        </li>`
      )
      .join('');

    const per = q.perSession;
    $('#submitLabel').textContent = state.testDrive
      ? 'Reserve the test drive'
      : `Reserve for ${money(q.total)}`;
    $('#submitNote').textContent = state.testDrive
      ? `${money(P.fees.firstSessionTestDrive)} holds Session 1 and comes off your balance if you continue. Nothing is charged here.`
      : `Split across ${q.parts.length} payment${q.parts.length > 1 ? 's' : ''}. Nothing is charged here — a registrar confirms your seat by phone and email.`;

    return q;
  }

  function sync() {
    renderQuote();
  }

  /* ── Form ────────────────────────────────────────────────────────────── */
  const EMAIL_RE = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}$/;

  function fieldOf(input) {
    return input ? input.closest('.field') : null;
  }

  function markError(input, isError) {
    const field = fieldOf(input);
    if (field) field.classList.toggle('has-error', isError);
  }

  function validate() {
    const errors = [];
    const checks = [
      ['#f-student', (v) => v.trim().length >= 2],
      ['#f-bracket', (v) => Boolean(v)],
      ['#f-grade', (v) => Boolean(v)],
      ['#f-parent', (v) => v.trim().length >= 2],
      ['#f-phone', (v) => v.replace(/\D/g, '').length >= 7],
      ['#f-email', (v) => EMAIL_RE.test(v.trim())]
    ];

    checks.forEach(([sel, test]) => {
      const input = $(sel);
      const ok = test(input.value);
      markError(input, !ok);
      if (!ok) errors.push(input);
    });

    const studentEmail = $('#f-student-email');
    const studentEmailOk = !studentEmail.value.trim() || EMAIL_RE.test(studentEmail.value.trim());
    markError(studentEmail, !studentEmailOk);
    if (!studentEmailOk) errors.push(studentEmail);

    const age = $('#f-age');
    const ageOk = !age.value || (Number(age.value) >= 6 && Number(age.value) <= 19);
    markError(age, !ageOk);
    if (!ageOk) errors.push(age);

    const consent = $('#f-consent');
    if (!consent.checked) errors.push(consent);

    if (errors.length) {
      const first = errors[0];
      first.focus({ preventScroll: false });
      toast(errors.length === 1 ? 'One detail needs checking.' : `${errors.length} details need checking.`);
      const alert = $('#formAlert');
      alert.classList.add('show');
      alert.textContent =
        errors.length === 1
          ? 'One detail needs checking before we can reserve the seat.'
          : `${errors.length} details need checking before we can reserve the seat.`;
      return false;
    }

    $('#formAlert').classList.remove('show');
    return true;
  }

  function clearErrors() {
    $$('.field.has-error').forEach((f) => f.classList.remove('has-error'));
    $('#formAlert').classList.remove('show');
  }

  function collect(q) {
    return {
      studentName: $('#f-student').value.trim(),
      ageBracket: $('#f-bracket').value,
      age: $('#f-age').value.trim(),
      grade: $('#f-grade').value,
      studentEmail: $('#f-student-email').value.trim(),
      parentName: $('#f-parent').value.trim(),
      parentPhone: $('#f-phone').value.trim(),
      parentEmail: $('#f-email').value.trim(),
      siblingName: state.siblings ? $('#f-sib-name').value.trim() : '',
      siblingGrade: state.siblings ? $('#f-sib-grade').value : '',
      notes: $('#f-notes').value.trim(),
      planId: state.planId,
      paymentPlanId: state.paymentPlanId,
      siblings: state.siblings,
      testDrive: state.testDrive,
      legacy: state.legacy,
      total: q.total,
      website: $('#f-website').value
    };
  }

  async function submit(e) {
    e.preventDefault();
    clearErrors();
    if (!validate()) return;

    const q = currentQuote();
    const payload = collect(q);
    const btn = $('#submitBtn');
    const label = $('#submitLabel');
    const original = label.textContent;

    btn.disabled = true;
    label.textContent = 'Sending…';

    try {
      const res = await fetch('/api/enroll', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      const data = await res.json().catch(() => ({}));

      if (!res.ok || !data.ok) {
        // Field-level errors come back keyed by input name.
        if (data.fields) {
          Object.keys(data.fields).forEach((key) => {
            const input = $(`[name="${key}"]`);
            if (input) markError(input, true);
          });
        }
        throw new Error(data.error || 'Something went wrong. Please try again, or email us.');
      }

      showSuccess(data, payload, q);
    } catch (error) {
      const alert = $('#formAlert');
      alert.classList.add('show');
      alert.textContent =
        (error && error.message) ||
        'We could not send the form just now. Please email courseregistration.csda@gmail.com and we will reserve the seat.';
      toast('Could not send — please try again.');
    } finally {
      btn.disabled = false;
      label.textContent = original;
    }
  }

  function showSuccess(data, payload, q) {
    const form = $('#enrollForm');
    $$('.form-grid, .consent, .form-submit', form).forEach((el) => {
      el.style.display = 'none';
    });
    const success = $('#success');
    success.classList.add('show');
    $('#refNumber').textContent = data.reference;

    $('#successMessage').textContent = data.emailSent
      ? `Your confirmation and reference have been emailed to ${payload.parentEmail}. A CSDA registrar will call ${payload.parentPhone} to confirm the seat and send the official registration form.`
      : `We have your details and your seat is held. A registrar will call ${payload.parentPhone} to confirm — the email confirmation to ${payload.parentEmail} may follow separately.`;

    const mail = $('#successMail');
    if (!data.emailSent) {
      const subject = encodeURIComponent(`Enrollment ${data.reference} · ${payload.studentName}`);
      const body = encodeURIComponent(
        `Reference: ${data.reference}\nStudent: ${payload.studentName}\nBracket: ${payload.ageBracket}\nGrade: ${payload.grade}\nPlan: ${Q.plan(state.planId).label}\nTotal: ${money(q.total)}\nParent: ${payload.parentName} · ${payload.parentPhone}\n\nPlease confirm our seat.`
      );
      mail.hidden = false;
      mail.innerHTML = `No email? <a href="mailto:${P.school.email}?subject=${subject}&body=${body}">Send us the details yourself</a> — the reference above is all we need.`;
    } else {
      mail.hidden = true;
    }

    // Keep the quote visible but remove the "change plan" affordances.
    $('#quoteCard').style.opacity = '0.75';
    success.scrollIntoView({ behavior: 'smooth', block: 'center' });
    toast('Seat reserved — reference ' + data.reference);
  }

  $('#enrollAgain') &&
    $('#enrollAgain').addEventListener('click', () => {
      const form = $('#enrollForm');
      form.reset();
      $$('.form-grid, .consent, .form-submit', form).forEach((el) => (el.style.display = ''));
      $('#success').classList.remove('show');
      $('#quoteCard').style.opacity = '';
      clearErrors();
      state.siblings = 0;
      state.testDrive = false;
      state.legacy = false;
      $('#sibValue').textContent = '0';
      $('#sibMinus').disabled = true;
      $('#sibPlus').disabled = false;
      $('#siblingNameField').hidden = true;
      $('#siblingGradeField').hidden = true;
      renderQuote();
      form.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });

  /* ── Term modal ──────────────────────────────────────────────────────── */
  let lastFocus = null;

  function openTerm(n) {
    const term = P.terms.find((t) => t.n === n);
    if (!term) return;
    const cal = Q.calendar(term.n);
    lastFocus = document.activeElement;

    $('#modalKicker').textContent = `Term ${term.n} · ${term.status}`;
    $('#modalTitle').textContent = term.title;
    $('#modalSub').textContent = `${term.kicker} — output: ${term.output}`;
    const art = $('#modalArt');
    art.src = term.image;
    art.alt = `Illustration for ${term.title}.`;

    $('#modalFacts').innerHTML = `
      <div><p class="k">Sessions</p><p class="v">8 sessions</p></div>
      <div><p class="k">Runs</p><p class="v">${term.dates}</p></div>
      <div><p class="k">When</p><p class="v">Sat · 9–12nn</p></div>`;

    $('#modalBlurb').textContent = term.blurb;
    $('#modalOutline').innerHTML = sessionsMarkup(term);

    const waitlist = $('#modalWaitlist');
    const actions = $('#modalActions');

    if (term.open) {
      waitlist.innerHTML = '';
      actions.innerHTML = `
        <a class="btn btn--berry" href="#enroll" data-close-modal>Reserve a seat <span class="arrow" aria-hidden="true">→</span></a>
        <button class="btn btn--ghost" data-close-modal>Keep looking</button>`;
    } else {
      waitlist.innerHTML = `
        <form class="waitlist-form" id="waitlistForm">
          <label for="wl-email">Tell me when Term ${term.n} opens</label>
          <div class="row">
            <input id="wl-email" name="email" type="email" placeholder="you@email.com" required autocomplete="email" />
            <button class="btn btn--sm" type="submit">Join the list</button>
          </div>
          <p class="waitlist-note">We email you the day enrollment opens. No other email, ever.</p>
          <p class="waitlist-ok" id="waitlistOk"></p>
        </form>`;
      actions.innerHTML = `<a class="btn btn--ghost" href="#enroll" data-close-modal>Enroll in Term 1 instead</a>`;

      const form = $('#waitlistForm');
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const email = $('#wl-email').value.trim();
        const ok = $('#waitlistOk');
        if (!EMAIL_RE.test(email)) {
          ok.classList.add('show');
          ok.style.color = 'var(--berry)';
          ok.textContent = 'Please enter a valid email address.';
          return;
        }
        const button = form.querySelector('button');
        button.disabled = true;
        button.textContent = 'Adding…';
        try {
          const res = await fetch('/api/notify', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email, interest: term.n })
          });
          const data = await res.json().catch(() => ({}));
          if (!res.ok || !data.ok) throw new Error(data.error || 'Could not add you just now.');
          ok.classList.add('show');
          ok.style.color = '';
          ok.textContent = `You are on the list for Term ${term.n}. We will email ${email} the day it opens.`;
          form.querySelector('input').value = '';
        } catch (error) {
          ok.classList.add('show');
          ok.style.color = 'var(--berry)';
          ok.textContent = error.message;
        } finally {
          button.disabled = false;
          button.textContent = 'Join the list';
        }
      });
    }

    const root = $('#modalRoot');
    root.classList.add('open');
    root.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
    setTimeout(() => $('#modal').focus(), 60);
    $('#modal').scrollTop = 0;
  }

  function closeTerm() {
    const root = $('#modalRoot');
    root.classList.remove('open');
    root.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
    if (lastFocus) lastFocus.focus();
  }

  function bindModal() {
    $('#modalClose').addEventListener('click', closeTerm);
    $('#modalRoot').addEventListener('click', (e) => {
      if (e.target.id === 'modalRoot') closeTerm();
      if (e.target.closest('[data-close-modal]')) closeTerm();
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && $('#modalRoot').classList.contains('open')) closeTerm();
    });
  }

  /* ── Boot ────────────────────────────────────────────────────────────── */
  renderTerms();
  renderTerm1Outline();
  renderFees();
  renderSideCard();
  renderFooter();
  renderPlanOptions();
  renderPaymentOptions();
  bindPlanEvents();
  bindExtras();
  bindModal();
  renderQuote();
  $('#enrollForm').addEventListener('submit', submit);

  // Catch every .reveal the renderers just inserted, including the term cards.
  armReveal($$('.reveal'));

  // Re-check the early-bird clock if the tab is left open overnight.
  setInterval(() => {
    const shouldBeOpen = Q.earlyBirdOpen();
    const isOpen = state.planId === 'earlybird';
    if (shouldBeOpen !== isOpen && !state.testDrive) {
      state.planId = shouldBeOpen ? 'earlybird' : 'single';
      renderPlanOptions();
      renderSideCard();
      renderQuote();
    }
  }, 5 * 60 * 1000);
})();
