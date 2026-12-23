# Dex AI — 5-Minute Demo Script & Release QA Checklist

## Prerequisites
1. Create a fresh **dedicated demo organization** (never seed into a live customer workspace).
2. Run the isolated demo seed script:
   ```bash
   DEMO_SEED_CONFIRM=yes DEMO_ORG_ID=<org-uuid> DEMO_USER_ID=<admin-uuid> node scripts/seed-demo-workspace.mjs
   ```
3. Convert `QT-DEMO-001` (`[DEMO] Hamburg 40ft IQF Broccoli Trial`) into an Order, create one shipment in transit (`Alexandria → Hamburg`), log a 2-day port delay on one milestone (verifying the original planned date never changes), and confirm the 30% deposit payment.

---

## 5-Minute Single-Deal Demo Walkthrough

| Time | Screen | Talking Point & Action |
| --- | --- | --- |
| `0:00–0:45` | **Capture Lead** (`/app/capture/new`) | Snap a business card (or upload a test card photo) on mobile/narrow view. Show how AI structures the notes without overwriting your original notes. |
| `0:45–1:30` | **Home & Today** (`/app`, `/app/today`) | Show the 3 calm action cards (*Follow-ups due today*, *Quotes waiting on the buyer*, *Shipments that moved*) and the Bell synced with live overdue items — proving *"no buyer is forgotten."* |
| `1:30–2:30` | **Deal Detail** (`/app/deals/[id]`) | Highlight the progress stepper: `Brief → Sample → Quote → Order → Shipped → Paid`, the unified Brief status, and the compact Buyer Brief (5 core fields visible, secondary under *More details*). |
| `2:30–3:30` | **Quote Margin vs. Customer PDF Reveal** (`/app/quotations/[id]`) | Show the **internal unit cost & margin** view as Admin/Manager. Then click **More → Customer PDF** — show the generated buyer PDF with **zero internal costs or margins**. Mention draft quotes are blocked until approved with a real contact. |
| `3:30–4:15` | **Shipments & Buyer Portal** (`/app/shipments`, `/portal/[token]`) | Show the Hamburg order with its shipment underneath and the immutable original planned date vs. revised ETA. Open the private buyer link in incognito (and switch to **العربية RTL**!). |
| `4:15–5:00` | **Reports & Arabic RTL** (`/app/reports`) | End on revenue: **Win Rate**, **Quote-to-Order Rate**, **Pipeline by Country** with flags (`🇩🇪 DE`, `🇦🇪 AE`, `🇬🇧 GB`, `🇸🇦 SA`, `🇪🇬 EG`), and switch the app to **العربية (RTL)** to show mirrored sidebar and cards. |

---

## Landing-Page Screen Recording Shot List (90 Seconds)
1. `0–15s`: Mobile Capture Lead card photo → extracted contact & notes.
2. `15–35s`: Deal stepper + Quote Builder (show margin panel).
3. `35–50s`: Customer PDF opened side-by-side (zero margin visible).
4. `50–65s`: Private Buyer Portal link switched to **العربية (RTL)**.
5. `65–80s`: Today follow-up queue + Shipment milestones.
6. `80–90s`: Reports screen (Pipeline by Country & Quote-to-Order rate).

---

## Checklist 2 — Manual Release QA (Run Before Each Major Demo)
- [ ] **Two-workspace isolation (IDOR):** Sign in to Org A and Org B; swap deal/quote/file IDs in URL → confirm `403/404`.
- [ ] **Sales role limits:** Sign in as `employee`; verify `Payments`, `Reports`, and `Settings` are hidden in sidebar and internal cost/margin never appear in API JSON, UI, PDFs, or AI drafts.
- [ ] **Revoked buyer portal link:** Revoke a portal link and revisit `/portal/[token]` → confirm HTTP `404`.
- [ ] **OCR real cards:** Test 1 English, 1 Arabic, and 1 Chinese exhibition business card photo; verify notes are preserved if OCR misses a field.
- [ ] **Mobile trade-fair speed:** Throttle Chrome DevTools to *Slow 4G* at `375px` width and complete Quick Capture in under 60 seconds.
- [ ] **Dashboard speed:** Confirm `/app` and `/app/today` render in under 2 seconds with the seeded demo dataset.
- [ ] **Error tracking & booking link (optional external config):** Wire Sentry DSN when ready, and add booking calendar URL (e.g., Cal.com / Calendly) to `/contact` once selected.
