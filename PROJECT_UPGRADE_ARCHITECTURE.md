# ForecastIQ — Phase 02 Technical Implementation Blueprint (Revised)

> **Document type:** Architecture / design only. No application source code, configuration, package file, database record, or migration has been changed. This revision updates only `PROJECT_UPGRADE_ARCHITECTURE.md` and `PROJECT_UPGRADE_IMPLEMENTATION_CHECKLIST.md`.
>
> **Prepared:** 2026-12-17 · **Revision:** 3
> **Companion documents:** `PROJECT_UPGRADE_ANALYSIS.md` (Phase 01, unchanged) and `PROJECT_UPGRADE_IMPLEMENTATION_CHECKLIST.md` (Revision 3 — must be read together with this file).
> **Authority:** local repository at `/Users/devbarot/Downloads/RICOZ-Intern/project01`, branch `main`. Claims were re-verified by read-only source inspection during this revision; documentation was not treated as authoritative where it conflicted with code.
> **Constraint:** no credentials, secrets, invented clients, testimonials, team members, achievements, or statistics appear here.

---

## Revision History

| Revision | Date | Summary of corrections |
| :--- | :--- | :--- |
| 1 | 2026-12-17 | Initial Phase 02 blueprint: additive CMS, 14–15 models, API groups A–G, role matrix, Cloudinary/S3 comparison, roadmap. |
| 2 | 2026-12-17 | Superseded by Revision 3. (a) Corrected public page structure to **11 required top-level pages** with Privacy and Terms separated; retained existing `/pricing` explicitly and documented system utility routes. (b) Cloudinary **approved** as media provider; private PDF/DOCX CV design added with access control, audit, deletion, and malware-scan verification. (c) `forecastiq.team@gmail.com` set as **recipient**; Resend verified sender distinguished; email-failure fallback defined. (d) Scale price fixed at **$79**; Stripe reconciliation moved to a separate verification/approval item; no billing changes in CMS scope. (e) Added data-retention and privacy section with no invented periods. (f) **Resolved `createAdmin.js` contradiction:** read-only inspection proves `connectDB()` is called without the required `uri` argument and throws unconditionally — this **is a one-line code defect**, assigned to a single hardening phase. (g) Clarified the exact rate-limiting issue: only the general `apiRateLimiter` is bypassed by root mounts; `authRateLimiter` and `adminRateLimiter` are router/route-level and apply to both mounts. Single fix phase with dual-mount regression tests. (h) Removed `editor`/`admin_limited` from the initial release; existing `admin`/`user` roles retained, narrower roles future/approval-gated. (i) Removed generic-CRUD ambiguity for media, settings, and PII resources. (j) Added slug/redirect strategy, legal approval workflow, stronger testing, strict sequential phase gating, completion reports, and rollback/data-safety requirements. |
| **3** | **2026-12-17** | **Current revision.** (a) Defined the complete unauthenticated CV flow as a **single multipart application submission request** — validation → private Cloudinary upload → application/document persistence → notification attempt — with no separate public upload endpoint, no temporary upload tokens, no abandoned unauthenticated uploads, and no public document IDs/URLs. (b) Replaced the mandatory second-administrator legal approval with a practical existing-role workflow: draft until explicit approval; optional same-role second-admin review; owner-approved single-admin fallback; no auto-publish; version history and effective dates preserved. (c) Resolved phase numbering with an explicit old-to-new mapping: Phase 03 is baseline verification (formerly Revision 2 "Phase 0"), followed by implementation Phases 04–11. (d) Strengthened preview access: no token in URLs; short-lived single-use grant exchanged for a scoped, HttpOnly/Secure/SameSite session or equivalent POST-header mechanism, pending verification; log/referrer/cache/history protections; strict scope/expiry checks; public APIs never accept preview state. |

### Phase numbering map (Revision 3)

| Established label | Status | Revision 3 label | Purpose / note |
| :--- | :--- | :--- | :--- |
| Phase 01 | Completed | Phase 01 (unchanged) | Analysis report (`PROJECT_UPGRADE_ANALYSIS.md`). |
| Phase 02 | Completed, **not approved** | Phase 02 (unchanged) | This architecture + checklist. Owner approval is still required. |
| Revision 2 "Phase 0" | Proposed | **Phase 03** | Decisions & baseline verification. No implementation. |
| Revision 2 "Phase 1" | Proposed | **Phase 04** | Backend CMS foundation. |
| Revision 2 "Phase 2" | Proposed | **Phase 05** | Public read APIs & caching. |
| Revision 2 "Phase 3" | Proposed | **Phase 06** | Admin CMS UI. |
| Revision 2 "Phase 4" | Proposed | **Phase 07** | Public website pages. |
| Revision 2 "Phase 5" | Proposed | **Phase 08** | Forms, notifications & secure CVs. |
| Revision 2 "Phase 6" | Proposed | **Phase 09** | Hardening & consistency (single rate-limit fix). |
| Revision 2 "Phase 7" | Proposed | **Phase 10** | QA, docs, deployment & pricing close-out. |
| Revision 2 "Phase 8" | Proposed | **Phase 11** | Optional approval-gated hardening. |

**No implication of approval:** Phase 01 and Phase 02 documents are complete, but Phase 02 has **not** been approved. Phase 03 (baseline verification) has **not** been started.

**Decisions confirmed by the owner in this revision**
- Public website comprises **11 top-level pages** (Privacy Policy and Terms of Service are separate pages).
- Media storage provider: **Cloudinary**.
- CV uploads: **supported**, formats **PDF and DOCX**, stored privately.
- Contact/notification recipient: **`forecastiq.team@gmail.com`**.
- Scale plan price remains **$79** until further confirmation; no Stripe/plan changes.
- Existing authentication/authorization is preserved; no second admin login.
- **Editor role is not introduced in the initial release.**
- CV upload is part of the public job application submission; applicants do **not** need an admin account or a separate upload token.
- Legal documents remain drafts until explicitly approved; no new role is introduced for review.

**Decisions still pending (must not be assumed)**
- Retention periods for enquiries/applications/CVs and final privacy-policy wording.
- Verified Resend sender identity/domain (`MAIL_FROM`) and whether a new notification env var is approved.
- Cloudinary account capability/configuration for private/authenticated delivery, signed URL TTL, and malware scanning.
- Stripe operational status, price mapping, and payment-status messaging.
- Blog body format (Markdown recommended), content revision history, slug-change redirect mechanism, scenario-number provenance, CAPTCHA, password-reset session invalidation.
- Draft-preview exchange mechanism (scoped session/cookie vs POST-header alternative) and log/referrer redaction support — verification item, not an assumed capability.
- Legal approval policy: whether the owner accepts the single-admin fallback with recorded written approval, and whether a distinct approver identity is required (no new role without approval).

**Items requiring Phase 03 verification (design intent only until verified)**
1. Cloudinary non-public delivery mode for raw PDF/DOCX and short-lived signed admin URLs.
2. Cloudinary malware-scanning availability and where it runs in the upload pipeline.
3. Resend sender verification for `MAIL_FROM`; the Gmail recipient is **not** a verified sender.
4. Stripe live/simulated mode, `$79` vs `$99` display drift, and payment-status notice.
5. Exact regression baseline for rate limiting on both `/api` and root route mounts.
6. `syncIndexes()` behaviour for additive CMS collections in the target deployment.
7. Preview exchange support (HttpOnly/Secure/SameSite scoped session or equivalent POST-header flow), access-log redaction, and `no-store`/`no-referrer` header support.
8. Legal approval policy: owner acceptance of the single-admin fallback and required approval evidence.

---

## 0. Corrections to Phase 01 and Earlier Revision Claims

Read-only source inspection in this revision supersedes the following earlier statements:

| # | Earlier statement | Verified reality | Consequence |
| :-- | :--- | :--- | :--- |
| 0.1 | "`connectDB()` reads `MONGODB_URI` internally, so `createAdmin.js` is fine" — stated in Revision 1 | **Incorrect.** `backend/src/config/db.js:19-22` requires a `uri` argument and throws when it is absent. `backend/src/server.js:10` and `scripts/claimLegacyData.js:25` pass `env.mongodbUri`; only `scripts/createAdmin.js:22` calls `connectDB()` with no argument, so it throws before creating any admin, regardless of env. | **Confirmed one-line code defect** (`require('../src/config/env')` + `connectDB(env.mongodbUri)`). Single fix in **Phase 09**. Document operational env presence separately; do not claim the script works. |
| 0.2 | "Admin routes bypass rate limiting via root mounts" — overstated | `app.js:67` applies `apiRateLimiter` only to `/api`, while `app.js:71` mounts the same router at `/`. `authRateLimiter` is applied per route inside `auth.routes.js` and `adminRateLimiter` inside `admin.routes.js:17`, so **both apply to both mounts**. Only the general 300/15-min limiter is bypassed on root-mounted non-auth/non-admin routes. | Precise defect statement in §11 D-3; **one** fix in **Phase 09**; dual-mount regression test. |
| 0.3 | "10 public pages" | The owner-specified set has **11** top-level pages; `/pricing` is an additional existing public route that must be retained. | §2 documents 11 + retained route + utility routes. |
| 0.4 | "Media provider undecided / local adapter first" | Owner approved **Cloudinary**; CVs approved with PDF/DOCX and private delivery. | §8 rewritten; no S3/local comparison as an open decision. |
| 0.5 | "`createAdmin.js` confirmed as runbook-only" | Withdrawn — see 0.1. | Checklist §Phase 09 uses the SAFE fix, not "CONFIRM ONLY". |
| 0.6 | Editor role / `admin_limited` proposed for initial release | Owner direction: Editor may remain a future possibility only; do not introduce it initially. | §6 initial release uses existing `admin`/`user` only. |

Other Phase 01 findings (email verification field naming, fabricated metrics, doc drift, `$79`/`$99` copy drift, `riskReason` field) remain as recorded in §11 with the dispositions below.

---

## 1. Architecture Principles

