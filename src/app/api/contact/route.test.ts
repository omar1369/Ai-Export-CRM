import { describe, it, expect } from "vitest";
import { POST } from "./route";
import { NextRequest } from "next/server";

describe("POST /api/contact", () => {
  const validPayload = {
    full_name: "Karim Zaki",
    email: "karim@mediterraneanfoods.com",
    company_name: "Mediterranean Foods Corp",
    country: "Morocco",
    team_size: "1-3",
    interested_plan: "starter",
    message: "Interested in evaluating the card scanner and follow-up draft system.",
    honeypot: "",
  };

  it("returns 200 with inquiry ID for valid submission", async () => {
    const req = new NextRequest("http://localhost:3000/api/contact", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-forwarded-for": "192.168.1.1",
      },
      body: JSON.stringify(validPayload),
    });

    const res = await POST(req);
    expect(res.status).toBe(200);

    const data = await res.json();
    expect(data.data.success).toBe(true);
    expect(data.data.inquiry_id).toMatch(/^inq_\d+_[a-z0-9]+$/);
    expect(data.data.message).toContain("solutions architect will be in touch");
  });

  it("silently accepts spam bot submissions when honeypot is populated", async () => {
    const req = new NextRequest("http://localhost:3000/api/contact", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-forwarded-for": "192.168.1.2",
      },
      body: JSON.stringify({
        ...validPayload,
        honeypot: "http://buy-cheaper-leads.com",
      }),
    });

    const res = await POST(req);
    expect(res.status).toBe(200);

    const data = await res.json();
    expect(data.data.success).toBe(true);
    // Honeypot returns standard success without downstream dispatch
    expect(data.data.inquiry_id).toBeDefined();
  });

  it("returns 400 validation error for invalid payload", async () => {
    const req = new NextRequest("http://localhost:3000/api/contact", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-forwarded-for": "192.168.1.3",
      },
      body: JSON.stringify({
        ...validPayload,
        email: "bad-email",
        full_name: "",
      }),
    });

    const res = await POST(req);
    expect(res.status).toBe(400);

    const data = await res.json();
    expect(data.error.code).toBe("VALIDATION_ERROR");
    expect(data.error.details.length).toBeGreaterThanOrEqual(2);
  });

  it("enforces IP rate limiting after 5 requests", async () => {
    const ip = "10.0.0.99";

    // 5 allowed requests
    for (let i = 0; i < 5; i++) {
      const req = new NextRequest("http://localhost:3000/api/contact", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-forwarded-for": ip,
        },
        body: JSON.stringify(validPayload),
      });
      const res = await POST(req);
      expect(res.status).toBe(200);
    }

    // 6th request from same IP within window must be 429
    const limitedReq = new NextRequest("http://localhost:3000/api/contact", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-forwarded-for": ip,
      },
      body: JSON.stringify(validPayload),
    });
    const limitedRes = await POST(limitedReq);
    expect(limitedRes.status).toBe(429);

    const data = await limitedRes.json();
    expect(data.error.code).toBe("RATE_LIMIT_EXCEEDED");
    expect(limitedRes.headers.get("Retry-After")).toBe("600");
  });
});
