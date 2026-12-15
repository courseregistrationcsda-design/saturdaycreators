# HANDOVER — CSDA · Creative Digital Arts Program (Bookreative Edition)

**Who this is for:** the next person responsible for this site.
**What it covers:** the who / what / where / when / how, in one place.
**Read this first.** The other ten documents are references — this is the map.

> **Live site:** `https://saturdaycreators.vercel.app`
> **Code:** `github.com/courseregistrationcsda-design/saturdaycreators`
> **Enrollment inbox:** `horizonenrollments.csda@gmail.com`
> **Last verified:** `npm run check` → 354 assertions, 30 sections, all passing.

---

## 1 · WHO

### The school

**Cordillera School of Digital Arts (CSDA)** — a Baguio school running a
homeschool program called the **Creative Digital Arts Program**, branded
**Bookreative Edition**.

- Address: 3rd Level, 237 Avenue by GAV Bldg., Upper Bonifacio St., Holy Ghost
  Proper, Baguio 2600
- Facebook: `facebook.com/CordilleraSchoolofDigitalArts`
- Messenger: `m.me/CordilleraSchoolofDigitalArts`
- Partners shown quietly in the footer: DTI, SSF

### The registrars (never mix these up)

| Name | Role | Number | `tel:` |
|---|---|---|---|
| **Noelle Quitos** | Registrar | **0956 5977 279** | `+639565977279` |
| **Jofel Valencia** | Registrar | **0925 787 4791** | `+639257874791` |

`school.phone` / `phoneDisplay` on the site is **Jofel's** number. Each name has
its own number — a parent who asks for Noelle must never be given Jofel's line.
That mistake has already caused a parent to ring off.

### Who does what

| Role | Handles |
|---|---|
| **Registrar** | Answers the phone, confirms a seat by voice, takes payment screenshots, sends the official form |
| **Whoever reads the inbox** | `horizonenrollments.csda@gmail.com` — enrollment forms and replies |
| **You (next production)** | Code, deploy, prices, dates, wording, troubleshooting |

**There is no admin panel, no login, no database.** Everything is edited in the
repository. If someone asks you to "log in and change the price", the answer is:
it's a file edit.

---

## 2 · WHAT

### What the app is

A **one-page app with five screens behind a tab bar**, plus a closing
confirmation screen. Not a long scrolling page — a parent sees one part at a time.

| Screen | What a parent sees |
|---|---|
| **Home** | Paper-cut artwork, program title, tagline, four key facts, both CTAs, live countdown, promo card and footnote — all inside `100dvh` with **no scroll** (the artwork flexes to absorb slack); landscape splits art left / content right; a floating toggle and the first gesture go fullscreen |
| **Terms** | The four terms in poster order, each its own colour; tapping pushes a term screen with all eight sessions |
| **Fees** | Early bird, Combo, Full-Year, five discounts, walk-in, test drive, enrollment terms — in accordions |
| **Enroll** | A four-step wizard (student → plan → payment → parent & review) with a live total pinned to the foot |
| **Questions** | The seven common questions, contact card |
| **Seat reserved** | Reference number, copy button, what happens next, and where to check for the email |

### What it does when someone enrolls

1. Parent picks a plan, payment schedule, sibling count.
2. The page shows a **live quote** — total, savings, when each payment falls due.
   **No card details are ever collected. Nothing is charged.**
3. On submit, `POST /api/enroll` **rebuilds the quote on the server** from the
   submitted choices — the price in the email cannot be forged by editing the page.
4. **Two emails go out at the same time** (`Promise.all`, two separate messages —
   not one To/Cc, not a BCC):
   - **Registrar's copy** → `horizonenrollments.csda@gmail.com`, plus `cc` to
     `ADMIN_EMAILS`. `Reply-To` = the parent.
   - **Family's copy** → the parent. `Reply-To` = the school inbox.
   Neither party sees the other's email address.
5. A registrar calls the number on the form to confirm the seat.

**The seat is not reserved until a registrar calls.** The reference number is a
tracking ID, not a booking.

### What it does *not* do

- No payments online. No card capture. Ever.
- No database. Nothing is stored server-side. Enrollments arrive as emails.
- No build step, no framework, no bundler.
- No user accounts, no login, no admin.

