# ForecastIQ — Proposed Implementation Checklist (Revised)

> **Status:** Proposal only. Nothing below has been executed. Companion to `PROJECT_UPGRADE_ARCHITECTURE.md` (Revision 3). Implementation begins only after explicit owner approval of this architecture and, thereafter, of **each phase's completion report**.
>
> Conventions: `[ ]` pending · `[x]` done (none yet) · **OWNER** = requires business decision/approval · **SAFE** = technical task with no business decision · **VERIFY** = Phase 03 verification item.

---

## Revision History

| Revision | Date | Summary of corrections |
| :--- | :--- | :--- |
| 1 | 2026-12-17 | Initial proposed checklist with phases 0–7/H. |
| 2 | 2026-12-17 | Superseded by Revision 3. (11 top-level pages; Cloudinary private PDF/DOCX CVs; `forecastiq.team@gmail.com` recipient; `$79` retained; createAdmin.js defect corrected; single rate-limit fix; existing roles only; slug/legal/testing/rollback/gating.) |
| **3** | **2026-12-17** | **Current revision, aligned with architecture Revision 3.** (a) Clarified CV flow: `POST /api/careers/:slug/applications` is a **public multipart submission** (details + PDF/DOCX in one request) that validates, uploads CV directly to private Cloudinary, persists application+document, then attempts notification; no admin account and no separate public upload endpoint/token. Admin-only endpoints remain for protected CV access/deletion. (b) Legal workflow: draft until explicit approval; optional same-role second-admin review when available; owner-approved single-admin fallback when only one admin exists; no new role; no automatic publishing; versions/effective dates preserved. (c) Phase numbering mapped and synchronized (Phase 01 analysis complete, Phase 02 architecture awaiting approval, Phase 03 baseline verification, Phases 04–11 sequential implementation). (d) Preview security strengthened: no secrets in URLs/query/fragments, short-lived single-use content-scoped grant exchanged for scoped preview session or verified equivalent, HttpOnly/Secure/SameSite where supported, expiry/scope/invalidation, no token/session values in logs/analytics/referrers, public APIs never accept preview state, drafts never public. |

### Phase numbering map (Revision 3)

| Established label | Status | Revision 3 label | Purpose / note |
| :--- | :--- | :--- | :--- |
| Phase 01 | Completed | Phase 01 (unchanged) | Analysis report. |
| Phase 02 | Completed, **not approved** | Phase 02 (unchanged) | Architecture + checklist. Owner approval still required. |
| Revision 2 "Phase 0" | Proposed | **Phase 03** | Decisions & baseline verification. No implementation. |
| Revision 2 "Phase 1" | Proposed | **Phase 04** | Backend CMS foundation. |
| Revision 2 "Phase 2" | Proposed | **Phase 05** | Public read APIs & caching. |
| Revision 2 "Phase 3" | Proposed | **Phase 06** | Admin CMS UI. |
| Revision 2 "Phase 4" | Proposed | **Phase 07** | Public website pages. |
| Revision 2 "Phase 5" | Proposed | **Phase 08** | Forms, notifications & secure CVs. |
| Revision 2 "Phase 6" | Proposed | **Phase 09** | Hardening & consistency (single rate-limit fix). |
| Revision 2 "Phase 7" | Proposed | **Phase 10** | QA, docs, deployment & pricing close-out. |
| Revision 2 "Phase 8" | Proposed | **Phase 11** | Optional approval-gated hardening. |

**No implication of approval:** Phase 02 is **not approved**. Phase 03 has **not** started.

**Decisions confirmed by owner:** 11 top-level public pages; Cloudinary; CV uploads (PDF/DOCX, private); recipient `forecastiq.team@gmail.com`; Scale price `$79`; existing auth only; no Editor in initial release. CV upload is part of the public application submission (no admin account). Legal drafts require explicit approval with no new role.

**Decisions still pending:** retention periods + privacy wording; verified Resend sender/`MAIL_FROM` and recipient env var; Cloudinary credentials + file-size caps; blog body format; revision history; slug alias storage; preview exchange mechanism verification (session/cookie vs POST-header equivalent, log/referrer redaction, no-store support); scenario-number provenance; CAPTCHA; password-reset session invalidation; legal approval policy evidence for single-admin fallback; pricing/payment messaging reconciliation.

