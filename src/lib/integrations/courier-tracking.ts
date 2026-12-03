import { CourierProvider } from "@/lib/validation/samples";

export interface CourierTrackingMetadata {
  provider: CourierProvider;
  trackingNumber: string | null;
  trackingUrl: string | null;
  source: "carrier_link" | "manual";
}

function sanitizeTrackingRef(raw?: string | null): string | null {
  if (!raw || !raw.trim()) return null;
  const cleaned = raw.trim().replace(/[^A-Za-z0-9-_]/g, "");
  return cleaned.length > 0 ? cleaned : null;
}

/**
 * Standardized Courier Tracking URL builder for DHL, FedEx, Aramex, and UPS.
 * Never fabricates live carrier telemetry; links safely to official carrier portals.
 */
export function buildCarrierTrackingUrl(
  provider: CourierProvider,
  trackingNumber?: string | null
): string | null {
  const ref = sanitizeTrackingRef(trackingNumber);
  if (!ref) return null;

  switch (provider) {
    case "dhl":
      return `https://www.dhl.com/en/express/tracking.html?AWB=${encodeURIComponent(ref)}`;
    case "fedex":
      return `https://www.fedex.com/fedextrack/?trknbr=${encodeURIComponent(ref)}`;
    case "aramex":
      return `https://www.aramex.com/track/results?ShipmentNumber=${encodeURIComponent(ref)}`;
    case "ups":
      return `https://www.ups.com/track?tracknum=${encodeURIComponent(ref)}`;
    default:
      return null;
  }
}

export function resolveCourierTrackingInfo(params: {
  provider: CourierProvider;
  trackingNumber?: string | null;
  explicitUrl?: string | null;
}): CourierTrackingMetadata {
  const cleanNumber = params.trackingNumber?.trim() || null;
  const explicit = params.explicitUrl?.trim() || null;

  if (explicit && /^https?:\/\//i.test(explicit)) {
    return {
      provider: params.provider,
      trackingNumber: cleanNumber,
      trackingUrl: explicit,
      source: "carrier_link",
    };
  }

  const generated = buildCarrierTrackingUrl(params.provider, cleanNumber);
  return {
    provider: params.provider,
    trackingNumber: cleanNumber,
    trackingUrl: generated,
    source: generated ? "carrier_link" : "manual",
  };
}
