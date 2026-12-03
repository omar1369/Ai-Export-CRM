import { redirect, notFound } from "next/navigation";
import { constructMetadata } from "@/lib/metadata";
import { getAuthContext } from "@/lib/auth/authorization";
import { getSampleRequestById } from "@/lib/services/samples";
import { SampleDetailView } from "@/components/samples/sample-detail-view";

interface SamplePageProps {
  params: Promise<{ id: string }>;
}

export async function generateMetadata({ params }: SamplePageProps) {
  const { id } = await params;
  return constructMetadata({
    title: `Sample ${id.slice(0, 8)}`,
    description: "Sample dispatch tracking and per-product buyer evaluation feedback.",
    path: `/app/samples/${id}`,
    noIndex: true,
  });
}

export default async function SampleDetailPage({ params }: SamplePageProps) {
  const authContext = await getAuthContext();
  if (!authContext || !authContext.organization) {
    redirect("/login");
  }

  const { id } = await params;
  try {
    const sample = await getSampleRequestById(authContext.organization.id, id);
    return (
      <SampleDetailView
        initialSample={sample}
        currentUserId={authContext.userId}
        currentUserRole={authContext.role}
      />
    );
  } catch {
    notFound();
  }
}
