# AGENTS.md — AI Export CRM

## Mission
Build a secure commercial multi-tenant AI CRM for export teams. Treat the product specification, master plan and UI/UX handoff as the sources of truth. Do not silently change product scope or permissions.

## Required reading before work

Read all of these before planning or modifying the project:
- `README.md`
- `docs/product/PRODUCT_SPEC.md`
- `docs/product/AI_EXPORT_CRM_MASTER_PLAN.md`
- `docs/design/UI_UX_SPECIFICATION.md`
- `docs/design/DESIGN_TOKENS.json`
- `docs/design/ROUTE_SCREEN_INVENTORY.csv`
- `docs/design/USER_FLOWS.md`
- `docs/design/EVIDENCE_AND_TRACEABILITY.md`
- `docs/design/DESIGN_ACCEPTANCE_CHECKLIST.md`
- `docs/IMPLEMENTATION_LOG.md` (create during Phase 0 if missing)

If a referenced file is missing, report it. Do not infer its contents.

## Product decisions that must not be changed silently

- Product: public marketing website plus authenticated, multi-tenant CRM.
- Public pages include Home, Features, Pricing, Contact and Login; registration, password recovery, invitation acceptance and legal pages are also specified.
- Employees can read all contacts within their own organization but edit only contacts assigned to them.
- Managers/admins can manage all organization contacts under the permission matrix.
- English is the launch language; prepare architecture and styles for Arabic/RTL, but do not expose incomplete Arabic translations.
- Use Next.js App Router, React, strict TypeScript, Tailwind, shadcn/ui, Next.js Route Handlers, Supabase PostgreSQL/Auth/Storage, user-scoped Supabase SSR sessions and PostgreSQL RLS, Google Gemini API (`@google/genai` Interactions API) for product AI, Zod, Vitest, Playwright and Vercel (approved by product owner on 2026-12-03, replacing OpenAI API as product AI provider).
- Brand & Design: Product name is **Dex AI** using the **Global Trade Desk** visual token palette and Option 3 Maritime Port & Horizon emblem.
- Google Antigravity is the coding assistant; `GEMINI_API_KEY` is the server-only runtime credential used by the finished CRM. Keep these separate and enforce `store: false` on interactions containing tenant customer data.
- The MVP does not include buyer discovery, scraping, contact enrichment, mass outreach, Gmail/Outlook synchronization or automatic email sending; Post-MVP roadmap features follow approved multi-phase delivery without erasing MVP controls.
- AI may suggest and structure information; humans approve. AI must not invent missing facts, send email, create commercial commitments or change deal stages automatically.
- Pricing amounts, quotas, billing rules, customer logos, testimonials, response SLAs and legal claims are not approved unless edited by an authorized Platform Owner Admin (`PLATFORM_ADMIN_EMAILS`). Do not fabricate them.

## Engineering rules

1. Inspect the repository and installed package versions before editing. Preserve valid existing work.
2. Implement one approved phase at a time. Do not jump to the next phase without user approval.
3. Prefer server components. Use client components only for required interactivity.
4. Keep UI, route/API, service, repository and provider responsibilities separated.
5. Validate all untrusted input at server boundaries. Validate AI output against a strict schema before use.
6. Enforce authentication, tenant isolation and role/ownership checks server-side and in RLS. UI hiding is not authorization.
7. Use user-scoped Supabase sessions for ordinary tenant data operations. Do not use a service-role credential to bypass RLS for convenience.
8. Never expose Supabase secret/service keys or Gemini API keys (`GEMINI_API_KEY`) in client bundles, logs, screenshots or commits.
9. Preserve original user notes and uploaded files through AI errors/retries. Never overwrite original notes with AI summaries.
10. Do not auto-merge duplicate contacts. Show possible duplicates for human review.
11. Do not make unsupported claims or generate fake customer data in production. Fixtures must be isolated and visibly marked.
12. Every control must work or be clearly marked unavailable/prototype. No empty handlers, fake success toasts or `href="#"`.
13. Use semantic tokens and CSS logical properties. Ensure keyboard accessibility, focus visibility, reduced-motion support and responsive behavior.
14. Do not use broad `any` to silence TypeScript errors. Explain justified exceptions.
15. Add/update tests with each behavior and run the actual relevant checks.
16. Never claim a test, build, migration, deployment or feature succeeded unless it actually ran and returned success.
17. Record assumptions, unresolved decisions, implementation deviations and known risks in documentation.

## Design rules

- Follow `Global Trade Desk`: warm ivory, deep navy, teal, restrained amber, light-first.
- Do not switch to neon/glass/cyberpunk style without explicit approval.
- Implement every route in the route inventory, including loading, empty, error and permission states.
- The Quick Capture flow is the primary mobile workflow; prioritize it in visual QA.
- Differentiate employee, manager and admin dashboards/actions.
- Clearly distinguish original notes, employee-entered data, AI extraction, AI summaries and AI suggestions.
- Do not invent confidence scores, prices, quotas, testimonials, stats or plan limits.

## Required completion report for every phase

```text
PHASE:
STATUS: COMPLETE / PARTIAL / BLOCKED
SUMMARY:
FILES CREATED:
FILES MODIFIED:
DATABASE MIGRATIONS:
ENVIRONMENT VARIABLES:
COMMANDS RUN:
TESTS RUN:
TEST RESULTS: PASS / FAIL / NOT RUN (with reasons)
SECURITY / PERMISSION CHECKS:
KNOWN ISSUES:
MANUAL VERIFICATION STEPS:
ACCEPTANCE CRITERIA: PASS / FAIL per item
NEXT PHASE READINESS:
```

Stop at the end of every phase and wait for explicit approval.
