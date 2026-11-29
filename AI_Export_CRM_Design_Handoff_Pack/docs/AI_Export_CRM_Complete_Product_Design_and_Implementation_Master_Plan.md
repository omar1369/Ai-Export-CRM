# AI Export CRM — Complete Product Design & Implementation Master Plan

**Document type:** Product specification, UX/UI design brief, technical architecture, security model, implementation roadmap, and agent execution guide  
**Product status:** Working title — final brand name not selected  
**Release target:** Commercial, multi-tenant MVP for export teams, manufacturers, distributors, and B2B sales organizations  
**Primary implementation agent:** Google Antigravity  
**Preferred agent model:** Gemini 3.8 Flash when it remains available in the Antigravity model selector; model selection must remain configurable  
**Document status:** Source of truth for planning and implementation. Decisions explicitly marked *Pending* must not be invented by the coding agent.

---

## 0. How to use this document

This is the master source of truth for the product. Give it to Google Antigravity before implementation. The agent must read this document and the repository-level `AGENTS.md` before making changes.

The work is divided into approval gates. Antigravity must complete only the current phase, run the required checks, report evidence, and stop. Do not ask it to implement the entire product in one prompt.

### Rules for the coding agent

1. Inspect the existing repository before modifying anything. Do not assume it is empty.
2. Treat this document as the product requirements source. Do not silently change scope, permissions, workflows, or terminology.
3. Where a decision is marked *Pending*, present options and a recommendation; do not fabricate a final business decision.
4. Use official documentation for the versions actually installed. Verify package names, APIs, migration conventions, and model availability before coding.
5. Build real, working functionality. Do not use static mockups, fake buttons, fake API responses, or local-only persistence as substitutes for production behavior.
6. Demo data may be used only in an explicitly labelled demo/preview state. Never present demo values as real customer records or real business metrics.
7. Validate input on the server. Enforce authorization in the backend and database, not merely by hiding frontend controls.
8. Keep secrets server-side. Never expose Supabase secret/service-role keys or the OpenAI API key in browser bundles.
9. Preserve source notes and uploaded business-card files when AI processing fails. Never overwrite original evidence with AI-generated text.
10. AI output is a proposal. A human must review and approve data before it becomes an approved CRM record or business action.
11. Add tests with every meaningful feature. Security-sensitive database changes require explicit allow-and-deny RLS tests.
12. Do not claim a test passed unless it was executed and its output was checked.
13. Use strict TypeScript. Avoid `any`, broad casts, duplicated business logic, giant components, and unnecessary abstractions.
14. Keep accessibility, keyboard interaction, loading, empty, error, and mobile states in scope—not as later polish.
15. Do not add out-of-scope integrations or product features “for completeness.” Record them as future work.
16. After each phase, provide changed files, migrations, environment-variable changes, commands, test evidence, known limitations, and a clear PASS / FAIL / BLOCKED status. Then stop for approval.

---

# PART I — PRODUCT DEFINITION

## 1. Product vision

AI Export CRM is an AI-assisted relationship and sales-workflow platform for export departments, manufacturers, distributors, and B2B sales organizations.

Export teams meet potential buyers at exhibitions, visit businesses, receive business cards, discuss product requirements, exchange commercial requests, and promise follow-ups. The information often ends up scattered across cards, notebooks, spreadsheets, email, and messaging apps. This causes lost contacts, poorly documented requirements, delayed follow-ups, missed opportunities, and limited management visibility.

The product gives each company a private workspace for capturing contacts, organizing meeting information, managing buyer relationships, creating follow-up drafts, tracking tasks, and monitoring sales opportunities.

### Core product promise

**Capture the conversation once. Keep the entire buyer relationship organized. Follow up with confidence.**

### Main user journey

1. An export employee meets a buyer.
2. The employee photographs the business card using a phone or uploads an existing image.
3. The employee enters meeting notes in natural language.
4. The employee asks AI to extract contact details and organize the notes.
5. The platform presents proposed fields, evidence, uncertainty, and missing information.
6. The employee reviews and edits the proposal.
7. The employee approves the information and creates or links the contact, company, interaction, and buyer requirements.
8. The employee creates tasks and generates a follow-up email draft.
9. The employee sends the email outside the platform and manually records that it was sent.
10. The employee records replies and future interactions, and the relationship history grows over time.
11. Managers review team activity, assignments, follow-ups, and the sales pipeline.

### Primary experience target

The business-card capture and meeting-organization journey should take approximately one minute when the information is available and the network is functioning. This is a design target to validate in usability testing, not a guaranteed performance claim.

## 2. Goals and success criteria

### MVP goals

- Create a secure, multi-company SaaS foundation.
- Let an organization register and create a private workspace.
- Let administrators invite teammates and assign roles.
- Let employees photograph or upload business cards.
- Extract supported contact information without inventing missing fields.
- Organize meeting notes into structured summaries and buyer requirements.
- Require human review and approval before CRM records are committed.
- Find possible duplicate contacts and let a human decide what to do.
- Maintain searchable company and contact records.
- Keep chronological interaction histories.
- Generate editable AI follow-up email drafts using approved information.
- Track tasks, due dates, priorities, and manual email status.
- Track opportunities through a sales pipeline.
- Give managers company-wide visibility into team activity and sales progress.
- Work well on desktop and mobile.
- Deploy a working test/pilot environment with security checks.

### Product-quality goals

- Clear, professional B2B experience.
- Minimal friction for capture and follow-up.
- Strong tenant isolation and auditability.
- Honest AI behavior with visible uncertainty.
- Predictable error handling and draft preservation.
- Accessible interaction patterns and readable contrast.

### Out of scope for the initial MVP

Do not implement these unless the product owner approves a later scope change:

- Automated buyer discovery, importer/distributor discovery, scraping, or contact enrichment.
- Mass email campaigns or automated cold outreach.
- Gmail or Outlook synchronization.
- Automatic email sending, delivery tracking, open tracking, or reply detection.
- WhatsApp integration or synchronization.
- Full exhibition/event-management software. An exhibition is only a lead source and optional metadata for a contact or interaction.
- Automated quotations, pricing recommendations, inventory promises, shipping calculations, or commercial commitments.
- AI changing deal stages or assigning staff without human approval.
- Native iOS/Android applications. The MVP is a responsive web app with mobile camera capture.
- Complex subscription billing and payment processing until the commercial model is approved. The public pricing page may initially show approved plan content or a clearly labelled “Contact us” approach; it must not invent prices.

## 3. Target users and roles

### Administrator

- Registers the organization and creates its workspace.
- Manages organization settings.
- Invites and removes members.
- Assigns and changes roles.
- Views and manages all organization records.
- Controls team membership and access.

### Manager

- Views organization-wide contacts and companies.
- Manages team leads and assignments.
- Assigns contacts and tasks to employees.
- Monitors follow-ups and overdue work.
- Views team pipeline and reporting.
- May edit organization records and deal information according to the approved permission model.
- Cannot manage billing, ownership transfer, or security-sensitive administrator settings unless explicitly granted by a future permission extension.

### Employee

- Views all contacts and companies in their organization.
- Creates new leads and interactions.
- Edits contacts only when assigned to them, unless the record is newly created by them and assignment is established.
- Manages their assigned clients, interactions, tasks, and email drafts.
- Generates AI drafts and reviews AI proposals.
- Manually records sent emails and replies.
- Updates deal progress for opportunities they are permitted to manage.

### Confirmed employee visibility rule — Option B

**Employees can view all contacts belonging to their own organization, but may edit only contacts assigned to them.**

This visibility rule must be enforced by RLS/database policies and server-side authorization. It must not be implemented only as a frontend filter. The same cross-tenant isolation rule always applies: users cannot read another organization's data.

### Permission matrix

| Capability | Admin | Manager | Employee |
|---|---:|---:|---:|
| View all organization contacts | Yes | Yes | Yes |
| Create contact/lead | Yes | Yes | Yes |
| Edit any contact | Yes | Yes | No |
| Edit assigned contact | Yes | Yes | Yes |
| Assign/reassign contacts | Yes | Yes | No |
| View all organization companies | Yes | Yes | Yes |
| Edit company records | Yes | Yes | Assigned/authorized scope only |
| View all interactions | Yes | Yes | Yes, within organization |
| Create own interaction | Yes | Yes | Yes |
| Edit interaction | Yes | Yes | Own/authorized interaction only |
| Assign tasks | Yes | Yes | No, unless later allowed |
| Complete own assigned task | Yes | Yes | Yes |
| View organization pipeline | Yes | Yes | Yes, read-only outside permitted scope |
| Update deal | Yes | Yes | Assigned/authorized deal only |
| View team-wide analytics | Yes | Yes | No; personal metrics only |
| Invite/remove members | Yes | No by default | No |
| Change organization settings | Yes | Limited | No |

The agent must document any additional fine-grained rules needed for interactions, tasks, deals, and companies. It must not weaken the confirmed contact visibility rule.

## 4. Product principles

1. **Human approval:** AI proposes; a person decides.
2. **Evidence first:** Show which source supports an extracted value.
3. **Never invent:** Unknown fields remain empty/unknown.
4. **Preserve originals:** Raw notes and uploaded files are immutable evidence unless the user explicitly deletes them under an authorized workflow.
5. **One relationship, one history:** Contacts can have multiple meetings, requirements, tasks, drafts, and deals.
6. **Organization isolation:** A tenant never sees another tenant's records.
7. **Fast capture:** Mobile capture is a first-class workflow.
8. **Honest status:** A manually marked email as sent is not proof of delivery, opening, or reply.
9. **Progressive complexity:** Show essential actions first; provide advanced fields when needed.
10. **Accessible by default:** Keyboard support, form labels, contrast, focus states, and semantic structure are baseline requirements.

---

# PART II — PRODUCT INFORMATION ARCHITECTURE AND SCREEN DESIGN

## 5. Global navigation and route map

Use separate public and authenticated application layouts.

### Public website routes

