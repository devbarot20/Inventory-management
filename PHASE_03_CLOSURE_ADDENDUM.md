# Phase 03 Closure Addendum (Read-only)

> Status: addendum to the existing Phase 03 Completion Report. No Phase 04 work started. No implementation performed.
> Scope: remaining Phase 03 read-only verification items only. Approved Revision 3 docs were not modified.

## 1. Remaining read-only checks

### Rate limiting on `/api` and `/` mounts
- Verified by source inspection (`backend/src/app.js`, `backend/src/middleware/security.js`, `backend/src/routes/auth.routes.js`, `backend/src/routes/admin.routes.js`):
  - `apiRateLimiter` is applied only to `app.use('/api', apiRateLimiter)` and then routes are mounted at `/api`.
  - The same router is also mounted at root: `app.use('/', routes)` with no `apiRateLimiter` before it.
  - `authRateLimiter` is applied per auth route inside `auth.routes.js` (register/login/forgot/reset/verify/resend-verification), so it applies on both mounts.
  - `adminRateLimiter` is applied at router level in `admin.routes.js` (`router.use(adminRateLimiter, authenticate, authorize('admin'))`), so it applies on both mounts.
- Conclusion: **D-3 remains confirmed/unfixed**. Root-mounted non-auth/non-admin endpoints can bypass the general API limiter; auth/admin-specific limiters still apply on both mounts. A runtime 429 baseline was not executed because safe runtime exercise would require starting local services and generating request traffic; code-path evidence is conclusive for the mount gap.

### `syncIndexes()` behavior and risks
- Verified (`backend/src/config/db.js`, `backend/src/models/index.js`): on connect, server requires `../models` and calls `await mongoose.connection.syncIndexes()` before serving requests.
- Behavior/risk (verification finding): `syncIndexes()` compares declared Mongoose indexes with DB indexes and creates missing indexes; it can also drop indexes not declared in schemas (Mongoose behavior). This is convenient for additive CMS indexes but carries operational risk if production has manually created/legacy indexes not represented in code, or during index builds on large collections.
- Phase 03 verification status: behavior confirmed in code; **production/index-conflict risk remains unverified** until tested against a representative staging/production-like dataset and index inventory. No DB was connected or modified during this addendum.

### Preview exchange/session security
- Verified (docs/code baseline): current codebase has no CMS preview implementation. Revision 3 architecture defines the required design (no URL/query/fragment secrets, short-lived single-use content-scoped grant, exchange to scoped session or verified POST-header equivalent, `HttpOnly/Secure/SameSite` where supported, CSRF/origin checks, authz re-check, expiry/scope/invalidation, `no-store`, `no-referrer`, `noindex`, no log/analytics/referrer leakage, public APIs reject preview state).
- Verification status: **design requirement documented; implementation support unverified**. Framework/session mechanics, access-log/proxy redaction, and referrer/header behavior must be verified in Phase 03/implementation planning before coding.

### Access-log and referrer token leakage risks
- Verified risk areas (design-level, current code has no preview tokens): any future token/grant in URL/query/fragment would leak via browser history, server/proxy logs, Referer headers, analytics, and caches.
- Revision 3 mitigates this by prohibiting URL/query/fragment secrets and requiring no-store/no-referrer/noindex and log/analytics redaction. This remains a **verification item** (actual proxy/server/analytics config not inspected/changed).
- Existing password-reset flow currently uses token-in-URL by design (`/reset-password?token=...` in mailer link), which is a known pattern but separate from CMS preview; no change made.

## 2. Playwright

- Existing Playwright E2E execution was **not run**.
- Reason/blocker (safety/feasibility): `frontend/playwright.config.js` starts `npm run start -- -p 3000` (webServer) and Playwright execution would create/modify project test artifacts (e.g. `frontend/test-results/`, possible reports/traces) and exercise a running local server process. To comply with "without changing project files..." and no configuration/runtime side effects, actual execution was not performed.
- Additional context (not execution): ports 3000/5001 were free at check time; Playwright browsers are installed in local cache (`~/Library/Caches/ms-playwright` contains Chromium builds); prior discovery listed **31 tests in 4 files**. Discovery is not a passing execution result.
- Actual execution result: **NOT EXECUTED (blocked by no-project-file-change constraint / artifact side effects).**

## 3. Cloudinary, Resend and Stripe

