import type { LaundryOrder, LaundryOrderLifecycle, LaundryServiceCode, LaundrySettings } from "./laundry-api";

export const SERVICE_NAMES: Record<LaundryServiceCode, string> = {
  WI: "Wash & Iron",
  WF: "Wash & Fold",
  SI: "Steam Iron",
  RI: "Regular Ironing",
  PL: "Premium Laundry",
  DC: "Dry Clean",
  WG: "Woolen Garments",
};

export const PIECE_SERVICE_CODES: ReadonlySet<LaundryServiceCode> = new Set(["DC", "SI", "RI"]);

export function isServiceOffered(
  mapping?: { isProvided?: boolean; isActive?: boolean } | null,
): boolean {
  return Boolean(mapping && mapping.isProvided !== false && mapping.isActive !== false);
}

export function getAvailableServiceCodes(settings?: LaundrySettings): LaundryServiceCode[] {
  return (settings?.serviceMappings ?? []).filter(isServiceOffered).map((m) => m.code);
}

export function getServiceLabel(code: LaundryServiceCode, settings?: LaundrySettings): string {
  const mapped = settings?.serviceMappings?.find((m) => m.code === code)?.label;
  return mapped || SERVICE_NAMES[code] || code;
}

export function isItemizedService(code: LaundryServiceCode, settings?: LaundrySettings): boolean {
  if (PIECE_SERVICE_CODES.has(code)) return true;
  return settings?.serviceMappings?.find((m) => m.code === code)?.billingMode === "PIECE";
}

export function isItemizedOrderGroup(group: {
  code: LaundryServiceCode;
  billingMode?: "KG" | "PIECE";
}): boolean {
  return group.billingMode === "PIECE" || (group.billingMode !== "KG" && PIECE_SERVICE_CODES.has(group.code));
}

export function getNextProcessingStartStage(
  garments: Array<{ serviceCode: LaundryServiceCode }>,
): "DRY_CLEANING" | "IRONING" | "WASHING" {
  if (garments.length > 0 && garments.every((g) => g.serviceCode === "DC")) {
    return "DRY_CLEANING";
  }
  if (garments.length > 0 && garments.every((g) => g.serviceCode === "SI" || g.serviceCode === "RI")) {
    return "IRONING";
  }
  return "WASHING";
}

export const LIFECYCLE_UI: Record<
  LaundryOrderLifecycle,
  { label: string; badgeClass: string; step: number }
> = {
  REQUESTED: {
    label: "New Order",
    badgeClass: "bg-amber-50 text-amber-800 border-amber-200",
    step: 1,
  },
  COLLECTED: {
    label: "Picked Up",
    badgeClass: "bg-sky-50 text-sky-800 border-sky-200",
    step: 1,
  },
  RECEIVED: {
    label: "Checked In",
    badgeClass: "bg-blue-50 text-blue-800 border-blue-200",
    step: 2,
  },
  PROCESSING: {
    label: "Washing",
    badgeClass: "bg-indigo-50 text-indigo-800 border-indigo-200",
    step: 2,
  },
  READY: {
    label: "Ready",
    badgeClass: "bg-emerald-50 text-emerald-800 border-emerald-200",
    step: 3,
  },
  PARTIALLY_HANDED_OVER: {
    label: "Partly Given",
    badgeClass: "bg-teal-50 text-teal-800 border-teal-200",
    step: 3,
  },
  COMPLETED: {
    label: "Completed",
    badgeClass: "bg-emerald-100 text-emerald-900 border-emerald-300",
    step: 4,
  },
  CANCELLED: {
    label: "Cancelled",
    badgeClass: "bg-rose-50 text-rose-700 border-rose-200",
    step: 0,
  },
};

export function formatHumanDate(iso?: string | null): string {
  if (!iso) return "Not set";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "Not set";

  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startOfTarget = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const diffDays = Math.round((startOfTarget.getTime() - startOfToday.getTime()) / 86400000);

  const time = d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  if (diffDays === 0) return `Today, ${time}`;
  if (diffDays === 1) return `Tomorrow, ${time}`;
  if (diffDays === -1) return `Yesterday, ${time}`;
  return `${d.toLocaleDateString([], { day: "numeric", month: "short" })}, ${time}`;
}

export function getLocalDayRange(dayOffsetOrYmd: number | string): { from: string; to: string } {
  let y: number;
  let m: number;
  let d: number;
  if (typeof dayOffsetOrYmd === "string") {
    const [yy, mm, dd] = dayOffsetOrYmd.split("-").map(Number);
    y = yy;
    m = mm - 1;
    d = dd;
  } else {
    const base = new Date();
    base.setDate(base.getDate() + dayOffsetOrYmd);
    y = base.getFullYear();
    m = base.getMonth();
    d = base.getDate();
  }
  const start = new Date(y, m, d, 0, 0, 0, 0);
  const end = new Date(y, m, d, 23, 59, 59, 999);
  return { from: start.toISOString(), to: end.toISOString() };
}

export function getOrderDayGroup(
  iso: string | null | undefined,
  lifecycle: LaundryOrderLifecycle,
): { key: string; label: string; tone: "late" | "today" | "tomorrow" | "later" } {
  if (!iso) return { key: "UNSCHEDULED", label: "No date set", tone: "later" };
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return { key: "UNSCHEDULED", label: "No date set", tone: "later" };

  const isClosed = lifecycle === "COMPLETED" || lifecycle === "CANCELLED";
  if (!isClosed && d.getTime() < Date.now()) {
    return { key: "LATE", label: "Late — Needs attention", tone: "late" };
  }

  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startOfTarget = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const diffDays = Math.round((startOfTarget.getTime() - startOfToday.getTime()) / 86400000);

  if (diffDays === 0) return { key: "TODAY", label: "Today", tone: "today" };
  if (diffDays === -1) return { key: "YESTERDAY", label: "Yesterday", tone: "later" };
  if (diffDays === 1) return { key: "TOMORROW", label: "Tomorrow", tone: "tomorrow" };
  const key = `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
  const label = d.toLocaleDateString([], { weekday: "short", day: "numeric", month: "short" });
  return { key, label, tone: "later" };
}

export function getOrderFlowLabel(order: Pick<LaundryOrder, "arrivalMethod" | "returnMethod">): string {
  if (order.arrivalMethod === "COUNTER_DROP_OFF" && order.returnMethod === "COUNTER_COLLECTION") {
    return "Walk-in";
  }
  if (order.arrivalMethod === "HOME_PICKUP" && order.returnMethod === "HOME_DELIVERY") {
    return "Pickup & Delivery";
  }
  if (order.arrivalMethod === "HOME_PICKUP") return "Pickup to Shop";
  return "Shop to Delivery";
}

export function defaultReadyByInput(hoursAhead = 24): string {
  const d = new Date(Date.now() + hoursAhead * 3600000);
  d.setMinutes(0, 0, 0);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:00`;
}

export function sanitizeOneDecimal(raw: string): string {
  const cleaned = raw.replace(/[^\d.]/g, "");
  const dot = cleaned.indexOf(".");
  if (dot === -1) return cleaned;
  const intPart = cleaned.slice(0, dot);
  const fracPart = cleaned.slice(dot + 1).replace(/\./g, "").slice(0, 1);
  return `${intPart}.${fracPart}`;
}

export function trimTrailingDecimal(raw: string): string {
  if (raw === ".") return "";
  return raw.endsWith(".") ? raw.slice(0, -1) : raw;
}
