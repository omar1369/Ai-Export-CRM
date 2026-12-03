import { describe, it, expect, vi, beforeEach } from "vitest";
import { getExecutiveOversight } from "./oversight";

vi.mock("@/lib/services/settings", () => ({
  getOrganizationSettings: vi.fn(async () => ({
    defaultFollowupHours: 24,
  })),
}));

vi.mock("@/lib/services/follow-ups", () => ({
  getFollowUpOperationalAlerts: vi.fn(async () => ({
    slaAlerts: [
      {
        contactId: "c-1",
        contactName: "Nadia Buyer",
        companyName: "EuroFoods",
        capturedAt: "2026-12-01T10:00:00Z",
        slaDeadlineAt: "2026-12-02T10:00:00Z",
        isBreached: true,
        hoursElapsed: 36,
      },
    ],
    incompleteBriefs: [
      {
        dealId: "d-1",
        dealName: "Retail Tender",
        stageLabel: "Qualified",
        ownerName: "Rep One",
        issueType: "missing_products",
        missingInfo: ["Pack size missing"],
      },
    ],
    activeSamples: [
      {
        id: "smp-1",
        referenceCode: "SMP-202612-AAA",
        recipientName: "Nadia Buyer",
        dealName: "Retail Tender",
        ownerName: "Rep One",
        status: "feedback_pending",
        statusLabel: "Feedback Pending",
      },
    ],
  })),
}));

vi.mock("@/lib/services/quotations", () => ({
  listQuotations: vi.fn(async () => [
    {
      id: "q-1",
      quoteNumber: "Q-202612-001",
      currentVersion: 1,
      status: "pending_approval",
      statusLabel: "Pending Approval",
      dealName: "Retail Tender",
      companyName: "EuroFoods",
      currencyCode: "USD",
      incoterm: "CIF",
      ownerUserId: "emp-1",
      ownerName: "Rep One",
    },
  ]),
}));

vi.mock("@/lib/services/artworks", () => ({
  listArtworks: vi.fn(async () => [
    {
      id: "art-1",
      productName: "500g Export Carton",
      currentVersion: 2,
      skuCode: "SKU-500",
      dealName: "Retail Tender",
      status: "internal_review",
      statusLabel: "Internal Review",
      ownerUserId: "emp-1",
      ownerName: "Rep One",
    },
  ]),
}));

vi.mock("@/lib/services/shipments", () => ({
  listShipments: vi.fn(async () => [
    {
      id: "shp-1",
      orderId: "ord-1",
      orderNumber: "ORD-202612-001",
      shipmentNumber: "SHP-202612-001",
      shipmentStatus: "in_transit",
      originPort: "Alexandria",
      destinationPort: "Rotterdam",
      responsibleParty: "Logistics",
      nextAction: "Confirm BL release",
      isStaleUpdate: true,
      ownerUserId: "emp-1",
      updatedAt: "2026-11-20T00:00:00Z",
      milestones: [
        {
          id: "ms-1",
          label: "Arrived at destination",
          status: "delayed",
          originalPlannedDate: "2026-12-01",
          latestEstimatedDate: "2026-12-02",
          delayReason: "Port congestion",
          responsibleParty: "Carrier",
          nextAction: "Check ETA",
        },
      ],
    },
  ]),
}));

vi.mock("@/lib/services/payments", () => ({
  listPaymentLedger: vi.fn(async () => ({
    currencySummaries: [],
    instalments: [
      {
        id: "inst-1",
        orderNumber: "ORD-202612-001",
        instalmentLabel: "30% Deposit",
        currencyCode: "USD",
        outstandingAmount: 3000,
        companyName: "EuroFoods",
        financeConfirmedByName: null,
        status: "customer_reported",
        isOverdue: true,
        overdueDays: 4,
      },
    ],
  })),
}));

describe("M6 Executive Oversight 7 Actionable Views & RBAC Gate", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("populates views 1-6 and strictly blocks View 7 overdue payments for non-Finance employee", async () => {
    const empOversight = await getExecutiveOversight({
      organizationId: "org-1",
      userId: "emp-1",
      role: "employee",
      permissions: {
        canConfirmPayments: false,
        canViewInternalCosts: false,
        canApproveQuotations: false,
        maxDiscountPct: 0,
      },
      now: new Date("2026-12-03T12:00:00Z"),
    });

    expect(empOversight.incompleteBriefsAndSla).toHaveLength(2);
    expect(empOversight.samplesAwaitingAction).toHaveLength(1);
    expect(empOversight.quotesAwaitingApprovalOrResponse).toHaveLength(1);
    expect(empOversight.artworkApprovalsPending).toHaveLength(1);
    expect(empOversight.upcomingAndMissedMilestones).toHaveLength(1);
    expect(empOversight.staleShipments).toHaveLength(1);
    expect(empOversight.canViewFinanceOversight).toBe(false);
    expect(empOversight.financeOverduePayments).toHaveLength(0);
  });

  it("exposes all 7 views including currency-isolated overdue payments to Finance / Admin", async () => {
    const finOversight = await getExecutiveOversight({
      organizationId: "org-1",
      userId: "fin-1",
      role: "finance",
      permissions: {
        canConfirmPayments: true,
        canViewInternalCosts: true,
        canApproveQuotations: false,
        maxDiscountPct: 0,
      },
      now: new Date("2026-12-03T12:00:00Z"),
    });

    expect(finOversight.canViewFinanceOversight).toBe(true);
    expect(finOversight.financeOverduePayments).toHaveLength(1);
    expect(finOversight.financeOverduePayments[0].subtitle).toContain("USD 3,000");
    expect(finOversight.financeOverduePayments[0].statusBadge).toContain("Overdue (4d)");
  });
});
