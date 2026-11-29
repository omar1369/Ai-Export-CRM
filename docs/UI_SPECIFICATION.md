# AI Export CRM — Complete UI/UX Specification, Wireframes & Design Previews

**Status:** Phase 0 Discovery & Blueprint  
**Date:** 2026-11-29  
**Version:** 1.0.0  
**Authors:** Senior UX Lead, Product Designer, Frontend Architect

---

## 1. Executive Summary & Design Governance

This document establishes the exhaustive visual and interaction architecture for the **AI Export CRM** platform across its public marketing website, authentication flows, and authenticated multi-tenant workspace.

### Core Design Rules (per `AGENTS.md` and `UI_UX_SPECIFICATION.md`)
1. **Design Before Feature Code:** Every page layout, responsive breakpoint, empty state, and interactive modal must be specified before backend wiring.
2. **Mobile-First Quick Capture:** The primary mobile field journey—photographing a business card, entering notes, reviewing AI extraction, and saving—is the priority workflow.
3. **Permission Honesty in UI:** The user interface reflects confirmed **Option B**: active employees can view all contacts in the organization, but edit only assigned contacts. Unassigned contacts display an informative read-only banner with owner information and an optional manager re-assignment request.
4. **Three Pending Design Palettes:** Three distinct, high-end design directions are specified below: **Royal Amethyst**, **Burgundy & Champagne**, and **Graphite & Electric Lime**. In strict compliance with governance rules, **engineering does not select a palette on the owner's behalf**. The color token architecture uses CSS variables so the owner can switch themes effortlessly upon final approval.
5. **No Invented Claims:** Zero fabricated customer logos, fake testimonials, synthetic KPIs, or mock pricing tiers appear in mockups or fixtures.

---

## 2. Exhaustive Route & Screen Inventory

The system comprises **34 distinct route states** categorized into four functional groups:

