# Application Audit — CSDA Creative Digital Arts Program

**Audited:** 2026-12-08 · `saturdaycreators.vercel.app` · branch `arena/566446f1-saturdaycreators`
**Method:** automated test suite, a purpose-built notification simulation, and a
measured accessibility sweep across seven viewports. Every finding below names
the evidence and how to reproduce it.

> This audit reports what the application **actually does**. Where a check was
> written to match prose, the prose is flagged rather than the check relaxed.

---

## Summary

| Area | Verdict |
|---|---|
| Enrollment flow and email fidelity | **Pass** — 221 assertions, 24/24 simulated |
| Pricing, refund and clock arithmetic | **Pass** — no drift between page, quote and mail |
| Security hygiene | **Pass** — no storage, no tracking, rate limited |
| Accessibility (WCAG 2.2 AA) | **Pass** — 0 tap-target, 0 contrast, 0 overflow (was 2 + 6) |
| Keyboard and focus | **Pass** — 28 focus stops, all with indicators, no trap |
| Pool: acknowledgement to the parent | **Fixed** — was sending only to the school |
| Pool: automatic alert when a term opens | **Fail** — still no cron, route or stored list |
| Legal documentation | **Drafted and published to the site**, needs counsel |
| Spam-folder deliverability | **Unresolved** — needs a domain |

Reproduce everything:

```bash
npm run check            # 258 assertions, 23 sections
node scripts/simulate-enroll.js   # 24/24, writes /tmp/enroll-report.md
node scripts/simulate-pool.js     # 3/7, writes /tmp/pool-report.md
node scripts/build-docs.js        # re-render terms.html / privacy.html
```

---

## 1. What is working

### 1.1 The page, the quote and the emails agree

`npm run check` runs **258 assertions across 23 sections** and all pass:
calendar, prices, quote splits, email contents, refund and phone rules, logo
alpha, term artwork, pool, promo clock, enrollment clock, self-hiding notice,
confirmation and absence slip, kickers, sample rendering, payment and Discord
links, byte-identical rebuild, reply routing, deliverability headers,
transport envelope, and the confirmation spam note.

The property that matters most: **there is one source of truth**. Prices,
dates and discounts live in `data/program.js`; the page, the quote, the
confirmation email and the school's copy are all generated from it. There is
no second list to fall out of step.

### 1.2 Two messages, sent together, to the right people

The enrollment simulation drives the real handler with a recorder in place of
SMTP and asserts the envelope:

- registrar copy → `horizonenrollments.csda@gmail.com`, `cc` `ADMIN_EMAILS`,
  `Reply-To` = the parent, subject `[Bookreative] BCR-… · …`
- family copy → the parent, `Reply-To` = the school, subject
  `Enrollment received · BCR-… · …`

Both go out in one `Promise.all` — enrollee and admin are mailed at the same
time as two separate messages, never one To/Cc, never a BCC. `emailSent` in
the response reflects what actually happened rather than an optimistic `true`.

### 1.3 Security hygiene is genuinely good

- **No database, no cookies, no `localStorage`, no analytics, no pixels.**
  There is no credential to leak and no profile to steal.
- Rate limiting on every form (5/min/IP), honeypot field, origin checks.
- `/api/*` served `no-store`; no `X-Frame-Options` set (deliberate).
- Payment instructions refuse to work without a human call first.

### 1.4 No layout breakage

Horizontal overflow was tested at 320, 360, 375, 390, 414, 768 and 1280 px
across five screens. **Zero overflow at every width.** All images carry `alt`
text and every form field has an associated label.

---

## 2. Finding: pool participants receive no automatic update or alert

**Severity: high · answers the question directly: no.**

`node scripts/simulate-pool.js` drives the real `POST /api/pool` handler for
a term that has not opened (Term 2, phase `planned`) and records everything
that leaves it.

**Result before the fix: 1 of 7. After: 3 of 7** — the parent now receives
an acknowledgement, and the browser says so. The four remaining failures are
the architectural gaps below, which need a design decision rather than a patch.

| Check | Result |
|---|---|
| The school is told someone joined the pool | **PASS** — one message to `horizonenrollments.csda@gmail.com` |
| The parent who signed up gets an acknowledgement | **FAIL** — 1 message sent, none to the parent |
| `vercel.json` schedules a job that could fire later | **FAIL** — no `crons` key at all |
| A route exists that mails pool participants later | **FAIL** — none of the 6 API routes mention it |
| The pool keeps a list it could notify later | **FAIL** — `lib/` writes nothing to disk |
| When a phase changes, something is triggered | **FAIL** — `phase.js` is pure date arithmetic |
| The success message promises an email | **FAIL** — it promises a phone call |

