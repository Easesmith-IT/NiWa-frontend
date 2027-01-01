import type { DcDraftItem } from "../laundry/DcItemsEditor";
import { findDcRate, getItemRatesForService } from "../laundry/DcItemsEditor";
import type { LaundryServiceCode, LaundrySettings } from "../laundry/laundry-api";
import { getLocalDayRange, isItemizedOrderGroup, isItemizedService } from "../laundry/laundry-labels";

export type VisitStatusTab = "ACTIVE" | "NEEDS_SCHEDULING" | "COMPLETED";
export type VisitDayFilter = "ALL" | "TODAY" | "TOMORROW" | "YESTERDAY" | "DATE";

export interface CollectDraftGroup {
  service: LaundryServiceCode;
  weight: string;
  clothes: string;
  dcItems: DcDraftItem[];
}

export const VISIT_STATUS_LABELS: Record<string, string> = {
  SCHEDULED: "Scheduled",
  ASSIGNED: "Driver Assigned",
  DISPATCHED: "On the Way",
  ATTEMPTED: "Could Not Complete",
  RESCHEDULED: "Rescheduled",
  COMPLETED: "Completed",
  CANCELLED: "Cancelled",
};

export function extractPickupDeliveryError(err: unknown, fallback: string): string {
  const candidate = err as { response?: { data?: { message?: string } }; message?: string } | null;
  return candidate?.response?.data?.message || candidate?.message || fallback;
}

export function formatRupees(amount: number): string {
  return Number.isInteger(amount) ? amount.toFixed(0) : amount.toFixed(2);
}

export function getVisitStatusBadgeClass(status: string): string {
  switch (status) {
    case "COMPLETED":
      return "bg-emerald-50 text-emerald-800 border-emerald-200";
    case "DISPATCHED":
      return "bg-[#85f8c4]/40 text-[#005137] border-[#006948]/30";
    case "ATTEMPTED":
      return "bg-rose-50 text-rose-700 border-rose-200";
    case "ASSIGNED":
      return "bg-blue-50 text-blue-700 border-blue-200";
    case "CANCELLED":
      return "bg-muted text-muted-foreground border-border";
    default:
      return "bg-[#eff4ff] text-foreground border-border";
  }
}

export function buildPickupDeliveryVisitParams(opts: {
  page: number;
  pageSize: number;
  statusTab: VisitStatusTab;
  typeFilter: string;
  riderFilter: string;
  search: string;
  dayFilter: VisitDayFilter;
  pickedDate: string;
}): Record<string, unknown> {
  const { page, pageSize, statusTab, typeFilter, riderFilter, search, dayFilter, pickedDate } = opts;
  const params: Record<string, unknown> = {
    page,
    limit: pageSize,
    status:
      statusTab === "COMPLETED"
        ? "COMPLETED"
        : "SCHEDULED,ASSIGNED,DISPATCHED,ATTEMPTED,RESCHEDULED",
    sort: statusTab === "COMPLETED" ? "newest" : undefined,
    type: typeFilter || undefined,
    assignedUserId: riderFilter || undefined,
    search: search.trim() || undefined,
  };
  if (dayFilter === "TODAY") {
    const { from, to } = getLocalDayRange(0);
    params.dateFrom = from;
    params.dateTo = to;
  } else if (dayFilter === "TOMORROW") {
    const { from, to } = getLocalDayRange(1);
    params.dateFrom = from;
    params.dateTo = to;
  } else if (dayFilter === "YESTERDAY") {
    const { from, to } = getLocalDayRange(-1);
    params.dateFrom = from;
    params.dateTo = to;
  } else if (dayFilter === "DATE" && pickedDate) {
    const { from, to } = getLocalDayRange(pickedDate);
    params.dateFrom = from;
    params.dateTo = to;
  }
  return params;
}

