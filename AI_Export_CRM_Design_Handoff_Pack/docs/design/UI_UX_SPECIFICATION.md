# AI Export CRM — Complete UI/UX Design Handoff

**Audience:** Google Antigravity / Gemini coding agent, product designer, frontend developer, QA reviewer  
**Purpose:** Definitive page-by-page visual and interaction specification for the AI Export CRM website and application.  
**Design system:** Global Trade Desk  
**Status:** Design direction approved as the recommended direction; visual values are initial tokens that must be checked for contrast during implementation.

---

## 0. How to use this document

Treat this as the screen-level design authority. Read it together with:

1. `docs/product/PRODUCT_SPEC.md` — original product needs and MVP boundaries.
2. `docs/product/AI_EXPORT_CRM_MASTER_PLAN.md` — architecture, database, role model, AI contracts, testing and implementation phases.
3. `docs/design/DESIGN_TOKENS.json` — semantic colors, type, spacing, radii, breakpoints and component defaults.
4. `docs/design/ROUTE_SCREEN_INVENTORY.csv` — exhaustive route inventory.
5. `docs/design/USER_FLOWS.md` — key user journeys.
6. `docs/design/DESIGN_ACCEPTANCE_CHECKLIST.md` — visual and interaction review criteria.

**Design-first rule:** Before connecting real data, the agent must produce all routes, page layouts, responsive variants, component states and navigable UI prototypes using clearly labelled fixtures. Fixtures must never be mistaken for production data. After the user approves the screen designs, functionality can be wired to real services phase by phase.

### Evidence labels used below

- **[SPEC]** Directly required by the supplied AI Export CRM product specification.
- **[DECISION]** Explicitly confirmed by the user during planning.
- **[DESIGN]** A recommended design or usability decision, not a business requirement. Keep it editable.
- **[OPEN]** Requires business confirmation; do not invent a final policy, price, legal claim or metric.

The evidence is mapped to the original source sections in `EVIDENCE_AND_TRACEABILITY.md`.

---

# 1. Product design principles

1. **Fast field workflow:** a sales/export employee should be able to capture a card, add meeting notes and review AI output with minimal friction. The supplied specification targets approximately one minute when information and network are available. [SPEC]
2. **Clarity before decoration:** business information, next actions and ownership must be easier to scan than visual effects. [DESIGN]
3. **AI is an assistant, not an authority:** visibly distinguish extracted facts, employee-entered facts, AI summaries and suggested next steps. Users must review/approve before records are committed. [SPEC]
4. **Trust and tenant privacy:** the UI must never imply that another organization's records are visible. All app data is scoped to the signed-in user's organization. [SPEC]
5. **Permission honesty:** employees may view all contacts in their own organization but can edit only contacts assigned to them. Managers/admins may manage all organization contacts. [DECISION]
6. **Responsive by purpose:** desktop supports analysis and management; mobile prioritizes capture, lookup, follow-ups and quick updates. [DESIGN]
7. **No invented evidence:** do not fabricate customer logos, reviews, testimonials, KPI claims, prices, plan quotas, CRM data, AI confidence values or sales metrics. [SPEC]/[OPEN]
8. **English first, localization-ready:** design English at launch, but use translation keys, CSS logical properties, flexible text containers and an RTL-capable layout architecture. Do not expose an unfinished Arabic language selector. [DECISION]
9. **Accessible interaction:** keyboard access, focus visibility, readable contrast, semantic forms, labels, error announcements and reduced motion are required. [DESIGN]
10. **Progressive disclosure:** show essential information first, reveal advanced filters and secondary actions when needed. [DESIGN]

---

# 2. Visual identity — Global Trade Desk

## 2.1 Brand impression

The product should feel like a premium international B2B workspace: composed, precise, calm, dependable and modern. It is not a crypto dashboard, gaming UI, cyberpunk interface or generic glowing AI template.

### Color palette

Use semantic tokens from `DESIGN_TOKENS.json`, not one-off hex values in components.

| Role | Initial token | Visual intent |
|---|---|---|
| App canvas | Warm ivory `#F5F3ED` | Soft neutral working surface |
| Primary surface | White `#FFFFFF` | Cards, forms, dialogs |
| Muted surface | Pale grey-green `#ECEFEF` | Secondary areas and table headers |
| Primary text | Deep navy `#142A43` / `#172B3D` | Confidence and legibility |
| Primary action | Teal `#168C85` | Main CTA, selected state, AI accent |
| Primary hover | Dark teal `#0F716C` | Hover/pressed state |
| Caution | Muted amber `#D49A4B` | Due soon, attention, pending |
| Success | Green `#25846B` | Completed/successful outcomes |
| Danger | Muted red `#C64D4D` | Destructive/error state |
| Border | `#E1E5E7` | Quiet separation |

Do not use amber as a generic decorative highlight or success green as a decorative badge. Use status color only with a text label/icon; never communicate status by color alone. Verify WCAG contrast for each text/background pairing before implementation. If a token fails, adjust it while preserving the same visual role and update the token file.

## 2.2 Typography

