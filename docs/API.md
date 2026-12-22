# API Notes

Base URL: `http://localhost:5001/api`

All responses are JSON. This reference summarizes the implemented routes; when in doubt, route/controller code is the source of truth.

## Error Handling

Standard error format:

```json
{
  "error": {
    "message": "Human-readable message"
  }
}
```

Validation error format (HTTP 400):

```json
{
  "error": {
    "message": "Validation failed",
    "details": [
      {
        "field": "email",
        "message": "Invalid email address"
      }
    ]
  }
}
```

Standard HTTP status codes used:
- `200 OK`: Request succeeded
- `201 Created`: Resource created
- `400 Bad Request`: Input validation failed or malformed JSON
- `401 Unauthorized`: Missing or invalid JWT authentication token
- `403 Forbidden`: Role does not have required permissions
- `404 Not Found`: Route or entity not found
- `409 Conflict`: Duplicate unique key (e.g. email or SKU)
- `500 Internal Server Error`: Unexpected server exception

---

## Rate limiting

Global API limiter is applied to both `/api/*` and root-mounted compatibility paths (for example `/health` and `/api/health`). Additional stricter limiters apply to auth, admin, and public form endpoints.

## Health

### `GET /api/health`

Liveness and database connectivity check. No authentication required.

**200 OK**

```json
{
  "status": "ok",
  "service": "inventory-forecaster-api",
  "environment": "development",
  "database": "connected",
  "uptimeSeconds": 12,
  "timestamp": "2026-11-03T07:15:00.000Z"
}
```

---

## Authentication & Authorization

All authenticated requests must include the header:
```http
Authorization: Bearer <jwt_token>
```

### `POST /api/auth/register`

Register a new user account. Passwords are saved with bcrypt hashing.

**Request Body:**

```json
{
  "name": "Jane Doe",
  "email": "jane@example.com",
  "password": "securepassword123"
}
```
New public accounts always receive the `user` role. Administrators must be provisioned through a trusted setup process or promoted by an existing administrator.

**201 Created:**

```json
{
  "user": {
    "id": "6727289b...",
    "name": "Jane Doe",
    "email": "jane@example.com",
    "role": "user",
    "createdAt": "2026-11-03T07:15:00.000Z",
    "updatedAt": "2026-11-03T07:15:00.000Z"
  },
  "token": "eyJhbGciOi..."
}
```

### `POST /api/auth/login`

Authenticate with email and password to receive a JWT.

**Request Body:**

```json
{
  "email": "jane@example.com",
  "password": "securepassword123"
}
```

**200 OK:**

```json
{
  "user": {
    "id": "6727289b...",
    "name": "Jane Doe",
    "email": "jane@example.com",
    "role": "user"
  },
  "token": "eyJhbGciOi..."
}
```

### `GET /api/auth/me`

Retrieve current authenticated user profile. Requires valid token.

**Headers:**
`Authorization: Bearer <token>`

**200 OK:**

```json
{
  "user": {
    "id": "6727289b...",
    "name": "Jane Doe",
    "email": "jane@example.com",
    "role": "user"
  }
}
```

### `GET /api/auth/admin-check`

Verify administrative permissions. Requires valid token and `admin` role. Returns 403 Forbidden for non-admins.

### Admin endpoints

All `/api/admin/*` endpoints require an authenticated administrator.

- `GET /api/admin/stats` returns platform totals for active accounts and records owned by active accounts.
- `GET /api/admin/users?search=&status=active&page=1&limit=20` lists users. `status` can be `active`, `deactivated`, or `all`.
- `GET /api/admin/users/:id` returns account details, including deactivated accounts.
- `PATCH /api/admin/users/:id/role` and `/plan` update account role or plan.
- `PATCH /api/admin/users/:id/activation` accepts `{ "active": true }` to reactivate or `false` to deactivate an account.
- `GET /api/admin/audit-logs?page=1&limit=20&action=` lists administrative events and their outcome (`pending`, `succeeded`, or `failed`).

