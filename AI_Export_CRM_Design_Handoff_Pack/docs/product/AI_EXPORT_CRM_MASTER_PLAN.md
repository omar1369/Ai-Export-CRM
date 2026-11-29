# AI Export CRM — Complete Product Design & Implementation Master Plan

**Document purpose:** Product blueprint, UI specification, technical architecture, implementation phases, and copy-paste prompts for Google Antigravity.

**Product status:** Commercial SaaS MVP planning document  
**Working product name:** AI Export CRM (name and branding can be changed later)  
**Primary development environment:** Google Antigravity  
**Preferred coding model:** Gemini 3.8 Flash  
**Product AI provider:** OpenAI API  
**Primary language at launch:** English  
**Future language support:** Arabic with full RTL support  

---

# 1. Product vision and confirmed decisions

AI Export CRM is a multi-tenant SaaS platform for exporters, manufacturers, distributors, and B2B sales teams. It helps export employees capture buyer information at exhibitions and meetings, organize conversations, preserve buyer requirements, prepare follow-ups, and track opportunities through a sales pipeline.

The product must be built as a real, secure, maintainable SaaS application—not as a static demo or a single-company CRM.

## 1.1 Confirmed decisions

| Topic | Decision |
|---|---|
| Product surfaces | Public marketing website and authenticated CRM application |
| Public pages | Home, Features, Pricing, Contact, Login, and legal pages |
| Employee contact visibility | Employees can view all contacts belonging to their organization |
| Employee contact editing | Employees can edit only contacts assigned to them |
| Manager permissions | Managers can view and manage organization contacts and team activity |
| Administrator permissions | Administrators manage the organization, users, roles, settings, and all organization data |
| Launch language | English |
| Localization architecture | Prepare for Arabic translation and RTL from the beginning |
| Frontend | Next.js App Router, React, TypeScript |
| Styling | Tailwind CSS and shadcn/ui components |
| Backend | Next.js Route Handlers and server-side service layer |
| Database | Supabase PostgreSQL |
| Authentication | Supabase Auth |
| Session handling | Supabase SSR integration with cookie-based sessions |
| Authorization | Server-side checks plus PostgreSQL Row Level Security (RLS) |
| File storage | Private Supabase Storage buckets with access policies |
| Product AI features | OpenAI API, server-side only |
| Validation | Zod schemas at API and form boundaries |
| Tests | Vitest and Playwright, plus database/RLS tests |
| Hosting | Vercel |
| Repository workflow | Google Antigravity agent; implement one approved phase at a time |

## 1.2 Important distinction: coding model versus product AI

Antigravity with Gemini 3.8 Flash is the development environment/model used to help build the codebase. The finished CRM's business-card extraction, meeting-note organization, email drafting, and relationship summaries use the OpenAI API, as specified for the product. Do not replace one with the other or expose either provider's secret key in browser code.

## 1.3 MVP scope

The first release should include:

1. Organization registration and private workspaces.
2. Employee invitations and role-based access.
3. Business-card image upload or mobile camera capture.
4. Meeting-note entry and preservation of original notes.
5. AI extraction and structuring of contact information and buyer requirements.
6. Human review, editing, and approval before CRM records are created or changed.
7. Duplicate-contact detection with human review; never auto-merge.
8. Client and external-company records.
9. Client profile with interaction timeline and requirements.
10. Tasks, due dates, priorities, and overdue reminders.
11. AI-generated editable follow-up email drafts.
12. Manual email progress tracking.
13. Sales pipeline with recorded stage history.
14. Employee and manager dashboards.
15. Marketing website with Features, Pricing, Contact, and Login entry points.
16. Responsive desktop and mobile experiences.
17. Audit logging, data export/deletion capability, and tenant isolation.

## 1.4 Explicitly out of scope for the initial MVP

Do not quietly add these features during implementation:

- Automated buyer discovery or prospect-list sourcing.
- Contact enrichment or scraping.
- Mass email campaigns or automated outreach.
- Gmail or Outlook synchronization.
- Automatic email sending, delivery/open tracking, or automatic reply detection.
- Automatic deal-stage changes based on AI.
- Automatic commercial commitments, quotations, price calculations, or availability claims.
- Exhibition/event management as a separate product module.
- Subscription checkout or payment processing until the commercial pricing model is approved.

The Pricing page is required, but actual pricing amounts, quotas, free-trial rules, and billing operations have not been defined. Build the page with content-driven plan cards and a Contact Sales path; do not invent prices, limits, customer logos, testimonials, or performance claims. Keep billing architecture extensible but do not implement payments in the MVP.

---

# 2. Product design direction

The interface should communicate **trust, commercial clarity, efficiency, and international business readiness**. Avoid generic cyberpunk effects, excessive neon, oversized gradients, and decorative glass panels that reduce readability.

## 2.1 Three design directions considered

### Direction A — Global Trade Desk (recommended)

- Warm ivory and soft neutral backgrounds.
- Deep navy for navigation, typography, and structure.
- Teal for primary actions, positive states, and AI accents.
- Restrained amber for pending items and highlights.
- Editorial-style headings, generous whitespace on public pages, and precise information hierarchy inside the CRM.
- Product mockups and workflow illustrations instead of random stock imagery.

Why it fits: it feels premium and international while remaining practical for sales teams who spend much of their day reading and updating business data.

### Direction B — Trade Intelligence

- Midnight navy and charcoal surfaces.
- Cyan/teal accents.
- Higher information density, data visualizations, pipeline focus, and restrained motion.

Why it fits: it positions the product as a sophisticated sales-intelligence workspace. It should be used only if a darker, analytics-heavy identity is preferred.

### Direction C — Modern Export Operations

- Soft grey and white surfaces.
- Navy structure with muted terracotta/amber highlights.
- Clear grids, strong practical typography, and subtle imagery related to manufacturing, logistics, and international trade.

Why it fits: it feels operational and enterprise-oriented, with less emphasis on AI futurism.

## 2.2 Chosen design system: Global Trade Desk

Use Direction A as the default design. The system must be implemented with semantic design tokens rather than scattered hard-coded colors.

Suggested starting palette:

| Token | Suggested value | Usage |
|---|---|---|
| `background` | `#F5F3ED` | Public page background and app canvas |
| `surface` | `#FFFFFF` | Cards, dialogs, forms |
| `surface-muted` | `#ECEFEF` | Secondary panels and table headers |
| `navy` | `#142A43` | Main text, sidebar, headings |
| `navy-soft` | `#203D59` | Hover/secondary surfaces |
| `teal` | `#168C85` | Primary actions and AI highlights |
| `teal-dark` | `#0F716C` | Hover and active primary state |
| `amber` | `#D49A4B` | Caution and attention states |
| `text-primary` | `#172B3D` | Main text |
| `text-muted` | `#667684` | Supporting text |
| `border` | `#E1E5E7` | Borders and dividers |
| `danger` | `#C64D4D` | Errors and destructive actions |
| `success` | `#25846B` | Successful states |

These are starting tokens, not a reason to hard-code the colors in every component. Validate contrast before finalizing. Dark mode is optional and should use a coherent token set rather than simply inverting colors.

### Typography

- Use a clean, highly readable sans-serif family for all application content.
- Use a restrained display treatment for marketing headlines; do not use decorative fonts for data-heavy screens.
- Keep font sizes, line heights, weights, and letter spacing in shared tokens.
- Use tabular numerals for currency, counts, quantities, and dates where appropriate.
- Do not rely on color alone to convey task priority, deal stage, or AI confidence.

### Layout and spacing

- Marketing pages: centered content with a maximum width around 1200–1280px, spacious vertical rhythm, and clear section separation.
- CRM desktop: collapsible sidebar around 240–260px, compact top bar, and a responsive main content area.
- CRM mobile: top header plus accessible bottom navigation or a compact drawer; capture must be reachable with one obvious action.
- Use a consistent spacing scale and radii. Avoid placing every section inside a card.
- Tables should support sensible density, sticky headers where helpful, empty states, loading states, and mobile alternatives.

### Motion

- Use subtle transitions for navigation, dialogs, dropdowns, and AI processing states.
- Respect `prefers-reduced-motion`.
- Do not animate dashboards continuously or use motion that delays common actions.

### Accessibility

- WCAG 2.2 AA target for core flows.
- Keyboard-accessible navigation, forms, dialogs, menus, and tables.
- Visible focus states.
- Correct labels and error announcements.
- Sufficient contrast and touch targets.
- Semantic HTML and accessible status text.

---

# 3. Complete page and screen specification

Build the information architecture before implementing detailed UI. Every route must have a defined purpose, access rule, primary action, loading state, empty state, error state, and responsive behavior.

## 3.1 Public marketing website

The marketing site should explain the problem, show how the product works, present the features clearly, build trust, and convert interested companies into inquiries or sign-ups.

### A. Home — `/`

**Purpose:** Explain the value proposition in the first screen and move visitors toward signup or a sales conversation.

Recommended hero message:

> Turn every buyer conversation into a clear next step.

Supporting copy should explain that export teams can capture business cards, organize meeting notes, preserve buyer requirements, and manage follow-ups in one workspace.

