# Development Log — Saturday Creators

## Batch 2 — Zero-Cost 4-Channel Quick Inquiry Catcher
Date: 2026-12-26 · Branch: `arena/1af6819d-saturdaycreators` → `main` · App ID: `saturdaycreators`

### What shipped

**`api/quick-inquiry.js` (new)** — `POST /api/quick-inquiry`
- Mirrors `api/enroll.js` conventions: same CORS helper, `readBody`, `x-forwarded-for` client key, in-memory window throttle.
- Guards, in order: origin → `OPTIONS` 204 → non-POST 405 with `Allow` → per-IP throttle (6/min) → honeypot (`website` filled ⇒ 200 + a reference, **nothing forwarded**) → field validation (400 with a `fields` map) → 90 s duplicate-submission window keyed on a SHA-1 of the normalized answer (429, `duplicate: true`).
- Reference: `SC-2027-` + 8 uppercase alphanumerics from `crypto.randomInt` (not `Math.random`, unlike `Quote.reference('BCR')`), so an inquiry can never be forged or guessed by walking a counter.
- Upstream resolution trims whitespace and surrounding quotes, parses with `new URL()`, demands `https:`, a dotted hostname that is not the literal word `http`/`https`, and a non-root path; anything else falls back to the receiver. Verified by test against quoted, padded, `http://`, garbage and scheme-word values.
- Payload is the schema in the brief, byte-exact `notes`, `""` for absent phone/email (never `"Not provided"`), no `x-terminal-key`, `Content-Type` only, 5 s `AbortController`.
- Live forwarding requires **both** `NODE_ENV !== 'test'` and `VERCEL_ENV === 'production'`, so neither the unit run nor a preview deployment can create Terminal rows.
- Failures return 502 with the sanitized `(HTTP <status>: <reason>)` / `(Fetch error: <message>)` shape; the reference is still echoed so a human can reconcile a retry.

**`index.html`** — entry triggers + modal
- `.top-utility` (`#quickInquiryPill`) is the third cell of the ≥768 top row; `.qi-fab` is its <768 counterpart, pinned bottom-left so it can never sit on `#enroll`'s Back / Continue or the fullscreen toggle, and hidden on the enroll / done screens.
- `<div class="qi" id="quickInquiry">` holds one `role="dialog"` with a four-tab `role="tablist"` (Call / SMS, Messenger, WhatsApp / Viber, Email), the four panels, a honeypot, a submit button and a confirmation block with `#qiRef`, `#qiCopy` and a channel-aware deep-link `#qiCta`.
- Existing `.field`, `.choice-row` and `.choice` classes are reused, so the 16px input floor, 44px targets and the checked ring come from the design system rather than a second one.
- `#contactMessenger` keeps its real `https://m.me/CordilleraSchoolofDigitalArts` href (no-JS visitors still get the chat) and gains `data-qi-open="messenger"` for everyone else.

**`assets/js/app.js`** — the modal controller
- States are written to `#quickInquiry[data-state]`: `idle → channel-selected → submitting → success | validation-error | network-error | rate-limited`. `Submitting` has no self-transition and the button is `disabled` + `aria-busy="true"`, so a double tap cannot post twice.
- Focus is moved into the panel on open, trapped on Tab / Shift-Tab, and returned to the trigger on close. `Escape` is captured before the term-drawer handler; the scrim and the close button do the same thing.
- The 2.5px underline is a real measured slider: its width and offset come from the active tab's box, recomputed by a `ResizeObserver` on the tablist and on each tab. The motion lives in CSS (`340ms cubic-bezier(0.34, 1.48, 0.64, 1)`) so the existing `prefers-reduced-motion` blanket rule neutralises it without a JS branch. No `setTimeout` anywhere in the new code.
- Copy uses `navigator.clipboard` with the same `execCommand` fallback the enrollment reference uses; a denied clipboard toasts the reference instead of failing silently.
- Deep links: Call → `tel:` (secondary `sms:`), Messenger → `m.me`, WhatsApp → `wa.me` with the reference prefilled (secondary `viber://chat?number=%2B639565977279`), Email → `mailto:` to the school inbox. `0956 5977 279` is the primary registrar line and `0925 787 4791` stays as the secondary contact in the surrounding copy.

**Contacts used** — `0956 5977 279` (`+639565977279`) is the primary WhatsApp / Viber / call target, `0925 787 4791` stays as the secondary registrar line in the surrounding copy. No SMS gateway, no Semaphore, no Twilio: every channel is a link the visitor's own device opens, so the marginal cost of an inquiry is ₱0.

### Visual pass (Batch 1 leftovers folded in by request)
- The ≥768 frame is capped at `max-width: 1180px`, centred, with a hairline `border-inline`; content containers `.pad`, `.wizard` and `#screen-home` move 1140 → **1180** at ≥1024 so the brand, the tabs, the pill and the text measure share one rail.
- The hero's vertical rhythm tightened from `clamp(16px, 4dvh, 40px)` to a row/column pair (`clamp(12px, 2.4dvh, 26px)` / `clamp(24px, 3vw, 44px)`) with `align-content: start` — this is the empty band above the 2×2 fact grid, removed. The split stays **52fr / 48fr**.
- The artwork now sits in `<figure class="hero__stage">`, an elevated white mat (`--shadow`, 16px radius, 12px padding) with a `Crafted by CSDA Baguio` badge bottom-left, shown only ≥768. `img.hero__art` is untouched: same `src`/`srcset`/`sizes`, uncropped `object-fit: contain`, so the R33 shock-absorber chain and the phone layout behave exactly as before.
- The Messenger link is now a berry action pill (`10px` radius, 44px, `#FFFFFF` on `--berry` = 8.6:1) instead of a muted underlined text link.

