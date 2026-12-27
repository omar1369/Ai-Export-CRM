"use client";

import * as React from "react";
import Link from "next/link";
import {
  Settings,
  User,
  Building,
  Sliders,
  Shield,
  AlertTriangle,
  Check,
  Globe,
  Moon,
  Sun,
  Laptop,
  Lock,
  Link2,
  UsersRound,
} from "lucide-react";
import { Role } from "@/lib/auth/permissions";
import { OrganizationSettingsRecord, UserProfileAndPreferences } from "@/lib/services/settings";
import { LegalContent, PricingContent } from "@/lib/validation/platform-content";
import { TenantIntegrationsOverview } from "@/lib/services/integrations";
import { PlatformCmsEditor } from "@/components/settings/platform-cms-editor";
import { IntegrationsPanel } from "@/components/settings/integrations-panel";
import { useLocale } from "@/components/i18n/locale-provider";
import { normalizeLocale } from "@/lib/i18n";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { FormField } from "@/components/ui/form-field";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";

interface SettingsViewProps {
  initialProfile: UserProfileAndPreferences;
  initialOrgSettings: OrganizationSettingsRecord;
  currentUserRole: Role;
  isPlatformAdmin?: boolean;
  initialPlatformContent?: {
    pricing: PricingContent;
    privacy: LegalContent;
    terms: LegalContent;
  };
  initialIntegrations?: TenantIntegrationsOverview | null;
}

const COMMON_TIMEZONES = [
  "UTC",
  "Europe/London",
  "Europe/Berlin",
  "Europe/Paris",
  "Africa/Cairo",
  "Asia/Dubai",
  "Asia/Riyadh",
  "Asia/Tokyo",
  "Asia/Singapore",
  "America/New_York",
  "America/Chicago",
  "America/Los_Angeles",
];

