import { describe, expect, it } from "vitest";
import {
  buildGoogleMapsUrl,
  formatCustomerAddress,
  parseCoordinatesFromInput,
} from "./google-maps-link";

describe("google-maps-link helpers", () => {
  it("parses coordinates from Google Maps @lat,lng URL", () => {
    const res = parseCoordinatesFromInput(
      "https://www.google.com/maps/place/MG+Road/@12.9756,77.6066,17z/data=!3m1!4b1",
    );
    expect(res).toEqual({ latitude: 12.9756, longitude: 77.6066 });
  });

  it("parses coordinates from ?q=lat,lng URL", () => {
    const res = parseCoordinatesFromInput("https://maps.google.com/?q=28.6139,77.2090");
    expect(res).toEqual({ latitude: 28.6139, longitude: 77.209 });
  });

  it("parses plain lat, lng string", () => {
    const res = parseCoordinatesFromInput("19.0760, 72.8777");
    expect(res).toEqual({ latitude: 19.076, longitude: 72.8777 });
  });

  it("returns null for out-of-range coordinates", () => {
    expect(parseCoordinatesFromInput("95.0, 200.0")).toBeNull();
  });

  it("builds Google Maps URL and formats addresses", () => {
    expect(buildGoogleMapsUrl(12.97, 77.59)).toBe("https://maps.google.com/?q=12.97,77.59");
    expect(
      formatCustomerAddress({
        line1: "42 MG Road",
        city: "Bengaluru",
        state: "KA",
        postalCode: "560001",
      }),
    ).toBe("42 MG Road, Bengaluru, KA, 560001");
  });
});