export function buildCollectGroupsForEstimate(
  collectGroups: CollectDraftGroup[],
  settings?: LaundrySettings,
) {
  return collectGroups.map((cg) => {
    if (isItemizedService(cg.service, settings)) {
      return {
        code: cg.service,
        billingMode: "PIECE" as const,
        dcItems: cg.dcItems
          .map((item) => {
            const selectedDc = findDcRate(settings, item.dcVariantId, cg.service);
            if (!selectedDc) return null;
            return {
              ...(selectedDc.itemId
                ? { itemId: selectedDc.itemId }
                : { productVariantId: selectedDc.productVariantId }),
              pieces: Math.max(0, Number(item.dcPieces || 0)),
              ...(selectedDc.tagMode === "EXPLICIT_COUNT"
                ? { tagCount: Math.max(1, Math.round(Number(item.dcTagCount || 1))) }
                : {}),
              ...(item.customRate.trim() !== "" &&
              Number.isFinite(Number(item.customRate)) &&
              Number(item.customRate) >= 0
                ? { agreedRate: Number(item.customRate) }
                : {}),
            };
          })
          .filter((x): x is NonNullable<typeof x> => x !== null),
      };
    }
    return {
      code: cg.service,
      collectedQuantity: Math.max(0, Number(cg.weight || 0)),
    };
  });
}

export function computeOrderEstimate(
  groups: Array<{
    code: LaundryServiceCode;
    billingMode?: "KG" | "PIECE";
    collectedQuantity?: number | null;
    receivedQuantity?: number | null;
    billableQuantity?: number | null;
    dcItems?: Array<{
      itemId?: string | null;
      productVariantId?: string | null;
      pieces: number;
      tagCount?: number | null;
      agreedRate?: number | null;
    }>;
  }>,
  settings: any,
  isUrgent: boolean,
  taxRatePercent = 0,
): { subtotal: number; urgentFee: number; taxAmount: number; total: number } {
  if (!settings || !groups?.length) return { subtotal: 0, urgentFee: 0, taxAmount: 0, total: 0 };
  let base = 0;
  let units = 0;
  for (const g of groups) {
    if (isItemizedOrderGroup(g)) {
      const rates = getItemRatesForService(settings, g.code);
      for (const item of g.dcItems || []) {
        const dcRate = rates?.find(
          (r: any) =>
            (item.itemId && r.itemId === item.itemId) ||
            (item.productVariantId && r.productVariantId === item.productVariantId),
        );
        if (dcRate && item.pieces > 0) {
          const unitRate = item.agreedRate != null ? item.agreedRate : dcRate.ratePerPiece;
          base += item.pieces * unitRate;
          units += item.tagCount ?? (dcRate.tagMode === "EXPLICIT_COUNT" ? 1 : item.pieces);
        }
      }
    } else {
      const mapping = settings.serviceMappings?.find((m: any) => m.code === g.code);
      const rawQty = g.billableQuantity ?? g.receivedQuantity ?? g.collectedQuantity ?? 0;
      if (mapping?.ratePerUnit != null && rawQty > 0) {
        const billable =
          mapping.minimumBillingWeightKg && rawQty < mapping.minimumBillingWeightKg
            ? mapping.minimumBillingWeightKg
            : rawQty;
        base += billable * mapping.ratePerUnit;
        units += billable;
      }
    }
  }
  let urgentFee = 0;
  const policy = settings.urgentFeePolicy;
  if (isUrgent && base > 0 && policy && policy.value > 0) {
    if (policy.mode === "FLAT") urgentFee = policy.value;
    else if (policy.mode === "PERCENT") urgentFee = Number(((base * policy.value) / 100).toFixed(2));
    else if (policy.mode === "PER_UNIT") urgentFee = Number((units * policy.value).toFixed(2));
  }
  const subtotal = Number((base + urgentFee).toFixed(2));
  const taxAmount = taxRatePercent > 0 ? Number(((subtotal * taxRatePercent) / 100).toFixed(2)) : 0;
  const total = Number((subtotal + taxAmount).toFixed(2));
  return { subtotal, urgentFee, taxAmount, total };
}
