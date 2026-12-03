import { redirect } from "next/navigation";
import { getAuthContext } from "@/lib/auth/authorization";
import { listArtworks } from "@/lib/services/artworks";
import { listDeals } from "@/lib/services/deals";
import { ArtworksVaultView } from "@/components/artworks/artworks-vault-view";

export default async function ArtworksPage() {
  const authContext = await getAuthContext();
  if (!authContext || !authContext.organization) {
    redirect("/login");
  }

  const orgId = authContext.organization.id;
  const [artworks, dealsResult] = await Promise.all([
    listArtworks(orgId),
    listDeals(orgId, { limit: 100 }),
  ]);

  return (
    <ArtworksVaultView
      initialArtworks={artworks}
      deals={dealsResult.deals}
      currentUserRole={authContext.role}
      currentUserPermissions={authContext.permissions}
    />
  );
}
