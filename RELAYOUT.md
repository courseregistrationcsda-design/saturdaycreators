# Mobile → Tablet → Desktop: how the relayout was solved

> **STATUS — REBUILT (R29).** This record was written in R28, reverted at
> the user's request (PR #28 — "revert the layout to the old one!"), then
> rebuilt to the same brief once they pointed at the real complaint: too
> much empty backdrop on wide screens. The rebuild keeps everything below
> and fixes exactly that — frame cap 1180 → 1680px, a ≥1400px gate that
> sends term cards and sessions four-up, and an 1100px measure on price
> rows so nothing stretches. Emptiness: 18.1% → 3.9% at 1440, 38.5% →
> 12.5% at 1920. **R30** then removed the card itself — full bleed at
> ≥700 (frame = viewport, radius/shadow/caption gone, shell padding 0),
> so the backdrop is 0% at every width and the 1680px cap is retired.
> **R31** re-gated the rail to landscape only (portrait keeps the bottom
> bar at any width) and rewrote the landing page per brief: logo-only
> header, no term boxes or inquiry card on Home, a 24px art–title gap, an
> Explore button to Terms, and a centre-aligned portrait landing.
> Suite: 316/316 across 27 sections. All deltas are appended at the end
> of this file.

**Program:** CSDA · Creative Digital Arts Program — Bookreative Edition
**Round:** R28 · branch `arena/566446f1-saturdaycreators`
**Source method:** adapted from the homeschoolads relayout record
("Mobile → Tablet → Desktop: How the Relayout Was Solved"). The bug
classes, the content-reflow discipline and the negative-testing rule
transfer; the specific numbers here were re-measured on this app, never
copied.

**Scope, as the user set it (both answers recorded, in order):**

1. *"I want to retain everything in this saturday creators app but I also
   need the updates from the uploaded document, improving the app
   significantly."* — every screen, feature and content item stays.
2. First answer on navigation was **rail = hold** (keep the tab bar, no
   left sidebar). When the task statement asked for navigation to adapt
   into "rails, sidebars, or top navigation bars" on larger viewports,
   the user was asked again and chose: **left navigation rail ≥700px**.
   That reversal is the current scope. The bottom tab bar stays below
   700px; the phone identity (frame, raised Enroll knob, green backdrop)
   is untouched on phones.

---

## 1 · Before — what was measured

Six viewports, live page, before any edit:

| Viewport | Frame | Empty backdrop | Hero art |
|---|---|---|---|
| 768×1024 | 460px fixed | **40.1%** | aspect 1.44 vs natural 1.85 |
| 1024×768 | 460px fixed | **55.1%** | same |
| 1440×900 | 460px fixed | **68.1%** | same |
| 1920×1080 | 460px fixed | **76.0%** | same |

- Desktop was a 460px phone card centred on green — two thirds of a
  laptop screen was backdrop.
- **The hero ribbon was distorted.** `@media (min-width:700px)` forced
  `height: 320px` on a 1400×756 image at full frame width with no
  `object-fit`: rendered aspect 1.44 against a natural 1.85 — a 22%
  vertical stretch (measured `ren/nat = 0.777`).
- Prose was healthy at 460px (54–73 characters per line) — the measure
  problem would be *created* by growing the frame, so it had to be capped
  as part of the growth, not after it.
- Navigation was the bottom tab bar at every width; overlays (`.stack`,
  `.toast`) were anchored to the whole frame.

## 2 · The gates — arithmetic first, one gate per decision

| Gate | Decision | Arithmetic |
|---|---|---|
| **700px** (pre-existing frame gate) | Frame appears **and** the tab bar becomes a left rail — same gate, so the rail never shows on a phone | Shell pads 2×28, rail 92, screen pad 2×28 → **text width = viewport − 204px** (564px at 768; 1032px once capped) |
| **900px** | Enrollment wizard splits: copy left, form right, total bar spanning both | 900 − 56 − 92 = **752px** of content → 340px copy pane + 412px form, fields never below a comfortable width |
| **1000px** | The four at-a-glance facts go 4-up | content ≥ 796px → **~199px per fact**, wider than the 212px cells they have as a 2×2 on the phone, so nothing wraps that did not wrap before |
| **700px + max-height 560px** | Compact rail + shorter hero band for split-screen slivers | 700×320 → frame 272px; rail needs 5×43.5 + gaps + padding = **243px ≤ 272px** (measured: last tab bottom 257 ≤ rail bottom 296) |

**Frame width:** `min(1180px, 100%)` inside the shell's 28px side pads —
fluid from the gate to 1236px viewport, capped above so an ultrawide
monitor gets a centred container, not a stretched one. Empty backdrop
after: **7.3% at 768 · 5.5% at 1024 · 18.1% at 1440 · 38.5% at 1920.**

## 3 · The rail — same five buttons, turned on their side

No new markup. `@media (min-width:700px)` re-orients the existing shell:

```css
.phone  { display: grid;
          grid-template-columns: var(--rail) minmax(0, 1fr);  /* 92px */
          grid-template-rows:    var(--bar)  minmax(0, 1fr);
          width: min(1180px, 100%); }
.tabbar { grid-column: 1; grid-row: 1 / 3;      /* full height */
          grid-template-columns: 1fr;
          grid-template-rows: repeat(5, min-content);
          border-top: 0; border-right: 1px solid var(--line);
          height: auto; }                        /* restores grid stretch */
```

- **The raised Enroll circle is a bottom-bar device.** In the rail it
  becomes a filled berry tile **on the button element itself** — not a
  `::before`, because a pseudo-element's background is invisible to a
  contrast audit (the first implementation measured white-on-paper,
  1.04:1, because of exactly that). The `::before` is removed with
  `content: none`.
