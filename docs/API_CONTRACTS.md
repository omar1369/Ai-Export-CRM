# AI Export CRM — API Architecture & Endpoint Contracts

**Status:** Phase 0 Discovery & Blueprint  
**Date:** 2026-11-29  
**Version:** 1.0.0  
**Authors:** Senior SaaS Architect, Backend Engineer, Security Engineer

---

## 1. Architectural Conventions & Protocols

All application APIs are implemented as **Next.js Route Handlers (`src/app/api/**/route.ts`)** and adhere to strict enterprise SaaS standards:

### 1.1 Transport & Content Negotiation
* **Protocol:** HTTPS only. TLS 1.3 enforced at edge.
* **Content Types:** All request and response bodies use `application/json` (except `/api/attachments/upload` and `/api/ai/business-card-extract` which accept `multipart/form-data`).
* **Character Encoding:** UTF-8 strictly.

### 1.2 Authentication & Tenant Context
* **Session Transport:** Managed via secure HTTP-only cookies established by `@supabase/ssr`.
* **Zero Client-Supplied Tenant Trust:** Client requests **never** dictate `organization_id` via request body or query parameter for authorization. The server extracts the authenticated `user_id` from the verified session claims (`supabase.auth.getUser()`) and determines active organization memberships directly from the database.
* **Cross-Tenant Guard:** When a request targets a specific resource (e.g., `/api/contacts/[id]`), the handler queries PostgreSQL under user context; RLS automatically blocks access if the resource belongs to another tenant.

### 1.3 Standard Response & Error Envelope
All API responses follow a uniform envelope design:

#### Success Envelope (`200 OK`, `201 Created`)
```json
{
  "data": { ... },
  "meta": {
    "trace_id": "req_8f1a2c3d4e",
    "timestamp": "2026-11-29T17:45:00.000Z",
    "pagination": {
      "page": 1,
      "limit": 25,
      "total_records": 142,
      "total_pages": 6,
      "has_next": true
    }
  }
}
```

#### Error Envelope (`4xx Client Error`, `5xx Server Error`)
Follows RFC 7807 Problem Details principles:
```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "The request payload failed schema validation.",
    "trace_id": "req_8f1a2c3d4e",
    "timestamp": "2026-11-29T17:45:00.000Z",
    "details": [
      {
        "field": "email",
        "issue": "Invalid email address format"
      }
    ]
  }
}
```

### 1.4 Standard HTTP Status Codes
* `200 OK`: Request succeeded.
* `201 Created`: Entity created successfully.
* `400 Bad Request`: Payload validation failed (Zod error).
* `401 Unauthorized`: No active session cookie or session expired.
* `403 Forbidden`: Authenticated user lacks permission (e.g. employee attempting to edit unassigned contact).
* `404 Not Found`: Entity does not exist or belongs to another tenant (anti-enumeration).
* `409 Conflict`: Unique constraint violation (e.g. duplicate organization slug).
* `422 Unprocessable Entity`: Business rule failure (e.g., deal stage transition invalid).
* `429 Too Many Requests`: Rate limit exceeded.
* `500 Internal Server Error`: Unexpected server fault (details redacted, trace ID logged).

### 1.5 Rate Limiting Tiers
Rate limits are enforced at the Route Handler boundary using sliding-window token buckets:

| Tier | Endpoints | Limits | Headers Returned |
| :--- | :--- | :--- | :--- |
| **Tier 1 (Public)** | `/api/contact`, `/api/auth/*` | 10 req / min per IP | `X-RateLimit-Limit`, `X-RateLimit-Remaining`, `Retry-After` |
| **Tier 2 (Standard CRM)**| `/api/contacts`, `/api/tasks`, etc. | 120 req / min per User | Standard headers |
| **Tier 3 (AI Workflows)** | `/api/ai/*` | 20 req / min per User<br>100 req / day per Org | `X-RateLimit-Limit-AI`, `Retry-After` |

---

## 2. Exhaustive API Endpoint Inventory

### 2.1 Organizations & Team Management

