import { describe, expect, it } from "vitest";
import {
  buildSalesOrderLinePayloads,
  computeOrderLinesSubtotal,
  extractSalesApiError,
  isServiceOnlyOrder,
  resolveOrderLocationId,
} from "./sales-orders-page.utils";

describe("Sales Orders Page Domain Utils", () => {
  it("identifies service-only vs catalog orders", () => {
    expect(isServiceOnlyOrder({ fulfillmentPolicy: "SERVICE_ONLY", lines: [] } as any)).toBe(true);
    expect(
      isServiceOnlyOrder({
        fulfillmentPolicy: "LEGACY",
        lines: [{ lineType: "SERVICE", stockPolicy: "NONE" }],
      } as any),
    ).toBe(true);
    expect(
      isServiceOnlyOrder({
        fulfillmentPolicy: "LEGACY",
        lines: [{ lineType: "CATALOG", stockPolicy: "TRACKED" }],
      } as any),
    ).toBe(false);
    expect(isServiceOnlyOrder({ fulfillmentPolicy: "LEGACY", lines: [] } as any)).toBe(false);
  });

  it("computes subtotal and builds service/catalog payload lines cleanly", () => {
    const lines = [
      {
        lineType: "CATALOG" as const,
        productVariantId: "var_1",
        variantName: "Detergent - 5L",
        quantity: 2,
        unitPrice: 300,
        taxRatePercent: 18,
        discountValue: 50,
      },
      {
        lineType: "SERVICE" as const,
        description: "Express Press",
        unitCode: "PC",
        variantName: "Express Press (PC)",
        quantity: 3,
        unitPrice: 20,
        taxRatePercent: 0,
        discountValue: 0,
      },
    ];

    expect(computeOrderLinesSubtotal(lines)).toBe(660);
    expect(buildSalesOrderLinePayloads(lines)).toEqual([
      {
        productVariantId: "var_1",
        quantity: 2,
        customUnitPrice: 300,
        taxRatePercent: 18,
        discount: { type: "FIXED", value: 50 },
      },
      {
        lineType: "SERVICE",
        description: "Express Press",
        unitCode: "PC",
        unitPrice: 20,
        quantity: 3,
        taxRatePercent: 0,
        discount: null,
      },
    ]);
  });

  it("resolves order location IDs and extracts API errors", () => {
    expect(resolveOrderLocationId({ locationId: { _id: "loc_1", name: "Main", locationId: "L1" } })).toBe(
      "loc_1",
    );
    expect(resolveOrderLocationId({ locationId: "loc_2" })).toBe("loc_2");
    expect(resolveOrderLocationId({ locationId: null })).toBe("");

    expect(extractSalesApiError({ response: { data: { message: "Out of stock" } } }, "Fallback")).toBe(
      "Out of stock",
    );
    expect(extractSalesApiError(new Error("Boom"), "Fallback")).toBe("Boom");
    expect(extractSalesApiError(null, "Fallback")).toBe("Fallback");
  });
});