### The other three endpoints

| Endpoint | Purpose |
|---|---|
| `POST /api/pool` | Join the pool for a term that has not opened yet |
| `POST /api/notify` | Waitlist |
| `GET /go/discord` | 302 to the class Discord |
| `GET /go/class` | 302 — returns 404 until a class link exists |

---

## 3 · WHERE

### The one file that matters

**`data/program.js`** holds every price, date, session topic and paragraph on
the site. The page, the quote, the emails and the receipts all read from it.

Change a price, a date or a session topic **here and nowhere else**.

```
data/program.js      ← every price, date and paragraph  ★ START HERE
data/program.js       school, terms, fees, payment, policies
index.html            the app shell — paragraph text lives here too
assets/css/style.css  all styling; tokens in the :root block at the top
assets/js/app.js      router, screens, wizard, confirmation screen
lib/quote.js          the fee engine (runs in browser AND server)
lib/phase.js          the enrollment clock — open / late / closed, per term
lib/email.js          mail plumbing (Gmail SMTP or Resend)
lib/templates.js      the two enrollment emails
api/enroll.js         POST /api/enroll
api/pool.js           POST /api/pool
api/notify.js         POST /api/notify
api/go-discord.js     GET  /go/discord
api/go-class.js       GET  /go/class
server.js             local dev server that mirrors Vercel
scripts/check.js      npm run check  — the whole test suite
scripts/simulate-enroll.js   npm run simulate — drives the real handler
samples/build.js      regenerates the email samples
samples/*.html        every email, rendered, for reading — never sent
```

### Accounts you need

| Account | Used for |
|---|---|
| **GitHub** `courseregistrationcsda-design` | The code |
| **Vercel** (sign in *with GitHub*) | Hosting and logs |
| **Gmail** `horizonenrollments.csda@gmail.com` | Sending and receiving enrollment mail |

> The account you sign in to Vercel with is **not** the enrollment inbox.

### Where things live when something goes wrong

| Problem | Where to look |
|---|---|
| Emails not sending | Vercel → your project → **Logs**, look for `[email:failed:` |
| Site showing old content | Vercel → **Deployments** → check Production Branch is `main` |
| Form says "Origin not allowed" | The `ALLOWED_ORIGIN` env var — fix the address or delete it |
| A price looks wrong on the site | `data/program.js` → `fees`, then `npm run check` |

---

## 4 · WHEN

### The 2027 program

Four terms, **eight Saturdays each, 9:00 AM – 12:00 PM**.
**Juniors** ages 8–11 · **Teens** 12+.

| # | Term | Dates | Note |
|---|---|---|---|
| 1 | Creative Writing | **Jan 9 – Mar 6, 2027** | Mid-term break **Feb 27**; session 8 moves to Mar 6 |
| 2 | Illustration | **Mar 13 – May 15, 2027** | |
| 3 | Bookreative! | **May 22 – Jul 17, 2027** | |
| 4 | Graphic Design | **Jul 24 – Sept 18, 2027** | |

### Dates that are already set

| What | When |
|---|---|
| Term 1 opened for enrollment | **2026-11-01** (`publishedOn`) |
| Term 1 early-bird deadline | **2026-12-27** (`earlyBirdUntil` — pinned, already advertised) |
| Term 1 first session | 2027-01-09 |
| Term 1 session 3 (the refund cutoff) | 2027-01-23 |
| Enrollment notice window | 2027-01-02 → 2027-01-08 |

### The clock runs itself

`lib/phase.js` derives each term's state from the calendar. **Opening and
closing terms needs no code edit.**

- A term is enrollable from its `publishedOn` until session 3 begins.
- Its early bird runs **15 days** from publication.
- After session 3, late enrollment = **full fee, no pro-rate**.
- The **7-day** late-enrollment notice appears on its own.

From Term 2 onward, later terms inherit the previous term's closing day — you
only ever type `publishedOn` for Term 1.

### Refund policy (final, do not change without the school's say-so)

- **Before the 3rd session → 50% refund.**
- **After the 3rd session → nothing.**
- Test Drive: same, less the ₱350 admin fee.

---

