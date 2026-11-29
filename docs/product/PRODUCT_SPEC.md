# MASTER DEVELOPMENT PROMPT — AI Export CRM SaaS

You are acting as a **Senior Full-Stack Software Engineer, SaaS Architect, AI Integration Engineer, and Technical Product Manager**.

I am developing a working MVP for a startup called **AI Export CRM** (working name).

Your job is to help me architect, develop, test, and deploy this platform from scratch.

I want you to understand the complete business concept, user experience, technical requirements, and development priorities before we start coding.

Do not treat this as a simple university project, landing page, or visual prototype. The goal is to build a **real, functional, secure, scalable SaaS application** that can eventually be sold to multiple companies.

---

# 1. BUSINESS CONCEPT

We are building an AI-powered customer relationship management platform specifically designed for export teams, manufacturers, distributors, and B2B sales organizations.

Export employees regularly attend exhibitions, meet potential buyers, exchange business cards, discuss product requirements, and promise to follow up.

However, much of this information ends up scattered across business cards, notebooks, Excel sheets, emails, and WhatsApp conversations.

This creates problems:

- Important contacts are forgotten.
- Employees lose track of conversations.
- Buyer requirements are not properly documented.
- Follow-up emails are delayed.
- Managers lack visibility into potential deals.
- Sales opportunities are lost due to poor organization.

Our software should solve these problems by combining **AI-powered contact capture, meeting-note organization, follow-up assistance, and client progress tracking** in one platform.

### The central idea

An employee should be able to:

1. Take a picture of a business card.
2. Write notes about the conversation with that buyer.
3. Press a button to organize everything using AI.
4. Review and approve the extracted information.
5. Automatically create a structured client profile.
6. Generate a personalized follow-up email.
7. Create reminders for the next steps.
8. Track the client's progress through the sales process.
9. Return months later and see the complete relationship history.

**The application must make this process as simple and fast as possible.**

---

# 2. CORE USER EXPERIENCE

Imagine an export specialist attending SIAL Paris.

They meet a German distributor interested in purchasing pasta.

The distributor gives them a business card.

The employee opens our platform on their phone, takes a picture of the card, and enters these notes:

"German distributor interested in spaghetti, 500g packaging, private label, approximately two containers monthly. Wants prices and samples. Follow up next Tuesday."

The AI should extract the business-card information and organize the meeting notes.

### Example AI output

**Contact information**
- Name: Extracted from business card
- Company: Extracted from business card
- Email: Extracted from business card
- Phone: Extracted from business card
- Position: Extracted from business card
- Country: Germany, if supported by the supplied information

**Buyer requirements**
- Product: Spaghetti
- Packaging: 500g
- Private label: Yes
- Quantity: Approximately 2 containers
- Frequency: Monthly
- Target price: Unknown

**Suggested next actions**
- Prepare quotation.
- Discuss sample shipment.
- Follow up next Tuesday.

The employee must be able to edit the information before saving.

After approval, the platform creates or updates the client's profile.

The employee can then generate a professional email based on the meeting.

Example:

"Dear [Contact Name],

It was a pleasure meeting you at SIAL Paris.

Following our conversation, I wanted to follow up regarding your interest in our private-label spaghetti in 500g packaging.

We will review your requirements regarding the approximate monthly volume of two containers and discuss the quotation and sample arrangements.

Best regards..."

This is only an illustrative email. The AI must not invent prices, availability, commitments, or details that have not been confirmed.

---

# 3. MULTI-COMPANY SAAS ARCHITECTURE

This software is not being developed exclusively for one company.

It must support multiple independent businesses.

Each company must have:

- Its own private workspace.
- Its own employees.
- Its own contacts.
- Its own client histories.
- Its own sales pipeline.
- Its own tasks.
- Its own reporting dashboard.

Company A must never be able to access Company B's data.

### User roles

**Administrator**
- Registers the company.
- Invites employees.
- Manages permissions.
- Accesses all company information.

