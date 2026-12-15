import { describe, expect, it } from "vitest";
import {
  navigationGroups,
  filterNavigationForExperience,
} from "../../../components/layout/navigation";
import { filterDcRates, findDcRate, pickDcItem } from "../DcItemsEditor";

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

  it("returns undefined from findDcRate when key is empty", () => {
    const settings = { dcItemRates: rates } as any;
    expect(findDcRate(settings, "")).toBeUndefined();
    expect(findDcRate(settings, "dc_blazer")?.label).toBe("Blazer");
  });
});
