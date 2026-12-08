# What changed

Applied from [UX-REVIEW.md](UX-REVIEW.md), plus the school's own policy and
contact details. Every number below was measured before and after on the running
app, not estimated.

---

## Before / after

| | Before | After |
|---|---|---|
| Primary button visible on 375×667 | ❌ 85px below the fold | ✅ visible (435px) |
| Primary button visible on 360×640 | ❌ 102px below | ✅ visible (449px) |
| Primary button visible on 320×568 | ❌ 139px below | ✅ visible (379px) |
| Price above the fold on Home | ❌ first `₱` at y=1155 | ✅ first cell of the facts strip |
| Venue anywhere in the app UI | ❌ one grey footnote, ~1200px down | ✅ "Baguio · Holy Ghost" in the fold |
| "No payment here" on Home | ❌ absent | ✅ under the button |
| Refund policy | ❌ none | ✅ 50% before the 3rd session, on 8 surfaces |
| Phone number | ❌ `phone: ''` | ✅ tap-to-call, named registrars |
| "See the fees" on a term | ❌ landed on Terms | ✅ lands on Fees |
| Inquiries above the fold | ❌ none | ✅ number + both names under the CTA |
| Email link | plain `mailto:` | ✅ prefilled subject + body |
| Messenger | inside the Facebook page | ✅ own button, `m.me` |
| Logo → Facebook | not a link | ✅ 44px target + outbound arrow |
| FAQ refund entry | absent | ✅ first question in the list |
| Test Drive reachable | ❌ inside a collapsed accordion | ✅ own card under the price |
| Page weight (first load) | 823 KB | **~480 KB** (hero 131→49 KB) |
| Tab label size | 9.5px | 10.5px |
| Bracket radio height | 26px | 48px |
| Sibling stepper target | 32×32 | 44×44 |
| Shared link in an open tab | ❌ did nothing | ✅ routes |
| Printed page | no logo, no contact | branded header + reachable contacts |

Measured fold heights: 390×844 → 778px, 375×667 → 601px, 360×640 → 574px,
320×568 → 502px. Horizontal overflow is 0 at every size, 320→1280.

---

## 1. The fold

Two height-scoped rules crop the artwork rather than shrinking the page, so the
button and the assurance line under it land above the fold on every phone:

```css
@media (max-height: 700px) and (max-width: 699px) { .hero__art { height: 132px; } }
@media (max-height: 600px) and (max-width: 699px) { .hero__art { height: 88px;  } }
```

The artwork is still the hero — it is cropped to shape with
`object-position: center 22%` so the girl and the book survive, not the sky. The
countdown moved below the button: it is a mood, not an answer.

**Trap found while doing this:** the existing
`@media (max-width: 359px) { .hero__title { font-size: 23px } }` came *later* in
the stylesheet and silently overrode the short-phone rule. Both new blocks had to
move to the end of the file. See trap #14 in [UI-UX-SPEC.md](UI-UX-SPEC.md).

## 2. The facts strip

Four cells under the hero answer the four questions an impatient visitor has, in
this order: **how much, when, where, who**.

> **₱4,420** per term · 8 sessions · **Sat · 9–12nn** · **Baguio · Holy Ghost** ·
> **Grades 4–10**

Rendered from `PROGRAM.atAGlance` at boot, so when the early-bird window closes
the price switches itself to ₱5,200 without anyone editing the HTML.

This replaced a stat grid that spent four valuable cells on 8, Sat, 8–15 and
G4–10 — three of which the four chips above already imply.

## 3. The refund policy

New in `data/program.js`, one object, so the rule is stated identically in six
places:

```js
const refund = {
  lastCoveredSession: 2,   // sessions 1 and 2 — "before the 3rd session"
  refundPercent: 50,       // half the tuition comes back
  headline: '50% refund before the 3rd session',
  …
};
```

**The rule:** refunds are only allowed **before the 3rd session**, and **50% of
the tuition paid** is returned. The other half is retained to cover the
operational costs already committed for the term, which do not fall when a few
seats empty. Any promotional discount is waived and tuition is recomputed at the
₱650 per-session base rate before the 50% is applied — the same base-rate rule
the printed terms used. On or after the 3rd session, no refund is due. The
₱1,000 Test Drive follows the same rule, less the non-refundable ₱350
administrative slot fee.