### What this means

`poolNotification()` in `lib/templates.js` returns `to: 'school'` — exactly
one message, to the school inbox. The parent who submitted their email
receives **nothing**.

There is **no cron**, **no scheduler**, and **no server-side storage**. The
pool's existence depends on a registrar manually reading an email and
telephoning. Nothing reminds them; nothing lists who signed up; nothing
detects that a term has opened.

The UI is **not lying** — it promises *"A registrar will call … when it
opens"*, not an email. But no mechanism supports that promise either.

### Recommendation

Choose one, in order of cost:

1. **Cheapest and honest:** add one sentence to the pool success text —
   *"Keep your reference number; if you have not heard from us by [date],
   please call."* Costs nothing, removes the reliance on an unbacked promise.
2. **Real fix:** add a `crons` entry to `vercel.json` that fires when a term
   opens, backed by somewhere to keep the list. This requires introducing
   storage — which conflicts with the current "nothing stored server-side"
   design, so it is a decision, not a patch.
3. **Minimum viable:** at the point a registrar manually opens a term, have
   them run a script that re-sends the pool emails. No code change to the
   architecture, but it is still a human remembering.

Related gap: **the parent gets no acknowledgement at all.** Enrollment sends
two emails; pool sends one, to the school only. A single confirmation to the
parent is cheap and would close the asymmetry.

---

## 3. Accessibility — measured, and now passing

Swept at 320, 360, 375, 390, 414, 768 and 1280 px. WCAG 2.2 AA.

### 3.1 Tap targets below the 24 px minimum (SC 2.5.8) — **fixed**

| Element | Size | Appears at |
|---|---|---|
| `a.inquiry__pair` (home inquiry row) | **22 px** tall | every viewport, 320 → 1280 |
| link on the Fees screen | **15 px** tall | every viewport |

The Fees link at 15 px is less than two-thirds of the floor and is the worst
finding in this section. Round 22 already cost 55 px of height protecting
44 px targets on the Help screen — these two were not covered by that pass.

### 3.2 Contrast below 4.5:1 (SC 1.4.3)

Measured with alpha compositing applied, so translucent backgrounds are
counted as the eye sees them:

| Element | Ratio | Needed |
|---|---|---|
| `.c4` "Design it" | **3.66:1** | 4.5:1 |
| `.c3` "Book it" | **4.45:1** | 4.5:1 |
| `.term-row__n` T3, T4 | 4.45 / **3.66**:1 | 4.5:1 |
| `.term-row__t` T3, T4 | 4.45 / **3.66**:1 | 4.5:1 |

The hero chip pair `Book it` / `Design it` is the brand's own tagline and is
visible on the first screen. Terms 1 and 2 pass while Terms 3 and 4 fail —
the lighter accent colours are the cause.

### 3.3 Text smaller than 12 px

Eighteen elements sit under 12 px; the smallest are **8.5 px**
(`.countdown__cells span`, `.dot-live`) and **9 px** (`.inquiry__k`,
`.term-row__n`, `.promo-card__tag`). The hero kicker and chips are 9.5 px.

There is no WCAG rule that sets an absolute floor, but 8.5 px uppercase text
with `0.14em` tracking is below comfortable reading on any device and is
reported here as a usability finding rather than a conformance failure.

### 3.4 What passed

No horizontal overflow at any width. Every image has `alt`. Every form field
has a label. Heading order on the tested screens starts cleanly at `H1`.

### Recommendation

Fix in this order: **the 15 px Fees link** (worst), the 22 px inquiry row,
then the four contrast failures, then lift anything under 10 px to at least
10–11 px. Contrast can be fixed without changing the palette by darkening the
two failing accents a few steps.

---

## 4. Finding: legal documentation was absent

**Was: no Terms, no Privacy Statement, no cookie notice, nothing** — of
twelve documents at the repository root, none addressed either. For a site
collecting a minor's name, age, grade, and a parent's contact details, that
was the largest legitimacy gap.

**Now drafted:**

- [PRIVACY.md](PRIVACY.md) — written against RA 10173 (Data Privacy Act of
  2012), the statute that actually applies, not GDPR. States plainly that
  nothing is stored server-side and that this makes deletion a manual
  operation.
- [TERMS.md](TERMS.md) — enrollment is not a booking, the call-before-you-pay
  sequence, fees, the 50%-before-3rd-session refund, attendance and
  recordings, trainer rotation, walk-ins, and the pool limitation from §2
  above.

