# Additional project files — what you need and why

## Essential before the agent starts

| File | Priority | Purpose | Included in this handoff? |
|---|---|---|---|
| `AGENTS.md` | Essential | Persistent rules and project-specific guardrails for the coding agent | Yes — starter version |
| `README.md` | Essential | Project overview, setup instructions and documentation index | Yes — handoff README; expand during Phase 0/1 |
| `docs/product/PRODUCT_SPEC.md` | Essential | Original business requirements and MVP boundaries | Yes — copied from supplied source |
| `docs/product/AI_EXPORT_CRM_MASTER_PLAN.md` | Essential | Architecture, schema, API, AI, security and implementation prompts | Yes — copied from previous plan |
| `docs/design/UI_UX_SPECIFICATION.md` | Essential | Exact design instructions for all pages | Yes |
| `docs/design/DESIGN_TOKENS.json` | Essential | Shared semantic colors, typography, layout and responsive tokens | Yes |
| `docs/design/ROUTE_SCREEN_INVENTORY.csv` | Essential | Route-by-route completeness checklist | Yes |
| `docs/design/USER_FLOWS.md` | Essential | Main user journeys and behavior evidence | Yes |
| `docs/design/EVIDENCE_AND_TRACEABILITY.md` | Essential | Traceability to original specification and open decisions | Yes |
| `docs/design/DESIGN_ACCEPTANCE_CHECKLIST.md` | Essential | What to inspect before approving designs | Yes |
| `docs/agent/DESIGN_IMPLEMENTATION_PROMPT.md` | Essential | The exact design-first prompt to paste into Antigravity | Yes |
| `.env.example` | Essential before development | Names of required environment variables without secrets | Yes — starter only |

## Create during Phase 0 or 1

| File | Why it matters |
|---|---|
| `docs/ARCHITECTURE.md` | Approved application layers, request flow, repository structure and deployment shape |
| `docs/DATABASE_SCHEMA.md` | ERD, columns, constraints, indexes and migrations |
| `docs/SECURITY_MODEL.md` | Tenant isolation, RLS policy map, ownership rules and abuse protections |
| `docs/API_CONTRACTS.md` | Route list, request/response schemas and error conventions |
| `docs/AI_WORKFLOWS.md` | Prompts, structured outputs, validation and failure behavior for the CRM AI |
| `docs/IMPLEMENTATION_LOG.md` | Phase-by-phase changes, tests, known issues and approvals |
| `docs/QA_TEST_PLAN.md` | Unit, integration, RLS, E2E, responsive and accessibility test matrix |
| `docs/OPEN_DECISIONS.md` | Decisions needing product-owner input; do not let the agent invent answers |

## Brand/content assets you should provide when available

- Final product name and logo (SVG preferred; PNG fallback).
- Favicon/app icon and optional monochrome logo variants.
- Approved brand copy and product tagline.
- Real company contact email/address/phone only if intended for publication.
- Approved legal entity and policy text from the appropriate reviewer.
- Confirmed pricing model, prices, seat limits and plan inclusions — do not provide estimates as if approved.
- Actual product screenshots only after screens exist; until then use clearly labelled UI mockups.

## Optional

- Figma file or hand-authored screenshots if you have a precise style reference.
- Approved photography/illustrations for manufacturing/export contexts.
- A short list of pilot customer roles and target device sizes.
- Sample business card images and sample meeting notes with private details removed, for safe fixture testing.

## Do not add yet

- Real customer contact lists or confidential business cards to a public repo.
- API secrets, Supabase credentials, OpenAI keys or production environment files.
- Fabricated testimonials or pricing.
- Gmail/Outlook credentials or buyer-discovery integrations; these are outside MVP scope.

## Recommended repository structure

```text
ai-export-crm/
├── AGENTS.md
├── README.md
├── .env.example
├── .gitignore
├── docs/
│   ├── product/
│   │   ├── PRODUCT_SPEC.md
│   │   └── AI_EXPORT_CRM_MASTER_PLAN.md
│   ├── design/
│   │   ├── UI_UX_SPECIFICATION.md
│   │   ├── DESIGN_TOKENS.json
│   │   ├── ROUTE_SCREEN_INVENTORY.csv
│   │   ├── USER_FLOWS.md
│   │   ├── EVIDENCE_AND_TRACEABILITY.md
│   │   └── DESIGN_ACCEPTANCE_CHECKLIST.md
│   ├── agent/
│   │   └── DESIGN_IMPLEMENTATION_PROMPT.md
│   ├── ARCHITECTURE.md
│   ├── DATABASE_SCHEMA.md
│   ├── SECURITY_MODEL.md
│   ├── API_CONTRACTS.md
│   ├── AI_WORKFLOWS.md
│   ├── QA_TEST_PLAN.md
│   ├── IMPLEMENTATION_LOG.md
│   └── OPEN_DECISIONS.md
├── public/
│   └── brand/                 # approved logo and icon assets
└── src/                       # application code, generated/created in phases
```

The agent should create the Phase 0 architecture documents from the supplied master plan, not duplicate or contradict it.