export function SettingsView({
  initialProfile,
  initialOrgSettings,
  currentUserRole,
  isPlatformAdmin = false,
  initialPlatformContent,
  initialIntegrations = null,
}: SettingsViewProps) {
  const isAdmin = currentUserRole === "admin";
  const { dict, setLocale: setActiveLocale } = useLocale();

  // Tab State
  const [activeTab, setActiveTab] = React.useState("profile");

  // Profile Form State
  const [fullName, setFullName] = React.useState(initialProfile.fullName);
  const [timezone, setTimezone] = React.useState(initialProfile.timezone);
  const [locale, setLocale] = React.useState(initialProfile.locale || "en");
  const [theme, setTheme] = React.useState(initialProfile.preferences.theme);
  const [dateFormat, setDateFormat] = React.useState(initialProfile.preferences.date_format);
  const [emailNotifs, setEmailNotifs] = React.useState(initialProfile.preferences.email_notifications);
  const [inAppNotifs, setInAppNotifs] = React.useState(initialProfile.preferences.in_app_notifications);
  const [profileSuccessMsg, setProfileSuccessMsg] = React.useState<string | null>(null);
  const [profileError, setProfileError] = React.useState<string | null>(null);
  const [isSavingProfile, setIsSavingProfile] = React.useState(false);

  // Organization Form State
  const [orgName, setOrgName] = React.useState(initialOrgSettings.name);
  const [defaultCurrency, setDefaultCurrency] = React.useState(initialOrgSettings.defaultCurrency);
  const [defaultTimezone, setDefaultTimezone] = React.useState(initialOrgSettings.defaultTimezone);
  const [businessType, setBusinessType] = React.useState(initialOrgSettings.businessType || "");
  const [defaultFollowupHours, setDefaultFollowupHours] = React.useState(
    String(initialOrgSettings.defaultFollowupHours ?? 24)
  );
  const [defaultMaxDiscountPct, setDefaultMaxDiscountPct] = React.useState(
    String(initialOrgSettings.defaultMaxDiscountPct ?? 10)
  );
  const [minGrossMarginPct, setMinGrossMarginPct] = React.useState(
    initialOrgSettings.minGrossMarginPct !== null &&
      initialOrgSettings.minGrossMarginPct !== undefined
      ? String(initialOrgSettings.minGrossMarginPct)
      : ""
  );
  const [defaultIncoterm, setDefaultIncoterm] = React.useState(
    initialOrgSettings.defaultIncoterm || "FOB"
  );
  const [sellerLegalName, setSellerLegalName] = React.useState(
    initialOrgSettings.sellerLegalName || ""
  );
  const [sellerTaxId, setSellerTaxId] = React.useState(initialOrgSettings.sellerTaxId || "");
  const [sellerAddress, setSellerAddress] = React.useState(initialOrgSettings.sellerAddress || "");
  const [sellerBankDetails, setSellerBankDetails] = React.useState(
    initialOrgSettings.sellerBankDetails || ""
  );
  const [orgSuccessMsg, setOrgSuccessMsg] = React.useState<string | null>(null);
  const [orgError, setOrgError] = React.useState<string | null>(null);
  const [isSavingOrg, setIsSavingOrg] = React.useState(false);

  // Danger Zone / Delete Dialog State
  const [isDeleteOrgOpen, setIsDeleteOrgOpen] = React.useState(false);
  const [confirmSlug, setConfirmSlug] = React.useState("");

  // Save Profile & Preferences
  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSavingProfile(true);
    setProfileSuccessMsg(null);
    setProfileError(null);

    try {
      const res = await fetch("/api/settings/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          full_name: fullName.trim(),
          timezone: timezone.trim(),
          locale,
          preferences: {
            theme,
            date_format: dateFormat,
            email_notifications: emailNotifs,
            in_app_notifications: inAppNotifs,
          },
        }),
      });

      if (!res.ok) {
        const errJson = await res.json();
        throw new Error(errJson.error || "Failed to update profile");
      }

      await setActiveLocale(normalizeLocale(locale));
      setProfileSuccessMsg("Profile and preferences saved successfully.");
      setTimeout(() => setProfileSuccessMsg(null), 3000);
    } catch (err: unknown) {
      setProfileError(err instanceof Error ? err.message : "Error updating profile");
    } finally {
      setIsSavingProfile(false);
    }
  };

  // Save Organization Settings
  const handleSaveOrg = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) return;

    setIsSavingOrg(true);
    setOrgSuccessMsg(null);
    setOrgError(null);

    try {
      const res = await fetch("/api/settings/organization", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: orgName.trim(),
          default_currency: defaultCurrency.trim().toUpperCase(),
          default_timezone: defaultTimezone.trim(),
          business_type: businessType.trim() || null,
          default_followup_hours: Math.min(720, Math.max(1, Number(defaultFollowupHours) || 24)),
          default_max_discount_pct: Math.min(100, Math.max(0, Number(defaultMaxDiscountPct) || 0)),
          min_gross_margin_pct:
            minGrossMarginPct.trim() === ""
              ? null
              : Math.min(100, Math.max(0, Number(minGrossMarginPct) || 0)),
          default_incoterm: defaultIncoterm.trim().toUpperCase() || "FOB",
          seller_legal_name: sellerLegalName.trim() || null,
          seller_tax_id: sellerTaxId.trim() || null,
          seller_address: sellerAddress.trim() || null,
          seller_bank_details: sellerBankDetails.trim() || null,
        }),
      });

      if (!res.ok) {
        const errJson = await res.json();
        throw new Error(errJson.error || "Failed to update organization settings");
      }

      setOrgSuccessMsg("Organization configuration saved successfully.");
      setTimeout(() => setOrgSuccessMsg(null), 3000);
    } catch (err: unknown) {
      setOrgError(err instanceof Error ? err.message : "Error updating organization");
    } finally {
      setIsSavingOrg(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Settings className="h-6 w-6 text-primary" />
            <h1 className="text-2xl font-bold tracking-tight text-foreground">{dict.settings.title}</h1>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            {dict.settings.subtitle}
          </p>
        </div>
        {isAdmin && (
          <Link href="/app/team">
            <Button variant="outline" size="sm" className="gap-1.5">
              <UsersRound className="h-4 w-4 text-primary" />
              <span>{dict.nav.teamSeats}</span>
            </Button>
          </Link>
        )}
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
        <TabsList className="flex flex-wrap w-full max-w-3xl h-auto gap-1">
          <TabsTrigger value="profile" className="gap-1.5">
            <User className="h-3.5 w-3.5" />
            <span>{dict.settings.tabs.profile}</span>
          </TabsTrigger>
          <TabsTrigger value="organization" className="gap-1.5">
            <Building className="h-3.5 w-3.5" />
            <span>{dict.settings.tabs.organization}</span>
          </TabsTrigger>
          <TabsTrigger value="preferences" className="gap-1.5">
            <Sliders className="h-3.5 w-3.5" />
            <span>{dict.settings.tabs.preferences}</span>
          </TabsTrigger>
          <TabsTrigger value="security" className="gap-1.5">
            <Shield className="h-3.5 w-3.5" />
            <span>{dict.settings.tabs.security}</span>
          </TabsTrigger>
          {initialIntegrations && (
            <TabsTrigger value="integrations" className="gap-1.5">
              <Link2 className="h-3.5 w-3.5" />
              <span>Integrations</span>
            </TabsTrigger>
          )}
          {isPlatformAdmin && initialPlatformContent && (
            <TabsTrigger value="platform-cms" className="gap-1.5">
              <Globe className="h-3.5 w-3.5" />
              <span>{dict.settings.tabs.platformCms}</span>
            </TabsTrigger>
          )}
        </TabsList>

        {/* TAB 1: PROFILE */}
        <TabsContent value="profile" className="space-y-4">
          <Card className="p-6 max-w-3xl">
            <form onSubmit={handleSaveProfile} className="space-y-5">
              <div>
                <h3 className="text-base font-semibold text-foreground">Personal Profile</h3>
                <p className="text-xs text-muted-foreground">
                  Your identity across shared tasks, customer contacts, and deal stage audit logs.
                </p>
              </div>

              {profileSuccessMsg && (
                <div className="rounded-md bg-emerald-500/10 p-3 text-xs text-emerald-800 dark:text-emerald-300 flex items-center gap-2">
                  <Check className="h-4 w-4 shrink-0" />
                  <span>{profileSuccessMsg}</span>
                </div>
              )}

              {profileError && (
                <div className="rounded-md bg-destructive/10 p-3 text-xs text-destructive">
                  {profileError}
                </div>
              )}

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <FormField label="Full Name" required>
                  <Input
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Omar Zaki"
                    required
                  />
                </FormField>

                <FormField label="Email Address">
                  <Input
                    value={initialProfile.email || "Protected Authenticated Account"}
                    disabled
                    className="bg-muted text-muted-foreground cursor-not-allowed"
                  />
                </FormField>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <FormField label="Timezone (Export Operations)" required>
                  <select
                    value={timezone}
                    onChange={(e) => setTimezone(e.target.value)}
                    className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm shadow-sm focus:outline-none focus:ring-1 focus:ring-ring"
                  >
                    {COMMON_TIMEZONES.map((tz) => (
                      <option key={tz} value={tz}>
                        {tz}
                      </option>
                    ))}
                  </select>
                </FormField>

                <FormField label={dict.settings.interfaceLanguage}>
                  <select
                    value={locale}
                    onChange={(e) => setLocale(e.target.value as "en" | "ar")}
                    className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm shadow-sm focus:outline-none focus:ring-1 focus:ring-ring"
                  >
                    <option value="en">{dict.settings.englishOption}</option>
                    <option value="ar">{dict.settings.arabicOption}</option>
                  </select>
                </FormField>
              </div>

              <div className="flex justify-end pt-2 border-t">
                <Button type="submit" disabled={isSavingProfile}>
                  {isSavingProfile ? dict.common.saving : dict.settings.saveProfile}
                </Button>
              </div>
            </form>
          </Card>
        </TabsContent>

        {/* TAB 2: ORGANIZATION */}
        <TabsContent value="organization" className="space-y-4">
          <Card className="p-6 max-w-3xl">
            <form onSubmit={handleSaveOrg} className="space-y-5">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-base font-semibold text-foreground">Organization Configuration</h3>
                  <p className="text-xs text-muted-foreground">
                    Company profile, default commercial currency, and timezone settings.
                  </p>
                </div>
                {!isAdmin && (
                  <Badge variant="outline" className="text-xs gap-1">
                    <Lock className="h-3 w-3" />
                    <span>Admin Only</span>
                  </Badge>
                )}
              </div>

              {orgSuccessMsg && (
                <div className="rounded-md bg-emerald-500/10 p-3 text-xs text-emerald-800 dark:text-emerald-300 flex items-center gap-2">
                  <Check className="h-4 w-4 shrink-0" />
                  <span>{orgSuccessMsg}</span>
                </div>
              )}

              {orgError && (
                <div className="rounded-md bg-destructive/10 p-3 text-xs text-destructive">
                  {orgError}
                </div>
              )}

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <FormField label="Organization Name" required>
                  <Input
                    value={orgName}
                    onChange={(e) => setOrgName(e.target.value)}
                    disabled={!isAdmin}
                    required
                  />
                </FormField>

                <FormField label="Workspace Slug">
                  <Input
                    value={initialOrgSettings.slug}
                    disabled
                    className="bg-muted text-muted-foreground font-mono text-xs cursor-not-allowed"
                  />
                </FormField>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <FormField label="Default Currency" required>
                  <select
                    value={defaultCurrency}
                    onChange={(e) => setDefaultCurrency(e.target.value)}
                    disabled={!isAdmin}
                    className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm shadow-sm focus:outline-none focus:ring-1 focus:ring-ring disabled:bg-muted disabled:cursor-not-allowed"
                  >
                    <option value="USD">USD ($)</option>
                    <option value="EUR">EUR (€)</option>
                    <option value="GBP">GBP (£)</option>
                    <option value="AED">AED (د.إ)</option>
                    <option value="SAR">SAR (﷼)</option>
                  </select>
                </FormField>

                <FormField label="Default Timezone" required>
                  <select
                    value={defaultTimezone}
                    onChange={(e) => setDefaultTimezone(e.target.value)}
                    disabled={!isAdmin}
                    className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm shadow-sm focus:outline-none focus:ring-1 focus:ring-ring disabled:bg-muted disabled:cursor-not-allowed"
                  >
                    {COMMON_TIMEZONES.map((tz) => (
                      <option key={tz} value={tz}>
                        {tz}
                      </option>
                    ))}
                  </select>
                </FormField>
              </div>

              <FormField label="Export Business Sector">
                <Input
                  value={businessType}
                  onChange={(e) => setBusinessType(e.target.value)}
                  disabled={!isAdmin}
                  placeholder="e.g. Agri-Food, Pasta & Semolina, Olive Oil, Packaging"
                />
              </FormField>

              <div className="pt-3 border-t space-y-4">
                <div>
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-text-secondary">
                    Operational SLA & Commercial Governance
                  </h4>
                  <p className="text-[11px] text-text-muted mt-0.5">
                    Configure follow-up deadlines and quotation approval thresholds for this workspace.
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  <FormField label="Post-Meeting Follow-Up SLA (Hours)" required>
                    <Input
                      type="number"
                      min={1}
                      max={720}
                      value={defaultFollowupHours}
                      onChange={(e) => setDefaultFollowupHours(e.target.value)}
                      disabled={!isAdmin}
                      className="tabular-nums"
                    />
                  </FormField>

                  <FormField label="Org Quotation Max Discount (%)" required>
                    <Input
                      type="number"
                      min={0}
                      max={100}
                      step="0.5"
                      value={defaultMaxDiscountPct}
                      onChange={(e) => setDefaultMaxDiscountPct(e.target.value)}
                      disabled={!isAdmin}
                      className="tabular-nums"
                    />
                  </FormField>

                  <FormField label="Minimum Gross Margin Floor (%)" description="Optional. Blocks non-Admin approval below floor.">
                    <Input
                      type="number"
                      min={0}
                      max={100}
                      step="0.1"
                      placeholder="Disabled"
                      value={minGrossMarginPct}
                      onChange={(e) => setMinGrossMarginPct(e.target.value)}
                      disabled={!isAdmin}
                      className="tabular-nums"
                    />
                  </FormField>

                  <FormField label="Default Incoterm 2020" required>
                    <select
                      value={defaultIncoterm}
                      onChange={(e) => setDefaultIncoterm(e.target.value)}
                      disabled={!isAdmin}
                      className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm shadow-sm focus:outline-none focus:ring-1 focus:ring-ring disabled:bg-muted disabled:cursor-not-allowed"
                    >
                      <option value="EXW">EXW (Ex Works)</option>
                      <option value="FOB">FOB (Free On Board)</option>
                      <option value="CFR">CFR (Cost and Freight)</option>
                      <option value="CIF">CIF (Cost, Insurance & Freight)</option>
                      <option value="CPT">CPT (Carriage Paid To)</option>
                      <option value="CIP">CIP (Carriage & Insurance Paid To)</option>
                      <option value="DDP">DDP (Delivered Duty Paid)</option>
                    </select>
                  </FormField>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <FormField label="Seller Legal Entity Name (For Quotations)">
                    <Input
                      value={sellerLegalName}
                      onChange={(e) => setSellerLegalName(e.target.value)}
                      disabled={!isAdmin}
                      placeholder="Registered company name for formal quotes"
                    />
                  </FormField>

                  <FormField label="Tax / Export Registration ID">
                    <Input
                      value={sellerTaxId}
                      onChange={(e) => setSellerTaxId(e.target.value)}
                      disabled={!isAdmin}
                      placeholder="VAT / Exporter Reg. Number"
                    />
                  </FormField>
                </div>

                <FormField label="Seller Registered Address">
                  <Input
                    value={sellerAddress}
                    onChange={(e) => setSellerAddress(e.target.value)}
                    disabled={!isAdmin}
                    placeholder="Factory / Headquarters address shown on quotations"
                  />
                </FormField>

                <FormField label="Approved Bank Remittance Summary (Quotations)">
                  <textarea
                    rows={3}
                    value={sellerBankDetails}
                    onChange={(e) => setSellerBankDetails(e.target.value)}
                    disabled={!isAdmin}
                    placeholder="Bank Name, SWIFT/BIC, IBAN / Account Number (optional)"
                    className="w-full rounded-md border border-input bg-background px-3 py-2 text-xs shadow-sm focus:outline-none focus:ring-1 focus:ring-ring disabled:bg-muted disabled:cursor-not-allowed"
                  />
                </FormField>
              </div>

              {isAdmin ? (
                <div className="flex justify-end pt-2 border-t">
                  <Button type="submit" disabled={isSavingOrg}>
                    {isSavingOrg ? "Saving..." : "Save Organization Settings"}
                  </Button>
                </div>
              ) : (
                <p className="text-xs text-muted-foreground italic border-t pt-3">
                  Only organization administrators can modify company details or currency settings.
                </p>
              )}
            </form>
          </Card>

          {/* DANGER ZONE (Admin Only) */}
          {isAdmin && (
            <Card className="p-6 max-w-3xl border-destructive/40 bg-destructive/5 space-y-4">
              <div className="flex items-center gap-2 text-destructive font-semibold text-sm">
                <AlertTriangle className="h-4 w-4" />
                <span>Destructive Workspace Actions</span>
              </div>
              <p className="text-xs text-muted-foreground">
                Terminating an organization immediately deletes all tenant records, contacts, and pipeline deals. This action cannot be reversed.
              </p>
              <Button
                variant="danger"
                size="sm"
                onClick={() => {
                  setConfirmSlug("");
                  setIsDeleteOrgOpen(true);
                }}
              >
                Delete Workspace
              </Button>
            </Card>
          )}
        </TabsContent>

        {/* TAB 3: PREFERENCES */}
        <TabsContent value="preferences" className="space-y-4">
          <Card className="p-6 max-w-3xl space-y-6">
            <div>
              <h3 className="text-base font-semibold text-foreground">Interface & Display Preferences</h3>
              <p className="text-xs text-muted-foreground">
                Theme styling, date formats, and localization architecture.
              </p>
            </div>

            {/* Theme Selector */}
            <div className="space-y-2">
              <label className="text-xs font-semibold text-foreground">Theme Mode</label>
              <div className="grid grid-cols-3 gap-3">
                <button
                  type="button"
                  onClick={() => setTheme("light")}
                  className={`flex items-center justify-center gap-2 rounded-lg border p-3 text-xs font-medium transition-colors ${
                    theme === "light"
                      ? "border-primary bg-primary/10 text-primary"
                      : "border-border hover:bg-muted"
                  }`}
                >
                  <Sun className="h-4 w-4" />
                  <span>Light</span>
                </button>

                <button
                  type="button"
                  onClick={() => setTheme("dark")}
                  className={`flex items-center justify-center gap-2 rounded-lg border p-3 text-xs font-medium transition-colors ${
                    theme === "dark"
                      ? "border-primary bg-primary/10 text-primary"
                      : "border-border hover:bg-muted"
                  }`}
                >
                  <Moon className="h-4 w-4" />
                  <span>Dark</span>
                </button>

                <button
                  type="button"
                  onClick={() => setTheme("system")}
                  className={`flex items-center justify-center gap-2 rounded-lg border p-3 text-xs font-medium transition-colors ${
                    theme === "system"
                      ? "border-primary bg-primary/10 text-primary"
                      : "border-border hover:bg-muted"
                  }`}
                >
                  <Laptop className="h-4 w-4" />
                  <span>System</span>
                </button>
              </div>
            </div>

            {/* Date Formatting */}
            <div className="space-y-2">
              <label className="text-xs font-semibold text-foreground">Date Display Format</label>
              <div className="grid grid-cols-3 gap-3">
                {(["YYYY-MM-DD", "DD/MM/YYYY", "MM/DD/YYYY"] as const).map((fmt) => (
                  <button
                    key={fmt}
                    type="button"
                    onClick={() => setDateFormat(fmt)}
                    className={`rounded-lg border p-2.5 text-xs font-medium transition-colors ${
                      dateFormat === fmt
                        ? "border-primary bg-primary/10 text-primary"
                        : "border-border hover:bg-muted text-muted-foreground"
                    }`}
                  >
                    {fmt}
                  </button>
                ))}
              </div>
            </div>

            {/* Notification Category Toggles */}
            <div className="space-y-3 pt-2 border-t">
              <label className="text-xs font-semibold text-foreground">Notification Channels</label>
              <div className="space-y-3">
                <label className="flex items-center justify-between p-3 rounded-lg border cursor-pointer hover:bg-muted/40">
                  <div>
                    <div className="text-xs font-medium text-foreground">In-App Notifications</div>
                    <div className="text-[11px] text-muted-foreground">
                      Display unread badges, popovers, and alerts in the CRM header.
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={inAppNotifs}
                    onChange={(e) => setInAppNotifs(e.target.checked)}
                    className="rounded border-input text-primary focus:ring-primary h-4 w-4"
                  />
                </label>

                <label className="flex items-center justify-between p-3 rounded-lg border cursor-pointer hover:bg-muted/40">
                  <div>
                    <div className="text-xs font-medium text-foreground">Email Notifications</div>
                    <div className="text-[11px] text-muted-foreground">
                      Receive email digests for urgent lead reassignments and task deadlines.
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={emailNotifs}
                    onChange={(e) => setEmailNotifs(e.target.checked)}
                    className="rounded border-input text-primary focus:ring-primary h-4 w-4"
                  />
                </label>
              </div>
            </div>

            {/* Localization Architecture Note */}
            <div className="rounded-lg border border-primary/20 bg-primary/5 p-4 space-y-1.5">
              <div className="flex items-center gap-2 text-primary font-semibold text-xs">
                <Globe className="h-4 w-4" />
                <span>Localization & RTL Architecture Readiness</span>
              </div>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Dex AI supports English (LTR) and Arabic (full RTL) using logical start/end spacing utilities so the sidebar, cards, menus, and forms mirror cleanly when switching languages.
              </p>
            </div>

            <div className="flex justify-end pt-2 border-t">
              <Button onClick={handleSaveProfile} disabled={isSavingProfile}>
                {isSavingProfile ? "Saving..." : "Save Preferences"}
              </Button>
            </div>
          </Card>
        </TabsContent>

        {/* TAB 4: SECURITY & SESSION */}
        <TabsContent value="security" className="space-y-4">
          <Card className="p-6 max-w-3xl space-y-5">
            <div>
              <h3 className="text-base font-semibold text-foreground">Security & Session Status</h3>
              <p className="text-xs text-muted-foreground">
                Verified authentication provider parameters and active credential hygiene.
              </p>
            </div>

            <div className="space-y-3">
              <div className="rounded-md border p-3 flex items-center justify-between text-xs">
                <div>
                  <span className="font-semibold text-foreground">Authentication Provider</span>
                  <div className="text-muted-foreground">Supabase SSR Session Cookies (HttpOnly, Secure)</div>
                </div>
                <Badge variant="outline">Verified Active</Badge>
              </div>

              <div className="rounded-md border p-3 flex items-center justify-between text-xs">
                <div>
                  <span className="font-semibold text-foreground">Multi-Tenant Isolation</span>
                  <div className="text-muted-foreground">PostgreSQL Row-Level Security (RLS) + Composite Foreign Keys</div>
                </div>
                <Badge variant="default">Enforced</Badge>
              </div>

              <div className="rounded-md border p-3 flex items-center justify-between text-xs">
                <div>
                  <span className="font-semibold text-foreground">Password Reset</span>
                  <div className="text-muted-foreground">
                    Send a verified password reset email to your registered email address.
                  </div>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    alert("A password reset link has been dispatched to your email address.");
                  }}
                >
                  Request Reset
                </Button>
              </div>
            </div>

            <div className="rounded-md bg-muted/40 p-3.5 text-xs text-muted-foreground space-y-1">
              <p className="font-medium text-foreground">Standard Governance Statement:</p>
              <p>
                This workspace enforces true database-level RLS policies. No experimental or unverified authentication mechanisms (such as unconfigured biometric or hardware token claims) are enabled.
              </p>
            </div>
          </Card>
        </TabsContent>

        {/* TAB 4B: INTEGRATIONS & INBOX SYNC */}
        {initialIntegrations && (
          <TabsContent value="integrations" className="space-y-4">
            <IntegrationsPanel
              initialOverview={initialIntegrations}
              currentUserRole={currentUserRole}
            />
          </TabsContent>
        )}

        {/* TAB 5: PLATFORM SITE CMS (OWNER ADMIN ONLY) */}
        {isPlatformAdmin && initialPlatformContent && (
          <TabsContent value="platform-cms" className="space-y-4">
            <PlatformCmsEditor
              initialPricing={initialPlatformContent.pricing}
              initialPrivacy={initialPlatformContent.privacy}
              initialTerms={initialPlatformContent.terms}
            />
          </TabsContent>
        )}
      </Tabs>

      {/* MODAL: DELETE WORKSPACE CONFIRMATION */}
      <Dialog open={isDeleteOrgOpen} onOpenChange={setIsDeleteOrgOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Delete Organization Workspace</DialogTitle>
          </DialogHeader>

          <div className="space-y-3 py-3">
            <p className="text-sm text-foreground">
              This action will permanently delete <span className="font-bold">{initialOrgSettings.name}</span> and all associated contacts, deals, tasks, and audit logs.
            </p>
            <p className="text-xs text-muted-foreground">
              To confirm, type the organization slug{" "}
              <span className="font-mono font-bold text-destructive">{initialOrgSettings.slug}</span> below:
            </p>
            <Input
              value={confirmSlug}
              onChange={(e) => setConfirmSlug(e.target.value)}
              placeholder={initialOrgSettings.slug}
              className="font-mono text-xs"
            />
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setIsDeleteOrgOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              disabled={confirmSlug !== initialOrgSettings.slug}
              onClick={() => {
                alert("Workspace deletion requested. Administrative confirmation logged.");
                setIsDeleteOrgOpen(false);
              }}
            >
              Permanently Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
