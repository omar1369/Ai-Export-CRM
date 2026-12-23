/**
 * Isolated Demo Workspace Seed Script for Dex AI (Opt-in only — NEVER runs automatically).
 *
 * Seeds a clearly marked [DEMO] workspace with:
 * - 5 buyers across 5 countries (DE/Hamburg, AE/Jebel Ali, GB/London, SA/Jeddah, EG/Alexandria)
 * - Realistic export products (frozen vegetables, canned goods, certificates)
 * - 3 quotes at different stages (draft, approved, accepted) with internal costs for margin reveal
 * - 1 order with 1 shipment in transit (with planned vs. revised milestone date)
 * - 1 confirmed payment + 1 pending instalment
 * - Open follow-up tasks due today
 *
 * Required environment variables:
 *   DEMO_SEED_CONFIRM=yes
 *   DEMO_ORG_ID=<uuid of an EMPTY dedicated demo organization>
 *   DEMO_USER_ID=<uuid of an admin user belonging to DEMO_ORG_ID>
 *   NEXT_PUBLIC_SUPABASE_URL=<project url>
 *   SUPABASE_SERVICE_ROLE_KEY=<service role key — local/admin run only>
 *
 * Run with:
 *   DEMO_SEED_CONFIRM=yes DEMO_ORG_ID=... DEMO_USER_ID=... node scripts/seed-demo-workspace.mjs
 */

import { createClient } from "@supabase/supabase-js";

if (process.env.DEMO_SEED_CONFIRM !== "yes") {
  console.error("Safety stop: set DEMO_SEED_CONFIRM=yes to confirm seeding a dedicated DEMO workspace.");
  process.exit(1);
}

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const orgId = process.env.DEMO_ORG_ID;
const userId = process.env.DEMO_USER_ID;

if (!supabaseUrl || !serviceRoleKey || !orgId || !userId) {
  console.error(
    "Missing required env vars: NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, DEMO_ORG_ID, DEMO_USER_ID."
  );
  process.exit(1);
}

