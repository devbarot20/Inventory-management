# Phase 04 Review Addendum (Read-only)

> Scope: focused review of completed Phase 04 implementation only. No files modified/fixed. No Phase 05 started.

## Verdict
**Conditionally safe to approve as a Phase 04 foundation**, with corrections required before relying on these endpoints beyond controlled admin use / before later phases build on them.

- No evidence of public exposure of CMS admin endpoints, secrets, or private applicant documents in the implemented Phase 04 code.
- Main blockers/risks to address before Phase 05+: legal approval/publish workflow is incomplete (can block publishing or allow weak approval records), audit finalization is not fully fail-closed after mutation success, update validation is weaker than create validation for some resources, and soft-deleted slug uniqueness can cause operational dead-ends.

## 1. CMS models / validation / indexes / soft-delete

**Findings (mostly OK):**
- Models are additive and use shared `baseSchemaOptions` (`strict: 'throw'`, timestamps, JSON transform removing `__v`/`deletedAt`). (`backend/src/models/common.js`, `cmsCommon.js`)
- Resource models include expected lifecycle/status fields, refs (`MediaAsset`, `User`, category/job relations), slug normalization/regex, and basic indexes (`status/publishedAt`, `category+status`, `sortOrder`, unique slugs/keys where intended). (`Service.js`, `Article.js`, `JobOpening.js`, `HomeSection.js`, etc.)
- `MediaAsset` includes `visibility` (`public|private`), `storageProvider`, `storageKey`, `deliveryUrl` (commented as public assets only), `virusScanStatus`, `pendingDeletion`; no Cloudinary secrets stored. (`MediaAsset.js`)
- `JobApplication`/`ContactEnquiry` store PII fields and `deletedAt`; list/update extras filter `deletedAt`.

**Issues / gaps:**
- **Soft-delete vs unique indexes (medium):** `remove()` soft-deletes by setting `deletedAt` and `status='archived'`, but slug/key uniqueness is enforced by unique indexes (e.g. Service/Article/Job/Client/Category/FAQ group/site settings/home section/about/legal type+version). A soft-deleted record will still block slug reuse. This is manageable but needs an explicit product rule (reserved slugs) or partial unique index strategy later.
- **MediaAsset `deliveryUrl` trust boundary (low/medium, future-facing):** schema allows any string; no invariant that private assets must not have a public delivery URL. Current code never sets it, but future code must enforce.
- **`HomeSection`/settings-like structured fields are weakly typed (low):** `items`, `values`, `stack` use `Mixed`/`z.any()`; acceptable for foundation but increases validation burden and risk of inconsistent content.

## 2. Generic CRUD routes: allowlist, authorization, mass assignment

**Findings (OK):**
- Resource allowlist is explicit (`backend/src/services/cms/cms.resources.js` fixed `RESOURCES` map). Unknown resources return null -> 404 (`getResource`/`ensureResource`).
- All CMS routes are behind `router.use(adminRateLimiter, authenticate, authorize('admin'))` in `backend/src/routes/cms.routes.js` (covers settings, extras, and generic `/:resource` routes).
- Controllers validate payloads with per-resource Zod schemas before calling service (`getCreateSchema`/`getUpdateSchema`, `settingsSchema`). Unknown resource => 400 "Unsupported CMS resource".
- Service sets `createdBy`/`updatedBy` from authenticated admin and does not trust client-supplied ownership fields.

**Issues / gaps:**
- **Mass-assignment surface reduced but not fully tight (medium):** Zod schemas constrain known fields, but several schemas are permissive:
  - `updateSchemas` are `.partial()` of full create objects; this allows changing fields that may be intended immutable/controlled in some flows (e.g. `key` on home/about where present, `slug` changes without redirect handling, `status` via generic update bypassing publish endpoint semantics, legal `approval` object via PUT).
  - `items/values/stack/navigation/footerColumns/contactBlock/hero/seoDefaults` accept `z.any()`.
  - `seoSchema` is `.partial()` and used as-is; unknown keys inside seo are not explicitly stripped unless Zod object behavior/usage is confirmed; top-level schemas are plain Zod objects (default unknown-key behavior should be verified).
- **No ObjectId validation for `:id` params (low):** invalid ids will likely become Mongoose CastErrors; global error handler may map to 500/400 depending on implementation. Prefer explicit 400.

## 3. Audit logging (fail-closed?)

**Findings (partially OK):**
- `runAuditedMutation()` creates a `pending` audit record before mutation (`beginAuditEvent` -> `AuditLog.create`). If audit creation fails, mutation is not executed (fail-closed). (`backend/src/services/admin.service.js`)
- On mutation exception, it attempts to mark audit `failed` and rethrows. Good.
- CMS create/update/delete/publish/unpublish/settings and enquiry/application status updates use `runAuditedMutation`.

