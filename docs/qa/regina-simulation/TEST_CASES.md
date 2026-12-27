# Test Cases — Regina Simulation (Phases 1–12 & Cross-Cutting)

| Test ID | Phase | Feature | Role | Expected Result |
| :--- | :---: | :--- | :--- | :--- |
| `REG-PUB-T01` | Public | Home `/` branding, nav, bento, console, overflow | Public | Renders Dex AI, 0 JS errors, 0 horizontal overflow |
| `REG-PUB-T02` | Public | `/features` redirect | Public | Redirects to `/#workflow` |
| `REG-PUB-T03` | Public | `/pricing` transparency | Public | Zero fabricated prices/quotas |
| `REG-PUB-T04` | Public | `/privacy` & `/terms` notices | Public | Pre-launch counsel review banner visible |
| `REG-PUB-T05` | Public | `/contact` validation & preservation | Public | Inline errors, values preserved, single alert icon, matching seat labels |
| `REG-PUB-T06` | Public | `/login` & `/register` auth UX | Public | Password toggles work, anti-enumeration error on invalid auth |
| `REG-PUB-T07` | Public | `/app` unauthenticated redirect | Public | Redirects to `/login?returnTo=%2Fapp` |
| `REG-PUB-T08` | Public | Invalid Buyer Portal token | Public | HTTP `404` clean unavailable page |
| `REG-PUB-T09` | Public | Mobile `390×844` responsiveness (`/` & `/login`) | Public | Readable stack, zero horizontal overflow |
| `REG-AUTH-T01` | Cross | Admin login SSR cookies | Admin | HTTP `200`, HttpOnly session cookies issued |
| `REG-P01-T01` | Phase 1 | Create & switch into isolated `Regina Simulation` org | Admin | HTTP `200`, active workspace switched |
| `REG-P01-T02` | Phase 1 | Pilot targets & baseline recording (38h, 3d, 40%, 12%, 6/8) | Admin | Dedicated baseline/target tracking UI |
| `REG-P02-T01` | Phase 2 | Create team invitation via `/api/team/invitations` | Admin | HTTP `201`, hashed token stored (plaintext not leaked) |
| `REG-P02-T02` | Phase 2 | Provision & list 10 fictional team members | Admin | 1 admin, 1 manager, 6 reps, 1 logistics, 1 finance |
| `REG-P02-T03` | Phase 2 | Update org settings (Damietta, USD, CFR, 24h SLA, 12%) | Admin | HTTP `200` |
| `REG-P02-T04` | Phase 2 | Create Knowledge Library products, certs & internal floor cost | Admin | HTTP `201` (4 items) |
| `REG-P02-T05` | Phase 2 | Create Price List (`\$10.00` FOB, `\$8.20` internal cost) | Admin | HTTP `201` |
| `REG-P02-T06` | Phase 2 | CSV Import 120 fictional buyers across 14 countries | Admin | 120/120 imported, 0 errors |
| `REG-P02-T07` | Phase 2 | CSV Import edge cases (duplicates, missing, bad email/country) | Admin | Duplicates skipped, invalid rows flagged, never silently discarded |
| `REG-P03-T01` | Phase 3 | Find Buyers without Trade Data API provider | Admin | Honest `unconfigured`, 0 fabricated leads, 0 billed units |
| `REG-P04-T01` | Phase 4 | English business card OCR + meeting note extraction | Admin | Accurate contact fields & structured requirements in `<60s` |
| `REG-P04-T02` | Phase 4 | Arabic business card OCR + Arabic meeting note extraction | Admin | Accurate Arabic text & structured requirements in `<60s` |
| `REG-P04-T03` | Phase 4 | Card image persistence in private Supabase Storage | Admin | All uploaded images downloadable from private bucket |
| `REG-P04-T04` | Phase 4 | Voice-note recording & Gulfood 2027 event tag ROI | Rep | 20s voice note recorded, transcribed & event-attributed |
| `REG-P05-T01` | Phase 5 | Create Deal for Al Noor Foods | Admin | HTTP `201` |
| `REG-P05-T02` | Phase 5 | Save Buyer Brief (Jeddah, \$10.50 target, SFDA, Halal, Turkish brands) | Admin | HTTP `200` |
| `REG-P05-T03` | Phase 5 | Automatic web enrichment of buyer profile | Admin | Cited web facts pending human review |
| `REG-P06-T01` | Phase 6 | Quote 1×40ft CFR Jeddah math (`\$22,400`, `16.07%` margin) | Admin | Exact totals, profit `\$3,600`, margin `16.07%` |
| `REG-P06-T02` | Phase 6 | Block Customer PDF on UNAPPROVED draft quote | Admin | HTTP `422` |
| `REG-P06-T03` | Phase 6 | Generate Customer PDF (no cost leak + Arabic text check) | Admin | PDF generated, 0 cost leak, Arabic text preserved |
| `REG-P07-T01` | Phase 7 | Block AI cover email draft on UNAPPROVED draft quote | Admin | HTTP `400` |
| `REG-P07-T02` | Phase 7 | Generate cover email & WhatsApp draft on APPROVED quote | Admin | HTTP `201` within reasonable latency |
| `REG-P07-T03` | Phase 7 | Counter-offer v2 reset to draft & freight-included margin check | Admin | v2 `draft`, Opt A `10.48%`, Opt B `12.96%` |
| `REG-P07-T04` | Phase 7 | Re-approve v2, mark sent & record buyer PO acceptance | Manager/Admin | Status `accepted` |
| `REG-P08-T01` | Phase 8 | Convert accepted quote to Order (`\$43,200`, 4,000 cartons) | Admin | HTTP `201`, total `\$43,200` |
| `REG-P08-T02` | Phase 8 | Generate Proforma Invoice PDF from order | Admin | HTTP `200` PDF |
| `REG-P09-T01` | Phase 9 | Create Sea Shipment (Damietta→Jeddah, 2×40ft, 6 milestones) | Admin | HTTP `201`, 6 milestones |
| `REG-P09-T02` | Phase 9 | Update milestone preserving `original_planned_date` | Admin | HTTP `200`, original date immutable |
| `REG-P09-T03` | Phase 9 | Export document checklist validation & live vessel tracking | Logistics | All 8 docs validated; carrier API connected |
| `REG-P10-T01` | Phase 10 | Create payment schedule (`\$12,960` deposit + `\$30,240` balance) | Finance | HTTP `201`, 2 instalments |
| `REG-P10-T02` | Phase 10 | Block non-Finance/non-Admin access to `/api/payments` & `/app/payments` | Rep/Manager | HTTP `403` API, redirect UI |
| `REG-P10-T03` | Phase 10 | Finance confirms full `\$43,200` & order syncs to `'paid'` | Finance | Rep `403`, Finance `200`, order `payment_summary_status='paid'` |
| `REG-P11-T01` | Phase 11 | Automated reorder prompt based on monthly buying cycle | Rep | Week 15 reorder suggestion created |
| `REG-P12-T01` | Phase 12 | Reports page RBAC (manager allowed, employee redirected) | Rep/Manager | Rep redirected, Manager `200` |
| `REG-P12-T02` | Phase 12 | Pilot scorecard & per-show ROI reporting | Admin | Baseline vs target scorecard & Gulfood ROI |
| `REG-SEC-T01` | Cross | Internal unit cost hidden from employee on `GET /api/price-lists` | Rep1 | `internalUnitCost: null` |
| `REG-SEC-T02` | Cross | Option B RBAC (rep2 reads, rep2 edit `403`, rep1 edit `200`) | Rep1/Rep2 | Enforced server-side |
| `REG-SEC-T03` | Cross | Employee cannot approve quotation | Rep1 | HTTP `403` |
| `REG-SEC-T04` | Cross | Cross-tenant isolation (`Rival QA Org` → `Regina`) | Rival Admin | `404`/`403` across all resources, 0 leaked rows |
| `REG-SEC-T05` | Cross | Buyer Portal zero internal cost / bank leak | Public Token | `200`, zero internal cost or bank ref leaked |
