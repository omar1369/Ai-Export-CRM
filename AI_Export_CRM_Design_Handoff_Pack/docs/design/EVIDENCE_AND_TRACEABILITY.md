# Evidence and Design Traceability

This document explains what evidence supports the design and where the requirements came from. It is based on the supplied AI Export CRM product specification and the user's confirmed planning decisions. It is not independent market research or user testing.

## Evidence sources

| Source | Evidence | Design implications |
|---|---|---|
| Product specification §1 — Business concept | Export teams lose context across business cards, notebooks, spreadsheets, email and messaging; follow-ups are missed | Home page problem statement; dashboard attention queue; contact history and reminders |
| Product specification §2 — Core user experience | Employee photographs card, records notes, runs AI organization, reviews/approves, creates client profile, generates draft, schedules reminder | Capture wizard and its exact stages; contact profile; email draft; task flow |
| Product specification §3 — Multi-company SaaS | Each company must have separate workspace, employees, contacts, histories, pipeline and tasks | Organization boundary, workspace shell, role-aware pages, tenant isolation messaging |
| User-confirmed choice 2 — Permission model B | Employees view all company contacts but may edit only assigned contacts | Organization-wide readable contacts list; owner labels; read-only profile for unassigned contacts; manager/admin editing |
| Product specification §4 — Main application screens | Dashboard, Capture Lead, Clients, Follow-ups, Sales Pipeline, Team & Settings | CRM sidebar, page inventory and dashboard information hierarchy |
| Product specification §5 — AI functionality | Card extraction, meeting-note organization, email drafting, relationship summaries; human remains in control | AI provenance labels, editable extraction, review/approve pattern, separate original notes and AI summary |
| Product specification §6 — Email integration | Manual email tracking in MVP; no Gmail/Outlook sync | Draft editor, manual sent/reply statuses; no automatic delivery/open indicators |
| Product specification §7 — Follow-up tracking | Timeline events and tasks with title, description, client, assignee, due date, priority and status | Task list/detail, follow-up views, contact timeline |
| Product specification §8 — Lead sources | Exhibition, referral, outbound outreach, website inquiry, direct meeting, other; exhibition name/date/location | Capture source metadata and filters; exhibition remains a source, not an event management module |
| Product specification §9 — Future buyer discovery | Buyer discovery, enrichment and mass outreach excluded from MVP | Mark future ideas clearly; do not show as available product features |
| Product specification §13 — UX requirements | Capture in about one minute; mobile-first capture; minimal entry; large controls; preserve drafts on failures | Mobile wizard, persistent draft state, camera entry point, failure recovery |
| Product specification §14–15 — MVP phases and acceptance | Auth, tenancy, lead capture, CRM, follow-ups, pipeline, dashboard, testing and deployment | Screen priorities and completion checklist |
| User-confirmed choice 1 | Public marketing site plus Pricing, Features, Contact and Login | Separate public route group and marketing design system |
| User-confirmed choice 3 | English launch, prepare for Arabic | Translation keys, RTL-ready logical CSS, no incomplete Arabic selector |
| User-confirmed choice 4 | Approved proposed stack | Use Next.js, Supabase, OpenAI product API and proposed test/deploy tooling from master plan |
| User-confirmed choice 5 | Google Antigravity / Gemini coding workflow | Agent-oriented docs, staged prompts and design approval gate |

## Design decisions versus evidence

The following are recommendations, not facts asserted by the product specification:

- “Global Trade Desk” visual direction and ivory/navy/teal/amber palette.
- Desktop sidebar width, card radius, typography scale and exact breakpoints.
- Bottom mobile navigation placement.
- Specific dashboard card ordering and exact labels.
- Page layout patterns such as two-column profiles and split marketing hero.
- Optional organization registration steps and UI wording.

Keep these consistent unless usability review reveals a concrete reason to change them. Record any changes in the implementation log.

## Open business decisions — do not make up answers

1. Final product brand name, logo and domain.
2. Approved pricing amounts, billing cadence, quotas, seat limits and trial policy.
3. Whether self-service registration is allowed or signup is invitation/demo-led.
4. Whether contact assignment requests are required.
5. Final company/contact fields beyond the source specification.
6. Public contact details, legal entity details and response-time commitments.
7. Legal/privacy wording and retention periods.
8. Whether theme toggle is required at launch or light-first alone is sufficient.
9. Which countries, currencies, date formats and timezones are used by first pilot customers.

## Evidence standard for the agent

Whenever the agent adds a screen, field, metric, status, claim, action or data rule, it must classify the reason as one of:

- `SPEC`: directly traceable to product specification; cite its section.
- `USER DECISION`: directly confirmed by user; record the conversation decision in project docs.
- `DESIGN ASSUMPTION`: recommended UX choice; keep configurable and list in assumptions.
- `OPEN DECISION`: blocked or not yet approved; do not present as fact or implement irreversible behavior.

Do not call visual preference a user-tested best practice. No usability study or external market evidence has been supplied in this handoff.