Admin changes first write an audit event. If the audit store is unavailable, the requested change is rejected. If saving the final outcome fails after a change, the durable audit event remains `pending` for review. Finalized audit records cannot be changed or deleted through the application.

---

## Products & Stock Management (E1)

### `GET /api/products`

List products, sorted alphabetically by SKU. Includes current stock snapshot availability.

**Query Parameters:**
- `search` (optional): Filter by SKU or product name.

**200 OK:**

```json
{
  "products": [
    {
      "id": "67272...",
      "sku": "TEE-BLK-S",
      "name": "Black T-Shirt Small",
      "currentStock": {
        "unitsAvailable": 120,
        "date": "2026-11-01T00:00:00.000Z"
      }
    }
  ]
}
```

### `GET /api/products/:id`

Retrieve product details by database ID or SKU, including recent stock history and sales history.

### `POST /api/products`

Create a new product. Requires authentication.

**Headers:** `Authorization: Bearer <token>`

**Request Body:**
```json
{
  "sku": "HOODIE-GRY-L",
  "name": "Grey Hoodie Large"
}
```

**201 Created:** Returns `{ "product": { ... } }`

### `PUT /api/products/:id`

Update an existing product's SKU or name. Requires authentication.

### `DELETE /api/products/:id`

Delete a product. Requires authentication.

### `POST /api/stock`

Record or update a stock snapshot for a specific SKU on a date.

**Headers:** `Authorization: Bearer <token>`

**Request Body:**
```json
{
  "sku": "HOODIE-GRY-L",
  "date": "2026-11-03",
  "unitsAvailable": 85
}
```

---

## CSV Import (E1)

### `POST /api/import/csv`

Upload a CSV file (`multipart/form-data`) or provide raw CSV text (`application/json`) with row-level validation.

**Headers:** `Authorization: Bearer <token>`

**Supported Types:**
- `products`: Headers: `sku,name`
- `sales_history`: Headers: `sku,date,unitsSold,price,discountPct`
- `stock_snapshots`: Headers: `sku,date,unitsAvailable`

**JSON Request (Raw text):**
```json
{
  "type": "products",
  "csvText": "sku,name\nTEE-001,White Tee\nTEE-002,Black Tee"
}
```

**Multipart Request:**
- `type`: `products` | `sales_history` | `stock_snapshots`
- `file`: CSV file

**200 OK Report:**
```json
{
  "type": "products",
  "totalRows": 5,
  "successCount": 4,
  "processedCount": 4,
  "rejectedCount": 1,
  "rejectedRows": [
    {
      "row": 3,
      "data": { "sku": "bad sku!", "name": "Shirt" },
      "reason": "Invalid SKU format"
    }
  ]
}
```

---

## Flash Sale Events & Campaigns (E2)

### `GET /api/sales`

List all flash sales ordered by start date (newest first). Includes computed duration in days and live status (`upcoming`, `active`, `completed`).

**200 OK:**

```json
{
  "saleEvents": [
    {
      "id": "6727...",
      "name": "Black Friday 2026",
      "startDate": "2026-11-27T00:00:00.000Z",
      "endDate": "2026-11-29T00:00:00.000Z",
      "durationDays": 2,
      "status": "upcoming",
      "discountPct": 35,
      "plannedSpend": 1500,
      "actualSpend": null,
      "campaignLabel": "TikTok @creator Campaign",
      "products": ["TEE-01", "CAP-01"],
      "productCount": 2,
      "createdAt": "2026-11-03T07:30:00.000Z"
    }
  ]
}
```

### `GET /api/sales/:id`

Retrieve details for a single flash sale, including enriched stock availability for all linked SKUs.

### `POST /api/sales`

Create a new flash sale. Requires authentication.

**Headers:** `Authorization: Bearer <token>`

**Request Body:**

```json
{
  "name": "Weekend TikTok Flash Drop",
  "startDate": "2026-11-14T00:00:00Z",
  "endDate": "2026-11-15T00:00:00Z",
  "discountPct": 25,
  "plannedSpend": 800,
  "campaignLabel": "TikTok Creator Collaboration",
  "products": ["TEE-BLK-S", "TEE-BLK-M"]
}
```

