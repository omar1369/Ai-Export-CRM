# AI Export CRM — Requirements Traceability & Risk Analysis

**Status:** Phase 0 Discovery & Blueprint  
**Date:** 2026-11-29  
**Version:** 1.0.0  
**Authors:** Senior Product Architect, SaaS Engineer, UX Lead, Security Engineer

---

## 1. Executive Summary & Purpose

This document establishes the end-to-end traceability matrix for the **AI Export CRM** platform. Every product requirement from the business specification (`PRODUCT_SPEC.md`), the master implementation plan (`AI_EXPORT_CRM_MASTER_PLAN.md`), the design handoff (`UI_UX_SPECIFICATION.md`), and confirmed architectural decisions is systematically mapped to its planned frontend route, backend service module, database entity, and verification test.

Furthermore, this document isolates **confirmed facts from unverified assumptions**, articulates **material gaps and risks**, and specifies the mitigation strategies required to ensure commercial-grade SaaS delivery.

---

## 2. Evidence Classification Standard

In alignment with `EVIDENCE_AND_TRACEABILITY.md`, all requirements and behaviors are classified into four rigorous evidentiary tiers:

1. **`[SPEC]`**: Directly required by the source business specification (`PRODUCT_SPEC.md`).
2. **`[DECISION]`**: Explicitly confirmed by the product owner during project planning.
3. **`[DESIGN]`**: Recommended UX/architectural pattern established to satisfy functional requirements cleanly.
4. **`[OPEN]`**: Business or legal decision currently unresolved; must be marked pending and not invented by engineering.

---

## 3. Comprehensive Requirements Traceability Matrix

### 3.1 Public Marketing & Visitor Engagement

| Req ID | Requirement Description | Class | Source Section | Planned Route / Module | Primary Data Entity | Acceptance Verification Test |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **REQ-MKT-01** | Public Home landing page explaining AI Export CRM value proposition for B2B export teams | `[SPEC]` | `PRODUCT_SPEC.md` §1; `MASTER_PLAN` §7.1 | `src/app/(marketing)/page.tsx` | N/A (Static / CMS) | E2E: Verify desktop/mobile render, value prop, responsive layout (320px–1440px), CTA links to `/contact` and `/login` |
| **REQ-MKT-02** | Core workflow visual preview (Card Capture → AI Organization → Review/Approve → Follow-up) | `[SPEC]` | `PRODUCT_SPEC.md` §1, §2; `MASTER_PLAN` §7.1 | `src/components/marketing/WorkflowPreview.tsx` | N/A (Fixtures) | E2E & Visual: Verify workflow steps display clearly without generic stock AI imagery |
| **REQ-MKT-03** | Dedicated Features page detailing MVP capabilities vs. clearly marked future roadmap | `[SPEC]` | `PRODUCT_SPEC.md` §4, §9; `MASTER_PLAN` §7.2 | `src/app/(marketing)/features/page.tsx` | N/A (Static) | Content & E2E: Verify MVP features listed; buyer discovery/mass outreach marked as future roadmap |
| **REQ-MKT-04** | Pricing page with contact-for-pricing / tier preview; NO invented prices or fake quotas | `[DECISION]` | `MASTER_PLAN` §7.3, §26; `AGENTS.md` | `src/app/(marketing)/pricing/page.tsx` | N/A (Static) | Acceptance Review: Zero fabricated pricing, quotas, or credit limits; clear "Contact Sales / Request Demo" CTA |
| **REQ-MKT-05** | Public Contact / Demo inquiry form with server-side validation and rate limiting | `[SPEC]` | `MASTER_PLAN` §7.4, §16 | `src/app/(marketing)/contact/page.tsx` & `/api/contact` | `activity_logs` / inquiry handler | Integration & E2E: Test input validation, honeypot/rate limit, error states, and submission confirmation |
| **REQ-MKT-06** | Public Legal pages (Privacy Policy, Terms of Service) with legal-review notice | `[SPEC]` | `MASTER_PLAN` §7.5, §26 | `src/app/(marketing)/privacy/page.tsx`, `/terms/page.tsx` | N/A (Static) | Audit: Ensure disclaimer that text is pending legal counsel review; no false compliance claims |

