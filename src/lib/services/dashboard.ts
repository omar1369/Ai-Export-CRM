import { createClient } from "@/lib/supabase/server";
import { Role } from "@/lib/auth/authorization";
import { getTimezoneDayBounds } from "@/lib/utils/timezone";
import {
  DashboardData,
  EmployeeDashboardData,
  ManagerDashboardData,
  RecentContactItem,
  UpcomingTaskItem,
  TeamActivityItem,
} from "@/lib/types/dashboard";

export interface FetchDashboardParams {
  organizationId: string;
  userId: string;
  role: Role;
  timeZone?: string;
}

/**
 * Retrieves role-aware dashboard data scoped strictly to the specified tenant.
 * Zero fabricated production KPIs: returns real counts and genuine empty lists.
 */
export async function getDashboardData({
  organizationId,
  userId,
  role,
  timeZone = "UTC",
}: FetchDashboardParams): Promise<DashboardData> {
  const supabase = await createClient();

  if (role === "employee") {
    return await getEmployeeDashboardData({ supabase, organizationId, userId, timeZone });
  }

  return await getManagerDashboardData({ supabase, organizationId, role });
}

interface SupabaseClientContext {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  supabase: any;
  organizationId: string;
  userId?: string;
  timeZone?: string;
}

async function getEmployeeDashboardData({
  supabase,
  organizationId,
  userId,
  timeZone = "UTC",
}: Required<Omit<SupabaseClientContext, "timeZone">> & { timeZone?: string }): Promise<EmployeeDashboardData> {
  let assignedClientsCount = 0;
  let dueTodayFollowUpsCount = 0;
  let overdueTasksCount = 0;
  let activeOpportunitiesCount = 0;
  let awaitingRepliesCount = 0;
  const recentCaptures: RecentContactItem[] = [];
  const upcomingTasks: UpcomingTaskItem[] = [];

  try {
    // 1. Assigned Contacts Count & Recent 5 Captures
    const { data: contactsData, count: contactsCount } = await supabase
      .from("contacts")
      .select("id, full_name, status, lead_source, country_code, created_at, external_companies(name)", {
        count: "exact",
      })
      .eq("organization_id", organizationId)
      .eq("assigned_to", userId)
      .is("archived_at", null)
      .order("created_at", { ascending: false })
      .limit(5);

    if (contactsCount !== null && contactsCount !== undefined) {
      assignedClientsCount = contactsCount;
    }

    if (contactsData) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      contactsData.forEach((c: any) => {
        recentCaptures.push({
          id: c.id,
          fullName: c.full_name,
          companyName: c.external_companies?.name || null,
          countryCode: c.country_code || null,
          status: c.status,
          leadSource: c.lead_source,
          createdAt: c.created_at,
        });
      });
    }
  } catch {
    // Contacts table may not exist yet in Phase 4 - gracefully return 0
  }

  try {
    // 2. Tasks & Follow-ups (evaluated in user's configured export timezone)
    const now = new Date().toISOString();
    const { startIso: todayStartIso, endIso: todayEndIso } = getTimezoneDayBounds(timeZone);

    // Overdue tasks
    const { count: overdueCount } = await supabase
      .from("tasks")
      .select("id", { count: "exact", head: true })
      .eq("organization_id", organizationId)
      .eq("assigned_to", userId)
      .lt("due_at", now)
      .neq("status", "completed");

    if (overdueCount !== null && overdueCount !== undefined) {
      overdueTasksCount = overdueCount;
    }

    // Due today tasks
    const { count: dueTodayCount } = await supabase
      .from("tasks")
      .select("id", { count: "exact", head: true })
      .eq("organization_id", organizationId)
      .eq("assigned_to", userId)
      .gte("due_at", todayStartIso)
      .lte("due_at", todayEndIso)
      .neq("status", "completed");

    if (dueTodayCount !== null && dueTodayCount !== undefined) {
      dueTodayFollowUpsCount = dueTodayCount;
    }

    // Upcoming tasks (next 5)
    const { data: taskData } = await supabase
      .from("tasks")
      .select("id, title, due_at, priority, contacts(full_name), deals(name)")
      .eq("organization_id", organizationId)
      .eq("assigned_to", userId)
      .neq("status", "completed")
      .order("due_at", { ascending: true })
      .limit(5);

    if (taskData) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      taskData.forEach((t: any) => {
        upcomingTasks.push({
          id: t.id,
          title: t.title,
          dueAt: t.due_at,
          priority: t.priority,
          contactName: t.contacts?.full_name || null,
          dealName: t.deals?.name || null,
          isOverdue: new Date(t.due_at) < new Date(),
        });
      });
    }
  } catch {
    // Tasks table may not exist yet in Phase 4 - gracefully return 0
  }

  try {
    // 3. Active Opportunities Count
    const { count: dealsCount } = await supabase
      .from("deals")
      .select("id", { count: "exact", head: true })
      .eq("organization_id", organizationId)
      .eq("owner_user_id", userId)
      .not("stage", "in", '("closed_won","closed_lost")');

    if (dealsCount !== null && dealsCount !== undefined) {
      activeOpportunitiesCount = dealsCount;
    }
  } catch {
    // Deals table not yet created
  }

  try {
    // 4. Awaiting Replies Count (manually sent email drafts)
    const { count: draftsCount } = await supabase
      .from("email_drafts")
      .select("id", { count: "exact", head: true })
      .eq("organization_id", organizationId)
      .eq("status", "manually_sent");

    if (draftsCount !== null && draftsCount !== undefined) {
      awaitingRepliesCount = draftsCount;
    }
  } catch {
    // Email drafts table not yet created
  }

  return {
    role: "employee",
    assignedClientsCount,
    dueTodayFollowUpsCount,
    overdueTasksCount,
    activeOpportunitiesCount,
    awaitingRepliesCount,
    recentCaptures,
    upcomingTasks,
  };
}

