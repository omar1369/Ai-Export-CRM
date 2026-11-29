"use client";

import * as React from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { FormField } from "@/components/ui/form-field";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Alert } from "@/components/ui/alert";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/ui/empty-state";
import { Breadcrumb } from "@/components/ui/breadcrumb";
import { PageHeader } from "@/components/ui/page-header";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Drawer } from "@/components/ui/drawer";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "@/components/ui/table";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import { useTheme } from "@/components/theme-provider";
import { PaletteName } from "@/lib/theme";
import {
  Search,
  Mail,
  User,
  Plus,
  Sun,
  Moon,
  FolderOpen,
  Filter,
} from "lucide-react";

export default function DesignSystemShowcase() {
  const { theme, setTheme, palette, setPalette } = useTheme();
  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [drawerOpen, setDrawerOpen] = React.useState(false);
  const [btnLoading, setBtnLoading] = React.useState(false);

  return (
    <div className="min-h-screen bg-canvas text-text-primary p-4 md:p-10 space-y-12 max-w-6xl mx-auto">
      {/* Header & Palette Bar */}
      <div className="space-y-4 border-b border-border pb-6">
        <PageHeader
          title="Shared Design System & Primitives Showcase"
          description="Phase 1 Living Component Library: Verify layout, typography, semantic tokens, focus rings, and light/dark theme switches across all shared UI primitives."
          breadcrumbs={[
            { label: "Home", href: "/" },
            { label: "Design System", href: "/design-system", isCurrent: true },
          ]}
          actions={
            <div className="flex items-center gap-2">
              <Link href="/app">
                <Button variant="outline" size="sm">
                  View App Shell
                </Button>
              </Link>
              <Link href="/">
                <Button size="sm">Back to Home</Button>
              </Link>
            </div>
          }
        />

        {/* Live Palette Switcher Controls */}
        <div className="flex flex-wrap items-center justify-between gap-4 p-4 rounded-card border border-border bg-surface shadow-sm">
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-text-secondary">
              Theme Mode:
            </span>
            <Button
              variant={theme === "light" ? "default" : "outline"}
              size="sm"
              onClick={() => setTheme("light")}
            >
              <Sun className="h-3.5 w-3.5 me-1.5" />
              Light
            </Button>
            <Button
              variant={theme === "dark" ? "default" : "outline"}
              size="sm"
              onClick={() => setTheme("dark")}
            >
              <Moon className="h-3.5 w-3.5 me-1.5" />
              Dark
            </Button>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-xs font-semibold text-text-secondary">
              Palette Switch Point:
            </span>
            <Button
              variant={palette === "neutral" ? "default" : "outline"}
              size="sm"
              onClick={() => setPalette("neutral")}
            >
              Neutral (Active)
            </Button>
            <Button
              variant={palette === "royal-amethyst" ? "default" : "outline"}
              size="sm"
              onClick={() => setPalette("royal-amethyst" as PaletteName)}
            >
              Royal Amethyst
            </Button>
            <Button
              variant={palette === "burgundy-champagne" ? "default" : "outline"}
              size="sm"
              onClick={() => setPalette("burgundy-champagne" as PaletteName)}
            >
              Burgundy & Champagne
            </Button>
            <Button
              variant={palette === "graphite-lime" ? "default" : "outline"}
              size="sm"
              onClick={() => setPalette("graphite-lime" as PaletteName)}
            >
              Graphite & Lime
            </Button>
          </div>
        </div>
      </div>

      {/* 1. Buttons Section */}
      <section className="space-y-4">
        <div className="border-b border-border pb-2">
          <h2 className="text-lg font-bold text-text-primary">1. Buttons & Variants</h2>
          <p className="text-xs text-text-secondary">
            Variants: default, secondary, outline, ghost, danger, link. Sizes: sm, md, lg, icon. Loading state included.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Button variant="default">Primary Button</Button>
          <Button variant="secondary">Secondary Button</Button>
          <Button variant="outline">Outline Button</Button>
          <Button variant="ghost">Ghost Button</Button>
          <Button variant="danger">Danger Button</Button>
          <Button variant="link">Link Style</Button>
          <Button
            variant="default"
            isLoading={btnLoading}
            onClick={() => {
              setBtnLoading(true);
              setTimeout(() => setBtnLoading(false), 2000);
            }}
          >
            {btnLoading ? "Processing..." : "Click to Test Loading"}
          </Button>
          <Button size="sm">Small (sm)</Button>
          <Button size="lg">Large (lg)</Button>
          <Button size="icon" aria-label="Add icon button">
            <Plus className="h-4 w-4" />
          </Button>
          <Button disabled>Disabled Button</Button>
        </div>
      </section>

      {/* 2. Badges Section */}
      <section className="space-y-4">
        <div className="border-b border-border pb-2">
          <h2 className="text-lg font-bold text-text-primary">2. Status Badges</h2>
          <p className="text-xs text-text-secondary">
            Semantic indicators used across contacts, deals, tasks, and role labels.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Badge variant="default">Primary Badge</Badge>
          <Badge variant="secondary">Secondary</Badge>
          <Badge variant="outline">Outline</Badge>
          <Badge variant="success">Success / Won</Badge>
          <Badge variant="warning">Warning / Overdue</Badge>
          <Badge variant="danger">Danger / Lost</Badge>
          <Badge variant="info">Info / AI Extracted</Badge>
        </div>
      </section>

      {/* 3. Form Controls & Inputs Section */}
      <section className="space-y-4">
        <div className="border-b border-border pb-2">
          <h2 className="text-lg font-bold text-text-primary">3. Form Fields & Input Primitives</h2>
          <p className="text-xs text-text-secondary">
            Accessible labels, helper text, error messages, password toggle, and start/end icons.
          </p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <FormField label="Full Name" required description="Enter the primary buyer contact name">
            <Input placeholder="e.g. Heinrich Schmidt" startIcon={<User className="h-4 w-4" />} />
          </FormField>

          <FormField label="Work Email Address" required error="Please enter a valid business email address">
            <Input
              type="email"
              defaultValue="invalid-email"
              error
              startIcon={<Mail className="h-4 w-4" />}
            />
          </FormField>

          <FormField label="Password" required description="Supports accessible show/hide toggle">
            <Input type="password" defaultValue="SecretExport2026!" />
          </FormField>

          <FormField label="Lead Source" required>
            <Select defaultValue="exhibition">
              <option value="exhibition">Exhibition / Tradeshow (SIAL, Gulfood)</option>
              <option value="referral">Customer Referral</option>
              <option value="outbound">Direct Outbound</option>
              <option value="website">Website Inbound Inquiry</option>
            </Select>
          </FormField>

          <div className="md:col-span-2">
            <FormField label="Original Meeting Notes" required description="Raw conversational notes are preserved unedited">
              <Textarea
                rows={3}
                placeholder="Met buyer at SIAL Paris. Needs 2 containers of 500g spaghetti monthly, private label. Follow up next Tuesday."
              />
            </FormField>
          </div>
        </div>
      </section>

      {/* 4. Alerts & Notifications */}
      <section className="space-y-4">
        <div className="border-b border-border pb-2">
          <h2 className="text-lg font-bold text-text-primary">4. Alerts & Feedback</h2>
          <p className="text-xs text-text-secondary">
            Structured messages for system status, permission notices, and recoverable errors.
          </p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Alert variant="info" title="Permission Option B Notice">
            You are viewing this contact in read-only mode. Assigned Owner: Sarah Jenkins. You can record new interactions, but contact editing is restricted.
          </Alert>

          <Alert variant="success" title="Proposal Approved">
            Contact, Company, Interaction, and Buyer Requirements persisted successfully into the workspace.
          </Alert>

          <Alert variant="warning" title="Duplicate Contact Detected">
            A contact with email `h.schmidt@schmidt.de` already exists in this workspace. Human review is required before merging.
          </Alert>

          <Alert variant="danger" title="Network Interruption">
            Failed to connect to the server. Your card photo and original notes have been safely preserved in local draft storage.
          </Alert>
        </div>
      </section>

      {/* 5. Modals, Drawers & Overlays */}
      <section className="space-y-4">
        <div className="border-b border-border pb-2">
          <h2 className="text-lg font-bold text-text-primary">5. Modals, Drawers & Overlays</h2>
          <p className="text-xs text-text-secondary">
            Accessible dialog with focus trap, backdrop blur, and escape key listener; slide-over drawer; dropdown menus.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Button onClick={() => setDialogOpen(true)}>
            Open Accessible Dialog Modal
          </Button>
          <Button variant="outline" onClick={() => setDrawerOpen(true)}>
            <Filter className="h-4 w-4 me-1.5" />
            Open Filter Drawer
          </Button>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="secondary">
                Dropdown Actions Menu
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start">
              <DropdownMenuItem onClick={() => alert("Action: Export Data")}>
                Export CSV Records
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => alert("Action: Reassign")}>
                Reassign Contact Owner
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem destructive onClick={() => alert("Action: Archive")}>
                Archive Record
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        {/* Dialog Component */}
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Confirm Deal Stage Transition</DialogTitle>
              <DialogDescription>
                You are moving deal &ldquo;Schmidt Logistics - Pasta Order&rdquo; to Negotiation. An immutable audit record will be appended to stage history.
              </DialogDescription>
            </DialogHeader>
            <div className="py-2 text-xs text-text-secondary">
              <p>Stage updates are recorded with your user ID and timestamp. AI cannot move stages automatically.</p>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setDialogOpen(false)}>
                Cancel
              </Button>
              <Button onClick={() => setDialogOpen(false)}>
                Confirm Transition
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Drawer Component */}
        <Drawer
          open={drawerOpen}
          onOpenChange={setDrawerOpen}
          title="Filter Contacts"
          description="Narrow down contacts by source or assignment"
          position="right"
        >
          <div className="space-y-4 text-start">
            <FormField label="Assigned Owner">
              <Select defaultValue="all">
                <option value="all">All Organization Contacts (Option B)</option>
                <option value="mine">Assigned to Me Only</option>
              </Select>
            </FormField>
            <FormField label="Search Query">
              <Input placeholder="Filter by company, city, or name..." startIcon={<Search className="h-4 w-4" />} />
            </FormField>
            <div className="pt-4 flex items-center justify-end gap-2">
              <Button variant="outline" size="sm" onClick={() => setDrawerOpen(false)}>
                Reset
              </Button>
              <Button size="sm" onClick={() => setDrawerOpen(false)}>
                Apply Filters
              </Button>
            </div>
          </div>
        </Drawer>
      </section>

      {/* 6. Tabs & Content Organization */}
      <section className="space-y-4">
        <div className="border-b border-border pb-2">
          <h2 className="text-lg font-bold text-text-primary">6. Tabs Navigation</h2>
          <p className="text-xs text-text-secondary">
            Used on Contact Profiles and Pipeline views for clean, segmented workspaces.
          </p>
        </div>
        <Tabs defaultValue="timeline">
          <TabsList>
            <TabsTrigger value="timeline">Interactions & Timeline</TabsTrigger>
            <TabsTrigger value="specs">Buyer Requirements</TabsTrigger>
            <TabsTrigger value="deals">Linked Deals (2)</TabsTrigger>
            <TabsTrigger value="drafts">Email Drafts</TabsTrigger>
          </TabsList>
          <TabsContent value="timeline">
            <Card>
              <CardContent className="p-4 text-xs text-text-secondary space-y-1">
                <p className="font-semibold text-text-primary">SIAL Paris 2026 Exhibition Meeting</p>
                <p>Recorded by Omar • Original notes preserved • 2 containers 500g pasta monthly.</p>
              </CardContent>
            </Card>
          </TabsContent>
          <TabsContent value="specs">
            <Card>
              <CardContent className="p-4 text-xs text-text-secondary space-y-1">
                <p className="font-semibold text-text-primary">Product: Spaghetti 500g</p>
                <p>Packaging: Pillow pack • Private Label: Yes • Target Price: Unknown (null)</p>
              </CardContent>
            </Card>
          </TabsContent>
          <TabsContent value="deals">
            <Card>
              <CardContent className="p-4 text-xs text-text-secondary">
                <p className="font-semibold text-text-primary">Schmidt Logistics Deal ($54,000 USD)</p>
                <p>Stage: Quotation Sent • Expected Close: Nov 30, 2026</p>
              </CardContent>
            </Card>
          </TabsContent>
          <TabsContent value="drafts">
            <Card>
              <CardContent className="p-4 text-xs text-text-secondary">
                <p className="font-semibold text-text-primary">Follow-up: SIAL Paris Meeting Discussion</p>
                <p>Status: Ready • Manual sent status available</p>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </section>

      {/* 7. Tables */}
      <section className="space-y-4">
        <div className="border-b border-border pb-2">
          <h2 className="text-lg font-bold text-text-primary">7. Responsive Data Table</h2>
          <p className="text-xs text-text-secondary">
            Tabular numerals, subtle hover rows, and accessible column headers.
          </p>
        </div>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Contact / Company</TableHead>
              <TableHead>Lead Source</TableHead>
              <TableHead>Assigned Owner</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-end">Action</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            <TableRow>
              <TableCell className="font-semibold">
                <div>Heinrich Schmidt</div>
                <div className="text-xs font-normal text-text-secondary">Schmidt Logistics GmbH (Germany)</div>
              </TableCell>
              <TableCell>
                <Badge variant="outline">SIAL Paris 2026</Badge>
              </TableCell>
              <TableCell>Omar (You)</TableCell>
              <TableCell>
                <Badge variant="success">Active Lead</Badge>
              </TableCell>
              <TableCell className="text-end">
                <Button variant="ghost" size="sm">
                  View Profile
                </Button>
              </TableCell>
            </TableRow>
            <TableRow>
              <TableCell className="font-semibold">
                <div>Elena Rostova</div>
                <div className="text-xs font-normal text-text-secondary">Bavaria Trade e.K. (Austria)</div>
              </TableCell>
              <TableCell>
                <Badge variant="outline">Direct Meeting</Badge>
              </TableCell>
              <TableCell>Sarah Jenkins</TableCell>
              <TableCell>
                <Badge variant="secondary">Contacted</Badge>
              </TableCell>
              <TableCell className="text-end">
                <Button variant="ghost" size="sm">
                  View Profile
                </Button>
              </TableCell>
            </TableRow>
          </TableBody>
        </Table>
      </section>

      {/* 8. Skeletons & Empty States */}
      <section className="space-y-4">
        <div className="border-b border-border pb-2">
          <h2 className="text-lg font-bold text-text-primary">8. Skeletons & Empty States</h2>
          <p className="text-xs text-text-secondary">
            Loading placeholders and clean empty states for new workspaces.
          </p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-sm">Loading Skeletons Preview</CardTitle>
              <CardDescription>Pulsing placeholders for async feeds</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <Skeleton className="h-4 w-3/4" />
              <Skeleton className="h-4 w-1/2" />
              <div className="flex items-center gap-2 pt-2">
                <Skeleton className="h-8 w-8 rounded-pill" />
                <Skeleton className="h-8 w-24" />
              </div>
            </CardContent>
          </Card>

          <EmptyState
            icon={<FolderOpen className="h-6 w-6" />}
            title="No Contacts Recorded Yet"
            description="Start by taking a picture of a business card at your tradeshow booth or manually create a contact."
            action={
              <Link href="/app/capture/new">
                <Button size="sm">
                  <Plus className="h-4 w-4 me-1.5" />
                  Capture First Lead
                </Button>
              </Link>
            }
          />
        </div>
      </section>

      {/* 9. Breadcrumbs & Header Patterns */}
      <section className="space-y-4">
        <div className="border-b border-border pb-2">
          <h2 className="text-lg font-bold text-text-primary">9. Breadcrumbs & Page Headers</h2>
          <p className="text-xs text-text-secondary">
            Hierarchical location awareness and action buttons.
          </p>
        </div>
        <div className="p-4 rounded-card border border-border bg-surface">
          <Breadcrumb
            items={[
              { label: "Dashboard", href: "/app" },
              { label: "Contacts", href: "/app/contacts" },
              { label: "Heinrich Schmidt", href: "/app/contacts/123", isCurrent: true },
            ]}
          />
        </div>
      </section>
    </div>
  );
}
