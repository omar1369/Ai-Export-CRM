import Link from "next/link";
import { PageHeader } from "@/components/ui/page-header";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Alert } from "@/components/ui/alert";
import { Camera, Users, Kanban, Sparkles, ArrowRight } from "lucide-react";

export default function DashboardPreviewPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="CRM Application Shell Preview"
        description="Phase 1 Foundation Layout: Verifying sidebar collapse, topbar triggers, responsive content grid, and mobile bottom navigation."
        breadcrumbs={[
          { label: "Home", href: "/" },
          { label: "Workspace", href: "/app", isCurrent: true },
        ]}
        actions={
          <div className="flex items-center gap-2">
            <Link href="/design-system">
              <Button variant="outline" size="sm">
                View Primitives
              </Button>
            </Link>
            <Link href="/app/capture/new">
              <Button size="sm">
                <Camera className="me-1.5 h-4 w-4" />
                Quick Capture
              </Button>
            </Link>
          </div>
        }
      />

      <Alert variant="info" title="Phase 1 Architectural Boundary Notice">
        This is a visual layout skeleton demonstrating the responsive navigation shell and theme tokens. In strict accordance with Phase 1 constraints, zero live database queries or simulated fake CRM records are loaded.
      </Alert>

      {/* Grid of Shell Highlights */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between text-text-secondary mb-1">
              <span className="text-xs font-medium">Capture Flow</span>
              <Camera className="h-4 w-4 text-primary" />
            </div>
            <CardTitle className="text-xl">Quick Capture</CardTitle>
            <CardDescription>Primary mobile field workflow</CardDescription>
          </CardHeader>
          <CardContent>
            <Badge variant="info">Phase 5 Target</Badge>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between text-text-secondary mb-1">
              <span className="text-xs font-medium">Relationship CRM</span>
              <Users className="h-4 w-4 text-primary" />
            </div>
            <CardTitle className="text-xl">Contacts & Accounts</CardTitle>
            <CardDescription>Confirmed Option B visibility</CardDescription>
          </CardHeader>
          <CardContent>
            <Badge variant="secondary">Phase 6 Target</Badge>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between text-text-secondary mb-1">
              <span className="text-xs font-medium">Export Deals</span>
              <Kanban className="h-4 w-4 text-primary" />
            </div>
            <CardTitle className="text-xl">7-Stage Pipeline</CardTitle>
            <CardDescription>Manual transition & audit logs</CardDescription>
          </CardHeader>
          <CardContent>
            <Badge variant="secondary">Phase 8 Target</Badge>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between text-text-secondary mb-1">
              <span className="text-xs font-medium">Design Tokens</span>
              <Sparkles className="h-4 w-4 text-primary" />
            </div>
            <CardTitle className="text-xl">Theme Switcher</CardTitle>
            <CardDescription>Top bar palette switcher</CardDescription>
          </CardHeader>
          <CardContent>
            <Badge variant="success">Active in Phase 1</Badge>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Next Development Phases</CardTitle>
          <CardDescription>
            The foundation is established. Review the component library or proceed to Phase 2 (Marketing Website) upon approval.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex items-center gap-3">
          <Link href="/design-system">
            <Button variant="default">
              Open Component Showcase
              <ArrowRight className="ms-2 h-4 w-4" />
            </Button>
          </Link>
          <Link href="/">
            <Button variant="outline">Back to Home</Button>
          </Link>
        </CardContent>
      </Card>
    </div>
  );
}
