# AI Export CRM — Database Schema, Tenant-Key Strategy & RLS Architecture

**Status:** Phase 0 Discovery & Blueprint  
**Date:** 2026-11-29  
**Version:** 1.0.0  
**Authors:** Senior Product Architect, SaaS Engineer, Database Architect, Security Engineer

---

## 1. Executive Summary & Design Principles

The AI Export CRM persistence layer is built on **Supabase Managed PostgreSQL**. The schema is engineered to satisfy the demanding requirements of an enterprise multi-tenant B2B SaaS platform:

1. **Ironclad Multi-Tenancy:** Every tenant-scoped entity contains an immutable `organization_id` foreign key.
2. **Engine-Enforced Tenant Consistency:** Beyond simple foreign keys, relational integrity is protected via **Composite Foreign Keys** (`(organization_id, entity_id)`), mathematically preventing child records in Organization A from linking to parents in Organization B.
3. **Confirmed Visibility Model (Option B):** Active employees in an organization may view all contacts across the organization, but may edit **only contacts assigned to them**. Managers and Admins possess full management authority over all contacts within their organization.
4. **Append-Only Audit Histories:** Critical commercial events—including deal stage transitions, email statuses, and system mutations—are written to immutable append-only logs (`deal_stage_history`, `activity_logs`) that forbid UPDATE and DELETE operations.
5. **No Invented Data:** Unknown fields from business cards or meeting notes are stored strictly as `NULL`. Zero synthetic default values or fabricated confidence scores are permitted.

---

## 2. Complete Entity-Relationship Diagram (ERD)

