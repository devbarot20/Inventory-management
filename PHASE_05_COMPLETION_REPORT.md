# Phase 05 Completion Report — Public CMS APIs and caching

> Scope: Phase 05 only. No Phase 06 or later work started. No frontend/public website pages, admin CMS UI, Cloudinary uploads, careers/contact submission flows, pricing/Stripe/role changes, or destructive DB operations.

## 1. Work completed

- Implemented public read APIs for published CMS content (backend only):
  - `GET /api/site/settings`
  - `GET /api/home/sections`
  - `GET /api/about`
  - `GET /api/services`, `GET /api/services/:slug`
  - `GET /api/blog/categories`, `GET /api/articles`, `GET /api/articles/:slug`
  - `GET /api/careers`, `GET /api/careers/:slug`
  - `GET /api/clients`, `GET /api/testimonials`, `GET /api/faqs`
  - `GET /api/legal/:type` (`privacy` / `terms`)
- Public content rules enforced:
  - `status:'published'`, `deletedAt` empty, and visible `publishedAt` only.
  - Careers additionally hide closed roles (`closesAt < now`).
  - Blog list/category filtering + slug detail; soft-deleted/unpublished categories cannot leak into published article responses.
- Public response projections are explicit allowlists (`.select`) and omit internal fields: no `status`, `deletedAt`, `createdBy`, `updatedBy`, internal approval data, applicant data, private CV metadata/URLs/IDs, admin notes, or secrets.
- Pagination/filtering:
  - Safe page/limit parsing with caps (`services` 100, `articles` 50, `careers` 100, `clients/testimonials` 100).
  - Blog `category`, `tag`, `search` filters; `testimonials?featured=true`.
- Caching/revalidation support:
  - Public endpoints set `Cache-Control: public, max-age=60, s-maxage=300, stale-while-revalidate=600` and `Cache-Tag` tags (e.g. `cms:services`, `cms:articles`, `cms:article:<slug>`).
  - Admin `POST /api/admin/cms/revalidate` now validates/normalizes tags and optionally forwards to a configured Next.js revalidation endpoint (`FRONTEND_URL`/`APP_URL` + `CMS_REVALIDATE_SECRET`) without returning secrets. No-op when not configured.
- Added regression tests covering public access, cache headers, unpublished/draft hiding, pagination/filtering, legal approval gating, and boundary that public callers cannot access admin applications inbox.

## 2. Files created / modified / deleted

- Created:
  - `backend/src/services/cms/publicContent.service.js`
  - `backend/src/controllers/cms/publicContent.controller.js`
  - `backend/src/routes/publicCms.routes.js`
  - `backend/tests/cms.public.test.js`
  - `PHASE_05_COMPLETION_REPORT.md`
- Modified:
  - `backend/src/routes/index.js` (mount public CMS routes at `/`)
  - `backend/src/controllers/cms/cms.extras.controller.js` (working revalidation forwarding/no-op behavior)
  - `backend/src/validators/cms.validator.js` (corrected `home-sections` schema keys used by admin create/update; existing Phase 04 foundation path, required for Phase 05 public home content tests)
- Deleted:
  - none

No approved Revision 3 docs, Phase 03/04 reports/addenda, package/dependency/config/env files, frontend source, or DB migration files were modified.

## 3. Database changes (if any)

- None performed. No migrations, no destructive DB/index operations, no production data changes.
- New public queries are read-only against existing additive CMS collections created in Phase 04.

## 4. API changes (if any)

### Added public read-only APIs
- `/api/site/settings`
- `/api/home/sections`
- `/api/about`
- `/api/services`, `/api/services/:slug`
- `/api/blog/categories`, `/api/articles`, `/api/articles/:slug`
- `/api/careers`, `/api/careers/:slug`
- `/api/clients`, `/api/testimonials`, `/api/faqs`
- `/api/legal/:type`

All public APIs are mounted under `/api` and also at root because the existing app mounts the router on `/` (preserved existing behavior; general `apiRateLimiter` still only applies on `/api` mount — D-3 preserved). Routes only accept GET and use published-only projections.

### Changed behavior
- Admin revalidation endpoint accepts/normalizes tags and optionally forwards them to a configured frontend revalidation endpoint; remains admin-protected (`adminRateLimiter + authenticate + authorize('admin')`).

## 5. Tests executed

- `cd backend && npm test -- --runTestsByPath tests/cms.public.test.js`
- `cd backend && npm test`
- `cd backend && npm run lint`

## 6. Test results

- Focused Phase 05 tests: **1 suite passed, 1 total; 4 tests passed, 4 total; 0 failed**.
- Full backend Jest: **21 suites passed, 21 total; 180 tests passed, 180 total; 0 failed**.
- Backend lint: **still fails with the same 2 pre-existing errors** in untouched files (not introduced by Phase 05):
  - `backend/src/services/product.service.js` (`assertCanCreateSku` unused)
  - `backend/src/validators/auth.validator.js` (`PLAN_IDS` unused)
  - No Phase 05 lint errors remain in changed files.

## 7. Failed tests

- None (Jest). Backend lint failure is pre-existing and unrelated (listed above).

## 8. Known limitations

- Public website pages and admin CMS UI are intentionally not implemented (Phase 06/07 scope).
- No public careers/contact POST submission, no Cloudinary uploads, no private CV access endpoints, no public media delivery endpoint yet (later approved phases).
- Preview grant/exchange/session rendering remains foundation-only and not production preview security.
- Next.js revalidation forwarding requires `FRONTEND_URL`/`APP_URL` + `CMS_REVALIDATE_SECRET` configuration and a receiving `/api/revalidate` endpoint in the frontend (not created in this phase). It is safe no-op when unconfigured.
- Public routes are also reachable at root (`/services`, etc.) due existing app dual-mount behavior (D-3 preserved).
- Approved unresolved decisions (retention/privacy wording, Cloudinary/Resend/Stripe verification, preview mechanism, etc.) remain unresolved.
- Known defects preserved: D-1, D-3, D-4, D-5.

## 9. Security implications

- Public endpoints return only published/approved/visible content via explicit field projections; drafts, archived/soft-deleted, unpublished, scheduled-future, closed jobs, private CVs, applicant records, internal notes, approval internals, and admin-only metadata are not exposed.
- Admin revalidation remains behind existing admin auth/rate limiting; no secrets returned. Optional revalidation forwarding uses a server-side header secret and never logs/returns it.
- Cache tags are non-secret content identifiers; no tokens/session/preview state accepted or emitted.
- No new roles, no auth changes, no pricing/Stripe changes, no public write endpoints added.
- No private applicant information can be exposed through the public API paths implemented in this phase.

## 10. Remaining work

- Owner review/explicit approval of this Phase 05 report.
- After explicit approval only: Phase 06 (admin CMS UI) as authorized.
- Future phases still need: frontend public pages, admin CMS UI, real Cloudinary public media/private CV flows, forms/notifications, preview exchange/session enforcement, and remaining Phase 03 decisions/verifications.

## 11. Rollback instructions

- Code rollback (if requested):
  - `git restore --worktree -- backend/src/routes/index.js backend/src/controllers/cms/cms.extras.controller.js backend/src/validators/cms.validator.js`
  - `rm -f backend/src/services/cms/publicContent.service.js backend/src/controllers/cms/publicContent.controller.js backend/src/routes/publicCms.routes.js backend/tests/cms.public.test.js PHASE_05_COMPLETION_REPORT.md`
- Do not run destructive DB/index operations. Do not delete CMS collections/records. No config/env/dependency/production-data rollback required.