### 3.2 Authentication, Multi-Tenancy & Onboarding

| Req ID | Requirement Description | Class | Source Section | Planned Route / Module | Primary Data Entity | Acceptance Verification Test |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **REQ-AUT-01** | Secure email/password authentication using Supabase Auth with SSR cookie sessions | `[SPEC]` | `PRODUCT_SPEC.md` §3; `MASTER_PLAN` §8.1, §13 | `src/app/(auth)/login/page.tsx` & `src/lib/supabase/server.ts` | `auth.users`, `profiles` | E2E: Login with valid/invalid credentials, password visibility toggle, session cookie establishment, rate-limit check |
| **REQ-AUT-02** | Organization workspace registration (Company name, slug, creator becomes initial Admin) | `[SPEC]` | `PRODUCT_SPEC.md` §3; `MASTER_PLAN` §8.2, §14 | `src/app/(auth)/register/page.tsx` & `/api/organizations` | `organizations`, `memberships`, `profiles` | Integration & RLS: Create tenant, verify creator assigned role `admin`, verify unique slug, verify user linked |
| **REQ-AUT-03** | Self-service password recovery flow with one-time secure token | `[SPEC]` | `MASTER_PLAN` §8.3 | `src/app/(auth)/forgot-password/page.tsx`, `/reset-password/page.tsx` | `auth.users` | E2E: Request reset link, verify generic response (prevent user enumeration), complete password update via session |
| **REQ-AUT-04** | Team invitation acceptance via hashed token (`/invite/[token]`) with role assignment | `[SPEC]` | `PRODUCT_SPEC.md` §3; `MASTER_PLAN` §8.4, §14 | `src/app/(auth)/invite/[token]/page.tsx` & `/api/invitations/accept` | `invitations`, `memberships`, `organizations` | Integration & Security: Accept valid invite, reject expired/revoked/already-used token, verify role assigned |
| **REQ-AUT-05** | Strict tenant isolation ensuring complete data segregation between organizations | `[SPEC]` | `PRODUCT_SPEC.md` §3; `MASTER_PLAN` §15 | Server use cases & PostgreSQL RLS policies | All tenant tables (`organization_id`) | Database RLS Tests: Prove Organization A cannot SELECT, INSERT, UPDATE, or DELETE Organization B records |

### 3.3 Quick Lead Capture & Image Ingestion

| Req ID | Requirement Description | Class | Source Section | Planned Route / Module | Primary Data Entity | Acceptance Verification Test |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **REQ-CAP-01** | Mobile-first business card capture via camera stream or file picker (JPEG, PNG, WebP) | `[SPEC]` | `PRODUCT_SPEC.md` §2, §13; `MASTER_PLAN` §9.2 | `src/app/(workspace)/app/capture/new/page.tsx` | `attachments` | E2E (Mobile): Camera capture and file upload, client preview, image retake, 10MB size limit check |
| **REQ-CAP-02** | Secure private image upload to Supabase Storage with tenant-scoped path | `[SPEC]` | `MASTER_PLAN` §14, §15; `AGENTS.md` §8 | `src/server/use-cases/upload-attachment.ts` | `storage.objects`, `attachments` | Security & Integration: Verify bucket is private, file path structured as `{org_id}/{year}/{month}/{uuid}.{ext}`, RLS verified |
| **REQ-CAP-03** | Original meeting notes text input with persistent draft checkpoint | `[SPEC]` | `PRODUCT_SPEC.md` §2; `MASTER_PLAN` §9.2 | `src/components/capture/CaptureNotesForm.tsx` | `interactions.original_notes`, `ai_proposals` | Unit & E2E: Verify notes persist during network glitch or AI error; never discarded or overwritten |
| **REQ-CAP-04** | Execution target: complete capture-to-review journey in approximately 60 seconds | `[SPEC]` | `PRODUCT_SPEC.md` §2, §13; `UI_UX_SPEC` §1 | `src/features/capture/hooks/useQuickCapture.ts` | `ai_proposals` | Performance & UX: Time wizard steps with fast feedback skeletons; verify minimal taps and large mobile controls |