Where it appears: under the Home button · inside the Fees price card · a
standalone card at the foot of Fees · the "Enrollment terms" accordion · **the
first entry in the FAQ** · the family's confirmation email · the no-JS page ·
print.

**Two contradictions were removed.** The printed terms previously carried a
*Dropout & Withdrawal Policy* asking a non-refundable 50% (₱2,600) *in addition
to* a refund, and an earlier draft of this document promised a full refund of
unattended sessions. Neither survives. `npm run check` now fails if a clause
promises more than the 50% policy, or if a second withdrawal rule appears.

## 4. The phone and the people

Two registrars, two numbers:

| Registrar | Number | Dials as |
|---|---|---|
| Noelle Quitos | 0956 5977 279 | `+639565977279` |
| Jofel Valencia | 0925 787 4791 | `+639257874791` |

They were briefly published as one number with two names against it. That
reads well on a business card and fails on the phone: a parent who asks for
Noelle on Jofel's line hears "she is not here" and rings off, having done
exactly what the page told them to. A contact is now
`{ name, role, phone, phoneDial }` in `data/program.js`, and every surface
renders the number beside the name as its own `tel:` link.

- Home inquiry card: one card, two rows. Each number is its own tap target, so
  the card does not double in height and both fit above the fold.
- Help screen: one full-width tap-to-call button per registrar, name
  underneath.
- Family email and the plain-text twin: `0956 5977 279 · Noelle Quitos`.
- Print header, the two `/go/` 404 pages and the refund clause: both numbers,
  each labelled with whose it is.
- `npm run check` proves each registrar's display string and their `tel:` URI
  carry the same digits under the PH leading-zero rule, that the two numbers
  differ, and that the main line is one of the registrars rather than a third
  stray number.

Under 360px the Home card drops the *names* and keeps both numbers intact —
measured: 122px of text in 122px of space at 320, 360 and 390.

## 5. The logo goes to Facebook

The app-bar logo is now an `<a>` to
`https://www.facebook.com/CordilleraSchoolofDigitalArts`, `target="_blank"` with
`rel="noopener noreferrer"`, a 44×44 hit area and a visible focus ring. The
address lives in `PROGRAM.school.facebook`.

Messenger needed no separate integration: the page's own **Send message** button
is the entry point, and the page opens in the Facebook app on a phone, which puts
a parent already in Messenger back inside it. Adding an `m.me` dependency would
have meant shipping a URL we could not verify.

## 6. Inquiries, email and Messenger

**A clear link to a person.** A card sits directly under the primary button on
Home and heads the contact panel on Help:

> For inquiries, call
> **0956 5977 279** Noelle Quitos
> **0925 787 4791** Jofel Valencia

Each number is its own tap target, so the right person answers. Measured: the card's bottom edge is at y=736 against
a 778px fold on a 390×844 phone — **above the fold, no scroll**. On 360×640 and
320×568 it falls just below, because the reassurance line and the storey of
facts above it take priority; the tab bar still carries Help from every screen.

**The email launches a draft**, not an empty compose window — `mailto:` carries a
subject and a prompted body:

```
Subject: Inquiry · Creative Digital Arts Program
Body:    Hello CSDA, I'd like to ask about [topic].
         Student's grade:
         Mobile:
```

**Messenger is its own button** on the Help card, pointing at
`https://m.me/CordilleraSchoolofDigitalArts` — Meta's short link, which hands
off to the Messenger app when it is installed. The logo also opens the page
directly; one tap cannot fire two tabs without the second being popup-blocked,
so Messenger gets a real button instead of a silent second window.

**The logo now looks like a link** — a small outbound arrow beside the mark,
and a 44px hit area around it. Nothing about a logo normally says "tap me", so
the affordance is explicit.

## 7. "See the fees" went to the wrong screen

It landed on **Terms**, not Fees. The cause was a race, not a wrong label:

```js
closeStack();      // queues history.back()
go('fees');        // shows Fees
// …then the queued popstate fires and re-shows 'terms'
```

