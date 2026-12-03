import { NextRequest, NextResponse } from "next/server";
import { getAuthContext } from "@/lib/auth/authorization";
import { listContacts } from "@/lib/services/contacts";
import { createClient } from "@/lib/supabase/server";

export async function GET(req: NextRequest) {
  try {
    const authContext = await getAuthContext();
    if (!authContext || !authContext.organization) {
      return NextResponse.json(
        { error: "Unauthorized. An active organization workspace is required." },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(req.url);
    const search = searchParams.get("search") || undefined;
    const status = searchParams.get("status") || undefined;
    const leadSource = searchParams.get("leadSource") || undefined;
    const countryCode = searchParams.get("countryCode") || undefined;
    const assignedTo = searchParams.get("assignedTo") || undefined;
    const page = parseInt(searchParams.get("page") || "1", 10);
    const limit = parseInt(searchParams.get("limit") || "25", 10);

    const result = await listContacts(authContext.organization.id, {
      search,
      status,
      leadSource,
      countryCode,
      assignedTo,
      page,
      limit,
    });

    return NextResponse.json({ data: result });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to fetch contacts";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const authContext = await getAuthContext();
    if (!authContext || !authContext.organization) {
      return NextResponse.json(
        { error: "Unauthorized. An active organization workspace is required." },
        { status: 401 }
      );
    }

    const body = await req.json();
    if (!body.full_name || !body.full_name.trim()) {
      return NextResponse.json({ error: "Full name is required" }, { status: 400 });
    }

    // Option B: Employees and Finance users assign newly created contacts to themselves
    let assignedTo = body.assigned_to;
    if (authContext.role === "employee" || authContext.role === "finance") {
      assignedTo = authContext.userId;
    }

    const supabase = await createClient();
    const { data: newContact, error } = await supabase
      .from("contacts")
      .insert({
        organization_id: authContext.organization.id,
        external_company_id: body.external_company_id || null,
        assigned_to: assignedTo || null,
        full_name: body.full_name.trim(),
        job_title: body.job_title || null,
        email: body.email || null,
        phone: body.phone || null,
        website: body.website || null,
        country_code: body.country_code ? body.country_code.slice(0, 2).toUpperCase() : null,
        city: body.city || null,
        lead_source: body.lead_source || "exhibition",
        status: body.status || "new",
        notes: body.notes || null,
        created_by: authContext.userId,
      })
      .select("id")
      .single();

    if (error || !newContact) {
      throw new Error(error?.message || "Failed to create contact");
    }

    return NextResponse.json({ data: { id: newContact.id } }, { status: 201 });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to create contact";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