### 3.4 AI Processing, Extraction & Human Approval

| Req ID | Requirement Description | Class | Source Section | Planned Route / Module | Primary Data Entity | Acceptance Verification Test |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **REQ-AI-01** | Business card extraction via OpenAI Responses API with structured output schema | `[SPEC]` | `PRODUCT_SPEC.md` §5; `MASTER_PLAN` §17 | `src/server/use-cases/extract-business-card.ts` | `ai_proposals`, `attachments` | Unit & Integration: Validate schema against test fixtures, null unknown fields, extract name/email/phone/company |
| **REQ-AI-02** | Meeting notes organization into structured buyer requirements and suggested actions | `[SPEC]` | `PRODUCT_SPEC.md` §2, §5; `MASTER_PLAN` §17 | `src/server/use-cases/organize-meeting-notes.ts` | `ai_proposals`, `buyer_requirements` | Unit: Parse product, packaging, quantity, private label; ensure unmentioned items remain null/unknown |
| **REQ-AI-03** | Mandatory human review, editing, and explicit approval before database persistence | `[SPEC]` | `PRODUCT_SPEC.md` §2, §5; `AGENTS.md` §32 | `src/components/capture/CaptureReviewStep.tsx` | `ai_proposals` (status: `approved`) | E2E: User edits extracted field, clicks Approve; verify records created only after explicit user approval |
| **REQ-AI-04** | Duplicate contact identification during review without auto-merging | `[SPEC]` | `PRODUCT_SPEC.md` §5; `MASTER_PLAN` §14; `AGENTS.md` §46 | `src/server/use-cases/find-duplicate-contacts.ts` | `contacts` | Integration & E2E: Flag existing contact by normalized email/phone; prompt user to link or create new; NO auto-merge |
| **REQ-AI-05** | Transactional atomic persistence of Contact, Company, Interaction, and Requirements | `[SPEC]` | `PRODUCT_SPEC.md` §2; `MASTER_PLAN` §14 | `src/server/use-cases/approve-capture-proposal.ts` | `contacts`, `external_companies`, `interactions`, `buyer_requirements` | Database Integration: Test rollback on partial failure; verify all records linked with shared `organization_id` |

### 3.5 Contact, Company & Relationship Management

| Req ID | Requirement Description | Class | Source Section | Planned Route / Module | Primary Data Entity | Acceptance Verification Test |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **REQ-CRM-01** | Contacts list with search, filter (source, status, assignee), and pagination | `[SPEC]` | `PRODUCT_SPEC.md` §4; `MASTER_PLAN` §9.3 | `src/app/(workspace)/app/contacts/page.tsx` | `contacts`, `external_companies` | Integration & E2E: Search by name/company/email, filter by exhibition source, verify cursor pagination |
| **REQ-CRM-02** | Contact Visibility Option B: Employees can view all contacts in own organization | `[DECISION]` | `MASTER_PLAN` §3, §15; `AGENTS.md` §26 | PostgreSQL RLS policy `contacts_select_policy` | `contacts` | Database RLS Test: Active employee can SELECT contacts assigned to another employee in the same tenant |
| **REQ-CRM-03** | Contact Editing Option B: Employees can edit ONLY contacts assigned to them | `[DECISION]` | `MASTER_PLAN` §3, §15; `AGENTS.md` §26 | PostgreSQL RLS policy `contacts_update_policy` | `contacts` | Database RLS Test: Employee UPDATE on unassigned contact is rejected; UPDATE on assigned contact succeeds |
| **REQ-CRM-04** | Managers and Admins can view, edit, and reassign all contacts in the organization | `[DECISION]` | `MASTER_PLAN` §3, §15; `AGENTS.md` §27 | PostgreSQL RLS policy `contacts_admin_manager_update` | `contacts` | Database RLS Test: Manager and Admin can update any contact in their organization; cannot update other orgs |
| **REQ-CRM-05** | Contact profile displaying company info, interaction history, buyer specs, and timeline | `[SPEC]` | `PRODUCT_SPEC.md` §4; `MASTER_PLAN` §9.4 | `src/app/(workspace)/app/contacts/[id]/page.tsx` | `contacts`, `interactions`, `buyer_requirements` | E2E: Load contact profile; verify original notes kept distinct from AI summary; verify unassigned read-only banner |
| **REQ-CRM-06** | Companies directory and company detail page linking multiple contacts and deals | `[SPEC]` | `PRODUCT_SPEC.md` §4; `MASTER_PLAN` §9.5 | `src/app/(workspace)/app/companies/page.tsx`, `/[id]/page.tsx` | `external_companies`, `contacts`, `deals` | Integration & E2E: View company, list associated contacts, add interaction linked to company |

