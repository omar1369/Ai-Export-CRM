# ADR-0001: Architecture Style — Next.js App Router Modular Monolith with Supabase BaaS

**Status:** Accepted  
**Date:** 2026-11-29  
**Deciders:** Product Owner, Senior SaaS Architect, Technical Lead

---

## Context
AI Export CRM requires a scalable, secure, and rapid path to MVP for commercial B2B export teams. The system encompasses both a public-facing marketing website and an authenticated, multi-tenant workspace with real-time AI processing, complex relational CRM workflows, and mobile camera capture.

We evaluated two architectural patterns:
1. **Separated Architecture:** Standalone Next.js frontend + standalone NestJS/Go backend REST API + Supabase PostgreSQL.
2. **Modular Monolith:** Unified Next.js App Router application (Server Components, Route Handlers, Server Actions) + Supabase Backend-as-a-Service (PostgreSQL, Auth, Storage, RLS).

## Decision
We adopt the **Modular Monolith** using Next.js App Router and Supabase BaaS.

### Key Justifications:
1. **Operational Simplicity:** A single repository and deployable artifact on Vercel eliminates inter-service network latency, complex CORS configurations, and dual CI/CD pipelines.
2. **React Server Components (RSC):** Enables direct, secure server-side database querying without shipping large client bundles.
3. **Database-Level Multi-Tenancy:** Supabase provides native PostgreSQL Row Level Security (RLS), offloading tenant isolation to the database engine.
4. **Clean Domain Slicing:** Internal modules (`src/server/use-cases/`, `src/server/domain/`) preserve strict isolation. If scale necessitates extracting a dedicated microservice in the future, domain boundaries are already decoupled.

## Consequences
* **Positive:** Fast development velocity, single type-safe language (strict TypeScript), zero boilerplate DTO mapping between separate frontend/backend repositories.
* **Negative:** Requires rigorous discipline to ensure Route Handlers do not execute business logic inline; all mutations must route through application use-cases.