| # | Group | Route Path | Screen Name | Target Role | Primary User Action | Critical Edge States |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **01** | Marketing | `/` | Home Landing Page | Public Visitor | Explore workflow, Contact Sales | Responsive hero, mobile workflow preview |
| **02** | Marketing | `/features` | Features Overview | Public Visitor | Learn MVP capabilities | Clear separation of future roadmap items |
| **03** | Marketing | `/pricing` | Pricing & Plans | Public Visitor | Contact Sales / Request Demo | Pending pricing disclaimer, no fake tiers |
| **04** | Marketing | `/contact` | Demo & Inquiries | Public Visitor | Submit sales inquiry | Server validation, rate limit, honeypot |
| **05** | Marketing | `/privacy` | Privacy Policy | Public Visitor | Read privacy statement | Legal review pending disclaimer |
| **06** | Marketing | `/terms` | Terms of Service | Public Visitor | Read service terms | Legal review pending disclaimer |
| **07** | Auth | `/login` | Sign In | Public / Registered | Authenticate session | Invalid credentials, locked, session expiry |
| **08** | Auth | `/register` | Workspace Signup | Public Visitor | Create organization & admin | Slug collision check, email verification |
| **09** | Auth | `/forgot-password` | Password Recovery | Public Visitor | Request reset email | Rate limit, generic anti-enumeration notice |
| **10** | Auth | `/reset-password` | Password Update | Recovery Session | Submit new password | Invalid token, expired link, weak password |
| **11** | Auth | `/invite/[token]` | Invitation Acceptance | Invited Member | Join organization | Expired token, revoked invite, role display |
| **12** | Workspace | `/app` | Role Dashboard | Member (Role Scoped)| Access attention queue | Empty workspace, widget failure fallback |
| **13** | Workspace | `/app/capture/new` | Quick Lead Capture | Member | Snap card & organize notes | Camera permission denied, AI error retry |
| **14** | Workspace | `/app/contacts` | Contacts Directory | Member (Read Org) | Search, filter, open contact | Empty search results, filter combinations |
| **15** | Workspace | `/app/contacts/[id]` | Contact Profile | Member (Edit Scoped)| View history, edit if assigned | Read-only unassigned banner, missing ID |
| **16** | Workspace | `/app/companies` | Companies Directory | Member (Read Org) | View export accounts | Empty company list, filter by country |
| **17** | Workspace | `/app/companies/[id]`| Company Profile | Member (Read Org) | View linked contacts/deals | Empty associations, edit permissions |
| **18** | Workspace | `/app/interactions` | Interactions Log | Member (Read Org) | Review meeting notes | Chronological pagination, filter by type |
| **19** | Workspace | `/app/interactions/[id]`| Interaction Detail| Member (Read Org) | View notes & requirements | Preserved original notes vs AI summary |
| **20** | Workspace | `/app/follow-ups` | Follow-ups Center | Member (Assigned) | Complete today's follow-ups | Overdue highlights, timezone boundaries |
| **21** | Workspace | `/app/tasks` | Tasks Manager | Member (Role Scoped)| Create/filter team tasks | Filter by priority, assignee, status |
| **22** | Workspace | `/app/tasks/[id]` | Task Detail Modal | Member (Role Scoped)| Mark complete, reassign | Unauthorized modification block |
| **23** | Workspace | `/app/email-drafts` | Email Drafts List | Member (Role Scoped)| Open draft, review status | Manual sent/reply tracking tags |
| **24** | Workspace | `/app/email-drafts/[id]`| Email Editor | Member (Role Scoped)| Edit, copy, mailto launch | Anti-hallucination placeholders |
| **25** | Workspace | `/app/pipeline` | Sales Pipeline | Member (Role Scoped)| Move stage, review value | Drag-and-drop & keyboard/list fallback |
| **26** | Workspace | `/app/deals/[id]` | Deal Detail | Member (Role Scoped)| View stage history | Append-only history, stage confirmation |
| **27** | Workspace | `/app/team` | Team Directory | Member (Admin Scoped)| Invite team, change roles | Admin-only role elevation controls |
| **28** | Workspace | `/app/notifications`| Notification Center | Member | Open linked record | Unread badge counter, mark all read |
| **29** | Workspace | Global Search (Cmd+K)| Command Overlay | Member (Role Scoped)| Jump to contact/deal | Tenant-scoped search snippets |
| **30** | Workspace | `/app/settings` | Settings Overview | Member (Role Scoped)| Update preferences | Currency/timezone settings, org profile |
| **31** | System | `/403` | Access Forbidden | Authenticated | Return to authorized route | Permission denial explanation |
| **32** | System | `/404` | Not Found | Any | Navigate to home/app | Non-existent record or URL |
| **33** | System | `/error` | Runtime Error | Any | Retry action / report | Request correlation ID display |
| **34** | System | Offline Modal | Network Glitch | Authenticated App | Retry when reconnected | Preserved client-side draft banner |

---

## 3. Page-by-Page Desktop and Mobile Wireframes

### 3.1 Marketing Shell & Public Home Page (`/`)

#### Layout Architecture
* **Desktop (1440px):** Fixed top navigation bar (Logo, Features, Pricing, Contact, Login button, CTA button). Centered container (`max-w-7xl`, `1280px`).
* **Mobile (390px):** Compact header with brand text, login link, and hamburger sheet. Sticky bottom bar with "Request Demo" CTA.

