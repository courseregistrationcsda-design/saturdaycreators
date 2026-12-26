# saturdaycreators — vibe-check Security Audit (Read-Only)

**Date:** 2026-12-26 · **Branch:** `arena/8d0697de-saturdaycreators` @ `1b1b42f` · **Checker:** `benavlabs/vibe-check` (cloned to `/tmp/vibe-check`, removed after audit) · **Method:** Part A external scan + Part B 17-category code audit per `AI-CHECKLIST.md`/`AGENTS.md`. **No application code was modified by this audit** — this report and a `.ai/DEVELOPMENT_LOG.md` entry are the only outputs.

**Production URL:** `https://saturdaycreators.vercel.app` (per `HANDOVER.md:7`, `DEPLOY.md:71`, `data/program.js:69`). The task text's bare `https://vercel.app` is a placeholder — scanning it would audit Vercel's own marketing site, not this app.

## Scoreboard

| # | Category | Verdict |
|---|----------|---------|
| 1 | SECRETS_EXPOSURE | **FAIL** |
| 2 | DATABASE_ACCESS | N/A |
| 3 | AUTH_MIDDLEWARE | WARN |
| 4 | ACCESS_CONTROL | N/A |
| 5 | FRONTEND_SECRETS | PASS |
| 6 | SSRF | PASS |
| 7 | CSRF | WARN |
| 8 | SECURITY_HEADERS | **FAIL** |
| 9 | CORS | WARN |
| 10 | RATE_LIMITING | WARN |
| 11 | SQL_INJECTION | N/A |
| 12 | XSS | PASS |
| 13 | PAYMENT_WEBHOOKS | N/A |
| 14 | FILE_UPLOADS | N/A |
| 15 | ERROR_HANDLING | WARN |
| 16 | PASSWORD_HASHING | N/A |
| 17 | DEPENDENCIES | WARN |

**Totals: 2 FAIL · 6 WARN · 3 PASS · 6 N/A** (of 17). No CRITICAL. The app is a stateless, email-only public enrollment site (no database, no accounts, no payments, no uploads), which is why 6 categories are genuinely N/A rather than gaps.

---

## Part A — External (live) scan: BLOCKED by sandbox network

- `python3 /tmp/vibe-check/skills/vibe-check/scripts/check.py https://saturdaycreators.vercel.app --json` → exit 2, `TLS/SSL connection has been closed (EOF)`. Same result against the task's bare `https://vercel.app`, and sandbox `curl -sI` to production returns empty headers. **Do not re-run expecting a different result from this sandbox.**
- The fetch tool *could* reach production and confirmed: `/` serves the current build; **`/server.js` and `/lib/email.js` return their full source verbatim** (see Category 1); `/.env` and `/.git/config` errored without content (weak "not served" signal only — no HTTP status obtainable this way); `/package.json` fetch errored inconclusively.
- **For the human, from any network that can reach Vercel:**
  ```
  python3 check.py https://saturdaycreators.vercel.app --json
  curl -sI https://saturdaycreators.vercel.app/ | grep -iE 'content-security|strict-transport|x-frame|access-control|set-cookie'
  curl -s -o /dev/null -w '%{http_code}\n' https://saturdaycreators.vercel.app/.env
  curl -s -o /dev/null -w '%{http_code}\n' https://saturdaycreators.vercel.app/server.js
  ```
- Everything below marked "config evidence" comes from `vercel.json`/source, because live headers could not be captured from the sandbox.

---

## Part B — 17-category findings

### 1. SECRETS_EXPOSURE — FAIL

**What's wrong.** No real secret was found in the repo, but the deployment publicly serves server-side source:
- Live `GET /server.js` → 200 with full source (local dev server; on Vercel it is just a static file).
- Live `GET /lib/email.js` → 200 with full source — including env-var names (`RESEND_API_KEY`, `SMTP_PASS`, `ALLOWED_ORIGIN` read at `lib/email.js:75,104-110`), mail-splitting logic, and header-injection defenses. An attacker gets a complete map of the mail pipeline for free.
- Root cause: Vercel serves the project root statically; `vercel.json` has no exclusion for `server.js`/`lib/*.js` (only `data/program.js`, `lib/quote.js`, `lib/phase.js` are *intended* public — they are `<script src>` tags at `index.html:1207-1209`).

**What's at risk.** Source disclosure aids targeted attacks (exact validation regexes at `lib/email.js:54-59`, rate-limit thresholds, Terminal forward target). No credentials leak today *because* secrets live only in Vercel env vars — but that invariant is invisible to anyone who only sees the deployment.

