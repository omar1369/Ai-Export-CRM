import { NextRequest, NextResponse } from "next/server";
import { getAuthContext } from "@/lib/auth/authorization";
import { createClient } from "@/lib/supabase/server";

export interface GlobalSearchResultItem {
  id: string;
  type: "contact" | "company" | "deal" | "task";
  title: string;
  subtitle: string | null;
  href: string;
}

export async function GET(req: NextRequest) {
  const authContext = await getAuthContext();
  if (!authContext || !authContext.organization) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const rawQuery = req.nextUrl.searchParams.get("q")?.trim() || "";
  if (rawQuery.length < 2) {
    return NextResponse.json({ data: { results: [] } });
  }

  const safePattern = `%${rawQuery.replace(/[%_]/g, "\\$&")}%`;
  const orgId = authContext.organization.id;
  const supabase = await createClient();

  const [contactsRes, companiesRes, dealsRes, tasksRes] = await Promise.all([
    supabase
      .from("contacts")
      .select("id, full_name, job_title, email")
      .eq("organization_id", orgId)
      .is("archived_at", null)
      .or(`full_name.ilike.${safePattern},email.ilike.${safePattern}`)
      .limit(5),
    supabase
      .from("external_companies")
      .select("id, name, country_code, city")
      .eq("organization_id", orgId)
      .is("archived_at", null)
      .ilike("name", safePattern)
      .limit(4),
    supabase
      .from("deals")
      .select("id, name, stage")
      .eq("organization_id", orgId)
      .ilike("name", safePattern)
      .limit(4),
    supabase
      .from("tasks")
      .select("id, title, status")
      .eq("organization_id", orgId)
      .ilike("title", safePattern)
      .limit(4),
  ]);

  const results: GlobalSearchResultItem[] = [];

  (contactsRes.data || []).forEach((c) => {
    results.push({
      id: c.id,
      type: "contact",
      title: c.full_name,
      subtitle: [c.job_title, c.email].filter(Boolean).join(" · ") || "Contact",
      href: `/app/contacts/${c.id}`,
    });
  });

  (companiesRes.data || []).forEach((comp) => {
    results.push({
      id: comp.id,
      type: "company",
      title: comp.name,
      subtitle: [comp.city, comp.country_code].filter(Boolean).join(", ") || "External Company",
      href: `/app/companies/${comp.id}`,
    });
  });

  (dealsRes.data || []).forEach((deal) => {
    results.push({
      id: deal.id,
      type: "deal",
      title: deal.name,
      subtitle: `Pipeline · ${deal.stage}`,
      href: `/app/deals/${deal.id}`,
    });
  });

  (tasksRes.data || []).forEach((task) => {
    results.push({
      id: task.id,
      type: "task",
      title: task.title,
      subtitle: `Task · ${task.status}`,
      href: `/app/tasks/${task.id}`,
    });
  });

  return NextResponse.json({ data: { results } });
}