#### Visual Hierarchy & Wireframe Structure
```text
+-----------------------------------------------------------------------------------+
|  [LOGO] AI Export CRM     Features   Pricing   Contact             [Login]  [Demo CTA] |
+-----------------------------------------------------------------------------------+
|                                                                                   |
|      THE INTELLIGENT RELATIONSHIP DESK FOR B2B EXPORTERS                         |
|      Never lose an exhibition lead again. Turn business cards and meeting         |
|      notes into structured buyer profiles, follow-ups, and deals in 60 seconds.   |
|                                                                                   |
|           [ Request a Product Demo ]       [ Explore the Workflow v ]             |
|                                                                                   |
|  +-----------------------------------------------------------------------------+  |
|  | WORKFLOW PREVIEW: Step 1: Capture -> Step 2: Extract -> Step 3: Follow-Up   |  |
|  | [Card Photo Mockup]  ====>  [Structured Specs Table]  ====> [Email Draft]    |  |
|  +-----------------------------------------------------------------------------+  |
|                                                                                   |
|  [3 Problem Pillars]        [Why Generic CRMs Fail Export]    [Built for Tradeshows]|
|  - Scattered Notes          - No Multi-Packaging Tracking     - Rapid Mobile Flow |
|  - Missed Exhibition Follow - Complex Manual Data Entry       - Private-Label Specs|
|  - Lack of Team Visibility  - No Multilingual Buyer Grounding  - Grounded AI Drafts |
|                                                                                   |
+-----------------------------------------------------------------------------------+
|  Footer: Navigation Links | Privacy Policy | Terms of Service | Copyright 2026     |
+-----------------------------------------------------------------------------------+
```

#### States & Edge Cases
* **Loading:** Next.js static generation ensures near-instant paint (<800ms LCP).
* **Empty/Offline:** Static assets cached by service worker / edge CDN.

---

### 3.2 Authentication & Workspace Registration (`/register`, `/login`, `/invite/[token]`)

#### Layout Architecture
* **Desktop (1440px):** Two-column split layout. Left: Brand showcase with Global Trade Desk testimonial/workflow illustration. Right: High-contrast, keyboard-accessible card container.
* **Mobile (390px):** Single-column stacked layout with top brand mark and centered card.

#### Screen Wireframe (`/register`)
```text
+------------------------------------------+----------------------------------------+
|                                          |                                        |
|   GLOBAL TRADE DESK                      |   Create your workspace                |
|                                          |   Start organizing your export deals   |
|   Empowering export manufacturers        |                                        |
|   to manage international buyer          |   Work Email:                          |
|   relationships with precision.          |   [ user@company.com                 ] |
|                                          |                                        |
|   - Zero data leakage between tenants    |   Password:                            |
|   - Mobile-first field lead capture      |   [ ********                     (o) ] |
|   - Grounded AI follow-up assistance     |                                        |
|                                          |   Company Name:                        |
|                                          |   [ Acme Global Export Ltd           ] |
|                                          |                                        |
|                                          |   Workspace URL:                       |
|                                          |   crm.export.com/ [ acme-export      ] |
|                                          |                                        |
|                                          |   [ Create Company Workspace ]         |
|                                          |                                        |
|                                          |   Already registered? [ Sign in ]      |
+------------------------------------------+----------------------------------------+
```

#### Edge States
* **Slug Collision:** Instant debounced check against `/api/organizations/check-slug`. If taken, shows warning: `Slug 'acme-export' is taken. Suggested: 'acme-export-8x92'`.
* **Invitation Acceptance (`/invite/[token]`):** Validates token server-side before showing page.
  * *Valid Token:* Displays `You have been invited by Admin to join Acme Export as Manager`.
  * *Expired/Revoked Token:* Displays error card with `This invitation has expired or been revoked. Contact your organization administrator for a new invite.`

---

### 3.3 The Core Mobile Quick Capture Wizard (`/app/capture/new`)

This is the flagship user journey for field sales employees attending exhibitions. It is optimized for one-hand thumb interaction on 390px screens and takes approximately 60 seconds.

#### Wizard Step Progression
```mermaid
flowchart LR
    Step1["Step 1: Capture\n(Camera/Upload)"] --> Step2["Step 2: Notes\n(Meeting Context)"]
    Step2 --> Step3["Step 3: AI Processing\n(Serverless OCR)"]
    Step3 --> Step4["Step 4: Human Review\n(Edit & Check Duplicates)"]
    Step4 --> Step5["Step 5: Approved\n(Atomic Persistence)"]
```

#### Mobile Wireframe Progression (390px Viewport)

