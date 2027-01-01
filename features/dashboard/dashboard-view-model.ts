import type { BusinessTypeId } from "../onboarding/onboarding.types";
import type { LaundryOrder, PickupDeliveryVisit } from "../laundry/laundry-api";
import type { SalonAppointment, SalonReadiness } from "../salon/salon-api";
import type { LeadRecord } from "../leads/lead.types";
import type { DealRecord } from "../deals/deal.types";
import type { DashboardSummaryResponse } from "../search/search.types";
import type { InventoryLevelItem } from "../../lib/api/inventory-api";
import type { InvoiceItem, PaymentItem, SalesOrderItem } from "../../lib/api/sales-api";

export type DashboardPeriod = "today" | "week" | "month" | "custom";

export type DashboardKind = "laundry" | "salon" | "retail" | "crm" | "operations";

export interface DateRangeWindow {
  period: DashboardPeriod;
  start: Date;
  end: Date;
  prevStart: Date;
  prevEnd: Date;
  rangeLabel: string;
  compareLabel: string;
  buckets: Array<{ key: string; label: string }>;
}

export interface KpiCardData {
  id: string;
  label: string;
  value: string;
  subtitle: string;
  badgeText?: string;
  badgeTone?: "success" | "warning" | "danger" | "neutral";
  icon: "currency" | "orders" | "payments" | "balance" | "chats" | "tasks" | "leads";
  href?: string;
}

export interface TrendPoint {
  key: string;
  label: string;
  value: number;
}

export interface AttentionItem {
  id: string;
  title: string;
  subtitle: string;
  actionLabel: string;
  href: string;
  tone: "danger" | "warning" | "info";
  icon: "schedule" | "receipt" | "chat" | "inventory";
}

export interface WorkRow {
  id: string;
  customer: string;
  code: string;
  timeLabel: string;
  statusLabel: string;
  statusTone: "info" | "warning" | "success" | "neutral" | "danger";
  actionLabel: string;
  href: string;
}

export interface StatusStripItem {
  label: string;
  count: number;
  tone: "info" | "warning" | "success" | "neutral" | "danger";
}

export interface TopBreakdownItem {
  name: string;
  valueLabel: string;
  percent: number;
  tone: "primary" | "secondary";
}

const MONTH_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function startOfDay(date: Date): Date {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
}

function endOfDay(date: Date): Date {
  const d = new Date(date);
  d.setHours(23, 59, 59, 999);
  return d;
}

function toDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function formatShortDate(date: Date): string {
  return `${date.getDate()} ${MONTH_SHORT[date.getMonth()]}`;
}

function formatRange(start: Date, end: Date): string {
  if (
    start.getFullYear() === end.getFullYear() &&
    start.getMonth() === end.getMonth()
  ) {
    if (start.getDate() === end.getDate()) {
      return `${start.getDate()} ${MONTH_SHORT[start.getMonth()]} ${start.getFullYear()}`;
    }
    return `${start.getDate()}–${end.getDate()} ${MONTH_SHORT[end.getMonth()]} ${end.getFullYear()}`;
  }
  return `${formatShortDate(start)} – ${formatShortDate(end)} ${end.getFullYear()}`;
}

export function buildDateRangeWindow(
  period: DashboardPeriod,
  now: Date = new Date(),
  customStart?: string,
  customEnd?: string,
): DateRangeWindow {
  const today = startOfDay(now);
  let start = new Date(today);
  let end = endOfDay(now);

  if (period === "week") {
    const day = today.getDay();
    const diffToMonday = day === 0 ? 6 : day - 1;
    start = new Date(today);
    start.setDate(today.getDate() - diffToMonday);
  } else if (period === "month") {
    start = new Date(today.getFullYear(), today.getMonth(), 1);
  } else if (period === "custom" && customStart && customEnd) {
    const parsedStart = startOfDay(new Date(customStart));
    const parsedEnd = endOfDay(new Date(customEnd));
    if (!Number.isNaN(parsedStart.getTime()) && !Number.isNaN(parsedEnd.getTime()) && parsedStart <= parsedEnd) {
      start = parsedStart;
      end = parsedEnd;
    }
  }

  const spanMs = Math.max(1, end.getTime() - start.getTime() + 1);
  const prevEnd = new Date(start.getTime() - 1);
  const prevStart = startOfDay(new Date(prevEnd.getTime() - spanMs + 1));

  const buckets: Array<{ key: string; label: string }> = [];
  const cursor = new Date(start);
  let guard = 0;
  while (cursor <= end && guard < 62) {
    buckets.push({
      key: toDateKey(cursor),
      label: formatShortDate(cursor),
    });
    cursor.setDate(cursor.getDate() + 1);
    guard += 1;
  }

  return {
    period,
    start,
    end,
    prevStart,
    prevEnd,
    rangeLabel: formatRange(start, end),
    compareLabel: `compared to ${formatRange(prevStart, prevEnd)}`,
    buckets,
  };
}

export function isWithinWindow(isoDate: string | null | undefined, start: Date, end: Date): boolean {
  if (!isoDate) return false;
  const ts = new Date(isoDate).getTime();
  if (Number.isNaN(ts)) return false;
  return ts >= start.getTime() && ts <= end.getTime();
}

export function resolveDashboardKind(params: {
  businessTypeId: BusinessTypeId | null | undefined;
  enabledModuleKeys: string[];
  isConfirmed: boolean;
}): DashboardKind {
  const { businessTypeId, enabledModuleKeys, isConfirmed } = params;
  const enabled = new Set(enabledModuleKeys.map((k) => k.toLowerCase()));

  if (isConfirmed && businessTypeId === "laundry" && enabled.has("laundry")) {
    return "laundry";
  }

  if (isConfirmed && businessTypeId === "salon" && enabled.has("salon")) {
    return "salon";
  }

  if (
    isConfirmed &&
    (businessTypeId === "retail" ||
      businessTypeId === "wholesale_distribution" ||
      businessTypeId === "online_sellers") &&
    enabled.has("sales")
  ) {
    return "retail";
  }

  if (isConfirmed && businessTypeId === "real_estate" && enabled.has("crm")) {
    return "crm";
  }

  if (enabled.has("laundry") && !enabled.has("sales")) {
    return "laundry";
  }

  if (enabled.has("sales")) {
    return "retail";
  }

  if (enabled.has("crm") && (businessTypeId === "real_estate" || !businessTypeId)) {
    return "crm";
  }

  return "operations";
}

