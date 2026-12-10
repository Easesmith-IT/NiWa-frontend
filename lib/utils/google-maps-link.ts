import type { CrmAddress } from "../api/api-types";

export interface ParsedCoordinates {
  latitude: number;
  longitude: number;
}

/**
 * Parses latitude/longitude from a Google Maps URL (@lat,lng, ?q=lat,lng, ll=lat,lng)
 * or a plain "lat, lng" string. Returns null if not valid coordinates.
 */
export function parseCoordinatesFromInput(raw: string): ParsedCoordinates | null {
  const input = raw.trim();
  if (!input) return null;

  const patterns = [
    /@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/,
    /[?&](?:q|ll|query)=(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)/,
    /^(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)$/,
  ];

  for (const pattern of patterns) {
    const match = input.match(pattern);
    if (match) {
      const lat = Number(match[1]);
      const lng = Number(match[2]);
      if (
        Number.isFinite(lat) &&
        Number.isFinite(lng) &&
        lat >= -90 &&
        lat <= 90 &&
        lng >= -180 &&
        lng <= 180
      ) {
        return { latitude: lat, longitude: lng };
      }
    }
  }

  return null;
}

export function buildGoogleMapsUrl(latitude: number, longitude: number): string {
  return `https://maps.google.com/?q=${latitude},${longitude}`;
}

export function formatCustomerAddress(addr: Partial<CrmAddress> | null | undefined): string {
  if (!addr) return "";
  const formatted = addr.formattedAddress?.trim();
  if (formatted) return formatted;

  const parts = [
    addr.line1?.trim(),
    addr.line2?.trim(),
    addr.city?.trim(),
    addr.state?.trim(),
    addr.postalCode?.trim(),
    addr.country?.trim() && addr.country?.trim() !== "IN" ? addr.country.trim() : "",
  ].filter(Boolean);

  if (parts.length > 0) return parts.join(", ");

  const placeName = addr.location?.placeName?.trim();
  if (placeName) return placeName;

  if (
    typeof addr.location?.latitude === "number" &&
    typeof addr.location?.longitude === "number"
  ) {
    return `${addr.location.latitude}, ${addr.location.longitude}`;
  }

  return "";
}
