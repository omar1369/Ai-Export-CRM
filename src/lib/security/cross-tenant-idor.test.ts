import { describe, it, expect, vi, beforeEach } from "vitest";
import { getContactById, updateContact } from "@/lib/services/contacts";
import { getDealById, changeDealStage } from "@/lib/services/deals";
import { getTaskById } from "@/lib/services/tasks";
import { getCompanyById } from "@/lib/services/companies";
import { getEmailDraftById } from "@/lib/services/email-drafts";
import { verifyDestinationRecordAccess } from "@/lib/services/notifications";
import { createClient } from "@/lib/supabase/server";

vi.mock("@/lib/supabase/server", () => ({
  createClient: vi.fn(),
}));

describe("Phase 10 Security: Cross-Tenant Isolation & IDOR Protection", () => {
  const org1 = "org-alpha-1111-1111-1111-111111111111";
  const user1 = "user-alice-1111-1111-1111-111111111111";

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("prevents reading a contact belonging to Org 2 when authenticated in Org 1", async () => {
    const mockSupabase = {
      from: vi.fn().mockReturnValue({
        select: vi.fn().mockReturnValue({
          eq: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              is: vi.fn().mockReturnValue({
                maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }),
              }),
            }),
          }),
        }),
      }),
    };
    (createClient as unknown as ReturnType<typeof vi.fn>).mockResolvedValue(mockSupabase);

    const contact = await getContactById(org1, "contact-in-org-2");
    expect(contact).toBeNull();
  });

  it("prevents updating a contact belonging to Org 2 from Org 1 context", async () => {
    const mockSingle = vi.fn().mockResolvedValue({ data: null, error: { message: "Not found" } });
    const mockSupabase = {
      from: vi.fn().mockReturnValue({
        select: vi.fn().mockReturnValue({
          eq: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              is: vi.fn().mockReturnValue({
                maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }),
                single: mockSingle,
              }),
              single: mockSingle,
            }),
          }),
        }),
      }),
    };
    (createClient as unknown as ReturnType<typeof vi.fn>).mockResolvedValue(mockSupabase);

    await expect(
      updateContact(org1, user1, "admin", "contact-in-org-2", { fullName: "Hacked" })
    ).rejects.toThrow(/Contact not found or inaccessible/i);
  });

  it("prevents reading a deal belonging to Org 2 when authenticated in Org 1", async () => {
    const mockSupabase = {
      from: vi.fn().mockReturnValue({
        select: vi.fn().mockReturnValue({
          eq: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              single: vi.fn().mockResolvedValue({ data: null, error: { message: "Row not found" } }),
            }),
          }),
        }),
      }),
    };
    (createClient as unknown as ReturnType<typeof vi.fn>).mockResolvedValue(mockSupabase);

    await expect(getDealById(org1, "deal-in-org-2")).rejects.toThrow(/Deal not found/i);
  });

  it("prevents modifying deal stage for a deal in Org 2 from Org 1 context", async () => {
    const mockSupabase = {
      from: vi.fn().mockReturnValue({
        select: vi.fn().mockReturnValue({
          eq: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              single: vi.fn().mockResolvedValue({ data: null, error: { message: "Row not found" } }),
            }),
          }),
        }),
      }),
    };
    (createClient as unknown as ReturnType<typeof vi.fn>).mockResolvedValue(mockSupabase);

    await expect(
      changeDealStage(org1, user1, "admin", "deal-in-org-2", {
        new_stage: "qualified",
      })
    ).rejects.toThrow(/Deal not found/i);
  });

  it("prevents reading a task belonging to Org 2 when authenticated in Org 1", async () => {
    const mockSupabase = {
      from: vi.fn().mockReturnValue({
        select: vi.fn().mockReturnValue({
          eq: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              single: vi.fn().mockResolvedValue({ data: null, error: { message: "Row not found" } }),
            }),
          }),
        }),
      }),
    };
    (createClient as unknown as ReturnType<typeof vi.fn>).mockResolvedValue(mockSupabase);

    await expect(getTaskById(org1, "task-in-org-2")).rejects.toThrow(/Task not found/i);
  });

  it("prevents reading an email draft belonging to Org 2 from Org 1 context", async () => {
    const mockSupabase = {
      from: vi.fn().mockReturnValue({
        select: vi.fn().mockReturnValue({
          eq: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              single: vi.fn().mockResolvedValue({ data: null, error: { message: "Row not found" } }),
            }),
          }),
        }),
      }),
    };
    (createClient as unknown as ReturnType<typeof vi.fn>).mockResolvedValue(mockSupabase);

    await expect(getEmailDraftById(org1, "draft-in-org-2")).rejects.toThrow(/Email draft not found/i);
  });

  it("prevents verifying notification destination access for records in another organization", async () => {
    const mockSupabase = {
      from: vi.fn().mockReturnValue({
        select: vi.fn().mockReturnValue({
          eq: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }),
              is: vi.fn().mockReturnValue({
                maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }),
              }),
            }),
          }),
        }),
      }),
    };
    (createClient as unknown as ReturnType<typeof vi.fn>).mockResolvedValue(mockSupabase);

    const result = await verifyDestinationRecordAccess(
      org1,
      user1,
      "employee",
      "/app/contacts/contact-in-org-2"
    );
    expect(result.accessible).toBe(false);
    expect(result.reason).toContain("does not exist or access is restricted");
  });

  it("prevents reading external companies belonging to Org 2 from Org 1 context", async () => {
    const mockSupabase = {
      from: vi.fn().mockReturnValue({
        select: vi.fn().mockReturnValue({
          eq: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              is: vi.fn().mockReturnValue({
                maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }),
              }),
            }),
          }),
        }),
      }),
    };
    (createClient as unknown as ReturnType<typeof vi.fn>).mockResolvedValue(mockSupabase);

    const comp = await getCompanyById(org1, "company-in-org-2");
    expect(comp).toBeNull();
  });
});