- Choose one neutral UI sans-serif with broad Latin coverage and Arabic coverage available for future localization. A practical default is Inter for English; verify an Arabic font such as Noto Sans Arabic or IBM Plex Sans Arabic before enabling Arabic.
- Marketing headings may be larger and more editorial, but should use the same font family or a restrained compatible display family.
- Product data uses stable sizes and tabular numerals for counts, dates and entered commercial values.
- Avoid very thin weights, condensed typography, uppercase paragraph copy and tiny secondary text.
- Use consistent heading hierarchy: marketing H1 48–64px desktop / 36–42px mobile; app page title 28–32px desktop / 24–28px mobile; body 14–16px; helper text 12–13px (never below 12px for essential content).

## 2.3 Shape, depth and motion

- Cards: 12–16px radius, subtle neutral border, minimal shadow.
- Buttons/inputs: 8–10px radius.
- Large marketing panels: 18–24px radius.
- Avoid excessive glassmorphism, blur, luminous outlines, huge gradients and stacked cards inside cards.
- Use light, purposeful transitions (150–220ms). Avoid continuous animation and respect `prefers-reduced-motion`.
- Use Lucide icons consistently; do not mix icon families.

## 2.4 Layout grid and responsiveness

- Marketing content max width: 1200–1280px, centered.
- App desktop: fixed/collapsible left sidebar about 248px, 64–72px top bar, fluid main canvas.
- Tablet: collapsible sidebar or drawer, preserve comfortable table reading.
- Mobile: 16px side padding; single-column forms; table-to-card/list transformations; persistent quick capture entry point.
- Suggested breakpoints: 640px, 768px, 1024px, 1280px. Follow Tailwind's configured breakpoints unless repository conventions differ.
- Use CSS logical properties (`margin-inline`, `padding-inline`, `inset-inline-start`) rather than left/right assumptions to prepare RTL.

---

# 3. Global application structure

## 3.1 Public marketing shell

**Header (desktop):** wordmark/logo at left; navigation links Features, Pricing, Contact; Login as secondary action; “Request a demo” or “Get started” as primary CTA. The final CTA wording is content-configurable.

**Mobile header:** logo and menu button. The menu opens an accessible drawer with the same links and CTA. Keep a clear path to Login.

**Footer:** brand summary, product links, company/contact link, Privacy, Terms, copyright. Only show social links or physical office details when supplied and verified.

## 3.2 Authentication shell

- Split layout on wide screens: compact brand/value panel plus form panel.
- On mobile: simple single-column form with small brand mark and back-to-site link.
- Avoid decorative imagery that competes with login fields.
- All auth pages include clear loading, validation, error and success states.

## 3.3 CRM application shell

### Desktop sidebar navigation

1. Overview — Dashboard
2. Capture Lead — visually prominent primary navigation/action
3. Relationships — Contacts, Companies, Interactions
4. Work Queue — Follow-ups, Tasks, Email Drafts
5. Sales — Pipeline, Deals
6. Workspace — Team, Notifications, Settings

Use collapsible groups or a compact hierarchy. Do not render a long wall of links. Current route has a distinct active style with icon and text. The sidebar footer contains organization name/workspace context and current user/profile menu.

### Top bar

- Breadcrumb/page title context.
- Global search field/button.
- Notification control with unread count only when real unread items exist.
- Theme/profile menu.
- Optional help link only when a real destination exists.

### Mobile shell

- Top row: logo/organization context and profile/notifications.
- Bottom navigation: Dashboard, Contacts, Capture (center/emphasized), Follow-ups, More.
- “More” opens a menu/drawer with Companies, Interactions, Pipeline, Deals, Team, Settings.
- Keep capture action accessible without scrolling.
- Avoid rendering the full desktop sidebar on narrow screens.

### Page header pattern

Each CRM page generally starts with: breadcrumb (where helpful), title, one-line description, and a right-aligned primary action. Secondary actions appear in a menu or toolbar. The mobile layout stacks title and primary action cleanly.

---

# 4. Public marketing page designs

## 4.1 Home — `/`

**Purpose:** Tell the buyer what the platform does, for whom, and why it matters; move a qualified visitor to Features, Contact, or Login. [SPEC]

### Desktop wireframe