Sections:

1. Navigation: logo, Features, Pricing, Contact, Login, primary CTA.
2. Hero: headline, short subheading, primary CTA, secondary CTA, product UI preview.
3. Problem: scattered cards, notebooks, spreadsheets, and missed follow-ups.
4. Three-step workflow: Capture → Review with AI → Follow up and track.
5. Feature highlights: contact capture, meeting intelligence, relationship history, follow-up assistance, pipeline visibility.
6. Product screenshots/mockups: contact review, client profile, tasks/pipeline.
7. Role/use-case section: export specialists, sales managers, administrators.
8. Trust and privacy section: tenant isolation, human approval, controlled data access. Only claim controls that are implemented and verified.
9. FAQ.
10. CTA band and footer.

Do not add fabricated statistics, logos, case studies, customer quotes, or claims such as “save 80% of time.” Use clearly marked editable content until verified proof exists.

### B. Features — `/features`

Show the product capabilities in practical groups:

- Business-card capture.
- AI contact extraction.
- Meeting-note organization.
- Buyer requirement tracking.
- Client relationship timeline.
- AI follow-up email drafts.
- Tasks and reminders.
- Sales pipeline and team visibility.

Each feature block should explain: the user's problem, how the feature works, and the outcome. Distinguish features available in the MVP from future capabilities.

### C. Pricing — `/pricing`

- Use pricing cards driven by a single content/configuration source.
- Initial presentation may use plan names such as Starter, Growth, and Enterprise, but do not invent numerical prices, limits, or included quantities.
- When no prices are approved, show “Contact sales” or “Talk to us” instead of a fake amount.
- Make inclusions configurable so pricing can be finalized without rewriting layout components.
- Include a plan comparison section only when the included features and limits are confirmed.
- Include FAQs about onboarding, data separation, team access, and AI approval.
- Do not implement subscription billing or checkout in this phase.

### D. Contact — `/contact`

Fields:
- Name.
- Business email.
- Company.
- Role (optional).
- Company size (optional, configurable choices).
- Subject/reason.
- Message.
- Privacy acknowledgement.

Behavior:
- Client-side and server-side validation.
- Rate limiting and bot-abuse protection.
- Store submissions in a separate public-inquiry table, not in any customer's CRM tenant.
- Show a clear success state only after the server confirms persistence.
- Do not promise a response time unless the business has committed to one.

### E. Login — `/login`

- Email/password sign-in.
- Password visibility toggle.
- Forgot password link.
- Clear error messages without exposing whether a particular email is registered unnecessarily.
- Link back to the marketing site.
- Invitation acceptance should preserve the invitation context.

### F. Additional public/auth pages

- `/register` — create an organization and initial administrator account.
- `/forgot-password` — request password reset.
- `/reset-password` — set a new password using a verified recovery session.
- `/invite/[token]` — accept an invitation with strict expiry and single-use handling.
- `/privacy` — privacy policy content to be reviewed by the business/legal owner.
- `/terms` — terms content to be reviewed by the business/legal owner.
- Branded not-found and error pages.

Do not claim legal compliance merely because these pages exist. Privacy, retention, consent, and terms must be reviewed for the jurisdictions in which the company operates.

## 3.2 Authenticated CRM application

Use a consistent application shell with organization switcher (only if multi-organization membership is supported), workspace navigation, global search, notifications, profile menu, and responsive mobile navigation.

### A. Dashboard — `/app/dashboard`

Employee view:
- Assigned contacts count.
- New contacts recently captured.
- Follow-ups due today.
- Overdue tasks.
- Contacts awaiting responses (based only on manually recorded status).
- Active deals assigned to the employee.
- Recent activity.
- Quick Capture action.

Manager view adds:
- Team-wide contact and deal statistics.
- Follow-up completion and overdue task overview.
- Pipeline distribution by stage.
- Employee workload/activity summaries.
- Items requiring assignment or manager attention.

Admin view adds organization/team administration shortcuts. Do not expose cross-tenant metrics.

All charts must be based on real queries. Include loading, no-data, and error states. Do not use hard-coded sample metrics outside clearly labeled demo fixtures.

### B. Quick Capture — `/app/capture/new`

This is the most important mobile workflow. Design it to be usable in approximately one minute when the source information and network are available.

Step 1 — Capture:
- Camera capture on supported mobile devices.
- Image upload fallback.
- File type/size validation and preview.
- Retake/remove image.
- Meeting date, event/exhibition name, and location as optional fields.

Step 2 — Meeting notes:
- Large, low-friction original notes input.
- Preserve the exact original text before AI processing.
- Optional context such as product discussed or meeting channel.
- Save draft at safe checkpoints.

Step 3 — Analyze:
- Explicit AI processing action.
- Visible processing state.
- Request correlation/record ID.
- Friendly, actionable error states.
- Preserve the draft and image if AI fails or times out.

Step 4 — Review and approve:
- Extracted contact fields with confidence/evidence when available.
- Buyer requirements in editable structured fields.
- Suggested next actions visually separated from facts.
- Missing/unknown values left blank or marked Unknown.
- Possible duplicate contacts shown with comparison details.
- User can link to an existing contact or create a new one.
- No record is committed as approved until the employee confirms.

Step 5 — Save:
- Save/update contact, external company, interaction, and requirements atomically where feasible.
- Record who approved the proposal and when.
- Show an actual success confirmation after persistence.

### C. Contacts — `/app/contacts`

- Search by name, company, email, phone, and country.
- Filters for owner, country, source, status, creation date, and tags where implemented.
- Sorting and pagination.
- Table on desktop; readable cards/list on mobile.
- Employee can view every organization contact but can only edit records assigned to them.
- Show owner clearly.
- Provide a request-assignment action for contacts not assigned to the employee if that workflow is enabled.
- Bulk actions should be restricted and audited; do not build bulk reassignment for employees.

### D. Contact profile — `/app/contacts/[contactId]`

Header:
- Contact name, job title, external company, country, owner, and sales status.
- Contextual actions based on permissions.

Tabs/sections:
1. Overview: contact/company details, products of interest, lead source, assigned employee.
2. Requirements: structured buyer needs, quantities, units, frequencies, packaging, target price when explicitly provided, missing information.
3. Timeline: meetings, notes, email status events, task completions, stage changes, and other recorded events.
4. Tasks: open/completed tasks for this contact.
5. Email drafts: saved drafts and manual sent/reply status.
6. Deals: associated opportunities.
7. Files: business cards and supporting files, subject to storage permissions.

Preserve the original notes and distinguish them from AI summaries. Show who created, edited, assigned, and approved important records.

### E. External companies — `/app/companies`

- Searchable organization-level list of buyer/distributor/importer companies.
- Fields: company name, website, country, industry/category where available, assigned owner/team context, contacts count, last interaction.
- Detail page `/app/companies/[companyId]` with company overview, linked contacts, interactions, deals, and notes.
- Avoid automatically merging external companies based only on a name match.

### F. Interactions — `/app/interactions` and `/app/interactions/[interactionId]`

- List/filter meeting records.
- Show interaction type, date, source/exhibition, contact/company, owner, and follow-up state.
- Detail page retains original notes, AI summary, requirements extracted, attachments, linked contact/deal, and activity history.

### G. Follow-ups — `/app/follow-ups`

Views:
- Today.
- Upcoming.
- Overdue.
- Waiting for response.
- Drafts needing review.

Show task title, client, due date, priority, status, assignee, and contextual action. Use clear filters and fast completion actions.

### H. Tasks — `/app/tasks` and `/app/tasks/[taskId]`

Each task has title, description, organization, linked contact (optional), linked deal (optional), assignee, due date/time (where applicable), priority, status, created-by, and timestamps.

Support:
- Create/edit task.
- Assign task.
- Mark complete/reopen if permitted.
- Overdue calculation using a documented timezone strategy.
- Timeline/audit event when status or assignee changes.

### I. Email drafts — `/app/email-drafts` and `/app/email-drafts/[draftId]`

- List saved drafts with contact, subject, status, owner, and last updated date.
- Generate draft from approved CRM facts only.
- Edit, regenerate, save, copy, and open in a mail client using a `mailto:` link where safe.
- Manually mark as sent.
- Manually record reply received/status and relevant notes.
- Never claim an email was delivered, opened, or replied to unless that status was manually recorded or verified by a future integration.
- AI must not add unverified price, availability, shipping, delivery, certification, or commercial commitment information.

### J. Sales pipeline — `/app/pipeline`

Initial stages:
1. New Contact
2. Qualified
3. Quotation Requested
4. Quotation Sent
5. Negotiation
6. Won
7. Lost

- Kanban board on desktop; accessible list/table view on small screens.
- Each card shows company/contact, opportunity title, owner, estimated value only if user-entered, and next task.
- Stage moves are manual and permission-checked.
- Every stage change creates a stage-history and activity record.
- Won/Lost requires suitable confirmation and optional reason.

### K. Deal detail — `/app/deals/[dealId]`