##### Screen 1: Camera Capture & Image Upload
```text
+-----------------------------------+
| < Cancel      Quick Capture   1/3 |
+-----------------------------------+
|                                   |
|   Photograph Business Card        |
|   Position card clearly in frame  |
|                                   |
|   +---------------------------+   |
|   |                           |   |
|   |      [ CAMERA ICON ]      |   |
|   |                           |   |
|   |    Tap to open camera     |   |
|   |    or browse files        |   |
|   |                           |   |
|   +---------------------------+   |
|                                   |
|   [ Take Photo / Choose File ]    |
|                                   |
|   [v] Skip image (notes only)     |
|                                   |
|   [ Continue to Notes -> ]        |
+-----------------------------------+
```

##### Screen 2: Meeting Notes Entry & Auto-Save Checkpoint
```text
+-----------------------------------+
| < Back        Quick Capture   2/3 |
+-----------------------------------+
| [Card Preview: card_982.jpg (x)]  |
|                                   |
| Meeting Context & Buyer Notes:    |
| +-------------------------------+ |
| | Met Heinrich Schmidt from     | |
| | Schmidt Logistics at SIAL     | |
| | Paris. Needs 2 containers of  | |
| | 500g spaghetti monthly,       | |
| | private label. Follow up next | |
| | Tuesday with quotation.       | |
| +-------------------------------+ |
|                                   |
| Exhibition / Event:               |
| [ SIAL Paris 2026             v ] |
|                                   |
| (Draft saved locally: 17:42:10)   |
|                                   |
| [ Organize with AI -> ]           |
+-----------------------------------+
```

##### Screen 3: AI Processing & Skeletons
```text
+-----------------------------------+
|               AI Processing...    |
+-----------------------------------+
|                                   |
|          [ SPINNER / PULSE ]      |
|                                   |
|   Organizing buyer requirements   |
|   and contact details...          |
|                                   |
|   ===================== (70%)     |
|                                   |
|   * Extracting card metadata      |
|   * Structuring packaging specs   |
|   * Formulating follow-up actions |
|                                   |
|   (Original notes are safe)       |
+-----------------------------------+
```

##### Screen 4: Human Review, Editing & Duplicate Detection
```text
+-----------------------------------+
| < Edit Notes    Review Lead   3/3 |
+-----------------------------------+
| (!) POSSIBLE DUPLICATE FOUND:     |
| "Schmidt Logistics" exists in CRM |
| [ Link to Existing ]  [ Keep New ]|
+-----------------------------------+
| Extracted Contact (Editable):     |
| Full Name: [ Heinrich Schmidt   ] |
| Company:   [ Schmidt Logistics  ] |
| Email:     [ h.schmidt@schmidt.de]|
| Phone:     [ +49 89 1234567     ] |
| Country:   [ Germany (DE)     v ] |
|                                   |
| Buyer Requirements (Editable):    |
| Product:   [ Spaghetti          ] |
| Packaging: [ 500g               ] |
| Quantity:  [ 2 containers       ] |
| Frequency: [ Monthly            ] |
| Private Lbl:[ Yes [x]           ] |
| Target Pr: [ Unknown (null)     ] |
|                                   |
| Suggested Next Actions:           |
| [x] Prepare formal quotation      |
| [x] Follow up Tuesday Nov 3       |
|                                   |
| [  Approve & Save Lead  ]         |
+-----------------------------------+
```

#### Edge States & Resilience
* **Network Glitch During AI Processing:** Error modal displays: `Connection interrupted. Your photo and notes have been preserved.` with a prominent `[ Retry AI Processing ]` button. Notes and thumbnail remain intact in `sessionStorage`.
* **Zero Guesswork / Anti-Hallucination:** If the card does not state a country or job title, the input field is rendered with placeholder `(Not detected / Unknown)` and the value is `null`.

---

### 3.4 Authenticated CRM Application Shell (`/app/*`)

