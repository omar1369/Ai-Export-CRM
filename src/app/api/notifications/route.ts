import { NextRequest, NextResponse } from "next/server";
import { getAuthContext } from "@/lib/auth/authorization";
import {
  listNotifications,
  markAllNotificationsAsRead,
  createNotification,
} from "@/lib/services/notifications";
import { getExecutiveOversight } from "@/lib/services/oversight";
import { CreateNotificationSchema, NotificationCategory } from "@/lib/validation/notification";

export async function GET(req: NextRequest) {
  try {
    const authContext = await getAuthContext();
    if (!authContext || !authContext.organization) {
      return NextResponse.json(
        { error: "Unauthorized. An active organization workspace is required." },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(req.url);
    const isReadParam = searchParams.get("isRead");
    const isRead = isReadParam !== null ? isReadParam === "true" : undefined;
    const category = (searchParams.get("category") as NotificationCategory) || undefined;
    const page = parseInt(searchParams.get("page") || "1", 10);
    const limit = parseInt(searchParams.get("limit") || "20", 10);

    const [result, oversight] = await Promise.all([
      listNotifications(authContext.organization.id, authContext.userId, {
        isRead,
        category,
        page,
        limit,
      }),
      getExecutiveOversight({
        organizationId: authContext.organization.id,
        userId: authContext.userId,
        role: authContext.role,
        permissions: authContext.permissions,
      }).catch(() => null),
    ]);

    const combinedActionItems = oversight
      ? [
          ...oversight.incompleteBriefsAndSla,
          ...oversight.quotesAwaitingApprovalOrResponse,
          ...oversight.samplesAwaitingAction,
          ...oversight.upcomingAndMissedMilestones,
          ...oversight.staleShipments,
          ...oversight.artworkApprovalsPending,
          ...(oversight.canViewFinanceOversight
            ? oversight.financeOverduePayments
            : []),
        ]
      : [];

    return NextResponse.json({
      data: {
        ...result,
        actionCount: combinedActionItems.length,
        actionItems: combinedActionItems.slice(0, 4).map((item) => ({
          id: item.id,
          title: item.title,
          subtitle: item.nextAction,
          statusBadge: item.statusBadge,
          severity: item.severity,
          href: item.href,
        })),
      },
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to fetch notifications";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function PATCH() {
  try {
    const authContext = await getAuthContext();
    if (!authContext || !authContext.organization) {
      return NextResponse.json(
        { error: "Unauthorized. An active organization workspace is required." },
        { status: 401 }
      );
    }

    await markAllNotificationsAsRead(
      authContext.organization.id,
      authContext.userId
    );

    return NextResponse.json({ data: { success: true } });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to mark all as read";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const authContext = await getAuthContext();
    if (!authContext || !authContext.organization) {
      return NextResponse.json(
        { error: "Unauthorized. An active organization workspace is required." },
        { status: 401 }
      );
    }

    const body = await req.json();
    const parsed = CreateNotificationSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.format() },
        { status: 422 }
      );
    }

    const notification = await createNotification(
      authContext.organization.id,
      parsed.data
    );

    return NextResponse.json({ data: { notification } }, { status: 201 });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to create notification";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