### Deviations from the brief, on purpose
1. **`source_email`** is `courseregistration.csda@gmail.com`, not `process.env.SMTP_USER ‖ horizonenrollments.csda@gmail.com`. That is the address already on The Terminal's approved-sender list for `saturdaycreators` (verified 201 during the enrollment round); the spec's value would have created rows that silently 403. Channel 4's *visitor-facing* mailto still points at `horizonenrollments.csda@gmail.com`, which `scripts/check.js` pins.
2. **`https://vercel.app`** (catch URL) and **`https://facebook.com`** (page) are unfilled placeholders in the brief; the implementation uses the real receiver `https://theterminal-lake.vercel.app/api/catch` as the fallback and the real page links from `data/program.js`.
3. **`https://m.me<REF_ID>`** is not a valid URL shape. The Messenger CTA links to `PROGRAM.school.messenger` and the reference is delivered in the confirmation text and clipboard instead.
4. **`reference_id` is not a receiver-side column** — The Terminal stores it inside `raw_payload` only, and the brief requires `notes` to stay byte-exact, so the reference is *not* repeated in `notes`. Registrars read it from the payload or from what the visitor was shown.
5. `npm run build` / `npx tsc --noEmit` do not exist in this repo (vanilla JS, one optional dependency: `nodemailer`). The equivalent gates are `node --check`, `npm test` and `npm run check`.
6. The brief's authorized file list omitted `assets/css/style.css` and `assets/js/app.js`; the modal is impossible without them, and authorisation was confirmed before the work started. `server.js` gained one route line (`/api/quick-inquiry`) so `npm run dev` mirrors production, and `package.json` gained `npm test`.
7. `scripts/check.js` holds the same **354** assertions — four were retargeted in place, none added or removed:
   - tabpanel count now scopes to `id="screen-*"` so the four modal panels cannot be mistaken for a seventh app screen;
   - `At >768 the frame becomes a three-cell grid — brand | nav | utility, capped at 1180`;
   - `The viewport spans all three cells below the bar` (`1 / 4`);
   - `The desktop container — 1180 cap, 32px sides`.

### Gates run
- `git diff --check` — clean.
- `node --check` — `api/quick-inquiry.js`, `assets/js/app.js`, `scripts/test-quick-inquiry.js`, `scripts/audit-responsive.mjs`, `server.js`.
- `npm test` — 36 quick-inquiry checks: four byte-exact `notes` strings, `email: ""` when omitted, honeypot, malformed/quoted/non-https catch URLs, no-secret header, 429 ×2, 400 fields, error sanitisation, test isolation.
- `npm run check` — **354/354**.
- Hygiene greps over the diff — `.dark` 0, `rounded-none` 0, `x-terminal-key` 0, new `setTimeout` 0.
- Runtime smoke against `npm run dev`: 200 + `SC-2027-…`, 400 with a field map, honeypot silent 200, GET 405, throttle firing at the 7th post in a minute.
- Playwright matrix (390×844, 768×1024, 1440×900) ships as `scripts/audit-responsive.mjs`; it cannot run inside this sandbox (no browser, and egress is limited to github/npm/pypi), so it is for the operator's machine or CI: `npm i -D playwright && npx playwright install chromium && node scripts/audit-responsive.mjs`.

---

## Cleanup micro-pass — "Seat request received" + pre-JS countdown fallback
Date: 2026-12-26 · Branch: `arena/e136786c-saturdaycreators` → `main`

### What changed

- **`index.html:696`** — the done screen headline reads `Seat request received`, matching what the flow actually is: an acknowledgement, not a booking.
- **`assets/js/app.js:80`** — the tab-bar kicker for the `done` screen carries the same wording.
- **`TERMS.md:57` → `terms.html:94`** — the legal page quotes the on-screen string, so the source markdown was updated and the page regenerated with `node scripts/build-docs.js` rather than hand-editing the generated file. `scripts/check.js` §21 re-renders `TERMS.md` and compares bytes, so a hand-edit would have shipped a STALE page.
- **`index.html:269`** — `#countdownTerm` now holds `Opens Jan 9, 2027 · 9:00 AM PHT` as the pre-JS fallback, so a visitor with scripting off still sees the opening date and time zone. The inline sync hydrator (`2027-01-09T09:00:00+08:00`) is untouched, and `app.js:1011-1014` still replaces the line with the rolling calendar label (`Creative Writing · Jan 9`) on boot.

### Deliberately unchanged

`52fr 48fr` hero split, `Optional (typical ages 8–16 for Grades 4–10).`, `.qi-fab` `calc(76px + env(safe-area-inset-bottom, 0px))`, `MAX_PER_WINDOW = 6`, and the five internal docs (`README.md`, `HANDOVER.md`, `TEMPLATE.md`, `TERMS.md` prose beyond the quoted string, `DEPLOY.md`).

### Gates run

- `git diff --check` — clean. `node --check assets/js/app.js` — 0 errors.
- `npm test` — **39/39**.
- `npm run check` — **354/354**, assertion count unchanged; `samples/` restored afterwards.
- Hygiene greps over the diff — `.dark` 0, `rounded-none` 0, `x-terminal-key` 0, no new `setTimeout`, no new comments.

---

## Layout micro-pass — hero column gap, header measure, floating-pill clearance
Date: 2026-12-26 · Branch: `arena/d111e8e1-saturdaycreators` → `main`

### What changed

