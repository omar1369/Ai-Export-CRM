# ADR-0002: Multi-Tenant Data Isolation, Tenant-Key Strategy & Composite Foreign Keys

**Status:** Accepted  
**Date:** 2026-11-29  
**Deciders:** Database Architect, Security Engineer, Senior SaaS Architect

---

## Context
In a multi-company B2B SaaS platform, cross-tenant data leakage is a catastrophic, business-ending vulnerability. Standard multi-tenant architectures relying solely on application-level filtering (`WHERE organization_id = ...`) fail when developers omit the clause in a single query. Furthermore, simple single-column foreign keys (`contact_id REFERENCES contacts(id)`) allow an attacker in Organization A to reference entities belonging to Organization B.

## Decision
We enforce multi-tenancy at the database storage engine layer using two complementary mechanisms:
1. **Mandatory Tenant Scoping & PostgreSQL RLS:** Every tenant-owned table contains `organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE`. Row Level Security (RLS) is enabled on 100% of tenant tables. Every query runs under the authenticated user context (`auth.uid()`), verified via security-definer helper functions (`get_user_org_ids()`).
2. **Composite Foreign Keys for Cross-Tenant Integrity:** Every tenant table declares `UNIQUE (organization_id, id)`. Relational foreign keys between tenant entities MUST be composite, referencing `(organization_id, parent_id)`.

```sql
ALTER TABLE contacts
  ADD CONSTRAINT fk_contacts_external_company_tenant
  FOREIGN KEY (organization_id, external_company_id)
  REFERENCES external_companies (organization_id, id)
  ON DELETE SET NULL;
```

## Consequences
* **Positive:** Mathematical impossibility of cross-tenant data pollution at the database level. Accidental omission of tenant filters in application code cannot breach tenant boundaries.
* **Negative:** Slightly more verbose DDL migrations requiring composite unique indexes and composite foreign key definitions.