### 3.6 Follow-ups, Tasks & Email Drafting

| Req ID | Requirement Description | Class | Source Section | Planned Route / Module | Primary Data Entity | Acceptance Verification Test |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **REQ-FOL-01** | Follow-ups center grouping items into Today, Upcoming, Overdue, and Waiting | `[SPEC]` | `PRODUCT_SPEC.md` §4, §7; `MASTER_PLAN` §9.7 | `src/app/(workspace)/app/follow-ups/page.tsx` | `tasks`, `email_drafts` | Unit & E2E: Verify query logic for Today, Upcoming, Overdue against user profile timezone |
| **REQ-FOL-02** | Timezone-aware overdue task calculation and completion tracking | `[SPEC]` | `PRODUCT_SPEC.md` §7; `MASTER_PLAN` §14, §19 | `src/server/domain/task-rules.ts` & `/api/tasks` | `tasks` | Unit Test: Test boundary dates across UTC, CET, EST, and Arabia Standard Time (AST); mark task complete |
| **REQ-FOL-03** | AI follow-up email draft generation grounded strictly in approved CRM facts | `[SPEC]` | `PRODUCT_SPEC.md` §5; `MASTER_PLAN` §17 | `src/server/use-cases/generate-email-draft.ts` | `email_drafts`, `contacts`, `interactions` | Unit & Integration: Verify no invented pricing, dates, or shipping promises; verify placeholders when facts absent |
| **REQ-FOL-04** | Email draft review, rich/plain text editing, clipboard copy, and mailto launch | `[SPEC]` | `PRODUCT_SPEC.md` §6; `MASTER_PLAN` §9.9 | `src/app/(workspace)/app/email-drafts/[id]/page.tsx` | `email_drafts` | E2E: Edit draft, save edits, copy to clipboard, launch mailto link with encoded subject/body |
| **REQ-FOL-05** | Manual email tracking in MVP (Draft, Manually Sent, Reply Recorded); NO auto-sync | `[SPEC]` | `PRODUCT_SPEC.md` §6; `AGENTS.md` §31; `MASTER_PLAN` §9.9 | `src/server/use-cases/update-email-draft-status.ts` | `email_drafts` | Integration: Transition status to `manually_sent` and `reply_recorded`; verify no fake delivery/open signals |

### 3.7 Sales Pipeline & Deal Management