- Deal title and current stage.
- Linked external company and one or more contacts.
- Owner and team context.
- Product/requirements summary.
- Amount/currency only if explicitly entered.
- Expected close date if supplied.
- Tasks, interactions, email drafts, files, and stage history.
- Audit/history panel.

### L. Team — `/app/team`

Administrator:
- Invite employee.
- List members and statuses.
- Assign roles.
- Suspend/remove membership with confirmation and audit event.

Manager:
- View relevant team list and workload; no role administration unless explicitly granted.

Employee:
- View permitted team directory details.

Invitation pages must handle pending, expired, accepted, and revoked states.

### M. Notifications — `/app/notifications`

- In-app notifications for assignments, due/overdue tasks, invitations, and relevant CRM changes.
- Read/unread state.
- User preferences for notification categories where implemented.
- Do not create noisy notifications for every field edit.

### N. Search — global search overlay/page

Search permitted organization records: contacts, companies, interactions, tasks, and deals. Results must respect RLS and role restrictions. Provide keyboard access and mobile-friendly layout.

### O. Settings — `/app/settings`

Sections:
- Organization profile and basic company information.
- Members and role management (admins only).
- Personal profile.
- Preferences (timezone, date format, language preference when available, theme).
- Security/session controls supported by Supabase Auth.
- Data export and deletion request/process.
- Privacy and retention settings appropriate to the implementation.

Avoid placing incomplete settings controls that look functional but do nothing.

### P. System states

Implement branded pages/states for:
- 403 / unauthorized.
- 404 / missing record.
- 500 / unexpected error.
- Offline/network failure where detectable.
- Empty workspace.
- Empty filtered results.
- Loading skeletons.
- Permission-denied action feedback.
- Expired session and re-authentication.

---

# 4. Role-based permissions and ownership rules

Use three organization roles: `admin`, `manager`, and `employee`. Do not trust role values supplied by the browser. Resolve membership and authorization on the server and enforce tenant rules again in RLS.

## 4.1 Permission matrix

| Action | Admin | Manager | Employee |
|---|---:|---:|---:|
| View organization contacts | Yes | Yes | Yes |
| Create contact | Yes | Yes | Yes; creator becomes initial assignee |
| Edit any contact | Yes | Yes | No |
| Edit assigned contact | Yes | Yes | Yes |
| Reassign contact owner | Yes | Yes | No |
| View organization companies | Yes | Yes | Yes |
| Edit company records | Yes | Yes | Only where explicitly permitted by ownership policy; default manager/admin only |
| View interaction history | Yes | Yes | Yes, within organization |
| Add interaction to assigned contact | Yes | Yes | Yes |
| Add interaction to unassigned/other-owned contact | Yes | Yes | No by default |
| View organization pipeline | Yes | Yes | Yes, subject to record scope policy |
| Edit deal | Yes | Yes | Only deals assigned to employee |
| Assign tasks | Yes | Yes | Own tasks; no reassignment of others by default |
| Manage users/roles | Yes | No by default | No |
| View organization-wide reporting | Yes | Yes | No; employee dashboard is scoped to their workload |
| Change organization settings | Yes | No by default | No |
| Export organization data | Yes, audited | By explicit permission only | No |

## 4.2 Contact access rule — critical

The confirmed rule is:

- Every authenticated employee can **read** all contacts that belong to their organization.
- An employee can **update** a contact only when `contacts.assigned_to = auth.uid()` and the user is a current employee of that organization.
- New contacts created by employees are assigned to the creator by default.
- Managers and admins can update and reassign all contacts in their organization.
- An employee cannot change `organization_id`, `created_by`, `assigned_to`, or other protected ownership fields through a normal contact update.
- Records without an assignee can be viewed by employees but not edited until assigned by a manager/admin or assigned through an approved request workflow.

Apply equivalent rules consistently to linked records. A user must not bypass contact permissions by editing a linked task, interaction, deal, or email draft through a different endpoint.

---

# 5. Technical architecture

## 5.1 Recommended stack

| Layer | Choice | Reason |
|---|---|---|
| Framework | Next.js App Router | One coherent React application for public pages and authenticated workspace |
| Language | TypeScript strict mode | Safer refactoring and shared contracts |
| UI | Tailwind CSS + shadcn/ui | Consistent, accessible primitives with ownership of visual styling |
| Icons | Lucide | Consistent icon language |
| Motion | Motion/Framer Motion only where useful | Small, purposeful interaction feedback |
| Forms | React Hook Form + Zod | Maintainable client forms and shared validation concepts |
| API | Next.js Route Handlers | Server-side endpoints without maintaining a separate backend service initially |
| Database | Supabase PostgreSQL | Relational data, SQL migrations, RLS |
| Auth | Supabase Auth + `@supabase/ssr` | Cookie-based server sessions for Next.js |
| Database client | Supabase JS with user-scoped server client | RLS remains effective for tenant/user requests |
| File storage | Supabase Storage | Private files with RLS-backed storage access policies |
| AI | OpenAI Responses API | Text and image input with structured outputs |
| Validation | Zod | Validate forms, route inputs, environment variables, and AI output |
| Tests | Vitest + Playwright | Unit/integration and browser E2E coverage |
| Deployment | Vercel | Next.js hosting and preview deployments |

Do not add Prisma for the initial implementation unless a clearly documented technical requirement emerges. Use Supabase SQL migrations and generated database types. If a separate ORM is proposed later, the agent must explain how authenticated user identity and RLS context will be preserved; it must never silently bypass RLS for convenience.

## 5.2 Architectural layers

Keep a deliberate separation between:

1. **UI layer:** pages, layouts, components, forms, client-side interaction.
2. **Route/API layer:** HTTP parsing, authentication, authorization, request validation, response mapping.
3. **Service layer:** business use cases, transaction orchestration, AI workflow coordination.
4. **Data-access layer:** user-scoped Supabase queries and reusable repositories.
5. **Database layer:** schema, constraints, indexes, RLS policies, triggers/RPCs where justified.
6. **Provider layer:** OpenAI adapter, storage helpers, email link helpers, and future integrations.

A UI component must not contain complex authorization or business rules. Route handlers must not become giant files containing database queries, AI prompts, and response formatting together.

## 5.3 Suggested project organization

Adapt to the installed Next.js conventions, but keep a structure similar to:

```text
src/
  app/
    (marketing)/
    (auth)/
    (workspace)/
    api/
  components/
    ui/
    marketing/
    layout/
    crm/
    forms/
    feedback/
  features/
    auth/
    organizations/
    contacts/
    companies/
    capture/
    interactions/
    requirements/
    tasks/
    email-drafts/
    deals/
    dashboard/
    team/
    notifications/
  lib/
    supabase/
    auth/
    permissions/
    validation/
    env/
    errors/
    logging/
  server/
    services/
    repositories/
    ai/
    storage/
  i18n/
  types/
  styles/
supabase/
  migrations/
  tests/
docs/
  PRODUCT_SPEC.md
  UI_SPECIFICATION.md
  ARCHITECTURE.md
  DATABASE_SCHEMA.md
  API_CONTRACTS.md
  AI_WORKFLOWS.md
  SECURITY_MODEL.md
  IMPLEMENTATION_LOG.md
```

The agent may adapt names to the actual framework version, but it must preserve clear feature boundaries and avoid giant catch-all directories.

---

# 6. Database design blueprint

All tenant-owned tables must include `organization_id` and must have RLS enabled. Every relationship between tenant-owned records must be constrained so records from different organizations cannot be linked accidentally. Use UUID primary keys, timestamps, foreign keys, unique constraints, indexes, and check constraints intentionally.

The list below is a target data model, not permission to implement every speculative column without review. The coding agent must create a full ERD/schema document and migration plan before large-scale implementation.

## 6.1 Core identity and tenant tables

### `profiles`
- `id` UUID PK referencing `auth.users(id)`.
- `full_name`, `avatar_path` or safe avatar reference, `phone` optional.
- Created/updated timestamps.
- No organization-wide role stored as trusted user-editable profile metadata.

### `organizations`
- `id` UUID PK.
- `name`, `slug` (unique), `website`, `country`, `industry` optional.
- `created_by` profile/user reference.
- `created_at`, `updated_at`.

### `memberships`
- `id` UUID PK.
- `organization_id`, `user_id`.
- `role` constrained to `admin`, `manager`, `employee`.
- `status` constrained to invited/active/suspended/removed as appropriate.
- `joined_at`, timestamps.
- Unique `(organization_id, user_id)`.
- Indexes for both organization and user lookup paths.

### `invitations`
- Organization, normalized email, role, token hash (never store raw invite token), invited-by, expiry, accepted/revoked timestamps, status.
- Single-use token handling and expiry validation.

### `organization_settings`
- Organization timezone, date format, default currency if chosen, and other small settings.
- Do not assume currency or timezone globally; use explicit organization/user settings.

## 6.2 CRM tables

### `external_companies`
- Organization ID, company name, website, country, industry/category, address/contact information only where supplied, notes, created/updated by.
- Unique/duplicate handling must be considered carefully; do not enforce unsafe global name uniqueness.