*Note: `plannedSpend` and `actualSpend` are maintained as strictly separate fields. Forecasts use `plannedSpend` exclusively.*

**201 Created:** Returns `{ "saleEvent": { ... } }`

### `PUT /api/sales/:id`

Update a flash sale or record `actualSpend` post-sale. Requires authentication.

### `DELETE /api/sales/:id`

Delete a flash sale. Requires authentication.
Delete a flash sale. Requires authentication.

---

## Forecasting & Stockout Risk Warnings (E3, E4)

### Stockout Risk Classification

| Risk Level | Condition | Explanation |
| :--- | :--- | :--- |
| **Low** | `unitsAvailable >= high` | Available stock comfortably covers even the peak High-demand scenario. |
| **Medium** | `unitsAvailable >= expected && unitsAvailable < high` | Stock covers the Expected demand scenario, but peak High-demand runs out. |
| **High** | `unitsAvailable < expected` | Expected demand exceeds available stock; stockout is likely. |

For Medium and High risk cases, `expectedRunOutTime` computes the exact timestamp when stock runs out in the high scenario.

### `POST /api/forecast/run/:saleEventId`

Executes the forecasting engine for all products linked to a flash sale event. Creates and persists a `ForecastRun` document and individual per-SKU `Forecast` documents with stockout risk warnings.

**Headers:** `Authorization: Bearer <token>`

**Optional Body:**
```json
{
  "config": {
    "enableSpendAdjustment": false,
    "lookbackDays": 60,
    "minNormalDays": 7
  }
}
```

**201 Created Response:**

```json
{
  "forecastRun": {
    "id": "672728...",
    "saleEvent": "672721...",
    "status": "completed",
    "methodVersion": "baseline-similar-sales-v1",
    "inputs": {
      "startDate": "2026-11-20T00:00:00.000Z",
      "endDate": "2026-11-22T00:00:00.000Z",
      "discountPct": 25,
      "plannedSpend": 600,
      "skus": ["TEE-BLK-S"]
    },
    "assumptions": [
      "Baseline demand is 10 units/day calculated from 14 normal sales days.",
      "Uplift derived from similar past sales."
    ],
    "dataQualityFlags": []
  },
  "forecasts": [
    {
      "id": "672729...",
      "sku": "TEE-BLK-S",
      "status": "ok",
      "low": 24,
      "expected": 32,
      "high": 48,
      "unitsAvailable": 25,
      "riskLevel": "high",
      "expectedRunOutTime": "2026-11-21T01:00:00.000Z",
      "baselineDailyUnits": 10,
      "upliftRatio": 1.6,
      "similarSalesUsed": 1
    }
  ]
}
```

### `GET /api/forecast/latest/:saleEventId`

Retrieves the most recent completed forecast run and its forecasts for a given sale event.

### `GET /api/forecast/run/:id`

Retrieves a specific historical forecast run by run ID.

### `GET /api/forecast/runs/:saleEventId`

Lists previous forecast runs for a sale event.


---

## Public CMS (read-only, published content only)

These endpoints require no authentication and return published records only. Draft/archived content is never returned.

- `GET /api/site/settings` — published site settings (safe public fields only).
- `GET /api/home` — published home page payload.
- `GET /api/pages/:slug` — published CMS page by slug.
- `GET /api/services` — published services list (`page`, `limit`).
- `GET /api/services/:slug` — published service detail.
- `GET /api/blog` — published blog posts (`page`, `limit`, optional filters supported by API).
- `GET /api/blog/:slug` — published blog post detail.
- `GET /api/case-studies` — published case studies.
- `GET /api/case-studies/:slug` — published case study detail.
- `GET /api/careers` — published open job postings.
- `GET /api/careers/:slug` — published job detail.
- `GET /api/faqs` — published FAQ groups/items.
- `GET /api/testimonials` — published testimonials.
- `GET /api/clients` — published client logos/entries.
- `GET /api/legal/:type` — published legal document (`privacy` or `terms`).

