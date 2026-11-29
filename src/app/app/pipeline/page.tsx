import { redirect } from "next/navigation";
import { getAuthContext } from "@/lib/auth/authorization";
import { getPipelineBoard } from "@/lib/services/deals";
import { PipelineBoardView } from "@/components/pipeline/pipeline-board-view";

export const metadata = {
  title: "Sales Pipeline | AI Export CRM",
  description: "Visual 7-stage sales funnel for export deals and commercial negotiations.",
};

export default async function PipelinePage() {
  const authContext = await getAuthContext();
  if (!authContext || !authContext.organization) {
    redirect("/login");
  }

  const isManagerOrAdmin = authContext.role === "admin" || authContext.role === "manager";
  const board = await getPipelineBoard(authContext.organization.id);

  return (
    <div className="container mx-auto px-4 py-6">
      <PipelineBoardView
        initialBoard={board}
        currentUserId={authContext.userId}
        isManagerOrAdmin={isManagerOrAdmin}
      />
    </div>
  );
}