1. **Additive, not a rewrite.** Every existing route, endpoint, model, feature, and test remains intact. New functionality is isolated in new CMS modules.
2. **One authentication system.** Reuse `authenticate`, `authenticateVerified`, `authorize('admin')`, JWT, `authVersion`, and the existing `User` collection. **No second admin login** and no new auth store.
3. **One audit system.** Reuse `AuditLog` and `admin.service.js`'s fail-closed `runAuditedMutation`; extend allowed `action` values only. Never duplicate the audit collection.
4. **One content contract.** Every publishable CMS entity implements `status`, `publishedAt`, `slug` (where addressable), `sortOrder` (where ordered), `createdBy`/`updatedBy`, and timestamps from `common.js`.
5. **Published-only public reads.** Public endpoints return `status: 'published'` and `publishedAt <= now` only. Drafts/preview are admin-gated with short-lived signed tokens and are never exposed on public read endpoints.
6. **Public site ≠ protected application.** CMS content is global platform content. Tenant data (`Product`, `SaleEvent`, `Forecast`, `Actual`, `SalesHistory`, `StockSnapshot`, `ForecastRun`) stays strictly owner-scoped via `createdBy` and `findOwnedSaleEvent()` and is never used to render public pages.
7. **No invented business facts.** Clients, testimonials, team profiles, achievements, and statistics start empty. Only administrator-supplied, approved content is published.
8. **Graceful degradation.** Navbar/footer and public pages keep hardcoded fallback content if the CMS is unavailable.
9. **Admin familiarity.** Extend the existing admin shell (`max-w-7xl`, `Card`, `Table`, `AdminGuard`) with a Content navigation group; do not redesign the application dashboard.
10. **Strict phase gating.** No implementation phase may begin without explicit owner approval of the previous phase's completion report (see checklist).
11. **Architecture only now.** No code changes, dependency installs, package edits, migrations, seeds, or production data in this phase.

### 1.1 Target layering

```
Frontend (Next.js 16 App Router, existing stack)
├── Public marketing pages (11 top-level + dynamic detail routes)
│   └── Public CMS read APIs (no auth, published-only)
├── /pricing (retained existing public route; plan values from config)
├── Utility link pages (/verify-email, /reset-password) — system-driven
├── Protected application pages (unchanged: /dashboard, /products, /sales,
│   /actuals, /import, /settings)
└── /admin/content/* (existing AdminGuard + JWT role flag)
      └── Admin CMS APIs (authenticate + authorize('admin') + audit)
Backend (Express 5, existing stack)
├── routes/       # new public content + admin CMS + form + media routes
├── controllers/  # thin, follow existing pattern
├── services/     # lifecycle, slug/redirect, publish, preview, media, revalidation
├── models/       # new CMS schemas + shared content helpers
├── middleware/   # reuse auth, validate, security; add media upload + preview
└── config/       # existing plans/env/db untouched by CMS; Cloudinary/Resend config names only
Storage
├── MongoDB: existing 9 collections unchanged + new CMS collections (§4)
└── Cloudinary: public media assets + private CV documents (§8)
```

### 1.2 Convention reuse checklist (verified in source)

| Existing asset | Location | Reuse for CMS |
| :--- | :--- | :--- |
| `baseSchemaOptions` (`timestamps`, `id` transform, strip `__v`) | `backend/src/models/common.js:65-77` | All new schemas |
| `ApiError` + error envelope `{error:{message,details}}` | `backend/src/errors/ApiError.js`, `middleware/errorHandler.js` | All endpoints |
| Zod `validate(schema, source)` | `backend/src/middleware/validate.js` | body + query + params |
| `authenticate`, `authenticateVerified`, `authorize` | `backend/src/middleware/auth.js` | All admin routes |
| `apiRateLimiter`, `authRateLimiter`, `adminRateLimiter` | `backend/src/middleware/security.js` | Public, form, admin routes |
| Fail-closed audit helper | `backend/src/services/admin.service.js` | Every CMS mutation |
| Multer (memory, 5 MB, CSV) | existing import/actuals routes | Pattern only; new dedicated upload middleware required |
| `sendMail` via Resend | `backend/src/services/mailer.js` | Contact/application notifications, with failure fallback (§9) |
| `createApp()` + Supertest + MongoMemoryServer | `backend/src/app.js:16`, `tests/helpers/db.js` | CMS API tests |
| `AuthContext`, `apiFetch`, `AdminGuard`, `Card`, `Table`, `PageHero`, `Logo` | `frontend/src/*` | Admin CMS UI + public pages |
| Next.js metadata API, `cacheComponents`, `partialPrefetching` | `frontend/next.config.mjs`, `layout.js` | SEO + revalidation |

---

## 2. Public Website Architecture (Final Page Structure)

### 2.1 Page count and route inventory

**Final number of owner-specified top-level public pages: 11.** Privacy Policy and Terms of Service are **separate** top-level pages; they are not combined.

| # | Top-level page | Top-level route | Detail routes | Content mode | CMS-managed? | Dynamic content? |
| :--: | :--- | :--- | :--- | :--- | :---: | :---: |
| 1 | Home | `/` | — (anchors on same page) | CMS-driven sections | Yes | Yes |
| 2 | About Us | `/about` | — | CMS singleton | Yes | Yes |
| 3 | Services / Products | `/services` | `/services/[slug]` | CMS collection | Yes | Yes |
| 4 | Blog / Insights | `/blog` | `/blog/[slug]` | CMS collection | Yes | Yes |
| 5 | Careers | `/careers` | `/careers/[slug]` | CMS collection + application form | Yes | Yes |
| 6 | Contact Us | `/contact` | — | CMS intro copy + submissions | Partially (`SiteSettings.contactBlock`) | Yes (form) |
| 7 | Clients / Partners | `/clients` | — | CMS collection | Yes | Yes (empty until real data) |
| 8 | Testimonials / Reviews | `/testimonials` | — | CMS collection | Yes | Yes (empty until real data) |
| 9 | FAQs | `/faq` | — | CMS groups/items | Yes | Yes |
| 10 | Privacy Policy | `/privacy` | — | CMS legal document, approval-gated | Yes | Yes |
| 11 | Terms of Service | `/terms` | — | CMS legal document, approval-gated | Yes | Yes |

**Additional existing public route retained (not one of the 11 requested):**

| Route | Purpose | Content mode | CMS-managed? |
| :--- | :--- | :--- | :--- |
| `/pricing` | Existing pricing page; must not be removed without owner approval | Plan values/limits from `config/plans.js` (static config); marketing copy may be CMS-managed **after approval** | Partially — **billing data must stay in config/Stripe** |

**System-generated / utility routes (not top-level public content pages):**

| Route | Purpose | Content mode |
| :--- | :--- | :--- |
| `/verify-email`, `/reset-password` | Token-driven account link pages calling existing auth API | Static UI + backend token state; **not CMS-managed** |
| `/admin/login` | Existing admin sign-in | Authentication UI; **not CMS-managed**, no second login system |
| `/sitemap.xml`, `/robots.txt` | Generated from published CMS slugs | System-generated |

**Protected application (unchanged, separate from public website):** `/dashboard`, `/products`, `/sales`, `/actuals`, `/import`, `/settings`. `/products` remains the **application catalogue**, not a public services page; the public marketing surface is `/services`. No CMS helper may query tenant collections.

> **Shared SEO fields (all CMS pages):** `metaTitle`, `metaDescription`, `ogTitle`, `ogDescription`, `ogImage` (MediaAsset ref), `canonicalPath`, `noindex` flag, JSON-LD type. Source: `SiteSettings` defaults + per-entity SEO subdocuments, rendered with Next.js `generateMetadata`.

### 2.2 Home — `/`

| Aspect | Design |
| :--- | :--- |
| Route / reuse | Existing `app/page.js` + `components/landing/Landing.js`; no duplicate route. |
| Sections | Hero, client logo strip (empty until real), Problem, How it works, Features ("workspace" mock), Scenario explorer, Testimonial spotlight (empty state), FAQ teaser, CTA band. |
| Content fields | `HomeSection`: `key`, `type`, `title`, `body`, `items[]`, `media`, `sortOrder`, `status`; CTA labels from `SiteSettings`. |
| Media | Hero logo/SVG, feature icons, banner, OG image — all `MediaAsset`. |
| DB dependencies | `HomeSection`, `SiteSettings`, published `Testimonial`/`Faq`/`ClientPartner` teasers. |
| Admin editing | `/admin/content/home`: reorder, edit, publish/unpublish, preview. |
| Public API | `GET /api/site/settings`, `GET /api/site/home`, `GET /api/testimonials?featured=true`, `GET /api/faqs?limit=3`, `GET /api/clients?featured=true`. |
| SEO | Site title/description; `Organization` JSON-LD; canonical `/`. |
| Responsive | Mobile-first stack; CTA full-width below `sm`; features 1→2→3 columns; reduced-motion honoured. |

### 2.3 About Us — `/about`

Existing `app/about/page.js` + `PageHero`. Sections: hero, story, values, tech stack, CTA. Content: `AboutContent` (`key`, `heading`, `story`, `values[]`, `stack[]`, `media`). Remove hardcoded "95 tests" claim (§11 D-7). Media: abstract illustration unless real assets supplied. Admin: `/admin/content/about` with preview + publish. API: `GET /api/about`. SEO: own SEO subdoc, `Organization` JSON-LD, canonical `/about`. Responsive: values 1→2→3 columns, readable measure, dark-mode parity.

### 2.4 Services / Products — `/services`, `/services/[slug]`

New public routes; `/products` stays protected. Sections: hero, service grid, "how it works" crossover, detail body/features/CTA. Content: `Service` (`name`, `slug`, `summary`, `body`, `icon`, `media`, `features[]`, `sortOrder`, `status`, SEO). Admin: `/admin/content/services` CRUD, slug, publish, preview. API: `GET /api/services`, `GET /api/services/:slug`. SEO: per-service metadata, canonical `/services/:slug`, JSON-LD only if accurate. Responsive: grid 1→2→3, breadcrumbs on mobile.

### 2.5 Blog / Insights — `/blog`, `/blog/[slug]`

Refactor existing `app/blog/page.js`; add detail route; do **not** seed the 4 hardcoded posts as data. Sections: list (filter, featured, cards, pagination) and detail (breadcrumb, author label, date, cover, body, related, CTA). Content: `Article` + `ArticleCategory`; body format Markdown is a **recommendation pending confirmation** (§12). Admin: `/admin/content/articles` + `/categories` with publish/schedule/preview. API: `GET /api/blog/categories`, `GET /api/blog/posts`, `GET /api/blog/posts/:slug`. SEO: `Article` JSON-LD using admin-supplied `authorLabel` and real `publishedAt`. Responsive: cards 1→2→3, scrollable filters, readable typography.

