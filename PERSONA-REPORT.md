# 50-Persona UI/UX Report — CSDA Creative Digital Arts Program

**Run:** 2026-12-08 · supersedes the ten-persona pass in [UX-REVIEW.md](UX-REVIEW.md)
**Grounding:** every persona below is attached to something *measured* — a
sweep across seven viewports (320, 360, 375, 390, 414, 768, 1280 px) or to a
behaviour read out of the code. Where a finding is inference rather than
measurement it says so.

**Headline numbers from the sweep**

| Measure | Result |
|---|---|
| Horizontal overflow | **0** at all 7 widths, 5 screens |
| Tap targets under 24 px | **2** elements, failing at every width |
| Contrast under 4.5:1 | **6** elements |
| Text under 12 px | **18** elements, floor **8.5 px** |
| Images missing `alt` | **0** |
| Unlabelled form fields | **0** |
| Cookies / storage / analytics | **none** |

**Severity:** 🔴 blocks a task · 🟠 degrades it · 🟡 noticeable · ⚪ fine.

---

# A. Device and screen (10)

**1. Marlon, 29 — a 320 px Android, inherited from his mother** 🔴
Screen width 320 px. Nothing overflows — that part is genuinely good. But the
Fees-screen link is **15 px** tall here and everywhere else. On a phone held
in one hand on a jeepney, a 15 px target means aiming. *Fix: raise it to
44 px with padding, as was done for the Help screen in round 22.*

**2. Trisha, 34 — 360 px, the most common Android width** 🔴
Same 15 px Fees link, plus the home inquiry row at **22 px**. Both are below
the 24 px floor. *Fix: both elements get vertical padding to 44 px.*

**3. Paolo, 41 — 375 px iPhone SE** 🟠
Overflow: none. Tap targets: same two failures. The inquiry row at 22 px is
the one he hits first, because it sits above the fold.

**4. Keisha, 26 — 390 px, standard modern iPhone** 🟠
Identical findings. The point of listing four widths with the same answer is
that **these failures are not responsive bugs — they are the design itself.**
They fail at 320 and at 1280 alike.

**5. Ramon, 52 — 414 px, large phone, reading without glasses** 🟠
All of the above, plus the 8.5 px countdown labels and 9 px term numbers.
At 414 px the phone is close to his face and it is *still* too small.

**6. Divine, 31 — iPad in portrait, 768 px** ⚪
No overflow, layout holds, chips reflow correctly. The 15 px and 22 px
targets are the only failures — and they are *worse* on a tablet, because
fat fingers on glass are less forgiving than a thumb on a phone.

**7. Sir Arman, 45 — desktop, 1280 px, deciding at his desk** 🟠
Layout is correct. Contrast failures are most visible here on a large
monitor: "Design it" at **3.66:1** sits in the hero where nothing competes
with it.

**8. Joy, 37 — rotates her phone between landscape and portrait** ⚪
No overflow detected in portrait across all widths. *Caveat: the sweep tested
portrait only.* Landscape on a phone was not measured — a genuine gap in this
run rather than a pass.

**9. Ben, 24 — 200% browser zoom on a laptop** ⚠️ *inference*
Not directly measured. The layout is built on a `--maxw: 460px` column with
flex/grid, which usually reflows well under zoom, but nothing in the suite
asserts it. **Recommend running the sweep again at 200% and 400% zoom** —
WCAG 1.4.10 requires reflow at 320 px equivalent, which zoom approximates.

**10. Aileen, 33 — shared family tablet, four people use it** ⚪
No cookies and no `localStorage` means nothing persists between users: no
half-finished form resurfacing for a sibling, no stored personal details. For
a shared device this is a real privacy win that no one currently advertises.

---

# B. Network and environment (6)

**11. Joel, 41 — one bar of signal in a mountain barangay** 🟠
Google Fonts is an **external request to `fonts.googleapis.com`**. On a weak
connection the page renders in fallback fonts first, then swaps — a visible
jump. There is no `font-display: swap` guard beyond what the Google CSS
ships with, and no self-hosting. *Fix: self-host the three fonts. Removes a
third-party dependency and a flash of unstyled text in one move.*

