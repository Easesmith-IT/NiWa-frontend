import type { CreateOrderLineInput, OrderStatus, SalesOrderItem } from "lib/api/sales-api";

export interface CrmPersonSummary {
  _id: string;
  displayName: string;
  emails?: Array<{ email: string; primary?: boolean }>;
  phones?: Array<{ phone: string; primary?: boolean }>;
  isArchived?: boolean;
}

export interface CrmCompanySummary {
  _id: string;
  name: string;
  isArchived?: boolean;
}

export interface DraftOrderLine {
  lineType?: "CATALOG" | "SERVICE";
  productVariantId?: string;
  description?: string;
  unitCode?: string;
  variantName: string;
  quantity: number;
  unitPrice: number;
  taxRatePercent: number;
  discountValue: number;
}

export function extractSalesApiError(err: unknown, fallback: string): string {
  const candidate = err as { response?: { data?: { message?: string } }; message?: string } | null;
  return candidate?.response?.data?.message || candidate?.message || fallback;
}

export function isServiceOnlyOrder(order: Pick<SalesOrderItem, "fulfillmentPolicy" | "lines">): boolean {
  return (
    order.fulfillmentPolicy === "SERVICE_ONLY" ||
    (order.lines.length > 0 &&
      order.lines.every((l) => l.lineType === "SERVICE" || l.stockPolicy === "NONE"))
  );
}

export function computeOrderLinesSubtotal(lines: Array<Pick<DraftOrderLine, "quantity" | "unitPrice">>): number {
  return lines.reduce((sum, l) => sum + l.quantity * l.unitPrice, 0);
}

export function buildSalesOrderLinePayloads(lines: DraftOrderLine[]): CreateOrderLineInput[] {
  return lines.map((l) =>
    l.lineType === "SERVICE"
      ? {
          lineType: "SERVICE",
          description: l.description || l.variantName,
          unitCode: l.unitCode || "SERVICE",
          unitPrice: l.unitPrice,
          quantity: l.quantity,
          taxRatePercent: l.taxRatePercent || 0,
          discount: l.discountValue > 0 ? { type: "FIXED", value: l.discountValue } : null,
        }
      : {
          productVariantId: l.productVariantId!,
          quantity: l.quantity,
          customUnitPrice: l.unitPrice,
          taxRatePercent: l.taxRatePercent || 0,
          discount: l.discountValue > 0 ? { type: "FIXED", value: l.discountValue } : null,
        },
  );
}

export function resolveOrderLocationId(order: Pick<SalesOrderItem, "locationId">): string {
  if (typeof order.locationId === "object" && order.locationId !== null) {
    return order.locationId._id;
  }
  return (order.locationId as string) || "";
}

export const ORDER_STATUS_BADGE_STYLES: Record<OrderStatus, string> = {
  DRAFT: "bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-300",
  CONFIRMED: "bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300",
  FULFILLED: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300",
  CANCELLED: "bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300",
};