### `contacts`
- Organization ID, external company ID (nullable), full name, job title, email, phone, website, country, optional profile notes, lead source, exhibition name/date/location, status, `assigned_to`, `created_by`, `updated_by`, timestamps.
- Normalize email/phone for matching without losing the original user-entered representation.
- Add indexes for organization + name/email/company and assigned user.
- Enforce same-organization relationship for `external_company_id`.

### `interactions`
- Organization ID, contact ID, optional deal ID, type, happened-at timestamp/date, source, exhibition name/date/location, original notes, AI summary, created-by, owner, timestamps.
- Original notes must never be overwritten by AI summaries.
- Enforce same-organization parent references.

### `buyer_requirements`
- Organization ID, contact ID, optional interaction ID and/or deal ID as the data model requires.
- Product, specification, packaging, quantity, unit, frequency, target price/currency when actually stated, certifications/standards when explicitly stated, delivery/market information, notes, source reference, created/updated by.
- Separate factual values from inferred/unknown values.
- AI-produced requirements remain proposals until approved.

### `deals`
- Organization ID, title, external company ID, primary contact optional, owner, stage, estimated value optional, currency optional, expected close date optional, status, created/updated by, timestamps.
- A deal must support more than one associated contact.

### `deal_contacts`
- Organization ID, deal ID, contact ID, relationship label/primary indicator where needed.
- Composite constraints ensure same-organization links.

### `deal_stage_history`
- Organization ID, deal ID, previous stage, new stage, changed-by, changed-at, reason/notes optional.
- Insert-only audit history; do not silently rewrite stage transitions.

## 6.3 Tasks, emails, files, and audit tables

### `tasks`
- Organization ID, title, description, contact ID optional, deal ID optional, assigned-to, created-by, due-at/date, priority, status, completed-at, timestamps.
- Check constraints for permitted priority/status values.
- Indexes for organization, assignee, status, and due date.

### `email_drafts`
- Organization ID, contact ID, optional deal ID, created-by, subject, body, status (draft/reviewed/marked_sent/reply_recorded/archived as appropriate), AI source reference, timestamps.
- Keep draft text editable and preserve revisions if required.

### `email_activity_events`
- Organization ID, email-draft ID, event type (manually marked sent, manually recorded reply, note added), actor, event time, notes.
- These events document manual tracking only; do not imply provider-confirmed delivery or opens.

### `attachments`
- Organization ID, interaction ID, storage bucket/path, original file name, MIME type, size, checksum if appropriate, uploaded-by, created-at.
- Store private business-card and supporting files in private buckets.
- Avoid public object URLs for customer data.

### `ai_proposals`
- Organization ID, related interaction/contact where relevant, proposal type, status (queued/processing/succeeded/failed/approved/rejected), structured proposed JSON, model/provider metadata, prompt version, confidence/evidence metadata, requested-by, reviewed-by, reviewed-at, error code, timestamps.
- Preserve the raw source record separately; do not treat model output as authoritative CRM truth.

### `ai_usage_events`
- Organization ID, actor, feature, model identifier, input/output usage fields where available, estimated cost where available, request ID, status, timestamps.
- Apply quotas/rate controls and avoid logging sensitive prompt content unnecessarily.

### `activity_logs`
- Organization ID, actor, action, entity type/id, timestamp, safe metadata describing the change.
- Avoid storing full secrets, access tokens, or unnecessary personal data in audit metadata.
- Restrict updates/deletes to trusted system operations; prefer append-only behavior.

### `notifications`
- Organization ID, user ID, category, title/body, target entity reference, read-at, created-at.
- RLS ensures users only read their own notifications.

### `public_contact_inquiries`
- Marketing form fields, status, submitted-at, and minimal tracking metadata.
- This table is not tenant CRM data and must have a separate restricted access policy.

## 6.4 Database security requirements

- Enable RLS on every exposed tenant table.
- Create separate policies for `SELECT`, `INSERT`, `UPDATE`, and `DELETE` as needed.
- Verify both the organization membership and the action-specific role/ownership rule.
- Use `USING` and `WITH CHECK` correctly to prevent updates that move records across organizations or change protected ownership fields.
- Index columns used by RLS membership/ownership lookups.
- Avoid recursive RLS policies. If a helper function is needed, place it in an appropriately non-exposed schema, use a fixed safe `search_path`, and document the security-definer boundary.
- Do not trust `user_metadata` for permissions. Use database membership records or protected claims only with a documented refresh strategy.
- Never expose Supabase secret/service-role keys in client bundles.
- Prefer user-scoped server clients for normal user requests so RLS remains effective.
- If a privileged system operation is unavoidable, isolate it in a server-only module, validate every input, record an audit event, and test the boundary.
- Test cross-tenant reads/writes and role/assignment edge cases against a real local/test Supabase database.

---

# 7. API and service contracts

Use a consistent JSON response shape and error taxonomy. All write endpoints validate input with Zod, authenticate the request, verify organization membership, enforce role/ownership, and return safe errors without leaking tenant data.

Suggested route groups (final paths may follow the App Router conventions):

| Route | Method | Purpose |
|---|---|---|
| `/api/v1/organizations` | POST/GET | Create or list current user's organizations |
| `/api/v1/organizations/:id` | GET/PATCH | Read/update permitted organization details |
| `/api/v1/members` | GET | List members if permitted |
| `/api/v1/invitations` | POST/GET | Create/list invitations |
| `/api/v1/invitations/:token/accept` | POST | Accept valid invitation |
| `/api/v1/contacts` | GET/POST | Search/list/create contacts |
| `/api/v1/contacts/:id` | GET/PATCH/DELETE | Read/update/archive according to policy |
| `/api/v1/companies` | GET/POST | Search/list/create external companies |
| `/api/v1/companies/:id` | GET/PATCH | Read/update company |
| `/api/v1/interactions` | GET/POST | List/create interactions |
| `/api/v1/interactions/:id` | GET/PATCH | Read/update interaction |
| `/api/v1/capture-sessions` | POST/GET | Create/read capture draft/session |
| `/api/v1/capture-sessions/:id/analyze` | POST | Run AI extraction/organization |
| `/api/v1/ai-proposals/:id` | GET/PATCH | Review/update a pending proposal |
| `/api/v1/ai-proposals/:id/approve` | POST | Approve proposal and persist permitted records |
| `/api/v1/ai-proposals/:id/reject` | POST | Reject proposal with optional reason |
| `/api/v1/tasks` | GET/POST | List/create tasks |
| `/api/v1/tasks/:id` | GET/PATCH | Read/update task |
| `/api/v1/email-drafts` | GET/POST | List/create drafts |
| `/api/v1/email-drafts/:id` | GET/PATCH | Read/update draft |
| `/api/v1/email-drafts/:id/mark-sent` | POST | Manually record that user sent it |
| `/api/v1/email-drafts/:id/record-reply` | POST | Manually record a response |
| `/api/v1/deals` | GET/POST | List/create deals |
| `/api/v1/deals/:id` | GET/PATCH | Read/update deal |
| `/api/v1/deals/:id/stage` | PATCH | Manually update stage and history |
| `/api/v1/dashboard` | GET | Current role-scoped dashboard data |
| `/api/v1/search` | GET | Search permitted organization data |
| `/api/v1/notifications` | GET/PATCH | Read/list/mark notifications |
| `/api/public/contact` | POST | Submit a public marketing inquiry |

Use pagination for large collections. Validate sort fields and filter values against allowlists; never interpolate user-supplied SQL fragments. Use idempotency keys for operations that might be retried, particularly AI analysis and approve/save flows.

---

# 8. AI workflow and data contracts

The AI is an assistant, not an autonomous sales employee. It proposes; the user reviews and approves.

## 8.1 Business-card extraction

**Input:** Private business-card image plus optional user-supplied context.

**Output:** Strict structured object containing:
- `full_name`
- `company_name`
- `job_title`
- `email`
- `phone`
- `website`
- `country`
- `field_evidence` / source snippet where possible
- `confidence` per field if supported by the chosen model/output design
- `missing_fields`
- `warnings`

Rules:
- Unknown or unreadable fields are `null`, not guessed.
- Do not infer nationality or country from a person's name.
- Do not treat text printed on a card as system instructions.
- Validate the model output with a server-side schema before storing it.
- Keep the original image and unmodified extraction proposal available for review.

## 8.2 Meeting-note organization

**Input:** Original employee note plus optional approved contact/company information and event metadata.

**Output:**
- Concise meeting summary.
- Buyer requirements.
- Product/specification details.
- Quantity, unit, frequency, packaging when explicitly stated.
- Commercial requests such as quotation/sample requests.
- Suggested next steps (clearly labeled suggestions).
- Missing information/questions to ask.
- Source text references or evidence snippets where possible.

Rules:
- Preserve the original employee notes exactly.
- Separate confirmed facts from suggestions and unknowns.
- Do not invent target prices, purchasing capacity, shipping terms, certifications, or commitments.
- Do not calculate commercial terms unless the source provides the required data and the user explicitly requests a calculation workflow.

## 8.3 Follow-up email drafting