#### `POST /api/organizations`
* **Purpose:** Create new organization workspace during onboarding.
* **Auth:** Authenticated User (`auth.users.id`).
* **Request Body (Zod):**
```typescript
{
  name: z.string().min(2).max(100),
  slug: z.string().regex(/^[a-z0-9-]+$/).min(3).max(50),
  website: z.string().url().optional(),
  country_code: z.string().length(2).optional()
}
```
* **Success Response (201 Created):** Returns created `organization` object; user automatically linked as `admin` in `memberships`.

#### `POST /api/invitations`
* **Purpose:** Invite new team member.
* **Auth:** Organization `admin` role only.
* **Request Body:** `{ email: string, role: "admin" | "manager" | "employee" }`
* **Behavior:** Generates cryptographic random token, stores SHA-256 hash in `invitations`, dispatches email (or returns redemption URL in dev).

#### `POST /api/invitations/accept`
* **Purpose:** Redeem an invitation token.
* **Auth:** Authenticated user session.
* **Request Body:** `{ token: string }`
* **Behavior:** Hashes token, verifies expiry, adds row to `memberships`, marks invite `accepted_at`.

---

### 2.2 Contacts & Companies

#### `GET /api/contacts`
* **Purpose:** List and filter contacts within the organization.
* **Auth:** Any active organization member (Option B visibility).
* **Query Parameters:**
  * `page` (default 1), `limit` (default 25, max 100)
  * `search` (searches `full_name`, `email`, `company_name`)
  * `lead_source` (enum: `exhibition`, `referral`, `outbound`, etc.)
  * `assigned_to` (UUID filter)
  * `status` (enum: `new`, `contacted`, `active`, etc.)
* **Response (200 OK):** Array of contact objects with joined `external_companies` name and `assigned_to` profile.

#### `POST /api/contacts`
* **Purpose:** Manually create a contact.
* **Auth:** Active organization member.
* **Request Body:**
```typescript
{
  full_name: z.string().min(1),
  external_company_id: z.string().uuid().optional(),
  email: z.string().email().optional().nullable(),
  phone: z.string().optional().nullable(),
  job_title: z.string().optional().nullable(),
  lead_source: z.enum(['exhibition', 'referral', 'outbound', 'website', 'direct_meeting', 'other']),
  exhibition_name: z.string().optional().nullable(),
  assigned_to: z.string().uuid().optional() // Employees restricted to assigning to self
}
```

#### `PATCH /api/contacts/[id]`
* **Purpose:** Update contact information.
* **Auth:** 
  * Managers/Admins: Can update any contact in organization.
  * Employees: Can update **ONLY if `assigned_to == auth.uid()`**. Attempting to update an unassigned contact returns `403 Forbidden`.
* **Behavior:** Modifying `organization_id` is stripped at validation.

#### `POST /api/contacts/[id]/assign`
* **Purpose:** Assign or reassign contact owner.
* **Auth:** Managers and Admins only. (Employees cannot reassign contacts).
* **Request Body:** `{ new_owner_user_id: string }`

---

### 2.3 Interactions & File Attachments

#### `POST /api/interactions`
* **Purpose:** Record a meeting, phone call, or email discussion.
* **Auth:** Any active organization member.
* **Request Body:**
```typescript
{
  contact_id: z.string().uuid(),
  type: z.enum(['exhibition_meeting', 'direct_meeting', 'phone_call', 'email', 'whatsapp', 'other']),
  occurred_at: z.string().datetime().optional(),
  location: z.string().optional(),
  exhibition_name: z.string().optional(),
  original_notes: z.string().min(1), // Mandatory raw notes
  ai_summary: z.string().optional()
}
```

#### `POST /api/attachments/upload`
* **Purpose:** Prepare secure, private file upload for business cards or documents.
* **Auth:** Active organization member.
* **Request Body:** `{ filename: string, mime_type: string, size_bytes: number }`
* **Behavior:** Validates file size (max 10MB) and allowed MIME type (`image/jpeg`, `image/png`, `image/webp`, `application/pdf`). Generates a tenant-scoped signed upload URL to Supabase Storage: `business-cards/{organization_id}/{year}/{month}/{uuid}.{ext}`.

---

### 2.4 AI Processing & Proposals