| Route | Page | Purpose |
|---|---|---|
| `/` | Home | Explain value and convert visitors |
| `/features` | Features | Detail product workflows and capabilities |
| `/pricing` | Pricing | Explain plans using approved pricing data only |
| `/contact` | Contact | Collect sales inquiries |
| `/login` | Login | Existing users enter the workspace |
| `/register` | Create workspace | New organization registration |
| `/forgot-password` | Forgot password | Start password recovery |
| `/reset-password` | Reset password | Complete password recovery |
| `/invite/[token]` | Accept invitation | Join an organization |
| `/privacy` | Privacy policy | Legal information; approved text required before launch |
| `/terms` | Terms | Legal information; approved text required before launch |

### Authenticated app routes

| Route | Page | Main user need |
|---|---|---|
| `/app` | Dashboard | Understand priorities and activity |
| `/app/capture` | Capture lead | Record a business card and meeting |
| `/app/contacts` | Contacts | Search and manage buyer contacts |
| `/app/contacts/[id]` | Contact profile | View full buyer relationship |
| `/app/companies` | Companies | Browse external companies |
| `/app/companies/[id]` | Company profile | View company and associated contacts |
| `/app/interactions` | Interactions | Browse recorded meetings and activities |
| `/app/interactions/[id]` | Interaction details | Review a specific conversation |
| `/app/follow-ups` | Follow-ups | Prioritize work and outreach |
| `/app/tasks` | Tasks | Manage assigned work |
| `/app/tasks/[id]` | Task details | Review and update a task |
| `/app/email-drafts` | Email drafts | Find saved follow-up drafts |
| `/app/email-drafts/[id]` | Email editor | Edit and track a draft |
| `/app/pipeline` | Sales pipeline | Track opportunities by stage |
| `/app/deals/[id]` | Deal details | Manage one opportunity |
| `/app/team` | Team | Manage members, where authorized |
| `/app/notifications` | Notifications | Review important events |
| `/app/search` | Global search | Find CRM records quickly |
| `/app/settings/profile` | Personal profile | Update personal details |
| `/app/settings/organization` | Organization settings | Manage company profile |
| `/app/settings/preferences` | Preferences | Theme, language, locale, date format |
| `/app/settings/security` | Security | Sessions and account security |

System routes/states: `/403`, `/404`, application error boundary, offline/connection state, session-expired state, no-access state, and maintenance state.

## 6. Shared application shell

### Desktop shell

- Fixed or sticky left sidebar, approximately 248–272 px wide.
- Workspace/organization switcher at the top if multiple memberships are supported.
- Primary navigation sections: Overview, CRM, Sales, Work, Team.
- Main content region uses a centered max-width where appropriate; tables and pipeline may use full available width.
- Top bar contains page title/breadcrumbs, global search, quick capture, notifications, help entry, and user menu.
- Sidebar can collapse to icon-only mode while preserving accessible labels and tooltips.
- Current organization and user identity are always visible somewhere in the shell.

### Mobile shell

- Sidebar becomes a bottom navigation bar or slide-out drawer.
- Persistent quick-capture action must be reachable with one tap.
- Tables transform into responsive cards or horizontally scroll only when the table structure is essential.
- Forms become single-column; controls use comfortable touch targets.
- Modals become full-screen sheets where that improves usability.
- Camera capture should use the mobile device camera when supported and provide a normal file-picker fallback.

### Navigation hierarchy

Primary navigation should not expose every route at once. Use grouped labels:

- Overview: Dashboard
- CRM: Capture Lead, Contacts, Companies, Interactions
- Sales: Pipeline, Follow-ups, Email Drafts
- Work: Tasks, Notifications
- Organization: Team, Settings

Menu items must be role-aware, but backend access remains authoritative.

## 7. Public marketing website — design specifications

### 7.1 Home page (`/`)

**Objective:** Make an export manager understand the product in seconds and request a demo or create a workspace.

**Layout:**
1. Minimal header: logo placeholder, Features, Pricing, Contact, Login, primary CTA.
2. Hero section: concise headline, one-sentence value proposition, primary CTA (“Request a demo” or “Get started” depending on launch decision), secondary CTA (“Explore features”).
3. Product visual: authentic product screenshot/mockup composition showing capture review, buyer profile, or pipeline. Do not use fake performance metrics.
4. Problem/solution section: scattered buyer information → organized relationship workflow.
5. Core workflow section: Capture → Organize with AI → Review → Follow up → Track.
6. Feature highlights: business-card capture, meeting organization, buyer history, follow-ups, pipeline.
7. Team visibility section: manager dashboard and assignments.
8. Trust/privacy section: explain tenant separation, human approval, and customer-data handling accurately. Do not claim certifications not obtained.
9. CTA section.
10. Footer with product links, legal links, and real contact details only.

**Visual style:** Editorial, premium B2B SaaS. Use real interface assets generated by the implemented app when possible. Subtle motion only; no distracting parallax or heavy animation.

**States:** responsive navigation, CTA loading/disabled state where form submission occurs, graceful image fallback.

### 7.2 Features page (`/features`)

- Intro headline about managing export relationships.
- Feature sections with screenshot/illustration and short explanations.
- Distinguish current MVP features from future roadmap features.
- Feature groupings: Capture Leads, AI Meeting Organization, Buyer Profiles, Follow-ups, Sales Pipeline, Team Visibility.
- Clearly label Gmail/Outlook sync and buyer discovery as future features, not currently available.
- CTA to contact/request demo.

### 7.3 Pricing page (`/pricing`)

- Use a plan-card layout only when actual plans, prices, billing intervals, and limits have been approved.
- Until then, use an honest “Talk to us”/“Request a quote” layout or hide unapproved numbers.
- Do not create fake discounts, fake plan popularity, unsupported limits, or made-up guarantees.
- Include a comparison section only for confirmed included capabilities.
- Add an FAQ with approved answers.
- Keep billing implementation out of MVP until approved.

### 7.4 Contact page (`/contact`)

- Short intro and clear expectation of what happens after submission.
- Form fields: name, work email, company, role (optional), country (optional), team size (optional), message, consent checkbox if required by legal review.
- Server-side validation and spam protection/rate limiting.
- Success state with confirmation; failure state preserves entered values.
- Route inquiries to a configured company inbox or database queue. Do not invent the recipient address.

### 7.5 Public legal pages (`/privacy`, `/terms`)

- Use a readable document layout with contents/sections, update date, and contact route.
- Legal copy is a placeholder until reviewed and approved by the business/legal owner.
- Do not claim GDPR compliance as a certification. The product must be designed to support applicable privacy obligations, and the actual legal wording requires review.

## 8. Authentication and onboarding — design specifications

### 8.1 Login (`/login`)

- Split layout on desktop: brand/value panel and focused login form; single-column on mobile.
- Email and password fields, show/hide password, remember/session behavior only if correctly implemented, forgot-password link, submit button, clear error messages.
- Link to registration if self-registration is enabled.
- Support invited-user flow.
- Do not reveal whether an email exists in a way that enables account enumeration.

### 8.2 Registration (`/register`)

- Step 1: user name, work email, password.
- Step 2: organization name, website (optional), country, export/business type (optional).
- Step 3: confirm workspace details and create organization.
- Clarify whether email verification is required by Supabase Auth configuration.
- Prevent duplicate organization creation on retry.
- Create the initial membership with Admin role transactionally or via a secure server-side operation.

### 8.3 Forgot/reset password

- Forgot page asks for email and always shows a privacy-safe confirmation.
- Reset page validates token/session and enforces password requirements.
- Expired/invalid token state includes a path to request a new link.

### 8.4 Invitation acceptance (`/invite/[token]`)

- Show the inviting organization and assigned role only after server verification.
- Let the invited person sign in or create an account.
- Validate token expiry, one-time use, and intended email.
- Accept invitation and create membership securely.

### 8.5 Workspace onboarding

- Welcome screen with company name.
- Profile completion.
- Optional invite teammates.
- Optional lead-capture walkthrough.
- Clear skip option for non-essential steps.
- Do not block the user from reaching core functionality because optional profile fields are incomplete.

## 9. CRM application — page-by-page design specifications

### 9.1 Dashboard (`/app`)

**Employee dashboard:**
- Welcome header and quick-capture button.
- KPI cards: assigned clients, follow-ups due today, overdue tasks, active opportunities.
- Recently captured contacts.
- Upcoming tasks.
- Contacts awaiting response (based only on manually recorded status).
- Recent activity timeline.

**Manager/Admin additions:**
- Team-wide new contacts, overdue tasks, pipeline value/count when reliable deal values exist, stage distribution, employee activity summary, unassigned leads.
- Filters by date range/team member.
- Do not show invented sales totals. If deal values are absent, show deal counts instead.

**States:** first-use empty state with capture CTA; loading skeleton; partial data warning; error retry; filter empty state.

### 9.2 Capture Lead (`/app/capture`)

This is the most important mobile workflow.

**Desktop layout:** two-column workspace: left side business-card image/capture and meeting-note entry; right side AI result/review panel. On mobile, use a vertical step flow with a persistent primary action.

**Step A — Source:**
- Take photo or upload image.
- Support JPG, PNG, and WebP initially; allow only approved file types and sizes.
- Show preview, retake/replace/remove actions.
- Store the original image in a private organization-scoped storage path.

**Step B — Meeting notes:**
- Large text area with concise writing guidance.
- Optional meeting date/time, lead source, exhibition name, exhibition location.
- Autosave or draft-save strategy so refresh/network errors do not lose notes.

**Step C — AI processing:**
- Button: “Organize with AI”.
- Show progress and processing state.
- Disable duplicate requests or implement idempotency.
- Allow the user to cancel where safe.
- Display clear errors while preserving the image and notes.

**Step D — Review proposal:**
- Editable contact fields: full name, company, position, email, phone, website, country.
- Meeting summary.
- Buyer requirements: product, product specifications, packaging, quantity, unit, frequency, private-label need, target price, commercial requests, missing information.
- Suggested next steps as proposals, not committed tasks until user confirms.
- Confidence/evidence indication per extracted field when available.
- Unknown values shown as “Not found”/“Not provided”, never filled by guessing.
- Possible duplicate warnings with links to matching contacts; never auto-merge.

**Step E — Approval/save:**
- User can edit, approve, discard proposal, or save as draft.
- Saving must persist approved data and relationship references consistently.
- Confirm created/linked contact, company, interaction, requirements, and any user-approved tasks.
- Activity log records approval actor/time and relevant source IDs.

