# AI Export CRM — Implementation & Governance Log

This document records the official phase-by-phase completion reports, architectural audits, and governance approvals for **AI Export CRM**.

---

## Phase 0 — Discovery, Architecture Blueprint & Governance Review

**PHASE:** Phase 0 — Discovery, Architecture & Design Blueprint  
**STATUS:** COMPLETE  
**DATE:** 2026-11-29  
**LEAD ARCHITECT / REVIEWER:** Senior Product Architect, SaaS Engineer, UX Lead, Security Engineer  

### 1. Summary
Conducted comprehensive codebase and specification discovery for the AI Export CRM repository. Evaluated the original product specification (`PRODUCT_SPEC.md`), master implementation plan (`AI_EXPORT_CRM_MASTER_PLAN.md`), design system specification (`UI_UX_SPECIFICATION.md`), route inventory (`ROUTE_SCREEN_INVENTORY.csv`), and persistent agent instructions (`AGENTS.md`).

Produced all mandatory architectural blueprints, database ERDs, tenant-key strategies, composite foreign-key consistency rules, PostgreSQL Row Level Security (RLS) permission matrices, full route and screen wireframe descriptions, three candidate design palette specifications, versioned AI structured output contracts, API conventions, STRIDE security threat models, a multi-phase QA test plan, and a central decision log.

Zero product feature code was written. No destructive modifications were made. The repository is completely prepped for Phase 1 (Foundation & Design System) upon product owner approval.

---

### 2. Files Created
1. `docs/REQUIREMENTS_TRACEABILITY.md`: Comprehensive traceability matrix mapping every functional requirement to source sections, routes, data entities, and verification tests; isolates confirmed facts from engineering assumptions; documents material gaps and mitigations.
2. `docs/ARCHITECTURE.md`: High-level system architecture diagrams, request processing flows, layered responsibilities, adapted repository folder layout, and technology stack specifications.
3. `docs/DATABASE_SCHEMA.md`: Complete 18-table relational schema DDL, Mermaid ERD, tenant-key isolation strategy, composite foreign-key integrity constraints, and complete PostgreSQL RLS permission matrix and policies.
4. `docs/UI_SPECIFICATION.md`: Route/screen inventory (34 routes), desktop (1440px) and mobile (390px) wireframe descriptions, deep dive on the 60-second Quick Capture wizard, and complete design previews for Royal Amethyst, Burgundy & Champagne, and Graphite & Electric Lime.
5. `docs/AI_WORKFLOWS.md`: Sequence diagrams and Zod schemas for all 4 AI capabilities (`BusinessCardExtractionV1`, `MeetingOrganizationV1`, `EmailDraftV1`, `RelationshipSummaryV1`), prompt injection defenses, and resilience backoff flows.
6. `docs/API_CONTRACTS.md`: Complete Route Handler API inventory, authentication/authorization conventions, standard envelopes, status codes, rate limiting tiers, and request/response schemas.
7. `docs/SECURITY_MODEL.md`: STRIDE threat model, multi-tenancy safeguards, RLS bypass defenses, private storage access controls, invitation token hashing, prompt injection mitigations, and secrets hygiene.
8. `docs/QA_TEST_PLAN.md`: Phase-by-phase implementation roadmap (Phases 0–11), dependency graph, test matrices (unit, integration, RLS, Playwright E2E, a11y WCAG 2.1 AA), and Definition of Done.
9. `docs/OPEN_DECISIONS.md`: Central decision log detailing 10 unresolved business/brand decisions, evaluated options, recommended choices, and non-blocking assessments.
10. `docs/decisions/ADR-0001-modular-monolith-nextjs-supabase.md`: Next.js App Router Modular Monolith with Supabase BaaS.
11. `docs/decisions/ADR-0002-multi-tenant-rls-and-tenant-key-strategy.md`: Multi-Tenant Data Isolation, Tenant-Key Strategy & Composite Foreign Keys.
12. `docs/decisions/ADR-0003-server-side-openai-structured-outputs.md`: Server-Side AI Orchestration, OpenAI Responses API & Structured Output Contracts.
13. `docs/decisions/ADR-0004-design-palette-options-and-token-architecture.md`: Visual Design Token Architecture & Three-Palette Evaluation Strategy.
14. `docs/decisions/ADR-0005-contact-permission-model-and-data-boundaries.md`: Contact Permission Model (Option B) & Role-Based Access Control.
15. `docs/IMPLEMENTATION_LOG.md`: (This file) Phase 0 completion report.

