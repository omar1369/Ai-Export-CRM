import { redirect } from "next/navigation";
import { getAuthContext } from "@/lib/auth/authorization";
import { listTasks } from "@/lib/services/tasks";
import { TasksListView } from "@/components/tasks/tasks-list-view";
import { CheckSquare } from "lucide-react";

export const metadata = {
  title: "Tasks | AI Export CRM",
  description: "Track trade tasks, sample shipments, and client follow-ups",
};

export default async function TasksPage() {
  const authContext = await getAuthContext();
  if (!authContext || !authContext.organization) {
    redirect("/login");
  }

  const { tasks, total, totalPages, currentPage } = await listTasks(
    authContext.organization.id,
    { limit: 25 }
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-border pb-4">
        <div>
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-lg bg-primary/10 text-primary">
              <CheckSquare className="h-5 w-5" />
            </div>
            <h1 className="text-xl font-bold tracking-tight text-text-primary">
              Tasks & To-Dos
            </h1>
          </div>
          <p className="text-xs text-text-secondary mt-1">
            Manage your daily export follow-ups, sample dispatches, and commercial action items.
          </p>
        </div>
      </div>

      <TasksListView
        initialTasks={tasks}
        total={total}
        totalPages={totalPages}
        currentPage={currentPage}
        currentUserId={authContext.userId}
      />
    </div>
  );
}
