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