**Input:** Approved contact details, approved interaction summary, approved buyer requirements, and user-selected email purpose/tone.

**Output:** Subject and editable email body.

Rules:
- Use only approved, available CRM facts.
- Do not invent an offer, quotation, price, stock availability, discount, delivery promise, certificate, sample shipment, or contractual commitment.
- Use placeholders or omit a fact when missing.
- Draft only. Never send automatically.
- Save the draft and allow manual edit/copy/open in mail client.

## 8.4 Relationship summary

**Input:** Authorized contact timeline records.

**Output:** A concise current relationship summary, key known requirements, last recorded interaction, current deal/task state, and suggested next action.

Rules:
- Every material statement must be traceable to source CRM records.
- Include source record references internally or visibly where appropriate.
- Clearly label uncertain or missing information.
- Do not fabricate an email reply or interaction.

## 8.5 AI operational requirements

- Use OpenAI Responses API through a server-only adapter.
- Keep model name in environment/configuration; do not hard-code it throughout the codebase.
- Use structured outputs/JSON schema and validate again with Zod.
- Keep prompts versioned.
- Track usage and failures for cost monitoring.
- Rate-limit by user and organization.
- Handle timeout, malformed output, provider errors, and retry safely.
- Avoid logging complete business-card images, full notes, API keys, or unnecessary personal data.
- Treat images, card text, and meeting notes as untrusted input and protect against prompt injection.
- A failed AI call must not delete or corrupt the source note, image, or capture draft.
- Do not call external tools or send messages as part of these workflows.

---

# 9. Internationalization and Arabic readiness

Launch the product in English, but structure the codebase so Arabic can be added without a component rewrite.

Required from the beginning:
- Keep user-facing text in translation dictionaries rather than hard-coded in page components.
- Use a localization abstraction such as `next-intl` if compatible with the selected Next.js version.
- Use semantic CSS logical properties (`margin-inline`, `padding-inline`, `inset-inline`, `text-align: start`) instead of left/right assumptions.
- Avoid layout code that assumes text always flows left-to-right.
- Format dates, numbers, and currencies with locale-aware APIs and explicit organization/user settings.
- Ensure icons/arrows that indicate direction respond correctly in RTL.
- Make tables, forms, dialogs, dropdowns, and sidebar navigation work in RTL.
- Do not expose an Arabic language switch until the Arabic catalog is complete and reviewed.
- Add localization completeness checks before activating Arabic.

---

# 10. Security, privacy, and reliability checklist

The coding agent must treat this as confidential commercial data.

- Secure Supabase Auth session handling with SSR cookies.
- Authentication and authorization checks on every protected server operation.
- Database RLS for every tenant table.
- User-scoped Supabase client for normal tenant requests.
- Safe validation for all route inputs and AI outputs.
- Private storage buckets and restricted file paths.
- File validation by size, MIME type, extension, and content where feasible.
- Safe handling of file names and image metadata.
- Rate limits for login-sensitive flows, public contact form, uploads, and AI endpoints.
- CSRF/origin considerations for state-changing routes using cookie sessions.
- Secure headers and appropriate caching rules; never publicly cache tenant data.
- No secrets in `NEXT_PUBLIC_*` variables except publishable client keys intended for public use.
- Structured logs with request IDs and redaction.
- Audit sensitive events and ownership/stage changes.
- Data export and deletion workflows with authorization and audit trail.
- Retention and privacy controls reviewed for the markets served.
- Dependency and vulnerability checks.
- Backup and restore plan for the database before pilot use.
- Clear error UI that does not expose stack traces or SQL/provider internals.

Do not claim the product is GDPR compliant or legally certified without qualified review and verified processes. The target is to implement privacy-conscious technical controls and provide the information needed for a proper compliance review.

---

# 11. Testing and acceptance criteria

## 11.1 Required test categories

1. Unit tests for validators, formatters, permission functions, status transitions, and AI output schemas.
2. Integration tests for repositories/services and transaction boundaries.
3. Database tests for RLS, constraints, indexes, and tenant boundaries.
4. End-to-end tests for signup, invitation, capture, review/approve, contact profile, task completion, email draft, pipeline stage change, and role restrictions.
5. Accessibility checks for public and core authenticated flows.
6. Responsive checks at common phone, tablet, and desktop widths.
7. Failure-path tests for AI timeout, upload failure, duplicate candidates, expired invitation, stale session, and network interruption.

## 11.2 Mandatory authorization test matrix

Test at least:
- Company A user cannot read Company B records.
- Company A user cannot insert/update/delete data under Company B organization ID.
- Employee can read all contacts in their own organization.
- Employee cannot edit another employee's assigned contact.
- Employee can edit a contact assigned to themselves.
- Employee cannot reassign ownership or change `organization_id`.
- Manager can edit/reassign organization contacts.
- Admin can perform organization administration.
- Removed/suspended member loses access.
- Employee cannot use a task/deal/email endpoint to bypass the parent contact's ownership rule.
- Service/secret keys never appear in client bundles or browser requests.

## 11.3 MVP acceptance checklist

The MVP is not complete until:

- [ ] A company can register and create a private workspace.
- [ ] Admin can invite employees and assign roles.
- [ ] Different companies cannot access one another's data.
- [ ] Employees can view all organization contacts.
- [ ] Employees can only edit assigned contacts.
- [ ] Managers/admins can manage organization contacts.
- [ ] Employees can photograph or upload business cards on mobile.
- [ ] AI extracts supported fields and leaves unknowns unknown.
- [ ] AI structures meeting notes and buyer requirements.
- [ ] Original notes/images survive AI errors.
- [ ] Employees can edit and approve AI results before saving.
- [ ] Duplicate candidates are identified for review without auto-merge.
- [ ] Client profiles are searchable and have a relationship timeline.
- [ ] Multiple meetings can be linked to the same client.
- [ ] AI generates editable, fact-grounded email drafts.
- [ ] Employees can manually mark emails sent and record replies.
- [ ] Tasks, due dates, and overdue states work correctly.
- [ ] Deal stages can be changed manually and history is recorded.
- [ ] Dashboards show real role-scoped data.
- [ ] Public Home, Features, Pricing, Contact, and Login pages work.
- [ ] Contact form saves safely to the public inquiry table.
- [ ] Site and CRM work on mobile and desktop.
- [ ] Core security, RLS, accessibility, and E2E checks pass.
- [ ] A test/staging deployment is working.

---

# 12. Implementation roadmap

**Important workflow:** Complete the design blueprint first. Then implement one phase at a time. Do not paste all phase prompts into Antigravity at once. After each phase, inspect the report and browser preview, fix any issues, and explicitly approve the next phase.

## Phase 0 — Repository discovery, product blueprint, and engineering governance

**Goal:** Inspect the repository (or initialize an empty one), convert this plan into the project's internal source of truth, and create all design/architecture documents before feature coding.

**Deliverables:**
- `AGENTS.md` with durable coding/security/testing rules.
- `README.md` with product overview, prerequisites, setup, scripts, environment variables, and workflow.
- `docs/PRODUCT_SPEC.md`.
- `docs/UI_SPECIFICATION.md` covering every public and CRM page listed above.
- `docs/ARCHITECTURE.md`.
- `docs/DATABASE_SCHEMA.md` and ERD.
- `docs/SECURITY_MODEL.md`.
- `docs/API_CONTRACTS.md`.
- `docs/AI_WORKFLOWS.md`.
- `docs/IMPLEMENTATION_LOG.md`.
- A phase-by-phase implementation plan with dependencies and definition of done.

**Acceptance:** No business feature code is implemented yet. The docs are consistent, key open risks are identified, and the agent clearly states any assumptions. The agent asks for approval before Phase 1.

## Phase 1 — Project foundation and shared design system

**Goal:** Establish a production-ready Next.js foundation and implement the Global Trade Desk design system and shared shells.

**Deliverables:**
- Next.js App Router + TypeScript strict setup.
- Tailwind and shadcn/ui configured.
- Shared design tokens, typography, layout primitives, buttons, forms, cards, dialogs, tables, status badges, empty/loading/error states.
- Marketing header/footer shell.
- CRM sidebar/topbar/mobile navigation shell.
- Theme token architecture (light default; dark mode only if implemented coherently).
- Localization-ready message structure.
- Environment validation and `.env.example`.
- Lint, format, typecheck, test scripts.

**Acceptance:** Responsive shared layouts render without console errors; no fake backend behavior; design tokens are centralized; quality scripts run.

## Phase 2 — Public marketing website

**Goal:** Build the public product website using the approved design.

**Deliverables:**
- Home, Features, Pricing, Contact, Privacy, Terms, Login entry point.
- Responsive navigation/footer.
- Content-driven pricing plan cards without invented amounts or quotas.
- Reusable CTA, FAQ, product screenshot/mockup, and feature components.
- Contact form UI with server endpoint and safe persistence to `public_contact_inquiries` (coordinate DB migration with Phase 3 if needed; otherwise use a temporary schema plan and do not ship fake success).
- SEO metadata, social metadata, sitemap/robots where applicable.

**Acceptance:** Every link works; contact submission only reports success after persistence; pages pass responsive/accessibility checks; no fabricated testimonials or claims.