**Issues / gaps:**
- **Not fully fail-closed on success finalization (medium):** after successful mutation, status update to `succeeded` is best-effort (`console.error` on failure) and the function still returns success. Comment says durable pending intent remains visible. This preserves an audit trace but means an admin action can complete while audit remains `pending` (ambiguous state). This is better than no audit, but not strictly fail-closed.
- **`beginAuditEvent` stores request metadata (IP/UA) (low):** expected for audit, but ensure logs/retention/access controls treat it as sensitive operational data (already admin-only).
- **Create audit targetId is initially admin id (low):** create uses `targetId: admin._id` and stores payload summary; final created object id is not backfilled. Acceptable foundation, but weaker traceability.

## 4. Admin authorization / rate limiting on every CMS endpoint

**Finding (OK):**
- `backend/src/routes/cms.routes.js` applies `adminRateLimiter, authenticate, authorize('admin')` once at router level, so it covers all CMS endpoints registered on that router (settings, enquiries, applications, media, revalidate, and all generic resource routes).
- Mounted under `/api/admin/cms` in `backend/src/routes/index.js`.

**Caveat (known, preserved):**
- D-3 remains: routes are also mounted at root (`/`) and general `apiRateLimiter` is applied only on `/api` mount. CMS endpoints still have `adminRateLimiter` at router level, so CMS/admin auth limiter still applies on root mount too; the gap is for non-auth/non-admin routes outside CMS.

## 5. `GET /media` visibility (admin-only vs public) vs approved architecture

**Finding (matches architecture intent, with naming note):**
- Implemented as `GET /api/admin/cms/media` (`router.get('/media', extras.listMedia)`) and is **admin-only** due router-level admin auth/rate-limit middleware. It returns only `visibility: 'public'` media metadata records (not private CV docs, not signed access URLs). (`cms.extras.controller.js`)
- Approved architecture states: `GET /api/admin/cms/media` (admin, visibility filter) and `GET /api/media/:id` (public, published/approved public metadata only). There is **no public `/api/media/:id` route implemented** in Phase 04.
- Therefore current implementation is **not public**; it does not expose private applicant information. It is a partial foundation (admin list only), which is acceptable for Phase 04 but incomplete for later public media delivery.

## 6. Legal publishing / approval enforcement

**Findings:**
- `publish()` blocks legal resources unless `existing.approval.approvedAt` and `existing.approval.approvalType` are present. (`cms.service.js`)
- Legal schema/model support `draft/in_review/published/archived` and approval fields (`approvedBy/approvedAt/approvalType/note`).

**Issues / gaps (important):**
- **No approval-recording endpoint/flow (high for legal workflow completeness):** update schema accepts only `approval.approvalType` and `approval.note` (no `approvedBy`, no `approvedAt`). Service/Object.assign cannot produce a valid publishable approval record. Result: legal docs cannot be published via current API without direct DB manipulation/manual patching outside API. This prevents accidental publish, but also means workflow is incomplete.
- **Approval can be represented weakly if code is extended incorrectly (medium):** current design requires both type and timestamp for publish, which is good; but there is no server-side enforcement that `approvedBy` is recorded, that approver is authorized/recorded per policy, or that approval is explicit/immutable/audited as a dedicated action.
- **Publish does not enforce draft/in_review transition rules (low/medium):** any resource can be published from draft directly (except legal blocked by missing approval). Legal approval policy (owner fallback / second admin) is not operationalized.

## 7. Preview-grant endpoint

**Finding (safe by current shape):**
- Endpoint is admin-only (`POST /api/admin/cms/:resource/:id/preview-grant`).
- It verifies resource exists (`cms.getById`) then returns metadata only: `grantId`, `resource`, `contentId`, `adminId`, `expiresAt`, `singleUse`, `note`. No token, no URL, no query param, no session cookie, no signed credential. (`cms.controller.js`, `cms.service.js`)
- It does not store the grant or create an exchange/session, so it cannot be used to access preview content.

**Gaps (expected/foundation):**
- Not production-usable preview security (no exchange, no persistence, no invalidation, no scope enforcement). This is explicitly noted in code response note; must remain non-production until verified design is implemented.

## 8. Secrets / private applicant information exposure

