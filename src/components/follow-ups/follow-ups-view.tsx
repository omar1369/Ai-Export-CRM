"use client";

import * as React from "react";
import Link from "next/link";
import {
  CalendarCheck2,
  Clock,
  AlertCircle,
  Mail,
  Send,
  MessageSquare,
  Square,
  CheckSquare,
  Building,
  User,
  ArrowRight,
} from "lucide-react";
import { TaskItem, TaskStatus } from "@/lib/services/tasks";
import { EmailDraftItem } from "@/lib/services/email-drafts";
import { FollowUpOperationalAlerts } from "@/lib/services/follow-ups";
import { Role } from "@/lib/auth/authorization";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { formatTaskDueDate, formatSlaWindowLabel } from "@/lib/utils/timezone";

interface FollowUpsViewProps {
  initialDueToday: TaskItem[];
  initialOverdue: TaskItem[];
  initialUpcoming: TaskItem[];
  initialAwaitingReply: EmailDraftItem[];
  initialPendingDrafts: EmailDraftItem[];
  initialRecentlyCompleted: TaskItem[];
  counts: {
    dueToday: number;
    overdue: number;
    upcoming: number;
    awaitingReply: number;
    pendingDrafts: number;
    recentlyCompleted: number;
  };
  currentUserId: string;
  currentUserRole?: Role;
  defaultFollowupHours?: number;
  operationalAlerts?: FollowUpOperationalAlerts;
}