**Failure/recovery:** preserve original card image and notes if AI fails, browser reloads, or the network is interrupted. Provide retry without duplicate records.

### 9.3 Contacts list (`/app/contacts`)

- Header with count and “Capture lead” / “Add contact” actions.
- Search by name, company, email, phone.
- Filters: assigned employee, country, lead source, sales status, created date, tag/product (if implemented).
- Sort by recently added, updated, name, next follow-up.
- Table on desktop; stacked cards on mobile.
- Columns: contact, company, country, owner, status, next follow-up, last interaction.
- Employees can see all organization contacts. Edit action is enabled only for assigned contacts and authorized roles.
- Show owner/assignment clearly to avoid confusion.
- Empty state distinguishes no records from no search matches.

### 9.4 Contact profile (`/app/contacts/[id]`)

- Header: contact name, company, country, status, assigned employee.
- Quick actions: edit (permission-aware), add interaction, create task, generate email draft.
- Main content tabs/sections: Overview, Activity, Buyer Requirements, Deals, Tasks, Email Drafts, Files.
- Overview: contact information and relevant company relationship.
- Activity: chronological timeline of interactions and events.
- Requirements: product/specification/quantity/frequency/commercial requests with source interaction.
- Deals: multiple opportunities associated with the contact.
- Tasks and drafts linked to the contact.
- Record provenance: who created/updated/approved relevant content.
- Read-only state for employees viewing unassigned contacts.

### 9.5 Companies list/profile (`/app/companies`, `/app/companies/[id]`)

- Company directory with search, country, industry/product filters if fields exist.
- Company profile: name, website, country, address/region, notes, contacts, interactions, requirements, deals, timeline.
- Support multiple contacts under one external company.
- Prevent accidental duplicate companies through suggestions, not automatic merge.
- Company update permissions must follow the approved ownership/role model.

### 9.6 Interactions list/details (`/app/interactions`, `/app/interactions/[id]`)

- Interaction list filtered by date, type, contact, company, employee, exhibition.
- Interaction types: meeting, call, email update, exhibition meeting, other (final enum can be refined without changing the intent).
- Details include original notes, AI summary, participants/contact links, requirements, attachments, created-by and updated-by, and approval metadata.
- Original notes remain distinct from AI summaries.
- Edit permissions follow record ownership/role policy.

### 9.7 Follow-ups (`/app/follow-ups`)

- Tabs/filters: Due today, Upcoming, Overdue, Awaiting response, Drafts needing review.
- List rows show client, task/email/action, owner, due date, priority, status.
- Quick actions to complete task, open client, open email draft, or create task.
- “Awaiting response” must depend on the user's manual CRM status, not inferred inbox data.

### 9.8 Tasks (`/app/tasks`, `/app/tasks/[id]`)

Fields: title, description, associated contact/company/deal, assignee, due date, priority, status, created by, completion metadata.

- Status: pending, in progress, completed, cancelled (confirm final enum in Phase 0).
- Priority: low, normal, high, urgent (or a similarly small set).
- Overdue = due date/time earlier than current time and status not completed/cancelled, using organization/user timezone rules.
- List supports status, assignee, due date, priority, contact filters.
- Detail page supports authorized update and completion history.

### 9.9 Email drafts (`/app/email-drafts`, `/app/email-drafts/[id]`)

- Draft list with contact, subject, last updated, status, owner.
- Editor fields: recipient (from approved contact details), subject, body, related interaction, related contact, status.
- Actions: generate/regenerate with AI, edit, save, copy, open in configured email client, mark as sent, record reply.
- Warn that opening an email client does not send the message.
- Marking sent is a manual user record only; never display “delivered” or “opened” without verified integration.
- Save before generation/re-generation where applicable; retain previous draft version or change history if feasible.

### 9.10 Sales pipeline (`/app/pipeline`)

Initial stages, in order:
1. New Contact
2. Qualified
3. Quotation Requested
4. Quotation Sent
5. Negotiation
6. Won
7. Lost

- Desktop kanban columns with deal cards; mobile stage selector/list rather than an unusable horizontal drag board.
- Deal card: deal name, contact/company, owner, stage, next task, expected close date, value only when supplied.
- Drag-and-drop may be included only if keyboard-accessible and changes are confirmed/persisted safely.
- Manual stage changes only; record stage history with actor, previous stage, new stage, timestamp, and optional reason.
- Deal details include related contacts, company, requirements, notes, tasks, timeline, and stage history.

### 9.11 Team (`/app/team`)

- Member directory: name, email, role, status, assigned contacts/task count.
- Admin can invite, change roles, deactivate/remove membership, resend/expire invitation.
- Manager may see team information but cannot invite/change roles by default.
- Employee sees permitted team directory information only.
- Use explicit confirmation dialogs for destructive membership actions.

### 9.12 Notifications (`/app/notifications`)

- In-app notification list with unread/read state and timestamp.
- Initial events: invitation/role changes where relevant, task assigned, task due/overdue, contact assigned/reassigned, AI proposal ready/failed.
- Notification click opens the relevant authorized record.
- Do not build push/email notification delivery unless explicitly approved; in-app notification center is MVP scope if feasible.

### 9.13 Global search (`/app/search`)

- Search contacts, companies, interactions, deals, tasks, and drafts based on user permission.
- Results grouped by entity type.
- Keyboard-accessible search command/modal.
- Never reveal unauthorized fields or record existence from other organizations.

### 9.14 Settings

**Profile:** name, avatar (optional), role display, timezone.  
**Organization:** legal/display name, website, country, business type, logo (optional).  
**Preferences:** theme, language setting, date format, timezone. English is the initial UI language; architecture must support Arabic and RTL later.  
**Security:** password/session management supported by the authentication provider; show only controls that truly work.

### 9.15 System/error states

Provide deliberate designs for:
- Loading skeletons and submit progress.
- Empty workspace / first-run states.
- No results.
- Permission denied / 403.
- Missing record / 404.
- Session expired / login required.
- Network offline / request failed.
- AI provider unavailable / rate-limited.
- File upload failed.
- Partial data load.
- Unexpected application error.
- Maintenance state.

All recoverable errors must explain what happened and what the user can safely do next. Preserve user-entered data whenever practical.

---

# PART III — VISUAL DESIGN SYSTEM

## 10. Brand identity — pending

The brand name and final logo have **not** been selected. Use the working title “AI Export CRM” in internal documentation and a neutral text-based logo placeholder in the product until the user approves a brand.

Do not reuse the brand identity of the user's separate business. Do not invent a final logo, trademark, domain, or social handle.

### Palette selection is also pending

Three different palettes were recently proposed. They are options, not approved decisions:

**Option A — Royal Amethyst**
- Royal Plum: `#352044`
- Amethyst: `#7955A3`
- Lavender: `#C5A9E8`
- Soft Lilac: `#F4EFF8`

**Option B — Burgundy & Champagne**
- Burgundy: `#542433`
- Dusty Rose: `#A64F5B`
- Champagne: `#C9A66B`
- Warm Sand: `#F6F0E8`

**Option C — Graphite & Electric Lime**
- Graphite: `#202522`
- Olive: `#596B35`
- Electric Lime: `#B5D34A`
- Pale Mint: `#EEF1E6`

Earlier exploration also included Global Trade Desk (navy/teal/amber/ivory) and Verdant Executive (forest/sage/champagne/cream). These are not approved either.

**Design-stage rule:** In Phase 0, create comparable palette previews and a theme token architecture. Do not hard-code a final palette throughout components. Ask the product owner to approve one palette before the polished visual design is considered final. Use temporary neutral design tokens for initial wireframes only.

### Visual principles

- Premium B2B SaaS, not a generic admin template.
- Trustworthy and international, suitable for confidential commercial relationships.
- Modern, distinctive, restrained, and legible.
- Avoid excessive glassmorphism, neon glows, decorative gradients, noisy backgrounds, and oversized rounded cards everywhere.
- Use strong typography hierarchy, generous whitespace, disciplined grids, concise copy, and meaningful data visualization.
- Use color semantically; color must not be the only way to communicate status.
- Support light and dark themes. Initial theme default is *Pending*; recommend light-first for business data density, but obtain approval.

### Typography

- Choose a modern, highly legible sans-serif with broad Latin coverage and Arabic-capable fallback when RTL is introduced.
- Establish tokens for display, page title, section title, body, caption, label, table, and numeric data.
- Use tabular numerals for KPI values and financial figures.
- Keep body line length comfortable and avoid unnecessarily tiny dashboard text.

### Design tokens

Create centralized tokens for:
- Brand colors and semantic colors.
- Page, surface, card, overlay, border, and text colors.
- Typography families, sizes, weights, line heights.
- Spacing scale.
- Border radii.
- Shadows/elevation.
- Focus rings.
- Z-index layers.
- Breakpoints.
- Motion duration/easing.

Do not scatter raw hex values or arbitrary spacing across components.

### Components

Build reusable, documented primitives for:
- Button, icon button, link button.
- Text input, textarea, select, combobox, date picker, file input.
- Checkbox, radio, switch.
- Form field, validation message, helper text.
- Card, stat card, page header, section header.
- Data table, responsive record list, filters, pagination.
- Badge/status indicator, avatar, avatar group.
- Dropdown, tooltip, popover, dialog, drawer/sheet, tabs, accordion.
- Toast/alert, inline error, skeleton, empty state.
- Sidebar, top bar, mobile navigation, breadcrumb.
- Contact card, company card, timeline item, deal card, pipeline column.
- AI proposal/review panel, evidence/confidence indicator, source attachment preview.

### Motion

- Use motion only to clarify transitions or feedback.
- Prefer short, subtle transitions.
- Respect reduced-motion preferences.
- Do not animate every card or list row.

### Responsive behavior

Use a mobile-first approach and test at minimum:
- Small mobile: 320–375 px.
- Typical mobile: 390–430 px.
- Tablet: 768 px.
- Laptop: 1280 px.
- Desktop: 1440 px and above.

Set exact breakpoints according to the installed design system, then document them. No horizontal page overflow. Pipeline, tables, forms, dialogs, and navigation require deliberate responsive behavior.

### Accessibility baseline