```text
┌──────────────────────────────────────────────────────────────────────┐
│ BRAND        Features   Pricing   Contact          Login  [CTA]      │
├──────────────────────────────────────────────────────────────────────┤
│                                                                      │
│  EYEBROW: AI-ASSISTED EXPORT RELATIONSHIP MANAGEMENT                  │
│  Turn every buyer conversation into a clear next step.   ┌────────┐ │
│  Short supporting copy explaining capture, meeting notes, │ PRODUCT│ │
│  requirements, follow-up and pipeline in one workspace.   │ SCREEN │ │
│  [Explore features] [Talk to our team]                     │ PREVIEW│ │
│                                                           └────────┘ │
├──────────────────────────────────────────────────────────────────────┤
│ Problem: cards / notebooks / scattered spreadsheets / missed followup│
├──────────────────────────────────────────────────────────────────────┤
│      1 Capture                 2 Review with AI        3 Follow up     │
├──────────────────────────────────────────────────────────────────────┤
│ Feature cards: Capture / Meeting intelligence / Relationship history │
│                Follow-ups / Pipeline                                 │
├──────────────────────────────────────────────────────────────────────┤
│ Product showcase: Capture review | Client profile | Pipeline preview │
├──────────────────────────────────────────────────────────────────────┤
│ Who it helps: Export specialist | Sales manager | Administrator       │
├──────────────────────────────────────────────────────────────────────┤
│ Privacy & control: review before save; organization workspaces        │
├──────────────────────────────────────────────────────────────────────┤
│ FAQ                                                                  │
├──────────────────────────────────────────────────────────────────────┤
│ Final CTA                                                            │
├──────────────────────────────────────────────────────────────────────┤
│ Footer: product / company / legal                                    │
└──────────────────────────────────────────────────────────────────────┘
```

### Visual instructions

- Warm ivory page background; hero uses clear text column and a realistic product UI mockup (not generic AI stock imagery).
- Use deep navy H1 with one short teal emphasis only if it improves hierarchy.
- Product mockup should show actual planned UI components: contact card, meeting summary, requirement list and next action—not invented customer data presented as a real customer.
- Workflow is a simple numbered 3-step horizontal sequence on desktop and vertical stack on mobile.
- Use consistent iconography and spacious sections. Limit feature card count visible at once.

### Content guardrails

- The proposed headline “Turn every buyer conversation into a clear next step” is draft copy, not immutable brand language.
- No fabricated savings stats, customer count, market share, logos, testimonials, awards, case studies or trust badges.
- Security section may describe implemented architecture only after it exists; before then label as product principles/commitments rather than certified controls.

### Actions

- Primary CTA: route to Contact or Register according to the final acquisition decision. [OPEN]
- Secondary CTA: navigate to Features.
- Header Login: `/login`.

### Responsive

Hero stacks copy then product visual; reduce headline size; use one CTA row or stacked buttons; feature cards become single-column or horizontal scroll with keyboard support; no clipped mockup.

### States

Mostly static content. Handle missing product visuals gracefully with a CSS mock interface. No network-dependent customer-data widgets on the public home page.

## 4.2 Features — `/features`

**Purpose:** Explain each capability in terms of workflow and business outcome. [SPEC]

### Page layout

1. Header and concise title: “A clearer workflow from first meeting to follow-up” (draft).
2. Intro that identifies exporters, manufacturers, distributors and B2B sales teams.
3. Feature groups in this order:
   - Business-card capture.
   - AI contact extraction.
   - Meeting-note organization.
   - Buyer requirement tracking.
   - Client relationship timeline.
   - AI follow-up email drafts.
   - Tasks and reminders.
   - Sales pipeline and team visibility.
4. “How it works” condensed flow.
5. Human-review/permission section.
6. FAQ and CTA.

### Feature block design

Use alternating text + application screenshot panels on desktop; stack on mobile. Each block contains: small icon/eyebrow, feature title, 2–3 sentence description, 2–4 benefit bullets, realistic UI evidence. Label features as “MVP” or “Planned” only where that label is accurate and current. Never label an out-of-scope feature as currently available.

### Actions and states

CTA to Contact; optional Login. All links work. If a product screenshot is illustrative, mark it as a preview/demo interface where appropriate.

## 4.3 Pricing — `/pricing`

**Purpose:** Help prospects understand how to engage commercially without inventing a pricing model. [OPEN]

### Page layout

- Header and title.
- Brief transparent statement that pricing is discussed with the sales team until plans are confirmed.
- Optional plan-card framework with editable labels such as Starter, Growth, Enterprise, but do not display fake currency amounts, quotas, seats or feature limits.
- Each card uses “Contact sales” / “Discuss your needs” CTA.
- Optional plan-comparison component hidden until actual plan inclusions and limits are approved.
- FAQ: onboarding, team access, organization data boundaries, AI human approval, integrations (clearly say Gmail/Outlook sync is not in MVP).
- Final Contact CTA.

### Design

Three cards maximum on desktop, vertically stacked on mobile. Highlighting an “Enterprise” or “Recommended” plan is forbidden until a real business decision supports it. Use content config as the single source for plan copy.

### Explicit exclusions

No checkout, payment integration, fake discounts, “most popular” badge, trial duration or guarantee until approved. [SPEC]/[OPEN]

## 4.4 Contact — `/contact`

**Purpose:** Capture a sales inquiry separately from authenticated CRM tenant records. [SPEC]

### Desktop layout

Two columns: left side contains concise invitation, contact context and optional verified business contact information; right side contains a form card. On mobile, stack intro then form.

### Form fields

- Name (required).
- Business email (required).
- Company (required).
- Role (optional).
- Company size (optional, choices configured only when defined).
- Subject/reason (required; controlled options may include Product demo, Pricing, General question, Other).
- Message (required).
- Privacy acknowledgement (required if policy requires consent; exact wording reviewed by owner/legal).