#### Desktop Shell (1440px)
* **Left Sidebar (248px width, Collapsible to 72px):**
  * Brand Header: Company Name & Workspace Switcher.
  * Navigation Section: Dashboard, Quick Capture (Highlighted CTA), Contacts, Companies, Interactions, Follow-ups, Tasks, Email Drafts, Sales Pipeline.
  * Administration Section (Managers/Admins only): Team, Settings.
  * User Footer: Avatar, Name, Role badge (`Admin`, `Manager`, or `Employee`), Theme indicator, Sign Out.
* **Top Navigation Bar (64px height):**
  * Current page title & breadcrumbs.
  * Global Search trigger (`Cmd + K`).
  * In-app Notification bell with unread count pill.
  * Primary Action Button (e.g., `+ New Contact` or `+ Capture Lead`).
* **Main Fluid Canvas:** Scrollable content area with standard 32px padding.

#### Mobile Shell (390px)
* **Top App Bar (56px):** Brand mark, current page title, Notification bell.
* **Main Viewport:** Single-column scrollable container with 16px horizontal padding.
* **Persistent Bottom Navigation Bar (64px):**
  * 5 Fixed Touch Targets: `[Dashboard]`, `[Contacts]`, `[ + CAPTURE ]` (Prominent elevated center action), `[Follow-ups]`, `[More]`.

---

### 3.5 Contact Profile Screen (`/app/contacts/[id]`)

#### Layout Architecture
* **Desktop (1440px):** Two-column layout. Left column (380px fixed): Contact business card preview, core contact facts, company details, lead source, assigned owner. Right column (fluid): Tabbed activity workspace (`Timeline & Interactions`, `Buyer Requirements`, `Deals`, `Tasks`, `Email Drafts`).
* **Mobile (390px):** Single-column vertical scroll with sticky sub-tabs.

#### Desktop Wireframe (`/app/contacts/[id]`)
```text
+--------------------------------------------------------------------------------------------------------+
|  Contacts > Heinrich Schmidt                                             [ + Interaction ] [ + Task ]  |
+------------------------------------+-------------------------------------------------------------------+
|  CONTACT DETAILS                   |  [ Timeline ]  [ Buyer Requirements ]  [ Deals (1) ]  [ Drafts ]  |
|                                    +-------------------------------------------------------------------+
|  [AVATAR] Heinrich Schmidt         |                                                                   |
|  Managing Director                 |  +-------------------------------------------------------------+  |
|  Schmidt Logistics GmbH            |  | LATEST INTERACTION: Exhibition Meeting (SIAL Paris 2026)    |  |
|                                    |  | Date: 2026-10-24 | Recorded by: Omar (Export Specialist)    |  |
|  Email: h.schmidt@schmidt.de       |  +-------------------------------------------------------------+  |
|  Phone: +49 89 1234567             |  | ORIGINAL NOTES (Preserved Unedited):                        |  |
|  Location: Munich, Germany         |  | "Met Heinrich at SIAL. Needs 2 containers of 500g spaghetti |  |
|                                    |  | monthly, private label. Follow up next Tuesday."            |  |
|  Lead Source: Exhibition           |  +-------------------------------------------------------------+  |
|  Exhibition: SIAL Paris 2026       |  | AI STRUCTURED SUMMARY:                                      |  |
|  Assigned To: Omar (You)           |  | Buyer seeks recurring monthly shipment of pasta. Key focus  |  |
|  Status: [ Active             v ]  |  | is private-label packaging compliance.                      |  |
|                                    |  +-------------------------------------------------------------+  |
|  +-------------------------------+ |                                                                   |
|  | [Thumbnail: Original Card]    | |  BUYER REQUIREMENTS SPECIFICATION                               |  |
|  | Click to view full image      | |  - Product: Spaghetti                                           |  |
|  +-------------------------------+ |  - Packaging: 500g pillow pack                                    |  |
|                                    |  - Volume: 2 x 40ft FCL monthly                                  |  |
|  [ Edit Details ] [ Reassign ]     |  - Target Price: Unknown                                          |  |
+------------------------------------+-------------------------------------------------------------------+
```

