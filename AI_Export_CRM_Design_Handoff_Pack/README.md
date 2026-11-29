# AI Export CRM — Design Handoff Pack

This folder gives Google Antigravity the product source, master implementation plan, complete page-by-page UI/UX specification, design tokens, routes, user flows, evidence traceability and review criteria.

## Read order for the agent

1. `AGENTS.md`
2. `docs/product/PRODUCT_SPEC.md`
3. `docs/product/AI_EXPORT_CRM_MASTER_PLAN.md`
4. `docs/design/UI_UX_SPECIFICATION.md`
5. `docs/design/DESIGN_TOKENS.json`
6. `docs/design/ROUTE_SCREEN_INVENTORY.csv`
7. `docs/design/USER_FLOWS.md`
8. `docs/design/EVIDENCE_AND_TRACEABILITY.md`
9. `docs/design/DESIGN_ACCEPTANCE_CHECKLIST.md`
10. `docs/agent/DESIGN_IMPLEMENTATION_PROMPT.md`

## Key confirmed choices

- Public marketing site plus authenticated multi-tenant CRM.
- Marketing pages: Home, Features, Pricing, Contact, Login, Registration, password recovery, invitation acceptance, Privacy and Terms.
- Employees may read all contacts in their own organization but edit only contacts assigned to them.
- Managers and admins can manage organization contacts within their permissions.
- English first; architecture ready for Arabic/RTL.
- Next.js App Router, TypeScript, Tailwind, shadcn/ui, Supabase PostgreSQL/Auth/Storage with RLS, OpenAI product AI, Vercel.
- Google Antigravity/Gemini is the coding workflow; OpenAI is the product AI provider.
- Visual direction: Global Trade Desk — warm ivory, deep navy, teal, restrained amber, light-first.

## How to use

Copy the contents into the root of the project repository, preserving the `docs/` folder. Then start Google Antigravity and paste `docs/agent/DESIGN_IMPLEMENTATION_PROMPT.md`. It instructs the agent to inspect the repository, produce the full UI before backend implementation and stop for approval.

Do not paste all implementation prompts at once. Follow the phased prompts in the master plan only after the design prototype is approved.

## Note

This is a specification/documentation pack, not an implemented website or a Figma project. The coding agent must turn the specification into actual page layouts and a navigable design prototype. Pricing, brand assets, public contact details and legal content remain open business decisions.
