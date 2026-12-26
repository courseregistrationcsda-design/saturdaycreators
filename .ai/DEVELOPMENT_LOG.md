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

---

## Photo-backed home worlds + 1-click syllabuses, origin-aware back, unified Reserve CTA
Date: 2026-12-26 · Branch: `arena/c9a793de-saturdaycreators` → `main`

### What changed

Four files (`index.html` 1187→1216, `assets/css/style.css` 6607→6716, `assets/js/app.js` 2297→2338, plus this log). `api/`, `lib/`, `data/program.js`, `terms.html`, `privacy.html` and The-Terminal are not in the diff. Zero new comments in any code file — every file's comment-opener count is byte-for-byte its pre-task count (`<!--` 57, CSS `/*` 197, `app.js` `/*` 67, `check.js` `/*` 94); the one touched HTML comment (the worlds band) was rewritten in place. Zero `.dark`, `rounded-none` or `x-terminal-key`; `setTimeout` occurrences in `app.js` unchanged (5); no new image files — the cards reuse the exact `thumb`/`image` pair `#termGrid` already serves (`/assets/term-N-320.webp` + `/assets/term-N.webp`).

- **A · Photo-backed studio cards.** Each home `.term-chip` is now a miniature of its `#screen-terms` `.term-card`: a `.term-chip__art` frame (`aspect-ratio: 16 / 10`, `max-height: 190px`, `overflow: hidden`, the same `thumbDrift` treatment and top gradient as `.term-card__art`) carrying a discipline-toned pill top-left (`Term 1 · 01 — Write it` … `Term 4 · 04 — Design it`, toned via a new `--tone` per `.c1`–`.c4`, the same values as `PROGRAM.terms[].accent`) and a status pill top-right. The status text ships correct (`Now enrolling` / `Coming soon`) and is then hydrated at boot by `hydrateHomeStatuses()` through the same `statusLabel`/`phaseOf` pair the Terms grid uses, so it follows the phase engine rather than the static `status` string. The body (`.term-chip__body`, top-bordered in the term tone like `.term-card__body`) holds the discipline title (now uppercase 17px in the tone colour), the unchanged one-sentence hook, the date-and-schedule line (`Jan 9 – Mar 6, 2027 · Sat 9–12nn`, … `Jul 24 – Sept 18, 2027 · Sat 9–12nn`) and a solid tone badge (`Output: Zines & Journals` … `Output: GRADSHOW!`, uppercased by CSS). The old `.term-chip__k` in-body kicker is gone (its text moved into the photo pill), at base and in the ≥768 duplicate, and both `.term-chip` container copies (base + ≥768) became the padded-out card shell. Grid placement is untouched: 1 column below 768, `repeat(2, …)` at 768–1023, `repeat(4, …)` from 1024 — all three pins still pass byte-identical. `#screen-home` already scrolls itself (`overflow-y: auto`), so the taller band lengthens that scroll instead of clipping the practical row.
- **B · 1-click syllabus routing.** The four cards traded `data-screen-go="terms"` for `data-term="1"`…`"4"`, so the existing delegated `[data-term]` listener opens `openTerm(n)` directly — no intermediate overview, and no new listener. The Terms tab still carries `data-screen-go="terms"` and opens `#screen-terms` as before; deep links (`#term-2`) and the in-stack next-term swap are untouched.
- **C · Origin-aware back + unclipped stack header.** `openTerm` now records `stackOrigin` (`'home'` only when the underlying screen is Home, `'terms'` otherwise — deep links show Terms first, so they read as Terms) and writes it into the pushed header: the icon-only `#stackBack` became a text pill (`<span id="stackBackLabel">Back to Terms</span>` in markup, label + `aria-label` rewritten per open to `Back to Home` / `Back to Terms`), styled by a scoped `.app-bar--stack .app-bar__back` rule that leaves the main bar's icon button alone. Clicking it keeps the proven path in the normal case (`closeStack()` → `history.back()` → the origin screen still underneath, scroll position intact) and falls back to an explicit `show(stackOrigin, true)` only if the underlying screen somehow differs. At ≥768 the stack title got `min-width: 240px` and its two lines drop the nowrap/ellipsis treatment (`white-space: normal; overflow: visible; text-overflow: clip`), so `Term 1 · Now enrolling` / `CREATIVE WRITING` wrap whole instead of clipping to `NOW E` / `CREATIVE WI`. The redundant main-bar chevron is hidden on the root Terms screen too (`show()` now hides `#appBack` on home, done *and* terms) — Terms is a tab root like Home, and the logo and tab bar already go there.
- **D · One Reserve CTA, term preselected.** The enrol­lable branch's burgundy button now reads `Reserve a Creative Seat` (the old `Request this seat` string appears nowhere). The wizard has no per-term plan id — its plans are price plans — so preselection is recorded as state instead: the handler sets `wizard.termN = term.n` (generic for any enrol­lable Term 1–4; today that is Term 1, while Terms 2–4 still show the pool), preselects the one-term plan (`earlybird` while the window is open, else `single`) via `renderPlans()`, paints a `Term N · Title preselected` note into Step 2 (`#pickedTermNote`, hidden unless a term was picked), and only then `goFromStack('enroll')`. `termN` rides the device draft (`saveDraft`/`restoreDraft`) and is cleared with everything else in `resetWizard`, so a fresh enrolment after a submit starts clean and the initial `planId: null` / "Select a plan" contract is untouched. The pool form and the closed-term ("Enroll in Term N") paths are unchanged.

### check.js — four clauses retargeted, total still 354

Nothing added or removed — `ok(` 310 → 310, **354 assertions** both before and after. Retargets, each keeping its original pins and gaining the new ones: §27's header clause gained the `Back to Home` / `Back to Terms` labels and the `home || done || terms` chevron rule; §27's one-CTA clause gained `data-term="1"` / `data-term="4"` on the home cards (and that no `.term-chip` still routes to `terms`) while keeping the Terms-tab pin; §31's hero-CTA clause gained the detail-view `Reserve a Creative Seat` button, the absence of `Request this seat`, and the `wizard.termN` / plan preselection lines; §31's masthead-and-worlds clause gained the `.term-chip__art` frame (16/10 + `overflow: hidden`), the reused `term-1-320.webp` / `term-4.webp` sources, the hydrated `data-home-status` pill and the `Output:` badges — its `.term-chip__d` strings and all three strip-column pins are byte-identical.

### Gates run

- `NODE_ENV=test npm test` — **39/39**. `npm run check` — **354 ✓ / 0 ✗**, then `git checkout -- samples/`; `git status` shows only the four code files and this log.
- `node --check assets/js/app.js` and `scripts/check.js` — clean. `git diff --check` — clean. Hygiene greps: `.dark` 0, `rounded-none` 0, `x-terminal-key` 0 in all four files; `setTimeout` 0 in the stylesheet and unchanged (5) in `app.js`.
- Comment counts verified against `git show HEAD:` per file: `index.html` `<!--` 57 → 57, `style.css` `/*` 197 → 197, `app.js` `/*` 67 → 67, `check.js` `/*` 94 → 94 — zero new explanatory comments.
- Runtime: dev server on :8000 → `200`, serving all four `.term-chip__art` frames with `data-term="1"`…`"4"`, the `Back to Terms` default label and `#pickedTermNote`; all four reused images (`term-1-320`, `term-1`, `term-4-320`, `term-4`) → `200`. No browser in the sandbox, so the ≥768 title wrap, the 768–1023 two-row scroll length and the back-label swap are reasoned from the merged code paths, not screenshotted.

---

## Bottom bento clipping + footer overlap fixed at ≥768px
Date: 2026-12-26 · Branch: `arena/809d5958-saturdaycreators` → `main`

### What changed

Two files (`assets/css/style.css` 6716→6734, `scripts/check.js` 1921→1927, plus this log). `index.html` needed no wrapper — the `.pad`/`.home-foot` dissolve already puts the bento and the footnote directly on the `#screen-home` grid — and `assets/js/app.js`, `api/`, `lib/` and `data/program.js` are untouched, so the photo-backed worlds, the 5-tab navigation, the mobile `calc(140px + env(safe-area-inset-bottom, 0px))` clearance and the `January 3, 2027` early-bird cutoff are all exactly as merged. Zero new comments (`/*` 197 in the sheet and 94 in `check.js`, `<!--` 57 in the page, all verified against `HEAD:`); the only prose touched is one clause comment in `check.js`, rewritten in place.