### Interaction states

- Idle with labels and helpful examples.
- Inline validation after blur/submit, not on every keystroke.
- Submit loading state; prevent duplicate submit.
- Success confirmation only after server acknowledges persistence.
- Failure state preserves entered values and allows retry.
- Anti-spam/rate-limit response shown politely.

### Guardrails

No hard-coded response SLA, office address, phone number or email unless supplied by the business owner. Public submissions are not inserted into an organization’s contacts table.

## 4.5 Login — `/login`

**Purpose:** Authenticate an existing user and return them to the intended workspace route. [SPEC]

### Layout

Auth shell: centered form card on desktop/mobile, optional brand panel at wide viewport. Logo/wordmark above welcome title.

### Form

- Email.
- Password with show/hide control.
- Remember session only if session policy supports it; otherwise omit.
- Primary Sign in button.
- Forgot password link.
- Link to public site.
- Registration link only if self-service registration is enabled.

### States

- Idle, field validation, submitting, invalid credentials, rate-limited, server/network failure, expired session.
- Error text must not reveal whether an email exists.
- Preserve intended route safely; reject arbitrary external redirect URLs.

## 4.6 Register organization — `/register`

**Purpose:** Create an organization workspace and first administrator account. [SPEC]

### Layout

Short step-based registration, not a large enterprise onboarding form.

**Step 1 — Account:** name, business email, password, confirmation only if needed.  
**Step 2 — Organization:** legal/display name, country (only if required), website optional.  
**Step 3 — Confirm:** summary and terms/privacy acknowledgement.

If Supabase email verification is enabled, show a “Check your email” state and do not claim the workspace is ready until verification and server-side creation are complete.

### States

Duplicate/invalid email, weak password, organization creation failure, email confirmation pending, success/continue.

## 4.7 Forgot password — `/forgot-password`

Single email field and “Send reset link”. Use non-enumerating confirmation wording whether or not the address is registered. Show submitting, success, rate-limit and failure states. Provide back-to-login link.

## 4.8 Reset password — `/reset-password`

Accessible password and confirmation fields, strength guidance, submit state, invalid/expired recovery session state, successful completion state. Never render a functional reset form before validating recovery context.

## 4.9 Invitation acceptance — `/invite/[token]`

States: loading/validating, invitation details confirmed, sign in to accept, create account if permitted, accepted, expired, revoked, already used, invalid token. Show inviting organization and role only after token validation. Avoid exposing invitation details from an invalid token.

## 4.10 Privacy and Terms — `/privacy`, `/terms`

Use calm readable long-form document layout, table of contents for longer policies, clear updated-on date only when supplied. These are legal-content placeholders until reviewed. Do not claim GDPR compliance, certification or legal approval automatically.

## 4.11 Public system pages

- `/not-found` or framework 404: calm message, home link, optional sign-in link.
- Error boundary: short explanation, retry where safe, report reference ID if available.

---

# 5. CRM page designs

## 5.1 Shared CRM design language

CRM pages use the ivory canvas and white working surfaces. Avoid using full-width gradient banners as page headers. Tables and forms should have a clear hierarchy. Put the next useful action in the page header, with secondary actions in menus.

### Reusable components to design once

- App sidebar and mobile bottom nav.
- Top bar, breadcrumb and page title block.
- Organization switcher only if multi-organization membership is actually supported.
- Global search overlay.
- Notification popover and page.
- Avatar/user menu.
- KPI/stat card.
- Data table with toolbar, filters, sort, pagination and responsive card mode.
- Search field, filter dropdown, filter chips and clear-all.
- Status badge with text/icon.
- Owner/assignee cell.
- Timeline item.
- Task row/card.
- Contact/company card.
- Deal/pipeline card.
- AI insight panel (visually distinct from approved facts).
- Approval/review panel.
- File/image upload dropzone and camera capture UI.
- Confirmation dialog.
- Empty/loading/error/no-results states.
- Toast/inline feedback.

## 5.2 Dashboard — `/app/dashboard`

**Purpose:** Help employees focus on their own next actions and let managers understand team progress. [SPEC]

### Shared header

“Good morning, [first name]” or neutral “Overview”; current date is localized using user preferences when known. Quick Capture button is prominent.

### Employee layout

1. Four compact KPI cards: Assigned contacts, New this period, Follow-ups due today, Overdue tasks. Only render metrics that are backed by real queries and whose meaning/date window is defined.
2. “Needs your attention” task/response list.
3. Recently captured contacts.
4. Active deals assigned to the employee.
5. Recent activity timeline.

### Manager layout

1. Team-wide KPIs: contacts/leads created, due/overdue follow-ups, active opportunities, pipeline progress (only with defined calculation).
2. Pipeline distribution visualization.
3. Team workload/activity table or chart.
4. Follow-ups requiring attention.
5. Recently added/updated relationships.

### Admin additions

A small workspace administration panel with team members/invitations and settings shortcuts. Admin does not need a separate dashboard clone.

### States