- **Overlays re-anchor past the rail** (width-from-height bug class):
  `.stack { left: var(--rail) }` — verified at 1440: stack x = 222 =
  rail right edge exactly, rail still visible beside it. `.toast` moves
  to `calc(50% + var(--rail)/2)` with its max-width reduced by the rail.
- **`aria-orientation`** on the tablist follows the same gate in JS
  (`matchMedia('(min-width: 700px)')`), so assistive tech is told
  vertical, not horizontal.
- Hover state added for pointer devices only — a bottom bar is only ever
  touched; a rail is hovered.
- **Print** neutralises the grid back to `display: block` — paper is a
  column, not a rail.

## 4 · Content reflow

| Element | Phone | ≥700px | Why |
|---|---|---|---|
| `.term-grid` (4 term cards) | 1-up | **2-up** | exactly four items → two clean rows; never auto-fit (see §7) |
| `.sessions` (8 sessions) | 1-up | **2-up** (24px column gap) | rows of two, borders align per row |
| `.stat-grid--facts` (4 facts) | 2×2 | **4-up at ≥1000px** | cell width beats the phone's; below that it stays 2×2 |
| `.price-hero` | full width | **560px cap** | a pricing box, not a paragraph |
| `.acc .faq .slip .contact-card .refund-card .inquiry-card .screen-lede .footnote .td__blurb` | full width | **640px cap** (≈75 characters at 15.5px) | prose measure |
| `.cta-note` | centred under full-width button | **460px, left edge on the button's edge** | first attempt centred it across the whole column — measured 286px right of the button it explains; fixed to the button's measure (centres now 480 vs 482) |
| `.pad > .btn--block` (Home CTA) | full width | **460px** | a 1032px button is not a button |
| Type | 26px titles | **30px** titles, **34px** hero title | the canvas grew; the type grows with it |
| `.pad` | 18px | **26/28/44px** | breathing room scales with the frame |

**Deliberately not reflowed (rows read as rows):** `.bundle-list`,
`.trial-card`, `.promo-card`, `.notice`, `.inquiry-card` rows,
`.pay-flow` (already a 5-step strip), `.plans` (radio rows inside the
wizard — halving them makes prices wrap). Their longest single line is
the trial card at 145 characters — **one line**, a row label, not a
paragraph; the 75-character cap applies to multi-line prose and is
enforced on every prose container above.

## 5 · Split wizard (≥900px)

`.wizard` has three children — head, form, foot — so the grid places all
three: `340px | 1fr` over `1fr | auto`, head centred vertically in its
pane with a right border, form scrolling in its own column (`.step`
capped 640px and centred inside it), total bar + Continue spanning both
columns underneath. `sizeWizard()` only sets `height:100%`, which is
harmless under grid — verified, no JS changes were needed for the split.

## 6 · Flexible media

- **Hero:** `object-fit: cover; object-position: center 38%` at ≥700 —
  crops, never stretches; the crop is vertical only, so every horizontal
  scene in the ribbon survives. Before/after measured: distortion
  0.777 → box-and-image no longer share an aspect requirement at all
  (cover guarantees it). At 700×320 the compact gate drops the band to
  150px.
- **`sizes` updated** to `calc(100vw - 148px)` at ≥700 (frame minus
  rail), so tablets stop fetching the 800w art for a 1088px slot.
- **Term-card art** was already safe (`aspect-ratio: 16/10` +
  `object-fit: cover` + `max-height: 190px`) — verified, untouched.
- All images keep `height: auto` globally; no fixed-width images exist.

## 7 · Rejected, on the record

- **`auto-fit` grids over exactly-four items** — four cards in a
  three-up leave an orphan on the last row. Two columns, stated exactly.
- **4-up facts below 1000px** — at 700px each cell would be 124px and
  "Juniors & Teens together" wraps to three lines.
- **2-up for `.plans` / `.bundle-list`** — radio rows and price rows;
  halving them makes the prices wrap.
- **Split-pane Help screen** — contact + slip vs FAQ would halve a form
  that already fits; its content is prose, and prose wants a measured
  column (640px), not a second pane.
- **Capping `.countdown`, `.trial-card`, bundle rows** — banners and
  rows read full width by design; capping them made the right edge
  ragged for no line-length gain.
- **Moving the nav to a top bar** (the middle option offered) — the
  user chose the rail.

## 8 · What transferred from the source document — and what did not

**Transferred:** width-and-height gate reasoning (this app already had
`max-height` gates; the wide gates follow the same one-gate-per-decision
rule) · content reflow §6 · tablet treatment §9 (grow the frame, cap the
measure, keep navigation persistent) · bug classes §8 (phone shaping
fenced to `max-width: 699px` so `.phone X` beats wide `.X`;
width-from-height on overlays; equal-height grid rows) · verification §11
including **negative testing — a test that never failed is not
evidence** · §12 discipline (arithmetic before a breakpoint, rejected
layouts recorded — §7 above).

**Did not transfer:** the source app's grid shell and sidebar-knob
dismantling details that assumed a sidebar-with-knobs architecture —
this app's rail is the tab bar itself, re-oriented, so no knob, no
re-anchoring of a top bar, and no second navigation system to reconcile.

## 9 · Verification — what ran, what it found, what was fixed

**Checks:** `npm run check` → **299/299, 26 sections** (was 275/275,
25). Section 26 is new: 24 assertions that parse the actual media
blocks out of `style.css` (brace-counted, not regex-guessed from
comments) and fail if the frame stops being fluid, the rail stops being
vertical, the overlays stop clearing the rail, the reflows disappear,
the split vanishes, or print stops neutralising the grid.