---

### 3. Files Modified / Copied
1. `README.md`: Updated to provide an executive overview of AI Export CRM, architecture index, folder structure, and Phase 0 status.
2. `AGENTS.md`: Copied to root directory to establish persistent engineering rules for all development agents.
3. `.env.example`: Copied to root directory with documented environment variable placeholders (zero secrets).
4. `docs/product/*`, `docs/design/*`, `docs/agent/*`: Synchronized from `AI_Export_CRM_Design_Handoff_Pack/` to establish standard root documentation layout.

---

### 4. Database Migrations and Schema Changes
* None executed in Phase 0 (Discovery & Blueprint phase).
* Complete 18-table DDL, composite foreign keys, and RLS policies designed and documented in `docs/DATABASE_SCHEMA.md` ready for migration execution in Phase 3.

---

### 5. Environment Variables Added / Changed
Documented in `.env.example` (Placeholders only; zero secrets committed):
* `NEXT_PUBLIC_SUPABASE_URL`: Public Supabase endpoint
* `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`: Public client publishable key
* `NEXT_PUBLIC_APP_URL`: Application base URL (e.g. `http://localhost:3000`)
* `SUPABASE_SECRET_KEY`: Server-only Supabase service secret
* `OPENAI_API_KEY`: Server-only OpenAI API key
* `OPENAI_MODEL`: Runtime OpenAI model identifier (default: `gpt-4o-mini`)
* `ENABLE_PUBLIC_REGISTRATION`: Configurable boolean flag for self-service workspace signup

---

### 6. Commands Executed
* Repository inspection commands: `git status`, `Get-ChildItem`, `node -v`, `npm -v`.
* Tool environment verified: Node.js `v24.16.0`, npm `11.13.0`, Git `2.51.2.windows.1`.
* Documentation directory creation and file generation via safe, non-destructive tools.

---

### 7. Tests Executed and Exact Result
* Phase 0 is documentation and blueprint discovery; no test code has been written yet.
* Automated tests are scheduled beginning in Phase 1 (design system tokens & UI unit tests).

---

### 8. Manual Verification Performed
* Checked all markdown file links and relative paths across `docs/`.
* Verified that every requirement from `PRODUCT_SPEC.md` and `AI_EXPORT_CRM_MASTER_PLAN.md` is accounted for in `docs/REQUIREMENTS_TRACEABILITY.md`.
* Verified that all 34 routes in `ROUTE_SCREEN_INVENTORY.csv` are covered in `docs/UI_SPECIFICATION.md`.
* Verified that all candidate design palettes in `docs/UI_SPECIFICATION.md` satisfy WCAG AA/AAA contrast ratios.
* Verified that all ADRs accurately reflect confirmed planning choices and standard architecture practices.

---

### 9. Security & Permission Implications
* Confirmed and formalized **Permission Option B**: employees view all contacts in their organization but edit only assigned contacts.
* Architected **Composite Foreign Keys** (`(organization_id, id)`) to mathematically prevent cross-tenant data referencing at the PostgreSQL engine level.
* Mandated private Supabase Storage buckets with short-lived signed URLs (5 min TTL) for business card images.
* Formulated strict XML delimiter prompt injection defenses and Zod structured output schema validation.

---

### 10. Known Issues & Limitations
* Product brand name, vector logo, theme default, final palette, and public pricing remain pending product owner determination.
* Handled cleanly via configuration abstractions and semantic CSS variables.

---

