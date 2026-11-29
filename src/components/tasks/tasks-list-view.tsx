"use client";

import * as React from "react";
import Link from "next/link";
import {
  CheckSquare,
  Square,
  Search,
  Filter,
  Plus,
  Clock,
  AlertCircle,
  User,
  Building,
  ChevronLeft,
  ChevronRight,
  Eye,
} from "lucide-react";
import { TaskItem, TaskPriority, TaskStatus } from "@/lib/services/tasks";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { formatTaskDueDate, getTaskUrgency } from "@/lib/utils/timezone";

interface TasksListViewProps {
  initialTasks: TaskItem[];
  total: number;
  totalPages: number;
  currentPage: number;
  currentUserId: string;
}

export function TasksListView({
  initialTasks,
  total,
  totalPages,
  currentPage,
  currentUserId,
}: TasksListViewProps) {
  const [tasks, setTasks] = React.useState<TaskItem[]>(initialTasks);
  const [search, setSearch] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState<TaskStatus | "all">("all");
  const [priorityFilter, setPriorityFilter] = React.useState<TaskPriority | "all">("all");
  const [page, setPage] = React.useState(currentPage);
  const [isLoading, setIsLoading] = React.useState(false);
  const [isCreating, setIsCreating] = React.useState(false);

  // New task form state
  const [newTitle, setNewTitle] = React.useState("");
  const [newDesc, setNewDesc] = React.useState("");
  const [newPriority, setNewPriority] = React.useState<TaskPriority>("medium");
  const [newDueAt, setNewDueAt] = React.useState("");
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [createError, setCreateError] = React.useState<string | null>(null);

  const fetchTasks = React.useCallback(
    async (
      newSearch: string,
      newStatus: TaskStatus | "all",
      newPriority: TaskPriority | "all",
      newPage: number
    ) => {
      try {
        setIsLoading(true);
        const params = new URLSearchParams();
        if (newSearch) params.set("search", newSearch);
        if (newStatus !== "all") params.set("status", newStatus);
        if (newPriority !== "all") params.set("priority", newPriority);
        params.set("page", String(newPage));
        params.set("limit", "25");

        const res = await fetch(`/api/tasks?${params.toString()}`);
        if (res.ok) {
          const json = await res.json();
          setTasks(json.data.tasks);
        }
      } catch (err) {
        console.error("Failed to fetch tasks:", err);
      } finally {
        setIsLoading(false);
      }
    },
    []
  );

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    fetchTasks(search, statusFilter, priorityFilter, 1);
  };

  const handleToggleComplete = async (taskId: string, currentStatus: TaskStatus) => {
    const nextStatus: TaskStatus = currentStatus === "completed" ? "pending" : "completed";
    try {
      // Optimistic update
      setTasks((prev) =>
        prev.map((t) => (t.id === taskId ? { ...t, status: nextStatus } : t))
      );

      const res = await fetch(`/api/tasks/${taskId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });

      if (!res.ok) {
        // Revert on error
        setTasks((prev) =>
          prev.map((t) => (t.id === taskId ? { ...t, status: currentStatus } : t))
        );
      }
    } catch {
      setTasks((prev) =>
        prev.map((t) => (t.id === taskId ? { ...t, status: currentStatus } : t))
      );
    }
  };

  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;

    try {
      setIsSubmitting(true);
      setCreateError(null);

      const res = await fetch("/api/tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: newTitle.trim(),
          description: newDesc.trim() || null,
          priority: newPriority,
          due_at: newDueAt ? new Date(newDueAt).toISOString() : null,
          assigned_to: currentUserId,
        }),
      });

      if (!res.ok) {
        const errJson = await res.json();
        throw new Error(errJson.error || "Failed to create task");
      }

      const json = await res.json();
      setTasks((prev) => [json.data.task, ...prev]);
      setNewTitle("");
      setNewDesc("");
      setNewPriority("medium");
      setNewDueAt("");
      setIsCreating(false);
    } catch (err: unknown) {
      setCreateError(err instanceof Error ? err.message : "Failed to create task");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Search and Action Bar */}
      <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
        <form onSubmit={handleSearchSubmit} className="flex-1 flex gap-2">
          <div className="relative flex-1">
            <Search className="h-4 w-4 text-text-muted absolute left-3 top-3" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search tasks by title..."
              className="pl-9 h-10 text-xs sm:text-sm"
            />
          </div>
          <Button type="submit" variant="secondary" size="default">
            Search
          </Button>
        </form>

        <Button
          type="button"
          onClick={() => setIsCreating(!isCreating)}
          className="bg-primary text-primary-foreground text-xs font-semibold h-10 shrink-0"
        >
          <Plus className="h-4 w-4 mr-1.5" />
          {isCreating ? "Cancel" : "New Task"}
        </Button>
      </div>

      {/* Inline Create Form */}
      {isCreating && (
        <Card className="p-4 border-primary/50 bg-surface-muted/20">
          <form onSubmit={handleCreateTask} className="space-y-3">
            <h4 className="text-xs font-bold text-text-primary uppercase tracking-wider">
              Quick Create Task
            </h4>
            {createError && (
              <div className="p-2 rounded bg-danger/10 border border-danger/30 text-danger text-xs">
                {createError}
              </div>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3 text-xs">
              <div className="sm:col-span-2">
                <label className="block text-text-secondary mb-1 font-medium">Task Title *</label>
                <Input
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="e.g. Send sample specs to Gulfood lead"
                  required
                  className="text-xs"
                />
              </div>
              <div>
                <label className="block text-text-secondary mb-1 font-medium">Priority</label>
                <select
                  value={newPriority}
                  onChange={(e) => setNewPriority(e.target.value as TaskPriority)}
                  className="w-full h-9 rounded-input border border-border bg-surface px-3 text-xs text-text-primary"
                >
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                  <option value="urgent">Urgent</option>
                </select>
              </div>
              <div>
                <label className="block text-text-secondary mb-1 font-medium">Due Date</label>
                <Input
                  type="date"
                  value={newDueAt}
                  onChange={(e) => setNewDueAt(e.target.value)}
                  className="text-xs"
                />
              </div>
            </div>
            <div>
              <label className="block text-text-secondary mb-1 font-medium text-xs">Description (Optional)</label>
              <Input
                value={newDesc}
                onChange={(e) => setNewDesc(e.target.value)}
                placeholder="Additional details or instructions..."
                className="text-xs"
              />
            </div>
            <div className="flex justify-end gap-2 pt-1">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setIsCreating(false)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={isSubmitting}
                className="bg-primary text-primary-foreground font-semibold"
              >
                {isSubmitting ? "Saving..." : "Create Task"}
              </Button>
            </div>
          </form>
        </Card>
      )}

      {/* Filter Chips Bar */}
      <div className="flex flex-wrap gap-2 items-center text-xs text-text-secondary">
        <Filter className="h-3.5 w-3.5 text-text-muted mr-1" />
        <span className="font-medium text-[11px] uppercase tracking-wider">Status:</span>
        {(["all", "pending", "in_progress", "completed"] as const).map((st) => (
          <button
            key={st}
            type="button"
            onClick={() => {
              setStatusFilter(st);
              setPage(1);
              fetchTasks(search, st, priorityFilter, 1);
            }}
            className={`px-2.5 py-1 rounded-full text-xs transition-colors ${
              statusFilter === st
                ? "bg-primary text-primary-foreground font-semibold"
                : "bg-surface border border-border text-text-secondary hover:bg-surface-muted"
            }`}
          >
            {st === "all" ? "All Tasks" : st.replace("_", " ")}
          </button>
        ))}

        <span className="ml-2 font-medium text-[11px] uppercase tracking-wider">Priority:</span>
        {(["all", "urgent", "high", "medium", "low"] as const).map((pr) => (
          <button
            key={pr}
            type="button"
            onClick={() => {
              setPriorityFilter(pr);
              setPage(1);
              fetchTasks(search, statusFilter, pr, 1);
            }}
            className={`px-2.5 py-1 rounded-full text-xs transition-colors ${
              priorityFilter === pr
                ? "bg-secondary text-secondary-foreground font-semibold"
                : "bg-surface border border-border text-text-secondary hover:bg-surface-muted"
            }`}
          >
            {pr.toUpperCase()}
          </button>
        ))}
      </div>

      {/* Task List / Table */}
      {isLoading ? (
        <div className="py-12 text-center text-xs text-text-muted">Loading tasks...</div>
      ) : tasks.length === 0 ? (
        <EmptyState
          title="No Tasks Found"
          description={
            search || statusFilter !== "all" || priorityFilter !== "all"
              ? "No tasks match your selected filter criteria."
              : "No tasks created yet. Use Quick Capture to record leads or click 'New Task' above."
          }
          icon={<CheckSquare className="h-6 w-6 text-primary" />}
        />
      ) : (
        <>
          {/* Desktop Table View */}
          <div className="hidden md:block rounded-card border border-border bg-surface overflow-hidden shadow-sm">
            <table className="w-full text-xs text-start">
              <thead className="bg-surface-muted/50 border-b border-border text-text-secondary font-medium uppercase tracking-wider text-[10px]">
                <tr>
                  <th className="py-3 px-3 w-8 text-center">Done</th>
                  <th className="py-3 px-3 text-start">Task Title</th>
                  <th className="py-3 px-3 text-start">Priority</th>
                  <th className="py-3 px-3 text-start">Due Date</th>
                  <th className="py-3 px-3 text-start">Related Contact</th>
                  <th className="py-3 px-3 text-start">Assignee</th>
                  <th className="py-3 px-3 text-end">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {tasks.map((t) => {
                  const urgency = getTaskUrgency(t.dueAt);
                  const isDone = t.status === "completed";

                  return (
                    <tr
                      key={t.id}
                      className={`hover:bg-surface-muted/30 transition-colors ${
                        isDone ? "opacity-60 bg-surface-muted/10" : ""
                      }`}
                    >
                      <td className="py-3 px-3 text-center">
                        <button
                          type="button"
                          onClick={() => handleToggleComplete(t.id, t.status)}
                          className="text-text-muted hover:text-primary transition-colors p-1"
                          title={isDone ? "Mark pending" : "Mark completed"}
                        >
                          {isDone ? (
                            <CheckSquare className="h-4 w-4 text-success" />
                          ) : (
                            <Square className="h-4 w-4" />
                          )}
                        </button>
                      </td>
                      <td className="py-3 px-3 font-medium text-text-primary">
                        <Link
                          href={`/app/tasks/${t.id}`}
                          className={`hover:text-primary transition-colors ${
                            isDone ? "line-through text-text-muted" : ""
                          }`}
                        >
                          {t.title}
                        </Link>
                        {t.description && (
                          <p className="text-[11px] text-text-muted line-clamp-1 mt-0.5 font-normal">
                            {t.description}
                          </p>
                        )}
                      </td>
                      <td className="py-3 px-3">
                        <Badge
                          variant={
                            t.priority === "urgent"
                              ? "danger"
                              : t.priority === "high"
                              ? "warning"
                              : t.priority === "medium"
                              ? "secondary"
                              : "outline"
                          }
                          className="text-[10px] uppercase font-bold"
                        >
                          {t.priority}
                        </Badge>
                      </td>
                      <td className="py-3 px-3">
                        <div className="flex items-center gap-1.5">
                          <Clock className="h-3.5 w-3.5 text-text-muted shrink-0" />
                          <span
                            className={
                              !isDone && urgency === "overdue"
                                ? "text-danger font-bold flex items-center gap-1"
                                : !isDone && urgency === "due_today"
                                ? "text-warning font-bold"
                                : "text-text-secondary"
                            }
                          >
                            {formatTaskDueDate(t.dueAt)}
                            {!isDone && urgency === "overdue" && (
                              <AlertCircle className="h-3 w-3 inline text-danger" />
                            )}
                          </span>
                        </div>
                      </td>
                      <td className="py-3 px-3">
                        {t.contactId ? (
                          <Link
                            href={`/app/contacts/${t.contactId}`}
                            className="hover:text-primary text-text-secondary font-medium"
                          >
                            {t.contactName || "Contact"}
                            {t.companyName && (
                              <span className="block text-[10px] text-text-muted">
                                {t.companyName}
                              </span>
                            )}
                          </Link>
                        ) : (
                          <span className="text-text-muted italic">General task</span>
                        )}
                      </td>
                      <td className="py-3 px-3 text-text-secondary">
                        <span className="flex items-center gap-1">
                          <User className="h-3 w-3 text-text-muted" />
                          {t.assigneeName || "Unassigned"}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-end">
                        <Link
                          href={`/app/tasks/${t.id}`}
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-primary hover:underline px-2 py-1 rounded hover:bg-surface-muted"
                        >
                          <Eye className="h-3 w-3" />
                          View
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile Card View */}
          <div className="md:hidden space-y-3">
            {tasks.map((t) => {
              const urgency = getTaskUrgency(t.dueAt);
              const isDone = t.status === "completed";

              return (
                <Card
                  key={t.id}
                  className={`p-3.5 space-y-2 border-border ${
                    isDone ? "opacity-60 bg-surface-muted/20" : ""
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-start gap-2">
                      <button
                        type="button"
                        onClick={() => handleToggleComplete(t.id, t.status)}
                        className="mt-0.5 text-text-muted p-0.5"
                      >
                        {isDone ? (
                          <CheckSquare className="h-4 w-4 text-success" />
                        ) : (
                          <Square className="h-4 w-4" />
                        )}
                      </button>
                      <div>
                        <Link
                          href={`/app/tasks/${t.id}`}
                          className={`font-semibold text-xs text-text-primary block ${
                            isDone ? "line-through text-text-muted" : ""
                          }`}
                        >
                          {t.title}
                        </Link>
                        {t.description && (
                          <p className="text-[11px] text-text-muted line-clamp-1 mt-0.5">
                            {t.description}
                          </p>
                        )}
                      </div>
                    </div>
                    <Badge
                      variant={
                        t.priority === "urgent"
                          ? "danger"
                          : t.priority === "high"
                          ? "warning"
                          : "outline"
                      }
                      className="text-[10px] uppercase font-bold shrink-0"
                    >
                      {t.priority}
                    </Badge>
                  </div>

                  <div className="flex flex-wrap items-center justify-between text-[11px] text-text-secondary pt-1 border-t border-border/50">
                    <span
                      className={`flex items-center gap-1 ${
                        !isDone && urgency === "overdue"
                          ? "text-danger font-bold"
                          : !isDone && urgency === "due_today"
                          ? "text-warning font-bold"
                          : "text-text-muted"
                      }`}
                    >
                      <Clock className="h-3 w-3" />
                      {formatTaskDueDate(t.dueAt)}
                    </span>

                    {t.contactName && (
                      <span className="flex items-center gap-1 text-text-muted">
                        <Building className="h-3 w-3" />
                        {t.contactName}
                      </span>
                    )}

                    <Link
                      href={`/app/tasks/${t.id}`}
                      className="text-primary font-medium hover:underline ml-auto"
                    >
                      Details &rarr;
                    </Link>
                  </div>
                </Card>
              );
            })}
          </div>

          {/* Pagination Controls */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between pt-2 text-xs text-text-secondary">
              <span>
                Showing {tasks.length} of {total} tasks
              </span>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={page <= 1}
                  onClick={() => {
                    const p = page - 1;
                    setPage(p);
                    fetchTasks(search, statusFilter, priorityFilter, p);
                  }}
                  className="h-8"
                >
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <span>
                  Page {page} of {totalPages}
                </span>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={page >= totalPages}
                  onClick={() => {
                    const p = page + 1;
                    setPage(p);
                    fetchTasks(search, statusFilter, priorityFilter, p);
                  }}
                  className="h-8"
                >
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
