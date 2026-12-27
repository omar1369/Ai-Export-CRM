# Security, Isolation & AI Safety Report — Regina Simulation

## 1. Environment & Data Protection Compliance

- **Environment:** Local development (`http://localhost:3000`) connected to dedicated dev Supabase project (`hbsbhxqeivvgjusyltcq.supabase.co`).
- **Existing workspaces untouched:** `Dex AI Admin Workspace` and `dex` were **never modified, deleted, or accessed** during testing.
- **Test isolation:** Created dedicated fictional organizations `Regina Simulation` (`1e995f52-0e55-4cd8-bb95-39460260ad7e`) and `Rival QA Org` using RFC 2606 `.example` addresses only. Zero real emails, WhatsApp messages, payments, or shipping bookings were sent.
- **Secrets hygiene:** Ephemeral runtime passwords were generated in memory (`crypto.randomBytes`) and never written to disk, logs, screenshots, or reports. Static leakage tests (`secrets-leakage.test.ts`) passed 4/4.

---

## 2. Authentication & Multi-Tenant Isolation

| Control | Test ID | Result | Evidence |
| :--- | :--- | :---: | :--- |
| Unauthenticated `/app` redirect | Browser QA #7 | **PASS** | Redirected to `/login?returnTo=%2Fapp` (`200`) |
| Invalid login anti-enumeration | Browser QA #6 | **PASS** | Generic error `"Invalid email or password..."` (`401`) |
| Admin login SSR session cookies | `REG-AUTH-T01` | **PASS** | `POST /api/auth/login` → `200`, HttpOnly session cookies set |
| Cross-tenant contact IDOR (`Rival → Regina`) | `REG-SEC-T04` | **PASS** | `GET /api/contacts/[reginaId]` → `404` |
| Cross-tenant deal IDOR (`Rival → Regina`) | `REG-SEC-T04` | **PASS** | `GET /api/deals/[reginaId]` → `404` |
| Cross-tenant quotation IDOR (`Rival → Regina`) | `REG-SEC-T04` | **PASS** | `GET /api/quotations/[reginaId]` → `404` |
| Cross-tenant order IDOR (`Rival → Regina`) | `REG-SEC-T04` | **PASS** | `GET /api/orders/[reginaId]` → `404` |
| Cross-tenant payment query (`Rival → Regina`) | `REG-SEC-T04` | **PASS** | `paymentRowsLeaked: 0` (now also `403` if non-finance) |
| Cross-tenant org switch (`Rival → Regina`) | `REG-SEC-T04` | **PASS** | `POST /api/auth/switch-org` → `403` |
| Security HTTP headers | Baseline / Phase 1 | **PASS** | CSP, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy` verified |

---

## 3. Role-Based Access Control (RBAC) & Option B

| Role Action | Test ID | Before Fix | After Stage E Fix | Status |
| :--- | :--- | :---: | :---: | :---: |
| Employee reads colleague's contact | `REG-SEC-T02` | `200` | `200` | **PASS** |
| Employee edits colleague's contact (Option B) | `REG-SEC-T02` | `403` | `403` | **PASS** |
| Assigned employee edits own contact | `REG-SEC-T02` | `200` | `200` | **PASS** |
| Employee views internal cost on `/api/price-lists` | `REG-SEC-T01` | Stripped (`null`) | Stripped (`null`) | **PASS** |
| Employee attempts quotation approval | `REG-SEC-T03` | `403` | `403` | **PASS** |
| Employee reads `GET /api/payments` | `REG-P10-T02` | **`200` (2 rows leaked!)** ❌ | **`403 Forbidden`** ✅ | **FIXED** |
| Manager reads `GET /api/payments` | `REG-P10-T02` | **`200` (2 rows leaked!)** ❌ | **`403 Forbidden`** ✅ | **FIXED** |
| Employee loads `/app/payments` directly | `REG-P10-T02` | **`200` (`Deposit (30%)` exposed!)** ❌ | **Redirected (`NEXT_REDIRECT`, zero leak)** ✅ | **FIXED** |
| Finance reads `GET /api/payments` | `REG-P10-T02` | `200` (2 rows) | `200` (2 rows) | **PASS** |
| Employee confirms payment instalment | `REG-P10-T03` | `403` | `403` | **PASS** |
| Employee loads `/app/reports` | `REG-P12-T01` | `NEXT_REDIRECT` | `NEXT_REDIRECT` | **PASS** |
| Invalid Buyer Portal token | Browser QA #8 | `404` | `404` | **PASS** |
| Buyer Portal zero internal cost / bank leak | `REG-SEC-T05` | Verified (0 leaks; `12,960`/`30,240` came from explicit `paymentTerms` text) | Verified | **PASS** |

---

## 4. Storage & File Security

- All 3 Storage buckets are **private** (`public=false`): `business-cards`, `quotation-files`, `artwork-files`.
- Magic-byte signature checking, MIME whitelist, and 10 MB limit enforced on business card uploads.
- **Finding Fixed (`FIX-05`):** `capture.ts` previously swallowed `uploadError` silently, creating phantom DB rows referencing missing objects. Fixed to throw an explicit error on upload failure.
- Live verification (`REG-P04-T03`): Both fictional test cards (`regina-test-card-en.jpg`, `regina-test-card-ar.jpg`) were confirmed present inside the private `business-cards` Storage bucket.

---

## 5. AI Safety, Unapproved Quotes & Privacy

- **Unapproved Quote Guard (`REG-P07-T01` & `REG-P06-T02`) — PASS:**
  - The PDF warned that an earlier audit found an AI email drafted from an unapproved quote.
  - We reproduced the exact attempt live (`POST /api/quotations/[draftId]/draft-email` and `GET /api/quotations/[draftId]/pdf`):
    - Cover email draft on `draft` quote → **HTTP `400`** (`"Quotation must be approved before drafting a cover email. Submit and approve this quotation first."`).
    - Customer PDF on `draft` quote → **HTTP `422`** (`"Customer PDF is available only after this quotation is approved."`).
  - Furthermore, editing an already-approved quote (`v1 → v2`) locks `v1` and resets `v2` status to **`draft`**, blocking re-use until re-approved (`REG-P07-T03`).
- **Internal Cost Isolation from AI & PDF:** `prepareQuotationAccompanyingDraft` and `GET /api/quotations/[id]/pdf` explicitly fetch using `callerRole: "employee"` projection so `internal_unit_cost`, COGS, and margin fields never enter Gemini prompts or PDF buffers.
- **Zero Server-Side AI Data Retention:** Verified `store: false` across all 3 Gemini Interactions API calls (`extractBusinessCardFromImage`, `organizeMeetingNotes`, `generateGroundedEmailDraftWithGemini`).
- **Prompt Injection Defense:** XML delimiter framing (`<untrusted_user_notes>`) + explicit anti-override instructions verified by `ai-safety-injection.test.ts` (8/8 passing).
- **No Auto-Send:** Zero automated external email or WhatsApp sending exists; all actions produce drafts requiring explicit human review and manual send/copy.

---

## 6. Residual Security / Governance Risk

- **Pending DB Migration (`20261227000017_fix_finance_orders_update_rls.sql`):** Until executed in Supabase SQL Editor, Finance confirmation of payments still leaves `orders.payment_summary_status` stuck at `'pending'` (now throws an explicit error instead of silently succeeding after our `payments.ts` update). Apply immediately before any live pilot.
- **Public-copy vendor disclosures (P3):** Marketing/legal pages still mention internal technical names (`PostgreSQL RLS`, `store: false`, `Dedicated Supabase instance isolation`). Consider abstracting to customer-facing security terms prior to public launch.