export function formatCurrencyValue(amount: number, symbol: string): string {
  const rounded = Math.round(amount);
  return `${symbol}${rounded.toLocaleString("en-IN")}`;
}

export function formatDeltaPercent(current: number, previous: number, suffix: string): {
  text: string;
  tone: "success" | "warning" | "neutral";
} {
  if (previous <= 0 && current <= 0) {
    return { text: `0% ${suffix}`, tone: "neutral" };
  }
  if (previous <= 0) {
    return { text: `New ${suffix}`, tone: "success" };
  }
  const pct = ((current - previous) / previous) * 100;
  const sign = pct >= 0 ? "+" : "";
  return {
    text: `${sign}${pct.toFixed(1)}% ${suffix}`,
    tone: pct >= 0 ? "success" : "warning",
  };
}

export function formatTimeShort(isoDate: string | null | undefined): string {
  if (!isoDate) return "Today";
  const d = new Date(isoDate);
  if (Number.isNaN(d.getTime())) return "Today";
  return d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}

export function bucketSeriesByDate<T>(
  items: T[],
  buckets: Array<{ key: string; label: string }>,
  getDate: (item: T) => string | null | undefined,
  getValue: (item: T) => number,
): TrendPoint[] {
  const totals = new Map<string, number>();
  for (const b of buckets) {
    totals.set(b.key, 0);
  }
  for (const item of items) {
    const raw = getDate(item);
    if (!raw) continue;
    const d = new Date(raw);
    if (Number.isNaN(d.getTime())) continue;
    const key = toDateKey(d);
    if (totals.has(key)) {
      totals.set(key, (totals.get(key) ?? 0) + getValue(item));
    }
  }
  return buckets.map((b) => ({
    key: b.key,
    label: b.label,
    value: totals.get(b.key) ?? 0,
  }));
}

export interface LaundryDashboardInputs {
  window: DateRangeWindow;
  symbol: string;
  summary: DashboardSummaryResponse["data"] | undefined;
  salesOrders: SalesOrderItem[];
  invoices: InvoiceItem[];
  payments: PaymentItem[];
  laundryOrders: LaundryOrder[];
  visits: PickupDeliveryVisit[];
  laundryCounts?: {
    requested?: number;
    collected?: number;
    received?: number;
    processing?: number;
    ready?: number;
    urgentOpen?: number;
    overdue?: number;
    exceptions?: number;
    scheduledPickups?: number;
    readyDeliveries?: number;
  };
  hasConnectedWhatsApp: boolean;
}

const SERVICE_CODE_LABELS: Record<string, string> = {
  PL: "Premium Laundry",
  DC: "Dry Cleaning",
  WI: "Wash & Iron",
  WF: "Wash & Fold",
  SI: "Steam Ironing",
};