```mermaid
erDiagram
    organizations ||--o{ memberships : has
    organizations ||--o{ invitations : issues
    organizations ||--o{ organization_settings : configures
    organizations ||--o{ external_companies : tracks
    organizations ||--o{ contacts : owns
    organizations ||--o{ deals : negotiates
    organizations ||--o{ tasks : assigns
    organizations ||--o{ email_drafts : prepares
    organizations ||--o{ attachments : stores
    organizations ||--o{ ai_proposals : processes
    organizations ||--o{ activity_logs : audits
    organizations ||--o{ notifications : dispatches

    profiles ||--o{ memberships : holds
    profiles ||--o{ contacts : assigned_to
    profiles ||--o{ deals : owns
    profiles ||--o{ tasks : assigned_to
    profiles ||--o{ activity_logs : acts
    profiles ||--o{ notifications : receives

    external_companies ||--o{ contacts : employs
    external_companies ||--o{ deals : participates
    external_companies ||--o{ interactions : involves

    contacts ||--o{ interactions : participates
    contacts ||--o{ buyer_requirements : specifies
    contacts ||--o{ deal_contacts : linked
    contacts ||--o{ tasks : references
    contacts ||--o{ email_drafts : targets

    deals ||--o{ deal_contacts : involves
    deals ||--o{ deal_stage_history : transitions
    deals ||--o{ tasks : generates
    deals ||--o{ email_drafts : associates

    interactions ||--o{ buyer_requirements : generates
    interactions ||--o{ attachments : includes
    interactions ||--o{ ai_proposals : triggers
    interactions ||--o{ email_drafts : informs

    attachments ||--o{ ai_proposals : analyzed_by

    organizations {
        uuid id PK
        text name
        text slug UK
        text website
        text country_code
        text logo_path
        timestamptz created_at
        timestamptz updated_at
    }

    profiles {
        uuid id PK "references auth.users.id"
        text full_name
        text avatar_path
        text timezone
        text locale
        timestamptz created_at
        timestamptz updated_at
    }

    memberships {
        uuid id PK
        uuid organization_id FK
        uuid user_id FK
        text role "admin | manager | employee"
        text status "active | suspended"
        timestamptz joined_at
        timestamptz created_at
    }

    invitations {
        uuid id PK
        uuid organization_id FK
        text email
        text role
        text token_hash UK
        timestamptz expires_at
        timestamptz accepted_at
        timestamptz revoked_at
        uuid invited_by FK
    }

    external_companies {
        uuid id PK
        uuid organization_id FK
        text name
        text website
        text country_code
        text city
        text industry
        timestamptz archived_at
    }

    contacts {
        uuid id PK
        uuid organization_id FK
        uuid external_company_id FK
        uuid assigned_to FK
        text full_name
        text job_title
        text email
        text phone
        text country_code
        text lead_source
        text exhibition_name
        text status
        timestamptz archived_at
    }

    interactions {
        uuid id PK
        uuid organization_id FK
        uuid contact_id FK
        uuid external_company_id FK
        text type "exhibition_meeting | direct_call | email"
        text original_notes
        text ai_summary
        timestamptz occurred_at
        uuid created_by FK
    }

    buyer_requirements {
        uuid id PK
        uuid organization_id FK
        uuid interaction_id FK
        uuid contact_id FK
        text product_name
        text packaging
        numeric quantity_value
        text quantity_unit
        text frequency
        boolean private_label
        numeric target_price_value
        text target_price_currency
        text commercial_request
    }

    deals {
        uuid id PK
        uuid organization_id FK
        uuid external_company_id FK
        uuid owner_user_id FK
        text name
        text stage "7 defined stages"
        numeric expected_value
        text currency_code
        text lost_reason
        timestamptz closed_at
    }

    deal_contacts {
        uuid deal_id PK,FK
        uuid contact_id PK,FK
        uuid organization_id FK
        text relationship_label
    }

    deal_stage_history {
        uuid id PK
        uuid organization_id FK
        uuid deal_id FK
        text previous_stage
        text new_stage
        uuid changed_by FK
        text reason
        timestamptz created_at
    }

    tasks {
        uuid id PK
        uuid organization_id FK
        uuid contact_id FK
        uuid deal_id FK
        uuid assigned_to FK
        text title
        timestamptz due_at
        text priority "low | medium | high | urgent"
        text status "pending | in_progress | completed | cancelled"
        timestamptz completed_at
    }

    email_drafts {
        uuid id PK
        uuid organization_id FK
        uuid contact_id FK
        uuid interaction_id FK
        text recipient_email
        text subject
        text body
        text status "draft | ready | manually_sent | reply_recorded"
        timestamptz manually_sent_at
        timestamptz reply_recorded_at
    }

    attachments {
        uuid id PK
        uuid organization_id FK
        uuid interaction_id FK
        text storage_bucket
        text storage_path
        text original_filename
        text mime_type
        bigint size_bytes
        uuid uploaded_by FK
    }

    ai_proposals {
        uuid id PK
        uuid organization_id FK
        uuid interaction_id FK
        uuid attachment_id FK
        text proposal_type
        text status "pending_review | approved | rejected | failed"
        jsonb proposed_output
        text model_identifier
        uuid approved_by FK
        timestamptz approved_at
    }

    activity_logs {
        uuid id PK
        uuid organization_id FK
        uuid actor_user_id FK
        text entity_type
        uuid entity_id
        text action
        jsonb metadata
        timestamptz created_at
    }

    notifications {
        uuid id PK
        uuid organization_id FK
        uuid recipient_user_id FK
        text title
        text message
        text link_url
        boolean is_read
        timestamptz created_at
    }

    organization_settings {
        uuid organization_id PK,FK
        text default_currency
        text default_timezone
        jsonb feature_flags
        timestamptz updated_at
    }
```

---

## 3. Tenant-Key Strategy & Composite Foreign Keys

### 3.1 The Cross-Tenant Reference Vulnerability
In standard single-column foreign key designs, table `deals` has `external_company_id UUID REFERENCES external_companies(id)`. If an attacker in Organization A submits a deal update referencing `external_company_id` belonging to Organization B, the database engine accepts it because the ID exists in the database. Application code must remember to validate that both records share the same tenant. If a developer misses this check in a single route, cross-tenant data corruption occurs.

### 3.2 The Composite Foreign Key Solution
To eliminate this risk, our architecture implements **Composite Foreign Keys**:
1. Every tenant table declares a composite unique key: `UNIQUE (organization_id, id)`.
2. Every child reference enforces composite foreign keys matching `organization_id`:
```sql
ALTER TABLE contacts
  ADD CONSTRAINT fk_contacts_external_company_tenant
  FOREIGN KEY (organization_id, external_company_id)
  REFERENCES external_companies (organization_id, id)
  ON DELETE SET NULL;
```
**Architectural Benefit:** It is physically impossible for a contact in Tenant A to reference a company in Tenant B at the PostgreSQL storage engine level. Even a buggy route handler or compromised API call is completely blocked by PostgreSQL constraint checks.

