# AI Export CRM — Staging & Production Deployment Runbook

This runbook outlines the exact sequence of technical operations required to deploy **AI Export CRM** to staging and production environments on Vercel and Supabase.

---

## 1. Prerequisites & Access Requirements

Before executing deployment, ensure you possess:
1. **Vercel Account:** Permission to create/manage projects and configure Environment Variables.
2. **Supabase Account:** Dedicated project instance for Staging / Production with Database Administrator (SQL Editor / CLI) access.
3. **OpenAI Account:** API Key with tier access to `gpt-4o-mini` (and optional `gpt-4o`).
4. **Git Repository Access:** Write access to the repository to trigger CI/CD pipelines.

---

## 2. Phase 1: Database Migration Execution (Supabase)

All database schema migrations, indexes, constraints, composite foreign keys, and Row-Level Security (RLS) policies must be executed in exact sequential order.

### 2.1 Sequential Migration Application Order

Connect to your target Supabase project via the **SQL Editor** or run via Supabase CLI (`supabase db push` / `psql`):

1. **Migration 1: Multi-Tenant Core & Auth**  
   File: [`supabase/migrations/20261129000001_auth_and_tenancy.sql`](file:///d:/Omar/Ai%20Engineer/Projects/Projects/Ai_Export_CRM/supabase/migrations/20261129000001_auth_and_tenancy.sql)  
   *Provisions:* `organizations`, `organization_settings`, `profiles`, `memberships`, `invitations`, helper functions (`get_user_org_ids`, `has_org_role`), audit triggers, and base RLS.

2. **Migration 2: CRM Entities & AI Proposals**  
   File: [`supabase/migrations/20261129000003_entities_and_proposals.sql`](file:///d:/Omar/Ai%20Engineer/Projects/Projects/Ai_Export_CRM/supabase/migrations/20261129000003_entities_and_proposals.sql)  
   *Provisions:* `external_companies`, `contacts` (Option B access rules), `interactions`, `buyer_requirements`, `tasks`, `attachments`, `ai_proposals`, and composite foreign keys enforcing tenant boundaries.

3. **Migration 3: Email Drafts & Manual Tracking**  
   File: [`supabase/migrations/20261129000004_email_drafts_and_tracking.sql`](file:///d:/Omar/Ai%20Engineer/Projects/Projects/Ai_Export_CRM/supabase/migrations/20261129000004_email_drafts_and_tracking.sql)  
   *Provisions:* `email_drafts`, `email_draft_versions`, `email_activity_events`, and tenant RLS policies.

4. **Migration 4: Deals, Pipeline & Stage History**  
   File: [`supabase/migrations/20261129000005_deals_and_pipeline.sql`](file:///d:/Omar/Ai%20Engineer/Projects/Projects/Ai_Export_CRM/supabase/migrations/20261129000005_deals_and_pipeline.sql)  
   *Provisions:* `deals` (7 approved stages), `deal_contacts` (junction table), and append-only `deal_stage_history` (no UPDATE or DELETE policies).

5. **Migration 5: Notifications & User Preferences**  
   File: [`supabase/migrations/20261129000006_notifications_and_preferences.sql`](file:///d:/Omar/Ai%20Engineer/Projects/Projects/Ai_Export_CRM/supabase/migrations/20261129000006_notifications_and_preferences.sql)  
   *Provisions:* `notifications` table, `profiles.preferences` JSONB column, and recipient-scoped RLS policies.

### 2.2 In-Database RLS Verification Suite

Immediately after running the migrations, execute the automated SQL verification suite in the Supabase SQL Editor:

File: [`supabase/tests/20261129000002_test_rls_tenancy.sql`](file:///d:/Omar/Ai%20Engineer/Projects/Projects/Ai_Export_CRM/supabase/tests/20261129000002_test_rls_tenancy.sql)

*Validates:*
- Cross-tenant organization denial.
- Cross-tenant settings denial.
- Cross-tenant membership denial.
- Role-based restriction: Employee denied from updating organization settings.
- Role-based permission: Admin permitted to update organization settings.
- Profile boundary: User denied from modifying another user's profile.
- Automated rollback: Rolls back test seed data cleanly after asserting all 6 checks.

---

## 3. Phase 2: Private Storage Bucket Setup

1. In Supabase Dashboard, navigate to **Storage -> New Bucket**.
2. **Bucket Name:** `business-cards`
3. **Public Bucket:** Toggle to **OFF (Private)**.
4. **File Size Limit:** `10 MB` (10485760 bytes).
5. **Allowed MIME Types:** `image/jpeg, image/png, image/webp`.
6. **Storage Policies:** Apply tenant-scoped storage policies ensuring only authenticated organization members can insert or retrieve signed URLs matching `${organization_id}/*`.

---

## 4. Phase 3: Supabase Authentication Configuration

1. In Supabase Dashboard, navigate to **Authentication -> URL Configuration**.
2. **Site URL:**
   - Staging: `https://<staging-project>.vercel.app`
   - Production: `https://<supplied-domain>`
3. **Redirect URLs:** Add the required callbacks and wildcards:
   ```text
   https://*.vercel.app/auth/callback
   https://*.vercel.app/auth/confirm
   https://*.vercel.app/reset-password
   https://*.vercel.app/app*
   ```
4. **Email Auth:** Ensure Email Provider is **Enabled**. Confirm whether email confirmations are required for your staging pilot tier.

---

## 5. Phase 4: Vercel Project Configuration & Deployment

### 5.1 Project Setup
1. In Vercel Dashboard, select **Add New... -> Project**.
2. Import the `Ai_Export_CRM` Git repository.
3. **Framework Preset:** `Next.js`
4. **Root Directory:** `./`
5. **Build Command:** `npm run build`
6. **Output Directory:** `.next`
7. **Install Command:** `npm install`

### 5.2 Environment Variable Injection
Under **Project Settings -> Environment Variables**, configure the variables specified in [`docs/deployment/ENVIRONMENT_MATRIX.md`](file:///d:/Omar/Ai%20Engineer/Projects/Projects/Ai_Export_CRM/docs/deployment/ENVIRONMENT_MATRIX.md):

* `NEXT_PUBLIC_APP_URL`
* `NEXT_PUBLIC_SUPABASE_URL`
* `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
* `NEXT_PUBLIC_SUPABASE_ANON_KEY`
* `SUPABASE_SERVICE_ROLE_KEY` (Server Only)
* `OPENAI_API_KEY` (Server Only)
* `OPENAI_MODEL` (`gpt-4o-mini`)
* `CONTACT_FORM_DESTINATION` (Optional)

### 5.3 Staging / Preview Release
1. Push to your staging or feature branch.
2. Vercel automatically creates a Preview Deployment.
3. Review deployment build logs; ensure 0 build warnings and 0 compilation errors across all 44 routes.

---

## 6. Phase 5: Post-Deployment Smoke Verification Checklist

After deployment succeeds, perform this end-to-end smoke verification using an isolated **Test Pilot Organization**:

- [ ] **Public Site Health:** Visit `/`, `/features`, `/pricing`, `/contact`, `/terms`, `/privacy`. Ensure layouts render, branding is consistent, and links navigate without 404s.
- [ ] **Contact Form Submission:** Submit an inquiry on `/contact`; verify 200 response with inquiry ID and rate-limiting enforcement on repeated submissions.
- [ ] **Workspace Creation:** Register at `/register` with a pilot organization name (e.g. `Pilot Trade Corp`); verify atomic creation of organization, profile, and admin membership.
- [ ] **Team Invitation:** As Admin, navigate to `/app/team`, click "Invite Member", and generate a 7-day cryptographic invite token. Verify acceptance via `/invite/[token]`.
- [ ] **Option B Contact Permissions:**
  - Create a contact assigned to Admin.
  - Log in as Employee: Verify contact is visible in `/app/contacts`.
  - Attempt edit as Employee: Verify edit button is hidden or disabled and API rejects modification with 403 Forbidden.
- [ ] **Quick Lead Capture:** On `/app/capture/new`, upload a sample business card and enter raw meeting notes. Verify draft save, structured extraction, review screen, and human approval transaction creating contact, company, interaction, and tasks.
- [ ] **Deal Pipeline:** Create a deal in `/app/pipeline`; verify 7-stage Kanban board. Move stage to "Quotation Requested" and verify immutable entry in `deal_stage_history`.
- [ ] **Follow-ups & Email Drafts:** Open `/app/follow-ups`; verify task buckets. In `/app/email-drafts`, generate an AI draft, verify uppercase placeholders (`[Specify Price FOB Port]`), test "Mark as Sent", and "Record Reply".
- [ ] **Workspace Settings:** Update timezone and theme in `/app/settings`; verify immediate persistence across sessions.
- [ ] **Error Boundary & 404:** Visit a nonexistent route (`/app/nonexistent-route-check`); verify branded 404 page renders cleanly with "Go to Workspace" CTA.