### 2.6 Careers — `/careers`, `/careers/[slug]`

New routes (currently 404). Sections: hero, culture copy (admin-supplied only), role cards by team, detail with requirements and application form. Content: `JobOpening` + `JobApplication` (submissions). Media: optional real department image; CV handled as a **private document submitted with the application** (§8.3). The form is a multipart form: the unauthenticated applicant supplies details and a PDF/DOCX CV in **one request** to `POST /api/careers/:slug/applications`; there is no separate public upload endpoint, no temporary upload token, and no admin account requirement. Backend validates all fields and the file (extension, MIME, signature, size), uploads the CV directly to private Cloudinary storage, creates the application record and associates the private document, then attempts the notification email. Admin: `/admin/content/jobs` + `/admin/content/applications` (metadata only; CV access via admin-only short-lived URL). API: `GET /api/careers`, `GET /api/careers/:slug`, `POST /api/careers/:slug/applications`. SEO: `JobPosting` JSON-LD only with real dates. Responsive: stacked role cards, single-column form, accessible file input.

### 2.7 Contact Us — `/contact`

Existing `app/contact/page.js`; remove `mailto:`-only behaviour. Sections: hero, validated form, alternate contact methods from `SiteSettings`, FAQ teaser. Content: `ContactEnquiry` records + `SiteSettings.contactBlock`; recipient `forecastiq.team@gmail.com` (§9). Admin: `/admin/content/enquiries` inbox with status workflow and export. API: `POST /api/contact/enquiries`, `GET /api/site/settings`. SEO: canonical `/contact`. Responsive: full-width mobile form, inline validation, success/error states.

### 2.8 Clients / Partners — `/clients`

New route (currently 404). Sections: hero, logo grid by tier, partner copy. Content: `ClientPartner`. **Empty state until real clients are supplied.** Media: SVG/PNG/WebP logos with alt text. Admin: `/admin/content/clients`. API: `GET /api/clients`. SEO: canonical only; no partnership claims without verification. Responsive: grid 2→3→4→5.

### 2.9 Testimonials / Reviews — `/testimonials`

New route (currently 404). Sections: hero, testimonial grid/carousel, CTA. Content: `Testimonial` with moderation status; **empty by default — no fabricated quotes**. Media: optional avatar. Admin: `/admin/content/testimonials` with publish/reject. API: `GET /api/testimonials`. SEO: canonical only; no aggregate-rating markup unless real and approved. Responsive: stacked cards, keyboard-accessible carousel, reduced motion.

### 2.10 FAQs — `/faq`

New dedicated route; existing `/#faq` anchor on Home must keep working. Sections: hero, grouped accordions, CTA to `/contact`. Content: `FaqGroup` + `Faq`. Admin: `/admin/content/faqs`. API: `GET /api/faqs`. SEO: `FAQPage` JSON-LD from published Q&A. Responsive: single-column accordions, `aria-expanded`/`aria-controls`.

### 2.11 Privacy Policy — `/privacy` and Terms of Service — `/terms`

Two separate routes; refactor existing static pages. Sections: hero, effective-date/version badge, body, link to other legal document. Content: `LegalDocument` with `type` enum `privacy|terms`. A new version stays **draft** until explicit approval; optional same-role second-admin review or the owner-approved single-admin fallback is defined in §3.5. No automatic publish, no new role. API: `GET /api/legal/:type` returns the published document whose `effectiveAt <= now`. SEO: canonical per route; current legal docs never `noindex`. Responsive: readable measure, `lg` sticky contents.

### 2.12 Navigation and footer (global)

Replace hardcoded arrays in `Navbar.js`/`Footer.js` with `SiteSettings.navigation`/`footerColumns`, with hardcoded fallback matching today's links. Public nav groups: Product (Features, How it works, Pricing, Dashboard), Company (About, Careers, Clients, Testimonials, Blog), Resources (FAQ, Contact), plus theme toggle/Sign In/Get Started. Admin and authenticated app nav modes remain unchanged. Footer keeps `/#faq` and legal links. Managed at `/admin/content/settings` (navigation/footer panel); API `GET /api/site/settings`, `PUT /api/admin/cms/settings`.

---

## 3. CMS Architecture

### 3.1 Centralized modules

| Module | Admin route | Collections | CRUD | Draft/Publish | Preview | Notes |
| :--- | :--- | :--- | :---: | :---: | :---: | :--- |
| Site settings / navigation / footer / SEO defaults | `/admin/content/settings` | `SiteSettings` | upsert | — | — | Singleton; audited; fallback-safe |
| Homepage | `/admin/content/home` | `HomeSection` | full | yes | yes | Ordered blocks, anchor keys |
| About | `/admin/content/about` | `AboutContent` | full | yes | yes | Singleton |
| Services | `/admin/content/services` | `Service` | full | yes | yes | Slug-managed |
| Blog posts | `/admin/content/articles` | `Article` | full | yes + schedule | yes | Categories, SEO, author label |
| Blog categories | `/admin/content/categories` | `ArticleCategory` | full | yes | — | Slug-managed |
| Careers | `/admin/content/jobs` | `JobOpening` | full | yes | yes | `closesAt` |
| Applications + CVs | `/admin/content/applications` | `JobApplication`, private `MediaAsset` | read/update/delete | — | — | PII; CV arrives with the public application; admin metadata only + scoped CV access (§8.3) |
| Enquiries | `/admin/content/enquiries` | `ContactEnquiry` | read/update/delete | — | — | PII inbox, export |
| Clients | `/admin/content/clients` | `ClientPartner` | full | yes | — | Logos, empty by default |
| Testimonials | `/admin/content/testimonials` | `Testimonial` | full + moderate | yes | — | Publish/reject |
| FAQs | `/admin/content/faqs` | `FaqGroup`, `Faq` | full | yes | — | Grouped accordion |
| Legal | `/admin/content/legal` | `LegalDocument` | full + version | yes (approval-gated) | yes | Effective dates, restore |
| Media library | `/admin/content/media` | `MediaAsset` (public assets) | upload/read/update/delete | — | inline | Private CVs handled separately (§8) |
| SEO | `/admin/content/seo` | embedded `seo` + `SiteSettings.seoDefaults` | update | via entity | via entity | No separate collection |

### 3.2 Content lifecycle

```
[draft] ─submit─> [in_review] ─approve/publish─> [published] ─unpublish─> [draft|archived]
    └──────────────── edit ────────────────────────────┬── schedule (future publishedAt)
                                                        └── [archived] ─restore─> [draft]
```

- `status`: `draft | in_review | published | archived`; moderated entities add `rejected`. `SiteSettings` has **no lifecycle status** — approved saves take effect immediately and are audited.
- `publishedAt` set on publish; `scheduledFor` optional; public reads require `status:'published'` **and** `publishedAt <= now`.
- `createdBy`/`updatedBy` → `User`; author display from `User.name`/admin-supplied label; timestamps from `common.js`.
- Preview: **admin-only, short-lived, scoped, and never URL-based for secrets.** Preferred mechanism (support to be verified in Phase 03): `POST /api/admin/cms/:resource/:id/preview-grant` issues an opaque **single-use** grant (TTL ≤ 10 min) bound to admin id, resource type/id, and content snapshot/revision; `POST /api/admin/cms/preview/exchange` exchanges it for a scoped preview session (`HttpOnly`, `Secure`, `SameSite=Strict`, origin/CSRF checks). If that session mechanism is unavailable, use an equivalent POST-body/`Authorization`-header flow with **no token in URL, query, fragment, or browser history**; do not assume framework support without verification. Every preview request re-checks `authorize('admin')` and grant scope; grants expire, are consumed on use, and are invalidated on publish/unpublish/logout/password change. Preview pages render only under `/admin/content/preview/...` with a visible "Preview" banner, `Cache-Control: no-store, private`, `Referrer-Policy: no-referrer`, `X-Robots-Tag: noindex,nofollow`, no third-party/analytics assets, and exclusion from sitemap/robots. Access logs, proxies, and analytics must redact `Authorization`/`Cookie` and never record grant or session values; audit `PREVIEW_GRANT`/`PREVIEW_VIEW` with admin id and content id only. **Public read endpoints never accept preview grants, sessions, headers, cookies, or tokens; drafts remain 404 publicly.**
- Delete: confirmation modal; soft delete (`deletedAt`) for publishable content; hard delete only for unused media/private-document records after usage and retention checks. All transitions audited.
- Validation: Zod on body/query/params; slug regex; length caps; enum checks; URL allowlist; Markdown rendering preferred, sanitized HTML only if approved.
- Version history: `ContentRevision` remains **optional/pending approval**; legal documents always retain versions via `LegalDocument` per-version records regardless of that decision.

### 3.3 Slug changes and redirects

- Existing published URLs (`/`, `/about`, `/blog`, `/contact`, `/privacy`, `/terms`, `/#anchors`) are **preserved**; no rename is part of this upgrade.
- On a published entity's slug change: keep the old slug as an **alias** mapped to the new slug; public detail routes resolve aliases and issue a **301 redirect** to the canonical new URL; the old URL must not 404.
- Alias conflicts (old slug reused by another published entity, or circular aliases) are rejected with **409** at validation time; administrators must resolve the conflict before saving. Redirect chains are limited to one hop (old → current canonical).
- `sitemap.xml` contains only canonical current URLs; `robots.txt` never points crawlers to aliases.
- The alias mechanism (embedded array vs small `SlugRedirect` collection) is a **Phase 03 verification/decision item**; the required behaviour (no broken published links, one-hop 301, conflict rejection) is fixed regardless of storage choice.

### 3.4 Publishing and revalidation

On publish/unpublish/schedule, the CMS service emits tags (`content:home`, `content:articles`, `content:article:${slug}`, `content:nav`) and calls `POST /api/admin/cms/revalidate` using Next.js `revalidateTag`. No new dependency. Public pages fetch CMS data server-side where possible; client islands only for accordions, filters, forms. Scheduled publishing uses a CLI script following the `backend/scripts/checkStockouts.js` pattern; no new scheduler dependency without approval. CMS publishing must not trigger any billing or plan mutation.

### 3.5 Legal content publishing workflow

