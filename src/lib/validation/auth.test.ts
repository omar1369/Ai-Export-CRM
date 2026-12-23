import { describe, it, expect } from "vitest";
import {
  loginSchema,
  registerSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  inviteMemberSchema,
  switchOrgSchema,
} from "./auth";

describe("Auth Validation Schemas", () => {
  describe("loginSchema", () => {
    it("validates valid login credentials", () => {
      const res = loginSchema.safeParse({
        email: "rep@exportco.com",
        password: "SecurePassword123",
      });
      expect(res.success).toBe(true);
    });

    it("fails with invalid email format", () => {
      const res = loginSchema.safeParse({
        email: "not-an-email",
        password: "SecurePassword123",
      });
      expect(res.success).toBe(false);
      if (!res.success) {
        expect(res.error.issues[0].message).toContain("valid work email");
      }
    });

    it("accepts any non-empty password on sign-in without enforcing 8-char signup rule", () => {
      const res = loginSchema.safeParse({
        email: "rep@exportco.com",
        password: "short",
      });
      expect(res.success).toBe(true);
    });

    it("fails when password is empty on sign-in", () => {
      const res = loginSchema.safeParse({
        email: "rep@exportco.com",
        password: "",
      });
      expect(res.success).toBe(false);
      if (!res.success) {
        expect(res.error.issues[0].message).toContain("Password is required");
      }
    });
  });

  describe("registerSchema", () => {
    const validRegister = {
      organization_name: "Nile Valley Agri Exports",
      full_name: "Tariq Mansour",
      email: "tariq@nilevalley.com",
      password: "StrongPassword1",
    };

    it("validates complete registration payload", () => {
      const res = registerSchema.safeParse(validRegister);
      expect(res.success).toBe(true);
      if (res.success) {
        expect(res.data.email).toBe("tariq@nilevalley.com");
      }
    });

    it("fails when organization name is too short", () => {
      const res = registerSchema.safeParse({
        ...validRegister,
        organization_name: "A",
      });
      expect(res.success).toBe(false);
    });

    it("fails when password lacks uppercase or number", () => {
      const res = registerSchema.safeParse({
        ...validRegister,
        password: "alllowercasepassword",
      });
      expect(res.success).toBe(false);
    });
  });

  describe("forgotPasswordSchema", () => {
    it("accepts valid email and normalizes it", () => {
      const res = forgotPasswordSchema.safeParse({
        email: "REP@ExportCo.com ",
      });
      expect(res.success).toBe(true);
      if (res.success) {
        expect(res.data.email).toBe("rep@exportco.com");
      }
    });
  });

  describe("resetPasswordSchema", () => {
    it("validates matching complex passwords", () => {
      const res = resetPasswordSchema.safeParse({
        password: "NewPassword123",
        confirm_password: "NewPassword123",
      });
      expect(res.success).toBe(true);
    });

    it("fails when passwords do not match", () => {
      const res = resetPasswordSchema.safeParse({
        password: "NewPassword123",
        confirm_password: "DifferentPassword123",
      });
      expect(res.success).toBe(false);
      if (!res.success) {
        expect(res.error.issues[0].message).toContain("Passwords do not match");
      }
    });
  });

  describe("inviteMemberSchema", () => {
    it("accepts valid roles: admin, manager, employee", () => {
      for (const role of ["admin", "manager", "employee"] as const) {
        const res = inviteMemberSchema.safeParse({
          email: "colleague@exportco.com",
          role,
        });
        expect(res.success).toBe(true);
      }
    });

    it("rejects unauthorized role strings", () => {
      const res = inviteMemberSchema.safeParse({
        email: "colleague@exportco.com",
        role: "super_admin",
      });
      expect(res.success).toBe(false);
    });
  });

  describe("switchOrgSchema", () => {
    it("validates valid UUID format", () => {
      const res = switchOrgSchema.safeParse({
        organization_id: "a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11",
      });
      expect(res.success).toBe(true);
    });

    it("rejects malformed organization UUID", () => {
      const res = switchOrgSchema.safeParse({
        organization_id: "not-a-uuid",
      });
      expect(res.success).toBe(false);
    });
  });
});