---

## 4. Complete Table DDL Specifications

```sql
-- Enable necessary extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================================================
-- 1. ORGANIZATIONS
-- ============================================================================
CREATE TABLE organizations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL CHECK (char_length(trim(name)) >= 2),
    slug TEXT NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9-]+$'),
    website TEXT,
    country_code VARCHAR(2),
    business_type TEXT,
    logo_path TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- 2. PROFILES (Extends auth.users)
-- ============================================================================
CREATE TABLE profiles (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    full_name TEXT NOT NULL,
    avatar_path TEXT,
    timezone TEXT NOT NULL DEFAULT 'UTC',
    locale TEXT NOT NULL DEFAULT 'en',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- 3. MEMBERSHIPS
-- ============================================================================
CREATE TABLE memberships (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    role TEXT NOT NULL CHECK (role IN ('admin', 'manager', 'employee')),
    status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'suspended')),
    joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (organization_id, user_id),
    UNIQUE (organization_id, id)
);

CREATE INDEX idx_memberships_user ON memberships (user_id, status);
CREATE INDEX idx_memberships_org_role ON memberships (organization_id, role);

-- ============================================================================
-- 4. INVITATIONS
-- ============================================================================
CREATE TABLE invitations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    email TEXT NOT NULL CHECK (email ~* '^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$'),
    role TEXT NOT NULL CHECK (role IN ('admin', 'manager', 'employee')),
    token_hash TEXT NOT NULL UNIQUE,
    expires_at TIMESTAMPTZ NOT NULL,
    accepted_at TIMESTAMPTZ,
    revoked_at TIMESTAMPTZ,
    invited_by UUID NOT NULL REFERENCES profiles(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (organization_id, id)
);

CREATE INDEX idx_invitations_lookup ON invitations (organization_id, email, token_hash)
WHERE accepted_at IS NULL AND revoked_at IS NULL;

-- ============================================================================
-- 5. EXTERNAL COMPANIES
-- ============================================================================
CREATE TABLE external_companies (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    name TEXT NOT NULL CHECK (char_length(trim(name)) >= 1),
    website TEXT,
    country_code VARCHAR(2),
    city TEXT,
    address TEXT,
    industry TEXT,
    notes TEXT,
    created_by UUID REFERENCES profiles(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    archived_at TIMESTAMPTZ,
    UNIQUE (organization_id, id)
);

CREATE INDEX idx_external_companies_org ON external_companies (organization_id, name)
WHERE archived_at IS NULL;

-- ============================================================================
-- 6. CONTACTS
-- ============================================================================
CREATE TABLE contacts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    external_company_id UUID,
    assigned_to UUID REFERENCES profiles(id) ON DELETE SET NULL,
    full_name TEXT NOT NULL CHECK (char_length(trim(full_name)) >= 1),
    job_title TEXT,
    email TEXT,
    phone TEXT,
    website TEXT,
    country_code VARCHAR(2),
    city TEXT,
    lead_source TEXT NOT NULL CHECK (lead_source IN ('exhibition', 'referral', 'outbound', 'website', 'direct_meeting', 'other')),
    lead_source_detail TEXT,
    exhibition_name TEXT,
    exhibition_date DATE,
    exhibition_location TEXT,
    status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'contacted', 'qualifying', 'active', 'inactive', 'archived')),
    notes TEXT,
    created_by UUID REFERENCES profiles(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    archived_at TIMESTAMPTZ,
    UNIQUE (organization_id, id),
    CONSTRAINT fk_contacts_company_tenant FOREIGN KEY (organization_id, external_company_id)
        REFERENCES external_companies (organization_id, id) ON DELETE SET NULL
);

CREATE INDEX idx_contacts_org_assigned ON contacts (organization_id, assigned_to) WHERE archived_at IS NULL;
CREATE INDEX idx_contacts_org_email ON contacts (organization_id, lower(email)) WHERE archived_at IS NULL;
CREATE INDEX idx_contacts_org_created ON contacts (organization_id, created_at DESC) WHERE archived_at IS NULL;

-- ============================================================================
-- 7. INTERACTIONS
-- ============================================================================
CREATE TABLE interactions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    contact_id UUID NOT NULL,
    external_company_id UUID,
    type TEXT NOT NULL CHECK (type IN ('exhibition_meeting', 'direct_meeting', 'phone_call', 'email', 'whatsapp', 'other')),
    occurred_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    location TEXT,
    exhibition_name TEXT,
    original_notes TEXT NOT NULL,
    ai_summary TEXT,
    created_by UUID NOT NULL REFERENCES profiles(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (organization_id, id),
    CONSTRAINT fk_interactions_contact_tenant FOREIGN KEY (organization_id, contact_id)
        REFERENCES contacts (organization_id, id) ON DELETE CASCADE,
    CONSTRAINT fk_interactions_company_tenant FOREIGN KEY (organization_id, external_company_id)
        REFERENCES external_companies (organization_id, id) ON DELETE SET NULL
);

CREATE INDEX idx_interactions_contact ON interactions (organization_id, contact_id, occurred_at DESC);

-- ============================================================================
-- 8. BUYER REQUIREMENTS
-- ============================================================================
CREATE TABLE buyer_requirements (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    interaction_id UUID NOT NULL,
    contact_id UUID NOT NULL,
    product_name TEXT NOT NULL,
    specifications TEXT,
    packaging TEXT,
    quantity_value NUMERIC(14,2),
    quantity_unit TEXT,
    frequency TEXT,
    private_label BOOLEAN DEFAULT FALSE,
    target_price_value NUMERIC(14,2),
    target_price_currency VARCHAR(3),
    commercial_request TEXT,
    missing_information TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (organization_id, id),
    CONSTRAINT fk_buyer_req_interaction_tenant FOREIGN KEY (organization_id, interaction_id)
        REFERENCES interactions (organization_id, id) ON DELETE CASCADE,
    CONSTRAINT fk_buyer_req_contact_tenant FOREIGN KEY (organization_id, contact_id)
        REFERENCES contacts (organization_id, id) ON DELETE CASCADE
);

CREATE INDEX idx_buyer_req_contact ON buyer_requirements (organization_id, contact_id);

-- ============================================================================
-- 9. DEALS
-- ============================================================================
CREATE TABLE deals (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    external_company_id UUID,
    owner_user_id UUID NOT NULL REFERENCES profiles(id),
    name TEXT NOT NULL CHECK (char_length(trim(name)) >= 1),
    stage TEXT NOT NULL CHECK (stage IN (
        'lead',
        'initial_contact',
        'requirements_defined',
        'quotation_sent',
        'sample_sent',
        'negotiation',
        'closed_won',
        'closed_lost'
    )),
    expected_value NUMERIC(14,2),
    currency_code VARCHAR(3) DEFAULT 'USD',
    expected_close_date DATE,
    description TEXT,
    lost_reason TEXT,
    created_by UUID NOT NULL REFERENCES profiles(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    closed_at TIMESTAMPTZ,
    UNIQUE (organization_id, id),
    CONSTRAINT fk_deals_company_tenant FOREIGN KEY (organization_id, external_company_id)
        REFERENCES external_companies (organization_id, id) ON DELETE SET NULL
);

CREATE INDEX idx_deals_org_stage ON deals (organization_id, stage, expected_close_date);
CREATE INDEX idx_deals_org_owner ON deals (organization_id, owner_user_id);

-- ============================================================================
-- 10. DEAL CONTACTS (Junction)
-- ============================================================================
CREATE TABLE deal_contacts (
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    deal_id UUID NOT NULL,
    contact_id UUID NOT NULL,
    relationship_label TEXT DEFAULT 'primary_contact',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (deal_id, contact_id),
    CONSTRAINT fk_deal_contacts_deal_tenant FOREIGN KEY (organization_id, deal_id)
        REFERENCES deals (organization_id, id) ON DELETE CASCADE,
    CONSTRAINT fk_deal_contacts_contact_tenant FOREIGN KEY (organization_id, contact_id)
        REFERENCES contacts (organization_id, id) ON DELETE CASCADE
);

-- ============================================================================
-- 11. DEAL STAGE HISTORY (Append-Only)
-- ============================================================================
CREATE TABLE deal_stage_history (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    deal_id UUID NOT NULL,
    previous_stage TEXT,
    new_stage TEXT NOT NULL,
    changed_by UUID NOT NULL REFERENCES profiles(id),
    reason TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (organization_id, id),
    CONSTRAINT fk_deal_stage_history_deal_tenant FOREIGN KEY (organization_id, deal_id)
        REFERENCES deals (organization_id, id) ON DELETE CASCADE
);

CREATE INDEX idx_deal_stage_history_deal ON deal_stage_history (organization_id, deal_id, created_at DESC);

-- ============================================================================
-- 12. TASKS
-- ============================================================================
CREATE TABLE tasks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    contact_id UUID,
    external_company_id UUID,
    deal_id UUID,
    assigned_to UUID NOT NULL REFERENCES profiles(id),
    created_by UUID NOT NULL REFERENCES profiles(id),
    title TEXT NOT NULL CHECK (char_length(trim(title)) >= 1),
    description TEXT,
    due_at TIMESTAMPTZ,
    priority TEXT NOT NULL DEFAULT 'medium' CHECK (priority IN ('low', 'medium', 'high', 'urgent')),
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'in_progress', 'completed', 'cancelled')),
    completed_at TIMESTAMPTZ,
    completed_by UUID REFERENCES profiles(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (organization_id, id),
    CONSTRAINT fk_tasks_contact_tenant FOREIGN KEY (organization_id, contact_id)
        REFERENCES contacts (organization_id, id) ON DELETE SET NULL,
    CONSTRAINT fk_tasks_company_tenant FOREIGN KEY (organization_id, external_company_id)
        REFERENCES external_companies (organization_id, id) ON DELETE SET NULL,
    CONSTRAINT fk_tasks_deal_tenant FOREIGN KEY (organization_id, deal_id)
        REFERENCES deals (organization_id, id) ON DELETE SET NULL
);

CREATE INDEX idx_tasks_org_assigned_due ON tasks (organization_id, assigned_to, due_at, status);

-- ============================================================================
-- 13. EMAIL DRAFTS
-- ============================================================================
CREATE TABLE email_drafts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    contact_id UUID,
    deal_id UUID,
    interaction_id UUID,
    created_by UUID NOT NULL REFERENCES profiles(id),
    owner_user_id UUID NOT NULL REFERENCES profiles(id),
    recipient_email TEXT NOT NULL,
    subject TEXT NOT NULL,
    body TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'ready', 'manually_sent', 'reply_recorded', 'archived')),
    manually_sent_at TIMESTAMPTZ,
    reply_recorded_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (organization_id, id),
    CONSTRAINT fk_email_drafts_contact_tenant FOREIGN KEY (organization_id, contact_id)
        REFERENCES contacts (organization_id, id) ON DELETE SET NULL,
    CONSTRAINT fk_email_drafts_deal_tenant FOREIGN KEY (organization_id, deal_id)
        REFERENCES deals (organization_id, id) ON DELETE SET NULL,
    CONSTRAINT fk_email_drafts_interaction_tenant FOREIGN KEY (organization_id, interaction_id)
        REFERENCES interactions (organization_id, id) ON DELETE SET NULL
);

CREATE INDEX idx_email_drafts_org_owner ON email_drafts (organization_id, owner_user_id, status);

-- ============================================================================
-- 14. ATTACHMENTS
-- ============================================================================
CREATE TABLE attachments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    interaction_id UUID,
    contact_id UUID,
    storage_bucket TEXT NOT NULL DEFAULT 'business-cards',
    storage_path TEXT NOT NULL,
    original_filename TEXT NOT NULL,
    mime_type TEXT NOT NULL,
    size_bytes BIGINT NOT NULL CHECK (size_bytes > 0 AND size_bytes <= 10485760), -- 10MB
    uploaded_by UUID NOT NULL REFERENCES profiles(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (organization_id, id),
    CONSTRAINT fk_attachments_interaction_tenant FOREIGN KEY (organization_id, interaction_id)
        REFERENCES interactions (organization_id, id) ON DELETE SET NULL,
    CONSTRAINT fk_attachments_contact_tenant FOREIGN KEY (organization_id, contact_id)
        REFERENCES contacts (organization_id, id) ON DELETE SET NULL
);

-- ============================================================================
-- 15. AI PROPOSALS
-- ============================================================================
CREATE TABLE ai_proposals (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    created_by UUID NOT NULL REFERENCES profiles(id),
    interaction_id UUID,
    attachment_id UUID,
    proposal_type TEXT NOT NULL CHECK (proposal_type IN ('business_card_extract', 'meeting_organize', 'email_draft', 'relationship_summary')),
    status TEXT NOT NULL DEFAULT 'pending_review' CHECK (status IN ('pending_review', 'approved', 'rejected', 'failed', 'expired')),
    proposed_output JSONB NOT NULL,
    model_identifier TEXT NOT NULL,
    prompt_version TEXT NOT NULL,
    approved_by UUID REFERENCES profiles(id),
    approved_at TIMESTAMPTZ,
    rejected_by UUID REFERENCES profiles(id),
    rejected_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (organization_id, id),
    CONSTRAINT fk_ai_proposals_attachment_tenant FOREIGN KEY (organization_id, attachment_id)
        REFERENCES attachments (organization_id, id) ON DELETE SET NULL
);

CREATE INDEX idx_ai_proposals_lookup ON ai_proposals (organization_id, created_by, status);

-- ============================================================================
-- 16. ACTIVITY LOGS (Append-Only)
-- ============================================================================
CREATE TABLE activity_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    actor_user_id UUID REFERENCES profiles(id) ON DELETE SET NULL,
    entity_type TEXT NOT NULL,
    entity_id UUID NOT NULL,
    action TEXT NOT NULL,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (organization_id, id)
);

CREATE INDEX idx_activity_logs_org_entity ON activity_logs (organization_id, entity_type, entity_id, created_at DESC);

-- ============================================================================
-- 17. NOTIFICATIONS
-- ============================================================================
CREATE TABLE notifications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    recipient_user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    message TEXT NOT NULL,
    link_url TEXT,
    is_read BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (organization_id, id)
);

CREATE INDEX idx_notifications_recipient ON notifications (organization_id, recipient_user_id, is_read, created_at DESC);

-- ============================================================================
-- 18. ORGANIZATION SETTINGS
-- ============================================================================
CREATE TABLE organization_settings (
    organization_id UUID PRIMARY KEY REFERENCES organizations(id) ON DELETE CASCADE,
    default_currency VARCHAR(3) NOT NULL DEFAULT 'USD',
    default_timezone TEXT NOT NULL DEFAULT 'UTC',
    feature_flags JSONB NOT NULL DEFAULT '{}'::jsonb,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
```

