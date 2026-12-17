import { describe, expect, it } from "vitest";
import {
  buildProductUpdatePayload,
  buildSupplierRelationshipPayload,
  buildVariantCreatePayload,
  buildVariantUpdatePayload,
  computeInventoryLevelMetrics,
  formatProductCustomFieldDisplay,
  getUnrecordedProductVariants,
} from "../product-detail.utils";

describe("Product Detail Domain Utils", () => {
  it("normalizes product update payloads cleanly", () => {
    expect(
      buildProductUpdatePayload({
        name: "  Detergent Pro  ",
        description: "   ",
        status: "ACTIVE",
        brandId: "",
        categoryId: "cat1",
        defaultUnitId: "",
        customFields: {},
      }),
    ).toEqual({
      name: "Detergent Pro",
      description: undefined,
      status: "ACTIVE",
      brandId: null,
      categoryId: "cat1",
      defaultUnitId: null,
      customFields: undefined,
    });
  });

  it("builds variant create/update and supplier link payloads", () => {
    expect(
      buildVariantCreatePayload({
        variantName: " 5L Can ",
        variantSellingPrice: 450,
        variantCostPrice: "",
        variantSku: " DET-5L ",
        variantBarcode: "",
        variantUnitId: "",
      }),
    ).toEqual({
      name: "5L Can",
      sellingPrice: 450,
      costPrice: 0,
      sku: "DET-5L",
      barcode: undefined,
      unitId: undefined,
    });

    expect(
      buildVariantUpdatePayload({
        variantName: "",
        variantSellingPrice: "",
        variantCostPrice: 300,
        variantSku: "",
        variantBarcode: "123456",
        variantUnitId: "u1",
      }),
    ).toEqual({
      name: undefined,
      sellingPrice: undefined,
      costPrice: 300,
      sku: undefined,
      barcode: "123456",
      unitId: "u1",
    });

    expect(
      buildSupplierRelationshipPayload({
        supplierId: "sup_1",
        supplierSku: "  SUP-9 ",
        purchasePrice: 220,
        minimumOrderQuantity: 0,
        preferred: true,
      }),
    ).toEqual({
      supplierId: "sup_1",
      supplierSku: "SUP-9",
      purchasePrice: 220,
      minimumOrderQuantity: 1,
      preferred: true,
    });
  });

  it("computes inventory level status, unrecorded variants, and custom field displays", () => {
    const metrics = computeInventoryLevelMetrics({
      _id: "lvl1",
      onHand: 12,
      reserved: 3,
      isLowStock: false,
      inventoryItemId: {
        _id: "inv1",
        productVariantId: { _id: "v1", name: "Standard", unitId: { code: "KG" } },
      },
    } as any);

    expect(metrics.available).toBe(9);
    expect(metrics.unitCode).toBe("KG");
    expect(metrics.isOut).toBe(false);
    expect(metrics.isLow).toBe(false);

    const unrecorded = getUnrecordedProductVariants(
      [{ _id: "v1", name: "V1" }, { _id: "v2", name: "V2" }],
      [{ inventoryItemId: { productVariantId: { _id: "v1" } } } as any],
    );
    expect(unrecorded.map((v) => v._id)).toEqual(["v2"]);

    expect(
      formatProductCustomFieldDisplay("hazardous", true, [
        { key: "hazardous", label: "Hazardous?", type: "BOOLEAN" } as any,
      ]),
    ).toEqual({ label: "Hazardous?", displayValue: "Yes" });

    expect(
      formatProductCustomFieldDisplay("grade", "A1", [
        {
          key: "grade",
          label: "Quality Grade",
          type: "OPTION",
          options: [{ value: "A1", label: "Premium A1" }],
        } as any,
      ]),
    ).toEqual({ label: "Quality Grade", displayValue: "Premium A1" });
  });
});