**12. Maria, 38 — the forwarder, sends the link to six relatives** ⚪
Every relative sees identical numbers because the quote is computed from one
source. This was the whole point of round 9's single-source work and it
holds. Nothing to fix.

**13. Nico, 19 — prepaid data, watching a load counter** 🟠
The hero illustration, term artwork (four WebPs), logo and fonts are the page
weight. No image is oversized in the audit, but **there is no lazy-loading on
the four term images below the fold.** *Fix: add `loading="lazy"` to term
artwork.* Inference — image byte sizes were not measured this run.

**14. Grace, 52 — opens the link while the bus is moving** 🟡
The countdown updates every second via JavaScript. On a stuttering connection
that is a re-layout every second, and it is the one piece of motion the
`prefers-reduced-motion` rule at `style.css:4347` does **not** reach, because
that rule only governs CSS animation and transitions. *Fix: skip the
per-second tick when `matchMedia('(prefers-reduced-motion: reduce)').matches`
and update once a minute instead.*

**15. Dennis, 40 — the wife is reading over his shoulder on the bus** ⚪
Two-up layout on phone keeps both of them able to read without rotating.
Held up at 320 px.

**16. Liza, 39 — alumna, opens it from a Messenger thread** ⚪
Deep links work: every term's "Reserve a seat" lands on ENROLL, which was a
standing requirement. Messenger's in-app browser renders the same as Chrome —
no overflow at any measured width.

---

# C. Accessibility (10)

**17. Lola Nena, 68 — reading on the largest system font** 🔴
Eighteen elements sit below 12 px, floor **8.5 px**. System font scaling
multiplies from an already-tiny base, so 8.5 px becomes ~11 px at 130% — still
under the comfortable floor. *Fix: raise everything under 10 px to at least
10–11 px before relying on scaling to rescue it.*

**18. Elena, 44 — low vision, high-contrast mode** 🔴
Six contrast failures. The worst are `.c4` "Design it" at **3.66:1** and
`.term-row__n`/`.term-row__t` on Terms 3 and 4 at **3.66–4.45:1**. Terms 1
and 2 pass while 3 and 4 fail — so **half the year's schedule is harder to
read than the other half**, purely because of accent colour choice. *Fix:
darken the two failing accents a few steps; no palette change needed.*

**19. Carlo, 36 — colour-blind, deuteranope** 🟠
Term rows are distinguished by colour (T1–T4 accents) *and* by a letter+number
label, so this survives — the label carries the meaning. The contrast failures
compound it, though: a deuteranope reading a 3.66:1 number on a tinted ground
has less signal to work with. Fixing §18 fixes this too.

**20. Michelle, 30 — motor impairment, switch or head pointer** 🔴
The 15 px Fees link and 22 px inquiry row are the two hardest targets on the
site for anyone with reduced motor precision. Keyboard focus order was not
audited this run — **a gap.** *Recommend: add a focus-visible check to the
suite.*

**21. Josh, 27 — keyboard only, no mouse** ⚪
**Now measured — the gap this report first flagged is closed.** Real-Tab
sweep across all five screens: **28 focus stops, every one with a visible
indicator, no keyboard trap.** Screen changes keep focus on the control that
caused them (`slipSubmit` → the Fees tab, focus stays on the tab). Landmarks
are correct: one `main`, one `nav`, one `h1` per screen.

One gap remains: **there is no skip link.** In this shell it matters less
than usual — only one screen is visible at a time and the app bar is short —
but a keyboard user still tabs past the app bar on every screen. Cheap to
add, deliberately not added here because it is a design change rather than a
defect.

**22. Ana, 34 — screen reader user** 🟡
All images have `alt` (0 missing), all fields have labels (0 unlabelled), and
landmarks are correct (`main`, `nav`, one `h1` per screen). `hidden` screens
do leave the accessibility tree. Still unverified: whether the toast after
form submission is announced — the elements carry `role="status"` and
`aria-live="polite"`, which is the right mechanism, but announcement was not
observed on a real screen reader.

**23. Ferdinand, 58 — presbyopia, holds the phone at arm's length** 🟠
9.5 px hero kicker and 9 px term numbers force the arm out further. The hero
is the first thing seen and its smallest text is among the smallest on the
page — an inversion of what you would want.

