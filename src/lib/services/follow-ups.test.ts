import { describe, it, expect } from "vitest";
import { evaluatePostMeetingSla } from "./follow-ups";

describe("Configurable Post-Meeting Follow-Up SLA Engine (M2)", () => {
  it("flags leads past configured 24h SLA as breached", () => {
    const capturedAt = "2026-12-01T10:00:00.000Z";
    const now = new Date("2026-12-02T14:00:00.000Z"); // 28 hours later
    const res = evaluatePostMeetingSla(capturedAt, 24, now);

    expect(res.isBreached).toBe(true);
    expect(res.hoursElapsed).toBe(28);
    expect(res.slaDeadlineAt).toBe("2026-12-02T10:00:00.000Z");
  });

  it("keeps leads within configured 48h SLA non-breached", () => {
    const capturedAt = "2026-12-01T10:00:00.000Z";
    const now = new Date("2026-12-02T14:00:00.000Z"); // 28 hours later
    const res = evaluatePostMeetingSla(capturedAt, 48, now);

    expect(res.isBreached).toBe(false);
    expect(res.hoursElapsed).toBe(28);
    expect(res.slaDeadlineAt).toBe("2026-12-03T10:00:00.000Z");
  });
});