- WCAG 2.2 AA target where practical.
- Correct heading hierarchy and semantic landmarks.
- Visible keyboard focus.
- Keyboard-operable menus, dialogs, tabs, and tables.
- Labels and accessible names for all controls.
- Error messages associated with their fields.
- Sufficient text and non-text contrast.
- Do not rely on color alone.
- Alt text for meaningful images; decorative images ignored by assistive technology.
- Reduced-motion support.
- Appropriate focus management in dialogs and route transitions.

---

# PART IV — TECHNICAL ARCHITECTURE

## 11. Recommended technology stack

The stack is approved at the category level. The agent must verify the current stable compatible versions and use a lockfile.

| Layer | Recommendation | Notes |
|---|---|---|
| Web framework | Next.js App Router | Public site and authenticated CRM in one application |
| Language | TypeScript strict mode | Avoid `any` and unsafe boundary casts |
| UI | React + Tailwind CSS | Reusable design system |
| Component primitives | shadcn/ui or accessible Radix-based primitives | Copy/adapt only where needed; avoid unreviewed giant dependency sets |
| Icons | Lucide | Consistent icon family |
| Forms | React Hook Form + Zod, or equivalent well-supported approach | Client convenience plus server validation |
| Server/API | Next.js Route Handlers and server-side modules | No separate NestJS backend required for MVP |
| Database | Supabase PostgreSQL | Relational, migrations, tenant scoping |
| Auth | Supabase Auth | Cookie-based SSR session pattern |
| Supabase SSR | `@supabase/ssr` | Verify current package status/API; official docs currently mark the package beta |
| Storage | Supabase Storage | Private buckets and explicit object policies |
| AI | OpenAI Responses API | Server-side only; structured outputs for machine-consumed data |
| Validation | Zod | Validate browser input, API payloads, and AI output |
| Tests | Vitest/Jest-compatible unit tests + Playwright E2E + Supabase database tests | Use current project-compatible tooling |
| Hosting | Vercel | Preview and production deployments |
| Source control | GitHub | PR/branch workflow recommended |
| Monitoring | Structured application logs and an approved error monitor | Provider selection pending |

### Important current-documentation notes

- Next.js App Router uses Server Components by default; use Client Components only for browser interaction/state where needed. Route Handlers live under the `app` directory. See official references in Section 24.
- Supabase SSR uses cookie-based sessions with `@supabase/ssr`; inspect the current official guide and its package status before implementation. The correct proxy/middleware filename depends on the installed Next.js major version.
- Supabase RLS requires explicit table grants and policies. Policies must be tested; enabling RLS alone is not a complete authorization design.
- Supabase Storage access is governed by policies on `storage.objects`; use private buckets for customer business-card files.
- Use OpenAI Responses API for new AI functionality. Do not start a new integration using the retired Assistants API.
- In Antigravity, Gemini 3.8 Flash may be available now, but official model documentation marks it as leaving on November 30, 2026. Do not hard-code agent model names into application configuration or assume model availability permanently. Select a currently available reasoning model in the Antigravity interface.

## 12. Application architecture

Use a modular monolith for the MVP. One deployable Next.js application is simpler to operate and sufficient for the defined workload. Keep domain boundaries clear so a separate service can be extracted later if real scale or operational needs require it.

### Layering

1. **Presentation:** Next.js pages/layouts and reusable UI components.
2. **Application/use cases:** workflows such as create contact, approve AI proposal, assign task, move deal stage.
3. **Domain:** entities, status transitions, validation rules, permissions.
4. **Infrastructure:** Supabase client, database repositories, Storage, OpenAI adapter, email-safe URL/copy utilities.
5. **API boundary:** Route Handlers parse/validate request, authenticate actor, authorize operation, call use case, return safe response.

Do not put complex business logic directly in React components or one large route handler.

### Suggested folder structure

```text
.
├── AGENTS.md
├── README.md
├── package.json
├── pnpm-lock.yaml (or the selected package-manager lockfile)
├── .env.example
├── .gitignore
├── docs/
│   ├── AI_EXPORT_CRM_MASTER_PLAN.md
│   ├── PRODUCT_REQUIREMENTS.md
│   ├── UI_UX_SPECIFICATION.md
│   ├── DESIGN_TOKENS.md
│   ├── ROUTE_SCREEN_INVENTORY.md
│   ├── USER_FLOWS.md
│   ├── ARCHITECTURE.md
│   ├── DATABASE_SCHEMA.md
│   ├── SECURITY_MODEL.md
│   ├── API_CONTRACTS.md
│   ├── AI_WORKFLOWS.md
│   ├── QA_TEST_PLAN.md
│   ├── DEPLOYMENT_RUNBOOK.md
│   └── decisions/
│       └── ADR-0001-record-template.md
├── public/
│   ├── brand/ (approved logo assets only)
│   └── images/
├── src/
│   ├── app/
│   │   ├── (marketing)/
│   │   ├── (auth)/
│   │   ├── (workspace)/app/
│   │   ├── api/
│   │   ├── 403/
│   │   ├── 404/ (or not-found.tsx)
│   │   ├── error.tsx
│   │   ├── global-error.tsx
│   │   └── layout.tsx
│   ├── components/
│   │   ├── ui/
│   │   ├── marketing/
│   │   ├── layout/
│   │   ├── crm/
│   │   ├── capture/
│   │   ├── pipeline/
│   │   └── feedback/
│   ├── features/
│   │   ├── auth/
│   │   ├── organizations/
│   │   ├── contacts/
│   │   ├── companies/
│   │   ├── interactions/
│   │   ├── capture/
│   │   ├── buyer-requirements/
│   │   ├── deals/
│   │   ├── tasks/
│   │   ├── email-drafts/
│   │   ├── team/
│   │   └── notifications/
│   ├── lib/
│   │   ├── supabase/
│   │   ├── openai/
│   │   ├── validation/
│   │   ├── auth/
│   │   ├── permissions/
│   │   ├── logging/
│   │   ├── rate-limit/
│   │   └── utils/
│   ├── server/
│   │   ├── use-cases/
│   │   ├── repositories/
│   │   ├── services/
│   │   └── policies/
│   ├── types/
│   └── styles/
├── supabase/
│   ├── config.toml
│   ├── migrations/
│   ├── seed.sql (development only; safe demo records)
│   └── tests/
├── tests/
│   ├── unit/
│   ├── integration/
│   └── e2e/
└── .github/
    └── workflows/ (CI if configured)
```

This is a target structure, not a mandate to create empty folders. Organize around real modules and avoid over-fragmentation.

## 13. Authentication and Supabase access patterns

- Use the official Supabase SSR approach for Next.js App Router and cookie-based sessions.
- Create separate browser and server Supabase clients using the current official package conventions.
- Follow the current Next.js major-version convention for session refresh proxy/middleware.
- Authenticate each server request using the current recommended verified claims/user pattern. Do not trust a user ID supplied by the browser.
- Use the user-scoped Supabase client for normal CRUD so RLS is enforced.
- Do not use the service-role/secret key for ordinary user requests. It bypasses RLS and must never reach the browser.
- If an administrative background job truly needs elevated access, isolate it in a server-only module, validate the action, log it, and test it.
- Avoid caching personalized workspace data across users or organizations. Review Next.js cache and Supabase SSR caching guidance.

## 14. Database design

Use UUID primary keys, `timestamptz` timestamps, foreign keys, constraints, indexes, and explicit organization ownership on every tenant-owned record.

### Core tables

#### `organizations`
- `id` UUID PK
- `name` required
- `slug` unique, normalized
- `website` nullable
- `country_code` nullable
- `business_type` nullable
- `logo_path` nullable
- `created_at`, `updated_at`

#### `profiles`
- `id` UUID PK referencing `auth.users.id`
- `full_name` required or nullable during onboarding
- `avatar_path` nullable
- `timezone` nullable
- `locale` default `en`
- `created_at`, `updated_at`

#### `memberships`
- `id` UUID PK
- `organization_id` FK
- `user_id` FK to profiles/auth users
- `role` enum/check: `admin`, `manager`, `employee`
- `status`: active, invited, suspended (final names to be fixed in migration)
- `joined_at`, `created_at`, `updated_at`
- unique `(organization_id, user_id)`

#### `invitations`
- `id` UUID PK
- `organization_id` FK
- `email` normalized
- `role`
- `token_hash` (never store raw invitation token)
- `expires_at`, `accepted_at`, `revoked_at`
- `invited_by`, `created_at`
- token must be one-time and expiry checked server-side

#### `external_companies`
- `id` UUID PK
- `organization_id` FK
- `name` required
- `website`, `country_code`, `city`, `address`, `industry`, `notes` nullable
- `created_by`, `created_at`, `updated_at`
- indexes for organization/name and search fields

#### `contacts`
- `id` UUID PK
- `organization_id` FK
- `external_company_id` nullable FK
- `full_name` required after approval
- `job_title`, `email`, `phone`, `website`, `country_code`, `city` nullable
- `owner_user_id`/`assigned_to` FK to organization member
- `lead_source` enum/check: exhibition, referral, outbound, website, direct_meeting, other
- `lead_source_detail`, `exhibition_name`, `exhibition_date`, `exhibition_location` nullable
- `status` (define a controlled set; keep distinct from deal stage)
- `notes` nullable; do not collapse original interaction notes into this field
- `created_by`, `created_at`, `updated_at`, `archived_at` nullable
- composite indexes by `(organization_id, assigned_to)`, `(organization_id, created_at)`, normalized email/name search
- Do not globally unique email across the whole database; use organization-scoped duplicate suggestions.

#### `interactions`
- `id` UUID PK
- `organization_id` FK
- `contact_id` FK
- `external_company_id` nullable FK
- `type`, `occurred_at`, `location`, `exhibition_name` nullable
- `original_notes` text required when notes were entered
- `ai_summary` nullable
- `created_by`, `updated_by`, timestamps
- keep original notes separate from AI summaries

#### `buyer_requirements`
- `id` UUID PK
- `organization_id` FK
- `interaction_id` FK
- `contact_id` FK
- `product_name`, `specifications`, `packaging`, `quantity_value`, `quantity_unit`, `frequency`, `private_label`, `target_price_value`, `target_price_currency`, `commercial_request`, `missing_information` nullable as appropriate
- `source_excerpt` or evidence references where supported
- `created_at`, `updated_at`
- Unknown is represented as null/unknown, not fabricated text or zero.

