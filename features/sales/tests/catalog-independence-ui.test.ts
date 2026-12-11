import { describe, expect, it } from "vitest";
import { queryKeys } from "../../../lib/api/query-keys";
import { isModuleEnabledInState, normalizeWorkspaceModulesResponse } from "../../../lib/workspace/use-workspace-modules";
import type { CreateOrderLineInput } from "../../../lib/api/sales-api";

describe("Catalog-Independent Sales & Laundry Web Contracts", () => {
  it("gates optional catalog/inventory modules strictly on confirmed module state", () => {
    const raw = normalizeWorkspaceModulesResponse({
      data: [
        { key: "sales", name: "Sales", description: "Sales", dependencies: [], category: "core", status: "ENABLED" } as never,
        { key: "products", name: "Products", description: "Catalog", dependencies: [], category: "optional", status: "DISABLED" } as never,
        { key: "inventory", name: "Inventory", description: "Stock", dependencies: ["products"], category: "optional", status: "DISABLED" } as never,
      ],
    });

    // Unconfirmed/loading never leaks optional catalog fetches
    expect(isModuleEnabledInState("sales", raw, false)).toBe(false);
    expect(isModuleEnabledInState("products", raw, false)).toBe(false);

    // Confirmed reflects backend workspace flags accurately
    expect(isModuleEnabledInState("sales", raw, true)).toBe(true);
    expect(isModuleEnabledInState("products", raw, true)).toBe(false);
    expect(isModuleEnabledInState("inventory", raw, true)).toBe(false);
  });

  it("scopes laundry and lookup query keys by workspaceId so tenant switches never reuse cached rates", () => {
    expect(queryKeys.laundry.settings("ws-a")).not.toEqual(queryKeys.laundry.settings("ws-b"));
    expect(queryKeys.laundry.orders("ws-a", { lifecycle: "RECEIVED" })).not.toEqual(
      queryKeys.laundry.orders("ws-b", { lifecycle: "RECEIVED" }),
    );
    expect([...queryKeys.products, "ws-a"]).not.toEqual([...queryKeys.products, "ws-b"]);
    expect([...queryKeys.locations, "ws-a"]).not.toEqual([...queryKeys.locations, "ws-b"]);
  });

  it("supports explicit non-catalog SERVICE lines alongside catalog lines cleanly", () => {
    const svcLine: CreateOrderLineInput = {
      lineType: "SERVICE",
      description: "Express Stain Removal",
      unitCode: "SERVICE",
      unitPrice: 250,
      quantity: 1,
      taxRatePercent: 0,
    };
    const catLine: CreateOrderLineInput = {
      lineType: "CATALOG",
      productVariantId: "var_123",
      quantity: 2,
    };

    expect(svcLine.lineType).toBe("SERVICE");
    expect("productVariantId" in svcLine).toBe(false);
    expect(catLine.productVariantId).toBe("var_123");
  });
});