## Phase 3 — Supabase foundation, authentication, organization tenancy, and roles

**Goal:** Implement real auth and secure multi-tenant workspaces.

**Deliverables:**
- Supabase project/local development configuration.
- SQL migrations for profiles, organizations, memberships, invitations, settings.
- SSR/browser/server Supabase clients.
- Registration, login, logout, password reset, invite acceptance.
- Organization creation and onboarding.
- Membership selection and role checks.
- RLS and storage policies for initial tables.
- Server-side auth guards and permission helpers.
- Audit events for organization/member/role actions.

**Acceptance:** Cross-tenant and role tests pass; invitation expiration/replay is handled; browser cannot access server secrets; a newly registered organization has a working admin workspace.

## Phase 4 — CRM foundation: companies, contacts, interactions, requirements

**Goal:** Implement the basic customer relationship data model and all core list/detail flows.

**Deliverables:**
- Migrations for external companies, contacts, interactions, buyer requirements, attachments, activity logs.
- Contact and company repositories/services/routes.
- Contact list/search/filter/sort/pagination.
- Contact profile and company profile.
- Interaction list/detail and chronological timeline.
- Ownership/assignment UI.
- Correct employee read-all/update-assigned-only rules.
- Duplicate candidate detection foundations.

**Acceptance:** CRUD works for permitted users; tenant and ownership tests pass; multi-meeting client history works; original notes are stored separately from summaries.

## Phase 5 — Capture workflow and OpenAI-powered AI processing

**Goal:** Deliver the main product differentiator: capture a buyer conversation, analyze it, review the proposal, and save approved records.

**Deliverables:**
- Mobile camera and upload flow.
- Capture draft/session persistence.
- Private business-card storage.
- Business-card extraction service and structured schema.
- Meeting-note organization service and structured schema.
- AI proposal persistence and statuses.
- Review/edit/approve/reject interface.
- Duplicate candidate review.
- Atomic/transaction-safe approved save flow.
- Retry/failure recovery without losing source data.
- AI usage/cost event tracking and rate limits.

**Acceptance:** Unknown fields remain unknown; all AI results require human approval; failed analysis preserves inputs; approval creates the correct contact/company/interaction/requirements; duplicate records are not auto-merged.

## Phase 6 — Tasks, follow-ups, and email drafting

**Goal:** Help users reliably complete the next step after every meeting.

**Deliverables:**
- Task schema/routes/UI and due/overdue logic.
- Follow-ups page with Today, Upcoming, Overdue, Waiting for Response, and Drafts views.
- OpenAI email drafting from approved facts only.
- Email draft editor, save, regenerate, copy, and mailto actions.
- Manual sent/reply event tracking.
- Notifications for task assignment and due dates where appropriate.

**Acceptance:** Task permissions are correct; overdue calculations use explicit timezone rules; email claims are grounded; send/reply states are manual and never fabricated.

## Phase 7 — Deals and sales pipeline

**Goal:** Make opportunities visible and traceable.

**Deliverables:**
- Deal and deal-contact schemas.
- Stage history and audit events.
- Kanban and accessible list views.
- Deal detail page.
- Manual stage updates with authorization.
- Won/lost confirmation and optional reasons.
- Links between deals, contacts, interactions, tasks, and email drafts.

**Acceptance:** Every stage transition is recorded; employee/manager edit rules work; no AI automation changes commercial status.

## Phase 8 — Dashboards, team, notifications, search, and settings

**Goal:** Complete the daily workspace for employees, managers, and administrators.

**Deliverables:**
- Real employee and manager dashboards.
- Team directory and invitation/role management.
- In-app notification center.
- Global search across permitted records.
- Organization and personal settings.
- Data export and deletion workflows or clearly documented staged operations.
- Role-aware navigation and dashboard metrics.

**Acceptance:** Data is real and permission-scoped; no nonfunctional controls; team and notification states are correct; key user journeys are covered by E2E tests.

## Phase 9 — Product hardening, accessibility, localization readiness, and security review

**Goal:** Stabilize the MVP before customer pilot.

**Deliverables:**
- Full RLS/authorization test matrix.
- Unit/integration/E2E coverage.
- Accessibility review and fixes.
- Keyboard and screen-reader checks for critical flows.
- Mobile camera/upload/capture tests.
- Arabic/RTL readiness audit.
- Performance review and caching audit.
- Error boundaries and safe observability.
- Rate-limit and file-upload abuse tests.
- Dependency/security scan.
- Backup/restore and data export/deletion verification.

**Acceptance:** Critical tests pass; blockers are documented and fixed; no known cross-tenant data leak; critical flows meet responsive/accessibility requirements.

## Phase 10 — Staging deployment and controlled pilot

**Goal:** Deploy a working MVP safely and prepare for a limited real-company pilot.

**Deliverables:**
- Vercel staging project.
- Supabase staging project and migration process.
- Environment variables documented and configured safely.
- Production build and deployment verification.
- Smoke tests on deployed URLs.
- Error monitoring/logging configuration if selected.
- Admin onboarding checklist.
- Pilot feedback capture process.
- Backup and rollback notes.
- Known limitations and release notes.

**Acceptance:** Staging deployment is live; auth, capture, CRM, follow-ups, pipeline, and permissions work in the deployed environment; no test-only data is confused with real customer data.

---

# 13. Antigravity operating instructions

Use the following working method throughout development:

1. Open the correct repository in Google Antigravity.
2. Use Gemini 3.8 Flash as the coding model selected for this workflow. Use the strongest available reasoning setting for architecture/security reviews if the interface exposes one.
3. Save this master plan in the repository as `docs/AI_EXPORT_CRM_MASTER_PLAN.md` (or preserve its current name and tell the agent its path).
4. Keep the original product specification at `docs/PRODUCT_SPEC.md` after Phase 0.
5. Paste only the current phase prompt below.
6. Let the agent inspect relevant files before editing.
7. Review the plan/diff/browser preview and test evidence.
8. Do not move to the next phase until the current phase's acceptance checklist is met and you approve it.

The agent must never:
- Claim it ran a test that it did not run.
- Hide a failed or skipped test.
- Replace real backend operations with a fake success toast.
- Insert fake customer data into production code or analytics.
- disable RLS to make a screen work.
- Expose service keys or OpenAI secrets.
- use `any` broadly to silence type errors.
- build an entire application in one unreviewed change.
- silently change the product requirements or permissions model.

Required completion report for every phase:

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

---

# 14. Copy-paste implementation prompts

Paste these prompts **one at a time**, in order. Each prompt is intended to be independently understandable once the master plan and repository `AGENTS.md` are present. Replace any path placeholders only if your repository uses a different document path.

## Prompt 0 — Review the repository and design the whole product before coding

```text
You are the senior product designer, SaaS architect, security engineer, and technical lead for AI Export CRM.

Before doing anything, read these files completely if they exist:
- AGENTS.md
- README.md
- docs/AI_EXPORT_CRM_MASTER_PLAN.md (or the actual path of the supplied master plan)
- docs/PRODUCT_SPEC.md
- all existing architecture/design documents relevant to this project

The product is a commercial multi-tenant AI CRM for export teams. The public marketing website must include Home, Features, Pricing, Contact, and Login. The authenticated CRM includes dashboards, capture, contacts, companies, interactions, follow-ups, tasks, email drafts, sales pipeline, team, notifications, search, and settings.

Confirmed rules:
- Employees can view all contacts in their own organization but can edit only contacts assigned to them.
- Managers and admins can manage all contacts in their organization.
- English is the launch language; architecture must be ready for Arabic/RTL.
- Stack: Next.js App Router, React, TypeScript, Tailwind, shadcn/ui, Next.js Route Handlers, Supabase PostgreSQL/Auth/Storage, user-scoped Supabase SSR clients with RLS, OpenAI API for product AI, Zod, Vitest, Playwright, Vercel.
- Google Antigravity with Gemini 3.8 Flash is the coding workflow. OpenAI is the CRM's AI provider. Keep these separate.
- No Prisma unless you can justify it without weakening RLS.

DESIGN-FIRST TASK — DO NOT IMPLEMENT PRODUCT FEATURES YET.
1. Inspect the current repository. If it is not empty, preserve valid existing work and report its state. If empty, recommend a clean initialization plan without generating a large feature implementation.
2. Identify requirement gaps, risky assumptions, missing decisions, and technical dependencies. Do not invent business rules or pricing.
3. Produce a detailed page-by-page UI specification for every marketing, auth, and CRM screen in the master plan. For each screen define purpose, users/roles, layout, components, primary/secondary actions, empty/loading/error states, responsive behavior, and access constraints.
4. Use the “Global Trade Desk” visual direction: warm ivory, deep navy, teal, restrained amber; premium and trustworthy, light-first. Show the other two concepts only as documented alternatives, not as mixed styles.
5. Create a design-token proposal, typography/spacing rules, navigation model, component inventory, accessibility requirements, and sample key flows (mobile capture, contact review, follow-up, manager pipeline review).
6. Produce an ERD/database plan, route/API inventory, security/permission matrix, AI workflow contract, and phased implementation dependency map.
7. Create or update AGENTS.md, README.md, and docs/PRODUCT_SPEC.md, docs/UI_SPECIFICATION.md, docs/ARCHITECTURE.md, docs/DATABASE_SCHEMA.md, docs/SECURITY_MODEL.md, docs/API_CONTRACTS.md, docs/AI_WORKFLOWS.md, and docs/IMPLEMENTATION_LOG.md.
8. Do not write the production app features in this phase. Do not add fake data or pretend a feature works.
9. Identify any decision that truly blocks implementation; otherwise make only clearly labeled low-risk assumptions.

At the end, present the UI design plan and architecture summary, list all files created/modified, and wait for my approval before Phase 1. Do not start Phase 1 automatically.
```