**Findings (OK for current implementation):**
- No Cloudinary/Resend/Stripe secrets added. Cloudinary adapter reads env vars only and throws "not configured/not implemented"; no network calls. (`cloudinary.service.js`)
- CMS routes are admin-only; no public CMS/content routes added.
- `GET /api/admin/cms/media` filters to `visibility: 'public'` and returns metadata only. No private document listing/access endpoint exists.
- No public job application/contact submission endpoints were added in Phase 04.
- `JobApplication`/`ContactEnquiry` admin list endpoints are admin-only; they return Mongoose docs (including PII) which is expected for admin inboxes but must remain admin-only and audited/redaction-aware in future.

**Risks to watch:**
- Future implementation must not add public CV URLs/IDs or public media access to private assets. Current Phase 04 foundation does not do this.

## 9. Tests (4 new) and missing security tests

**Existing Phase 04 tests (`backend/tests/cms.foundation.test.js`):**
1. Rejects unauthenticated and non-admin access (GET `/services` only).
2. Admin CRUD/publish/unpublish service + settings upsert/get happy path.
3. Preview grant is admin-only by route context and response contains no `token`/`url`.
4. Unknown resource returns 404.

**Important missing security/behavior tests:**
- Authz coverage for **every** CMS endpoint family (settings PUT, publish/unpublish, delete, preview-grant, enquiries/applications/media/revalidate, and representative POST/PUT/PATCH/DELETE). Current test checks only one GET route.
- Validation/mass-assignment tests: reject unknown fields where expected, reject invalid status/slug/ObjectId, ensure `createdBy/updatedBy` cannot be client-set, ensure update cannot set disallowed fields.
- Audit fail-closed tests: simulate audit create failure -> mutation does not occur; simulate mutation failure -> audit marked failed; define expected behavior when audit finalization fails.
- Legal publish enforcement tests: cannot publish without approval record; cannot publish archived/deleted; approval endpoint/workflow rules once implemented.
- Soft-delete tests: deleted item not returned by list/get/update/publish; delete is audited; slug reuse behavior is explicitly defined.
- IDOR/type mismatch: accessing existing id under wrong resource should 404 (currently service returns "Content not found" by id lookup in that model only - may be safe but should be tested).
- Enquiries/applications PATCH validation: invalid status should return 400; non-admin cannot patch; audit recorded.
- Media endpoint tests: admin-only, returns only public metadata, no private docs.
- Preview grant tests: nonexistent resource/id 404, no grant persistence/exchange side effects, no URL/query secret fields.
- Rate-limit presence/scope tests (or at least route-level middleware assertion) and regression for D-3 root-mount behavior (tracked separately).

## 10. Two backend lint errors (pre-existing?)

**Confirmed pre-existing (not Phase 04):**
- `backend/src/services/product.service.js:25` `assertCanCreateSku` unused — blame `70dad2a4 (2026-12-07, devbarot20)`, unchanged in Phase 04 diff.
- `backend/src/validators/auth.validator.js:4` `PLAN_IDS` unused — blame `898e0779 (2026-11-07, devbarot20)`, unchanged in Phase 04 diff.
- `git diff --name-only` shows neither file modified by Phase 04. Backend lint fails on these two pre-existing errors; Phase 04-introduced lint issues were fixed during Phase 04.

## Recommended corrections (before/with next approved phase)

1. **Legal approval flow (high):** add explicit audited approval action (sets `approvedBy`, `approvedAt`, `approvalType`, note) with policy checks; prevent publish without it; decide/implement owner-fallback evidence capture per Revision 3.
2. **Audit semantics (medium):** decide whether success-finalization failure should fail the request (strict fail-closed) or remain "pending intent" with monitoring; document/test it.
3. **Validation hardening (medium):** tighten `z.any()`/`Mixed` CMS fields to bounded schemas where possible; reject/strip unknown keys explicitly; validate route params (`id` ObjectId); validate enquiry/application PATCH bodies with Zod enums.
4. **Soft-delete/slug policy (medium):** define slug reuse behavior; consider partial unique indexes excluding deleted records or reserved-slug rule.
5. **Preview foundation (medium, before use):** keep grant non-usable until exchange/session, storage, expiry, single-use invalidation, and log/referrer protections are implemented and verified.
6. **Tests:** add the missing security tests above, especially authz matrix, validation/mass-assignment, audit fail-closed, and legal publish block.

## Phase 04 approval recommendation
- **Approve Phase 04 as foundation only** (admin-only, additive, no public CMS exposure, D-1/D-3/D-4/D-5 preserved) **if** the team accepts the noted gaps as follow-up items.
- **Do not treat legal publishing or preview grants as production-ready** until corrections 1 and 5 are implemented/verified.
- **Phase 05 can proceed** only after explicit owner approval and after deciding whether corrections 1-4 are handled in Phase 05/06/08 scope (recommended: fix 1/3/4 early; 5 before any preview UI).