- **Hero gap at ≥768 — `.hero__col`.** `#screen-home` used six row tracks (`intro / facts / pair / cd / promo / footnote`) with the artwork spanning the first five. A spanning item inflates the tracks it crosses, so whenever the art column was taller than the copy above it, that slack was handed to the copy rows and — with `align-items: center` — split above and below each element. That is the hole that opened under the subtitle, above the 2×2 facts. The copy now lives in one wrapper (`.hero__intro` + `.pad` + `.home-foot`), the grid is a single row of `52fr 48fr` with `"col art"`, and the column is `display: flex; flex-direction: column; gap: 14px; align-self: start`. `display: contents` on `.pad` and `.home-foot` keeps every element where it was in the DOM order, so the rhythm is the flex gap alone. The art card gets `align-self: start` and `position: sticky; top: 16px` so both columns start at the same edge and the artwork stays with the reader while the copy scrolls. Below 768 `.hero__col` is `display: contents` — the phone layout, including the landscape `intro | art` split and the absolutely parked closing band, is untouched.
- **Header measure.** `.pad` and `.wizard` capped at 960 from 768 up, while the bar lives in a `.phone` capped at 1180 — between 960 and 1180 the brand, the tabs and the Quick Inquiry pill sat outside the content edges. Both containers now cap at 1180 at ≥768, matching the bar and the ≥1024 desktop container. Side insets were already aligned (24px at ≥768, 32px at ≥1024 on both the bar and the pad).
- **`.fs-toggle` hidden at ≥1024** — desktop keeps the first-gesture fullscreen path; the pill is only useful on a phone.
- **Floating pill overlap on phones.** `#screen-home`, `#screen-terms`, `#screen-fees` and `#screen-help` scroll themselves, and their content used to end 44px above the container foot while `.qi-fab` occupies up to 120px and the tab bar 60px. They now carry `padding-bottom: calc(140px + env(safe-area-inset-bottom, 0px))` under 768, so the Early Bird card and the CSDA · Baguio footnote clear both. `#screen-enroll` is excluded — the wizard owns that space.
- **Active tab.** The Enroll tile is a filled berry block in both bars, so it read as the selected tab on every screen. `.tab.is-active` now draws a 22×3 berry underline bar (white over the Enroll tile), so the selected screen is unmistakable beside a permanent CTA. The cue is deliberately a bar and not a font weight: the bottom nav is `repeat(5, 1fr)` but the top bar is `repeat(5, auto)`, so bolder text would have widened the active tab and shifted its neighbours on every switch. No JS change was needed — `app.js` already paints `is-active` from `data-screen-go === screen`.

### check.js retargets (count still 354)

Three assertions moved with the layout, none added or removed: the tablet container cap 960 → 1180; the ≥768 hero split now asserts `grid-template-areas: "col art"` and the 14px flex column instead of the six-row `"intro art" … "footnote footnote"` stack; the dissolve assertions dropped their `>` combinators now that the wrapper sits between.

### Gates run

- `git diff --check` — clean. `node --check` — `assets/js/app.js`, `scripts/check.js`.
- `npm test` — **39/39**. `npm run check` — **354/354**, then `samples/` restored.
- Hygiene over the diff — `.dark` 0, `rounded-none` 0, `x-terminal-key` 0, no new `setTimeout`, no new comments (two existing ones corrected because they described the old grid), no new icon or animation libraries.
- `index.html` tag balance verified programmatically: div 121/121, section 11/11, button 32/32, form 2/2, fieldset 5/5, label 40/40. `#screen-home` has no direct-child selectors left in the stylesheet, and no JS queries the moved nodes.
- Runtime: dev server serves the wrapper and the new rules; `POST /api/quick-inquiry` still returns `200` + `SC-2027-…`.

---

## Option B desktop layout — text top nav, panoramic hero banner, 3-card bento
Date: 2026-12-26 · Branch: `arena/e7017d84-saturdaycreators` → `main`

### What changed

