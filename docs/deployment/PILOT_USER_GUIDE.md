# AI Export CRM — Pilot User & Administrator Guide

Welcome to **AI Export CRM**, an intelligent relationship management and trade desk platform built specifically for export sales teams, international manufacturers, and food/commodity distributors.

This guide provides export team leaders, managers, and field sales executives with everything needed to pilot the platform during trade exhibitions, commercial customer meetings, and routine follow-up cycles.

---

## 1. Core Operating Philosophy

1. **Human-in-the-Loop:** AI serves strictly as your executive assistant. AI extracts business card contacts and structures buyer requirements, but **you** review, edit, and approve every record before it touches the database.
2. **Zero Commercial Hallucinations:** AI is prohibited from inventing unit prices, container stocks, production lead times, shipping schedules, or certifications. If an export buyer didn't state a figure, the system leaves it unknown or flags it for your confirmation.
3. **Transparent Email Tracking:** The platform never sends automated emails silently and never fabricates delivery or read receipts. You copy or open drafts in your preferred email client (Gmail, Outlook) and manually record sent states and replies.
4. **Option B Privacy:** All employees can read all organization contacts to avoid duplicate outreach at exhibitions, but employees can edit **only the contacts assigned to them**. Managers and admins oversee organization-wide assignments.

---

## 2. Administrator Onboarding: Setting Up Your Workspace

### Step 1: Create Your Organization Workspace
1. Visit the registration portal at `/register`.
2. Enter your **Organization Name** (e.g., *Mediterranean Agri Exporters Ltd*), your **Full Name**, **Work Email**, and **Secure Password**.
3. Upon submission, your private workspace is provisioned, and you are automatically assigned as the primary **Workspace Administrator**.

### Step 2: Invite Your Export Sales Team
1. In the desktop sidebar, click **Team** (`/app/team`).
2. Click **Invite Member**.
3. Enter your colleague's work email and select their role:
   - **Admin:** Full organization management, team invitations, and role configuration.
   - **Manager:** Full visibility across team pipeline, reassignment authority for contacts and deals, follow-up oversight.
   - **Employee:** Full contact search/viewing, editing assigned contacts, mobile quick capture, task execution, and personal pipeline management.
4. Click **Generate Invitation**. Copy the secure 7-day invitation link and send it to your team member via email or internal chat.
5. When your team member opens `/invite/[token]`, they can activate their account and instantly join your organization workspace.

### Step 3: Configure Regional Timezone & Currency
1. In the sidebar, click **Settings** (`/app/settings`).
2. Under the **Organization** tab, set your default export operating currency (e.g., `USD`, `EUR`, `GBP`).
3. Under the **Profile** tab, select your primary commercial operating timezone (e.g., `Europe/London`, `Asia/Dubai`, `Africa/Cairo`). All task due dates and overdue alerts will calculate relative to your configured timezone.

---

## 3. The 60-Second Quick Lead Capture Workflow (Mobile & Desktop)

When walking trade show floors (e.g., SIAL Paris, Gulfood Dubai, Anuga Cologne), use your smartphone browser to capture contacts immediately after speaking with a prospective buyer.

### Step 1: Launch Quick Capture
* On mobile: Tap the prominent teal **Capture** button in the persistent bottom navigation bar.
* On desktop: Click **Quick Capture** in the sidebar or top bar.

### Step 2: Capture Business Card & Meeting Notes
1. **Business Card:** Tap **Take Photo** to use your device camera, or tap **Upload Card Image** to pick a photo from your gallery. (Supported formats: JPEG, PNG, WebP; up to 10MB).
2. **Exhibition Context (Optional):** Enter the trade show name (e.g. *Gulfood 2026*), date, and booth location.
3. **Meeting Notes:** Dictate or type your raw notes into the note pad:
   * *Example:* "Met with Tariq Al-Mansoor, Head of Procurement at Gulf Food Importers (Dubai). Interested in 5x40ft containers of private label long-grain rice and 2 containers tomato paste 400g. Target price: 850 USD/MT CIF Jebel Ali. Wants proforma invoice and sample specs by Thursday."
4. **Draft Auto-Save:** The system automatically saves your notes and uploaded card to your private draft checkpoint. If your phone battery dies or signal drops, your raw notes survive.

### Step 3: AI Entity Extraction & Structuring
1. Tap **Analyze & Extract**.
2. The AI extraction engine runs in 2–4 seconds:
   - Multimodal OCR extracts contact name, job title, company, phone, email, and country code.
   - Meeting notes are organized into **Product Specifications**, **Packaging Format**, **Quantity**, **Target Price**, and **Missing Information** (e.g., destination port, payment terms).
   - Suggested follow-up actions (e.g., "Send 400g tomato paste spec sheet") are proposed with recommended due dates.