**Phase 03 verification items:** Cloudinary private delivery + signed URL TTL; Cloudinary malware scanning; Resend sender verification; Stripe mode/price mapping/notice; rate-limit regression baseline across both mounts; `syncIndexes()` for additive collections; preview exchange/session support and access-log/referrer redaction; legal approval evidence/identity policy (owner-approved).

---

## 0. Strict Phase Execution Protocol (applies to every phase)

- [ ] OpenCode executes **only the currently authorized phase**. It must not begin the next phase automatically.
- [ ] Before starting, confirm the owner explicitly approved **this specific phase** in writing. Approval of the architecture, passing tests, or completion of a prior phase is **not** approval of the next phase.
- [ ] On completion, generate a **Phase Completion Report** containing all eleven required items (template below).
- [ ] Stop work and present the report to the project owner.
- [ ] Wait for explicit owner approval before the next phase. **Passing tests ≠ approval. Completing a phase ≠ approval. Business decisions ≠ approval. Only explicit approval authorizes the next phase.**
- [ ] If a phase cannot be completed, report the blocker and known issues instead of proceeding.

### Phase Completion Report — required template

```
PHASE <N> COMPLETION REPORT
1. Work completed:
2. Files created / modified / deleted:
3. Database changes (if any):
4. API changes (if any):
5. Tests executed:
6. Test results (include actual commands and counts; re-verify, do not copy):
7. Failed tests (none / list):
8. Known issues:
9. Security implications:
10. Remaining work:
11. Rollback instructions (exact steps for this phase):

STATUS: awaiting owner review. Next phase NOT started.
```

### Per-phase acceptance (all phases)

- [ ] Phase objective met.
- [ ] Existing application functionality unchanged; existing suites pass.
- [ ] Rollback instructions recorded and tested where practical.
- [ ] Completion report produced with all 11 items.
- [ ] **Explicit owner approval obtained before the next phase begins.**

---

## 1. Pre-implementation gates (Phase 03)

- [ ] **OWNER** Keep Scale price at `$79`; no change to plan limits, Stripe products/prices, mapping, or billing code.
- [ ] **VERIFY + OWNER** Separate pricing/payment reconciliation item: `$79` config vs `$99` page, "payments not connected" notice, live vs simulated Stripe mode, verified price mapping. Close out in Phase 10; no unilateral edits.
- [ ] **OWNER** Provision Cloudinary credentials **server-side only** (`CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` — names only in docs).
- [ ] **VERIFY** Cloudinary: non-public delivery for raw PDF/DOCX, short-lived signed URLs, and malware-scanning availability.
- [ ] **OWNER** Confirm CV file-size caps (proposed 5 MB public media / 10 MB CVs) and retention periods.
- [ ] **OWNER** Confirm recipient `forecastiq.team@gmail.com`; verify Resend sender (`MAIL_FROM`) domain; approve any new env name (e.g. `CONTACT_NOTIFICATION_EMAIL`). Never assume Gmail is a verified sender.
- [ ] **OWNER** Retain existing `admin`/`user` roles; **do not introduce Editor or `admin_limited`** in the initial release.
- [ ] **OWNER** Blog body format: Markdown recommended — confirm before article editor work.
- [ ] **OWNER** Content revision history: enable `ContentRevision` or rely on `AuditLog` snapshots.
- [ ] **OWNER** Slug-change strategy: one-hop 301 aliases; decide embedded vs `SlugRedirect` storage; reject conflicts with 409.
- [ ] **VERIFY** Draft preview strategy: admin-only, no URL/query/fragment secrets; short-lived single-use content-scoped grant exchanged for scoped preview session or verified equivalent (`HttpOnly`/`Secure`/`SameSite` where supported); expiry/scope/invalidation; no token/session values in logs/analytics/referrers; public APIs never accept preview state.
- [ ] **OWNER** Confirm whether scenario numbers 2,372 / 3,162 / 4,268 are real or illustrative before publishing them as content.
- [ ] **OWNER** Legal approval workflow: draft until explicit approval; optional same-role second-admin review when available; if only one admin exists, project owner gives explicit recorded approval (fallback) — no new role, no automatic publishing; effective dates and previous versions preserved.
- [ ] **SAFE** Capture baseline by **running** existing suites; record actual command output (do not copy counts from Phase 01): backend suites/`it()` counts, Playwright specs/test counts, lint, build.
- [ ] **SAFE** Follow `frontend/AGENTS.md`: read `node_modules/next/dist/docs/` before writing frontend code.
- [ ] **SAFE** Confirm working tree contains no source/config/package/database changes before implementation.

---

