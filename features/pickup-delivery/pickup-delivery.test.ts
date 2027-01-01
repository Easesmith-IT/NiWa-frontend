import { describe, expect, it } from "vitest";
import {
  buildCollectGroupsForEstimate,
  buildPickupDeliveryVisitParams,
  computeOrderEstimate,
  formatRupees,
  getVisitStatusBadgeClass,
} from "./pickup-delivery.utils";

describe("Pickup Delivery Domain Utils", () => {
  it("computes order estimates with minimum weight, itemized overrides, urgent fee, and tax", () => {
    const settings = {
      serviceMappings: [
        { code: "WI", label: "Wash & Iron", billingMode: "KG", ratePerUnit: 80, minimumBillingWeightKg: 3 },
      ],
      dcItemRates: [
        { itemId: "dc_coat", label: "Coat", billingUnit: "PC", tagMode: "PER_UNIT", ratePerPiece: 150 },
      ],
      urgentFeePolicy: { mode: "FLAT", value: 50 },
    } as any;

    const estimate = computeOrderEstimate(
      [
        { code: "WI", billingMode: "KG", collectedQuantity: 2 },
        {
          code: "DC",
          billingMode: "PIECE",
          dcItems: [{ itemId: "dc_coat", pieces: 2, agreedRate: 200 }],
        },
      ],
      settings,
      true,
      18,
    );

    // 3 kg * 80 = 240; 2 * 200 = 400 -> base 640 + 50 flat urgent = 690 subtotal
    // 18% tax on 690 = 124.2 -> 814.2 total
    expect(estimate).toEqual({
      subtotal: 690,
      urgentFee: 50,
      taxAmount: 124.2,
      total: 814.2,
    });
  });

  it("maps draft collect groups to estimation input and formats currency", () => {
    const settings = {
      serviceMappings: [
        { code: "WI", billingMode: "KG", ratePerUnit: 100 },
        { code: "DC", billingMode: "PIECE", ratePerUnit: null },
      ],
      dcItemRates: [
        { itemId: "dc_rug", billingUnit: "SQ_FT", tagMode: "EXPLICIT_COUNT", ratePerPiece: 30, isActive: true },
      ],
    } as any;

    const groups = buildCollectGroupsForEstimate(
      [
        { service: "WI", weight: "4.5", clothes: "8", dcItems: [] },
        {
          service: "DC",
          weight: "",
          clothes: "",
          dcItems: [{ dcVariantId: "dc_rug", dcPieces: "10", dcTagCount: "2", customRate: "35", overrideReason: "Large" }],
        },
      ],
      settings,
    );

    expect(groups).toEqual([
      { code: "WI", collectedQuantity: 4.5 },
      {
        code: "DC",
        billingMode: "PIECE",
        dcItems: [{ itemId: "dc_rug", pieces: 10, tagCount: 2, agreedRate: 35 }],
      },
    ]);
    expect(formatRupees(100)).toBe("100");
    expect(formatRupees(124.2)).toBe("124.20");
    expect(getVisitStatusBadgeClass("DISPATCHED")).toContain("text-[#005137]");
  });

  it("builds visit query params cleanly across tabs", () => {
    expect(
      buildPickupDeliveryVisitParams({
        page: 1,
        pageSize: 10,
        statusTab: "COMPLETED",
        typeFilter: "DELIVERY",
        riderFilter: "u1",
        search: "  Riya  ",
        dayFilter: "ALL",
        pickedDate: "",
      }),
    ).toEqual({
      page: 1,
      limit: 10,
      status: "COMPLETED",
      sort: "newest",
      type: "DELIVERY",
      assignedUserId: "u1",
      search: "Riya",
    });
  });

  it("estimates Regular Ironing (RI) and Steam Iron (SI) using their own item rate lists", () => {
    const settings = {
      serviceMappings: [],
      dcItemRates: [],
      siItemRates: [{ itemId: "si_shirt", ratePerPiece: 18, billingUnit: "PC", isActive: true }],
      riItemRates: [{ itemId: "ri_shirt", ratePerPiece: 10, billingUnit: "PC", isActive: true }],
      urgentFeePolicy: { mode: "FLAT", value: 0 },
    } as any;

    const estimate = computeOrderEstimate(
      [
        { code: "SI", dcItems: [{ itemId: "si_shirt", pieces: 2 }] },
        { code: "RI", dcItems: [{ itemId: "ri_shirt", pieces: 3 }] },
      ],
      settings,
      false,
      0,
    );
    expect(estimate).toEqual({ subtotal: 66, urgentFee: 0, taxAmount: 0, total: 66 });
  });
});