Privacy and Terms are **not** ordinary CMS pages:
1. Administrator creates a new `LegalDocument` version as `draft` (body, summary, `effectiveAt`, version). It is never auto-published.
2. **Review/approval (existing roles only, no new role):** if a second existing administrator is available, they may review and record approval before publish. If only one administrator exists, the project owner gives explicit recorded approval (written/decision-log evidence, captured in audit notes/details) before publish. This single-admin fallback is owner-approved policy and is not a default bypass; it must be explicitly used and auditable.
3. Only after explicit approval may an authorized admin publish; publish sets `status:'published'` and `publishedAt`; the public endpoint serves it only when `effectiveAt <= now`.
4. Previous versions remain readable in admin history and restorable as a new draft; they are never silently overwritten.
5. Effective dates and final legal wording require **explicit owner approval before production launch** (§12). Approval evidence/identity policy remains a Phase 03 verification item.

**No second-admin role requirement is introduced.** The workflow uses existing `admin` capability plus owner approval when needed.

---

## 4. Database Architecture

> **No schema or migration was changed in this phase.** The following is the proposed design. All new schemas use `baseSchemaOptions`, register in `backend/src/models/index.js`, and rely on `syncIndexes()` on connect — additive indexes only, no destructive migration.

### 4.1 Existing models — reuse, do not duplicate

| Existing model | Reuse |
| :--- | :--- |
| `User` | `createdBy`/`updatedBy`, roles (`admin`/`user`), author identity. No `Admin`/`Editor` collection. |
| `AuditLog` | All CMS/form/media/CV mutations via extended action values; fail-closed helper preserved. |
| `common.js` | Shared validators and JSON transform for every new schema. |
| Tenant models | Never queried by CMS services; unchanged. |

### 4.2 Proposed new models

#### 4.2.1 `SiteSettings` — singleton
`key` (`'default'`, unique), `siteName`, `tagline`, `description`, `contactEmail` (recipient default), `repoUrl`, `socials`, `navigation[]`, `footerColumns[]`, `contactBlock`, `hero`, `seoDefaults`. No status field; admin upsert is immediately active and audited. Unique index on `key`. Public read returns only publishable fields.

#### 4.2.2 `HomeSection`
`key` (unique kebab-case, DOM anchor), `type` enum (`hero|banner|problem|step|feature|stat|cta|logoStrip|faqTeaser|testimonialTeaser`), `title`, `body`, `items[]`, `media` → `MediaAsset`, `cta`, `sortOrder`, lifecycle + audit fields. Indexes: unique `key`, `{status:1,sortOrder:1}`, `{publishedAt:1}`.

#### 4.2.3 `AboutContent`
`key` (`'main'`, unique), `heading`, `story`, `values[]`, `stack[]`, `media`, SEO subdoc, lifecycle + audit fields. Indexes: unique `key`, `{status:1}`.

#### 4.2.4 `Service`
`name`, `slug` (unique), `summary`, `body`, `icon`, `media`, `features[]`, `sortOrder`, lifecycle + audit fields, SEO. Indexes: unique `slug`, `{status:1,sortOrder:1}`.

#### 4.2.5 `ArticleCategory`
`name`, `slug` (unique), `description`, `sortOrder`, `status`, timestamps. Indexes: unique `slug`, `{status:1,sortOrder:1}`.

#### 4.2.6 `Article`
`title`, `slug` (unique), `excerpt`, `body`, `format` (Markdown recommended, pending confirmation), `category` → `ArticleCategory`, `coverMedia` → `MediaAsset`, `authorLabel` (admin-supplied), `tags[]`, SEO, lifecycle + audit fields. Indexes: unique `slug`, `{status:1,publishedAt:-1}`, `{category:1,status:1}`.

#### 4.2.7 `JobOpening`
`title`, `slug` (unique), `team`, `location`, `employmentType`, `description`, `requirements[]`, `applicationMode`, `externalUrl` (conditional), lifecycle + `closesAt`, audit fields. Indexes: unique `slug`, `{status:1,publishedAt:-1}`.

#### 4.2.8 `JobApplication` — PII
`job` → `JobOpening`, `name`, `email`, `phone`, `portfolio`, `message`, `resumeDocument` → `MediaAsset` with `visibility:'private'`, `status` (`new|reviewing|rejected|hired`), `replyNotes`, `notificationStatus` (`not_required|sent|failed`), `ipAddress`, `userAgent`, timestamps. Indexes: `{job:1,status:1}`, `{createdAt:-1}`, `{email:1}` (access-controlled). Public create only; admin read/update/delete.

#### 4.2.9 `ContactEnquiry` — PII
`name`, `email`, `subject`, `message`, `status` (`new|read|replied|archived`), `replyNotes`, `notificationStatus`, `ipAddress`, `userAgent`, timestamps. Indexes: `{status:1,createdAt:-1}`, `{email:1}`. Public create; admin read/update/delete.

#### 4.2.10 `ClientPartner`
`name`, `slug` (unique), `logo` → `MediaAsset`, `url`, `tier`, `sortOrder`, lifecycle + audit fields. Indexes: unique `slug`, `{status:1,sortOrder:1}`. Empty by default.

#### 4.2.11 `Testimonial`
`quote`, `authorName`, `authorRole`, `authorCompany`, `avatar`, `rating` (optional), `source`, `status` (`draft|in_review|published|archived|rejected`), `featured`, `sortOrder`, audit fields. Indexes: `{status:1,sortOrder:1}`, `{featured:1,status:1}`. Empty by default.

#### 4.2.12 `FaqGroup` + `Faq`
Group: `name`, `slug` (unique), `sortOrder`, `status`. Faq: `group`, `question`, `answer`, `sortOrder`, `status`. Indexes: unique group slug, `{group:1,status:1,sortOrder:1}`.

#### 4.2.13 `LegalDocument`
`type` (`privacy|terms`), `version`, `title`, `body`, `summary`, `effectiveAt`, `status`, `publishedAt`, `createdBy`/`updatedBy`, `deletedAt`. Indexes: unique `{type:1,version:1}`, `{type:1,status:1,publishedAt:-1}`. All versions retained; public read resolves published + effective. Approval recorded in `AuditLog`.

#### 4.2.14 `MediaAsset`
`filename` (unique, randomized Cloudinary public ID), `originalName`, `mimeType`, `size`, `width`, `height`, `storageKey`, `visibility` enum **`public|private`**, `folder`, `alt` (required for public images), `uploadedBy`, `virusScanStatus` (`not_required|pending|clean|infected|unavailable` — values to be confirmed against Cloudinary capability in Phase 03), timestamps. Indexes: unique `filename`, `{mimeType:1}`, `{visibility:1,createdAt:-1}`, `{folder:1}`. **Private assets are never returned by public media endpoints and never receive a permanent public URL.** Public metadata may expose `deliveryUrl`; private metadata exposes none.

#### 4.2.15 `ContentRevision` — optional / pending approval
`collectionName`, `documentId`, `snapshot`, `editorId`, `note`, `createdAt`. Index: `{collectionName:1,documentId:1,createdAt:-1}`. If not enabled, `AuditLog.details` before/after snapshots provide history; legal versions are still retained in `LegalDocument`.

#### 4.2.16 `SlugRedirect` — optional mechanism
`sourceSlug`, `targetSlug`, `resourceType`, `createdAt`. Unique `{resourceType:1,sourceSlug:1}`. Needed only if aliases are stored separately rather than embedded; the redirect behaviour in §3.3 is mandatory either way. **Phase 03 decision.**

### 4.3 Guardrails

- New collections: **14–17** depending on optional `ContentRevision`/`SlugRedirect` decisions. No duplicate auth/user/audit/product models.
- Public reads filter published + effective; admin writes require role; PII and private media never appear in public APIs.
- `AuditLog` immutability hooks are preserved; new actions are additive only.
- Retention fields (e.g. `retentionExpiresAt`) may be added when periods are approved — **no periods are assumed now** (§10).

---

## 5. API Architecture

### 5.0 Conventions

- All new endpoints mount **only** under `/api`; no new root-level duplicates. The existing root mounts are addressed once in Phase 09 (§11 D-3).
- Error envelope `{error:{message,details?}}`; codes 400/401/403/404/409/413/415/422/429/500 via `ApiError`.
- Zod validates body, query, and params. Pagination: `{items,page,limit,total,totalPages}`; single resource: `{item}`.
- Public: `apiRateLimiter` + published-only selectors. Admin: `adminRateLimiter + authenticate + authorize('admin')` + fail-closed audit. Forms: additional `formRateLimiter`.

### A. Public read-only content APIs

| Method | Endpoint | Auth | Purpose | Validation | Errors |
| :--- | :--- | :--- | :--- | :--- | :--- |
| GET | `/api/site/settings` | none | Brand, nav, footer, contact identity, SEO defaults | — | 500 |
| GET | `/api/site/home` | none | Published sections in order | query: `limit?` | 400, 500 |
| GET | `/api/about` | none | Published About content | — | 404 |
| GET | `/api/services` | none | Published services | `page`, `limit` | 400 |
| GET | `/api/services/:slug` | none | Service detail (resolves alias → 301) | slug regex | 404 |
| GET | `/api/blog/categories` | none | Published categories | — | 500 |
| GET | `/api/blog/posts` | none | Published articles | `category`, `tag`, `page`, `limit` | 400 |
| GET | `/api/blog/posts/:slug` | none | Article detail + alias redirect | slug regex | 404 |
| GET | `/api/careers` | none | Published roles | `team`, `page` | 400 |
| GET | `/api/careers/:slug` | none | Role detail + alias redirect | slug regex | 404 |
| GET | `/api/clients` | none | Published clients | `featured` | 400 |
| GET | `/api/testimonials` | none | Published testimonials | `featured`, `limit` | 400 |
| GET | `/api/faqs` | none | Published groups + items | — | 500 |
| GET | `/api/legal/:type` | none | Published, effective Privacy/Terms | enum `privacy|terms` | 400, 404 |

Public responses exclude drafts, `status`, `createdBy`/`updatedBy`, IP/user-agent, `replyNotes`, private media, notification metadata, and all tenant data. **No preview grant/session/token/header/cookie is accepted on public routes.**

### B. Admin CMS management APIs

