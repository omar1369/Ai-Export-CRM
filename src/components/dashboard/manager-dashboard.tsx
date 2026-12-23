"use client";

import * as React from "react";
import Link from "next/link";
import { ManagerDashboardData } from "@/lib/types/dashboard";
import { ExecutiveOversightSummary } from "@/lib/services/oversight";
import { ExecutiveOversightPanel } from "@/components/dashboard/executive-oversight-panel";
import { HomeActionCards } from "@/components/dashboard/home-action-cards";
import { DashboardMetricsCard } from "@/components/dashboard/dashboard-metrics-card";
import { useLocale } from "@/components/i18n/locale-provider";
import { formatLocalizedCurrency, formatLocalizedNumber } from "@/lib/i18n";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import {
  Users,
  UserX,
  AlertTriangle,
  Kanban,
  DollarSign,
  ArrowRight,
  ShieldCheck,
  UserPlus,
  Activity,
} from "lucide-react";

interface ManagerDashboardProps {
  data: ManagerDashboardData;
  userName: string;
  organizationName: string;
  oversight?: ExecutiveOversightSummary;
}

export function ManagerDashboard({
  data,
  userName,
  organizationName,
  oversight,
}: ManagerDashboardProps) {
  const { locale, dict } = useLocale();
  const formattedPipelineValue =
    data.pipelineTotalValue !== null
      ? formatLocalizedCurrency(data.pipelineTotalValue, data.currency || "USD", locale)
      : "—";

  return (
    <div className="space-y-6">
      {/* Management Overview Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-surface p-5 sm:p-6 rounded-card border border-border shadow-subtle">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Badge variant="outline" className="text-[11px]">
              {dict.roles[data.role]}
            </Badge>
            <span className="text-xs text-text-muted">{organizationName}</span>
          </div>
          <h2 className="font-serif text-xl sm:text-2xl font-bold text-text-primary">
            {dict.dashboard.managerHeading} — {userName}
          </h2>
          <p className="text-sm text-text-secondary mt-1">
            {dict.dashboard.managerSubtitle}
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <Link href="/app/team">
            <Button variant="secondary" size="default" className="text-xs sm:text-sm">
              <UserPlus className="me-1.5 h-4 w-4" />
              {dict.dashboard.inviteMember}
            </Button>
          </Link>
        </div>
      </div>

      {/* 3 Calm Action Cards: What do I do now? */}
      <HomeActionCards
        followUpsDueCount={
          data.teamOverdueTasksCount + (oversight?.incompleteBriefsAndSla.length ?? 0)
        }
        quotesWaitingCount={oversight?.quotesAwaitingApprovalOrResponse.length ?? 0}
        shipmentsMovedCount={
          (oversight?.upcomingAndMissedMilestones.length ?? 0) +
          (oversight?.staleShipments.length ?? 0)
        }
        hasDeals={data.activePipelineDealsCount > 0}
      />

      {/* Metric Cards Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 sm:gap-4">
        <DashboardMetricsCard
          label={dict.dashboard.totalOrgContacts}
          value={formatLocalizedNumber(data.teamTotalContactsCount, locale)}
          icon={Users}
          href="/app/contacts"
        />
        <DashboardMetricsCard
          label={dict.dashboard.unassignedLeads}
          value={formatLocalizedNumber(data.unassignedLeadsCount, locale)}
          icon={UserX}
          badgeText={data.unassignedLeadsCount > 0 ? dict.common.restricted : undefined}
          badgeVariant="warning"
          href="/app/contacts?filter=unassigned"
        />
        <DashboardMetricsCard
          label={dict.dashboard.teamOverdueTasks}
          value={formatLocalizedNumber(data.teamOverdueTasksCount, locale)}
          icon={AlertTriangle}
          badgeText={data.teamOverdueTasksCount > 0 ? dict.dashboard.overdueTasks : undefined}
          badgeVariant="danger"
          href="/app/tasks"
        />
        <DashboardMetricsCard
          label={dict.dashboard.activeOrgDeals}
          value={formatLocalizedNumber(data.activePipelineDealsCount, locale)}
          icon={Kanban}
          href="/app/pipeline"
        />
        <DashboardMetricsCard
          label={dict.dashboard.pipelineValue}
          value={formattedPipelineValue}
          icon={DollarSign}
          href="/app/pipeline"
        />
      </div>

      {/* 2-Column Management Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Unassigned Leads Queue */}
        <Card className="border-border bg-surface shadow-subtle">
          <CardHeader className="flex flex-row items-center justify-between pb-3 border-b border-border">
            <div>
              <CardTitle className="text-base font-semibold text-text-primary flex items-center gap-2">
                <UserX className="h-4 w-4 text-warning" />
                {dict.dashboard.unassignedLeadsQueue}
              </CardTitle>
              <CardDescription className="text-xs text-text-secondary mt-0.5">
                New leads that still need an owner assigned
              </CardDescription>
            </div>
            <Link href="/app/contacts?filter=unassigned">
              <Button variant="ghost" size="sm" className="text-xs">
                Manage All
                <ArrowRight className="ms-1 h-3.5 w-3.5" />
              </Button>
            </Link>
          </CardHeader>
          <CardContent className="pt-4">
            {data.unassignedLeadsQueue.length === 0 ? (
              <EmptyState
                icon={<ShieldCheck className="h-6 w-6 text-success" />}
                title="All Leads Assigned"
                description="Every captured trade contact has an assigned owner. Unassigned exhibition captures will automatically appear here."
              />
            ) : (
              <div className="divide-y divide-border">
                {data.unassignedLeadsQueue.map((lead) => (
                  <div
                    key={lead.id}
                    className="py-3 flex items-center justify-between gap-3 text-start"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-text-primary truncate">
                        {lead.fullName}
                      </p>
                      <p className="text-xs text-text-secondary truncate">
                        {lead.companyName || "Company not detected"}
                        {lead.countryCode && ` • ${lead.countryCode}`}
                      </p>
                    </div>
                    <Link href={`/app/contacts/${lead.id}`}>
                      <Button variant="secondary" size="sm" className="text-xs shrink-0">
                        Assign Owner
                      </Button>
                    </Link>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Team Activity Audit Stream */}
        <Card className="border-border bg-surface shadow-subtle">
          <CardHeader className="flex flex-row items-center justify-between pb-3 border-b border-border">
            <div>
              <CardTitle className="text-base font-semibold text-text-primary flex items-center gap-2">
                <Activity className="h-4 w-4 text-primary" />
                {dict.dashboard.teamActivityTitle}
              </CardTitle>
              <CardDescription className="text-xs text-text-secondary mt-0.5">
                Recent contact updates, meeting logs, and stage transitions
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent className="pt-4">
            {data.teamActivityRecent.length === 0 ? (
              <EmptyState
                icon={<Activity className="h-6 w-6 text-primary" />}
                title="No Team Activity Yet"
                description="Live audit events from your sales representatives (card captures, meeting logs, stage movements) will populate here."
              />
            ) : (
              <div className="divide-y divide-border">
                {data.teamActivityRecent.map((act) => (
                  <div
                    key={act.id}
                    className="py-3 flex items-start justify-between gap-3 text-start"
                  >
                    <div className="space-y-0.5 min-w-0 flex-1">
                      <p className="text-xs font-semibold text-text-primary">
                        {act.actorName}
                      </p>
                      <p className="text-xs text-text-secondary">
                        <span className="capitalize">{act.action.replace(/_/g, " ")}</span> on{" "}
                        <span className="font-mono text-[11px]">{act.entityType}</span>
                      </p>
                    </div>
                    <span className="text-[11px] text-text-muted shrink-0">
                      {new Date(act.occurredAt).toLocaleDateString()}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {oversight && <ExecutiveOversightPanel oversight={oversight} />}
    </div>
  );
}