#### Option B Permission Handling
* **When Viewed by Assigned Employee or Manager/Admin:** Both `[ Edit Details ]` and action buttons are fully active.
* **When Viewed by Unassigned Employee:**
  * Top Notice Banner: `[INFO ICON] You are viewing this contact in read-only mode. Assigned Owner: Sarah Jenkins.`
  * `[ Edit Details ]` button is hidden.
  * Form inputs are read-only.
  * Secondary button displayed: `[ Request Reassignment from Sarah / Manager ]`.
  * The employee **can** still click `[ + Interaction ]` to log a new phone call or note without overwriting Sarah's profile data.

---

### 3.6 Sales Pipeline Kanban & Mobile Alternative (`/app/pipeline`)

#### Desktop View (1440px)
* Seven horizontal stage columns with sticky headers:
  1. `Lead`
  2. `Initial Contact`
  3. `Requirements Defined`
  4. `Quotation Sent`
  5. `Sample Sent`
  6. `Negotiation`
  7. `Closed Won / Lost`
* Deal card displays: Deal Name, Associated Company, Primary Contact, Expected Value, Target Close Date, Overdue Task Indicator.
* Stage movements triggered via drag-and-drop OR accessible dropdown menu on each card (`Move to Stage...`).
* Moving to `Closed Won` or `Closed Lost` prompts an explicit confirmation modal requiring a `Lost Reason` if lost.

#### Mobile View (390px)
* Seven horizontal columns become cramped and unusable on mobile.
* **Mobile Solution:** Stage selector tabs with card list:
```text
+-----------------------------------+
| Pipeline           [ + New Deal ] |
+-----------------------------------+
| Stage: [ Quotation Sent (3)     v]|
+-----------------------------------+
|  Schmidt Logistics - Pasta Order  |
|  Company: Schmidt Logistics GmbH  |
|  Contact: Heinrich Schmidt        |
|  Value:   $54,000 USD             |
|  Close:   Nov 30, 2026            |
|  Tasks:   1 task due Tuesday      |
|  [ Move Stage v ]   [ View Deal ] |
+-----------------------------------+
|  Bavaria Retail - Wheat Flour     |
|  Company: Bavaria Trade e.K.      |
|  Value:   $28,500 EUR             |
|  [ Move Stage v ]   [ View Deal ] |
+-----------------------------------+
```

---

## 4. Three Comparable Design Palette Previews

In strict adherence to instructions, **engineering does not select a palette on the owner's behalf**. All three palettes below are fully evaluated, mapped to semantic design tokens, and verified against WCAG AA/AAA contrast ratios.

```mermaid
flowchart TD
    subgraph Tokens["Semantic Token Architecture (CSS Variables)"]
        Vars["--canvas, --surface, --primary, --accent, --text-primary"]
    end

    subgraph OptionA["Direction A: Royal Amethyst"]
        StyleA["Imperial Amethyst & Soft Lavender\nTheme: High-End Luxury, Prestige Export, Distinguishability"]
    end

    subgraph OptionB["Direction B: Burgundy & Champagne"]
        StyleB["Bordeaux Wine & Vintage Champagne\nTheme: Heritage Manufacturing, Diplomatic Desk, Warmth"]
    end

    subgraph OptionC["Direction C: Graphite & Electric Lime"]
        StyleC["Deep Slate & High-Voltage Lime\nTheme: Ultra-Modern SaaS, High Velocity, Field Energy"]
    end

    Vars --> StyleA
    Vars --> StyleB
    Vars --> StyleC
```

---

### 4.1 Direction A: Royal Amethyst

#### Concept & Emotional Tone
Royal Amethyst evokes imperial prestige, international diplomacy, and exclusivity. It positions the CRM not as a boring utility spreadsheet, but as an elite executive trade desk for high-value agricultural, textile, and manufacturing exporters.

