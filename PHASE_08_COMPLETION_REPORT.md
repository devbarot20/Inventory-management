# Phase 08 Completion Report

Date: 2026-12-19 (continued from 2026-12-18 session)
Phase: 08 — Forms, notifications & secure CVs
Status: implemented and verified locally; blocked from production launch by external configuration/approval items

## Summary

Phase 08 was implemented on top of the approved Phase 07 baseline (`4e8f69f`). The public contact flow now submits to a validated backend endpoint that persists the enquiry before any notification attempt. The careers flow now accepts one unauthenticated multipart application request (details + CV) for internal roles, validates the file by extension/MIME/signature/size, uploads the CV server-side to private Cloudinary storage, persists a private `MediaAsset` + `JobApplication`, records a public CV upload audit event, then attempts a best-effort Resend notification. No public CV URL, signed URL, document ID, or private metadata is returned to applicants.

Admin inbox workflows now support status/note updates, masked PII reveal, CSV export (masked unless a row is explicitly revealed), record deletion, and authorized short-lived CV access. CV access and deletion are backend-authorized and audited. Existing auth, roles, route protection, Stripe/payment behavior, pricing, and product/dashboard behavior were not changed.

## Files changed (actual)

Backend:
- `backend/package.json` / `backend/package-lock.json` — added `cloudinary@^2.12.0` for the server-side private CV adapter.
- `backend/src/middleware/security.js` — added dedicated `formRateLimiter` + `createFormRateLimiter()` for public form endpoints (separate from the general limiter; D-3 remains Phase 09).
- `backend/src/validators/form.validator.js` — added shared spam/timing checks and strict Zod schemas for contact + career application fields.
- `backend/src/validators/file.validator.js` — added strict CV validation (10 MB, PDF/DOCX extension + MIME + real signature, metadata precheck).
- `backend/src/services/mailer.js` — added `NOTIFICATION_RECIPIENT = forecastiq.team@gmail.com` and `sendNotification()` wrapper; missing config is a no-op, failures are logged with a fixed marker (no payload/key/URL).
- `backend/src/services/publicForms.service.js` — contact enquiry persistence-first service and request metadata helper.
- `backend/src/services/cvApplication.service.js` — one-request multipart application service: validate/upload/persist/audit/notify with orphan cleanup and notification status updates.
- `backend/src/services/cms/cloudinary.service.js` — private raw upload, capped short-lived signed download URL, and provider deletion; no public delivery URLs.
- `backend/src/controllers/publicForms.controller.js` — `POST /api/contact/enquiries`.
- `backend/src/controllers/publicApplications.controller.js` — `POST /api/careers/:slug/applications` multipart handler.
- `backend/src/controllers/cms/cms.extras.controller.js` — admin CV access/delete endpoints; inbox delete endpoints for enquiries/applications; public media listing excludes deleted records.
- `backend/src/routes/publicForms.routes.js` — public form routes behind `formRateLimiter`.
- `backend/src/routes/index.js` — mounted public form routes.
- `backend/src/routes/cms.routes.js` — mounted admin document access/delete and inbox delete routes.
- `backend/src/models/PublicFormEvent.js` — new public/system audit event for unauthenticated CV uploads (no fabricated admin identity).
- `backend/src/models/MediaAsset.js` — added `deletedAt` for private CV deletion tracking.
- `backend/src/models/index.js` — exported `PublicFormEvent`.

Frontend:
- `frontend/src/lib/api.js` — added `publicApiFetch()` for unauthenticated form submissions (no auth token/401 session handling).
- `frontend/src/components/public/ContactClient.js` — replaced mailto flow with API-backed submit/loading/success/error UI, honeypot and startedAt.
- `frontend/src/app/contact/page.js` — updated copy to reflect direct submission.
- `frontend/src/components/public/ApplicationClient.js` — new multipart career application form (PDF/DOCX, 10 MB client check, honeypot, startedAt, accessible states).
- `frontend/src/app/careers/[slug]/page.js` — renders secure application form for internal roles; keeps external apply link for external roles.
- `frontend/src/lib/cms.js` — added inbox delete/CV access/delete API helpers.
- `frontend/src/components/admin/cms/CmsInbox.js` — added export CSV (masked by default), delete record workflow, and authorized CV access action.
- `frontend/e2e/admin-journey.spec.js` — updated application inbox assertion to expect enabled CV access action.

