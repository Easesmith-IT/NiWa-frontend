import { describe, expect, it } from "vitest";
import {
  navigationGroups,
  filterNavigationForExperience,
} from "../../../components/layout/navigation";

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