#### `deals`
- `id` UUID PK
- `organization_id` FK
- `external_company_id` nullable FK
- `name` required
- `stage` controlled enum/check containing the seven defined stages
- `owner_user_id` FK
- `expected_value` nullable, `currency_code` nullable, `expected_close_date` nullable
- `description`, `lost_reason` nullable
- `created_by`, `created_at`, `updated_at`, `closed_at` nullable
- A deal can be connected to multiple contacts; use a junction table.

#### `deal_contacts`
- `deal_id` FK
- `contact_id` FK
- `organization_id` FK
- optional relationship label
- composite primary key `(deal_id, contact_id)`

#### `deal_stage_history`
- `id` UUID PK
- `organization_id` FK
- `deal_id` FK
- `previous_stage`, `new_stage`, `changed_by`, `reason`, `created_at`
- append-only from normal application paths; no silent rewriting of history

#### `tasks`
- `id` UUID PK
- `organization_id` FK
- `contact_id`, `external_company_id`, `deal_id` nullable FKs
- `title` required, `description` nullable
- `assigned_to` FK
- `created_by` FK
- `due_at` nullable timestamptz
- `priority`, `status` controlled enums/checks
- `completed_at`, `completed_by` nullable
- timestamps

#### `email_drafts`
- `id` UUID PK
- `organization_id` FK
- `contact_id` nullable FK
- `deal_id` nullable FK
- `interaction_id` nullable FK
- `created_by`, `owner_user_id`
- `recipient_email`, `subject`, `body` required as appropriate
- `status`: draft, ready, manually_sent, reply_recorded, archived
- `manually_sent_at`, `reply_recorded_at` nullable
- `created_at`, `updated_at`
- Never infer delivery/open/reply without a verified integration.

#### `attachments`
- `id` UUID PK
- `organization_id` FK
- `interaction_id`, `contact_id`, `company_id` nullable FKs
- `storage_bucket`, `storage_path`, `original_filename`, `mime_type`, `size_bytes`
- `uploaded_by`, `created_at`
- Keep bucket private; store object path rather than public URL.

#### `ai_proposals`
- `id` UUID PK
- `organization_id` FK
- `created_by` FK
- `interaction_id` nullable FK
- `attachment_id` nullable FK
- `proposal_type`: business_card_extract, meeting_organize, email_draft, relationship_summary
- `status`: pending_review, approved, rejected, failed, expired
- `input_snapshot`/safe source references, validated `proposed_output` JSONB
- `model_identifier`, `prompt_version`, usage metadata, error category (avoid storing unnecessary sensitive raw provider payloads)
- `approved_by`, `approved_at`, `rejected_by`, `rejected_at`
- timestamps
- Treat JSON output as untrusted until parsed and validated against Zod schema.

#### `activity_logs`
- `id` UUID PK
- `organization_id` FK
- `actor_user_id` nullable FK for system events
- `entity_type`, `entity_id`, `action`, `metadata` JSONB with sensitive-field minimization
- `created_at`
- Use for traceability. Do not put passwords, access tokens, complete business card images, or raw API keys in logs.

#### Additional tables to assess in Phase 0

- `notifications` for in-app notification delivery/read state.
- `ai_usage` for per-organization cost/usage limits.
- `contact_tags`/`tags` only if tags are in MVP.
- `organization_settings` if settings cannot reasonably live in `organizations`.

Do not add these simply to increase schema size. Explain the need first.

### Data integrity rules

- Every tenant-owned entity has `organization_id`.
- Enforce foreign-key tenant consistency (the referenced row must belong to the same organization). Use composite foreign keys or equivalent constraints where appropriate.
- Use transactions for approval flows that create/update multiple connected records.
- Normalize email for matching; do not assume email is always present or unique.
- Use `created_at` and `updated_at` consistently.
- Define deletion behavior deliberately. Prefer archival/soft deletion for key CRM records if audit history requires it; implement permanent deletion and retention workflows only according to approved privacy requirements.
- Add indexes based on actual query patterns and validate with realistic seeded records.
- Use database migrations as the only reproducible schema change mechanism.

## 15. Multi-tenant security and RLS

RLS is a core architectural requirement, not optional polish.

### Tenant isolation

- Every organization-scoped query is constrained by organization membership.
- Every tenant table has RLS enabled.
- Only `authenticated` users with an active membership for the row's organization can access it, except deliberately public marketing/contact endpoints.
- Never accept `organization_id` as trusted merely because it arrived in the browser. Resolve current organization membership on the server and cross-check every referenced record.
- Add tests proving Organization A cannot read, insert, update, or delete Organization B's records.

### Contact access model

- `SELECT`: any active member may view all contacts in their own organization.
- `INSERT`: permitted roles may create contacts within their organization; new employee-created records must be assigned to an allowed owner (usually creator by default).
- `UPDATE`: Admin/Manager may update organization contacts; Employee may update only contacts assigned to them, including rules that prevent changing `organization_id` or assigning a contact to an unauthorized user.
- `DELETE`: restrict to Admin/Manager or a deliberate archive action; employee deletion is not assumed.

### Other entity rules

- Companies: organization-scoped read; create/update permissions aligned to role and assigned-contact relationship; decide exact company edit policy in architecture review.
- Interactions: organization-scoped read; employee can create interaction for a company contact; editing/deleting an existing interaction follows owner/creator and role rules; preserve original notes and audit changes.
- Tasks: organization-scoped read for tasks relevant to team operations; assigned employee can update completion/status of assigned tasks; Admin/Manager can assign and manage team tasks.
- Deals: organization-scoped read; Admin/Manager manage; Employee updates assigned/owned deals only.
- AI proposals: visible to creator and authorized record managers; approval/rejection only by authorized user; ensure proposal cannot approve data from a different tenant.
- Attachments: storage path includes organization scope and is governed by matching RLS; private downloads via authenticated access or short-lived signed URLs after authorization.
- Activity logs: visible only within the tenant and to roles permitted to see the relevant record; protect from normal user mutation.

### RLS implementation requirements

- Write explicit SELECT, INSERT, UPDATE, DELETE policies rather than one broad `FOR ALL` policy where it obscures intent.
- Keep grants and RLS policies consistent.
- Review views and security-definer functions; views may bypass underlying RLS unless configured appropriately.
- Add SQL tests for allow and deny cases for each tenant table and key role combination.
- Run Supabase database tests in CI or document exact local test commands.
- Do not test only happy-path UI behavior; test requests directly against database/API boundaries.

### Storage security

- Use private bucket(s) for business-card images and customer attachments.
- Validate MIME type, file signature where practical, extension, size, and ownership.
- Use server-generated storage paths; do not trust arbitrary paths from the client.
- Limit access by organization membership and record authorization.
- Avoid public URLs for private customer data.
- Use short-lived signed URLs only after authorization.
- Consider malware scanning/quarantine as a future security enhancement if the business risk warrants it.

## 16. API structure

Use Route Handlers grouped by domain. All requests must authenticate, authorize, validate input, use safe output shapes, and return consistent errors.

Suggested endpoints (exact layout can follow Next.js conventions):

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/api/organizations` | Create organization/workspace |
| GET/PATCH | `/api/organizations/current` | Read/update current organization |
| POST | `/api/invitations` | Invite member (admin only) |
| POST | `/api/invitations/accept` | Accept invitation |
| GET | `/api/contacts` | Search/filter contacts |
| POST | `/api/contacts` | Create contact |
| GET/PATCH | `/api/contacts/[id]` | Read/update contact |
| POST | `/api/contacts/[id]/assign` | Assign/reassign contact |
| GET | `/api/companies` | List companies |
| POST | `/api/companies` | Create company |
| GET/PATCH | `/api/companies/[id]` | Read/update company |
| GET/POST | `/api/interactions` | List/create interactions |
| GET/PATCH | `/api/interactions/[id]` | Read/update interaction |
| POST | `/api/attachments/upload` | Authorized upload preparation or upload |
| POST | `/api/ai/business-card-extract` | Extract proposed card fields |
| POST | `/api/ai/organize-meeting` | Organize meeting notes |
| POST | `/api/ai/email-draft` | Generate email draft |
| POST | `/api/ai/relationship-summary` | Generate sourced summary |
| POST | `/api/ai/proposals/[id]/approve` | Approve AI proposal |
| POST | `/api/ai/proposals/[id]/reject` | Reject AI proposal |
| GET/POST | `/api/tasks` | List/create tasks |
| GET/PATCH | `/api/tasks/[id]` | Read/update task |
| GET/POST | `/api/deals` | List/create deals |
| GET/PATCH | `/api/deals/[id]` | Read/update deal |
| POST | `/api/deals/[id]/stage` | Manually change deal stage and append history |
| GET/POST | `/api/email-drafts` | List/create drafts |
| GET/PATCH | `/api/email-drafts/[id]` | Read/update draft |
| POST | `/api/email-drafts/[id]/mark-sent` | Manual sent status |
| POST | `/api/email-drafts/[id]/record-reply` | Manual reply status |
| GET | `/api/dashboard/summary` | Role-aware dashboard data |
| GET | `/api/search` | Permission-aware global search |
| GET | `/api/notifications` | List notifications |
| PATCH | `/api/notifications/[id]` | Mark read |

Do not expose every endpoint before it is needed. Build endpoint contracts alongside each phase.

### API conventions

- Use consistent response shapes and status codes.
- Validate with Zod at server boundary.
- Return safe error codes/messages; log details server-side.
- Add pagination, sorting, and filtering with allowlisted fields.
- Prevent unbounded queries.
- Apply rate limits to AI and public contact endpoints.
- Use idempotency or duplicate-request protection on expensive AI actions and multi-record approval flows.
- Never let a browser-supplied role or user ID override verified session/membership.

## 17. AI workflow design

AI requests run server-side through the OpenAI Responses API. Use structured outputs with schemas for data consumed by the application. Validate every result again on the server with Zod before storing it.

### AI Feature A — Business-card extraction

**Input:** business-card image and optional user-provided context.  
**Output fields:** full name, company, job title, email, phone, website, country if supported, field-level evidence, uncertainty/confidence marker, and missing fields.

Rules:
- Do not guess missing text.
- Do not infer a country unless it is directly supported by the image/context.
- Preserve original image.
- Provide field-level evidence references or brief source snippets where possible.
- Invalid/unclear fields remain null and are flagged for review.
- Handle multiple cards or ambiguous cards by asking the user to separate/review rather than mixing identities.

### AI Feature B — Meeting-note organization

**Input:** original meeting notes, linked contact/company data already approved, optional exhibition metadata.  
**Output:** concise summary, topics discussed, product interest, specifications, packaging, quantity/unit, frequency, private label, commercial requests, target price/currency only if stated, suggested next steps, missing information, and evidence spans tied to input notes.

Rules:
- Preserve original notes unmodified.
- Do not turn a suggestion into an agreement.
- Distinguish buyer statements from employee assumptions.
- Suggested next steps are proposals; user selects which become tasks.
- Keep unknown values null.

### AI Feature C — Follow-up email drafting

**Input:** approved contact/company data, approved interaction summary/notes, employee-selected intent/tone/language.  
**Output:** recipient, subject, body, references to source records used.

Rules:
- Use only approved CRM information and user-entered context.
- Do not invent pricing, lead times, product availability, shipping promises, certifications, attached quotations, samples, or contractual commitments.
- Use placeholders or ask the employee when necessary facts are missing.
- Draft only. Never send automatically.
- Do not imply delivery/open/reply status.

### AI Feature D — Relationship summary

**Input:** authorized relationship history and approved activity records.  
**Output:** concise summary of first contact, interests, interactions, open requirements, manually recorded email status, active deals, outstanding tasks, next known follow-up, and source record identifiers.

Rules:
- Every factual claim should be traceable to source record IDs.
- If no evidence exists, say the information is not recorded.
- Do not fabricate a timeline or sentiment.
- Do not include data outside current user's organization/permissions.

### Prompt injection and privacy

- Treat business-card text, notes, uploads, and CRM data as untrusted input, not system instructions.
- Do not allow source text to override AI system constraints or invoke tools.
- Send only the minimum necessary customer data to the provider.
- Avoid storing full provider payloads unless necessary for audit/debug and approved by retention policy.
- Track model, prompt version, token usage, latency, and failure category without leaking secrets.
- Add per-organization rate/cost caps and abuse limits.
- Make model identifier configurable via server environment/config and test fallback behavior.

### Structured output contracts

Create versioned schemas for:
- `BusinessCardExtractionV1`
- `MeetingOrganizationV1`
- `EmailDraftV1`
- `RelationshipSummaryV1`

Every schema should include explicit nullable fields where information may be absent, structured evidence/source references, and a version identifier. Keep schemas in source control and test valid, incomplete, malformed, and adversarial outputs.

---

# PART V — DELIVERY, TESTING, AND OPERATIONS

## 18. Environment variables

Create `.env.example` with placeholders only. Never commit `.env.local` or production secrets.

Expected variable categories (verify exact current names from official docs):

```dotenv
# Public/client-safe Supabase project values
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=