**Manager**
- Manages employees' leads.
- Assigns contacts and tasks.
- Monitors follow-ups.
- Views the company's pipeline and reporting.

**Employee**
- Captures business cards.
- Adds meeting notes.
- Manages assigned clients.
- Generates email drafts.
- Updates client progress.
- Completes follow-up tasks.

Implement secure authentication, backend authorization, and database-level tenant isolation.

---

# 4. MAIN APPLICATION SCREENS

The MVP should have six primary sections.

## A. Dashboard

The employee should see:

- Total assigned clients.
- Recently captured contacts.
- Follow-ups due today.
- Overdue tasks.
- Clients awaiting responses.
- Active sales opportunities.

Managers should additionally see team-wide statistics.

## B. Capture Lead

This is the most important screen.

Requirements:

- Mobile camera access.
- Business-card image upload.
- Meeting-note text field.
- AI analysis button.
- Editable extraction results.
- Approval and save action.
- Duplicate contact detection.

Prioritize speed, simplicity, and mobile usability.

## C. Clients

A searchable CRM database.

Each client profile should contain:

- Contact name.
- Company name.
- Position.
- Email.
- Phone.
- Country.
- Website.
- Interested products.
- Buyer requirements.
- Assigned employee.
- Lead source.
- Sales status.
- Previous meetings.
- Notes.
- Tasks.
- Email drafts.
- Relationship activity timeline.

A client must be able to have multiple meetings and multiple sales opportunities.

## D. Follow-ups

A centralized page for:

- Pending follow-ups.
- Overdue reminders.
- AI-generated email drafts.
- Quotations requiring attention.
- Clients awaiting replies.
- Tasks assigned to employees.

Employees should be able to update task statuses.

## E. Sales Pipeline

Use the following initial stages:

1. New Contact
2. Qualified
3. Quotation Requested
4. Quotation Sent
5. Negotiation
6. Won
7. Lost

Employees should manually update the stage of each opportunity.

Every change must be recorded in the activity history.

## F. Team & Settings

Allow administrators to:

- Invite employees.
- Assign roles.
- Manage company information.
- Configure basic settings.

---

# 5. AI FUNCTIONALITY

AI is central to the platform, but employees must remain in control.

### AI Feature 1 — Business-card extraction

Input: Image of business card.

Output:
- Name
- Company
- Job title
- Email
- Phone
- Website
- Country, when supported

Never invent missing information.

### AI Feature 2 — Meeting-note organization

Input: Free-text notes written by the employee.

Output:
- Structured meeting summary.
- Buyer requirements.
- Product specifications.
- Quantities and frequencies.
- Commercial requests.
- Suggested next steps.
- Missing information.

### AI Feature 3 — Email drafting

Generate personalized professional emails using approved CRM information.

The employee must be able to:
- Edit the draft.
- Regenerate the draft.
- Save the draft.
- Copy the draft.
- Open it in an email client.

### AI Feature 4 — Relationship summaries

Allow the employee or manager to view an AI-generated summary of a client's history.

Example:

"This buyer was first contacted at SIAL Paris. They requested private-label spaghetti. A quotation was sent, and the employee recorded that a response is still pending. The next follow-up is scheduled for Friday."

These summaries must be based on recorded facts.

### AI approval rule

**AI prepares information and suggests actions. Employees approve them.**

Do not automatically send emails, change deal stages, or make commercial commitments.

Use structured JSON responses and backend validation.

---

# 6. EMAIL INTEGRATION DECISION

We have deliberately selected:

**Option B — Manual email tracking initially, Gmail and Outlook integration later.**

For the MVP:

- AI generates email drafts.
- Employees review and copy them.
- Employees send emails using their normal email accounts.
- Employees manually mark emails as sent.
- Employees manually record replies.
- The CRM generates follow-up reminders based on recorded information.

Do not implement Gmail or Outlook synchronization in the first release.

However, design the database so that authorized email integrations can be added later without major restructuring.

