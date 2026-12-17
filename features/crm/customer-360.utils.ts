export interface Customer360Data {
  recordType: "Person" | "Company";
  record: Record<string, any>;
  linkedEntities: {
    people: any[];
    companies: any[];
    contacts: any[];
  };
  deals: {
    items: any[];
    totalOpenValue: number;
    openCount: number;
    wonCount: number;
    lostCount: number;
  };
  leads: {
    items: any[];
    totalCount: number;
    openCount: number;
  };
  tasks: {
    items: any[];
    pendingCount: number;
    overdueCount: number;
  };
  timeline: {
    activities: any[];
    totalCount: number;
  };
  communication: {
    conversations: any[];
    totalUnreadCount: number;
    lastContactedAt: string | null;
    activeChannels: string[];
  };
  sales: {
    summary: {
      totalOrders: number;
      totalInvoiced: number;
      totalPaid: number;
      balanceDue: number;
      lastOrderAt: string | null;
    };
    orders: Array<{
      _id: string;
      kind: "LAUNDRY" | "SALES";
      orderNumber: string;
      status: string;
      grandTotal: number | null;
      paymentStatus?: string | null;
      salesOrderId?: string | null;
      createdAt: string;
    }>;
    invoices: any[];
    quotes: any[];
    payments: any[];
  };
}

/**
 * Safely unwraps `{ success: true, data: Customer360Data }` or direct `Customer360Data`
 * responses and guarantees all nested arrays and counters are initialized.
 */
export function normalizeCustomer360Response(
  raw: unknown,
  fallbackRecordType: "Person" | "Company" = "Person",
): Customer360Data {
  const unwrapped: Record<string, any> =
    raw &&
    typeof raw === "object" &&
    "data" in (raw as Record<string, any>) &&
    (raw as Record<string, any>).data &&
    typeof (raw as Record<string, any>).data === "object" &&
    !Array.isArray((raw as Record<string, any>).data)
      ? (raw as Record<string, any>).data
      : (raw as Record<string, any>) || {};

  const recordType: "Person" | "Company" =
    unwrapped.recordType === "Company" || unwrapped.recordType === "Person"
      ? unwrapped.recordType
      : fallbackRecordType;

  const record =
    unwrapped.record && typeof unwrapped.record === "object" ? unwrapped.record : {};

  const rawLinked =
    unwrapped.linkedEntities && typeof unwrapped.linkedEntities === "object"
      ? unwrapped.linkedEntities
      : {};

  const rawDeals =
    unwrapped.deals && typeof unwrapped.deals === "object" ? unwrapped.deals : {};

  const rawLeads =
    unwrapped.leads && typeof unwrapped.leads === "object" ? unwrapped.leads : {};

  const rawTasks =
    unwrapped.tasks && typeof unwrapped.tasks === "object" ? unwrapped.tasks : {};

  const rawTimeline =
    unwrapped.timeline && typeof unwrapped.timeline === "object" ? unwrapped.timeline : {};

  const rawComm =
    unwrapped.communication && typeof unwrapped.communication === "object"
      ? unwrapped.communication
      : {};

  const rawSales =
    unwrapped.sales && typeof unwrapped.sales === "object" ? unwrapped.sales : {};
  const rawSalesSummary =
    rawSales.summary && typeof rawSales.summary === "object" ? rawSales.summary : {};

  return {
    recordType,
    record,
    linkedEntities: {
      people: Array.isArray(rawLinked.people) ? rawLinked.people : [],
      companies: Array.isArray(rawLinked.companies) ? rawLinked.companies : [],
      contacts: Array.isArray(rawLinked.contacts) ? rawLinked.contacts : [],
    },
    deals: {
      items: Array.isArray(rawDeals.items) ? rawDeals.items : [],
      totalOpenValue: Number(rawDeals.totalOpenValue) || 0,
      openCount: Number(rawDeals.openCount) || 0,
      wonCount: Number(rawDeals.wonCount) || 0,
      lostCount: Number(rawDeals.lostCount) || 0,
    },
    leads: {
      items: Array.isArray(rawLeads.items) ? rawLeads.items : [],
      totalCount: Number(rawLeads.totalCount) || 0,
      openCount: Number(rawLeads.openCount) || 0,
    },
    tasks: {
      items: Array.isArray(rawTasks.items) ? rawTasks.items : [],
      pendingCount: Number(rawTasks.pendingCount) || 0,
      overdueCount: Number(rawTasks.overdueCount) || 0,
    },
    timeline: {
      activities: Array.isArray(rawTimeline.activities) ? rawTimeline.activities : [],
      totalCount: Number(rawTimeline.totalCount) || 0,
    },
    communication: {
      conversations: Array.isArray(rawComm.conversations) ? rawComm.conversations : [],
      totalUnreadCount: Number(rawComm.totalUnreadCount) || 0,
      lastContactedAt:
        typeof rawComm.lastContactedAt === "string" ? rawComm.lastContactedAt : null,
      activeChannels: Array.isArray(rawComm.activeChannels) ? rawComm.activeChannels : [],
    },
    sales: {
      summary: {
        totalOrders: Number(rawSalesSummary.totalOrders) || 0,
        totalInvoiced: Number(rawSalesSummary.totalInvoiced) || 0,
        totalPaid: Number(rawSalesSummary.totalPaid) || 0,
        balanceDue: Number(rawSalesSummary.balanceDue) || 0,
        lastOrderAt:
          typeof rawSalesSummary.lastOrderAt === "string" ? rawSalesSummary.lastOrderAt : null,
      },
      orders: Array.isArray(rawSales.orders) ? rawSales.orders : [],
      invoices: Array.isArray(rawSales.invoices) ? rawSales.invoices : [],
      quotes: Array.isArray(rawSales.quotes) ? rawSales.quotes : [],
      payments: Array.isArray(rawSales.payments) ? rawSales.payments : [],
    },
  };
}