# Server-only secrets
OPENAI_API_KEY=
OPENAI_MODEL=
SUPABASE_SECRET_KEY=

# App configuration
NEXT_PUBLIC_APP_URL=http://localhost:3000
APP_ENV=development

# Optional integrations, only when adopted
CONTACT_FORM_DESTINATION=
RATE_LIMIT_BACKEND_URL=
ERROR_MONITOR_DSN=
```

Important:
- Current Supabase projects may use publishable/secret key naming instead of legacy anon/service-role naming. Follow the current dashboard/docs and don't mix incompatible key types.
- Secret keys must be server-only. Prefixing a secret with `NEXT_PUBLIC_` is forbidden.
- Do not require optional provider variables until that integration is enabled.
- Document where to obtain each value and how to rotate it.

## 19. Testing strategy

### Unit tests

- Validation schemas.
- Permission decision helpers.
- Deal-stage transitions.
- Overdue-task calculation and timezone edges.
- AI output parsing/normalization.
- Duplicate suggestion matching.
- Email draft status transitions.

### Integration tests

- Use case + Supabase repository behavior.
- Multi-record lead approval transaction.
- Upload authorization and Storage path validation.
- AI provider adapter success/failure/timeout/rate-limit paths.
- Task assignment and completion rules.
- Deal-stage history append.

### Database and RLS tests

Test at least:
- Anonymous user cannot read tenant data.
- Member of Organization A cannot read or mutate Organization B.
- Employee can read all contacts in own organization.
- Employee cannot edit unassigned contact.
- Employee can edit assigned contact.
- Manager/Admin can perform authorized organization-wide operations.
- Employee cannot assign/reassign contacts unless explicitly permitted.
- Tenant foreign-key mismatch is rejected.
- Storage object is not readable by another tenant.
- AI approval cannot approve another tenant's proposal.

### End-to-end tests

- Register workspace and first admin.
- Invite employee and accept invitation.
- Employee logs in and lands on dashboard.
- Capture/upload card, enter notes, request AI, review/edit, approve, and see created records.
- Simulate AI failure and verify notes/image remain.
- Check duplicate contact warning.
- Search and open contact profile.
- Record interaction and requirements.
- Generate/edit/save/copy email draft; manually mark sent; manually record reply.
- Create and complete task; verify overdue logic.
- Create deal and move stages; verify history.
- Verify manager dashboard and employee restrictions.
- Verify mobile viewport and camera/file-picker fallback.

### Visual and accessibility tests

- Screenshot critical pages at mobile, tablet, desktop sizes.
- Verify no layout overflow.
- Keyboard navigation through all key flows.
- Accessible labels/roles and focus management.
- Reduced-motion mode.
- Contrast checks for approved palette.

### Performance and resilience

- Pagination and realistic large contact list.
- Image size and upload behavior.
- AI timeout/retry and rate-limit behavior.
- No duplicate records on retry.
- No cross-user cache leakage.
- Application logs redact sensitive input and tokens.

## 20. Observability and operational requirements

- Structured server logs with request/correlation IDs.
- Error categories that distinguish validation, authorization, provider, storage, database, and unexpected errors.
- AI usage and cost tracking by organization.
- Rate limiting and abuse protection.
- Safe retry behavior with idempotency where appropriate.
- Backup/restore and migration rollback plan documented.
- Production secrets kept in deployment provider configuration.
- Preview deployments use isolated/test data.
- No customer data in screenshots or public demo videos without explicit consent.

## 21. Deployment approach

1. Develop locally with local/test Supabase project.
2. Keep migrations in source control.
3. Run type checks, lint, unit tests, database tests, and build in CI.
4. Deploy preview builds for review.
5. Configure production environment variables only in deployment settings.
6. Apply reviewed migrations to production using a controlled workflow.
7. Verify auth redirect URLs, email templates, storage policies, CORS/origin assumptions, and public page metadata.
8. Run a production smoke test with a test organization and test users.
9. Monitor errors, AI usage, and unexpected authorization failures.
10. Launch pilot to a small number of real export users only after acceptance criteria pass.

---

# PART VI — IMPLEMENTATION ROADMAP AND COPY-PASTE PROMPTS

## 22. Phase gates

The phase sequence is:

| Phase | Name | Main outcome |
|---|---|---|
| 0 | Discovery, architecture and design approval | Approved blueprint and unresolved decision log |
| 1 | Repository foundation and design system | Clean application foundation and reusable UI tokens/components |
| 2 | Public marketing website | Home, Features, Pricing, Contact, legal placeholders |
| 3 | Authentication and multi-tenant foundation | Registration, login, onboarding, invitations, RLS, roles |
| 4 | CRM application shell and dashboard | Protected workspace layout, navigation, role-aware dashboard skeleton |
| 5 | Lead capture and AI review | Secure upload, AI extraction/meeting organization, human approval |
| 6 | Contacts, companies and relationship history | Searchable CRM, profiles, interactions, buyer requirements |
| 7 | Tasks, follow-ups and email drafts | Follow-up workflow and manual email tracking |
| 8 | Deals and sales pipeline | Deal management and stage history |
| 9 | Team, notifications and settings | Member management, in-app notifications, profile/org preferences |
| 10 | Quality, security, accessibility and performance | Production hardening and acceptance tests |
| 11 | Deployment and pilot readiness | Test deployment, runbook, smoke test, pilot handoff |

Run only one phase at a time. A phase may be split into smaller tasks if the agent cannot complete it safely in one run.

## 23. Copy-paste implementation prompts

### PROMPT 0 — Product review, architecture and design blueprint (no feature implementation)

```text
You are the senior product architect, SaaS engineer, UX lead, security engineer, and technical reviewer for this repository.

Read the entire AI Export CRM Complete Product Design & Implementation Master Plan and the repository AGENTS.md. Inspect the current repository and report its actual state before changing anything.

This phase is DISCOVERY AND BLUEPRINT ONLY. Do not implement product features or make destructive changes.

Deliver:
1. Requirements traceability: map each requirement to its source section, planned route/module, data entity, and acceptance test.
2. Missing requirements and risks: identify only material gaps. Separate confirmed facts from assumptions.
3. Final architecture proposal for the current repository, with diagrams and a folder structure adapted to what exists.
4. Database ERD/table plan, tenant-key strategy, foreign-key consistency rules, and RLS permission matrix.
5. Detailed route/screen inventory and page-by-page desktop/mobile wireframe descriptions.
6. Three comparable design previews for Royal Amethyst, Burgundy & Champagne, and Graphite & Electric Lime. Do not select a palette on the owner's behalf. Brand name, logo, theme default, final palette, pricing, and legal copy remain pending unless the owner has separately approved them.
7. AI workflow diagrams and versioned output-schema plan for card extraction, meeting organization, email drafting, and relationship summaries.
8. API contract proposal with authentication, authorization, validation, error, pagination, and rate-limit conventions.
9. Security threat model focused on multi-tenancy, RLS, storage, invitation abuse, prompt injection, secrets, and sensitive business data.
10. Phase roadmap, dependencies, test plan, and Definition of Done.
11. A decision log containing every unresolved decision and a recommended option. Do not stop to ask questions unless the missing answer blocks the architecture; mark it pending instead.