Tests:
- `backend/tests/formSecurity.test.js`
- `backend/tests/mailer.notification.test.js`
- `backend/tests/publicContact.test.js`
- `backend/tests/cloudinary.adapter.test.js`
- `backend/tests/cvValidation.test.js`
- `backend/tests/publicApplication.test.js`
- `backend/tests/adminCvAccess.test.js`

## API changes (actual)

Public (unauthenticated, form-rate-limited):
- `POST /api/contact/enquiries` — validates enquiry payload + spam controls, persists `ContactEnquiry`, attempts notification after persistence, returns generic success payload.
- `POST /api/careers/:slug/applications` — multipart submission for internal published roles; validates applicant fields + `resumeFile` (PDF/DOCX, 10 MB, signature), uploads CV privately to Cloudinary, persists `JobApplication` + private `MediaAsset`, records `PublicFormEvent` CV upload audit, attempts notification after persistence, returns generic success payload.

Admin (existing auth + `authorize('admin')` + admin limiter):
- `POST /api/admin/cms/documents/:id/access-url` — returns short-lived signed CV URL for an application-attached private CV; audited as `CV_VIEW`.
- `DELETE /api/admin/cms/documents/:id` — deletes private CV from Cloudinary and marks media deleted; audited as `CV_DELETE`; provider failure marks `pendingDeletion`.
- `DELETE /api/admin/cms/enquiries/:id` — soft-deletes enquiry; audited as `CMS_ENQUIRY_DELETE`.
- `DELETE /api/admin/cms/applications/:id` — soft-deletes application record; audited as `CMS_APPLICATION_DELETE`.

## Database/model changes (actual, additive)

- New `PublicFormEvent` collection/model for public CV upload audit trail (`actorType='public'`, `action='CV_UPLOAD'`, pending/succeeded/failed). This avoids inventing admin IDs in `AuditLog`.
- `MediaAsset` gained `deletedAt` (default `null`) for private CV deletion state. No destructive migration/backfill.
- Runtime records only for `ContactEnquiry`, `JobApplication`, `MediaAsset`, `PublicFormEvent`, `AuditLog`.

## Test results (actual commands run)

Backend targeted Phase 08 tests:
- `cd backend && npm test -- tests/publicContact.test.js tests/formSecurity.test.js tests/mailer.notification.test.js tests/cloudinary.adapter.test.js tests/cvValidation.test.js tests/publicApplication.test.js tests/adminCvAccess.test.js`
- Result: 7 suites passed, 28 tests passed.

Full backend suite:
- `cd backend && npm test`
- Result: 28 suites passed, 212 tests passed.

Frontend lint/build:
- `cd frontend && npm run lint` — passed.
- `cd frontend && npm run build` — passed (41 routes; `/contact` and `/careers/[slug]` remain Partial Prerender routes).

Frontend Playwright:
- `cd frontend && npx playwright test e2e/admin-journey.spec.js e2e/smoke.spec.js`
- Result: 30 passed.

## Acceptance checklist

- [x] Public contact form submits to backend API; no mailto dependency.
- [x] Contact enquiry is persisted before notification attempt; notification failure does not roll back stored enquiry.
- [x] Public career application is one multipart request (details + CV) for internal roles; no separate public upload endpoint/token.
- [x] CV validation enforces PDF/DOCX only, 10 MB max, extension + MIME + real signature.
- [x] Missing Cloudinary config fails CV submission safely before creating accessible orphan records.
- [x] CV stored as private Cloudinary raw asset; no permanent/public CV URL in DB response payloads.
- [x] Public responses do not expose CV URLs, signed URLs, storage keys, document IDs, or private metadata.
- [x] Public CV upload audit recorded without fake admin IDs (`PublicFormEvent`, not `AuditLog` mutation of required admin fields).
- [x] Admin CV access is auth-protected, short-lived, audited (`CV_VIEW`), and does not log signed URLs.
- [x] Admin CV deletion is auth-protected, audited (`CV_DELETE`), marks record deleted, and sets `pendingDeletion` on provider failure.
- [x] Admin inbox supports status/note updates, masked contact details, CSV export (masked by default), and record deletion.
- [x] No secrets, signed URLs, or CV bytes logged by new code paths.
- [x] No Stripe/auth/role/pricing/dashboard/product behavior changes.
- [x] D-1/D-3/D-4/D-5 preserved (not modified in Phase 08).