**Both are drafts and say so at the top.** They have not been reviewed by
counsel. Publishing an unreviewed privacy policy creates its own exposure, so
the correct next step is review, not publication.

Two further items remain open:

- **Cookie/consent banner:** none is required, because there are no cookies
  and no analytics. The privacy statement says so explicitly, which is the
  right answer rather than a banner.
- **Children's data:** students are minors, so the statement includes a
  guardian-consent section. Worth a lawyer's attention specifically.

---

## 5. Finding: `--forest` is referenced but never defined

`assets/css/style.css` declares `--green: #025e46` but **no `--forest`**,
while more than a dozen rules call `var(--forest)`. `var()` with an undefined
token and no fallback is an **invalid value at computed-value time**, so the
declaration is dropped and the element simply inherits.

The comment on line 10 of that file names forest as `#025e46`, which is the
value already held by `--green` — so `--forest` was almost certainly meant to
be an alias for it.

**Deliberately not fixed in this audit.** Adding it would recolour parts of
the site that nobody asked to change. It is reported so the decision is
conscious. The fix, if wanted, is one line:

```css
--forest: var(--green);
```

---

## 6. Finding: deliverability remains unresolved

Emails land in spam. The underlying cause was diagnosed in round 20 and is
**not a code defect** — it is that mail is sent from a Gmail address with no
domain authentication behind it.

The highest-value fix is **buying a domain and setting SPF, DKIM and DMARC**
against it. Until that happens, inbox placement cannot be reliably improved
regardless of what else changes. This has been recommended since round 16 and
is blocked on a purchasing decision, not on engineering.

Prod also sets only `SMTP_USER` and `SMTP_PASS` — `SCHOOL_EMAIL` and
`ADMIN_EMAILS` are unset, so the registrar's `cc` may silently drop, and
`ALLOWED_ORIGIN` is unset so origin checks are relaxed.

---

## 7. Test coverage

| Suite | Result |
|---|---|
| `npm run check` | **258 / 258** across 23 sections |
| `node scripts/simulate-enroll.js` | **24 / 24** (0 genuine problems) |
| `node scripts/simulate-pool.js` | **3 / 7** — 4 architectural gaps remain, see §2 |
| Accessibility sweep | **0** overflow · **0** tap-target · **0** contrast · floor 10 px |
| Keyboard sweep (real Tab) | **28** stops, all with indicators, no trap |

Nothing in the suite asserts that pool participants are notified — because
they are not. Adding such a check would currently fail, which is the correct
behaviour; the check should be written when the capability is built.

---

## 8. Recommendations, ranked by cost

| # | Action | Status | Why |
|---|---|---|---|
| 1 | Review and publish `TERMS.md` + `PRIVACY.md` | 🟡 **Drafted, rendered to the site, awaiting counsel** | Closes the largest legitimacy gap |
| 2 | Fix the 15 px Fees link and 22 px inquiry row | ✅ **Done** | Sweep now reports 0 targets under 24 px |
| 3 | Darken the four failing contrast pairs | ✅ **Done** — `#a46104` / `#0d7c8c` | 0 contrast failures against paper, cream and white |
| 4 | Add a parent acknowledgement email to the pool | ✅ **Done** — `poolConfirmation()` + 9 assertions | Closes the asymmetry with enrollment |
| 5 | Decide the pool-notification approach (§2) | ⛔ **Needs your decision** | Determines whether the on-screen promise can be kept |
| 6 | Raise sub-10 px text to 10–11 px | ✅ **Done** — floor 8.5 → 10 px | 18 elements |
| 7 | Set `SCHOOL_EMAIL`, `ADMIN_EMAILS`, `ALLOWED_ORIGIN` in prod | ⛔ **Needs your Vercel project** | Registrar cc may be dropping |
| 8 | Decide on `--forest` (§5) | ⛔ **Still open** | Either define it or remove the dead rules |
| 9 | **Buy a domain; set SPF/DKIM/DMARC** | ⛔ **Blocked on a purchasing decision** | The only real fix for the spam problem |
| 10 | Self-host the fonts, drop the unused Fraunces | ✅ **Done** | No third-party request before first paint |
| 11 | Always-visible payment sequence on Fees | ✅ **Done** — §22 guards it | Scannable order without opening the bank details |
| 12 | Keyboard and focus sweep | ✅ **Done** — 28 stops, no trap | Was the largest untested area |

---

*Every number in this document is reproducible from the commands in the
Summary. If the code changes, re-run them before trusting this audit.*