Base `/api/admin/cms`, all with `adminRateLimiter + authenticate + authorize('admin')`, Zod, and audit. Generic `:resource` allowlist: **`home`, `about`, `services`, `categories`, `articles`, `jobs`, `clients`, `testimonials`, `faqs`, `legal`**. Settings, media, enquiries, applications, preview, revalidation have **dedicated** endpoints and are deliberately **not** in the generic allowlist (clear API ownership).

| Method | Endpoint | Purpose | Body / response | Notes |
| :--- | :--- | :--- | :--- | :--- |
| GET | `/cms/:resource` | Paginated list | query `page,limit,status,search,sort` → `{items,...}` | 400 invalid resource |
| GET | `/cms/:resource/:id` | Detail | → `{item}` | 404 |
| POST | `/cms/:resource` | Create draft | → `201 {item}` | 422 |
| PUT | `/cms/:resource/:id` | Update / slug change | → `{item}` | 409 slug conflict |
| DELETE | `/cms/:resource/:id` | Soft delete/archive | → `{success}` | UI confirmation; audit |
| POST | `/cms/:resource/:id/publish` | Publish now | → `{item}` | sets `publishedAt` |
| POST | `/cms/:resource/:id/unpublish` | Unpublish | → `{item}` | hides publicly |
| POST | `/cms/:resource/:id/schedule` | Schedule publish | `{scheduledFor}` | 400 past date |
| GET | `/cms/settings` | Get singleton | → `{item}` | |
| PUT | `/cms/settings` | Upsert singleton | settings fields | audited |
| POST | `/cms/:resource/:id/preview-grant` | Issue short-lived single-use preview grant | → `{expiresAt}` (grant delivered by verified non-URL mechanism) | admin-only; scoped; audited |
| POST | `/cms/preview/exchange` | Exchange grant for scoped preview session (or verified POST-header equivalent) | body/header grant | no URL/query/fragment secrets; `HttpOnly/Secure/SameSite` when session used |
| GET/POST | `/cms/:resource/:id/preview` | Render draft preview for authorized admin session | scoped session/header | `noindex`; `no-store`; never public |
| GET | `/cms/enquiries`, `PATCH /cms/enquiries/:id`, `DELETE /cms/enquiries/:id` | Enquiry inbox | `{status,replyNotes?}` | PII; audit |
| GET | `/cms/applications`, `PATCH /cms/applications/:id`, `DELETE /cms/applications/:id` | Application inbox | `{status,replyNotes?}` | PII/CV; audit |
| GET | `/cms/revisions/:resource/:id` | Revision list (if enabled) | → `{items}` | optional |
| POST | `/cms/revisions/:resource/:id/restore` | Restore as new draft | `{revisionId}` | never overwrites published |
| POST | `/cms/revalidate` | Invalidate tags | `{tags:[]}` | tags allowlisted |

### C. Media upload APIs

| Method | Endpoint | Auth | Purpose | Request | Errors |
| :--- | :--- | :--- | :--- | :--- | :--- |
| GET | `/api/admin/cms/media` | admin | Public library list | query `folder,mimeType,page` | `{items,...}` |
| POST | `/api/admin/cms/media` | admin | Upload public image(s) to Cloudinary | multipart `files`, `folder?`, `alt?` | 400/413/415 |
| GET | `/api/admin/cms/media/:id` | admin | Metadata | — | 404 |
| PATCH | `/api/admin/cms/media/:id` | admin | Alt/folder | `{alt?,folder?}` | 422 |
| PUT | `/api/admin/cms/media/:id/replace` | admin | Replace file, keep id | multipart `file` | 400/413/415 |
| DELETE | `/api/admin/cms/media/:id` | admin | Delete after usage check | — | 409 in use |
| GET | `/api/media/:key` | public | Deliver **public** referenced asset only | — | 404/403 for private |
| POST | `/api/admin/cms/documents/:id/access-url` | admin | Short-lived signed access action for a private CV | `{expiresIn?}` (capped) | 403/404; audit `CV_VIEW` |
| DELETE | `/api/admin/cms/documents/:id` | admin | Delete CV from Cloudinary + DB | — | audit `CV_DELETE` |

No public document-upload endpoint exists. Public CVs enter only through `POST /api/careers/:slug/applications` (§8.3, §D). Uploads are server-side only; Cloudinary secrets never reach the browser.

### D. Career and job application APIs

| Method | Endpoint | Auth | Purpose | Body | Errors |
| :--- | :--- | :--- | :--- | :--- | :--- |
| GET | `/api/careers` | public | Openings | — | 500 |
| GET | `/api/careers/:slug` | public | Detail | — | 404 |
| POST | `/api/careers/:slug/applications` | **public (unauthenticated, rate-limited)** | Submit application + CV in one multipart request | multipart fields `{name,email,phone?,portfolio?,message}` + optional/required `resumeFile` (PDF/DOCX) | 400, 404 closed role, 413, 415, 429, 500 |
| GET/PATCH/DELETE | `/api/admin/cms/applications[/:id]` | admin | Moderate / request protected CV access action | `{status,replyNotes?}` | 401/403/404 |

**End-to-end CV flow (authoritative):**
1. Applicant opens a published job page and submits details + CV in one multipart `POST /api/careers/:slug/applications` request (no admin account).
2. Backend applies `formRateLimiter` + honeypot + min-fill-time, then validates fields and file (extension allowlist, MIME allowlist, file signature, max size, role open/published).
3. Backend uploads the CV **server-side** to private Cloudinary storage (non-public/raw/authenticated mode) and creates a private `MediaAsset`.
4. Backend creates the `JobApplication` record and associates the private `MediaAsset` in the same controlled flow; on storage failure, do not persist an orphan application record (or compensate by deleting the orphan asset) and return an error.
5. After successful persistence, backend attempts the notification email; failure is recorded as `notificationStatus:'failed'` and does **not** roll back the stored application/CV record.
6. Admin inbox returns application metadata only. Authorized admin may request a short-lived signed CV access URL via `POST /api/admin/cms/documents/:id/access-url`; backend verifies authz/ownership and audits `CV_VIEW`.
7. Public users never receive CV URLs, signed URLs, permanent document IDs, or private metadata.

Spam controls: `formRateLimiter`, honeypot, minimum fill time, Zod email checks. No separate public upload endpoint and no temporary public upload token.

### E. Contact enquiry APIs

| Method | Endpoint | Auth | Purpose | Body | Errors |
| :--- | :--- | :--- | :--- | :--- | :--- |
| POST | `/api/contact/enquiries` | public | Submit + store enquiry | `{name,email,subject?,message,website?}` | 400, 429, 500 |
| GET | `/api/admin/cms/enquiries` | admin | Inbox | filters | 401/403 |
| PATCH | `/api/admin/cms/enquiries/:id` | admin | Status/reply notes | `{status,replyNotes?}` | 404/422 |
| DELETE | `/api/admin/cms/enquiries/:id` | admin | Delete (confirmation UI) | — | 404 |

Recipient: `forecastiq.team@gmail.com`; sender: verified Resend sender; storage succeeds even if email fails.

### F. Blog and publishing APIs

Public reads in A; admin CRUD/publish in B. Publish requires non-empty body, valid `publishedAt`, and valid slug; unpublish retains history; schedule creates a pending job; tags `content:articles`, `content:article:${slug}`, `content:blog:list`. Blog body format is pending confirmation.

### G. SEO and website configuration APIs

| Method | Endpoint | Auth | Purpose |
| :--- | :--- | :--- | :--- |
| GET | `/api/site/settings` | public | SEO defaults, brand, nav/footer |
| GET/PUT | `/api/admin/cms/settings` | admin | Manage defaults + navigation/footer |
| POST | `/api/admin/cms/:resource/:id/preview-grant` | admin | Issue single-use, scoped preview grant (no URL secret) |
| POST | `/api/admin/cms/preview/exchange` | admin | Exchange grant for scoped preview session / verified equivalent |
| POST | `/api/admin/cms/revalidate` | admin | Tag invalidation |
| GET | `/sitemap.xml`, `/robots.txt` | public | Generated from published slugs |

---

## 6. Admin Role and Permission Design

### 6.1 Initial release — existing roles only

`User.role` enum is `['admin','user']` (`backend/src/models/User.js:10`). Public registration forces `user`; admin provisioning remains env bootstrap/CLI. `authorize('admin')` protects `/api/admin/*`. Self-protection rules prevent an admin changing their own role/plan/activation. **No new role value, no editor role, no second admin login, no roles collection** in the initial release.

| Role | Initial-release meaning | CMS scope |
| :--- | :--- | :--- |
| **SUPER ADMIN** (existing `admin`) | Full platform administrator | All CMS modules, users, settings, audit, media, private CVs, publish/unpublish/delete |
| **USER** (existing `user`) | Tenant app user | Own application data only; no CMS/admin access |

### 6.2 Future roles (approval-gated, not in initial release)

| Future role | Scope if approved |
| :--- | :--- |
| **ADMIN** (narrower) | Assigned CMS modules, edit, enquiries/applications, publish only if explicitly granted |
| **EDITOR** (optional) | Create/edit assigned content, save drafts, submit for approval; no users/settings/audit/CV access |

If narrower roles are later approved, reuse `User.role` + an optional `permissions.modules` subdocument; do not create a second roles collection. Enum changes require token re-issue (`authVersion` bump or expiry) and a dedicated migration plan.

### 6.3 Permission matrix (initial release)

| Capability | SUPER ADMIN (`admin`) | USER | Public |
| :--- | :---: | :---: | :---: |
| View published content | ✓ | ✓ | ✓ |
| Create/edit/delete CMS content | ✓ | — | — |
| Publish / schedule / unpublish | ✓ | — | — |
| Preview drafts (admin endpoint + signed token) | ✓ | — | — |
| Upload/manage public media | ✓ | — | — |
| Access private CV documents | ✓ | — | — |
| Manage enquiries/applications | ✓ | — | — |
| Manage users/roles/plans | ✓ | — | — |
| View audit logs | ✓ | — | — |
| Manage site settings/SEO/nav/footer | ✓ | — | — |
| Manage billing | ✓ (existing admin flows unchanged) | — | — |
| Submit contact/job forms | — | ✓ | ✓ (rate-limited) |
| Read own tenant data | ✓ | ✓ | — |

### 6.4 Enforcement

