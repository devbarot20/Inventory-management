# ForecastIQ — Phase 01 Project Analysis & Website Upgrade Plan

> **Document type:** Analysis and planning only. No source code, configuration, database content, or existing file has been modified, created, moved, or deleted as part of this phase. The only new file is this report.
>
> **Prepared:** 2026-12-17
> **Subject:** Upgrade the existing **ForecastIQ – Inventory Demand Forecaster for Flash Sales** SaaS application into a modern, fully dynamic SaaS business website with 10 required public pages and a complete Admin CMS.
> **Authoritative sources:** the local repository at `/Users/devbarot/Downloads/RICOZ-Intern/project01` (branch `main`, clean working tree at analysis start), its README, `docs/API.md`, `docs/DATA_MODELS.md`, `docs/FORECASTING.md`, and read-only inspection of the deployed site at `https://www.httpsinventorymanagement.cv/`.
> **Constraint:** no environment variables, passwords, keys, or secrets are reproduced in this report.

---

## Executive Summary

ForecastIQ is a **mature, working MVP**, not a prototype: 21 frontend route files, 55 REST endpoints, 9 Mongoose collections, a real per-user data-isolation model, a functioning forecasting/backtesting engine, Stripe and Resend integrations, and an existing admin panel with user/campaign/audit management. The working tree was clean and the current branch is `main`.

The upgrade is therefore **additive, not a rewrite**. The core findings that shape the plan:

| Finding | Consequence for the upgrade |
| :--- | :--- |
| The public site has 8 pages (`/`, `/about`, `/pricing`, `/blog`, `/contact`, `/privacy`, `/terms` plus auth link pages). `/products` is a **protected application page**, not a public services page. | `/careers`, `/clients`, `/testimonials`, and a dedicated `/faq` are genuinely missing (verified as 404 on live deployment); `/services`, `/privacy`, `/terms`, `/blog`, `/contact` need dynamic content. |
| **No CMS-like model or endpoint exists.** There is no Content/Page/Post/Media collection, no slug handling, no draft/publish state, no preview. | A new CMS layer is required; it must follow existing conventions (`common.js`, `createdBy`, Zod, `AuditLog`) rather than invent a parallel system. |
| **No general file upload or static file serving exists.** Multer is used only for two CSV endpoints (memory storage, 5 MB, CSV-only allowlist). `public/` contains only two SVGs. | A media library needs a deliberately designed upload/storage decision; reusing the CSV multer config unchanged would be unsafe. |
| Content is hardcoded in React components (landing numbers, blog posts, pricing, privacy/terms, footer). | CMS-driven rendering must replace static arrays while preserving existing URLs and anchor links (`#problem`, `#how-it-works`, `#features`, `#workspace`, `#faq`). |
| Admin has real backend protection (`authorize('admin')`, fail-closed audit) but the UI contains **fabricated metrics** (e.g. "94.2% accuracy", "Tests 168/168") and a view-only role column. | Extend the existing admin shell with CMS navigation; remove or replace fake telemetry with real data. |
| Live deployment and repository/README disagree (Scale `$99` on site vs `$79` in `config/plans.js`/README; "payments not connected yet" notice despite Stripe code; "95 tests" on About vs README's "133"). | Establish a single source of truth before exposing pricing/legal content through the CMS. |
| Backend has verified defects/gaps: `scripts/createAdmin.js:22` calls `connectDB()` without the required URI; rate limiting is bypassed by root-mounted route duplicates (`app.js:71`); `emailVerified` (frontend) vs `isEmailVerified` (`settings/page.js:335`) naming mismatch. | Fix these in the hardening phase; do not build CMS on top of them. |

**Recommendation:** proceed with an incremental, test-gated, additive upgrade. Preserve every existing route, endpoint, model, and behaviour. Do not introduce duplicate models, a new framework, or a second admin authentication system.

---

## 1. Existing Project Architecture

### 1.1 Repository layout

```
project01/
├── backend/                # Express 5 REST API (CommonJS, Node >=20)
│   ├── scripts/            # seed, backtest, createAdmin, claimLegacyData, checkStockouts
│   ├── services/forecast/  # legacy 4-line proxy to src/services/forecast
│   ├── src/{config,controllers,errors,middleware,models,routes,services,utils}
│   └── tests/              # Jest + Supertest + mongodb-memory-server
├── frontend/               # Next.js 16 App Router (Turbopack, Tailwind 4)
│   ├── e2e/                # Playwright specs
│   ├── public/             # icon.svg, logo.svg only
│   └── src/{app,components,context,lib}
├── docs/                   # API, DATA_MODELS, FORECASTING
├── sample-data/            # 4 CSV templates
├── .github/workflows/ci.yml
├── docker-compose.yml
└── docker-compose.production.yml
```

Approximate source size: frontend `src` ~10,000 LOC; backend `src` ~7,000 LOC; backend tests ~3,750 LOC; Playwright specs ~826 LOC.

### 1.2 Technology stack (as installed, not assumed)

| Layer | Version / package | Notes |
| :--- | :--- | :--- |
| Frontend | `next@16.4.5`, `react@19.3.0`, `react-dom@19.3.0` | App Router; `cacheComponents: true`, `partialPrefetching: true`, Turbopack CSS via `@tailwindcss/turbopack` (`frontend/next.config.mjs:4-13`). |
| Styling | `tailwindcss@4`, no `tailwind.config.*` | Tokens live in `frontend/src/app/globals.css`; Geist fonts in `layout.js`. |
| Charts | `recharts@^3.10.1` | Used in `ForecastChart.js`, `ActualComparisonChart.js`. |
| Backend | `express@^5.3.0`, `mongoose@^9.11.4`, `zod@^4.6.7` | CommonJS; `createApp()` factory for Supertest. |
| Auth | `jsonwebtoken@^9.0.3`, `bcryptjs@^3.0.3` | JWT in `localStorage` (`ifc_auth_token`); `authVersion` token revocation. |
| Security | `helmet@^8.3.0`, `express-rate-limit@^8.7.3` | Three limiter profiles; CORS allowlist; `trust proxy 1`. |
| Files | `multer@^2.5.0`, `csv-parse@^7.0.3` | CSV only; memory storage; 5 MB cap. |
| Payments / Email | `stripe@^23.1.0`, Resend via `fetch` | Simulated fallbacks in development. |
| Tests | Jest 29.7, Supertest 7.3, mongodb-memory-server 11.3, Playwright 1.65 | CI on Node 22. |
| Hosting | Vercel (stated), Docker Compose dev/production files | API port 5001 (avoids macOS AirPlay 5000); frontend 3000. |

> `frontend/AGENTS.md` warns that Next.js 16 has breaking changes and mandates reading `node_modules/next/dist/docs/` **before writing code**. Phase 02 must comply; this analysis wrote no code.

### 1.3 Frontend architecture

- **Global shell** (`frontend/src/app/layout.js:34-40`): `AuthProvider → Navbar → main → Footer → AuthModal → CursorFollower`.
- **21 route files** across public, protected, and admin surfaces. All data-heavy pages are client components; presentational pages (`about`, `privacy`, `terms`, `PageHero`, `Footer`) can be server components.
- **No Next.js `route.js`, no `middleware.*`, no `loading.js`, `error.js`, `not-found.js`, no dynamic `[param]` routes, no nested layouts except `admin/layout.js`.**
- **Single data layer** (`frontend/src/lib/api.js:47-88`): `apiFetch` injects JSON header and bearer token, throws `body.error.message`, and on 401 clears the token and fires a global handler. No SWR/React Query/axios; each page uses local `useState` + `useEffect` with an `ignore` flag.
- **Guards:** `AuthGuard` (login + email-verified gate), `AdminGuard` (redirects to `/admin/login` or `/dashboard`), `VerifyEmailGate`, `AuthModal`.
- **Design system is implicit:** repeated Tailwind utilities (`indigo-600` primary, `emerald` success, `slate/zinc` neutrals, `rounded-xl/2xl/3xl`), inline SVG icons, Geist Sans/Mono, dark mode via `agy_theme` localStorage key, reduced-motion support for landing animations.
- **Reusable components:** `Card`, `Table` (with `overflow-x-auto`), `RiskBadge`, `ForecastChart`, `ActualComparisonChart`, `PageHero`, `Logo`, `OnboardingChecklist`, `UsageMeter`, `SupplierRestockSheetModal`.
- **Responsive:** Tailwind `sm/md/lg/xl`, `px-4 sm:px-6 lg:px-8`, stack-to-row patterns, `lg:flex` nav with `lg:hidden` mobile menu, `md:grid-cols-5` footer, verified across 5 viewports by Playwright.

### 1.4 Backend architecture

`createApp()` (`backend/src/app.js:16-84`) orders middleware as: `trust proxy` → CORS settings → Helmet → CORS → **raw body parser on `/api/billing/webhook`** → `express.json({limit:'1mb'})` → `GET /` welcome → `/api` rate limiter → `/api` routes → root-level duplicate routes → 404 → error handler.

- `backend/src/routes/index.js:19-29` mounts 11 routers: health, auth, products, stock, import, sales, forecast, actuals, demo, billing, admin. **Every endpoint is also exposed without `/api`** via `app.use('/', routes)` (`app.js:71`).
- Controllers are mostly thin wrappers over services; business logic lives in `backend/src/services/` (forecast, comparison, backtest, admin, billing, import, product, saleEvent, scheduled checks, demo seed).
- `backend/src/utils/ownership.js` and service-level `createdBy` filters enforce per-user isolation; `Forecast`/`Actual` are isolated indirectly through their parent `SaleEvent`.
- Error envelope is consistently `{ error: { message, details? } }`; `errorHandler.js` maps `ApiError`, `ZodError`, Mongoose `ValidationError`, duplicate key 11000, JWT errors, and malformed JSON.
- No request-logging middleware; only 500s and admin mutations are logged. `AuditLog` is fail-closed for admin mutations (`admin.service.js:20-67`).

### 1.5 Database architecture

Nine collections, all with `createdAt`/`updatedAt` and `id` serialization (`backend/src/models/common.js:66-77`):

`User`, `Product`, `SalesHistory`, `StockSnapshot`, `SaleEvent`, `ForecastRun`, `Forecast`, `Actual`, `AuditLog`.

- **Roles:** `User.role` enum `['admin','user']`, default `user` (`User.js:34-38`). Plans: `starter | growth | scale` (`config/plans.js`).
- **Ownership:** `createdBy → User` on `Product`, `SalesHistory`, `StockSnapshot`, `SaleEvent`, `ForecastRun`; SKUs unique **per owner** (`{createdBy:1, sku:1}` unique on `Product`).
- **Relationships:** `SaleEvent.products[]` holds SKU strings; `ForecastRun → SaleEvent`; `Forecast → ForecastRun + SaleEvent`; `Actual → SaleEvent + optional Forecast`; `AuditLog.adminId/targetId → User`.
- **No content/CMS collections exist.** No Page, Post, Article, Category, Media, Testimonial, FAQ, Enquiry, Application, Client, Banner, or Settings model.
- `AuditLog` has immutability pre-hooks: only `pending → succeeded/failed` updates allowed; all delete paths throw (`AuditLog.js:60-76`).

---

## 2. Current Frontend and Backend Functionality

### 2.1 Public website inventory (local code and live deployment)

| Route | Local file | Live | Current content source |
| :--- | :--- | :---: | :--- |
| `/` | `app/page.js` + `components/landing/Landing.js` | 200 | Hardcoded hero, problem/steps, static scenario explorer (`2,372 / 3,162 / 4,268`), workspace mock, `#faq` section. |
| `/about` | `app/about/page.js` | 200 | Static story, `VALUES`, `STACK` (claims "95 tests"). |
| `/pricing` | `app/pricing/page.js` | 200 | Hardcoded plans (`Free`, `$29`, `$99`), checkout call, "payments not connected yet" notice. |
| `/blog` | `app/blog/page.js` | 200 | 4 hardcoded posts with inline bodies; local "Read more" toggle; no post routes. |
| `/contact` | `app/contact/page.js` | 200 | `mailto:` form only — no server submission, no stored enquiry. |
| `/privacy` | `app/privacy/page.js` | 200 | Static `SECTIONS` array; no version/date. |
| `/terms` | `app/terms/page.js` | 200 | Static `SECTIONS` array; no version/date. |
| `/reset-password`, `/verify-email` | corresponding `app/*/page.js` | present | Token-driven link pages calling auth API. |
| `/products` | `app/products/page.js` | guarded | **Protected application page** (catalogue), not a public services page. |
| `/careers`, `/clients`, `/testimonials`, `/faq` | — | **404** | Not implemented. FAQ exists only as an in-page anchor on `/`. |

Navigation is three-mode (`Navbar.js:62-86`): admin links, authenticated app links, public links. Footer has four hardcoded columns (`Use case`, `Product`, `Company`, `Utility`), GitHub/contact icons, legal links; no newsletter or social set beyond GitHub.

### 2.2 Protected application features (all verified as working UI + API)

| Feature | Frontend | Backend |
| :--- | :--- | :--- |
| Registration/login, JWT session, 401 toast | `AuthContext.js`, `AuthModal.js` | `/auth/register`, `/auth/login`, `/auth/me` |
| Email verification & resend | `VerifyEmailGate.js`, `/verify-email` | `/auth/verify-email`, `/auth/resend-verification`; enforced via `authenticateVerified` on data routes |
| Password reset / change | `/reset-password`, `/settings` | `/auth/forgot-password`, `/auth/reset-password`, `/auth/change-password` |
| Inventory dashboard / forecasts | `/dashboard` | `/sales`, `/forecast/latest/:id`, `/forecast/run/:id`, `/forecast/alerts` |
| Product management, variants, categories | `/products` | `/products` CRUD, `/products/variants/matrix`, `/stock` |
| Flash-sale planning | `/sales` | `/sales` CRUD with `plannedSpend`/`actualSpend` separation |
| Demand forecasting (Low/Expected/High) | `ForecastChart.js`, `/dashboard` | `forecast/*` services, 60-day baseline, similar-sale uplift, optional spend adjustment (off by default) |
| Forecast vs actual tracking | `/actuals` | `/actuals/*`, `comparison.service.js` (MAE, WAPE, bias, within-range, warning accuracy) |
| CSV imports | `/import`, `/actuals` | `POST /import/csv`, `POST /actuals/import/:saleId` (multer + `csv-parse/sync`) |
| Stockout alerts | `Navbar.js` bell, admin global scan | `/forecast/alerts`, `/forecast/check-stockouts`, `scheduledStockoutChecker.service.js`, Resend alert emails |
| Purchase orders / restock sheets | `SupplierRestockSheetModal.js`, CSV + print | Derived client-side from `/products` + forecast data |
| Subscription & billing | `/pricing`, `/settings` | `/billing/create-checkout-session`, portal, webhook; Stripe with simulated dev fallback |
| Settings, multi-currency, demo seed | `/settings`, `OnboardingChecklist.js` | `/auth/profile`, `/auth/usage`, `/demo/seed`, `/demo/clear` |

### 2.3 Backend API inventory (55 endpoints + root welcome)

| Domain | Endpoints |
| :--- | :--- |
| Health (1) | `GET /health` |
| Auth (11) | `POST /auth/{register,login,forgot-password,reset-password,verify-email,resend-verification}`; `GET /auth/{me,usage,admin-check}`; `PUT /auth/profile`; `POST /auth/change-password` |
| Products (6) | `GET /products`, `GET /products/:id`, `POST /products`, `PUT /products/:id`, `DELETE /products/:id`, `POST /products/variants/matrix` |
| Stock (2) | `GET /stock`, `POST /stock` |
| Import (1) | `POST /import/csv` |
| Sales (5) | `GET /sales`, `GET /sales/:id`, `POST /sales`, `PUT /sales/:id`, `DELETE /sales/:id` |
| Forecast (6) | `POST /forecast/run/:saleId`, `GET /forecast/latest/:saleId`, `GET /forecast/run/:id`, `GET /forecast/runs/:saleId`, `GET /forecast/alerts`, `POST /forecast/check-stockouts` |
| Actuals (6) | `GET /actuals/comparison/:saleId`, `GET /actuals/:saleId`, `POST /actuals/:saleId`, `POST /actuals/import/:saleId`, `DELETE /actuals/:saleId/:sku`, `DELETE /actuals/:saleId` |
| Demo (2) | `POST /demo/seed`, `POST /demo/clear` |
| Billing (3) | `POST /billing/create-checkout-session`, `POST /billing/create-portal-session`, `POST /billing/webhook` |
| Admin (11) | `GET /admin/{users,users/:id,campaigns,stats,audit-logs}`; `PATCH /admin/users/:id/{role,plan,activation}`; `POST /admin/users/:id/{verify-email,reset-password}`; `DELETE /admin/users/:id` |

Email: `services/mailer.js` sends verification, password-reset and stockout-alert text emails through Resend; without a key it logs to console (suppressed in tests). Payments: `config/plans.js` defines starter/growth/scale (scale `$79`), `billing.service.js` uses inline `price_data` and handles `checkout.session.completed` and `customer.subscription.deleted` only.

---

## 3. Existing Admin Panel Capabilities

### 3.1 Frontend admin surface

| Route | Capability |
| :--- | :--- |
| `/admin/login` | Dedicated sign-in; rejects non-admin with explicit message; notes accounts are provisioned externally. |
| `/admin` | Overview: parallel fetch of stats/health/audit/campaigns, plan distribution, global stockout scan, **hardcoded metrics** (accuracy 94.2%, MAPE 5.8%, throughput 142/day, tests 168/168). |
| `/admin/users` | Paginated user list with search/status filters, detail modal, plan change, activation toggle, manual email verification, password-reset trigger. **Role column is view-only by design** (E2E asserts no admin-role option). |
| `/admin/campaigns` | Read-only platform-wide campaign list with filters and pagination. |
| `/admin/logs` | Audit-log list, action filter, CSV export. |

`AdminGuard` is applied by `admin/layout.js` to every admin route. There is **no content/CMS UI**, no campaign edit UI, and no role-change UI.

### 3.2 Backend admin surface

All `/api/admin/*` routes are wrapped in `adminRateLimiter + authenticate + authorize('admin')` (`admin.routes.js:17`). `admin.service.js` implements fail-closed auditing: a `pending` `AuditLog` is written before each mutation, then finalised to `succeeded`/`failed`; if finalisation fails, the durable `pending` record remains. Self-protection rules prevent an admin from changing their own role, plan, activation, or deleting themselves.

**Provisioning:** startup bootstrap (`bootstrap.service.js`) reads `ADMIN_*` env vars and creates one verified admin with `plan:'scale'`; it refuses to overwrite an existing account. The CLI alternative `scripts/createAdmin.js` currently calls `connectDB()` without the required URI (`db.js:19-22`), so it fails before creating anything — a defect to fix, not to work around.

---

## 4. Gap Analysis

Classification key: **Already implemented** · **Partially implemented** · **Not implemented** · **Requires improvement**.

| Requirement | Existing Status | Missing Functionality | Recommended Implementation |
| :--- | :--- | :--- | :--- |
| 1. Home | Partially implemented | Dynamic hero/banners/sections; CMS-controlled CTAs, stats, FAQ; real content instead of hardcoded numbers | New `SiteSettings` singleton + `HomeSection` ordered items; public `GET /site/home`; reuse existing landing anchors and inline SVG art |
| 2. About Us | Partially implemented | CMS-managed story/values/stack; no versioning or media | `AboutContent` singleton or `ContentSection` items; public `GET /about`; keep `PageHero` |
| 3. Services / Products | Partially implemented | `/products` is the protected app catalogue, not a public marketing page; no service catalogue | New public `/services` (and optional `/products` marketing route) backed by `Service` model; keep app `/products` untouched |
| 4. Blog / Insights | Partially implemented | 4 hardcoded posts, no slugs, categories, detail pages, dates, authors, SEO, or CMS | `Article` + `ArticleCategory`; `/blog`, `/blog/[slug]`; CMS list/create/edit/publish; tag-based revalidation |
| 5. Careers | Not implemented | No careers page, openings, or application intake | `/careers`, `/careers/[slug]`; `JobOpening`, `JobApplication`; validated public apply form with rate limit + audit |
| 6. Contact Us | Partially implemented | `mailto:` only; no stored enquiries, status workflow, or spam controls | `ContactEnquiry` model; `POST /contact/enquiries`; admin inbox with status `new/read/replied/archived`; rate limit + honeypot |
| 7. Our Clients / Partners | Not implemented | No page, logos, or partnership data | `ClientPartner` model with logo media ref, tier, sort order; `/clients` public page |
| 8. Testimonials / Reviews | Not implemented | No page or review data; **no real testimonials may be invented** | `Testimonial` model; `/testimonials`; admin moderation status; ship with **empty state**, no fabricated quotes |
| 9. FAQs | Partially implemented | Only an in-page `#faq` anchor on `/`; no dedicated page or CMS | `/faq` page + `FaqGroup`/`Faq` models; FAQPage JSON-LD; preserve `#faq` anchor from footer |
| 10. Privacy Policy & Terms | Partially implemented | Static arrays, no last-updated date, version history, or preview | `LegalDocument` model keyed `privacy`/`terms` with version, `publishedAt`, preview; public `GET /legal/:type` |
| 10a. Admin CMS core | Not implemented | No content models, endpoints, draft/publish, preview, or media | Add CMS under existing admin shell; no new auth system; extend `AuditLog` actions |
| 10b. Images / video / media | Partially implemented | Multer CSV-only; no storage, no static serving, no metadata | New `MediaAsset` model + dedicated secure upload pipeline (decide storage target in Phase 01 approval) |
| 10c. Public navigation & footer | Requires improvement | All links hardcoded; no careers/clients/testimonials/FAQ links | CMS-aware but fallback-safe nav/footer config; preserve existing anchors and 301-safe URLs |
| 10d. SEO & structured data | Requires improvement | No sitemap/robots, no OG tags, no Article/FAQ/Organization JSON-LD, no canonical | Add metadata per CMS entity; `sitemap.xml`, `robots.txt`, JSON-LD using existing Next.js metadata API |
| 10e. RBAC granularity | Partially implemented | Only `admin`/`user`; no editor role or per-resource permissions | Keep two roles initially; add optional `editor` role only if requirement confirmed; matrix in §8 |
| 10f. Rate limiting | Requires improvement | Root-mounted duplicates bypass limiter (`app.js:71`); no limiter on public form endpoints | Move limiter ahead of both mounts; add `formRateLimiter` and CMS write limits |
| 10g. Audit logging | Partially implemented | Covers admin user mutations only; no content-change audit | Reuse `AuditLog` with new action names and before/after snapshots; fail-closed |
| 10h. Request validation | Partially implemented | Zod only on `body`; no query/param/billing/forecast config validation | Extend `validate(schema, source)` usage to `query`/`params` for CMS and public forms |
| 10i. Testing | Partially implemented | No tests for CMS or 10 public pages; no frontend unit tests; hardcoded admin metrics untested | Extend existing Jest/Supertest and Playwright suites (§10) |
| 10j. Loading/empty/error states | Partially implemented | Inline spinners and local errors; no `loading.js`/`error.js`/`not-found.js`; no media/content empty states | Add route-level states and reusable `EmptyState`/`ErrorState`/`Skeleton` components |
| 10k. Data consistency | Requires improvement | README `$79` vs site `$99`; "payments not connected" vs Stripe code; test-count claims of "95"/"133"/"168" vs actual 167; non-existent `/api/billing/config` in README; protected endpoints labelled "Public"; `emailVerified` vs `isEmailVerified` | Reconcile source of truth before CMS; pricing must stay synced with `config/plans.js`/Stripe; update README/API/DATA_MODELS docs |

---

## 5. Proposed Admin CMS Architecture

### 5.1 Design principles

1. **Additive only.** Keep every existing route, endpoint, model, and feature. CMS is a new domain under `/api/admin/cms/*` and `/admin/content/*`.
2. **No duplicate models.** Reuse `User` (roles), `AuditLog` (audit), `common.js` helpers (`skuField`-style validators, `toUtcDay`, `cleanJSON`, `baseSchemaOptions`), Zod middleware, multer pattern, and existing UI primitives.
3. **One publishing contract across all content types:** `status: 'draft' | 'published' | 'archived'`, `publishedAt`, `updatedBy`, optional `scheduledFor`, `slug` where addressable, `sortOrder` where ordered.
4. **Public reads never expose drafts.** Public endpoints filter `status: 'published'` (and `publishedAt <= now`); admin endpoints require `authenticate + authorize('admin')`.
5. **Preview without leaking.** Signed, short-lived preview token issued by an admin endpoint; preview routes are admin-gated or token-gated and never indexed (`robots: noindex`).
6. **SSR/ISR friendly.** Public pages consume CMS REST endpoints; Next.js `cacheComponents`/`partialPrefetching` already enabled. Use tag-based revalidation triggered by publish/unpublish admin actions. No new data-fetching library.
7. **Empty by default.** No seeded clients, testimonials, achievements, or company claims. New content types render intentional empty states until an administrator publishes real content.

### 5.2 CMS domains and admin screens

| CMS area | Admin screen (proposed) | Editable content |
| :--- | :--- | :--- |
| Site settings | `/admin/content/settings` | Site name/tagline, hero copy, CTA labels, contact email, social/GitHub URLs, footer columns |
| Homepage | `/admin/content/home` | Banners, feature/step blocks, stat blocks, FAQ teaser, ordering, media |
| About | `/admin/content/about` | Story, values, tech stack, team/media (no invented facts) |
| Services | `/admin/content/services` | Service name, slug, summary, details, icon/media, order, status |
| Blog | `/admin/content/articles`, `/admin/content/categories` | Article title, slug, excerpt, body (markdown or limited HTML), category, cover media, SEO fields, author label, status |
| Careers | `/admin/content/jobs`, `/admin/content/applications` | Openings (title, slug, location, type, description, status) and incoming applications with status workflow |
| Contact enquiries | `/admin/content/enquiries` | Inbound messages, status, reply notes, export |
| Clients / Partners | `/admin/content/clients` | Name, logo media, tier/category, URL, order, status |
| Testimonials | `/admin/content/testimonials` | Quote, attribution, role/company (only if supplied by admin), media, moderation status |
| FAQs | `/admin/content/faqs` | Groups + questions/answers, order, status |
| Legal | `/admin/content/legal` | Privacy and Terms documents with version, effective date, preview, publish |
| Media library | `/admin/content/media` | Upload, browse, search, replace, delete, alt text, usage count |

### 5.3 Content editing UX

- **List views:** status filter, search, sortable columns, bulk publish/unpublish/delete, pagination (reuse `Table` + admin pagination patterns).
- **Editor views:** title/slug (slug auto-generated, editable), status badge, last saved info, body editor, SEO panel, media picker, preview button, Save Draft / Publish / Unpublish actions.
- **Preview:** admin-only preview route per content type using the same public renderer with a signed token; shows draft content with a visible "Preview" banner.
- **Safety:** confirm modals for delete/unpublish, soft-delete where appropriate, revision history (optional model — see §6.12), audit every transition.

---

## 6. Proposed Database Models

All new schemas must use `baseSchemaOptions` from `backend/src/models/common.js`, expose `id` via `cleanJSON`, and be registered in `backend/src/models/index.js` so `connectDB()` picks them up. CMS records are **global platform content**, not per-user tenant data; do not add `createdBy` ownership filters to public reads, but do record `createdBy`/`updatedBy` for audit.

| # | Model / collection | Key fields | Indexes / constraints | Notes |
| :--- | :--- | :--- | :--- | :--- |
| 6.1 | `SiteSettings` (`sitesettings`) | `key` (singleton e.g. `default`), `siteName`, `tagline`, `description`, `contactEmail`, `repoUrl`, `socials` (Mixed), `footerColumns` ([Mixed]), `hero` (Mixed), `status` | Unique `key` | One document; replaces `lib/site.js` and footer arrays. Keep `status` access via public read. |
| 6.2 | `HomeSection` (`homesections`) | `type` enum `banner|feature|step|stat|cta|logoStrip`, `key`, `title`, `body`, `media` (ObjectId → MediaAsset), `items` ([Mixed]), `sortOrder`, `status`, `publishedAt`, `createdBy`, `updatedBy` | `{type:1,status:1,sortOrder:1}`, unique `{key:1}` | Ordered public homepage blocks; preserves anchor IDs via `key`. |
| 6.3 | `AboutContent` (`aboutcontents`) | `key`, `heading`, `story` (Mixed/blocks), `values` ([Mixed]), `stack` ([String]), `media`, `status`, `publishedAt`, `createdBy`, `updatedBy` | Unique `key`, `{status:1}` | Singleton or small ordered set; do not hardcode test counts. |
| 6.4 | `Service` (`services`) | `name`, `slug`, `summary`, `body`, `icon` (String or media key), `media`, `sortOrder`, `status`, `publishedAt`, SEO subdocument | Unique `slug`, `{status:1,sortOrder:1}` | Powers public `/services`; distinct from tenant `Product`. |
| 6.5 | `ArticleCategory` (`articlecategories`) | `name`, `slug`, `description`, `sortOrder`, `status` | Unique `slug` | Blog taxonomy. |
| 6.6 | `Article` (`articles`) | `title`, `slug`, `excerpt`, `body`, `format` enum `markdown|html`, `category` → ArticleCategory, `coverMedia` → MediaAsset, `authorLabel`, `seo`, `status`, `publishedAt`, `scheduledFor`, `createdBy`, `updatedBy` | Unique `slug`, `{status:1,publishedAt:-1}`, `{category:1,status:1}` | No dates/authors invented by the system; admin supplies them. |
| 6.7 | `JobOpening` (`jobopenings`) | `title`, `slug`, `team`, `location`, `employmentType`, `description`, `requirements` ([String]), `applicationEmail` or `formMode`, `status`, `publishedAt`, `closesAt` | Unique `slug`, `{status:1,publishedAt:-1}` | No openings seeded. |
| 6.8 | `JobApplication` (`jobapplications`) | `job` → JobOpening, `name`, `email`, `phone?`, `portfolio?`, `message`, `resumeMedia?`, `status` enum `new|reviewing|rejected|hired`, `ipAddress?`, `userAgent?` | `{job:1,status:1}`, `{createdAt:-1}` | PII: restrict admin access, define retention, rate-limit submission. |
| 6.9 | `ContactEnquiry` (`contactenquiries`) | `name`, `email`, `subject?`, `message`, `status` enum `new|read|replied|archived`, `replyNotes`, `ipAddress?`, `userAgent?` | `{status:1,createdAt:-1}` | Replaces `mailto:`; spam controls; no auto-reply claims. |
| 6.10 | `ClientPartner` (`clientpartners`) | `name`, `slug?`, `logo` → MediaAsset, `url?`, `tier?`, `sortOrder`, `status` | `{status:1,sortOrder:1}` | Empty by default; do not invent clients. |
| 6.11 | `Testimonial` (`testimonials`) | `quote`, `authorName`, `authorRole?`, `authorCompany?`, `avatar` → MediaAsset, `rating?`, `source?`, `status` enum `draft|published|archived|rejected`, `sortOrder` | `{status:1,sortOrder:1}` | Moderation required; no fabricated reviews. |
| 6.12 | `FaqGroup` + `Faq` (`faqgroups`, `faqs`) | Group: `name`, `slug`, `sortOrder`, `status`. Faq: `group` → FaqGroup, `question`, `answer`, `sortOrder`, `status` | Unique group slug; `{group:1,status:1,sortOrder:1}` | Two small collections keep grouping explicit; alternative is a single `Faq` with `groupKey` if fewer collections is preferred. |
| 6.13 | `LegalDocument` (`legaldocuments`) | `type` enum `privacy|terms`, `version` (Number/String), `title`, `body`, `effectiveAt`, `summary?`, `status`, `publishedAt`, `createdBy`, `updatedBy` | Unique `{type:1,version:1}`, `{type:1,status:1}` | Keep historical versions; public read resolves published + effective. |
| 6.14 | `MediaAsset` (`mediaassets`) | `filename`, `originalName`, `mimeType`, `size`, `width?`, `height?`, `storagePath`/`url`, `alt`, `folder?`, `uploadedBy`, `usageCount?` | `{mimeType:1}`, `{createdAt:-1}`, unique `filename` | One media collection shared by all content types; no per-content media duplication. |
| 6.15 | `ContentRevision` (`contentrevisions`) — **optional** | `collectionName`, `documentId`, `snapshot` (Mixed), `editorId`, `note`, `createdAt` | `{collectionName:1,documentId:1,createdAt:-1}` | Add only if version history is required; otherwise rely on `AuditLog` snapshots. |

**Explicitly not proposed:** any second User/Admin model, any duplicate of `Product`/`SaleEvent`/`Forecast`, any separate "blog comments" collection, any new role collection unless granular RBAC is approved. `AuditLog` is **extended by action values**, not duplicated.

**Open decision (must be settled before implementation):** media storage target. Options within the existing stack: (a) backend-served private uploads directory with signed access and strict allowlists, (b) an external object store configured via environment variables. The current stack has no static serving and `public/` holds only SVGs; the choice affects deployment on Vercel (ephemeral filesystem).

---

## 7. Proposed API Endpoints

### 7.1 Public read endpoints (no auth, published content only, rate-limited)

| Method | Endpoint | Purpose |
| :--- | :--- | :--- |
| GET | `/api/site/settings` | Brand, nav/footer config, contact identity, socials |
| GET | `/api/site/home` | Published homepage sections in `sortOrder` |
| GET | `/api/about` | Published About content |
| GET | `/api/services`, `/api/services/:slug` | Service list / detail |
| GET | `/api/blog/categories`, `/api/blog/posts`, `/api/blog/posts/:slug` | Blog taxonomy and articles |
| GET | `/api/careers`, `/api/careers/:slug` | Openings and detail |
| POST | `/api/careers/:slug/applications` | Submit application (rate-limited, Zod, spam controls) |
| POST | `/api/contact/enquiries` | Submit contact enquiry (rate-limited, Zod, spam controls) |
| GET | `/api/clients` | Published clients/partners |
| GET | `/api/testimonials` | Published, moderated testimonials |
| GET | `/api/faqs` | Published FAQ groups + items |
| GET | `/api/legal/:type` | Published Privacy/Terms document (`type` enum validated) |

### 7.2 Admin CMS endpoints

All under `/api/admin/cms/*` with `adminRateLimiter + authenticate + authorize('admin')`, Zod validation for body/query/params, `AuditLog` writes, and `updatedBy` stamping.

| Pattern | Endpoints | Notes |
| :--- | :--- | :--- |
| Generic CRUD per resource | `GET /cms/:resource`, `GET /cms/:resource/:id`, `POST /cms/:resource`, `PUT /cms/:resource/:id`, `DELETE /cms/:resource/:id` | `:resource` validated against an allowlist (`home-sections`, `about`, `services`, `articles`, `categories`, `jobs`, `clients`, `testimonials`, `faqs`, `legal`); no arbitrary collection access |
| Publishing | `POST /cms/:resource/:id/publish`, `POST /cms/:resource/:id/unpublish`, `POST /cms/:resource/:id/schedule` | Sets `status`/`publishedAt`; triggers revalidation |
| Preview | `POST /cms/:resource/:id/preview-token` | Signed short-lived token; admin-only renderer |
| Settings | `GET /cms/settings`, `PUT /cms/settings` | Singleton upsert |
| Media | `GET /cms/media`, `POST /cms/media`, `DELETE /cms/media/:id`, `PATCH /cms/media/:id` | Dedicated upload middleware; alt text; usage checks before delete |
| Enquiries / applications | `GET /cms/enquiries`, `PATCH /cms/enquiries/:id`, `GET /cms/applications`, `PATCH /cms/applications/:id`, `DELETE ...` | Status workflow and export; PII controls |
| Revalidation | `POST /cms/revalidate` | Cache tag invalidation after publish/unpublish (no new dependency) |

**Conventions to keep:** error envelope `{error:{message,details}}`, 400/401/403/404/409/429/500 codes, `ApiError` factories, `validate(schema, source)` for query/params, fail-closed audit via `runAuditedMutation`.

---

## 8. Admin Roles and Permissions

### 8.1 Current state

`User.role` is `admin | user`. Admin is all-powerful within `/api/admin/*`; self-protection rules exist. Public registration can only create `user`. This is sufficient to launch the CMS without a new role model.

### 8.2 Recommended role model

| Role | Who | Scope |
| :--- | :--- | :--- |
| **Administrator** (existing `admin`) | Platform owner | Full CMS, media, user management, billing, audit, settings |
| **Editor** (optional, only if approved) | Content team | CMS content + media + preview; **no** user management, billing, audit, or site settings |
| **User** (existing `user`) | Sign-ups | Own tenant app data only; no CMS or admin access |

If the Editor role is not required now, keep two roles and document that every CMS administrator has full platform privileges. Adding a role changes the `role` enum and JWT payload semantics — schedule it deliberately, not as an afterthought.

### 8.3 Permission matrix

| Action | Administrator | Editor (optional) | User | Public |
| :--- | :---: | :---: | :---: | :---: |
| View published content | Yes | Yes | Yes | Yes |
| Create/read/update/delete CMS content | Yes | Yes | No | No |
| Publish / unpublish / schedule | Yes | Yes* | No | No |
| Preview drafts | Yes | Yes* | No | No (signed token only) |
| Upload/delete media | Yes | Yes* | No | No |
| Manage users / roles / plans | Yes | No | No | No |
| View audit logs | Yes | No* | No | No |
| Manage billing / settings | Yes | No | No | No |
| Submit contact / applications | — | — | Yes | Yes (rate-limited) |
| Read own tenant app data | Yes | Yes | Yes | No |

\* Grant or withhold per approved Editor definition. Every mutation is audited; admins cannot modify their own role/plan/activation (existing rule).

---

## 9. UI/UX Improvement Recommendations

### 9.1 Design direction

Keep the established ForecastIQ identity: `indigo-600` primary, `emerald` success, slate/zinc neutrals with dark mode, Geist Sans/Mono, rounded cards, inline SVG illustration style, and the existing custom logo mark. Move from "static marketing page" to "premium SaaS": strong hierarchy, generous whitespace, clear CTA bands, consistent 8pt spacing rhythm, restrained motion, and real data only.

### 9.2 Public navigation

Preserve current URLs. Add a `lg:` desktop nav and mobile drawer with:

- **Product:** Features (`/#features`), How it works (`/#how-it-works`), Pricing (`/pricing`), Dashboard
- **Company:** About (`/about`), Careers (`/careers`), Clients (`/clients`), Testimonials (`/testimonials`), Blog (`/blog`)
- **Resources:** FAQ (`/faq`), Contact (`/contact`)
- **Utility:** theme toggle, Sign In, Get Started; admin path keeps dedicated "Admin Sign In"

### 9.3 Footer

Five columns: brand/tagline, Product, Company, Resources, Legal — plus GitHub/contact icons and an optional newsletter (only if approved, with double opt-in). Keep `/#faq` working; add `/faq`, `/careers`, `/clients`, `/testimonials`. Footer links should come from `SiteSettings` with hardcoded fallbacks so the site never breaks if CMS is unavailable.

### 9.4 Reusable components to introduce

`ContentSection`, `HeroBanner`, `Breadcrumb`, `ArticleCard`, `ServiceCard`, `TestimonialCard`, `ClientLogo`, `FaqAccordion`, `JobCard`, `LegalDocumentRenderer`, `CtaBand`, `EmptyState`, `ErrorState`, `Skeleton`, `StatusBadge`, `MediaPicker`, `SeoFields`.

### 9.5 Admin navigation

Extend the existing admin shell with a **Content** group above Users/Campaigns/Audit: Overview, Site Settings, Home, About, Services, Blog (Posts/Categories), Careers (Openings/Applications), Enquiries, Clients, Testimonials, FAQs, Legal, Media Library. Keep the current `Card`/`Table`/modal patterns and `max-w-7xl` container.

### 9.6 States, accessibility, SEO

- Every list: loading skeleton, empty state ("No published articles yet"), error state with retry, pagination.
- Every form: inline validation, dirty-state guard, save status, success/error toast.
- Accessibility: labelled controls, keyboard-reachable menus, `aria-*` on accordions/modals, focus-visible styles, AA contrast, honour `prefers-reduced-motion` (existing CSS already covers landing animations).
- SEO: per-page metadata from CMS (`title`, `description`, OG image), canonical URLs, `sitemap.xml`, `robots.txt`, JSON-LD for `Organization`, `Article`, `FAQPage`, `JobPosting`.
- **Remove fabricated admin metrics** or replace them with real values from `/admin/stats`, `/health`, and audit logs.

---

## 10. Security and Testing Strategy

### 10.1 Security implementation plan

| Area | Plan |
| :--- | :--- |
| RBAC | `authenticate + authorize('admin')` on **every** CMS route; frontend `AdminGuard` is UX only, never the security boundary. Validate `:resource` against an allowlist to prevent arbitrary collection access. |
| Admin authentication | Keep JWT + bcrypt. Fix `scripts/createAdmin.js` URI bug. Admin bootstrap only via env; no public admin registration (already true). Consider MFA and HttpOnly cookies as a separate, explicitly scoped hardening item — migrating away from `localStorage` affects all API clients. |
| Protected routes | Backend authorization first; frontend guards for navigation. Preview tokens signed with `JWT_SECRET`, short TTL, single content id, no draft data on public endpoints. |
| Validation | Zod schemas for all CMS bodies **and** `query`/`params`; slug format; string length caps; enum checks; HTML sanitisation allowlist or markdown-only rendering to prevent stored XSS; never render unsanitized admin HTML. |
| File uploads | Separate dedicated multer instance from CSV: strict MIME + extension allowlist, magic-byte verification, size cap, randomized stored names, no executable types, path traversal prevention, private storage, cache-controlled delivery, optional virus scanning, and deletion checks against usage. |
| Rate limiting | Apply `apiRateLimiter` to both `/api` and root-mounted routes; add strict limits for login, public forms (contact/applications), preview-token issuance, and CMS writes; honeypot fields on public forms. |
| Audit logging | Extend `AuditLog` actions (e.g. `CONTENT_CREATE/UPDATE/PUBLISH/UNPUBLISH/DELETE`, `MEDIA_UPLOAD/DELETE`, `ENQUIRY_STATUS_CHANGE`) with before/after snapshots, admin id/email, IP, user-agent; keep fail-closed pattern and immutability hooks. |
| Unauthorised modification | Published content writable only by admin/editor; draft/public separation enforced in service layer; CSRF protection if cookies are adopted; CORS allowlist and Helmet retained; no secrets in content or media; PII retention policy for enquiries/applications. |
| Existing gaps to fix | Root rate-limit bypass; `createAdmin.js` no-URI call; `emailVerified`/`isEmailVerified` mismatch; billing simulated upgrades must remain blocked in production (already enforced); password change/reset does not invalidate existing JWTs (`authVersion` unchanged) — decide whether to fix in hardening. |

### 10.2 Testing strategy

**Preserve:** Jest + Supertest + mongodb-memory-server (`backend/tests/`), Playwright + Chromium (`frontend/e2e/`, `playwright.config.js`), ESLint/Prettier, and CI (`.github/workflows/ci.yml`). Do not introduce a second test framework.

**Existing coverage (verified):** **18 backend Jest suites / 167 `it()` tests** using `tests/helpers/db.js` (MongoMemoryServer, `clearTestDB()` between tests) — auth (18), admin (26), isolation (4), plan (13), security (7), forecast API (7) + unit (9), actuals API (10) + comparison unit (5), billing (7), model DB (6) + validation (20), backtest (5), scheduled checks (5), health (2), demo (3), products (13), sales (7). Playwright has **4 specs / 31 runtime tests** (23 declarations; the responsiveness spec runs 2 tests across 5 viewports): smoke (5), authenticated journey (7), admin journey (9), responsiveness (10). CI runs backend tests, frontend lint/build, and Playwright on Node 22.
**Coverage caveats:** all authenticated/admin Playwright tests mock API responses via `page.route(...)` — they verify UI against fixtures, not live backend integration. Backend tests do not cover `GET /api/forecast/run/:id` or `GET /api/forecast/runs/:saleEventId`; `AuditLog` immutability hooks are only indirectly covered. There is no frontend unit-test script.

**New tests required:**

- **Unit:** CMS validators (slugs, enums, length limits), publishing state transitions, media allowlist/filename generation, preview-token signing/expiry, revalidation tag mapping.
- **API (Supertest):** full CRUD per resource; 401 without token; 403 for `user`; draft invisible on public endpoints; publish/unpublish visibility; preview token required; query/param validation errors; audit record created/finalised; upload rejection (wrong MIME, oversize, traversal names); contact/application rate limiting and status workflow.
- **Integration:** public pages render CMS content; footer/nav fallback when CMS unavailable; cached content refreshes after publish; no draft leakage.
- **Playwright:** all 10 public pages render and navigate at 375/390/768/1024/1440 with no horizontal overflow; FAQ accordion; blog list → detail; contact form submission confirmation; admin CMS create → save draft → preview → publish → verify public; media upload; enquiries/applications workflow; existing smoke/auth/admin/responsiveness specs extended, not replaced. Update `smoke.spec.js:20-25` to assert API-driven content rather than only an `<h1>`; include `/pricing`, `/verify-email`, `/reset-password`, `/admin/login` in the public-route loop. Add at least one unmocked integration journey against a test backend.
- **Accessibility/visual:** optional axe checks on public pages and editor forms; no snapshots of fabricated data.
- **CI:** add CMS test suites to existing jobs; keep build/lint gates; consider separating public smoke from admin journeys for faster feedback.

---

## 11. Implementation Phases (Execution Order)

| Phase | Scope | Exit criteria |
| :--- | :--- | :--- |
| **0 — Baseline & decisions** | Confirm deployment/repo parity, settle media storage, Editor role, rich-text format, pricing source of truth; capture current test results; freeze breaking changes | Written decisions; all existing tests green; no regressions |
| **1 — Backend CMS foundation** | Common schema helpers, 14–15 new models, validators, services, admin CMS routers, publishing/preview, AuditLog action extension, dedicated secure upload pipeline | Jest/Supertest coverage for CRUD + RBAC + publishing; zero changes to existing features |
| **2 — Public read APIs & caching** | Published-only public endpoints, cache tags, revalidation trigger, SEO metadata endpoints | API tests prove no draft leakage and correct published filtering |
| **3 — Admin CMS UI** | Content navigation, list/editor/preview screens, media library, enquiries/applications inbox, empty/loading/error states | Playwright admin CMS journey passes; role guard verified |
| **4 — Public website pages** | Refactor 10 pages to CMS-driven content; add `/careers`, `/services`, `/clients`, `/testimonials`, `/faq`; dynamic nav/footer; JSON-LD/sitemap | All 10 pages at 5 viewports; anchors and existing URLs preserved; no fabricated data |
| **5 — Forms & workflows** | Contact enquiries, job applications, status workflows, rate limits, spam controls, optional notification emails | API + E2E tests for submission, validation, spam rejection, admin status changes |
| **6 — Hardening & consistency fixes** | Fix rate-limit bypass, `createAdmin.js`, `emailVerified` naming, remove fake admin metrics, reconcile pricing copy, password-reset token invalidation decision | Security tests pass; no hardcoded fake data remains |
| **7 — QA, CI, deployment, docs** | Full regression, accessibility checks, CI updates, deployment config review, update README/API/DATA_MODELS docs | All suites green; docs match code; phased rollout approved |

Each phase is independently reviewable and reverts without touching tenant application data. **No production demo seeding at any phase.**

---

## 12. Potential Risks and Compatibility Concerns

1. **Live vs repository and docs drift.** Deployed pricing (`$99`, "payments not connected") disagrees with `config/plans.js` (`$79`) and README; About claims "95 tests", README claims 16 suites/133 tests and 11 Playwright tests, admin UI shows "168/168" — verified actuals are 18 suites/167 backend tests and 4 specs/31 Playwright tests. README documents `GET /api/billing/config`, which does not exist, and labels products/sales/forecast/actuals/stock endpoints "Public" although they require a verified JWT. `docs/API.md` omits 20+ live endpoints (actuals, billing, demo, most auth, admin campaigns/verify/reset/delete, variant matrix) and duplicates the sale DELETE line; `docs/DATA_MODELS.md` omits `AuditLog`, plan/currency/verification/supplier/variant fields and misstates index prefixes; `docs/FORECASTING.md` cites the stale `backend/services/forecast` path. `backend/.env.example` omits `STRIPE_*` and `ADMIN_*` variables the code reads. CMS must not amplify contradictory copy.
2. **Next.js 16 breaking changes.** `AGENTS.md` requires reading `node_modules/next/dist/docs/` before coding. `cacheComponents` and Turbopack CSS behaviour must be validated for any new dynamic routes/metadata. There are currently no `route.js`/`middleware`/dynamic `[slug]` routes in the app.
3. **Client-only auth.** JWT in `localStorage` means server rendering cannot see session state; public CMS pages must render identically for all visitors, and admin-only UI must hydrate safely without flashes.
4. **Media storage on Vercel.** Local filesystem writes are ephemeral. Decide storage target before Phase 1; do not assume an S3/Cloudinary account exists.
5. **Rich-text XSS.** Any HTML body from CMS is an attack vector; prefer markdown with a strict renderer or server-side sanitisation.
6. **Tenant isolation must not leak.** CMS content is global; tenant app data (`Product`, `SaleEvent`, `Forecast`, `Actual`) stays owner-scoped. Never reuse a CMS query helper for tenant collections.
7. **Role expansion.** Adding `editor` changes enum/JWT semantics; plan migration and token invalidation. Existing `authVersion` is not bumped on password change/reset — decide whether to fix.
8. **AuditLog immutability.** New actions must use the existing fail-closed `runAuditedMutation` path; direct writes may violate pre-hooks or bypass audit guarantees.
9. **Duplicate-feature risk.** Do not add a second product catalogue, second admin login, second media model, or second roles collection.
10. **Preserve anchors and URLs.** Footer/homepage links target `/#problem`, `/#how-it-works`, `/#features`, `/#workspace`, `/#faq`; changing them breaks existing E2E tests and bookmarks. Keep `/products` as the protected app route.
11. **Billing coupling.** CMS-editable pricing would desync from `config/plans.js` and Stripe `price_data`; keep plan limits/prices in code/config unless an explicit sync design is approved.
12. **PII & retention.** Contact enquiries and job applications store personal data; define retention, export, and deletion rules before enabling public forms.
13. **No invented social proof.** Clients/testimonials/achievements must remain empty until real data is supplied; moderation and empty states are mandatory.
14. **Test infrastructure limits.** mongodb-memory-server downloads binaries; CI time will grow with CMS suites. Keep tests deterministic and avoid production DB access.
15. **Known defects to carry into hardening:** `createAdmin.js:22` missing URI; root-mounted rate-limit bypass (`app.js:71`); `settings/page.js:335` `isEmailVerified` mismatch; duplicated multer config; fabricated admin metrics; hardcoded demo defaults in `/sales`; `forecastRun.service.js:127` returns a `riskReason` field that is absent from the `Forecast` schema, so it is dropped on persistence — decide whether to add it consciously rather than silently.
16. **Accuracy presentation caveat.** `Actual.forecast` is nullable and comparison logic associates the latest forecast run at import time rather than necessarily the run that produced a previously displayed forecast (`Actual.js:19`, `comparison.service.js`). Marketing copy claiming MAPE/accuracy precision must be backed by a defined measurement method before CMS exposes it.
17. **No legal/privacy review.** Privacy and Terms are currently plain-language static text with no versioning; a CMS must not publish legal changes without an explicit approval/effective-date workflow.

---

## Appendix A — Clarifications Required Before Phase 02

The following are deliberately **not assumed**:

1. Should media be stored locally behind the API, or in an external object store? Which credentials are available?
2. Is an `editor` role required, or is `admin`-only CMS acceptable for launch?
3. Blog body format: markdown, limited HTML, or block-based JSON?
4. Should pricing/plan content be CMS-managed, or remain in `config/plans.js` with only marketing copy in CMS?
5. Should job applications accept file attachments (CVs)? If so, where stored?
6. Is a newsletter signup required? If so, which provider?
7. What is the authoritative contact email (`lib/site.js` uses `hello@forecastiq.app`, marked "change to your own inbox")?
8. Should draft preview use signed tokens on the public site, a separate staging route, or admin-only preview?
9. Are legal documents to be versioned with effective dates and approval workflow?
10. What retention period applies to enquiries and applications?

## Appendix B — Verification Notes

- No source files were modified; the only created file is this report.
- Working tree was clean at analysis start (`git status --short` empty); branch `main`.
- Live deployment checks: `/about`, `/pricing`, `/blog`, `/contact` returned 200; `/careers`, `/faq`, `/testimonials`, `/clients` returned 404.
- Counts re-verified by direct inspection: 9 exported Mongoose models; 55 router endpoints + 1 root welcome route; 18 backend test suites / 167 `it()` calls; 4 Playwright specs / 31 runtime tests; ~10,000 LOC frontend `src`, ~7,000 LOC backend `src`, ~3,750 LOC backend tests, ~826 LOC E2E.
- `frontend/AGENTS.md` instruction applies to Phase 02 code changes (read `node_modules/next/dist/docs/` first); no code was written in this phase.
- All three deep-dive passes (frontend, backend, database/functionality/tests) are complete and reconciled into this report.

---

**End of Phase 01 analysis. Awaiting approval before any implementation begins.**