async function getManagerDashboardData({
  supabase,
  organizationId,
  role,
}: {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  supabase: any;
  organizationId: string;
  role: Role;
}): Promise<ManagerDashboardData> {
  let teamTotalContactsCount = 0;
  let unassignedLeadsCount = 0;
  let teamOverdueTasksCount = 0;
  let activePipelineDealsCount = 0;
  let pipelineTotalValue: number | null = null;
  const currency = "USD";
  const unassignedLeadsQueue: RecentContactItem[] = [];
  const teamActivityRecent: TeamActivityItem[] = [];

  try {
    // 1. Team Total Contacts & Unassigned Leads
    const { count: totalContacts } = await supabase
      .from("contacts")
      .select("id", { count: "exact", head: true })
      .eq("organization_id", organizationId)
      .is("archived_at", null);

    if (totalContacts !== null && totalContacts !== undefined) {
      teamTotalContactsCount = totalContacts;
    }

    const { data: unassignedData, count: unassignedCount } = await supabase
      .from("contacts")
      .select("id, full_name, status, lead_source, country_code, created_at, external_companies(name)", {
        count: "exact",
      })
      .eq("organization_id", organizationId)
      .is("assigned_to", null)
      .is("archived_at", null)
      .order("created_at", { ascending: false })
      .limit(5);

    if (unassignedCount !== null && unassignedCount !== undefined) {
      unassignedLeadsCount = unassignedCount;
    }

    if (unassignedData) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      unassignedData.forEach((c: any) => {
        unassignedLeadsQueue.push({
          id: c.id,
          fullName: c.full_name,
          companyName: c.external_companies?.name || null,
          countryCode: c.country_code || null,
          status: c.status,
          leadSource: c.lead_source,
          createdAt: c.created_at,
        });
      });
    }
  } catch {
    // Contacts table not yet migrated
  }

  try {
    // 2. Team Overdue Tasks
    const now = new Date().toISOString();
    const { count: overdueCount } = await supabase
      .from("tasks")
      .select("id", { count: "exact", head: true })
      .eq("organization_id", organizationId)
      .lt("due_at", now)
      .neq("status", "completed");

    if (overdueCount !== null && overdueCount !== undefined) {
      teamOverdueTasksCount = overdueCount;
    }
  } catch {
    // Tasks table not yet migrated
  }

  try {
    // 3. Active Pipeline Deals & Total Value
    const { data: dealsData, count: dealsCount } = await supabase
      .from("deals")
      .select("id, expected_value", { count: "exact" })
      .eq("organization_id", organizationId)
      .not("stage", "in", '("closed_won","closed_lost")');

    if (dealsCount !== null && dealsCount !== undefined) {
      activePipelineDealsCount = dealsCount;
    }

    if (dealsData && dealsData.length > 0) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const total = dealsData.reduce((acc: number, d: any) => {
        const val = Number(d.expected_value);
        return isNaN(val) ? acc : acc + val;
      }, 0);
      pipelineTotalValue = total;
    }
  } catch {
    // Deals table not yet migrated
  }

  try {
    // 4. Team Activity Logs
    const { data: activityData } = await supabase
      .from("activity_logs")
      .select("id, action, entity_type, created_at, profiles(full_name)")
      .eq("organization_id", organizationId)
      .order("created_at", { ascending: false })
      .limit(6);

    if (activityData) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      activityData.forEach((a: any) => {
        teamActivityRecent.push({
          id: a.id,
          actorName: a.profiles?.full_name || "Team Member",
          action: a.action,
          entityType: a.entity_type,
          entityName: null,
          occurredAt: a.created_at,
        });
      });
    }
  } catch {
    // Activity logs not yet migrated
  }

  return {
    role: role === "finance" ? "finance" : "manager",
    teamTotalContactsCount,
    unassignedLeadsCount,
    teamOverdueTasksCount,
    activePipelineDealsCount,
    pipelineTotalValue,
    currency,
    unassignedLeadsQueue,
    teamActivityRecent,
  };
}
