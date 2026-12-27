# Test Results — Regina Simulation QA

**Total Test Cases Tracked:** `50`  
*(Includes `9` Public Site Browser QA tests + `35` Live API/RBAC/Workflow tests + `6` Phase/Feature verification checks from the PDF)*

| Test ID | Phase | Initial Run | After Stage E Fix | Evidence / Exact Output |
| :--- | :---: | :---: | :---: | :--- |
| `REG-PUB-T01` | Public | **PASS** | **PASS** | Title `Turn Exhibition Leads Into Delivered Export Orders \| Dex AI`, 0 JS errors, 0 desktop overflow |
| `REG-PUB-T02` | Public | **PASS** | **PASS** | `/features` → `/#workflow` (`307`, `200`) |
| `REG-PUB-T03` | Public | **PASS** | **PASS** | `/pricing` zero fabricated prices/quotas |
| `REG-PUB-T04` | Public | **PASS** | **PASS** | Counsel review notice banners rendered on `/privacy` & `/terms` |
| `REG-PUB-T05` | Public | **PARTIAL** | **PASS** | Fixed duplicate `AlertCircle` icon & aligned `Professional Desk (4–15 members)` (Browser screenshot verified) |
| `REG-PUB-T06` | Public | **PASS** | **PASS** | Password toggles verified, invalid login generic `401` |
| `REG-PUB-T07` | Public | **PASS** | **PASS** | `/app` → `/login?returnTo=%2Fapp` |
| `REG-PUB-T08` | Public | **PASS** | **PASS** | `/portal/invalid-qa-token` → HTTP `404` |
| `REG-PUB-T09` | Public | **PASS** | **PASS** | Mobile `390×844` `/` & `/login` clean stack, 0 visible overflow |
| `REG-AUTH-T01` | Cross | **PASS** | **PASS** | `POST /api/auth/login` → `200` |
| `REG-P01-T01` | Phase 1 | **PASS** | **PASS** | Isolated `Regina Simulation` org created & switched (`200`) |
| `REG-P01-T02` | Phase 1 | **NOT IMPLEMENTED** | **NOT IMPLEMENTED** | Pilot target/baseline tracking (`MISS-01`) |
| `REG-P02-T01` | Phase 2 | **PASS** | **PASS** | `POST /api/team/invitations` → `201`, raw token not leaked |
| `REG-P02-T02` | Phase 2 | **PASS** | **PASS** | `GET /api/team/members` → `200`, `10` fictional accounts |
| `REG-P02-T03` | Phase 2 | **PASS** | **PASS** | `PATCH /api/settings/organization` → `200` |
| `REG-P02-T04` | Phase 2 | **PASS** | **PASS** | 4 Knowledge Library records created (`201`) & approved |
| `REG-P02-T05` | Phase 2 | **PASS** | **PASS** | Price list + Spaghetti/Penne `\$10.00`/`\$8.20` (`201`) |
| `REG-P02-T06` | Phase 2 | **PASS** | **PASS** | 120/120 imported, 0 errors (*note: took 45–70s, `BUG-06` open*) |
| `REG-P02-T07` | Phase 2 | **PARTIAL** | **PARTIAL** | 7 rows → 2 skipped duplicates, 3 validation errors, 2 imported (empty email allowed) |
| `REG-P03-T01` | Phase 3 | **NOT IMPLEMENTED** | **NOT IMPLEMENTED** | `providerName: "unconfigured"`, 0 fabricated leads, 0 billed units |
| `REG-P04-T01` | Phase 4 | **FAIL** | **BLOCKED** | Initial run hit `BUG-04` (`evidence_citations.claim` mismatch) + `59.9s` latency. Code fixed; live retest blocked by Gemini Free Tier 20 req/day quota. |
| `REG-P04-T02` | Phase 4 | **FAIL** | **BLOCKED** | Same root cause (`BUG-04` + `BUG-05`). Code fixed; live retest blocked by Gemini Free Tier 20 req/day quota. |
| `REG-P04-T03` | Phase 4 | **PASS** | **PASS** | 2/2 images verified inside private `business-cards` Storage bucket |
| `REG-P04-T04` | Phase 4 | **NOT IMPLEMENTED** | **NOT IMPLEMENTED** | Voice-note recording & event ROI tags (`MISS-03`, `MISS-04`) |
| `REG-P05-T01` | Phase 5 | **PASS** | **PASS** | Al Noor Foods deal created (`201`) |
| `REG-P05-T02` | Phase 5 | **PASS** | **PASS** | Buyer Brief saved (`200`) with Jeddah, \$10.50 target, SFDA/Halal notes |
| `REG-P05-T03` | Phase 5 | **NOT IMPLEMENTED** | **NOT IMPLEMENTED** | Auto web enrichment (`MISS-05`) |
| `REG-P06-T01` | Phase 6 | **PARTIAL** | **PASS** | Fixed `BUG-01`: `\$22,400`, profit `\$3,600`, margin **`16.07%`** (was `18.00%`) |
| `REG-P06-T02` | Phase 6 | **PASS** | **PASS** | Draft PDF blocked with HTTP `422` *(script initially asserted 400/403)* |
| `REG-P06-T03` | Phase 6 | **PARTIAL** | **PARTIAL** | PDF `2,287` bytes, zero cost leak, **Arabic text stripped (`BUG-08` / `MISS-06`)** |
| `REG-P07-T01` | Phase 7 | **PASS** | **PASS** | Unapproved quote AI cover email draft blocked (`400`) |
| `REG-P07-T02` | Phase 7 | **PARTIAL** | **BLOCKED** | Initial run succeeded server-side in `44.9s` (`200`); retest blocked by daily quota after `BUG-05` fix |
| `REG-P07-T03` | Phase 7 | **PARTIAL** | **PASS** | Fixed `BUG-01` (verified live): v2 draft reset, Opt A **`10.48%`**, Opt B **`12.96%`** |
| `REG-P07-T04` | Phase 7 | **PASS** | **PASS** | Approved, marked sent, PO accepted (`200`, `status: "accepted"`) |
| `REG-P08-T01` | Phase 8 | **PASS** | **PASS** | Converted to `ORD-202612-U9W8` (`\$43,200`, 4,000 cartons) |
| `REG-P08-T02` | Phase 8 | **NOT IMPLEMENTED** | **NOT IMPLEMENTED** | `GET /api/orders/[id]/proforma` → `404` (`MISS-08`) |
| `REG-P09-T01` | Phase 9 | **PASS** | **PASS** | Sea shipment created (`201`, 6 milestones) |
| `REG-P09-T02` | Phase 9 | **PASS** | **PASS** | Milestone updated, `original_planned_date` preserved (`200`) |
| `REG-P09-T03` | Phase 9 | **NOT IMPLEMENTED** | **NOT IMPLEMENTED** | Export document checklist validation & live vessel tracking (`MISS-10`, `MISS-11`) |
| `REG-P10-T01` | Phase 10 | **PASS** | **PASS** | Valid trigger types (`order_confirmation`, `against_bl`) created 2 instalments (`201`) |
| `REG-P10-T02` | Phase 10 | **FAIL** | **PASS** | Fixed `BUG-02` (live verified): rep `403`, manager `403`, `/app/payments` redirects |
| `REG-P10-T03` | Phase 10 | **FAIL** | **PARTIAL** | Rep `403`, Finance confirmed `\$43,200`; `orders.payment_summary_status` stayed `'pending'` until Migration 17 applied (`BUG-03`) |
| `REG-P11-T01` | Phase 11 | **NOT IMPLEMENTED** | **NOT IMPLEMENTED** | Automated reorder prompts (`MISS-13`) |
| `REG-P12-T01` | Phase 12 | **PASS** | **PASS** | Rep redirected (`NEXT_REDIRECT`), Manager `200` |
| `REG-P12-T02` | Phase 12 | **NOT IMPLEMENTED** | **NOT IMPLEMENTED** | Pilot scorecard & per-show ROI (`MISS-01`, `MISS-04`) |
| `REG-SEC-T01` | Cross | **PASS** | **PASS** | Employee sees `internalUnitCost: null` |
| `REG-SEC-T02` | Cross | **PASS** | **PASS** | Option B verified: `rep2` read `200`, edit `403`; `rep1` edit `200` |
| `REG-SEC-T03` | Cross | **PASS** | **PASS** | Employee approve attempt → `403` |
| `REG-SEC-T04` | Cross | **PASS** | **PASS** | Rival QA Org blocked from all Regina records (`404`/`403`, 0 rows leaked) |
| `REG-SEC-T05` | Cross | **PASS** | **PASS** | Buyer Portal `200`, zero internal cost or bank reference leaked |