## 5 · HOW

### Run it locally

```bash
npm install                 # nodemailer only, optional
cp .env.example .env        # set EMAIL_DRY_RUN=true for a safe first run
npm run dev                 # http://localhost:8000
```

With `EMAIL_DRY_RUN=true`, submitting the form **prints both emails to the
terminal** instead of sending them. That is the safest way to try the flow.

### Verify before you ship

```bash
npm run check        # 354 assertions, 30 sections — the whole contract
npm run simulate     # drives the REAL /api/enroll handler, 24/24
```

`npm run check` proves the calendar still lands on eight Saturdays per term,
prices still match their arithmetic, payment splits add up, the emails match the
page, the logo keeps its alpha, and the confirmation screen tells parents where
to look for the mail. **If it fails, do not ship.**

```bash
node samples/build.js   # regenerate email samples after editing lib/templates.js
```

`check.js` §14 fails if a published sample goes stale.

### Change something

| I want to change… | Edit this |
|---|---|
| A price, a discount, the early-bird deadline | `data/program.js` → `fees` |
| A term's dates, title, colour, sessions | `data/program.js` → `terms` |
| A paragraph on the page | `index.html` |
| Colours, spacing, type | `assets/css/style.css` → `:root` |
| The two emails | `lib/templates.js` |
| Bank details | `data/program.js` → `payment` |
| Registrar phone numbers | `data/program.js` → `school.contacts` |

Then `npm run check`. Always.

### Deploy

Everything is already on `main`, so **the moment a commit lands on `main`,
Vercel republishes in ~30 seconds**. No Deploy button.

Full browser-only walkthrough (no terminal): **[DEPLOY.md](DEPLOY.md)**.

First deploy, prove the emails work with your own address — see DEPLOY.md Step 4.

### Environment variables

Set in Vercel → Settings → Environment Variables. **Env vars only apply to new
deploys — always redeploy after changing one.**

| Name | Required | What it does |
|---|---|---|
| `SMTP_USER` | yes | The Gmail account that **sends** |
| `SMTP_PASS` | yes | The 16-character Google **app password** |
| `SCHOOL_EMAIL` | recommended | Where enrollment forms **arrive** |
| `ADMIN_EMAILS` | optional | Second watcher — gets the registrar copy as `cc`, comma-separated |
| `ALLOWED_ORIGIN` | optional | Restricts form posts to one origin |
| `EMAIL_PROVIDER` | optional | `smtp` (default) or `resend` |
| `EMAIL_DRY_RUN` | local | `true` prints mail instead of sending |
| `MAIL_FROM_NAME` | optional | Defaults to `Cordillera School of Digital Arts` |
| `TERMINAL_CATCH_URL` | optional | Full URL of The Terminal's `POST /api/catch`; the forward runs right after the emails **only when this and `TERMINAL_INGEST_KEY` are both set** — while either is unset, the forward is skipped and enrollment runs exactly as before (shared catcher if needed: `https://theterminal-lake.vercel.app/api/catch`) |
| `TERMINAL_INGEST_KEY` | optional | Sent as the `x-terminal-key` header; a non-2xx response logs status + body via `console.error('[enroll] terminal forward failed', …)` for Vercel Runtime Logs, and any failure (5 s cap) never blocks the confirmation |

> `SMTP_USER` and `SCHOOL_EMAIL` are **not** the same setting. `SMTP_USER`
> *sends*; `SCHOOL_EMAIL` *receives*. Keeping both on
> `horizonenrollments.csda@gmail.com` is the simple choice.

**Never commit `.env`** — it is already in `.gitignore`.

---

## 6 · Money

**Fees** (`data/program.js` → `fees`):

| Plan | Price |
|---|---|
| Per session | ₱650 |
| Single term (8 sessions) | ₱5,200 |
| Early bird (15% off) | ₱4,420 — save ₱780 |
| 2-Term Combo (12.5%) | ₱9,100 — save ₱1,300 (16 sessions) |
| Full-Year Journey | ₱17,000 — save ₱3,800 (32 sessions) |
| Sibling discount | 10% → ₱4,680 |
| Legacy family | 20% → ₱8,320 (2 terms) / ₱16,640 (4 terms) |
| First-session test drive | ₱1,000 (+₱350 admin) |