---

## 5. Row-Level Security (RLS) Permission Matrix

The table below defines the authorization truth table across roles and operations:

| Table | Operation | Anon | Employee | Manager | Admin | Policy Logic |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| `organizations` | SELECT | ❌ | ✅ Own Org | ✅ Own Org | ✅ Own Org | `id IN (SELECT organization_id FROM memberships WHERE user_id = auth.uid() AND status = 'active')` |
| `organizations` | UPDATE | ❌ | ❌ | ❌ | ✅ Own Org | Only Admin role in membership |
| `profiles` | SELECT | ❌ | ✅ Same Org | ✅ Same Org | ✅ Same Org | Members share profile visibility within common organization |
| `profiles` | UPDATE | ❌ | ✅ Self Only | ✅ Self Only | ✅ Self Only | `id = auth.uid()` |
| `memberships` | SELECT | ❌ | ✅ Same Org | ✅ Same Org | ✅ Same Org | View team members in active organization |
| `memberships` | INSERT/UPDATE/DELETE | ❌ | ❌ | ❌ | ✅ Admin | Only Admin can manage team membership and roles |
| `invitations` | SELECT/INSERT/DELETE | ❌ | ❌ | ❌ | ✅ Admin | Admin manages workspace invitations |
| `contacts` | SELECT | ❌ | ✅ All Org (Option B) | ✅ All Org | ✅ All Org | Active members see all contacts in their organization |
| `contacts` | INSERT | ❌ | ✅ Assigned to Self | ✅ Any Member | ✅ Any Member | Employee sets `assigned_to = auth.uid()`; Mgr/Admin can set any member |
| `contacts` | UPDATE | ❌ | ✅ Assigned to Self | ✅ All Org | ✅ All Org | Employee cannot edit unassigned contacts or alter `organization_id` |
| `contacts` | DELETE (Soft) | ❌ | ❌ | ✅ All Org | ✅ All Org | Archival restricted to Managers and Admins |
| `interactions` | SELECT | ❌ | ✅ All Org | ✅ All Org | ✅ All Org | Visible to all active organization members |
| `interactions` | INSERT | ❌ | ✅ All Org | ✅ All Org | ✅ All Org | Any employee can record an interaction for a contact |
| `interactions` | UPDATE | ❌ | ✅ Created By Self | ✅ All Org | ✅ All Org | Employees edit own notes; Mgr/Admin edit all |
| `deals` | SELECT | ❌ | ✅ All Org | ✅ All Org | ✅ All Org | Visible to all active organization members |
| `deals` | INSERT | ❌ | ✅ Own Deals | ✅ All Org | ✅ All Org | Assigned deal owner or manager/admin |
| `deals` | UPDATE | ❌ | ✅ Own Deals | ✅ All Org | ✅ All Org | Employee updates owned deals; Mgr/Admin updates all |
| `deal_stage_history` | SELECT | ❌ | ✅ All Org | ✅ All Org | ✅ All Org | Visible to all active organization members |
| `deal_stage_history` | INSERT | ❌ | ✅ Authorized Deal Editor | ✅ All Org | ✅ All Org | Append-only via authorized stage movement |
| `deal_stage_history` | UPDATE/DELETE | ❌ | ❌ | ❌ | ❌ | **FORBIDDEN (Append-only immutable audit trail)** |
| `tasks` | SELECT | ❌ | ✅ All Org | ✅ All Org | ✅ All Org | Team-wide operational visibility |
| `tasks` | INSERT | ❌ | ✅ Assigned to Self | ✅ Any Member | ✅ Any Member | Employees create own tasks; Managers assign team |
| `tasks` | UPDATE | ❌ | ✅ Assignee Status | ✅ All Org | ✅ All Org | Assignee can update status/completion; Manager updates all |
| `email_drafts` | SELECT | ❌ | ✅ Owned/Created | ✅ All Org | ✅ All Org | Employee sees own drafts; Managers see team drafts |
| `email_drafts` | UPDATE | ❌ | ✅ Owner/Creator | ✅ All Org | ✅ All Org | Modify draft content and manual sent/reply statuses |
| `attachments` | SELECT | ❌ | ✅ All Org | ✅ All Org | ✅ All Org | Tenant-scoped attachment metadata |
| `attachments` | INSERT | ❌ | ✅ All Org | ✅ All Org | ✅ All Org | Must be authenticated active member of organization |
| `ai_proposals` | SELECT | ❌ | ✅ Created By Self | ✅ All Org | ✅ All Org | Creator reviews own extraction proposals; Mgr reviews all |
| `ai_proposals` | UPDATE | ❌ | ✅ Creator (Review) | ✅ All Org | ✅ All Org | Creator or Manager approves/rejects proposal |
| `activity_logs` | SELECT | ❌ | ✅ Role-Scoped | ✅ All Org | ✅ All Org | Read-only audit log |
| `activity_logs` | INSERT/UPDATE/DELETE | ❌ | ❌ | ❌ | ❌ | **FORBIDDEN to normal users (Engine triggers & server use-cases only)** |