export function buildLaundryDashboardModel(input: LaundryDashboardInputs) {
  const { window, symbol, summary, salesOrders, invoices, payments, laundryOrders, visits, laundryCounts, hasConnectedWhatsApp } = input;

  const periodSales = salesOrders.filter((o) => o.status !== "CANCELLED" && isWithinWindow(o.createdAt, window.start, window.end));
  const prevSales = salesOrders.filter((o) => o.status !== "CANCELLED" && isWithinWindow(o.createdAt, window.prevStart, window.prevEnd));
  const periodSalesTotal = periodSales.reduce((acc, o) => acc + (o.grandTotal || 0), 0);
  const prevSalesTotal = prevSales.reduce((acc, o) => acc + (o.grandTotal || 0), 0);

  const periodLaundry = laundryOrders.filter((o) => isWithinWindow(o.createdAt, window.start, window.end));
  const prevLaundry = laundryOrders.filter((o) => isWithinWindow(o.createdAt, window.prevStart, window.prevEnd));

  const periodPayments = payments.filter((p) => p.status !== "VOIDED" && isWithinWindow(p.paymentDate || p.createdAt, window.start, window.end));
  const prevPayments = payments.filter((p) => p.status !== "VOIDED" && isWithinWindow(p.paymentDate || p.createdAt, window.prevStart, window.prevEnd));
  const periodPaymentsTotal = periodPayments.reduce((acc, p) => acc + (p.amount || 0), 0);
  const prevPaymentsTotal = prevPayments.reduce((acc, p) => acc + (p.amount || 0), 0);

  const unpaidInvoices = invoices.filter((inv) => inv.status !== "VOID" && inv.paymentStatus !== "PAID" && inv.balanceDue > 0);
  const outstandingTotal = unpaidInvoices.reduce((acc, inv) => acc + (inv.balanceDue || 0), 0);

  const salesDelta = formatDeltaPercent(periodSalesTotal, prevSalesTotal, "vs prev");
  const paymentsDelta = formatDeltaPercent(periodPaymentsTotal, prevPaymentsTotal, "vs prev");
  const orderDiff = periodLaundry.length - prevLaundry.length;

  const kpis: KpiCardData[] = [
    {
      id: "sales",
      label: "Sales",
      value: formatCurrencyValue(periodSalesTotal, symbol),
      subtitle: "Invoiced value",
      badgeText: salesDelta.text,
      badgeTone: salesDelta.tone,
      icon: "currency",
      href: "/sales/orders",
    },
    {
      id: "orders",
      label: "Orders",
      value: String(periodLaundry.length),
      subtitle: `Created ${window.rangeLabel}`,
      badgeText: `${orderDiff >= 0 ? "+" : ""}${orderDiff} vs prev`,
      badgeTone: orderDiff >= 0 ? "success" : "warning",
      icon: "orders",
      href: "/laundry/orders",
    },
    {
      id: "payments",
      label: "Payments received",
      value: formatCurrencyValue(periodPaymentsTotal, symbol),
      subtitle: "UPI, cash & card",
      badgeText: paymentsDelta.text,
      badgeTone: paymentsDelta.tone,
      icon: "payments",
      href: "/sales/payments",
    },
    {
      id: "outstanding",
      label: "Outstanding balance",
      value: formatCurrencyValue(outstandingTotal, symbol),
      subtitle: "All unpaid as of today",
      badgeText: `${unpaidInvoices.length} unpaid`,
      badgeTone: unpaidInvoices.length > 0 ? "warning" : "success",
      icon: "balance",
      href: "/sales/invoices",
    },
  ];

  const salesTrend = bucketSeriesByDate(periodSales, window.buckets, (o) => o.createdAt, (o) => o.grandTotal || 0);
  const ordersTrend = bucketSeriesByDate(periodLaundry, window.buckets, (o) => o.createdAt, () => 1);

  const overdueOrders = laundryCounts?.overdue ?? laundryOrders.filter((o) => o.promisedReturnAt && new Date(o.promisedReturnAt) < new Date() && !["COMPLETED", "CANCELLED"].includes(o.lifecycle)).length;
  const awaitingReply = summary?.inbox.awaitingBusinessReply ?? 0;

  const attentionItems: AttentionItem[] = [
    {
      id: "overdue-orders",
      title: `${overdueOrders} overdue orders`,
      subtitle: "Past promised delivery time",
      actionLabel: "View orders",
      href: "/laundry/orders",
      tone: overdueOrders > 0 ? "danger" : "info",
      icon: "schedule",
    },
    {
      id: "unpaid-invoices",
      title: `${unpaidInvoices.length} unpaid invoices`,
      subtitle: `${formatCurrencyValue(outstandingTotal, symbol)} pending collection`,
      actionLabel: "View invoices",
      href: "/sales/invoices",
      tone: unpaidInvoices.length > 0 ? "warning" : "info",
      icon: "receipt",
    },
    {
      id: "customer-messages",
      title: `${awaitingReply} customer messages`,
      subtitle: hasConnectedWhatsApp ? "Waiting for reply on WhatsApp" : "Connect WhatsApp to sync replies",
      actionLabel: "Reply",
      href: "/inbox",
      tone: awaitingReply > 0 ? "warning" : "info",
      icon: "chat",
    },
  ];

  const pickupVisits = visits.filter((v) => v.type === "PICKUP" && !["COMPLETED", "CANCELLED"].includes(v.status));
  const deliveryVisits = visits.filter((v) => v.type === "DELIVERY" && !["COMPLETED", "CANCELLED"].includes(v.status));

  const mapVisitToRow = (v: PickupDeliveryVisit): WorkRow => ({
    id: v._id,
    customer: v.customer?.displayName || "Customer",
    code: v.visitNumber,
    timeLabel: formatTimeShort(v.scheduledStart),
    statusLabel: v.status === "ASSIGNED" ? "Assigned" : v.status === "DISPATCHED" ? "On the way" : "Scheduled",
    statusTone: v.status === "DISPATCHED" ? "success" : v.status === "ASSIGNED" ? "warning" : "info",
    actionLabel: v.type === "PICKUP" ? "Open pickup" : "Open delivery",
    href: "/pickup-delivery",
  });

  const fallbackPickupRows: WorkRow[] = laundryOrders
    .filter((o) => ["REQUESTED", "COLLECTED", "RECEIVED", "PROCESSING"].includes(o.lifecycle))
    .slice(0, 5)
    .map((o) => ({
      id: o._id,
      customer: o.customer.displayName,
      code: `#${o.orderNumber}`,
      timeLabel: formatTimeShort(o.promisedReturnAt || o.createdAt),
      statusLabel: o.lifecycle === "REQUESTED" ? "New" : o.lifecycle === "PROCESSING" ? "Washing" : "Received",
      statusTone: o.lifecycle === "REQUESTED" ? "info" : "warning",
      actionLabel: "Open order",
      href: "/laundry/orders",
    }));

  const fallbackDeliveryRows: WorkRow[] = laundryOrders
    .filter((o) => ["READY", "PARTIALLY_HANDED_OVER"].includes(o.lifecycle))
    .slice(0, 5)
    .map((o) => ({
      id: o._id,
      customer: o.customer.displayName,
      code: `#${o.orderNumber}`,
      timeLabel: formatTimeShort(o.promisedReturnAt || o.createdAt),
      statusLabel: "Ready",
      statusTone: "success",
      actionLabel: "Handover",
      href: "/laundry/orders",
    }));

  const pickupsRows = pickupVisits.length > 0 ? pickupVisits.slice(0, 5).map(mapVisitToRow) : fallbackPickupRows;
  const deliveriesRows = deliveryVisits.length > 0 ? deliveryVisits.slice(0, 5).map(mapVisitToRow) : fallbackDeliveryRows;

  const statusStrip: StatusStripItem[] = [
    { label: "New", count: periodLaundry.filter((o) => o.lifecycle === "REQUESTED").length, tone: "info" },
    { label: "Washing", count: periodLaundry.filter((o) => ["COLLECTED", "RECEIVED", "PROCESSING"].includes(o.lifecycle)).length, tone: "warning" },
    { label: "Ready", count: periodLaundry.filter((o) => ["READY", "PARTIALLY_HANDED_OVER"].includes(o.lifecycle)).length, tone: "success" },
    { label: "Delivered", count: periodLaundry.filter((o) => o.lifecycle === "COMPLETED").length, tone: "neutral" },
    { label: "Cancelled", count: periodLaundry.filter((o) => o.lifecycle === "CANCELLED").length, tone: "danger" },
  ];

  // Top services from sales order lines or laundry service groups
  const serviceTotals = new Map<string, { amount: number; count: number }>();
  if (periodSales.length > 0) {
    for (const order of periodSales) {
      for (const line of order.lines || []) {
        const name = line.productName || line.variantName || "Laundry Service";
        const cur = serviceTotals.get(name) ?? { amount: 0, count: 0 };
        cur.amount += line.lineTotal || 0;
        cur.count += line.quantity || 1;
        serviceTotals.set(name, cur);
      }
    }
  } else {
    for (const order of periodLaundry) {
      for (const sg of order.serviceGroups || []) {
        const name = SERVICE_CODE_LABELS[sg.code] || sg.code;
        const cur = serviceTotals.get(name) ?? { amount: 0, count: 0 };
        cur.count += sg.garmentCount || sg.billableQuantity || 1;
        serviceTotals.set(name, cur);
      }
    }
  }

  const sortedServices = Array.from(serviceTotals.entries())
    .sort((a, b) => (b[1].amount || b[1].count) - (a[1].amount || a[1].count))
    .slice(0, 4);
  const maxServiceVal = sortedServices[0] ? (sortedServices[0][1].amount || sortedServices[0][1].count || 1) : 1;

  const topBreakdown: TopBreakdownItem[] = sortedServices.map(([name, val], idx) => ({
    name,
    valueLabel: val.amount > 0 ? formatCurrencyValue(val.amount, symbol) : `${val.count} items`,
    percent: Math.max(8, Math.round(((val.amount || val.count) / maxServiceVal) * 100)),
    tone: idx < 2 ? "primary" : "secondary",
  }));

  const recentOrdersRows = laundryOrders.slice(0, 5).map((o) => {
    const firstService = o.serviceGroups?.[0]?.code ? SERVICE_CODE_LABELS[o.serviceGroups[0].code] || o.serviceGroups[0].code : "Laundry";
    return {
      id: o._id,
      code: `#${o.orderNumber}`,
      customer: o.customer.displayName,
      detail: firstService,
      statusLabel: o.lifecycle === "REQUESTED" ? "New" : o.lifecycle === "COMPLETED" ? "Delivered" : o.lifecycle === "READY" ? "Ready" : "Washing",
      statusTone: (o.lifecycle === "REQUESTED" ? "info" : o.lifecycle === "READY" ? "success" : o.lifecycle === "COMPLETED" ? "neutral" : "warning") as WorkRow["statusTone"],
      amountLabel: o.priority === "URGENT" ? "Urgent" : o.pricingStatus,
    };
  });

  return {
    kpis,
    salesTrend,
    ordersTrend,
    salesTotal: periodSalesTotal,
    ordersTotal: periodLaundry.length,
    attentionItems,
    workTabs: [
      { key: "pickups", label: `Pickups (${pickupsRows.length})`, rows: pickupsRows },
      { key: "deliveries", label: `Deliveries (${deliveriesRows.length})`, rows: deliveriesRows },
    ],
    statusStrip,
    topBreakdownTitle: "Top services",
    topBreakdownTotalLabel: periodSalesTotal > 0 ? `${formatCurrencyValue(periodSalesTotal, symbol)} total` : `${periodLaundry.length} orders`,
    topBreakdown,
    recentOrdersRows,
  };
}