**Payment** — Security Bank Corporation · **Cordillera School of Digital Arts,
Inc.** · **0000007820893**.

The order is fixed and must not be shortened:

**Call the registrar first → confirm the amount → only then pay → screenshot
the slip → reply to the confirmation email with it.**

> "Do not send money before you have spoken to a registrar. A seat is not
> verified until that call happens, and CSDA will never ask you to deposit to a
> personal account."

`check.js` §15 fails if the bank details on the Fees screen and in the email
ever disagree.

**Discord:** `https://discord.gg/auw6AT5pXV`, mailed as
`https://saturdaycreators.vercel.app/go/discord`.

---

## 7 · Things that will bite you

1. **Never weaken a check to match prose.** If `npm run check` and a document
   disagree, the check is right — fix the document.
2. **Do not invent filler.** Class link, software and Google Drive stay
   **blank** until someone supplies a real value. Discord is the only filled
   exception.
3. **Do not set `X-Frame-Options`.** It was a deliberate decision.
4. **`node_modules/` is not restored between sandbox sessions.** No browser, no
   screenshots, unless you reinstall.
5. **The logo must keep its alpha channel** (§6 checks it). Do not re-export it.
6. **Never write backticks inside a `bash -c` commit message** — write to a
   temp file and `git commit -F` instead.
7. **Two separate emails, sent together.** Not one To/Cc, not a BCC. §19 checks
   the transport envelope.
8. **The confirmation screen hides the spam note when nothing was sent** —
   telling a parent to hunt Spam for mail that never left is worse than silence.
9. **Home never scrolls — compress, don't append.** If you add a block to the
   Home screen, tighten the `clamp()`s or the height tiers in the R33 block of
   `style.css` first; §29 and the browser matrix will fail the moment content
   pushes past `100dvh`.

---

## 8 · The documents

| Read when you need to… | Document |
|---|---|
| Understand the whole system's rules and doctrine | **[TEMPLATE.md](TEMPLATE.md)** |
| Put the site online | **[DEPLOY.md](DEPLOY.md)** |
| Change a price, date or paragraph | **[README.md](README.md)** |
| Set up the Gmail app password | **[EMAIL-SETUP.md](EMAIL-SETUP.md)** |
| Diagnose missing / spammed email | **[EMAIL-DELIVERY.md](EMAIL-DELIVERY.md)** |
| See enrollment proven end to end | **[ENROLLMENT-REPORT.md](ENROLLMENT-REPORT.md)** |
| Handle a payment screenshot | **[CONTACTS-AND-PAYMENT.md](CONTACTS-AND-PAYMENT.md)** |
| Know why each change was made | **[FIXES.md](FIXES.md)** |
| See how the tablet/desktop relayout was solved | **[RELAYOUT.md](RELAYOUT.md)** |
| Match the design system | **[UI-UX-SPEC.md](UI-UX-SPEC.md)** |
| See what real users found | **[UX-REVIEW.md](UX-REVIEW.md)** |
| Explain git to a non-programmer | **[GITHUB-GUIDE.md](GITHUB-GUIDE.md)** |

**Start with TEMPLATE.md if you are building the next program site.**
**Start with DEPLOY.md if you are putting this one online.**

---

## 9 · Known gaps — be honest about these

- **Logo tap does not launch Facebook *and* enter Messenger.** The logo opens
  the Facebook page; Messenger is a separate button. This was requested and is
  **still unmet**.
- **No custom domain yet.** If one is added, `og:image` and `twitter:image` in
  `index.html` must become absolute URLs or link previews show no picture.
- **`/go/class` returns 404** — no class link exists yet. That is intentional,
  not a bug.
- **No domain verification.** The sender is the school's Gmail account. This is
  deliberate (no domain, no card, no DNS). Deliverability is therefore at the
  mercy of Gmail's reputation — see EMAIL-DELIVERY.md for what the app can and
  cannot control.
- **`ADMIN_EMAILS` is empty by default** — set it in Vercel if a second person
  should watch enrollments.

---

*Prepared for handover. When in doubt: `npm run check`, then read
`data/program.js`.*
