# AI Export CRM — Quality Assurance, Test Strategy & Phase Roadmap

**Status:** Phase 0 Discovery & Blueprint  
**Date:** 2026-11-29  
**Version:** 1.0.0  
**Authors:** Senior QA Architect, SaaS Test Lead, Security Reviewer

---

## 1. Executive Summary & Quality Principles

Quality Assurance for **AI Export CRM** is engineered to ensure enterprise reliability, mathematical multi-tenant data segregation, accessible responsive interaction, and fail-safe generative AI workflows.

### Non-Negotiable Quality Rules (per `AGENTS.md`)
1. **Evidence Before Assertions:** Never claim a test, build, migration, or feature succeeded unless it ran and returned exit code 0.
2. **Dual-Path Security Testing:** Every permission rule is tested for both **positive (allowed)** and **negative (denied)** paths.
3. **Multi-Viewport Visual QA:** Every screen layout is tested across desktop (1440px), tablet (1024px), mobile (390px), and compact mobile (320px).
4. **Resilience Testing:** AI timeouts, network glitches, and rate limits must be tested to prove user drafts and card images survive failures.

---

## 2. Phase-by-Phase Roadmap & Dependency Graph

```mermaid
flowchart TD
    P0["Phase 0: Discovery & Blueprint\n(APPROVED BLUEPRINTS & ADRs)"] --> P1["Phase 1: Foundation & Design System\n(Tokens, Layouts, UI Primitives)"]
    P1 --> P2["Phase 2: Public Marketing Site\n(Home, Features, Pricing, Contact)"]
    P1 --> P3["Phase 3: Auth & Tenant Foundation\n(Supabase Auth, SSR, RLS, Org Setup)"]
    P3 --> P4["Phase 4: CRM Shell & Dashboard\n(App Layout, Navigation, Role Views)"]
    P4 --> P5["Phase 5: Lead Capture & AI Review\n(Vision OCR, Notes, Approval Flow)"]
    P5 --> P6["Phase 6: CRM Core & Relationships\n(Contacts, Companies, Requirements)"]
    P6 --> P7["Phase 7: Follow-ups & Email Drafts\n(Tasks, Due Dates, Manual Email Status)"]
    P6 --> P8["Phase 8: Deals & Sales Pipeline\n(7 Stages, Kanban, Stage History)"]
    P7 --> P9["Phase 9: Team, Notifications & Settings\n(Team Invites, Preferences, Alerts)"]
    P8 --> P9
    P9 --> P10["Phase 10: Hardening & Full QA\n(E2E Suites, RLS Audits, a11y WCAG 2.1)"]
    P10 --> P11["Phase 11: Deployment & Pilot Readiness\n(Vercel Deploy, Runbook, Pilot Launch)"]
```

### Detailed Phase Specifications

| Phase | Phase Name | Primary Deliverables | Strict Prerequisite Gates |
| :---: | :--- | :--- | :--- |
| **0** | Discovery & Blueprint | Requirements traceability, ERD, RLS matrix, wireframes, 3 palette previews, ADRs, test plan | Initial repository inspection |
| **1** | Foundation & Design System | Next.js 15+ setup, Tailwind semantic tokens, shadcn/ui components, marketing/app layout shells | Phase 0 Blueprint approval |
| **2** | Public Marketing Website | Home (`/`), Features (`/features`), Pricing (`/pricing`), Contact (`/contact`), Legal placeholders | Phase 1 Design system complete |
| **3** | Auth & Multi-Tenant Foundation | Supabase Auth (SSR cookies), workspace registration, user onboarding, invitation redemption, initial RLS | Phase 1 Foundation complete |
| **4** | CRM App Shell & Dashboard | Responsive CRM sidebar/mobile nav, role-differentiated dashboard widgets (`/app`), global search trigger | Phase 3 Auth & Tenancy complete |
| **5** | Lead Capture & AI Review | Camera/upload capture, private storage, Vision OCR, meeting note organization, human approval flow | Phase 4 App shell complete |
| **6** | Contacts & Relationship CRM | Searchable contacts list, contact profile with Option B permissions, companies directory, timeline | Phase 5 Capture pipeline complete |
| **7** | Follow-ups & Email Drafts | Follow-up center (Today, Upcoming, Overdue), task manager, AI grounded email drafting with manual status | Phase 6 Core CRM complete |
| **8** | Deals & Sales Pipeline | 7-stage kanban & mobile list, deal detail, manual stage transition with immutable `deal_stage_history` | Phase 6 Core CRM complete |
| **9** | Team, Alerts & Settings | Admin team management (`/app/team`), invitation sending, in-app notifications center, org settings | Phase 7 & 8 complete |
| **10**| Hardening, Security & QA | Full Playwright E2E suite, SQL RLS test suite, WCAG 2.1 AA audit, rate limit stress testing | Phases 2–9 feature complete |
| **11**| Deployment & Pilot Readiness | Production Vercel deployment, migration runbook, production smoke test with test organization | Phase 10 QA signoff |

---

## 3. Comprehensive Test Strategy & Matrix