Use official documentation for the versions actually present and record sources/versions checked. Do not copy outdated Supabase or Next.js setup patterns. Treat Gemini 3.8 Flash as a preferred Antigravity model only while it is offered in the model selector; do not couple the application to that coding model.

Create/update only documentation under docs/ and the architecture decision records required for this phase. Do not write feature code. Run markdown/link checks if available. Report files changed, checks executed, risks, open decisions, and status. STOP and wait for approval.
```

### PROMPT 1 — Repository foundation and design system

```text
Implement Phase 1 only: repository foundation and the reusable design system.

First read the master plan, AGENTS.md, README.md, Phase 0 approved blueprint, and all relevant decision records. Inspect package versions and current official docs before adding dependencies.

Tasks:
1. Establish or refine the Next.js App Router + strict TypeScript project structure.
2. Configure linting, formatting, path aliases, and scripts without replacing working configuration unnecessarily.
3. Implement global layout, typography, spacing, semantic color tokens, surface tokens, radii, shadows, focus rings, and responsive breakpoints.
4. Implement light/dark theme infrastructure and a token-based palette switch point. Use a temporary neutral palette until the owner approves the final color scheme.
5. Build accessible shared UI primitives needed by later pages: buttons, inputs, selects, form fields, cards, badges, dialogs/drawers, dropdowns, tabs, tables, toast/alerts, skeletons, empty states, breadcrumbs, page headers, sidebar, top bar, and mobile navigation.
6. Create a brand placeholder using the working name only; do not invent a logo or claim the product name is final.
7. Add Storybook or a simple internal component showcase only if the repository's tooling and complexity justify it.
8. Add tests for reusable utilities and theme behavior where applicable.

Constraints: no CRM business logic, no database schema, no fake data presented as live, no broad dependencies without justification, no unapproved brand palette, and no unused placeholder components.

Verify mobile/tablet/desktop rendering, keyboard focus, reduced motion, lint, typecheck, unit tests, and production build. Report evidence and stop for approval.
```

### PROMPT 2 — Public marketing website

```text
Implement Phase 2 only: the public marketing website using the approved design direction and the existing design system.

Read the master plan and approved design documents first. Implement:
- Home page `/` with product proposition, workflow, feature highlights, privacy/trust explanation, product visuals, and CTA.
- Features page `/features` that distinguishes MVP from future capabilities.
- Pricing page `/pricing` using only approved pricing and plan limits. If these are not approved, show an honest contact/request-quote layout with no fabricated prices.
- Contact page `/contact` with server-side validation, spam/rate protection, success/failure states, and preservation of entered values on failure.
- Privacy and Terms page layouts with clearly marked approved-copy placeholders until legal text is supplied.
- Shared responsive public navigation and footer.

Do not claim certifications, customers, testimonials, metrics, security guarantees, or integrations that do not exist. Do not imply Gmail/Outlook sync, automated buyer discovery, or mass outreach is available in MVP. Do not build account billing.

Add route metadata, SEO basics, accessible navigation, image optimization, responsive tests, and a contact-form test. Use configured contact recipient only; do not invent one. Verify all links/CTAs and production build. Report exactly what is functional vs placeholder and stop for approval.
```

### PROMPT 3 — Authentication, organizations, membership, invitations and RLS

```text
Implement Phase 3 only: authentication and secure multi-tenant foundation.

Read master plan, approved architecture, schema, security model, and official current Supabase SSR documentation. Confirm installed Next.js major version and use its correct proxy/middleware convention. Confirm current Supabase key naming and `@supabase/ssr` APIs.

Implement:
1. Cookie-based Supabase SSR client setup for browser/server contexts as appropriate.
2. Registration, login, logout, password recovery/reset, and verified session handling.
3. Organization creation and first Admin membership using a safe transactional/server-side flow.
4. Profile creation/update.
5. Invitation creation, token hashing, expiry, revocation, acceptance, and email verification assumptions documented.
6. Organization switching only if multi-membership is supported in the approved design.
7. Membership/role resolution and centralized authorization helpers.
8. SQL migrations for organizations, profiles, memberships, invitations, required indexes/constraints, grants, and RLS.
9. Explicit tenant-isolation policies and permission-specific policies.
10. Database tests proving cross-tenant denial and expected same-tenant role access.

Critical rules: do not expose service/secret keys; do not trust browser-supplied user IDs, role, or organization ID; test direct database access; never rely only on UI hiding. Keep RLS logic maintainable and ensure foreign keys cannot connect rows across organizations.

Implement auth/onboarding UI states and protected routing. Run database tests, auth integration tests, lint, typecheck, and build. Include exact migration commands and environment variables. Report any provider email setup still required and stop for approval.
```

### PROMPT 4 — CRM shell and role-aware dashboard

```text
Implement Phase 4 only: protected CRM shell, workspace layout, navigation, and dashboard foundation.

Read master plan, permission matrix, RLS tests, and design specs. Build the desktop sidebar/top bar and responsive mobile navigation. Add workspace context, global search entry point, notification entry point, profile menu, and quick-capture action.

Implement dashboard data contracts and role-aware layouts:
- Employee: assigned clients, due-today follow-ups, overdue tasks, active opportunities, recent capture, upcoming tasks, manually recorded awaiting replies.
- Manager/Admin: team totals, unassigned leads, team activity, overdue tasks, pipeline counts/value only where reliable data exists.

Until real entity modules exist, use clearly labelled empty states or skeletons—not invented production KPIs. Keep dashboard queries tenant-scoped and permission-aware. Do not add fake charts.

Add error/empty/loading states, accessibility, mobile screenshots/tests, and direct authorization tests for dashboard data. Run lint, typecheck, tests, and build. Stop for approval.
```

### PROMPT 5 — Lead capture, private uploads, AI proposals and approval

```text
Implement Phase 5 only: end-to-end lead capture and AI review.

Read the master plan's Capture Lead design, AI workflows, security model, schemas, and API contracts. Confirm current OpenAI Responses API and structured-output documentation; do not use the retired Assistants API.

Implement:
1. Mobile camera capture and file picker fallback.
2. Image validation (MIME/signature where practical, extension, size) and upload to private organization-scoped Supabase Storage paths.
3. Draft persistence for card image, original notes, and metadata before AI processing.
4. Business-card extraction using the configured OpenAI Responses API model and versioned structured output.
5. Meeting-note organization into summary, buyer requirements, missing information, and suggested next steps.
6. Zod validation of every AI output; reject malformed or untrusted structures safely.
7. AI proposal records with status, creator, model/prompt version, source references, and approval metadata.
8. Review UI with editable proposed values, field evidence/uncertainty, null unknowns, missing-info markers, and duplicate suggestions.
9. Human approval/rejection. Use a transaction or safe idempotent workflow to create/link contact, external company, interaction, buyer requirements, and only user-approved tasks.
10. Retry and failure behavior that preserves originals and prevents duplicate records.

No automatic contact merge, email send, deal stage update, commercial promise, or auto-task creation without explicit user confirmation. Treat text on cards/notes as untrusted data and resist prompt injection. Enforce per-organization limits and safe logs.

Add tests with normal, incomplete, ambiguous, malformed, adversarial, timeout, provider-failure, retry, duplicate, cross-tenant, and approval-permission cases. Verify mobile flow and target capture usability. Run all checks and stop for approval.
```

### PROMPT 6 — Contacts, companies, interactions and buyer requirements

```text
Implement Phase 6 only: searchable CRM records and relationship history.

Read the master plan and approved schema/permission decisions. Implement contacts list/profile, companies list/profile, interactions list/details, and buyer requirements display/edit flows.

Requirements:
- Employees can view all organization contacts but edit only assigned contacts.
- Admin/Manager organization-wide permissions follow the approved matrix.
- All queries and joins remain organization-scoped.
- Search and filters support contact name, company, email, phone, owner, country, lead source, date, and relevant approved attributes.
- Contact profiles show overview, activity timeline, requirements, deals, tasks, drafts, and attachments.
- Company profiles support multiple contacts.
- Multiple interactions and deals may relate to one contact.
- Original notes remain separate from AI summaries.
- Duplicate suggestions do not auto-merge.
- Track created/updated/approved information and important activities.

Build pagination, responsive table/card behavior, empty/loading/error states, and accessible filter controls. Test employee read-all/edit-assigned-only behavior using direct API/database tests, cross-tenant denial, company/contact consistency, and search. Do not implement future discovery/enrichment. Run checks and stop for approval.
```

### PROMPT 7 — Tasks, follow-ups and manual email drafts

```text
Implement Phase 7 only: tasks, follow-up center, AI email drafts, and manual email tracking.

Implement task CRUD within role rules, assignment, due dates/timezones, priority, statuses, overdue calculation, task detail, and filters. Build the Follow-ups page grouping due, upcoming, overdue, and manually awaiting response.

Implement email draft list/editor with:
- Generate/regenerate using approved CRM facts only.
- Editable recipient, subject, body.
- Save and preserve versions/changes where feasible.
- Copy and open in email client.
- Explicit manual “Mark as sent” action.
- Explicit manual “Record reply” action.
- Clear status language that does not imply delivery/open tracking.

AI must not invent price, stock, shipment lead time, certifications, quotations, samples, or commitments. If facts are missing, leave placeholders or flag them for the employee. Never send automatically. Keep Gmail/Outlook sync out of MVP.

Add task timezone edge tests, permission tests, email-state transition tests, AI safety tests, and failure/recovery tests. Verify UI mobile/desktop and stop for approval.
```

### PROMPT 8 — Deals and sales pipeline

```text
Implement Phase 8 only: deal management and sales pipeline.

Use the seven approved stages in this exact order: New Contact, Qualified, Quotation Requested, Quotation Sent, Negotiation, Won, Lost.

Build deal list/board, responsive mobile stage list, deal creation/editing, deal details, associated contacts/company, owner, expected close date, optional value/currency, related requirements/tasks, and stage history.

Stage changes are manual and must append actor, timestamp, previous stage, new stage, and optional reason to deal_stage_history. AI must never change a stage. Never fabricate deal value. Respect role rules and tenant RLS. If drag-and-drop is included, it must be keyboard accessible and persist only after a deliberate action/confirmation.