**What's already secure.** `.env*` gitignored; only `.env.example` tracked, placeholders only (`SMTP_PASS=your-16-character-app-password`); `git ls-files` shows no `.env`; full-history grep for `sk_live`/`AKIA`/`ghp_`/private-key patterns = clean; workspace `samples/` use `@example.com` fixtures. `/.env` and `/.git/config` not served (weak fetch-tool signal).

**Fix (P0).** Exclude non-public source from the deployment — test `.vercelignore` entries (`server.js`, `lib/email.js`, `lib/templates.js`, `package.json`) on a preview deploy and confirm `/api/*` functions still bundle their `lib/` imports (Vercel function tracing should include them even if static serving is excluded); fallback is a `vercel.json` rewrite of those paths to 404 **before** filesystem serving. Verify: `curl` the paths on preview → 404, `/api/enroll` still 200, then run the gate suite (§ Fix plan).

### 2. DATABASE_ACCESS — N/A

No database exists. Grep for `supabase|firebase|createClient` across all JS/JSON/HTML = nothing; handlers are stateless and persistence is email-only. Nothing to enable RLS on. (If a database is ever added, this category must be re-audited before launch.)

### 3. AUTH_MIDDLEWARE — WARN

**Routes (exhaustive):** `api/enroll.js:80`, `api/pool.js:67`, `api/quick-inquiry.js:279`, `api/notify.js:66` (POST-only, `405` otherwise), `api/go-discord.js:16`, `api/go-class.js:13` (fixed-target 302s). **No route has any caller authentication** — no `Authorization`/`x-api-key` check anywhere (only outbound `Bearer` to Resend at `lib/email.js:197`). That is by design for public enrollment forms, and no route returns or modifies user data (there is no user data store), so this is WARN not FAIL. Two concrete exposures:
- `api/notify.js` has **zero frontend callers** (grep of `index.html`/`assets/` = none) yet remains a live, unauthenticated mail-sending endpoint — dead attack surface. Remove it or gate it, after confirming no external caller depends on it.
- Public forms rely entirely on rate limiting + validation + honeypot; there is no proof-of-humanity beyond that.

**Fix (P2).** Delete or auth-gate `api/notify.js`; keep the public forms unauthenticated by design but document that decision in `DEPLOY.md`.

### 4. ACCESS_CONTROL — N/A

No resource IDs, no records, no per-user objects are read or written. Nothing to own-check.

### 5. FRONTEND_SECRETS — PASS

Secret-pattern grep over tracked files = clean (excluding placeholders/`process.env`); no `NEXT_PUBLIC_*`/`VITE_*`/`REACT_APP_*` vars anywhere; browser-side calls go only to same-origin `/api/*`; no `.js.map` files exist and there is no build step to emit them (`find . -name '*.map'` = none). `data/program.js` is intentionally public (school contacts, bank details, fees) — that is a business/privacy decision for the registrar to confirm, not a secret leak. Residual: the Category-1 source exposure hands attackers the frontend's validation logic, but contains no keys.

### 6. SSRF — PASS

No user-supplied URL is ever fetched. The complete fetch surface is fixed: `https://api.resend.com/emails` (`lib/email.js:195`) and the Terminal catch (`api/enroll.js:272-273`, `api/quick-inquiry.js:8,350`) whose URL comes from the server-only `TERMINAL_CATCH_URL` env or a hard-coded default host. Nothing to validate, no private ranges reachable from input.

### 7. CSRF — WARN

