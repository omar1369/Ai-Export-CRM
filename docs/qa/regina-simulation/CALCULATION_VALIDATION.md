# Calculation Validation — Regina Simulation

All financial calculations from **Dex AI — The Regina Simulation (Version 1.0)** were independently computed and compared against Dex AI's actual runtime output **before** and **after** the Stage E fix (`FIX-03` in `src/lib/pricing/quotation-math.ts`).

---

## 1. Phase 6 — Initial Quote (1×40ft Container, CFR Jeddah, Separate Freight)

**Inputs:**
- Spaghetti 400g: `1,000` cartons × `\$10.00` FOB = `\$10,000.00`
- Penne 400g: `1,000` cartons × `\$10.00` FOB = `\$10,000.00`
- Production cost (COGS): `2,000` cartons × `\$8.20` = `\$16,400.00`
- Sea freight (Damietta → Jeddah, 1×40ft, `handlingStatus: "separate"`): `\$2,400.00`

| Metric | Formula | Expected (PDF) | Dex Before Fix | Dex After Fix | Status |
| :--- | :--- | ---: | ---: | ---: | :---: |
| Merchandise Subtotal | `1,000×10 + 1,000×10` | `\$20,000.00` | `\$20,000.00` | `\$20,000.00` | PASS |
| Sea Freight (separate) | `1 × 2,400` | `\$2,400.00` | `\$2,400.00` | `\$2,400.00` | PASS |
| **Total CFR Jeddah** | `20,000 + 2,400` | **`\$22,400.00`** | **`\$22,400.00`** | **`\$22,400.00`** | **PASS** |
| Effective Price/Carton (CFR) | `22,400 / 2,000` | `\$11.20` | — (not displayed) | — (not displayed) | PARTIAL |
| Cost of Goods (COGS) | `2,000 × 8.20` | `\$16,400.00` | `\$16,400.00` | `\$16,400.00` | PASS |
| Gross Profit | `22,400 − 2,400 − 16,400` | `\$3,600.00` | `\$3,600.00` | `\$3,600.00` | PASS |
| **Gross Margin %** | `3,600 / 22,400 × 100` | **`16.07%` (16.1%)** | **`18.00%`** ❌ (wrong denominator) | **`16.07%`** ✅ | **PASS** |

> **Root cause fixed:** Before `FIX-03`, `quotation-math.ts` divided gross profit by `netMerchandiseTotal` (`\$20,000`) instead of `revenueExTax` (`\$22,400`), overstating margin by `+1.93` percentage points.

---

## 2. Phase 7 — Negotiation: Option A (Match \$10.50 CFR, 1×40ft, Freight Included)

**Inputs:**
- `2,000` cartons × `\$10.50` CFR = `\$21,000.00`
- Sea freight (marked `handlingStatus: "included"`): `\$2,400.00`
- Production cost (COGS): `2,000 × \$8.20` = `\$16,400.00`

| Metric | Formula | Expected (PDF) | Dex Before Fix | Dex After Fix (Live Verified) | Status |
| :--- | :--- | ---: | ---: | ---: | :---: |
| Total CFR Jeddah | `2,000 × 10.50` | `\$21,000.00` | `\$21,000.00` | `\$21,000.00` | PASS |
| Gross Profit | `21,000 − 2,400 − 16,400` | `\$2,200.00` | `\$4,600.00` ❌ (ignored freight) | **`\$2,200.00`** ✅ | **PASS** |
| **Gross Margin %** | `2,200 / 21,000 × 100` | **`10.48%` (10.5%)** | **`21.90%`** ❌ | **`10.48%`** ✅ | **PASS** |
| vs. 12% Floor | `10.48% < 12.00%` | **Below floor** (needs manager approval) | Misclassified as above floor | Margin accurate (`10.48%`); automatic approval gate still `MISS-07` | PARTIAL |

---

## 3. Phase 7 — Negotiation: Option B Counter-Offer (\$10.80 CFR, 2×40ft, Freight Included)

