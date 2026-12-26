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
