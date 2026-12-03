export interface DashboardMetric {
  label: string;
  value: number | string;
  changeDescription?: string;
  badgeVariant?: "default" | "secondary" | "outline" | "success" | "warning" | "danger" | "info";
  href?: string;
}

export interface RecentContactItem {
  id: string;
  fullName: string;
  companyName: string | null;
  countryCode: string | null;
  status: string;
  leadSource: string;
  createdAt: string;
}

export interface UpcomingTaskItem {
  id: string;
  title: string;
  dueAt: string;
  priority: "low" | "medium" | "high" | "urgent";
  contactName: string | null;
  dealName: string | null;
  isOverdue: boolean;
}

export interface TeamActivityItem {
  id: string;
  actorName: string;
  action: string;
  entityType: string;
  entityName: string | null;
  occurredAt: string;
}

export interface EmployeeDashboardData {
  role: "employee";
  assignedClientsCount: number;
  dueTodayFollowUpsCount: number;
  overdueTasksCount: number;
  activeOpportunitiesCount: number;
  awaitingRepliesCount: number;
  recentCaptures: RecentContactItem[];
  upcomingTasks: UpcomingTaskItem[];
}

export interface ManagerDashboardData {
  role: "manager" | "admin" | "finance";
  teamTotalContactsCount: number;
  unassignedLeadsCount: number;
  teamOverdueTasksCount: number;
  activePipelineDealsCount: number;
  pipelineTotalValue: number | null;
  currency: string;
  unassignedLeadsQueue: RecentContactItem[];
  teamActivityRecent: TeamActivityItem[];
}

export type DashboardData = EmployeeDashboardData | ManagerDashboardData;