New workspace/empty data, loading skeletons, partial widget errors, no overdue items, no deals, permission-scoped results. A failed widget should not blank the entire dashboard.

### Visual notes

KPI cards are restrained; no oversized chart-first dashboard. Place action list above decorative analytics. On mobile use a two-column KPI grid only if legible; otherwise one/two cards per row and stacked content.

## 5.3 Quick Capture — `/app/capture/new`

**Most important mobile screen.** Design as a progressive four-stage flow with persistent draft saving. [SPEC]

### Overall layout

- Desktop: narrow centered wizard (max width around 900px) with stepper across top and preview/support panel where useful.
- Mobile: full-width single column, step title and progress at top, sticky bottom primary action, large touch targets.
- Each stage has Back and Continue/Analyze/Save actions; guard against accidental loss.
- Show “Draft saved” only when save is confirmed; otherwise “Saving…” or “Not saved”.

### Step 1 — Business card

- Page title: “Capture a new lead”.
- Camera button on supported devices; upload image alternative.
- Image preview with Retake, Replace and Remove.
- Format/size errors beside upload field.
- Optional source metadata: exhibition/event name, meeting date, location.
- Do not require event metadata to proceed.

### Step 2 — Meeting notes

- Large textarea labeled “What did you discuss?”
- Helper example in placeholder, but do not prepopulate user data.
- Optional product/meeting context field.
- Preserve original text exactly; edits before analysis are user edits, original submission timestamp remains traceable where required.
- Save draft before AI processing.

### Step 3 — AI organize

- Explicit “Organize with AI” action.
- Processing state includes concise status and a cancel/leave-safe behavior if supported.
- Do not display fake progress percentages. Use indeterminate progress or clear stages if the backend actually exposes them.
- Timeout/failure panel with retry and return-to-draft. Preserve image and text.
- AI request ID/reference may be shown in expandable technical details, not as the primary user message.

### Step 4 — Review & approve

Two-pane desktop / stacked mobile review:

**Contact information:** name, company, job title, email, phone, website, country.  
**Buyer requirements:** product, packaging/specification, quantity, unit, frequency, target price only if present in source, private-label requirement, commercial requests.  
**Meeting summary:** concise summary grounded in the original notes.  
**Suggested next steps:** separate card explicitly marked “AI suggestions”.  
**Missing information:** fields explicitly marked Unknown/not supplied rather than guessed.  
**Evidence/confidence:** show source snippet and extraction confidence only if the AI contract provides them. Do not invent confidence scores.  
**Duplicate candidates:** compare existing record and candidate; actions: Open existing / Link interaction / Continue with new record. Never auto-merge.

All fields editable. Use field-level uncertainty indication, not a giant warning banner. Distinguish `employee provided`, `extracted from card`, `derived from notes`, `AI suggested` as source labels when source provenance is available.

### Save behavior

- Explicit “Approve & save” action.
- If duplicate candidate selected, offer the correct linking flow and avoid duplicate contact creation.
- Success screen links to saved contact and offers “Create follow-up task” or “Generate email draft” as next actions.
- If save fails, keep the review state and edits intact.

## 5.4 Contacts list — `/app/contacts`

**Purpose:** One organization-level contact directory with clear ownership and permission cues. [SPEC] [DECISION]

### Header

Title “Contacts”, description “People your team has met or is working with”; button “Capture lead”; secondary “Add contact” only if manual creation is supported.

### Toolbar

- Search: name, company, email, phone, country.
- Filters: owner, country, lead source, status, created date; tags only if tags are implemented.
- Sort: recently updated, recently created, name; other sorts only if useful.
- Filter chips with Clear all.

### Desktop table columns

Contact, Company, Country, Sales status, Owner, Last interaction, Updated, row action menu. Avoid too many columns; hide secondary columns at smaller widths.

### Mobile list item

Name/title; company/country; status and owner; last interaction; tap to open. Use overflow menu for permitted actions.

### Permission behavior

- Employees see all contacts belonging to their organization. [DECISION]
- Employee can edit only if assigned to them; otherwise show view-only access and a clear owner indicator.
- Never show a disabled “Edit” button without explaining why. Better: hide edit action and show an “Ask manager to assign” affordance only if that workflow is implemented.
- Manager/admin see edit and reassign actions.

### States

Loading, no contacts (CTA Capture lead), no results (clear filters), fetch error/retry, access denied, pagination empty edge. Table must not flash data from another tenant during workspace changes.

## 5.5 Contact profile — `/app/contacts/[contactId]`

### Header

Avatar/initials, contact name, job title, company, country; owner chip; status; action menu. Primary button “Add interaction” or “Add follow-up” according to context. Edit visible only to allowed roles.

### Desktop layout

Two columns: main content around 2/3 width; right context panel around 1/3. On mobile, collapse context into summary cards and use accessible tabs/accordions.

### Sections/tabs