export const CUSTOMER_SOURCES = [
  "Social",
  "Instagram",
  "Facebook",
  "WhatsApp",
  "Google",
  "Website",
  "Referral",
  "Walk-in",
  "Ads",
  "Other",
] as const;

export function toDateInput(val?: string | null): string {
  if (!val) return "";
  const d = new Date(val);
  return Number.isNaN(d.getTime()) ? "" : d.toISOString().slice(0, 10);
}

export function isDeliveryReceiptActivity(act: { description?: string } | null | undefined): boolean {
  return /^Message status changed to (read|delivered|sent)$/i.test((act?.description || "").trim());
}

export function buildAvailableCustomerSources(peopleDirectory: Array<{ source?: string | null }>): string[] {
  return Array.from(
    new Set([
      ...CUSTOMER_SOURCES.filter((s) => s !== "Other"),
      ...peopleDirectory.map((p) => p.source?.trim()).filter((s): s is string => Boolean(s)),
    ]),
  );
}

export function deriveCustomerProfileSummary(normalizedData: Customer360Data) {
  const { record, timeline } = normalizedData;
  const displayName =
    record?.name ||
    record?.displayName ||
    `${record?.firstName || ""} ${record?.lastName || ""}`.trim() ||
    "Customer";

  const primaryEmail =
    record?.email || (Array.isArray(record?.emails) ? record.emails[0]?.email : undefined);

  const primaryPhone =
    record?.phone || (Array.isArray(record?.phones) ? record.phones[0]?.phone : undefined);

  const companyName =
    record?.companyName ||
    (Array.isArray(normalizedData.linkedEntities?.companies)
      ? normalizedData.linkedEntities.companies[0]?.name
      : undefined);

  const friendlySource =
    record?.source === "contact_conversion" ? "WhatsApp" : record?.source || "";

  const allActivities = Array.isArray(timeline?.activities) ? timeline.activities : [];
  const receiptCount = allActivities.filter(isDeliveryReceiptActivity).length;

  return {
    displayName,
    primaryEmail,
    primaryPhone,
    companyName,
    friendlySource,
    allActivities,
    receiptCount,
  };
}

