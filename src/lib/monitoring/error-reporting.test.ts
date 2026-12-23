import { describe, it, expect } from "vitest";
import { parseSentryDsn } from "./error-reporting";

describe("parseSentryDsn", () => {
  it("parses a valid HTTPS Sentry DSN cleanly", () => {
    const res = parseSentryDsn("https://abc123@o12345.ingest.us.sentry.io/987654");
    expect(res).toEqual({
      publicKey: "abc123",
      endpointUrl:
        "https://o12345.ingest.us.sentry.io/api/987654/store/?sentry_version=7&sentry_key=abc123",
    });
  });

  it("rejects empty, non-HTTPS, missing key, or invalid project ID DSNs", () => {
    expect(parseSentryDsn(undefined)).toBeNull();
    expect(parseSentryDsn("")).toBeNull();
    expect(parseSentryDsn("http://abc123@ingest.sentry.io/123")).toBeNull();
    expect(parseSentryDsn("https://ingest.sentry.io/123")).toBeNull();
    expect(parseSentryDsn("https://abc123@ingest.sentry.io/not-a-number")).toBeNull();
  });
});