1. **Overview:** contact fields, company link, lead source, products of interest, owner, created/updated metadata.
2. **Requirements:** product, packaging/specification, quantity, unit, frequency, target price (if explicitly entered), private label, commercial requests, unknowns.
3. **Timeline:** chronological interactions, tasks, email status events, deal-stage changes, notes and activity. Each item shows author/date/source.
4. **Tasks:** open and completed tasks linked to this contact.
5. **Email drafts:** draft list and manually tracked sent/reply events.
6. **Deals:** opportunities linked to the contact.
7. **Files:** business-card images and documents, private and permission checked.

### Critical visual distinction

Original employee note appears in a “Original meeting notes” block. AI summary appears separately as “AI-organized summary”. Never silently replace original notes with generated prose.

### Permissions

If employee is not assigned, page is read-only. Display owner and explain the permission state. Manager/admin can edit/reassign. Do not permit edits through child tabs that bypass the contact's read-only status.

### States

Loading skeleton; missing/deleted record; unauthorized; contact has no interactions; no files; no tasks; partial linked-data error.

## 5.6 External companies list — `/app/companies`

- Header “Companies”; short explanation of organizations linked to contacts.
- Search company name, country, website.
- Filters by country/category/last activity only where data exists.
- Desktop columns: Company, Country, Website, Contacts, Last interaction, Owner/team context.
- Mobile cards with company name, country, contact count and recent activity.
- “Add company” only if the manual creation workflow is part of the implemented phase.
- Empty state explains that companies appear when a contact is linked or company is created.

## 5.7 External company detail — `/app/companies/[companyId]`

Header: company name, country, website and permitted actions. Sections: company overview; linked contacts; interactions; deals; notes/files. Use counts from real linked records only. Contact assignment and visibility must be clear. Avoid automatic merge or enrichment suggestions.

## 5.8 Interactions list — `/app/interactions`

- Page header “Interactions”.
- Filters: date range, owner, contact/company, event/source, interaction type.
- Desktop table: Date, Contact, Company, Type/source, Owner, Short summary, next follow-up.
- Mobile timeline cards.
- Action “Record interaction” opens a form that preserves original note text.
- Empty state points to Capture Lead or Add Interaction.

## 5.9 Interaction detail — `/app/interactions/[interactionId]`

Header: interaction date, contact/company, owner, source/event. Main body: original notes, AI summary (if available), requirements extracted, files/business card, linked follow-up/deal and activity metadata. Use side panel for participants/source details on desktop; stack on mobile. Preserve the distinction between original notes and AI-generated content. Access inherits organization and related-record rules.

## 5.10 Follow-ups — `/app/follow-ups`

### Page structure

Header with “Follow-ups”; filter tabs Today, Upcoming, Overdue, Waiting for response, Drafts needing review. Tabs represent different record queries, not fake counts.

### Follow-up list item

Task/due marker, title, contact/company, assigned owner, due date, priority, status, and quick complete/open actions. Draft rows should be visually distinct from tasks.

### Visual hierarchy

Overdue items may use a restrained red/amber accent and plain-language label. Today list should prioritize chronological due date. Use date/time zone consistently.

### Empty states

- Today: “You're clear for today” plus upcoming item preview if available.
- Overdue: “No overdue follow-ups.”
- Waiting: no manually recorded waiting-for-response items.
- Drafts: no email drafts awaiting review.

Do not claim a client is waiting for a reply unless a user manually recorded that status or an authorized future integration confirms it.

## 5.11 Tasks list — `/app/tasks`

- Toolbar: search/title; status; priority; due range; assignee; contact/deal.
- Views: List (default) and optionally Calendar only if calendar interaction is fully implemented.
- Table columns: Task, Related contact/deal, Assignee, Due, Priority, Status.
- Create task button opens dialog/dedicated form.
- Employee sees tasks assigned to them by default; any organization-wide task visibility must follow the permission model.
- Overdue status computed from due date and documented timezone rule, not stored as a stale label.

## 5.12 Task detail — `/app/tasks/[taskId]`

Display title, status, description, contact/deal relationship, assignee, creator, due date, priority and history. Actions: edit, mark complete/reopen, reassign only if permitted. On mobile, place completion action near top. Confirm destructive delete/cancel if supported. Show timeline events when due date/assignee/status changes.

## 5.13 Email drafts list — `/app/email-drafts`

- Header “Email drafts”.
- Filters: draft/reviewed/sent manually/reply recorded (use exact statuses supported by schema), owner, contact, date.
- Table: subject, contact/company, status, owner, updated date.
- Empty state CTA “Create a draft from a contact”.
- Never show Delivered/Open when there is no verified integration data.

## 5.14 Email draft detail — `/app/email-drafts/[draftId]`

### Layout

Two-column desktop: editor/main panel and context sidebar. Mobile: editor first, context in collapsible section.

### Editor fields

To (contact email, editable if policy permits), subject, body rich/plain text as supported. Display factual source context (approved contact/meeting details) beside editor. AI action “Generate” / “Regenerate” is separate from Save and Copy.

### Required controls

Edit, save, regenerate, copy, open in default email client via safe `mailto:` when valid, manually mark as sent, manually record response. Never send mail automatically. Do not claim delivered/opened/replied unless manually logged or verified by future integration.

### AI guardrail UI