export interface RetailDashboardInputs {
  window: DateRangeWindow;
  symbol: string;
  summary: DashboardSummaryResponse["data"] | undefined;
  salesOrders: SalesOrderItem[];
  invoices: InvoiceItem[];
  payments: PaymentItem[];
  inventoryLevels: InventoryLevelItem[];
  hasInventory: boolean;
  hasConnectedWhatsApp: boolean;
}

export function buildRetailDashboardModel(input: RetailDashboardInputs) {
  const { window, symbol, summary, salesOrders, invoices, payments, inventoryLevels, hasInventory, hasConnectedWhatsApp } = input;

  const periodOrders = salesOrders.filter((o) => o.status !== "CANCELLED" && isWithinWindow(o.createdAt, window.start, window.end));
  const prevOrders = salesOrders.filter((o) => o.status !== "CANCELLED" && isWithinWindow(o.createdAt, window.prevStart, window.prevEnd));
  const periodSalesTotal = periodOrders.reduce((acc, o) => acc + (o.grandTotal || 0), 0);
  const prevSalesTotal = prevOrders.reduce((acc, o) => acc + (o.grandTotal || 0), 0);

  const periodPayments = payments.filter((p) => p.status !== "VOIDED" && isWithinWindow(p.paymentDate || p.createdAt, window.start, window.end));
  const prevPayments = payments.filter((p) => p.status !== "VOIDED" && isWithinWindow(p.paymentDate || p.createdAt, window.prevStart, window.prevEnd));
  const periodPaymentsTotal = periodPayments.reduce((acc, p) => acc + (p.amount || 0), 0);
  const prevPaymentsTotal = prevPayments.reduce((acc, p) => acc + (p.amount || 0), 0);

  const unpaidInvoices = invoices.filter((inv) => inv.status !== "VOID" && inv.paymentStatus !== "PAID" && inv.balanceDue > 0);
  const outstandingTotal = unpaidInvoices.reduce((acc, inv) => acc + (inv.balanceDue || 0), 0);

  const salesDelta = formatDeltaPercent(periodSalesTotal, prevSalesTotal, "vs prev");
  const paymentsDelta = formatDeltaPercent(periodPaymentsTotal, prevPaymentsTotal, "vs prev");
  const orderDiff = periodOrders.length - prevOrders.length;

  const kpis: KpiCardData[] = [
    {
      id: "sales",
      label: "Sales",
      value: formatCurrencyValue(periodSalesTotal, symbol),
      subtitle: "Invoiced value",
      badgeText: salesDelta.text,
      badgeTone: salesDelta.tone,
      icon: "currency",
      href: "/sales/orders",
    },
    {
      id: "orders",
      label: "Orders",
      value: String(periodOrders.length),
      subtitle: `Bills ${window.rangeLabel}`,
      badgeText: `${orderDiff >= 0 ? "+" : ""}${orderDiff} vs prev`,
      badgeTone: orderDiff >= 0 ? "success" : "warning",
      icon: "orders",
      href: "/sales/orders",
    },
    {
      id: "payments",
      label: "Payments received",
      value: formatCurrencyValue(periodPaymentsTotal, symbol),
      subtitle: "UPI, cash & card",
      badgeText: paymentsDelta.text,
      badgeTone: paymentsDelta.tone,
      icon: "payments",
      href: "/sales/payments",
    },
    {
      id: "outstanding",
      label: "Outstanding balance",
      value: formatCurrencyValue(outstandingTotal, symbol),
      subtitle: "All unpaid as of today",
      badgeText: `${unpaidInvoices.length} unpaid`,
      badgeTone: unpaidInvoices.length > 0 ? "warning" : "success",
      icon: "balance",
      href: "/sales/invoices",
    },
  ];

  const salesTrend = bucketSeriesByDate(periodOrders, window.buckets, (o) => o.createdAt, (o) => o.grandTotal || 0);
  const ordersTrend = bucketSeriesByDate(periodOrders, window.buckets, (o) => o.createdAt, () => 1);

  const pendingOrdersCount = summary?.commerce?.pendingOrdersCount ?? salesOrders.filter((o) => o.status === "DRAFT" || o.status === "CONFIRMED").length;
  const awaitingReply = summary?.inbox.awaitingBusinessReply ?? 0;

  const attentionItems: AttentionItem[] = [
    {
      id: "pending-orders",
      title: `${pendingOrdersCount} pending orders`,
      subtitle: "Pending dispatch & packing",
      actionLabel: "View orders",
      href: "/sales/orders",
      tone: pendingOrdersCount > 0 ? "danger" : "info",
      icon: "schedule",
    },
    {
      id: "unpaid-invoices",
      title: `${unpaidInvoices.length} unpaid invoices`,
      subtitle: `${formatCurrencyValue(outstandingTotal, symbol)} khata & credit`,
      actionLabel: "View invoices",
      href: "/sales/invoices",
      tone: unpaidInvoices.length > 0 ? "warning" : "info",
      icon: "receipt",
    },
    {
      id: "customer-messages",
      title: `${awaitingReply} customer messages`,
      subtitle: hasConnectedWhatsApp ? "Stock & delivery enquiries" : "Connect WhatsApp to sync replies",
      actionLabel: "Reply",
      href: "/inbox",
      tone: awaitingReply > 0 ? "warning" : "info",
      icon: "chat",
    },
  ];

  const toPackRows: WorkRow[] = salesOrders
    .filter((o) => o.status === "DRAFT" || o.status === "CONFIRMED")
    .slice(0, 5)
    .map((o) => ({
      id: o._id,
      customer: o.customer?.displayName || "Customer",
      code: `#${o.orderId}`,
      timeLabel: formatTimeShort(o.createdAt),
      statusLabel: o.status === "DRAFT" ? "New" : "Packing",
      statusTone: o.status === "DRAFT" ? "info" : "warning",
      actionLabel: o.status === "DRAFT" ? "Pack order" : "Mark ready",
      href: "/sales/orders",
    }));

  const readyDispatchRows: WorkRow[] = salesOrders
    .filter((o) => o.status === "CONFIRMED" || o.status === "FULFILLED")
    .slice(0, 5)
    .map((o) => ({
      id: o._id,
      customer: o.customer?.displayName || "Customer",
      code: `#${o.orderId}`,
      timeLabel: formatTimeShort(o.fulfilledAt || o.confirmedAt || o.createdAt),
      statusLabel: o.status === "FULFILLED" ? "Completed" : "Ready",
      statusTone: o.status === "FULFILLED" ? "neutral" : "success",
      actionLabel: o.status === "FULFILLED" ? "View bill" : "Dispatch",
      href: "/sales/orders",
    }));

  const allInPeriod = salesOrders.filter((o) => isWithinWindow(o.createdAt, window.start, window.end));
  const statusStrip: StatusStripItem[] = [
    { label: "New", count: allInPeriod.filter((o) => o.status === "DRAFT").length, tone: "info" },
    { label: "Packing", count: allInPeriod.filter((o) => o.status === "CONFIRMED").length, tone: "warning" },
    { label: "Completed", count: allInPeriod.filter((o) => o.status === "FULFILLED").length, tone: "success" },
    { label: "Cancelled", count: allInPeriod.filter((o) => o.status === "CANCELLED").length, tone: "danger" },
  ];

  const productTotals = new Map<string, number>();
  for (const order of periodOrders) {
    for (const line of order.lines || []) {
      const name = line.productName || line.variantName || "Product";
      productTotals.set(name, (productTotals.get(name) ?? 0) + (line.lineTotal || 0));
    }
  }
  const sortedProducts = Array.from(productTotals.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 4);
  const maxProductVal = sortedProducts[0]?.[1] || 1;

  const topBreakdown: TopBreakdownItem[] = sortedProducts.map(([name, val], idx) => ({
    name,
    valueLabel: formatCurrencyValue(val, symbol),
    percent: Math.max(8, Math.round((val / maxProductVal) * 100)),
    tone: idx < 2 ? "primary" : "secondary",
  }));

  const lowStockRows = hasInventory
    ? [...inventoryLevels]
        .sort((a, b) => a.available - b.available)
        .slice(0, 4)
        .map((lvl) => {
          const prodName = lvl.inventoryItemId?.productVariantId?.productId?.name || lvl.inventoryItemId?.productVariantId?.name || "Item";
          const unit = lvl.inventoryItemId?.productVariantId?.unitId?.code || "units";
          const isCritical = lvl.available <= 0 || lvl.onHand <= 0;
          const isLow = !isCritical && (lvl.isLowStock || lvl.available <= lvl.reorderPoint);
          return {
            id: lvl._id,
            name: prodName,
            stockLabel: `${lvl.available} ${unit}`,
            statusLabel: isCritical ? "Critical" : isLow ? "Low stock" : "Healthy",
            statusTone: (isCritical ? "danger" : isLow ? "warning" : "success") as WorkRow["statusTone"],
            actionLabel: isCritical || isLow ? "Reorder" : "View batch",
          };
        })
    : [];

  const recentOrdersRows = salesOrders.slice(0, 5).map((o) => ({
    id: o._id,
    code: `#${o.orderId}`,
    customer: o.customer?.displayName || "Customer",
    detail: o.lines?.[0]?.productName || `${o.lines?.length ?? 0} items`,
    statusLabel: o.status === "DRAFT" ? "New" : o.status === "CONFIRMED" ? "Packing" : o.status === "FULFILLED" ? "Completed" : "Cancelled",
    statusTone: (o.status === "DRAFT" ? "info" : o.status === "CONFIRMED" ? "warning" : o.status === "FULFILLED" ? "success" : "danger") as WorkRow["statusTone"],
    amountLabel: formatCurrencyValue(o.grandTotal || 0, symbol),
  }));

  return {
    kpis,
    salesTrend,
    ordersTrend,
    salesTotal: periodSalesTotal,
    ordersTotal: periodOrders.length,
    attentionItems,
    workTabs: [
      { key: "packing", label: `To pack (${toPackRows.length})`, rows: toPackRows },
      { key: "dispatch", label: `Ready for dispatch (${readyDispatchRows.length})`, rows: readyDispatchRows },
    ],
    statusStrip,
    topBreakdownTitle: "Top products",
    topBreakdownTotalLabel: `${formatCurrencyValue(periodSalesTotal, symbol)} total`,
    topBreakdown,
    lowStockRows,
    recentOrdersRows,
  };
}