- **Root cause.** The unguarded `@media (orientation: landscape)` block (written for sideways phones) still applies at desktop widths: it absolutely positions `.home-foot` (`position: absolute; right: 0; bottom: 0; width: min(46%, 420px)`) and clips `.pad` (`overflow: hidden`). At ≥768 both wrappers are `display: contents`, and the 768 rules replaced only their `display` — so in landscape the promo card and footnote were still being laid out from a floating bottom-right box that overlays the bento row, with the pill background from the landscape footnote rule on top. The squeeze side came from the implicit-row sizing: with no `grid-auto-rows` guarantee, the lowest rows were at the mercy of the container height instead of their content.
- **Rows size to content, never to the viewport.** The ≥768 `#screen-home` rule now carries `grid-auto-rows: max-content`, `height: auto` and an explicit `overflow-y: auto`, alongside the existing `grid-template-rows: none`, `align-content: start`, `padding-bottom: 48px` (and `56px` from 1024, both untouched). No `minmax(0, 1fr)` track exists in the ≥768 template (the landscape block's is overridden by the later `rows: none`), and the screen — still the `.screen` scroll box — scrolls past any row rather than squeezing it.
- **The wrappers stop clipping/positioning.** `.pad`'s dissolve rule gains `overflow: visible` and `.home-foot`'s gains `position: static`, each inside its existing rule, so nothing from the landscape block survives at ≥768 while the phone landscape layout (the block itself, and its pinned assertion) is byte-identical below 768.
- **The bento items expand to fit.** A new pair of rules in the 768 block gives the trio (`#screen-home` `.stat-grid--facts` / `#countdown` / `.home-foot .promo-card`) `height: auto; max-height: none`, and `overflow: visible` on the countdown and the promo card, so every line renders inside its card: the ₱4,420 / per-term facts, the full four-box DAYS/HRS/MIN/SEC countdown, and the Early Bird card with its `First-session test drive available · ₱1,000 · 50% refund before the 3rd session` foot inside the border. The facts grid keeps its base `overflow: hidden` radius clip (it clamps corners, not height; with auto height and max-content rows it cannot clip a line) — the one deliberate exception to a blanket overflow reset.
- **The footer takes the row under the bento.** The footnote moved from row 9 to the first row below the bento (row 8 at 768–1023, under the full-width offer on row 7; row 7 at ≥1024, under the three-up row 6 — the old seats/homeroom rows were already dead, no such elements exist in the page), with `margin-top: 28px` and `background: transparent` (the landscape pill tint cleared at ≥768). At 768×1024, 1024×768 and 1440×900 the cascade now reads identically in shape: hero rows, worlds, bento row(s) at max-content height, footnote 28px below on its own row, 48/56px of bottom air, scrolling inside `#screen-home` if the frame is shorter than the content.

### check.js — three clauses retargeted, total still 354

Nothing added or removed — `ok(` 310 → 310, **354 assertions** both before and after. The §29 plates clause gained the `grid-auto-rows: max-content` + `height: auto` + `overflow-y: auto` pins on the ≥768 `#screen-home` rule, its footnote pin moved `grid-row: 9` → `7` with `margin-top: 28px`, and its comment now says "the footnote on 7" in place; the "pad and closing band dissolve" clause gained the `overflow: visible` (`.pad`) and `position: static` (`.home-foot`) resets; the Band-5 clause gained the trio's `height: auto` / `max-height: none` and the countdown+promo `overflow: visible` pins. The landscape `position: absolute` pin for phones still matches the untouched landscape block.

### Gates run

- `NODE_ENV=test npm test` — **39/39**. `npm run check` — **354 ✓ / 0 ✗**, then `git checkout -- samples/`; `git status` shows only `assets/css/style.css`, `scripts/check.js` and this log.
- `node --check scripts/check.js` — clean (`app.js` untouched). `git diff --check` — clean. Hygiene greps: `.dark` 0, `rounded-none` 0, `x-terminal-key` 0; `setTimeout` 0 in the stylesheet.
- Runtime: dev server on :8000 → page and stylesheet `200`, serving `grid-auto-rows: max-content` and the 28px footnote margin. No browser in the sandbox, so 768×1024 / 1024×768 / 1440×900 are verified from the merged cascade (source order: the landscape block precedes the 768 block, and every landscape leftover that can reach the bento or the footnote now has a later ≥768 reset), not screenshotted.

---

## Terms tab removed (4-tab nav, always Back to Home) + promo chevron untangled
Date: 2026-12-26 · Branch: `arena/1fc02e3e-saturdaycreators` → `main`

### What changed

Four files (`index.html` 1216→1212, `assets/css/style.css` 6734→6739, `assets/js/app.js` 2338→2339, `scripts/check.js` 1927→1931, plus this log). `api/`, `lib/` and `data/program.js` are untouched. Zero new comments in any code file — `<!--` 57, CSS `/*` 197, `app.js` `/*` 67 and `check.js` `/*` 94 all verified against `HEAD:`.

- **A · The Terms tab is gone.** The `data-screen-go="terms"` button left the one `.tabbar` element that renders as the bottom bar below 768 and the sticky top row from 768, so both surfaces now carry the same four tabs — Home · Fees · Enroll · Help — beside the separate Quick Inquiry pill. `TAB_ORDER` lost `'terms'` with it (it was declared but had no other reader; arrow-key cycling on the Quick Inquiry tabs uses its own list). Nothing else in the bar moved: the mobile bar rebalances to four equal cells by flex, the desktop row keeps `justify-content: end`, and the Enroll tile treatment is untouched.
- **Routing fallbacks stay safe.** `#screen-terms` and its renderer stay in the page (`renderTermGridIfNeeded` still runs on the deep-link path), and the four photo-backed home cards still open `openTerm(1..4)` through the delegated `[data-term]` listener — that path never touched the tab. Two fallbacks were repointed: a `#terms` hash now routes to `#home` (`if (hash === 'terms') hash = 'home'` in `routeHash`, covering cold loads and `hashchange` into an open tab), and a `#term-N` deep link now shows Home underneath the pushed syllabus instead of Terms, so the screen beneath the stack is always the one the back pill names.
- **The back pill always says Back to Home.** `stackOrigin` is now unconditionally `'home'` (initial value and `openTerm` assignment), `backLabel` is the constant `'Back to Home'`, and the static markup default (`#stackBackLabel` text and `aria-label`) says the same — `Back to Terms` appears nowhere in `index.html` or `app.js`. The click handler's explicit-origin branch still covers the odd case (a legacy history entry that re-shows Terms underneath): it closes the stack and `show('home', true)`s. Browser-back and Escape still close the stack through history/popstate as before, landing on Home because that is now always the underlying screen.
- **B · The promo chevron stays on the text line.** Root cause was flex order, not wrapping of the glyph itself: in source order the card is tag → body → foot → chevron, and at ≥768 the foot takes `flex: 1 0 100%`, so the chevron wrapped to a third line of its own at the left. The ≥768 promo rules now sort it back inline — `order: 4` on `.promo-card__foot` (inside its existing rule) and a new `#screen-home .home-foot .promo-card > svg { order: 3 }` — so the row reads tag · price body · chevron, with the foot as the second full-width line inside the border, at 768–1023 and in the ≥1024 three-up cell alike. Below 768 nothing changed (the foot is hidden there and the chevron already sits inline), and the print rule that hides the chevron is untouched. The chevron itself stays: the whole card is the button, so it remains the affordance it always was, now on the right line.

### check.js — six clauses retargeted, total still 354

Nothing added or removed — `ok(` 310 → 310, **354 assertions** both before and after. Retargets: the top-row clause's label now says four tabs (its CSS pins are unchanged); the §27 header clause swapped its `/Back to Terms/` pin for the absence pin plus `stackOrigin = 'home'`; the "term boxes" clause label now says the home cards are the doors (pins unchanged); the one-CTA clause flipped its `/data-screen-go="terms"/` presence pin to an absence pin under a "no Terms tab" label; the tablist clause gained a count pin — exactly four `data-screen-go` buttons inside the `<nav class="tabbar">` segment — plus the `#terms` → `#home` hash fallback and the deep-link `show('home', true)`; and the closing-bands clause gained the promo `order: 4` / chevron `order: 3` pins. The "all six screens are tabpanels" assertion still passes untouched: `#screen-terms` remains a tabpanel element even though no tab reaches it.

### Gates run

- `NODE_ENV=test npm test` — **39/39**. `npm run check` — **354 ✓ / 0 ✗**, then `git checkout -- samples/`; `git status` shows only the four code files and this log.
- `node --check assets/js/app.js` and `scripts/check.js` — clean. `git diff --check` — clean. Hygiene greps: `.dark` 0, `rounded-none` 0, `x-terminal-key` 0 in all four files; `setTimeout` unchanged (5 in `app.js`, 0 in the stylesheet).
- Runtime: dev server on :8000 → `200`; the served tabbar carries exactly `home, fees, enroll, help`, no `data-screen-go="terms"` anywhere in the page, `#stackBackLabel` defaults to "Back to Home", all four home cards still carry `data-term="1"`…`"4"`, `#screen-terms` is still in the DOM, and the served stylesheet carries the chevron `order: 3` rule. No browser in the sandbox, so the hash-fallback and back-pill behaviour are verified from the merged code paths, not clicked through.

---

## Read-only security audit (benavlabs/vibe-check) — report only, no app code changed
Date: 2026-12-26 · Branch: `arena/8d0697de-saturdaycreators`

- **Scope honored.** Checker cloned to `/tmp/vibe-check` (outside repo) and removed after; only outputs are `security/vibe-check-report.md` and this entry. `index.html`, `assets/`, `api/`, `lib/`, `data/`, `scripts/check.js`, `vercel.json`, `package.json`, `The-Terminal` untouched.
- **Part A blocked from sandbox.** `check.py` against `https://saturdaycreators.vercel.app` (real prod host per `HANDOVER.md:7`/`DEPLOY.md:71`; the task's bare `vercel.app` is a placeholder) exits 2 with TLS EOF; sandbox `curl -sI` returns nothing. Fetch-tool spot checks instead: `/` serves the current build, `/.env` + `/.git/config` not served (weak signal), and **`/server.js` + `/lib/email.js` return full source publicly** — the audit's main finding. Manual curl/check.py commands for the human are in the report.
- **Part B verdicts (17): 2 FAIL · 6 WARN · 3 PASS · 6 N/A.** FAIL: #1 SECRETS_EXPOSURE (server source publicly served; no actual secret found — env is placeholders-only, git history clean) and #8 SECURITY_HEADERS (`vercel.json` sets nosniff/referrer/permissions-policy only; no CSP/HSTS/X-Frame-Options in config; 2 inline scripts at `index.html:61,277` need hashing for a strict CSP). WARN: #3 AUTH_MIDDLEWARE (public-by-design forms, but dead unauthenticated `api/notify.js` has zero frontend callers), #7 CSRF (no cookies at all — good; no token/Origin check — weak), #9 CORS (`ALLOWED_ORIGIN` allowlist correct when set, degrades to `*` when unset; no credentials header), #10 RATE_LIMITING (409→429 at 5–6/min/IP on all POST routes, but in-memory per-instance and keyed on spoofable first XFF entry), #15 ERROR_HANDLING (no stacks/paths leaked, but provider error messages reach clients via `lib/email.js:320` → `api/enroll.js:383` etc.), #17 DEPENDENCIES (single legit `nodemailer ^6.9.16`, but caret-unpinned and **no lockfile** — `npm audit` returns ENOLOCK). PASS: #5 FRONTEND_SECRETS, #6 SSRF (fixed Resend/Terminal URLs only), #12 XSS (pervasive `escapeHtml`, `textContent` sinks, encoded mailto). N/A: #2 DATABASE, #4 ACCESS_CONTROL, #11 SQLi, #13 WEBHOOKS, #14 UPLOADS, #16 PASSWORDS (stateless email-only app).
- **Fix plan (proposed, not implemented).** P0: exclude `server.js`/`lib/email.js`/`lib/templates.js` from static serving + add CSP (Report-Only first)/HSTS/XFO in `vercel.json`; P1: set `ALLOWED_ORIGIN` in Vercel prod env, platform-IP rate limiting; P2: generic client errors, remove/gate `api/notify.js`, commit lockfile + pin nodemailer. Each step keeps `npm test` 39/39 + `npm run check` 354/354 by retargeting pins in-commit where needed. Full evidence (`file:line`), scoreboard, and the human verification checklist live in `security/vibe-check-report.md`.

---

## vibe-check hardening implemented (P0–P2) + audit report committed
Date: 2026-12-26 · Branch: `arena/8d0697de-saturdaycreators` · Implements the fix plan in `security/vibe-check-report.md` (committed here from the previous read-only audit turn). Zero new code comments; `index.html`, `assets/`, `data/`, `lib/`, `terms.html`, `privacy.html`, `TERMS.md`, `The-Terminal`, `scripts/check.js` and `package.json` untouched.

### P0-A — Server source no longer served (prod + local mirror)
- `vercel.json` gained rewrites to `/404.html` for `/server.js`, `/lib/email.js`, `/lib/templates.js`, `/scripts/:path*`, `/tests/:path*`, `/security/:path*`, and a new `.vercelignore` excludes the same paths from the deployment upload. Deliberately **not** a blanket `/lib/*` block: `/lib/quote.js` and `/lib/phase.js` are public `<script src>` tags (`index.html:1208-1209`) and must keep serving — smoke confirms both still 200 while `email.js`/`templates.js` 404.
- `server.js` (outside the authorized list, edited out of necessity and flagged here): its static handler now 404s the same paths so the local preview mirrors production, and its `/api/notify` route line was removed — required, otherwise `node server.js` crashes on `require('./api/notify')` after the deletion below. The header comment lost its `/api/notify` mention in place (comment count unchanged).

### P0-B — Security headers (`vercel.json` global block only)
- Added `Strict-Transport-Security: max-age=63072000; includeSubDomains; preload` (as directed — note preload removal is slow if ever needed), `X-Frame-Options: DENY`, and a strict CSP: `default-src 'self'`; `script-src 'self'` + SHA-256 hashes of the two executable inline scripts (`index.html:61` → `sha256-DamCoPgB/VkDCPsu0R6X4sJsz1c66vGlUGBXLu04Yxg=`, countdown hydrator `:277` → `sha256-R1FOgE0bGj4AIxQI+T+QbXwr0OE+ciDHJNaBKfXnKHw=`, both re-verified against the file after the edit); `style-src 'self' 'unsafe-inline'` (page uses a `<style>` block + style attributes); `img-src 'self' data:`; `font-src 'self'`; `connect-src 'self' https://theterminal-lake.vercel.app`; `object-src 'none'`; `base-uri 'self'`; `form-action 'self'`; `frame-ancestors 'none'`. No inline event-handler attributes exist in `index.html`, no external script/style/image hosts are loaded (only `m.me`/`facebook.com` anchor hrefs, which CSP does not govern).

### P1-A — Dead endpoint removed
- Verified zero frontend callers (`grep notify index.html assets/` = none; repo-wide refs were only `server.js` route table + unrelated prose in `scripts/simulate-pool.js`). `api/notify.js` deleted; `POST /api/notify` now 404s ("No such endpoint") on the local mirror. `scripts/check.js` needed **no** edits — its only `notify` hit is the unrelated "notify you" pool-copy assertion at `:393`, and no assertion pinned the endpoint, CORS wildcard, or `vercel.json` headers.

### P1-B — CORS fail-closed + generic 502s
- `applyCors` in `api/enroll.js`, `api/pool.js`, `api/quick-inquiry.js`: unset `ALLOWED_ORIGIN` now defaults to `https://vercel.app` instead of `*`; the wildcard is gone entirely (echo only on exact match, no credentials header ever). Requests with **no** `Origin` header (non-browser clients, tests) pass the gate but receive no `Access-Control-Allow-Origin` — browsers always send `Origin` on POST, so the browser-facing check is fail-closed while the 39/354 harnesses stay green. ⚠️ **Prod precondition:** the real site origin is `https://saturdaycreators.vercel.app`, so `ALLOWED_ORIGIN` must be set in Vercel production env (`DEPLOY.md:61`) or real browser form posts will 403 against the default — verify before/at merge.
- Sanitized the only client-facing upstream leaks: quick-inquiry's 502s (`api/quick-inquiry.js` HTTP-reject and fetch-failure branches) now return one generic message; the upstream detail stays in server logs (`:359-363`, `:374-377`). Enroll/pool provider errors were already console-only (verified at `api/enroll.js:244,358,383`, `api/pool.js:180,186`) with generic client wording, so they needed no change. `/api/catch` payload structure (`app_id`, `source_email`, `submission_type`, `initial_email`) untouched.
- Out-of-list necessity, flagged: `scripts/test-quick-inquiry.js` retargeted its two 502 assertions in place (labels + expectations now pin the generic message; the no-leak check at `:291` still passes) — they previously pinned the exact leaky `(HTTP …)` / `(Fetch error: …)` formats. Count held at 39.

### P2 — Lockfile
- `npm install --package-lock-only` generated `package-lock.json` (lockfileVersion 3, `nodemailer 6.10.1` pinned by integrity hash; `package.json` unmodified). `npm audit --omit=dev` now runs (previously ENOLOCK) and reports **1 high** severity for nodemailer 6.x (addressparser/SMTP advisories; fix available only as the breaking v11). Not taken in this change — package bump is out of scope and v11 is breaking; the SMTP path is the fallback channel (Resend primary) and recipients are strictly validated before sending. Recommend a follow-up evaluation.

### Gates + smoke
- `NODE_ENV=test npm test` — **39/39**. `npm run check` — **354 ✓** (counted), `git checkout -- samples/` after. `node --check` clean on all edited handlers + `server.js`; `git diff --check` clean; `.dark`/`rounded-none`/`x-terminal-key` = 0 in all touched files; zero added comment lines.
- Local server smoke (`EMAIL_DRY_RUN=true PORT=8123`): `/` 200, `/server.js` 404, `/lib/email.js` 404, `/lib/templates.js` 404, `/lib/quote.js` 200, `/lib/phase.js` 200, `/assets/hero-bookreative.webp` 200, `/security/vibe-check-report.md` 404, `/scripts/check.js` 404, `/package.json` 404, `POST /api/notify` 404. `POST /api/quick-inquiry` no-Origin → 200 `delivered:false` (local branch, no network); `Origin: https://vercel.app` → 200 with exact ACAO echo; `Origin: https://evil.example` → 403 "Origin not allowed", no ACAO. `vercel.json` parses as valid JSON.
- **Post-merge manual checks:** confirm `ALLOWED_ORIGIN` is set in Vercel prod env; on the production deployment curl `/server.js` + `/lib/email.js` (404 expected) and the security headers; open the site and confirm zero CSP violations in the browser console on all screens and that a test inquiry/enrollment completes end-to-end.

---

## Full-bleed panoramic hero stage + floating card + mouse parallax (≥768px)
Date: 2026-12-26 · Branch: `arena/d7470ed5-saturdaycreators` · Four files (`index.html`, `assets/css/style.css` +128, `assets/js/app.js` +38, `scripts/check.js` two pins retargeted in place, plus this log). `api/`, `lib/`, `data/program.js`, `vercel.json`, `TERMS.md`, `terms.html`, `privacy.html`, `The-Terminal` untouched. Zero new comments (the one edited HTML comment kept its block, wording only), zero new `setTimeout` (still 5 in `app.js`).

### What changed
- **DOM grouping (index.html).** `.hero__intro` and the `.cta-pair` Reserve block (moved verbatim, byte-identical) now sit inside a new `.hero__card` wrapper inside `figure.hero__stage`, after the badge; the img gained the `hero-art-layer` hook class. `.hero__col` now wraps only `.pad` + `.home-foot` as before. Tag balance verified with a parser (no mismatches/unclosed).
- **Full-bleed stage (≥768, appended EOF block so it wins the cascade over the older plate rules at equal specificity).** `.hero__banner` retires (`display:none` ≥768); `.hero__stage` spans `grid-column: 1 / 13; grid-row: 1 / 3` with `margin-inline: -24px` (-32px ≥1024, mirroring the screen's own padding at each width) so it bleeds edge-to-edge of the shell, `position:relative; overflow:hidden; border:0; border-radius:0`, and `min-height: clamp(420px, 50vh, 540px)` as the CLS guard while the webp loads. The artwork is now the backdrop: `position:absolute; inset:0; width/height:100%; object-fit:cover; object-position:78% center` — the girl and story scenes sit right of the card. The existing badge rule already pins `Crafted by CSDA Baguio` bottom-right; it now pins to the stage corner (z-index raised to 3).
- **Floating card.** Absolutely anchored in the stage: `left: clamp(24px, 4vw, 56px); top:50%; transform:translateY(-50%)`, `width:100%; max-width:540px`, `background:rgba(250,246,238,0.94)`, `backdrop-filter:blur(8px)` (+webkit prefix), `border-radius:20px`, `box-shadow:0 12px 32px rgba(2,94,70,.08)`, padding 26/28/22. Intro padding resets to 0 inside it (higher-specificity rule), CTA keeps its 16px breathing room. Tablet band 768–1023: `max-width:min(440px, 56%)` — at 768×1024 the card ends ≈461px in, clear of the 78% anchor (≈599px), and `.screen`'s `overflow-x:hidden` holds the zero-horizontal-scroll contract. Bento rows 3–7, worlds/term-strip rows and the January 3, 2027 cutoff copy are untouched.
- **Mobile (<768) preserved.** Stage and card become `display:contents` under 768 so the phone flow is again art → intro → facts → CTA → foot: flex `order` 0/1/2/3/4 on art/intro/pad/cta-pair/home-foot restores the exact source-order rhythm (the CTA retakes the `.pad > * + *` clamp margin it lost by leaving `.pad`). Landscape phones keep their named-area grid: img/intro/pad hold `grid-area: art/intro/pad`, and the CTA — no longer in `.pad` — takes `grid-area: pad; align-self:end; z-index:2` in an appended landscape-only rule. The `calc(140px + env(safe-area-inset-bottom))` clearance block is untouched.
- **Parallax (`app.js`, before the main IIFE closes).** `heroParallax()` gates on `(min-width:768px) and (prefers-reduced-motion: no-preference) and (pointer:fine)`; CSS gives the layer `scale(1.06); will-change:transform` only under no-preference and `transform:none` under reduce. `pointermove` on the stage maps cursor position to ±14px/±10px targets (same direction as the cursor), a rAF loop lerps at 0.12 and writes `translate3d(...) scale(1.06)`, stopping within 0.05px; `pointerleave` retargets (0,0) and eases home. Non-mouse/pen pointers ignored. The card never moves (no transform, no listener writes to it).

### check.js — two pins retargeted, total still 354
The §29 landing clause swaps its banner-plate pin (`grid-row:1/3` + radius 20) for the stage pin (columns 1/13, rows 1/3, `overflow:hidden`, the `clamp(420px, 50vh, 540px)` min-height) and its label now says full-bleed stage; the R35 art clause swaps "capped 500px/contain" for cover + `object-position:78% center` + `height:100%`. `ok(` count unchanged, **354 ✓** before and after. Pins that had to survive untouched and did: base intro gap (first-match rule), pad-dissolve, bento rows 6/7, landscape areas, CTA copy pins.

### Gates + smoke
- `NODE_ENV=test npm test` — **39/39**. `npm run check` — **354 ✓ / 0 ✗**, then `git checkout -- samples/`. `node --check app.js` + `check.js` clean. `git diff --check` clean; `.dark`/`rounded-none`/`x-terminal-key` = 0 in all four files.
- Local server (node server.js :8124): `/`, hero webp, stylesheet and app.js all 200; served HTML carries one `.hero__card`, served CSS/JS carry the stage/parallax rules. No browser in the sandbox, so the ≥768 composition (card clear of the 78% anchor at 768×1024 and 1440×900, parallax direction and settle) is verified from the merged cascade and the pointer math, not screenshotted — worth one human pass with a mouse: hover the hero on desktop (art drifts ±14/±10 and eases home on leave, card dead still), then enable reduced-motion and confirm the art locks.

---

## Hero artwork bleeds down behind all content (z-index 0) + artist credit updated
Date: 2026-12-26 · Branch: `arena/1bcf6d52-saturdaycreators` · Three files (`index.html` +4/−2-ish, `assets/css/style.css` +73 appended EOF block, `scripts/check.js` two pins retargeted in place, plus this log). `assets/js/app.js` untouched (parallax preserved as-is), `api/`, `lib/`, `data/`, `vercel.json`, terms/privacy/The-Terminal untouched. Zero new comments, zero new `setTimeout` (still 5 in `app.js`, file unmodified).

### Artwork backdrop (≥768)
- The `<img>` now sits inside a new `.hero__backdrop` wrapper in the stage figure. At ≥768 the backdrop is the bleed layer: `position:absolute; top:0; left:0; right:0; height:clamp(780px, 92vh, 980px); z-index:0; overflow:hidden; pointer-events:none` — containing block is the still-relative stage figure, so it inherits the full-bleed width and runs 780–980px down behind the worlds heading and the tops of the photo cards. The stage figure itself keeps its grid placement and `min-height:clamp(420px, 50vh, 540px)` hero zone (rows 1/3 sizing unchanged) but its overflow opens to `visible` so the backdrop is no longer clipped at the hero's foot; there is no border/bottom rule anywhere on it.
- Feather: `.hero__backdrop::after` covers the layer with `linear-gradient(to bottom, rgba(250,246,238,0) 62%, rgba(250,246,238,.85) 86%, #FAF6EE 100%)`, `pointer-events:none` — the lower illustration dissolves into the page canvas with no hard line.
- Artwork anchor moves `78% center` → `78% top` (cover crop now anchored to the top of the taller backdrop). Parallax unchanged: the JS lister still transforms the img (scale 1.06 inside the overflow-hidden backdrop, ±14/±10px — the scale keeps edges covered while it pans).
- `#screen-home` at ≥768 gains `position:relative` as specified, paired with `height:100%` (appended after the 768 block's `height:auto`): the base `.screen` is absolute-inset-0, and relative + 100% of the stretched 1fr viewport row fills identically while keeping the internal `overflow-y:auto` scroll. The `inset:0` from the base rule offsets a relative box by zero.

### Content above the art (z-index 1)
- `.worlds-head`, `.term-strip`, `.notice`, `.stat-grid--facts`, `#countdown` and `.home-foot` take `position:relative; z-index:1` at ≥768; because `.home-foot` is `display:contents` there, its promo card and footnote take the same lift individually. The floating card (z2) and credit (z3) were already above. The worlds heading gains a soft cream halo (`text-shadow` 0 1px 10px / 0 0 22px at .9/.75 alpha) so the green type stays readable over the illustration.

### Artist credit
- "Crafted by CSDA Baguio" → **"The Wonderful Read by Louie Dacca"** (the only occurrence was `index.html` — verified by grep that no `check.js` assertion pinned the old text, so nothing to retarget there). The heavy dark pill becomes an ultra-light frosted pill at ≥768: `background:rgba(255,255,255,.16)`, `backdrop-filter:blur(4px)`, `color:rgba(255,255,255,.88)`, soft `text-shadow:0 1px 4px rgba(0,0,0,.35)`, 11px/500, normal case, fully rounded — still pinned bottom-right of the hero zone (inside the figure, above the fade start at 62% of the backdrop, so the white text stays on saturated art).

### Mobile (<768) preserved
- The backdrop wrapper is `display:contents` under 768 (appended rule), so the img rejoins the phone flex/grid flow exactly as before (`order:0`, landscape `grid-area:art`); stage/card contents behaviour from the previous change is untouched, as is the `calc(140px + env(safe-area-inset-bottom))` clearance.

### check.js — two pins retargeted, total still 354
The §29 landing clause swaps the stage `overflow:hidden` segment for a `.hero__backdrop` pin (absolute, `clamp(780px, 92vh, 980px)`, `z-index:0`) alongside the kept stage placement/min-height pins; the art clause swaps `78% center` for `78% top`. `ok(` count unchanged — **354 ✓** before and after.

### Gates + smoke
- `NODE_ENV=test npm test` — **39/39**. `npm run check` — **354 ✓ / 0 ✗**, then `git checkout -- samples/`. `git diff --check` clean; `.dark`/`rounded-none`/`x-terminal-key` = 0 in all touched files; HTML tag balance verified by parser.
- Local server (:8125): `/`, hero webp, stylesheet 200; served HTML carries the new credit, served CSS the backdrop + fade rules. No browser in the sandbox — the bleed composition is verified from the cascade/stacking rules, so one human pass at 1440×900 and 768×1024 (art visible behind the worlds band, dissolving before the bento, parallax still tracking over the hero zone) is the remaining manual check.

---

## Hero height restored to the original band; only the hard seam removed (≥768)
Date: 2026-12-26 · Branch: `arena/ee9a9a1e-saturdaycreators` · Two files (`assets/css/style.css` five values, `scripts/check.js` three pin values in place, plus this log). `index.html` needed no revert — the backdrop wrapper from the previous PR stays as the clip/fade layer. `app.js` untouched (parallax preserved), mobile <768 untouched, Louie Dacca credit intact.

### What reverted
- Backdrop height `clamp(780px, 92vh, 980px)` → `clamp(430px, 52vh, 540px)`, and the stage figure's own `min-height` unified to the same clamp (`430px, 52vh, 540px`, was `420px, 50vh, 540px`) so the artwork layer exactly fills the top hero band and stops above the worlds heading — the heading and the four cards are back on clean `#FAF6EE` with no artwork behind them. Artwork anchor returns `78% top` → `78% center`, the pre-bleed focal position.
- The previous PR's `z-index:1` lifts and the worlds-heading halo stay in place (over plain cream the halo is invisible; removing them was churn with no visual return). The stage already carried `border:0; border-radius:0; box-shadow:none` from the full-bleed conversion — verified in the block, no hard line source remains.

### What stayed (the actual fix)
- Feather fade retuned to the band: `linear-gradient(to bottom, rgba(250,246,238,0) 76%, #FAF6EE 100%)` on the backdrop `::after` — the lower edge of the illustration dissolves into the canvas with no seam.
- Credit placement adjusted to the shorter band: the badge's `bottom` is now `25%` (was 16px), which parks its lower edge just above the 76% fade line so the white frosted text sits on saturated art instead of inside the cream fade.
- Parallax unchanged and still edge-safe: the img scales 1.06 inside the overflow-hidden backdrop, panning ±14/±10px with the scale covering every edge.

### check.js — three pin values retargeted, total still 354
§29 landing clause: stage min-height and backdrop height pins now both expect `clamp(430px, 52vh, 540px)`; art clause expects `object-position: 78% center` again. `ok(` count unchanged — **354 ✓** before and after.

### Gates + smoke
- `NODE_ENV=test npm test` — **39/39**. `npm run check` — **354 ✓ / 0 ✗**, then `git checkout -- samples/`. `git diff --check` clean; `.dark`/`rounded-none`/`x-terminal-key` = 0; zero new comment lines; total diff is 8 insertions / 7 deletions across the two files.
- Local server (:8126): `/`, hero webp, stylesheet 200; served CSS carries both `clamp(430px, 52vh, 540px)` values and the 76% fade; credit text intact. No browser in the sandbox — composition verified from the cascade (backdrop now terminates at the band, worlds row below on cream), same caveat as the last two hero changes.

---

## Pointer + gyroscope parallax engine (≥768px, CSS-variable driven)
Date: 2026-12-26 · Branch: `arena/2d79a25b-saturdaycreators` · Three files (`assets/js/app.js` heroParallax rewritten, `assets/css/style.css` layer rules, `scripts/check.js` one clause extended in place, plus this log). `index.html`, `api/`, `lib/`, `data/`, `vercel.json`, terms/privacy/The-Terminal untouched. Zero new comments; zero new timers (app.js timer counts identical to HEAD: `setTimeout` 5, `setInterval` 1 — both pre-existing, neither in the parallax path).

### CSS layers
- Artwork (≥768, no-preference): `will-change:transform; transform:translate3d(var(--px-hero-x,0px), var(--px-hero-y,0px), 0) scale(1.06); transform-origin:center center` — the 1.06 scale keeps every edge covered at max travel. Card: `translate3d(var(--px-ui-x,0px), calc(-50% + var(--px-ui-y,0px)), 0)` — the calc preserves the PR53 vertical centering while adding the UI offset. Credit badge: `translate3d(var(--px-ui-*), 0)` plain. `#screen-home` declares all four vars at `0px` by default ≥768; JS writes inline values on the screen element and they inherit down to the layers.
- Locks: under `prefers-reduced-motion: reduce` (≥768) the vars are forced to `0px` and art/badge take `transform:none !important`; the card takes `translateY(-50%) !important` instead of `none` — a deliberate, flagged deviation: `none` would drop the card's centering transform and spill it over the worlds band, while the parallax component is still locked at zero via the vars. Under `max-width:767px` (appended EOF block) all vars are `0px` and all three layers take `transform:none !important` — on mobile the card/badge are `display:contents`/hidden there, so this is belt-and-braces over the JS gate.

### JS engine (heroParallax rewrite)
- Dynamic guards: `wide = matchMedia('(min-width: 768px)')`, `calm = matchMedia('(prefers-reduced-motion: reduce)')`; `active()` = wide && !calm, checked inside every handler, and both queries carry `change` listeners whose sync resets targets/currents/vars to `0px` and cancels the rAF loop the moment the viewport drops below 768px or reduced-motion turns on.
- Pointer driver: `pointermove` on `#screen-home` (mouse/pen only — touch drags scroll the screen and must not fight it), normalized `[-1,1]` across the screen box and clamped, targets `±16px`/`±11px` in the cursor's direction; `pointerleave` retargets `(0,0)` and eases home. (Previous engine attached to the stage figure at ±14/±10 with a 0.12 lerp and wrote transforms directly; both are superseded.)
- Gyro driver: `deviceorientation` normalized `gamma/30` and `(beta − restingBeta)/25`, each clamped to `[-1,1]` then scaled to the same ±16/±11 targets. The first non-null beta calibrates the resting angle so a tablet held at a tilt does not drift; null gamma/beta events are ignored safely. Permission: first `pointerdown`/`touchstart` (passive, window-level, never blocking the CTA tap) calls `DeviceOrientationEvent.requestPermission()` when available and attaches on `granted`; where the API needs no permission it attaches directly on that first touch. A `permAsked`/`gyroOn` pair dedupes repeat gestures.
- Damping: one shared rAF loop, alpha `0.10`, writing `--px-hero-*` from the smoothed position and `--px-ui-*` at exactly `−0.35 ×` the hero offset each frame (so the card/credit counter-drift at ±5.6px/±3.85px max, inverse to the art). The loop snaps to target and stops once both axes are within `0.02px` — idle cost is zero, and a settled tilt target holds its offset with no loop running.

### check.js — one clause extended, total still 354
The §29 art clause gained `--px-hero-x` / `deviceorientation` / `requestPermission` pins inside the same `ok()` (count unchanged, **354 ✓**). No prior assertion pinned the old direct-transform engine, so nothing else moved.

### Gates + smoke
- `NODE_ENV=test npm test` — **39/39**. `npm run check` — **354 ✓ / 0 ✗**, then `git checkout -- samples/`. `node --check app.js` + `check.js` clean. `git diff --check` clean; `.dark`/`rounded-none`/`x-terminal-key` = 0 in all touched files; zero added comment lines.
- Local server (:8127): `/`, hero webp, app.js, stylesheet 200; served JS/CSS carry the var names, gyro hook and 0.10 damping. Persona notes from the cascade: phones <768 get no listeners' effect (gate inactive + CSS `!important` locks + art never scales); tablets 768–1024 get tilt only after the first-tap permission grant, with resting-angle calibration; reduced-motion is locked in both JS (`calm`) and CSS. No browser/device in the sandbox — the gyro path in particular (iOS permission prompt, beta calibration on a real iPad) wants one human pass on hardware.

---

## Outer frame hairlines removed at ≥768 (hero placement untouched)
Date: 2026-12-26 · Branch: `arena/687f862d-saturdaycreators` · One file (`assets/css/style.css`, +11/−1, plus this log). `index.html`, `app.js` (pointer + gyro parallax untouched), `scripts/check.js` (no assertion pinned the frame border — verified by grep, count stays **354** naturally), API/lib/data all untouched. Mobile <768 untouched: every change lives either inside the existing ≥768 `.phone` block or a new appended ≥768 block.

### Diagnosis
Two artifacts drew the rectangular line seen at ≥768, and neither was the hero stage itself:
- **The drawn hairline:** the ≥768 `.phone` (outer app wrapper) declared `border-inline: 1px solid var(--line)` — a full-height 1px line down both sides of the shell, at the viewport edges on tablet widths where the shell is uncapped. The phone's drop shadow/ring were already removed by the ≥700 gate (`border-radius:0; box-shadow:none`, pinned at check.js:1386), and the hero stage/backdrop already compute to `border:0; border-radius:0; box-shadow:none; background:transparent` (verified in the appended full-bleed block) — so the frame border was the last drawn line.
- **The rail:** `.screen` carries a styled thin scrollbar (6px, translucent thumb) by design for the framed panes. On `#screen-home` at ≥768 that thumb is a visible vertical rail just inside the right edge whenever the home content overflows a short viewport.

### Fix
- `border-inline: 1px solid var(--line)` → `border-inline: none` in the ≥768 `.phone` rule (in place; the rule's grid/cap declarations are unchanged, so the 1398 pin is unaffected).
- Appended ≥768 block hides `#screen-home`'s scrollbar (`scrollbar-width:none` + `#screen-home::-webkit-scrollbar{display:none}`), scoped to the home screen only — the wizard/stack/terms styled scrollbars are untouched. Scrolling itself is unchanged (the screen still owns its internal scroll; wheel/trackpad/touch/keyboard all still work, there is simply no drawn rail).
- Deliberately **not** done: moving scrolling to the root document. The viewport-locked dashboard (screens scroll inside the frame, body clipped) is pinned architecture (§29: "Home clips instead of scrolling", the dvh-chain assertions) and the tab bar/wizard rely on it; relocating scroll to the root would break that contract and the exact hero placement this task insists on keeping. With the border gone and the rail hidden, the visual outcome the task asks for — no line down the right side — is achieved without the restructure. Left alone as out-of-scope: the tabbar's bottom divider under the top nav, and card-internal borders (promo foot, term chips), neither of which frames the hero or runs down the page edge.

### Gates + smoke
- `NODE_ENV=test npm test` — **39/39**. `npm run check` — **354 ✓ / 0 ✗** (no retarget needed), then `git checkout -- samples/`. `git diff --check` clean; `.dark`/`rounded-none`/`x-terminal-key` = 0; zero new comment lines.
- Local server (:8128): `/`, hero webp, stylesheet 200; served CSS shows `border-inline: none` as the only border-inline left in the file and the home scrollbar hide; credit intact. No browser in the sandbox — the before/after is a computed-style fact (the only ≥768 frame border in the cascade is now `none`), but one glance at a ≥768 viewport post-merge confirms the right edge is clean.

---

## Clipping box removed from hero artwork — natural aspect, uncut (≥768)
Date: 2026-12-26 · Branch: `arena/699600e6-saturdaycreators` · Two files (`assets/css/style.css`, `scripts/check.js` two pins + one label retargeted in place, plus this log). `index.html` and `app.js` untouched (pointer + gyro parallax preserved), mobile <768 untouched — every edit sits inside ≥768 blocks.

### What was clipping it
The artwork was absolutely positioned at `inset:0; height:100%` inside the backdrop, which itself was an absolutely-positioned layer reduced to the band's clamp height with `overflow:hidden` and `object-fit:cover` — a fixed rectangular crop box. Whatever of the illustration fell outside the box (the bottom wave/cutout) was sliced off, and the `::after` gradient feather from the last-but-one change sat on top of the crop.

### Fix (all ≥768, in place)
- **Stage:** `overflow:hidden` → `visible`, `min-height: clamp(430px, 52vh, 540px)` → `0`. The figure now sizes to the artwork instead of imposing a height on it (border/radius/shadow were already zero/transparent).
- **Artwork:** `position:absolute; inset:0; height:100%; object-fit:cover` → `position:static; width:100%; height:auto; max-height:none; object-fit:contain` (position anchor `78% center` kept). It renders at its natural 1400×756 aspect at the same width/position as before — no zoom, no stretch — and the img's width/height attributes reserve the ratio before load, so the removed min-height does not reintroduce layout shift.
- **Backdrop:** `position:absolute; height:clamp(...); overflow:hidden` → `position:static; height:auto; overflow:visible` (pointer-events none kept; it is no longer a layer, just the in-flow wrapper, and the card/credit/worlds z-indexes from the bleed change still stack correctly above the now-static art). The `::after` gradient overlay is removed (`content:none`) per this task — no mask/feather remains over the illustration.
- **Credit:** dropping the fade made the previous `bottom:25%` lift pointless, so that one declaration is removed and the badge returns to its original bottom-right corner pin (16px), frosted styling unchanged.
- `#screen-home` gains `overflow-x: clip` at ≥768 so the parallax's `scale(1.06)` + translation can never trigger a horizontal scrollbar. **One flagged deviation:** `overflow-y` stays `auto`, not the specified `visible`. With `height:100%` inside the overflow-hidden phone frame, `visible` would spill everything below the fold (worlds cards, bento, footnote) into unreachable clipped overflow on any viewport shorter than the full home content — and internal screen scroll is the pinned §29 dashboard contract. The uncut-artwork goal needs no change there: vertical overflow in the screen was never what clipped the wave; the backdrop box was.

### check.js — pins retargeted, total still 354
§29 landing clause: stage pin now expects `min-height:0`, backdrop pin expects `position:static; height:auto; overflow:visible`. Art clause relabelled ("sits uncut at natural aspect") and gained an `object-fit:contain` segment. The `overflow-y:auto` segment of the landing clause is untouched (see deviation above). **354 ✓** before and after.

### Gates + smoke
- `NODE_ENV=test npm test` — **39/39**. `npm run check` — **354 ✓ / 0 ✗**, then `git checkout -- samples/`. `git diff --check` clean; `.dark`/`rounded-none`/`x-terminal-key` = 0; zero new comment lines; `app.js`/`index.html` diff = 0 lines.
- Local server (:8129): `/`, hero webp, stylesheet, app.js 200; served CSS carries `object-fit: contain` and `overflow-x: clip`; credit intact. No browser in the sandbox — the uncut wave is verified from the computed geometry (no fixed-height box remains in the art's cascade path), worth one glance at ≥768 post-merge to see the full bottom cutout above the worlds heading.

---

## Laptop/desktop home fits one viewport (100dvh, zero scroll) + 1400px shell
Date: 2026-12-26 · Branch: `arena/3bc5dad8-saturdaycreators` · Two files (`assets/css/style.css`, `scripts/check.js` one pin retargeted in place, plus this log). `index.html`, `app.js` (pointer + gyro parallax preserved), API/lib/data all untouched. Zero new comments. Mobile <768 untouched — every addition lives in ≥768 or ≥1024-and-tall blocks.

### Width (≥768)
- The ≥768 `.phone` frame cap edits `1180px → 1400px` in place, and an appended block sets `.phone` and `#screen-home` to `width: min(1400px, 95vw); max-width: 1400px` (the phone rule also declares `--topbar-h: 64px`, matching the existing `--bar`, for the height calc below). At 1440px wide the shell goes from 1180 (130px margins a side) to 1368 (36px a side); the 1280-gate 1320 cap is superseded by source order. Other screens' `.pad` containers keep their pinned 1180 measure — only the top bar's frame and the home screen widen, per spec. The check pin at §1398 retargets `capped at 1180 → 1400` in place.

### One-viewport fit (≥1024px and ≥680px tall)
Implemented grid-natively rather than the literal flex-column sketch, because the bento's three cards are separate grid items in one row and the worlds rows are explicitly placed — a flex column would stack the bento vertically. Same geometry, same budget:
- `#screen-home`: `height: calc(100dvh - var(--topbar-h, 58px)); overflow:hidden; grid-template-rows: minmax(0, 1fr) auto auto auto auto auto; row-gap: clamp(8px,1.1vh,14px); padding-block: clamp(6px,.9vh,12px)`. With `--topbar-h` defined as the real 64px bar, the calc equals the viewport row exactly, so nothing is clipped by the 6px fallback gap. Explicit row placements are remapped rows 1–6 (stage, notice, worlds-head, strip, bento, footnote) in the fit block, replacing the old 1/3-span + row 3–7 numbering only inside this gate.
- **Hero takes the slack, nothing else shrinks:** the stage is the sole `1fr` row (`min-height:0`), the backdrop flexes to fill it, and the artwork box becomes full-width/full-height with `object-fit: contain` — the whole illustration (bottom wave included, still no clipping box) letterboxes into whatever height remains, anchored 78% so the girl clears the card. At 1366×768 the hero row resolves to ≈320–340px and the art renders ≈600px wide, starting right of the card's edge.
- **Card compaction:** spec padding `clamp(14px,1.8vh,22px) clamp(18px,2vw,26px)`, plus modest type trims (title `clamp(28px,3.6vh,38px)`, answer `clamp(16px,2vh,20px)`, sub 13px) and a `scale(0.9)` folded into its parallax transform in this gate only — three measured adjustments that were necessary because at the gate's floor (1024×768 / 1366×768) the untrimmed card is taller than the hero row the budget leaves, and would have been clipped by the screen's top edge. Under reduced-motion the `!important` centering lock from the parallax change still wins over the scale (documented there), so that one combination at minimum height can overflow the stage slightly — an accepted edge, zero scroll either way.
- **Fixed bands (the grid equivalent of `flex-shrink:0` — auto rows size to content and cannot shrink):** worlds heading margin `0 0 clamp(6px,.9vh,10px)`; strip gap `clamp(10px,1.2vw,16px)` with the 4-column track kept; card photo headers `height: clamp(78px,10.5vh,112px)` (overriding the aspect-ratio there, cover crop retained); card body padding `clamp(8px,1vh,12px) clamp(10px,1.1vw,14px)`; bento cells/card padding `clamp(8px,1vh,12px) clamp(12px,1.3vw,16px)` with the old 16–20px top margins zeroed (row-gap owns spacing now); footnote `padding-block:2px 4px`, 11.5px, directly under the bento.
- **Fallback:** below 1024px wide or 680px tall the fit block simply does not apply — tablets keep the internal screen scroll with the natural unclipped artwork (the spec's `height:auto/visible` fallback is realized as the existing pinned scroll behaviour, per the last two hero changes).

### Gates + smoke
- `NODE_ENV=test npm test` — **39/39**. `npm run check` — **354 ✓ / 0 ✗**, then `git checkout -- samples/`. `git diff --check` clean; `.dark`/`rounded-none`/`x-terminal-key` = 0; zero new comment lines.
- Local server (:8130): `/`, hero webp, stylesheet 200; served CSS carries both `min(1400px, 95vw)` widths and the fit block. No browser in the sandbox: the 1366×768 / 1440×900 budget above is arithmetic from the merged cascade (hero row = viewport − fixed bands), not a screenshot — one human pass at those sizes is the remaining manual check: hero wave uncut, all four cards + bento + footnote visible, no vertical scrollbar.

---

## Split hero: editorial card left, unclipped art right (≥768), zero image changes
Date: 2026-12-26 · Branch: `arena/6080c753-saturdaycreators` · Two files (`assets/css/style.css`, `scripts/check.js` one pin retargeted in place, plus this log). `index.html`, `app.js` (pointer + gyro parallax preserved), every `assets/*.webp`, API/lib/data untouched — verified by `git status` (zero webp/index paths). Zero new comments. Mobile <768 untouched — all additions are ≥768 blocks appended at EOF.

### Split (landscape ≥768, and ≥1024 at any orientation)
- The stage becomes a 2-column grid `minmax(360px, .42fr) minmax(0, .58fr)`, `align-items:center`, gap `clamp(16px, 2.2vw, 32px)`. The card moves to column 1 as an in-flow `position:relative; width:100%; max-width:none; margin:0` box on `rgba(250,246,238,.96)` — its old absolute `left/top:50%` offsets are reset and its parallax translate drops the centering term (`translate3d(var(--px-ui-x), var(--px-ui-y), 0)`), so it can no longer overlap the art. The backdrop takes column 2 (`height:100%`, flex-end, `overflow:visible`, transparent, no border/shadow) and the art fills it at `width/height:100%`, `object-fit:contain`, `object-position:right center` — the whole 1400×756 illustration including the bottom wave stays uncropped, letterboxed inside its own column. The Louie Dacca badge anchors to the stage's bottom-right (column 2's corner) at `right:8px; bottom:4px`.
- Two supporting adjustments: the art's parallax `transform-origin` becomes `right center` in split contexts so its constant `scale(1.06)` breathing room expands into the gutter instead of clipping at the screen edge; and the ≥768 reduced-motion card lock (`translateY(-50%) !important`, written for the old absolute card) is overridden with the in-flow var translate so reduced-motion users don't get a half-height-shifted card. The ≤767 mobile locks are untouched.
- Deviation from the literal spec, same geometry: the stage keeps `width:auto` with its established negative-margin bleed rather than `width:100%` — at ≥1024 the -32px margins would otherwise leave the stage 64px short of the right screen edge, visibly asymmetric against the flush left edge. The internal 0.42/0.58 split the spec asks for is unchanged.

### Portrait tablet (768–1023) and the laptop fit
- Portrait tablets stack: one column, 14px gap, art stage on top (`max-height:360px`, centred, `contain` — at ≥768 wide the natural height always exceeds the cap, so the box is exactly 360 tall) and the full-width card below, with natural internal scrolling. The badge's parent is the figure, so in the stack its `bottom:4px` (stage-relative) would land on the card; it is anchored instead at `top:328px` — 4px above the capped art stage's bottom edge. Documented here because the number looks arbitrary in the sheet.
- The ≥1024-and-tall fit keeps last task's grid-native lock (flex-column would stack the display:contents bento apart) with the spec's updated values: screen width now `min(1420px, 95vw)` (95vw still governs at 1366/1440), `overflow-x:clip; overflow-y:hidden`, row-gap `clamp(8px,1vh,14px)`, padding-block `clamp(6px,.8vh,12px)`, stage `flex:1 1 auto; min-height:0`, the worlds/bento compaction from PR #59 retained, and Card 4's badge kept unclipped (`min-width:0` on cards; status pill `9.5px`, `3px 7px`, `nowrap`). The card's fit-gate transform drops the old `-50%` centering term and keeps its `scale(0.9)`.
- Fit math (cascade arithmetic, no browser in sandbox): at 1366×768 the hero row is ≈333px; columns resolve to ≈533/735 after the stage bleed, art contain-fits at ≈616×333 right-aligned, and the scaled card paint (≈280px tall) sits inside the row with no overlap. At 1440×900 the hero row is ≈461px against a ≈270px card. At 1024×768 the card column is ≈399px and the scaled card still fits the 333px row; the extreme corner (1024 wide × 680 tall) can overflow the row slightly under the card's centred paint — zero scroll either way.

### Gates + smoke
- `NODE_ENV=test npm test` — **39/39**. `npm run check` — **354 ✓ / 0 ✗**, then `git checkout -- samples/`. The §29 art pin retargets in place to the split values (`object-fit:contain` + `object-position:right center` inside the landscape gate); count held at 354. `git diff --check` clean; `.dark`/`rounded-none`/`x-terminal-key` = 0 in both files; zero new comment lines; `git status` shows only `style.css` + `check.js` (+ this log).
- Local server (:8131): `/`, hero webp, stylesheet 200; served CSS carries the split grid, `right center` art, 1420 fit width and the 9.5px status pill. Remaining manual check (unchanged caveat): one glance at 1366×768, 1440×900, 768×1024 and 1024×768 — zero card/art overlap, full wave visible, parallax alive, no scrollbar on laptop/desktop.

---

## Unshrink the split hero art + unclip Card 4 (≥768)
Date: 2026-12-26 · Branch: `arena/3fe539bc-saturdaycreators` · Two files (`assets/css/style.css`, `scripts/check.js` two §29 clauses retargeted in place, plus this log). `index.html`, `app.js`, every `assets/*.webp` untouched — verified by `git status` (zero webp/index paths). Zero new comments. Mobile <768 untouched.

### Root causes found by cascade audit
- **Shrunken top-right art:** three legacy caps on `#screen-home .hero__art` were never reset by the split block — `max-width:500px` at ≥768, `560px` at ≥1024, `620px` at ≥1280 (the `max-width:none` only existed inside the ≤1023-inapplicable fit gate). Combined with PR #60's `justify-content:flex-end` + `object-position:right center`, the painted illustration hugged the right at a capped size instead of filling its column. A parser dump of every hero rule confirmed no absolute-positioned leftover on the art itself; the caps plus right-hugging alignment were the shrink.
- **Card 4 right edge:** the strip tracks were already `repeat(4, minmax(0,1fr))` at ≥1024, so the squeeze is in the card header: the tab pill ("TERM 4 · 04 — DESIGN IT", ≈172px at 9px/3×6) and status pill ("COMING SOON", ≈82px) are absolute overlays that share one ~216–296px card width, and the chips carried no explicit width/max-width guard at ≥768.

### Fixes (appended EOF blocks, spec values)
- **Split restated** (`landscape ≥768` or `≥1024`): stage gets explicit `grid-template-rows:minmax(0,1fr)`, `gap:clamp(16px,2vw,28px)`, `width:100%; height:100%`, and `margin-inline:0` to retire the old negative bleed margins so the 100% width fills the content box symmetrically. Card pinned `grid-column:1; grid-row:1` with `top/left:auto; margin:0`. Backdrop pinned to column 2 at `width/height:100%; min-height:260px`, centred flex, `overflow:visible`. Art reset hard — `display:block; position:static; inset:auto; margin:0; flex:none` (kills the base `flex:1 1 auto` and any offset leftovers) — then `width/height:100%; max-width/max-height:100%; object-fit:contain; object-position:center center`, which retires all three legacy caps. Badge stays bottom-right of column 2, now `z-index:3`. Parallax untouched (art origin stays `right center` so its scale breathes into the gutter).
- **Card 4 guard** (`≥768`): `#screen-home`, `.term-strip` and `.term-chip` get `box-sizing:border-box; width:100%; max-width:100%; min-width:0` (global border-box already exists; this makes the home trio explicit), the 4-track `repeat(4, minmax(0,1fr))` is restated at ≥1024, and both pills go to the spec's `9px / 3px 6px / nowrap` with letter-spacing trimmed (.05em tab, .04em status) so tab + status + offsets (≈274px) fit inside the ≈296px Card 4 at 1366 and ≈310px at 1440. The pills stay absolute overlays on the photo header by design — converting them to an in-flow flex row would redesign the card header; at exactly 1024px wide they still crowd by ~55px (pre-existing, outside this task's verify sizes). Body copy ("…brand marks.") is now structurally inside the card: minmax(0,1fr) tracks + min-width:0 chips + border-box at every ≥768 width.
- **Fit width** (`≥1024`, ≥680 tall): `#screen-home` moves to the spec's `min(1400px, 94vw); max-width:1400px` (95vw governs at 1366 → 1284px), height/overflow/compaction from PR #59 retained, card's fit-gate `scale(0.9)` re-asserted after the split restate. The flex-column literal from the spec remains grid-native for the reason logged in PR #59 (display:contents bento).

### Geometry at the verify sizes (cascade arithmetic, no browser in sandbox)
- 1366×768: content 1234px → columns ≈507/700, hero row ≈333px; art contain-fits at ≈616×333 centred in its column at full hero height, card paint ≈300px×0.9 beside it, zero overlap.
- 1440×900: content 1290px → columns ≈530/731, hero row ≈461px; art ≈731×395, everything (worlds, bento, footer) inside the locked viewport.

### Gates + smoke
- `NODE_ENV=test npm test` — **39/39**. `npm run check` — **354 ✓ / 0 ✗**, then `git checkout -- samples/`. §29 retargets in place: art pin `right center → center center`, backdrop clause `static/auto → relative/100%` (both now bind to the split block); count held at 354. `git diff --check` clean; `.dark`/`rounded-none`/`x-terminal-key` = 0; zero new comments; only `style.css` + `check.js` (+ this log) changed.
- Local server (:8132): `/`, hero webp, stylesheet 200; served CSS carries `object-position:center center`, the 1400/94vw fit width and both minmax(0,1fr) restatements. Remaining manual check (unchanged caveat): glance at 1366×768 and 1440×900 — art fills the right column beside the card, Card 4 fully inside the right edge, no scrollbar.

---

## Full-width top-half hero (cover) + right-edge shear root-caused to the phone frame
Date: 2026-12-26 · Branch: `arena/eddfa75f-saturdaycreators` · Two files (`assets/css/style.css`, `scripts/check.js` two §29 clauses retargeted in place, plus this log). `index.html`, `app.js`, every `assets/*.webp` untouched — verified by `git status`. Zero new comments. Mobile <768 untouched.

### Right-edge shear root cause (found, not guessed)
`.phone` carries `overflow:hidden` at every width, and a ≥1280 rule caps it at `max-width:1320px`. The home screen's fit width (`min(1400px,94vw)`) reaches 1353px at 1440 and 1400px at ≥1490 — wider than its clipping ancestor — so the phone sheared the right ~33px (up to 80px at very wide) off everything flush with the screen's right edge: Card 4's pill/body edge and the Early Bird card's right border, exactly as reported. Fix aligned to the spec's 96vw: at ≥768 `.phone` becomes `width:min(1400px,96vw); max-width:1400px` (retiring the 1320 cap), and the fit screen takes the same `min(1400px,96vw)` — equal widths can never overflow the frame. Supporting guards per spec B: `#screen-home` gets `padding-inline:clamp(12px,1.8vw,24px)` at ≥768 (was a fixed 32px at ≥1024), strip/chips keep PR #61's border-box/width/min-width guards, the 4-track `repeat(4,minmax(0,1fr))` + gap clamp is restated at ≥1024, and the three bento cells get `min-width:0` (their auto min-content could overflow their tracks). The strip does not also take the padding-inline: it is a grid item inside `#screen-home` (and the bento row is `display:contents` items of the same grid), so the screen's padding already governs all three rows — padding on the strip too would double-inset the cards and misalign them from the bento edges.

### Hero: split retired, full-width cover stage (≥768)
- Stage is a plain relative block at `width:100%` (split grid rules overridden; bleed margins zeroed). The backdrop becomes the absolute `inset:0` layer (`z-index:1`, pointer-events none, transparent, border/shadow none) and the art fills it edge-to-edge: `object-fit:cover; object-position:68% 38%`, hard-reset as before (static, flex:none, max-width/height 100%). The editorial card floats at the left in normal flow — `position:relative; z-index:2; width:min(460px,44%); margin:0 auto 0 clamp(16px,2.2vw,32px)` on the existing `rgba(250,246,238,.94)` blur ground — with the parallax var translate (centering term already gone) and the fit gate's scale(0.9) re-asserted after this block. Badge anchors `right:16px; bottom:8px; z-index:2` of the stage. Parallax untouched (art origin back to centre for cover).
- Portrait tablets now take the same floating-card-over-cover treatment (spec gate is unqualified ≥768; the PR #60 portrait stack is superseded — stage height follows the card, cover crop is mild at tablet aspect).
- Honest tension, flagged not hidden: `cover` into the fit stage (≈1263×333 at 1366×768, aspect ≈3.8 vs the illustration's 1.85) necessarily crops the top and bottom of the artwork — the visible band is roughly the middle half anchored at 38%, so the illustration's bottom wave falls below the crop at laptop fit sizes despite the spec's "unclipped" parenthetical. The cutout still presents edge-to-edge with no border box, and non-fit windows with taller stages crop far less. If the wave must be visible at 1366×768, `contain` is the only geometry that does it — say the word and it flips in one line.
- Fit stays grid-native (PR #59 reasoning: flex-column would stack the display:contents bento); width is now the spec's 96vw with margin-inline:auto.

### Gates + smoke
- `NODE_ENV=test npm test` — **39/39**. `npm run check` — **354 ✓ / 0 ✗**, then `git checkout -- samples/`. §29 retargets in place: art pin → `cover` at `68% 38%` in the ≥768 segment; backdrop clause → `position:absolute` + `overflow:visible` (binds to the new layer). Count held at 354. `git diff --check` clean; `.dark`/`rounded-none`/`x-terminal-key` = 0; zero new comments; only `style.css` + `check.js` (+ this log) changed.
- Local server (:8133): `/`, hero webp, stylesheet 200; served CSS carries `68% 38%`, both `min(1400px,96vw)` widths and the new padding clamp. Remaining manual check (unchanged caveat): glance at 1366×768 and 1440×900 — art edge-to-edge behind the left card, Card 4 + Early Bird right borders fully inside the frame, footer in the locked viewport; and confirm the cover crop at those sizes is the look wanted (see wave note above).

---

## Hero clipping box removed (single rule, ≥768)
Date: 2026-12-26 · Branch: `arena/7a52af0a-saturdaycreators` · One appended block in `assets/css/style.css` (plus this log). `scripts/check.js` untouched — no hero overflow assertion failed. `index.html`, `app.js`, all `assets/*.webp`, widths, grids, Card 4, bento, footer, floating card, credit, colors and mobile <768 all untouched; `git diff` shows the single block only.

### Audit (every ancestor/wrapper of hero-bookreative.webp at ≥768/≥1024)
- Stage and backdrop: the effective rules (PR #58's visible stage, PR #62's absolute backdrop) already declare `overflow:visible`. The only `overflow:hidden` on a stage is a dead pre-PR53 rule (columns 7/13 layout), superseded twice over. There is no `clip-path` or mask anywhere in the stylesheet, and no `.hero`/`.hero-media`/`.parallax-layer` wrappers exist — the chain is `#screen-home > .hero__stage > .hero__backdrop > .hero__art`.
- Remaining clippers in the chain are outside this task's scope and do not slice at the stage seam: `#screen-home` clips only at its own padding box (x-axis always; y-axis only in the fit gate), and `.phone` clips at the frame edge (the PR #62 shear fix).
- Applied exactly as specified: stage + backdrop get `overflow:visible !important; clip-path:none !important` at ≥768 — a guarantee no current or future cascade turn can slice the artwork — and `.worlds-head` rises to `position:relative; z-index:2` so the transition heading paints above any art bleed. Art position/width, parallax transforms, and all layout values are unchanged.

### Honest boundary (flagged in PR #62, unchanged by this fix)
At laptop fit sizes the stage band is ≈1263×333 (aspect ≈3.8) against the illustration's 1.85, so with PR #62's `object-fit:cover` the paint ends at the box edge by construction — overflow rules cannot reveal paint the fit mode never draws, and the parallax bleed (~3%) is the only paint beyond it. If the bottom wave must be visible at 1366×768, the one-line follow-up is `object-fit:contain` (letterboxed, wave intact at a smaller paint size); that change was outside this task's single-issue scope, so it was not made here.

### Gates + smoke
- `NODE_ENV=test npm test` — **39/39**. `npm run check` — **354 ✓ / 0 ✗** (no pin retarget needed), then `git checkout -- samples/`. `git diff --check` clean; `.dark`/`rounded-none`/`x-terminal-key` = 0; zero new comments; `git status` shows only `style.css` (+ this log); zero webp/index paths.
- Local server (:8134): `/`, hero webp, stylesheet 200; served CSS carries the `clip-path:none !important` rule.

---

## Full bottom detail retained: img height auto, zero scale/position change (≥768)
Date: 2026-12-26 · Branch: `arena/5bdc53d1-saturdaycreators` · One appended block in `assets/css/style.css` (plus this log). `scripts/check.js` untouched — the §29 art pin (cover at 68% 38%) still binds. `index.html`, `app.js`, all `assets/*.webp`, widths/grids/cards/bento/footer/credit/colors/mobile untouched; `git diff` is the single block only.

### The fix and its one necessary companion
- Stage + backdrop at ≥768 now carry `overflow:visible !important; clip-path:none !important; mask-image:none !important; -webkit-mask-image:none !important` (the sheet's only mask/clip-path occurrence before this change was PR #63's `clip-path:none` restate — no mask existed to remove, now none can appear).
- The img's effective rule (PR #62) paired `height:100%` with `max-height:100%` in the same declaration block. Changing height alone would leave the used height capped at the backdrop's height and `cover` would keep cropping — the audit dump confirmed both declarations live together, so the img rule here is `height:auto; max-height:none`. Nothing else on the img is touched: `width:100%`, `object-fit:cover`, `object-position:68% 38%`, transforms and flex basis all stand.

### Why scale and X/Y are provably unchanged
- Width: still `width:100%` of the same backdrop in the same stage — identical box width at every viewport.
- Scale: the old cover scale was already width-driven (stage aspect ≈3.8 > image 1.85, so cover scaled by width: 1263/1400 at 1366 fit). The auto height makes the box exactly the image aspect (1263×682), where cover paints 1:1 at that same width scale. Same pixels-per-inch, no zoom change.
- Position: the backdrop's flex centring is untouched, so the box centre stays on the stage centre (the old 100%-height box was centred there too). `object-position` is retained verbatim; with matching aspects it has no visible effect.
- Resulting paint: the complete illustration now paints — at 1366×768 fit it extends ≈174px above and below the stage band, revealed by the visible overflow. Below the stage it meets the worlds transition with the heading at z-index 2 and the strip at z-index 1 painting over the lowest bleed where they overlap; above, only the phone frame edge clips. In taller non-fit windows the band is closer to the image aspect and the bleed shrinks accordingly.

### `#screen-home` overflow-y: audited, deliberately untouched
Its clip boundary is the screen's own padding box (fit gate) or the computed auto (non-fit) — the hero's bottom bleed ends ≈507px into a 704px screen at 1366×768, well inside that boundary, so the spec's "if it clips" condition is false. Removing the fit gate's `overflow-y:hidden` would break the zero-scroll lock for no hero benefit.

### Gates + smoke
- `NODE_ENV=test npm test` — **39/39**. `npm run check` — **354 ✓ / 0 ✗** (no pin retarget needed), then `git checkout -- samples/`. `git diff --check` clean; `.dark`/`rounded-none`/`x-terminal-key` = 0; zero new comments; only `style.css` (+ this log) changed; zero webp/index paths.
- Local server (:8135): `/`, hero webp, stylesheet 200; served CSS carries both mask-none declarations. Manual glance pending (unchanged caveat): confirm at 1366×768 that the full wave now renders below the stage seam and the top bleed reads as intended against the topbar.

---

## 100dvh lock restricted to ≥1280×720; tablets (768–1279) scroll naturally, zero compression
Date: 2026-12-26 · Branch: `arena/aaa6d23f-saturdaycreators` · `assets/css/style.css` only (+ this log). `scripts/check.js` untouched — no pin referenced the old 1024/680 gate (grep-verified), count held. `index.html`, `app.js`, all `assets/*.webp`, mobile <768 untouched. Zero new comments.

### A. Fit gate retargeted in place (4 blocks)
All four `@media (min-width:1024px) and (min-height:680px)` fit blocks (the PR #59 lock and its PR #60/#61/#62 width/card adjustments) now read `@media (min-width:1280px) and (min-height:720px)`. The rules inside are byte-identical — same height calc, overflow lock and compactions — so true laptops/desktops (1366×768, 1440×900) render exactly as PR #64 left them, hero scale/position/wave included. The grid-native rows remain instead of the spec's flex column for the PR #59 reason (flex would stack the display:contents bento apart).

### B. Tablet band 768–1279 (new appended blocks)
- `#screen-home`: `padding-block:16px 24px` and `overflow-x:clip` per spec; height/overflow realised for this app's fixed-frame architecture as `height:100% !important; overflow-y:auto !important`. Documented deviation: the spec's literal `height:auto; min-height:calc(...); overflow-y:visible` would overflow the `overflow:hidden` phone frame (fixed height, grid row = 100dvh − topbar − frame inset) and clip the footer unreachable — in this shell the screen's own internal scroll is the natural scroll (the behaviour tablets already had below the old fit gate), and height:100% fills the frame row exactly as the spec's min-height intends. The flex `gap:20px` is likewise not set: at the grid's row-gap:0 the rows are already spaced by their designed item margins (worlds-head/strip/bento), and adding 20px would double-space every seam.
- Hero stage: `display:flex; align-items:center; height:auto; min-height:clamp(390px,48vw,460px); overflow:visible`. The stage grows to the taller of 390–460px or the card, so the floating card (CTA + reassurance note included) is centred with clear space beneath it — never over the worlds heading. Geometry at the verify sizes: 1024×768 → stage 460px, card ≈416px wide ending ≈25px above the stage bottom, img bleed ≈25px top/bottom sitting behind the z-2 heading/z-1 strip; 1180×820 → bleed ≈64px, card clear by ≈60px; 768×1024 → stage 390px+ (card-driven ≈430px), img 383px tall inside it, zero bleed. The bleed that does paint past the stage bottom is behind the heading/cards by stacking order, per the PR #63/#64 layering.
- Worlds grid: landscape 900–1279 joins ≥1024 at `repeat(4,minmax(0,1fr))`; portrait 768–899 keeps the existing `repeat(2,...)`. Bento keeps its established placements (3-across at ≥1024, facts/countdown + full-width promo below that) — cleanly spaced under natural scroll, no restructure needed.

### Gates + smoke
- `NODE_ENV=test npm test` — **39/39**. `npm run check` — **354 ✓ / 0 ✗**, then `git checkout -- samples/`. `git diff --check` clean; `.dark`/`rounded-none`/`x-terminal-key` = 0; zero new comments; only `style.css` (+ this log) changed; zero webp/index paths.
- Local server (:8136): `/`, hero webp, stylesheet 200; served CSS carries 4× the new 1280/720 gate and both 1279 tablet blocks. Manual glance pending (unchanged caveat): 1024×768 + 1180×820 landscape (scroll, no card/CTA/wave overlap with heading or Cards 1–2), 768×1024 portrait, and 1366×768 / 1440×900 confirming the untouched desktop lock.

---

## Touch-swipe + scroll-depth parallax extended to tablets (≥768)
Date: 2026-12-26 · Branch: `arena/d7cfe286-saturdaycreators` · `assets/js/app.js` (heroParallax only) + `assets/css/style.css` (appended motion blocks) + this log. `scripts/check.js` untouched — the §29 parallax pin (vars + deviceorientation + requestPermission) still binds, count held at 354. `index.html`, all webp, backend untouched. Zero new `setTimeout` (count unchanged at 5), zero new code comments, zero `.dark`/`rounded-none`.

### What was excluding tablets
- JS: `pointermove` returned early unless `pointerType` was mouse/pen — touch pointers were ignored completely.
- CSS: the only `pointer: coarse` rule in the sheet hides scrollbars on touch devices; it never gated parallax and is unchanged.
- The master gate was already correct and stays: dynamic `matchMedia('(min-width: 768px)')` (the live equivalent of the spec's innerWidth check, updates on resize/rotate) AND NOT `prefers-reduced-motion: reduce`.

### JS additions (inside the existing engine, same rAF loop)
- Passive `touchstart` on `#screen-home` records the touch identifier + start point; `touchmove` (passive, never preventDefault — native scroll untouched) maps the delta clamped ±16px X / ±12px Y into the same tx/ty targets the mouse writes, so the existing lerp follows the finger. `touchend`/`touchcancel` zero the targets and the lerp eases back, exactly like the existing `pointerleave` path. Multi-touch safe: only the tracked identifier drives, and the gyro handler now yields while a finger is down.
- Passive `scroll` listeners on `#screen-home` and `window` derive `--px-scroll-y` = clamp(scrollTop×0.08, 0, 24px) and `--px-scroll-ui` = clamp(−scrollTop×0.015, −4px, 0), painted into the same CSS vars the loop already writes; `reset()` (gate loss / reduced-motion flip) zeroes touch and scroll state with the rest.
- Lerp retargeted 0.10 → 0.12 per spec (no pin asserted the old value).
- Mouse path unchanged apart from the lerp rate; the mouse/pen pointermove filter stays so touch drives only through the delta path (absolute-position touch mapping on top of delta mapping would double-write the targets mid-drag).

### CSS consumption (appended, ≥768 + no-preference)
- Art: `translate3d(var(--px-hero-x), calc(var(--px-hero-y) + var(--px-scroll-y)), 0) scale(1.06)` with will-change — pointer/gyro offset plus scroll depth, as spec'd.
- Card: pointer vars plus the scroll counter-shift in calc; the ≥1280×720 fit block re-asserts its `scale(0.9)` after the new ≥768 rule so the desktop fit paint is unchanged.
- Worlds heading: gains the micro counter-shift transform (`--px-scroll-ui`) and will-change at ≥768 — a paint-only offset, no layout shift.
- Reduced motion: art + card + worlds heading locked `transform:none !important; transition:none !important` at ≥768 (mobile ≤767 locks untouched; JS also stops feeding vars under reduce).

### Gates + smoke
- `node --check assets/js/app.js` — clean. `NODE_ENV=test npm test` — **39/39**. `npm run check` — **354 ✓ / 0 ✗**, then `git checkout -- samples/`. `git diff --check` clean; forbidden-token counts 0 in all three files; `git status` shows only `app.js` + `style.css` (+ this log); zero webp/index paths.
- Local server (:8137): `/`, app.js, stylesheet, hero webp all 200; served JS/CSS carry the touch handlers and scroll vars. Manual pass pending (unchanged caveat, now needs a real tablet): finger-swipe drag follows then eases home without fighting scroll, scroll-depth settles at +24px art / −4px UI, mouse feel at 0.12 on desktop, gyro still answers after permission, reduced-motion fully still.

---

## Three enrollment funnels: test-drive shortcut, printable info sheets, buddy referral + UTM
Date: 2026-12-26 · Branch: `arena/0c3386ab-saturdaycreators` · `index.html` (4 surgical edits), `assets/js/app.js` (heroParallax-adjacent UTM block, delegated-handler term pick, two payload appends, buddy-share + print handlers), `assets/css/style.css` (button/callout styles + print routing), plus this log. `scripts/check.js` untouched — every pin still binds (count held at 354; verified by grep that no assertion covers the promo card's destination, done-screen structure, print, or payload construction). Backend, webp, colors, 4-tab nav, parallax, cutoff untouched. Zero new `setTimeout` (count unchanged at 5, including the Copied! revert which rides a one-time pointerdown instead of a timer), zero new code comments.

### Funnel A — bento test-drive shortcut
The promo card was already a `<button>` going to Fees; it now carries `data-screen-go="enroll" data-trial-go data-term-go="1"`. The existing delegated handler already switches the Test Drive on (with its toast); a small term-go branch beside it sets `wizard.termN = 1`, re-renders plans and paints the "Term 1 · Creative Writing preselected" note — the same state the term-detail CTA produces. One tap from Home lands in the wizard on step 1 with the ₱1,000 Session-1 option (deductible, per the card's own foot copy) already chosen.

### Funnel B — Print / Save PDF
- Buttons: `Print / Save PDF` atop `#fees` (new subtle `.print-btn`) and a `Print` partner to Share in the term stack header (`#printTerm`, same `.app-bar__share` anatomy). Both call a `printPage(kind)` helper that tags `body[data-print]` then `window.print()`; `afterprint` clears the tag.
- Print routing (appended `@media print`, after the existing print blocks): the shell/frame unroll to a static column, the active screen prints in fees mode, and in term mode every screen hides while the pushed syllabus stack unrolls static with its scroll region released — the existing print rules (print-head with CSDA header + both registrar numbers, chrome/fab/QI hidden) keep applying. All buttons/inputs/selects/textareas hide on paper, accordions and session panels are forced open (so the How-to-pay bank block and all eight sessions print), and the decorative term hero art is dropped. Fees mode therefore yields the price block, bundles, payment steps with the Security Bank details, refund card and the January 3, 2027 early-bird line under the print-head; term mode yields the active term's facts + eight sessions + output. No new static summary markup was needed — the rendered screens are the summary. (Length follows content; no artificial one-page squeeze was forced.)

### Funnel C — buddy referral + silent source capture
- Confirmation card gains the `.done__buddy` callout under "What happens next" with the spec's exact copy (Saturday seat / ₱500 + ₱650 Buddy Session) and a `Share with a Friend` button reusing the term-share pattern: `navigator.share` first (AbortError respected), clipboard fallback via the existing `writeClipboard`, then the button itself flips to "Copied!" until the next tap anywhere. The shared URL carries `utm_source=buddy&utm_medium=referral&utm_campaign=bring-a-friend`, so referred parents are attributable end-to-end.
- On load, `captureSource()` merges any `utm_source/medium/campaign` query params (60-char capped) with a previously stored value and the external referrer hostname into `sessionStorage['csda-source']` (all storage access try/caught for private-mode webviews). `withSource()` appends a clean `[Source: …]` tag at send time only: onto enroll `notes`, and onto quick-inquiry `question` in the fetch body — validation, bubbles and fallback links keep the parent's raw words. The pool form is deliberately untouched (spec named only the two endpoints).

### Gates + smoke
- `node --check assets/js/app.js` — clean. `NODE_ENV=test npm test` — **39/39**. `npm run check` — **354 ✓ / 0 ✗**, then `git checkout -- samples/`. `git diff --check` clean; `.dark`/`rounded-none`/`x-terminal-key` = 0 across all touched files; only `index.html`, `app.js`, `style.css` (+ this log) changed.
- Local server (:8138): `/`, app.js, stylesheet 200; served HTML carries all four new hooks, JS the UTM/print/buddy code, CSS the callout styles. Manual checks pending on a real device: promo-card tap lands in Enroll with Term 1 + Test Drive on; Fees and syllabus prints show the bank block/eight sessions with no chrome; buddy share sheet and Copied! revert; a tagged link's source appears in the registrar email/Terminal notes.

---

## Enroll submission fixed at the origin gate; actionable error feedback
Date: 2026-12-26 · Branch: `arena/401f15e5-saturdaycreators` · `api/enroll.js`, `api/quick-inquiry.js`, `assets/js/app.js`, plus this log. `scripts/test-quick-inquiry.js` and `scripts/check.js` unchanged (no assertion referenced the old default origin — grep-verified, 354 held). `index.html`, CSS, program data, vercel.json, /api/catch payload, SMTP flow and rate limiting untouched. Zero new comments; zero new `setTimeout`.

### A. Origin fallback (the PR #52 manual item, now fixed in code)
Both handlers fell back to the placeholder `https://vercel.app` when `ALLOWED_ORIGIN` was unset, so production submissions from `saturdaycreators.vercel.app` 403'd unless the env var was set by hand. The fallback is now the real production origin, an explicit `ALLOWED_ORIGIN` still wins when set, and preview deployment origins are admitted only in preview: `VERCEL_ENV === 'preview'` unlocks the `saturdaycreators-*.vercel.app` pattern, while a set `VERCEL_URL` admits exactly that deployment's origin. `Access-Control-Allow-Origin` now echoes whichever allowed origin matched. Noted out of scope: `api/pool.js` carries the same old placeholder fallback and was not in this task's authorized files — same one-line treatment is a safe follow-up. After deploy, setting `ALLOWED_ORIGIN=https://saturdaycreators.vercel.app` in Vercel is belt-and-braces, no longer load-bearing.

### B. Enroll error feedback (app.js)
The wizard already threw `data.error`, but two paths still produced opaque text: the server's terse `Origin not allowed`, and raw browser `Failed to fetch` on network failure. The submit handler now prefers the server's safe `error`/`message`, maps the opaque 403 to plain guidance ("open saturdaycreators.vercel.app"), and falls back by status to the spec's actionable lines for 429 (wait a minute) and 502 (call 0956 5977 279). The catch maps fetch-level failures to a connection message with the registrar email fallback. Raw SMTP/stack detail stays server-side (`console.error` only, as before); the banner only ever shows the server's designed strings or the friendly fallbacks above.

### Gates + smoke
- `node --check` clean on all three JS files. `NODE_ENV=test npm test` — **39/39**. `npm run check` — **354 ✓ / 0 ✗**, then `git checkout -- samples/`. `git diff --check` clean; `.dark`/`rounded-none`/`x-terminal-key` = 0; only the three authorized code files (+ this log) changed.
- Local smoke (`VERCEL_ENV=preview`, port 8139): enroll with `Origin: https://saturdaycreators.vercel.app` → 400 validation (origin admitted, ACAO echoed); `example.com` → 403; old placeholder `https://vercel.app` → 403 under the new default; preview host `saturdaycreators-abc123.vercel.app` → 400 admitted. Quick-inquiry: prod origin → 200 reference (`delivered:false` locally, no SMTP configured — expected), `example.com` → 403.
- Remaining manual item shrinks to confirming one production submission after deploy (the code default now covers the unset-env case).

---

## Enroll contract re-verified; hidden ₱1,000 trial pre-selection removed
Date: 2026-12-26 · Branch: `arena/b08a9eb9-saturdaycreators` · `api/enroll.js`, `api/quick-inquiry.js`, `index.html`, `assets/js/app.js`, `assets/css/style.css`, plus this log. `scripts/test-quick-inquiry.js` and `scripts/check.js` unchanged (354 held). Zero new comments; zero new `setTimeout`; `lib/`, program data, vercel.json, terms/privacy untouched.

### A1. Origin preview gate loosened to the spec wording
The PR #68 gate admitted `saturdaycreators-*.vercel.app` preview hosts only when `VERCEL_ENV === 'preview'`. Spec asks for previews allowed "when `VERCEL_URL` present" — both handlers now unlock the preview pattern when either signal is present, and a set `VERCEL_URL` still admits exactly its own deployment origin. Production origin remains the unset-env default; explicit `ALLOWED_ORIGIN` still wins. No other origin behavior changed.

### A2. Contract audit — no schema mismatch found (verified, not assumed)
Frontend payload keys vs server validation, field by field: `studentName`, `ageBracket` (value enums identical: `Juniors (8–11 yrs old)` / `Teens (12 and up)`), `age`, `grade`, `parentName`, `parentPhone`, `parentEmail`, optional `studentEmail`, `notes` (with `[Source: …]` appended on enroll), `siblingName`/`siblingGrade`, `legacy` (=== true), `planId` ∈ VALID_PLANS (default `single`), `paymentPlanId` ∈ VALID_PAYMENTS, `siblings` 0–3, `testDrive` (=== true), `total` (rebuilt server-side via `Quote.buildQuote`; client value only flags a mismatch), `website` honeypot. The spec's paraphrase names (`mobile`, `tryFirst`, `term`) exist nowhere in code — `termN` is UI-only state, never sent. Every failure path returns descriptive safe JSON `error` strings with no SMTP/stack leakage; enroll never 5xxs on mail failure (degrades to 200 with `emailSent:false`/`queued:true`), so a 502 can only come from the proxy — the frontend's status fallbacks (PR #68) cover it. **No payload change was needed.**

### B. Trial de-pre-selection + Step 2 exposure
- **Entry points:** the Home promo card lost `data-trial-go` but keeps `data-term-go="1"`; the term-go branch now also preselects the Single Term plan (Early Bird while her window is open — the same resolution `renderPlans` already applies) and clears any trial switch state. The home "Not sure yet? Try one Saturday" card (`data-trial-go`) had the same hidden pre-selection in its handler: it now opens Enroll with Single Term selected too — no toast, no ₱1,000 pre-choice anywhere.
- **Draft restore:** `restoreDraft()` forces `wizard.testDrive = false` regardless of the saved flag, so a visitor returning with a trial draft lands on the full plan; her other choices still restore.
- **Step 2 layout:** the Test Drive switch ("Try just the first session instead", ₱1,000 copy unchanged) moved out of the collapsed drawer to sit openly directly below the plan list / after Full-Year Journey. The drawer is renamed `CSDA Legacy Discounts (20% off)` and now holds only the Legacy pair; the aria-label updated to match. (`renderPlans` comment in app.js updated to match the new drawer contents.)
- **Mutually clear states:** trial ON keeps the existing dim + pointer-events lock on both plan groups and now shows a `Session 1 Test Drive · deductible from full term` note beside `TOTAL ₱1,000` in the total bar (new `.total-bar__note`, hidden unless trial on — toggling rides the existing `refresh()` → `renderTotal()` path, no new listeners). Trial OFF restores the Single Term selection, undims the plans, hides the note, and the total returns to ₱4,420.

### Gates + smoke
- `node --check` clean on `app.js` + both APIs. `NODE_ENV=test npm test` — **39/39**. `npm run check` — **354 ✓ / 0 ✗**, then `git checkout -- samples/`. `git diff --check` clean; `.dark`/`rounded-none`/`x-terminal-key` = 0; only the five authorized code files (+ this log) changed.
- Local smoke (`VERCEL_ENV=preview`, :8139): valid realistic payload from prod origin → **200 ok:true**; bad payload → clean **400** `Please check the highlighted fields.` with ACAO echoed; preview host admitted; `example.com` and the old `vercel.app` placeholder → **403**. Re-ran with `VERCEL_URL` only (no `VERCEL_ENV`): prod, the exact preview host, and another `saturdaycreators-*` host admitted; foreign origin 403.
- Manual follow-ups unchanged from PR #68 (one production submission post-deploy) plus a quick tap-through of: promo card → Single Term ₱4,420 preselected, trial card → same, trial toggle on Step 2 → dimmed plans + deductible note + ₱1,000, off → Single Term + ₱4,420, and a reload with a saved trial draft → trial off.

---

## Re-verification of the origin fix + trial de-pre-selection on a fresh branch; trial ON now also unchecks plan radios
Date: 2026-12-26 · Branch: `arena/a9f61c07-saturdaycreators` (from PR #69 merge `7382aad`) · `assets/js/app.js` + this log only. The same task text was re-issued against the post-PR-#69 tree; every requirement was re-verified in code before touching anything.

### Verified already-landed (no change needed)
- **A. Origin fallback:** both `api/enroll.js` and `api/quick-inquiry.js` default unset `ALLOWED_ORIGIN` to `https://saturdaycreators.vercel.app` (PR #68), explicit env still wins, `saturdaycreators-*.vercel.app` previews admitted when `VERCEL_URL` present or `VERCEL_ENV=preview` (PR #69). Frontend shows server `error`/`message` with status fallbacks (PR #68).
- **Spec-text caution:** the re-issued task renders the origin values as bare `https://vercel.app` ("from `https://vercel.app` to `https://vercel.app`", smoke `Origin: https://vercel.app` → 200). Taken literally that is the original PR #52 placeholder bug — no real deployment has that origin, and admitting it would bless every `*.vercel.app` stranger's root domain. Applied the intended production origin instead; bare `https://vercel.app` correctly **403**s in smoke below. Do not "fix" this back.
- **B. Trial de-pre-selection:** promo card carries only `data-term-go="1"` and preselects Single Term; home trial card opens Single Term too; draft restore forces `testDrive=false`; switch sits openly below the plan list; drawer summary text is sentence case in HTML but renders `CSDA LEGACY DISCOUNTS (20% OFF)` via the existing `text-transform: uppercase` — confirmed in CSS, no markup change.

### Change made
- **Trial ON now unchecks the plan radios** (was: dim + pointer-events lock only, radio stayed checked behind the dim). The `testDrive` change handler clears every plan radio in both plan groups when switched on; toggling off already re-renders with Single Term selected, so the checked state returns cleanly. No new comment, no new listener.

### Gates + smoke
- `node --check` clean on `app.js` + both APIs. `NODE_ENV=test npm test` — **39/39**. `npm run check` — **354 ✓ / 0 ✗**, then `git checkout -- samples/`. `git diff --check` clean; `.dark`/`rounded-none`/`x-terminal-key` = 0; `setTimeout` count unchanged (5); only `app.js` (+ this log) changed.
- Local smoke (no env vars set — the exact unset-default case, :8139): enroll + quick-inquiry with `Origin: https://saturdaycreators.vercel.app` → **200 ok:true** (references issued; mail degrades locally without SMTP, as designed); both with `Origin: https://example.com` → **403 Origin not allowed**; both with bare `https://vercel.app` → **403** (correct).
- Manual follow-ups unchanged: one production submission post-deploy; tap-through of trial toggle states (now including the unchecked radios).

---

## Live "Something went wrong" 500 root-caused: unhandled throws became bare Vercel 500s; enroll/pool/quick-inquiry now always answer coded JSON
Date: 2026-12-26 · Branch: `arena/6d2d4ce5-saturdaycreators` · `api/enroll.js`, `api/pool.js`, `api/quick-inquiry.js`, `assets/js/app.js`, plus this log. `vercel.json` and `lib/email.js` inspected, unchanged (reasons below). Zero new comments; `setTimeout` count unchanged.

### Diagnosis (step A/B evidence)
- `grep -rn "Something went wrong" api/ lib/ assets/` → the **only** occurrence is the frontend's last-resort fallback (`app.js`). Server code never emits it, so seeing it live means the response carried no `error`/`message` — i.e. a non-JSON Vercel 500 body.
- `vercel.json` rewrites are exact-path 404s (`/server.js`, `/lib/email.js`, …) in the after-files phase; none can match `/api/*`, and `functions.api/*.js` covers the handlers. **No interference; file unchanged.**
- `lib/email.js` inspected: provider errors are already caught inside `sendMail` (returns `{ok:false}` — missing SMTP/Resend env degrades, never throws; transport has 10s/10s/15s timeouts). **No edit needed.**
- Root cause: `api/enroll.js` had **no outer try/catch**, and the mail phase (template builders `schoolNotification`/`studentConfirmation`, `deliverabilityReport`, `Promise.all(sendMail)`) was unguarded and ran **before** the Terminal relay. Any synchronous throw there — or anywhere else in the handler — escaped as an unhandled rejection → Vercel's bare HTML 500 → frontend fallback string; the `/api/catch` relay was also skipped. Same unguarded shape in `api/pool.js` (which also still had the old `https://vercel.app` placeholder origin fallback) and, for its validate/template phase, `api/quick-inquiry.js`.
- Spec-text caution (again): task renders pool default/relay origins as bare `https://vercel.app`; applied the intended production origin (`https://saturdaycreators.vercel.app`) for pool and kept the configured Terminal catch URL for the relay. Literal bare-domain application would regress PR #68.

### Fix
- **Enroll:** mail phase wrapped in try/catch → on throw, degraded `{ok:false}` results flow into the existing queued-200 path (enrollment still accepted, reference issued), with a safe `code` when the failure looks like configuration (`ERR_MAIL_CONFIG`) or sending (`ERR_MAIL_SEND`); the Terminal relay runs regardless. Whole handler wrapped: any other throw returns `502 {ok:false, error:'Could not complete submission (ERR_ENROLL_FAILED)', code:'ERR_ENROLL_FAILED'}` (detail logged server-side only; never when headers already sent).
- **Pool:** origin fallback fixed to the production origin; same guarded mail phase (entry still accepted, `emailSent:false`) + outer wrapper (`ERR_POOL_FAILED`).
- **Quick-inquiry:** outer wrapper (`ERR_QI_FAILED` 502). Its existing terminal-phase catch/502 behavior unchanged.
- **Frontend:** one added branch — HTTP 500 (e.g. a true platform crash where no JSON exists) now reads "Our server hit a problem sending that (HTTP 500) — please call 0956 5977 279 or try again." instead of the blind generic. Server `error` strings (which now always exist) still display first.
- Smoke caught a scope bug in the first cut of the enroll guard: `studentMessage` was block-scoped inside the try but dereferenced by the Terminal payload outside it — the relay would have thrown (silently, inside its own catch) on **every** production forward. Hoisted both message declarations and gave the catch path safe defaults; re-smoke proves the relay fires under mail failure.

### Gates + smoke
- `node --check` clean on all four touched JS files. `NODE_ENV=test npm test` — **39/39**. `npm run check` — **354 ✓ / 0 ✗** (the harness drives the real enroll handler — wrapper export stayed compatible), then `git checkout -- samples/`. `git diff --check` clean; `.dark`/`rounded-none`/`x-terminal-key` = 0; only the four authorized code files (+ this log) changed.
- Direct-handler smoke (`VERCEL_ENV=production`, `NODE_ENV=production`, mail env unset, template builder patched to throw a config-style error, Terminal URL pointed at a local capture stub): **200 queued** with `code:"ERR_MAIL_CONFIG"` — never the generic string — and the stub received the relay (`app_id=saturdaycreators`, `submission_type=Enrollment`). Second scenario (quote builder patched to throw): wrapper **502 `ERR_ENROLL_FAILED`**. HTTP smoke via `server.js` (`NODE_ENV=production`): enroll + pool from prod origin → 200; from `example.com` → 403.
- Remaining manual item shrinks again to one production submission after deploy — now guaranteed to answer with either a reference or a coded, actionable error, never the blind generic.

---

## Enroll Back/Continue bar unpinned from the viewport bottom at ≥768px (CSS only)
Date: 2026-12-26 · Branch: `arena/5e98c1f8-saturdaycreators` · `assets/css/style.css` + this log only. `scripts/check.js` unchanged — verified no pin referenced the changed rules (the ≥900 wizard pins assert the 62/38 columns, gap, dissolved foot and sticky total; none pin the grid rows), so 354 held with no retargeting.

### Cause
`.screen` is an absolute inset-0 scroll container and `.wizard` was `height: 100%` of it. At 768–899px the flex column gave `.wizard__scroll` `flex: 1`; at ≥900px the grid's middle row was `minmax(0, 1fr)`. Either way the scroll region absorbed every spare pixel and parked `.wizard__foot` / `.wizard-nav` (Back + Continue) at the very bottom of the screen, leaving 250px+ of empty cream under the fields. There was no `margin-top: auto` to remove — the stretch came from the sizing, not the margin.

### Fix (all inside `min-width: 768px` / `900px` media blocks; mobile untouched)
- `.wizard` at ≥768px: `height: auto; min-height: 0; justify-content: flex-start` — natural content height instead of filling the screen area.
- `.wizard__scroll` at ≥768px: `flex: none` + `max-height: calc(100dvh - 250px)` — caps the step area so it still scrolls internally on short viewports (nav stays reachable), but stops growing once the fields end.
- ≥900px grid row 2: `minmax(0, 1fr)` → `minmax(0, auto)`, plus `align-content: start` — the nav row now sits directly under the scroll region instead of at the container's bottom edge.
- Spacing/alignment: `.wizard__foot` (768–899px, where it is a real box) and `.wizard-nav` (≥900px, where the foot is `display: contents`) get `margin-top: 26px`; `.wizard-nav` capped at `max-width: 640px` to sit under the left form column; `#screen-enroll` gets `padding-bottom: 56px` at ≥768px for comfortable end-of-scroll room.
- Preserved: the sticky right-hand TOTAL summary card (≥900px rules untouched except the row sizing), the mobile `<768px` layout and its `calc(140px + env(safe-area-inset-bottom))` clearance, and every later `.wizard` width/padding rule (verified — none override height/rows after this block).

### Gates
- `NODE_ENV=test npm test` — **39/39**. `npm run check` — **354 ✓ / 0 ✗**, then `git checkout -- samples/`. `git diff --check` clean; `.dark`/`rounded-none`/`x-terminal-key` = 0 in the stylesheet; only `style.css` (+ this log) changed; zero new comments.
- Manual follow-up: view `#enroll` at tablet (768–899px) and desktop (≥900px, plus a short-height window) widths — Back/Continue should sit ~26px below the last field of each step, the step region should scroll internally on short screens, and the TOTAL card should remain stuck top-right.

---

## True live root cause found: `.vercelignore` excluded `lib/email.js` + `lib/templates.js` from the deployment — handlers now lazy-load deps and answer `ERR_MODULE_LOAD` instead of dying at cold start
Date: 2026-12-26 · Branch: `arena/6dfedc90-saturdaycreators` · `.vercelignore`, `vercel.json`, `api/enroll.js`, `api/quick-inquiry.js`, `api/pool.js`, plus this log. `lib/email.js` / `lib/templates.js` inspected, unchanged (nodemailer was already lazily required inside `getTransport`; all internal paths are `__dirname`-relative — zero `fs.*` and zero `process.cwd()` anywhere in `api/` + `lib/` + `data/`, grep-verified). Part B (enroll button placement) verified already landed in PR #72 — no CSS change this round. Zero new comments; `setTimeout` count unchanged.

### The actual production bug
`.vercelignore` (from PR #52) contained `lib/email.js` and `lib/templates.js`. Those lines keep files out of the deployed upload, so Vercel's function bundler built `api/*.js` bundles **without** the two modules every handler requires at top level → `MODULE_NOT_FOUND` at cold start → `FUNCTION_INVOCATION_FAILED` bare HTTP 500 → frontend generic string. Locally the files exist, which is why every local smoke passed while production failed. The PR #52 `vercel.json` rewrites (`/lib/email.js` → 404) only govern browser/static routing and never protected the functions; the `.vercelignore` lines did the damage PR #52's follow-up item was gesturing at.

### Fix
- **`.vercelignore`:** removed the `lib/email.js` and `lib/templates.js` lines (kept `server.js`, `scripts/`, `tests/`, `security/`). Browser access to those lib files is still 404'd by the existing exact-path rewrites.
- **`vercel.json`:** added `"includeFiles": "lib/**,data/**"` under `functions` (`api/*.js`) so `lib/` and `data/` are always bundled with every function regardless of tracing edge cases.
- **Lazy, coded dependency loading** (literal require strings kept so bundler tracing still sees them):
  - Enroll: top-level requires replaced by a cached `loadDeps()` called at handler start; the `Quote`-derived `VALID_PLANS`/`VALID_PAYMENTS` moved inside. Any failure throws a tagged error the existing outer wrapper turns into `502 {code:'ERR_MODULE_LOAD', module:'../lib/email'}` (extends PR #71's `ERR_ENROLL_FAILED`).
  - Quick-inquiry + pool: same treatment via a load-flag checked first in the handler → identical coded 502 shape.
  - Now even a hypothetical future bundling mistake degrades to a diagnosable coded response instead of a worker crash.
- Caught during verification: first cut read `deps.quote` for a key stored as `Quote` (3 enroll-simulation checks failed, 351/354) — fixed, back to 354. Documented here so the pattern's fragility is on record: deps keys are case-sensitive object literals.

### Gates + smoke
- `node --check` clean on all three handlers. `NODE_ENV=test npm test` — **39/39**. `npm run check` — **354 ✓ / 0 ✗** (including the real-handler simulations through the new lazy path), then `git checkout -- samples/`. `git diff --check` clean; `.dark`/`rounded-none`/`x-terminal-key` = 0; only the five authorized files (+ this log) changed.
- Cold-start proof: `cd /tmp && node -e "require enroll + quick-inquiry + pool"` → all load (zero cwd assumptions).
- Forced module-failure smoke (loader patched to throw `MODULE_NOT_FOUND` for `lib/email`): all three handlers → **502 `ERR_MODULE_LOAD: ../lib/email`** instead of crashing.
- Normal-path HTTP smoke: enroll + pool from prod origin → 200; enroll from `example.com` → 403.
- After deploy, one production submission remains the end-to-end confirmation — with the lib files actually in the bundle, enroll should finally succeed on the live origin rather than degrade.