Small note: “Review details before sending. AI drafts are suggestions.” If the user changes facts in the source record, do not silently rewrite existing draft; offer refresh/regenerate.

## 5.15 Sales pipeline — `/app/pipeline`

### Desktop

Kanban columns in the exact initial order:
1. New Contact
2. Qualified
3. Quotation Requested
4. Quotation Sent
5. Negotiation
6. Won
7. Lost

Horizontal scrolling board with sticky stage headers, per-stage record count, and cards. For accessibility, provide keyboard-operable stage-change controls and a list/table alternative; do not rely on drag-and-drop alone.

### Deal card

Opportunity title, company/contact, owner, next task/due date, and amount only if user-entered. Use a small stage-color indicator with text. Do not show fabricated forecast values.

### Mobile

Default to list/table with a stage filter or horizontally scrollable lanes with clear touch behavior. A dense seven-column kanban is not acceptable on phone.

### Actions

Manual stage update only. Confirm Won/Lost transition; optional reason if supported. Record history. AI never changes stages automatically.

## 5.16 Deal detail — `/app/deals/[dealId]`

Header with deal title, company/contact, stage and owner; actions Edit / Change stage as permitted. Sections: overview, linked contacts, buyer requirements, value/currency (only if entered), expected close date (if entered), tasks, interactions, email drafts, attachments and stage history. Show a visible history record for each stage change. On mobile stack the summary, action and tabs.

## 5.17 Team — `/app/team`

### Admin view

- Header “Team” + Invite member CTA.
- Member table/cards: name, email, role, status, joined date, activity/assigned workload only when defined.
- Invite flow dialog: email, role (employee/manager; admin elevation may require stronger confirmation), optional message if supported.
- Actions: change role, revoke pending invite, suspend/remove membership with confirmation and audit event.

### Manager view

Team/workload view, but no role administration unless explicitly granted. Do not render disabled admin controls as decoration.

### Employee view

Basic permitted team directory only; hide management actions.

### States

No members besides self; pending invitations; expired/revoked invite; invitation send failure; permission denied.

## 5.18 Notifications — `/app/notifications`

List assignment changes, tasks due/overdue, invitations and relevant CRM changes. Each item: icon, concise text, timestamp, read/unread state, link to the relevant record if user is allowed to access it. Mark read/unread and mark all read only if implemented. No noisy alert for every field edit. Empty state: “You're all caught up.”

## 5.19 Global search — command palette/overlay

- Trigger from top bar; keyboard shortcut displayed only if implemented.
- Search across permitted contacts, companies, interactions, tasks and deals.
- Group results by type with icon, primary label, secondary detail and owner/date context.
- Debounce requests; show loading, no results, error and recent-search state if history is actually stored.
- Keyboard up/down, Enter, Escape and focus trap.
- Never leak unauthorized record titles/snippets. RLS and server authorization still apply.

## 5.20 Settings — `/app/settings`

Use a settings layout with left sub-navigation on desktop and select/stacked sections on mobile.

### Organization profile

Organization name, website, business profile/contact details and any approved company fields. Admin-only editing.

### Members & roles

Link to Team. Do not duplicate role controls in separate places.

### Personal profile

Name, profile image/avatar, email display; email change handled by verified auth process.

### Preferences

Timezone, date format, language preference when translations are available, light/dark theme. Default theme: light. Do not show Arabic as selectable until full translation coverage is ready.

### Security

Session and password controls supported by Supabase Auth; do not display fake security scores or unimplemented two-factor controls.

### Data & privacy

Data export/deletion request entry points and privacy/retention options only to the extent implemented. Clear pending state, confirmation and processing result. Do not imply deletion happened before backend confirmation.

## 5.21 Error, permission and empty states

Create consistent patterns for:

- 401/session expired: preserve safe return path, prompt sign in.
- 403/permission denied: explain access limitation; show record owner/request-assignment route if available.
- 404/missing record: no data details disclosed to unauthorized user.
- 500/unexpected failure: retry safe operations, reference ID if available.
- Offline/network failure: preserve local draft when possible; do not show success.
- Empty workspace: guided first actions (Invite team, Capture first lead).
- Empty list: relevant next action.
- No filter matches: clear filters action.
- Loading: skeleton matching final layout.
- Partial dashboard/API error: retain healthy widgets and isolate failing section.

---

# 6. Shared component specifications

