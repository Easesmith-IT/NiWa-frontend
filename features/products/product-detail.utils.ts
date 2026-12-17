import type { CrmFieldDefinition } from "lib/api/crm-fields-api";
import type { InventoryLevelItem } from "lib/api/inventory-api";

export type StockModalMode = "ADD" | "REDUCE" | "TRANSFER";
export type StockReductionCategory = "SALE" | "DAMAGE" | "WASTAGE" | "ADJUSTMENT";

export const PRODUCT_STATUS_BADGE_CLASS: Record<string, string> = {
  ACTIVE: "bg-green-100 text-green-800",
  DRAFT: "bg-yellow-100 text-yellow-800",
};

export function extractProductApiError(err: unknown, fallback: string): string {
  const candidate = err as { response?: { data?: { message?: string } }; message?: string } | null;
  return candidate?.response?.data?.message || candidate?.message || fallback;
}

export function buildProductUpdatePayload(input: {
  name: string;
  description: string;
  status: string;
  brandId: string;
  categoryId: string;
  defaultUnitId: string;
  customFields: Record<string, any>;
}) {
  return {
    name: input.name.trim(),
    description: input.description.trim() || undefined,
    status: input.status,
    brandId: input.brandId || null,
    categoryId: input.categoryId || null,
    defaultUnitId: input.defaultUnitId || null,
    customFields: Object.keys(input.customFields).length > 0 ? input.customFields : undefined,
  };
}

export function buildVariantCreatePayload(input: {
  variantName: string;
  variantSellingPrice: number | "";
  variantCostPrice: number | "";
  variantSku: string;
  variantBarcode: string;
  variantUnitId: string;
}) {
  return {
    name: input.variantName.trim(),
    sellingPrice: Number(input.variantSellingPrice),
    costPrice: input.variantCostPrice !== "" ? Number(input.variantCostPrice) : 0,
    sku: input.variantSku.trim() || undefined,
    barcode: input.variantBarcode.trim() || undefined,
    unitId: input.variantUnitId || undefined,
  };
}

export function buildVariantUpdatePayload(input: {
  variantName: string;
  variantSellingPrice: number | "";
  variantCostPrice: number | "";
  variantSku: string;
  variantBarcode: string;
  variantUnitId: string;
}) {
  return {
    name: input.variantName.trim() || undefined,
    sellingPrice: input.variantSellingPrice !== "" ? Number(input.variantSellingPrice) : undefined,
    costPrice: input.variantCostPrice !== "" ? Number(input.variantCostPrice) : undefined,
    sku: input.variantSku.trim() || undefined,
    barcode: input.variantBarcode.trim() || undefined,
    unitId: input.variantUnitId || undefined,
  };
}

export function buildSupplierRelationshipPayload(input: {
  supplierId?: string;
  supplierSku: string;
  purchasePrice: number | "";
  minimumOrderQuantity: number;
  preferred: boolean;
}) {
  return {
    ...(input.supplierId ? { supplierId: input.supplierId } : {}),
    supplierSku: input.supplierSku.trim() || undefined,
    purchasePrice: input.purchasePrice !== "" ? Number(input.purchasePrice) : undefined,
    minimumOrderQuantity: Number(input.minimumOrderQuantity) || 1,
    preferred: input.preferred,
  };
}

export function computeInventoryLevelMetrics(lvl: InventoryLevelItem) {
  const variant = lvl.inventoryItemId?.productVariantId;
  const unitCode = variant?.unitId?.code || "units";
  const available = lvl.available ?? lvl.onHand - lvl.reserved;
  const isOut = lvl.onHand <= 0;
  const isLow = lvl.isLowStock;
  return { variant, unitCode, available, isOut, isLow };
}

export function getUnrecordedProductVariants<T extends { _id: string }>(
  variants: T[] | undefined,
  inventoryLevels: InventoryLevelItem[],
): T[] {
  if (!variants?.length) return [];
  return variants.filter(
    (v) => !inventoryLevels.some((lvl) => lvl.inventoryItemId?.productVariantId?._id === v._id),
  );
}

export function formatProductCustomFieldDisplay(
  key: string,
  value: unknown,
  fieldDefinitions: CrmFieldDefinition[],
): { label: string; displayValue: string } {
  const def = fieldDefinitions.find((d) => d.key === key);
  const label = def?.label || key;
  const displayValue =
    typeof value === "boolean"
      ? value
        ? "Yes"
        : "No"
      : def?.options?.find((o) => o.value === value)?.label || String(value ?? "");
  return { label, displayValue };
}
