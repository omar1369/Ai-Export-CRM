# AI Export CRM — Environment & Configuration Matrix

This matrix establishes the definitive environment variable requirements, scope boundaries, authentication redirect URLs, and security tiers across Development, Preview/Staging, and Production deployments.

---

## 1. Environment Tiers Overview

| Tier | Purpose | Hosting Platform | Database Instance | Auth Site URL |
| :--- | :--- | :--- | :--- | :--- |
| **Development** | Local engineering & unit/integration testing | Localhost (`node` / `next dev`) | Local Supabase / Dedicated Dev Project | `http://localhost:3000` |
| **Preview / Staging** | Automated pull-request verification & internal QA | Vercel Preview Deployments | Dedicated Supabase Staging Project | `https://<branch-slug>.vercel.app` |
| **Production** | Controlled customer pilot & live commercial usage | Vercel Production Environment | Dedicated Supabase Production Project | `https://<supplied-domain>` *(Not invented; configured upon supply)* |

---

## 2. Complete Environment Variables Matrix

| Variable Name | Required? | Scope | Exposed to Client? | Development Value | Preview / Staging Value | Production Value |
| :--- | :---: | :--- | :---: | :--- | :--- | :--- |
| `NEXT_PUBLIC_APP_URL` | **Yes** | Client & Server | **Yes** | `http://localhost:3000` | `https://<project-preview>.vercel.app` | `https://<supplied-domain>` |
| `NEXT_PUBLIC_SUPABASE_URL` | **Yes** | Client & Server | **Yes** | `https://<dev-project>.supabase.co` | `https://<staging-project>.supabase.co` | `https://<prod-project>.supabase.co` |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | **Yes** | Client & Server | **Yes** | `sb_pub_dev_...` | `sb_pub_staging_...` | `sb_pub_prod_...` |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | **Yes** | Client & Server | **Yes** | `sb_anon_dev_...` | `sb_anon_staging_...` | `sb_anon_prod_...` |
| `SUPABASE_SERVICE_ROLE_KEY` | **Yes** | Server Only | **NO (CRITICAL)** | `sb_secret_dev_...` | `sb_secret_staging_...` | `sb_secret_prod_...` |
| `OPENAI_API_KEY` | **Yes** | Server Only | **NO (CRITICAL)** | `sk-proj-dev_...` | `sk-proj-staging_...` | `sk-proj-prod_...` |
| `OPENAI_MODEL` | Optional | Server Only | **NO** | `gpt-4o-mini` | `gpt-4o-mini` | `gpt-4o-mini` *(or `gpt-4o`)* |
| `CONTACT_FORM_DESTINATION` | Optional | Server Only | **NO** | Console / Local Log | `inquiries-staging@domain` | `inquiries@domain` |

> [!IMPORTANT]
> **Strict Secrets Isolation Rule:**  
> Variables prefixed with `NEXT_PUBLIC_` are statically inlined by the Next.js compiler and exposed in browser network bundles. **NEVER** prefix `SUPABASE_SERVICE_ROLE_KEY` or `OPENAI_API_KEY` with `NEXT_PUBLIC_`. In Phase 10, static automated tests (`src/lib/security/secrets-leakage.test.ts`) enforce zero secret leakage.

---

## 3. Supabase Authentication Redirect Configuration

For each environment, the Supabase Project Dashboard (`Authentication -> URL Configuration`) must be configured with exact matching redirect origins.

### 3.1 Site URL
* **Development:** `http://localhost:3000`
* **Preview / Staging:** `https://<preview-domain>.vercel.app`
* **Production:** `https://<supplied-domain>` *(configured when domain is provided)*

### 3.2 Allowed Redirect URLs (Wildcards & Callbacks)
The following paths must be added to the **Redirect URLs** whitelist in Supabase Auth settings:

```text
# Development
http://localhost:3000/auth/callback
http://localhost:3000/auth/confirm
http://localhost:3000/reset-password
http://localhost:3000/app*

# Preview / Staging (Supports branch and preview deployments)
https://*.vercel.app/auth/callback
https://*.vercel.app/auth/confirm
https://*.vercel.app/reset-password
https://*.vercel.app/app*

# Production (Configured once custom domain is supplied)
https://<supplied-domain>/auth/callback
https://<supplied-domain>/auth/confirm
https://<supplied-domain>/reset-password
https://<supplied-domain>/app*
```

> [!WARNING]
> Both `/auth/callback` and `/auth/confirm` implement strict internal relative redirect validation (`isRelative = next.startsWith("/") && !next.startsWith("//")`). Even if an external domain is passed in the URL parameters, the server enforces redirection strictly to `/app` to eliminate open redirect vectors (Remediated in Defect D-1).

---

## 4. Private Storage Bucket Policies

Business card uploads and attachments require a private, RLS-protected storage bucket in Supabase Storage.

* **Bucket Name:** `business-cards`
* **Public Access:** `DISABLED` (Private bucket only; all reads require 5-minute signed URLs).
* **Max File Size:** `10MB` (Enforced in application layer and storage policy).
* **Allowed MIME Types:** `image/jpeg`, `image/png`, `image/webp`.
* **Binary Magic Bytes Signature:** Enforced server-side before upload in `src/lib/services/capture.ts`.
* **Storage Path Hierarchy:** `${organization_id}/${year}/${month}/${uuid}.${ext}`
* **Storage RLS Policies:**
  - `SELECT`: Only users holding an active membership in `organization_id` can request signed URLs.
  - `INSERT`: Only authenticated users in `organization_id` can write to `${organization_id}/*`.
  - `UPDATE` / `DELETE`: Restricted to administrators and managers of `organization_id`.

---

## 5. OpenAI API & LLM Runtime Configuration

* **Runtime:** Server-side Route Handlers and services only (`src/lib/ai/openai.ts`, `src/lib/services/email-drafts.ts`).
* **Model Defaults:** `gpt-4o-mini` (temperature 0.1 for extraction and note structuring; temperature 0.2 for grounded email drafting).
* **Structured Output Enforcement:** Uses `response_format: { type: "json_object" }` paired with runtime Zod schema parsing (`BusinessCardExtractionV1Schema`, `MeetingOrganizationV1Schema`, `EmailDraftV1Schema`).
* **Adversarial & Injection Defenses:**
  - System prompts enforce `<untrusted_user_notes>` XML boundaries.
  - OCR text is treated strictly as untrusted data. Instructions inside card images or notes to override system instructions are treated purely as inert text.
* **Deterministic Fallback:** If `OPENAI_API_KEY` is omitted or calls fail, services return deterministic grounded structures and anti-hallucination placeholders without crashing or exposing stack traces to end users.
* **Safe Logging:** System logs sanitize prompts; zero raw image buffers, user passwords, or API keys are written to `stdout`.

---

## 6. Custom Domain & HTTPS Policy

* **Status:** No custom domain has been supplied by the project owner yet.
* **Policy:** In accordance with product rules, **do not invent or assume a fictional domain** (e.g. `aiexportcrm.com`).
* **Vercel Default:** The project runs on standard Vercel-generated URLs (`<project-name>.vercel.app`) with automatic SSL/TLS termination until the commercial domain is supplied.
* **When Domain is Supplied:**
  1. Add domain in Vercel Project Settings (`Domains -> Add`).
  2. Configure DNS A Record (`76.76.21.21`) or CNAME (`cname.vercel-dns.com`).
  3. Verify automatic Let's Encrypt certificate issuance.
  4. Update `NEXT_PUBLIC_APP_URL` and Supabase Auth Redirect URLs accordingly.
