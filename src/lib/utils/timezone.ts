/**
 * Timezone and Date Utilities for AI Export CRM Tasks & Follow-ups
 * Handles international export sales date/time calculations, calendar day grouping,
 * and edge cases (UTC, Dubai UTC+4, Tokyo UTC+9, New York UTC-5, midnight boundaries, leap years).
 */

export type TaskUrgency = "overdue" | "due_today" | "upcoming" | "no_due_date";

/**
 * Normalizes a target timezone string. Falls back to "UTC" if invalid or omitted.
 */
export function getSafeTimeZone(timeZone?: string): string {
  if (!timeZone || typeof timeZone !== "string") {
    return "UTC";
  }
  try {
    Intl.DateTimeFormat(undefined, { timeZone });
    return timeZone;
  } catch {
    return "UTC";
  }
}

/**
 * Extracts the calendar day representation [YYYY, MM, DD] for an instant in a given timezone.
 */
export function getCalendarParts(date: Date, timeZone: string): { year: number; month: number; day: number } {
  const safeTz = getSafeTimeZone(timeZone);
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: safeTz,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  
  // Format returns "YYYY-MM-DD" in en-CA
  const parts = formatter.format(date).split("-");
  return {
    year: parseInt(parts[0], 10),
    month: parseInt(parts[1], 10),
    day: parseInt(parts[2], 10),
  };
}

/**
 * Returns a sortable "YYYY-MM-DD" string for a date in a specified timezone.
 */
export function getCalendarDateString(date: Date, timeZone: string): string {
  const { year, month, day } = getCalendarParts(date, timeZone);
  const m = String(month).padStart(2, "0");
  const d = String(day).padStart(2, "0");
  return `${year}-${m}-${d}`;
}

/**
 * Evaluates whether a task is overdue, due today, or upcoming based on the organization or user's timezone.
 *
 * @param dueAt - ISO datetime string, Date object, or date-only string (YYYY-MM-DD)
 * @param timeZone - Target IANA timezone identifier (e.g. "Asia/Dubai", "Europe/London", "America/New_York")
 * @param referenceDate - Current moment (defaults to new Date())
 */
export function getTaskUrgency(
  dueAt: string | Date | null | undefined,
  timeZone: string = "UTC",
  referenceDate: Date = new Date()
): TaskUrgency {
  if (!dueAt) {
    return "no_due_date";
  }

  const safeTz = getSafeTimeZone(timeZone);

  let dueDate: Date;
  if (typeof dueAt === "string") {
    // If date-only string like "2026-11-29"
    if (/^\d{4}-\d{2}-\d{2}$/.test(dueAt.trim())) {
      const [y, m, d] = dueAt.trim().split("-").map(Number);
      // Construct UTC date for that calendar day
      dueDate = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
    } else {
      dueDate = new Date(dueAt);
    }
  } else {
    dueDate = dueAt;
  }

  if (isNaN(dueDate.getTime())) {
    return "no_due_date";
  }

  const todayStr = getCalendarDateString(referenceDate, safeTz);
  const dueStr = getCalendarDateString(dueDate, safeTz);

  if (dueStr < todayStr) {
    return "overdue";
  } else if (dueStr === todayStr) {
    // If due today, check if it had an explicit past time today and is already past
    return "due_today";
  } else {
    return "upcoming";
  }
}

/**
 * Checks whether an uncompleted task is strictly past due (overdue).
 */
export function isTaskOverdue(
  dueAt: string | Date | null | undefined,
  status: string,
  timeZone: string = "UTC",
  referenceDate: Date = new Date()
): boolean {
  if (status === "completed" || status === "cancelled") {
    return false;
  }
  return getTaskUrgency(dueAt, timeZone, referenceDate) === "overdue";
}

/**
 * Formats a task due date into human-friendly relative or calendar text within the target timezone.
 */
