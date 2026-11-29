# AI Export CRM — Technical Architecture Blueprint

**Status:** Phase 0 Discovery & Blueprint  
**Date:** 2026-11-29  
**Version:** 1.0.0  
**Authors:** Senior Product Architect, SaaS Engineer, Security Engineer

---

## 1. Architectural Style & System Paradigm

AI Export CRM is architected as a **Modular Monolith** built on **Next.js App Router (React 19 Server Components, TypeScript Strict Mode)**, backed by **Supabase (Managed PostgreSQL, Supabase Auth, Supabase Storage)** and the **OpenAI Responses API**.

### 1.1 Guiding Architectural Principles

1. **Modular Monolith over Microservices:** A single deployable codebase minimizes operational overhead, avoids distributed transaction complexity, simplifies local developer workflow, and eliminates network latency between internal services while strictly preserving clean domain boundaries.
2. **Server-First by Default:** All page routes are React Server Components (RSC) by default, rendering zero client bundle overhead for static markup and securely fetching data server-side. Client components (`"use client"`) are restricted strictly to interactive leaf nodes (forms, dialogs, camera streams, tab switches).
3. **Defense-in-Depth Authorization:** Security is never delegated solely to UI hiding or route handlers. Authorization is enforced across three mandatory tiers:
   - **Tier 1 (Edge/Middleware):** Verified session presence and route protection.
   - **Tier 2 (Server Use Cases):** Explicit role verification, organization membership resolution, and business-rule validation.
   - **Tier 3 (Database Engine):** PostgreSQL Row Level Security (RLS) guaranteeing that queries execute under user context and cannot breach tenant boundaries even if application code is compromised.
4. **Isolated AI Provider Layer:** The product AI provider (OpenAI API) is strictly decoupled from the coding environment (Google Antigravity / Gemini). All AI calls are server-side only, enforce strict JSON schemas via Zod, and treat user inputs as untrusted data.
5. **RTL and Localization Readiness:** The design system and layout architecture leverage CSS logical properties (`margin-inline`, `padding-inline`, `inset-inline-start`) and structured localization keys, allowing future Arabic enablement without refactoring page layouts.

---

## 2. High-Level System Architecture Diagram

```mermaid
flowchart TB
    subgraph Clients["Client Access Tier"]
        MobileBrowser["Mobile Web Browser\n(Field Export Specialist)"]
        DesktopBrowser["Desktop Web Browser\n(Manager / Admin)"]
    end

    subgraph EdgeTier["Vercel Edge & CDN Tier"]
        EdgeRouter["Vercel Edge Network\n(TLS Termination, Edge Middleware, Static Caching)"]
    end

    subgraph NextApp["Next.js App Router Monolith (Node.js Serverless)"]
        subgraph Presentation["Presentation Layer"]
            MktApp["(marketing) Routes\n(Public SSR)"]
            AuthApp["(auth) Routes\n(SSR Forms)"]
            WorkApp["(workspace) Routes\n(Protected RSC / Islands)"]
        end

        subgraph Boundary["API & Route Handlers"]
            ApiRoutes["/api/* Route Handlers\n(Zod Validation, Session Check, Rate Limiter)"]
        end

        subgraph Application["Application Layer (Use Cases)"]
            AuthUC["Auth & Org Use Cases"]
            CaptureUC["Capture & Approval Use Cases"]
            CrmUC["Contact & Company Use Cases"]
            PipelineUC["Deal & Pipeline Use Cases"]
            TaskUC["Task & Follow-up Use Cases"]
            AiUC["AI Orchestration Use Cases"]
        end

        subgraph Domain["Domain & Policy Layer"]
            Permissions["RBAC & Ownership Policies"]
            ValidationSchemas["Zod Validation Schemas"]
            DomainEntities["Domain Types & State Machines"]
        end

        subgraph Infrastructure["Infrastructure & Adapters"]
            SupabaseServerClient["Supabase SSR Client\n(User Scoped via Cookies)"]
            SupabaseAdminClient["Supabase Service Client\n(Restricted Admin Jobs Only)"]
            OpenAiAdapter["OpenAI Responses Adapter\n(Structured Outputs)"]
        end
    end

    subgraph SupabasePlatform["Supabase Managed Cloud / PostgreSQL"]
        SupaAuth["Supabase Auth Service\n(GoTrue, JWT, Cookie Sessions)"]
        PostgresDB[("PostgreSQL Database Engine\n• RLS Enforcement\n• Tenant Isolation\n• Relational Tables & Triggers")]
        SupaStorage["Supabase Private Storage\n(Encrypted Buckets: business-cards, attachments)"]
    end

    subgraph ExternalServices["External AI Services"]
        OpenAiAPI["OpenAI API\n(gpt-4o-mini / gpt-4o Vision & Responses)"]
    end

    %% Flows
    MobileBrowser -->|HTTPS / WSS| EdgeRouter
    DesktopBrowser -->|HTTPS / WSS| EdgeRouter

    EdgeRouter --> Presentation
    EdgeRouter --> Boundary

    Presentation --> Application
    Boundary --> Application

    Application --> Domain
    Application --> Infrastructure

    Infrastructure --> SupabaseServerClient
    Infrastructure --> OpenAiAdapter

    SupabaseServerClient -->|Authenticated Session| SupaAuth
    SupabaseServerClient -->|User-Scoped Queries + RLS| PostgresDB
    SupabaseServerClient -->|Tenant-Scoped Private URLs| SupaStorage

    OpenAiAdapter -->|TLS HTTPS / API Key| OpenAiAPI
```