### 11. Decisions Required from Product Owner
1. Review and approve the Phase 0 Discovery & Blueprint deliverables.
2. Evaluate the three candidate palettes (**Royal Amethyst**, **Burgundy & Champagne**, **Graphite & Electric Lime**) and provide direction or approve proceeding with Global Trade Desk tokens.
3. Review open business decisions in `docs/OPEN_DECISIONS.md`.

---

### 12. Next Phase Readiness
* **Phase 1 (Repository Foundation & Shared Design System)** is completely specified and ready for execution upon explicit user approval.
* **Stop condition reached:** Halting execution and awaiting explicit user signoff.

---

## Phase 1 — Repository Foundation & Shared Design System

**PHASE:** Phase 1 — Repository Foundation and Reusable Design System  
**STATUS:** COMPLETE  
**DATE:** 2026-11-29  
**LEAD ARCHITECT / REVIEWER:** Senior Full-Stack Engineer, UX Lead, QA Engineer  

### 1. Summary
Initialized and established the Next.js App Router (v15.5.29) and React (v19.3.1) project foundation under strict TypeScript mode. Configured Tailwind CSS (v3.4.17) with semantic CSS variables, PostCSS, ESLint, and Vitest (v3.2.7). 

Implemented light/dark theme infrastructure alongside a token-based palette switch point supporting a temporary neutral palette (active) and live previews for the three candidate palettes (Royal Amethyst, Burgundy & Champagne, Graphite & Electric Lime). 

Built accessible shared UI primitives: Button, Input (with password toggle and start/end icons), Select, Textarea, FormField (with ARIA labeling), Card, Badge, Dialog (accessible modal with focus trap & escape listener), Drawer (slide-over), DropdownMenu, Tabs, Table (with tabular-nums), Alert, Skeleton, EmptyState, Breadcrumb, and PageHeader. Built layout shells: MarketingHeader, MarketingFooter, CrmSidebar (collapsible), CrmTopbar, CrmMobileNav (5 persistent touch targets), and BrandPlaceholder. Created an interactive living Component Showcase at `/design-system`.

Zero CRM business logic or database schemas were written. Zero fake data was presented as live. Automated unit tests, strict typecheck, ESLint, and Next.js production build all pass with exit code 0.

---