## Known defects not fixed in Phase 08 (preserved)

- D-1: `backend/scripts/createAdmin.js` passes no URI to `connectDB()` (Phase 09).
- D-3: general `apiRateLimiter` mounted only under `/api` in `backend/src/app.js` (Phase 09). Phase 08 adds form-specific limiter on form routes, but does not change global mount behavior.
- D-4/D-5: pricing mismatch remains (`backend` scale $79, frontend $99) and pricing CTA remains disabled (“Payments are not connected yet”).

## External configuration required (names only; no values)

- `CLOUDINARY_CLOUD_NAME`
- `CLOUDINARY_API_KEY`
- `CLOUDINARY_API_SECRET`
- `RESEND_API_KEY`
- `MAIL_FROM` (must be a verified Resend sender/domain; `forecastiq.team@gmail.com` is the recipient, not assumed sender)
- `APP_URL` / frontend URL config already used by the app for links

## Remaining production-launch blockers / pending approvals

- Cloudinary credentials/provisioning and verification of private raw delivery behavior in the target environment.
- Signed URL TTL policy confirmation (adapter caps at 300 seconds).
- Malware scanning is not configured/verified; CVs are stored with `virusScanStatus='unavailable'` and the code does not claim scanning.
- Resend verified sender/domain confirmation for `MAIL_FROM`; notification recipient is fixed to `forecastiq.team@gmail.com` in code by product instruction.
- Retention/privacy wording and CV deletion/retention operational policy still require owner/legal approval.
- Real SMTP/Resend delivery and real Cloudinary end-to-end verification in a configured environment (local tests mock external services).
- No `CONTACT_NOTIFICATION_EMAIL` env var added (forbidden without approval).

## Rollback steps

- Revert Phase 08 commits in reverse order if needed (see commit list below).
- Do **not** delete stored `ContactEnquiry`, `JobApplication`, `MediaAsset`, `PublicFormEvent`, or `AuditLog` records during rollback.
- Do **not** delete Cloudinary assets as part of code rollback; provider deletion remains a separate audited operational action.
- If urgent mitigation is needed without data loss, disable/mount-block public form routes and hide the careers application form while retaining stored records.

## Commit hashes (Phase 08)

- `1e19250f16d6474605d7a6ac90fa990e4d86855d` — feat(forms): add dedicated public form rate limiter and spam checks
- `379ddef4d0da80165580a1de34710f0a6df8d414` — feat(mail): add notification helper with fixed-message failure logging
- `ffc8793d656b946b3458ae613d03a8bbefac84a2` — feat(contact): persist enquiries before best-effort notification
- `64488b15dd844f4bceadca6bdd1a76d5fffe0c33` — feat(contact): submit public enquiries through the API
- `2497ed5d9476150766f6dde2eb8378ce3bbee061` — feat(cv): implement private Cloudinary upload, signed access, and deletion
- `9093dafed6e419eab479a927c374a3801b8255e0` — feat(cv): validate multipart files and add public CV upload audit
- `7e0461f219c21bc4dae2482643ec0b5d9308e437` — feat(careers): add audited public multipart application with private CV
- `0d7cefd3c35da74f99e3120b11a3be7dd663030a` — feat(admin): add audited private CV access and deletion endpoints
- `c094ee1ea31841a5068985288e4f91772a89222b` — feat(careers): add secure public application form
- `7c3e7d0e210203e78e8614f408771ba15589abc4` — feat(admin): add audited delete actions for enquiries and applications
- `1d87987e2a425bc28b6a8911366afd3960467b2d` — feat(admin): enable private CV access and inbox export/delete workflows
- `a9e27d30225d1352b5358030ef957763ff053de6` — fix(admin): mask inbox CSV export unless the row is explicitly revealed

## Review gate

Phase 08 is ready for review. No Phase 09 changes were started.
