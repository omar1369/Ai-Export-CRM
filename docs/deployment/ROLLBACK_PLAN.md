# AI Export CRM — Emergency Rollback Plan

This document establishes the incident triggers, technical rollback procedures, database compensation steps, and post-rollback verification protocols for **AI Export CRM**.

---

## 1. Rollback Trigger Criteria

An immediate rollback is mandatory if any of the following conditions occur post-deployment:

1. **Security Vulnerability:** Any cross-tenant data leakage, failure of Option B contact edit boundaries, or unauthorized privilege escalation detected.
2. **Authentication Outage:** Users are unable to register, sign in, or exchange session cookies (HTTP 500 on `/api/auth/*` or `/login`).
3. **Core Workflow Failure:** Critical breakage in the Quick Lead Capture flow (`/app/capture/new`), draft approval transaction, or task/deal status management.
4. **Elevated Error Rates:** HTTP 5xx error rate exceeding 1% of total requests over a sustained 5-minute window.
5. **Database Deadlocks or Performance Saturation:** Severe query latency spikes or pool exhaustion post-migration.

---

## 2. Application Layer Rollback (Vercel)

Vercel provides immutable deployment artifacts, enabling instant traffic switching to a prior healthy deployment without rebuilding.

### 2.1 Instant Deployment Rollback (GUI)
1. Log in to the [Vercel Dashboard](https://vercel.com).
2. Select the **AI Export CRM** project.
3. Navigate to the **Deployments** tab.
4. Locate the last known healthy deployment (marked with a green checkmark).
5. Click the three dots menu (`...`) next to that deployment and select **Instant Rollback** (or **Promote to Production**).
6. Confirm the promotion. Traffic shifts instantly (< 30 seconds) at the edge.

### 2.2 Instant Rollback via Vercel CLI
If automated CI/CD or CLI access is available:

```bash
# List recent deployments to find the healthy deployment ID
vercel ls --prod

# Instantly assign the healthy deployment to the production alias
vercel alias set [PREVIOUS-HEALTHY-DEPLOYMENT-URL] [PRODUCTION-DOMAIN]
```

### 2.3 Git Branch Revert (Permanent Fix)
To synchronize the Git repository with the rolled-back state:

```bash
# Revert the faulty commit on main
git revert HEAD -m 1 --no-edit
git push origin main
```

---

## 3. Database Layer Rollback

Because database schema migrations may alter column structures or constraints, database rollbacks must be handled with care to preserve newly created customer tenant data.

### 3.1 Non-Destructive Migrations (Additive Changes)
If the failed release introduced only additive schema changes (e.g. new nullable columns, new indexes, new tables):
- **Action:** Retain the database migration in place while rolling back the application code on Vercel. Because Next.js server components and Route Handlers query only known fields, additive database columns will not break older application code.
- **Verification:** Execute `supabase/tests/20261129000002_test_rls_tenancy.sql` to confirm RLS policies remain intact.

### 3.2 Destructive Migrations or Schema Defects
If a migration introduced a malformed constraint, flawed RLS policy, or invalid trigger:

1. **Apply Targeted Hotfix Migration:**  
   Write a forward-compensating SQL migration rather than running destructive table drops (e.g. `ALTER TABLE ... DROP CONSTRAINT ...`, `DROP POLICY ...; CREATE POLICY ...`).
2. **Execute Point-in-Time Recovery (PITR):**  
   If data corruption or catastrophic constraint failure occurred, initiate PITR restore via Supabase Dashboard to the timestamp immediately preceding the migration (See [`docs/deployment/BACKUP_AND_RESTORE.md`](file:///d:/Omar/Ai%20Engineer/Projects/Projects/Ai_Export_CRM/docs/deployment/BACKUP_AND_RESTORE.md)).

---

## 4. Post-Rollback Health Verification

Immediately following a rollback, execute this 5-minute health check:

1. **Public Site:** Verify `/` and `/login` respond with HTTP 200.
2. **Session Verification:** Sign in with a test pilot account; verify session cookie sets and `/app/dashboard` loads without redirection loops.
3. **Option B Contact Check:** Open `/app/contacts`; verify contact listing and verify edit permissions on assigned vs unassigned contacts.
4. **Quick Capture Check:** Open `/app/capture/new`; confirm form loads and camera/picker controls respond.
5. **Error Telemetry:** Inspect Vercel Runtime Logs and Supabase Postgres Logs; confirm 5xx errors have subsided to 0.

---

## 5. Incident Communication & Retrospective

1. **Notify Pilot Stakeholders:** Send immediate status update to pilot administrators explaining the rollback and advising that service has been restored to the stable version.
2. **Preserve Incident Logs:** Export Vercel runtime logs, client error digests, and Supabase database telemetry for post-mortem analysis.
3. **Conduct Root Cause Analysis (RCA):** Document findings in `docs/IMPLEMENTATION_LOG.md` before scheduling a remediation release.
