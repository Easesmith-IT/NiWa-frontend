import { MessageSquare, PhoneCall, Store, type LucideIcon } from "lucide-react";
import type { AICallItem } from "../../lib/api/ai-calling-api";
import type { InvoiceItem } from "../../lib/api/sales-api";
import {
  createInitialDcItems,
  toDcItemPayloads,
  type DcDraftItem,
} from "./DcItemsEditor";
import type { LaundryGarment, LaundryOrder, LaundrySettings } from "./laundry-api";
import { getLocalDayRange, isItemizedOrderGroup } from "./laundry-labels";

export interface LaundryDashboardCounts {
  requested: number;
  collected: number;
  received: number;
  processing: number;
  ready: number;
  completed: number;
  urgentOpen?: number;
  overdue?: number;
}

export interface LaundryOrderDetailData {
  order: LaundryOrder;
  garments: LaundryGarment[];
  packages: any[];
  salesOrder: any;
}

export type StageTab = "ACTIVE" | "NEW" | "WASHING" | "READY" | "DONE" | "CALLED";
export type DayFilter = "ALL" | "LATE" | "TODAY" | "YESTERDAY" | "TOMORROW" | "DATE";

export interface CollectGroupInput {
  weight: string;
  count: string;
  note: string;
  dcItems: DcDraftItem[];
}

export const DEFAULT_PAGE_SIZE = 20;

export const DAY_GROUP_HEADER_CLASS: Record<"late" | "today" | "tomorrow" | "later", string> = {
  late: "bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-200 border-y border-rose-200 dark:border-rose-900/60",
  today: "bg-[#EDF8F3] dark:bg-emerald-950/30 text-[#176B4D] dark:text-emerald-200 border-y border-[#C4E8DA] dark:border-emerald-900/50",
  tomorrow: "bg-zinc-100/90 dark:bg-muted/60 text-zinc-700 dark:text-zinc-200 border-y",
  later: "bg-zinc-50 dark:bg-muted/40 text-muted-foreground border-y",
};

export const ROW_ACCENT_BY_LIFECYCLE: Record<string, string> = {
  REQUESTED: "border-l-amber-500",
  COLLECTED: "border-l-amber-500",
  RECEIVED: "border-l-zinc-400",
  PROCESSING: "border-l-zinc-400",
  READY: "border-l-emerald-600",
  PARTIALLY_HANDED_OVER: "border-l-emerald-600",
  COMPLETED: "border-l-emerald-700",
  CANCELLED: "border-l-rose-400",
};

export const SOURCE_BADGE: Record<
  "PHONE" | "WHATSAPP" | "COUNTER",
  { label: string; className: string; icon: LucideIcon }
> = {
  PHONE: {
    label: "Called",
    className: "bg-zinc-100 text-zinc-800 border-zinc-300 dark:bg-zinc-800 dark:text-zinc-200 dark:border-zinc-700",
    icon: PhoneCall,
  },
  WHATSAPP: {
    label: "WhatsApp",
    className: "bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-200 dark:border-emerald-800",
    icon: MessageSquare,
  },
  COUNTER: {
    label: "Walk-in",
    className: "bg-zinc-100 text-zinc-700 border-zinc-200 dark:bg-zinc-800 dark:text-zinc-300 dark:border-zinc-700",
    icon: Store,
  },
};

export const STAGE_STEPS = ["Received", "Washing", "Ready", "Completed"];

export function extractLaundryApiError(err: unknown, fallback: string): string {
  const candidate = err as { response?: { data?: { message?: string } }; message?: string } | null;
  return candidate?.response?.data?.message || candidate?.message || fallback;
}

