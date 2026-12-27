# Fixes & Regression Report — Regina Simulation QA

## 1. Files Modified / Added in Stage E

| File | Purpose / Defect Fixed |
| :--- | :--- |
| [quotation-math.ts](file:///d:/Omar/Ai%20Engineer/Projects/Projects/Ai_Export_CRM/src/lib/pricing/quotation-math.ts) | `BUG-01` (P0): Fixed CFR gross margin & direct-cost math for both `separate` and `included` freight charges. |
| [route.ts (`GET /api/payments`)](file:///d:/Omar/Ai%20Engineer/Projects/Projects/Ai_Export_CRM/src/app/api/payments/route.ts) | `BUG-02` (P1): Enforced `canConfirmPayments()` returning HTTP `403` for unauthorized roles. |
| [page.tsx (`/app/payments`)](file:///d:/Omar/Ai%20Engineer/Projects/Projects/Ai_Export_CRM/src/app/app/payments/page.tsx) | `BUG-02` (P1): Added server-side `canConfirmPayments()` redirect to `/app`. |
| [payments.ts](file:///d:/Omar/Ai%20Engineer/Projects/Projects/Ai_Export_CRM/src/lib/services/payments.ts) | `BUG-03` (P1): Surfaced DB update errors inside `recomputeOrderPaymentSummary()` instead of swallowing silently. |
| [20261227000017_fix_finance_orders_update_rls.sql](file:///d:/Omar/Ai%20Engineer/Projects/Projects/Ai_Export_CRM/supabase/migrations/20261227000017_fix_finance_orders_update_rls.sql) | `BUG-03` (P1): Added `'finance'` role to `public.orders` RLS `UPDATE` policy. |
| [gemini.ts](file:///d:/Omar/Ai%20Engineer/Projects/Projects/Ai_Export_CRM/src/lib/ai/gemini.ts) | `BUG-04` (P1) & `BUG-05` (P1): Aligned `evidence_citations` keys (`claim`, `source_snippet`), added `thinking_level: "low"` to all 3 Gemini calls, and excluded daily-quota `429` errors from retries. |
| [capture.ts](file:///d:/Omar/Ai%20Engineer/Projects/Projects/Ai_Export_CRM/src/lib/services/capture.ts) | `BUG-05` (P1) & `BUG-07` (P2): Parallelized card OCR + meeting-note organization (`Promise.all`) and stopped silently swallowing `storage.upload()` errors. |
| [contact-form.tsx](file:///d:/Omar/Ai%20Engineer/Projects/Projects/Ai_Export_CRM/src/components/marketing/contact-form.tsx) | `BUG-09` (P2) & `BUG-10` (P3): Aligned `Professional Desk (4–15 members)` label and removed duplicate `<AlertCircle />` icon. |
| [accept-invite-action.tsx](file:///d:/Omar/Ai%20Engineer/Projects/Projects/Ai_Export_CRM/src/components/auth/accept-invite-action.tsx) | `BUG-10` (P3): Removed duplicate `<AlertCircle />` icon inside `<Alert variant="danger">`. |
| [forgot-password-form.tsx](file:///d:/Omar/Ai%20Engineer/Projects/Projects/Ai_Export_CRM/src/components/auth/forgot-password-form.tsx) | `BUG-10` (P3): Removed duplicate `<AlertCircle />` icon inside `<Alert variant="danger">`. |
| [reset-password-form.tsx](file:///d:/Omar/Ai%20Engineer/Projects/Projects/Ai_Export_CRM/src/components/auth/reset-password-form.tsx) | `BUG-10` (P3): Removed duplicate `<AlertCircle />` icon inside `<Alert variant="danger">`. |
| [quotation-math.test.ts](file:///d:/Omar/Ai%20Engineer/Projects/Projects/Ai_Export_CRM/src/lib/pricing/quotation-math.test.ts) | Added `REG-P06-T01` and `REG-P07-T03` exact Regina CFR margin regression tests. |
| [regina-qa-regressions.test.ts](file:///d:/Omar/Ai%20Engineer/Projects/Projects/Ai_Export_CRM/src/lib/security/regina-qa-regressions.test.ts) | Added 6 static/contract regression guards covering `BUG-02`, `BUG-03`, `BUG-04`, `BUG-05`, `BUG-07`, `BUG-09`, `BUG-10`. |

## 2. Before vs. After Verification

| Check | Before Stage E | After Stage E |
| :--- | :--- | :--- |
| Automated Tests (`vitest run`) | 58 files, 326 tests PASS | **59 files, 334 tests PASS** *(re-run after `BUG-04` test added)* |
| `npm run check:i18n` | 194/194 PASS | **194/194 PASS** |
| `npm run typecheck` | 0 errors | **0 errors** |
| `npm run lint` | 0 warnings/errors | **0 warnings/errors** |
| Phase 6 CFR Margin (`\$20,000 + \$2,400`) | `18.00%` ❌ | **`16.07%`** ✅ |
| Phase 7 Option A Margin (`\$10.50` CFR) | `21.90%` ❌ | **`10.48%`** ✅ (Live verified) |
| Phase 7 Option B Margin (`\$10.80` CFR) | `24.07%` ❌ | **`12.96%`** ✅ (Live verified) |
| `rep1` `GET /api/payments` | `200` (2 rows leaked) ❌ | **`403 Forbidden`** ✅ (Live verified) |
| `manager` `GET /api/payments` | `200` (2 rows leaked) ❌ | **`403 Forbidden`** ✅ (Live verified) |
| `rep1` `GET /app/payments` | `200` (leaked Deposit text) ❌ | **`NEXT_REDIRECT`** (zero leak) ✅ (Live verified) |
| `finance` `GET /api/payments` | `200` (2 rows) | **`200`** (2 rows) ✅ (Live verified) |
| `/contact` Alert Icon & Pro Seat Text | 2 icons, `Up to 10 reps` ❌ | **1 icon, `4–15 members`** ✅ (Browser screenshot verified) |
| `orders.payment_summary_status` after Finance confirms full payment | `'pending'` ❌ | Code fixed + Migration 17 created (**pending manual SQL execution in Supabase**) |
| Live Gemini EN/AR OCR retest | Crashed on `evidence_citations` schema + 59.9s timeout | Code fixed (**live retest BLOCKED by Free Tier 20 req/day quota**) |