### Step 4: Review, Edit & Confirm Approval
1. The **Review Proposed Records** screen displays all extracted fields with confidence badges.
2. **Duplicate Check:** If a contact with matching email or phone already exists in your CRM, the system displays a side-by-side comparison. You can link your notes to the existing contact or proceed as a new entry.
3. Edit any field, fill in missing details, or adjust proposed tasks.
4. Tap **Approve & Commit Lead**. In one atomic transaction, the system creates:
   - New external company profile
   - Contact record (assigned to you by default)
   - Interaction record containing your original notes and AI summary
   - Structured buyer requirements record
   - Approved follow-up tasks

---

## 4. Relationship CRM & Option B Contact Permissions

Navigate to **Contacts** (`/app/contacts`) or **Companies** (`/app/companies`):

* **Organization-Wide Directory:** As an employee, you can search and read all contacts and companies across the entire organization. This guarantees you will never accidentally reach out to an existing customer managed by another sales representative.
* **Editing Assigned Contacts:** You can update details, change phone numbers, or add notes to contacts assigned to you.
* **Viewing Other Reps' Contacts:** If a contact is assigned to a colleague, you see a clear **Assigned to [Colleague Name] (Read-Only)** badge. The edit controls are disabled to protect account ownership.
* **Full Relationship Timeline:** Click any contact to view their complete history: every trade show meeting, buyer specifications, active deals, follow-up tasks, and uploaded card attachments.

---

## 5. Follow-ups, Tasks & AI Grounded Email Drafting

Navigate to **Follow-ups** (`/app/follow-ups`):

### 5.1 Follow-up Buckets
* **Due Today:** Tasks and reminders scheduled for today in your active timezone.
* **Overdue:** Tasks whose deadlines have passed, highlighted in amber/red.
* **Upcoming:** Future scheduled follow-ups.
* **Awaiting Reply:** Follow-up emails you have sent where you are awaiting buyer feedback.

### 5.2 Generating an AI Email Draft
1. Open a contact profile or task and click **Draft Follow-up Email**.
2. Choose your preferred commercial tone: **Formal**, **Semi-Formal**, or **Friendly Commercial**.
3. Click **Generate Draft**.
4. The system drafts a personalized email grounded **strictly in the verified facts** recorded in your CRM meeting notes:
   - If pricing or delivery lead time was discussed but not finalized, the email inserts explicit uppercase placeholders:  
     `[Specify Price per Metric Ton CIF Jebel Ali]`  
     `[Specify Production Lead Time in Days/Weeks]`
5. **Review & Refine:** Edit the subject line, greeting, body, or placeholders directly in the editor.
6. **Actions:**
   - Click **Copy Email** to copy the formatted text to your clipboard.
   - Click **Open in Mail Client** to launch your default email client (Gmail, Outlook) with recipient and subject pre-filled.
   - Click **Mark as Sent** once you dispatch the email.
   - When the buyer replies, return to the draft and click **Record Reply** to log their response and update your relationship timeline.

---

## 6. Deal Management & The 7-Stage Sales Pipeline

Navigate to **Pipeline** (`/app/pipeline`):

### 6.1 The 7 Sequential Stages
1. **New Contact:** Initial business card capture and meeting recorded.
2. **Qualified:** Buyer specifications, import licenses, and container volume verified.
3. **Quotation Requested:** Buyer formally requested a proforma invoice or FOB/CIF quotation.
4. **Quotation Sent:** Formal proforma invoice dispatched with clear terms.
5. **Negotiation:** Terms, payment methods (LC, TT), and delivery schedules being refined.
6. **Won:** Sales agreement executed, purchase order confirmed, or deposit wire received.
7. **Lost:** Deal closed without sale. The system prompts for a mandatory **Lost Reason** (e.g., price gap, packaging requirement, import tariff) for team learning.

### 6.2 Manual Stage Transitions
* **Board & Mobile View:** On desktop, drag cards across columns or click **Move Stage**; on mobile, filter by stage or use the dropdown selector.
* **Immutable Audit Trail:** AI is strictly prohibited from altering deal stages. Every stage transition requires your explicit action and automatically logs your name, timestamp, previous stage, new stage, and reason into the deal's permanent audit history.

---

## 7. Pilot Support & Feedback Channel

If you encounter an issue or have suggestions during your pilot:
1. Note the URL and what you were doing when the issue occurred.
2. Contact your workspace administrator or submit feedback through the platform support contact channel.
3. All platform errors generate a unique **Trace ID** (e.g. `trace_179599...`). Mention this ID to your administrator to allow instant log diagnosis without exposing any confidential trade information.
