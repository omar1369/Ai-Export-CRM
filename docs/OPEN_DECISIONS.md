# AI Export CRM — Central Unresolved Decision Log

**Status:** Phase 0 Discovery & Blueprint  
**Date:** 2026-11-29  
**Version:** 1.0.0  
**Authors:** Senior Product Architect, SaaS Engineer, UX Lead

---

## 1. Executive Summary & Governance Policy

In accordance with `AGENTS.md` and Section 26 of the Master Plan, **engineering must never invent business policies, commercial pricing, brand names, legal claims, or customer quotas**.

This document serves as the single source of truth for all pending product decisions. Every unresolved item is recorded with its context, evaluated alternatives, and an engineering-recommended option.

**Blocking Assessment:** None of the pending decisions below block the completion of Phase 0 or the commencement of Phase 1 foundation development. All items are architecturally isolated behind configuration flags, semantic design tokens, or content placeholders.

---

## 2. Comprehensive Decision Log

### DEC-01: Final Product Brand Name & Public Domain
* **Status:** `PENDING PRODUCT OWNER APPROVAL`
* **Relevant Phases:** Phase 1 (Metadata), Phase 2 (Public Marketing Website), Phase 11 (Deployment)
* **Context:** The product currently operates under the working title **AI Export CRM**. A finalized commercial brand name and production domain (e.g. `exportdesk.com`, `tradewave.ai`) are needed prior to public deployment.
* **Options Evaluated:**
  1. *Option A:* Retain "AI Export CRM" as the commercial brand name.
  2. *Option B:* Adopt a concise, premium B2B moniker (e.g., "Global Trade Desk", "ExportDesk", "Vanguard Export").
  3. *Option C:* Operate with a placeholder variable (`NEXT_PUBLIC_APP_NAME="AI Export CRM"`) throughout development.
* **Recommended Option:** **Option C** for Phases 1–10. Abstract all occurrences of the brand name behind a single configuration variable `APP_CONFIG.brandName`. The owner can approve the final brand name anytime before public release with zero code refactoring.
* **Architectural Blocking Status:** Non-blocking.

---

### DEC-02: Final Brand Logo, Iconography & Vector Assets
* **Status:** `PENDING PRODUCT OWNER APPROVAL`
* **Relevant Phases:** Phase 1 (Design System), Phase 2 (Marketing Site), Phase 4 (CRM Shell)
* **Context:** Production vector logos (SVG full lockup, square icon, monochrome variant, favicon) are pending creative handoff.
* **Options Evaluated:**
  1. *Option A:* Wait for graphic designer before starting frontend.
  2. *Option B:* Create a clean, restrained geometric SVG monogram (an abstract globe and trade desk symbol) labeled as an internal prototype mark in `public/brand/logo.svg`.
* **Recommended Option:** **Option B**. Use a clean geometric SVG placeholder. Replace with official vector assets when delivered by the owner.
* **Architectural Blocking Status:** Non-blocking.

---

### DEC-03: Final Visual Design Palette Selection
* **Status:** `PENDING PRODUCT OWNER APPROVAL`
* **Relevant Phases:** Phase 1 (Design System), Phase 2 (Marketing), Phase 4 (Workspace)
* **Context:** Three high-end palettes have been fully designed and evaluated in `docs/UI_SPECIFICATION.md`:
  - **Option 1: Royal Amethyst** (Prestige, luxury export, international distinction)
  - **Option 2: Burgundy & Champagne** (Heritage manufacturing, diplomatic trade desk, warmth)
  - **Option 3: Graphite & Electric Lime** (High-velocity, modern logistics, field sales energy)
  - *(Baseline Reference: Global Trade Desk — warm ivory, deep navy, teal, amber)*
* **Recommended Option:** Present all three options alongside the baseline Global Trade Desk token set to the owner for visual selection. Decouple components using CSS variable tokens (`--primary`, `--canvas`, `--surface`). The owner can select a palette at any time by updating a single CSS file.
* **Architectural Blocking Status:** Non-blocking.

---

### DEC-04: Theme Default (Light-First vs. Dual Theme Toggle)
* **Status:** `PENDING PRODUCT OWNER APPROVAL`
* **Relevant Phases:** Phase 1 (Design System), Phase 4 (Workspace Shell)
* **Context:** Export specialists frequently work outdoors or in brightly lit exhibition halls (requiring high-contrast light mode), while desk-bound managers may prefer dark mode for evening administrative reviews.
* **Options Evaluated:**
  1. *Option A:* Light-first only at launch; no theme toggle.
  2. *Option B:* Light-first default with an accessible theme toggle (Light / Dark / System) in settings.
* **Recommended Option:** **Option B**. Architect semantic CSS tokens with light and dark mode mappings from Day 1. Default to Light-first, allowing users to toggle preference in profile settings.
* **Architectural Blocking Status:** Non-blocking.

---