- **Top bar is words, not icons (≥768).** `.tabbar svg { display: none }` and the five tabs become `font-size: 15px; font-weight: 600; padding: 10px 14px; min-height: 44px; white-space: nowrap` on a `grid-auto-flow: column` rail, so brand | tabs | Quick Inquiry sit on one centred 1180 row. The icons stay in the DOM — only the gate hides them — so the ≤767 icon-and-label bar is byte-identical. `grid-template-columns: repeat(5, auto)` → `grid-auto-flow: column` because an auto track per tab no longer has to size an icon column.
- **One emphasis, not two.** The Enroll tile keeps its berry fill below 768 (where it is the bar's primary action) and loses it above: `.tab--cta, .tab--cta span, .tab--cta.is-active, .tab--cta.is-active span { background: none; color: var(--muted) }`, with the active state painted in `--green` and marked by the same 26×2.5px underline the other tabs use. Two berry cells used to read as two selected screens at once. The fill now belongs to `#quickInquiryPill` alone: `height: 44px; padding: 0 18px; border-radius: 10px; font-size: 14px; font-weight: 600; align-self: center; justify-self: end; flex: none` — it was `min-height: 44px` with no `align-self`, so `.phone`'s 64px row track stretched it into a slab.
- **Panoramic hero banner.** `#screen-home` from 768 is one `repeat(12, minmax(0, 1fr))` grid instead of `52fr 48fr` / `"col art"`. The copy (`.hero__intro` r1, `.cta-pair` r2) takes tracks 1–6 and the artwork (`.hero__stage`) spans rows 1–2 of tracks 7–12, and a new `<div class="hero__banner" aria-hidden="true">` — placed rows 1–2 / columns 1–12, `border-radius: 20px`, paper fill, `pointer-events: none` — paints the single rounded card behind them. 36px/40px insets are the two cells' own padding; the 32px inner separation is the 20px column gap plus the 6px each cell turns back. `grid-template-rows: none` and `grid-template-areas: none` are required, not decoration: the landscape block's `auto minmax(0, 1fr)` / `"intro art" "pad art"` template reaches desktop (monitors are landscape) and would otherwise stretch the plate to the viewport foot.
- **Why a placed plate and not a `.hero__banner` wrapper.** The phone order is art → intro → facts → CTA. A wrapper around the copy plus the CTA necessarily lifts the CTA above the facts in the source, and `display: contents` restores the boxes but not the order — the facts sit in `.pad`, so no `order` value can cross that boundary. Placing the bands directly on the landing grid gives the identical desktop composition with every mobile node exactly where it was. The two new elements (`.hero__banner`, `.promo-card__foot`) are `display: none` in the base sheet, so below 768 they generate no boxes at all.
- **3-card bento row.** Below the plate: facts (`.stat-grid--facts`, 2×2, `tabular-nums`), the countdown (`#countdown`, unstyled change — it is already the dark forest-teal card) and the Early-Bird card, `align-items: stretch` so all three share the tallest cell's height. Two-up from 768 (6+6, offer full width beneath), three-up from 1024 (4+4+4). `row-gap: 0` with each band owning its `margin-top` means the hidden `#lateNotice` collapses instead of leaving a ghost row. The footnote keeps its own centred row below the grid.
- **Promo card detail.** `<span class="promo-card__foot">First-session test drive available · ₱1,000</span>` — hidden in the base sheet, and at ≥768 the card is `flex-wrap: wrap` so the line breaks under the tag/body/chevron row. The chevron was already there.

### check.js retargets (count still 354)

Two assertions moved with the layout, none added or removed. The ≥768 hero pin now asserts the twelve tracks, the 20px plate on rows 1–2 and the three-up bento, replacing the `52fr 48fr` / `"col art"` / flex-`.hero__col` clauses it used to need. The "Enroll tile is flat in both bars" pin keeps its phone-side clauses and gains the desktop ones: hidden tab icons, the transparent `.tab--cta` override and the 44px / `0 18px` / 10px pill — one emphasis per bar, in both bars.

### Gates run

- `npm test` — **39/39**. `npm run check` — **354 ✓ / 0 ✗**, then `samples/` restored (`git status` clean of it).
- `node --check assets/js/app.js` and `scripts/check.js` — no errors. `app.js` is untouched: `is-active` was already painted from `data-screen-go === screen`, so no JS was needed for the nav.
- `git diff --check` — clean. Hygiene: `.dark` 0, `rounded-none` 0, `x-terminal-key` 0, `setTimeout` 0 in the stylesheet (5 in `app.js`, unchanged), no new icon or animation library, no net new comments (`/*` openers 197 → 197 in the stylesheet, 2 → 2 in the page, 94 → 94 in `check.js`).
- Every changed stylesheet line was attributed to its enclosing `@media`: 143 lines in `(min-width: 768px)`, 17 in `(min-width: 1024px)`, and 4 in the base — the single `.hero__banner, .promo-card__foot { display: none }` hook. Nothing reachable below 768 was rewritten.
- Cascade audit of the landing grid at both gates (tracks read back out of the shipped CSS, comments stripped): no two bands share a cell; the plate's 24 cells hold banner content only; the bento resolves 6+6 then 4+4+4 on one row. Equal heights come from grid stretch, and `#screen-home .home-foot .promo-card` had to be used as the selector because the base `#screen-home .home-foot .promo-card { margin-top: 0 }` outranks a plain `#screen-home .promo-card`.
- Runtime: dev server on :8000 serves the plate, the foot line and all new rules; `POST /api/quick-inquiry` → `200 {"ok":true,"reference":"SC-2027-TMSIT9O2","delivered":false}` (no SMTP creds in the sandbox, as before).

---

## Ultrawide container (1320px), 4-term preview strip, bento card 3 polish
Date: 2026-12-26 · Branch: `arena/79e05f29-saturdaycreators` → `main`

### What changed

- **Container cap steps to 1320 at ≥1280.** A new `@media (min-width: 1280px)` block lifts `.phone`, `.pad`, `.wizard` and `#screen-home` from 1180 to 1320 together, so the header frame and the content measure stay on one edge and a 1440px monitor stops throwing ~130px per side away. 768–1279 is untouched at 1180. Nothing in the sheet capped anything wider than 1180 (`.app-shell` is `display: grid; place-items: center` with no max-width), and `.stack .pad { max-width: 600px }` still outranks the new `.pad` rule, so the push view is unaffected. Widening the plate without widening the artwork would have re-opened the old dead-gutter complaint, so the same gate carries `#screen-home .hero__stage { width: min(100%, 660px) }` and `#screen-home .hero__art { max-width: 620px }` — in the 1280 block, which is why the pin that requires `max-width: 500px` inside the 768 gate stays green.
- **Four-term preview strip below the bento.** `<div class="term-strip" role="group" aria-label="The four terms">` with four `.term-chip` buttons (`c1`–`c4`, `data-screen-go="terms"`) sits as the last child of `.pad`, immediately before `.home-foot`: Term 1 · Jan 9 – Mar 6, 2027 — Creative Writing / Zines & Journals, Term 2 · Mar 13 – May 15, 2027 — Illustration / The Gallery, Term 3 · May 22 – Jul 17, 2027 — Bookreative! / Story Bible, Term 4 · Jul 24 – Sept 18, 2027 — Graphic Design / GRADSHOW!. Every string was read back out of the shipped Terms table (`index.html:1110-1113`) and the JSON-LD `hasCourseInstance` dates, and the year is kept so no date on the page disagrees with another. `data-screen-go` is handled by delegation (`app.js:160`, `e.target.closest`), so no JS change was needed and `app.js` stays untouched.
- **New classes, not `.term-card`.** `#termGrid` on the Terms screen is rendered by `app.js` from `PROGRAM.terms` with live phase state (`term-card--locked`, `term-card__status--soon`). Static markup wearing that class would have shipped four cards claiming an enrolment state nobody computed, so the strip gets its own `.term-strip` / `.term-chip` — a date key, the discipline in that term's existing colour (`--berry` / `--ember` / `--amber` / `--teal`, the same mapping as the hero chips), and the output line. It also keeps the `.term-grid` 2-up/4-up pins out of the blast radius.
- **Rows.** 12-column landing grid, so the strip is a placed band rather than a wrapper's child: ≥768 gives `facts | countdown` (r4), offer (r5), strip (r6, `repeat(2, minmax(0, 1fr))`, 16px), notes (r7), footnote (r8); ≥1024 gives the three-up bento (r4), strip (r5, `repeat(4, minmax(0, 1fr))`), notes (r6), footnote (r7). `row-gap: 0` still means a hidden `#lateNotice` collapses to nothing.
- **Bento card 3.** `#screen-home .home-foot .promo-card` gains `justify-content: space-between; gap: 10px`, and `.promo-card__foot` drops `margin-top: 10px` → `margin-top: 0`: the card stretches to its row's height, so space-between pushes the test-drive line to the card foot and the gap alone separates it — previously margin and gap stacked and the middle of the card hung open. The `.hero__badge` needed no change: it is `display: none` in the base sheet and `inline-flex` with `left: auto; right: 16px; bottom: 16px` inside `.hero__stage { position: relative; overflow: hidden }` from 768 up.
- **The stale comment went with it.** `index.html` carried *"The term boxes that used to live here are gone: the Terms tab is the dedicated place for the calendar"* directly above the insertion point. Rewritten in place to describe a preview rather than a calendar — enrolment state and prices are still decided only on the Terms tab.

### check.js — unmodified

All three `1180px` assertions read the block they belong to (`.phone`/`.pad` in `(min-width: 768px)`, `.pad` in `(min-width: 1024px)`), and `blocks()` matches the media prelude by substring, so the new `(min-width: 1280px)` gate is invisible to them. 354 assertions, same labels, no retargets.

### Gates run

- `npm test` — **39/39**. `npm run check` — **354 ✓ / 0 ✗**, then `samples/` restored; `git status` shows only `index.html` and `assets/css/style.css` (plus this log).
- `node --check` on `app.js` and `check.js` — clean. `git diff --check` — clean. Hygiene: `.dark` 0, `rounded-none` 0, `x-terminal-key` 0, `setTimeout` 0 in the stylesheet, no new libraries.
- Comments: `/*` 197 → 197 (stylesheet), `<!--` 58 → 58 (page). The first pass added a `/* ── Ultrawide container ── */` marker; it was dropped and the ≥1024 measure comment — which still read "1140 cap" while the rule said 1180 — was corrected in place to document the step instead.
- Every changed stylesheet line attributed to its gate: 53 in `(min-width: 768px)`, 18 in `(min-width: 1024px)`, 12 in `(min-width: 1280px)`, 2 in `(min-width: 768px) and (hover: hover)`, and **3 in the base** — all three are the `.hero__banner, .promo-card__foot, .term-strip { display: none }` hook. Nothing reachable below 768 was rewritten, and the strip generates no box there.
- Cascade audit at ≥768 / ≥1024 / ≥1280 with the sheet's own values (selector lists split, comments stripped): no two bands share a cell, the plate's 24 cells still hold banner content only, occupied rows are 1–8 / 1–7 / 1–7, and the strip resolves 2-up then 4-up.
- Tags balanced: div 123/123, button 36/36, span 150/150, section 11/11, figure 1/1, svg 32/32, p 65/65. Each term date now appears exactly twice in the page (strip + Terms table).
- Runtime: dev server serves the strip before `.home-foot` and every new rule; `POST /api/quick-inquiry` → `200 {"ok":true,"reference":"SC-2027-B1QNWAYB","delivered":false}` (no SMTP creds in the sandbox, as before).

---

## `#screen-home` v1.0 storytelling flow — five bands, early bird to 3 January 2027
Date: 2026-11-29 · Branch: `arena/6554b495-saturdaycreators` → `main`

### What changed

- **The cutoff never lived in `app.js`.** The brief assumed one constant in the app script; the date is actually configuration, in four places in `data/program.js`: `terms[0].earlyBirdUntil` (L196) and `fees.earlyBird.deadline` / `.deadlineLabel` / `.note` (L426–428). `app.js:701` writes `#promoNote` from `PH.earlyBird(activeTerm()).closesOn`, `:757` writes `#phSave` from `fees.earlyBird.deadlineLabel` and `:813` the Fees sentence from the same field, so editing only the page would have left the visible date on 27 December *and* `lib/quote.js:161` refusing the ₱4,420 from 28 December. All four values moved to `2027-01-03` / `January 3, 2027`; `app.js` is byte-identical to the previous commit, and so are `lib/`, `api/` and `tests/`.
- **Term 1's window is pinned, not computed, and stays pinned.** `Phase.earlyBird` derives Terms 2–4 as *published + 15 days*, but Term 1's `earlyBirdUntil` is hard-set because it was already advertised; the comment above it claimed the pin "keeps the date families saw", which the extension makes false, so it now says the pin was extended once to 2027-01-03. Read back out of the engine: `open` on 2027-01-02 and 01-03 (`closesOn: '2027-01-03'`, `daysLeft` 1 → 0), `closed` on 01-04. The prices (`₱4,420` / `₱780` / `15%` / `₱5,200` / `₱1,000`), the fee arithmetic and the Term 1 start of 9 January 2027 are untouched.
- **One consequence, stated:** 3 January sits inside the 7-day late-enrolment notice window (2–8 January), so on 2–3 January the landing shows "late enrolment" beside an early-bird price. That is the intended overlap — both states are true — and needed no change to `Phase`, `Quote` or the notice renderer.
- **Band 1 · panoramic hero.** `#homeTitle` became the idea (`The world is full of ideas.`) with a new berry italic `.hero__answer` (`Let's make something of them.`) under it, a plain-language `.hero__sub`, the existing four `.hero__chips` (Write it / Paint it / Book it / Design it) and a new `.hero__modality` qualifier (`Ages 8–16 (Grades 4–10) · Saturdays, 9 AM–12 NN · Baguio · No payment required to inquire`). The programme name moved up into `.hero__kicker` so the `aria-labelledby="homeTitle"` headline and the SEO headline still both name the programme. The button is now `Reserve a Creative Seat →` (`data-screen-go="enroll"`), the secondary `Explore the 4 terms →` (`terms`) stays, and `.hero__banner` / `.hero__stage` / `.hero__badge` keep their plate, uncropped `contain` artwork and bottom-right credit.
- **Bands 2–4 · the editorial middle.** `.home-promise` (heading + italic promise line + three `.value-card`s: Creative Thinking & Problem-Solving, Real, Tangible Outputs, Confidence & Steady Progress), `.worlds-head` + the existing `.term-strip` promoted into Band 3 — each `.term-chip` gained a `01 — WRITE IT` style kicker and a new `.term-chip__d` description line while keeping its `c1`–`c4` colour, `data-screen-go="terms"` and exact dates/outputs — and `.home-why` (credibility line + three `.why-pillar`s + `Cordillera School of Digital Arts · Holy Ghost, Baguio`). No second term grid was added: one screen, one set of dates.
- **Band 5 · the practical row.** `#homeFacts`, `#countdown` (still hydrated inline from `2027-01-09T09:00:00+08:00`) and `.promo-card` now close the page: 6+6 with the offer full width at ≥768, then a true three-up bento at ≥1024 with `align-self: stretch` and `min-height: 0` on all three cells so they end level. The refund fact the brief wanted in card 1 went into `.promo-card__foot` instead — `#homeFacts` is re-rendered from `PROGRAM.atAGlance` by `renderFacts()` at boot, so a static fourth stat there would flash and disappear.
- **Rows.** ≥768: intro r1 `1/7`, cta r2 `1/7`, notice r3, promise r4/6, worlds-head r6, strip r7 (2-up), why r8, facts r9 `1/7`, countdown r9 `7/13`, offer r10, notes r11, footnote r12. ≥1024: facts `1/5`, countdown `5/9`, offer r9 `9/13`, strip r7 4-up, notes and footnote r10. Everything is placed numerically inside the later width gates, and `grid-template-areas: none` stays on `#screen-home` at ≥768, because the unguarded `@media (orientation: landscape)` block still writes named areas. The plate remains `grid-row: 1 / 3` — a decoration over the hero only, never a parent.
- **Mobile.** Bands 2–4 are `display: none` under 768 in *landscape* (new `(orientation: landscape) and (max-width: 767px)` gate), so a landscape phone is pixel-for-pixel what it was. Portrait phones keep the existing order — facts, CTA, notice, countdown, offer, footnote — and gain the three story bands after the countdown, single column, which is what forces the artwork's floor: `#screen-home .hero__stage` went from `min-height: 0` to `clamp(120px, 24dvh, 200px)`, because with a taller `.pad` the flex shock absorber would otherwise shrink the illustration out of the fold entirely. The ≥1024 plate cell is now `width: 100%` with the art at 560px so the picture keeps the majority of the fold; the ≥1280 gate (1320 cap, 660px stage, 620px art) is unchanged.

### check.js — six pins retargeted, none added or removed

Three were behavioural and would genuinely have failed: the §9 promo clock (`Open before January 3, 2027` / `Still open on January 3, 2027` / `Closed on January 4, 2027`) and the two §10 boundary pins (`ebOn(T1, '2027-01-03').open && !ebOn(T1, '2027-01-04').open`, `!Quote.earlyBirdOpen(on('2027-01-04'), T1)`). `2027-01-15` still tests a closed promo and was left alone. Three were layout/label pins: the twelve-track pin now asserts bands 2–4 sit between the hero and a bento on row 9, the facts pin also asserts Band 5's `align-self: stretch`, and the CTA/door pins assert the new headline, answer line, band headings and the 2-up → 4-up worlds row plus the landscape guard. 93 `ok(` calls, **354 assertions** — same total as before the change.

### Gates run

- `NODE_ENV=test npm test` — **39/39**. `npm run check` — **354 ✓ / 0 ✗**, then `samples/` restored; `git status` shows only `index.html`, `assets/css/style.css`, `data/program.js`, `scripts/check.js` and this log.
- `node --check assets/js/app.js` and `scripts/check.js` — no errors. `git diff --check` — clean. Hygiene: `.dark` 0, `rounded-none` 0, `x-terminal-key` 0, `setTimeout` 0 in the stylesheet, no new icon or animation library, no `December 27` / `2026-12-27` left in `index.html`, `data/program.js` or `assets/js/app.js`, and `samples/` never carried that date so no fixture needed rebuilding.
- Comments: `/*` **197 → 197** in the stylesheet, `/*` 94 → 94 in `check.js`, `<!--` **58 → 57** in the page. The one lost pair is the retired *"The way to a person, with the number and the names on screen"* note above the contact card that no longer exists; its slot was reused to document the editorial middle, and the stale *"Term 1 … keeps the date families saw"* note in `data/program.js` was rewritten in place instead of dropped. The first pass added a comment above the artwork floor — it was deleted and the information folded into the existing R35 `#screen-home` overflow note.
- Every changed stylesheet line attributed to its gate: 188 added lines in the base sheet (the new band block, `.hero__answer` / `.hero__sub`, the artwork floor, the wide-only hook), 53 in `(min-width: 768px)`, 26 in `(min-width: 1024px)`, 6 in the new `(orientation: landscape) and (max-width: 767px)` guard; the `(min-width: 1280px)` gate and `@media print` are untouched. Removed: 12 lines in `(min-width: 768px)` (mostly the duplicate `.term-chip` typography and the four `#screen-home .term-chip.cN` colour rules, which now live in the base sheet and apply at every width), 8 in `(min-width: 1024px)`, 8 in the base.
- Cascade audit at ≥768 / ≥1024 with the shipped values, comments stripped: occupied rows are 1–12 and 1–10, no two bands share a cell, the plate's rows 1–2 hold hero content only, the bento resolves 6+6 then 4+4+4 on one row, and the `.value-grid` `auto-fit minmax(220px, 1fr)` measures 3-up at 768 and 4-orphan-free at 1180. `#screen-home .home-foot .promo-card` (3 ids) is still the selector used, because a plain `#screen-home .promo-card` loses to it.
- Tags balanced in the restructured section: div 33/33, p, h1–h3, button, span, figure, script all paired; 4 `.term-chip` with 4 `.term-chip__d`, 3 `.value-card`, 3 `.why-pillar`. Each of the four term date ranges now appears exactly twice in the page (Band 3 + the Terms table), and `January 3, 2027` appears once on the landing, once on Fees and once on the print page — matching the two places `app.js` writes it at boot.
- Runtime: dev server on :8000 serves the five bands in order (`B1 → facts → CTA → notice → countdown → B2 → B3 → B4 → offer → footnote`) and every new rule; `POST /api/quick-inquiry` → `200 {"ok":true,"reference":"SC-2027-RJXO6SF5","delivered":false}` — no SMTP credentials in the sandbox, as before, and the endpoint itself was not modified.

---

## Minimal high-conversion `#screen-home` — middle bands removed, worlds copy trimmed, bento foot padded
Date: 2026-12-26 · Branch: `arena/360d6be0-saturdaycreators` → `main`

### What changed

Three files, net **−153 lines** (`index.html` 1235→1192, `assets/css/style.css` 6770→6656, `scripts/check.js` 1904→1908). `data/program.js`, `assets/js/app.js`, `api/`, `lib/`, `tests/`, `TERMS.md` and `terms.html` are not in the diff — the `January 3, 2027` cutoff shipped in the previous merge and needed nothing here (3 references still in the page, 0 `December 27`).

- **A · One crisp line.** `.hero__sub` went from a 5-unit sentence about young minds to `Hands-on Saturday creative studio for Grades 4–10 (Ages 8–16) in Baguio & Online.` Because that line now states ages and grades, `.hero__modality` was *shortened rather than deleted* — `Saturdays, 9 AM–12 NN · Baguio & Online · No payment required to inquire` — which also keeps `check.js:1786`'s `(/class="hero__modality"|class="fees-modality"/g).length === 2` honest instead of silently dropping to 1. `THE WORLD IS FULL OF IDEAS.` / `Let's make something of them.`, the four pills, `Reserve a Creative Seat`, the `No payment here … 50% refund before the 3rd session.` note and the uncropped `hero-bookreative.webp` with its `Crafted by CSDA Baguio` badge are untouched.
- **B · Both essay strips deleted.** The whole `.home-promise` block (heading + `.band-head__l` + 3 `.value-card`s) and the whole `.home-why` block (credibility line + 3 `.why-pillar`s + `.home-why__who`) left the page, together with every rule that styled them. Four of those rules were **grouped selectors sharing a surviving half**, so they were split, not removed blindly: `.home-promise, .worlds-head, .home-why { margin-top: 26px }` became `.worlds-head { margin-top: 26px }`, and `.band-head__t` (base + `#screen-home` at ≥768) stays because the worlds heading still wears it — only `.band-head__l` died. `.value-grid/.why-grid`, `.value-card/.why-pillar`, `.value-card__t/.why-pillar__t` and `.value-card__b/.why-pillar__b` were pairs of each other, so all eight base rules and the two ≥768 column rules went as one unit; `grep` finds zero residual references to any deleted class in either file. `#screen-home` now flows hero → worlds → practical.
- **C · One punchy line per world.** Each `.term-chip__d` is now a single sentence (57 chars at most, down from 149): *Turn raw ideas into original stories and comic strips. / Draw expressive characters, creatures, and visual worlds. / Write, illustrate, and hand-bind your own Story Bible. / Craft bold posters, logos, and visual brand marks.* The `01 — WRITE IT` kickers (uppercased by `.term-chip__k`, not by the markup), the discipline names, the `c1`–`c4` colours, `data-screen-go="terms"` and the exact `Jan 9 – Mar 6 · Zines & Journals` … `Jul 24 – Sept 18 · GRADSHOW!` lines are unchanged, so the strip is still the only date list on the landing.
- **D · The foot was the real bug, not a row number.** At ≥768 both `#screen-home .pad { display: contents }` and `#screen-home .home-foot { display: contents }` generate **no box**, so `.pad`'s `padding: 18px 18px 30px` and `.home-foot`'s `padding: clamp(6px, 1dvh, 16px) 18px …` disappear with them; the only bottom padding in the sheet was `@media (max-width: 767px) { #screen-home, #screen-terms, #screen-fees, #screen-help { padding-bottom: calc(140px + env(safe-area-inset-bottom, 0px)) } }`. On a 768×1024 or 1440×900 viewport the last placed row — `.home-foot .footnote` — therefore ended flush against the edge of a `height: 100%; overflow-y: auto` scroll box, which reads as the bento clipping and the foot crowding. Fix: `#screen-home` carries the air its children can no longer hold, `padding-bottom: 48px` at ≥768 and `56px` at ≥1024, both added inside the existing `#screen-home` rules. The `<768` `140px` rule is byte-identical. The trio keeps `align-self: stretch; min-height: 0` at ≥1024, and no card in the row has `overflow`, so equal heights come from grid stretch rather than a clipped fixed height.
- **Rows renumbered with the empty bands gone.** ≥768: intro r1 `1/7`, cta r2 `1/7`, notice r3, `.worlds-head` **r4**, `.term-strip` **r5** (2-up), facts **r6** `1/7`, `#countdown` **r6** `7/13`, promo **r7** `1/13`, notes r8, footnote **r9**. ≥1024: facts `1/5`, countdown `5/9`, promo **r6** `9/13` — a true three-up on one row — strip r5 (4-up), notes r8, footnote r9. Occupied rows are now 1–9 and 1–9 with no gaps left behind by the deleted elements, and the placement is still numeric inside the later width gates because the unguarded `@media (orientation: landscape)` block keeps writing named areas; `grid-template-areas: none` on `#screen-home` at ≥768 stays.
- **Landscape guard shrunk.** `(orientation: landscape) and (max-width: 767px)` now hides `#screen-home .worlds-head, #screen-home .term-strip` only — a landscape phone is exactly what it was before this task, and portrait phones keep the worlds band as one column after the countdown. The `#screen-home .hero__stage { min-height: clamp(120px, 24dvh, 200px) }` floor from the previous merge stays, since the worlds band still lengthens the phone flow.

### check.js — six clauses retargeted, total still 354

Nothing added or removed — `ok(` occurrences 310 → 310 (215 at line start), **354 assertions** both before and after, 1904→1908 lines. The `/* v1.0 storytelling flow */` prose was rewritten in place to describe the three-band map and *why* the container now pads itself. Retargets: `.home-promise … grid-row: 4 / 6` → `.worlds-head … grid-row: 4`; `.home-why … grid-row: 8` → `@media (min-width: 768px) #screen-home { … padding-bottom: 48px }`; the promo pin moved `grid-row: 9` → `6` and gained `.home-foot .footnote { grid-row: 9 }`; the two deleted HTML headings became the new `.hero__sub` and `.hero__modality` lines; `.term-strip grid-row: 7` → `5` plus assertions on the first and last trimmed descriptions; `.value-grid { …auto-fit minmax(220px, 1fr) }` → `@media (min-width: 1024px) #screen-home { … padding-bottom: 56px }`; and the landscape-guard clause now matches `#screen-home .worlds-head,`. The `Four creative worlds. One big adventure.` clause and the ≥1024 `repeat(4, minmax(0, 1fr))` clause survived untouched.

### Gates run

- `NODE_ENV=test npm test` — **39/39**. `npm run check` — **354 ✓ / 0 ✗**, then `git checkout -- samples/`; `git status` shows only `index.html`, `assets/css/style.css`, `scripts/check.js` and this log.
- `node --check assets/js/app.js` — no errors (file untouched). `git diff --check` — clean. Hygiene: `.dark` 0, `rounded-none` 0, `x-terminal-key` 0, `setTimeout` 0 in the stylesheet, no new icon or animation library.
- Comments: `/*` **197 → 197** in the stylesheet and 94 → 94 in `check.js` (both files' totals verified against `git show HEAD:`), `<!--` **57 → 57** in the page. Every deletion removed comment-free rules; the only prose touched was rewritten in place.
- Every changed stylesheet line attributed to its gate: added 9 in `(min-width: 768px)`, 5 in `(min-width: 1024px)`, 1 in the landscape guard, 1 in the base (the `.worlds-head` split); removed 89 base, 34 in `(min-width: 768px)`, 4 in `(min-width: 1024px)`, 3 in the guard. `(min-width: 1280px)` and `@media print` are untouched, as is the `@media (max-width: 767px)` clearance block.
- Cascade audit with the shipped values, comments stripped: occupied rows 1–9 at both gates, no two bands share a cell, the plate holds hero content on rows 1–2 only, and the bento resolves 6+6 then 4+4+4 on row 6 — no browser in the sandbox, so 390×844 / 768×1024 / 1440×900 are reasoned from the merged cascade, not screenshotted.
- Markup integrity: a whole-document tag-stack walk reports **0 unclosed and 0 crossing elements**, matching `git show HEAD:index.html` exactly. (The first splice of `.home-why` left one stray `        </div>` behind, which the walk caught at line 359 before it could ship.)
- Runtime: dev server on :8000 → `200`, serving `padding-bottom: 48px` / `56px`, `.worlds-head` and `.term-chip__d`; `POST /api/quick-inquiry` → `200 {"ok":true,"reference":"SC-2027-LXJYP1FP","delivered":false}` — endpoint unmodified, no SMTP credentials in the sandbox as before.

---

## Landing secondary CTA removed — one primary CTA, no orphan styles
Date: 2026-12-26 · Branch: `arena/b88fecc3-saturdaycreators` → `main`

### What changed

Three files, net **−52 lines** (`index.html` 1192→1187, `assets/css/style.css` 6656→6607, `scripts/check.js` 1908→1910). `data/program.js`, `assets/js/app.js`, `api/`, `lib/` and `tests/` are not in the diff — no script ever referenced the button by id (navigation rides the delegated `data-screen-go`), so removing it needed no JS change.

- **HTML · the button and its comment.** `<button class="text-link" id="exploreTerms" …>Explore the 4 terms …</button>` (pre-edit `index.html:249-252`) is deleted, together with its preceding blank line. The `<!-- The two CTAs live as a pair … -->` comment above `.cta-pair` (pre-edit L232–234) was rewritten in place to name the one primary CTA — Reserve with its reassurance directly underneath — and to keep the Terms tab and the term strip named as the doors to the Terms screen. The `.cta-pair` wrapper and `.cta-pair__lead` stay exactly as they were (the ≥768 grid placement at `#screen-home .cta-pair` still needs the box), and the Reserve button, `.cta-note` and its refund line are byte-identical.
- **CSS · seven standalone blocks deleted, three grouped selectors trimmed.** Deleted whole: `#exploreTerms { white-space / text-wrap }`, the three `#screen-home .cta-pair #exploreTerms` padding steps (fluid `clamp(9px, 1.4dvh, 14px)`, then `8px` in the short-landscape gate, then `5px / 12px` in the ≤400px-height gate), and the `.text-link` family (`.text-link`, `.text-link svg`, `.text-link:hover svg`). Trimmed rather than deleted, because each shared a rule with a survivor: the `@media (min-width: 700px)` 460px cap, the portrait `margin-inline: auto` list, and the portrait `width: 100%` rule each lost only their `#exploreTerms` selector, keeping `.cta-pair__lead` at full strength in all three.
- **CSS · comments rewritten in place, none deleted.** The three comments that introduced the removed things now say so where they stood: the long-label wrap note above the deleted `#exploreTerms` rule and the `/* The home secondary action is a text link now … */` line above `.text-link` are tombstones in the sheet's usual voice, and the `/* ── The landing's two CTAs, as a pair ── */` header now introduces the one CTA. Three companion phrases that leaned on the removed button were corrected in the same pass — the `.cta-pair .cta-note` inline notes (flush to the button above; the `.pad` rhythm carries the distance below), the vertical-rhythm comment (the countdown now follows the CTA note on the same beat), and the portrait flex-item note (singular lead). `grep` finds zero residual `exploreTerms`, `text-link` or "Explore the 4 terms" references in `index.html` or the stylesheet.

### check.js — four clauses retargeted, total still 354

Nothing added or removed — `ok(` occurrences 310 → 310, `/*` 94 → 94, **354 assertions** both before and after, 1908→1910 lines. The §28 header comment and section label were rewritten in place ("the CTAs stand as a pair" → "the landing carries one CTA"). Retargets: §27's "a text link straight to the Terms screen" → no `#exploreTerms` / `.text-link` in the page, with Reserve and a `data-screen-go="terms"` door still present; §28's "wraps its two CTAs in the pair" → `.cta-pair` → `.cta-pair__lead` → `Reserve a Creative Seat`, with the id absent; §28's "pair stacks in the split" → no `#exploreTerms` / `.text-link` rules in the sheet, keeping both landscape negatives (no `flex-direction: row` split, no rail-cancelling margin) untouched; and §31's flow clause now pins the *absence* of "Explore the 4 terms" / `#exploreTerms` where it pinned their presence. Every other clause is byte-identical.

### Gates run

- `NODE_ENV=test npm test` — **39/39**. `npm run check` — **354 ✓ / 0 ✗**, then `git checkout -- samples/`; `git status` shows only `index.html`, `assets/css/style.css`, `scripts/check.js` and this log.
- `node --check scripts/check.js` — clean (`app.js` untouched). `git diff --check` — clean.
- Comments: `<!--` **57 → 57** in the page, `/*` **197 → 197** in the stylesheet and 94 → 94 in `check.js` (all verified against `git show HEAD:`). Every removed CSS rule was comment-free; every touched comment kept its opener and was rewritten in place.
