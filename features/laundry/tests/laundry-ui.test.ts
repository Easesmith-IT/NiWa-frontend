import { describe, expect, it } from "vitest";
import {
  navigationGroups,
  filterNavigationForExperience,
} from "../../../components/layout/navigation";
import { filterDcRates, findDcRate, pickDcItem, toDcItemPayloads } from "../DcItemsEditor";
import {
  getNextProcessingStartStage,
  isItemizedOrderGroup,
  isItemizedService,
  sanitizeOneDecimal,
  trimTrailingDecimal,
} from "../laundry-labels";

describe("Laundry Navigation & Permission Mapping", () => {
  it("maps /laundry/processing to laundry.processing and /pickup-delivery to pickup_delivery.visits", () => {
    const groups = filterNavigationForExperience(navigationGroups, {
      enabledModuleKeys: ["laundry", "pickup_delivery", "crm", "sales"],
      canManage: false,
      hasConnectedWhatsApp: false,
      isWhatsAppStatusKnown: false,
      membershipAccess: {
        role: "member",
        accessMode: "RESTRICTED",
        permissions: {
          "laundry.processing": "WRITE",
          "laundry.orders": "NONE",
          "laundry.packing": "NONE",
          "pickup_delivery.visits": "READ",
        },
      },
    });

    const laundryGroup = groups.find((g) => g.moduleKey === "laundry");
    expect(laundryGroup).toBeDefined();
    const hrefs = laundryGroup!.items.map((i) => i.href);
    expect(hrefs).toEqual(["/laundry/processing", "/pickup-delivery"]);
  });

  it("hides /laundry/processing when member only has laundry.orders permission", () => {
    const groups = filterNavigationForExperience(navigationGroups, {
      enabledModuleKeys: ["laundry", "pickup_delivery"],
      canManage: false,
      hasConnectedWhatsApp: false,
      isWhatsAppStatusKnown: false,
      membershipAccess: {
        role: "member",
        accessMode: "RESTRICTED",
        permissions: {
          "laundry.orders": "READ",
          "laundry.processing": "NONE",
          "laundry.packing": "NONE",
          "pickup_delivery.visits": "NONE",
        },
      },
    });

    const laundryGroup = groups.find((g) => g.moduleKey === "laundry");
    const hrefs = laundryGroup?.items.map((i) => i.href) ?? [];
    expect(hrefs).toContain("/laundry/orders");
    expect(hrefs).not.toContain("/laundry/processing");
    expect(hrefs).not.toContain("/pickup-delivery");
  });
});