Do not claim that an email was delivered, opened, or replied to unless that information has been verified.

---

# 7. FOLLOW-UP AND PROGRESS TRACKING

The system should help employees avoid forgetting clients.

Every client profile should have a chronological activity timeline.

Possible events:

- Contact created.
- Meeting recorded.
- Follow-up drafted.
- Email marked as sent.
- Client response recorded.
- Quotation requested.
- Quotation sent.
- Sample requested.
- Meeting scheduled.
- Deal stage changed.
- Deal won or lost.

### Tasks

Each task should have:

- Title
- Description
- Associated client
- Assigned employee
- Due date
- Priority
- Status

The dashboard should automatically identify overdue tasks based on stored dates.

---

# 8. LEAD SOURCES

A contact may enter the CRM through:

- Exhibition
- Referral
- Outbound outreach
- Website inquiry
- Direct business meeting
- Other

Exhibitions are a source of contacts, not a separate event-management product in the MVP.

The system should allow an employee to record the exhibition name, date, and location where relevant.

---

# 9. BUYER DISCOVERY AND OUTREACH — FUTURE FEATURE

We also want the platform eventually to help export teams find potential buyers before exhibitions.

For example, a company could define its target country, product, and buyer type.

The platform could then help organize a list of relevant distributors or importers, prepare introductory emails, and track outreach progress.

However, this feature is **not part of the initial MVP**.

We first need input from marketing and export teams about target buyer profiles and reliable data sources.

Do not build automated buyer discovery, contact enrichment, or mass outreach yet.

For now, simply ensure the CRM architecture supports contacts created before, during, or after exhibitions.

---

# 10. RECOMMENDED TECH STACK

My proposed stack is:

**Frontend:** Next.js / React  
**Backend:** Next.js API routes or Node.js  
**Database:** Supabase PostgreSQL  
**Authentication:** Supabase Auth  
**Storage:** Supabase Storage  
**AI:** OpenAI API  
**Hosting:** Vercel  
**Styling:** Tailwind CSS

You may recommend alternatives if technically justified.

Use:

- UUID primary keys.
- Relational database design.
- Organization-level data isolation.
- Row-level security.
- Role-based authorization.
- Secure image storage.
- Server-side AI API calls.
- Environment variables.
- Input validation.
- Error handling.
- Audit logging.
- Database migrations.

---

# 11. DATABASE REQUIREMENTS

Design a relational schema supporting at least:

- organizations
- profiles
- memberships
- external_companies
- contacts
- interactions
- buyer_requirements
- deals
- tasks
- email_drafts
- attachments
- ai_proposals
- activity_logs

Important relationships:

- One organization has many employees.
- One organization has many external companies and contacts.
- One external company can have multiple contacts.
- One contact can have multiple interactions.
- One contact can have multiple opportunities.
- One interaction can have multiple buyer requirements.
- One contact can have multiple tasks and email drafts.
- Every important action should be traceable.

Store original employee notes separately from AI-generated summaries.

Preserve approval status and the identity of the approving employee.

Implement duplicate detection without automatically merging records.

---

# 12. SECURITY AND PRIVACY

This is a commercial application that will handle confidential business information and personal contact details.

Implement:

- Secure authentication.
- Role-based permissions.
- Multi-tenant database isolation.
- Private file storage.
- Secure API key management.
- File upload validation.
- Audit logs.
- Data export and deletion capabilities.
- Appropriate privacy and retention controls.
- Protection against prompt injection.
- Rate limiting and API cost controls.

Design for GDPR compliance where applicable.

Do not use customer data for unrelated purposes.

---

# 13. USER EXPERIENCE REQUIREMENTS

The software should feel modern, clean, and professional.

Avoid unnecessary complexity.

The most important design objective is:

**An export specialist should be able to capture a business card and organize a meeting in approximately one minute, assuming the information is available and the network is functioning.**

The interface must work well on smartphones.

Prioritize:

