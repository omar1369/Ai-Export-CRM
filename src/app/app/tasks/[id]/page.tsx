import { redirect, notFound } from "next/navigation";
import { getAuthContext } from "@/lib/auth/authorization";
import { getTaskById } from "@/lib/services/tasks";
import { TaskDetailView } from "@/components/tasks/task-detail-view";

interface TaskPageProps {
  params: Promise<{ id: string }>;
}

export async function generateMetadata({ params }: TaskPageProps) {
  const { id } = await params;
  return {
    title: `Task Details | AI Export CRM`,
    description: `Task management and tracking for task ${id}`,
  };
}

export default async function TaskDetailPage({ params }: TaskPageProps) {
  const authContext = await getAuthContext();
  if (!authContext || !authContext.organization) {
    redirect("/login");
  }

  const { id } = await params;
  try {
    const task = await getTaskById(authContext.organization.id, id);
    return (
      <TaskDetailView
        task={task}
        currentUserId={authContext.userId}
        currentUserRole={authContext.role}
      />
    );
  } catch {
    notFound();
  }
}