---

## 6. Concrete PostgreSQL RLS Policies DDL

```sql
-- Enable RLS across all tenant tables
ALTER TABLE organizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE memberships ENABLE ROW LEVEL SECURITY;
ALTER TABLE invitations ENABLE ROW LEVEL SECURITY;
ALTER TABLE external_companies ENABLE ROW LEVEL SECURITY;
ALTER TABLE contacts ENABLE ROW LEVEL SECURITY;
ALTER TABLE interactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE buyer_requirements ENABLE ROW LEVEL SECURITY;
ALTER TABLE deals ENABLE ROW LEVEL SECURITY;
ALTER TABLE deal_contacts ENABLE ROW LEVEL SECURITY;
ALTER TABLE deal_stage_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE email_drafts ENABLE ROW LEVEL SECURITY;
ALTER TABLE attachments ENABLE ROW LEVEL SECURITY;
ALTER TABLE ai_proposals ENABLE ROW LEVEL SECURITY;
ALTER TABLE activity_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE organization_settings ENABLE ROW LEVEL SECURITY;

-- Security Definer Helper Function: Get user's active organization IDs
CREATE OR REPLACE FUNCTION get_user_org_ids()
RETURNS SETOF UUID
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
STABLE
AS $$
    SELECT organization_id
    FROM memberships
    WHERE user_id = auth.uid()
      AND status = 'active';
$$;

-- Security Definer Helper Function: Check user role in organization
CREATE OR REPLACE FUNCTION has_org_role(org_id UUID, required_roles TEXT[])
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
STABLE
AS $$
    SELECT EXISTS (
        SELECT 1
        FROM memberships
        WHERE user_id = auth.uid()
          AND organization_id = org_id
          AND status = 'active'
          AND role = ANY(required_roles)
    );
$$;

-- ============================================================================
-- CONTACTS RLS POLICIES (Implementing Confirmed Option B)
-- ============================================================================

-- 1. SELECT: Active member can view all contacts in own organization
CREATE POLICY contacts_select_policy ON contacts
FOR SELECT
TO authenticated
USING (organization_id IN (SELECT get_user_org_ids()));

-- 2. INSERT: Active member can insert; employees must assign to themselves
CREATE POLICY contacts_insert_policy ON contacts
FOR INSERT
TO authenticated
WITH CHECK (
    organization_id IN (SELECT get_user_org_ids())
    AND (
        has_org_role(organization_id, ARRAY['admin', 'manager'])
        OR assigned_to = auth.uid()
    )
);

-- 3. UPDATE: Managers/Admins can update any; Employees update ONLY assigned contacts
CREATE POLICY contacts_update_policy ON contacts
FOR UPDATE
TO authenticated
USING (
    organization_id IN (SELECT get_user_org_ids())
    AND (
        has_org_role(organization_id, ARRAY['admin', 'manager'])
        OR assigned_to = auth.uid()
    )
)
WITH CHECK (
    organization_id IN (SELECT get_user_org_ids())
    AND (
        has_org_role(organization_id, ARRAY['admin', 'manager'])
        OR assigned_to = auth.uid()
    )
);

-- 4. DELETE: Only Admins and Managers can delete/archive contacts
CREATE POLICY contacts_delete_policy ON contacts
FOR DELETE
TO authenticated
USING (
    organization_id IN (SELECT get_user_org_ids())
    AND has_org_role(organization_id, ARRAY['admin', 'manager'])
);

-- ============================================================================
-- DEAL STAGE HISTORY (Append-Only Enforcement)
-- ============================================================================

CREATE POLICY deal_stage_history_select_policy ON deal_stage_history
FOR SELECT
TO authenticated
USING (organization_id IN (SELECT get_user_org_ids()));

CREATE POLICY deal_stage_history_insert_policy ON deal_stage_history
FOR INSERT
TO authenticated
WITH CHECK (
    organization_id IN (SELECT get_user_org_ids())
    AND changed_by = auth.uid()
);

-- Note: NO UPDATE or DELETE policies are declared for deal_stage_history.
-- By default in PostgreSQL, missing policies deny the operation.

-- ============================================================================
-- STORAGE RLS (storage.objects in Supabase)
-- ============================================================================

-- Bucket: 'business-cards' (Private)
-- Object path convention: {organization_id}/{year}/{month}/{filename}

CREATE POLICY storage_business_cards_select ON storage.objects
FOR SELECT
TO authenticated
USING (
    bucket_id = 'business-cards'
    AND (storage.foldername(name))[1]::uuid IN (SELECT get_user_org_ids())
);

CREATE POLICY storage_business_cards_insert ON storage.objects
FOR INSERT
TO authenticated
WITH CHECK (
    bucket_id = 'business-cards'
    AND (storage.foldername(name))[1]::uuid IN (SELECT get_user_org_ids())
);
```
