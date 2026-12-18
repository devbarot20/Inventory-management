# Phase 04 Corrections Report

> Scope: Phase 04 correction pass only (per owner authorization after review of `PHASE_04_REVIEW_ADDENDUM.md`). No Phase 05 work started.

## 1. Work completed

- Fixed legal approval workflow (admin-only, audited, explicit):
  - Added `POST /api/admin/cms/legal/:id/approve` for legal documents only.
  - Approval requires authenticated admin (`adminRateLimiter + authenticate + authorize('admin')`) and validated body (`approvalType`, optional `note`).
  - Approval records `approval.approvedBy`, `approval.approvedAt`, `approval.approvalType`, `approval.note`; sets status to `in_review`; does **not** publish.
  - Publish now requires legal approval record (`approvedBy`, `approvedAt`, `approvalType`) and `in_review`/`published` status before publish. No new admin role; no auto-publish.
- Strengthened CMS update validation / mass-assignment controls:
  - Generic create/update schemas tightened to explicit allowed fields (`.strict()`), with bounded sizes and ObjectId validation.
  - Generic updates cannot change protected lifecycle/identity/approval fields (`status`, `publishedAt`, `createdBy`, `updatedBy`, `deletedAt`, `approval`, `slug`/`key`/`type`/`version` as applicable).
  - Generic create no longer accepts `published/archived/rejected`; publish/unpublish remain dedicated endpoints.
  - Added MongoDB ObjectId validation for CMS resource ids (service + extras patch endpoints).
  - Replaced overly permissive `z.any()` settings structures with bounded strict schemas (nav/footer/contact/hero/seo/socials); kept limited flexible records only for `home.items` / `about.values` / `about.stack` with max bounds.
- Fixed audit finalization semantics:
  - `runAuditedMutation` still creates audit intent before mutation (fail-closed) and marks failed on mutation error.
  - On success, finalization now requires the pending audit row to be updated (`modifiedCount === 1`); otherwise it throws an explicit `503` error (`"Action completed but audit finalization failed; please verify audit log before retrying"`).
  - No silent success on incomplete audit finalization; no retry/duplicate mutation added.
- Defined/implemented safe soft-delete + unique slug/key reuse policy:
  - Soft delete preserves record (`deletedAt` set, status `archived`) and audit trail.
  - Before save, unique identifier fields are tombstoned (`<base>-deleted-<id>`) for `slug`, `key`, and legal `version` to allow safe reuse without destructive index changes.
  - Singleton `about` cannot be deleted via generic delete endpoint (update-only).
  - No destructive DB/index operations.
- Added focused regression tests for the corrections.

## 2. Files created / modified / deleted

- Modified:
  - `backend/src/services/admin.service.js`
  - `backend/src/services/cms/cms.service.js`
  - `backend/src/controllers/cms/cms.controller.js`
  - `backend/src/controllers/cms/cms.extras.controller.js`
  - `backend/src/routes/cms.routes.js`
  - `backend/src/validators/cms.validator.js`
- Created:
  - `backend/tests/cms.corrections.test.js`
  - `PHASE_04_CORRECTIONS_REPORT.md`
- Deleted:
  - none

Not modified (preserved): approved Revision 3 docs, Phase 03/04 addenda, app/frontend source unrelated to CMS foundation corrections, configs/env/dependencies, DB schema migration files, production data.

## 3. Database changes (if any)

- None performed. No migrations, no index drops/rebuilds, no destructive DB/index operations, no production data changes.
- Soft-delete behavior now mutates only the deleted record's `deletedAt/status/updatedBy` and tombstones its unique identifier fields at delete time (application-level). Existing records are preserved.

## 4. API changes (if any)

- Added admin-protected endpoint:
  - `POST /api/admin/cms/legal/:id/approve` — records explicit legal approval (audited). Legal-only; no auto-publish.