A new `goFromStack(screen)` closes the overlay, shows the destination with
`show(screen, true)` (so `show` does not write its own entry), and then
**replaces** the term's history entry with the destination — nothing is left in
flight to land afterwards. Verified: "See the fees" → Fees, "Reserve a seat" →
Enroll, and the Back chain still walks Terms → Home → out.

## 8. Test Drive, surfaced

The ₱1,000 trial existed but was buried in a collapsed accordion. It now has its
own dashed card immediately under the price, and tapping it opens the wizard with
the Test Drive switch **already on** — the choice is remembered, not asked twice.

The "Walk-in & trial" accordion was retitled "Walk-in & friend" and no longer
repeats the trial.

## 9. Sibling arithmetic

Adding a second child doubled the pinned total from ₱4,420 to ₱9,100 with no
explanation. The total bar now shows the sum:

> ₱4,420 for the first child + ₱4,680 × 1 sibling · one promo per student

`npm run check` proves the sibling rate is 10% off the second child.

## 10. Weight

| asset | before | after |
|---|---|---|
| hero (`srcset` 800w / 1400w) | 131 KB | **49 KB** on a phone |
| term thumb (58px slot, `srcset` 320w) | 127 KB | **25 KB** |
| logo (74px slot, 260w) | 53 KB | **4 KB** |

Served through `srcset` + `sizes`, so a desktop still gets the sharp originals.
First load went from **823 KB to ~480 KB**.

## 11. Accessibility

- Tab labels 9.5px → **10.5px**.
- Class-bracket labels 173×26 → **48px tall**.
- Sibling stepper 32×32 → **44×44**.
- Share button in the pushed term bar, 40px tall.
- Contrast unchanged and still passing AA (lowest 4.51:1).

## 12. Share and print

- **Share** in the pushed term's app bar: `navigator.share` first, clipboard
  fallback, link read aloud as a last resort.
- **`hashchange` routing** so a shared link pasted into an open tab actually
  lands. This was a pre-existing gap that the share button would have exposed.
- **Print** now emits a branded header (school, program, phone, names, email,
  address), keeps the contact card legible on white, and prints the fee and
  countdown panels as bordered boxes rather than dark green washes.

---

## Why the fixes were invisible

Worth writing down: after the first pass the reviewer reported that the logo
still did not open Facebook and the inquiries link was still missing — while
both verified green locally. The cause was not the code. Everything from the
first pass lived on a **branch with no pull request**, so `main` — and therefore
the deployed site and the preview the reviewer was looking at — still ran the
previous build. Three rounds of fixes were invisible for the same reason.

A change that is not merged is not shipped. Merge before asking anyone to look.

## The emails are now readable without sending one

`samples/` holds every message the site can send, rendered with a fictional
family: the enrollment confirmation, the registrar's copy, the pool sign-up and
both absence copies. `node samples/build.js` regenerates them; `check.js` §14
fails when a sample drifts from the template.

Reading them turned up three things the assertions had missed:

- **`((Create It!))`** — the term kicker already carries its own parentheses in
  `data/program.js`, and the email wrapped it again. Now `kickerOf()` tolerates
  both shapes.
- **The registrar's notes box had no label**, so a line of parent notes sat in
  a coloured box with nothing saying what it was.
- **`13%` against a `12.5%` plan** — fixed in the same pass as the confirmation.

**They rebuild byte-identically.** Each sample used to get a freshly generated
`BCP-`/`BCA-` reference, so running `node samples/build.js` changed the files
even when no template had. A diff is only useful if it means something, so
`poolNotification` and `absenceSlip` now accept a pinned code
(`entry.reference`, `entry.referenceCode`) that only the sample builder passes.
`check.js` §16 rebuilds them and compares checksums.

## The confirmation email became a working document

The family's copy was a receipt: a reference number, a total and the eight
Saturdays. It is now the thing a parent actually needs on the day classes
start, and it is built so that every figure can be checked.

**Two tables, deliberately separate.**

- **What you selected** — the record of the parent's own decisions, echoed
  back so a typo in a phone number is caught before the registrar calls.