export function buildCrmDashboardModel(input: {
  window: DateRangeWindow;
  symbol: string;
  summary: DashboardSummaryResponse["data"] | undefined;
  leads: LeadRecord[];
  deals: DealRecord[];
  hasConnectedWhatsApp: boolean;
}) {
  const { window, symbol, summary, leads, deals, hasConnectedWhatsApp } = input;
  const periodLeads = leads.filter((l) => isWithinWindow(l.createdAt, window.start, window.end));
  const prevLeads = leads.filter((l) => isWithinWindow(l.createdAt, window.prevStart, window.prevEnd));
  const periodDeals = deals.filter((d) => isWithinWindow(d.createdAt, window.start, window.end));
  const pipelineValue = deals
    .filter((d) => d.status === "OPEN")
    .reduce((acc, d) => acc + (d.value || 0), 0);
  const periodPipelineValue = periodDeals.reduce((acc, d) => acc + (d.value || 0), 0);

  const dueTasks = (summary?.tasks.dueToday ?? 0) + (summary?.tasks.overdue ?? 0);
  const leadDiff = periodLeads.length - prevLeads.length;

  const kpis: KpiCardData[] = [
    {
      id: "pipeline",
      label: "Open pipeline",
      value: formatCurrencyValue(pipelineValue, symbol),
      subtitle: "Active deal value",
      badgeText: `${deals.filter((d) => d.status === "OPEN").length} open`,
      badgeTone: "neutral",
      icon: "currency",
      href: "/deals",
    },
    {
      id: "leads",
      label: "New leads",
      value: String(periodLeads.length),
      subtitle: `Added ${window.rangeLabel}`,
      badgeText: `${leadDiff >= 0 ? "+" : ""}${leadDiff} vs prev`,
      badgeTone: leadDiff >= 0 ? "success" : "warning",
      icon: "leads",
      href: "/leads",
    },
    {
      id: "chats",
      label: "Unanswered chats",
      value: String(summary?.inbox.awaitingBusinessReply ?? 0),
      subtitle: `${summary?.snapshot.unreadConversations ?? 0} unread`,
      icon: "chats",
      href: "/inbox",
    },
    {
      id: "tasks",
      label: "Follow-ups due",
      value: String(dueTasks),
      subtitle: (summary?.tasks.overdue ?? 0) > 0 ? `${summary?.tasks.overdue} overdue` : "On schedule",
      badgeTone: (summary?.tasks.overdue ?? 0) > 0 ? "warning" : "success",
      icon: "tasks",
      href: "/tasks",
    },
  ];

  const salesTrend = bucketSeriesByDate(periodDeals, window.buckets, (d) => d.createdAt, (d) => d.value || 0);
  const ordersTrend = bucketSeriesByDate(periodLeads, window.buckets, (l) => l.createdAt, () => 1);

  const attentionItems: AttentionItem[] = [
    {
      id: "overdue-tasks",
      title: `${summary?.tasks.overdue ?? 0} overdue follow-ups`,
      subtitle: "Scheduled customer reminders",
      actionLabel: "View tasks",
      href: "/tasks",
      tone: (summary?.tasks.overdue ?? 0) > 0 ? "danger" : "info",
      icon: "schedule",
    },
    {
      id: "customer-messages",
      title: `${summary?.inbox.awaitingBusinessReply ?? 0} customer messages`,
      subtitle: hasConnectedWhatsApp ? "Waiting for reply on WhatsApp" : "Connect WhatsApp to sync replies",
      actionLabel: "Reply",
      href: "/inbox",
      tone: (summary?.inbox.awaitingBusinessReply ?? 0) > 0 ? "warning" : "info",
      icon: "chat",
    },
  ];

  const newLeadRows: WorkRow[] = leads.slice(0, 5).map((l) => ({
    id: l._id,
    customer: l.title,
    code: l.leadSource || "Direct",
    timeLabel: formatTimeShort(l.createdAt),
    statusLabel: l.status,
    statusTone: l.status === "QUALIFIED" || l.status === "CONVERTED" ? "success" : l.status === "LOST" ? "danger" : "info",
    actionLabel: "Open lead",
    href: "/leads",
  }));

  const activeDealRows: WorkRow[] = deals
    .filter((d) => d.status === "OPEN")
    .slice(0, 5)
    .map((d) => ({
      id: d._id,
      customer: d.title,
      code: d.value ? formatCurrencyValue(d.value, symbol) : "—",
      timeLabel: formatTimeShort(d.createdAt),
      statusLabel: d.status,
      statusTone: "warning",
      actionLabel: "Open deal",
      href: "/deals",
    }));

  const statusStrip: StatusStripItem[] = [
    { label: "New", count: periodLeads.filter((l) => l.status === "NEW").length, tone: "info" },
    { label: "Contacted", count: periodLeads.filter((l) => l.status === "CONTACTED").length, tone: "warning" },
    { label: "Qualified", count: periodLeads.filter((l) => l.status === "QUALIFIED").length, tone: "success" },
    { label: "Converted", count: periodLeads.filter((l) => l.status === "CONVERTED").length, tone: "neutral" },
    { label: "Lost", count: periodLeads.filter((l) => l.status === "LOST").length, tone: "danger" },
  ];

  const sourceTotals = new Map<string, number>();
  for (const l of periodLeads) {
    const src = l.leadSource?.trim() || "Direct";
    sourceTotals.set(src, (sourceTotals.get(src) ?? 0) + 1);
  }
  const sortedSources = Array.from(sourceTotals.entries()).sort((a, b) => b[1] - a[1]).slice(0, 4);
  const maxSrc = sortedSources[0]?.[1] || 1;
  const topBreakdown: TopBreakdownItem[] = sortedSources.map(([name, count], idx) => ({
    name,
    valueLabel: `${count} leads`,
    percent: Math.max(8, Math.round((count / maxSrc) * 100)),
    tone: idx < 2 ? "primary" : "secondary",
  }));

  const recentOrdersRows = leads.slice(0, 5).map((l) => ({
    id: l._id,
    code: l.leadSource || "Lead",
    customer: l.title,
    detail: l.notes || "Enquiry",
    statusLabel: l.status,
    statusTone: (l.status === "QUALIFIED" || l.status === "CONVERTED" ? "success" : l.status === "LOST" ? "danger" : "info") as WorkRow["statusTone"],
    amountLabel: l.value ? formatCurrencyValue(l.value, symbol) : "—",
  }));

  return {
    kpis,
    salesTrend,
    ordersTrend,
    salesTotal: periodPipelineValue,
    ordersTotal: periodLeads.length,
    attentionItems,
    workTabs: [
      { key: "leads", label: `New leads (${newLeadRows.length})`, rows: newLeadRows },
      { key: "deals", label: `Active deals (${activeDealRows.length})`, rows: activeDealRows },
    ],
    statusStrip,
    topBreakdownTitle: "Lead sources",
    topBreakdownTotalLabel: `${periodLeads.length} leads`,
    topBreakdown,
    recentOrdersRows,
  };
}

