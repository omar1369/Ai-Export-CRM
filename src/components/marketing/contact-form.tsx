"use client";

import * as React from "react";
import { useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select } from "@/components/ui/select";
import { FormField } from "@/components/ui/form-field";
import { Alert, AlertTitle, AlertDescription } from "@/components/ui/alert";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { CheckCircle2, AlertCircle, Loader2 } from "lucide-react";
import { ContactFormData } from "@/lib/validation/contact";

interface FormErrors {
  [key: string]: string;
}

const VALID_PLANS = ["starter", "professional", "enterprise", "general_inquiry"] as const;

export function ContactForm() {
  const searchParams = useSearchParams();
  const rawPlan = searchParams.get("plan");
  const initialPlan = (VALID_PLANS as readonly string[]).includes(rawPlan || "")
    ? (rawPlan as ContactFormData["interested_plan"])
    : "general_inquiry";

  // Form values state - preserved on failure
  const [formData, setFormData] = React.useState<ContactFormData>({
    full_name: "",
    email: "",
    company_name: "",
    country: "",
    team_size: "4-10",
    interested_plan: initialPlan,
    message: "",
    honeypot: "",
  });

  const [fieldErrors, setFieldErrors] = React.useState<FormErrors>({});
  const [globalError, setGlobalError] = React.useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [successInfo, setSuccessInfo] = React.useState<{
    inquiryId: string;
    message: string;
  } | null>(null);

  // Update plan if query param changes
  React.useEffect(() => {
    if (rawPlan && (VALID_PLANS as readonly string[]).includes(rawPlan)) {
      setFormData((prev) => ({
        ...prev,
        interested_plan: rawPlan as ContactFormData["interested_plan"],
      }));
    }
  }, [rawPlan]);

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>
  ) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    // Clear field-specific error as user types
    if (fieldErrors[name]) {
      setFieldErrors((prev) => {
        const updated = { ...prev };
        delete updated[name];
        return updated;
      });
    }
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setGlobalError(null);
    setFieldErrors({});
    setIsSubmitting(true);

    try {
      const response = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      });

      const result = await response.json();

      if (!response.ok) {
        if (response.status === 400 && result.error?.details) {
          const mappedErrors: FormErrors = {};
          result.error.details.forEach((err: { field: string; issue: string }) => {
            mappedErrors[err.field] = err.issue;
          });
          setFieldErrors(mappedErrors);
          setGlobalError(result.error.message || "Please correct the highlighted errors.");
        } else if (response.status === 429) {
          setGlobalError(
            result.error?.message || "Rate limit reached. Please wait a few minutes before trying again."
          );
        } else {
          setGlobalError(
            result.error?.message || "An unexpected error occurred. Your entered information is preserved."
          );
        }
        return;
      }

      // Success
      setSuccessInfo({
        inquiryId: result.data.inquiry_id,
        message: result.data.message,
      });
    } catch {
      setGlobalError(
        "Network connection error. Please check your internet connection and try again. Your entered values have been preserved."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleReset = () => {
    setFormData({
      full_name: "",
      email: "",
      company_name: "",
      country: "",
      team_size: "4-10",
      interested_plan: "general_inquiry",
      message: "",
      honeypot: "",
    });
    setFieldErrors({});
    setGlobalError(null);
    setSuccessInfo(null);
  };

  if (successInfo) {
    return (
      <Card className="border-border bg-surface shadow-subtle">
        <CardContent className="p-8 text-center sm:p-10">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-success/10 text-success">
            <CheckCircle2 className="h-8 w-8" />
          </div>
          <CardTitle className="font-serif text-2xl text-text-primary">
            Inquiry Received
          </CardTitle>
          <CardDescription className="mx-auto mt-2 max-w-md text-sm text-text-secondary">
            {successInfo.message}
          </CardDescription>

          <div className="my-6 rounded-control border border-border bg-canvas p-4 text-xs font-mono text-text-secondary">
            Inquiry Reference: <span className="font-semibold text-text-primary">{successInfo.inquiryId}</span>
          </div>

          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <Button variant="secondary" onClick={handleReset}>
              Submit Another Inquiry
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="border-border bg-surface shadow-subtle">
      <CardHeader className="pb-4">
        <CardTitle className="font-serif text-2xl text-text-primary">
          Request an Export Quote & Architecture Brief
        </CardTitle>
        <CardDescription className="text-text-secondary">
          Share your trade team requirements. We respond with a verified quote and multi-tenant setup plan within 1 business day.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {globalError && (
          <Alert variant="danger" className="mb-6">
            <AlertCircle className="h-4 w-4" />
            <AlertTitle>Submission Attention</AlertTitle>
            <AlertDescription>{globalError}</AlertDescription>
          </Alert>
        )}

        <form onSubmit={handleSubmit} noValidate className="space-y-5">
          {/* Honeypot field for anti-spam (visually hidden from human users) */}
          <div
            aria-hidden="true"
            className="absolute left-[-9999px] top-[-9999px] opacity-0 h-0 w-0 overflow-hidden pointer-events-none"
          >
            <label htmlFor="honeypot-input">Leave this field blank</label>
            <input
              id="honeypot-input"
              type="text"
              name="honeypot"
              tabIndex={-1}
              autoComplete="off"
              value={formData.honeypot}
              onChange={handleChange}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField
              id="full_name"
              label="Full Name"
              required
              error={fieldErrors.full_name}
            >
              <Input
                name="full_name"
                placeholder="e.g. Tariq Mansour"
                value={formData.full_name}
                onChange={handleChange}
                error={Boolean(fieldErrors.full_name)}
                autoComplete="name"
                disabled={isSubmitting}
              />
            </FormField>

            <FormField
              id="email"
              label="Work Email"
              required
              error={fieldErrors.email}
              description="Used strictly to deliver your quote and architecture plan."
            >
              <Input
                type="email"
                name="email"
                placeholder="tariq@exportco.com"
                value={formData.email}
                onChange={handleChange}
                error={Boolean(fieldErrors.email)}
                autoComplete="email"
                disabled={isSubmitting}
              />
            </FormField>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField
              id="company_name"
              label="Company / Export Entity"
              required
              error={fieldErrors.company_name}
            >
              <Input
                name="company_name"
                placeholder="e.g. Nile Valley Agri Exports"
                value={formData.company_name}
                onChange={handleChange}
                error={Boolean(fieldErrors.company_name)}
                autoComplete="organization"
                disabled={isSubmitting}
              />
            </FormField>

            <FormField
              id="country"
              label="Country / Trade Hub"
              required
              error={fieldErrors.country}
            >
              <Input
                name="country"
                placeholder="e.g. Egypt / UAE / Saudi Arabia"
                value={formData.country}
                onChange={handleChange}
                error={Boolean(fieldErrors.country)}
                autoComplete="country-name"
                disabled={isSubmitting}
              />
            </FormField>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField
              id="team_size"
              label="Export Team Size"
              required
              error={fieldErrors.team_size}
            >
              <Select
                name="team_size"
                value={formData.team_size}
                onChange={handleChange}
                error={Boolean(fieldErrors.team_size)}
                disabled={isSubmitting}
              >
                <option value="1-3">1 - 3 Team Members</option>
                <option value="4-10">4 - 10 Team Members</option>
                <option value="11-25">11 - 25 Team Members</option>
                <option value="25+">25+ Enterprise / Multi-unit</option>
              </Select>
            </FormField>

            <FormField
              id="interested_plan"
              label="Target Deployment Option"
              error={fieldErrors.interested_plan}
            >
              <Select
                name="interested_plan"
                value={formData.interested_plan}
                onChange={handleChange}
                error={Boolean(fieldErrors.interested_plan)}
                disabled={isSubmitting}
              >
                <option value="starter">Starter Pilot (1-3 reps)</option>
                <option value="professional">Professional Desk (Up to 10 reps)</option>
                <option value="enterprise">Enterprise Custom (Multi-org / custom limit)</option>
                <option value="general_inquiry">General Architecture Question</option>
              </Select>
            </FormField>
          </div>

          <FormField
            id="message"
            label="Export Workflow & Requirements"
            required
            error={fieldErrors.message}
            description="Describe your export commodity, target trade regions, or current team bottlenecks."
          >
            <Textarea
              name="message"
              rows={4}
              placeholder="Tell us about your trade focus (e.g., fresh produce export to GCC and EU, 5 sales reps attending Gulfood, need offline quick-capture and verified follow-up email drafts)..."
              value={formData.message}
              onChange={handleChange}
              error={Boolean(fieldErrors.message)}
              disabled={isSubmitting}
            />
          </FormField>

          <div className="pt-2">
            <Button
              type="submit"
              variant="default"
              size="lg"
              className="w-full sm:w-auto min-w-[200px]"
              disabled={isSubmitting}
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="me-2 h-4 w-4 animate-spin" />
                  Submitting Inquiry...
                </>
              ) : (
                "Request Tailored Quote"
              )}
            </Button>
            <p className="mt-2 text-xs text-text-muted">
              Values entered are preserved in case of review. No credit card required. Zero automated marketing spam.
            </p>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