## 2. Phase 03 — Decisions & baseline

- **Objective:** resolve gates in §1, verify capabilities, capture test baseline.
- **Files/modules affected:** decision log only; no application files.
- **Database changes:** none.
- **API changes:** none.
- **Frontend changes:** none.
- **Security requirements:** no secrets in docs or git; env names only.
- **Tests:** run existing backend/frontend suites and record outputs.
- **Acceptance:** written decisions; baseline green; no source changes.
- **Dependencies:** owner approvals.
- **Rollback:** n/a (documentation only); restore any accidental change from git.
- **Approval gate:** owner approval required before Phase 04.

---

## 3. Phase 04 — Backend CMS foundation

- **Objective:** models, lifecycle, validators, services, admin routes, audit, Cloudinary storage interface.
- **Files/modules affected:** new `backend/src/models/{SiteSettings,HomeSection,AboutContent,Service,ArticleCategory,Article,JobOpening,JobApplication,ContactEnquiry,ClientPartner,Testimonial,FaqGroup,Faq,LegalDocument,MediaAsset}.js` (+ optional `ContentRevision`, `SlugRedirect`); `models/index.js`; `services/cms/*`; `routes/adminCms.routes.js`; `routes/index.js`; validator/security extensions; `services/admin.service.js` action values.
- **Database changes:** additive collections/indexes via `syncIndexes()`; no migration/backfill/production seed.
- **API changes:** group B generic CRUD for allowed resources; dedicated settings/preview/revalidate endpoints; group C media foundation; generic allowlist excludes `media`, `settings`, `enquiries`, `applications`.
- **Frontend changes:** none.
- **Security requirements:** `authenticate + authorize('admin')`; Zod body/query/params; fail-closed audit with before/after snapshots; resource allowlist; Cloudinary secrets server-side; private `MediaAsset.visibility` enforced in services.
- **Tests:** Jest/Supertest CRUD, validation, 401/403, slug conflicts, pagination, audit finalisation; no draft leakage; `AuditLog` immutability regression.
- **Acceptance:** new tests pass; existing suites unchanged and green; zero tenant-model changes.
- **Dependencies:** Phase 03 approval; Cloudinary credential names configured.
- **Rollback:** remove new files/exports and route registration; additive empty collections may remain; no customer data touched; no provider assets created in this phase.
- **Approval gate:** completion report → owner approval before Phase 05.

---

## 4. Phase 05 — Public read APIs & caching

- **Objective:** published-only public endpoints and revalidation.
- **Files/modules affected:** new `routes/publicContent.routes.js`, `services/cms/public*.js`, `routes/index.js`.
- **Database changes:** none.
- **API changes:** group A endpoints (site settings, home, about, services, blog, careers, clients, testimonials, faqs, legal); revalidation tags; **no preview grant/session/token accepted on public routes**.
- **Frontend changes:** none.
- **Security requirements:** published + effective filters; `apiRateLimiter`; response DTOs exclude drafts/PII/tenant data/private media.
- **Tests:** draft 404, scheduled-future 404, publish 200, alias redirect, field-filter checks, invalid query 400.
- **Acceptance:** zero draft/PII/tenant/private-CV leakage; tags emitted on publish/unpublish.
- **Dependencies:** Phase 04 approval.
- **Rollback:** deregister public routes; no data change.
- **Approval gate:** completion report → owner approval before Phase 06.

---

## 5. Phase 06 — Admin CMS UI

- **Objective:** Content sidebar with list/editor/preview/media/PII inbox screens.
- **Files/modules affected:** `frontend/src/app/admin/content/**`; components (`ContentTable`, `ContentEditor`, `PublishControls`, `MediaPicker`, `SlugField`, `SeoFields`, `ConfirmModal`, `EmptyState`, `ErrorState`, `Skeleton`, `StatusBadge`); `Navbar.js` admin links.
- **Database changes:** none.
- **API changes:** consume groups B/C; signed preview rendering; CV metadata + access-url action (no secret/signed URL in responses except authorized action).
- **Frontend changes:** admin sidebar group and mobile drawer; CRUD lists, filters, editors, publish controls, media library, enquiry/application workflows; confirmation dialogs.
- **Security requirements:** `AdminGuard` UX only; backend is boundary; no raw HTML; role-based hiding (initial: admin only); PII masked appropriately.
- **Tests:** extend `admin-journey.spec.js` — create → draft → preview → publish → unpublish → delete; RBAC UI; media upload; inbox status change; CV access UI.
- **Acceptance:** ordinary content edits need no source changes; existing admin tests pass.
- **Dependencies:** Phases 04–05 approvals.
- **Rollback:** revert frontend files; CMS data and Cloudinary assets retained.
- **Approval gate:** completion report → owner approval before Phase 07.