---

## 3. Layered Request & Authorization Flow

```mermaid
sequenceDiagram
    autonumber
    actor User as Field Specialist (Browser)
    participant MW as Middleware / Edge Proxy
    participant RSC as Next.js Server Component / Route Handler
    participant UC as Application Use Case
    participant SupaSSR as Supabase SSR Client
    participant DB as PostgreSQL (RLS Active)
    participant AI as OpenAI Responses API

    User->>MW: POST /api/ai/business-card-extract (with auth cookies + image)
    MW->>MW: Check session cookie presence & rate limits
    MW->>RSC: Forward request to Route Handler
    
    RSC->>SupaSSR: supabase.auth.getUser()
    SupaSSR-->>RSC: Return verified User Claims (auth.uid)
    
    RSC->>UC: Execute extractBusinessCard(userId, orgId, imagePayload)
    UC->>UC: Validate payload against Zod schema (Max 10MB, valid MIME)
    UC->>UC: Verify active membership in orgId for userId
    
    UC->>AI: Call OpenAI Responses API with Structured Output Schema
    AI-->>UC: Return JSON: { name, company, email, phone, confidence }
    
    UC->>UC: Validate raw AI response against BusinessCardExtractionV1 schema
    UC->>SupaSSR: Insert into `ai_proposals` table (status: pending_review)
    SupaSSR->>DB: INSERT INTO ai_proposals ... (passes RLS: org member)
    DB-->>SupaSSR: Proposal persisted (id: uuid)
    
    UC-->>RSC: Return Proposal ViewModel
    RSC-->>User: 200 OK: { data: proposal } (Requires Human Approval)
```

---

## 4. Repository Folder Layout Adapted to Current State

The repository currently contains an untouched reference pack (`AI_Export_CRM_Design_Handoff_Pack/`), root documentation (`docs/`), `.env.example`, `AGENTS.md`, and `README.md`.

Below is the definitive structural blueprint for the codebase as feature phases begin:

```text
ai-export-crm/
├── .env.example                               # Environment variable names and documentation (NO secrets)
├── .gitignore                                 # Git ignore patterns (node_modules, .next, .env.local)
├── AGENTS.md                                  # Persistent agent instructions and engineering guardrails
├── README.md                                  # Repository overview and setup guide
├── package.json                               # Dependencies, scripts, and package manager configuration
├── tsconfig.json                              # Strict TypeScript configuration
├── next.config.ts                             # Next.js 15+ configuration
├── tailwind.config.ts                         # Tailwind CSS styling and theme configuration
├── postcss.config.mjs                         # PostCSS plugins
│
├── docs/                                      # Phase 0 Architecture & Engineering Blueprints
│   ├── ARCHITECTURE.md                        # (This file) Complete technical architecture
│   ├── REQUIREMENTS_TRACEABILITY.md           # End-to-end requirements matrix & risk analysis
│   ├── DATABASE_SCHEMA.md                     # Database ERD, tables, FK consistency, and RLS matrix
│   ├── UI_SPECIFICATION.md                    # Page wireframes, states, and 3-palette previews
│   ├── AI_WORKFLOWS.md                        # AI sequence flows, prompt guards, and Zod schemas
│   ├── API_CONTRACTS.md                       # Complete REST API specifications & error envelopes
│   ├── SECURITY_MODEL.md                      # STRIDE threat model, tenant isolation, and secret hygiene
│   ├── QA_TEST_PLAN.md                        # Verification matrix, test strategies, and DoD
│   ├── OPEN_DECISIONS.md                      # Comprehensive decision log and recommendations
│   ├── IMPLEMENTATION_LOG.md                  # Phase-by-phase execution tracking
│   │
│   ├── decisions/                             # Architecture Decision Records (ADRs)
│   │   ├── ADR-0001-modular-monolith-nextjs-supabase.md
│   │   ├── ADR-0002-multi-tenant-rls-and-tenant-key-strategy.md
│   │   ├── ADR-0003-server-side-openai-structured-outputs.md
│   │   ├── ADR-0004-design-palette-options-and-token-architecture.md
│   │   └── ADR-0005-contact-permission-model-and-data-boundaries.md
│   │
│   ├── product/                               # Handoff product specifications
│   │   ├── PRODUCT_SPEC.md
│   │   └── AI_EXPORT_CRM_MASTER_PLAN.md
│   │
│   └── design/                                # Handoff design tokens and assets
│       ├── UI_UX_SPECIFICATION.md
│       ├── DESIGN_TOKENS.json
│       ├── ROUTE_SCREEN_INVENTORY.csv
│       ├── USER_FLOWS.md
│       ├── EVIDENCE_AND_TRACEABILITY.md
│       └── DESIGN_ACCEPTANCE_CHECKLIST.md
│
├── src/                                       # Application Source Code (Phased Delivery)
│   ├── app/                                   # Next.js App Router Structure
│   │   ├── (marketing)/                       # Public Marketing Route Group
│   │   │   ├── layout.tsx                     # Marketing header & footer shell
│   │   │   ├── page.tsx                       # Home page (/)
│   │   │   ├── features/page.tsx              # Features page (/features)
│   │   │   ├── pricing/page.tsx               # Pricing page (/pricing)
│   │   │   ├── contact/page.tsx               # Contact & Demo page (/contact)
│   │   │   ├── privacy/page.tsx               # Privacy policy (/privacy)
│   │   │   └── terms/page.tsx                 # Terms of service (/terms)
│   │   │
│   │   ├── (auth)/                            # Authentication Route Group
│   │   │   ├── layout.tsx                     # Auth card container shell
│   │   │   ├── login/page.tsx                 # Sign in (/login)
│   │   │   ├── register/page.tsx              # Organization registration (/register)
│   │   │   ├── forgot-password/page.tsx       # Password recovery request (/forgot-password)
│   │   │   ├── reset-password/page.tsx        # Password update (/reset-password)
│   │   │   └── invite/[token]/page.tsx        # Team invitation acceptance (/invite/[token])
│   │   │
│   │   ├── (workspace)/app/                   # Authenticated CRM Application Shell
│   │   │   ├── layout.tsx                     # CRM Desktop sidebar, topbar & Mobile bottom nav
│   │   │   ├── page.tsx                       # Role-differentiated dashboard (/app)
│   │   │   ├── capture/
│   │   │   │   └── new/page.tsx               # Quick Lead Capture wizard (/app/capture/new)
│   │   │   ├── contacts/
│   │   │   │   ├── page.tsx                   # Contacts directory (/app/contacts)
│   │   │   │   └── [id]/page.tsx              # Contact profile & history (/app/contacts/[id])
│   │   │   ├── companies/
│   │   │   │   ├── page.tsx                   # External companies list (/app/companies)
│   │   │   │   └── [id]/page.tsx              # Company details (/app/companies/[id])
│   │   │   ├── interactions/
│   │   │   │   ├── page.tsx                   # Interactions log (/app/interactions)
│   │   │   │   └── [id]/page.tsx              # Interaction detail (/app/interactions/[id])
│   │   │   ├── follow-ups/page.tsx            # Follow-ups command center (/app/follow-ups)
│   │   │   ├── tasks/
│   │   │   │   ├── page.tsx                   # Tasks list (/app/tasks)
│   │   │   │   └── [id]/page.tsx              # Task detail (/app/tasks/[id])
│   │   │   ├── email-drafts/
│   │   │   │   ├── page.tsx                   # Email drafts list (/app/email-drafts)
│   │   │   │   └── [id]/page.tsx              # Email draft editor (/app/email-drafts/[id])
│   │   │   ├── pipeline/page.tsx              # Sales pipeline kanban & list (/app/pipeline)
│   │   │   ├── deals/[id]/page.tsx            # Deal details & stage history (/app/deals/[id])
│   │   │   ├── team/page.tsx                  # Team management & invitations (/app/team)
│   │   │   ├── notifications/page.tsx         # In-app notifications center (/app/notifications)
│   │   │   └── settings/page.tsx              # Workspace & profile settings (/app/settings)
│   │   │
│   │   ├── api/                               # Next.js Route Handlers
│   │   │   ├── auth/callback/route.ts         # Supabase Auth PKCE cookie exchange
│   │   │   ├── organizations/route.ts         # Workspace creation & current org info
│   │   │   ├── invitations/route.ts           # Admin invitation sending & listing
│   │   │   ├── invitations/accept/route.ts    # Invitation redemption
│   │   │   ├── contacts/route.ts              # Contact list/create
│   │   │   ├── contacts/[id]/route.ts         # Contact read/update
│   │   │   ├── contacts/[id]/assign/route.ts  # Contact assignment management
│   │   │   ├── companies/route.ts             # Company list/create
│   │   │   ├── companies/[id]/route.ts        # Company read/update
│   │   │   ├── interactions/route.ts          # Interaction list/create
│   │   │   ├── tasks/route.ts                 # Task list/create
│   │   │   ├── tasks/[id]/route.ts            # Task status & completion update
│   │   │   ├── deals/route.ts                 # Deal list/create
│   │   │   ├── deals/[id]/stage/route.ts      # Manual stage update & history append
│   │   │   ├── email-drafts/route.ts          # Email drafts CRUD
│   │   │   ├── attachments/upload/route.ts    # Private attachment pre-signed URL handler
│   │   │   ├── ai/business-card-extract/route.ts # AI card OCR extraction
│   │   │   ├── ai/organize-meeting/route.ts   # AI meeting notes organization
│   │   │   ├── ai/email-draft/route.ts        # AI grounded email drafting
│   │   │   ├── ai/relationship-summary/route.ts # AI relationship timeline summary
│   │   │   ├── ai/proposals/[id]/approve/route.ts # Transactional approval
│   │   │   ├── ai/proposals/[id]/reject/route.ts  # Proposal rejection
│   │   │   ├── dashboard/summary/route.ts     # Role-aware dashboard aggregation
│   │   │   └── search/route.ts                # Permission-aware global search
│   │   │
│   │   ├── 403/page.tsx                       # Forbidden error state
│   │   ├── not-found.tsx                      # 404 Not Found state
│   │   ├── error.tsx                          # Runtime segment error boundary
│   │   ├── global-error.tsx                   # Root error boundary
│   │   └── layout.tsx                         # Root HTML shell, fonts & providers
│   │
│   ├── components/                            # Reusable UI Component Library
│   │   ├── ui/                                # Core primitives (Button, Input, Dialog, etc.)
│   │   ├── layout/                            # Desktop sidebar, topbar, mobile nav
│   │   ├── marketing/                         # Landing sections, pricing cards, hero
│   │   ├── crm/                               # Contact cards, timeline, status badges
│   │   ├── capture/                           # Camera preview, OCR editor, duplicate banner
│   │   ├── pipeline/                          # Pipeline board, stage column, stage history
│   │   └── feedback/                          # Skeletons, empty states, error fallbacks
│   │
│   ├── features/                              # Feature-Sliced State & Client Hooks
│   │   ├── auth/hooks/useAuthSession.ts
│   │   ├── capture/hooks/useQuickCapture.ts
│   │   ├── contacts/hooks/useContactsFilter.ts
│   │   └── pipeline/hooks/usePipelineBoard.ts
│   │
│   ├── server/                                # Server-Side Application & Domain Logic
│   │   ├── use-cases/                         # Pure orchestrators (e.g. approve-capture.ts)
│   │   ├── domain/                            # Business entities, state machines & rules
│   │   ├── repositories/                      # Supabase data access layer
│   │   └── policies/                          # Permission evaluation helpers (RBAC)
│   │
│   ├── lib/                                   # Shared Infrastructure & Utilities
│   │   ├── supabase/
│   │   │   ├── client.ts                      # Browser Supabase client
│   │   │   ├── server.ts                      # Next.js SSR Server Supabase client
│   │   │   └── middleware.ts                  # Session refresh proxy helper
│   │   ├── openai/
│   │   │   └── client.ts                      # OpenAI client with structured output schemas
│   │   ├── validation/                        # Zod schemas (API, AI, forms)
│   │   ├── rate-limit/                        # In-memory / KV token bucket rate limiter
│   │   └── utils/                             # Formatting, date helpers, cn() utility
│   │
│   ├── types/                                 # Global TypeScript definitions
│   │   ├── database.types.ts                  # Supabase generated database types
│   │   ├── domain.types.ts                    # Application domain interfaces
│   │   └── ai.types.ts                        # Versioned AI input/output schemas
│   │
│   └── styles/
│       └── globals.css                        # Tailwind directives & CSS variables
│
├── supabase/                                  # Local Supabase & Database Assets
│   ├── config.toml                            # Supabase CLI local configuration
│   ├── migrations/                            # Versioned SQL migrations (0001_initial.sql)
│   ├── seed.sql                               # Safe development seed fixtures
│   └── tests/                                 # pgTAP / SQL-level RLS security tests
│
└── tests/                                     # Automated Test Suites
    ├── unit/                                  # Pure logic, schemas, domain rules (Vitest)
    ├── integration/                           # Use cases with database mocks (Vitest)
    └── e2e/                                   # Full browser workflows (Playwright)
```