- Backend `authenticate + authorize('admin')` is the only security boundary; `AdminGuard` is UX. A future `requireModule(...)` helper would extend, not replace, `authorize`.
- Draft/preview endpoints are admin-only. Preview secrets are never placed in URLs/query params/fragments. Use a short-lived, single-use, content-scoped grant exchanged for a scoped preview session or verified equivalent (`HttpOnly`, `Secure`, `SameSite=Strict` where supported). Re-check authz on every preview request; enforce expiry/scope; invalidate on use/logout/password change/publish state change as applicable. Set `no-store`, `no-referrer`, `noindex,nofollow`; exclude preview routes from sitemap/analytics; redact secrets from logs/proxies.
- Applicant records and CVs are accessible only to `admin` through authenticated endpoints with signed, short-lived delivery URLs; public IDs are random and access is checked server-side (no IDOR). Public application submission is unauthenticated but stores CVs privately and never returns document URLs/IDs.
- Every CMS/form/media/CV mutation and CV view is audited via `runAuditedMutation` with before/after snapshots, admin id/email, IP, and user-agent.
- Session/token security: keep JWT expiry, `authVersion` revocation, bcrypt hashing, and existing 401 handling. No token in URLs for public pages. Password-reset invalidation remains a separate approval-gated hardening item (§11 D-14).

---

## 7. UI/UX Design Blueprint

### 7.1 Design system (from existing source)