| Component | Required design variants | Key behaviors |
|---|---|---|
| Button | Primary, secondary, tertiary/ghost, destructive, loading, disabled | Consistent height; clear focus; no fake click success |
| Text input | Default, focused, error, disabled, read-only | Persistent label, helper/error text |
| Select/combobox | Default, selected, searchable where needed, error | Keyboard and screen-reader support |
| Data table | Default, loading, empty, error, sorted, selected | Keyboard access; mobile transform |
| Status badge | Neutral, info, pending, success, warning, danger | Text label + optional icon; never color only |
| Dialog | Standard, confirmation, destructive | Focus trap, Escape, safe close behavior |
| Toast | Success, info, warning, error | Only after real operation response; concise |
| Timeline | Interaction, task, email event, deal change, note | Date, actor, source, relevant link |
| KPI card | Standard, loading, no-data, error | Label, value, trend only if calculation is supported |
| Upload dropzone | Idle, hover, uploading, preview, error | Keyboard file picker, remove/replace, validation |
| AI panel | Processing, suggestion, error, reviewed | AI label, provenance, no unsupported certainty |
| Approval panel | Needs review, approved, rejected/needs correction | Explicit human action and reviewer/date |
| Contact card | Standard, read-only, selected, compact | Owner and status visible |
| Pipeline card | Standard, drag/focus state, disabled move | Keyboard-operable stage move alternative |
| Empty state | First-use, no-results, no-items | Explain and provide one relevant CTA |

### Content density

Use medium density as the default. Managers may choose a compact table density only if the setting exists. Never reduce readability to fit more columns; hide/summarize less important fields instead.

---

# 7. Responsive behavior and device-specific rules

| Area | Desktop | Tablet | Mobile |
|---|---|---|---|
| Marketing nav | Inline header nav | Compact nav/drawer | Drawer |
| Marketing hero | Split copy/product preview | Narrow split/stack | Stack |
| CRM shell | Sidebar + topbar | Collapsible sidebar | Topbar + bottom nav |
| Tables | Full columns | Hide secondary columns | Card/list rows |
| Contact profile | Two-column details | One/two columns | Stacked summary and sections |
| Capture | Centered multi-step form | Single main column | Full-width step flow, sticky CTA |
| Pipeline | Kanban board | Horizontal board/list | Stage-filtered list |
| Settings | Side navigation + content | Compact side nav | Section selector/stack |
| Search | Overlay/dialog | Overlay | Full-screen sheet |

All actions remain usable at 320px viewport width. No horizontal page overflow (horizontal scrolling is permitted only inside intentionally scrollable elements such as pipeline lanes and data tables, with clear affordance).

---

# 8. Content and demo-data rules

1. Use realistic but explicitly fictional demo records only in a design sandbox, fixture file or visual prototype; label the environment “Demo data”.
2. Never insert demo contacts into a real customer's workspace by default.
3. Never invent prices, quotas, number of customers, conversion rates, saved hours, AI accuracy or product availability.
4. Never display fake testimonials, partner logos or certifications.
5. AI example output must leave unsupported fields blank/Unknown.
6. Do not display a confidence percentage unless the extraction service returns a calibrated value and the meaning is documented.
7. Distinguish original notes from AI summary.
8. Display sent/replied statuses only when manually recorded or verified by a future email integration.
9. Currency and date formats should follow explicit user/org preferences; don't assume a target price currency.
10. All public marketing claims must be approved by the product owner before launch.

---

# 9. UI implementation constraints for the coding agent

- Build reusable components from the design system; don't duplicate one-off page styles.
- Keep content in typed config/data files when it is editorial (feature lists, pricing plan labels, FAQ). Do not bury all public copy inside components.
- Use route groups for marketing/auth/workspace where it fits Next.js conventions.
- Server components by default; client components only where interactions require them.
- Use real semantic forms and validation; all primary/secondary buttons must have defined actions.
- No `href="#"`, empty click handlers, fake toasts or unimplemented controls disguised as functional UI.
- If a feature is not wired to a backend yet, label it clearly as a prototype/demo or render the action unavailable with an explanation.
- Use fixtures only in a separate demo/mock layer. Never mix fixtures with production queries.
- Keep user, organization and owner context visible enough to avoid editing the wrong company's data.
- All edit controls must derive visibility/availability from server-verified permissions; client-side hiding is only presentation, not authorization.
- Use CSS logical properties and localization keys; no hard-coded left/right layout assumptions.
- Build loading, empty, error, permission-denied and success states alongside each screen—not as a final cosmetic task.
- Every route in the inventory must either render the planned screen or deliberately redirect to a documented parent. No unimplemented route should be silently omitted.

---

# 10. Design review deliverables expected from Antigravity

Before large-scale backend implementation, the agent must show:

1. Route map/sitemap and role access.
2. Token file and typography/spacing choices.
3. Marketing home, Features, Pricing and Contact desktop/mobile designs.
4. Auth screens for login, register, forgot/reset and invite acceptance.
5. CRM shell at desktop/tablet/mobile.
6. Employee and manager dashboard variants.
7. Capture steps including failure, duplicate and approval states.
8. Contact list, contact detail, company detail and interaction detail.
9. Follow-up/tasks and email-draft screens.
10. Pipeline and deal detail.
11. Team, notifications, global search and settings.
12. System/error/empty/loading states.
13. Clickable flow through the primary user journey with fixture data clearly labeled.
14. Screenshot set at representative viewports, e.g. 1440px desktop, 1024px tablet, 390px mobile, with browser/device metadata.
15. Self-review against `DESIGN_ACCEPTANCE_CHECKLIST.md`.

**Stop point:** Do not move from the approved design prototype into the next implementation phase until the user reviews the above screens and gives explicit approval.
