import { describe, it, expect } from "vitest";
import {
  canEditContact,
  canDeleteContact,
  canManageMembers,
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
    it("denies employees and managers from managing members", () => {
      expect(canManageMembers("employee")).toBe(false);
      expect(canManageMembers("manager")).toBe(false);
    });

    it("permits only administrators to manage members", () => {
      expect(canManageMembers("admin")).toBe(true);
    });
  });
});