export interface SalonDashboardInputs {
  window: DateRangeWindow;
  symbol: string;
  summary: DashboardSummaryResponse["data"] | undefined;
  invoices: InvoiceItem[];
  payments: PaymentItem[];
  appointments: SalonAppointment[];
  readiness?: SalonReadiness | null;
  hasConnectedWhatsApp: boolean;
}

export function buildSalonDashboardModel(input: SalonDashboardInputs) {
  const { window, symbol, summary, invoices, payments, appointments, readiness, hasConnectedWhatsApp } = input;

  const apptDate = (a: SalonAppointment) => a.startAt || a.createdAt;
  const periodAppts = appointments.filter((a) => isWithinWindow(apptDate(a), window.start, window.end));
  const prevAppts = appointments.filter((a) => isWithinWindow(apptDate(a), window.prevStart, window.prevEnd));

  const periodPayments = payments.filter((p) => p.status !== "VOIDED" && isWithinWindow(p.paymentDate || p.createdAt, window.start, window.end));
  const prevPayments = payments.filter((p) => p.status !== "VOIDED" && isWithinWindow(p.paymentDate || p.createdAt, window.prevStart, window.prevEnd));
  const periodPaymentsTotal = periodPayments.reduce((acc, p) => acc + (p.amount || 0), 0);
  const prevPaymentsTotal = prevPayments.reduce((acc, p) => acc + (p.amount || 0), 0);

  const periodInvoices = invoices.filter((inv) => inv.status !== "VOID" && isWithinWindow(inv.issuedAt || inv.createdAt, window.start, window.end));
  const unpaidInvoices = invoices.filter((inv) => inv.status !== "VOID" && inv.paymentStatus !== "PAID" && inv.balanceDue > 0);
  const outstandingTotal = unpaidInvoices.reduce((acc, inv) => acc + (inv.balanceDue || 0), 0);

  const periodTipsTotal = periodAppts
    .filter((a) => !a.tipReversedAt && (a.tipAmount || 0) > 0)
    .reduce((acc, a) => acc + (a.tipAmount || 0), 0);
  const unpaidTipsCount = appointments.filter((a) => !a.tipReversedAt && (a.tipAmount || 0) > 0 && !a.tipPaidOutAt).length;

  const paymentsDelta = formatDeltaPercent(periodPaymentsTotal, prevPaymentsTotal, "vs prev");
  const visitDiff = periodAppts.length - prevAppts.length;
  const completedCount = periodAppts.filter((a) => a.status === "COMPLETED").length;

  const kpis: KpiCardData[] = [
    {
      id: "salon-money",
      label: "Money collected",
      value: formatCurrencyValue(periodPaymentsTotal, symbol),
      subtitle: "Cash, UPI & card",
      badgeText: paymentsDelta.text,
      badgeTone: paymentsDelta.tone,
      icon: "currency",
      href: "/salon/reports",
    },
    {
      id: "salon-visits",
      label: "Visits & bookings",
      value: String(periodAppts.length),
      subtitle: `${completedCount} done in period`,
      badgeText: `${visitDiff >= 0 ? "+" : ""}${visitDiff} vs prev`,
      badgeTone: visitDiff >= 0 ? "success" : "warning",
      icon: "orders",
      href: "/salon",
    },
    {
      id: "salon-unpaid",
      label: "Pending bills",
      value: formatCurrencyValue(outstandingTotal, symbol),
      subtitle: "Unpaid customer bills",
      badgeText: `${unpaidInvoices.length} unpaid`,
      badgeTone: unpaidInvoices.length > 0 ? "warning" : "success",
      icon: "balance",
      href: "/sales/invoices",
    },
    {
      id: "salon-tips",
      label: "Tips for staff",
      value: formatCurrencyValue(periodTipsTotal, symbol),
      subtitle: unpaidTipsCount > 0 ? `${unpaidTipsCount} not paid to staff` : "All tips settled",
      badgeText: unpaidTipsCount > 0 ? "Pay staff" : "All clear",
      badgeTone: unpaidTipsCount > 0 ? "warning" : "success",
      icon: "payments",
      href: "/salon/reports",
    },
  ];

  const salesTrend = bucketSeriesByDate(
    periodPayments.length > 0 ? periodPayments : periodInvoices,
    window.buckets,
    (x: PaymentItem | InvoiceItem) => ("paymentDate" in x ? x.paymentDate || x.createdAt : x.issuedAt || x.createdAt),
    (x: PaymentItem | InvoiceItem) => ("grandTotal" in x ? x.grandTotal || 0 : x.amount || 0),
  );
  const ordersTrend = bucketSeriesByDate(periodAppts, window.buckets, apptDate, () => 1);

  const waitingAppts = appointments.filter((a) => a.status === "WAITING");
  const awaitingReply = summary?.inbox.awaitingBusinessReply ?? 0;

  const attentionItems: AttentionItem[] = [
    ...(readiness && !readiness.readyForCounter
      ? [
          {
            id: "salon-setup",
            title: "Finish salon setup",
            subtitle: readiness.missingForCounter[0] || "Add services & stylists to start",
            actionLabel: "Setup now",
            href: "/salon/settings",
            tone: "danger" as const,
            icon: "inventory" as const,
          },
        ]
      : []),
    {
      id: "salon-waiting",
      title: `${waitingAppts.length} waiting right now`,
      subtitle: waitingAppts.length > 0 ? "Walk-in customers need a chair" : "No one is waiting right now",
      actionLabel: "Open queue",
      href: "/salon",
      tone: waitingAppts.length > 0 ? "warning" : "info",
      icon: "schedule",
    },
    {
      id: "salon-unpaid-bills",
      title: `${unpaidInvoices.length} unpaid bills`,
      subtitle: `${formatCurrencyValue(outstandingTotal, symbol)} to collect`,
      actionLabel: "Collect",
      href: "/sales/invoices",
      tone: unpaidInvoices.length > 0 ? "warning" : "info",
      icon: "receipt",
    },
    {
      id: "salon-chats",
      title: `${awaitingReply} customer messages`,
      subtitle: hasConnectedWhatsApp ? "Waiting for your reply" : "Connect WhatsApp for auto-reminders",
      actionLabel: "Reply",
      href: "/inbox",
      tone: awaitingReply > 0 ? "warning" : "info",
      icon: "chat",
    },
  ];

  const salonStatusLabel = (status: SalonAppointment["status"]): { label: string; tone: WorkRow["statusTone"] } => {
    if (status === "WAITING") return { label: "Waiting", tone: "warning" };
    if (status === "CONFIRMED") return { label: "Booked", tone: "info" };
    if (status === "CHECKED_IN") return { label: "In Chair", tone: "warning" };
    if (status === "IN_SERVICE") return { label: "Working", tone: "success" };
    if (status === "COMPLETED") return { label: "Done", tone: "neutral" };
    if (status === "CANCELLED") return { label: "Cancelled", tone: "danger" };
    return { label: "Did Not Come", tone: "danger" };
  };

  const toWorkRow = (a: SalonAppointment, actionLabel: string): WorkRow => {
    const st = salonStatusLabel(a.status);
    return {
      id: a._id,
      customer: a.attendeeName || a.customerName,
      code: a.assignedMemberName || "Any stylist",
      timeLabel: a.startAt ? formatTimeShort(a.startAt) : "Walk-in",
      statusLabel: st.label,
      statusTone: st.tone,
      actionLabel,
      href: "/salon",
    };
  };

  const waitingRows = waitingAppts.slice(0, 6).map((a) => toWorkRow(a, "Seat now"));
  const upcomingRows = appointments
    .filter((a) => ["CONFIRMED", "CHECKED_IN", "IN_SERVICE"].includes(a.status))
    .slice(0, 6)
    .map((a) => toWorkRow(a, a.status === "CONFIRMED" ? "Mark arrived" : a.status === "CHECKED_IN" ? "Start work" : "Finish"));

  const statusStrip: StatusStripItem[] = [
    { label: "Waiting", count: periodAppts.filter((a) => a.status === "WAITING").length, tone: "warning" },
    { label: "Booked", count: periodAppts.filter((a) => a.status === "CONFIRMED").length, tone: "info" },
    { label: "Working", count: periodAppts.filter((a) => a.status === "CHECKED_IN" || a.status === "IN_SERVICE").length, tone: "success" },
    { label: "Done", count: completedCount, tone: "neutral" },
    { label: "Cancelled", count: periodAppts.filter((a) => a.status === "CANCELLED" || a.status === "NO_SHOW").length, tone: "danger" },
  ];

  const svcTotals = new Map<string, { amount: number; count: number }>();
  for (const a of periodAppts) {
    if (a.status === "CANCELLED" || a.status === "NO_SHOW") continue;
    for (const line of a.services || []) {
      if (line.lineStatus === "REMOVED") continue;
      const key = line.variantName ? `${line.name} (${line.variantName})` : line.name;
      const cur = svcTotals.get(key) ?? { amount: 0, count: 0 };
      cur.amount += line.unitPrice || 0;
      cur.count += 1;
      svcTotals.set(key, cur);
    }
  }
  const sortedSvcs = Array.from(svcTotals.entries()).sort((a, b) => b[1].amount - a[1].amount).slice(0, 5);
  const maxSvc = sortedSvcs[0]?.[1].amount || 1;
  const topBreakdown: TopBreakdownItem[] = sortedSvcs.map(([name, v], idx) => ({
    name: `${name} (${v.count})`,
    valueLabel: formatCurrencyValue(v.amount, symbol),
    percent: Math.max(10, Math.round((v.amount / maxSvc) * 100)),
    tone: idx < 2 ? "primary" : "secondary",
  }));

  const recentOrdersRows = appointments.slice(0, 6).map((a) => {
    const st = salonStatusLabel(a.status);
    const activeLines = (a.services || []).filter((l) => l.lineStatus !== "REMOVED");
    const total = activeLines.reduce((sum, l) => sum + (l.unitPrice || 0), 0);
    return {
      id: a._id,
      code: `#${a.appointmentNumber}`,
      customer: a.attendeeName || a.customerName,
      detail: activeLines.map((l) => l.name).join(", ") || "Service",
      statusLabel: st.label,
      statusTone: st.tone,
      amountLabel: total > 0 ? formatCurrencyValue(total, symbol) : "—",
    };
  });

  return {
    kpis,
    salesTrend,
    ordersTrend,
    salesTotal: periodPaymentsTotal,
    ordersTotal: periodAppts.length,
    attentionItems,
    workTabs: [
      { key: "waiting", label: `Waiting queue (${waitingRows.length})`, rows: waitingRows },
      { key: "active", label: `Booked & in chair (${upcomingRows.length})`, rows: upcomingRows },
    ],
    statusStrip,
    topBreakdownTitle: "Most popular services",
    topBreakdownTotalLabel: `${formatCurrencyValue(periodPaymentsTotal, symbol)} earned`,
    topBreakdown,
    recentOrdersRows,
  };
}