**Browser matrix:** 13 viewports × 5 screens (320×568 → 1920×1080,
plus 700×320, 844×390, 900×500 slivers):

- horizontal overflow: **0** · tap targets <24px: **0** · rail/viewport
  overlaps: **0**
- contrast (WCAG AA, alpha-composited): **0 failures** at 390 and 1440
  — plus stack (both widths), wizard steps 1–4, and the done screen
  audited separately: **clean**
- focus rings clipped by `overflow:hidden` (4 viewports × 5 screens):
  **0** — the rail did not reintroduce a single clip
- keyboard: 38 stops, no trap, landmarks intact; the one
  `noVisibleFocus` hit (`pay-note__link`) is the known
  programmatic-`focus()` harness artifact — the global
  `:focus-visible` ring applies to it on real Tab
- `simulate-enroll` **24/24** · `simulate-pool` **3/7** (unchanged
  baseline — those three are pre-existing and out of scope) · line
  lengths: prose ≤ 88 characters (all inside the 640px cap)

**Contrast finds worth recording:** the extended sweep (the earlier
sweep only ever audited the Home screen) caught two *pre-existing* AA
failures — `--muted #7b7270` measured **4.06:1** on `--green-soft`
(refund card's last line) and **4.30:1** on `--cream` (slip hints).
Fixed at the token: `--muted: #716866` clears 4.5:1 on all three
surfaces (5.29 / 4.69 / 4.97). The email palette keeps its own
`#7b7270` (white backgrounds there; samples are hashed). Cited copies
in `UI-UX-SPEC.md`, `TEMPLATE.md` and `build-docs.js` were updated and
the legal pages re-rendered — the byte-identical docs check caught the
staleness itself.

**Negative testing (§11) — each bug re-injected, each check proven able
to fail:**

| Re-injection | Result |
|---|---|
| Frame back to `width: 460px` | ✗ fluid-frame **and** ✗ px-cap assertions fail |
| `.stack` left re-anchor removed | ✗ "stack opens past the rail" fails (cleanly, exactly one assertion — the first attempt at this injection dropped a closing brace and cascaded; redone properly) |
| `object-fit: cover` removed from hero | ✗ "hero crops instead of stretching" fails |

All three restored → 299/299 again. The browser-side negative for the
hero is the §1 measurement itself: the 0.777 distortion was observed
live before the fix.

## 10 · Known limits (honest)

- The **done screen keeps an empty 92px rail column** — the tab bar
  hides itself on confirmation by design (long-standing behaviour the
  checks enforce), and the grid keeps its track. It reads as margin.
- **Slivers below ~300px height** would clip the fifth rail tab; the
  compact gate covers ≥320px height (verified: 272px frame fits with
  39px spare). Thinner split-screen windows are outside the tested
  range.
- The **hero kicker still tucks 4px under the art** (`margin-top: -4px`
  predates this round) — at the wide crop the art's bottom edge is a
  painted wave, so the kiss is visible for one line-height. Left as-is:
  it matches the phone layout and removing it shifts every hero.
- Help's right half is empty at 1440 — that is the 640px measure cap
  doing its job on a prose screen, not an unfinished layout.
- `--serif` / Fraunces remains an unused token (pre-existing, reported
  elsewhere, deliberately untouched).

---

## R29 — the rebuild: same brief, emptiness fixed

**Ask:** the original relayout brief again, after the revert. Recorded
dislike of the first version: **"too much empty space / too wide"** — the
1180px frame's blank backdrop on desktop, and content reading as
stretched. Everything above still describes the architecture that was
rebuilt; this section is only the delta.

**What changed vs R28:**

| | R28 | R29 |
|---|---|---|
| Frame cap | `min(1180px, 100%)` | `min(1680px, 100%)` |
| Term cards at ≥1400 | 2-up | **4-up** — 297px/card at 1440, 371px at 1920 |
| Eight sessions at ≥1400 | 2-up | **4-up** — 8 cells, two rows, all visible |
| Price rows (`.plans`, `.bundle-list`, `.term-list`) | full column | **max-width 1100px** from ≥1400 |

**Emptiness — viewport area outside the frame, measured in-browser:**

| vp | pre-R28 | R28 | R29 |
|---|---|---|---|
| 393 | 40.1% | 0% | 0% |
| 768 | 55.1% | 7.3% | 7.3% |
| 1024 | 68.1% | 5.5% | 5.5% |
| 1440 | 76% | 18.1% | **3.9%** |
| 1920 | — | 38.5% | **12.5%** |
| 2560 | — | — | 34.4% — deliberate: ultrawide stays a centred container (principle 4) |

**Gate arithmetic (§12, one gate per decision):** at 1400px the frame is
1344px; minus rail 92 and pads 56 → content 1196px → four cells of
~287px with 16px gaps, each wider than the 2-up cards they replace.
Row measure: at the full 1476px column a plan's label would sit ~1000px
from its price — the cap brings it back to a table you can scan.

**Verification:** suite **303/303 × 26** (§26 grew: the cap is now
pinned at 1680, plus the ≥1400 gate, both four-ups and the row measure).
Browser: no horizontal overflow on any of the five screens at 1440 and
1920; `.term-grid` and `.sessions` resolve to 4 tracks with all 8
session cells visible; `.plans` computes `max-width: 1100px`.
Negatives × 2 (§11): cap → 1180 fails exactly the cap assertion;
term-grid → 2-up fails exactly the four-up assertion; both restores →
303/303.

**Still rejected (carried from R28):** auto-fit on four-item grids, 2-up
for price rows, 4-up facts below 1000, the help two-column split, an
uncapped `.cta-note`. The `--muted` contrast fix rode in the original
R28 commit and survived both the revert and the rebuild.

---

## R30 — full bleed: the box goes away

**Ask:** "retain the mobile layout for small screens, apply the new ones
for tablet and desktop monitors. also, i want a full bleed viewport, the
large square box that is clipping all elements is distracting."

The first half was already true — the relayout gates at ≥700 and nothing
below the gate was modified in this round; at 393 the frame is still
`display: flex` with a row tab bar (verified, so the rail grid cannot
leak onto a phone). The second half is R30, all of it inside ≥700 blocks:

| | R29 | R30 |
|---|---|---|
| `.app-shell` | `padding: 24px 28px` over the green gradient | `padding: 0`, paper background |
| `.phone` width | `min(1680px, 100%)` — a capped card | `100%` — the viewport, no cap |
| `.phone` height | `min(920px, 100dvh − 48px)` — the "square" | `100dvh` |
| Card chrome | `border-radius: 34px` + shadow — the clipping corners | `border-radius: 0`, `box-shadow: none` |
| Caption | `.shell-note` fixed at the bottom from ≥700 | hidden (base `display: none`) |

**Measured:** frame W×H equals viewport W×H exactly at 700 / 768 / 1024
/ 1440 / 1920 / 2560 — **emptiness 0% at every width**, the metric that
drove R28 and R29 now gone by construction. Zero horizontal overflow on
all five screens at six widths (30 combinations). Gates still gate:
term-grid 2-up at 1024, 4-up at 1920.

**Suite:** 305/305 × 26. The old cap assertion became a full-bleed
assertion (`width: 100%`, no `min()`), plus three new ones: the card is
gone (radius/shadow/height), the shell stops padding, the caption stays
hidden. **Negatives × 2:** cap re-added → exactly 1 ✗ (full bleed);
radius → 34px → exactly 1 ✗ (card); restores → 305/305.

**Superseded:** R29's 1680px cap, and brief principle 4 ("constrain
ultra-wide with a centred container") — the user traded it for full
bleed explicitly. Reading comfort now rests entirely on the measure caps
(640 prose, 1100 price rows, 460 CTA note), not on boxing the page.

---

## R31 — the landing page brief

**Ask, in the user's terms (seven points):**

1. **Icons/quick links at the bottom of the screen for portrait.** The
   rail is now **landscape-only** — `≥700px AND orientation: landscape`.
   Portrait, at any width, keeps the bottom tab bar (phones always did;
   this is for portrait tablets and tall windows). The CSS moved verbatim
   out of the width-only gate into the landscape gate, and §26 now guards
   that split: no tabbar rules and no grid frame may exist in the
   width-only gate.
2. **Term boxes off the landing page** — the Terms tab is the dedicated
   link. Removed: the "The year, term by term" block, the `#homeTerms`
   render in `renderHome`, and the now-dead `.term-list` / `.term-row` /
   `.dot-live` CSS (the Terms screen's `.term-card` grid is untouched and
   still feeds the `[data-term]` handler).
3. **Inquiry card off the landing page** — Help keeps the registrars
   (`#contactWho` etc. untouched; the fill loop was already null-guarded).
4. **Artwork → title gap ≥20px** — the −4px kiss became **24px**
   (`margin-top: 0; padding-top: 24px` on `.hero__intro`).
5. **Second button under "Reserve a seat in Term 1"** — "Explore more of
   our 2027 Saturday Creators Term Classes", `#exploreTerms`, goes to the
   Terms screen; `white-space: normal; text-wrap: balance` because the
   `.btn` base would hold the long label on one nowrap line.
6. **Portrait: all landing elements centre-aligned** — one
   `@media (orientation: portrait)` block scoped to `#screen-home`:
   `text-align: center` plus `margin-inline: auto` on the capped blocks
   (buttons at 460, prose at 640 — no-ops on full-width elements).
7. **Header: title and 2027 removed, logo retained** — the main bar is
   back + logo only; `appBarTitle/Kicker/Pill` writes are gone from
   app.js. The **stack header keeps its kicker/title** (the term detail
   must say what it is) — `.app-bar__title` CSS stays for it, and the
   §27 assertion is scoped to the main `<header class="app-bar">`.

**Verification:** 316/316 × 27 — §26 re-reads every rail assertion from
the landscape gate, adds the leak guard and the new matchMedia string;
new §27 pins the whole brief. Browser: 393 portrait → bottom bar,
centred, gap 24, explore wraps, header logo-only; **768×1024 portrait →
bottom strip (0/768, frame flex, aria horizontal)** — the rail does not
leak; 1024 and 1440 landscape → rail 92×full, aria vertical; stack opens
at x=92 in landscape and x=0 on a phone, still titled; wizard still
splits in two; overflow 0 at every stop. Negatives ×2: a tabbar rule
injected into the width-only gate → exactly 1 ✗ (the guard); gap → −4px
→ exactly 1 ✗; restores → 316/316.

**Judgment calls, recorded:** the header pill also carried the live fees
badge ("Save 15%") — it went with the pill (the fees screen keeps its
own banners); the rail's hover rule stays width-gated (harmless on a
portrait bottom bar); `.app-bar__pill` CSS is deleted (no element uses
it any more) while `.app-bar__title` CSS stays (stack header).

