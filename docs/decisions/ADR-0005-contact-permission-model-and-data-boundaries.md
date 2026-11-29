# ADR-0005: Contact Permission Model (Option B) & Role-Based Access Control

**Status:** Accepted  
**Date:** 2026-11-29  
**Deciders:** Product Owner, Security Engineer, Product Architect

---

## Context
A critical planning decision in export sales management is determining contact visibility among sales reps. Two models were considered during initial planning:
- **Option A (Strict Silo):** Employees see only contacts assigned to them.
- **Option B (Shared Visibility with Restricted Editing):** Employees view **all** contacts within their organization, but can edit **only contacts assigned to them**. Managers and Admins can view, edit, and reassign all contacts in the organization.

The product owner explicitly confirmed **Option B**. We need to formalize the architectural enforcement of this model across the UI, API, and PostgreSQL RLS layers.

## Decision
We implement confirmed **Option B** across all tiers:

1. **Database RLS Layer:**
   * `contacts` SELECT policy grants read access to all active members of the tenant:
     `organization_id IN (SELECT get_user_org_ids())`
   * `contacts` UPDATE policy restricts edits to assigned owners or managers/admins:
     `has_org_role(organization_id, ARRAY['admin', 'manager']) OR assigned_to = auth.uid()`
2. **API Layer:**
   * Route Handlers reject unauthorized updates with `403 Forbidden` and log permission-violation attempts in `activity_logs`.
   * Reassignment (`/api/contacts/[id]/assign`) is restricted strictly to Admins and Managers.
3. **UI/UX Layer:**
   * Employees viewing an unassigned contact see the full contact history, buyer requirements, and deals.
   * The UI displays an informative read-only banner indicating the assigned owner.
   * Edit buttons are hidden, and input fields are disabled.
   * Employees **retain the right to log new interactions** (`+ Interaction`) for any contact to record incoming field updates without altering the primary owner's contact profile.

## Consequences
* **Positive:** Maximizes organizational visibility across export sales teams (avoiding duplicate buyer outreach at the same tradeshow) while preventing unauthorized tampering with client records.
* **Negative:** Requires careful testing of edge cases (e.g., employee creating an unassigned contact vs assigning to self). Solved by defaulting `assigned_to = auth.uid()` on employee insertions.