| Req ID | Requirement Description | Class | Source Section | Planned Route / Module | Primary Data Entity | Acceptance Verification Test |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **REQ-PIP-01** | Seven defined export sales pipeline stages in strict sequential display | `[SPEC]` | `PRODUCT_SPEC.md` §4; `MASTER_PLAN` §9.10, §14 | `src/app/(workspace)/app/pipeline/page.tsx` | `deals` | Visual & E2E: Render all 7 stages: Lead, Initial Contact, Requirements Defined, Quotation Sent, Sample Sent, Negotiation, Closed Won/Lost |
| **REQ-PIP-02** | Accessible pipeline view with keyboard navigation and mobile list alternative | `[DESIGN]` | `MASTER_PLAN` §9.10, §19; `UI_UX_SPEC` §8 | `src/components/pipeline/PipelineView.tsx` | `deals` | a11y & Mobile E2E: Stage filter dropdown on mobile; keyboard stage selection without drag-and-drop dependency |
| **REQ-PIP-03** | Manual stage transition with mandatory audit append to `deal_stage_history` | `[SPEC]` | `PRODUCT_SPEC.md` §4; `MASTER_PLAN` §14; `AGENTS.md` §32 | `src/server/use-cases/change-deal-stage.ts` | `deals`, `deal_stage_history` | Integration & RLS: User moves stage; verify `deal_stage_history` row appended; verify AI CANNOT change stage |
| **REQ-PIP-04** | Multi-contact association to deals via `deal_contacts` junction table | `[DESIGN]` | `MASTER_PLAN` §14 | `src/server/repositories/deal-repository.ts` | `deal_contacts` | Integration: Attach primary buyer contact and secondary logistics contact to single deal |

### 3.8 Dashboards, Team & Administration

| Req ID | Requirement Description | Class | Source Section | Planned Route / Module | Primary Data Entity | Acceptance Verification Test |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **REQ-DSH-01** | Role-differentiated dashboard: Employee view (own tasks, recent contacts, quick capture) | `[SPEC]` | `PRODUCT_SPEC.md` §4; `MASTER_PLAN` §9.1 | `src/app/(workspace)/app/page.tsx` | `tasks`, `contacts`, `email_drafts` | Integration & E2E: Employee login displays personal attention queue, quick action shortcuts, no org-wide revenue totals |
| **REQ-DSH-02** | Role-differentiated dashboard: Manager/Admin view (team pipeline, unassigned leads, activity) | `[SPEC]` | `PRODUCT_SPEC.md` §4; `MASTER_PLAN` §9.1 | `src/app/(workspace)/app/page.tsx` | `deals`, `contacts`, `activity_logs` | Integration & E2E: Manager login displays organization-wide pipeline distribution and unassigned lead alert |
| **REQ-ADM-01** | Team management: Admin invites members, manages roles, and revokes pending invites | `[SPEC]` | `PRODUCT_SPEC.md` §3; `MASTER_PLAN` §9.11 | `src/app/(workspace)/app/team/page.tsx` & `/api/invitations` | `memberships`, `invitations` | Integration & Security: Admin sends invite, changes member role, non-admin access to `/team` modifications is 403 |
| **REQ-ADM-02** | Permission-aware global search across contacts, companies, interactions, and tasks | `[SPEC]` | `MASTER_PLAN` §9.13, §16 | `src/components/crm/GlobalSearchDialog.tsx` & `/api/search` | `contacts`, `external_companies`, `deals` | Integration & RLS: Search results strictly scoped to caller's tenant; employee cannot see unassigned forbidden data |

---

## 4. Confirmed Facts vs. Material Assumptions

To ensure that engineering decisions remain grounded in reality, the table below rigorously separates what has been **authoritatively confirmed** from what is currently an **engineering assumption**:

