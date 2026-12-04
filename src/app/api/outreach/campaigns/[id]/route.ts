import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getAuthContext, ForbiddenError } from "@/lib/auth/authorization";
import {
  AddCampaignStepSchema,
  EnrollContactsSchema,
  PrepareStepDraftSchema,
  UpdateCampaignStatusSchema,
} from "@/lib/validation/outreach";
import {
  ConsentBlockedError,
  enrollContactsInCampaign,
  getOutreachCampaignDetail,
  prepareCampaignStepDraft,
  updateOutreachCampaignStatus,
  upsertOutreachSequenceStep,
} from "@/lib/services/outreach";

const CampaignActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("add_step"),
    payload: AddCampaignStepSchema,
  }),
  z.object({
    action: z.literal("enroll"),
    payload: EnrollContactsSchema,
  }),
  z.object({
    action: z.literal("prepare_draft"),
    payload: PrepareStepDraftSchema,
  }),
]);

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const authContext = await getAuthContext();
    if (!authContext || !authContext.organization) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;
    const campaign = await getOutreachCampaignDetail(authContext.organization.id, id);
    if (!campaign) {
      return NextResponse.json({ error: "Campaign not found" }, { status: 404 });
    }

    return NextResponse.json({ data: { campaign } });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to fetch campaign";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const authContext = await getAuthContext();
    if (!authContext || !authContext.organization) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;
    const body = await req.json();
    const parsed = UpdateCampaignStatusSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid status" },
        { status: 400 }
      );
    }

    await updateOutreachCampaignStatus({
      organizationId: authContext.organization.id,
      campaignId: id,
      actorId: authContext.userId,
      actorRole: authContext.role,
      status: parsed.data.status,
    });

    const campaign = await getOutreachCampaignDetail(authContext.organization.id, id);
    return NextResponse.json({ data: { campaign } });
  } catch (err: unknown) {
    if (err instanceof ForbiddenError) {
      return NextResponse.json({ error: err.message }, { status: 403 });
    }
    const message = err instanceof Error ? err.message : "Failed to update campaign";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const authContext = await getAuthContext();
    if (!authContext || !authContext.organization) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;
    const body = await req.json();
    const parsed = CampaignActionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid campaign action payload" },
        { status: 400 }
      );
    }

    if (parsed.data.action === "add_step") {
      const step = await upsertOutreachSequenceStep({
        organizationId: authContext.organization.id,
        campaignId: id,
        ...parsed.data.payload,
      });
      return NextResponse.json({ data: { step } });
    }

    if (parsed.data.action === "enroll") {
      const summary = await enrollContactsInCampaign({
        organizationId: authContext.organization.id,
        campaignId: id,
        actorId: authContext.userId,
        contactIds: parsed.data.payload.contactIds,
      });
      return NextResponse.json({ data: { summary } });
    }

    const appOrigin =
      process.env.NEXT_PUBLIC_APP_URL?.trim() || new URL(req.url).origin;
    const result = await prepareCampaignStepDraft({
      organizationId: authContext.organization.id,
      actorId: authContext.userId,
      enrollmentId: parsed.data.payload.enrollmentId,
      stepOrder: parsed.data.payload.stepOrder,
      appOrigin,
    });

    return NextResponse.json({ data: result });
  } catch (err: unknown) {
    if (err instanceof ForbiddenError || err instanceof ConsentBlockedError) {
      return NextResponse.json({ error: err.message }, { status: 403 });
    }
    const message = err instanceof Error ? err.message : "Campaign action failed";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