- **What we computed** — the arithmetic the server performed on those
  decisions: list price, discount, total, effective per session, terms
  covered, instalments.

Keeping them apart is what lets a family check the sum without trusting the
total. A single merged table would look tidier and prove less.

**Five standing resources, four of them intentionally blank.**

| Row | Source |
|---|---|
| Class link | `resources.classLink` — blank until we have it |
| Software | `resources.software` — blank |
| Drive folder | `resources.drive` — blank |
| Discord | `resources.discord` — the class server invite, emailed as `/go/discord` |
| **Hotline** | read from `school` — number, registrars, inbox, Messenger, address |

A blank row would look broken and a placeholder URL would be worse than
useless, so an unset resource degrades to *"Sent by your registrar before
session 1"*. Set a value in `data/program.js` and the link appears; nothing
else changes.

The Discord invite is the one that is now filled, and it is not printed raw in
the mail. The email links `https://saturdaycreators.vercel.app/go/discord` with
the words *"Join the class server"*; `api/go-discord.js` answers with a `302` to
the real invite, and `api/go-class.js` does the same for the class link when
there is one. Two reasons: an invite can be revoked or replaced without editing
mail that has already been sent, and a parent reading on a phone gets a label
instead of a 40-character URL. A blank target answers `404` with a page that
explains a registrar sends it before session 1 — it never redirects to nothing.

**The absence slip** lives on the Help screen, above the FAQ, and in the email
as a pre-filled `mailto:`. Three fields — name, date, reason — plus an optional
email for a copy.

The date picker only offers **real class Saturdays**, built from the same
calendars the term screens use, so it cannot offer a Tuesday, a skipped week or
the mid-term break. The endpoint re-checks the date against the calendar
because the page can be bypassed.

Every surface that mentions it carries the same assurance: *recorded sessions
are uploaded online for reference, so a missed Saturday is never a missed
lesson.* That promise is the whole reason a parent fills the form instead of
simply not showing up.

### Two bugs found in the first render

1. **`detailRow` escaped markup**, so the coloured discount printed as
   `&lt;span style="color:#025e46...`. Added `detailRowHtml` for call sites that
   need a link or a coloured figure, and left `detailRow` escaping by default.
2. **The discount read 13%** where the plan card says 12.5%, because
   `savingPercent` rounds. A price table has to agree with the thing it is
   pricing, so `pctOff()` keeps one decimal when the number is not whole.

### The layout that was not consistent — it was a nested table

The school sent back a screenshot of the confirmation with the *"what we
computed"* panel spilling out of the card to the full width of the window.
Nothing in the CSS could explain it, because it was not a CSS problem.

`computedTable()` returns a complete `<table>`. It was being called inside
another `<table role="presentation">` with no `<td>` between them. That is
invalid HTML, and the browser's error recovery hoists the inner table out of
the parent — so the panel rendered outside the 600px card that was supposed to
constrain it.

The fix is one deleted wrapper. The guard is `check.js` §15: every rendered
email is searched for `<table>` immediately followed by `<table>`, and the
assertion fails if one appears. It was confirmed by reintroducing the bug and
watching the check turn red.

**One table, one owner.** If a helper returns a whole table, call it and stop
wrapping.

## Paying: the call comes first, then the bank, then the screenshot

Three things had to become true at once, and the order is the point.

1. **Call the registrar before any money moves.** `0925 787 4791`, Noelle
   Quitos or Jofel Valencia. Stated as an amber warning *above* the account
   rows, and again as step 1 of the numbered list — because a parent who scans
   will read the number off the card and deposit it, and that is exactly the
   mistake the school wants to prevent.
2. **The account details, from the school's own card.** Security Bank
   Corporation · Cordillera School of Digital Arts, Inc. ·
   `0000007820893`. Stored once in `data/program.js` under `payment`, rendered
   by `paymentBlock()` in the email and by `renderPayment()` on the Fees
   screen. Neither retypes a digit.
3. **Screenshot the slip and send it back.** The email says *reply to this
   email with it attached*. The site says *email it to us, quoting your
   reference* — the same instruction written for a different medium, kept in
   `steps` and `stepsSite`.

