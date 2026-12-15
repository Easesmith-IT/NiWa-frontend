import { describe, expect, it } from "vitest";
import { resolveSalesOrderVerticalConfig } from "./sales-order-vertical-config";

describe("resolveSalesOrderVerticalConfig", () => {
  it("returns laundry config when businessTypeId is laundry and laundry module is enabled", () => {
    const cfg = resolveSalesOrderVerticalConfig("laundry", true);
    expect(cfg.kind).toBe("laundry");
    expect(cfg.createButtonLabel).toBe("New Laundry Order");
    expect(cfg.filterTabs.map((t) => t.id)).toEqual([
      "ALL",
      "NEW",
      "IN_PROCESS",
      "READY",
      "DELIVERED",
      "CANCELLED",
      "PICKUP_ASSIGNED",
      "DROP_ASSIGNED",
    ]);
  });

  it("falls back to default config when laundry module is disabled", () => {
    const cfg = resolveSalesOrderVerticalConfig("laundry", false);
    expect(cfg.kind).toBe("default");
    expect(cfg.createButtonLabel).toBe("Create Order");
  });

  it("returns default config for retail and other business types without dedicated adapters", () => {
    expect(resolveSalesOrderVerticalConfig("retail", false).kind).toBe("default");
    expect(resolveSalesOrderVerticalConfig("auto_machinery_equipment", false).kind).toBe("default");
    expect(resolveSalesOrderVerticalConfig(null, false).kind).toBe("default");
  });
});