---

## 5. Technology Stack Specifications & Version Alignment

| Component | Selected Technology | Verified Version Range | Architectural Rationale |
| :--- | :--- | :--- | :--- |
| **Framework** | Next.js App Router | `^15.1.0` (React 19) | Native React Server Components, server actions, route handlers, async cookies API |
| **Language** | TypeScript Strict | `^5.7.0` | Zero `any` policy, type safety from DB schema to frontend forms |
| **Styling** | Tailwind CSS + CSS Variables | `^3.4.0` | Semantic token-driven design system with instant palette switching |
| **UI Primitives** | Radix UI / shadcn/ui | Latest stable | WAI-ARIA compliant accessible dialogs, dropdowns, popovers, tabs |
| **Icons** | Lucide React | `^0.460.0` | Cohesive, lightweight icon family |
| **Database** | Supabase Managed PostgreSQL | PostgreSQL 15+ | Relational integrity, JSONB support, row-level security (RLS) |
| **Authentication** | Supabase Auth (`@supabase/ssr`) | Latest stable (`^0.5.0`) | Cookie-based SSR sessions, PKCE flow, verified server claims |
| **File Storage** | Supabase Storage | S3-compatible | Tenant-scoped encrypted private buckets, pre-signed upload URLs |
| **AI Runtime** | OpenAI Responses API | `openai ^4.75.0` | Structured JSON outputs guaranteed by strict schema; Vision OCR |
| **Validation** | Zod | `^3.24.0` | Runtime payload parsing, API contracts, AI response verification |
| **Unit Testing** | Vitest | `^2.1.0` | Ultra-fast ESM-native test runner compatible with Vite/Next |
| **E2E Testing** | Playwright | `^1.49.0` | Cross-browser testing (Chromium, WebKit, Mobile Safari, Firefox) |
| **Deployment** | Vercel | Production Edge | Seamless App Router optimization, automated preview environments |

---

## 6. Scalability & Operational Evolution

While the MVP is constructed as a modular monolith, its clean layering guarantees an effortless future migration path:

1. **Database Decoupling:** Repositories in `src/server/repositories/` abstract Supabase queries. If scale demands direct pooled connections (e.g. Prisma or PgBouncer), only the repository implementations change; use cases remain untouched.
2. **Background Processing:** Long-running jobs (bulk report generation, heavy OCR jobs) can be extracted into a serverless queue (e.g., Inngest or Upstash QStash) without altering domain models.
3. **Read Replicas:** The read/write separation in use cases allows routing analytics and reporting queries to PostgreSQL read replicas seamlessly.