### 3.1 Unit Testing (Vitest)
* **Scope:** Pure functions, domain calculations, Zod validation schemas, state machines.
* **Key Test Suites:**
  1. `validation-schemas.test.ts`: Validates correct, missing, and adversarial payloads for all API and AI schemas.
  2. `task-rules.test.ts`: Tests overdue task logic across international timezones (UTC, CET, EST, AST).
  3. `deal-stages.test.ts`: Verifies strict sequential stage progression rules and won/lost validation.
  4. `token-parser.test.ts`: Verifies invitation token hashing and expiry verification.
  5. `duplicate-finder.test.ts`: Tests normalized email and phone matching algorithms.

### 3.2 Integration Testing (Vitest + Supabase Mock)
* **Scope:** Application use cases orchestrating multiple repositories and adapters.
* **Key Test Suites:**
  1. `approve-capture-proposal.test.ts`: Tests the multi-table transactional creation of Contact, Company, Interaction, and Buyer Requirements. Verifies atomic rollback on simulated database failure.
  2. `upload-attachment.test.ts`: Tests file size enforcement (10MB limit), MIME type whitelisting, and tenant path generation.
  3. `change-deal-stage.test.ts`: Tests deal stage update and verifies corresponding row insertion in `deal_stage_history`.
  4. `ai-adapter-resilience.test.ts`: Tests exponential backoff retries on OpenAI 429/503 status and verifies graceful fallback on timeout.

### 3.3 Database & RLS Security Testing (SQL / pgTAP)
* **Scope:** Native PostgreSQL queries executing directly against database tables with simulated user contexts.
* **Mandatory RLS Test Matrix:**

| Test Case ID | Test Description | Executing Role | Expected Result |
| :--- | :--- | :--- | :--- |
| **RLS-01** | Anonymous user queries `contacts` | Anonymous | 0 rows returned (SELECT denied) |
| **RLS-02** | User in Org A queries `contacts` in Org B | Authenticated (Org A) | 0 rows returned (Tenant isolation verified) |
| **RLS-03** | User in Org A attempts INSERT into Org B | Authenticated (Org A) | Query fails / RLS WITH CHECK violation |
| **RLS-04** | Employee queries contacts in own organization | Employee (Option B) | Returns all contacts in own organization |
| **RLS-05** | Employee updates contact assigned to self | Employee (Assigned) | 1 row updated (SUCCESS) |
| **RLS-06** | Employee updates contact assigned to colleague | Employee (Unassigned)| 0 rows updated / RLS denied |
| **RLS-07** | Manager updates contact assigned to employee | Manager | 1 row updated (SUCCESS) |
| **RLS-08** | Employee attempts to modify `deal_stage_history` | Employee | ERROR: UPDATE on `deal_stage_history` denied |
| **RLS-09** | User attempts to read storage object of another org | Authenticated (Org A) | Storage RLS access denied |

### 3.4 End-to-End Testing (Playwright)
* **Scope:** Full user journeys executed in headless Chromium, WebKit (Safari), and Mobile Viewport (iPhone 14 / Pixel 7).
* **Core Automated E2E Workflows:**
  1. **E2E-01: Organization Registration & Onboarding:** Visitor registers, creates workspace, invites employee, employee accepts invite.
  2. **E2E-02: Mobile Quick Capture Journey:** Simulates camera upload of business card, note entry, AI organization, duplicate detection review, editing, and approval.
  3. **E2E-03: Contact Management & Option B Editing:** Employee A logs in, views Employee B's contact (read-only verified), views own contact (editing verified).
  4. **E2E-04: Follow-up & AI Email Drafting:** Employee opens contact, generates draft, edits text, clicks copy, marks manually sent, records manual reply.
  5. **E2E-05: Sales Pipeline Management:** Manager opens pipeline, moves deal to Negotiation, moves to Closed Won, verifies stage history modal.

### 3.5 Visual & Accessibility Testing (WCAG 2.1 AA)
* Automated accessibility scanning using `@axe-core/playwright` on all 34 routes.
* Zero critical or serious accessibility violations permitted.
* Keyboard navigation verified for all interactive flows (modal traps, tab indexing, visible focus rings).
* Contrast ratio verification: minimum 4.5:1 for normal body text; minimum 3:1 for large headers and interactive components.

---

## 4. Definition of Done (DoD)

### Phase-Level Definition of Done
A development phase is officially marked **COMPLETE** only when:
1. All functional requirements allocated to the phase are implemented according to the architectural blueprints.
2. 100% of unit, integration, and RLS tests for the phase pass with exit code 0.
3. TypeScript compiler (`tsc --noEmit`) passes with zero errors under strict mode (`noImplicitAny`, `strictNullChecks`).
4. ESLint passes with zero warnings or errors.
5. All UI routes render cleanly across mobile (390px) and desktop (1440px) with no layout overflow.
6. A formal Completion Report (per Section 25 of Master Plan) is generated and committed to `docs/IMPLEMENTATION_LOG.md`.
7. Engineering stops and waits for explicit product owner approval before starting the subsequent phase.

### MVP Release Definition of Done
The product is ready for commercial pilot release when:
1. All 11 phases satisfy their individual Definitions of Done.
2. All items in the MVP Acceptance Checklist (`MASTER_PLAN.md` §24) pass verification.
3. No critical security, multi-tenancy, or data-integrity vulnerabilities remain unresolved.
4. Pilot deployment is verified with an isolated test organization on production infrastructure.
