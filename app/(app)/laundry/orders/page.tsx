"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Plus,
  Search,
  Zap,
  CheckCircle2,
  Loader2,
  Clock,
  Ban,
  ArrowRight,
  ChevronDown,
  ChevronUp,
  Phone,
  User,
  MapPin,
  ExternalLink,
  MessageSquare,
  Printer,
} from "lucide-react";
import { sendTextMessage } from "../../../../features/messages/message.api";
import { getPerson } from "../../../../features/people/people.api";
import {
  createInvoiceFromSalesOrder,
  getInvoices,
  getInvoiceSettings,
  issueInvoice,
  type InvoiceItem,
} from "../../../../lib/api/sales-api";
import { InvoicePrintPreviewModal } from "../../../../components/sales/InvoicePrintPreviewModal";
import { mapInvoiceSettingsToDocumentProps } from "../../../../lib/utils/invoice-settings-mapper";
import { buildGoogleMapsUrl, formatCustomerAddress } from "../../../../lib/utils/google-maps-link";
import {
  useLaundryDashboard,
  useLaundryOrders,
  useLaundryOrder,
  useLaundrySettings,
} from "../../../../features/laundry/laundry.queries";
import {
  collectLaundryOrder,
  confirmLaundryPrice,
  changeLaundryPromise,
  updateLaundryPriority,
  updateLaundryDraft,
  cancelLaundryOrder,
  type LaundryOrder,
} from "../../../../features/laundry/laundry-api";
import { CreateLaundryOrderModal } from "../../../../features/laundry/CreateLaundryOrderModal";
import { LaundryStageNav } from "../../../../features/laundry/LaundryStageNav";
import { LaundryWorkTimeline } from "../../../../features/laundry/LaundryWorkTimeline";
import {
  LIFECYCLE_UI,
  defaultReadyByInput,
  formatHumanDate,
  getLocalDayRange,
  getOrderDayGroup,
  getOrderFlowLabel,
  getServiceLabel,
} from "../../../../features/laundry/laundry-labels";
import {
  DcItemsEditor,
  createInitialDcItems,
  toDcItemPayloads,
  type DcDraftItem,
} from "../../../../features/laundry/DcItemsEditor";
import { useWorkspace } from "../../../../lib/workspace/workspace-context";
import { useWorkspaceModules } from "../../../../lib/workspace/use-workspace-modules";

type StageTab = "ACTIVE" | "NEW" | "WASHING" | "READY" | "DONE";
type DayFilter = "ALL" | "LATE" | "TODAY" | "TOMORROW" | "DATE";

const DEFAULT_PAGE_SIZE = 20;
const DAY_GROUP_HEADER_CLASS: Record<"late" | "today" | "tomorrow" | "later", string> = {
  late: "bg-rose-50/90 dark:bg-rose-950/30 text-[#b90538] border-y border-rose-200/80",
  today: "bg-emerald-50/80 dark:bg-emerald-950/30 text-[#006948] border-y border-emerald-200/80",
  tomorrow: "bg-sky-50/80 dark:bg-sky-950/30 text-sky-800 dark:text-sky-300 border-y border-sky-200/80",
  later: "bg-muted/50 text-muted-foreground border-y",
};

const STAGE_STEPS = ["Received", "Washing", "Ready", "Completed"];