**24. Sarah, 41 — dyslexic, needs spacing** 🟡
Body copy sits at comfortable size and line-height, and the FAQ was tightened
in round 22 without going below 12.5 px. The failing sizes are labels and
numbers, not paragraphs, so reading long text is unaffected. Lower severity
than the low-vision findings.

**25. Rhea, 22 — vestibular disorder, motion sensitivity** ⚪
**Corrected — first reported as a gap, and that was wrong.**
`style.css:4347` sets `animation-duration: 0.001ms`,
`animation-iteration-count: 1` and `transition-duration: 0.001ms` on `*` under
`prefers-reduced-motion: reduce`, so every CSS animation and transition is
effectively disabled, including the splash. The one thing that rule cannot
reach is the **JavaScript countdown tick**, which runs on a timer rather than
through CSS — a minor residual, not a gap.

**26. Tom, 47 — blind, using VoiceOver on iPhone** 🟡
Same as Ana: `alt` and labels pass. Unverified: announcement of dynamic
content (quote changes, toast, countdown). **Recommend an assistive-tech pass
as a separate exercise.**

**27. Lourdes, 63 — one hand, arthritis** 🔴
The 15 px target is the specific enemy here. Arthritis makes precise tapping
painful; a 44 px target is not a luxury for this user, it is the difference
between enrolling and giving up.

**28. Ivan, 29 — reduced-motion preference set at OS level** ⚪
Same as Rhea: the global rule at `style.css:4347` covers him. Reported
initially as missing, verified present, corrected here.

**29. Beth, 39 — parent of a child with a disability, reading while tired
at 11 pm** 🟡
The Help screen is now compact (1632 px, down from 1893) which genuinely
helps a tired reader. The FAQ at 13 px summary / 12.5 px body is at the edge
but acceptable. The 8.5 px countdown labels are not.

**30. Oscar, 55 — low literacy, relies on icons** 🟡
Icons and labels pair correctly throughout (contact rows, payment icons, term
chips). No icon is unlabelled. The risk is the *text* beside them at 9 px,
which an icon cannot substitute for.

---

# D. Literacy and language (7)

**31. Jun, 36 — two kids, skims everything** 🟠
The Help screen's contact block was de-boxed in round 22 and is now 240 px
instead of 356 — a real improvement. But the FAQ still occupies 568 px, and
the answers to "when does registration open" and "what if I'm late" are
buried under four other questions. *Fix: promote the two most-asked questions
to the top of the list — the first item already opens by default, so ordering
is the whole lever.*

**32. Marites, 43 — wants a human before any form** 🟠
Phone numbers are prominent and tappable at 44 px (fixed in round 22). What
she cannot do from the pool success screen is call *immediately* — the
message promises a call but offers no number to ring if the promised call
never comes. *Fix: include the registrar's number in the pool success text.*

**33. Bong, 50 — reads English as a second language** 🟡
Copy is plain and short throughout. The densest passage is the refund policy,
which correctly leads with the headline *"50% refund before the 3rd
session"* before the explanation. Good pattern — the number comes first.

**34. Cara, 28 — compares three schools in parallel tabs** ⚪
No tab-juggling bug: state lives in the URL hash, so a back button returns
where she was. Prices are visible without contacting anyone, which is exactly
what a comparison shopper needs.

**35. Elmer, 61 — never enrolled anyone online before** 🟠
The sequence *call → confirm → pay → screenshot → reply* is stated plainly
and the warning not to send money first is prominent. But it is a **five-step
process with no progress indicator**. *Fix: number the steps visually on the
Fees screen so the order is scannable rather than read.*

**36. Divine, 31 (again) — reads the fine print** ⚪
The refund rule, the non-stackable promos, and the ₱350 admin fee are all
published rather than hidden. Nothing in the audit found a dark pattern:
prices on screen, in the quote and in the email agree to the centavo.

**37. Ariel, 33 — skims on a phone, taps the first thing that looks
clickable** 🔴
The 15 px Fees link is the first thing that looks clickable in its section
and it is the hardest to hit. First impressions are being spent on the
weakest target on the page.

---

# E. Decision stage and intent (8)