### Cloudinary
- Verified through existing code/config: **no Cloudinary integration/config present** in backend/frontend source or `.env.example` (no `CLOUDINARY_*` names). Current upload handling in codebase uses multer patterns only for existing flows; no CMS private-document Cloudinary adapter exists.
- Still requires credentials/owner verification: provision server-side `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`; verify private/raw/authenticated delivery for PDF/DOCX, signed URL TTL/capability, folder/access controls, malware-scanning availability/flow, and deletion semantics.

### Resend
- Verified through existing code/config: `backend/src/config/env.js` reads `RESEND_API_KEY`, `MAIL_FROM` (default `ForecastIQ <onboarding@resend.dev>`), and derives `emailVerificationEnabled` from `RESEND_API_KEY`/`EMAIL_VERIFICATION`. `backend/src/services/mailer.js` sends via Resend API when key is set; otherwise logs mail in non-test dev. No `CONTACT_NOTIFICATION_EMAIL`/notification-recipient setting exists.
- Verified gap relevant to Phase 02/03: code can send mail, but approved CMS recipient (`forecastiq.team@gmail.com`) and verified sender/domain policy are not configured/verified in code.
- Still requires credentials/owner verification: Resend API key (if real delivery required), verified sender/domain for `MAIL_FROM`, approved recipient handling/env name, and delivery behavior/failure logging in target environment.

### Stripe
- Verified through existing code/config: `env.js` exposes optional `STRIPE_SECRET_KEY` and `STRIPE_WEBHOOK_SECRET`; plans config sets Scale to $79. Pricing page still shows $99 and “Payments are not connected yet” (D-4/D-5 preserved).
- Verified status: Stripe appears to be optional/simulated-capable by config shape, but **live/simulated mode, webhook setup, and price mapping were not runtime-verified** (no credentials and no runtime billing test executed).
- Still requires credentials/owner verification: Stripe mode decision, key/webhook configuration, product/price mapping to $79/$29/$0 plans, and approved public pricing/payment messaging reconciliation.

## 4. Owner decisions

### Must be resolved before Phase 04 (implementation start)
- Cloudinary credentials provisioned server-side and private-delivery/signed-URL/malware-scan capability verified (or explicit approved constraint).
- Resend verified sender/domain (`MAIL_FROM`) and approved recipient configuration for `forecastiq.team@gmail.com` (including env-name decision).
- Stripe mode/mapping and pricing/payment messaging reconciliation decision ($79 remains fixed; no unilateral code change).
- Preview exchange mechanism choice/verification path (scoped session/cookie vs POST-header equivalent) and confirmation that logs/referrer/analytics can meet no-leakage requirements.
- Legal approval evidence/identity policy for single-admin owner-approved fallback.
- Retention periods and privacy wording approval (at minimum policy decision before storing PII/CVs in implementation/launch).
- CV file-size caps and accepted validation rules confirmation (PDF/DOCX signatures/MIME/size) for implementation tests.

### Can be deferred (but must remain explicitly unresolved)
- Blog body format (Markdown recommended) — before blog editor/content implementation details are finalized.
- Revision history storage choice (`ContentRevision` vs audit snapshots) — before that feature is implemented.
- Slug alias storage mechanism (embedded vs `SlugRedirect`) — before slug-change implementation.
- Scenario-number provenance (2,372 / 3,162 / 4,268 real vs illustrative) — before publishing those numbers.
- CAPTCHA — can be deferred unless abuse/risk requires it.
- Password-reset `authVersion` invalidation hardening — separate approval-gated hardening (Phase 11+ as already mapped).

## 5. Known defects preserved (not fixed)
- **D-1 (confirmed, unfixed):** `backend/scripts/createAdmin.js` calls `connectDB()` with no URI; `db.js` requires URI.
- **D-3 (confirmed, unfixed):** `apiRateLimiter` applied only on `/api` mount; routes also mounted at `/`.
- **D-4 (confirmed, unresolved):** plan config scale is $79 but pricing page displays $99.
- **D-5 (confirmed, unresolved):** pricing page says payments are not connected yet; Stripe mode/mapping/notice needs owner verification.

## Confirmation
- No source code, configuration, dependency, database schema, migration, or production data was changed.
- Approved Revision 3 architecture/checklist documents were not modified.
- No Phase 04 or implementation work started.
