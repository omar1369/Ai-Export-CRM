import { describe, it, expect } from "vitest";
import {
  getSafeTimeZone,
  getCalendarParts,
  getCalendarDateString,
  getTaskUrgency,
  isTaskOverdue,
  formatTaskDueDate,
} from "./timezone";

describe("Timezone Utilities & Calendar Edge Cases", () => {
  // Fixed reference date: 2026-11-29 14:00:00 UTC (Sunday afternoon)
  const refDate = new Date("2026-11-29T14:00:00Z");

  describe("getSafeTimeZone", () => {
    it("returns valid IANA timezones", () => {
      expect(getSafeTimeZone("Asia/Dubai")).toBe("Asia/Dubai");
      expect(getSafeTimeZone("America/New_York")).toBe("America/New_York");
      expect(getSafeTimeZone("Europe/London")).toBe("Europe/London");
    });

    it("falls back to UTC for invalid or empty timezones", () => {
      expect(getSafeTimeZone("")).toBe("UTC");
      expect(getSafeTimeZone("Invalid/Timezone")).toBe("UTC");
      expect(getSafeTimeZone(undefined)).toBe("UTC");
    });
  });

  describe("getCalendarParts & getCalendarDateString", () => {
    it("handles midnight boundary shift across UTC and Tokyo (+9h)", () => {
      // 2026-11-29 16:00:00 UTC is 2026-11-30 01:00:00 in Tokyo
      const d = new Date("2026-11-29T16:00:00Z");
      expect(getCalendarDateString(d, "UTC")).toBe("2026-11-29");
      expect(getCalendarDateString(d, "Asia/Tokyo")).toBe("2026-11-30");
    });

    it("handles negative offset shift across UTC and New York (-5h)", () => {
      // 2026-11-29 03:00:00 UTC is 2026-11-28 22:00:00 in New York
      const d = new Date("2026-11-29T03:00:00Z");
      expect(getCalendarDateString(d, "UTC")).toBe("2026-11-29");
      expect(getCalendarDateString(d, "America/New_York")).toBe("2026-11-28");
    });

    it("correctly extracts year, month, day numbers", () => {
      const parts = getCalendarParts(new Date("2026-02-28T12:00:00Z"), "UTC");
      expect(parts.year).toBe(2026);
      expect(parts.month).toBe(2);
      expect(parts.day).toBe(28);
    });
  });

  describe("getTaskUrgency", () => {
    it("returns 'no_due_date' for null, undefined, or invalid dates", () => {
      expect(getTaskUrgency(null, "UTC", refDate)).toBe("no_due_date");
      expect(getTaskUrgency(undefined, "UTC", refDate)).toBe("no_due_date");
      expect(getTaskUrgency("invalid-date-string", "UTC", refDate)).toBe("no_due_date");
    });

    it("identifies tasks due today in UTC", () => {
      expect(getTaskUrgency("2026-11-29T18:00:00Z", "UTC", refDate)).toBe("due_today");
      expect(getTaskUrgency("2026-11-29", "UTC", refDate)).toBe("due_today");
    });

    it("identifies overdue tasks in UTC", () => {
      expect(getTaskUrgency("2026-11-28T23:59:59Z", "UTC", refDate)).toBe("overdue");
      expect(getTaskUrgency("2026-11-27", "UTC", refDate)).toBe("overdue");
    });

    it("identifies upcoming tasks in UTC", () => {
      expect(getTaskUrgency("2026-11-30T09:00:00Z", "UTC", refDate)).toBe("upcoming");
      expect(getTaskUrgency("2026-12-05", "UTC", refDate)).toBe("upcoming");
    });

    it("handles Dubai (UTC+4) edge case across midnight", () => {
      // In UTC, refDate is 2026-11-29T14:00:00Z.
      // In Dubai (UTC+4), it is 2026-11-29 18:00:00.
      // A task with 2026-11-29 in Dubai is due today.
      expect(getTaskUrgency("2026-11-29", "Asia/Dubai", refDate)).toBe("due_today");

      // A task due on 2026-11-29T21:00:00Z:
      // In UTC, this is Nov 29 (due today).
      // But in Dubai (UTC+4), it is Nov 30 01:00:00 (upcoming tomorrow!).
      expect(getTaskUrgency("2026-11-29T21:00:00Z", "UTC", refDate)).toBe("due_today");
      expect(getTaskUrgency("2026-11-29T21:00:00Z", "Asia/Dubai", refDate)).toBe("upcoming");
    });

    it("handles leap day edge case (2028-02-29)", () => {
      const leapRef = new Date("2028-02-29T10:00:00Z");
      expect(getTaskUrgency("2028-02-29", "UTC", leapRef)).toBe("due_today");
      expect(getTaskUrgency("2028-02-28", "UTC", leapRef)).toBe("overdue");
      expect(getTaskUrgency("2028-03-01", "UTC", leapRef)).toBe("upcoming");
    });
  });

  describe("isTaskOverdue", () => {
    it("returns false for completed and cancelled tasks regardless of date", () => {
      expect(isTaskOverdue("2020-01-01", "completed", "UTC", refDate)).toBe(false);
      expect(isTaskOverdue("2020-01-01", "cancelled", "UTC", refDate)).toBe(false);
    });

    it("returns true for uncompleted tasks with past due dates", () => {
      expect(isTaskOverdue("2026-11-28", "pending", "UTC", refDate)).toBe(true);
      expect(isTaskOverdue("2026-11-25", "in_progress", "UTC", refDate)).toBe(true);
    });

    it("returns false for tasks due today or future", () => {
      expect(isTaskOverdue("2026-11-29", "pending", "UTC", refDate)).toBe(false);
      expect(isTaskOverdue("2026-11-30", "pending", "UTC", refDate)).toBe(false);
    });
  });

  describe("formatTaskDueDate", () => {
    it("formats Today, Tomorrow, Yesterday relative strings", () => {
      expect(formatTaskDueDate("2026-11-29", "UTC", refDate)).toBe("Today");
      expect(formatTaskDueDate("2026-11-30", "UTC", refDate)).toBe("Tomorrow");
      expect(formatTaskDueDate("2026-11-28", "UTC", refDate)).toBe("Yesterday");
    });

    it("formats overdue counts for dates further back", () => {
      expect(formatTaskDueDate("2026-11-26", "UTC", refDate)).toBe("3 days overdue");
    });

    it("formats future dates with month and day", () => {
      const formatted = formatTaskDueDate("2026-12-15", "UTC", refDate);
      expect(formatted).toContain("Dec");
      expect(formatted).toContain("15");
    });

    it("handles null and invalid input", () => {
      expect(formatTaskDueDate(null)).toBe("No due date");
      expect(formatTaskDueDate("invalid")).toBe("Invalid date");
    });
  });
});