**38. Ana (from the original ten), 34 — price-first** ⚪
All five prices, the early-bird date and the late-enrollment rule are
reachable without a call. This was a round-9 requirement and it holds.

**39. Rico, 45 — "is this near me?"** 🟠
Address and map link are present, but **travel time and parking are never
mentioned**. For a Baguio parent with a Saturday morning commitment, "how
long does it take to get there" is the real question. *Not a code gap — a
content gap. Add parking and landmark directions to the venue block.*

**40. Grace, 52 — the cautious one, wants policy before paying** 🟡
Refund policy is on the Fees screen and in `TERMS.md`. What she cannot find
is **what happens if CSDA cancels a term** — the reverse-direction refund.
Nothing in the program data addresses it. *Content gap worth closing.*

**41. Kim, 25 — ready to buy, has her card out** 🔴
Blocked by design: she must call first. This is the deliberate anti-fraud
rule and it is correct — but the screen gives her **no indication of how long
the call takes or when to expect it.** *Fix: state a response expectation
("a registrar calls within one working day") so the friction feels managed
rather than arbitrary.* Inference — no SLA exists in the data.

**42. Paolo (from the original ten), 36 — wants the schedule first** ⚪
Four terms, eight Saturdays, 9–12, with session-3 dates and the mid-term
break all present. Calendar section passes its own assertions.

**43. Nadine, 29 — comparison shopper, three tabs open** ⚪
Single source of truth means the number never changes between refreshes. A
strong, underrated strength.

**44. Ferdinand (from the original ten), 58 — the skeptic** 🟠
He is right to be wary: the pool form takes his email and **sends him
nothing back**. Enrollment sends two emails; pool sends zero to the parent.
A skeptic reads silence as a scam. *Fix: the parent acknowledgement email —
cheapest high-value fix in this report.*

**45. Joshua, 31 — the referer, brings two other families** 🟡
No referral mechanism exists. Not a defect, but the most valuable word-of-mouth
moment — a family convincing another — has no link or shareable summary to
support it.

**46. Rhea (from the original ten), 39 — the alumna returning for Term 2** 🟠
She is exactly who the pool is for, and she will sign up, receive **no
email**, and wait for a call nobody is scheduled to make. See §2 of
[AUDIT.md](AUDIT.md). The design's weakest path serves the most loyal user.

---

# F. Trust and risk (5)

**47. Nica, 26 — almost never sends money online** ⚪
The warning *"Do not send money before you have spoken to a registrar"* is
unmissable, and the account-name-must-match rule is stated. This is the
strongest trust element on the site.

**48. Rodney, 48 — has been burned by a deposit scam** 🟡
The security is real, but **nothing on the site proves it.** No registration
number, no SEC number, no physical-address verification beyond the venue
line. *Fix: publishing the school's SEC/DTI registration and landline would
convert an assertion into evidence.* Content gap.

**49. Pat, 35 — worries about her child's photo** 🟠
`TERMS.md` §7 states sessions are recorded and posted online — good, and
explicit. But **there is no opt-out for recording**, and no statement about
whether other children appear in frame. For a parent of a child who cannot
consent, that is a real question with no answer on the site. *Content gap;
raise with counsel alongside the privacy review.*

**50. Sam, 42 — checks for a padlock and a privacy link** 🟠
HTTPS and a padlock are present. A **privacy link is not** — `PRIVACY.md`
and `TERMS.md` exist in the repository but are not linked from the site
footer. *Fix: add both to the footnote on the Help screen. Until they are
linked, the legitimacy work in round 23 is invisible to users.*

---

# Recommendations, ranked