---

## 6. Phase 07 — Public website pages

- **Objective:** render the 11 top-level public pages plus detail routes; retain `/pricing`; keep app separate.
- **Files/modules affected:** existing `app/page.js`, `app/about/page.js`, `app/blog/page.js`, `app/contact/page.js`, `app/privacy/page.js`, `app/terms/page.js`, and retained `app/pricing/page.js`; new `app/{services,careers,clients,testimonials,faq}/**` and `app/blog/[slug]/page.js`; `Landing.js`, `Navbar.js`, `Footer.js`; metadata/JSON-LD helpers; `sitemap.xml`/`robots.txt`.
- **Database changes:** none (content added later by admins).
- **API changes:** consume group A.
- **Frontend changes:** sections per architecture §2; CMS nav/footer with fallback; SEO metadata; empty states for clients/testimonials/jobs; no invented content.
- **Security requirements:** sanitised rendering; anchors `/#problem`, `/#how-it-works`, `/#features`, `/#workspace`, `/#faq` preserved; `/products` remains protected app; `/pricing` values stay config-driven.
- **Tests:** Playwright 11 pages + `/pricing` at 375/390/768/1024/1440; nav/footer and anchors; metadata/JSON-LD; FAQ accordion; blog list→detail; no horizontal overflow; extend smoke spec, do not replace.
- **Acceptance:** required pages no longer 404; existing URLs intact; app pages still guarded.
- **Dependencies:** Phases 05–06 approvals; pricing/scenario decisions.
- **Rollback:** revert frontend files; published content retained; no data loss.
- **Approval gate:** completion report → owner approval before Phase 08.

---

## 7. Phase 08 — Forms, notifications & secure CVs

- **Objective:** contact enquiries, job applications, Resend notifications with storage-first fallback, private PDF/DOCX CV handling.
- **Files/modules affected:** `app/contact/page.js`, `app/careers/[slug]/page.js`, admin inbox pages, form routes/services, mailer wrapper, Cloudinary private-document access endpoints.
- **Database changes:** runtime records only (`ContactEnquiry`, `JobApplication`, private `MediaAsset`, audit entries); no schema migration.
- **API changes:** groups D/E. Public `POST /api/careers/:slug/applications` accepts a **multipart request** containing applicant fields + `resumeFile` (PDF/DOCX) in one submission; backend validates, uploads CV directly to private Cloudinary, creates `JobApplication` + private `MediaAsset`, then attempts notification. **No separate public upload endpoint and no temporary upload token.** Admin-only: `POST /api/admin/cms/documents/:id/access-url` (short-lived access action) and `DELETE /api/admin/cms/documents/:id`; admin document upload endpoint is not used by public applicants.
- **Frontend changes:** validated multipart application form, accessible file input, success/error states.
- **Security requirements:** honeypot/min-fill-time/`formRateLimiter`/Zod; file extension+MIME+signature+size checks before storage; server-side private Cloudinary upload; no public CV URL/ID; failed validation/storage does not create an orphan application record (or cleans up orphan private asset); persistence before notification; notification failure does not roll back stored application; admin-only short-lived signed access URLs after `authorize('admin')`; IDOR prevention; `CV_UPLOAD`/`CV_VIEW`/`CV_DELETE` audit; recipient vs verified sender; no CV bytes/URLs in logs or emails.
- **Tests:** validation/rate limit/spam rejection; closed-role rejection; bad extension/MIME/signature/oversize rejected; no unauthenticated CV access; public application submission stores record + private CV; public endpoints never return CV URL/metadata; admin access-url is authz-protected and expires; IDOR denied; email-failure fallback stores record with `notificationStatus:'failed'`; E2E submit → admin status change.
- **Acceptance:** an unauthenticated applicant can submit details + CV in one request; CV stored privately; persistence succeeds when email fails; CVs never publicly accessible; audit records present.
- **Dependencies:** Phase 07 approval; Cloudinary/Resend verification; retention decision before production launch.
- **Rollback:** disable form/document routes and revert files; **do not delete** stored records or Cloudinary assets; keep audit logs.
- **Approval gate:** completion report → owner approval before Phase 09.

---