---

## R32 — the absence slip goes; the CTAs pair up

**Four directives:** remove the absence slip; fix the landing's padding
and distances between elements; in landscape place the two CTAs (Reserve
and Explore) side by side, centred on the window; reword Explore to
"Explore CSDA's 2027 Saturday Creator's Term Classes".

1. **Absence slip removed end to end** — the Help form (`.slip*` markup,
   CSS and `bindAbsenceSlip`), `POST /api/absence` + `api/absence.js` and
   its route, the `absenceSlip` template + export, the two slip samples
   (`3-absence-slip-school`, `4-absence-slip-family`) and their build/card
   entries, the §12 slip tests, the whole §24 gate, the §14 structural
   entry. What stays: the enrollment email's absence block — reworded to
   "Email your absence to the school…" with an `Email an absence` mailto
   (a channel that never needed the form), the text-twin `ABSENCE`
   header (§12 keeps asserting it), `data/program.js`'s `absenceEmail`
   (the block's fallback) and the FAQ's attendance policy (it never
   mentioned the slip). Reporting an absence is now: call or email a
   registrar — TERMS §7 FAQ reworded to say exactly that.
2. **Landing rhythm** — the one real jam was Explore sitting **0px**
   from the countdown; bands ran 10/13/0/16/20. Now
   `#screen-home .pad > * + *` sets one 20px beat between the bands, the
   note keeps its 10px hug under Reserve, and the pair's 16px gap carries
   note→Explore: **10 / 16 / 20 / 20 / 20**. Side padding measured
   consistent (18/18 phone, 28/28 wide) — deliberately untouched.
3. **The pair** — `.cta-pair` wraps Reserve + `.cta-note` (in
   `.cta-pair__lead`) and `#exploreTerms`. Portrait: stacked, capped at
   460 and centred — the children get `width: 100%` so the auto margins
   centre a capped box instead of hugging it to the label. Landscape:
   `flex-direction: row`, top-aligned, and at ≥700
   `margin-left: calc(-1 * var(--rail))` — the content column's centre
   sits 46px right of the window's, so cancelling the 92px rail puts the
   row's box at 28…W−28: centred on the **window**, as asked. The note's
   side margins zero inside the pair so the 16px gap is exact.
4. **Explore copy** — "Explore CSDA's 2027 Saturday Creator's Term
   Classes"; §27's regex now pins the new string.

**Verification:** 304/304 × 27 (−§24, −10 slip tests, −1 sample entry;
+§28 with nine guards: no slip form / endpoint / route / export, pair
structure, landscape row rule, rail-cancel rule, 20px rhythm, and
`/ABSENCE/` still riding in the enrollment mail). Browser matrix ALL
PASS: 393×844 → 10/16/20/20/20 with the lead filling the phone width;
844×390 and 1440×900 landscape → row, box **L=28 R=28** (centred on the
window); 800×1280 → stacked, both CTAs centred at the 460 cap; overflow
0 at every stop; Help screen slip-free with the FAQ (8) and the
attendance question intact. Negatives ×2: old copy → §27 ✗; rhythm → 0 →
§28 ✗; restores → all green.

**Judgment calls, recorded:** `.btn--amber` died with the slip (no other
element used it); `absenceEmail` stays as the email block's fallback; the
payment docs' "deposit slip" wording is banking, not the form, and was
left alone; historical reports (AUDIT, FIXES, PERSONA, ENROLLMENT-REPORT)
keep their mentions; UI-UX-SPEC gains the paired-CTA pattern and its
responsive row now says the rail is landscape-gated (it was stale from
before R31).

---

## R33 · The landing locks to the viewport — dashboard Home, art split, fullscreen app

**The ask:** "Make the Home screen viewport-locked, responsive, and app-dashboard-like.
It must fit entirely on the initial screen without scrolling on mobile, tablet, desktop,
landscape, and portrait." With artwork, title, pills, 2×2 facts, primary + secondary
CTAs, countdown, promo card, footnote and navigation all inside `100dvh`. Portrait: the
artwork's height flexes (`flex:1 min-h-0 object-cover`) to absorb slack or tightness so
nothing gets clipped. Landscape: a balanced 2-column split — art left; title, facts,
CTAs, countdown stacked right above the navigation. Plus automatic fullscreen on first
gesture and a floating Maximize2/Minimize2 toggle (`bottom:84px; right:16px; z-index:50`).

**Three answers were asked before building (binding):** keep the **left rail** in
landscape (the split lives right of the rail; the bottom tab bar stays portrait-only);
keep **both** closing bands — promo card *and* footnote — on Home via harder
compression, not removal; top bar stays **logo-only**.

1. **The frame.** `#screen-home` keeps its `100dvh; overflow: hidden` but is now the
   honest parent: `display: flex; flex-direction: column;` — art, intro, pad, foot are
   direct children. The old `.hero` wrapper (art + intro in one box) is gone: a wrapper
   made the art's intrinsic height part of the box's `min-content`, so "hero can't
   shrink below its intro" collapsed the artwork to 0px and pushed content out. With the
   wrapper removed the ownership is structural — `#screen-home .hero__art { flex: 1 1
   auto; min-height: 0; }` is the only flexible child, `#screen-home .hero__intro {
   flex: none; }` never moves, therefore they cannot overlap and the art alone absorbs
   every spare pixel or retracts to a sliver on a 568pt phone.
2. **The split.** Landscape ≥ height-700 gates (the rail's gate, kept): `display: grid;
   grid-template-columns: minmax(0,1.05fr) minmax(0,1fr); grid-template-rows: auto
   minmax(0,1fr); grid-template-areas: "art intro" "art pad";` — art pinned to its
   column at `height: 100%`, intro and pad stacked in the right. The grid lives on
   `#screen-home` itself (the rail is a padding on the section, so the split starts
   right of it). `.pad` keeps its own `overflow: hidden` as the clip floor.
3. **The closing bands.** Promo card + footnote moved out of `.pad` into `.home-foot`
   (direct child of the screen): portrait — in flow at the bottom of the column;
   landscape — `position: absolute; left: 0; bottom: 0; width: min(46%, 420px);
   z-index: 3;` parked over the art with the footnote on a `rgba(255,250,244,.86)`
   `backdrop-filter: blur(8px)` pill (its text is unreadable over the painting
   otherwise). Keeping both bands was the explicit ask; the absolute park is what makes
   them free in landscape.
4. **Everything else tightens on the `dvh` instead of scrolling.** One fluid pass over
   the landing: title `clamp(18px, 2.9dvh, 34px)`, intro pad-top `clamp(9px, 2.4dvh,
   24px)` (keeps the ≥20px art→title beat at phone height), `.pad` padding, stat cells,
   countdown cells, both CTA buttons, the promo's padding — all `clamp()` floors and
   caps chosen so a 1280px tablet still renders the designed sizes while a 667px phone
   compresses. The rhythm band is `clamp(7px, 1.15dvh, 20px)`; `.cta-pair` gap
   `clamp(7px, 1.1dvh, 16px)`.
5. **Support copy steps aside on phone-height portraits.** `@media (max-height: 860px)
   and (orientation: portrait)`: the kicker, the note's refund line and the promo's
   fine print are hidden — all three repeat elsewhere (Fees, Terms, the note's main
   line), and on a phone the space belongs to the artwork and the working set. The
   2×2 facts keep their labels there. `@media (max-height: 700px)`: the fact *labels*
   step aside too — the four values stay (they read on their own: ₱4,420 · Sat 9–12nn ·
   Baguio · Grades 4–10). `≤480px` gets deep floors on every required block;
   `≤400px` (the 568pt phones) goes further — kicker and labels gone, countdown head
   gone, cells at 11–13px, buttons at 7–12px.
6. **Fullscreen.** `app.js` after `setStep(1)`: `fsRequest()` calls
   `document.documentElement.requestFullscreen()` guarded by feature detection and a
   try/catch (no gesture, no API, an iframe that says no — stay windowed). The first
   `pointerdown`/`keydown` arms auto-entry; later gestures re-ask only until the first
   success and never after a manual exit (`fsEntered`/`fsByUser`). `fullscreenchange`
   (+ webkit) repaints the toggle. `manifest.webmanifest` ships `display: "fullscreen"`
   with a `"standalone"` fallback array, linked from the head; `server.js` types it
   `application/manifest+json`; icons generated as the IM primitive from the existing
   SVG logo (no rsvg in the sandbox), 192 + 512, alpha kept.
7. **The floating toggle.** `.fs-toggle` — `position: absolute; right: 16px; bottom:
   84px; z-index: 50;` (JS pins `bottom` to `home.bottom − 84px` so it clears the
   portrait tab bar and the landscape rail alike), `rgba(23,23,23,.75)` +
   `backdrop-filter: blur(12px)`, 44px, `aria-pressed`, icon swaps `#i-max` ↔ `#i-min`
   on `fullscreenchange`. The sprite ships both glyphs inline in `index.html`.

**Verification:** 318/318 × 29 (§28 reworked: landscape-row rule and rail-cancel are
*absences* now — the row died with the split; rhythm pin follows the new clamp; +
home-foot DOM/absolute guard; §29 new with 14 guards — dvh chain, flex column, art
shock absorber, grid areas + art grid-area, short-viewport tiers, home-foot, intro
`flex: none`, toggle coords/palette/markup, first-gesture + state listener, manifest
display + link + MIME + icons). Browser matrix ALL PASS at **14 sizes**: 393×844,
375×667, 768×1024, 800×1280, 414×896, 360×640 (portrait — art visible 31–106px, zero
scroll, countdown and footnote inside) and 667×375, 844×390, 1024×768, 1440×900,
1920×1080, 1024×600, 1280×720 (landscape — split right of the rail-or-tabbar,
home-foot over the art, zero scroll), plus horizontal-fit sweep (no `scrollWidth`
overflow anywhere; countdown/explore/footnote/toggle all inside the viewport) and the
fullscreen flow (enter → `fsPaint` → exit) at every stop. Negatives ×16, all caught:
landscape-row reinserted → §28 ✗; rhythm literal → §28 ✗; intro `flex` flipped → §29 ✗;
art `flex` flipped → §29 ✗; grid areas renamed → §29 ✗; art `grid-area` moved → §29 ✗;
home-foot `position: static` (both forms) → §29 ✗; `.home-foot` renamed → §29 ✗;
`requestFullscreen` removed → §29 ✗; `fullscreenchange` listener removed → §29 ✗;
toggle `bottom` moved → §29 ✗; `#fsToggle` renamed → §29 ✗; manifest link removed →
§29 ✗; `display: "browser"` → §29 ✗; pointerdown arm removed → §29 ✗; restore → green.

**Judgment calls, recorded:**
- **The `.hero` wrapper died** so the art could be the honest flex child — a wrapper's
  `min-content` includes the image's intrinsic height, which collapsed the art to 0
  and pushed the pad out. `.hero` CSS deleted with it; `hero__*` classes untouched.
- **Support copy hides before structure breaks:** kicker, refund line, promo fine print
  at ≤860 portrait; fact labels at ≤700. None of them are in the required list; all
  repeat on Fees/Terms. The primary set (art, title, pills, facts *values*, both CTAs,
  countdown, promo, footnote, nav) never hides.
- **The R32 landscape pair row is gone** — a 2-column split cannot host a
  window-centred row; the pair stacks in the right column (and the rail-cancel rule
  with it). §28 now asserts their absence. UI-UX-SPEC's paired-CTA section updated.
- **Countdown head hides at ≤400 only** (not ≤480): at 481–480 the head still fits
  with the cells; at 568pt it does not.
- **Art floor:** matrix asserts art ≥20px in portrait — measured 31px at 360×640 and
  106px at 393×844 after the final compression.
- Icons are primitives of the logo SVG (circle/arc), not a re-export — §6's alpha
  check still passes.

## R34 · The rail goes, the desktop arrives — one sticky top bar, the 52/48 hero, the sticky summary

Three binding answers (ask_user, 2026-12-12) set the round:

- **nav = task-full** — the R31/R33 left rail is removed at every width. ≤768 keeps the
  bottom bar in both orientations; ≥769 the same five tabs become a single sticky top bar
  (logo left, tabs right). No desktop pill dock, no second bar: `.phone` goes
  `auto minmax(0,1fr)` × `var(--bar) minmax(0,1fr)` at the gate, the tabbar rides row 1
  col 2 with `position: sticky; top: 0; z-index: 50; height: var(--bar)`, and the Enroll
  tile flattens to a berry tile (the raised circle was drawn to poke above a bottom bar).
- **hero = task-1024** — `52fr / 48fr` at ≥1024 (left: eyebrow, H1, tagline, 2×2 facts,
  Reserve CTA + note, explore; right: art, countdown, Early Bird card) with the footnote
  as the bottom band. <1024 keeps the R33 art-left landscape split and stacked portrait.
- **promo = split** — at ≥1024 the Early Bird card moves under the countdown in the right
  column; the footnote becomes the bottom band; both stay on Home.

**What shipped:** the rail block deleted (comment, media gate, cta flatten, stack rule,
toast) and §26's rail pins rewritten as top-nav pins; wide-gate comment rewritten; the
`@media print` block moved to file EOF — it sat before the new blocks and would have
lost the cascade at print width; term-grid authored 2-up in a new `(min-width: 768px)`
block with bundles 2-up gap 24; ≥1024 gets the hero grid (areas
`"intro art" "facts art" "pair cd" "pair promo" "footnote footnote"`, gap
`clamp(16px, 4dvh, 40px)`, art `width:100%; max-width:500px; height:auto;
object-fit:contain; margin-inline:auto`, `display: contents` on the pad and home-foot
wrappers so their children become grid items, facts forced 2×2 at ≥1024);
`.pad` / wizard / `#screen-home` containers 960/24 at ≥768 and 1140/32 at ≥1024;
html and body `overflow-x: clip`; ≥900 wizard rewritten (`62fr 38fr`, rows
`auto minmax(0,1fr) auto`, foot `display: contents`, total-bar col 2 rows 1–4 sticky
`top: 84px` as a cream card, wizard-nav col 1 row 3); the reassurance line ships inside
`#totalBar` as `.total-bar__reassure` (base `display: none`, `block` only inside the
≥900 summary card); `app.js` loses `wideGate` / `syncTabOrientation`
(`role="tablist"` defaults horizontal — correct for both bars); and
`.screen[hidden] { display: none !important }` restores the UA contract the id-scoped
`display: flex/grid` on `#screen-home` had broken — home bled into every other screen,
caught by screenshot, then pinned by two new matrix assertions.

**Decisions, recorded:**
- **Gate ≤768 bottom / ≥769 top** — the contract's "≤768" beats the edge narrative's
  ≥768 off-by-one; 768×1024 keeps the bottom bar.
- **Hero gap `clamp(16px, 4dvh, 40px)`** — the literal 40px overflows ~22px at 1024×600;
  the clamp is the contract's own fallback, applied before the matrix ran.
- **The footnote band** — §27's portrait `margin-inline: auto` plus grid auto-margins
  shrink-wrapped it to max-content; ≥1024 forces
  `margin-inline: 0; max-width: none; width: 100%` so it spans as a band with its words
  centred inside.
- **Sessions stay 2-up** — the 1400 four-up term rule died with the round; 1400 now
  carries only `.plans, .bundle-list { max-width: 1100px }`.

**Verification:** 325/325 × 29 (§26 rewritten — wide/frame keeps, top-nav pins,
containers, term/bundle/facts grids, wizard split, sticky summary, reassure, clip,
print-as-plain-column, js matchMedia absence; §29 +5 hero pins). Browser matrix ALL PASS
at **16 sizes** (the R33 set plus 767×1023, 769×1024, 1024×1366, 1024×600), the enroll
flow (768/899 stacked — reassure hidden, total above the buttons; 900/1024/1440 split —
62/38, sticky `top:84`, badge visible, pinned after the form scrolls, home hidden behind
`[hidden]`, summary the top element where it sits), terms 1→2→4 columns at 767/768/1024,
bundles 2-up, detail 600 centred with sessions 2-up and the background grid unmoved, and
the fullscreen toggle. Negatives ×10, all caught: tabbar back to col 1 → §26 ✗;
hero 50/50 → §29 ✗; wizard 50/50 → §26 ✗; sticky `top: 0` → §26 ✗; reassure base
`display: block` → §26 ✗; container 900 → §26 ✗; `overflow-x: visible` → §26 ✗;
terms three-up → §26 ✗; `var(--rail)` reintroduced → §26 ✗; the wide-gate matchMedia
reintroduced in js → §26 ✗; restore → green. Screenshots eyeballed at 1440×900,
768×1024, 1024×768 (enroll), 1024×768 (terms detail), 844×390.


## R35 · The unified contract — gates at 768, one flat bar, the copy pass

Both pasted contracts executed as written, with the four binding answers from
the scope check: **gates = new** (nav + hero from ≥768, not 769/1024), **ages = p2**
(brackets unchanged, helper softened), **mobar = both** (raised FAB gone AND the bar
hides inside Enroll ≤767), **fees = pair** (Early Bird + Test Drive left, bundles
right at ≥768 — prompt2's 62/38 sticky rejected).

### Layout

- **One sticky top bar ≥768** — same five buttons, same `.tabbar` element, 64px,
  grid row 1 beside the brand; `body[data-screen="enroll"] .tabbar { display: none }`
  ≤767 so nothing stacks under Continue. `--tabs` 66 → **60**; the Enroll tile is a
  flat berry tile in both bars (the raised circle and its `::before` are deleted).
- **Hero split 52/48 from ≥768** (tablet included): intro/facts/CTA/countdown/promo
  left, art right (capped 500, `contain`), footnote = full-width band; pad and
  home-foot dissolve via `display: contents` — no DOM moved. Landscape flips to
  copy-left/art-right (`1.2fr 0.8fr`, `"intro art" / "pad art"`) below 768 as well,
  and the parked footnote moves to the right edge over the art.
- **Home scrolls itself when the contract's copy outgrows a short frame**
  (`overflow-y: auto` under the existing `overflow: hidden` x-clip) — the page
  never scrolls; the footnote band stays reachable at 844×390 and 900×500.
- **Fees pair** (`.fees-pair`, ≥768): feature column (price hero + Test Drive) left,
  bundles right; the `.friend-note` spells ₱500 + ₱650 = ₱1,150 (save ₱150).
- Containers keep **960/24 ≥768 and 1140/32 ≥1024** (prompt2's 1180 rejected —
  noted, not applied).

### Copy & data (one source each)

- CTA **"Request this seat"** (+ helper "…a registrar contacts you within 1
  working day."), step 4 **"Send my enrolment request"**, term-detail CTA the same;
  explore → text link **"Explore the 4 terms"**; modality line **"20 F2F seats ·
  unlimited online · Grades 4–10."** on Home (hidden ≤600px tall — Fees always
  states it) and Fees; age helper "Optional (typical ages 8–16 for Grades 4–10)";
  consent carries the zero-upfront promise; payment label "Preferred payment
  option (confirmed with registrar)"; `.terms-note`, two `.ofw-note`s, `.trust-strip`,
  parent-email hint.
- **Refund = three bullets** in `PROGRAM.refund.bullets` (Before Session 3 /
  On or after Session 3 / Zero upfront charge here), rendered by one
  `refundBullets()` into Fees, the Help FAQ and `#enrollRefund`.
- **Plans**: one Single-Term card (Early Bird ₱4,420 while open, regular ₱5,200
  after), Combo + Full-Year primary; Legacy renamed **"Legacy · 2 terms" /
  "Legacy · full year"** and folded into the **"More discounts & trials"**
  drawer with the Test Drive switch. `planId` defaults to **null** — the bar
  reads **"Select a plan"** and step 2 blocks until a plan (or Test Drive) is chosen.
- **Siblings**: one `.sib-card` per child (name, grade, Junior/Teen bracket),
  stepper to **4**, payload joins every `siblingName`/`siblingGrade`/bracket;
  the total bar itemises "Child 1 + … (10% sibling rate)".
- **Draft**: `csda_saturday_draft_v1` in localStorage, saved on input and step
  moves, restored on load (fields, siblings, plan, step), noted by `#draftNote`,
  cleared on reset and after submit.
- **Escape** closes a pushed term view through `history.back()` (popstate stays
  the single source of truth). Logo → `#home` (no `target="_blank"`, no Facebook
  residue). `body.dataset.screen` drives the wizard-isolation CSS.

### A11y & floors

- `aria-invalid` through `markField` (+ bracket/consent), boot-time
  `aria-describedby` wiring for every field's hint/error, `#formAlert role="status"`,
  `role="tablist|tab|tabpanel"` (six panels) with `aria-selected`/`aria-current`
  following the screen.
- Type floors: labels/legends/hints/errors/nav **13px**, inputs **16px**
  (iOS zoom), legal/footnote **12px** (id-scoped home band included; the ≤480
  deep floor keeps a visible 10px over a clipped 12px). Selection indicators:
  **2px ring + berry ✓ badge** on plans and bracket cards, 2px border on pills —
  never colour alone. Touch: 44px targets kept, focus-visible unchanged (teal 3px).

### Verification

**352/352 × 30 sections.** Browser matrix **18 sizes ALL PASS** (320×568, 360×640,
390×844, 375×667, 414×896, 360×780, 640×360, 844×390, 768×1024, 820×1180,
834×1112, 768×600, 1024×768, 1280×800, 1440×900, **720×450 = 200% zoom**,
700×320, 900×500) — zero page scroll, CTA above the fold, art floors (≥20 with
room, ≥8 where the absorber yields), footnote band reachable, 52/48 + art-right
≥768, landscape copy-left/art-right, top bar ≥768 / bottom ≤767 / hidden in the
wizard, flat Enroll tile, floors 13/16/12, countdown never "—", tabpanels ×6;
flows: Select-a-plan → step-2 block → plan + 2px/✓ indicators → sibling cards to
4 → itemised why-line → draft restore + note → Escape closes the stack → logo home.
EB cutoff 5/5 (PH midnight: open through 2026-12-27T23:59:59+08:00, closed
2026-12-28T00:00:30+08:00; EB ₱4,420 while open / regular ₱5,200 after).
**Negatives ×12, all caught**: body data-screen, plan default, aria-invalid,
draft key, Escape, explore class, tabpanel ×6, input floor (both rules),
hero 52/48, wizard tabbar hide, refund bullet, check glyph → restore → green.

**Known trade-offs (honest):** the hero modality line hides below 600px of
height (Fees still states it); the home footnote drops to 10px only at ≤480px of
height where a visible 10 beats a clipped 12; the art shock-absorber yields to
8px on shorter phones so the contract's copy and the footnote always fit.