The block sits **after** the instalment schedule and **before** the refund
policy, so a parent reads what they owe, then how to pay it, then what happens
if they change their mind.

It is deliberately **not** styled like the bank's card. No coloured header
band, no stock icons, no card mock-up: berry numerals, the same detail-row
grid as every other table in the mail, and the school's own amber for the
warning. The screenshot the school sent was a bank graphic pasted into an
email; the point of this one is that it looks like it came from CSDA.

### The web page got the same block

Fees → *How to pay* is a `<details>` accordion above the refund card, built
from the same `PROGRAM.payment`. A parent who never opens their email still
gets the warning, the five steps and the three account rows. Step 5 differs,
as above, and names the inbox as a link rather than saying "the address is on
another screen".

`check.js` §15 asserts the bank name, the exact account number, that the
call appears before any deposit instruction, that the warning is present, that
the confirmation carries all of it including the plain-text twin, and that the
payment block comes after the sentence confirming the seat.

## Both emails go out together, and neither should reach spam

The enrollment form has always sent two messages. What changed is that they are
now explicitly one action, and the message a filter reads actually exists.

**One round trip.** `Promise.all` over both sends, so the family and the
registrar are notified at the same instant. Neither waits on the other.

**Two messages, not one.** The registrar's copy carries the notes a parent typed
for staff and two action buttons; the family's does not. Putting both addresses
on one message would show a parent the staff note about their own child and hand
each party the other's address. `ADMIN_EMAILS` adds a second watcher as a cc on
the registrar copy only.

**The sender stopped being a stranger.** The Resend fallback was
`onboarding@resend.dev` — Resend's own shared sender, used by every account on
the platform. An enrollment confirmation from it is a spam filing waiting to
happen. The fallback is now the school's own Gmail address.

**Every message got a real text/plain part.** Greeting by given name, a
signature with the address and both numbers, a sentence explaining why the
message arrived, and a `List-Unsubscribe` header pointing at the inbox a human
actually reads. A body of nothing but inline-styled tables has nothing for a
filter to score — that was the whole body before this change.

**A role address is never greeted as a person.** `no-reply@…` produces no
greeting rather than *"Hello No Reply"*.

**Misconfiguration is now loud.** Every cold start logs
`[email:deliverability] … problems=0`. Anything above zero names the problem.
Silent misconfiguration is what actually costs an enrollment.

### Two bugs found while wiring it

1. **`Grade Grade 5`.** The form submits `Grade 5`; the template prepended
   `Grade `. A real parent's confirmation read "Grade Grade 5". One
   `gradeLabel()` now accepts both shapes, and the samples — which pass `5` —
   stay correct too.
2. **The registrar's plain-text copy lost the grade entirely** when I first
   fixed the above: `(Juniors, 10)` with no grade at all. Caught by reading the
   rendered text rather than the assertion.

### What was deliberately not done

No hidden trigger words, no white-on-white text, no fake unsubscribe, no
"your order has shipped" subject lines. Filters detect all of it, and a
confirmation that pretends to be something else gets reported as phishing —
which is worse than spam. **No code change can guarantee an inbox**; the honest
account, and the one thing that would matter more than all of it, is in
[EMAIL-DELIVERY.md](EMAIL-DELIVERY.md).

## The simulation found three bugs the checks could not

`scripts/simulate-enroll.js` drives the real `api/enroll.js` handler with a
transport that records what nodemailer would put on the wire. It is a report, not
a test — no asserts. Reading what a parent and a registrar would actually receive
turned up three things, and every one had been invisible to 207 passing
assertions, because nothing in the suite had ever looked at the envelope a
transport receives or at the response when one send fails.

1. **`ADMIN_EMAILS` was never applied.** The address went into the envelope
   object and `sendViaSmtp` handed that object to nodemailer **without setting
   `cc`**. The second registrar was silently never copied.
2. **A failed registrar copy told the parent their confirmation might not
   arrive** — and offered a "send the details yourself" link to someone already
   holding it. `emailSent` was decided by the school's copy.
3. **`Grade Grade 5`** — the form submits `Grade 5`, the template prepended
   `Grade`.