## 8. Phase 09 — Hardening & consistency (one rate-limit fix)

- **Objective:** correct verified safe defects only; no business changes.
- **Files/modules affected:** `frontend/src/app/settings/page.js`, `frontend/src/app/admin/page.js`, `frontend/src/app/about/page.js`, `backend/src/app.js`, `backend/scripts/createAdmin.js`, `backend/src/services/forecastRun.service.js` or `models/Forecast.js`; docs preparation.
- **Database changes:** optional additive `Forecast.riskReason` field; **no backfill**.
- **API changes:** general `apiRateLimiter` applied before both `/api` and root mounts (or root mounts removed after compatibility check) — **D-3 fixed once, here only**.
- **Frontend changes:** `isEmailVerified` → `emailVerified`; remove fabricated metrics (`94.2%`, `5.8%`, `142/day`, `168/168`, "95 tests").
- **Security requirements:** dual-mount rate-limit regression; createAdmin smoke verification; no pricing/role/billing changes.
- **Tests:** D-1 connect path check; D-2 field regression; D-3 429 assertions on `/api/...` **and** root equivalent; security suite; re-verify counts.
- **Acceptance:** D-1, D-2, D-3, D-8, D-9 resolved; D-6/D-7 docs prepared; business-gated items untouched; all suites green.
- **Dependencies:** Phase 08 approval; owner approval of this phase.
- **Rollback:** revert the specific commits; additive schema remains; no customer data changed; rate-limit change can be reverted independently.
- **Approval gate:** completion report → owner approval before Phase 10.

---

## 9. Phase 10 — QA, docs, deployment & pricing verification close-out

- **Objective:** full regression, accessibility, docs, CI, deployment review; close out separate pricing/payment verification item.
- **Files/modules affected:** `README.md`, `docs/API.md`, `docs/DATA_MODELS.md`, `docs/FORECASTING.md`, `.github/workflows/ci.yml`, compose files (env names only).
- **Database changes:** none.
- **API changes:** documentation only; no endpoint/price/Stripe change.
- **Frontend changes:** optional axe checks; keep lint/build gates.
- **Security requirements:** secret scan; public-vs-admin exposure audit; confirm no draft/PII/private CV in public responses.
- **Tests:** full backend + Playwright + lint/build; at least one **unmocked** frontend→backend→real test DB→configured external service journey; explicit inventory/forecast/subscription/billing regression assertions.
- **Acceptance:** all suites green (counts from actual runs); docs match code; pricing/payment reconciliation documented with owner decision; no production seeding.
- **Dependencies:** Phases 03–09 approvals.
- **Rollback:** revert docs/config commits; deployment rollback to previous immutable release; additive schema backward-compatible.
- **Approval gate:** completion report → owner approval before any go-live.

---

## 10. Phase 11 — Optional approval-gated hardening

- [ ] **OWNER** Only after explicit approval: password-reset `authVersion` bump, HttpOnly cookie migration, MFA, CAPTCHA.
- [ ] Objective/files/DB/API/frontend/security/tests/acceptance/dependencies/rollback defined in a separate approved plan; not part of initial release.
- [ ] Approval gate: completion report → owner review; no further phase implied.

---

## 11. Testing requirements (mandatory across phases)

- [ ] Preserve existing test suites and framework; re-verify all claimed counts by running commands.
- [ ] Backend API tests for every new endpoint (CRUD, validation, error envelopes, pagination).
- [ ] Authentication/authorization tests: 401, 403, preview grant scope/expiry/single-use/invalidation, admin-only CV access.
- [ ] Tenant-isolation tests: CMS cannot read/alter other users' inventory, sales, forecasts, actuals.
- [ ] CMS publishing tests: publish/unpublish/schedule, revalidation tags, history; legal publish requires explicit approval and preserves versions/effective dates.
- [ ] Draft visibility tests: drafts and scheduled content invisible publicly; public routes accept no preview grant/session/token/header/cookie.
- [ ] Private CV access tests: PDF/DOCX accepted; wrong MIME/extension/signature/oversize rejected; public endpoints deny; no public CV URL/metadata; IDOR denied; signed admin access URL expires; access/deletion/upload audited.
- [ ] Upload validation tests: image formats, SVG handling, size caps, no executables/traversal.
- [ ] Email failure-handling tests: persistence succeeds, `notificationStatus:'failed'`, no secrets logged.
- [ ] Contact form tests: submit, validation, honeypot, rate limit, admin status workflow.
- [ ] Careers application tests: unauthenticated multipart submit (details+CV in one request), closed-role rejection, validation, no orphan record on failed storage, email-failure fallback, admin metadata/status workflow.
- [ ] Frontend integration tests + Playwright E2E across all pages/viewports; extend existing specs, do not replace.
- [ ] At least one **unmocked** end-to-end journey: frontend → backend → real test DB → configured external service where configured; document skip conditions honestly.
- [ ] Regression tests for existing inventory, forecasting, subscriptions, and billing; assert CMS never mutates plan/Stripe fields.
- [ ] Failed tests block phase completion; never mark a phase complete with unexplained failures.

