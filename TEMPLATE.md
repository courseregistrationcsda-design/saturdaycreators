# The Template

**How to build a program site like this one, and how to run it.**

This is the operating manual. It takes the CSDA · Bookreative Edition app as a
worked example and reduces it to the rules, the UX decisions, the SOPs and the
traps that made it work, so the next program site can be built on the same
foundations without rediscovering them.

| Document | Answers |
|---|---|
| **[UI-UX-SPEC.md](UI-UX-SPEC.md)** | *What does it look like?* Design tokens, type scale, shell, components, motion, porting checklist. |
| **[UX-REVIEW.md](UX-REVIEW.md)** | *Who is it for?* Ten personas, ranked findings, the five highest-value fixes. |
| **[TEMPLATE.md](TEMPLATE.md)** ← you are here | *How do we build and run it?* Rules, SOPs, invariants, traps, checklist. |
| [FIXES.md](FIXES.md) | *Why is it like this?* Every change and the complaint that caused it. |
| [DEPLOY.md](DEPLOY.md) · [EMAIL-SETUP.md](EMAIL-SETUP.md) · [GITHUB-GUIDE.md](GITHUB-GUIDE.md) | The operator-facing how-tos. |

Read this before starting a new program site. Read `UI-UX-SPEC.md` while
building it. Keep `FIXES.md` as you go — it is the only reason the later rounds
were possible.

---

## Contents