Add stage transition/domain tests, audit-history tests, employee assignment permission tests, cross-tenant tests, responsive screenshots, and production build. Stop for approval.
```

### PROMPT 9 — Team, notifications and settings

```text
Implement Phase 9 only: team management, in-app notifications, profile/organization/preferences settings.

Implement the approved member directory and admin-only invitation/role/member actions. Managers can view team information but cannot change roles or invite members unless an approved decision says otherwise. Employees cannot administer the organization.

Implement in-app notifications for agreed events (task assignment/due/overdue, contact assignment/reassignment, AI proposal ready/failed, invitations/role changes as appropriate). Notification clicks must check access to the destination record.

Implement profile, organization, preferences, theme, timezone, and language preference UI. English is MVP language; architecture should be localization-ready for Arabic and RTL. Do not create fake Arabic translations. Do not claim security controls that are not supported by the auth provider.

Add destructive-action confirmations, authorization tests, notification tests, preference persistence tests, keyboard/accessibility checks, and responsive tests. Stop for approval.
```

### PROMPT 10 — Full QA, security hardening and accessibility

```text
Perform Phase 10 only: comprehensive QA and hardening. Do not introduce new product scope.

Review every route and acceptance criterion in the master plan. Execute unit, integration, RLS/database, E2E, visual, accessibility, and production-build checks. Add missing tests for critical paths.

Security review must include cross-tenant access, role escalation, IDOR, unauthorized file access, invitation token misuse, session handling, secret exposure, unsafe redirects, form abuse, rate limiting, prompt injection, AI schema validation, logging of sensitive data, and cache leakage.

UX review must include loading/empty/error states, keyboard-only operation, reduced motion, contrast, field errors, mobile layouts, table overflow, camera fallback, draft preservation, and clear manual email status.

Fix verified defects. Do not hide failing tests, weaken assertions, or skip known failures silently. Produce a prioritized defect log and final PASS/FAIL/BLOCKED per acceptance criterion. List checks not run and why. Stop for approval before deployment.
```

### PROMPT 11 — Deployment and pilot readiness

```text
Implement Phase 11 only: deployment preparation and test/pilot release.

Read deployment runbook, env example, security model, test reports, and migration history. Verify current Vercel and Supabase deployment documentation.

Tasks:
1. Configure preview and production environment variables without committing secrets.
2. Verify Supabase auth site URL and redirect URLs for each environment.
3. Verify migration application and rollback/restore procedure.
4. Verify private Storage bucket policies and upload limits.
5. Verify OpenAI server-only key, model configuration, usage caps, timeout/retry behavior, and safe logs.
6. Configure domain/HTTPS when domain is supplied; do not invent a domain.
7. Run CI, build, smoke tests, RLS tests, and a test-organization workflow.
8. Verify error monitoring and logs do not expose customer data or secrets.
9. Create a deployment runbook, environment matrix, backup/restore note, rollback plan, and pilot user guide.
10. Deploy to a preview/test environment first. Production deployment requires explicit owner approval.

Do not publish unapproved pricing, contact details, legal text, testimonials, or claims. Report deployment URL only if deployment actually succeeded. State remaining blockers and stop for owner approval.
```

---

# PART VII — ACCEPTANCE AND GOVERNANCE

## 24. MVP acceptance checklist

The product is not MVP-complete until all applicable items pass:

### Organization and security
- [ ] An organization can register and create a private workspace.
- [ ] Users can authenticate and recover accounts.
- [ ] Admin can invite employees and assign roles.
- [ ] Invitation expiry and one-time acceptance work.
- [ ] Organization A cannot access Organization B's data.
- [ ] Employee can view all contacts in their own organization.
- [ ] Employee cannot edit a contact not assigned to them.
- [ ] Admin/Manager permissions match the approved matrix.
- [ ] Storage access is private and tenant-scoped.
- [ ] RLS tests cover allowed and denied operations.

### Capture and AI
- [ ] User can photograph/upload a business card on mobile.
- [ ] File validation and private storage work.
- [ ] User can enter and preserve original meeting notes.
- [ ] AI extracts supported contact details.
- [ ] AI organizes meeting notes and buyer requirements.
- [ ] Unknown fields remain unknown; no invented data.
- [ ] Evidence/uncertainty is displayed where supported.
- [ ] User can edit and approve/reject proposals.
- [ ] Duplicate contacts are identified for review, not auto-merged.
- [ ] AI failure does not lose original notes or images.
- [ ] Retry does not create duplicate approved records.

### CRM and relationship management
- [ ] Contacts are searchable and filterable.
- [ ] Client profile contains relevant company and relationship information.
- [ ] One contact can have multiple meetings/interactions.
- [ ] One company can have multiple contacts.
- [ ] Buyer requirements are linked to their source interaction.
- [ ] Activity timeline is chronological and traceable.

### Follow-ups and sales
- [ ] AI generates editable email drafts from approved information.
- [ ] Employee can save, copy, and open draft in email client.
- [ ] Employee can manually mark an email sent and record a reply.
- [ ] Product does not claim delivery/open/reply without verified integration.
- [ ] Tasks support owner, due date, priority, and status.
- [ ] Overdue logic is timezone-aware and correct.
- [ ] Pipeline supports all seven stages.
- [ ] Deal stage updates are manual and logged.
- [ ] Manager can view team progress.

### Product quality and release
- [ ] Public marketing pages work at required viewport sizes.
- [ ] App works on desktop, tablet, and mobile.
- [ ] Loading, empty, error, unauthorized, and offline states exist.
- [ ] Keyboard navigation and accessible field errors work.
- [ ] Tests, lint, typecheck, database tests, and production build pass.
- [ ] Test deployment works with isolated test data.
- [ ] Deployment and rollback instructions exist.

## 25. Completion report format

At the end of every phase, Antigravity must report:

```text
PHASE: [number and name]
STATUS: PASS / FAIL / BLOCKED

1. Summary
2. Files created
3. Files modified
4. Database migrations and schema changes
5. Environment variables added/changed
6. Commands executed
7. Tests executed and exact result
8. Manual verification performed
9. Security/permission implications
10. Known bugs and limitations
11. Decisions required from product owner
12. Next phase recommendation

Do not say PASS if a critical test did not run or failed. Mark it BLOCKED or FAIL and explain why.
```

## 26. Decisions still pending

The following decisions must be resolved before the relevant public-facing or production phase:

| Decision | Status | Guidance |
|---|---|---|
| Final product/brand name | Pending | Use working title AI Export CRM internally |
| Final logo/app icon | Pending | Do not fabricate final brand assets |
| Final palette | Pending | Compare the three latest options; obtain explicit approval |
| Light vs dark default | Pending | Recommend light-first for business data; support both themes |
| Public marketing CTA | Pending | Decide “Request a demo”, “Get started”, or both |
| Pricing and plan limits | Pending | Do not invent; use contact-for-pricing until approved |
| Contact form recipient | Pending | Configure only when real address is supplied |
| Privacy policy and terms text | Pending | Owner/legal review required before public launch |
| Email provider for invitation/contact notifications | Pending | Configure only if required; do not invent SMTP/provider credentials |
| Default user timezone | Pending | Prefer user profile timezone; define organization fallback |
| Final role rules beyond contacts | Partly specified | Document and approve exact interaction/company/task/deal policy |
| AI model ID | Pending/configurable | Do not hard-code an obsolete or unavailable model |
| Error monitoring provider | Pending | Optional for early dev; decide before pilot |
| Billing provider | Out of MVP | Revisit only after pricing and commercial rules are approved |
| Arabic release date | Future | Localization-ready architecture only in MVP |

## 27. Future roadmap (not MVP)

Potential later features, subject to product validation:
- Gmail and Outlook synchronization with explicit authorization.
- Buyer discovery and verified contact sourcing.
- Contact enrichment with source provenance.
- Outreach campaign management with consent/compliance controls.
- Quotation generation and document templates.
- Sample shipment and logistics tracking.
- Advanced forecasting and export analytics.
- Arabic UI and full RTL release.
- Mobile native app or PWA enhancements.
- Subscription plans, usage billing, and payments.
- Data import/export from spreadsheets and other CRMs.

Do not begin these until MVP users validate the current relationship-management workflow.

---

# PART VIII — OFFICIAL TECHNICAL REFERENCES

The agent must re-check these references at implementation time because package APIs and provider recommendations can change.

1. Next.js App Router: https://nextjs.org/docs/app
2. Next.js Server and Client Components: https://nextjs.org/docs/app/getting-started/server-and-client-components
3. Next.js Route Handlers: https://nextjs.org/docs/app/getting-started/route-handlers
4. Supabase SSR authentication: https://supabase.com/docs/guides/auth/server-side
5. Supabase Next.js SSR client setup: https://supabase.com/docs/guides/auth/server-side/creating-a-client?framework=nextjs
6. Supabase Next.js Auth quickstart: https://supabase.com/docs/guides/auth/quickstarts/nextjs
7. Supabase Row Level Security: https://supabase.com/docs/guides/database/postgres/row-level-security
8. Supabase Storage access control: https://supabase.com/docs/guides/storage/security/access-control
9. OpenAI API overview and Responses API: https://platform.openai.com/docs/overview
10. OpenAI Structured Outputs: https://platform.openai.com/docs/guides/structured-outputs
11. Google Antigravity model selection: https://antigravity.google/docs/models

**Current verification note (2026-11-29):** Official Antigravity model documentation currently lists Gemini 3.8 Flash as leaving on November 30, 2026. Select it only while available; otherwise choose a currently supported model. The CRM runtime's OpenAI model must be a separate server-side configuration and has no dependency on the Antigravity coding model.

---

# FINAL INSTRUCTION TO THE IMPLEMENTATION AGENT

Build this product as a real commercial SaaS application, not as a visual demo. Follow the approved design, architecture, database, security, AI, and acceptance requirements in this document. Implement one phase at a time. Keep all unresolved decisions explicit. Never fabricate business data, AI certainty, legal claims, pricing, customer stories, or test results. Preserve user evidence. Enforce permissions at every boundary. Test both allowed and denied access. After every phase, deliver the completion report and stop for approval.

**The first action is PROMPT 0. Do not start feature coding until the product owner approves the architecture and design blueprint.**
