# CSDA · Creative Digital Arts Program — Bookreative Edition

The enrollment site for the Cordillera School of Digital Arts' homeschool program:
four creative terms, eight Saturday mornings each, with a live fee calculator and
email-based enrollment.

**Live at** `https://saturdaycreators.vercel.app` once deployed (see [DEPLOY.md](DEPLOY.md)).
Everything is already on `main`, so the moment the repo is imported into Vercel it publishes.

---

## What the site does

| Section | What a parent sees |
|---|---|
| **Hero** | The program, the four-word tagline, a live countdown to Term 1 and one clear button. |
| **The four terms** | Term cards in the poster order: Creative Writing, Illustration, Bookreative!, Graphic Design — each in its own colour. Tap one to read all eight sessions. |
| **Term 1** | The open term: kick-off date, age brackets, the week-by-week outline and the tuition card. |
| **Fees** | Early bird, 2-Term Combo, Full-Year Journey, the five special discounts, walk-in and test-drive options, and the enrollment terms. |
| **Enroll** | A three-step form with a quote that updates as you choose, then emails the school and the family. |
| **Questions** | The seven things families actually ask. |

Everything works without a build step, a database, or a framework — one HTML page,
one stylesheet, two JavaScript files, and two serverless functions.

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
  earlyBird: { percent: 15, price: 4420, save: 780, deadline: '2026-12-15' },
  twoTermCombo: { price: 9100, save: 1300, sessions: 16 },
  fullYear:     { price: 17000, save: 3800, sessions: 32 },
  sibling: { percent: 10 },
  legacy:  { percent: 20, twoTerms: 8320, fourTerms: 16640 },
  firstSessionTestDrive: 1000,
  …
};
```

Changing the early-bird deadline is a one-line edit: the promo switches itself off
automatically on the day after `deadline`, so nobody can select an expired promo.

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
index.html               the page
assets/
  css/style.css          all styling
  js/app.js              rendering, the quote, the form, the modal
  csda-logo.webp         the school logo
  hero-art.webp          the hero illustration
  term-1…4.webp          one illustration per term
  og.jpg                 1200×630 social share card
data/program.js          ← every price, date and paragraph
lib/quote.js             the fee engine (browser + server)
lib/email.js             mail plumbing (Resend or Gmail SMTP)
lib/templates.js         the two emails
api/enroll.js            POST /api/enroll
api/notify.js            POST /api/notify (waitlist)
server.js                local dev server that mirrors Vercel
scripts/check.js         npm run check
```

---

## Docs

- **[DEPLOY.md](DEPLOY.md)** — put it online in about ten minutes, entirely in the browser.
- **[GITHUB-GUIDE.md](GITHUB-GUIDE.md)** — what a repo, a branch and a commit are, in plain language.
- **[EMAIL-SETUP.md](EMAIL-SETUP.md)** — the Gmail app password, step by step.

---

## Accessibility & performance notes

- Keyboard-operable throughout; `Esc` closes the term modal, every control is reachable
  by `Tab`, and focus returns where it came from.
- Respects `prefers-reduced-motion` — the splash and every animation are skipped.
- Images are WebP; the whole page weighs less than 1 MB.
- Works with JavaScript disabled as far as the static content goes; the form needs JS.
- Prints cleanly: the fee sheet is laid out for A4 with the buttons and art removed.