### Final Count Summary (After Stage E Fixes)

| Status | Count |
| :--- | ---: |
| **PASS** | `31` |
| **PARTIAL** | `4` |
| **FAIL** | `0` |
| **BLOCKED** | `3` *(live Gemini retest blocked by Free Tier 20 req/day quota after `BUG-04`/`BUG-05` code fixes)* |
| **NOT IMPLEMENTED** | `12` *(tracked cleanly in `MISSING_FEATURES.md`)* |
| **NOT TESTED** | `0` |
| **Total** | **`50`** |

*(Evidence files: [`live-simulation-log.json`](./EVIDENCE/live-simulation-log.json), [`REG-P06-T03-quote-v1-sample.pdf`](./EVIDENCE/REG-P06-T03-quote-v1-sample.pdf), [`regina-buyers-120-clean.csv`](./EVIDENCE/regina-buyers-120-clean.csv), [`regina-buyers-edge-cases.csv`](./EVIDENCE/regina-buyers-edge-cases.csv), [`regina-test-card-en.jpg`](./EVIDENCE/regina-test-card-en.jpg), [`regina-test-card-ar.jpg`](./EVIDENCE/regina-test-card-ar.jpg). Live revalidation results for `BUG-01` and `BUG-02` are recorded directly from `run-revalidation.mjs` stdout in [FIXES_AND_REGRESSION_REPORT.md](./FIXES_AND_REGRESSION_REPORT.md); OCR retest was halted after Gemini Free Tier 20 req/day quota `429`.)*