export function formatTaskDueDate(
  dueAt: string | Date | null | undefined,
  timeZone: string = "UTC",
  referenceDate: Date = new Date()
): string {
  if (!dueAt) {
    return "No due date";
  }

  const safeTz = getSafeTimeZone(timeZone);
  let dueDate: Date;
  if (typeof dueAt === "string") {
    if (/^\d{4}-\d{2}-\d{2}$/.test(dueAt.trim())) {
      const [y, m, d] = dueAt.trim().split("-").map(Number);
      dueDate = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
    } else {
      dueDate = new Date(dueAt);
    }
  } else {
    dueDate = dueAt;
  }

  if (isNaN(dueDate.getTime())) {
    return "Invalid date";
  }

  // Compute day difference
  const refCalendar = getCalendarParts(referenceDate, safeTz);
  const dueCalendar = getCalendarParts(dueDate, safeTz);

  const refUtc = Date.UTC(refCalendar.year, refCalendar.month - 1, refCalendar.day);
  const dueUtc = Date.UTC(dueCalendar.year, dueCalendar.month - 1, dueCalendar.day);
  const diffDays = Math.round((dueUtc - refUtc) / (1000 * 60 * 60 * 24));

  if (diffDays === 0) {
    return "Today";
  } else if (diffDays === 1) {
    return "Tomorrow";
  } else if (diffDays === -1) {
    return "Yesterday";
  } else if (diffDays < -1) {
    return `${Math.abs(diffDays)} days overdue`;
  } else {
    // Format Month Day, Year
    return new Intl.DateTimeFormat("en-US", {
      timeZone: safeTz,
      month: "short",
      day: "numeric",
      year: refCalendar.year === dueCalendar.year ? undefined : "numeric",
    }).format(dueDate);
  }
}

/**
 * Returns approximate UTC ISO bounds for the current calendar day in a given IANA timezone.
 */
export function getTimezoneDayBounds(
  timeZone: string = "UTC",
  referenceDate: Date = new Date()
): { startIso: string; endIso: string } {
  const safeTz = getSafeTimeZone(timeZone);
  const { year, month, day } = getCalendarParts(referenceDate, safeTz);

  // Compute exact UTC offset for target timezone at noon on target day to avoid DST ambiguity
  const noonUtc = new Date(Date.UTC(year, month - 1, day, 12, 0, 0));
  const tzNoonStr = noonUtc.toLocaleString("en-US", { timeZone: safeTz });
  const utcNoonStr = noonUtc.toLocaleString("en-US", { timeZone: "UTC" });
  const offsetMs = new Date(tzNoonStr).getTime() - new Date(utcNoonStr).getTime();

  const startUtcMs = Date.UTC(year, month - 1, day, 0, 0, 0, 0) - offsetMs;
  const endUtcMs = Date.UTC(year, month - 1, day, 23, 59, 59, 999) - offsetMs;

  return {
    startIso: new Date(startUtcMs).toISOString(),
    endIso: new Date(endUtcMs).toISOString(),
  };
}

/**
 * Computes an exact UTC ISO deadline from a reference timestamp plus configurable SLA hours
 * (e.g., 24h post-meeting follow-up rule).
 */
export function computeSlaDeadlineIso(
  followupHours: number = 24,
  referenceDate: Date = new Date()
): string {
  const safeHours = Math.min(720, Math.max(1, Math.round(followupHours) || 24));
  return new Date(referenceDate.getTime() + safeHours * 60 * 60 * 1000).toISOString();
}

export function formatSlaWindowLabel(followupHours: number = 24): string {
  const safeHours = Math.min(720, Math.max(1, Math.round(followupHours) || 24));
  if (safeHours < 24) return `${safeHours} hours`;
  const days = safeHours / 24;
  if (Number.isInteger(days)) {
    return `${safeHours}h (${days} ${days === 1 ? "day" : "days"})`;
  }
  return `${safeHours}h`;
}