The first two were mine, introduced in the round that added `ADMIN_EMAILS` and
the text part. Both are now asserted in §19, and both assertions were confirmed
red by reintroducing the bug.

### Why the sim is separate from the check suite

The suite must stay fast, synchronous and free of side effects. The simulation
sends, logs and writes files, and has modes for the degraded paths. Keeping them
apart means the report can be exhaustive without slowing the guard rail, and the
guard rail can stay blunt without pretending to be a report.

## The confirmation screen tells parents where else to look

The screen a parent lands on the instant they enroll is the only place they can
be taught what to do when the confirmation does not appear in the inbox. It now
says so, in an amber note between the message and the reference number:

> **Check the spam folder too.**
> Not in your inbox in a few minutes? Look in *Spam* or *Promotions* and mark it
> **Not spam**.

Three deliberate choices:

- **It hides when nothing was sent.** If the confirmation failed, the screen
  already offers a *"send the details yourself"* link. Pointing someone at Spam
  for a message that was never delivered sends them on a wild goose chase.
- **It sits above the reference, not below.** The reference is what a parent
  needs if they have to call; a note that pushes it down is a note in the wrong
  place.
- **It is amber, not berry.** It is guidance, not a warning, and it must not
  compete with the reference number in CSDA's primary colour.

Measured: 71px tall at 390 and 360, 88px at 320. On a 390×844 phone the
*Back to the program* button still ends at y=730, inside the 844 fold. On a
360×640 phone the buttons sit below the fold **with or without** this note —
the note costs 85px there, and the screen does not scroll horizontally at any of
the three widths.

## The empty bar on Home

A pale empty strip sat under *"50% refund before the 3rd session"* every day
outside the 7-day late-enrollment window. The markup had `hidden`; the CSS did
not honour it.

```css
.notice { display: flex; }   /* beats the browser's [hidden] { display: none } */
```

The browser's `[hidden] { display: none }` is a *default*, not a `!important`,
so any class rule that sets `display` overrides it. The element stayed in the
layout with no text in it — an empty rounded box, on the live site, for the 355
days a year the notice has nothing to say.

The fix is one rule, `.notice[hidden] { display: none }`. The real fix is
`check.js` §11, which now scans `index.html` for every element carrying `hidden`,
finds the class rules that set `display` on it, and fails when one lacks a guard.
Verified by deleting the guard and watching the check fail.

This is trap #5 in `UI-UX-SPEC.md`, written down after it bit the progress bars.
It bit again. A rule in a document is advice; a rule in `check.js` is a gate.

## The enrollment clock

A term used to be open because a boolean in `data/program.js` said `open: true`,
and the early bird expired on one fixed date. Both are now worked out from the
calendar, in one place: **`lib/phase.js`**.

A term moves through six states by itself:

| State | When | What the visitor sees |
|---|---|---|
| **planned** | before publication | Pool form only. No price, no countdown. |
| **open** | published, session 1 not yet run | Enroll. Early bird live for its first 15 days. |
| **late-window** | the last **7 days** before session 1 | Enroll, plus a notice on Home. |
| **late** | session 1 has run, session 3 has not | Enroll at the **full fee**. No promo, no pro-rate. |
| **closed** | session 3 has begun | No enrollment. Points at the next round. |
| **done** | the term is over | Says so, and points at the next round. |

### The 7-day notice

A single row above the inquiry card on Home, for exactly the days between
session 1 minus 7 and session 1:

> 🕐 **Term 1 late enrollment · closes Jan 23** ›

It taps through to the enrollment form, and it is styled from the term's own
accent so it reads as news rather than a warning. It disappears by itself —
there is no flag to turn off.

The copy is deliberately one short clause. An earlier version said *"Term 1
starts Jan 9, 2027 · seats close Jan 23, 2027"* and wrapped to four lines, which
pushed the inquiry card from 736px to 839px — under the fold on a 390×844
phone. The start date is not repeated anywhere in the notice because the
countdown card directly below it already counts to that date in 40px digits.

### Closing, then handing over

When session 3 begins, the term closes and the **next** term is published on
that same day:

```
Term 1 closes ──────────────► Term 2 is published
(session 3 has begun)          (early bird starts, countdown starts)
```