### 2. Files Created
1. `package.json`: Project dependencies, devDependencies, and npm scripts (`dev`, `build`, `lint`, `typecheck`, `test`).
2. `tsconfig.json`: Strict TypeScript configuration with `@/*` path aliases.
3. `next.config.ts`: Next.js configuration with React strict mode enabled.
4. `postcss.config.mjs`: PostCSS plugin configuration for Tailwind and Autoprefixer.
5. `tailwind.config.ts`: Tailwind configuration mapping semantic CSS variable tokens, container sizes, radii, shadows, and fonts.
6. `src/styles/globals.css`: Core design tokens, light/dark themes, palette presets, logical property rules, and reduced motion compliance.
7. `src/lib/utils.ts`: `cn()` utility combining `clsx` and `tailwind-merge`.
8. `src/lib/theme.ts`: Core theme mode (`light`, `dark`, `system`) and palette switch state manager.
9. `src/components/theme-provider.tsx`: React theme context provider and `useTheme()` hook.
10. `src/components/ui/button.tsx`: Reusable Button component with 6 variants, 4 sizes, and loading spinner state.
11. `src/components/ui/input.tsx`: Accessible input with start/end icons and password visibility toggle.
12. `src/components/ui/select.tsx`: Native-styled accessible select with custom dropdown indicator.
13. `src/components/ui/textarea.tsx`: Form textarea with consistent focus ring and error borders.
14. `src/components/ui/form-field.tsx`: Accessible wrapper associating label, control, description, and error via `aria-describedby`.
15. `src/components/ui/card.tsx`: Card, Header, Title, Description, Content, Footer compound components.
16. `src/components/ui/badge.tsx`: Status badge with 7 semantic variants (`default`, `secondary`, `outline`, `success`, `warning`, `danger`, `info`).
17. `src/components/ui/dialog.tsx`: Accessible modal dialog with focus management, backdrop blur, and Escape key listener.
18. `src/components/ui/drawer.tsx`: Slide-over drawer component supporting right, left, and bottom positions.
19. `src/components/ui/dropdown-menu.tsx`: Accessible dropdown menu with outside-click detection and keyboard navigation.
20. `src/components/ui/tabs.tsx`: Accessible tab bar with ARIA roles (`tablist`, `tab`, `tabpanel`).
21. `src/components/ui/table.tsx`: Responsive data table with uppercase headers and `tabular-nums` formatting.
22. `src/components/ui/alert.tsx`: Informational, warning, error, and success alert banners with Lucide icons.
23. `src/components/ui/skeleton.tsx`: Animated pulsing loading placeholder respecting `prefers-reduced-motion`.
24. `src/components/ui/empty-state.tsx`: Standardized empty state with icon, title, description, and CTA actions.
25. `src/components/ui/breadcrumb.tsx`: Accessible navigation breadcrumbs with chevron separators.
26. `src/components/ui/page-header.tsx`: Standardized page title header with breadcrumbs and actions slot.
27. `src/components/layout/brand-placeholder.tsx`: Working brand placeholder using the working title "AI Export CRM" and geometric mark.
28. `src/components/layout/theme-toggle.tsx`: Light/Dark toggle and design palette switch point dropdown.
29. `src/components/layout/marketing-header.tsx`: Public marketing navbar with mobile hamburger drawer.
30. `src/components/layout/marketing-footer.tsx`: Public marketing footer with navigation and legal disclaimers.
31. `src/components/layout/crm-sidebar.tsx`: Desktop CRM collapsible sidebar with active indicators and user footer.
32. `src/components/layout/crm-topbar.tsx`: Desktop CRM top navigation with search shortcut, notifications, and Quick Capture CTA.
33. `src/components/layout/crm-mobile-nav.tsx`: Mobile persistent bottom navigation bar with 5 touch targets.
34. `src/app/layout.tsx`: Root HTML shell with ThemeProvider, metadata, and viewport tags.
35. `src/app/page.tsx`: Home landing page linking to the component showcase and app shell.
36. `src/app/app/layout.tsx`: Authenticated CRM layout enforcing dynamic rendering (`force-dynamic`).
37. `src/app/app/page.tsx`: CRM dashboard preview layout.
38. `src/app/design-system/page.tsx`: Interactive Component Showcase for all shared UI primitives.
39. `src/lib/utils.test.ts`: Vitest unit tests for `cn()` utility.
40. `src/lib/theme.test.ts`: Vitest unit tests for theme mode and palette switcher state.

---

### 3. Files Modified
1. `README.md`: Updated to index the component showcase and reflect Phase 1 completion.
2. `.eslintrc.json`: Configured with Next.js core web vitals and strict TypeScript rules.
3. `.gitignore`: Ensured `node_modules`, build artifacts, and environment secrets are excluded from Git.

---

### 4. Database Migrations and Schema Changes
* None in Phase 1 (Foundation & Design System phase; database migrations scheduled for Phase 3).

---

### 5. Environment Variables Added / Changed
* None required for Phase 1 UI primitives; `.env.example` remains documented and clean.

---

### 6. Commands Run
* `npm install`: Installed Next.js, React, Tailwind, Lucide, Vitest (402 packages audited, 0 errors).
* `npm test`: Executed Vitest unit test suites (`2 passed, 12 passed, duration 1.73s`).
* `npm run typecheck`: Executed `tsc --noEmit` under strict mode (`0 errors`).
* `npm run lint`: Executed ESLint (`0 warnings, 0 errors`).
* `npm run build`: Executed Next.js production build (`Compiled successfully in 8.2s, 5/5 static pages generated`).

---

### 7. Tests Run
* `src/lib/utils.test.ts`: 4 unit tests passing (merging, conditionals, tailwind-merge conflict resolution, empty inputs).
* `src/lib/theme.test.ts`: 8 unit tests passing (default theme, localStorage persistence, dark class toggling, data-palette attribute updates).
* **Result:** 12/12 tests PASS (100% pass rate).

---

