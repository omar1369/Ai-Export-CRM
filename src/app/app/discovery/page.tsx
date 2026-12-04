import { redirect } from "next/navigation";
import { getAuthContext } from "@/lib/auth/authorization";
import { listDiscoveryOverview } from "@/lib/services/discovery";
import { DiscoveryWorkspaceView } from "@/components/discovery/discovery-workspace-view";

export default async function DiscoveryPage() {
  const authContext = await getAuthContext();
  if (!authContext || !authContext.organization) {
    redirect("/login");
  }

  const overview = await listDiscoveryOverview(authContext.organization.id);
  return <DiscoveryWorkspaceView initialOverview={overview} />;
}
