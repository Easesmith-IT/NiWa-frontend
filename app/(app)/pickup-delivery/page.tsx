"use client";

import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Truck,
  UserCheck,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Plus,
  Trash2,
  CalendarClock,
  MapPin,
  Clock,
  Package,
  Search,
  ChevronLeft,
  ChevronRight,
  Receipt,
  Printer,
  Banknote,
  Smartphone,
  CreditCard,
  Landmark,
  SlidersHorizontal,
  X,
} from "lucide-react";
import {
  useLaundryOrders,
  useLaundrySettings,
  usePickupDeliveryVisits,
} from "../../../features/laundry/laundry.queries";
import {
  createPickupDeliveryVisit,
  assignPickupDeliveryVisit,
  dispatchPickupDeliveryVisit,
  recordVisitAttempt,
  reschedulePickupDeliveryVisit,
  collectVisitAndCreateOrder,
  confirmLaundryPrice,
  type LaundryServiceCode,
} from "../../../features/laundry/laundry-api";
import { listPeople } from "../../../features/people/people.api";
import { formatCustomerAddress } from "../../../lib/utils/google-maps-link";
import { LaundryStageNav } from "../../../features/laundry/LaundryStageNav";
import {
  defaultReadyByInput,
  formatHumanDate,
  getLocalDayRange,
  getServiceLabel,
  isItemizedService,
  sanitizeOneDecimal,
  trimTrailingDecimal,
} from "../../../features/laundry/laundry-labels";
import {
  DcItemsEditor,
  createDefaultDcItem,
  findDcRate,
  toDcItemPayloads,
  type DcDraftItem,
} from "../../../features/laundry/DcItemsEditor";
import { useWorkspace } from "../../../lib/workspace/workspace-context";
import { apiClient } from "../../../lib/api/api-client";
import {
  getInvoiceSettings,
  getInvoices,
  createInvoiceFromSalesOrder,
  issueInvoice,
  recordInvoicePayment,
  updateInvoice,
  type BillDiscountInput,
  type InvoiceItem,
  type PaymentMethod,
} from "../../../lib/api/sales-api";
import { BillDiscountControl, computeBillDiscountPreview } from "../../../components/sales/BillDiscountControl";
import { InvoicePrintPreviewModal } from "../../../components/sales/InvoicePrintPreviewModal";
import { mapInvoiceSettingsToDocumentProps } from "../../../lib/utils/invoice-settings-mapper";
import { queryKeys } from "../../../lib/api/query-keys";

const VISIT_STATUS_LABELS: Record<string, string> = {
  SCHEDULED: "Scheduled",
  ASSIGNED: "Driver Assigned",
  DISPATCHED: "On the Way",
  ATTEMPTED: "Could Not Complete",
  RESCHEDULED: "Rescheduled",
  COMPLETED: "Completed",
  CANCELLED: "Cancelled",
};

function formatRupees(amount: number): string {
  return Number.isInteger(amount) ? amount.toFixed(0) : amount.toFixed(2);
}