Preview content is never exposed by public CMS routes.

## Public forms (unauthenticated, rate-limited)

- `POST /api/contact/enquiries` — submits a contact enquiry.
  - JSON body: `name`, `email`, `subject?`, `message`, plus anti-abuse fields (`website` honeypot, `startedAt` timing token).
  - Validation/rate limits apply; spam/timing checks reject abusive submissions.
  - On success: `201` with minimal response `{ ok: true, message }`. No internal IDs/PII/status metadata returned.
  - Persistence is authoritative; notification delivery is best-effort after save.

- `POST /api/careers/:slug/applications` — submits a job application (multipart form).
  - Fields: `name`, `email`, `phone?`, `portfolio?`, `message?`, anti-abuse fields (`website`, `startedAt`), and `resumeFile`.
  - `resumeFile` is required. Allowed CV types: PDF/DOCX only; max 10 MB; extension/MIME/signature validation enforced.
  - CV is stored privately (Cloudinary private/raw). Public responses never include CV URLs, public IDs, or file metadata.
  - On success: `201` with minimal response `{ ok: true, message }`.
  - Persistence is authoritative; notification delivery is best-effort after save.

## Admin CMS (admin-only)

All `/api/admin/cms/*` endpoints require authenticated admin role.

Resource endpoints (same pattern for supported CMS resources such as pages, services, blog-posts, case-studies, job-postings, faq-groups, testimonials, clients, legal-documents, home-page, site-settings):
- `GET /api/admin/cms/:resource` — list (includes draft/archived; supports pagination/filter params where implemented).
- `GET /api/admin/cms/:resource/:id` — detail.
- `POST /api/admin/cms/:resource` — create.
- `PATCH /api/admin/cms/:resource/:id` — update.
- `DELETE /api/admin/cms/:resource/:id` — delete (resource rules apply).

Publishing/preview workflow:
- `POST /api/admin/cms/:resource/:id/publish`
- `POST /api/admin/cms/:resource/:id/unpublish`
- `POST /api/admin/cms/:resource/:id/archive`
- `POST /api/admin/cms/:resource/:id/restore`
- `POST /api/admin/cms/:resource/:id/preview-token` — issues short-lived, scoped preview token for admin preview flow.
- `POST /api/admin/cms/preview/exchange` — exchanges preview token for a server-side preview session; token is single-use and not a public credential.

Submissions/media:
- `GET /api/admin/cms/enquiries`, `PATCH /api/admin/cms/enquiries/:id`, `DELETE /api/admin/cms/enquiries/:id`
- `GET /api/admin/cms/applications`, `PATCH /api/admin/cms/applications/:id`, `DELETE /api/admin/cms/applications/:id`
- `GET /api/admin/cms/applications/:id/cv/access` — audited, short-lived admin-only CV access response (`no-store`); no public CV URL is exposed.
- `DELETE /api/admin/cms/applications/:id/cv` — audited CV deletion.
- `POST /api/admin/cms/media` — admin media upload (implemented content types; CVs remain application-only private flow).

## Billing / plans (current implementation)

- Plans: `starter` (₹0/month), `growth` (₹999/month), `scale` (₹2,499/month). Limits/features are enforced by plan ID; see `backend/src/config/plans.js`.
- Prices are in INR and exclusive of applicable GST.
- `POST /api/billing/create-checkout-session` (auth): creates Stripe Checkout session when Stripe is configured; simulated mode only in non-production when Stripe is not configured.
- `POST /api/billing/create-portal-session` (auth): creates billing portal session when configured.
- `POST /api/billing/webhook` (Stripe signature verified): handles subscription lifecycle events.
- Current pricing-page status notice remains: "Payments are not connected yet, so plan changes are free while the project is in development." Do not treat as live payment status without deployment verification.

## CV/privacy notes

- CV files are private application records. They are never returned by public APIs and must not be exposed via public URLs.
- Admin CV access is authenticated, audited, and returns short-lived access metadata only.
- Public form responses and logs must not contain CV bytes, signed URLs, or secrets.