| Token | Value / source |
| :--- | :--- |
| Primary | `indigo-600` (#4f46e5) — existing CTAs |
| Hover / active | `indigo-700` / `indigo-800` |
| Success | `emerald-500/600` |
| Warning / danger | `amber-500` / `rose-600` (new semantic tokens) |
| Neutrals | `slate-50…900` light; `zinc-950/900/50` dark (`globals.css`, admin layout) |
| Backgrounds | `#f8fafc` light, `#09090b` dark (`globals.css:5-13`) |
| Typography | Geist Sans + Geist Mono (`globals.css:15-20`, `layout.js`) |
| Type scale | 12/14/16/18/24/32/48/64 px; body line-height 1.6 |
| Spacing | 8pt rhythm; container `max-w-7xl`, `px-4 sm:px-6 lg:px-8` |
| Radius / shadow | `rounded-lg` controls, `rounded-xl/2xl` cards, `shadow-sm`/`shadow-lg` |
| Motion | Minimal transitions; honour `prefers-reduced-motion` |
| Icons | Existing inline SVGs / `Logo`; no new icon dependency |

### 7.2 Components and states

- Buttons: primary/secondary/ghost/danger, `focus-visible:ring-2`. Forms: visible labels, helper/error text, disabled/saving states. Cards: bordered surfaces. Tables: reuse existing `Table` with `overflow-x-auto`, sticky header, status pills, pagination.
- Status badges: draft (slate), in review (amber), published (emerald), archived (zinc), rejected (rose).
- Loading: skeletons; Empty: `EmptyState` with action; Error: inline retry + toast; Confirmation: modal with explicit consequence and Cancel/Confirm; CMS-down: fallback nav/footer + friendly message.
- Navigation: existing three-mode navbar preserved; add Company/Resources groups to public mode. Admin: add Content sidebar group (Settings, Home, About, Services, Blog, Careers, Enquiries, Applications, Clients, Testimonials, FAQs, Legal, Media) alongside Overview/Users/Campaigns/Audit; mobile drawer below `lg`.
- Breakpoints: `sm 640`, `md 768`, `lg 1024`, `xl 1280`, `2xl 1536`; verify 375/390/768/1024/1440. No horizontal overflow.
- Accessibility: labelled controls, keyboard-reachable menus/modals, `aria-expanded`/`aria-live`, AA contrast, alt text, semantic headings, skip link, reduced motion.
- Public: premium marketing feel, clear messaging, strong CTAs, real data only. Admin: dense enterprise layout. **Application dashboard is not redesigned.**

---

## 8. Media Management Architecture (Cloudinary — Approved)

### 8.1 Approved provider and credential requirements

Cloudinary is the approved provider. Required server-side environment variable **names only** (no values in code/docs): `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`. They must be configured in the deployment environment before media work begins; **no Cloudinary secret may appear in frontend code, API responses, or logs.** Uploads are performed server-side through the backend using the secret; the browser receives only the resulting `MediaAsset` id and, for public assets, a delivery URL.

### 8.2 Public media

- Formats: SVG, PNG, JPEG, WebP (images); approved document types handled separately as private CVs.
- Upload rules: server-side signed upload; extension + MIME allowlist; magic-byte verification for raster formats; SVG sanitisation/restrictive delivery due to script risk; image dimension cap (e.g. 4096 px); maximum file size — **proposed 5 MB, pending owner confirmation**; randomized public IDs; alt text required; no executable types; no path traversal.
- Delivery: public assets served via Cloudinary public delivery or the backend `/api/media/:key` route with correct `Content-Type` and cache headers. Only `visibility:'public'` assets are deliverable publicly.
- Operations: browse/search/filter, preview thumbnails, edit alt/folder, replace (same `MediaAsset` id so content refs remain valid), delete with usage check (409 if referenced).

### 8.3 Private CV documents (PDF + DOCX) — authoritative flow

- **Applicant path (no admin account):** the applicant submits the careers form as one multipart request to `POST /api/careers/:slug/applications` containing fields and `resumeFile`. There is **no separate public upload endpoint** and **no temporary public upload token**.
- **Validation (before storage):** verify role is published/open, required fields pass Zod, honeypot/min-fill-time/rate limit pass, extension is `.pdf` or `.docx`, MIME matches allowed types, and file signature matches (PDF `%PDF-`; DOCX ZIP/OOXML markers — exact checks verified in Phase 03). Reject oversize files (proposed 10 MB, owner confirmation required).
- **Private storage:** backend uploads the CV server-side to Cloudinary in **non-public** mode in a dedicated private folder. No Cloudinary secret, signed URL, or private identifier is returned to the applicant/browser.
- **Persistence:** backend creates private `MediaAsset` (`visibility:'private'`) and `JobApplication` with the association. If upload or DB persistence fails, the flow returns an error and must not leave an accessible orphan application record (and must clean up orphan private asset where possible).
- **Notification:** only after successful persistence, attempt Resend notification; failure sets `notificationStatus:'failed'` and does not roll back stored records (§9).
- **Admin access:** only authenticated `admin` can list application metadata and request `POST /api/admin/cms/documents/:id/access-url`. Backend checks authz/ownership, issues a short-lived signed URL (TTL capped; Phase 03 verification), audits `CV_VIEW`, and never exposes permanent URLs.
- **Public exposure:** public responses never include CV metadata, URLs, signed URLs, or permanent IDs.
- **Malware scanning:** must be verified in Phase 03; do not claim active. If unavailable, production launch of CV uploads requires an approved scanning step.

### 8.4 Secure deletion and audit

- Deletion is a two-step admin confirmation: backend deletes the Cloudinary asset and marks/removes the `MediaAsset` record, then writes an `AuditLog` entry (`CV_DELETE` / `MEDIA_DELETE`) with admin id, IP, user-agent, and document id (no file contents).
- If provider deletion fails, retain a `pendingDeletion` state and retry; do not silently leave a private document accessible.
- CV access (`CV_VIEW`) and upload (`CV_UPLOAD`) are audited. No CV bytes or signed URLs are written to logs.
- Rollback must not delete provider assets or PII records; see §15.

---

## 9. Email Configuration and Notifications (Resend)

| Item | Design |
| :--- | :--- |
| **Recipient** | `forecastiq.team@gmail.com` — receives contact enquiries and relevant job-application notifications. It is a **recipient only**. |
| **Sender** | A **verified Resend sender** from existing `env.mailFrom` (`MAIL_FROM`, default `onboarding@resend.dev`). The Gmail address is **not** assumed to be a verified Resend sender. Custom-domain sending requires Resend domain verification (SPF/DKIM) by the owner. |
| **Delivery** | Server-side via existing `backend/src/services/mailer.js` `sendMail()` using `RESEND_API_KEY`; secrets stay server-side. Proposed new env name for the recipient override: `CONTACT_NOTIFICATION_EMAIL` (requires approval before any config change). |
| **Fallback** | Persistence is authoritative: `ContactEnquiry`/`JobApplication` are saved first. Email is sent in a separate try/catch; failure sets `notificationStatus:'failed'` and is logged without secrets. User-facing form reports success based on storage, not email delivery. Optional retry/queue only after approval. |
| **Content** | Notification emails contain enquiry/application metadata and an authenticated **admin** link — never a CV attachment or permanent document URL. |
| **Existing behaviour** | Password-reset, verification, and stockout emails continue using `sendMail` unchanged. Without `RESEND_API_KEY`, mail is logged in development (`{delivered:false}`) — retained, not removed. |

Phase 03 verification: confirm `MAIL_FROM` value/domain verification status and whether a dedicated notification alias is approved.

---

## 10. Security, Data Protection, and Retention

### 10.1 Security implementation requirements

| Area | Requirement |
| :--- | :--- |
| Authentication | Existing JWT + bcrypt + `authVersion`; no second auth system or admin login. |
| Authorization | `authenticate + authorize('admin')` on every CMS/media/CV/PII admin route; `AdminGuard` is UX only. Resource allowlist prevents arbitrary collection access. |
| Zod validation | body + query + params on all new endpoints; slug/enum/length/URL checks; unknown fields stripped. |
| Secure uploads | Separate upload middleware; extension + MIME + signature checks; size caps; randomized names; no executables; SVG sanitisation; server-side Cloudinary operations only. |
| Rate limiting | Public forms (`formRateLimiter`), CMS writes, preview-grant issuance/exchange, media/CV operations; single fix for general limiter in Phase 09 (§11 D-3). |
| XSS / sanitisation | Markdown with strict renderer preferred; sanitized HTML only if approved; escape rendered values; Helmet/CSP retained; no unsanitized `dangerouslySetInnerHTML`. |
| CSRF | Bearer-header auth keeps risk low; if cookies are adopted later, add SameSite + CSRF tokens + origin checks. No auth migration in this phase. |
| Audit logs | Extend `AuditLog.action`; fail-closed `runAuditedMutation`; before/after snapshots; CV view/upload/delete audited; immutability hooks preserved. |
| Tenant isolation | CMS helpers never touch tenant collections; `createdBy`/`findOwnedSaleEvent()` unchanged. |
| Secrets | `CLOUDINARY_*`, `RESEND_API_KEY`, `STRIPE_*`, `ADMIN_*`, `MONGODB_URI`, `JWT_SECRET` remain server-side; no values in docs/frontend/logs. |
| Spam | Honeypot, min fill time, rate limits, Zod email checks; CAPTCHA only if approved after observed abuse. |
| Publishing | Publish/unpublish/delete require `admin`; previews scoped and short-lived; drafts never public. |

### 10.2 Data retention and privacy (no invented policy)

**Access:** `ContactEnquiry`, `JobApplication`, and private CVs are accessible only to existing `admin` accounts through authenticated backend endpoints. Every read of a CV is audited. No public endpoint exposes these records or metadata. Internal notes (`replyNotes`) are admin-only.

**Retention periods:** **not defined — require explicit owner approval before production launch.** No number of days/months is assumed in this architecture. Once approved, retention can be implemented as an additive `retentionExpiresAt` field plus a cleanup script following the existing CLI pattern; cleanup must be dry-run capable and audited.

**Deletion requests:** an admin workflow (identity verification requirements to be confirmed in Phase 03) locates records by email, exports if required, deletes database records, and deletes associated Cloudinary CV assets; all steps are audited. Deletion must not remove unrelated tenant data. Final privacy-policy wording is **owner-approved content** published through the legal workflow (§3.5), not text invented by this document.

**CV deletion:** two-step confirmation → backend deletes Cloudinary asset → marks/removes `MediaAsset` and CV reference → audits `CV_DELETE`; provider failures retained as `pendingDeletion` for retry.

**Sensitive data protection:** least-privilege admin access, private Cloudinary delivery, no URLs or file bytes in logs/responses, redaction of IP/user-agent where feasible, no PII in analytics, and no test fixtures using real applicant data. Backup/retention interaction requires Phase 03 verification.

---

## 11. Existing Defects — Disposition

Legend: **SAFE** = technical correction, no business decision · **OWNER** = requires business/ops decision · **VERIFY** = Phase 03 verification.

| ID | Issue | Verified status | Disposition / phase |
| :--- | :--- | :--- | :--- |
| D-1 | `createAdmin.js` cannot connect | **Confirmed code defect:** `connectDB()` called with no URI at `scripts/createAdmin.js:22`; `db.js:19-22` throws. Other callers pass `env.mongodbUri`. | **SAFE**, one-line fix in **Phase 09** (`env` import + `connectDB(env.mongodbUri)`), plus a simple smoke verification. Operational env presence documented separately. Earlier "not a defect" claim withdrawn. |
| D-2 | Email verification field naming | `User.js` returns `emailVerified`; virtual `isEmailVerified` also exists; only `settings/page.js:335` uses the virtual. | **SAFE** in Phase 09: use `emailVerified`; regression test. |
| D-3 | General rate-limiter bypass on root mounts | `app.js:67` applies `apiRateLimiter` to `/api` only; `app.js:71` mounts routes at `/`. `authRateLimiter` (per-route) and `adminRateLimiter` (router-level) still apply to both mounts. | **SAFE**, **one** fix in **Phase 09**: apply `apiRateLimiter` before both mounts or remove root mounts after compatibility check. Regression tests must hit representative `/api/...` **and** root equivalents and assert 429 after the limit. Not listed as a separate fix elsewhere. |
| D-4 | `$79` config vs `$99` page | `config/plans.js:25` = 79; `pricing/page.js:27` = 99. Owner decision: **keep $79**. | **VERIFY + OWNER**: separate pricing/payment reconciliation item (Phase 03 gate, Phase 10 close-out). Do not change plan values, limits, Stripe mapping, or billing behaviour. |
| D-5 | "Payments are not connected yet" notice | Present at `pricing/page.js:146` despite Stripe code + simulated fallback. | **VERIFY + OWNER**: confirm live/simulated mode; update notice only after approval. CMS must not touch billing. |
| D-6 | API/data docs drift | Missing endpoints, duplicate line, non-existent `/api/billing/config`, "Public" labels on protected routes. | **SAFE** in Phase 10: regenerate docs from code. |
| D-7 | Test-count inconsistencies | Verified 2026-12-17: 18 backend suites / 167 `it()` calls; 4 Playwright specs / 23 declarations / 31 runtime tests (responsiveness loops 2 tests × 5 viewports). UI shows "95"/"168/168"; README "133"/"11". | **SAFE** in Phase 09/10: remove fabricated metrics; generate counts from CI. Re-verify at implementation baseline; do not copy these numbers blindly. |
| D-8 | Duplicate email-verification representations | Derived `emailVerified` + virtual `isEmailVerified`. | **SAFE** cleanup in Phase 09 after confirming the single consumer. |
| D-9 | `riskReason` not persisted | Service returns it; `Forecast` schema lacks it. | **SAFE** decision in Phase 09: add consciously or stop returning; test. No data backfill. |
| D-10 | Hardcoded demo defaults in `/sales` | Phase 01 finding. | **SAFE** with owner confirmation of defaults; not CMS-blocking. |
| D-11 | Legal versioning/approval | Static text today. | **OWNER**: workflow designed (§3.5); wording/effective dates require approval before launch. |
| D-12 | PII retention | New records will be stored. | **OWNER**: no period assumed (§10.2). |
| D-13 | Duplicate multer configs / no static serving | Phase 01 finding. | **SAFE**: consolidated as part of Cloudinary media pipeline (Phase 04/06). |
| D-14 | Password change/reset does not bump `authVersion` | Phase 01 finding. | **OWNER**: optional security hardening, separate approval-gated phase. |

**No pricing, plan limit, Stripe mapping, billing behaviour, or role value is changed by this architecture.**

---

## 12. Decisions: Confirmed, Pending, and Phase 03 Verification

**Confirmed:** 11 top-level public pages; Privacy/Terms separate; Cloudinary media; CV PDF/DOCX private; recipient `forecastiq.team@gmail.com`; Scale price `$79`; existing auth only, no Editor in initial release.

**Pending owner approval:** retention periods + privacy wording; verified Resend sender / `MAIL_FROM` and recipient env var; Cloudinary credentials provisioned; blog body format; revision history; slug alias storage; draft-preview strategy; scenario-number provenance; CAPTCHA; password-reset session invalidation; legal approver identity; proposed file-size caps.

**Phase 03 verification items:** Cloudinary private delivery + signed URL TTL; Cloudinary malware scanning; Resend sender verification; Stripe mode/price mapping/notice; general rate-limit regression baseline; `syncIndexes()` behaviour for additive collections.

---

## 13. Implementation Roadmap

> Independently executable, reviewable, revertable phases. Each phase requires its own explicit owner approval before the next begins (see checklist). No migrations/seeds/production data in this architecture phase.

### Phase 03 — Decisions & baseline
Objective: resolve pending decisions, verify environment/capabilities, capture baseline tests. Files: none (docs/decision log). DB/API/frontend: none. Security: no secrets committed; names only. Tests: run and record existing suites (verify counts live). Acceptance: written decisions; baseline green. Dependencies: owner approvals. Rollback: n/a (documentation only).

### Phase 04 — Backend CMS foundation
Objective: models, lifecycle, validators, services, admin routes, audit, Cloudinary adapter interface. Files: new `models/*`, `models/index.js`, `services/cms/*`, `routes/adminCms.routes.js`, `routes/index.js`, validator/security extensions. DB: additive collections via `syncIndexes()`. API: group B CRUD + settings + preview grant/exchange endpoints (verified mechanism) + group C foundation (public media + admin CV access/deletion; no public CV upload endpoint). Frontend: none. Security: `authenticate + authorize`, Zod, fail-closed audit, allowlist, Cloudinary secrets server-side, no preview secrets in URLs. Tests: CRUD/RBAC/validation/audit per resource; preview grant scope/expiry. Acceptance: new tests pass, existing suites unchanged. Dependencies: Phase 03; Cloudinary creds names configured. Rollback: remove new files/exports; additive collections may remain empty; no tenant data touched.

### Phase 05 — Public read APIs & caching
Objective: published-only endpoints + revalidation. Files: new public routes/services. DB: none. API: group A. Frontend: none. Security: published filters, rate limits, no PII/draft/tenant leakage, no preview grants/sessions/tokens on public routes. Tests: draft 404, scheduled future 404, publish 200, field-filter checks. Acceptance: zero leakage. Dependencies: Phase 04. Rollback: remove route registration; no data change.

### Phase 06 — Admin CMS UI
Objective: Content sidebar/list/editors/preview/media/PII inboxes. Files: `app/admin/content/**`, new components, `Navbar.js` admin links. DB: none. API: consume B/C. Frontend: editors, filters, confirmation modals, CV access UI (metadata + protected short-lived access action). Security: `AdminGuard` UX, backend boundary, no raw HTML; preview uses grant/exchange flow with no URL secrets. Tests: extend `admin-journey.spec.js`; lifecycle + RBAC UI; preview scope/invalidation checks. Acceptance: content manageable without source edits. Dependencies: Phases 04–05. Rollback: revert frontend files; CMS data retained.

### Phase 07 — Public website pages
Objective: render 11 top-level pages + detail routes from CMS; retain `/pricing`; add nav/footer/SEO. Files: existing public pages + new routes + metadata/JSON-LD. DB: none. API: group A. Frontend: sections per §2, fallback nav/footer, sitemap/robots. Security: sanitized rendering, no invented content, anchors preserved. Tests: Playwright all 11 pages at 5 viewports + `/pricing`; metadata; anchor checks. Acceptance: no 404s for required pages; `/products` still protected. Dependencies: Phases 05–06. Rollback: revert frontend files; published content retained.

### Phase 08 — Forms, notifications & secure CVs
Objective: contact enquiries, job applications, Resend notifications with fallback, private CV handling for unauthenticated applicants. Files: contact/careers pages, form routes/services, admin inboxes, mailer wrapper. DB: runtime records only. API: groups D/E + admin CV access/deletion endpoints. Public flow: `POST /api/careers/:slug/applications` multipart submission (details+CV in one request) validates, uploads CV server-side to private Cloudinary, persists application+private document, then attempts notification; no separate public upload endpoint/token. Frontend: validated multipart form + file input. Security: spam controls, Zod, extension/MIME/signature/size checks, private Cloudinary delivery, no public CV URL/ID, orphan-cleanup on failure, signed short-lived admin access URLs, audit, no secrets. Tests: unauthenticated submit, validation/rate limits, upload rejection, no orphan record, CV access denial (401/403/IDOR), signed URL expiry, email-failure fallback, E2E submit → admin status change. Acceptance: unauthenticated applicant can submit details+CV in one request; persistence succeeds on email failure; CVs never public. Dependencies: Phase 07; Cloudinary + Resend verification; retention decision for launch. Rollback: disable form routes; retain stored records and provider assets (no deletion).

### Phase 09 — Hardening & consistency (single rate-limit fix)
Objective: correct verified safe defects only. Files: `settings/page.js`, `admin/page.js`, `about/page.js`, `app.js`, `createAdmin.js`, `Forecast` model or service, docs prep. DB: optional `riskReason` field, no backfill. API: general limiter applied to both mounts (D-3, once); D-1 one-line fix. Frontend: remove fabricated metrics; correct `emailVerified`. Security: dual-mount 429 regression tests. Acceptance: D-1, D-2, D-3, D-6/D-7 partial, D-8, D-9 resolved; pricing untouched. Dependencies: Phase 03 decisions; owner approval of this phase. Rollback: revert specific commits; keep DB schema additive; no customer data changes.

### Phase 10 — QA, docs, deployment
Objective: full regression, accessibility, docs, CI, deployment review, pricing verification close-out. Files: README/docs/CI/compose docs. DB: none. API: documentation only. Frontend: optional axe checks. Security: secret scan, public-vs-admin exposure audit, preview/CV leakage audit. Tests: full backend + Playwright (including one unmocked integration journey), lint/build. Acceptance: all green; docs match code; pricing change still requires owner approval. Dependencies: Phases 03–09. Rollback: revert docs/config commits; deployment rollback to previous release with additive DB schema.

### Phase 11 — Optional approval-gated hardening
Password-reset session invalidation, HttpOnly cookies/MFA/CAPTCHA. Not part of the initial release.

---

## 14. Testing and Quality Assurance Requirements

- **Preserve** all existing suites; no test framework replacement. Baseline counts must be re-verified live (§11 D-7).
- **Backend API tests:** every new endpoint — CRUD, validation, pagination, error envelopes.
- **Auth/authz tests:** 401 unauthenticated, 403 non-admin, preview-grant scope/expiry/single-use/invalidation, admin-only CV access.
- **Tenant isolation tests:** confirm CMS changes cannot read/alter other users' `Product`/`SaleEvent`/`Forecast`/`Actual` data; existing isolation suite extended.
- **Publishing tests:** publish/unpublish/schedule, draft visibility, no draft on public endpoints, revalidation tags; legal publish requires explicit approval and preserves versions/effective dates.
- **Preview tests:** grant is admin-only, short-lived, single-use, and content-scoped; no preview secret appears in URL/query/fragment/history; exchange/session cannot access another draft; expired/used grant denied; logout/password change/publish invalidates as designed; preview responses are `no-store`, `no-referrer`, `noindex`; logs/analytics contain no grant/session value; public APIs reject preview state.
- **Private CV tests:** public multipart application stores details+CV in one request without admin auth; PDF/DOCX accept; wrong MIME/extension/signature/oversize reject; failed storage does not leave accessible orphan application record; public endpoints never expose CV URL/metadata; admin access URL is authz-protected, short-lived, and audited (`CV_VIEW`/`CV_UPLOAD`/`CV_DELETE`); IDOR attempts denied.
- **Email failure tests:** mock Resend failure → record still stored, `notificationStatus:'failed'`, user sees success, no secret in logs.
- **Form tests:** contact enquiry + careers application validation, honeypot, rate limits, spam rejection, closed-role rejection.
- **Frontend integration + Playwright:** all 11 pages + `/pricing` at 375/390/768/1024/1440; FAQs, blog list→detail, contact submit, careers submit with CV, admin create→draft→preview→publish→public verify→unpublish→delete; media upload; inbox workflows.
- **Not mocked-only:** at least one meaningful **unmocked end-to-end journey** connecting frontend → backend → real test database → configured external service (Cloudinary/Resend where configured). If a service is intentionally unconfigured in test, document the skip condition and still exercise real backend + real DB + real frontend; do not replace the whole journey with `page.route()` fixtures.
- **Regression:** existing inventory, forecasting, subscriptions, and billing flows must pass unchanged; add explicit assertions that CMS publish/import does not mutate plan/stripe fields.
- **CI:** extend existing jobs; keep lint/build gates; do not claim test counts without running them.

---

## 15. Rollback and Data Safety

- **Application changes:** each phase is a small, revertible set of commits. Revert code/config commits only; never revert by deleting collections.
- **Database:** additive-only schemas/indexes via `syncIndexes()`. No destructive migrations, no backfills, no data transforms, no dropping collections. Existing customer/tenant data is never touched by CMS code. Rollback leaves new empty collections harmless; `AuditLog` entries are append-only and preserved.
- **CMS content:** post-launch published content is business data. Rollback of code does not delete it; a content "unpublish" is the reversible way to hide it.
- **Media/CV:** rollback never deletes Cloudinary assets or applicant documents. Provider-side deletion is a separate, audited, two-step operation (§8.4). Keep DB refs intact so a re-deploy can still locate assets.
- **Environment config:** env changes are documented by **name only** in a decision log; no secret values in git. Rollback restores the prior environment set through the deployment platform; do not commit `.env` files.
- **Deployment:** keep images/commits immutable; rollback redeploys the previous release while the additive MongoDB schema remains backward-compatible. Feature flags may disable CMS routes without data loss (optional, approval-gated).
- **Verification before rollback:** confirm no in-flight CMS publish, CV upload/delete, or form submission is lost; capture the phase completion report's file/DB/API list.

---

## 16. Acceptance Checklist

- [ ] 11 top-level public pages defined with routes, sections, fields, media, DB deps, admin editing, API, SEO, responsive rules; `/pricing` retained explicitly; utility routes classified.
- [ ] Public site separate from protected application; `/products` unchanged; no duplicate pages/routes.
- [ ] CMS modules cover all requested areas; additive only; no second auth/audit/user model.
- [ ] Draft/publish/preview/slug/redirect/timestamps/author/validation/confirmation defined; legal approval workflow defined (draft until explicit approval; single-admin owner-approved fallback; no auto-publish).
- [ ] All new models specify fields, types, validation, relations, indexes, unique constraints, access; retention periods not invented.
- [ ] API groups A–G define method/path/auth/body/response/validation/errors; public endpoints cannot reach admin, PII, drafts, tenant data, private CVs, or preview grants/sessions.
- [ ] Cloudinary public/private design, credential names only, public multipart CV submission (no admin account, no separate public upload), signed short-lived admin CV access, audit, deletion, malware verification item.
- [ ] Resend recipient vs verified sender distinguished; email-failure fallback defined.
- [ ] `$79` retained; Stripe/plan/billing untouched; reconciliation is a verification/approval item.
- [ ] Existing roles only in initial release; editor future-gated.
- [ ] Design system grounded in existing tokens; states and accessibility defined.
- [ ] Defects triaged; `createAdmin.js` and rate limiting each have one clear phase; test counts re-verified.
- [ ] Testing strategy includes auth/authz, isolation, publishing, CV, upload, email-failure, form, integration, Playwright, and billing regression.
- [ ] Every roadmap phase includes objective, files, DB, API, frontend, security, tests, acceptance, dependencies, rollback, and explicit approval gate.
- [ ] No source/config/package/database/migration changes made in this phase.

---

## 17. Summary

The upgrade remains an **additive CMS layered onto the existing ForecastIQ application**: 11 required public top-level pages plus retained utility routes, published-only public APIs, admin CRUD/publish/preview APIs behind the existing JWT + `authorize('admin')` + fail-closed `AuditLog`, Cloudinary-backed media with explicitly private PDF/DOCX CVs submitted through the public multipart careers application flow (no admin account, no separate public upload), Resend notifications with storage-first fallback, and a strict sequential implementation protocol with rollback and data-safety rules. Pricing, Stripe behaviour, plan limits, and existing roles are unchanged. Two earlier technical claims were corrected by source inspection: `createAdmin.js` is a genuine one-line defect, and only the general rate limiter is bypassed on root mounts.

**Implementation has not started. Awaiting owner review and explicit approval.**

---

## PHASE 02 APPROVAL READINESS

1. **Completed architecture requirements:** page structure (11 pages + retained routes), public/app separation, additive CMS modules and lifecycle, Cloudinary public/private media design with the authoritative unauthenticated multipart CV flow, Resend recipient/sender/fallback design, MongoDB model specifications, API groups A–G, existing-role permission matrix, design system and states, slug/redirect and legal publishing workflows (draft until explicit approval; single-admin owner-approved fallback), strengthened preview security, security/retention sections, defect dispositions, testing strategy, rollback/data safety, and phased roadmap with explicit phase numbering map — all in this document and the matching checklist.
2. **Unresolved business decisions:** retention periods and privacy-policy wording; verified Resend sender/domain and recipient env var; Cloudinary credentials and file-size caps; blog body format; revision history; slug alias storage; preview strategy; scenario-number provenance; CAPTCHA; password-reset session invalidation; legal approver identity; pricing/payment messaging reconciliation (price stays `$79`).
3. **Unverified technical assumptions:** Cloudinary private/authenticated delivery and short-lived signed URLs; Cloudinary malware-scanning capability; Resend sender verification; Stripe live/simulated mode and price mapping; rate-limit regression baseline on both mounts; `syncIndexes()` behaviour for additive collections; preview exchange/session support and access-log/referrer redaction.
4. **Security concerns requiring verification:** private CV access control (no public URLs, no IDOR, no orphan records), multipart CV validation/signature checks, Cloudinary secret handling, sender-domain verification, spam/CAPTCHA posture, PII retention/deletion workflow, preview secret leakage controls, and audit coverage for CV upload/view/delete and preview grants.
5. **Dependencies required before implementation:** explicit owner approval of this revised architecture and of each phase's completion report; Cloudinary credentials provisioned server-side; Resend sender verified; pending decisions resolved; baseline test run captured.
6. **Explicit confirmation:** source-code implementation has **not** started. No code, configuration, dependency, package file, schema, migration, environment value, or production data was changed in Phase 02. Only the two Phase 02 documentation files were revised.