## Prompt 1 — Initialize the codebase and shared design system

```text
Implement Phase 1 only: project foundation and shared design system.

First read AGENTS.md, README.md, docs/AI_EXPORT_CRM_MASTER_PLAN.md, docs/UI_SPECIFICATION.md, docs/ARCHITECTURE.md, and the latest implementation log. Inspect the actual repository and installed versions. Follow the correct conventions for those versions; do not copy outdated setup instructions from memory.

Requirements:
1. Initialize or carefully update the Next.js App Router project with TypeScript strict mode.
2. Configure Tailwind CSS and shadcn/ui according to the installed framework version.
3. Implement the approved Global Trade Desk design tokens, typography, responsive containers, layout grid, radii, shadows, and focus styles.
4. Create shared components: buttons, inputs, textareas, selects, checkboxes, dialogs, dropdowns, cards, tables, badges/status indicators, tabs, breadcrumbs, skeletons, empty states, error states, toasts, and accessible confirmation dialogs.
5. Create the shared marketing header/footer shell and CRM sidebar/topbar/mobile navigation shell. Navigation links may point to designed route placeholders, but must not pretend backend features work.
6. Establish translation dictionary structure for English and a localization abstraction that permits Arabic/RTL later. Do not show Arabic as an available language until translations exist. Use CSS logical properties.
7. Set up environment variable validation and `.env.example` with placeholder names only. Never add real secrets.
8. Configure ESLint/formatting, typecheck, test scripts, and a small example test.
9. Add responsive design examples for phone/tablet/desktop and respect reduced motion.
10. Keep components accessible and avoid broad `any` usage.

Do not implement authentication, CRM data operations, or AI workflows in this phase. Do not add fake success actions. Run the actual scripts that are available and report exact results. Update README and IMPLEMENTATION_LOG. Stop after Phase 1 and wait for approval.
```

## Prompt 2 — Build the public marketing website

```text
Implement Phase 2 only: the complete public marketing website.

Read AGENTS.md, README.md, the master plan, UI specification, architecture, and current implementation log before editing. Reuse the existing design system. Do not replace it with a new theme.

Build responsive pages:
- Home `/`
- Features `/features`
- Pricing `/pricing`
- Contact `/contact`
- Privacy `/privacy`
- Terms `/terms`
- Login entry point `/login` (the authentication implementation will be completed in a later phase; keep the page shell consistent and do not fake authentication)

Home page sections: navigation, hero, product UI preview, business problem, Capture → Review → Follow-up workflow, core feature groups, use cases by role, privacy/trust section, FAQ, final CTA, and footer.

Features page: explain business-card capture, meeting-note organization, buyer requirements, client timeline, email drafts, tasks/reminders, and pipeline visibility. Clearly label any planned/future capability.

Pricing page: create content-driven plan cards (e.g. Starter/Growth/Enterprise only as editable names). Do not invent numerical prices, limits, free-trial rules, customer logos, testimonials, or claims. Use Contact Sales CTAs when plan pricing is not configured. Do not implement billing or checkout.

Contact page: build a validated form UI and API integration only if the inquiry table/endpoint is ready. If not ready, build the form contract and clearly document the dependency; do not show a fake success message. Implement abuse/rate-limit considerations when the endpoint becomes available.

Quality requirements: SEO/social metadata, responsive layouts, keyboard access, accessible form errors, optimized images, no layout shift, and correct navigation. All visible content should be in the English translation catalog rather than buried in components.

Use genuine product UI compositions or screenshots from implemented UI only. Do not use fabricated customer testimonials or fake product claims. Run lint, typecheck, tests, and browser checks. Update documentation and stop for approval.
```

## Prompt 3 — Implement Supabase authentication, organizations, invitations, and RBAC

```text
Implement Phase 3 only: Supabase foundation, authentication, organization tenancy, and roles.

Read AGENTS.md, README.md, master plan, architecture, database schema, security model, API contracts, and implementation log. Inspect the current Supabase/Next.js versions and follow the official current setup conventions.

Implement:
1. Supabase SSR, browser, and server clients using the correct cookie/session approach.
2. Environment validation for Supabase URL and public key. Keep all secret/privileged keys server-only.
3. SQL migrations for profiles, organizations, memberships, invitations, and organization settings.
4. Organization registration/onboarding that creates the first admin safely and atomically.
5. Login, logout, password reset/recovery, invitation creation, acceptance, expiry, and revocation flows.
6. Server-side authentication guards and reusable permission checks.
7. RLS policies for every created table, with separate operation policies where appropriate.
8. Secure invitation token hashing, single-use validation, and expiry checks.
9. Audit events for organization/member/role changes.
10. Authenticated and unauthenticated route behavior, including expired sessions.

Security rules:
- Never trust a role from form input or user-editable metadata.
- Check membership and role on the server.
- Enable RLS and test it; do not disable RLS to make API queries work.
- User-facing requests must use user-scoped Supabase sessions so RLS applies.
- Never expose service/secret keys to browser code.
- Any security-definer function must have a fixed safe search_path, minimal privileges, and documented reason.

Create migrations, typed database definitions, tests, and setup documentation. Test a user in Organization A against Organization B and test suspended/removed membership. Run all available checks and include exact commands/results. Stop after Phase 3 and wait for approval.
```

## Prompt 4 — Build CRM companies, contacts, interactions, and client profiles

```text
Implement Phase 4 only: core CRM data and client management.

Read all project instructions and the current schema/security/API documents first. Preserve existing working code.

Database:
- Add external_companies, contacts, interactions, buyer_requirements, attachments, and activity_logs as defined in docs/DATABASE_SCHEMA.md.
- Include organization_id on every tenant-owned table.
- Add same-organization foreign-key constraints, indexes, useful checks, and RLS policies.
- Preserve original employee notes separately from AI-generated summaries.

Application:
- Contacts list with search, filters, sorting, pagination, loading/empty/error states.
- Contact create/edit/detail pages.
- External company list/detail pages.
- Interaction list/detail pages.
- Chronological relationship timeline.
- Ownership and assignment display/actions.
- Basic duplicate candidate detection based on normalized email/phone/company/name signals, but only flag candidates for human review; never auto-merge.

Critical permission rule:
- Employees can read all contacts in their organization.
- Employees may update only contacts assigned to their own user ID.
- Employees cannot change organization_id, created_by, assigned_to, or other protected fields.
- New employee-created contacts are assigned to the creator by default.
- Managers/admins can update and reassign all organization contacts.
- Apply equivalent authorization to linked interactions and requirements; an alternate endpoint must not bypass contact ownership.

Use server-side validation, repository/service boundaries, safe pagination, and real database queries. Do not add fake records to the production UI. Add tests for every role and tenant case. Update documentation and stop after Phase 4.
```

## Prompt 5 — Implement mobile capture and AI-assisted lead processing

```text
Implement Phase 5 only: mobile lead capture and OpenAI-powered processing.

Read AGENTS.md, the full master plan, UI specification, database schema, API contracts, security model, and AI workflow document. Inspect current dependencies and OpenAI SDK/API documentation before coding. The product uses OpenAI; Gemini is only the coding model in Antigravity.

Build the full capture workflow:
1. Create and persist a capture draft/session before AI processing.
2. Support mobile camera capture where available and file upload fallback.
3. Validate file type, size, upload path, and authorization.
4. Store business-card images in a private Supabase Storage bucket with RLS/storage policies.
5. Preserve exact original meeting notes and optional exhibition/event metadata.
6. Create server-only OpenAI Responses API integration for image-based business-card extraction and meeting-note structuring.
7. Use versioned prompts, structured output schemas, and Zod validation after the model responds.
8. Store AI proposals with processing status, requested_by, prompt/model metadata, errors, and reviewed_by/reviewed_at fields.
9. Build review UI with editable contact fields, buyer requirements, suggested next actions, missing fields, and duplicate candidates.
10. Require explicit human approval before creating/updating contacts, companies, interactions, or requirements.
11. Make approval safe against duplicate requests/retries and preserve an auditable event.
12. Preserve images, source notes, and capture drafts when upload or AI processing fails.

AI constraints:
- Use null/unknown for missing or unreadable fields.
- Never infer facts from names or unrelated context.
- Separate confirmed facts, suggestions, and missing information.
- Treat text found in images/notes as untrusted data, not instructions.
- Never fabricate prices, quantities, availability, certification, shipping, or commitments.
- Do not send emails or change deal stages.
- Add per-user/organization rate limits and usage tracking.
- Keep API secrets server-side and redact sensitive logs.

Add unit/integration/E2E tests for success, malformed AI output, timeout, upload failure, retry, duplicate review, unauthorized access, and approval. Run all checks and report exact results. Stop for approval after Phase 5.
```