| Domain | Confirmed Facts (Sources) | Working Engineering Assumptions (Phase 0) | Risk Assessment & Mitigation |
| :--- | :--- | :--- | :--- |
| **Product Scope** | • Public marketing site + authenticated multi-tenant CRM (`PRODUCT_SPEC.md` §1, §3)<br>• No buyer scraping, contact enrichment, or mass outreach in MVP (`AGENTS.md` §31)<br>• No automated email sending or IMAP/SMTP sync (`AGENTS.md` §31) | • Lead capture via mobile web browser camera (`<input type="file" accept="image/*" capture="environment">`) is sufficient without native mobile app wrapper | **Low Risk:** Mobile web camera capture is widely supported across iOS Safari and Android Chrome. File upload fallback provided. |
| **Permissions** | • Confirmed Option B: Employees read ALL contacts in organization, edit ONLY assigned contacts (`AGENTS.md` §26, §27; Master Plan §3)<br>• Managers/Admins manage all contacts in organization | • Employee creating a contact is automatically set as `assigned_to` unless assigned to another user by a Manager/Admin | **Low Risk:** Natural workflow for field employees; prevents unassigned orphan contacts while allowing manager re-allocation. |
| **Technology Stack** | • Next.js App Router, React, strict TypeScript, Tailwind CSS, shadcn/ui (`AGENTS.md` §29)<br>• Supabase PostgreSQL, Supabase Auth (SSR cookies), Supabase Storage (`AGENTS.md` §29)<br>• OpenAI API for runtime product AI (`AGENTS.md` §29, §30) | • Next.js 15+ conventions with React 19 server components and `@supabase/ssr` (asynchronous cookies API)<br>• Vercel Edge/Serverless deployment | **Medium Risk:** Next.js 15 introduced async request headers/cookies. Addressed in ADR-0001 with verified modern code patterns. |
| **AI Workflows** | • 4 AI features: Card Extraction, Meeting Organization, Email Draft, Relationship Summary (`PRODUCT_SPEC.md` §5)<br>• Structured outputs via OpenAI Responses API (`MASTER_PLAN` §11, §17)<br>• Human in control: AI never writes to DB without approval (`AGENTS.md` §32) | • Model identifier should be configurable server-side via `OPENAI_MODEL` (defaulting to `gpt-4o-mini` or `gpt-4o`)<br>• Business card OCR handled via multimodal vision capability | **Medium Risk:** Token cost and rate limits. Mitigated by strict Zod schema validation, per-tenant throttling, and proposal caching. |
| **Branding & Theme** | • Brand name "AI Export CRM" is a working title only (`MASTER_PLAN` §10, §26)<br>• 3 alternative palettes evaluated (Royal Amethyst, Burgundy & Champagne, Graphite & Electric Lime) (`MASTER_PLAN` §10)<br>• Palette selection is PENDING owner approval (`MASTER_PLAN` §10) | • Semantic CSS variable design token architecture allows instant theme switching without modifying component JSX | **Zero Risk:** CSS variables abstract hex codes completely; owner can approve palette at any time with zero refactoring. |
| **Localization** | • English is the launch language (`AGENTS.md` §28)<br>• Architecture must be RTL-ready using CSS logical properties (`AGENTS.md` §28)<br>• Do NOT expose incomplete Arabic translations (`AGENTS.md` §28) | • Dictionary-based key lookup structure (`src/lib/i18n/dictionaries/en.json`) enables drop-in `ar.json` when translations are approved | **Low Risk:** Enforcing logical properties (`padding-inline`, `margin-inline`) from Day 1 eliminates costly layout refactors. |

---

## 5. Material Gaps, Systemic Risks & Mitigation Plan

### Gap 1: Organization Slug Uniqueness & Public Registration Policy
* **Gap Description:** `PRODUCT_SPEC.md` §3 describes multi-company SaaS, while `MASTER_PLAN` §8.2 leaves open whether public self-service registration is permitted or if signup is restricted to invitation-only / sales-demo. Furthermore, organization URL slugs (e.g., `app.domain.com/acme-export`) require a collision-resolution policy.
* **Engineering Impact:** Database unique constraints on `organizations.slug` can fail during registration if duplicate company names exist.
* **Mitigation / Architecture Decision:**
  1. For Phase 0/3, implement an algorithmic slug generator with random suffix collision fallback (e.g., `acme-export-7x9q`).
  2. Maintain a configurable registration flag `ENABLE_PUBLIC_REGISTRATION=true/false` in server configuration so the business owner can toggle self-service vs. demo-only onboarding without code changes.

