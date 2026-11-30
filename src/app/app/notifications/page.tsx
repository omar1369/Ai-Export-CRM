import { redirect } from "next/navigation";
import { getAuthContext } from "@/lib/auth/authorization";
import { listNotifications } from "@/lib/services/notifications";
import { NotificationsView } from "@/components/notifications/notifications-view";

export const metadata = {
  title: "Notifications | AI Export CRM",
  description: "In-app activity alerts for assigned leads, due follow-ups, and workspace events.",
};

export default async function NotificationsPage() {
  const authContext = await getAuthContext();
  if (!authContext || !authContext.organization) {
    redirect("/login");
  }

  const initialData = await listNotifications(
    authContext.organization.id,
    authContext.userId,
    { limit: 50 }
  );

  return (
    <div className="container mx-auto px-4 py-6">
      <NotificationsView
        initialData={initialData}
        currentUserId={authContext.userId}
      />
    </div>
  );
}