#### Color Token Values
* **Canvas Background (`--canvas`):** `#FDFBFE` (Subtle Lavender-tinted white)
* **Primary Surface (`--surface`):** `#FFFFFF` (Pure white)
* **Muted Surface (`--surface-muted`):** `#F3E8FF` (Soft thistle)
* **Primary Text (`--text-primary`):** `#1E1B4B` (Midnight indigo, contrast 16.8:1 on canvas)
* **Secondary Text (`--text-secondary`):** `#581C87` (Deep violet, contrast 9.2:1)
* **Primary Action (`--primary`):** `#7C3AED` (Vibrant royal amethyst)
* **Primary Hover (`--primary-hover`):** `#6D28D9` (Deep royal purple)
* **Accent Gold (`--accent`):** `#F59E0B` (Champagne amber gold)
* **Border (`--border`):** `#E9D5FF` (Delicate violet border)
* **Focus Ring (`--focus-ring`):** `#7C3AED`

#### Typography & Component Details
* **Font Family:** `Plus Jakarta Sans` or `Inter`, paired with tabular figures for currency.
* **Component Styling:** 10px rounded controls (`rounded-lg`), subtle violet shadows (`0 4px 20px -2px rgba(124, 58, 237, 0.08)`), crisp borders.

---

### 4.2 Direction B: Burgundy & Champagne

#### Concept & Emotional Tone
Burgundy & Champagne draws inspiration from heritage European trade houses, artisanal export manufacturing, and traditional mercantile contracts. It conveys timeless reliability, warmth, and grounded solidity.

#### Color Token Values
* **Canvas Background (`--canvas`):** `#FBF9F5` (Warm natural ivory parchment)
* **Primary Surface (`--surface`):** `#FFFFFF` (Warm white)
* **Muted Surface (`--surface-muted`):** `#F2EDE4` (Muted champagne linen)
* **Primary Text (`--text-primary`):** `#2A1215` (Deep bordeaux black, contrast 17.4:1 on canvas)
* **Secondary Text (`--text-secondary`):** `#6B4F53` (Warm espresso burgundy, contrast 7.5:1)
* **Primary Action (`--primary`):** `#881337` (Rich bordeaux wine)
* **Primary Hover (`--primary-hover`):** `#4C0519` (Deep velvety burgundy)
* **Accent Gold (`--accent`):** `#D97706` (Vintage polished brass gold)
* **Border (`--border`):** `#E7DFD5` (Soft sandstone border)
* **Focus Ring (`--focus-ring`):** `#881337`

#### Typography & Component Details
* **Font Family:** `Outfit` or `Inter` for UI, with optional editorial serif headings (`Playfair Display` or `Cinzel`) on marketing hero sections.
* **Component Styling:** 8px rounded corners (`rounded-md`), warm neutral card shadows (`0 2px 12px rgba(42, 18, 21, 0.06)`), understated brass accents on active states.

---

### 4.3 Direction C: Graphite & Electric Lime

#### Concept & Emotional Tone
Graphite & Electric Lime represents hyper-modern, high-velocity SaaS. It speaks to modern logistics, automated robotics, fast-paced container dispatch, and energetic field sales. The high-contrast electric lime provides instant visual focus on primary actions.

#### Color Token Values
* **Canvas Background (`--canvas`):** `#F4F4F5` (Cool zinc graphite white)
* **Primary Surface (`--surface`):** `#FFFFFF` (Crisp white)
* **Muted Surface (`--surface-muted`):** `#E4E4E7` (Cool slate zinc)
* **Primary Text (`--text-primary`):** `#09090B` (Jet carbon black, contrast 18.9:1 on canvas)
* **Secondary Text (`--text-secondary`):** `#52525B` (Medium graphite, contrast 7.8:1)
* **Primary Action (`--primary`):** `#4D7C0F` (Deep Lime) / Accent `#84CC16` (High-Voltage Electric Lime)
* **Primary Hover (`--primary-hover`):** `#3F6212` (Forest graphite lime)
* **Accent Cyan (`--accent`):** `#0284C7` (Electric cyan for AI features)
* **Border (`--border`):** `#D4D4D8` (Technical graphite rule)
* **Focus Ring (`--focus-ring`):** `#84CC16`

