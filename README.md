# CSDA · Creative Digital Arts Program — Bookreative Edition

The enrollment site for the Cordillera School of Digital Arts' homeschool program:
four creative terms, eight Saturday mornings each, with a live fee calculator and
email-based enrollment.

**Live at** `https://saturdaycreators.vercel.app` once deployed (see [DEPLOY.md](DEPLOY.md)).
Everything is already on `main`, so the moment the repo is imported into Vercel it publishes.

---

## What the app does

It is built as a small app, not a long page: five screens behind a tab bar, with a
detail view that slides over the top. A parent only ever sees one part at a time.

| Screen | What a parent sees |
|---|---|
| **Home** | The paper-cut artwork, the program title, the four-word tagline, four key facts, both CTAs, a live countdown, the promo card and the footnote — all packed into one screen with **no scrolling** (the artwork flexes to fit); in landscape the art sits left and the content stacks right; the first tap or the floating button goes fullscreen. |
| **Terms** | The poster order — Creative Writing, Illustration, Bookreative!, Graphic Design — each in its own colour. Tapping a card pushes that term's own screen with all eight sessions; a term that has not opened yet offers the pool. |
| **Fees** | Early bird, 2-Term Combo, Full-Year Journey, the five special discounts, walk-in and test-drive options, and the enrollment terms — folded into accordions. |
| **Enroll** | A four-step wizard (student → plan → payment → parent & review) with one ticket pinned to the foot that always shows the live total. |
| **Questions** | The seven things families actually ask, and the contact card. |
| **Seat reserved** | Its own closing screen with the reference number, a copy button, and what happens next. |

Everything works without a build step, a database, or a framework — one HTML page,
one stylesheet, two JavaScript files, a web-app manifest, and two serverless
functions. Each screen has
its own address (`#terms`, `#fees`, `#enroll`, `#term-2`), so a link can point
straight at a part of the app and the phone's back button behaves as expected.

---

## The one file to edit

**`data/program.js`** holds every price, date, session topic and paragraph on the site.
The page, the quote, the emails and the receipts all read from it, so a change there
cannot fall out of step anywhere else.

```js
// data/program.js
const fees = {
  basePerSession: 650,     // ₱ per session
  singleTerm: 5200,        // 8 sessions
  earlyBird: { percent: 15, price: 4420, save: 780, deadline: '2026-12-27' },
  twoTermCombo: { price: 9100, save: 1300, sessions: 16 },
  fullYear:     { price: 17000, save: 3800, sessions: 32 },
  sibling: { percent: 10 },
  legacy:  { percent: 20, twoTerms: 8320, fourTerms: 16640 },
  firstSessionTestDrive: 1000,
  …
};
```

Opening and closing terms needs no edit at all — `lib/phase.js` derives each
term's state from the calendar. A term is enrollable from its `publishedOn`
until session 3 begins, and its early bird runs 15 days from publication. The
7-day late-enrollment notice appears on its own.

```js
// data/program.js — the only dates that need typing
publishedOn: '2026-11-01',   // Term 1 only; later terms inherit the previous close
earlyBirdUntil: '2026-12-27' // optional: pins an already-advertised deadline
```

After any edit, run:

```bash
npm run check
```

It proves the calendar still lands on eight Saturdays per term, the published prices
still match their arithmetic, and every payment split still adds up to the total.

---

## Run it locally

```bash
npm install                 # installs nodemailer (optional, for real email)
cp .env.example .env        # then set EMAIL_DRY_RUN=true for a safe first run
npm run dev                 # http://localhost:8000
```

With `EMAIL_DRY_RUN=true`, submitting the form prints both emails to the terminal
instead of sending them — the safest way to try the flow.

---

## How enrollment works

1. The parent chooses a plan, a payment schedule and how many siblings.
2. The page shows a **live quote** — the total, what they save, and when each payment
   falls due. Nothing is charged and no card details are collected, ever.
3. On submit, `POST /api/enroll` rebuilds the quote **on the server** from the
   submitted choices, so the price in the email cannot be forged by editing the page.
4. Two emails go out: the school's copy (with call/email buttons) and the family's copy
   (with the reference number, the total and all eight session dates).
5. A registrar calls the number on the form to confirm the seat.

If email is not configured yet, the enrollment is still accepted: the family gets a
reference number and a pre-filled "send this yourself" mail link, and the failure is
logged loudly in Vercel → Logs.

---

## Project layout

