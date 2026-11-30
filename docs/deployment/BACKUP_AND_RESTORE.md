# AI Export CRM — Backup, Disaster Recovery & Restore Procedures

This document outlines the backup policies, point-in-time recovery mechanisms, storage snapshot procedures, and step-by-step restoration workflows for **AI Export CRM**.

---

## 1. Backup Strategy Overview

| Asset | Mechanism | Frequency | Retention Period | Storage Location |
| :--- | :--- | :--- | :--- | :--- |
| **PostgreSQL Database** | Supabase Automated Physical Backups & WAL Archiving (PITR) | Continuous WAL / Daily Physical Snapshots | 7–30 Days (Tier dependent) | Supabase Encrypted Cloud Vault |
| **Logical Schema & DDL** | Git Version Controlled SQL Migrations (`supabase/migrations/`) | Every deployment / Commit | Permanent (Git history) | GitHub Private Repository |
| **Private File Storage** | Supabase Storage Object Replication / Nightly Sync | Nightly | 30 Days | Encrypted S3-compatible Cold Storage |
| **Tenant CRM Configurations** | Organization Settings & Preferences Tables | Included in Database Snapshots | Identical to DB | Supabase PostgreSQL |

---

## 2. On-Demand Logical Database Backup (`pg_dump`)

Prior to performing major version upgrades or executing database schema changes, take an on-demand logical backup of the PostgreSQL database:

### 2.1 Generating a Logical Backup
Execute using PostgreSQL client tools against your Supabase connection string:

```bash
# Set your Supabase connection string (Available in Supabase Settings -> Database)
# Format: postgresql://postgres:[PASSWORD]@[HOST]:[PORT]/postgres
export DATABASE_URL="postgresql://postgres:[YOUR-PASSWORD]@[YOUR-HOST]:5432/postgres"

# Execute compressed custom-format pg_dump
pg_dump \
  --dbname="$DATABASE_URL" \
  --format=custom \
  --no-owner \
  --no-privileges \
  --file="backup_ai_export_crm_$(date +%Y%m%d_%H%M%S).dump"

# Verify backup file size and integrity
ls -lh backup_ai_export_crm_*.dump
```

### 2.2 Schema-Only Backup
To export only the table DDL, constraints, and RLS policies without tenant data:

```bash
pg_dump \
  --dbname="$DATABASE_URL" \
  --schema-only \
  --no-owner \
  --file="schema_only_$(date +%Y%m%d_%H%M%S).sql"
```

---

## 3. Database Restoration Procedure

### 3.1 Point-in-Time Recovery (PITR)
If an accidental data corruption or catastrophic migration failure occurs on a Supabase Pro/Team tier project with PITR enabled:

1. Navigate to the **Supabase Dashboard -> Settings -> Database -> Backups**.
2. Select **Point-in-Time Recovery**.
3. Choose the target restoration timestamp (down to the exact second prior to the incident).
4. Review the target database cluster parameters.
5. Click **Confirm Restore**. Supabase provisions a restored database instance while preserving the current instance for forensic comparison.

### 3.2 Restoring from a Logical Dump (`pg_restore`)
To restore an on-demand logical dump into a staging or recovery database:

```bash
# Restore custom-format dump into target database
pg_restore \
  --dbname="$TARGET_DATABASE_URL" \
  --clean \
  --if-exists \
  --no-owner \
  --no-privileges \
  "backup_ai_export_crm_YYYYMMDD_HHMMSS.dump"

# Re-run tenancy and RLS verification suite immediately
psql -d "$TARGET_DATABASE_URL" -f "supabase/tests/20261129000002_test_rls_tenancy.sql"
```

---

## 4. Private Storage Bucket Backup (`business-cards`)

The `business-cards` bucket contains uploaded business card photos and document attachments organized by organization ID: `${organization_id}/${year}/${month}/${uuid}.${ext}`.

### 4.1 Syncing Storage Objects via S3-Compatible API
Supabase Storage exposes an S3-compatible API. Use AWS CLI or rclone to synchronize private bucket objects:

```bash
# Configure S3 endpoint credentials for Supabase Storage
export AWS_ACCESS_KEY_ID="[SUPABASE-PROJECT-REF]"
export AWS_SECRET_ACCESS_KEY="[SUPABASE-S3-SECRET]"
export AWS_ENDPOINT_URL="https://[YOUR-PROJECT-REF].supabase.co/storage/v1/s3"

# Mirror bucket contents to offsite encrypted storage
aws s3 sync s3://business-cards ./storage_backups/business-cards-$(date +%Y%m%d) \
  --endpoint-url="$AWS_ENDPOINT_URL"
```

---

## 5. Recovery Objectives (RPO & RTO)

* **Recovery Point Objective (RPO):**
  - **With PITR:** Maximum 5 minutes of data loss (WAL replay).
  - **With Daily Backups:** Maximum 24 hours of data loss.
* **Recovery Time Objective (RTO):**
  - **Database Cluster Restore (PITR):** 15–30 minutes.
  - **Logical Dump Restore (`pg_restore`):** Under 15 minutes for databases under 50GB.
  - **Vercel Frontend Rollback:** Instant (< 60 seconds via Vercel Dashboard).