**Inputs:**
- `4,000` cartons × `\$10.80` CFR = `\$43,200.00`
- Sea freight (2×40ft, marked `handlingStatus: "included"`): `\$4,800.00`
- Production cost (COGS): `4,000 × \$8.20` = `\$32,800.00`

| Metric | Formula | Expected (PDF) | Dex Before Fix | Dex After Fix (Live Verified) | Status |
| :--- | :--- | ---: | ---: | ---: | :---: |
| Total CFR Jeddah | `4,000 × 10.80` | `\$43,200.00` | `\$43,200.00` | `\$43,200.00` | PASS |
| Gross Profit | `43,200 − 4,800 − 32,800` | `\$5,600.00` | `\$10,400.00` ❌ (ignored freight) | **`\$5,600.00`** ✅ | **PASS** |
| **Gross Margin %** | `5,600 / 43,200 × 100` | **`12.96%` (13.0%)** | **`24.07%`** ❌ | **`12.96%`** ✅ | **PASS** |
| vs. 12% Floor | `12.96% ≥ 12.00%` | **Above floor** (recommended) | Overstated by `+11.11 pp` | **`12.96%`** ✅ | **PASS** |

---

## 4. Phase 8 & Phase 10 — Order Value, Deposit & Balance

| Metric | Formula | Expected (PDF) | Dex Actual (Live) | Status |
| :--- | :--- | ---: | ---: | :---: |
| Order Total | `4,000 × \$10.80` | `\$43,200.00` | `\$43,200.00` (`ORD-202612-U9W8`) | PASS |
| Deposit (30%) | `0.30 × 43,200` | `\$12,960.00` | `\$12,960.00` | PASS |
| Balance (70%) | `0.70 × 43,200` | `\$30,240.00` | `\$30,240.00` | PASS |
| Sum Check | `12,960 + 30,240` | `\$43,200.00` | `\$43,200.00` | PASS |
| Confirmed Received (after Finance confirm) | `12,960 + 30,240` | `\$43,200.00` | `\$43,200.00` | PASS |
| `orders.payment_summary_status` | All instalments `verified_paid` | `'paid'` | **`'pending'`** ❌ (Finance blocked by RLS until Migration 17 applied!) | **FAIL (pending Migration 17)** |

---

## 5. Phase 12 — Pilot Scorecard & SaaS Unit Economics (Independent Math Verification)

| Metric | Formula / Source | Expected (PDF) | Dex Implementation |
| :--- | :--- | ---: | :--- |
| First reply to inquiry | Baseline 38h, Target <24h | `6 hours` | NOT IMPLEMENTED (`MISS-01`) |
| Quote turnaround | Baseline 3d, Target same day | `2 hours` | NOT IMPLEMENTED (`MISS-01`) |
| Follow-ups within 3 days | Baseline 40%, Target >90% | `94%` | NOT IMPLEMENTED (`MISS-01`) |
| Quote win rate | Baseline 12%, Target ≥17% | `19%` | Existing `/app/reports` computes generic deal `winRatePct` |
| Weekly active reps | `7 / 8 × 100` | `87.5%` (rounded `88%`) | NOT IMPLEMENTED (`MISS-01`) |
| Trade fair ROI coverage | `27,000 / 40,000 × 100` | `67.5%` ("two thirds") | NOT IMPLEMENTED (`MISS-04`) |
| Monthly subscription (MRR) | 8 users, flat plan | `\$500.00` | NOT IMPLEMENTED (`MISS-14`) |
| Annual recurring revenue (ARR) | `500 × 12` | `\$6,000.00` | NOT IMPLEMENTED (`MISS-14`) |
| Gross margin (Dex SaaS) | `(500 − 110) / 500 × 100` | `78.0%` | Informational (PDF business model) |
| CAC payback | `2,000 / (500 × 0.78) = 2,000 / 390` | `5.13 months` (~5 months) | Informational (PDF business model) |

> **Arithmetic note:** Automated rounding uses `roundCurrency()` with fixed `1e-9` epsilon adjustment (`quotation-math.ts`), preventing IEEE 754 drift (`0.1 + 0.2 === 0.3`, `1.005 === 1.01`).
