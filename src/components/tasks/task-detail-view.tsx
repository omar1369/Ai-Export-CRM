"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Clock,
  User,
  Building,
  Edit2,
  Trash2,
  ChevronLeft,
  Check,
  Lock,
} from "lucide-react";
import { TaskItem, TaskPriority, TaskStatus } from "@/lib/services/tasks";
import { Role } from "@/lib/auth/authorization";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Alert } from "@/components/ui/alert";
import { formatTaskDueDate, getTaskUrgency } from "@/lib/utils/timezone";

interface TaskDetailViewProps {
  task: TaskItem;
  currentUserId: string;
  currentUserRole: Role;
}

export function TaskDetailView({
  task: initialTask,
  currentUserId,
  currentUserRole,
}: TaskDetailViewProps) {
  const router = useRouter();
  const [task, setTask] = React.useState<TaskItem>(initialTask);
  const [isEditing, setIsEditing] = React.useState(false);
  const [isSaving, setIsSaving] = React.useState(false);
  const [isDeleting, setIsDeleting] = React.useState(false);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);

  // Edit form state
  const [editTitle, setEditTitle] = React.useState(task.title);
  const [editDesc, setEditDesc] = React.useState(task.description || "");
  const [editPriority, setEditPriority] = React.useState<TaskPriority>(task.priority);
  const [editStatus, setEditStatus] = React.useState<TaskStatus>(task.status);
  const [editDueAt, setEditDueAt] = React.useState(
    task.dueAt ? task.dueAt.substring(0, 10) : ""
  );

  const isManagerOrAdmin = currentUserRole === "admin" || currentUserRole === "manager";
  const isAssignee = task.assignedTo === currentUserId;
  const isCreator = task.createdBy === currentUserId;
  const canEdit = isManagerOrAdmin || isAssignee || isCreator;
  const canDelete = isManagerOrAdmin || isCreator;

  const urgency = getTaskUrgency(task.dueAt);
  const isDone = task.status === "completed";

  const handleToggleComplete = async () => {
    const nextStatus: TaskStatus = isDone ? "pending" : "completed";
    try {
      setIsSaving(true);
      setErrorMsg(null);
      const res = await fetch(`/api/tasks/${task.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });

      if (!res.ok) {
        const errJson = await res.json();
        throw new Error(errJson.error || "Failed to update status");
      }

      const json = await res.json();
      setTask(json.data.task);
      setEditStatus(json.data.task.status);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to toggle completion");
    } finally {
      setIsSaving(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setIsSaving(true);
      setErrorMsg(null);

      const res = await fetch(`/api/tasks/${task.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: editTitle.trim(),
          description: editDesc.trim() || null,
          priority: editPriority,
          status: editStatus,
          due_at: editDueAt ? new Date(editDueAt).toISOString() : null,
        }),
      });

      if (!res.ok) {
        const errJson = await res.json();
        throw new Error(errJson.error || "Failed to save task");
      }

      const json = await res.json();
      setTask(json.data.task);
      setIsEditing(false);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to save task changes");
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!confirm("Are you sure you want to permanently delete this task?")) return;
    try {
      setIsDeleting(true);
      const res = await fetch(`/api/tasks/${task.id}`, {
        method: "DELETE",
      });

      if (!res.ok) {
        const errJson = await res.json();
        throw new Error(errJson.error || "Failed to delete task");
      }

      router.push("/app/tasks");
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to delete task");
      setIsDeleting(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      {/* Navigation & Action Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <Link
          href="/app/tasks"
          className="inline-flex items-center gap-1.5 text-xs text-text-muted hover:text-text-primary transition-colors"
        >
          <ChevronLeft className="h-4 w-4" />
          Back to Tasks Directory
        </Link>

        <div className="flex items-center gap-2">
          {canEdit && (
            <Button
              type="button"
              variant={isDone ? "outline" : "default"}
              size="sm"
              disabled={isSaving}
              onClick={handleToggleComplete}
              className="text-xs font-semibold"
            >
              <Check className="h-3.5 w-3.5 mr-1" />
              {isDone ? "Reopen Task" : "Mark as Completed"}
            </Button>
          )}

          {canEdit && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setIsEditing(!isEditing)}
              className="text-xs"
            >
              <Edit2 className="h-3.5 w-3.5 mr-1" />
              {isEditing ? "Cancel" : "Edit"}
            </Button>
          )}

          {canDelete && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={isDeleting}
              onClick={handleDelete}
              className="text-xs text-danger hover:bg-danger/10 hover:text-danger"
            >
              <Trash2 className="h-3.5 w-3.5 mr-1" />
              Delete
            </Button>
          )}
        </div>
      </div>

      {errorMsg && (
        <Alert variant="danger">
          <p className="text-xs">{errorMsg}</p>
        </Alert>
      )}

      {/* Task Header Dossier */}
      <Card className="p-6 space-y-4 border-border">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              <Badge
                variant={
                  task.priority === "urgent"
                    ? "danger"
                    : task.priority === "high"
                    ? "warning"
                    : task.priority === "medium"
                    ? "secondary"
                    : "outline"
                }
                className="text-[10px] uppercase font-bold"
              >
                {task.priority} Priority
              </Badge>
              <Badge
                variant={
                  task.status === "completed"
                    ? "success"
                    : task.status === "in_progress"
                    ? "default"
                    : "outline"
                }
                className="text-[10px] uppercase font-medium"
              >
                {task.status.replace("_", " ")}
              </Badge>
              {!canEdit && (
                <Badge variant="outline" className="text-[10px] text-text-muted flex items-center gap-1">
                  <Lock className="h-2.5 w-2.5" />
                  Read Only (Colleague Task)
                </Badge>
              )}
            </div>

            <h2
              className={`text-lg font-bold text-text-primary ${
                isDone ? "line-through text-text-muted" : ""
              }`}
            >
              {task.title}
            </h2>
          </div>

          <div className="text-end shrink-0 text-xs">
            <span
              className={`flex items-center gap-1 font-semibold ${
                !isDone && urgency === "overdue"
                  ? "text-danger"
                  : !isDone && urgency === "due_today"
                  ? "text-warning"
                  : "text-text-secondary"
              }`}
            >
              <Clock className="h-3.5 w-3.5" />
              {formatTaskDueDate(task.dueAt)}
            </span>
            <span className="text-[10px] text-text-muted block mt-0.5">
              Due Date
            </span>
          </div>
        </div>

        {/* Edit Form Drawer */}
        {isEditing ? (
          <form onSubmit={handleSave} className="space-y-4 pt-4 border-t border-border">
            <div className="space-y-3 text-xs">
              <div>
                <label className="block text-text-secondary mb-1 font-medium">Task Title *</label>
                <Input
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  required
                  className="text-xs"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-text-secondary mb-1 font-medium">Priority</label>
                  <select
                    value={editPriority}
                    onChange={(e) => setEditPriority(e.target.value as TaskPriority)}
                    className="w-full h-9 rounded-input border border-border bg-surface px-3 text-xs text-text-primary"
                  >
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                    <option value="urgent">Urgent</option>
                  </select>
                </div>
                <div>
                  <label className="block text-text-secondary mb-1 font-medium">Status</label>
                  <select
                    value={editStatus}
                    onChange={(e) => setEditStatus(e.target.value as TaskStatus)}
                    className="w-full h-9 rounded-input border border-border bg-surface px-3 text-xs text-text-primary"
                  >
                    <option value="pending">Pending</option>
                    <option value="in_progress">In Progress</option>
                    <option value="completed">Completed</option>
                    <option value="cancelled">Cancelled</option>
                  </select>
                </div>
                <div>
                  <label className="block text-text-secondary mb-1 font-medium">Due Date</label>
                  <Input
                    type="date"
                    value={editDueAt}
                    onChange={(e) => setEditDueAt(e.target.value)}
                    className="text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="block text-text-secondary mb-1 font-medium">Description</label>
                <Textarea
                  value={editDesc}
                  onChange={(e) => setEditDesc(e.target.value)}
                  rows={3}
                  className="text-xs"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setIsEditing(false)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={isSaving}
                className="bg-primary text-primary-foreground font-semibold"
              >
                {isSaving ? "Saving..." : "Save Changes"}
              </Button>
            </div>
          </form>
        ) : (
          <div className="space-y-4 pt-4 border-t border-border text-xs">
            {task.description ? (
              <div className="space-y-1">
                <span className="font-medium text-text-muted uppercase text-[10px] tracking-wider block">
                  Description / Instructions
                </span>
                <p className="text-text-primary whitespace-pre-wrap leading-relaxed">
                  {task.description}
                </p>
              </div>
            ) : (
              <p className="text-text-muted italic">No additional description recorded.</p>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4 pt-3 border-t border-border/50 text-xs">
              <div>
                <span className="text-[10px] uppercase text-text-muted font-medium block">
                  Assignee
                </span>
                <span className="font-semibold text-text-primary flex items-center gap-1 mt-0.5">
                  <User className="h-3.5 w-3.5 text-text-muted" />
                  {task.assigneeName || "Unassigned"}
                </span>
              </div>

              <div>
                <span className="text-[10px] uppercase text-text-muted font-medium block">
                  Created By
                </span>
                <span className="text-text-secondary block mt-0.5">
                  {task.creatorName || "System / Teammate"}
                </span>
              </div>

              <div>
                <span className="text-[10px] uppercase text-text-muted font-medium block">
                  Related Lead / Contact
                </span>
                {task.contactId ? (
                  <Link
                    href={`/app/contacts/${task.contactId}`}
                    className="font-semibold text-primary hover:underline flex items-center gap-1 mt-0.5"
                  >
                    <Building className="h-3.5 w-3.5" />
                    {task.contactName || "Contact"}
                    {task.companyName && ` (${task.companyName})`}
                  </Link>
                ) : (
                  <span className="text-text-muted italic block mt-0.5">None linked</span>
                )}
              </div>
            </div>
          </div>
        )}
      </Card>
    </div>
  );
}