export default function LaundryOrdersPage() {
  const { activeWorkspaceId: workspaceId, activeMembership } = useWorkspace();
  const { isConfirmed: isModulesConfirmed, isModuleEnabled } = useWorkspaceModules();
  const searchParams = useSearchParams();
  const qc = useQueryClient();

  const hasSales = isModulesConfirmed && isModuleEnabled("sales");
  const salesLevel =
    !activeMembership || activeMembership.role === "owner" || activeMembership.accessMode !== "RESTRICTED"
      ? activeMembership?.role === "viewer"
        ? "READ"
        : "WRITE"
      : activeMembership.permissions?.["sales.invoices"] ??
        activeMembership.permissions?.["sales.*"] ??
        activeMembership.permissions?.["sales.billing"] ??
        "NONE";
  const canReadInvoices = hasSales && (salesLevel === "READ" || salesLevel === "WRITE");
  const canWriteInvoices = hasSales && salesLevel === "WRITE";
  const canConfirmLaundryOrder =
    !activeMembership || activeMembership.role === "owner" || activeMembership.accessMode !== "RESTRICTED"
      ? activeMembership?.role !== "viewer"
      : (activeMembership.permissions?.["laundry.orders"] ??
          activeMembership.permissions?.["laundry.*"] ??
          "NONE") === "WRITE";

  const [stageTab, setStageTab] = useState<StageTab>("ACTIVE");
  const [dayFilter, setDayFilter] = useState<DayFilter>("ALL");
  const [pickedDate, setPickedDate] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [urgentOnly, setUrgentOnly] = useState(false);
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [showMoreOptions, setShowMoreOptions] = useState(false);
  const [previewInvoice, setPreviewInvoice] = useState<InvoiceItem | null>(null);
  const [feedback, setFeedback] = useState<{ text: string; isError?: boolean } | null>(null);

  useEffect(() => {
    if (searchParams.get("action") === "create") {
      setShowCreate(true);
    }
  }, [searchParams]);

  // Collection inputs keyed by groupId
  const [collectGroupInputs, setCollectGroupInputs] = useState<
    Record<string, { weight: string; note: string; dcItems: DcDraftItem[] }>
  >({});
  const [collectPromise, setCollectPromise] = useState(() => defaultReadyByInput(24));
  const [newPromise, setNewPromise] = useState("");
  const [promiseReason, setPromiseReason] = useState("");
  const [cancelReason, setCancelReason] = useState("");
  const [selectedAddOns, setSelectedAddOns] = useState<Array<{ code: string; quantity: number }>>([]);
  const [draftNotes, setDraftNotes] = useState("");
  const [draftPickupAddr, setDraftPickupAddr] = useState("");
  const [draftReturnAddr, setDraftReturnAddr] = useState("");
  const [showDraftEdit, setShowDraftEdit] = useState(false);
  const [waDraftMsg, setWaDraftMsg] = useState("");
  const [showWaBox, setShowWaBox] = useState(false);

  useEffect(() => {
    if (!search.trim()) {
      setDebouncedSearch("");
      return;
    }
    const timer = setTimeout(() => setDebouncedSearch(search), 300);
    return () => clearTimeout(timer);
  }, [search]);

  const isSearching = Boolean(debouncedSearch.trim());

  const queryParams = useMemo(() => {
    const params: Record<string, unknown> = {
      search: debouncedSearch.trim() || undefined,
      priority: urgentOnly ? "URGENT" : undefined,
      page,
      limit: pageSize,
    };

    // When searching, search across all dates and statuses so any customer can be found
    if (isSearching) {
      return params;
    }

    if (stageTab === "ACTIVE") params.lifecycle = "ACTIVE";
    else if (stageTab === "NEW") params.lifecycle = "REQUESTED,COLLECTED";
    else if (stageTab === "WASHING") params.lifecycle = "RECEIVED,PROCESSING";
    else if (stageTab === "READY") params.lifecycle = "READY,PARTIALLY_HANDED_OVER";
    else if (stageTab === "DONE") params.lifecycle = "COMPLETED";

    if (stageTab === "DONE") {
      params.sort = "newest";
      return params;
    }

    params.sort = "due_asc";
    if (dayFilter === "LATE") {
      params.overdue = "true";
    } else if (dayFilter === "TODAY") {
      const { from, to } = getLocalDayRange(0);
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
  }, [debouncedSearch, isSearching, urgentOnly, page, pageSize, stageTab, dayFilter, pickedDate]);

  const { data: settings } = useLaundrySettings();
  const { data: dashboard } = useLaundryDashboard();
  const { data: ordersData, isLoading, isPlaceholderData } = useLaundryOrders(queryParams);
  const { data: detail } = useLaundryOrder(selectedOrderId);
  const [showCustomerDetails, setShowCustomerDetails] = useState(false);

  const salesOrderId = detail?.order?.salesOrderId || null;
  const { data: orderInvoicesData } = useQuery({
    queryKey: ["laundry", workspaceId, "order-invoice", salesOrderId],
    queryFn: () => getInvoices({ salesOrderId: salesOrderId!, limit: 5 }),
    enabled: Boolean(workspaceId && salesOrderId && canReadInvoices),
  });
  const activeInvoice =
    (orderInvoicesData?.data || []).find((inv) => inv.status === "ISSUED" || inv.status === "DRAFT") || null;

  const { data: invoiceSettings } = useQuery({
    queryKey: ["invoice-settings", workspaceId],
    queryFn: () => getInvoiceSettings(),
    enabled: Boolean(workspaceId && canReadInvoices),
  });
  const docProps = mapInvoiceSettingsToDocumentProps(invoiceSettings);

  const selectedCustomerId = detail?.order?.customer?.customerId;
  const selectedCustomerType = detail?.order?.customer?.customerType;
  const { data: customerPerson } = useQuery({
    queryKey: ["crm-person", selectedCustomerId],
    queryFn: () => getPerson(selectedCustomerId!),
    enabled: Boolean(
      workspaceId && showCustomerDetails && selectedCustomerId && selectedCustomerType === "PERSON",
    ),
  });

  const invalidate = () => qc.invalidateQueries({ queryKey: ["laundry", workspaceId] });

  const filteredOrders = ordersData?.items || [];
  const totalOrders = ordersData?.total ?? filteredOrders.length;
  const totalPages = Math.max(1, Math.ceil(totalOrders / pageSize));
  const showDayGroups = !isSearching;

  // Reset page when filters or page size change
  useEffect(() => {
    setPage(1);
  }, [debouncedSearch, stageTab, dayFilter, pickedDate, urgentOnly, pageSize]);

  // Clamp page if total shrinks (e.g. completing/cancelling the last order on a page)
  useEffect(() => {
    if (ordersData && page > totalPages) {
      setPage(totalPages);
    }
  }, [ordersData, page, totalPages]);

  // Auto-select first visible order if none selected
  useEffect(() => {
    if (!selectedOrderId && filteredOrders.length > 0) {
      setSelectedOrderId(filteredOrders[0]._id);
    }
  }, [filteredOrders, selectedOrderId]);

  const collectMutation = useMutation({
    mutationFn: () => {
      if (!detail?.order) throw new Error("No order selected");
      const groups = detail.order.serviceGroups.map((g) => {
        const entry = collectGroupInputs[g.groupId] || {
          weight: g.collectedQuantity != null ? String(g.collectedQuantity) : (g.receivedQuantity != null ? String(g.receivedQuantity) : ""),
          note: g.garmentCountNote || "",
          dcItems: createInitialDcItems(g.dcItems, settings),
        };
        if (g.code === "DC") {
          return {
            groupId: g.groupId,
            code: "DC",
            dcItems: toDcItemPayloads(entry.dcItems, settings),
          };
        }
        return {
          groupId: g.groupId,
          code: g.code,
          collectedQuantity: Number(entry.weight || g.collectedQuantity || 0),
          garmentCount: g.garmentCount ?? undefined,
          garmentCountNote: entry.note || undefined,
        };
      });
      return collectLaundryOrder(detail.order._id, {
        commandId: crypto.randomUUID(),
        expectedRevision: detail.order.revision,
        promisedReturnAt: new Date(collectPromise).toISOString(),
        serviceGroups: groups,
      });
    },
    onSuccess: () => {
      setFeedback({ text: "Clothes pickup confirmed! Ready for Check-In & Tags." });
      invalidate();
    },
    onError: (err: any) =>
      setFeedback({ text: err?.response?.data?.message || err?.message || "Could not confirm pickup", isError: true }),
  });

  const confirmPriceMutation = useMutation({
    mutationFn: () => {
      if (!detail?.order) throw new Error("No order selected");
      return confirmLaundryPrice(detail.order._id, {
        commandId: crypto.randomUUID(),
        expectedRevision: detail.order.revision,
        addOns: selectedAddOns.length > 0 ? selectedAddOns : undefined,
      });
    },
    onSuccess: () => {
      setFeedback({ text: "Price confirmed and bill created." });
      setSelectedAddOns([]);
      invalidate();
    },
    onError: (err: any) =>
      setFeedback({ text: err?.response?.data?.message || err?.message || "Could not confirm price", isError: true }),
  });

  const editDraftMutation = useMutation({
    mutationFn: () => {
      if (!detail?.order) throw new Error("No order selected");
      return updateLaundryDraft(detail.order._id, {
        expectedRevision: detail.order.revision,
        notes: draftNotes.trim() || null,
        pickupAddress: draftPickupAddr.trim() || null,
        returnAddress: draftReturnAddr.trim() || null,
      });
    },
    onSuccess: () => {
      setFeedback({ text: "Order details updated." });
      setShowDraftEdit(false);
      invalidate();
    },
    onError: (err: any) =>
      setFeedback({ text: err?.response?.data?.message || err?.message || "Could not update order", isError: true }),
  });

  const waMutation = useMutation({
    mutationFn: () => {
      if (!detail?.order?.customer?.phone) throw new Error("Customer phone not available");
      return sendTextMessage({
        to: detail.order.customer.phone,
        body: waDraftMsg.trim(),
      });
    },
    onSuccess: () => {
      setFeedback({ text: "WhatsApp message sent!" });
      setShowWaBox(false);
    },
    onError: (err: any) =>
      setFeedback({ text: err?.response?.data?.message || err?.message || "Could not send WhatsApp", isError: true }),
  });

  const promiseMutation = useMutation({
    mutationFn: () =>
      changeLaundryPromise(detail!.order._id, {
        commandId: crypto.randomUUID(),
        expectedRevision: detail!.order.revision,
        promisedReturnAt: new Date(newPromise).toISOString(),
        reason: promiseReason,
      }),
    onSuccess: () => {
      setNewPromise("");
      setPromiseReason("");
      setFeedback({ text: "Ready-by time updated." });
      invalidate();
    },
  });

  const priorityMutation = useMutation({
    mutationFn: (nextPriority: "NORMAL" | "URGENT") =>
      updateLaundryPriority(detail!.order._id, {
        expectedRevision: detail!.order.revision,
        priority: nextPriority,
      }),
    onSuccess: () => {
      setFeedback({ text: "Order priority updated." });
      invalidate();
    },
  });

  const cancelMutation = useMutation({
    mutationFn: () =>
      cancelLaundryOrder(detail!.order._id, {
        commandId: crypto.randomUUID(),
        expectedRevision: detail!.order.revision,
        reason: cancelReason,
      }),
    onSuccess: () => {
      setCancelReason("");
      setFeedback({ text: "Order cancelled." });
      invalidate();
    },
  });

  const printInvoiceMutation = useMutation({
    mutationFn: async (targetOrder: LaundryOrder) => {
      let soId = targetOrder.salesOrderId || null;
      if (!soId || targetOrder.pricingStatus !== "CONFIRMED") {
        const res = await confirmLaundryPrice(targetOrder._id, {
          commandId: crypto.randomUUID(),
          expectedRevision: targetOrder.revision,
        });
        soId = res?.order?.salesOrderId || res?.salesOrder?._id || null;
      }
      if (!soId) throw new Error("Failed to prepare invoice");

      const existing = await getInvoices({ salesOrderId: soId, limit: 5 });
      let inv =
        (existing.data || []).find((row) => row.status === "ISSUED" || row.status === "DRAFT") || null;
      if (!inv) {
        try {
          inv = await createInvoiceFromSalesOrder(soId);
        } catch (err: any) {
          if (err?.response?.status !== 409) throw err;
          const retry = await getInvoices({ salesOrderId: soId, limit: 5 });
          inv =
            (retry.data || []).find((row) => row.status === "ISSUED" || row.status === "DRAFT") || null;
          if (!inv) throw err;
        }
      }
      if (inv.status === "DRAFT") {
        inv = await issueInvoice(inv._id);
      }
      return inv;
    },
    onSuccess: (inv) => {
      setPreviewInvoice(inv);
      invalidate();
      qc.invalidateQueries({ queryKey: ["invoices"] });
    },
    onError: (err: any) =>
      setFeedback({
        text: err?.response?.data?.message || err?.message || "Could not prepare invoice",
        isError: true,
      }),
  });

  const handleOpenInvoicePrint = (targetOrder: LaundryOrder) => {
    if (
      activeInvoice &&
      targetOrder.salesOrderId &&
      activeInvoice.salesOrderId === targetOrder.salesOrderId &&
      activeInvoice.status === "ISSUED"
    ) {
      setPreviewInvoice(activeInvoice);
      return;
    }
    printInvoiceMutation.mutate(targetOrder);
  };

  const counts = dashboard?.counts;
  const order = detail?.order;
  const lifecycleMeta = order ? LIFECYCLE_UI[order.lifecycle] : null;
  const canPrintSelectedOrderInvoice = Boolean(
    order &&
      ["RECEIVED", "PROCESSING", "READY", "PARTIALLY_HANDED_OVER", "COMPLETED"].includes(order.lifecycle) &&
      (activeInvoice?.status === "ISSUED"
        ? canReadInvoices
        : canWriteInvoices && (Boolean(order.salesOrderId) || canConfirmLaundryOrder)),
  );

  return (
    <div className="p-6 space-y-5 max-w-7xl mx-auto">
      <LaundryStageNav />

      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-3xl font-bold tracking-tight">Laundry orders</h1>
        <button
          onClick={() => setShowCreate(true)}
          className="inline-flex items-center gap-2 rounded-lg bg-[#006948] hover:bg-[#00855d] px-5 py-3 text-sm font-semibold text-white shadow-sm transition-colors"
        >
          <Plus className="h-4 w-4" />
          New order
        </button>
      </div>

      {feedback && (
        <div
          className={`rounded-lg border px-4 py-2.5 text-sm flex items-center justify-between ${
            feedback.isError
              ? "bg-rose-50 border-rose-200 text-rose-800"
              : "bg-emerald-50 border-emerald-200 text-emerald-800"
          }`}
        >
          <span>{feedback.text}</span>
          <button onClick={() => setFeedback(null)} className="text-xs underline ml-4">
            Dismiss
          </button>
        </div>
      )}

      {/* Two-Pane Split: 64% Order List | 36% Selected Order Details */}
      <div className="flex flex-col lg:flex-row gap-6 items-start min-w-0">
        {/* Left Column: 64% */}
        <section className="w-full lg:w-[64%] min-w-0 flex flex-col gap-5">
          {/* Search & Filters Card */}
          <div className="bg-card border rounded-xl p-5 flex flex-col gap-4">
            <div className="flex flex-col gap-2">
              <label className="text-sm font-semibold text-foreground" htmlFor="laundry-order-search">
                Find an order
              </label>
              <div className="relative">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <input
                  id="laundry-order-search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Name, phone or order number"
                  className="w-full h-12 pl-10 pr-4 rounded-lg border bg-background text-base focus:border-[#006948] focus:ring-2 focus:ring-[#006948]/20 focus:outline-none"
                />
              </div>
            </div>

            <div aria-label="Order status filters" className="flex flex-wrap items-center gap-2" role="tablist">
              {[
                {
                  id: "ACTIVE" as const,
                  label: "Active",
                  count: counts ? counts.requested + counts.collected + counts.received + counts.processing + counts.ready : undefined,
                },
                {
                  id: "NEW" as const,
                  label: "New / Pickup",
                  count: counts ? counts.requested + counts.collected : undefined,
                },
                {
                  id: "WASHING" as const,
                  label: "Washing",
                  count: counts ? counts.received + counts.processing : undefined,
                },
                {
                  id: "READY" as const,
                  label: "Ready",
                  count: counts ? counts.ready : undefined,
                },
                {
                  id: "DONE" as const,
                  label: "Done",
                  count: counts?.completed,
                },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setStageTab(t.id)}
                  className={`px-4 py-2 rounded-full text-sm font-semibold transition-colors ${
                    stageTab === t.id
                      ? "bg-[#006948] text-white"
                      : "bg-[#eff4ff] dark:bg-muted text-foreground hover:bg-[#dce9ff] dark:hover:bg-muted/80"
                  }`}
                >
                  {t.label}{t.count !== undefined ? ` (${t.count})` : ""}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setUrgentOnly((v) => !v)}
                className={`px-4 py-2 rounded-full text-sm font-semibold transition-colors inline-flex items-center gap-1.5 ${
                  urgentOnly
                    ? "bg-[#b90538] text-white"
                    : "bg-[#eff4ff] dark:bg-muted text-foreground hover:bg-[#dce9ff] dark:hover:bg-muted/80"
                }`}
              >
                <Zap className={`h-4 w-4 ${urgentOnly ? "text-white" : "text-[#b90538]"}`} />
                <span>Urgent{counts?.urgentOpen ? ` (${counts.urgentOpen})` : ""}</span>
              </button>
            </div>

            {isSearching ? (
              <p className="text-xs text-[#006948] font-medium">
                Searching all orders &amp; dates ({totalOrders} found)
              </p>
            ) : stageTab !== "DONE" ? (
              <div className="flex flex-wrap items-center gap-2 pt-2 border-t">
                <span className="text-xs font-semibold text-muted-foreground mr-1">Ready day:</span>
                {[
                  { id: "ALL" as const, label: "All days" },
                  { id: "LATE" as const, label: `Late${counts?.overdue ? ` (${counts.overdue})` : ""}` },
                  { id: "TODAY" as const, label: "Today" },
                  { id: "TOMORROW" as const, label: "Tomorrow" },
                ].map((d) => {
                  const isLate = d.id === "LATE";
                  const active = dayFilter === d.id;
                  return (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => setDayFilter(d.id)}
                      className={`px-3.5 py-1.5 rounded-lg text-sm font-semibold transition-colors border ${
                        active
                          ? isLate
                            ? "bg-[#b90538] text-white border-[#b90538]"
                            : "bg-[#006948] text-white border-[#006948]"
                          : isLate && (counts?.overdue ?? 0) > 0
                            ? "bg-rose-50 text-[#b90538] border-rose-200 hover:bg-rose-100"
                            : "bg-background text-foreground hover:bg-muted"
                      }`}
                    >
                      {d.label}
                    </button>
                  );
                })}
                <input
                  type="date"
                  aria-label="Pick a specific date"
                  value={dayFilter === "DATE" ? pickedDate : ""}
                  onChange={(e) => {
                    const val = e.target.value;
                    setPickedDate(val);
                    setDayFilter(val ? "DATE" : "ALL");
                  }}
                  className={`h-9 px-3 rounded-lg border text-sm font-medium ${
                    dayFilter === "DATE"
                      ? "border-[#006948] bg-[#006948]/10 text-[#006948]"
                      : "bg-background text-foreground"
                  }`}
                />
              </div>
            ) : null}
          </div>

          {/* Order List Table */}
          <div className="bg-card border rounded-xl overflow-hidden">
            {isLoading ? (
              <div className="p-10 flex items-center justify-center text-muted-foreground">
                <Loader2 className="h-5 w-5 animate-spin mr-2" /> Loading orders...
              </div>
            ) : filteredOrders.length === 0 ? (
              <div className="p-10 text-center space-y-3">
                <p className="text-sm text-muted-foreground">
                  {dayFilter !== "ALL" && !isSearching
                    ? "No orders for this day."
                    : "No orders in this view yet."}
                </p>
                {dayFilter !== "ALL" && !isSearching ? (
                  <button
                    type="button"
                    onClick={() => setDayFilter("ALL")}
                    className="inline-flex items-center gap-1.5 rounded-lg border px-4 py-2 text-sm font-semibold hover:bg-muted"
                  >
                    Show all days
                  </button>
                ) : (
                  <button
                    onClick={() => setShowCreate(true)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#006948] px-4 py-2.5 text-sm font-semibold text-white"
                  >
                    <Plus className="h-4 w-4" /> Create First Order
                  </button>
                )}
              </div>
            ) : (
              <>
                <div className="max-h-[calc(100vh-20rem)] overflow-y-auto">
                <table className="w-full text-left border-collapse">
                  <thead className="sticky top-0 z-10">
                    <tr className="border-b bg-[#eff4ff] dark:bg-muted/95">
                      <th className="py-2.5 px-4 text-xs font-semibold text-muted-foreground">Order &amp; Customer</th>
                      <th className="py-2.5 px-4 text-xs font-semibold text-muted-foreground">Status &amp; Bill</th>
                      <th className="py-2.5 px-4 text-xs font-semibold text-muted-foreground">Ready by</th>
                    </tr>
                  </thead>
                  <tbody className={`divide-y transition-opacity ${isPlaceholderData ? "opacity-60 pointer-events-none" : ""}`}>
                    {filteredOrders.map((o, idx) => {
                      const ui = LIFECYCLE_UI[o.lifecycle];
                      const isSelected = selectedOrderId === o._id;
                      const groupDate = stageTab === "DONE" ? o.createdAt : o.promisedReturnAt;
                      const prevGroupDate =
                        idx > 0
                          ? stageTab === "DONE"
                            ? filteredOrders[idx - 1].createdAt
                            : filteredOrders[idx - 1].promisedReturnAt
                          : null;
                      const group = showDayGroups ? getOrderDayGroup(groupDate, o.lifecycle) : null;
                      const prevGroup =
                        showDayGroups && idx > 0
                          ? getOrderDayGroup(prevGroupDate, filteredOrders[idx - 1].lifecycle)
                          : null;
                      const showHeader = Boolean(group && (!prevGroup || prevGroup.key !== group.key));
                      const isLateRow = group?.tone === "late";

                      const serviceNames = (o.serviceGroups || [])
                        .map((g) => getServiceLabel(g.code, settings))
                        .join(", ");
                      const totalKg = (o.serviceGroups || []).reduce(
                        (sum, g) => sum + (g.code === "DC" ? 0 : (g.billableQuantity ?? g.receivedQuantity ?? g.collectedQuantity ?? 0)),
                        0,
                      );
                      const totalClothes = (o.serviceGroups || []).reduce(
                        (sum, g) => sum + (g.garmentCount ?? (g.code === "DC" ? g.dcItems?.reduce((ds, d) => ds + d.pieces, 0) : 0)),
                        0,
                      );
                      const flowLabel = getOrderFlowLabel(o);
                      const summaryParts = [
                        serviceNames,
                        totalKg > 0 ? `${totalKg} kg` : null,
                        totalClothes > 0 ? `${totalClothes} clothes` : null,
                        flowLabel,
                      ].filter(Boolean);
                      const showPhone =
                        Boolean(o.customer.phone) &&
                        !o.customer.displayName.includes(o.customer.phone!);

                      return [
                        showHeader && group ? (
                          <tr key={`group-${group.key}-${idx}`} className={DAY_GROUP_HEADER_CLASS[group.tone]}>
                            <td colSpan={3} className="py-1.5 px-4 text-xs font-bold uppercase tracking-wide">
                              {group.label}
                            </td>
                          </tr>
                        ) : null,
                        <tr
                          key={o._id}
                          onClick={() => {
                            setSelectedOrderId(o._id);
                            setFeedback(null);
                          }}
                          className={`cursor-pointer transition-colors ${
                            isSelected
                              ? "bg-[#85f8c4]/25 border-l-4 border-l-[#006948]"
                              : "hover:bg-[#eff4ff]/60 dark:hover:bg-muted/40"
                          }`}
                        >
                          <td className="py-2.5 px-4">
                            <div className="flex items-center gap-2">
                              <span className="text-sm font-semibold text-foreground">{o.customer.displayName}</span>
                              {o.priority === "URGENT" && (
                                <Zap className="h-3.5 w-3.5 text-[#b90538] shrink-0" />
                              )}
                            </div>
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs mt-0.5">
                              <span className={`font-semibold ${isSelected ? "text-[#006948]" : "text-muted-foreground"}`}>
                                #{o.orderNumber}
                              </span>
                              {showPhone && (
                                <span className="text-muted-foreground">· {o.customer.phone}</span>
                              )}
                            </div>
                            {summaryParts.length > 0 && (
                              <div className="text-xs text-muted-foreground mt-0.5 truncate max-w-[320px]">
                                {summaryParts.join(" · ")}
                              </div>
                            )}
                          </td>
                          <td className="py-2.5 px-4">
                            <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-xs font-semibold ${ui.badgeClass}`}>
                              {ui.label}
                            </span>
                            <div className="text-xs mt-1 font-semibold text-[#006948]">
                              {o.billTotal != null ? (
                                <span>
                                  Bill ₹{o.billTotal}
                                  {o.billPaid && (
                                    <span className="ml-1.5 text-[11px] font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 rounded px-1.5 py-0.5">
                                      Paid
                                    </span>
                                  )}
                                </span>
                              ) : (
                                <span className="text-muted-foreground font-normal">Pending</span>
                              )}
                            </div>
                          </td>
                          <td className="py-2.5 px-4 whitespace-nowrap">
                            <div className={`text-xs font-semibold ${isLateRow ? "text-[#b90538]" : "text-foreground"}`}>
                              {formatHumanDate(o.promisedReturnAt)}
                            </div>
                          </td>
                        </tr>,
                      ];
                    })}
                  </tbody>
                </table>
                </div>
                {totalOrders > 0 && (() => {
                  const startItem = (page - 1) * pageSize + 1;
                  const endItem = Math.min(page * pageSize, totalOrders);
                  const pageButtons: Array<number | "ellipsis"> = [];
                  if (totalPages <= 7) {
                    for (let p = 1; p <= totalPages; p += 1) pageButtons.push(p);
                  } else {
                    pageButtons.push(1);
                    if (page > 3) pageButtons.push("ellipsis");
                    for (let p = Math.max(2, page - 1); p <= Math.min(totalPages - 1, page + 1); p += 1) {
                      pageButtons.push(p);
                    }
                    if (page < totalPages - 2) pageButtons.push("ellipsis");
                    pageButtons.push(totalPages);
                  }
                  return (
                    <div className="px-4 py-3 border-t bg-muted/20 flex flex-wrap items-center justify-between gap-3 text-xs text-muted-foreground">
                      <div className="flex items-center gap-3">
                        <span>
                          Showing <strong className="text-foreground">{startItem}–{endItem}</strong> of{" "}
                          <strong className="text-foreground">{totalOrders}</strong>
                        </span>
                        <label className="inline-flex items-center gap-1.5">
                          <span>Per page</span>
                          <select
                            value={pageSize}
                            onChange={(e) => setPageSize(Number(e.target.value))}
                            className="rounded-md border bg-background px-2 py-1 text-xs font-medium text-foreground"
                          >
                            {[10, 20, 50].map((n) => (
                              <option key={n} value={n}>
                                {n}
                              </option>
                            ))}
                          </select>
                        </label>
                      </div>
                      {totalPages > 1 && (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            disabled={page <= 1}
                            onClick={() => setPage((p) => Math.max(1, p - 1))}
                            className="rounded-lg border bg-background px-2.5 py-1.5 font-semibold text-foreground hover:bg-muted disabled:opacity-40 transition-colors"
                          >
                            Prev
                          </button>
                          {pageButtons.map((item, idx) =>
                            item === "ellipsis" ? (
                              <span key={`e-${idx}`} className="px-1.5">
                                …
                              </span>
                            ) : (
                              <button
                                key={item}
                                type="button"
                                onClick={() => setPage(item)}
                                className={`min-w-[28px] rounded-lg border px-2 py-1.5 font-semibold transition-colors ${
                                  item === page
                                    ? "bg-[#006948] border-[#006948] text-white"
                                    : "bg-background text-foreground hover:bg-muted"
                                }`}
                              >
                                {item}
                              </button>
                            ),
                          )}
                          <button
                            type="button"
                            disabled={page >= totalPages}
                            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                            className="rounded-lg border bg-background px-2.5 py-1.5 font-semibold text-foreground hover:bg-muted disabled:opacity-40 transition-colors"
                          >
                            Next
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })()}
              </>
            )}
          </div>
        </section>

        {/* Right Column: 36% Selected Order Details Panel */}
        <aside className="w-full lg:w-[36%] min-w-0 bg-card border rounded-xl p-6 flex flex-col gap-5 lg:sticky lg:top-6">
          {!order || !lifecycleMeta ? (
            <div className="text-sm text-muted-foreground py-12 text-center">
              Click any order on the left to see its status and next step.
            </div>
          ) : (
            <>
              {/* Prominent Order Number & Customer Name */}
              <div className="flex items-start justify-between gap-3 pb-4 border-b">
                <div className="min-w-0">
                  <div className="text-base font-bold text-[#006948]">#{order.orderNumber}</div>
                  <h2 className="text-2xl font-bold text-foreground mt-0.5 truncate">{order.customer.displayName}</h2>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {order.customer.phone && (
                    <a
                      href={`tel:${order.customer.phone}`}
                      className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold hover:bg-muted"
                    >
                      <Phone className="h-3.5 w-3.5 text-[#006948]" />
                      Call
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => setShowCustomerDetails((v) => !v)}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold hover:bg-muted ${
                      showCustomerDetails ? "bg-muted" : ""
                    }`}
                  >
                    <User className="h-3.5 w-3.5 text-[#006948]" />
                    Customer
                  </button>
                </div>
              </div>

              {showCustomerDetails && (
                <div className="rounded-xl border bg-[#eff4ff]/60 dark:bg-muted/30 p-3.5 space-y-2 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-foreground">Customer details</span>
                    <Link
                      href={`/crm/customer-360?recordType=${
                        order.customer.customerType === "COMPANY" ? "Company" : "Person"
                      }&recordId=${encodeURIComponent(order.customer.customerId)}`}
                      className="inline-flex items-center gap-1 text-[#006948] font-semibold hover:underline"
                    >
                      Full Profile <ExternalLink className="h-3 w-3" />
                    </Link>
                  </div>
                  {order.customer.phone && (
                    <div className="text-muted-foreground">
                      Phone: <span className="font-medium text-foreground">{order.customer.phone}</span>
                    </div>
                  )}
                  {(order.pickupAddress || order.returnAddress) && (
                    <div className="text-muted-foreground flex items-start gap-1.5">
                      <MapPin className="h-3.5 w-3.5 text-[#006948] shrink-0 mt-0.5" />
                      <div>
                        {order.pickupAddress && (
                          <div>
                            Pickup: <span className="text-foreground">{order.pickupAddress}</span>
                          </div>
                        )}
                        {order.returnAddress && order.returnAddress !== order.pickupAddress && (
                          <div>
                            Return: <span className="text-foreground">{order.returnAddress}</span>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                  {customerPerson?.emails?.[0]?.email && (
                    <div className="text-muted-foreground">
                      Email: <span className="font-medium text-foreground">{customerPerson.emails[0].email}</span>
                    </div>
                  )}
                  {(customerPerson?.addresses?.length ?? 0) > 0 && (
                    <div className="space-y-1 pt-1 border-t border-border/60">
                      <div className="font-medium text-muted-foreground">Saved addresses</div>
                      {customerPerson!.addresses!.map((addr, idx) => {
                        const text = formatCustomerAddress(addr);
                        const hasCoords =
                          typeof addr.location?.latitude === "number" &&
                          typeof addr.location?.longitude === "number";
                        return (
                          <div key={addr._id || idx} className="flex items-start justify-between gap-2">
                            <span className="text-foreground">
                              <strong>{addr.label || "Home"}</strong>
                              {addr.isDefault ? " (Default)" : ""}: {text}
                            </span>
                            {hasCoords && (
                              <a
                                href={buildGoogleMapsUrl(addr.location!.latitude!, addr.location!.longitude!)}
                                target="_blank"
                                rel="noreferrer"
                                className="text-[#006948] hover:underline shrink-0"
                              >
                                Map
                              </a>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* Promised Time Mint Banner */}
              <div className="flex items-center gap-3 px-4 py-3.5 rounded-lg bg-[#85f8c4]/30 border border-[#006948]/20">
                <Clock className="h-4 w-4 text-[#006948] shrink-0" />
                <div className="text-sm font-semibold text-foreground">
                  Ready by: {formatHumanDate(order.promisedReturnAt)}
                </div>
              </div>

              {/* 4-Step Visual Progress Bar */}
              {lifecycleMeta.step > 0 && (
                <div className="space-y-2.5">
                  <div className="text-xs font-semibold text-muted-foreground">Order progress</div>
                  <div className="grid grid-cols-4 gap-2">
                    {STAGE_STEPS.map((stepLabel, idx) => {
                      const stepNum = idx + 1;
                      const done = lifecycleMeta.step > stepNum;
                      const current = lifecycleMeta.step === stepNum;
                      return (
                        <div key={stepLabel} className="flex flex-col items-center gap-1.5 text-center">
                          <div
                            className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold ${
                              done
                                ? "bg-[#006948] text-white"
                                : current
                                  ? "bg-[#006948] text-white ring-4 ring-[#85f8c4]"
                                  : "bg-[#eff4ff] dark:bg-muted border text-muted-foreground"
                            }`}
                          >
                            {done ? "✓" : stepNum}
                          </div>
                          <span className={`text-xs ${current ? "font-bold text-[#006948]" : done ? "font-semibold text-foreground" : "text-muted-foreground"}`}>
                            {stepLabel}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Service & Item Details Card */}
              <div className="bg-[#eff4ff] dark:bg-muted/40 rounded-xl p-4 space-y-2.5 text-sm">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-muted-foreground">Service</span>
                  <span className="font-semibold text-foreground">{getOrderFlowLabel(order)}</span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-muted-foreground">Type</span>
                  <span className="font-semibold text-foreground">
                    {order.serviceGroups.map((g) => getServiceLabel(g.code, settings)).join(", ")}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-muted-foreground">Weight</span>
                  <span className="font-semibold text-foreground">
                    {(() => {
                      const kg = order.serviceGroups.reduce((s, g) => s + (g.receivedQuantity ?? g.collectedQuantity ?? 0), 0);
                      return kg > 0 ? `${kg} kg` : "—";
                    })()}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-muted-foreground">Items</span>
                  <span className="font-semibold text-foreground">
                    {order.serviceGroups.reduce(
                      (s, g) => s + (g.garmentCount ?? (g.code === "DC" ? g.dcItems?.reduce((ds, d) => ds + d.pieces, 0) : 0)),
                      0,
                    )}{" "}
                    clothes
                  </span>
                </div>
                {order.serviceGroups.some(
                  (g) => g.agreedRatePerUnit != null || g.dcItems?.some((d) => d.agreedRate != null)
                ) && (
                  <div className="pt-2 border-t space-y-1 text-xs">
                    {order.serviceGroups.map((g) => {
                      if (g.code === "DC") {
                        return g.dcItems.map((d, di) => (
                          <div key={`${g.groupId}-${di}`} className="flex items-center justify-between gap-2">
                            <span className="text-muted-foreground">
                              {d.label} ({d.pieces} × ₹{d.agreedRate ?? "—"})
                              {d.priceOverridden && d.standardUnitPrice != null && (
                                <span className="ml-1 text-amber-700">(Custom, std ₹{d.standardUnitPrice})</span>
                              )}
                            </span>
                            <span className="font-medium text-foreground">
                              {d.lineTotal != null ? `₹${d.lineTotal}` : "—"}
                            </span>
                          </div>
                        ));
                      }
                      const qty = g.billableQuantity ?? g.receivedQuantity ?? g.collectedQuantity;
                      return (
                        <div key={g.groupId} className="flex items-center justify-between gap-2">
                          <span className="text-muted-foreground">
                            {getServiceLabel(g.code, settings)} ({qty != null ? `${qty} kg × ` : ""}₹{g.agreedRatePerUnit ?? "—"}/kg)
                            {g.priceOverridden && g.standardUnitPrice != null && (
                              <span className="ml-1 text-amber-700">(Custom, std ₹{g.standardUnitPrice})</span>
                            )}
                          </span>
                          <span className="font-medium text-foreground">
                            {g.lineTotal != null ? `₹${g.lineTotal}` : "—"}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
                {(() => {
                  if (!detail.salesOrder) {
                    return (
                      <div className="pt-2.5 border-t flex items-center justify-between gap-2">
                        <span className="font-semibold text-foreground">Total</span>
                        <span className="font-bold text-base text-[#006948]">Pending</span>
                      </div>
                    );
                  }
                  const defaultTaxRate =
                    invoiceSettings?.defaultTax?.enabled && (invoiceSettings.defaultTax.ratePercent ?? 0) > 0
                      ? Number(invoiceSettings.defaultTax.ratePercent)
                      : 0;
                  const soTax = Number(detail.salesOrder.taxAmount || 0);
                  let billTaxAmount = 0;
                  let billGrandTotal = Number(detail.salesOrder.grandTotal || 0);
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

                  return (
                    <>
                      {billTaxAmount > 0 && (
                        <div className="pt-2 border-t flex items-center justify-between gap-2 text-xs">
                          <span className="text-muted-foreground">{billTaxLabel}</span>
                          <span className="font-medium text-foreground">₹{billTaxAmount}</span>
                        </div>
                      )}
                      <div className="pt-2.5 border-t flex items-center justify-between gap-2">
                        <span className="font-semibold text-foreground">
                          {billTaxAmount > 0 ? "Total (incl. tax)" : "Total"}
                        </span>
                        <span className="font-bold text-base text-[#006948]">Bill ₹{billGrandTotal}</span>
                      </div>
                    </>
                  );
                })()}
                {canPrintSelectedOrderInvoice && order && (
                  <button
                    type="button"
                    onClick={() => handleOpenInvoicePrint(order)}
                    disabled={printInvoiceMutation.isPending}
                    className="mt-2 w-full inline-flex items-center justify-center gap-2 rounded-lg border border-[#006948]/30 bg-background hover:bg-muted px-3.5 py-2 text-xs font-semibold text-[#006948] disabled:opacity-50"
                  >
                    {printInvoiceMutation.isPending ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Printer className="h-3.5 w-3.5" />
                    )}
                    {printInvoiceMutation.isPending ? "Preparing Invoice..." : "Print Invoice"}
                  </button>
                )}
              </div>

              {/* SINGLE CLEAR NEXT STEP */}
              <div className="border-t pt-4 space-y-3">
                {order.lifecycle === "REQUESTED" && (
                  <div className="space-y-2.5">
                    <div className="text-xs font-semibold text-foreground">Next Step: Confirm Clothes Pickup</div>
                    <label className="block text-xs text-muted-foreground">
                      Ready By
                      <input
                        type="datetime-local"
                        value={collectPromise}
                        onChange={(e) => setCollectPromise(e.target.value)}
                        className="mt-1 w-full rounded-lg border px-2.5 py-1.5 text-sm text-foreground bg-background"
                      />
                    </label>
                    {order.serviceGroups.map((g) => {
                      const entry = collectGroupInputs[g.groupId] || {
                        weight: g.collectedQuantity != null ? String(g.collectedQuantity) : (g.receivedQuantity != null ? String(g.receivedQuantity) : ""),
                        note: g.garmentCountNote || "",
                        dcItems: createInitialDcItems(g.dcItems, settings),
                      };
                      return (
                        <div key={g.groupId} className="rounded-lg border p-2.5 space-y-1.5">
                          <div className="text-xs font-medium">{getServiceLabel(g.code, settings)}</div>
                          {g.code === "DC" ? (
                            <DcItemsEditor
                              compact
                              items={entry.dcItems}
                              settings={settings}
                              onChange={(nextDcItems) =>
                                setCollectGroupInputs((prev) => ({
                                  ...prev,
                                  [g.groupId]: { ...entry, dcItems: nextDcItems },
                                }))
                              }
                            />
                          ) : (
                            <div className="grid grid-cols-2 gap-2">
                              <input
                                type="number"
                                step="0.1"
                                value={entry.weight}
                                onChange={(e) =>
                                  setCollectGroupInputs((prev) => ({
                                    ...prev,
                                    [g.groupId]: { ...entry, weight: e.target.value },
                                  }))
                                }
                                placeholder="Approx weight (Kg)"
                                className="rounded border px-2 py-1.5 text-xs"
                              />
                              <input
                                value={entry.note}
                                onChange={(e) =>
                                  setCollectGroupInputs((prev) => ({
                                    ...prev,
                                    [g.groupId]: { ...entry, note: e.target.value },
                                  }))
                                }
                                placeholder="Clothes count note"
                                className="rounded border px-2 py-1.5 text-xs"
                              />
                            </div>
                          )}
                        </div>
                      );
                    })}
                    <button
                      onClick={() => collectMutation.mutate()}
                      disabled={collectMutation.isPending || !collectPromise}
                      className="w-full rounded-lg bg-primary py-2.5 text-sm font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50"
                    >
                      {collectMutation.isPending ? "Saving..." : "Confirm Pickup & Continue"}
                    </button>
                  </div>
                )}

                {order.lifecycle === "COLLECTED" && (
                  <Link
                    href={`/laundry/receiving?orderId=${order._id}`}
                    className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-primary py-3.5 text-base font-semibold text-primary-foreground hover:opacity-90"
                  >
                    Check In &amp; Print Tags <ArrowRight className="h-5 w-5" />
                  </Link>
                )}

                {(order.lifecycle === "RECEIVED" || order.lifecycle === "PROCESSING") && (
                  <Link
                    href="/laundry/processing"
                    className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-primary py-3.5 text-base font-semibold text-primary-foreground hover:opacity-90"
                  >
                    Go to Washing <ArrowRight className="h-5 w-5" />
                  </Link>
                )}

                {(order.lifecycle === "READY" || order.lifecycle === "PARTIALLY_HANDED_OVER") && (
                  <Link
                    href={`/laundry/packing?orderId=${order._id}`}
                    className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 py-3.5 text-base font-semibold text-white hover:bg-emerald-700"
                  >
                    Collect Bill &amp; Hand Over <ArrowRight className="h-5 w-5" />
                  </Link>
                )}

                {order.lifecycle === "COMPLETED" && (
                  <div className="rounded-lg bg-emerald-50 border border-emerald-200 p-3 text-sm text-emerald-900 flex items-center justify-between">
                    <span className="inline-flex items-center gap-2 font-medium">
                      <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                      Completed & Handed Over
                    </span>
                    <Link href={`/laundry/packing?orderId=${order._id}`} className="text-xs underline font-medium">
                      View Bill
                    </Link>
                  </div>
                )}

                {order.lifecycle === "CANCELLED" && (
                  <div className="rounded-lg bg-rose-50 border border-rose-200 p-3 text-sm text-rose-800">
                    This order was cancelled.
                  </div>
                )}
              </div>

              {/* Collapsible More Options (Power-user tools tucked away) */}
              {!["COMPLETED", "CANCELLED"].includes(order.lifecycle) && (
                <div className="pt-1">
                  <button
                    type="button"
                    onClick={() => setShowMoreOptions((v) => !v)}
                    className="w-full h-11 px-4 rounded-lg border bg-background hover:bg-muted text-sm font-semibold flex items-center justify-center gap-2 transition-colors"
                  >
                    <span>More options</span>
                    {showMoreOptions ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                  </button>

                  {showMoreOptions && (
                    <div className="mt-3 space-y-4 pt-2 border-t">
                      <div className="flex items-center justify-between">
                        <span className="text-xs text-muted-foreground">Priority</span>
                        <button
                          onClick={() =>
                            priorityMutation.mutate(order.priority === "URGENT" ? "NORMAL" : "URGENT")
                          }
                          className="rounded-lg border px-2.5 py-1 text-xs font-medium hover:bg-muted"
                        >
                          {order.priority === "URGENT" ? "Switch to Normal" : "Mark as Urgent"}
                        </button>
                      </div>

                      {order.customer.phone && (
                        <div className="space-y-2">
                          <button
                            type="button"
                            onClick={() => {
                              setWaDraftMsg(
                                `Hi ${order.customer.displayName}, update on your laundry order ${order.orderNumber}: status is ${LIFECYCLE_UI[order.lifecycle]?.label || order.lifecycle}.${order.promisedReturnAt ? ` Ready by ${formatHumanDate(order.promisedReturnAt)}.` : ""}`
                              );
                              setShowWaBox((v) => !v);
                            }}
                            className="w-full rounded-lg border px-3 py-1.5 text-xs font-medium hover:bg-muted flex items-center justify-center gap-1.5"
                          >
                            <MessageSquare className="h-3.5 w-3.5 text-emerald-600" />
                            Send WhatsApp Update
                          </button>
                          {showWaBox && (
                            <div className="space-y-1.5 rounded-lg border p-2.5 bg-muted/20">
                              <textarea
                                rows={2}
                                value={waDraftMsg}
                                onChange={(e) => setWaDraftMsg(e.target.value)}
                                className="w-full rounded border px-2 py-1 text-xs bg-background"
                              />
                              <button
                                type="button"
                                onClick={() => waMutation.mutate()}
                                disabled={!waDraftMsg.trim() || waMutation.isPending}
                                className="w-full rounded bg-emerald-600 py-1.5 text-xs font-medium text-white hover:bg-emerald-700 disabled:opacity-50"
                              >
                                {waMutation.isPending ? "Sending..." : "Send Message"}
                              </button>
                            </div>
                          )}
                        </div>
                      )}

                      {order.lifecycle === "REQUESTED" && (
                        <div className="space-y-2">
                          <button
                            type="button"
                            onClick={() => {
                              setDraftNotes(order.notes || "");
                              setDraftPickupAddr(order.pickupAddress || "");
                              setDraftReturnAddr(order.returnAddress || "");
                              setShowDraftEdit((v) => !v);
                            }}
                            className="w-full rounded-lg border px-3 py-1.5 text-xs font-medium hover:bg-muted"
                          >
                            {showDraftEdit ? "Cancel Edit" : "Edit Order Details"}
                          </button>
                          {showDraftEdit && (
                            <div className="space-y-1.5 rounded-lg border p-2.5 bg-muted/20 text-xs">
                              {order.arrivalMethod === "HOME_PICKUP" && (
                                <input
                                  value={draftPickupAddr}
                                  onChange={(e) => setDraftPickupAddr(e.target.value)}
                                  placeholder="Pickup address"
                                  className="w-full rounded border px-2 py-1 bg-background"
                                />
                              )}
                              {order.returnMethod === "HOME_DELIVERY" && (
                                <input
                                  value={draftReturnAddr}
                                  onChange={(e) => setDraftReturnAddr(e.target.value)}
                                  placeholder="Delivery address"
                                  className="w-full rounded border px-2 py-1 bg-background"
                                />
                              )}
                              <input
                                value={draftNotes}
                                onChange={(e) => setDraftNotes(e.target.value)}
                                placeholder="Notes"
                                className="w-full rounded border px-2 py-1 bg-background"
                              />
                              <button
                                type="button"
                                onClick={() => editDraftMutation.mutate()}
                                disabled={editDraftMutation.isPending}
                                className="w-full rounded bg-primary py-1.5 font-medium text-primary-foreground"
                              >
                                {editDraftMutation.isPending ? "Saving..." : "Save Details"}
                              </button>
                            </div>
                          )}
                        </div>
                      )}

                      {order.pricingStatus === "PENDING" &&
                        ["COLLECTED", "RECEIVED", "PROCESSING", "READY"].includes(order.lifecycle) && (
                          <div className="space-y-2">
                            <div className="text-xs font-medium">Confirm Bill Price</div>
                            {(settings?.addOnRates?.filter((a) => a.isActive !== false).length || 0) > 0 && (
                              <div className="space-y-1.5">
                                {settings?.addOnRates
                                  .filter((a) => a.isActive !== false)
                                  .map((a) => {
                                    const existing = selectedAddOns.find((x) => x.code === a.code);
                                    return (
                                      <div key={a.code} className="flex items-center justify-between gap-2 text-xs">
                                        <label className="flex items-center gap-1.5 cursor-pointer">
                                          <input
                                            type="checkbox"
                                            checked={Boolean(existing)}
                                            onChange={(e) =>
                                              setSelectedAddOns((prev) =>
                                                e.target.checked
                                                  ? [...prev, { code: a.code, quantity: 1 }]
                                                  : prev.filter((x) => x.code !== a.code)
                                              )
                                            }
                                          />
                                          <span>{a.label} (₹{a.rate})</span>
                                        </label>
                                        {existing && (
                                          <input
                                            type="number"
                                            min={1}
                                            value={existing.quantity}
                                            onChange={(e) =>
                                              setSelectedAddOns((prev) =>
                                                prev.map((x) =>
                                                  x.code === a.code ? { ...x, quantity: Math.max(1, Number(e.target.value || 1)) } : x
                                                )
                                              )
                                            }
                                            className="w-14 rounded border px-2 py-0.5 text-xs"
                                          />
                                        )}
                                      </div>
                                    );
                                  })}
                              </div>
                            )}
                            <button
                              onClick={() => confirmPriceMutation.mutate()}
                              disabled={confirmPriceMutation.isPending}
                              className="w-full rounded-lg bg-emerald-600 py-2 text-xs font-medium text-white hover:bg-emerald-700 disabled:opacity-50"
                            >
                              {confirmPriceMutation.isPending ? "Confirming..." : "Confirm Price & Create Bill"}
                            </button>
                          </div>
                        )}

                      <div className="space-y-1.5">
                        <div className="text-xs font-medium">Change Ready-By Time</div>
                        <input
                          type="datetime-local"
                          value={newPromise}
                          onChange={(e) => setNewPromise(e.target.value)}
                          className="w-full rounded border px-2 py-1 text-xs"
                        />
                        <div className="flex gap-2">
                          <input
                            value={promiseReason}
                            onChange={(e) => setPromiseReason(e.target.value)}
                            placeholder="Reason (e.g. customer asked)"
                            className="flex-1 rounded border px-2 py-1 text-xs"
                          />
                          <button
                            onClick={() => promiseMutation.mutate()}
                            disabled={!newPromise || !promiseReason.trim()}
                            className="rounded border px-2.5 py-1 text-xs font-medium disabled:opacity-50"
                          >
                            Save
                          </button>
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <div className="text-xs font-medium text-rose-700">Cancel Order</div>
                        <div className="flex gap-2">
                          <input
                            value={cancelReason}
                            onChange={(e) => setCancelReason(e.target.value)}
                            placeholder="Why is this cancelled?"
                            className="flex-1 rounded border px-2 py-1 text-xs"
                          />
                          <button
                            onClick={() => cancelMutation.mutate()}
                            disabled={!cancelReason.trim()}
                            className="inline-flex items-center gap-1 rounded border border-rose-300 px-2.5 py-1 text-xs text-rose-700 disabled:opacity-50"
                          >
                            <Ban className="h-3 w-3" /> Cancel
                          </button>
                        </div>
                      </div>

                      <div className="pt-2 border-t">
                        <LaundryWorkTimeline order={order} workspaceId={workspaceId} />
                      </div>
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </aside>
      </div>

      {showCreate && (
        <CreateLaundryOrderModal
          workspaceId={workspaceId}
          settings={settings}
          onClose={() => setShowCreate(false)}
          onCreated={(created) => {
            setShowCreate(false);
            setSelectedOrderId(created._id);
            setFeedback({ text: `Order ${created.orderNumber} created!` });
            invalidate();
          }}
          onPrintInvoice={
            canWriteInvoices && canConfirmLaundryOrder
              ? (created) => {
                  setShowCreate(false);
                  setSelectedOrderId(created._id);
                  setFeedback({ text: `Order ${created.orderNumber} created!` });
                  invalidate();
                  printInvoiceMutation.mutate(created);
                }
              : undefined
          }
        />
      )}

      <InvoicePrintPreviewModal
        isOpen={Boolean(previewInvoice)}
        invoice={previewInvoice}
        onClose={() => setPreviewInvoice(null)}
        onInvoiceUpdated={(updated) => {
          setPreviewInvoice(updated);
          invalidate();
          qc.invalidateQueries({ queryKey: ["invoices"] });
        }}
        businessInfo={docProps.businessInfo}
        paymentInstructions={docProps.paymentInstructions}
        design={docProps.design}
      />
    </div>
  );
}