### DEC-05: Public Registration Policy (Self-Service vs. Invitation / Demo-Only)
* **Status:** `PENDING PRODUCT OWNER APPROVAL`
* **Relevant Phases:** Phase 2 (Marketing CTAs), Phase 3 (Auth & Onboarding)
* **Context:** Does the company allow any website visitor to register a workspace (`/register`), or is MVP onboarding strictly gated by sales demos or admin invitations?
* **Options Evaluated:**
  1. *Option A:* Unrestricted self-service registration.
  2. *Option B:* Demo-request / Invitation-only onboarding.
  3. *Option C:* Configurable hybrid gated by environment variable `ENABLE_PUBLIC_REGISTRATION=true/false`.
* **Recommended Option:** **Option C**. Implement self-service workspace creation in Phase 3, but gate the public route behind `ENABLE_PUBLIC_REGISTRATION`. If false, visitors are redirected to `/contact` to request a demo.
* **Architectural Blocking Status:** Non-blocking.

---

### DEC-06: Commercial Pricing Tiers, Quotas & Seat Limits
* **Status:** `PENDING PRODUCT OWNER APPROVAL`
* **Relevant Phases:** Phase 2 (Pricing Page), Phase 9 (Billing Architecture)
* **Context:** Specific subscription prices, seat tiers, and AI extraction quotas are not finalized. Fabricating pricing on marketing pages is strictly prohibited by `AGENTS.md`.
* **Options Evaluated:**
  1. *Option A:* Omit the `/pricing` page entirely.
  2. *Option B:* Publish `/pricing` with tier names ("Starter", "Professional", "Enterprise"), feature checklists, and prominent "Contact Sales / Request Pricing" buttons without unverified dollar amounts.
* **Recommended Option:** **Option B**. Displays commercial structure without making unverified price commitments.
* **Architectural Blocking Status:** Non-blocking.

---

### DEC-07: Public Contact Form Recipient & Inbound Lead Destination
* **Status:** `PENDING PRODUCT OWNER APPROVAL`
* **Relevant Phases:** Phase 2 (Contact Page)
* **Context:** Submissions on `/contact` must be routed to a real inbox or internal CRM queue.
* **Options Evaluated:**
  1. *Option A:* Store submissions in an internal database table (`inbound_inquiries`) and display an admin notification.
  2. *Option B:* Forward inquiries via Resend / SendGrid to a designated sales email.
* **Recommended Option:** **Option A** for Phase 2. Store all inquiries securely in PostgreSQL with status tracking. Add email forwarding as soon as the owner provides a validated destination email.
* **Architectural Blocking Status:** Non-blocking.

---

### DEC-08: Legal Copy (Privacy Policy, Terms of Service, Retention Schedules)
* **Status:** `PENDING PRODUCT OWNER APPROVAL`
* **Relevant Phases:** Phase 2 (Legal Pages)
* **Context:** Legal terms require formal counsel review, particularly regarding GDPR, cross-border data transfers, and AI processing disclosures.
* **Options Evaluated:**
  1. *Option A:* Leave routes 404 until counsel approves.
  2. *Option B:* Deploy structured legal draft templates with a prominent banner: *"Notice: This document is an initial draft pending formal legal counsel review."*
* **Recommended Option:** **Option B**. Fulfills route inventory completeness while maintaining total legal honesty.
* **Architectural Blocking Status:** Non-blocking.

---

### DEC-09: Production AI Model ID & Vision Fallback
* **Status:** `PENDING PRODUCT OWNER APPROVAL`
* **Relevant Phases:** Phase 5 (Lead Capture & AI)
* **Context:** OpenAI model pricing and performance evolve. Multimodal OCR requires vision capabilities (`gpt-4o` or `gpt-4o-mini`).
* **Options Evaluated:**
  1. *Option A:* Hardcode model string in code.
  2. *Option B:* Inject model identifiers via environment variables (`OPENAI_MODEL_VISION=gpt-4o-mini`, `OPENAI_MODEL_TEXT=gpt-4o-mini`).
* **Recommended Option:** **Option B**. Allows the owner to adjust model selection and optimize costs dynamically without code redeployment.
* **Architectural Blocking Status:** Non-blocking.

---

### DEC-10: Contact Re-Assignment Request Workflow
* **Status:** `PENDING PRODUCT OWNER APPROVAL`
* **Relevant Phases:** Phase 6 (Contacts & CRM)
* **Context:** Under Option B, an employee cannot edit a contact owned by a colleague. If an employee needs reassignment, how should the workflow proceed?
* **Options Evaluated:**
  1. *Option A:* Out-of-band communication only (email/Slack to manager).
  2. *Option B:* An in-app "Request Reassignment" button that creates an administrative task/notification for Managers.
* **Recommended Option:** **Option B**. Enhances collaboration without violating ownership boundaries.
* **Architectural Blocking Status:** Non-blocking.
