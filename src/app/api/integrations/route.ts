import { NextRequest, NextResponse } from "next/server";
import { getAuthContext, ForbiddenError } from "@/lib/auth/authorization";
import {
  getTenantIntegrationsOverview,
  setOrganizationEmailProvider,
  updateSourceOfTruthMapping,
} from "@/lib/services/integrations";
import {
  UpdateActiveEmailProviderSchema,
  UpdateSourceMappingSchema,
} from "@/lib/validation/integrations";

export async function GET() {
  try {
    const authContext = await getAuthContext();
    if (!authContext || !authContext.organization) {
      return NextResponse.json(
        { error: "Unauthorized. An active organization workspace is required." },
        { status: 401 }
      );
    }

    const overview = await getTenantIntegrationsOverview(
      authContext.organization.id,
      authContext.userId
    );
    return NextResponse.json({ data: overview });
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "Failed to load integrations";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function PUT(req: NextRequest) {
  try {
    const authContext = await getAuthContext();
    if (!authContext || !authContext.organization) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const parsed = UpdateSourceMappingSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid source mapping" },
        { status: 400 }
      );
    }

    const mapping = await updateSourceOfTruthMapping(
      authContext.organization.id,
      authContext.userId,
      authContext.role,
      parsed.data
    );

    return NextResponse.json({ data: { mapping } });
  } catch (err: unknown) {
    if (err instanceof ForbiddenError) {
      return NextResponse.json({ error: err.message }, { status: 403 });
    }
    const message =
      err instanceof Error ? err.message : "Failed to save source mapping";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const authContext = await getAuthContext();
    if (!authContext || !authContext.organization) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const parsed = UpdateActiveEmailProviderSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid provider choice" },
        { status: 400 }
      );
    }

    const activeProvider = await setOrganizationEmailProvider(
      authContext.organization.id,
      authContext.role,
      parsed.data.provider
    );

    return NextResponse.json({ data: { activeProvider } });
  } catch (err: unknown) {
    if (err instanceof ForbiddenError) {
      return NextResponse.json({ error: err.message }, { status: 403 });
    }
    const message =
      err instanceof Error ? err.message : "Failed to update email provider";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