**Good:** the app sets **no cookies at all** (grep `Set-Cookie|document.cookie` across `api/ lib/ server.js assets/ index.html` = none), so there is no session to ride. **Weak:** state-changing POSTs carry no CSRF token and no server-side `Origin` check beyond the CORS response header (which doesn't stop non-browser or "simple request" cross-site posts). Exploitability is low today (handlers require JSON-shaped bodies; impact is "send an email to the school/registrar"), but the correct posture is: once `ALLOWED_ORIGIN` is set (Category 9), also reject POSTs whose `Origin` is present and not on the allowlist. GET routes change no state (`/go/*` only redirect; `?from=` is log-only).

### 8. SECURITY_HEADERS — FAIL

**Config evidence (`vercel.json`, global `/(.*)`):** only `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: geolocation=(), microphone=(), camera=()`. **Missing anywhere in config: `Content-Security-Policy`, `Strict-Transport-Security`, `X-Frame-Options`/`frame-ancestors`** — on pages *and* static assets. (Vercel may add HSTS at the platform edge; unverifiable from this sandbox — the human `curl` above settles it. Vercel does not add CSP for you.) Two inline scripts (`index.html:61` js-class bootstrap, `index.html:277-295` countdown hydrator) mean a strict `script-src 'self'` will break the page until they are hashed/nonce'd or moved to `assets/js/app.js` — plan for that, ship Report-Only first.

**Fix (P0, in `vercel.json` only — no app code touched):**
```
Content-Security-Policy: default-src 'self'; script-src 'self' '<hash-of-inline-1>' '<hash-of-inline-2>'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'
Strict-Transport-Security: max-age=31536000; includeSubDomains
X-Frame-Options: DENY
```
Ship first as `Content-Security-Policy-Report-Only`, watch browser consoles on the preview, then enforce. Manual verification: load every screen (Home/Fees/Enroll/Help/Terms deep-link) with zero CSP violations.

### 9. CORS — WARN

Identical helper in `api/enroll.js:47-55`, `api/notify.js:34-42`, `api/pool.js:35-43`, `api/quick-inquiry.js:66-78`: when `ALLOWED_ORIGIN` is set, echoes only that exact origin (+`Vary: Origin`) — correct. **When unset, degrades to `Access-Control-Allow-Origin: *`** (`lib/email.js:110` defaults `allowedOrigin` to `''`). Methods are pinned `POST, OPTIONS`, header pinned `Content-Type`, and **no `Access-Control-Allow-Credentials` is ever sent**, so the dangerous wildcard+credentials combo is absent. `DEPLOY.md:61` says prod *should* set `ALLOWED_ORIGIN=https://saturdaycreators.vercel.app`, but that could not be verified from the sandbox (live ACAO header needed). **Fix (P1, zero code):** confirm/set `ALLOWED_ORIGIN` in Vercel prod env, then `curl -sI -X POST -H 'Origin: https://evil.example' …/api/enroll` must show no `Allow-Origin` for the evil origin. Optional hardening: fail closed in code (remove the `*` fallback) — a code change, do it in its own PR with the gate suite.

### 10. RATE_LIMITING — WARN

All four POST endpoints limit per IP per minute and return **429** with a generic message: enroll 5 (`api/enroll.js:31-32,104-105`), notify 5 (`api/notify.js:18-19,90-91`), pool 5 (`api/pool.js:19-20,91-92`), quick-inquiry 6 (`api/quick-inquiry.js:14-15,300-303`, plus a 90s duplicate-submission guard at `:137`). **Weaknesses:** (a) counters are in-memory `Map`s — per serverless instance, reset on cold start, not shared; (b) client IP is the **first `x-forwarded-for` entry** (`api/enroll.js:100`, `api/notify.js:86`, `api/pool.js:87`, `api/quick-inquiry.js:94`), which a direct client can spoof to rotate identities. **Fix (P1):** prefer the platform-set client IP (Vercel provides `x-real-ip`/request IP) over client-supplied XFF, and/or add a Vercel firewall/WAF rate rule or a shared store (e.g. Upstash) for the four POST routes. Keep current thresholds.

### 11. SQL_INJECTION — N/A

No database, no SQL, no ORM anywhere in the codebase. Nothing to parameterize.

### 12. XSS — PASS

Server mail templates escape every user-controlled interpolation: `escapeHtml` (`lib/email.js:61-68`) is applied 52× in `lib/templates.js` alone (names, emails, phones, messages at `:128,154,170-175`…) plus throughout `lib/email.js` (`:517-552,570-576`). Frontend `innerHTML` sinks in `assets/js/app.js` (30+ sites) render trusted `data/program.js` literals; the sinks that touch typed input escape it (`app.js:1222-1225` review step with local `escapeHtml` at `:1231`, `:1269`) or use `textContent` (`:1598,1607-1609`); the one mailto built from form data URI-encodes both parts (`:1613-1618`). Header injection is also handled: `clean()` strips CR/LF (`lib/email.js:41-48`) and `isValidEmail` rejects function-characters (`:54-59`). Residual advice: any *new* `innerHTML` sink must escape or switch to `textContent` — the pattern is sound, keep it that way.

### 13. PAYMENT_WEBHOOKS — N/A

No Stripe, no webhooks, no online payment capture. Fees are collected by manual bank deposit; the site only *displays* deposit instructions in confirmation email. Nothing to verify signatures on.

### 14. FILE_UPLOADS — N/A

No upload endpoints (JSON POST only; local dev server caps bodies at 1 MB, `server.js:101`). Nothing to validate by magic bytes.

### 15. ERROR_HANDLING — WARN

**Good:** no stack traces, SQL, or file paths in any client response; validation failures return field-level messages only (`api/enroll.js:159`, `api/pool.js:136`, `api/quick-inquiry.js:318`); the dev server's catch-all is generic (`server.js:91`); no debug/docs endpoints exist (no `/docs`, GraphQL, actuator, `phpinfo`, etc.). **Weak:** upstream provider error *messages* flow to clients — `lib/email.js:320` returns `error.message` from `send()`, embedded in responses at `api/enroll.js:244,358,383` and `api/pool.js:180,186`, and `api/quick-inquiry.js:381` echoes a briefed fetch error (`(Fetch error: …)`). These reveal provider/library detail (e.g. Resend/SMTP wording) useful for fingerprinting. **Fix (P2):** map send/fetch failures to a generic client message (`"We couldn't send that just now — please try again."`), keep the detailed error in server logs only (logging at `lib/email.js:314-319` is already correct).

### 16. PASSWORD_HASHING — N/A

No passwords, no user accounts. The single hash in the codebase (`crypto.createHash('sha1')` at `api/quick-inquiry.js:126`) is a duplicate-submission fingerprint, never credential storage. (Note for future devs: SHA-1 there is fine for deduping; never reuse it for passwords.)

### 17. DEPENDENCIES — WARN

One dependency total: `nodemailer ^6.9.16` under `optionalDependencies` (`package.json`) — legitimate, widely-used, lazily required only on the SMTP path (`lib/email.js:20-26`). **But:** caret range (unpinned), and **no lockfile is committed** (`package-lock.json`/`yarn.lock`/`pnpm-lock.yaml` all absent — verified). Consequence proven live: `npm audit` fails with `ENOLOCK` ("This command requires an existing lockfile"), so vulnerability scanning is currently impossible and installs are non-reproducible. **Fix (P2):** `npm install --package-lock-only && npm audit`, commit the lockfile, and pin to an exact version in `package.json`.

---

## Prioritized fix plan (proposals only — nothing implemented in this audit)

All items are chosen to preserve the gate suite exactly: **`npm test` 39/39 and `npm run check` 354/354** must pass after each step (some `check.js` clauses pin `vercel.json`/handler text — retarget pins in the same commit when a pinned string moves, keeping the 354 total).

| Priority | Fix | Files touched | Risk |
|----------|-----|---------------|------|
| **P0** | Stop publicly serving `server.js`, `lib/email.js`, `lib/templates.js` (`.vercelignore` or rewrite-to-404; verify `/api/*` still bundles `lib/`) | `.vercelignore` or `vercel.json` | Low — preview-test first; gates catch breakage |
| **P0** | Add global CSP (Report-Only → enforce), HSTS, `X-Frame-Options: DENY` in `vercel.json`; hash or externalize the 2 inline scripts (`index.html:61,277`) | `vercel.json`, maybe `index.html`/`app.js` | Medium — the only item that can visibly break the page; Report-Only phase de-risks it |
| **P1** | Set/confirm `ALLOWED_ORIGIN=https://saturdaycreators.vercel.app` in Vercel prod env; verify evil-origin POST gets no `Allow-Origin` | Vercel dashboard (no code) | None |
| **P1** | Rate-limit key from platform client IP instead of first XFF entry; consider WAF/shared-store limiter | `api/*.js` (4 small edits) | Low |
| **P2** | Generic client errors for mail/fetch failures; details stay in logs | `lib/email.js`, `api/enroll.js`, `api/pool.js`, `api/quick-inquiry.js` | Low |
| **P2** | Remove or gate dead `api/notify.js` (confirm no external caller first) | `api/notify.js`, `server.js` route table | Low |
| **P2** | Commit `package-lock.json`, pin `nodemailer` exact, run `npm audit` | `package.json`, new lockfile | None |

## Remaining manual verification (human)

1. Run the Part A `curl`/`check.py` commands above from a network that reaches Vercel — settle live HSTS/CSP/ACAO values and `/.env` status code.
2. Confirm `ALLOWED_ORIGIN` is set in the Vercel production environment.
3. Confirm `api/notify` has no external/cron caller before removing it.
4. Confirm the registrar is happy with bank details + phone numbers being public in `data/program.js` (by design today).
5. After the P0 fixes: preview-deploy, load all screens watching for CSP console violations, hit a test enrollment end-to-end, then run `npm test` + `npm run check`.