export function presetReadyBy(daysAhead: number, hour = 18, nowMs = Date.now()): string {
  const d = new Date(nowMs);
  d.setDate(d.getDate() + daysAhead);
  d.setHours(hour, 0, 0, 0);
  if (daysAhead === 0 && d.getTime() < nowMs + 2 * 3600000) {
    const soon = new Date(nowMs + 2 * 3600000);
    soon.setMinutes(0, 0, 0);
    d.setTime(soon.getTime());
  }
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:00`;
}

export function buildLaundryOrdersQueryParams(opts: {
  debouncedSearch: string;
  urgentOnly: boolean;
  page: number;
  pageSize: number;
  stageTab: StageTab;
  dayFilter: DayFilter;
  pickedDate: string;
}): Record<string, unknown> {
  const { debouncedSearch, urgentOnly, page, pageSize, stageTab, dayFilter, pickedDate } = opts;
  const params: Record<string, unknown> = {
    search: debouncedSearch.trim() || undefined,
    priority: urgentOnly ? "URGENT" : undefined,
    page,
    limit: pageSize,
  };

  if (debouncedSearch.trim()) {
    return params;
  }

  const applyCreatedRange = () => {
    if (dayFilter === "TODAY") {
      const { from, to } = getLocalDayRange(0);
      params.createdFrom = from;
      params.createdTo = to;
    } else if (dayFilter === "YESTERDAY") {
      const { from, to } = getLocalDayRange(-1);
      params.createdFrom = from;
      params.createdTo = to;
    } else if (dayFilter === "DATE" && pickedDate) {
      const { from, to } = getLocalDayRange(pickedDate);
      params.createdFrom = from;
      params.createdTo = to;
    }
  };

  if (stageTab === "CALLED") {
    params.source = "PHONE";
    params.sort = "newest";
    applyCreatedRange();
    return params;
  }

  if (stageTab === "ACTIVE") params.lifecycle = "ACTIVE";
  else if (stageTab === "NEW") params.lifecycle = "REQUESTED,COLLECTED";
  else if (stageTab === "WASHING") params.lifecycle = "RECEIVED,PROCESSING";
  else if (stageTab === "READY") params.lifecycle = "READY,PARTIALLY_HANDED_OVER";
  else if (stageTab === "DONE") params.lifecycle = "COMPLETED";

  if (stageTab === "DONE") {
    params.sort = "newest";
    applyCreatedRange();
    return params;
  }

  params.sort = "due_asc";
  if (dayFilter === "LATE") {
    params.overdue = "true";
  } else if (dayFilter === "TODAY") {
    const { from, to } = getLocalDayRange(0);
    params.dueFrom = from;
    params.dueTo = to;
  } else if (dayFilter === "YESTERDAY") {
    const { from, to } = getLocalDayRange(-1);
    params.dueFrom = from;
    params.dueTo = to;
  } else if (dayFilter === "TOMORROW") {
    const { from, to } = getLocalDayRange(1);
    params.dueFrom = from;
    params.dueTo = to;
  } else if (dayFilter === "DATE" && pickedDate) {
    const { from, to } = getLocalDayRange(pickedDate);
    params.dueFrom = from;
    params.dueTo = to;
  }
  return params;
}

export function getCollectGroupEntry(
  group: LaundryOrder["serviceGroups"][number],
  collectGroupInputs: Record<string, CollectGroupInput>,
  settings?: LaundrySettings,
  defaultCountFallback = "",
): CollectGroupInput {
  const existing = collectGroupInputs[group.groupId];
  if (existing) return existing;
  const itemized = isItemizedOrderGroup(group);
  const defaultCount =
    group.garmentCount ??
    (itemized ? group.dcItems?.reduce((sum, item) => sum + (item.pieces || 0), 0) : null);
  return {
    weight:
      group.collectedQuantity != null
        ? String(group.collectedQuantity)
        : group.receivedQuantity != null
          ? String(group.receivedQuantity)
          : "",
    count:
      defaultCount != null && defaultCount > 0
        ? String(defaultCount)
        : defaultCountFallback,
    note: group.garmentCountNote || "",
    dcItems: createInitialDcItems(group.dcItems, settings, group.code),
  };
}

export function buildCheckInServiceGroupsPayload(
  targetOrder: LaundryOrder,
  collectGroupInputs: Record<string, CollectGroupInput>,
  settings?: LaundrySettings,
) {
  return targetOrder.serviceGroups.map((g) => {
    const itemized = isItemizedOrderGroup(g);
    const entry = getCollectGroupEntry(g, collectGroupInputs, settings, "1");
    if (itemized) {
      return {
        groupId: g.groupId,
        code: g.code,
        dcItems: toDcItemPayloads(entry.dcItems, settings, { serviceCode: g.code }),
      };
    }
    return {
      groupId: g.groupId,
      code: g.code,
      receivedQuantity: Number(entry.weight || g.collectedQuantity || g.receivedQuantity || 0),
      garmentCount: Math.max(1, Math.round(Number(entry.count || g.garmentCount || 1))),
    };
  });
}

export function buildCollectServiceGroupsPayload(
  targetOrder: LaundryOrder,
  collectGroupInputs: Record<string, CollectGroupInput>,
  settings?: LaundrySettings,
) {
  return targetOrder.serviceGroups.map((g) => {
    const itemized = isItemizedOrderGroup(g);
    const entry = getCollectGroupEntry(g, collectGroupInputs, settings, "");
    if (itemized) {
      return {
        groupId: g.groupId,
        code: g.code,
        dcItems: toDcItemPayloads(entry.dcItems, settings, { serviceCode: g.code }),
      };
    }
    return {
      groupId: g.groupId,
      code: g.code,
      collectedQuantity: Number(entry.weight || g.collectedQuantity || 0),
      garmentCount: entry.count ? Number(entry.count) : g.garmentCount ?? undefined,
      garmentCountNote: entry.note || undefined,
    };
  });
}

export function computeOrderServiceTotals(
  serviceGroups: LaundryOrder["serviceGroups"] = [],
  options?: { preferBillableWeight?: boolean },
): { totalKg: number; totalClothes: number } {
  const preferBillable = options?.preferBillableWeight ?? true;
  const totalKg = serviceGroups.reduce(
    (sum, g) =>
      sum +
      (isItemizedOrderGroup(g)
        ? 0
        : preferBillable
          ? (g.billableQuantity ?? g.receivedQuantity ?? g.collectedQuantity ?? 0)
          : (g.receivedQuantity ?? g.collectedQuantity ?? 0)),
    0,
  );
  const totalClothes = serviceGroups.reduce(
    (sum, g) =>
      sum +
      (g.garmentCount ??
        (isItemizedOrderGroup(g)
          ? g.dcItems?.reduce(
              (ds, d) => ds + (d.tagCount ?? (d.billingUnit && d.billingUnit !== "PC" ? 1 : d.pieces)),
              0,
            ) || 0
          : 0)),
    0,
  );
  return { totalKg, totalClothes };
}

export function computeOrderBillDisplay(
  salesOrder: { taxAmount?: number; grandTotal?: number } | null | undefined,
  activeInvoice: Pick<InvoiceItem, "taxAmount" | "grandTotal" | "status" | "balanceDue"> | null | undefined,
  invoiceSettings?: { defaultTax?: { enabled?: boolean; ratePercent?: number } } | null,
) {
  if (!salesOrder) return null;
  const defaultTaxRate =
    invoiceSettings?.defaultTax?.enabled && (invoiceSettings.defaultTax.ratePercent ?? 0) > 0
      ? Number(invoiceSettings.defaultTax.ratePercent)
      : 0;
  const soTax = Number(salesOrder.taxAmount || 0);
  let billTaxAmount = 0;
  let billGrandTotal = Number(salesOrder.grandTotal || 0);
  let billTaxLabel = "Tax";

  if (activeInvoice) {
    billTaxAmount = Number(activeInvoice.taxAmount || 0);
    billGrandTotal = Number(activeInvoice.grandTotal || 0);
    if (defaultTaxRate > 0 && billTaxAmount > 0) {
      billTaxLabel = `Tax (${defaultTaxRate}%)`;
    }
  } else if (soTax > 0) {
    billTaxAmount = soTax;
  } else if (defaultTaxRate > 0) {
    billTaxAmount = Number(((billGrandTotal * defaultTaxRate) / 100).toFixed(2));
    billGrandTotal = Number((billGrandTotal + billTaxAmount).toFixed(2));
    billTaxLabel = `Tax (${defaultTaxRate}%)`;
  }

  const isPaid = activeInvoice?.status === "ISSUED" && (activeInvoice?.balanceDue ?? 0) <= 0;
  return { billTaxAmount, billGrandTotal, billTaxLabel, isPaid };
}

export function filterCustomerAiCalls(
  calls: AICallItem[] | undefined,
  customerPhone?: string | null,
): AICallItem[] {
  if (!customerPhone || !calls?.length) return [];
  const digits = customerPhone.replace(/\D/g, "").slice(-10);
  if (!digits) return [];
  return calls.filter((c) => {
    const fromD = (c.fromNumber || "").replace(/\D/g, "").slice(-10);
    const toD = (c.toNumber || "").replace(/\D/g, "").slice(-10);
    return fromD === digits || toD === digits;
  });
}