### 8. Security / Permission Checks
* Verified that `.env` and `.env.local` are strictly ignored by `.gitignore`.
* Enforced `export const dynamic = 'force-dynamic'` and `revalidate = 0` on CRM routes to prevent edge cache leakage across tenants.
* Verified that zero database secrets or OpenAI keys are bundled in client code.
* Verified that no fake success actions or mock API calls exist in UI components.

---

### 9. Known Issues & Limitations
* Temporary neutral palette is currently active; candidate palettes are available for preview in `/design-system` via the palette switcher.
* Brand name, vector logo, theme default, final palette, pricing, and legal copy remain pending product owner determination.

---

### 10. Manual Verification Steps
1. Navigate to `/` — Home landing page displays responsive header, value proposition, and CTA buttons.
2. Navigate to `/design-system` — Living component showcase allows interactive testing of:
   * Light and Dark theme modes (updates `.dark` on `<html>`).
   * Palette switcher (toggles `data-palette="royal-amethyst"`, `"burgundy-champagne"`, `"graphite-lime"`).
   * All 6 button variants, 4 sizes, and loading state.
   * Form fields, input with password toggle, error states (`aria-invalid="true"`).
   * Dialog modal with backdrop blur, focus trap, and Escape key dismissal.
   * Slide-over filter Drawer (right and bottom orientations).
   * Dropdown action menus with keyboard selection.
   * Accessible tabs with keyboard tablist navigation.
   * Responsive data table with `tabular-nums`.
   * Skeletons and EmptyState with CTA buttons.
3. Navigate to `/app` — Desktop CRM shell displays collapsible sidebar (256px to 64px), topbar with search trigger, and responsive content area.
4. Resize viewport to 390px (mobile):
   * Desktop sidebar hides cleanly.
   * Persistent bottom navigation bar appears with 5 touch targets (`[Dashboard]`, `[Contacts]`, elevated center `[Capture]`, `[Follow-ups]`, `[More]`).
   * "More" drawer slides up from the bottom with quick links.

---

### 11. Acceptance Criteria per Prompt
* [x] Next.js App Router + strict TypeScript project structure established.
* [x] Linting, formatting, path aliases (`@/*`), and scripts configured.
* [x] Layout, typography, semantic tokens, radii, shadows, focus rings, and breakpoints implemented.
* [x] Light/dark theme infrastructure and palette switch point implemented (temporary neutral active).
* [x] Accessible shared UI primitives built (Buttons, Inputs, Selects, Cards, Badges, Dialogs, Drawers, Dropdowns, Tabs, Tables, Alerts, Skeletons, Empty States, Breadcrumbs, Headers, Sidebar, Topbar, Mobile Nav).
* [x] Brand placeholder created using working title only; zero fabricated logos.
* [x] Internal living component showcase implemented at `/design-system`.
* [x] Unit tests added for utilities and theme behavior (12/12 passing).
* [x] Zero CRM business logic or database schemas prematurely implemented.
* [x] Verified mobile/tablet/desktop rendering, keyboard focus, reduced motion, lint (`0 errors`), typecheck (`0 errors`), tests (`12 passing`), and production build (`exited 0`).

---

### 12. Next Phase Readiness
* **Phase 2 (Public Marketing Website)** is ready for implementation upon explicit user approval.
* **Stop condition reached:** Halting execution and awaiting explicit user signoff.


---

## Phase 2 — Public Marketing Website