```
index.html               the app shell
assets/
  css/style.css          all styling
  js/app.js              the router, the screens, the wizard
  csda-logo.webp         the school logo
  hero-bookreative.webp  the hero artwork (transparent paper-cut)
  term-1…4.webp          a class photograph per term (card size)
  term-1…4-320.webp      the same photo for the 58px home row
  term-1…4-wide.webp     the same photo for the pushed term band
  og.jpg                 1200×630 social share card (typographic, no artwork)
  icons/icon-192.png     PWA icons (generated from the logo, alpha kept)
  icons/icon-512.png
manifest.webmanifest     install as a fullscreen app (display: "fullscreen")
data/program.js          ← every price, date and paragraph
lib/quote.js             the fee engine (browser + server)
lib/phase.js             the enrollment clock — open / late / closed, per term
lib/email.js             mail plumbing (Resend or Gmail SMTP)
lib/templates.js         the two emails
api/enroll.js            POST /api/enroll
api/notify.js            POST /api/notify (waitlist)
api/pool.js           POST /api/pool (a term that has not opened)
api/go-discord.js     GET  /go/discord (302 to the class server)
api/go-class.js          GET  /go/class   (302, or 404 until a link exists)
server.js                local dev server that mirrors Vercel
scripts/check.js         npm run check
```

---

## Email samples

Every message the site can send, rendered with a fictional family so the wording
and the figures can be read without touching a real inbox:

```bash
node samples/build.js     # regenerate after changing lib/templates.js
```

Open **[samples/index.html](samples/index.html)**. Nothing there is sent — it is
documentation, and `check.js` §14 fails if a sample goes stale.

## Taking a payment

The bank details and the instruction that goes with them live in one place,
`payment` in `data/program.js`, and are rendered into both the confirmation
email and the Fees screen. The order is fixed: **call the registrar first**,
confirm the amount, then transfer, then screenshot the slip and send it back.
Editing the account number in `data/program.js` updates every surface and
`check.js` §15 fails if the two ever disagree.

## Docs

- **[HANDOVER.md](HANDOVER.md)** — **start here if you are taking this over.**
  The who / what / where / when / how in one document: the people, the money,
  the calendar, the endpoints, the deploy, and the things that will bite you.
- **[TEMPLATE.md](TEMPLATE.md)** — the operating manual: rules, UX doctrine, SOPs,
  traps and the definition of done. Read this before building the next program site.
- **[UI-UX-SPEC.md](UI-UX-SPEC.md)** — design tokens, shell, components, motion and
  the porting checklist.
- **[UX-REVIEW.md](UX-REVIEW.md)** — ten impatient personas and what they found.
- **[PERSONA-REPORT.md](PERSONA-REPORT.md)** — the re-run: **50 personas** across
  device, network, accessibility, literacy, intent, trust and situation, each tied
  to a measured finding, plus twelve ranked recommendations.
- **[AUDIT.md](AUDIT.md)** — the comprehensive audit: what passes, what fails,
  the pool-notification simulation, measured WCAG results, and the ranked fix list.
- **[TERMS.md](TERMS.md)** — terms of use: enrollment is not a booking, the
  call-before-you-pay sequence, fees, refunds, recordings. **Draft — needs counsel.**
- **[PRIVACY.md](PRIVACY.md)** — privacy statement written against RA 10173
  (Data Privacy Act of 2012), stating plainly that nothing is stored server-side.
  **Draft — needs counsel.**
- **[FIXES.md](FIXES.md)** — every change and the complaint that caused it.
- **[CONTACTS-AND-PAYMENT.md](CONTACTS-AND-PAYMENT.md)** — the two registrars and
  their numbers, the reply-to address, and what to do when a payment
  screenshot arrives.
- **[DEPLOY.md](DEPLOY.md)** — put it online in about ten minutes, entirely in the browser.
- **[GITHUB-GUIDE.md](GITHUB-GUIDE.md)** — what a repo, a branch and a commit are, in plain language.
- **[EMAIL-SETUP.md](EMAIL-SETUP.md)** — the Gmail app password, step by step.
- **[ENROLLMENT-REPORT.md](ENROLLMENT-REPORT.md)** — does enrollment actually
  work? A simulation against the real handler, with the wire contents of both
  emails and the three bugs it found.
- **[EMAIL-DELIVERY.md](EMAIL-DELIVERY.md)** — inbox versus spam: what the app
  controls, what it cannot, and what the logs say when mail goes missing.

---

## Accessibility & performance notes

- Keyboard-operable throughout; `Esc` closes the term modal, every control is reachable
  by `Tab`, and focus returns where it came from.
- Respects `prefers-reduced-motion` — the splash and every animation are skipped.
- Images are WebP; the whole page weighs less than 1 MB.
- Works with JavaScript disabled as far as the static content goes; the form needs JS.
- Home never scrolls: it is locked to `100dvh` and the artwork flexes instead, so the
  primary button is always on screen — the fold is measured, not guessed.
- Fullscreen is a gesture, not a trap: the first tap may request it, the floating
  toggle (lower-right, above the nav) always shows the way out.
- Prints cleanly: the fee sheet is laid out for A4 with the buttons and art removed.