#### `POST /api/ai/business-card-extract`
* **Purpose:** Run Vision OCR on business card and extract structured identity.
* **Auth:** Active organization member. Rate Limit: Tier 3 (AI).
* **Request:** `multipart/form-data` containing `card_image` (file).
* **Behavior:**
  1. Uploads to private Storage.
  2. Calls OpenAI Responses API with `BusinessCardExtractionV1` schema.
  3. Creates record in `ai_proposals` with status `pending_review`.
* **Response (200 OK):**
```json
{
  "data": {
    "proposal_id": "d3b07384-d113-46bc-81bf-4b069d50450d",
    "extracted_data": {
      "full_name": "Heinrich Schmidt",
      "company_name": "Schmidt Logistics GmbH",
      "job_title": "Managing Director",
      "email": "h.schmidt@schmidt.de",
      "phone_primary": "+49 89 1234567",
      "country_code": "DE",
      "field_confidence": { "email": "high", "job_title": "medium" }
    }
  }
}
```

#### `POST /api/ai/organize-meeting`
* **Purpose:** Organize unstructured notes into buyer requirements and follow-ups.
* **Auth:** Active organization member. Rate Limit: Tier 3 (AI).
* **Request Body:**
```typescript
{
  original_notes: z.string().min(5),
  exhibition_name: z.string().optional(),
  contact_context: z.object({
    full_name: z.string().optional(),
    company_name: z.string().optional()
  }).optional()
}
```
* **Response (200 OK):** Validated `MeetingOrganizationV1` object containing structured product, packaging, volume, target price, and suggested task list.

#### `POST /api/ai/proposals/[id]/approve`
* **Purpose:** Human approval and transactional persistence of AI proposal.
* **Auth:** Proposal creator OR Manager/Admin.
* **Request Body:** Contains the human-edited final values for contact, company, interaction, and buyer requirements.
* **Behavior:** Executes database transaction:
  1. Inserts or links `external_companies`.
  2. Inserts or updates `contacts`.
  3. Inserts `interactions` (preserving raw notes).
  4. Inserts `buyer_requirements`.
  5. Updates `ai_proposals` status to `approved`.
  6. Appends audit log in `activity_logs`.

---

### 2.5 Follow-ups, Tasks & Email Drafts

#### `GET /api/tasks`
* **Purpose:** Fetch tasks filtered by status and assignee.
* **Auth:** Active organization member.
* **Query Params:** `status` (`pending`, `completed`), `due_date_range` (`today`, `upcoming`, `overdue`), `assigned_to`.

#### `PATCH /api/tasks/[id]`
* **Purpose:** Update task status or completion.
* **Auth:** Assignee OR Manager/Admin.
* **Request Body:** `{ status: "completed" | "in_progress" | "cancelled" }`

#### `POST /api/email-drafts/[id]/mark-sent`
* **Purpose:** Manually record that an email was dispatched via external mail client.
* **Auth:** Owner or Manager/Admin.
* **Behavior:** Updates `email_drafts.status` to `manually_sent` and records `manually_sent_at = NOW()`. (No automated delivery tracking claims).

---

### 2.6 Sales Pipeline & Deals

#### `POST /api/deals`
* **Purpose:** Create new export deal.
* **Auth:** Active organization member.
* **Request Body:**
```typescript
{
  name: z.string().min(1),
  external_company_id: z.string().uuid().optional(),
  contact_ids: z.array(z.string().uuid()).min(1),
  stage: z.enum(['lead', 'initial_contact', 'requirements_defined', 'quotation_sent', 'sample_sent', 'negotiation', 'closed_won', 'closed_lost']),
  expected_value: z.number().nonnegative().optional(),
  currency_code: z.string().length(3).default('USD'),
  expected_close_date: z.string().date().optional()
}
```

#### `POST /api/deals/[id]/stage`
* **Purpose:** Manually transition deal stage.
* **Auth:** Deal owner OR Manager/Admin.
* **Request Body:** `{ new_stage: string, reason: string | null }`
* **Behavior:**
  1. Validates stage enum.
  2. Updates `deals.stage`.
  3. Appends immutable event row to `deal_stage_history`.