```text
PHASE: Phase 2 — Public Marketing Website
STATUS: COMPLETE
SUMMARY:
Implemented the complete, production-ready public marketing website within the Next.js App Router using the approved design direction and Phase 1 design system tokens.
- Home page (/): Articulates value proposition for export trade teams, presents the 60-second exhibition lead capture flow, core MVP modules, enterprise multi-tenancy trust principles, clear MVP scope boundaries, and conversion CTAs.
- Features page (/features): Rigorously differentiates the 8 MVP modules (Quick capture, contacts, pipeline, follow-ups, email drafting, team permissions, audit logs, Arabic RTL readiness) from 6 post-MVP roadmap capabilities (automated buyer discovery, scrapers, mass email outreach, Gmail/Outlook sync, automated deal stage changes, WhatsApp bots).
- Pricing page (/pricing): Built with total transparency. Explicitly declares that official pricing amounts, quotas, and billing rules are pending product owner determination. Deploys an honest quote-request layout with Starter, Professional, and Enterprise inquiry options and a pricing governance notice. Zero fabricated prices or synthetic metrics.
- Contact page (/contact) & API (/api/contact): Interactive client form supporting pre-populated plan selection from query parameters (?plan=...). Enforces server-side validation with Zod, anti-spam honeypot defense, IP-based sliding window rate limiting (max 5 requests / 10 minutes), inquiry tracking references, and guaranteed preservation of entered form values upon submission error.
- Legal pages (/privacy & /terms): Styled with pre-launch counsel review notice banners. Details factual architectural commitments: PostgreSQL Row Level Security (RLS) tenant isolation, zero foundation model training on customer trade records, immutable preservation of human notes, encryption at rest/transit, and human-in-the-loop verification disclaimers.
- Auth entry point (/login): Accessible sign-in placeholder card informing users that multi-tenant authentication activates in Phase 3 and directing new organizations to request workspace onboarding.
- Metadata & SEO: Built constructMetadata helper supporting title templating, OpenGraph, Twitter cards, canonical URLs, and robots directives across all marketing routes.
- Verification & Quality: 29 unit and integration tests passing (100% pass rate). Strict TypeScript check (0 errors), ESLint (0 errors, 0 warnings), and Next.js production build succeeded with exit code 0, generating all 12 static and dynamic routes.

FILES CREATED:
- src/lib/metadata.ts
- src/lib/metadata.test.ts
- src/lib/validation/contact.ts
- src/lib/validation/contact.test.ts
- src/app/api/contact/route.ts
- src/app/api/contact/route.test.ts
- src/components/marketing/contact-form.tsx
- src/app/(marketing)/layout.tsx
- src/app/(marketing)/page.tsx
- src/app/(marketing)/features/page.tsx
- src/app/(marketing)/pricing/page.tsx
- src/app/(marketing)/contact/page.tsx
- src/app/(marketing)/privacy/page.tsx
- src/app/(marketing)/terms/page.tsx
- src/app/(auth)/login/page.tsx

FILES MODIFIED:
- package.json (added zod dependency)
- src/components/ui/alert.tsx (exported AlertTitle and AlertDescription)
- src/app/page.tsx (removed in favor of src/app/(marketing)/page.tsx)

DATABASE MIGRATIONS:
- None executed in Phase 2 (Public marketing website phase; database migrations scheduled for Phase 3).

ENVIRONMENT VARIABLES:
- CONTACT_FORM_DESTINATION: Optional recipient email for contact inquiries. When unset, inquiries are logged in structured server logs without failing the user request.

COMMANDS RUN:
- npm install zod
- npm test (vitest run — 5 files, 29 tests passed)
- npm run typecheck (tsc --noEmit — 0 errors)
- npm run lint (next lint — 0 errors, 0 warnings)
- npm run build (next build — completed with exit code 0; 12 static/dynamic routes generated)

TESTS RUN:
- src/lib/metadata.test.ts (4 tests: default metadata, title appending, canonical URL, noIndex robots directive)
- src/lib/validation/contact.test.ts (9 tests: valid payload, plan defaults, short name, bad email, empty company, missing country, invalid team enum, short message, honeypot spam rejection)
- src/app/api/contact/route.test.ts (4 tests: valid submission 200, honeypot silent trap 200, Zod validation 400 with details, IP rate limiting 429)
- src/lib/theme.test.ts (8 tests: default theme, localStorage persistence, dark class toggling, data-palette attribute updates)
- src/lib/utils.test.ts (4 tests: merging, conditionals, conflict resolution, empty inputs)

TEST RESULTS: PASS (29 passed, 0 failed, 5 test suites)

SECURITY / PERMISSION CHECKS:
- Spam protection: Honeypot field visually hidden via offscreen positioning and aria-hidden="true"; silences bot submissions without exposing detection logic.
- Abuse protection: Server-side sliding window rate limiter restricts submissions to 5 per 10-minute window per IP with Retry-After headers.
- Input validation: Strict server-side Zod schema validation enforces minimum and maximum string lengths, email regex verification, and enum checks on all incoming payloads.
- Privacy commitments: Zero AI training explicitly codified and disclaimed in Privacy Policy and Terms.
- Cache hygiene: force-dynamic remains strictly enforced on CRM workspace paths to prevent cross-tenant edge leakage.
- Secrets hygiene: Verified zero private keys or server credentials are leaked to client bundles.

KNOWN ISSUES:
- Commercial subscription pricing, exact seat limits, and storage quotas are not yet finalized by the product owner (quote request layout active).
- Legal policy copy is marked with a formal pre-launch counsel review notice until final corporate text is executed.
- Product brand name, logo, and theme default remain working placeholders.

MANUAL VERIFICATION STEPS:
1. Navigate to / (Home):
   - Hero displays proposition, "Explore MVP Features" and "Request a Quote" CTAs.
   - 60-Second Workflow section visualizes Exhibition Capture -> AI Structuring -> Verified Save -> One-Click Follow-Up.
   - Multi-tenant architecture and trust section explains strict PostgreSQL RLS and zero foundation model training.
   - Scope boundaries clearly identify what is in MVP vs post-MVP.
2. Navigate to /features:
   - 8 MVP features clearly badged and detailed.
   - Post-MVP roadmap capabilities clearly distinguished with "Roadmap (Post-MVP)" badges, disclaiming automated scrapers, auto email sending, and Gmail sync.
3. Navigate to /pricing:
   - Displays transparent quote-request layout for Starter, Professional, and Enterprise.
   - Pricing governance banner disclaims fabricated pricing and explains commercial order form review.
   - CTAs route to /contact?plan=starter, ?plan=professional, and ?plan=enterprise.
4. Navigate to /contact:
   - Pre-selects target plan from query string (?plan=professional).
   - Validation triggers on invalid inputs and highlights fields with aria-invalid="true".
   - Entered form values are fully preserved upon failure.
   - Submitting valid form displays confirmation banner with generated inquiry reference ID.
5. Navigate to /privacy and /terms:
   - Notice banner prominently displays counsel review placeholder status.
   - Explains multi-tenant isolation, data ownership, zero AI training, and human-in-the-loop verification.
6. Navigate to /login:
   - Displays clean workspace sign-in card explaining Phase 3 multi-tenant auth and invitation-only provisioning.
7. Mobile responsiveness:
   - Resized to 390px viewport: header hamburger opens slide-down navigation menu; forms and cards stack cleanly; touch targets are minimum 44px.

ACCEPTANCE CRITERIA:
- [PASS] Home page (/) with product proposition, workflow, feature highlights, privacy/trust, product visuals, and CTA.
- [PASS] Features page (/features) distinguishing MVP from future capabilities.
- [PASS] Pricing page (/pricing) with transparent quote-request layout and zero fabricated prices or quotas.
- [PASS] Contact page (/contact) with server-side validation, anti-spam honeypot, rate protection, success/failure states, and preservation of entered values.
- [PASS] Privacy (/privacy) and Terms (/terms) pages with clearly marked approved-copy placeholders.
- [PASS] Shared responsive public navigation and footer with no dead links or empty handlers.
- [PASS] Zero claims of unverified certifications, customers, testimonials, or metrics.
- [PASS] Zero implications that automated buyer discovery, mass outreach, or Gmail sync are present in MVP.
- [PASS] Route metadata, SEO basics, and canonical URL structure implemented.
- [PASS] All automated tests pass (29/29), typecheck passes (0 errors), lint passes (0 warnings), and production build succeeds.

NEXT PHASE READINESS:
- Phase 3 (Authentication, Multi-Tenant Organization Model, Invite System, and User Management) is ready for implementation upon explicit user approval.
- STOP CONDITION REACHED: Awaiting explicit approval to proceed to Phase 3.
```