- Behavior tightened (same endpoints):
  - CMS generic create/update reject protected lifecycle/identity/approval/slug-key-version changes.
  - Invalid ObjectIds return `400`.
  - Legal publish requires explicit approval record (`approvedBy`, `approvedAt`, `approvalType`) and valid status.
  - Soft-deleted CMS records are not exposed by list/get/update/publish/unpublish flows; delete frees unique slug/key/version by tombstoning.
  - Enquiry/application PATCH endpoints now validate ObjectId and strict status/replyNotes payload.

No public CMS APIs, no frontend CMS UI, no public website pages, no Cloudinary uploads, no career/contact submission flows added.

## 5. Tests executed

- `cd backend && npm test -- --runTestsByPath tests/cms.foundation.test.js tests/cms.corrections.test.js`
- `cd backend && npm test`

## 6. Test results

- Focused CMS tests: **2 suites passed, 2 total; 9 tests passed, 9 total; 0 failed**.
  - Includes existing foundation coverage (4 tests) + new corrections coverage (5 tests): invalid ObjectId, protected-field update rejection, legal approval+publish flow/authz, soft-delete slug reuse, audit finalization failure returns explicit 503.
- Full backend Jest: **20 suites passed, 20 total; 176 tests passed, 176 total; 0 failed**.
- Notes: one test intentionally triggers an audit-finalization error path and logs `Failed to finalize admin audit entry:` during the passing test; response/assertion confirms it is surfaced as explicit 503 (not silent success).

## 7. Failed tests

- None.

## 8. Known issues

- Pre-existing backend lint errors remain (not modified/fixed in this pass): `backend/src/services/product.service.js` unused `assertCanCreateSku`; `backend/src/validators/auth.validator.js` unused `PLAN_IDS`.
- Preview grant remains foundation-only metadata (no exchange/session/invalidation) and is not production preview security.
- Public CMS APIs/UI/pages, real Cloudinary upload/signed access/delete, careers/contact public submission flows, and Next.js revalidation wiring remain unimplemented (future approved phases only).
- Known defects preserved: D-1, D-3, D-4, D-5.

## 9. Security implications

- **Legal approval:** explicit, admin-only, audited action now records approver identity/time/type/note; no auto-publish; publish is blocked without recorded approval.
- **Mass assignment/lifecycle protection:** generic CMS updates cannot mutate protected lifecycle/ownership/approval/identity fields; create cannot directly publish/archive/reject.
- **Input validation:** ObjectId validation added for CMS ids; CMS payloads tightened with strict/bounded Zod schemas; enquiry/application status updates strictly validated.
- **Audit semantics:** incomplete audit finalization is no longer treated as success (explicit 503). Pre-mutation audit-intent fail-closed behavior preserved; no duplicate-mutation retry logic introduced.
- **Soft-delete reuse:** tombstoning prevents unique-index dead-ends while preserving deleted records; no destructive index operations.
- **Residual risk (known/explicit):** if mutation commits but audit finalization fails, API returns 503 with an explicit message; the mutation may already exist and operator must verify audit/state before retry. This is safer than silent success and avoids automatic duplicate mutation.

## 10. Remaining work

- Owner review/explicit approval of these Phase 04 corrections.
- After explicit approval only: proceed to Phase 05 planning/implementation as authorized.
- Future phases still need: public read APIs, admin CMS UI, public website pages, real Cloudinary/private CV flow, notifications, revalidation wiring, preview exchange/session verification, and remaining Phase 03 decisions/verifications.

## 11. Rollback instructions

- Code rollback (if requested):
  - `git restore --worktree -- backend/src/services/admin.service.js backend/src/services/cms/cms.service.js backend/src/controllers/cms/cms.controller.js backend/src/controllers/cms/cms.extras.controller.js backend/src/routes/cms.routes.js backend/src/validators/cms.validator.js`
  - `rm -f backend/tests/cms.corrections.test.js PHASE_04_CORRECTIONS_REPORT.md`
- Do **not** run destructive DB/index operations. Do not delete CMS collections/records.
- Data note: any legal approval records or soft-deleted tombstoned slugs/keys created after this patch will remain in DB (preserved, non-destructive). If a rolled-back environment needs original slug/key values restored for a soft-deleted record, perform a manual, reviewed admin data correction only with explicit owner approval.
- No config/env/dependency/production-data rollback required.