1. [The shape of the thing](#1-the-shape-of-the-thing)
2. [Non-negotiable rules](#2-non-negotiable-rules)
3. [Architecture rules](#3-architecture-rules)
4. [Data rules — one source of truth](#4-data-rules-one-source-of-truth)
5. [UX doctrine](#5-ux-doctrine)
6. [The fold law](#6-the-fold-law)
7. [Forms and validation](#7-forms-and-validation)
8. [Email rules](#8-email-rules)
9. [Visual system rules](#9-visual-system-rules)
10. [Content rules](#10-content-rules)
11. [Accessibility and performance budgets](#11-accessibility-and-performance-budgets)
12. [Security and privacy](#12-security-and-privacy)
13. [Image SOP](#13-image-sop)
14. [SOP: add a new program site](#14-sop-add-a-new-program-site)
15. [SOP: daily work](#15-sop-daily-work)
16. [SOP: ship a change](#16-sop-ship-a-change)
17. [SOP: change a price or date](#17-sop-change-a-price-or-date)
18. [SOP: verify before claiming done](#18-sop-verify-before-claiming-done)
19. [The check suite](#19-the-check-suite)
20. [Traps](#20-traps)
21. [Definition of done](#21-definition-of-done)
22. [Known gaps](#22-known-gaps)

---

## 1. The shape of the thing

A program site is **an app, not a long page**. Five screens behind a tab bar,
plus a detail view that slides over the top, plus one closing screen.

```
┌─────────────────────────────┐
│  ← kicker           SHARE   │  app bar — fixed
├─────────────────────────────┤
│                             │
│   one screen, scrolling     │  viewport — the ONLY scrolling box
│                             │
├─────────────────────────────┤
│  🏠    ▦    ◉    ✎    ?     │  tab bar — fixed, never moves
│ Home Terms Fees Enroll Help │
└─────────────────────────────┘
```

| Screen | The arrival question it answers | Hash |
|---|---|---|
| **Home** | "What is this?" | `#home` |
| **Terms** | "What will my child actually do?" | `#terms` |
| **Fees** | "How much?" | `#fees` |
| **Enroll** | "How do I get in?" | `#enroll` |
| **Help** | "Who do I ask?" | `#help` |
| *Terms detail* | "What happens in Term 2?" | `#term-2` |
| *Seat reserved* | "Did it work?" | `#done` (transient) |

**Tabs are questions, not features.** If a tab cannot be named as a question a
parent actually arrives with, it is not a tab.

The centre tab is the money action. It is a circle, it is the brand berry, and
it is the reason the tab bar exists.

### The three-tier shell

| Layer | Rule | Example |
|---|---|---|
| **Fixed chrome** | Never scrolls, never moves | app bar, tab bar, `.total-bar` |
| **Viewport** | The one scrolling ancestor | `.viewport` |
| **Overlay** | Own scroll container, own back control | `.stack` (term detail) |

An overlay is *not* a screen. It has one back chevron, it restores focus to
whatever opened it, and it survives a cold load from its hash.

---

## 2. Non-negotiable rules

These held for every round of this project. Break one and it comes back as a
complaint.

1. **No build step.** No bundler, no transpiler, no `npm run build`. The files in
   the repo are the files that deploy.
2. **No database.** Nothing is stored server-side. The only persistence is the
   two emails sent on submit.
3. **No framework.** Plain HTML, CSS, JS and Vercel functions.
4. **One source of truth for numbers.** Every price and date lives in
   `data/program.js`. If a number appears twice, it will disagree with itself.
5. **Every change runs `npm run check`.** Green before commit, every time.
6. **Mobile layout first.** The design target is a 390×844 phone. Desktop is the
   same app in a frame, not a separate layout.
7. **Nothing above the fold may require a second scroll to understand.**
8. **Never invent content.** No lorem ipsum, no placeholder copy, no plausible
   but unsupplied facts. Ask.
9. **Do not set `X-Frame-Options`.** The site is embedded in previews and shares.
10. **A fix is not done until it is on `main`.** Working locally is not shipping.

---

## 3. Architecture rules

### File map

```
index.html               the whole app shell + every screen's static markup
assets/
  css/style.css          all styling, one file, tokens at the top
  js/app.js              router, screen renderers, wizard, pool form
data/program.js          ← THE file to edit for content
lib/quote.js             the fee engine (shared: browser + server)
lib/email.js             mail plumbing (Resend or Gmail SMTP)
lib/templates.js         every email body
api/enroll.js            POST /api/enroll
api/pool.js              POST /api/pool        (a term not yet open)
api/notify.js            POST /api/notify      (legacy waitlist)
server.js                local dev server that mirrors Vercel
scripts/check.js         npm run check
```

### Rules of construction

**R1 — Static markup in HTML, generated markup in JS.**
Screen *containers* and their fixed headings are in `index.html`. Anything that
repeats or depends on data is rendered by a `render*()` function in `app.js`.
Never duplicate a data-driven block into the HTML.

**R2 — Render lazily, once.**
`renderFeesIfNeeded()` and `renderTermGridIfNeeded()` guard on a flag. Screen
content is built the first time the screen is opened and not rebuilt after.
Re-rendering on every navigation destroys focus and costs frames on a slow phone.

**R3 — The router owns visibility.**
One `show(screen)` function toggles `[hidden]` on `.screen` elements, syncs
`aria-selected` on tabs, and calls `replaceState`. Nothing else touches screen
visibility.

**R4 — Hash is the address bar.**
Every screen and every term has a hash. On boot, `routeHash()` restores it. On
`hashchange`, route again. This is what makes the phone's Back button behave
like a native app and what makes a Facebook link able to point at Term 2.

**R5 — Escape everything that came from a user.**
`escapeHtml()` before any user value enters a template string. The renderers
build HTML from strings; that is exactly where an XSS lives.

**R6 — The server recomputes what the client showed.**
`api/enroll.js` rebuilds the quote from the submitted *choices*, never from a
submitted total. A price in an email must not be editable by editing the page.

**R7 — Duplicate logic deliberately, not accidentally.**
`lib/quote.js` is loaded by both the browser and the function. That is the one
intentional duplication in the project, and it is safe because it is the *same
file*, not a copy.

**R8 — Namespace layout blocks.**
`.done-screen`, not `.done`. A generic class name will collide with a progress
bar at 2am and cost an hour.

---

## 4. Data rules — one source of truth

`data/program.js` is the database. It is a plain object literal, read by the
page, the quote engine, the emails, the checks and the share card.

```js
const fees = {
  basePerSession: 650,
  singleTerm: 5200,                                     // 8 sessions
  earlyBird: { percent: 15, price: 4420, save: 780, deadline: '2026-12-27' },
  twoTermCombo: { price: 9100, save: 1300, sessions: 16 },
  fullYear:     { price: 17000, save: 3800, sessions: 32 },
  sibling: { percent: 10 },
  legacy:  { percent: 20, twoTerms: 8320, fourTerms: 16640 },
  firstSessionTestDrive: 1000,
  …
};
```

### D1 — Store the derived value *and* its inputs
`earlyBird` stores both `percent` and `price`. The check asserts they agree.
Storing only the percentage means a rounding bug; storing only the price means
nobody can tell where it came from.

### D2 — Dates are ISO strings, formatted at render
`'2026-12-27'` in data, "Dec 27, 2026" on screen. Never store a formatted date.

### D3 — State is computed, never a flag
There is no `open: true` boolean to forget to flip. `lib/phase.js` derives each
term's phase from the calendar:

```
planned → open → late-window → late → closed → done
```

Every screen, both API endpoints and the check suite ask the same engine. A term
"opens" because `today >= publishedOn`, and closes because session 3 has begun —
not because someone edited a line on the right morning.

**Corollary:** one term is enrollable at a time, and the next is published the
day the current one closes. That handover is arithmetic, not an operation.

### D4 — Every deadline expires itself
The early bird runs `earlyBirdDays` from publication and dies on its own. The
7-day notice appears and disappears on its own. If a date has been advertised
publicly, pin it on the term (`earlyBirdUntil`) rather than letting a computed
window move a promise families already read.

### D7 — One rule, one constant
`lateWindowDays`, `closeAfterSession` and `earlyBirdDays` live in
`Phase.RULES`. Copy that needs "session " + N reads `RULES.closeAfterSession`.
Never repeat a window length in prose without reading it from there.

### D5 — Assets are named in data, not in markup
Each term carries `image`, `thumb`, `wide` and `focus`. The renderer reads them.
Swapping a photo is a data edit, not an HTML edit.

### D6 — The calendar is computed, not typed
Session dates derive from `start`, a `skip` list, and a count. `check.js`
asserts eight Saturdays land per term and none land on a skip date. Never
hand-write a date list.

---

## 5. UX doctrine

The user is on a phone, on mobile data, with low patience, deciding about their
child's Saturday. The doctrine is written for that person.

### The five rules
1. **One screen, one job.** If a screen needs two ledes, it is two screens.
2. **Every list row opens something.** A row that does nothing is a dead end.
3. **The money is always visible during the flow.** The total sits in a pinned
   bar from step 1, not step 4.
4. **Reference material collapses.** Policies, FAQs and session breakdowns go
   into `<details>`. They are findable, not mandatory.
5. **Recover without losing work.** A validation error scrolls to and focuses the
   first bad field and never clears the form.

### Show the price early
The single highest-value finding in `UX-REVIEW.md`: a parent deciding on budget
should not have to hunt. Fees are one tab away from *every* screen, the early
bird is in the first block, and the refund line sits under the price card.

### Name the human
"0956 5977 279 — Noelle Quitos" beats "contact us". A named person is the
difference between a call and a bounce.

### Give each name its own number
Noelle Quitos and Jofel Valencia are two registrars with two numbers, not two
names behind one switchboard. When a page says *"look for Noelle"* and gives a
number that only reaches Jofel, the parent is told "she is not here" and rings
off — the name did more harm than good. So a contact in `data/program.js` is
`{ name, role, phone, phoneDial }`, and every surface renders the number beside
the name, as its own `tel:` link.

Two shapes, one rule:

| Surface | Shape | Why |
|---|---|---|
| Home inquiry card | one card, two rows, each row its own link | Both numbers above the fold without doubling the card height |
| Help contact card, email hotline | one full-width row per registrar | Room to spare, and the tap target is unambiguous |

The main line stays in `school.phoneDisplay` for anything that needs a single
number — the footer, the `tel:` fallback, the meta description. It must be the
number of one of the registrars, never a stray third line. Under 360px the
*names* drop off the Home card; the numbers never truncate.

### Never offer a door that is shut
A closed term must not show an enroll button, and must not show a pool form
either — "leave your details for a class that already ran" is worse than saying
nothing. When a door closes, name the open one.

### The interface may disagree with itself only once
If the fee screen says ₱4,420, the email says ₱4,420, and the check asserts
₱4,420 — the user sees one number, ever.

---

## 6. The fold law

**Measured, not guessed.** The fold is `innerHeight` minus the fixed chrome. In
this app, at 390×844, the fold lands at **778px** and the inquiry card's bottom
edge at **736**, with the floating action button starting at 760.

| Device | Viewport | Fold | Inquiry bottom | Verdict |
|---|---|---|---|---|
| 390×844 | 844 | 778 | 736 | clears |
| 375×667 | 667 | 583 | 543 | clears |
| 360×640 | 640 | 574 | 558 | flush — no room to grow |
| 320×568 | 568 | — | below fold | Help carries it |

### The rules this produced
- **F1** — The primary action must be above the fold at 390×844 *and* 360×640.
- **F2** — The floating action button overlaps anything within ~40px of the fold.
  Give pinned footers bottom clearance equal to `67px + tabbar`.
- **F3** — The 360×640 case has **zero** slack. Any added height above the
  inquiry card re-clips it. Re-measure after every edit in that area.
- **F4** — At 320px the fold cannot hold it. That is accepted; the Help screen
  carries the contact card so nothing is unreachable.
- **F5** — Measure with `getBoundingClientRect()`, never `offsetTop` —
  `offsetParent` is null for `position: fixed`.

---

## 7. Forms and validation

### The wizard
Four steps — **student → plan → payment → parent & review** — with one pinned
ticket showing the live total throughout.

- Size the wizard to `100dvh − bar − tabs`, not to a hardcoded pixel height.
- Validate on submit of the step, not on every keystroke.
- On failure: add `.has-error` to the field wrapper, show the message *beside*
  the field, scroll to the first bad field, focus it.
- Never clear a form on error. On success, clear and reset the button label.

### Field rules

| Field | Rule |
|---|---|
| Student name | ≥ 2 characters |
| Parent phone | ≥ 7 digits after stripping non-digits |
| Parent email | RFC-ish — `x@y.z`, no spaces |
| Student email | **optional** — a 13-year-old may not have one |
| Consent | must be ticked; states no charge, a registrar calls, 50% refund |
| `website` | honeypot — any value means fake success |

### The pool form
For a term where `open` is false. Captures **student full name, parent contact
number, parent email** (required) and **student email** (optional), then emails
the school so a registrar can call when the term opens. Ends with a centred
escape hatch — *"Don't wait to get started — enroll in Term 1 first."*

The server **refuses a term that is already open**. The pool is for the future;
it must never become a second, weaker way into the current term.

### Validation lives in two places, on purpose
The browser validates for speed. The function validates again because the
browser can be bypassed. If the wording of an error changes, change both and
change the check.

---

## 8. Email rules

### Two emails, always
| Recipient | Contains |
|---|---|
| **School** | Every field the parent typed, the computed quote, and `tel:` / `mailto:` action buttons so one tap replies |
| **Family** | The reference number, the total, the payment schedule, and all eight session dates |

### Rules
- **E1** — The reference prefix is meaningful. `BCR-` for an enrollment,
  `BCP-` for the pool, `BCA-` for an absence. A registrar can tell them apart
  at a glance.
- **E1b** — **Separate "what you chose" from "what we computed".** One table is
  the record of the parent's decisions; the other is the arithmetic performed
  on them. Merged, a family can only trust the total; separated, they can check
  it. Echo every chosen field back so a typo is caught before the phone call.
- **E1c** — **An unset resource degrades to a sentence, never to a blank or a
  placeholder.** "Sent by your registrar before session 1" is honest and looks
  deliberate; an empty value or a fake URL looks broken.
- **E2** — `tel:` links carry the country code. `telHref()` normalises
  `0917 123 4567`, `+63917…`, `63917…` and `917…` to `+639171234567`. Stripping
  punctuation alone produces `tel:09171234567`, which fails from abroad and on
  dual-SIM phones.
- **E3** — Table-based HTML, inline styles, no external CSS. It must survive
  Gmail.
- **E4** — Both bodies have a plain-text twin.
- **E5** — `EMAIL_DRY_RUN=true` prints both to the terminal. Use it for every
  test; never send a real email from a sandbox.
- **E6** — If mail fails, the enrollment still succeeds. Show the reference and a
  pre-filled "send this yourself" mail link, and log the failure loudly.
- **E7** — Escape every user value in the HTML body. This is the second XSS site.
- **E8** — **Look at the email, don't just assert on it.** Four bugs in this
  project survived passing checks and died on the first render: escaped markup
  printed as raw tags, a discount that rounded away from its own plan card, a
  button whose modifier came too late in the stylesheet, and a `<select>` left
  as browser chrome. Keep `samples/` current (`node samples/build.js`) and read
  them before shipping a template change.
- **E9** — **A `<table>` cannot be a direct child of another `<table>`.** With no
  `<td>` between them it is invalid HTML and the browser hoists the inner table
  out of the 600px card — in this project that looked like "the design is
  inconsistent", a full-bleed block escaping the card. If a helper returns a
  whole `<table>` (here, `computedTable`), call it directly. Wrapping it in
  another table to "constrain" it does the opposite.
- **E11** — **Every message carries a plain-text part, and it is not an
  afterthought.** A body made entirely of inline-styled tables gives a filter
  nothing to score and a text-only client nothing to read. Greet the recipient
  by their given name, sign with the organisation, and say why they are
  receiving it. Never dress the message as something it is not — a fake
  "your order" subject line gets reported as phishing, which is worse than spam.
- **E12** — **Never send from a shared platform address.** `onboarding@resend.dev`
  belongs to Resend, not the school, and is used by every account on the
  platform. It was the fallback sender here and is exactly the kind of thing
  that turns a receipt into a spam filing.
- **E10** — **Paying is an ordered list, and step one is a phone call.** Never
  render the account number above the instruction to call the registrar, and
  never let the two drift: both come from `PROGRAM.payment`, so the page and the
  email cannot disagree. The last step is always "screenshot it and send it" —
  reply to the email, or mail it in from the site.

---

## 9. Visual system rules

Tokens live at the top of `assets/css/style.css`. Change six colours; keep the
structure.

```css
--berry:#990340  --berry-deep:#7a0233  --ember:#b3400a  --amber:#a46104
--teal:#0d7c8c   --green:#025e46      --green-deep:#01432f
--ink:#2b1622    --body:#3f3a38       --muted:#7b7270
--paper:#fffaf4  --cream:#fbf5ec      --line:#e9e0d4
--r-sm:12px --r:16px --r-lg:22px --r-xl:28px
--ease:cubic-bezier(.22,1,.36,1)      --maxw:460px
--bar:60px --tabs:66px
```

### Rules
- **V1** — Warm surfaces. `--paper` is `#fffaf4`, not white. That is what stops
  it feeling clinical; do not "clean it up".
- **V2** — One berry, used for money actions only. If everything is berry,
  nothing is.
- **V3** — Type: Archivo (display), Inter (UI), Fraunces (serif accents).
  Fallbacks are named in the token, so a font failure is invisible.
- **V4** — Inputs are ≥ 16px. Anything smaller auto-zooms iOS Safari and the
  app stays zoomed.
- **V5** — Motion is subtle and looping, and freezes under
  `prefers-reduced-motion`. The term-photo drift is a 22s scale to 1.055 — you
  should notice it only if you look.
- **V6** — Never hard-crop supplied artwork. The hero was matted to cream, not
  cropped, to keep the illustration whole.
- **V7** — Radius and shadow come from tokens. No ad-hoc `border-radius: 7px`.

---

## 10. Content rules

- **C1** — Never invent. A missing fact is a question, not a placeholder.
- **C2** — Prices, dates and names come from `data/program.js` and appear
  identically everywhere.
- **C3** — Name the person *and their number*: *"0956 5977 279 — Noelle
  Quitos"*. Never a name without the number that reaches that person, and never
  one number dressed up as "look for either of them".
- **C4** — State the refund promise wherever money is shown. The shipped rule:
  a withdrawal **before the 3rd session** is refunded at **50%**; the retained
  half covers operational cost already committed. Nothing after session 3.
- **C5** — Say what is *not* charged. "Nothing is charged here" is load-bearing:
  it is why a cautious parent finishes the form.
- **C6** — No dark patterns. No countdown that is not real, no scarcity that is
  not true. The early-bird deadline is a real date and it really expires.

---

## 11. Accessibility and performance budgets

### Budgets
| Metric | Budget | Measured |
|---|---|---|
| First load | < 500 KB | **469 KB** |
| Images | < 300 KB | 257 KB |
| Tap target | ≥ 44×44 px | all |
| Horizontal scroll at 320px | 0 | 0 |
| Console errors on a full click-through | 0 | 0 |

### Accessibility checklist
- [ ] Keyboard-operable end to end; `Tab` reaches every control
- [ ] `Esc` closes the overlay; focus returns to the opener
- [ ] `aria-selected` tracks the active tab
- [ ] Every input has a `<label>`, not a placeholder
- [ ] Errors are announced, not just coloured
- [ ] `prefers-reduced-motion` disables every animation
- [ ] 200% text zoom does not clip a tab label or cause horizontal scroll
- [ ] Works with JS off for all static content; the form needs JS, and says so
- [ ] Prints cleanly — A4 fee sheet, buttons and art removed

---

## 12. Security and privacy

### What the API does, every endpoint
| Guard | Value |
|---|---|
| Method | `POST` only; `OPTIONS` handled; `405` with `Allow` otherwise |
| Rate limit | 5 per minute per IP, in-memory |
| CORS | `ALLOWED_ORIGIN` when set, permissive when not |
| Honeypot | `website` field — filled means fake success |
| Body size | capped and parsed defensively |
| Output | escaped in HTML, plain in text |
| Cache | `no-store` on `/api/*` |

### Data handling
- **P1** — Nothing is stored. The function's only side effect is the email.
- **P2** — No card data, ever. No payment processor is integrated.
- **P3** — `.env` is gitignored; secrets live in Vercel env vars only.
- **P4** — Personal data of minors flows through one inbox
  (`horizonenrollments.csda@gmail.com`) and two emails. Keep it that way.
- **P5** — Consent is explicit, ticked, and states the refund rule and that no
  charge occurs. **This is not a privacy policy.** See [Known gaps](#22-known-gaps).

---

## 13. Image SOP

The heaviest, most bug-prone part of the project. Follow it exactly.

**Step 1 — Look at the source before cropping anything.**
Generate a preview and open it. Never crop blind; a portrait crop in a landscape
band decapitates the subject.

**Step 2 — Check EXIF orientation.**
`ImageOps.exif_transpose()` or the photo lands sideways. (One supplied photo was
orientation 8 and would have shipped rotated.)

**Step 3 — Produce three widths.**
| Name | Size | Use |
|---|---|---|
| `term-N.webp` | 480×640 | the term card |
| `term-N-320.webp` | 320×427 | the 58px home row |
| `term-N-wide.webp` | 960×592 | the pushed term band |

The wide asset is separate on purpose: the band is landscape and the card is
portrait. Pointing the band at the card asset crops the subject's head off.

**Step 4 — Set a per-image `focus` anchor.**
`'center 34%'` in data drives `object-position`. Every image needs one; the check
asserts it.

**Step 5 — Preserve alpha.**
Never `.convert('RGB')` before resizing a logo — it turns transparency into a
black box. Use `RGBA` + `getbbox()`, and verify the WebP `VP8X` alpha bit.

**Step 6 — Measure the weight.**
Re-run the weight check. The 12 term assets total 257 KB and must stay there.

**Step 7 — Never ship AI-generated artwork.**
Delivered artwork comes from the school. Generated imagery is not acceptable as
program art. If a placeholder is needed, use a typographic card built from the
logo and brand type.

---

## 14. SOP: add a new program site

A cold start on this template. Expect half a day to a first real screen.

1. **Collect the facts.** Program name, terms, dates, skip dates, session count,
   every price, every discount, the refund rule, the venue, the phone, the
   person who answers, the inbox, the Facebook page. Write them into a single
   list. Every gap is a question for the client, not a guess.
2. **Copy `:root`** from this project. Change the six brand colours. Keep the
   ink/surface/line structure.
3. **Build the shell empty** — app bar, viewport, two fake screens, tab bar.
   Verify on a real phone that only the middle scrolls and the tabs never move.
4. **Write `data/program.js`** with the real content, before any styling.
5. **Write the router** — `data-screen-go` delegation, `show()`, `aria-selected`,
   `replaceState` on boot, `popstate`, `hashchange`.
6. **Add the overlay** — `.stack`, one back chevron, its own scroll container,
   restorable from its hash.
7. **Fill each screen top-down** — `h1`, one-line lede, one primary block,
   secondary sections.
8. **Convert the form** into steps; pin the total bar from step 1.
9. **Collapse reference material** into `<details>`.
10. **Build the finale screen** — reference, copy button, what happens next,
    start another.
11. **Build the pool form** for any term not yet open.
12. **Write the emails** from the same data.
13. **Write `scripts/check.js`** and the section for each new invariant.
14. **Port the traps list** into the new `UI-UX-SPEC.md`. It is cheaper to read
    than to rediscover.
15. **Sweep** — 320 / 390 / 1280px, keyboard, reduced motion, no-JS, print,
    `scrollWidth - innerWidth === 0` on every screen.

---

## 15. SOP: daily work

```bash
npm install
cp .env.example .env          # set EMAIL_DRY_RUN=true
npm run dev                   # http://localhost:8000
```

**Before touching anything:**
1. `git fetch && git log --oneline -3` — confirm what is actually deployed.
2. `git status` — confirm a clean tree.
3. `npm run check` — confirm green before you start, so a later failure is yours.

**While working:**
- Edit `data/program.js` for content, `app.js` for behaviour, `style.css` for
  looks. Do not put prices in HTML.
- After any content edit: `npm run check`.
- After any layout edit: screenshot at 390×844 **and** 360×640 and look at both.

---

## 16. SOP: ship a change

The failure mode this project hit three times: the work was done, verified
locally, and **never opened as a PR**, so the user kept reporting the old bug.

1. `npm run check` → green.
2. Screenshot the affected screen at 390×844 and 360×640. Look at both.
3. Commit. **Never put backticks in a `-m` string** — the shell executes them and
   silently mangles the message. Write the message to a file, use `git commit -F`.
4. Push to the current branch only.
5. Open the PR with `gh pr create`.
6. `gh pr checks <n>` — wait for Vercel to pass. Sourcery `pending`/`UNSTABLE`
   is fine and does not block.
7. `gh pr merge <n> --squash`.
8. `git fetch && git reset --hard origin/main` and confirm the branch tip.
9. **Confirm `origin/main` contains your change** — `git show origin/main:<file>`.
   This is the step whose absence caused three rounds of "it's still broken".

---

## 17. SOP: change a price or date

1. Open `data/program.js`.
2. Change the value **and** any derived value that depends on it.
3. `npm run check`. Section 2 asserts published prices match their arithmetic;
   section 3 asserts every plan splits into whole pesos that sum to the total.
4. Open Fees, Enroll and a term screen. Confirm the same number everywhere.
5. Submit a test enrollment with `EMAIL_DRY_RUN=true` and read the two emails.

If the early-bird deadline moves, change `deadline` only. The promo expires
itself.

---

## 18. SOP: verify before claiming done

Never report a fix from the code alone. This project's entire trust problem came
from reporting a fix that was never deployed.

### The verification ladder
| Level | Proof |
|---|---|
| 1 | `npm run check` green |
| 2 | The file on disk contains the change |
| 3 | The page renders it — screenshot at 390×844 |
| 4 | It survives 360×640 and 1280px — screenshot both |
| 5 | Zero console errors on a full click-through |
| 6 | `git show origin/main:<file>` contains it |
| 7 | The PR is merged and the deploy check passed |

**Claiming done requires level 6.** Level 3 is "it works on my machine", which is
the phrase that lost this project three rounds.

### Two traps that look like bugs but are not
- **A screenshot of a stale build.** Cache-bust, hard reload, or check
  `git log -1` before diagnosing.
- **Selectors matching hidden duplicates.** `[data-term="1"]` exists inside
  `[hidden]`. Always scope to `#termGrid` or `.screen:not([hidden])`.

---

## 19. The check suite

`npm run check` — 219 assertions in 20 sections. It is the project's immune system.
Add a section for every new invariant, and never weaken an assertion to make it
pass.

| § | Asserts |
|---|---|
| 1 | The calendar — 8 Saturdays per term, none on a skip date |
| 2 | Published prices match their arithmetic |
| 3 | Every plan splits into whole pesos that add up |
| 4 | The emails are built from the same numbers |
| 5 | Refund rule, phone, registrar name and inbox agree everywhere — and each registrar's number is their own and dials itself |
| 6 | The logo keeps its alpha channel |
| 7 | Term artwork exists at every size, and every term has a `focus` |
| 8 | The pool email carries every field and a `+63` dial link |
| 9 | The early-bird clock switches itself off after the deadline |
| 10 | The enrollment clock — the 7-day window is exactly 7 days, session 3 closes the term, the next term is published on the day the previous closes, the early bird lasts 15 days, and no closed term is enrollable or poolable |
| 11 | Every element carrying `hidden` that also gets a `display` from a class rule has a matching `[hidden]` guard |
| 12 | The confirmation carries what was selected and what was computed, agrees with the quote to the peso and the percentage, degrades every blank resource, the absence slip only accepts a real class Saturday, and the slip is refused without a well-formed enrollment reference because it is for enrolled families |
| 13 | No term kicker is wrapped in parentheses twice |
| 14 | The published email samples in `samples/` still match the live templates |
| 15 | Money reaches the right account: the bank details appear in the confirmation and the page, identically; the call to the registrar precedes every payment step; the Discord invite is reached through `/go/discord`, never pasted raw; and no emailed table nests directly inside another |
| 16 | Rebuilding `samples/` twice produces identical bytes — sample references are pinned, so a diff always means a real drift |
| 17 | A reply to the confirmation reaches the school — the `Reply-To` of each email, so the "reply with your screenshot" instruction cannot point at a dead address |
| 18 | Deliverability: every email carries a real text/plain part, the sender is never a shared `resend.dev` address, `List-Unsubscribe` points at a real inbox and is absent where it would be false, a role address is never greeted as a person, and a missing credential is reported rather than silent |
| 19 | The envelope a transport receives — the `cc` an `ADMIN_EMAILS` watcher depends on — and that the browser's `emailSent` follows the **parent's** copy, not the school's |
| 20 | The confirmation screen names Spam and Promotions, says to mark it Not spam, sits above the reference, starts hidden and is shown only when a confirmation was actually sent |

**Write the check when you write the feature.** A rule that is only in a doc
will be broken; a rule in `check.js` cannot be.

---

## 20. Traps

Everything below cost real time on this project. `UI-UX-SPEC.md` §12 has the
full annotated list; these are the ones that recur.

### CSS
- Flex/grid children default to `min-width: auto` and refuse to shrink. A button
  with `white-space: nowrap` in a flex row eats the whole row. Fix with
  `min-width: 0` on the child and `flex: 0 0 auto; width: max-content` on the
  button.
- `[hidden]` loses to `display: flex`. The browser default is overridden by any
  `display` rule, so **restate it per component** — `.screen[hidden]`,
  `.stack[hidden]`, `.notice[hidden]`. A bare `[hidden]` rule is not enough.
  **This bit twice.** The second time, a notice bar that only belongs on screen
  for 7 days a year was visible all year, empty, on the live site — the first
  thing the client noticed. `check.js` §11 now scans `index.html` for every
  element carrying `hidden`, finds the class rules that set `display` on it, and
  fails if any lacks a guard. Write that check the moment you write the element.
- `height: 100%` needs a chain of real heights. Use `100dvh` and put
  `min-height: 0` on every flex ancestor of a scrolling pane.
- A generic class (`.done`) collides with a progress bar. Namespace blocks.
- **Media-query order matters.** Short-phone blocks must come after
  `@media (max-width: 359px)` and be scoped `and (max-width: 699px)`.
- `offsetParent` is null for `position: fixed`. Use `getBoundingClientRect()`.

### JS
- The term-card markup is in template strings in `app.js`, not `index.html`.
  A scripted replacement once duplicated a list entry — diff list literals after
  editing.
- Selectors hit hidden duplicates. Scope them.
- `p.tap()` does not exist. Use `p.touchscreen.tap(x,y)` and
  `scrollIntoView({block:'center'})` first.

### Images
- `.convert('RGB')` before resize destroys alpha → a black box behind the logo.
  Use `RGBA` + `getbbox()`, and verify the WebP `VP8X` alpha bit.
- A portrait crop in a landscape band beheads the subject. That is why the
  separate `-wide` asset exists.
- EXIF orientation 8 will ship a photo sideways. Transpose first.

### Tooling
- **Never write backticks in a shell `git commit -m`.** They execute. The word
  vanishes from the message and you will not notice.
- Headless Chromium will not render classic scrollbars — verify scrollbar work
  with computed styles, not screenshots.
- `@sparticuz/chromium` needs `.default || module` and
  `LD_LIBRARY_PATH=/tmp/chromelibs/lib`; the first launch after a fresh shell
  usually fails — retry once.
- No `apt-get`, no `cwebp`. Use `pip`-installed PIL.
- Google Fonts / `ERR_CONNECTION_CLOSED` noise in the sandbox is not a bug.
- `*.vercel.app` does not resolve from the sandbox. Use `gh pr checks`.

### Git — the destructive ones
- **`git filter-branch --prune-empty` deletes commits whose only change was the
  file you filtered out.** On this repo that reduced `main` to a single commit
  containing one file, and it was force-pushed before anyone noticed. To purge
  files from history, use `git-filter-repo --strip-blobs-with-ids` (blob SHAs,
  not paths) and **never** `--prune-empty`.
- **Strip by blob, not by path,** when a path was reused. `term-1.webp` held AI
  art in one era and a real photo in another; a path filter deletes both.
- `git filter-branch` leaves `refs/original/`; `git-filter-repo` removes the
  remote. Check both before pushing, and re-add the remote explicitly.
- **A rewrite leaves dangling PR refs.** `refs/pull/*` still point at the old
  commits, so merged PR pages show unavailable diffs. This is expected and
  unavoidable; say so rather than letting it look like corruption.
- **Verify a rewrite with a fresh clone**, not the local repo: old clones and
  forks keep the objects regardless of what you do.
- Always `git bundle create` a backup before any history operation.

---

## 21. Definition of done

A screen is done when **all** of these are true.

- [ ] One screen visible at a time; nothing requires a second scroll to understand
- [ ] Every list row opens something
- [ ] A link can point at it (`#fees`, `#term-2`) and Back behaves natively
- [ ] No horizontal scroll at 320px
- [ ] The total is visible during the whole flow
- [ ] Keyboard-reachable, `Esc` works, focus returns
- [ ] Reduced motion honoured
- [ ] Zero console errors on a full click-through
- [ ] `npm run check` green
- [ ] Screenshotted at 390×844 **and** 360×640 and looked at
- [ ] On `main`, with the deploy check passed

A round of work is done when the PR is merged, not when the code is written.

---

## 22. Known gaps

Be honest about these. A template that pretends to be complete is worse than one
that names its holes.

| Gap | Impact | Suggested fix |
|---|---|---|
| **No privacy notice** | Parent and minor data flows to one inbox and two emails with no published policy. The consent checkbox states the refund rule but does not say what is collected, why, or for how long. | Add a short privacy `<details>` on Help: what is collected, that nothing is stored server-side, who reads it, and a retention period. |
| **No data-retention policy** | Emails accumulate in the inbox indefinitely. | Document a delete-after-N-months rule in `EMAIL-SETUP.md`. |
| **Logo tap does not fire both Facebook and Messenger** | Requested twice; one tap currently opens the page and a separate button opens Messenger. | Popup blockers fight this. Either accept two buttons, or land on the page and deep-link Messenger from there. |
| **Rate limiting is per-instance and in-memory** | Serverless cold starts reset the counter; it is a speed bump, not a wall. | Add a real limiter (Upstash/Vercel KV) if abuse appears. |
| **Commit messages mangled by backticks** | Two messages were damaged before the cause was found. | Now a documented rule; a commit-msg hook would enforce it. |
| **PR refs dangle after a history rewrite** | Old PR pages show unavailable diffs. | Unavoidable. Do not rewrite history unless files must truly be destroyed. |
| **The pool form has no confirmation email** | The family gets an on-screen reference but no record in their inbox. | Send `studentConfirmation`-style mail to the parent email too. |
| **No analytics** | Nobody knows which screen loses parents. | Add privacy-respecting pageview counts on the five hashes. |

---

## The short version

> Build it as an app, not a page. Put every number in one file. Make the check
> suite the guard rail. Measure the fold instead of guessing it. Name the human
> who answers. Never claim a fix is done until it is on `main`.

That is the template.

---

*Extracted from the CSDA · Creative Digital Arts Program — Bookreative Edition
app. `index.html`, `assets/css/style.css`, `assets/js/app.js`,
`data/program.js` and `scripts/check.js` are the working reference; this
document is the portable version.*
