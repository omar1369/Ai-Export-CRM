import { Metadata } from "next";
import { PageHeader } from "@/components/ui/page-header";
import { Breadcrumb } from "@/components/ui/breadcrumb";
import { CaptureLeadFlow } from "@/components/capture/capture-lead-flow";

export const metadata: Metadata = {
  title: "Quick Lead Capture | AI Export CRM",
  description: "Capture business cards, organize meeting notes, and extract export buyer requirements with AI.",
};

export default function QuickCapturePage() {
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

      <CaptureLeadFlow />
    </div>
  );
}