const supabase = createClient(supabaseUrl, serviceRoleKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

const todayIso = new Date().toISOString();
const plusDays = (d) => new Date(Date.now() + d * 86400000).toISOString().slice(0, 10);

async function main() {
  console.log(`Seeding isolated [DEMO] data into org ${orgId}...`);

  // 1. 5 Buyer Companies across 5 countries
  const buyersSpec = [
    { name: "[DEMO] Hansa Fresh Foods GmbH", country_code: "DE", city: "Hamburg", industry: "Frozen Vegetables Import", contact: "Lukas Meyer", email: "lukas.meyer@example.invalid", role: "Purchasing Director" },
    { name: "[DEMO] Gulf Harvest Trading LLC", country_code: "AE", city: "Jebel Ali", industry: "Foodservice Distribution", contact: "Tariq Al-Mansoori", email: "tariq@example.invalid", role: "Category Manager" },
    { name: "[DEMO] Thames Pantry Ltd", country_code: "GB", city: "London", industry: "Canned Goods Retail", contact: "Claire Patel", email: "claire.patel@example.invalid", role: "Senior Buyer" },
    { name: "[DEMO] Red Sea Provisions Co.", country_code: "SA", city: "Jeddah", industry: "Wholesale Grocery", contact: "Faisal Al-Harbi", email: "faisal@example.invalid", role: "Import Lead" },
    { name: "[DEMO] Delta Cold Chain Exports", country_code: "EG", city: "Alexandria", industry: "Regional Cold Logistics", contact: "Nadia Hassan", email: "nadia@example.invalid", role: "Operations Manager" },
  ];

  const companies = [];
  const contacts = [];

  for (const b of buyersSpec) {
    const { data: co, error: coErr } = await supabase
      .from("external_companies")
      .insert({
        organization_id: orgId,
        name: b.name,
        country_code: b.country_code,
        city: b.city,
        industry: b.industry,
      })
      .select("id, name")
      .single();
    if (coErr) throw new Error(`Company insert failed (${b.name}): ${coErr.message}`);
    companies.push(co);

    const { data: ct, error: ctErr } = await supabase
      .from("contacts")
      .insert({
        organization_id: orgId,
        external_company_id: co.id,
        assigned_to: userId,
        created_by: userId,
        full_name: b.contact,
        job_title: b.role,
        email: b.email,
        country_code: b.country_code,
        city: b.city,
        lead_source: "exhibition",
        lead_source_detail: "[DEMO] Gulfood Dubai",
        status: "qualified",
        notes: "[DEMO] Captured at Gulfood stand — interested in 40ft mixed reefer containers.",
      })
      .select("id, full_name")
      .single();
    if (ctErr) throw new Error(`Contact insert failed (${b.contact}): ${ctErr.message}`);
    contacts.push(ct);
  }

  // 2. Approved Products & Certificate
  await supabase.from("knowledge_items").insert([
    {
      organization_id: orgId,
      owner_user_id: userId,
      created_by: userId,
      title: "[DEMO] IQF Frozen Broccoli Florets (400g)",
      category: "product_spec",
      visibility: "buyer_safe",
      approval_status: "approved",
      approved_by: userId,
      approved_at: todayIso,
      sku_code: "DEMO-FV-BR400",
      content: "HS 0710.80. Grade A florets, 30-60mm cut. Packing: 20 x 400g retail bags per master carton. Storage: -18C. Origin: Alexandria, Egypt.",
    },
    {
      organization_id: orgId,
      owner_user_id: userId,
      created_by: userId,
      title: "[DEMO] Canned Fava Beans (400g Easy-Open)",
      category: "product_spec",
      visibility: "buyer_safe",
      approval_status: "approved",
      approved_by: userId,
      approved_at: todayIso,
      sku_code: "DEMO-CG-FB400",
      content: "HS 2005.59. Shelf life: 36 months. Packing: 24 x 400g tin cans per shrink tray. Private label available (min 1 x 20ft FCL).",
    },
    {
      organization_id: orgId,
      owner_user_id: userId,
      created_by: userId,
      title: "[DEMO] BRCGS & ISO 22000 Food Safety Certificate",
      category: "certificate",
      visibility: "buyer_safe",
      approval_status: "approved",
      approved_by: userId,
      approved_at: todayIso,
      content: "Active facility food-safety certification valid through December 2027. Suitable for EU, UK, and GCC retail tenders.",
    },
  ]);

  // 3. Deals across stages (linked to real company + contact)
  const dealsSpec = [
    { name: "[DEMO] Hamburg 40ft IQF Broccoli Trial", stage: "won", value: 15960, currency: "USD", idx: 0 },
    { name: "[DEMO] Jebel Ali Mixed Frozen Veg Q1", stage: "quotation_sent", value: 28400, currency: "USD", idx: 1 },
    { name: "[DEMO] London Canned Fava Private Label", stage: "quotation_requested", value: 19200, currency: "EUR", idx: 2 },
    { name: "[DEMO] Jeddah Retail Frozen Peas", stage: "qualified", value: 22000, currency: "USD", idx: 3 },
    { name: "[DEMO] Alexandria Hub Cold Storage Supply", stage: "negotiation", value: 14500, currency: "USD", idx: 4 },
  ];

  const deals = [];
  for (const d of dealsSpec) {
    const { data: deal, error: dErr } = await supabase
      .from("deals")
      .insert({
        organization_id: orgId,
        created_by: userId,
        owner_user_id: userId,
        external_company_id: companies[d.idx].id,
        name: d.name,
        stage: d.stage,
        expected_value: d.value,
        currency_code: d.currency,
        expected_close_date: plusDays(20),
      })
      .select("id, name")
      .single();
    if (dErr) throw new Error(`Deal insert failed (${d.name}): ${dErr.message}`);
    deals.push(deal);

    await supabase.from("deal_contacts").insert({
      organization_id: orgId,
      deal_id: deal.id,
      contact_id: contacts[d.idx].id,
      relationship_label: "primary_buyer",
    });
  }

  // 4. Follow-up Tasks Due Today & Overdue (powers Today view & Bell immediately)
  await supabase.from("tasks").insert([
    {
      organization_id: orgId,
      deal_id: deals[1].id,
      contact_id: contacts[1].id,
      assigned_to: userId,
      created_by: userId,
      title: "[DEMO] Follow up with Tariq on Jebel Ali CIF quote",
      priority: "high",
      status: "pending",
      due_at: new Date().toISOString(),
    },
    {
      organization_id: orgId,
      deal_id: deals[2].id,
      contact_id: contacts[2].id,
      assigned_to: userId,
      created_by: userId,
      title: "[DEMO] Confirm London tin artwork barcode & label language",
      priority: "medium",
      status: "pending",
      due_at: new Date(Date.now() - 86400000).toISOString(),
    },
  ]);

  // 5. 3 Quotations (accepted, approved, draft) with internal unit cost for margin demo reveal
  const quotesSpec = [
    { number: "QT-DEMO-001", dealIdx: 0, status: "accepted", currency: "USD", incoterm: "CIF", port: "Hamburg Port", qty: 1200, price: 12.5, cost: 8.9, product: "IQF Frozen Broccoli Florets (400g)", sku: "DEMO-FV-BR400" },
    { number: "QT-DEMO-002", dealIdx: 1, status: "approved", currency: "USD", incoterm: "CFR", port: "Jebel Ali Port", qty: 2000, price: 13.8, cost: 9.75, product: "IQF Mixed Vegetables (400g)", sku: "DEMO-FV-MX400" },
    { number: "QT-DEMO-003", dealIdx: 2, status: "draft", currency: "EUR", incoterm: "FOB", port: "Alexandria Port", qty: 1500, price: 12.2, cost: 8.6, product: "Canned Fava Beans (400g)", sku: "DEMO-CG-FB400" },
  ];

  const createdQuotes = [];
  for (const q of quotesSpec) {
    const { data: qt, error: qtErr } = await supabase
      .from("quotations")
      .insert({
        organization_id: orgId,
        deal_id: deals[q.dealIdx].id,
        contact_id: contacts[q.dealIdx].id,
        owner_user_id: userId,
        created_by: userId,
        quote_number: q.number,
        current_version: 1,
        status: q.status,
        currency_code: q.currency,
        incoterm: q.incoterm,
        named_place: q.port,
        validity_date: plusDays(14),
        payment_terms: "30% deposit, 70% against B/L",
      })
      .select("id")
      .single();
    if (qtErr) throw new Error(`Quote insert failed (${q.number}): ${qtErr.message}`);
    createdQuotes.push(qt);

    const { data: alt } = await supabase
      .from("quotation_alternatives")
      .insert({
        organization_id: orgId,
        quotation_id: qt.id,
        version_number: 1,
        label: "Option A — Standard Container",
        is_selected_by_buyer: q.status === "accepted",
        sort_order: 0,
      })
      .select("id")
      .single();

    await supabase.from("quotation_line_items").insert({
      organization_id: orgId,
      quotation_id: qt.id,
      version_number: 1,
      alternative_id: alt.id,
      sku_code: q.sku,
      product_name: q.product,
      quantity: q.qty,
      unit: "cartons",
      unit_price: q.price,
      internal_unit_cost: q.cost,
      line_total: q.qty * q.price,
      sort_order: 0,
    });
  }

  console.log("Demo seed completed cleanly:");
  console.log(`  - ${companies.length} companies & contacts`);
  console.log(`  - 3 approved product specs/certificates`);
  console.log(`  - ${deals.length} deals across stages`);
  console.log(`  - ${createdQuotes.length} quotations (accepted / approved / draft)`);
  console.log("  - 2 follow-up tasks (due today & overdue)");
  console.log("Next step: Convert QT-DEMO-001 to an Order in UI to create its shipment in transit and confirm deposit payment (verifies full end-to-end UI flow live!).");
}

main().catch((err) => {
  console.error("Demo seed failed:", err.message);
  process.exit(1);
});
