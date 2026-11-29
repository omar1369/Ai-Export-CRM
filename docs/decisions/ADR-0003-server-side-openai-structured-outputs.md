# ADR-0003: Server-Side AI Orchestration, OpenAI Responses API & Structured Output Contracts

**Status:** Accepted  
**Date:** 2026-11-29  
**Deciders:** AI Integration Engineer, Security Engineer, Product Architect

---

## Context
The platform requires four AI-driven capabilities:
1. Business card OCR & identity extraction.
2. Meeting note organization into structured buyer specs.
3. Grounded follow-up email drafting.
4. Executive relationship & deal timeline summaries.

We evaluated different AI models and integration patterns:
- LangChain / LlamaIndex heavyweight frameworks.
- Direct client-side SDK invocation.
- Server-side invocation using the OpenAI Responses API with strict JSON Schema Structured Outputs.

## Decision
We implement **Server-Side AI Orchestration** using the official OpenAI SDK and the **Responses API with Structured Outputs (JSON Schema)**.

### Architectural Rules:
1. **Server-Side Only:** AI API keys and calls reside exclusively in server Route Handlers (`src/app/api/ai/*`). Zero AI credentials or raw prompts are exposed to the browser.
2. **Strict Zod & JSON Schema Contracts:** All AI calls enforce a formal JSON schema (`BusinessCardExtractionV1`, `MeetingOrganizationV1`, `EmailDraftV1`, `RelationshipSummaryV1`). Responses are validated server-side with Zod before storage.
3. **Model-Agnostic Configuration:** The runtime model identifier is injected via `OPENAI_MODEL` (defaulting to `gpt-4o-mini` for speed/cost, with `gpt-4o` for vision OCR).
4. **Decoupling from Development Assistant:** Google Antigravity / Gemini 3.8 Flash is strictly the development agent; the application runtime is completely independent of the coding tool.

## Consequences
* **Positive:** Guaranteed JSON schema adherence (zero parsing crashes), defense against prompt injection, complete model flexibility, zero client token exposure.
* **Negative:** Serverless execution timeouts must be managed (maximum 30s timeout configured on Vercel AI route handlers).
