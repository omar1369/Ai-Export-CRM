# Antigravity Prompt — Build the complete UI design before feature implementation

You are the senior product designer and frontend architect for AI Export CRM. Your task in this phase is to translate the supplied product and design documents into the full responsive UI of the application. Do not implement real CRM business logic, database operations, AI processing, authentication, or production integrations yet.

## Mandatory reading

Read these files completely before acting:
- `AGENTS.md`
- `README.md`
- `docs/product/PRODUCT_SPEC.md`
- `docs/product/AI_EXPORT_CRM_MASTER_PLAN.md`
- `docs/design/UI_UX_SPECIFICATION.md`
- `docs/design/DESIGN_TOKENS.json`
- `docs/design/ROUTE_SCREEN_INVENTORY.csv`
- `docs/design/USER_FLOWS.md`
- `docs/design/EVIDENCE_AND_TRACEABILITY.md`
- `docs/design/DESIGN_ACCEPTANCE_CHECKLIST.md`

If anything is missing, identify it and stop before making assumptions about its contents.

## First: inspect, do not overwrite

1. Inspect the repository structure, framework version, package manager, installed dependencies and existing design.
2. Preserve existing work that is compatible. Do not delete or replace files without explaining why.
3. Compare every requirement against the implementation. Report existing screens and gaps.
4. Create a design implementation plan listing routes, shared components, responsive variants, fixtures and screenshots to produce.

## Design direction

Implement the approved Global Trade Desk visual direction: warm ivory canvas, deep navy structure, teal primary actions and AI accent, restrained amber, white surfaces, minimal shadows, premium international B2B feel, light-first. Avoid neon gradients, cyberpunk styling, excessive glassmorphism or generic AI-dashboard templates.

Use `DESIGN_TOKENS.json` as the semantic token source. Validate contrast and update tokens if necessary. Use CSS logical properties and translation-key structure so Arabic/RTL can be added later. Do not enable an unfinished Arabic language option.

## Screens to design

Implement the full route inventory, including public marketing, auth, CRM, system and error states. Do not omit low-frequency pages:

- Public: Home, Features, Pricing, Contact, Privacy, Terms.
- Auth: Login, Register organization, Forgot password, Reset password, Invitation acceptance.
- CRM: Dashboard (employee, manager, admin variants), Quick Capture, Contacts list, Contact profile, Companies list/detail, Interactions list/detail, Follow-ups, Tasks list/detail, Email Drafts list/detail, Sales Pipeline, Deal detail, Team, Notifications, Global Search and Settings.
- System: 401/session expired, 403, 404, 500, offline/network failure, empty workspace, empty results, loading skeletons and permission-denied feedback.

Follow exact functional scope and page behavior from `UI_UX_SPECIFICATION.md`. For the CRM prototype use clearly labeled fictional fixtures in a separate demo layer. Never imply fixture data is live customer data.

## Design-first implementation order

1. Establish shared tokens, typography, layout containers, buttons, inputs, table, modal, status labels, empty/loading/error patterns.
2. Build marketing shell, header/footer and every public page.
3. Build auth shell and every auth state/page.
4. Build CRM shell: desktop sidebar/topbar and mobile bottom navigation.
5. Build all CRM screens and role variants.
6. Build and connect the key navigation flows using fixture data only.
7. Add responsive behavior for desktop/tablet/mobile.
8. Review all interactions and accessibility.
9. Capture screenshots and prepare a design review report.

## Required design evidence and output

Every major screen/field/action must be tagged in an internal traceability note as `SPEC`, `USER DECISION`, `DESIGN ASSUMPTION`, or `OPEN DECISION`. See `EVIDENCE_AND_TRACEABILITY.md`. Do not call a recommendation user-tested or research-proven: no user research evidence was supplied.

At completion provide:
- A route map and status of every route.
- A list of shared components created.
- Desktop screenshots at 1440px; tablet at 1024px; mobile at 390px. Also verify critical layouts at 320px.
- Click-through demonstrations of: public-to-contact; login shell; mobile lead capture; employee contact read-only vs assigned edit; AI draft review; manager pipeline view.
- Loading, empty, error, duplicate, permission and approval states.
- A completed `DESIGN_ACCEPTANCE_CHECKLIST.md` with screenshot/evidence reference for each item.
- Files created/modified and all known issues/open decisions.

## Strict boundaries

- Do not invent pricing, plans' quotas, testimonials, customer logos, customer counts, savings statistics, legal compliance or public contact details.
- Do not add buyer discovery, scraping, enrichment, mass outreach, Gmail/Outlook sync or automatic email sending.
- Do not show email delivered/open/replied statuses as if integrated; manual statuses only.
- Do not make AI suggestions look like verified buyer facts.
- Do not auto-merge duplicate contacts.
- Do not implement functional controls with fake success. If a control is a design-only placeholder, label it clearly and document it.
- Do not begin backend integration or the next implementation phase in this task.

## Stop condition

Finish the design prototype and stop. Wait for my explicit design approval before implementing the next phase. Do not start the next phase automatically.