### Gap 2: Contact Re-Assignment & Ownership Disputes
* **Gap Description:** Under Permission Model B, an employee cannot edit a contact owned by a colleague. If an employee leaves the company or shifts territory, how is contact reassignment requested?
* **Engineering Impact:** If an unassigned employee needs to log urgent meeting notes for a colleague's contact, they might be blocked.
* **Mitigation / Architecture Decision:**
  1. Employees can always record an **Interaction** for any contact in the organization (interactions have `created_by = auth.uid()`), but cannot alter the core **Contact Profile** (phone, email, status) unless assigned.
  2. Display a clear "Request Re-assignment from Manager" button in the read-only view that generates an internal notification/task for Managers/Admins.

### Gap 3: Data Deletion, Archival & GDPR Compliance
* **Gap Description:** The specification mentions deleting contacts and team members, but international export teams subject to EU GDPR or local data laws require clear distinctions between soft deletion (archival) and permanent erasure.
* **Engineering Impact:** Hard cascading deletion (`ON DELETE CASCADE`) on `contacts` would destroy historical `interactions`, `deal_stage_history`, and `activity_logs`, corrupting organizational memory.
* **Mitigation / Architecture Decision:**
  1. Implement **Soft Deletion** via `archived_at TIMESTAMPTZ` for core entities (`contacts`, `external_companies`, `deals`).
  2. Hard deletion is restricted exclusively to Admins via a dedicated, audited privacy purge endpoint.
  3. All analytics and pipeline queries filter `WHERE archived_at IS NULL` by default.

### Gap 4: Timezone Normalization for Follow-ups & Exhibition Schedules
* **Gap Description:** Export sales teams travel internationally across timezones (e.g., an Egyptian exporter at SIAL Paris meeting a German buyer). Tasks scheduled for "Follow up next Tuesday" can trigger false "Overdue" alerts if evaluated in UTC.
* **Engineering Impact:** Task due dates stored as naive timestamps create confusing alerts for distributed teams.
* **Mitigation / Architecture Decision:**
  1. Store all timestamps in PostgreSQL as `TIMESTAMPTZ` (UTC).
  2. Store `timezone` in `profiles` (defaulting to detected browser timezone, fallback to organization default).
  3. "Overdue" status is evaluated relative to the assignee's localized end-of-day (23:59:59 local time).

### Gap 5: Offline Field Capture & Network Resilience
* **Gap Description:** Exhibition halls (e.g., Paris Nord Villepinte, Dubai World Trade Centre) notoriously suffer from saturated cellular networks and intermittent Wi-Fi. If an employee snaps a card and enters notes while offline, navigating away could lose data.
* **Engineering Impact:** Data loss during critical field operations destroys user trust.
* **Mitigation / Architecture Decision:**
  1. The Quick Capture client component automatically mirrors draft state (`original_notes`, base64 image preview thumbnail, timestamp) to browser `sessionStorage` / `IndexedDB`.
  2. If the AI processing call fails due to network disconnection, the UI visibly preserves the image and notes, displaying a "Retry Connection" button without navigating away.

### Gap 6: Denial-of-Wallet & AI Resource Exhaustion
* **Gap Description:** Malicious or runaway client requests to `/api/ai/business-card-extract` could rack up significant OpenAI API bills.
* **Engineering Impact:** Unbounded API usage creates financial vulnerability for the SaaS operator.
* **Mitigation / Architecture Decision:**
  1. Enforce strict server-side rate limits using a sliding-window token bucket (e.g., maximum 30 AI extractions per user per hour, 200 per organization per day in development/pilot).
  2. Image payload size restricted to 10MB before transmission to OpenAI.
  3. Track per-organization token usage in `ai_usage` table to enforce quota ceilings.

---

## 6. Definition of Traceability Compliance

Requirements traceability is considered **fully satisfied** when:
1. Every item in the matrix has a corresponding test file in `tests/` before marking a phase complete.
2. Every database table enforces `organization_id` tenant scoping and matching RLS policies.
3. Every UI route handles `loading`, `empty`, `error`, and `unauthorized` states.
4. No business rules or pricing figures exist in the codebase without explicit `[SPEC]` or `[DECISION]` references.