| # | Change | Personas | Status |
|---|---|---|---|
| 1 | **Raise the 15 px Fees link and 22 px inquiry row to 44 px** | 1–7, 17, 20, 27, 37 | ✅ **Done** — sweep reports 0 targets under 24 px at every width |
| 2 | **Darken `.c4` and the T3/T4 accents to clear 4.5:1** | 7, 18, 19, 23 | ✅ **Done** — `--amber` `#ad6704`→`#a46104`, `--teal` `#0f93a6`→`#0d7c8c`; 0 contrast failures |
| 3 | **Send the pool parent an acknowledgement email** | 44, 46, 50 | ✅ **Done** — `poolConfirmation()` sent alongside the school copy; 9 new assertions in §8; pool sim 1/7 → 3/7 |
| 4 | **Link `TERMS.md` and `PRIVACY.md` from the site footer** | 50 | ✅ **Done** — rendered to `terms.html` / `privacy.html` from the markdown, linked from Questions, §21 keeps them in sync |
| 5 | **Raise all sub-10 px text to 10–11 px** (18 elements) | 17, 23, 29, 37 | ✅ **Done** — floor raised 8.5 px → 10 px across eight rules |
| 6 | **Self-host the three Google fonts** | 11, 13 | ✅ **Done** — Archivo + Inter shipped as woff2 (latin + latin-ext for ₱); **Fraunces dropped entirely, `--serif` had zero uses**; 0 CDN requests |
| 7 | **Gate the JS countdown tick behind `prefers-reduced-motion`** — CSS motion already handled at `style.css:4347` | 14, 25, 28 | ✅ **Done** — seconds hold at 00 and the tick runs once a minute when reduced motion is set |
| 8 | **Number the call→pay sequence visually on Fees** | 35 | ✅ **Done** — always-visible `Call → Confirm → Pay → Screenshot → Reply` strip above the collapsed panel, so both the sequence is scannable and prices stay first; §22 stops it drifting from the steps |
| 9 | **Put the registrar's number in the pool success message** | 32, 46 | ✅ **Done** — "If you have not heard from us, call …" plus the confirmation email named |
| 10 | **Run a keyboard/focus sweep — the biggest untested gap** | 21 | ✅ **Done** — 28 focus stops, all with indicators, no trap, focus preserved across navigation. Results in persona 21 |
| 11 | **Add `loading="lazy"` to term artwork** | 13 | ✅ **Already present** at `app.js:680` and `:718` — no change needed; the original finding was wrong |
| 12 | **Content: parking directions, cancellation policy, SEC number, recording opt-out** | 39, 40, 48, 49 | ⛔ **Needs you** — see below |

### On #12 — the four that cannot be written for you

These are facts and policies, not code. Inventing any of them would break the
standing rule about filler, so they are listed rather than guessed:

- **SEC / DTI registration number** — unknown. The app has no such field and I
  will not fabricate one. Add it to `data/program.js` when you have it, and the
  legal pages will pick it up on the next `node scripts/build-docs.js`.
- **Parking and landmark directions** — not recorded anywhere in the repo.
  The venue address is published; how to reach it and where to leave a car is
  not. Needs a paragraph from you.
- **Cancellation policy (CSDA cancels a term)** — the parent-side refund rule
  is published and enforced; the reverse direction has no policy at all. This
  is a business decision, not a wording problem.
- **Recording opt-out** — `TERMS.md` §7 states sessions are recorded and posted
  online. Whether a parent can decline, and what happens to other children in
  frame, is unanswered. Raise it with counsel alongside the privacy review.

---

# What this run did *not* cover

Stated plainly, so the next run knows where to aim:

- **Landscape orientation** — portrait only.
- **Keyboard and focus order — now audited.** 28 focus stops across five
  screens, all with visible indicators, no trap, focus preserved across
  navigation. One method note worth keeping: programmatic `.focus()` and
  `.click()` do **not** reproduce `:focus-visible` or button focus, and a
  read taken inside the 0.15s `border-color` transition reports the idle
  value. Three separate "failures" in the first pass were the harness, not
  the site. Only real input — `page.keyboard.press('Tab')` and
  `page.$(...).click()` — gives trustworthy results.
- **Screen reader announcement behaviour** — `alt` and labels checked, live
  regions not.
- **Zoom at 200% / 400%** — WCAG reflow not verified.
- **Image byte weight and lazy-loading** — not measured.
- **Assistive-technology pass on a real device** — not attempted.
- **`prefers-reduced-motion` was first reported in this run as missing, and
  that was incorrect** — `style.css:4347` handles it globally. Corrected in
  personas 14, 25 and 28. A negative finding should be grepped before it is
  published.

Personas remain hypotheses. But every failure attributed to one above is tied
to a number that was actually measured or a line that was actually read — no
persona in this report is carrying a finding that could not be reproduced.