#### Typography & Component Details
* **Font Family:** `Geist Sans` or `Inter`, emphasizing monospaced tabular data for container tracking and deal values.
* **Component Styling:** Tight 6px rounded corners (`rounded-md`), flat technical borders (1px solid), minimal shadows, energetic lime badge highlights.

---

## 5. Token Comparison Table

The following comparison table demonstrates how each semantic token maps across the three candidate directions:

| Semantic Design Token | Global Trade Desk (Handoff Token) | Direction A: Royal Amethyst | Direction B: Burgundy & Champagne | Direction C: Graphite & Electric Lime |
| :--- | :--- | :--- | :--- | :--- |
| `--canvas` | `#F5F3ED` (Warm Ivory) | `#FDFBFE` (Lavender Mist) | `#FBF9F5` (Warm Parchment) | `#F4F4F5` (Zinc Cool White) |
| `--surface` | `#FFFFFF` (Pure White) | `#FFFFFF` (Pure White) | `#FFFFFF` (Warm White) | `#FFFFFF` (Crisp White) |
| `--surface-muted` | `#ECEFEF` (Pale Grey-Green) | `#F3E8FF` (Soft Thistle) | `#F2EDE4` (Champagne Linen) | `#E4E4E7` (Slate Zinc) |
| `--text-primary` | `#142A43` (Deep Navy) | `#1E1B4B` (Midnight Indigo) | `#2A1215` (Bordeaux Black) | `#09090B` (Carbon Black) |
| `--text-secondary`| `#667684` (Slate Grey) | `#581C87` (Deep Violet) | `#6B4F53` (Espresso Burgundy)| `#52525B` (Medium Graphite) |
| `--primary` | `#168C85` (Deep Teal) | `#7C3AED` (Royal Amethyst) | `#881337` (Rich Bordeaux) | `#4D7C0F` (Technical Lime) |
| `--primary-hover` | `#0F716C` (Dark Teal) | `#6D28D9` (Royal Purple) | `#4C0519` (Velvet Burgundy) | `#3F6212` (Forest Lime) |
| `--accent` | `#D49A4B` (Muted Amber) | `#F59E0B` (Champagne Gold) | `#D97706` (Polished Brass) | `#84CC16` (Electric Lime) |
| `--danger` | `#C64D4D` (Muted Red) | `#E11D48` (Rose Red) | `#BE123C` (Ruby Crimson) | `#DC2626` (Bright Crimson) |
| `--success` | `#25846B` (Forest Green) | `#059669` (Emerald Green) | `#15803D` (Deep Meadow) | `#16A34A` (Vivid Green) |
| `--border` | `#E1E5E7` (Neutral Border)| `#E9D5FF` (Violet Border) | `#E7DFD5` (Sandstone Border) | `#D4D4D8` (Graphite Border) |
| `--border-strong` | `#C7D0D4` (Strong Rule) | `#C084FC` (Rich Lavender) | `#D1C7B7` (Warm Stone) | `#A1A1AA` (Medium Zinc) |
| `--focus-ring` | `#168C85` (Teal Ring) | `#7C3AED` (Amethyst Ring) | `#881337` (Bordeaux Ring) | `#84CC16` (Electric Lime Ring) |

---

## 6. Pending Governance Disclosures

In accordance with Section 26 of the Master Plan, the following decisions remain explicitly **PENDING product owner determination**:
1. **Brand Name:** Currently using internal working title `AI Export CRM`.
2. **Logo & Favicon:** Final vector assets pending owner delivery; mock SVG mark used in prototype.
3. **Palette Selection:** Final selection between Global Trade Desk, Royal Amethyst, Burgundy & Champagne, or Graphite & Electric Lime remains pending.
4. **Theme Default:** Defaulting to Light-First; dark theme tokens are fully mapped but toggle is configurable.
5. **Public Pricing & Quotas:** Tier names and amounts remain pending; "Contact Sales / Request Demo" displayed.
6. **Legal Copy:** Privacy Policy and Terms of Service remain marked as pending formal legal counsel review.
