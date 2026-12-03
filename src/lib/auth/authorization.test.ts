import { describe, it, expect } from "vitest";
import {
  canEditContact,
  canDeleteContact,
  canManageMembers,
  canConfirmPayments,
  canViewInternalCosts,
  canApproveQuotations,
  canPublishKnowledge,
  getDefaultPermissionsForRole,
} from "./authorization";

describe("Centralized Authorization & Option B Contact Permissions", () => {
  const currentUserId = "user-1111-aaaa";
  const colleagueUserId = "user-2222-bbbb";

  describe("canEditContact (Option B Visibility & Ownership)", () => {
    it("allows employee to edit contact assigned to themselves", () => {
      const allowed = canEditContact({
        assignedToUserId: currentUserId,
        callerUserId: currentUserId,
        callerRole: "employee",
      });
      expect(allowed).toBe(true);
    });

    it("DENIES employee from editing contact assigned to a colleague", () => {
      const allowed = canEditContact({
        assignedToUserId: colleagueUserId,
        callerUserId: currentUserId,
        callerRole: "employee",
      });
      expect(allowed).toBe(false);
    });

    it("DENIES employee from editing unassigned contact", () => {
      const allowed = canEditContact({
        assignedToUserId: null,
        callerUserId: currentUserId,
        callerRole: "employee",
      });
      expect(allowed).toBe(false);
    });

    it("allows trade manager to edit any contact in organization", () => {
      const allowedColleague = canEditContact({
        assignedToUserId: colleagueUserId,
        callerUserId: currentUserId,
        callerRole: "manager",
      });
      const allowedUnassigned = canEditContact({
        assignedToUserId: null,
        callerUserId: currentUserId,
        callerRole: "manager",
      });
      expect(allowedColleague).toBe(true);
      expect(allowedUnassigned).toBe(true);
    });

    it("allows organization admin to edit any contact in organization", () => {
      const allowed = canEditContact({
        assignedToUserId: colleagueUserId,
        callerUserId: currentUserId,
        callerRole: "admin",
      });
      expect(allowed).toBe(true);
    });
  });

  describe("canDeleteContact", () => {
    it("denies employees from deleting contacts", () => {
      expect(canDeleteContact("employee")).toBe(false);
    });

    it("permits managers and admins to delete contacts", () => {
      expect(canDeleteContact("manager")).toBe(true);
      expect(canDeleteContact("admin")).toBe(true);
    });
  });

  describe("canManageMembers", () => {
    it("denies employees, managers, and finance from managing members", () => {
      expect(canManageMembers("employee")).toBe(false);
      expect(canManageMembers("manager")).toBe(false);
      expect(canManageMembers("finance")).toBe(false);
    });

    it("permits only administrators to manage members", () => {
      expect(canManageMembers("admin")).toBe(true);
    });
  });

  describe("Milestone M0 Finance Role & Granular Permissions", () => {
    it("restricts payment confirmation strictly to finance, admin, or explicit admin grant", () => {
      expect(canConfirmPayments("employee")).toBe(false);
      expect(canConfirmPayments("manager")).toBe(false);
      expect(canConfirmPayments("finance")).toBe(true);
      expect(canConfirmPayments("admin")).toBe(true);

      const empWithPaymentOverride = {
        ...getDefaultPermissionsForRole("employee"),
        canConfirmPayments: true,
      };
      expect(canConfirmPayments("employee", empWithPaymentOverride)).toBe(true);
    });

    it("restricts internal cost visibility from sales employees unless explicitly granted", () => {
      expect(canViewInternalCosts("employee")).toBe(false);
      expect(canViewInternalCosts("manager")).toBe(false);
      expect(canViewInternalCosts("finance")).toBe(true);
      expect(canViewInternalCosts("admin")).toBe(true);
    });

    it("restricts quotation and knowledge publishing approvals", () => {
      expect(canApproveQuotations("employee")).toBe(false);
      expect(canApproveQuotations("finance")).toBe(false);
      expect(canApproveQuotations("manager")).toBe(true);
      expect(canApproveQuotations("admin")).toBe(true);

      expect(canPublishKnowledge("employee")).toBe(false);
      expect(canPublishKnowledge("finance")).toBe(false);
      expect(canPublishKnowledge("manager")).toBe(true);
      expect(canPublishKnowledge("admin")).toBe(true);
    });

    it("enforces Option B assigned-only contact edits for finance role as well", () => {
      expect(
        canEditContact({
          assignedToUserId: colleagueUserId,
          callerUserId: currentUserId,
          callerRole: "finance",
        })
      ).toBe(false);
      expect(
        canEditContact({
          assignedToUserId: currentUserId,
          callerUserId: currentUserId,
          callerRole: "finance",
        })
      ).toBe(true);
    });
  });
});