function computeOrderEstimate(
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
  taxRatePercent: number = 0,
): { subtotal: number; urgentFee: number; taxAmount: number; total: number } {
  if (!settings || !groups?.length) return { subtotal: 0, urgentFee: 0, taxAmount: 0, total: 0 };
  let base = 0;
  let units = 0;
  for (const g of groups) {
    if (g.billingMode === "PIECE" || g.code === "DC") {
      const rates = g.code === "SI" ? settings.siItemRates : settings.dcItemRates;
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

export default function PickupDeliveryPage() {
  const { activeWorkspaceId: workspaceId } = useWorkspace();
  const qc = useQueryClient();

  const [statusTab, setStatusTab] = useState<"ACTIVE" | "NEEDS_SCHEDULING" | "COMPLETED">("ACTIVE");
  const [typeFilter, setTypeFilter] = useState("");
  const [dayFilter, setDayFilter] = useState<"ALL" | "TODAY" | "TOMORROW" | "YESTERDAY" | "DATE">("ALL");
  const [pickedDate, setPickedDate] = useState("");
  const [search, setSearch] = useState("");
  const [riderFilter, setRiderFilter] = useState("");
  const [showFilters, setShowFilters] = useState(false);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [assigneeByVisit, setAssigneeByVisit] = useState<Record<string, string>>({});
  const [paymentMethodByVisit, setPaymentMethodByVisit] = useState<Record<string, PaymentMethod>>({});
  const [previewInvoice, setPreviewInvoice] = useState<InvoiceItem | null>(null);
  const [billingVisitId, setBillingVisitId] = useState<string | null>(null);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [discountVisitId, setDiscountVisitId] = useState<string | null>(null);
  const [visitDiscount, setVisitDiscount] = useState<BillDiscountInput | null>(null);
  const [visitDiscountReason, setVisitDiscountReason] = useState("");

  // Create visit state
  const [showCreate, setShowCreate] = useState(false);
  const [visitType, setVisitType] = useState<"PICKUP" | "DELIVERY">("PICKUP");
  const [requestMode, setRequestMode] = useState<"CUSTOMER" | "ORDER">("CUSTOMER");
  const [customerId, setCustomerId] = useState("");
  const [customerSearch, setCustomerSearch] = useState("");
  const [showCustomerDropdown, setShowCustomerDropdown] = useState(false);
  const [subjectId, setSubjectId] = useState("");
  const [addressSnapshot, setAddressSnapshot] = useState("");
  const [scheduledStart, setScheduledStart] = useState(() => defaultReadyByInput(2));

  // Doorstep Collect & Create Order state (for standalone PICKUP visits)
  const [collectVisit, setCollectVisit] = useState<{ id: string; revision: number } | null>(null);
  const [collectGroups, setCollectGroups] = useState<
    Array<{ service: LaundryServiceCode; weight: string; clothes: string; dcItems: DcDraftItem[] }>
  >([{ service: "WI", weight: "", clothes: "", dcItems: [] }]);
  const [collectUrgent, setCollectUrgent] = useState(false);
  const [collectReadyBy, setCollectReadyBy] = useState(() => defaultReadyByInput(24));
  const [showCollectDiscount, setShowCollectDiscount] = useState(false);
  const [collectDiscount, setCollectDiscount] = useState<BillDiscountInput | null>(null);
  const [collectDiscountReason, setCollectDiscountReason] = useState("");

  // Inline modal state for Failed or Reschedule (only shown when clicked!)
  const [activeActionVisit, setActiveActionVisit] = useState<{
    id: string;
    revision: number;
    mode: "FAIL" | "RESCHEDULE";
  } | null>(null);
  const [failReason, setFailReason] = useState("Customer not available");
  const [failCustody, setFailCustody] = useState<"WITH_DRIVER" | "RETURNED_TO_LAUNDRY">("WITH_DRIVER");
  const [rescheduleDate, setRescheduleDate] = useState(() => defaultReadyByInput(24));

  const { data: settings } = useLaundrySettings();
  const { data: invoiceSettings } = useQuery({
    queryKey: queryKeys.invoiceSettings,
    queryFn: getInvoiceSettings,
    enabled: Boolean(workspaceId),
  });
  const taxRatePercent =
    invoiceSettings?.defaultTax?.enabled && (invoiceSettings.defaultTax.ratePercent ?? 0) > 0
      ? Number(invoiceSettings.defaultTax.ratePercent)
      : 0;
  const docProps = mapInvoiceSettingsToDocumentProps(invoiceSettings);
  const allowUnpaidHandover = Boolean(settings?.policies?.allowUnpaidHandover);

  const { data: invoicesData } = useQuery({
    queryKey: ["pickup-delivery", workspaceId, "invoices"],
    queryFn: () => getInvoices({ limit: 200 }),
    enabled: Boolean(workspaceId),
  });
  const invoicesBySalesOrderId = useMemo(() => {
    const map = new Map<string, InvoiceItem>();
    for (const inv of invoicesData?.data || []) {
      const soId = typeof inv.salesOrderId === "string" ? inv.salesOrderId : inv.salesOrderId?._id;
      if (soId && (inv.status === "ISSUED" || inv.status === "DRAFT")) {
        if (!map.has(soId)) map.set(soId, inv);
      }
    }
    return map;
  }, [invoicesData]);
  const { data: peopleList = [] } = useQuery({
    queryKey: ["crm-people", customerSearch.trim()],
    queryFn: () => listPeople(customerSearch.trim() ? { search: customerSearch.trim() } : undefined),
    enabled: Boolean(workspaceId && showCreate),
  });
  const { data: ordersData } = useLaundryOrders({ limit: 200 });

  const visitParams = useMemo(() => {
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
  }, [page, pageSize, statusTab, typeFilter, riderFilter, search, dayFilter, pickedDate]);

  const { data: visitsData, isLoading } = usePickupDeliveryVisits(visitParams);
  const { data: allActiveVisitsData, isLoading: isLoadingActiveVisits } = usePickupDeliveryVisits({
    status: "SCHEDULED,ASSIGNED,DISPATCHED,ATTEMPTED,RESCHEDULED",
    limit: 200,
  });

  const { data: membersData } = useQuery({
    queryKey: ["workspace-members-list", workspaceId],
    queryFn: async () => {
      const res = await apiClient.get("/workspace/members");
      return res.data?.data?.members || res.data?.data || [];
    },
    enabled: Boolean(workspaceId),
  });

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ["pickup-delivery", workspaceId] });
    qc.invalidateQueries({ queryKey: ["laundry", workspaceId] });
    qc.invalidateQueries({ queryKey: ["invoices"] });
  };

  const createAndIssueBillMutation = useMutation({
    mutationFn: async ({
      visitId,
      orderId,
      orderRevision,
      pricingStatus,
      salesOrderId,
    }: {
      visitId: string;
      orderId: string;
      orderRevision: number;
      pricingStatus: string;
      salesOrderId?: string | null;
    }) => {
      setBillingVisitId(visitId);
      let soId = salesOrderId;
      if (pricingStatus !== "CONFIRMED" || !soId) {
        const res = await confirmLaundryPrice(orderId, {
          commandId: crypto.randomUUID(),
          expectedRevision: orderRevision,
        });
        soId = res?.order?.salesOrderId || res?.salesOrder?._id;
      }
      if (!soId) throw new Error("Failed to create bill");

      const existing = await getInvoices({ salesOrderId: soId, limit: 5 });
      let inv = (existing?.data || []).find((i) => i.status === "ISSUED" || i.status === "DRAFT");
      const discountPayload =
        discountVisitId === visitId && visitDiscount && visitDiscount.value > 0
          ? { discount: visitDiscount, discountReason: visitDiscountReason.trim() || null }
          : undefined;
      if (!inv) {
        inv = await createInvoiceFromSalesOrder(soId, discountPayload);
      } else if (inv.status === "DRAFT" && discountPayload) {
        inv = await updateInvoice(inv._id, discountPayload);
      }
      if (inv.status === "DRAFT") {
        inv = await issueInvoice(inv._id);
      }
      return inv;
    },
    onSuccess: () => {
      setBillingVisitId(null);
      setDiscountVisitId(null);
      setVisitDiscount(null);
      setVisitDiscountReason("");
      setErrorMsg(null);
      invalidate();
    },
    onError: (err: any) => {
      setBillingVisitId(null);
      setErrorMsg(err?.response?.data?.message || err?.message || "Could not create bill");
    },
  });

  const collectPaymentMutation = useMutation({
    mutationFn: async ({
      visitId,
      invoice,
      orderNumber,
      method,
    }: {
      visitId: string;
      invoice: InvoiceItem;
      orderNumber: string;
      method: PaymentMethod;
    }) => {
      setBillingVisitId(visitId);
      return recordInvoicePayment(invoice._id, {
        amount: invoice.balanceDue,
        paymentMethod: method,
        idempotencyKey: crypto.randomUUID(),
        notes: `Laundry Delivery ${orderNumber}`,
      });
    },
    onSuccess: () => {
      setBillingVisitId(null);
      setErrorMsg(null);
      invalidate();
    },
    onError: (err: any) => {
      setBillingVisitId(null);
      setErrorMsg(err?.response?.data?.message || err?.message || "Could not save payment");
    },
  });

  const createMutation = useMutation({
    mutationFn: () =>
      createPickupDeliveryVisit({
        type: visitType,
        subjectType: "LAUNDRY_ORDER",
        ...(requestMode === "ORDER" || visitType === "DELIVERY"
          ? { subjectId }
          : { customerType: "PERSON", customerId }),
        addressSnapshot: addressSnapshot || undefined,
        scheduledStart: scheduledStart ? new Date(scheduledStart).toISOString() : undefined,
      }),
    onSuccess: () => {
      setShowCreate(false);
      setSubjectId("");
      setCustomerId("");
      setAddressSnapshot("");
      setErrorMsg(null);
      invalidate();
    },
    onError: (err: any) => setErrorMsg(err?.response?.data?.message || err?.message || "Could not create visit"),
  });

  const collectAndCreateMutation = useMutation({
    mutationFn: () => {
      if (!collectVisit) throw new Error("No visit selected");
      const serviceGroups = collectGroups.map((cg) =>
        isItemizedService(cg.service, settings)
          ? {
              code: cg.service,
              dcItems: toDcItemPayloads(cg.dcItems, settings, { includePriceOverride: true, serviceCode: cg.service }),
            }
          : {
              code: cg.service,
              collectedQuantity: Number(cg.weight || 0),
              garmentCount: cg.clothes ? Number(cg.clothes) : undefined,
            }
      );
      return collectVisitAndCreateOrder(collectVisit.id, {
        commandId: crypto.randomUUID(),
        expectedRevision: collectVisit.revision,
        priority: collectUrgent ? "URGENT" : "NORMAL",
        promisedReturnAt: collectReadyBy ? new Date(collectReadyBy).toISOString() : undefined,
        discount: collectDiscount && collectDiscount.value > 0 ? collectDiscount : undefined,
        discountReason: collectDiscountReason.trim() || undefined,
        serviceGroups,
      });
    },
    onSuccess: () => {
      setCollectVisit(null);
      setCollectGroups([{ service: "WI", weight: "", clothes: "", dcItems: [] }]);
      setShowCollectDiscount(false);
      setCollectDiscount(null);
      setCollectDiscountReason("");
      setErrorMsg(null);
      qc.invalidateQueries({ queryKey: ["laundry", workspaceId] });
      invalidate();
    },
    onError: (err: any) =>
      setErrorMsg(err?.response?.data?.message || err?.message || "Could not create order at pickup"),
  });

  const assignMutation = useMutation({
    mutationFn: ({ visitId, memberId, expectedRevision }: { visitId: string; memberId: string; expectedRevision: number }) =>
      assignPickupDeliveryVisit(visitId, { memberId, expectedRevision }),
    onSuccess: (res) => {
      setWarnings(res.attendanceWarnings || []);
      setErrorMsg(null);
      invalidate();
    },
    onError: (err: any) => setErrorMsg(err?.response?.data?.message || err?.message || "Could not assign driver"),
  });

  const dispatchMutation = useMutation({
    mutationFn: ({ visitId, expectedRevision }: { visitId: string; expectedRevision: number }) =>
      dispatchPickupDeliveryVisit(visitId, { expectedRevision }),
    onSuccess: () => {
      setErrorMsg(null);
      invalidate();
    },
    onError: (err: any) => setErrorMsg(err?.response?.data?.message || err?.message || "Could not start trip"),
  });

  const attemptMutation = useMutation({
    mutationFn: ({
      visitId,
      expectedRevision,
      outcome,
    }: {
      visitId: string;
      expectedRevision: number;
      outcome: "COMPLETED" | "FAILED";
    }) =>
      recordVisitAttempt(visitId, {
        expectedRevision,
        outcome,
        reason: outcome === "FAILED" ? failReason : undefined,
        custodyResult: outcome === "FAILED" ? failCustody : undefined,
      }),
    onSuccess: () => {
      setActiveActionVisit(null);
      setErrorMsg(null);
      invalidate();
    },
    onError: (err: any) => setErrorMsg(err?.response?.data?.message || err?.message || "Update failed"),
  });

  const rescheduleMutation = useMutation({
    mutationFn: ({ visitId, expectedRevision }: { visitId: string; expectedRevision: number }) =>
      reschedulePickupDeliveryVisit(visitId, {
        expectedRevision,
        scheduledStart: new Date(rescheduleDate).toISOString(),
        reason: failReason || "Rescheduled by staff",
      }),
    onSuccess: () => {
      setActiveActionVisit(null);
      setErrorMsg(null);
      invalidate();
    },
    onError: (err: any) => setErrorMsg(err?.response?.data?.message || err?.message || "Reschedule failed"),
  });

  const visits = visitsData?.items || [];
  const totalVisits = visitsData?.total ?? visits.length;
  const totalPages = Math.max(1, Math.ceil(totalVisits / pageSize));
  const ordersById = new Map((ordersData?.items || []).map((o) => [o._id, o]));

  const allActiveVisits = allActiveVisitsData?.items || visits;
  const hasVisitForOrder = (orderId: string, type: "PICKUP" | "DELIVERY") =>
    allActiveVisits.some((v) => v.subjectId === orderId && v.type === type);

  const unscheduledItems = isLoading || isLoadingActiveVisits
    ? []
    : (ordersData?.items || []).flatMap((o) => {
    const items: Array<{ order: typeof o; visitType: "PICKUP" | "DELIVERY"; address: string }> = [];
    if (
      o.arrivalMethod === "HOME_PICKUP" &&
      o.lifecycle === "REQUESTED" &&
      !hasVisitForOrder(o._id, "PICKUP") &&
      (!typeFilter || typeFilter === "PICKUP")
    ) {
      items.push({
        order: o,
        visitType: "PICKUP",
        address: o.pickupAddress || o.returnAddress || "",
      });
    }
    if (
      o.returnMethod === "HOME_DELIVERY" &&
      (o.lifecycle === "READY" || o.lifecycle === "PARTIALLY_HANDED_OVER") &&
      !hasVisitForOrder(o._id, "DELIVERY") &&
      (!typeFilter || typeFilter === "DELIVERY")
    ) {
      items.push({
        order: o,
        visitType: "DELIVERY",
        address: o.returnAddress || o.pickupAddress || "",
      });
    }
    return items;
  });

  const quickScheduleMutation = useMutation({
    mutationFn: (item: { orderId: string; visitType: "PICKUP" | "DELIVERY"; address: string }) =>
      createPickupDeliveryVisit({
        type: item.visitType,
        subjectType: "LAUNDRY_ORDER",
        subjectId: item.orderId,
        addressSnapshot: item.address || "Address on file",
      }),
    onSuccess: () => {
      setErrorMsg(null);
      invalidate();
    },
    onError: (err: any) => setErrorMsg(err?.response?.data?.message || err?.message || "Could not schedule visit"),
  });

  const statusBadgeClass = (status: string) => {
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
  };

  return (
    <div className="p-6 space-y-6 max-w-7xl mx-auto">
      <LaundryStageNav />

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2.5">
            <Truck className="h-7 w-7 text-[#006948]" />
            Pickup &amp; delivery
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            Schedule home pickups or deliveries, assign a rider, and mark them done.
          </p>
        </div>
        <button
          onClick={() => setShowCreate((v) => !v)}
          className="inline-flex items-center gap-2 rounded-lg bg-[#006948] hover:bg-[#00855d] px-5 py-3 text-sm font-semibold text-white shadow-sm transition-colors"
        >
          <Plus className="h-4 w-4" /> Schedule visit
        </button>
      </div>

      {/* Filters */}
      <div className="bg-card border rounded-xl p-3.5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-full border bg-muted/40 p-0.5">
              {(
                [
                  { value: "ACTIVE", label: "Active" },
                  { value: "NEEDS_SCHEDULING", label: `Waiting (${unscheduledItems.length})` },
                  { value: "COMPLETED", label: "Completed" },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.value}
                  type="button"
                  onClick={() => {
                    setStatusTab(tab.value);
                    setPage(1);
                  }}
                  className={`rounded-full px-3.5 py-1.5 text-xs sm:text-sm font-semibold transition-colors ${
                    statusTab === tab.value
                      ? "bg-[#006948] text-white"
                      : "text-foreground hover:bg-muted"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
            {statusTab !== "NEEDS_SCHEDULING" &&
              [
                { value: "", label: "All" },
                { value: "PICKUP", label: "Pickups" },
                { value: "DELIVERY", label: "Deliveries" },
              ].map((t) => (
                <button
                  key={t.value}
                  type="button"
                  onClick={() => {
                    setTypeFilter(t.value);
                    setPage(1);
                  }}
                  className={`rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
                    typeFilter === t.value
                      ? "bg-[#006948] text-white"
                      : "bg-[#eff4ff] dark:bg-muted text-foreground hover:bg-[#dce9ff] dark:hover:bg-muted/80"
                  }`}
                >
                  {t.label}
                </button>
              ))}
          </div>

          <div className="flex flex-wrap items-center gap-2 flex-1 justify-end min-w-[220px]">
            {statusTab !== "NEEDS_SCHEDULING" && (
              <>
                <div className="relative flex-1 max-w-xs min-w-[160px]">
                  <Search className="h-3.5 w-3.5 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    value={search}
                    onChange={(e) => {
                      setSearch(e.target.value);
                      setPage(1);
                    }}
                    placeholder="Search customer, phone, visit #..."
                    className="h-9 w-full rounded-lg border bg-background pl-8 pr-3 text-xs"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => setShowFilters((v) => !v)}
                  className={`inline-flex items-center gap-1.5 h-9 rounded-lg border px-3 text-xs font-semibold transition-colors ${
                    showFilters || dayFilter !== "ALL" || riderFilter !== ""
                      ? "border-[#006948] bg-[#006948]/10 text-[#005137]"
                      : "bg-background text-foreground hover:bg-muted"
                  }`}
                >
                  <SlidersHorizontal className="h-3.5 w-3.5" />
                  Filters
                  {(dayFilter !== "ALL" || riderFilter !== "") && (
                    <span className="h-2 w-2 rounded-full bg-[#006948]" />
                  )}
                </button>
              </>
            )}
          </div>
        </div>

        {showFilters && statusTab !== "NEEDS_SCHEDULING" && (
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { value: "ALL", label: "All dates" },
                  { value: "TODAY", label: "Today" },
                  { value: "TOMORROW", label: "Tomorrow" },
                  { value: "YESTERDAY", label: "Yesterday" },
                ] as const
              ).map((d) => (
                <button
                  key={d.value}
                  type="button"
                  onClick={() => {
                    setDayFilter(d.value);
                    setPage(1);
                  }}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold border transition-colors ${
                    dayFilter === d.value
                      ? "bg-[#006948]/10 border-[#006948] text-[#005137]"
                      : "bg-background text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {d.label}
                </button>
              ))}
              <input
                type="date"
                aria-label="Pick a date"
                value={dayFilter === "DATE" ? pickedDate : ""}
                onChange={(e) => {
                  const val = e.target.value;
                  setPickedDate(val);
                  setDayFilter(val ? "DATE" : "ALL");
                  setPage(1);
                }}
                className={`h-8 rounded-lg border px-2.5 text-xs bg-background ${
                  dayFilter === "DATE" ? "border-[#006948] text-[#005137] font-semibold" : "text-muted-foreground"
                }`}
              />
            </div>

            <select
              aria-label="Filter by rider"
              value={riderFilter}
              onChange={(e) => {
                setRiderFilter(e.target.value);
                setPage(1);
              }}
              className="h-9 rounded-lg border bg-background px-2.5 text-xs"
            >
              <option value="">All riders</option>
              {(membersData || []).map((m: any) => (
                <option key={m.userId} value={m.userId}>
                  {m.name || m.email || m.userId}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-2xl rounded-2xl border bg-card p-5 shadow-xl space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-base font-semibold text-foreground">New pickup or delivery visit</div>
              <div className="flex items-center gap-2">
                {visitType === "PICKUP" && (
                  <div className="inline-flex rounded-lg border bg-muted/40 p-0.5 text-xs font-medium">
                    <button
                      type="button"
                      onClick={() => setRequestMode("CUSTOMER")}
                      className={`rounded-md px-2.5 py-1 ${requestMode === "CUSTOMER" ? "bg-background shadow-sm text-foreground" : "text-muted-foreground"}`}
                    >
                      Customer Pickup Request
                    </button>
                    <button
                      type="button"
                      onClick={() => setRequestMode("ORDER")}
                      className={`rounded-md px-2.5 py-1 ${requestMode === "ORDER" ? "bg-background shadow-sm text-foreground" : "text-muted-foreground"}`}
                    >
                      Existing Order
                    </button>
                  </div>
                )}
                <button
                  type="button"
                  aria-label="Close modal"
                  onClick={() => setShowCreate(false)}
                  className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
            <select
              value={visitType}
              onChange={(e) => {
                const next = e.target.value as "PICKUP" | "DELIVERY";
                setVisitType(next);
                if (next === "DELIVERY") setRequestMode("ORDER");
              }}
              className="h-11 rounded-lg border px-3 bg-background"
            >
              <option value="PICKUP">Home Pickup</option>
              <option value="DELIVERY">Home Delivery</option>
            </select>
            {visitType === "PICKUP" && requestMode === "CUSTOMER" ? (
              <div className="relative">
                <input
                  value={customerSearch}
                  onFocus={() => setShowCustomerDropdown(true)}
                  onChange={(e) => {
                    setCustomerSearch(e.target.value);
                    setCustomerId("");
                    setShowCustomerDropdown(true);
                  }}
                  placeholder="Search customer by name or phone..."
                  className="h-11 w-full rounded-lg border px-3 bg-background text-sm"
                />
                {showCustomerDropdown && (
                  <div className="absolute z-20 mt-1 max-h-52 w-full overflow-y-auto rounded-lg border bg-card shadow-lg text-xs">
                    {peopleList.length === 0 ? (
                      <div className="p-3 text-muted-foreground">No matching customers</div>
                    ) : (
                      peopleList.map((p) => (
                        <button
                          key={p._id}
                          type="button"
                          onClick={() => {
                            setCustomerId(p._id);
                            setCustomerSearch(
                              `${p.displayName}${p.phones?.[0]?.phone ? ` (${p.phones[0].phone})` : ""}`
                            );
                            setShowCustomerDropdown(false);
                            if (!addressSnapshot) {
                              const def =
                                p.addresses?.find((a) => a.isDefault) || p.addresses?.[0];
                              const formatted = def ? formatCustomerAddress(def) : "";
                              if (formatted) setAddressSnapshot(formatted);
                            }
                          }}
                          className="w-full px-3 py-2 text-left hover:bg-muted flex items-center justify-between border-b last:border-b-0"
                        >
                          <span className="font-medium">{p.displayName}</span>
                          {p.phones?.[0]?.phone && (
                            <span className="text-muted-foreground">{p.phones[0].phone}</span>
                          )}
                        </button>
                      ))
                    )}
                  </div>
                )}
              </div>
            ) : (
              <select
                value={subjectId}
                onChange={(e) => {
                  const id = e.target.value;
                  setSubjectId(id);
                  const ord = ordersById.get(id);
                  if (ord && !addressSnapshot) {
                    const addr =
                      visitType === "PICKUP"
                        ? ord.pickupAddress || ord.returnAddress || ""
                        : ord.returnAddress || ord.pickupAddress || "";
                    if (addr) setAddressSnapshot(addr);
                  }
                }}
                className="h-11 rounded-lg border px-3 bg-background"
              >
                <option value="">Choose laundry order...</option>
                {(ordersData?.items || []).map((o) => (
                  <option key={o._id} value={o._id}>
                    {o.customer.displayName} ({o.orderNumber})
                  </option>
                ))}
              </select>
            )}
            <input
              value={addressSnapshot}
              onChange={(e) => setAddressSnapshot(e.target.value)}
              placeholder="Customer address"
              className="h-11 rounded-lg border px-3 bg-background"
            />
            <div className="flex gap-2">
              <input
                type="datetime-local"
                value={scheduledStart}
                onChange={(e) => setScheduledStart(e.target.value)}
                className="h-11 flex-1 rounded-lg border px-2.5 text-xs bg-background"
              />
              <button
                onClick={() => createMutation.mutate()}
                disabled={
                  createMutation.isPending ||
                  (visitType === "PICKUP" && requestMode === "CUSTOMER" ? !customerId : !subjectId)
                }
                className="h-11 rounded-lg bg-[#006948] hover:bg-[#00855d] px-4 text-xs font-semibold text-white disabled:opacity-50"
              >
                {createMutation.isPending ? "Saving..." : "Save"}
              </button>
            </div>
          </div>
          </div>
        </div>
      )}

      {warnings.length > 0 && (
        <div className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900 flex items-start gap-2">
          <AlertTriangle className="h-4 w-4 mt-0.5 shrink-0" />
          <div>{warnings.join(" • ")}</div>
        </div>
      )}

      {errorMsg && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">{errorMsg}</div>
      )}

      {statusTab === "NEEDS_SCHEDULING" ? (
        <div className="rounded-xl border bg-card overflow-hidden divide-y">
          {unscheduledItems.length === 0 ? (
            <div className="p-12 text-center space-y-2">
              <div className="text-base font-semibold text-foreground">No orders waiting for pickup or delivery</div>
              <p className="text-sm text-muted-foreground">
                All orders that need home pickup or delivery already have an active visit scheduled.
              </p>
            </div>
          ) : (
            unscheduledItems
              .slice((page - 1) * pageSize, page * pageSize)
              .map(({ order: o, visitType: vt, address }) => (
                <div key={`${o._id}-${vt}`} className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold rounded-full px-2.5 py-0.5 bg-muted border">
                        {vt === "PICKUP" ? "Needs Pickup" : "Needs Delivery"}
                      </span>
                      <span className="font-semibold text-sm text-foreground">{o.customer.displayName}</span>
                      <span className="text-xs font-mono text-muted-foreground">{o.orderNumber}</span>
                    </div>
                    <div className="text-xs text-muted-foreground flex items-center gap-2">
                      <MapPin className="h-3.5 w-3.5 text-[#006948]" />
                      <span>{address || "No address on order"}</span>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={quickScheduleMutation.isPending}
                    onClick={() =>
                      quickScheduleMutation.mutate({
                        orderId: o._id,
                        visitType: vt,
                        address,
                      })
                    }
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#006948] hover:bg-[#00855d] px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Schedule {vt === "PICKUP" ? "Pickup" : "Delivery"}
                  </button>
                </div>
              ))
          )}
        </div>
      ) : (
      <div className="rounded-xl border bg-card overflow-hidden divide-y">
        {isLoading ? (
          <div className="p-12 text-center text-sm text-muted-foreground">Loading visits...</div>
        ) : visits.length === 0 ? (
          <div className="p-12 text-center space-y-3">
            <div className="mx-auto h-12 w-12 rounded-full bg-[#eff4ff] dark:bg-muted flex items-center justify-center text-[#006948]">
              <Truck className="h-6 w-6" />
            </div>
            <div className="text-base font-semibold text-foreground">No pickups or deliveries scheduled</div>
            <p className="text-sm text-muted-foreground">
              Schedule a home pickup or delivery to assign a rider and track it here.
            </p>
            <button
              onClick={() => setShowCreate(true)}
              className="inline-flex items-center gap-2 rounded-lg bg-[#006948] hover:bg-[#00855d] px-5 py-2.5 text-sm font-semibold text-white"
            >
              <Plus className="h-4 w-4" /> Schedule first visit
            </button>
          </div>
        ) : (
          visits.map((v) => {
            const linkedOrder = v.subjectId ? ordersById.get(v.subjectId) : undefined;
            const orderEstimate = linkedOrder
              ? computeOrderEstimate(
                  linkedOrder.serviceGroups || [],
                  settings,
                  linkedOrder.priority === "URGENT",
                  taxRatePercent,
                )
              : null;
            const orderPrice = orderEstimate?.total ?? 0;
            const orderKg = linkedOrder
              ? (linkedOrder.serviceGroups || []).reduce(
                  (sum, sg) =>
                    sum +
                    (sg.code === "DC"
                      ? 0
                      : (sg.billableQuantity ?? sg.receivedQuantity ?? sg.collectedQuantity ?? 0)),
                  0,
                )
              : 0;
            const activeInvoice =
              v.type === "DELIVERY" && linkedOrder?.salesOrderId
                ? invoicesBySalesOrderId.get(linkedOrder.salesOrderId) || null
                : null;
            const isPaid = Boolean(
              activeInvoice?.status === "ISSUED" && (activeInvoice?.balanceDue ?? 0) <= 0
            );
            const canCompleteDelivery = allowUnpaidHandover || isPaid;
            const selectedPayMethod: PaymentMethod = paymentMethodByVisit[v._id] || "CASH";
            const isBillingBusy =
              billingVisitId === v._id &&
              (createAndIssueBillMutation.isPending || collectPaymentMutation.isPending);
            return (
            <div key={v._id} className="p-4 sm:p-5 space-y-3 hover:bg-[#eff4ff]/30 dark:hover:bg-muted/20 transition-colors">
              <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 text-sm">
                <div className="space-y-1.5 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                        v.type === "PICKUP"
                          ? "bg-blue-50 text-blue-700 border border-blue-200"
                          : "bg-[#85f8c4]/40 text-[#005137] border border-[#006948]/20"
                      }`}
                    >
                      {v.type === "PICKUP" ? <Package className="h-3 w-3" /> : <Truck className="h-3 w-3" />}
                      {v.type === "PICKUP" ? "Pickup" : "Delivery"}
                    </span>
                    <span className="font-bold text-base text-foreground">
                      {linkedOrder?.customer?.displayName || v.customer?.displayName || v.visitNumber}
                    </span>
                    {(linkedOrder?.customer?.phone || v.customer?.phone) && (
                      <span className="text-xs text-muted-foreground">
                        {linkedOrder?.customer?.phone || v.customer?.phone}
                      </span>
                    )}
                    <span className="text-xs font-mono text-muted-foreground">
                      {linkedOrder ? `${linkedOrder.orderNumber} · ${v.visitNumber}` : v.visitNumber}
                    </span>
                    {!v.subjectId && v.type === "PICKUP" && v.status !== "COMPLETED" && (
                      <span className="text-[11px] rounded-full bg-amber-50 border border-amber-200 text-amber-800 px-2 py-0.5 font-semibold">
                        Order at Doorstep
                      </span>
                    )}
                    <span className={`text-xs rounded-full border px-2.5 py-0.5 font-semibold ${statusBadgeClass(v.status)}`}>
                      {VISIT_STATUS_LABELS[v.status] || v.status}
                    </span>
                    {orderPrice > 0 && (
                      <span className="text-xs rounded-full bg-emerald-50 border border-emerald-200 text-[#005137] px-2.5 py-0.5 font-bold">
                        ₹{formatRupees(orderPrice)}
                        {orderEstimate && orderEstimate.taxAmount > 0 ? ` (incl. ${taxRatePercent}% tax)` : ""}
                        {orderKg > 0 ? ` · ${orderKg} Kg` : ""}
                      </span>
                    )}
                    {v.type === "DELIVERY" && linkedOrder && v.status !== "CANCELLED" && (
                      isPaid ? (
                        <span className="text-xs rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 px-2.5 py-0.5 font-semibold">
                          Paid (₹{formatRupees(activeInvoice!.grandTotal)})
                        </span>
                      ) : activeInvoice?.status === "ISSUED" && activeInvoice.balanceDue > 0 ? (
                        <span className="text-xs rounded-full bg-amber-50 border border-amber-200 text-amber-800 px-2.5 py-0.5 font-semibold">
                          Payment Due: ₹{formatRupees(activeInvoice.balanceDue)}
                        </span>
                      ) : v.status !== "COMPLETED" ? (
                        <span className="text-xs rounded-full bg-amber-50 border border-amber-200 text-amber-800 px-2.5 py-0.5 font-semibold">
                          Not Billed Yet
                        </span>
                      ) : null
                    )}
                  </div>
                  <div className="text-xs text-muted-foreground flex items-center gap-3 flex-wrap">
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3.5 w-3.5 text-[#006948]" />
                      {v.addressSnapshot || "No address provided"}
                    </span>
                    {v.scheduledStart && (
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3.5 w-3.5 text-[#006948]" />
                        {formatHumanDate(v.scheduledStart)}
                      </span>
                    )}
                  </div>
                </div>

                {!["COMPLETED", "CANCELLED"].includes(v.status) && (
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <select
                      value={assigneeByVisit[v._id] ?? v.assignedUserId ?? ""}
                      onChange={(e) => setAssigneeByVisit((prev) => ({ ...prev, [v._id]: e.target.value }))}
                      className="rounded-lg border px-2.5 py-1.5 text-xs bg-background"
                    >
                      <option value="">Choose rider...</option>
                      {(membersData || []).map((m: any) => (
                        <option key={m.userId} value={m.userId}>
                          {m.name || m.email || m.userId}
                        </option>
                      ))}
                    </select>
                    <button
                      onClick={() => {
                        const memberId = assigneeByVisit[v._id] ?? v.assignedUserId;
                        if (memberId) assignMutation.mutate({ visitId: v._id, memberId, expectedRevision: v.revision });
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium hover:bg-muted"
                    >
                      <UserCheck className="h-3.5 w-3.5" /> Assign
                    </button>

                    {["SCHEDULED", "ASSIGNED", "RESCHEDULED"].includes(v.status) &&
                      !(v.type === "DELIVERY" && linkedOrder?.lifecycle === "COMPLETED") && (
                      <button
                        onClick={() => dispatchMutation.mutate({ visitId: v._id, expectedRevision: v.revision })}
                        className="rounded-lg bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground"
                      >
                        Start Trip
                      </button>
                    )}

                    {v.type === "PICKUP" && !v.subjectId && (
                      <button
                        type="button"
                        onClick={() =>
                          setCollectVisit({ id: v._id, revision: v.revision })
                        }
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#006948] hover:bg-[#00855d] px-3.5 py-1.5 text-xs font-semibold text-white"
                      >
                        <Plus className="h-3.5 w-3.5" /> Collect &amp; Create Order
                      </button>
                    )}

                    {v.status === "DISPATCHED" && (
                      <>
                        {v.subjectId && (
                          <button
                            onClick={() =>
                              attemptMutation.mutate({
                                visitId: v._id,
                                expectedRevision: v.revision,
                                outcome: "COMPLETED",
                              })
                            }
                            disabled={
                              attemptMutation.isPending ||
                              (v.type === "DELIVERY" && !canCompleteDelivery)
                            }
                            title={
                              v.type === "DELIVERY" && !canCompleteDelivery
                                ? "Create bill & collect payment first"
                                : undefined
                            }
                            className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white disabled:opacity-45"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" /> Mark Done
                          </button>
                        )}
                        <button
                          onClick={() =>
                            setActiveActionVisit({ id: v._id, revision: v.revision, mode: "FAIL" })
                          }
                          className="inline-flex items-center gap-1 rounded-lg border border-rose-300 px-2.5 py-1.5 text-xs font-medium text-rose-700"
                        >
                          <XCircle className="h-3.5 w-3.5" /> Could Not Complete
                        </button>
                      </>
                    )}

                    <button
                      onClick={() =>
                        setActiveActionVisit({ id: v._id, revision: v.revision, mode: "RESCHEDULE" })
                      }
                      className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs hover:bg-muted"
                    >
                      <CalendarClock className="h-3.5 w-3.5" /> Reschedule
                    </button>
                  </div>
                )}
              </div>

              {/* Delivery-time Billing & Payment */}
              {v.type === "DELIVERY" && linkedOrder && v.status !== "CANCELLED" && (
                <div className="rounded-xl border bg-muted/25 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2 font-medium text-muted-foreground">
                    <Receipt className="h-3.5 w-3.5 text-[#006948]" />
                    <span>
                      {isPaid
                        ? `Bill ${activeInvoice!.invoiceId} paid`
                        : activeInvoice?.status === "ISSUED" && activeInvoice.balanceDue > 0
                        ? v.status === "DISPATCHED"
                          ? "Collect payment at delivery before marking done:"
                          : `Bill ${activeInvoice.invoiceId} ready — collect at delivery:`
                        : "Bill not created yet — create & collect payment at delivery:"}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {(!activeInvoice || activeInvoice.status === "DRAFT") && v.status !== "COMPLETED" && (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            if (discountVisitId === v._id) {
                              setDiscountVisitId(null);
                            } else {
                              setDiscountVisitId(v._id);
                              setVisitDiscount(null);
                              setVisitDiscountReason("");
                            }
                          }}
                          className="inline-flex items-center gap-1 rounded-lg border bg-background px-2.5 py-1.5 text-xs font-medium hover:bg-muted"
                        >
                          {discountVisitId === v._id && visitDiscount && visitDiscount.value > 0
                            ? `Discount: ${visitDiscount.type === "PERCENT" ? `${visitDiscount.value}%` : `₹${visitDiscount.value}`}`
                            : "+ Give Discount"}
                        </button>
                        <button
                          type="button"
                          disabled={isBillingBusy}
                          onClick={() =>
                            createAndIssueBillMutation.mutate({
                              visitId: v._id,
                              orderId: linkedOrder._id,
                              orderRevision: linkedOrder.revision,
                              pricingStatus: linkedOrder.pricingStatus,
                              salesOrderId: linkedOrder.salesOrderId,
                            })
                          }
                          className="inline-flex items-center gap-1.5 rounded-lg bg-[#006948] hover:bg-[#00855d] px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50"
                        >
                          <Receipt className="h-3.5 w-3.5" />
                          {isBillingBusy ? "Creating Bill..." : "Create & Send Bill"}
                        </button>
                      </>
                    )}

                    {activeInvoice?.status === "ISSUED" &&
                      activeInvoice.balanceDue > 0 &&
                      v.status !== "COMPLETED" && (
                        <>
                          <div className="flex flex-wrap items-center gap-1">
                            {(
                              [
                                { value: "CASH", label: "Cash", icon: Banknote },
                                { value: "UPI", label: "UPI", icon: Smartphone },
                                { value: "CREDIT_CARD", label: "Credit", icon: CreditCard },
                                { value: "DEBIT_CARD", label: "Debit", icon: CreditCard },
                                { value: "BANK_TRANSFER", label: "Bank", icon: Landmark },
                              ] as const
                            ).map((opt) => {
                              const Icon = opt.icon;
                              const active = selectedPayMethod === opt.value;
                              return (
                                <button
                                  key={opt.value}
                                  type="button"
                                  onClick={() =>
                                    setPaymentMethodByVisit((prev) => ({
                                      ...prev,
                                      [v._id]: opt.value,
                                    }))
                                  }
                                  className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors ${
                                    active
                                      ? "bg-foreground text-background border-foreground"
                                      : "bg-background text-muted-foreground hover:text-foreground hover:bg-muted"
                                  }`}
                                >
                                  <Icon className="h-3 w-3" />
                                  {opt.label}
                                </button>
                              );
                            })}
                          </div>
                          <button
                            type="button"
                            disabled={isBillingBusy}
                            onClick={() =>
                              collectPaymentMutation.mutate({
                                visitId: v._id,
                                invoice: activeInvoice,
                                orderNumber: linkedOrder.orderNumber,
                                method: selectedPayMethod,
                              })
                            }
                            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            {isBillingBusy
                              ? "Saving..."
                              : `Collect ₹${formatRupees(activeInvoice.balanceDue)}`}
                          </button>
                        </>
                      )}

                    {activeInvoice && (
                      <button
                        type="button"
                        onClick={() => setPreviewInvoice(activeInvoice)}
                        className="inline-flex items-center gap-1 rounded-lg border bg-background px-2.5 py-1.5 text-xs font-semibold hover:bg-muted"
                      >
                        <Printer className="h-3.5 w-3.5" />
                        Print Bill
                      </button>
                    )}
                  </div>
                </div>
              )}
              {v.type === "DELIVERY" &&
                linkedOrder &&
                v.status !== "COMPLETED" &&
                v.status !== "CANCELLED" &&
                discountVisitId === v._id &&
                (!activeInvoice || activeInvoice.status === "DRAFT") && (
                  <BillDiscountControl
                    compact
                    baseAmount={Number(linkedOrder.billTotal || 0)}
                    discount={visitDiscount}
                    reason={visitDiscountReason}
                    onChangeDiscount={setVisitDiscount}
                    onChangeReason={setVisitDiscountReason}
                    onCancel={() => setDiscountVisitId(null)}
                  />
                )}

              {/* Doorstep Collect & Create Order Form */}
              {collectVisit?.id === v._id && (
                <div className="rounded-xl border border-[#006948]/30 bg-[#85f8c4]/15 p-4 space-y-3 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="font-semibold text-sm text-[#005137]">
                      Create Order at Customer Location ({v.customer?.displayName || v.visitNumber})
                    </div>
                    <button
                      type="button"
                      disabled={collectGroups.length >= 5}
                      onClick={() => {
                        const used = new Set(collectGroups.map((g) => g.service));
                        const nextCode = (["WI", "PL", "WF", "SI", "DC"] as LaundryServiceCode[]).find((c) => !used.has(c));
                        if (!nextCode) return;
                        setCollectGroups((prev) => [
                          ...prev,
                          {
                            service: nextCode,
                            weight: "",
                            clothes: "",
                            dcItems: isItemizedService(nextCode, settings)
                              ? [createDefaultDcItem(settings, undefined, nextCode)]
                              : [],
                          },
                        ]);
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border bg-background px-2.5 py-1 text-[11px] font-medium hover:bg-muted disabled:opacity-50"
                    >
                      <Plus className="h-3 w-3" /> Add Another Service
                    </button>
                  </div>
                  <div className="space-y-2">
                    {collectGroups.map((cg, idx) => {
                      const usedCodes = new Set(collectGroups.map((g) => g.service));
                      return (
                      <div key={idx} className="grid grid-cols-1 md:grid-cols-4 gap-2 items-start">
                        <select
                          value={cg.service}
                          onChange={(e) => {
                            const nextService = e.target.value as LaundryServiceCode;
                            setCollectGroups((prev) =>
                              prev.map((row, i) =>
                                i === idx
                                  ? {
                                      ...row,
                                      service: nextService,
                                      dcItems: isItemizedService(nextService, settings)
                                        ? (row.service === nextService && row.dcItems.length > 0
                                            ? row.dcItems
                                            : [createDefaultDcItem(settings, undefined, nextService)])
                                        : [],
                                    }
                                  : row
                              )
                            );
                          }}
                          className="h-10 rounded-lg border px-2.5 bg-background"
                        >
                          {(["WI", "PL", "WF", "SI", "DC"] as LaundryServiceCode[]).map((code) => {
                            const mapping = settings?.serviceMappings?.find((m) => m.code === code);
                            const rateHint =
                              !isItemizedService(code, settings) && mapping?.ratePerUnit != null
                                ? ` (₹${mapping.ratePerUnit}/kg)`
                                : "";
                            const usedElsewhere = usedCodes.has(code) && cg.service !== code;
                            return (
                              <option key={code} value={code} disabled={usedElsewhere}>
                                {getServiceLabel(code, settings)}{rateHint}
                              </option>
                            );
                          })}
                        </select>
                        {isItemizedService(cg.service, settings) ? (
                          <div className="md:col-span-2">
                            <DcItemsEditor
                              compact
                              items={cg.dcItems}
                              settings={settings}
                              serviceCode={cg.service}
                              allowPriceOverride
                              onChange={(nextDcItems) =>
                                setCollectGroups((prev) =>
                                  prev.map((row, i) => (i === idx ? { ...row, dcItems: nextDcItems } : row))
                                )
                              }
                            />
                          </div>
                        ) : (
                          <>
                            <input
                              type="text"
                              inputMode="decimal"
                              value={cg.weight}
                              onChange={(e) => {
                                const next = sanitizeOneDecimal(e.target.value);
                                setCollectGroups((prev) =>
                                  prev.map((row, i) => (i === idx ? { ...row, weight: next } : row))
                                );
                              }}
                              onBlur={() =>
                                setCollectGroups((prev) =>
                                  prev.map((row, i) =>
                                    i === idx ? { ...row, weight: trimTrailingDecimal(row.weight) } : row
                                  )
                                )
                              }
                              placeholder="Weight (Kg) *"
                              className="h-10 rounded-lg border px-2.5 bg-background"
                            />
                            <input
                              type="number"
                              min={1}
                              value={cg.clothes}
                              onChange={(e) =>
                                setCollectGroups((prev) =>
                                  prev.map((row, i) => (i === idx ? { ...row, clothes: e.target.value } : row))
                                )
                              }
                              placeholder="No. of clothes"
                              className="h-10 rounded-lg border px-2.5 bg-background"
                            />
                          </>
                        )}
                        <div className="flex items-center gap-1.5">
                          {idx === 0 ? (
                            <input
                              type="datetime-local"
                              value={collectReadyBy}
                              onChange={(e) => setCollectReadyBy(e.target.value)}
                              className="h-10 flex-1 rounded-lg border px-2.5 bg-background"
                            />
                          ) : (
                            <span className="flex-1 text-[11px] text-muted-foreground">Same ready-by time</span>
                          )}
                          {collectGroups.length > 1 && (
                            <button
                              type="button"
                              onClick={() => setCollectGroups((prev) => prev.filter((_, i) => i !== idx))}
                              className="p-2 text-rose-600 hover:bg-rose-50 rounded-lg"
                              aria-label="Remove service"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                      );
                    })}
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <div className="flex flex-wrap items-center gap-3">
                      <label className="inline-flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={collectUrgent}
                          onChange={(e) => setCollectUrgent(e.target.checked)}
                        />
                        <span className="font-medium">Express / Urgent</span>
                      </label>
                      {(() => {
                        const est = computeOrderEstimate(
                          collectGroups.map((cg) => {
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
                          }),
                          settings,
                          collectUrgent,
                          taxRatePercent,
                        );
                        if (est.total <= 0) return null;
                        const { discountAmount, finalAmount } = computeBillDiscountPreview(est.subtotal, collectDiscount);
                        const discountedTax =
                          taxRatePercent > 0 ? Number(((finalAmount * taxRatePercent) / 100).toFixed(2)) : 0;
                        const finalTotal = Number((finalAmount + discountedTax).toFixed(2));
                        const details: string[] = [];
                        if (est.urgentFee > 0) details.push(`incl. ₹${formatRupees(est.urgentFee)} urgent`);
                        if (discountAmount > 0) details.push(`-₹${formatRupees(discountAmount)} discount`);
                        if (discountedTax > 0) details.push(`+₹${formatRupees(discountedTax)} tax ${taxRatePercent}%`);
                        return (
                          <span className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-50 border border-emerald-200 px-2.5 py-1 text-xs font-bold text-[#005137]">
                            Estimated Price: ₹{formatRupees(finalTotal)}
                            {details.length > 0 ? ` (${details.join(", ")})` : ""}
                          </span>
                        );
                      })()}
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setShowCollectDiscount((v) => !v)}
                        className="rounded-lg border px-2.5 py-1.5 bg-background text-xs font-medium hover:bg-muted"
                      >
                        {collectDiscount && collectDiscount.value > 0
                          ? `Discount: ${collectDiscount.type === "PERCENT" ? `${collectDiscount.value}%` : `₹${collectDiscount.value}`}`
                          : "+ Give Discount"}
                      </button>
                      <button
                        type="button"
                        onClick={() => setCollectVisit(null)}
                        className="rounded-lg border px-3 py-1.5 bg-background"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        disabled={
                          collectAndCreateMutation.isPending ||
                          collectGroups.some(
                            (cg) => !isItemizedService(cg.service, settings) && (!cg.weight || Number(cg.weight) <= 0)
                          )
                        }
                        onClick={() => collectAndCreateMutation.mutate()}
                        className="rounded-lg bg-[#006948] hover:bg-[#00855d] px-4 py-1.5 font-semibold text-white disabled:opacity-50"
                      >
                        {collectAndCreateMutation.isPending ? "Creating..." : "Create Order & Complete Pickup"}
                      </button>
                    </div>
                  </div>
                  {showCollectDiscount && (
                    <BillDiscountControl
                      compact
                      baseAmount={
                        computeOrderEstimate(
                          collectGroups.map((cg) =>
                            isItemizedService(cg.service, settings)
                              ? {
                                  code: cg.service,
                                  billingMode: "PIECE" as const,
                                  dcItems: toDcItemPayloads(cg.dcItems, settings, {
                                    includePriceOverride: true,
                                    serviceCode: cg.service,
                                  }) as any,
                                }
                              : { code: cg.service, collectedQuantity: Math.max(0, Number(cg.weight || 0)) }
                          ),
                          settings,
                          collectUrgent,
                          0
                        ).subtotal
                      }
                      discount={collectDiscount}
                      reason={collectDiscountReason}
                      onChangeDiscount={setCollectDiscount}
                      onChangeReason={setCollectDiscountReason}
                      onCancel={() => setShowCollectDiscount(false)}
                    />
                  )}
                </div>
              )}
              {v.type === "DELIVERY" &&
                linkedOrder &&
                v.status !== "COMPLETED" &&
                v.status !== "CANCELLED" &&
                discountVisitId === v._id &&
                (!activeInvoice || activeInvoice.status === "DRAFT") && (
                  <BillDiscountControl
                    compact
                    baseAmount={Number(linkedOrder.billTotal || 0)}
                    discount={visitDiscount}
                    reason={visitDiscountReason}
                    onChangeDiscount={setVisitDiscount}
                    onChangeReason={setVisitDiscountReason}
                    onCancel={() => setDiscountVisitId(null)}
                  />
                )}

              {/* Inline Fail / Reschedule Form (only shown when user clicks Fail or Reschedule) */}
              {activeActionVisit?.id === v._id && (
                <div className="rounded-lg border bg-muted/30 p-3 flex flex-wrap items-center gap-2 text-xs">
                  <input
                    value={failReason}
                    onChange={(e) => setFailReason(e.target.value)}
                    placeholder="Reason (e.g. customer not home)"
                    className="flex-1 min-w-[180px] rounded-lg border px-2.5 py-1.5 bg-background"
                  />
                  {activeActionVisit.mode === "FAIL" ? (
                    <>
                      <select
                        value={failCustody}
                        onChange={(e) => setFailCustody(e.target.value as any)}
                        className="rounded-lg border px-2.5 py-1.5 bg-background"
                      >
                        <option value="WITH_DRIVER">Clothes are with rider</option>
                        <option value="RETURNED_TO_LAUNDRY">Brought back to shop</option>
                      </select>
                      <button
                        onClick={() =>
                          attemptMutation.mutate({
                            visitId: v._id,
                            expectedRevision: v.revision,
                            outcome: "FAILED",
                          })
                        }
                        className="rounded-lg bg-rose-600 px-3 py-1.5 font-medium text-white"
                      >
                        Confirm
                      </button>
                    </>
                  ) : (
                    <>
                      <input
                        type="datetime-local"
                        value={rescheduleDate}
                        onChange={(e) => setRescheduleDate(e.target.value)}
                        className="rounded-lg border px-2.5 py-1.5 bg-background"
                      />
                      <button
                        onClick={() =>
                          rescheduleMutation.mutate({ visitId: v._id, expectedRevision: v.revision })
                        }
                        className="rounded-lg bg-primary px-3 py-1.5 font-medium text-primary-foreground"
                      >
                        Save New Time
                      </button>
                    </>
                  )}
                  <button
                    onClick={() => setActiveActionVisit(null)}
                    className="rounded-lg border px-2.5 py-1.5"
                  >
                    Cancel
                  </button>
                </div>
              )}
              {v.type === "DELIVERY" &&
                linkedOrder &&
                v.status !== "COMPLETED" &&
                v.status !== "CANCELLED" &&
                discountVisitId === v._id &&
                (!activeInvoice || activeInvoice.status === "DRAFT") && (
                  <BillDiscountControl
                    compact
                    baseAmount={Number(linkedOrder.billTotal || 0)}
                    discount={visitDiscount}
                    reason={visitDiscountReason}
                    onChangeDiscount={setVisitDiscount}
                    onChangeReason={setVisitDiscountReason}
                    onCancel={() => setDiscountVisitId(null)}
                  />
                )}
            </div>
          );
          })
        )}
      </div>
      )}

      {(() => {
        const activeTotal = statusTab === "NEEDS_SCHEDULING" ? unscheduledItems.length : totalVisits;
        const activePages = Math.max(1, Math.ceil(activeTotal / pageSize));
        if (activeTotal === 0) return null;
        return (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-card px-4 py-3 text-xs">
            <div className="flex items-center gap-3">
              <span className="text-muted-foreground">
                Showing {(page - 1) * pageSize + 1}–{Math.min(page * pageSize, activeTotal)} of {activeTotal}
              </span>
              <select
                aria-label="Items per page"
                value={pageSize}
                onChange={(e) => {
                  setPageSize(Number(e.target.value));
                  setPage(1);
                }}
                className="h-8 rounded-lg border bg-background px-2 text-xs"
              >
                <option value={10}>10 / page</option>
                <option value={25}>25 / page</option>
                <option value={50}>50 / page</option>
              </select>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="inline-flex items-center gap-1 rounded-lg border px-3 py-1.5 font-medium hover:bg-muted disabled:opacity-40"
              >
                <ChevronLeft className="h-3.5 w-3.5" /> Previous
              </button>
              <span className="font-medium text-foreground">
                Page {page} of {activePages}
              </span>
              <button
                type="button"
                disabled={page >= activePages}
                onClick={() => setPage((p) => Math.min(activePages, p + 1))}
                className="inline-flex items-center gap-1 rounded-lg border px-3 py-1.5 font-medium hover:bg-muted disabled:opacity-40"
              >
                Next <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        );
      })()}

      <InvoicePrintPreviewModal
        isOpen={Boolean(previewInvoice)}
        invoice={previewInvoice}
        onClose={() => setPreviewInvoice(null)}
        onInvoiceUpdated={(updated) => {
          setPreviewInvoice(updated);
          invalidate();
        }}
        businessInfo={docProps.businessInfo}
        paymentInstructions={docProps.paymentInstructions}
        design={docProps.design}
      />
    </div>
  );
}