describe("Dry Clean search and item picking", () => {
  const rates = [
    { itemId: "dc_shirt", label: "Shirt", ratePerPiece: 60, isActive: true },
    { itemId: "dc_saree", label: "Silk Saree", ratePerPiece: 250, isActive: true },
    { itemId: "dc_blazer", label: "Blazer", ratePerPiece: 200, isActive: true },
  ];

  it("filters dry clean items case-insensitively", () => {
    expect(filterDcRates(rates, "")).toHaveLength(3);
    expect(filterDcRates(rates, "  saree ").map((x) => x.dcKey)).toEqual(["dc_saree"]);
    expect(filterDcRates(rates, "jacket")).toEqual([]);
  });

  it("adds new items, increments existing items, and fills empty rows", () => {
    let items = pickDcItem([], "dc_saree");
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({ dcVariantId: "dc_saree", dcPieces: "1" });

    items = pickDcItem(items, "dc_saree");
    expect(items).toHaveLength(1);
    expect(items[0].dcPieces).toBe("2");

    items = pickDcItem(
      [{ dcVariantId: "", dcPieces: "1", customRate: "", overrideReason: "" }],
      "dc_blazer"
    );
    expect(items).toHaveLength(1);
    expect(items[0].dcVariantId).toBe("dc_blazer");
  });

  it("returns undefined from findDcRate when key is empty or missing", () => {
    const settings = { dcItemRates: rates } as any;
    expect(findDcRate(settings, "")).toBeUndefined();
    expect(findDcRate(settings, "dc_deleted")).toBeUndefined();
    expect(findDcRate(settings, "dc_blazer")?.label).toBe("Blazer");
  });

  it("filters by category group, hides inactive items, and supports Sq Ft + explicit tagCount", () => {
    const groupedRates = [
      { itemId: "dc_shirt", label: "Men's Shirt", category: "Men", billingUnit: "PC", tagMode: "PER_UNIT", ratePerPiece: 70, isActive: true },
      { itemId: "dc_carpet", label: "Carpet (Per Sq Ft)", category: "Household", billingUnit: "SQ_FT", tagMode: "EXPLICIT_COUNT", ratePerPiece: 30, isActive: true },
      { itemId: "dc_old", label: "Retired Item", category: "Household", billingUnit: "PC", tagMode: "PER_UNIT", ratePerPiece: 50, isActive: false },
    ] as any;
    const settings = { dcItemRates: groupedRates } as any;

    expect(filterDcRates(groupedRates, "", { category: "Household" }).map((x) => x.dcKey)).toEqual([
      "dc_carpet",
    ]);
    expect(filterDcRates(groupedRates, "retired")).toEqual([]);

    const picked = pickDcItem([], "dc_carpet", settings);
    expect(picked[0]).toMatchObject({ dcVariantId: "dc_carpet", dcPieces: "1", dcTagCount: "1" });

    const payloads = toDcItemPayloads(
      [{ dcVariantId: "dc_carpet", dcPieces: "12.5", dcTagCount: "2", customRate: "", overrideReason: "" }],
      settings
    );
    expect(payloads).toEqual([{ itemId: "dc_carpet", pieces: 12.5, tagCount: 2 }]);
  });

  it("restricts weight inputs to at most 1 decimal place and trims trailing dots on blur", () => {
    expect(sanitizeOneDecimal("2")).toBe("2");
    expect(sanitizeOneDecimal("2.")).toBe("2.");
    expect(sanitizeOneDecimal("2.5")).toBe("2.5");
    expect(sanitizeOneDecimal("2.75")).toBe("2.7");
    expect(sanitizeOneDecimal("2..55")).toBe("2.5");
    expect(sanitizeOneDecimal("-3.48kg")).toBe("3.4");
    expect(trimTrailingDecimal("2.")).toBe("2");
    expect(trimTrailingDecimal(".")).toBe("");
    expect(trimTrailingDecimal("2.5")).toBe("2.5");
  });

  it("supports itemized Steam & Iron (siItemRates), legacy KG SI compatibility, and IRONING start stage", () => {
    const settings = {
      serviceMappings: [
        { code: "WI", label: "Wash & Iron", billingMode: "KG", ratePerUnit: 100, minimumBillingWeightKg: 3, isActive: true },
        { code: "SI", label: "Steam Iron", billingMode: "PIECE", ratePerUnit: null, minimumBillingWeightKg: null, isActive: true },
        { code: "DC", label: "Dry Clean", billingMode: "PIECE", ratePerUnit: null, minimumBillingWeightKg: null, isActive: true },
      ],
      dcItemRates: [{ itemId: "dc_shirt", label: "DC Shirt", ratePerPiece: 70, isActive: true }],
      siItemRates: [
        { itemId: "si_shirt", label: "Steam Shirt", ratePerPiece: 18, isActive: true },
        { itemId: "si_saree", label: "Steam Saree", ratePerPiece: 50, isActive: true },
      ],
    } as any;

    expect(isItemizedService("SI", settings)).toBe(true);
    expect(isItemizedService("DC", settings)).toBe(true);
    expect(isItemizedService("WI", settings)).toBe(false);

    expect(isItemizedOrderGroup({ code: "SI", billingMode: "PIECE" })).toBe(true);
    expect(isItemizedOrderGroup({ code: "SI", billingMode: "KG" })).toBe(false);
    expect(isItemizedOrderGroup({ code: "DC", billingMode: "PIECE" })).toBe(true);

    expect(findDcRate(settings, "si_shirt", "SI")?.label).toBe("Steam Shirt");
    expect(findDcRate(settings, "si_shirt", "DC")).toBeUndefined();

    const picked = pickDcItem([], "si_saree", settings, "SI");
    const payloads = toDcItemPayloads(picked, settings, { serviceCode: "SI" });
    expect(payloads).toEqual([{ itemId: "si_saree", pieces: 1 }]);

    expect(getNextProcessingStartStage([{ serviceCode: "SI" } as any])).toBe("IRONING");
    expect(getNextProcessingStartStage([{ serviceCode: "DC" } as any])).toBe("DRY_CLEANING");
    expect(getNextProcessingStartStage([{ serviceCode: "SI" } as any, { serviceCode: "WI" } as any])).toBe("WASHING");
  });
});