- Large, clear buttons.
- Simple navigation.
- Minimal data entry.
- Camera integration.
- Fast contact search.
- Editable AI results.
- Clear save confirmations.
- Easy access to follow-up tasks.

Preserve drafts if an upload or AI request fails.

---

# 14. MVP DEVELOPMENT PHASES

## Phase 1 — Foundation

Build:
- Authentication.
- Company registration.
- Multi-company architecture.
- Employee invitations.
- Roles and permissions.
- Main application layout.

## Phase 2 — Lead Capture

Build:
- Business-card upload.
- AI contact extraction.
- Meeting-note entry.
- AI meeting summaries.
- Human approval.
- Contact saving.
- Duplicate detection.

## Phase 3 — Client Management

Build:
- Client database.
- Client profiles.
- Interaction timeline.
- Search and filtering.
- Contact ownership.

## Phase 4 — Follow-ups

Build:
- AI email drafts.
- Tasks.
- Reminders.
- Manual email progress tracking.
- Sales pipeline.

## Phase 5 — Dashboard and Testing

Build:
- Manager dashboard.
- Employee dashboard.
- Mobile optimization.
- Security testing.
- Error handling.
- Pilot deployment.

---

# 15. MVP ACCEPTANCE CRITERIA

The MVP should not be considered complete until:

- [ ] A company can register and create its private workspace.
- [ ] Employees can be invited and assigned roles.
- [ ] Separate companies cannot access each other's data.
- [ ] Employees can photograph business cards on mobile.
- [ ] AI extracts supported contact information.
- [ ] AI organizes meeting notes into structured information.
- [ ] AI does not invent missing information.
- [ ] Employees can edit and approve extracted details.
- [ ] Duplicate contacts are identified for review.
- [ ] Client profiles are created and searchable.
- [ ] Multiple meetings can be linked to one client.
- [ ] AI can generate editable follow-up emails.
- [ ] Employees can record email and response statuses manually.
- [ ] Tasks and overdue reminders function correctly.
- [ ] Employees can update deal stages.
- [ ] Managers can view team activity and sales progress.
- [ ] Client relationship summaries reflect recorded information.
- [ ] Original notes are not lost when AI processing fails.
- [ ] The application works on mobile and desktop.
- [ ] The working MVP is deployed to a test environment.

---

# 16. WHAT I WANT YOU TO DO FIRST

Before writing large amounts of code, please:

**Step 1:** Review this entire product specification and identify any important missing requirements or architectural risks.

**Step 2:** Recommend the final technology stack and explain why.

**Step 3:** Design the complete database schema, including relationships, constraints, and multi-tenant security.

**Step 4:** Create a clear development roadmap divided into milestones and manageable coding tasks.

**Step 5:** Define the API endpoints, AI workflows, and structured output schemas.

**Step 6:** Identify any decisions that require clarification before implementation. Ask only questions that materially affect architecture or scope.

**Step 7:** Once the architecture is approved, begin implementing the project step by step.

For each implementation step:
- Explain what is being built.
- Provide production-quality code.
- Specify which files to create or modify.
- Include database migrations where necessary.
- Explain required environment variables.
- Provide commands to run the project.
- Include tests and verification steps.
- Identify dependencies on previous steps.

Do not skip authentication, authorization, database security, or error handling just to make the demo work.

Do not claim a feature has been implemented or tested unless it actually has been.

---

# 17. FINAL PRODUCT VISION

We want to build a platform that eventually becomes an essential tool for export departments.

The platform should help companies:

1. Capture more business opportunities.
2. Organize buyer information.
3. Follow up more consistently.
4. Track every client relationship.
5. Improve visibility into their sales pipeline.
6. Reduce administrative work through AI.

The first version should focus on proving that **AI-assisted contact capture and relationship tracking can make an export employee's daily work significantly easier**.

Build the foundation correctly so the platform can expand into buyer discovery, automated outreach, email integrations, and advanced analytics in future versions.

**Now begin with Step 1: Review the requirements, identify gaps, and propose the technical architecture and implementation roadmap.**