---

## 12. Rollback and data safety (mandatory across phases)

- [ ] Revert application changes with small, identified commits — never by deleting collections.
- [ ] Database changes are additive only; no destructive migrations, backfills, or transformations; existing customer/tenant data untouched.
- [ ] CMS content is business data: unpublish to hide; never delete content during a code rollback.
- [ ] Media/CV assets in Cloudinary are never deleted by rollback; provider deletion is separate, audited, two-step, with retry on failure.
- [ ] Environment changes are name-only in docs; secret values stay in the deployment platform; rollback restores prior env set.
- [ ] Deployment rollback redeploys the previous immutable release; additive schema stays backward-compatible.
- [ ] Before rollback, check for in-flight publish/upload/submission and capture the phase report's file/DB/API list.

---

## 13. Never do (throughout)

- [ ] Do not modify existing application functionality or duplicate features/routes/models.
- [ ] Do not begin a phase without explicit owner approval; do not auto-advance on passing tests.
- [ ] Do not create a second auth system, User/Admin/AuditLog model, or admin login; no Editor role initially.
- [ ] Do not change `$79`, plan limits, Stripe mapping, or billing behaviour.
- [ ] Do not invent clients, testimonials, achievements, team members, statistics, or retention periods.
- [ ] Do not expose Cloudinary/Resend/Stripe/JWT/MONGODB secrets or private CVs.
- [ ] Do not run destructive DB commands, migrations, seeds, or create production data.
- [ ] Do not install dependencies or modify package files without explicit approval.
- [ ] Do not overwrite `PROJECT_UPGRADE_ANALYSIS.md`; do not create duplicate architecture documents.

---

## PHASE 02 APPROVAL READINESS

1. **Completed architecture requirements:** all implementation gates, strict sequential phase protocol with 11-item completion reports, per-phase objectives/files/DB/API/frontend/security/tests/acceptance/dependencies/rollback/approval gates, 11-page structure, Cloudinary public/private media, public unauthenticated CV submission via one multipart request with protected admin-only access/deletion, Resend recipient/sender/fallback, retention/privacy safeguards, strengthened preview security, legal draft-to-approval workflow (single-admin owner-approved fallback, no new role), phase numbering map (Phase 01 complete, Phase 02 awaiting approval, Phase 03 baseline verification, Phases 04–11 implementation), testing matrix, and rollback/data-safety rules — consistent with architecture Revision 3.
2. **Unresolved business decisions:** retention periods and privacy wording; verified Resend sender/domain and recipient env var; Cloudinary credentials and file-size caps; blog body format; revision history; slug alias storage; preview exchange mechanism verification choice (session/cookie vs POST-header equivalent); scenario-number provenance; CAPTCHA; password-reset session invalidation; legal approval evidence/identity policy for single-admin fallback; pricing/payment messaging reconciliation (price remains `$79`).
3. **Unverified technical assumptions:** Cloudinary private delivery/signed URL TTL/malware scanning; Resend sender verification; Stripe mode/price mapping; rate-limit regression baseline across both mounts; `syncIndexes()` for additive collections; preview exchange/session support and access-log/referrer redaction.
4. **Security concerns requiring verification:** private CV access (no public URLs, no IDOR), multipart CV validation and orphan-cleanup behaviour, Cloudinary secret handling, sender-domain verification, spam posture, PII retention/deletion, preview secret leakage controls, and audit coverage for CV upload/view/delete and preview grants.
5. **Dependencies required before implementation:** explicit owner approval of the revised architecture and of each phase completion report; Cloudinary credentials provisioned server-side; Resend sender verified; pending decisions resolved; live test baseline captured.
6. **Explicit confirmation:** source-code implementation has **not** started. No code, configuration, dependency, package file, schema, migration, environment value, or production data was changed in this phase. Only the two Phase 02 documentation files were revised.
