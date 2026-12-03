import { redirect } from "next/navigation";
import { constructMetadata } from "@/lib/metadata";
import { getAuthContext } from "@/lib/auth/authorization";
import { listSampleRequests } from "@/lib/services/samples";
import { listDeals } from "@/lib/services/deals";
import { SamplesListView } from "@/components/samples/samples-list-view";

export const metadata = constructMetadata({
  title: "Samples & Buyer Feedback",
  description: "Track sample dispatches, courier tracking references, and per-product buyer evaluation feedback.",
  path: "/app/samples",
  noIndex: true,
});

export default async function SamplesPage() {
  const authContext = await getAuthContext();
  if (!authContext || !authContext.organization) {
    redirect("/login");
  }

  const [samples, dealsRes] = await Promise.all([
    listSampleRequests(authContext.organization.id),
    listDeals(authContext.organization.id, { limit: 100 }),
  ]);

  const dealOptions = dealsRes.deals.map((d) => ({
    id: d.id,
    name: d.name,
    companyName: d.companyName,
  }));

  return <SamplesListView initialSamples={samples} dealOptions={dealOptions} />;
}