export function FollowUpsView({
  initialDueToday,
  initialOverdue,
  initialUpcoming,
  initialAwaitingReply,
  initialPendingDrafts,
  counts: initialCounts,
  currentUserRole = "employee",
  defaultFollowupHours = 24,
  operationalAlerts = { slaAlerts: [], incompleteBriefs: [], activeSamples: [] },
}: FollowUpsViewProps) {
  const [dueToday, setDueToday] = React.useState<TaskItem[]>(initialDueToday);
  const [overdue, setOverdue] = React.useState<TaskItem[]>(initialOverdue);
  const [upcoming, setUpcoming] = React.useState<TaskItem[]>(initialUpcoming);
  const [awaitingReply, setAwaitingReply] = React.useState<EmailDraftItem[]>(initialAwaitingReply);
  const [pendingDrafts] = React.useState<EmailDraftItem[]>(initialPendingDrafts);
  const [counts, setCounts] = React.useState(initialCounts);

  // Manual record reply modal
  const [replyDraftId, setReplyDraftId] = React.useState<string | null>(null);
  const [replyNotes, setReplyNotes] = React.useState("");
  const [isRecordingReply, setIsRecordingReply] = React.useState(false);

  const handleToggleTask = async (taskId: string, currentStatus: TaskStatus, fromList: "today" | "overdue" | "upcoming") => {
    const nextStatus: TaskStatus = currentStatus === "completed" ? "pending" : "completed";
    try {
      // Optimistic update: remove from active bucket
      if (fromList === "today") setDueToday((prev) => prev.filter((t) => t.id !== taskId));
      if (fromList === "overdue") setOverdue((prev) => prev.filter((t) => t.id !== taskId));
      if (fromList === "upcoming") setUpcoming((prev) => prev.filter((t) => t.id !== taskId));

      await fetch(`/api/tasks/${taskId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });

      setCounts((prev) => ({
        ...prev,
        [fromList === "today" ? "dueToday" : fromList === "overdue" ? "overdue" : "upcoming"]:
          prev[fromList === "today" ? "dueToday" : fromList === "overdue" ? "overdue" : "upcoming"] - 1,
      }));
    } catch {
      // Revert if needed
    }
  };

  const handleSaveReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!replyDraftId || !replyNotes.trim()) return;

    try {
      setIsRecordingReply(true);
      const res = await fetch(`/api/email-drafts/${replyDraftId}/record-reply`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reply_notes: replyNotes.trim() }),
      });

      if (res.ok) {
        setAwaitingReply((prev) => prev.filter((d) => d.id !== replyDraftId));
        setCounts((prev) => ({ ...prev, awaitingReply: Math.max(0, prev.awaitingReply - 1) }));
        setReplyDraftId(null);
        setReplyNotes("");
      }
    } catch (err) {
      console.error("Failed to record reply:", err);
    } finally {
      setIsRecordingReply(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Configurable Post-Meeting SLA Banner */}
      <Card className="p-3.5 border-primary/25 bg-primary/5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs">
        <div className="flex items-center gap-2 text-text-primary">
          <Clock className="h-4 w-4 text-primary shrink-0" />
          <span>
            <strong>Post-Meeting Follow-Up SLA Rule:</strong> Target response window is{" "}
            <Badge variant="info" className="mx-1 font-mono text-[10px]">
              {formatSlaWindowLabel(defaultFollowupHours)}
            </Badge>{" "}
            after buyer capture or meeting.
          </span>
        </div>
        {currentUserRole === "admin" && (
          <Link
            href="/app/settings"
            className="text-[11px] font-semibold text-primary hover:underline shrink-0"
          >
            Configure SLA in Settings &rarr;
          </Link>
        )}
      </Card>

      {/* Quick Stats Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <Card className="p-3 border-danger/30 bg-danger/5 space-y-1">
          <div className="flex items-center justify-between text-xs font-semibold text-danger">
            <span>Overdue</span>
            <AlertCircle className="h-4 w-4" />
          </div>
          <p className="text-2xl font-bold text-danger">{counts.overdue}</p>
          <p className="text-[10px] text-text-muted">Requires immediate action</p>
        </Card>

        <Card className="p-3 border-warning/30 bg-warning/5 space-y-1">
          <div className="flex items-center justify-between text-xs font-semibold text-warning">
            <span>Due Today</span>
            <Clock className="h-4 w-4" />
          </div>
          <p className="text-2xl font-bold text-text-primary">{counts.dueToday}</p>
          <p className="text-[10px] text-text-muted">Scheduled for today</p>
        </Card>

        <Card className="p-3 border-primary/30 bg-primary/5 space-y-1">
          <div className="flex items-center justify-between text-xs font-semibold text-primary">
            <span>Awaiting Reply</span>
            <Send className="h-4 w-4" />
          </div>
          <p className="text-2xl font-bold text-primary">{counts.awaitingReply}</p>
          <p className="text-[10px] text-text-muted">Sent emails pending response</p>
        </Card>

        <Card className="p-3 border-border bg-surface space-y-1">
          <div className="flex items-center justify-between text-xs font-semibold text-text-secondary">
            <span>Upcoming</span>
            <CalendarCheck2 className="h-4 w-4" />
          </div>
          <p className="text-2xl font-bold text-text-primary">{counts.upcoming}</p>
          <p className="text-[10px] text-text-muted">Future follow-ups</p>
        </Card>
      </div>

      {/* Reply Modal */}
      {replyDraftId && (
        <Card className="p-4 border-primary/50 bg-surface shadow-md">
          <form onSubmit={handleSaveReply} className="space-y-3 text-xs">
            <div className="flex items-center justify-between">
              <h4 className="font-bold text-text-primary flex items-center gap-1.5">
                <MessageSquare className="h-4 w-4 text-primary" />
                Record Buyer Response (Manual Tracking)
              </h4>
              <button
                type="button"
                onClick={() => setReplyDraftId(null)}
                className="text-text-muted hover:text-text-primary"
              >
                &times;
              </button>
            </div>
            <p className="text-text-muted text-[11px]">
              Summarize the reply received from the buyer. This will update the relationship status and close the waiting state.
            </p>
            <textarea
              value={replyNotes}
              onChange={(e) => setReplyNotes(e.target.value)}
              placeholder="e.g. Buyer replied asking for 100g sample boxes before committing to full 20ft container..."
              rows={3}
              required
              className="w-full rounded-input border border-border bg-surface p-2.5 text-xs text-text-primary"
            />
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setReplyDraftId(null)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={isRecordingReply}
                className="bg-primary text-primary-foreground font-semibold"
              >
                {isRecordingReply ? "Recording..." : "Save Reply"}
              </Button>
            </div>
          </form>
        </Card>
      )}

      {/* Tabs */}
      <Tabs defaultValue="today" className="space-y-4">
        <TabsList className="bg-surface-muted/50 p-1 border border-border flex flex-wrap h-auto gap-1">
          <TabsTrigger value="today" className="text-xs">
            Due Today ({counts.dueToday})
          </TabsTrigger>
          <TabsTrigger value="overdue" className="text-xs">
            Overdue ({counts.overdue})
          </TabsTrigger>
          <TabsTrigger value="sla" className="text-xs">
            SLA Alerts ({operationalAlerts.slaAlerts.length})
          </TabsTrigger>
          <TabsTrigger value="briefs" className="text-xs">
            Incomplete Briefs ({operationalAlerts.incompleteBriefs.length})
          </TabsTrigger>
          <TabsTrigger value="samples" className="text-xs">
            Sample Queue ({operationalAlerts.activeSamples.length})
          </TabsTrigger>
          <TabsTrigger value="awaiting" className="text-xs">
            Awaiting Response ({counts.awaitingReply})
          </TabsTrigger>
          <TabsTrigger value="upcoming" className="text-xs">
            Upcoming ({counts.upcoming})
          </TabsTrigger>
          <TabsTrigger value="drafts" className="text-xs">
            Drafts ({pendingDrafts.length})
          </TabsTrigger>
        </TabsList>

        {/* 1. Due Today Tab */}
        <TabsContent value="today" className="space-y-3">
          {dueToday.length === 0 ? (
            <EmptyState
              title="All Caught Up for Today"
              description="No follow-up tasks scheduled for today. Check upcoming tasks or start a new lead capture."
              icon={<CheckSquare className="h-6 w-6 text-success" />}
            />
          ) : (
            <div className="space-y-2">
              {dueToday.map((t) => (
                <TaskFollowUpRow
                  key={t.id}
                  task={t}
                  onComplete={() => handleToggleTask(t.id, t.status, "today")}
                />
              ))}
            </div>
          )}
        </TabsContent>

        {/* 2. Overdue Tab */}
        <TabsContent value="overdue" className="space-y-3">
          {overdue.length === 0 ? (
            <EmptyState
              title="Zero Overdue Tasks"
              description="Excellent work. All past tasks have been completed or rescheduled."
              icon={<CheckSquare className="h-6 w-6 text-primary" />}
            />
          ) : (
            <div className="space-y-2">
              {overdue.map((t) => (
                <TaskFollowUpRow
                  key={t.id}
                  task={t}
                  isOverdue
                  onComplete={() => handleToggleTask(t.id, t.status, "overdue")}
                />
              ))}
            </div>
          )}
        </TabsContent>

        {/* 3. Awaiting Response Tab */}
        <TabsContent value="awaiting" className="space-y-3">
          {awaitingReply.length === 0 ? (
            <EmptyState
              title="No Outbound Emails Awaiting Reply"
              description="When you mark an email as sent, it will appear here until you record the buyer's response."
              icon={<Send className="h-6 w-6 text-primary" />}
            />
          ) : (
            <div className="space-y-2">
              {awaitingReply.map((d) => (
                <Card
                  key={d.id}
                  className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-border hover:border-primary/40 transition-colors"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <Badge variant="outline" className="text-[10px] uppercase font-bold text-primary border-primary/30">
                        Awaiting Response
                      </Badge>
                      <span className="text-[11px] text-text-muted flex items-center gap-1">
                        <Clock className="h-3 w-3" />
                        Sent: {d.manuallySentAt ? new Date(d.manuallySentAt).toLocaleDateString() : "Recently"}
                      </span>
                    </div>

                    <h4 className="font-semibold text-xs text-text-primary">
                      {d.subject}
                    </h4>

                    <div className="flex items-center gap-3 text-[11px] text-text-secondary">
                      <span className="flex items-center gap-1">
                        <User className="h-3 w-3 text-text-muted" />
                        {d.recipientName || d.recipientEmail}
                      </span>
                      {d.companyName && (
                        <span className="flex items-center gap-1 text-text-muted">
                          <Building className="h-3 w-3" />
                          {d.companyName}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => {
                        setReplyDraftId(d.id);
                        setReplyNotes("");
                      }}
                      className="bg-primary text-primary-foreground text-xs font-semibold h-8"
                    >
                      <MessageSquare className="h-3.5 w-3.5 mr-1" />
                      Record Reply
                    </Button>

                    <Link
                      href={`/app/email-drafts/${d.id}`}
                      className="inline-flex items-center gap-1 text-xs text-text-secondary hover:text-text-primary p-2"
                    >
                      View Draft
                      <ArrowRight className="h-3 w-3" />
                    </Link>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        {/* 4. Upcoming Tab */}
        <TabsContent value="upcoming" className="space-y-3">
          {upcoming.length === 0 ? (
            <EmptyState
              title="No Upcoming Tasks"
              description="No future follow-ups scheduled yet."
              icon={<CalendarCheck2 className="h-6 w-6 text-primary" />}
            />
          ) : (
            <div className="space-y-2">
              {upcoming.map((t) => (
                <TaskFollowUpRow
                  key={t.id}
                  task={t}
                  onComplete={() => handleToggleTask(t.id, t.status, "upcoming")}
                />
              ))}
            </div>
          )}
        </TabsContent>

        {/* 5. Drafts Tab */}
        <TabsContent value="drafts" className="space-y-3">
          {pendingDrafts.length === 0 ? (
            <EmptyState
              title="No Pending Email Drafts"
              description="Generate follow-up email drafts from any contact profile or lead capture."
              icon={<Mail className="h-6 w-6 text-primary" />}
            />
          ) : (
            <div className="space-y-2">
              {pendingDrafts.map((d) => (
                <Card
                  key={d.id}
                  className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-border hover:border-primary/40 transition-colors"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <Badge variant="secondary" className="text-[10px] uppercase font-bold">
                        {d.status}
                      </Badge>
                      <span className="text-[11px] text-text-muted">
                        v{d.version}
                      </span>
                    </div>

                    <h4 className="font-semibold text-xs text-text-primary">
                      {d.subject}
                    </h4>

                    <span className="text-[11px] text-text-muted block">
                      To: {d.recipientName || d.recipientEmail} {d.companyName && `(${d.companyName})`}
                    </span>
                  </div>

                  <Link
                    href={`/app/email-drafts/${d.id}`}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline px-3 py-1.5 rounded border border-primary/30 hover:bg-primary/5 shrink-0"
                  >
                    Open Draft &rarr;
                  </Link>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        {/* 6. Post-Meeting SLA Alerts Tab */}
        <TabsContent value="sla" className="space-y-3">
          {operationalAlerts.slaAlerts.length === 0 ? (
            <EmptyState
              title="All Leads Followed Up Within SLA"
              description={`No recent leads are awaiting initial follow-up past your ${defaultFollowupHours}h target.`}
              icon={<Clock className="h-6 w-6 text-success" />}
            />
          ) : (
            <div className="space-y-2">
              {operationalAlerts.slaAlerts.map((alert) => (
                <Card
                  key={alert.contactId}
                  className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-border"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <Badge variant={alert.isBreached ? "danger" : "warning"} className="text-[10px]">
                        {alert.isBreached ? `SLA Breached (${alert.hoursElapsed}h)` : `${alert.hoursElapsed}h elapsed`}
                      </Badge>
                      <span className="text-[11px] text-text-muted tabular-nums">
                        SLA Deadline: {new Date(alert.slaDeadlineAt).toLocaleString()}
                      </span>
                    </div>
                    <h4 className="font-semibold text-xs text-text-primary">
                      {alert.contactName}
                      {alert.companyName ? ` (${alert.companyName})` : ""}
                    </h4>
                  </div>
                  <Link
                    href={`/app/contacts/${alert.contactId}`}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline shrink-0"
                  >
                    Open Contact &amp; Draft Follow-up &rarr;
                  </Link>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        {/* 7. Incomplete Buyer Briefs Tab */}
        <TabsContent value="briefs" className="space-y-3">
          {operationalAlerts.incompleteBriefs.length === 0 ? (
            <EmptyState
              title="All Active Briefs Complete"
              description="Every active pipeline opportunity has a structured Buyer Brief with zero unresolved missing-info gaps."
              icon={<CheckSquare className="h-6 w-6 text-success" />}
            />
          ) : (
            <div className="space-y-2">
              {operationalAlerts.incompleteBriefs.map((b) => (
                <Card
                  key={b.dealId}
                  className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-border"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="warning" className="text-[10px]">
                        {b.issueType.replace(/_/g, " ")}
                      </Badge>
                      <Badge variant="outline" className="text-[10px]">
                        {b.stageLabel}
                      </Badge>
                      {b.ownerName && (
                        <span className="text-[11px] text-text-muted">Owner: {b.ownerName}</span>
                      )}
                    </div>
                    <h4 className="font-semibold text-xs text-text-primary">{b.dealName}</h4>
                    <div className="flex flex-wrap gap-1">
                      {b.missingInfo.map((tag) => (
                        <span
                          key={tag}
                          className="text-[10px] px-2 py-0.5 rounded bg-warning/10 text-warning border border-warning/30"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  </div>
                  <Link
                    href={`/app/deals/${b.dealId}`}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline shrink-0"
                  >
                    Complete Brief &rarr;
                  </Link>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        {/* 8. Active Sample Dispatch & Feedback Queue */}
        <TabsContent value="samples" className="space-y-3">
          {operationalAlerts.activeSamples.length === 0 ? (
            <EmptyState
              title="No Open Sample Dispatches or Pending Feedback"
              description="All active export sample dispatches have been completed or closed."
              icon={<CalendarCheck2 className="h-6 w-6 text-success" />}
            />
          ) : (
            <div className="space-y-2">
              {operationalAlerts.activeSamples.map((s) => (
                <Card
                  key={s.id}
                  className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-border"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold text-primary">{s.referenceCode}</span>
                      <Badge variant="info" className="text-[10px]">
                        {s.statusLabel}
                      </Badge>
                      {s.trackingNumber && (
                        <span className="text-[11px] font-mono text-text-muted">
                          Tracking: {s.trackingNumber}
                        </span>
                      )}
                    </div>
                    <h4 className="font-semibold text-xs text-text-primary">
                      {s.recipientName} {s.recipientCompany ? `(${s.recipientCompany})` : ""}
                      {s.dealName ? ` — ${s.dealName}` : ""}
                    </h4>
                    {s.nextAction && (
                      <p className="text-[11px] text-text-secondary">Next Action: {s.nextAction}</p>
                    )}
                  </div>
                  <Link
                    href={`/app/samples/${s.id}`}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline shrink-0"
                  >
                    Open Sample &rarr;
                  </Link>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}

function TaskFollowUpRow({
  task,
  isOverdue = false,
  onComplete,
}: {
  task: TaskItem;
  isOverdue?: boolean;
  onComplete: () => void;
}) {
  return (
    <Card className="p-3.5 flex items-center justify-between gap-3 border-border hover:border-primary/40 transition-colors">
      <div className="flex items-start gap-3">
        <button
          type="button"
          onClick={onComplete}
          className="mt-0.5 text-text-muted hover:text-primary transition-colors p-0.5"
          title="Mark complete"
        >
          <Square className="h-4 w-4" />
        </button>

        <div className="space-y-0.5">
          <Link
            href={`/app/tasks/${task.id}`}
            className="font-semibold text-xs text-text-primary hover:text-primary transition-colors"
          >
            {task.title}
          </Link>
          {task.description && (
            <p className="text-[11px] text-text-muted line-clamp-1">
              {task.description}
            </p>
          )}

          <div className="flex flex-wrap items-center gap-3 text-[11px] text-text-secondary pt-0.5">
            <span
              className={`flex items-center gap-1 ${
                isOverdue ? "text-danger font-bold" : "text-text-muted"
              }`}
            >
              <Clock className="h-3 w-3" />
              {formatTaskDueDate(task.dueAt)}
              {isOverdue && <AlertCircle className="h-3 w-3 text-danger ml-0.5" />}
            </span>

            {task.contactName && (
              <Link
                href={`/app/contacts/${task.contactId}`}
                className="hover:text-primary text-text-muted flex items-center gap-1"
              >
                <Building className="h-3 w-3" />
                {task.contactName}
              </Link>
            )}

            <Badge
              variant={
                task.priority === "urgent"
                  ? "danger"
                  : task.priority === "high"
                  ? "warning"
                  : "outline"
              }
              className="text-[9px] uppercase font-bold"
            >
              {task.priority}
            </Badge>
          </div>
        </div>
      </div>

      <Link
        href={`/app/tasks/${task.id}`}
        className="text-[11px] font-semibold text-primary hover:underline px-2 py-1 shrink-0"
      >
        View &rarr;
      </Link>
    </Card>
  );
}