The publication date is not typed anywhere except Term 1. Every later term
inherits it: `publishedOn(T2) === closeDate(T1)`. That is the "close enrollments
until the next round" rule, done by arithmetic instead of by hand.

### The early bird is 15 days from publication

It now runs for 15 days from the day the term is published, inclusive, and
expires on its own. Nothing needs editing on the day the light changes.

**Term 1 keeps the date it advertised** (`December 15, 2026`), carried as
`earlyBirdUntil` on that term. A date already promised to families should not
move underneath them; from Term 2 onward the window is computed.

> **Later extended to `2026-12-27` at the school's request** — see
> "The early-bird deadline was extended" below. The principle stands: the date
> changes on instruction, never by drift.

### A closed term no longer offers the pool

Found while testing the closed state: a term that had *finished* fell through
to the pool branch and offered to "pool" a student for a class that had already
run. The branch is now explicit — closed and done terms get a plain statement of
where things stand, a button to whichever term is actually taking enrollments,
and the phone number. Never an enroll button, never a pool form.

### Late entry is full price

Sessions 1 and 2 can still be joined, and the seat costs the full ₱5,200. The
early bird is gone and nothing is pro-rated — the term's fixed costs do not fall
because one student missed the first two Saturdays. The term screen says this
*before* the button:

> **Late enrollment.** Sessions 1–2 have already run. The full term fee of
> ₱5,200 applies — the early bird closed before classes began. Enrollment shuts
> when session 3 begins on January 23, 2027.

## Add to the pool (Terms 2–4)

A term that has not opened used to offer a one-field "email me" box. It now
captures enough for a registrar to actually work the list, matching the supplied
reference:

- **Student full name** (required)
- **Parent contact number** (required)
- **Parent email** (required)
- **Student email** (optional — a teen may want their own copy)

Each field validates inline, the same way the enrollment wizard does, and the
submit button is the deep indigo from the reference (`#241f4d`) so it reads as a
side door rather than a second "Reserve a seat".

**New endpoint:** `POST /api/pool` (`api/pool.js`), modelled on `/api/notify`
with the same rate limit, CORS and honeypot handling. It **refuses any term that
is already open** — the pool is for the future, not a second way into Term 1:

```
POST /api/pool { term: 1, … }
→ 400 "Term 1 is already open for enrollment — please use the enrollment form."
```

A successful entry returns a `BCP-` reference (the enrollment form uses `BCR-`),
which the visitor sees on screen so a phone call can be tied to it.

**New email:** `poolNotification` in `lib/templates.js` — student name, parent
phone, parent email, student email, the term and its dates, and two quick
actions. It names the term as one the school must call about when it opens,
because that is the promise the form makes.

### A tap-to-call bug fixed while in there

The quick-action `tel:` links were built by stripping punctuation from whatever
the parent typed, so `0917 123 4567` produced `tel:09171234567` — which fails
from abroad and on dual-SIM phones defaulting to +63. Both the enrollment and
pool emails now route through one `telHref()` helper that produces
`tel:+639171234567`, whatever format the parent used.

## Term artwork: real photographs

The four AI-generated term illustrations are replaced with photographs of the
class, mapped one-to-one:

| Term | Course | Photo |
|---|---|---|
| 1 | Creative Writing | `995A7807` — student at a laptop, wall of work behind |
| 2 | Illustration | `995A6289` — painted portraits on the classroom screen |
| 3 | Bookreative! | `995A5909` — author and illustrator under the cover art |
| 4 | Graphic Design | `995A7756` — brand deck on screen, presenter |

Each photo is cut into three sizes, because the sheet uses each in a different
shape: **480×640** for the portrait card, **320×427** for the 58px Home row, and
**960×592** for the full-bleed band on the pushed term. Crops are anchored by a
per-term `focus` value in `program.js`, so no face is decapitated by the slot.

`995A6289` carries EXIF orientation 8 and had to be rotated in code — read raw,
it is a sideways image.

### The drift

Each photo has a slow looping scale so the layout reads as alive:

