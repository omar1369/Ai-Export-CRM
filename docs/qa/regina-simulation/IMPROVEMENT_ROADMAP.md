# Improvement Roadmap — Prioritized After Regina Simulation

Separated cleanly into **Immediate Fixes (Applied / Pending DB Apply)** vs. **New Product Development** required before a real exporter pilot with Regina.

---

## P0 — Critical (Zero Open After Verification)

- **CFR / Freight-Included Gross Margin Math (`FIX-03` — DONE):** Fixed in `src/lib/pricing/quotation-math.ts` with regression tests. Previously overstated `10.48%` losing CFR offers as `21.90%`.

## P1 — High (Required Before Real Regina Pilot Demo)

### Immediate Operational / Defect Items
1. **Apply Migration `20261227000017_fix_finance_orders_update_rls.sql` in Supabase** so Finance payment confirmations properly update `orders.payment_summary_status` to `'paid'` / `'partial'` / `'overdue'`.
2. **Optimize CSV Import Commit Batching (`BUG-05`):** Refactor `commitImportBatch()` in `src/lib/services/imports.ts` from sequential 3-query-per-row inserts (`70s` for 120 rows) to bulk/chunked inserts (`<5s` for 120 rows; safe below Vercel serverless timeout for 1,000 rows).
3. **Add Hard Server-Side Timeout & Model Option for AI Capture (`FIX-04` follow-up):** Add explicit timeout/cancellation and evaluate a dedicated fast vision/flash model for trade-fair booth OCR if `gemini-4-hydrogen` with `thinking_level: "low"` still exceeds ~10–15s on mobile.
4. **Enforce Organization-Level Minimum Gross Margin Floor (`MISS-07`):** Add `min_gross_margin_pct` (e.g., `12%`) to `organization_settings` and block manager-bypass approval in `transitionQuotationStatus()` when `grossMarginPct < minGrossMarginPct`.

### High-Impact Product Gaps
5. **Arabic RTL & Bilingual Quotation PDF Engine (`MISS-06`):** Replace ASCII-only `%PDF-1.4` writer (`quotation-pdf.ts`) with Arabic font embedding + BiDi shaping (e.g., React-PDF / headless print CSS or `@pdfme` / `fontkit` + Noto Sans Arabic).
6. **Proforma Invoice PDF Template (`MISS-08`):** Build `/api/orders/[id]/proforma` with sequential PI numbering, seller/buyer headers, deposit/balance schedule, and bank details.
7. **Export Document Checklist & Order Validation (`MISS-10`):** Add Packing List, B/L, Certificate of Origin, Health Cert, Halal Cert, and Commercial Invoice vault linked to `orders`/`shipments` with cross-field validation.
8. **Mobile Voice-Note Capture & Transcription (`MISS-03`):** Add MediaRecorder capture + audio transcription into Quick Capture so booth reps can dictate notes in 20 seconds.
9. **Pilot Scorecard & Per-Show ROI Attribution (`MISS-01`, `MISS-04`):** Record pilot baselines/targets, event tags (`Gulfood 2027`) with fair costs, reply/quote turnaround timestamps, and weekly active rep metrics.

## P2 — Medium (Post-Pilot Activation & Growth)

1. **Automated Reorder Prompts (`MISS-13`):** Track buyer purchasing cadence (`~monthly` after delivery) and generate human-reviewed reorder tasks & draft quotes with updated freight.
2. **Dedicated `logistics` Role (`MISS-09`):** Separate logistics staff permissions from sales reps cleanly in RBAC and RLS.
3. **Buyer Discovery Provider Connection (`MISS-02`):** Connect authorized trade-data API credentials (`TRADE_DATA_API_URL`, `TRADE_DATA_API_KEY`); keep `Find Buyers` hidden until live.
4. **Email / WhatsApp Provider Integrations (`MISS-12`):** Connect OAuth Gmail/Outlook or Meta WhatsApp Business API when ready while keeping mandatory human send approval.
5. **Automated Web Enrichment (`MISS-05`):** Add human-reviewed enrichment with source links for buyer profiles.
6. **Subscription & Operator Billing Console (`MISS-14`):** Manage plans, seats, MRR/ARR for Dex AI SaaS operations.

## P3 — Low (Polish & Long-Term Nice-to-Haves)

1. **Live Carrier / Vessel Tracking API (`MISS-11`):** Connect Shipsgo / Vizion / Project44 webhooks.
2. **Offline Trade-Fair Queue (`MISS-15`):** IndexedDB + Service Worker background sync for image/note uploads during spotty exhibition Wi-Fi.
3. **Public Copy Vendor Abstraction:** Replace internal terms (`PostgreSQL RLS`, `store: false`, `Supabase`) on marketing/pricing/legal pages with plain buyer-friendly trust phrasing.
4. **Unify `/pricing` wording:** Align `Custom Quote` (Starter/Pro) vs `Custom Pricing` (Enterprise).
5. **Brand-consistent `/portal/invalid` polish:** Optionally add minimal subtle Dex/seller header text on expired portal page.
6. **Dynamic Quote/Email Template Engine & Report Exports (`MISS-16`):** CSV export on `/app/reports` and variable-interpolated bilingual templates.
7. **Migrate `next lint` to ESLint CLI** ahead of Next.js 16 deprecation warning.
