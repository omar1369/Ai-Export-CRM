"use client";

import * as React from "react";
import Link from "next/link";
import { EmployeeDashboardData } from "@/lib/types/dashboard";
import { ExecutiveOversightSummary } from "@/lib/services/oversight";
import { ExecutiveOversightPanel } from "@/components/dashboard/executive-oversight-panel";
import { HomeActionCards } from "@/components/dashboard/home-action-cards";
import { DashboardMetricsCard } from "@/components/dashboard/dashboard-metrics-card";
import { useLocale } from "@/components/i18n/locale-provider";
import { formatLocalizedNumber } from "@/lib/i18n";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import {
  Users,
  CalendarCheck2,
  AlertCircle,
  Kanban,
  Mail,
  Camera,
  ArrowRight,
  Clock,
  Plus,
} from "lucide-react";

interface EmployeeDashboardProps {
  data: EmployeeDashboardData;
  userName: string;
  oversight?: ExecutiveOversightSummary;
}

export function EmployeeDashboard({ data, userName, oversight }: EmployeeDashboardProps) {
  const { locale, dict } = useLocale();

  return (
    <div className="space-y-6">
      {/* Welcome & Quick Action Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-surface p-5 sm:p-6 rounded-card border border-border shadow-subtle">
        <div>
          <h2 className="font-serif text-xl sm:text-2xl font-bold text-text-primary">
            {dict.dashboard.welcomeBack}, {userName}
          </h2>
          <p className="text-sm text-text-secondary mt-1">
            {dict.dashboard.employeeSubtitle}
          </p>
        </div>
        <Link href="/app/capture/new" className="shrink-0">
          <Button variant="default" size="default" className="w-full sm:w-auto font-semibold">
            <Camera className="me-2 h-4 w-4" />
            {dict.dashboard.quickLeadCapture}
          </Button>
        </Link>
      </div>

      {/* 3 Calm Action Cards: What do I do now? */}
      <HomeActionCards
        followUpsDueCount={data.dueTodayFollowUpsCount + data.overdueTasksCount}
        quotesWaitingCount={oversight?.quotesAwaitingApprovalOrResponse.length ?? 0}
        shipmentsMovedCount={
          (oversight?.upcomingAndMissedMilestones.length ?? 0) +
          (oversight?.staleShipments.length ?? 0)
        }
        hasDeals={data.activeOpportunitiesCount > 0}
      />

      {/* Metric Cards Row */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 sm:gap-4">
        <DashboardMetricsCard
          label={dict.dashboard.assignedClients}
          value={formatLocalizedNumber(data.assignedClientsCount, locale)}
          icon={Users}
          href="/app/contacts"
        />
        <DashboardMetricsCard
          label={dict.dashboard.dueTodayFollowUps}
          value={formatLocalizedNumber(data.dueTodayFollowUpsCount, locale)}
          icon={CalendarCheck2}
          badgeVariant="warning"
          href="/app/follow-ups"
        />
        <DashboardMetricsCard
          label={dict.dashboard.overdueTasks}
          value={formatLocalizedNumber(data.overdueTasksCount, locale)}
          icon={AlertCircle}
          badgeVariant="danger"
          href="/app/tasks"
        />
        <DashboardMetricsCard
          label={dict.dashboard.activeOpportunities}
          value={formatLocalizedNumber(data.activeOpportunitiesCount, locale)}
          icon={Kanban}
          href="/app/pipeline"
        />
        <DashboardMetricsCard
          label={dict.dashboard.awaitingReplies}
          value={formatLocalizedNumber(data.awaitingRepliesCount, locale)}
          icon={Mail}
          href="/app/email-drafts"
        />
      </div>

      {/* 2-Column Detailed Section */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Priority Tasks & Follow-ups */}
        <Card className="border-border bg-surface shadow-subtle">
          <CardHeader className="flex flex-row items-center justify-between pb-3 border-b border-border">
            <div>
              <CardTitle className="text-base font-semibold text-text-primary">
                Follow-ups & Priority Tasks
              </CardTitle>
              <CardDescription className="text-xs text-text-secondary mt-0.5">
                Tasks assigned to you requiring immediate action
              </CardDescription>
            </div>
            <Link href="/app/tasks">
              <Button variant="ghost" size="sm" className="text-xs">
                View All
                <ArrowRight className="ms-1 h-3.5 w-3.5" />
              </Button>
            </Link>
          </CardHeader>
          <CardContent className="pt-4">
            {data.upcomingTasks.length === 0 ? (
              <EmptyState
                icon={<CalendarCheck2 className="h-6 w-6 text-primary" />}
                title="No Pending Follow-ups"
                description="You have completed all scheduled tasks and follow-ups. Great job staying on top of your export leads!"
                action={
                  <Link href="/app/tasks">
                    <Button variant="secondary" size="sm">
                      <Plus className="me-1.5 h-3.5 w-3.5" />
                      Create a Task
                    </Button>
                  </Link>
                }
              />
            ) : (
              <div className="divide-y divide-border">
                {data.upcomingTasks.map((task) => (
                  <div
                    key={task.id}
                    className="py-3 flex items-start justify-between gap-3 text-start"
                  >
                    <div className="space-y-1 min-w-0 flex-1">
                      <p className="text-sm font-medium text-text-primary truncate">
                        {task.title}
                      </p>
                      <div className="flex items-center gap-2 text-xs text-text-secondary">
                        {task.contactName && <span>Client: {task.contactName}</span>}
                        {task.dealName && <span>• Deal: {task.dealName}</span>}
                      </div>
                    </div>
                    <div className="flex flex-col items-end gap-1 shrink-0">
                      <Badge
                        variant={
                          task.priority === "urgent"
                            ? "danger"
                            : task.priority === "high"
                            ? "warning"
                            : "outline"
                        }
                        className="text-[10px]"
                      >
                        {task.priority}
                      </Badge>
                      <span
                        className={`text-[11px] flex items-center gap-1 ${
                          task.isOverdue ? "text-danger font-semibold" : "text-text-muted"
                        }`}
                      >
                        <Clock className="h-3 w-3" />
                        {new Date(task.dueAt).toLocaleDateString()}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Recent Lead Captures */}
        <Card className="border-border bg-surface shadow-subtle">
          <CardHeader className="flex flex-row items-center justify-between pb-3 border-b border-border">
            <div>
              <CardTitle className="text-base font-semibold text-text-primary">
                Recent Lead Captures
              </CardTitle>
              <CardDescription className="text-xs text-text-secondary mt-0.5">
                Exhibition and direct contacts captured under your ownership
              </CardDescription>
            </div>
            <Link href="/app/contacts">
              <Button variant="ghost" size="sm" className="text-xs">
                All Contacts
                <ArrowRight className="ms-1 h-3.5 w-3.5" />
              </Button>
            </Link>
          </CardHeader>
          <CardContent className="pt-4">
            {data.recentCaptures.length === 0 ? (
              <EmptyState
                icon={<Camera className="h-6 w-6 text-primary" />}
                title="No Leads Captured Yet"
                description="Use the mobile camera or upload a business card photo to automatically extract buyer requirements and contact details."
                action={
                  <Link href="/app/capture/new">
                    <Button variant="default" size="sm">
                      <Camera className="me-1.5 h-3.5 w-3.5" />
                      Capture First Lead
                    </Button>
                  </Link>
                }
              />
            ) : (
              <div className="divide-y divide-border">
                {data.recentCaptures.map((contact) => (
                  <Link
                    key={contact.id}
                    href={`/app/contacts/${contact.id}`}
                    className="py-3 flex items-center justify-between gap-3 text-start hover:bg-surface-muted/50 rounded-control px-2 -mx-2 transition-colors"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-text-primary truncate">
                        {contact.fullName}
                      </p>
                      <p className="text-xs text-text-secondary truncate">
                        {contact.companyName || "Independent Trader"}
                        {contact.countryCode && ` • ${contact.countryCode}`}
                      </p>
                    </div>
                    <Badge variant="secondary" className="capitalize text-[10px] shrink-0">
                      {contact.status}
                    </Badge>
                  </Link>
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