```css
.term-hero__zoom { animation: termDrift 22s ease-in-out infinite alternate; }
@keyframes termDrift {
  from { transform: scale(1)     translate3d(0, 0, 0); }
  to   { transform: scale(1.055) translate3d(0, -1.5%, 0); }
}
```

Three decisions behind that:

- It animates `transform` on a real `<img>`, not `background-position` on the
  painted background. The latter would push the photograph through the
  compositor every frame; a promoted transform is free.
- The element is oversized by 3% on every side so the 5.5% zoom never exposes an
  edge.
- Zoom stays under 6% and the cycle is 22s `alternate` — movement you notice,
  not motion you watch.

Thumbnails use the same idea at 8% over 26s, where it is almost subliminal.
`prefers-reduced-motion` freezes all of it to 0.001ms, verified.

First load went **480 KB → 463 KB** despite adding photographs, because the new
artwork is encoded at the size it is actually displayed at.

## The logo lost its transparency

Deriving a 260px logo from the 1200px original, I ran `.convert('RGB')` before
resizing. The mark is cut out of the paper, so that flattened the transparent
surround to **black** — the app bar showed the logo sitting in a dark box, with
its colour reading as "changed".

The original asset was never touched. The derived `csda-logo-260.webp` is
regenerated as `RGBA`, trimmed of its transparent padding first so the mark
fills the 74×22 slot, and re-encoded as WebP with its alpha flag intact (11 KB).
The link behaviour, the 44px hit area and the outbound arrow are unchanged.
`npm run check` now reads the WebP header and fails if either logo loses alpha.

## The early-bird deadline was extended

Term 1's early bird moved from **2026-12-15** to **2026-12-27**, on the
school's instruction. It is an extension in the families' favour, and it is
recorded here because an advertised date changing is exactly the thing the
previous entry says must never happen *silently*.

Four values carry it, and they move together:

| Where | Field |
|---|---|
| `data/program.js` — Term 1 | `earlyBirdUntil: '2026-12-27'` |
| `data/program.js` — price book | `deadline`, `deadlineLabel`, `note` |
| `index.html` | the four no-JS fallbacks (`#promoNote`, `#phSave`, two `<noscript>` copies) |
| `scripts/check.js` | the §9 boundary and the §10 pin assertion |

`earlyBirdUntil` is a **pin**: `lib/phase.js` gives an advertised deadline
priority over the computed 15-day window, so changing it moves the deadline
without touching `earlyBirdDays`. Terms 2–4 are unaffected — they still
compute from their own publication date.

The two checks that pinned the old boundary were **rewritten to the new one,
not deleted**: §9 now asserts open on Dec 26, open on Dec 27, closed on
Dec 28; §10 asserts Term 1 is open on the 27th and shut on the 28th. A
requirement that changed is a reason to move an assertion, never to drop it.

## Verified

- `npm run check` — green, and now **also** asserts the refund wording, the
  phone/tel: equivalence, the registrar names, the Facebook page URL, the
  `m.me` chat link, the inbox address, every `mailto:` target, and that no
  contradictory 50% clause returns.
- Full click-through at 390×844: all five tabs, the pushed term, back, the trial
  shortcut, the sibling stepper, the contact card links, the logo href.
  **Zero console errors.**
- 320 / 360 / 375 / 390 / 1280: **zero horizontal overflow**.
- Share → clipboard fallback → toast. Print → branded header, 0 buttons,
  legible contact card.

## Not done, deliberately

- **No `m.me` deep link.** The Facebook page's own Send message button is the
  Messenger entry point, and the page opens inside the Facebook app on a phone.
  Shipping an `m.me` URL I could not verify would be worse than not shipping one.
- **No floating "ask a question" button on every screen.** The phone is now in
  the contact card, the footer and the email. A floating affordance would sit on
  top of the centre Enroll circle and cost more attention than it returns.
- **Sibling discounts still do not stack** — the quote engine applies one promo
  per student, as `program.js` states. Only the *explanation* of the total
  changed, not the maths.
- **The 50% withdrawal clause was deleted, not rewritten.** If the school still
  wants a partial-retention fee instead of a full refund of unattended sessions,
  that is a policy decision, not a UI one — change `refund.body` and the rule
  propagates to all six surfaces.