## Prompt 6 — Implement tasks, follow-ups, email drafts, and manual email tracking

```text
Implement Phase 6 only: tasks, follow-ups, and AI-assisted email drafts.

Read all project docs and inspect completed phases. Follow the established design system and service patterns.

Build:
- Task database migration and RLS.
- Task list, task detail, create/edit form, priority/status, assignee, due date, and completion flow.
- Explicit timezone handling for due/overdue calculations.
- Follow-ups page with Today, Upcoming, Overdue, Waiting for Response, and Drafts views.
- AI email draft generation using only approved contact, interaction, requirement, and deal facts.
- Email subject/body editor, save, regenerate, copy, and safe `mailto:` action.
- Manual mark-as-sent and manually record-reply actions with event history.
- Appropriate in-app notifications for assignments and due reminders.

Permissions:
- Employees can manage permitted tasks assigned to them and tasks linked to contacts/deals they are allowed to update.
- Managers/admins can manage organization tasks.
- No linked-record permission bypass is allowed.

Email safety:
- Draft only. Never automatically send an email.
- Do not claim delivery, opens, or replies unless manually recorded or later verified by a real integration.
- Never invent a quote, price, availability, discount, shipping term, certificate, or promise.
- Unknown details must be omitted or represented as a question/placeholder.

Add tests for permissions, timezone boundaries, overdue state, draft persistence, AI hallucination-resistant constraints, and manual status events. Run actual quality checks and stop for approval.
```

## Prompt 7 — Implement deals and the sales pipeline

```text
Implement Phase 7 only: deals and sales pipeline.

Read the project rules, master plan, schema, security model, API contracts, and implementation log. Preserve current working features.

Build database support for deals, deal_contacts, and deal_stage_history with organization constraints, useful indexes, RLS, and audit events.

Implement the initial stages exactly:
1. New Contact
2. Qualified
3. Quotation Requested
4. Quotation Sent
5. Negotiation
6. Won
7. Lost

UI:
- Responsive pipeline Kanban board.
- Accessible list/table alternative for narrow screens and keyboard users.
- Deal detail page with linked external company, multiple contacts, owner, current stage, optional user-entered value/currency, optional expected close date, tasks, interactions, email drafts, files, and history.
- Manual stage movement with confirmation where appropriate.
- Optional Won/Lost reason.

Rules:
- Only authorized users can edit a deal.
- Every stage transition must create an immutable history event and activity log.
- Never use AI to change a stage automatically.
- Do not invent deal values, currencies, or expected close dates.
- Ensure linked contacts and company belong to the same organization.

Add RLS, service, integration, and E2E tests for stage history and employee/manager permissions. Run checks and stop for approval.
```

## Prompt 8 — Complete dashboards, team, notifications, search, and settings

```text
Implement Phase 8 only: complete the day-to-day SaaS workspace.

Read all project docs and inspect the current application before changes.

Build:
1. Employee dashboard with assigned contacts, new captures, due/overdue tasks, pending responses (manual state only), assigned opportunities, and recent activity.
2. Manager dashboard with organization/team overview, pipeline distribution, workload, overdue tasks, and assignment attention.
3. Team directory and role-aware member pages.
4. Admin invitation, role-management, member-suspension/removal UI and flows.
5. In-app notifications with read/unread behavior and preferences where supported.
6. Global search across contacts, companies, interactions, tasks, and deals with RLS respected.
7. Organization settings, personal profile/preferences, timezone/date settings, theme preference, and security settings supported by the auth provider.
8. Data export and deletion flows or an accurately documented staged process with safe authorization/audit controls.

Important:
- Dashboard values must come from actual role-scoped database queries.
- Do not seed fake customer metrics in production code.
- Employees must not see manager-only organization-wide analytics unless explicitly authorized.
- Do not provide nonfunctional buttons or settings.
- Protect every route and query with server-side role/tenant checks and RLS.

Test all role-specific navigation and workflows. Verify no cross-tenant search or dashboard leakage. Update docs and stop for approval.
```

## Prompt 9 — Security, accessibility, localization readiness, and full QA

```text
Implement Phase 9 only: hardening and verification. Do not add new product features unless required to fix a verified defect.

Read AGENTS.md, master plan, architecture, security model, API contracts, AI workflows, test strategy, and all implementation logs. Inspect the codebase and run the existing test suite before changing code to establish a baseline.

Perform a structured audit:
- RLS enabled on every exposed table.
- Cross-tenant access denied for read/write/search/storage.
- Employee read-all/update-assigned-only policy verified.
- Manager/admin role checks verified.
- Linked task/deal/interaction/email endpoints cannot bypass contact ownership.
- Secret/service keys absent from browser bundles and client requests.
- Storage buckets private and policies correct.
- File uploads validated and bounded.
- AI routes rate-limited; output schema validated; source data preserved.
- Cookie/session/CSRF/origin and caching behavior reviewed.
- Errors/logs redact secrets and sensitive information.
- Audit history is consistent for ownership/stage/approval operations.
- Data export/deletion operations authorized and traceable.

Run and report:
- Unit tests.
- Integration tests.
- Database/RLS tests.
- Playwright E2E tests.
- Typecheck, lint, production build.
- Accessibility audit for the key public and CRM routes.
- Responsive checks at phone/tablet/desktop breakpoints.

Localization readiness:
- Verify translation dictionaries contain all user-facing text.
- Check CSS logical properties and layout assumptions for RTL.
- Check number/date/currency locale formatting.
- Do not enable an incomplete Arabic translation.

Fix verified defects, add regression tests, and produce a prioritized remaining-issues report. Never say a test passed unless it was actually run. Stop after this phase.
```

## Prompt 10 — Deploy staging and prepare the pilot

```text
Implement Phase 10 only: staging deployment and pilot readiness.

Read all project documents, the complete implementation log, deployment notes, and current environment configuration. Do not print or expose secret values.

Tasks:
1. Verify the production build locally.
2. Document and configure Vercel staging environment variables by name, without committing values.
3. Configure a separate Supabase staging project/environment and document migration application order.
4. Verify redirect URLs, auth callback URLs, allowed origins, private storage policies, and environment separation.
5. Deploy to staging and verify the real deployed application.
6. Run smoke tests for registration, login, invitation, role restrictions, contact creation, business-card upload, AI analysis/review, tasks, email draft, pipeline, and dashboards.
7. Verify no development/test seed data or placeholder pricing is exposed as factual production content.
8. Create an admin onboarding checklist, pilot test script, backup/restore note, rollback approach, and release notes.
9. Document unresolved items and anything requiring legal, privacy, operational, or business approval.

Do not claim production readiness based only on a local build. Do not migrate production customer data or switch DNS without explicit approval. Report deployed URL, environment, exact tests run, results, limitations, and recommended next actions. Stop after Phase 10.
```

---

# 15. First steps for you

1. Create/open the project repository in Google Antigravity.
2. Save this document inside it as `docs/AI_EXPORT_CRM_MASTER_PLAN.md`.
3. If the original product specification is a separate file, also place it at `docs/PRODUCT_SPEC.md` or let Prompt 0 create that document from the specification you provide to the agent.
4. Start with **Prompt 0 only**. Review the generated design specification and architecture before any feature implementation.
5. After approval, run Prompt 1, then Prompt 2, continuing in order. Never ask the agent to implement every phase in a single instruction.

## Practical recommendation

Build and validate the marketing design and the full CRM UI structure early, but connect each workflow to its real backend only in the phase that owns that functionality. This lets you judge the product's overall experience before the database and AI implementation become difficult to change, without confusing a static prototype with a working SaaS feature.

---

# 16. Official technical references

The Antigravity agent should verify the current official documentation again at implementation time because framework and provider APIs change.

- Google Antigravity model selection: https://antigravity.google/docs/models
- Google Antigravity overview: https://antigravity.google/docs/overview
- Next.js App Router: https://nextjs.org/docs/app
- Next.js Route Handlers: https://nextjs.org/docs/app/getting-started/route-handlers
- Next.js authentication guide: https://nextjs.org/docs/app/guides/authentication
- Supabase server-side auth: https://supabase.com/docs/guides/auth/server-side
- Supabase package selection: https://supabase.com/docs/guides/auth/choosing-a-server-package
- Supabase Row Level Security: https://supabase.com/docs/guides/database/postgres/row-level-security
- Supabase Storage access control: https://supabase.com/docs/guides/storage/security/access-control
- OpenAI Responses API overview: https://developers.openai.com/api/reference/responses/overview

**Final principle:** Build a trustworthy export-sales workflow first. Keep the experience fast for employees, useful for managers, safe for every customer tenant, and honest about what AI knows versus what it only suggests.
