import { Metadata } from "next";
import { getAuthContext } from "@/lib/auth/authorization";
import { getOrganizationSettings } from "@/lib/services/settings";
import { PageHeader } from "@/components/ui/page-header";
import { Breadcrumb } from "@/components/ui/breadcrumb";
import { CaptureLeadFlow } from "@/components/capture/capture-lead-flow";

export const metadata: Metadata = {
  title: "Quick Lead Capture | Dex AI",
  description: "Capture business cards, organize meeting notes, and extract export buyer requirements with AI.",
};

export default async function QuickCapturePage() {
  let defaultFollowupHours = 24;
  try {
    const authContext = await getAuthContext();
    if (authContext?.organization?.id) {
      const settings = await getOrganizationSettings(authContext.organization.id);
      defaultFollowupHours = settings.defaultFollowupHours;
    }
  } catch {
    defaultFollowupHours = 24;
  }

  return (
    <div className="space-y-6">
      <Breadcrumb
        items={[
          { label: "Workspace", href: "/app" },
          { label: "Quick Capture" },
        ]}
      />

      <PageHeader
        title="Exhibition Quick Capture"
        description="Photograph business cards and record raw meeting notes. AI organizes buyer requirements for your human review."
      />

      <CaptureLeadFlow defaultFollowupHours={defaultFollowupHours} />
    </div>
  );
}
