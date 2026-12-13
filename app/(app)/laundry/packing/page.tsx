"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Package, ScanLine, CheckCircle2, HandHeart, Receipt, CreditCard, Printer, Banknote, Smartphone, Landmark, Calendar, Phone, MessageSquare, Search } from "lucide-react";
import { sendTextMessage } from "../../../../features/messages/message.api";
import { apiClient } from "../../../../lib/api/api-client";
import {
  useLaundryOrders,
  useLaundryOrder,
  useLaundrySettings,
} from "../../../../features/laundry/laundry.queries";
import {
  createLaundryPackage,
  scanPackageGarment,
  markLaundryOrderReady,
  counterHandover,
  confirmLaundryPrice,
} from "../../../../features/laundry/laundry-api";
import { LaundryStageNav } from "../../../../features/laundry/LaundryStageNav";
import { formatHumanDate, getLocalDayRange, LIFECYCLE_UI } from "../../../../features/laundry/laundry-labels";
import {
  getInvoices,
  getInvoiceSettings,
  createInvoiceFromSalesOrder,
  issueInvoice,
  recordInvoicePayment,
  reviseInvoiceDiscount,
  updateInvoice,
  type BillDiscountInput,
  type InvoiceItem,
  type PaymentMethod,
} from "../../../../lib/api/sales-api";
import { BillDiscountControl } from "../../../../components/sales/BillDiscountControl";
import { InvoicePrintPreviewModal } from "../../../../components/sales/InvoicePrintPreviewModal";
import { mapInvoiceSettingsToDocumentProps } from "../../../../lib/utils/invoice-settings-mapper";
import { useWorkspace } from "../../../../lib/workspace/workspace-context";

function toSimpleErrorMessage(err: any, fallback: string): string {
  const raw = String(err?.response?.data?.message || err?.message || fallback);
  const lower = raw.toLowerCase();
  if (lower.includes("cost layer") || lower.includes("insufficient inventory")) {
    return "Not enough stock added for this item. Please add stock first or ask the shop owner.";
  }
  if (lower.includes("revision") || lower.includes("conflict")) {
    return "This order was just updated. Please tap it again.";
  }
  return raw.replace(/\s+at location\s+[a-f0-9]{24}/gi, "");
}

function todayYmd(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

const PAGE_SIZE = 20;

export default function LaundryPackingPage() {
  const { activeWorkspaceId: workspaceId } = useWorkspace();
  const searchParams = useSearchParams();
  const qc = useQueryClient();

  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [dateFilter, setDateFilter] = useState<"TODAY" | "YESTERDAY" | "CUSTOM" | "ALL">("ALL");
  const [customDate, setCustomDate] = useState<string>(() => todayYmd());
  const [statusTab, setStatusTab] = useState<"ACTIVE" | "DONE">("ACTIVE");
  const [orderSearch, setOrderSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [page, setPage] = useState(1);
  const [scanToken, setScanToken] = useState("");
  const [useScanner, setUseScanner] = useState(false);
  const [activePackageId, setActivePackageId] = useState<string | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("CASH");
  const [previewInvoice, setPreviewInvoice] = useState<InvoiceItem | null>(null);
  const [selectedAddOns, setSelectedAddOns] = useState<Array<{ code: string; quantity: number }>>([]);
  const [showDiscountBox, setShowDiscountBox] = useState(false);
  const [billDiscount, setBillDiscount] = useState<BillDiscountInput | null>(null);
  const [billDiscountReason, setBillDiscountReason] = useState("");
  const [feedback, setFeedback] = useState<{ text: string; isError?: boolean } | null>(null);

  useEffect(() => {
    setShowDiscountBox(false);
    setBillDiscount(null);
    setBillDiscountReason("");
  }, [selectedOrderId]);

  useEffect(() => {
    const orderId = searchParams.get("orderId");
    if (orderId) setSelectedOrderId(orderId);
  }, [searchParams]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(orderSearch.trim());
    }, 300);
    return () => clearTimeout(timer);
  }, [orderSearch]);

  useEffect(() => {
    setPage(1);
  }, [debouncedSearch, dateFilter, customDate, statusTab]);

  const dateRange = useMemo(() => {
    if (dateFilter === "TODAY") return getLocalDayRange(0);
    if (dateFilter === "YESTERDAY") return getLocalDayRange(-1);
    if (dateFilter === "CUSTOM" && customDate) return getLocalDayRange(customDate);
    return null;
  }, [dateFilter, customDate]);

  const otherTab = statusTab === "ACTIVE" ? "DONE" : "ACTIVE";
  const { data: ordersData, isLoading: isLoadingOrders } = useLaundryOrders({
    page,
    limit: PAGE_SIZE,
    search: debouncedSearch || undefined,
    lifecycle: statusTab === "ACTIVE" ? "ACTIVE" : "COMPLETED",
    packingFrom: dateRange?.from,
    packingTo: dateRange?.to,
    packingTab: dateRange ? statusTab : undefined,
    includeReady: dateFilter === "TODAY" && statusTab === "ACTIVE" ? true : undefined,
  });
  const { data: otherTabData } = useLaundryOrders({
    page: 1,
    limit: 1,
    search: debouncedSearch || undefined,
    lifecycle: otherTab === "ACTIVE" ? "ACTIVE" : "COMPLETED",
    packingFrom: dateRange?.from,
    packingTo: dateRange?.to,
    packingTab: dateRange ? otherTab : undefined,
    includeReady: dateFilter === "TODAY" && otherTab === "ACTIVE" ? true : undefined,
  });
  const { data: detail } = useLaundryOrder(selectedOrderId);
  const { data: settings } = useLaundrySettings();

  const visibleOrders = ordersData?.items || [];
  const totalOrders = ordersData?.total ?? visibleOrders.length;
  const totalPages = Math.max(1, Math.ceil(totalOrders / PAGE_SIZE));
  const activeCount = statusTab === "ACTIVE" ? totalOrders : (otherTabData?.total ?? 0);
  const doneCount = statusTab === "DONE" ? totalOrders : (otherTabData?.total ?? 0);

  useEffect(() => {
    if (!selectedOrderId && visibleOrders.length > 0) {
      const next = visibleOrders.find((o) => ["READY", "PARTIALLY_HANDED_OVER", "PROCESSING"].includes(o.lifecycle));
      setSelectedOrderId((next || visibleOrders[0])._id);
    }
  }, [visibleOrders, selectedOrderId]);

  const salesOrderId = detail?.order?.salesOrderId || null;
  const { data: orderInvoicesData } = useQuery({
    queryKey: ["laundry", workspaceId, "order-invoice", salesOrderId],
    queryFn: () => getInvoices({ salesOrderId: salesOrderId!, limit: 5 }),
    enabled: Boolean(workspaceId && salesOrderId),
  });
  const activeInvoice =
    (orderInvoicesData?.data || []).find((inv) => inv.status === "ISSUED" || inv.status === "DRAFT") || null;

  useEffect(() => {
    const ord = detail?.order;
    if (!ord || activeInvoice) return;
    if (ord.discountType && (ord.discountValue ?? 0) > 0) {
      setBillDiscount({ type: ord.discountType, value: ord.discountValue ?? 0 });
      setBillDiscountReason(ord.discountReason || "");
    }
  }, [detail?.order?._id, detail?.order?.discountType, detail?.order?.discountValue, activeInvoice]);

  const { data: invoiceSettings } = useQuery({
    queryKey: ["invoice-settings", workspaceId],
    queryFn: () => getInvoiceSettings(),
    enabled: Boolean(workspaceId && activeInvoice),
  });
  const docProps = mapInvoiceSettingsToDocumentProps(invoiceSettings);

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ["laundry", workspaceId] });
    qc.invalidateQueries({ queryKey: ["invoices"] });
  };

  const createPkgMutation = useMutation({
    mutationFn: () => {
      const unpackable = (detail?.garments || []).filter((g) => !g.packageId && g.processingStatus !== "RETIRED");
      return createLaundryPackage(detail!.order._id, {
        commandId: crypto.randomUUID(),
        garmentIds: unpackable.map((g) => g._id),
      });
    },
    onSuccess: (pkg) => {
      setActivePackageId(pkg._id);
      setFeedback({ text: `Packed into ${pkg.packageNumber}` });
      invalidate();
    },
    onError: (err: any) =>
      setFeedback({ text: toSimpleErrorMessage(err, "Could not pack clothes. Please try again."), isError: true }),
  });

  const scanMutation = useMutation({
    mutationFn: () => {
      const pkgId = activePackageId || detail?.packages?.[0]?._id;
      if (!pkgId) throw new Error("Pack clothes into a bag first");
      return scanPackageGarment(pkgId, { garmentToken: scanToken });
    },
    onSuccess: (res) => {
      setScanToken("");
      setFeedback({
        text: res.duplicateScan
          ? `Already scanned (${res.scannedCount}/${res.expectedCount})`
          : `Scanned (${res.scannedCount}/${res.expectedCount})`,
      });
      invalidate();
    },
    onError: (err: any) =>
      setFeedback({ text: toSimpleErrorMessage(err, "Scan failed. Please try again."), isError: true }),
  });

  const readyMutation = useMutation({
    mutationFn: () =>
      markLaundryOrderReady(detail!.order._id, { expectedRevision: detail!.order.revision }),
    onSuccess: () => {
      setFeedback({ text: "Order is now Ready for Customer!" });
      invalidate();
    },
    onError: (err: any) =>
      setFeedback({ text: toSimpleErrorMessage(err, "Could not mark ready. Please try again."), isError: true }),
  });

  const packAndReadyMutation = useMutation({
    mutationFn: async () => {
      const unpackable = (detail?.garments || []).filter((g) => !g.packageId && g.processingStatus !== "RETIRED");
      if (unpackable.length > 0) {
        const pkg = await createLaundryPackage(detail!.order._id, {
          commandId: crypto.randomUUID(),
          garmentIds: unpackable.map((g) => g._id),
        });
        setActivePackageId(pkg._id);
      }
      return markLaundryOrderReady(detail!.order._id, { expectedRevision: detail!.order.revision });
    },
    onSuccess: () => {
      setFeedback({ text: "Packed and marked Ready for Customer!" });
      invalidate();
    },
    onError: (err: any) => {
      invalidate();
      setFeedback({ text: toSimpleErrorMessage(err, "Could not pack & mark ready. Please try again."), isError: true });
    },
  });

  const readyWaMutation = useMutation({
    mutationFn: () => {
      if (!detail?.order?.customer?.phone) throw new Error("Customer phone not available");
      if (!activeInvoice || activeInvoice.status !== "ISSUED" || activeInvoice.paymentStatus !== "PAID") throw new Error("A paid issued invoice is required");
      return apiClient.post(`/invoices/${activeInvoice._id}/whatsapp`, {
        templateName: "global_laundry_ready_invoice",
        bodyVariables: [detail.order.customer.displayName, detail.order.orderNumber, detail.order.returnMethod === "HOME_DELIVERY" ? "delivery" : "collection", invoiceSettings?.businessName || "", invoiceSettings?.phone || ""],
      });
    },
    onSuccess: () => setFeedback({ text: "WhatsApp ready notice sent!" }),
    onError: (err: any) =>
      setFeedback({ text: err?.response?.data?.message || err?.message || "Could not send WhatsApp", isError: true }),
  });

  const handoverMutation = useMutation({
    mutationFn: (packageIds: string[]) =>
      counterHandover(detail!.order._id, {
        commandId: crypto.randomUUID(),
        expectedRevision: detail!.order.revision,
        packageIds,
      }),
    onSuccess: () => {
      setFeedback({ text: "Handed over to customer! Order completed." });
      invalidate();
    },
    onError: (err: any) =>
      setFeedback({ text: toSimpleErrorMessage(err, "Could not complete handover. Please try again."), isError: true }),
  });

  const generateAndIssueMutation = useMutation({
    mutationFn: async () => {
      let soId = detail!.order.salesOrderId;
      if (detail!.order.pricingStatus !== "CONFIRMED" || !soId) {
        const res = await confirmLaundryPrice(detail!.order._id, {
          commandId: crypto.randomUUID(),
          expectedRevision: detail!.order.revision,
          addOns: selectedAddOns.length > 0 ? selectedAddOns : undefined,
        });
        soId = res?.order?.salesOrderId || res?.salesOrder?._id;
      }
      if (!soId) throw new Error("Failed to create bill");

      let inv = activeInvoice;
      const discountPayload =
        billDiscount && billDiscount.value > 0
          ? { discount: billDiscount, discountReason: billDiscountReason.trim() || null }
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
    onSuccess: (inv) => {
      setShowDiscountBox(false);
      setFeedback({ text: `Bill ${inv.invoiceId} ready (₹${inv.grandTotal.toFixed(2)}).` });
      invalidate();
    },
    onError: (err: any) =>
      setFeedback({ text: toSimpleErrorMessage(err, "Could not create bill. Please try again."), isError: true }),
  });

  const reviseDiscountMutation = useMutation({
    mutationFn: async () => {
      if (!activeInvoice) throw new Error("No bill found");
      return reviseInvoiceDiscount(activeInvoice._id, {
        discount: billDiscount && billDiscount.value > 0 ? billDiscount : null,
        discountReason: billDiscountReason.trim() || null,
      });
    },
    onSuccess: (inv) => {
      setShowDiscountBox(false);
      setFeedback({ text: `Updated bill ${inv.invoiceId} (₹${inv.grandTotal.toFixed(2)}).` });
      invalidate();
    },
    onError: (err: any) =>
      setFeedback({ text: toSimpleErrorMessage(err, "Could not update discount. Please try again."), isError: true }),
  });

  const payInvoiceMutation = useMutation({
    mutationFn: async () => {
      if (!activeInvoice) throw new Error("No bill found");
      return recordInvoicePayment(activeInvoice._id, {
        amount: activeInvoice.balanceDue,
        paymentMethod,
        idempotencyKey: crypto.randomUUID(),
        notes: `Laundry Order ${detail!.order.orderNumber}`,
      });
    },
    onSuccess: () => {
      setFeedback({ text: "Payment received! You can now hand over the bag." });
      invalidate();
    },
    onError: (err: any) =>
      setFeedback({ text: toSimpleErrorMessage(err, "Could not save payment. Please try again."), isError: true }),
  });

  const allowUnpaidHandover = Boolean(settings?.policies?.allowUnpaidHandover);
  const canHandover =
    allowUnpaidHandover ||
    (activeInvoice?.status === "ISSUED" && (activeInvoice?.balanceDue ?? 0) <= 0);

  const order = detail?.order;
  const isFinished = order ? ["COMPLETED", "CANCELLED"].includes(order.lifecycle) : false;
  const unpackedCount = (detail?.garments || []).filter(
    (g) => !g.packageId && g.processingStatus !== "RETIRED"
  ).length;
  const isPacked = Boolean(detail && detail.packages.length > 0 && unpackedCount === 0);
  const isPaid = Boolean(activeInvoice?.status === "ISSUED" && (activeInvoice?.balanceDue ?? 0) <= 0);
  const isReady = order ? ["READY", "PARTIALLY_HANDED_OVER", "COMPLETED"].includes(order.lifecycle) : false;
  const isHomeDelivery = order?.returnMethod === "HOME_DELIVERY";

  return (
    <div className="p-6 space-y-5 max-w-7xl mx-auto">
      <LaundryStageNav />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Ready &amp; Bill</h1>
          <p className="text-sm text-muted-foreground">
            Take payment and give clothes to the customer.
          </p>
        </div>
        {!isFinished && order && (
          <button
            type="button"
            onClick={() => setUseScanner((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors ${
              useScanner
                ? "border-primary bg-primary/10 text-primary"
                : "text-muted-foreground hover:text-foreground hover:bg-muted"
            }`}
          >
            <ScanLine className="h-4 w-4" /> {useScanner ? "Hide Scanner" : "Scan Bag"}
          </button>
        )}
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

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-4 rounded-2xl border bg-card p-3.5 space-y-3">
          {/* Search */}
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
            <input
              type="text"
              value={orderSearch}
              onChange={(e) => setOrderSearch(e.target.value)}
              placeholder="Search name, phone, or LAU-..."
              className="w-full rounded-xl border bg-background pl-8 pr-3 py-2 text-xs"
            />
          </div>

          {/* Date Filter Chips */}
          <div className="space-y-2">
            <div className="grid grid-cols-4 gap-1.5">
              {(
                [
                  { key: "ALL", label: "All" },
                  { key: "TODAY", label: "Today" },
                  { key: "YESTERDAY", label: "Yesterday" },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => setDateFilter(opt.key)}
                  className={`rounded-xl border px-2 py-2 text-xs font-semibold transition-colors ${
                    dateFilter === opt.key
                      ? "border-primary bg-primary/10 text-primary"
                      : "bg-background hover:bg-muted text-muted-foreground"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setDateFilter("CUSTOM")}
                className={`inline-flex items-center justify-center gap-1 rounded-xl border px-2 py-2 text-xs font-semibold transition-colors ${
                  dateFilter === "CUSTOM"
                    ? "border-primary bg-primary/10 text-primary"
                    : "bg-background hover:bg-muted text-muted-foreground"
                }`}
              >
                <Calendar className="h-3.5 w-3.5" /> Date
              </button>
            </div>
            {dateFilter === "CUSTOM" && (
              <input
                type="date"
                value={customDate}
                onChange={(e) => setCustomDate(e.target.value)}
                className="w-full rounded-xl border px-3 py-2 text-xs bg-background font-medium"
              />
            )}
          </div>

          {/* Active vs Completed Tabs */}
          <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-muted/50 p-1">
            <button
              type="button"
              onClick={() => setStatusTab("ACTIVE")}
              className={`rounded-lg py-2 text-xs font-bold transition-colors ${
                statusTab === "ACTIVE"
                  ? "bg-background text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              Active ({activeCount})
            </button>
            <button
              type="button"
              onClick={() => setStatusTab("DONE")}
              className={`rounded-lg py-2 text-xs font-bold transition-colors ${
                statusTab === "DONE"
                  ? "bg-background text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              Completed ({doneCount})
            </button>
          </div>

          {isLoadingOrders ? (
            <div className="rounded-xl border border-dashed p-6 text-center text-xs text-muted-foreground">
              Loading orders...
            </div>
          ) : visibleOrders.length === 0 ? (
            <div className="rounded-xl border border-dashed p-6 text-center text-xs text-muted-foreground space-y-2">
              <p>
                {statusTab === "ACTIVE"
                  ? "No active orders for this filter."
                  : "No completed orders for this filter."}
              </p>
              {statusTab === "ACTIVE" && doneCount > 0 && (
                <button
                  type="button"
                  onClick={() => setStatusTab("DONE")}
                  className="text-primary font-semibold underline"
                >
                  View Completed ({doneCount})
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-1.5">
              {visibleOrders.map((o) => {
                const ui = LIFECYCLE_UI[o.lifecycle];
                const garmentTotal = (o.serviceGroups || []).reduce((sum, g) => sum + (g.garmentCount ?? 0), 0);
                const isOverdue =
                  !["COMPLETED", "CANCELLED"].includes(o.lifecycle) &&
                  Boolean(o.promisedReturnAt) &&
                  new Date(o.promisedReturnAt!).getTime() < Date.now();
                return (
                  <button
                    key={o._id}
                    onClick={() => {
                      setSelectedOrderId(o._id);
                      setActivePackageId(null);
                      setFeedback(null);
                    }}
                    className={`w-full text-left rounded-xl border px-3 py-2.5 text-sm transition-colors ${
                      selectedOrderId === o._id
                        ? "border-primary bg-primary/5 ring-1 ring-primary"
                        : "hover:bg-muted/40"
                    }`}
                  >
                    <div className="flex justify-between items-center gap-2">
                      <span className="font-semibold text-foreground truncate">{o.customer.displayName}</span>
                      <div className="flex items-center gap-1 shrink-0">
                        {o.priority === "URGENT" && (
                          <span className="rounded-full bg-rose-100 text-rose-800 border border-rose-200 px-2 py-0.5 text-[10px] font-semibold">
                            Urgent
                          </span>
                        )}
                        <span className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${ui.badgeClass}`}>
                          {ui.label}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center justify-between gap-2 text-[11px] text-muted-foreground mt-1">
                      <span className="truncate">
                        {o.orderNumber}
                        {garmentTotal > 0 ? ` · ${garmentTotal} ${garmentTotal === 1 ? "cloth" : "clothes"}` : ""}
                      </span>
                      {o.promisedReturnAt && (
                        <span className={`shrink-0 ${isOverdue ? "text-rose-600 font-semibold" : ""}`}>
                          {isOverdue ? "Late · " : ""}
                          {formatHumanDate(o.promisedReturnAt)}
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {totalPages > 1 && (
            <div className="flex items-center justify-between pt-2 border-t text-xs text-muted-foreground">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="rounded-md border px-2.5 py-1 hover:bg-muted disabled:opacity-40"
              >
                Prev
              </button>
              <span>
                Page {page} of {totalPages}
              </span>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="rounded-md border px-2.5 py-1 hover:bg-muted disabled:opacity-40"
              >
                Next
              </button>
            </div>
          )}
        </div>

        <div className="lg:col-span-8 rounded-xl border bg-card p-5 space-y-5">
          {!detail || !order ? (
            <div className="text-sm text-muted-foreground py-10 text-center">
              Select an order on the left to pack, collect payment, or hand over.
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2.5">
                    <h2 className="text-xl font-bold">{order.customer.displayName}</h2>
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                        LIFECYCLE_UI[order.lifecycle].badgeClass
                      }`}
                    >
                      {LIFECYCLE_UI[order.lifecycle].label}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground mt-1">
                    {order.customer.phone && (
                      <span className="inline-flex items-center gap-1 font-medium text-foreground">
                        <Phone className="h-3.5 w-3.5 text-primary" /> {order.customer.phone}
                      </span>
                    )}
                    <span>{order.orderNumber}</span>
                    <span>{detail.garments.length} clothes · {detail.packages.length} bag(s)</span>
                  </div>
                </div>
              </div>

              {/* Optional Barcode Scanner (hidden by default for non-technical users) */}
              {useScanner && !isFinished && (
                <div className="flex gap-2 border-t pt-4">
                  <div className="relative flex-1">
                    <ScanLine className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                    <input
                      value={scanToken}
                      onChange={(e) => setScanToken(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && scanToken.trim()) scanMutation.mutate();
                      }}
                      placeholder="Scan tag barcode..."
                      className="w-full rounded-lg border pl-9 pr-3 py-2 text-sm"
                    />
                  </div>
                  <button
                    onClick={() => scanMutation.mutate()}
                    disabled={!scanToken.trim() || scanMutation.isPending}
                    className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground disabled:opacity-50"
                  >
                    Scan
                  </button>
                </div>
              )}

              {/* Step 1: Pack Clothes */}
              <div
                className={`rounded-xl border p-4 space-y-3 text-xs ${
                  !isPacked && !isFinished ? "border-primary bg-primary/5" : "bg-muted/20"
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 font-semibold text-sm">
                    {isPacked ? (
                      <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                    ) : (
                      <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-primary text-[11px] font-bold text-primary-foreground">
                        1
                      </span>
                    )}
                    <span>Pack Clothes</span>
                    {isPacked && (
                      <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-medium text-emerald-700">
                        Packed ({detail.packages.length} bag{detail.packages.length === 1 ? "" : "s"} · {detail.garments.length} clothes)
                      </span>
                    )}
                  </div>

                  {!isFinished && unpackedCount > 0 && (
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => packAndReadyMutation.mutate()}
                        disabled={packAndReadyMutation.isPending || createPkgMutation.isPending}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        {packAndReadyMutation.isPending ? "Saving..." : "Pack & Mark Ready"}
                      </button>
                      <button
                        type="button"
                        onClick={() => createPkgMutation.mutate()}
                        disabled={createPkgMutation.isPending || packAndReadyMutation.isPending}
                        className="inline-flex items-center gap-1.5 rounded-lg border bg-background px-3 py-2 text-xs font-medium hover:bg-muted disabled:opacity-50"
                      >
                        <Package className="h-3.5 w-3.5" />
                        {createPkgMutation.isPending ? "Packing..." : `Pack ${unpackedCount} (Split into Bags)`}
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {/* Step 2: Customer Bill */}
              <div
                className={`rounded-xl border p-4 space-y-3 text-xs ${
                  isPacked && !isPaid && !isFinished ? "border-primary bg-primary/5" : "bg-muted/20"
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 font-semibold text-sm">
                    {isPaid ? (
                      <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                    ) : (
                      <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-muted text-[11px] font-bold text-foreground">
                        2
                      </span>
                    )}
                    <span>Customer Bill</span>
                    {activeInvoice ? (
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
                          isPaid
                            ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                            : "border-amber-200 bg-amber-50 text-amber-700"
                        }`}
                      >
                        {isPaid
                          ? `Paid (₹${activeInvoice.grandTotal.toFixed(2)})`
                          : `Payment Due: ₹${activeInvoice.balanceDue.toFixed(2)}`}
                      </span>
                    ) : (
                      <span className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-medium text-amber-700">
                        Bill not created yet
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {(!activeInvoice || activeInvoice.status === "DRAFT") && !isFinished && (
                      <>
                        <button
                          type="button"
                          onClick={() => setShowDiscountBox((v) => !v)}
                          className="inline-flex items-center gap-1.5 rounded-lg border bg-background px-3 py-2 text-xs font-medium hover:bg-muted"
                        >
                          {billDiscount && billDiscount.value > 0
                            ? `Discount: ${billDiscount.type === "PERCENT" ? `${billDiscount.value}%` : `₹${billDiscount.value}`}`
                            : "+ Give Discount"}
                        </button>
                        <button
                          type="button"
                          onClick={() => generateAndIssueMutation.mutate()}
                          disabled={generateAndIssueMutation.isPending}
                          className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-medium disabled:opacity-50 ${
                            isPacked
                              ? "bg-primary text-primary-foreground"
                              : "border bg-background hover:bg-muted"
                          }`}
                        >
                          <Receipt className="h-3.5 w-3.5" />
                          {generateAndIssueMutation.isPending ? "Creating Bill..." : "Create & Send Bill"}
                        </button>
                      </>
                    )}

                    {activeInvoice?.status === "ISSUED" && activeInvoice.paidAmount === 0 && !isFinished && (
                      <button
                        type="button"
                        onClick={() => {
                          setBillDiscount(
                            activeInvoice.discountType && (activeInvoice.discountValue ?? 0) > 0
                              ? { type: activeInvoice.discountType, value: activeInvoice.discountValue ?? 0 }
                              : null
                          );
                          setBillDiscountReason(activeInvoice.discountReason || "");
                          setShowDiscountBox((v) => !v);
                        }}
                        className="inline-flex items-center gap-1.5 rounded-xl border bg-background px-3 py-2 text-xs font-semibold hover:bg-muted"
                      >
                        {activeInvoice.documentDiscountAmount && activeInvoice.documentDiscountAmount > 0
                          ? "Edit Discount"
                          : "+ Give Discount"}
                      </button>
                    )}

                    {activeInvoice?.status === "ISSUED" && activeInvoice.balanceDue > 0 && (
                      <div className="flex flex-wrap items-center gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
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
                            const active = paymentMethod === opt.value;
                            return (
                              <button
                                key={opt.value}
                                type="button"
                                onClick={() => setPaymentMethod(opt.value)}
                                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors ${
                                  active
                                    ? "bg-foreground text-background border-foreground shadow-sm"
                                    : "bg-background text-muted-foreground hover:text-foreground hover:bg-muted"
                                }`}
                              >
                                <Icon className="h-3.5 w-3.5" />
                                {opt.label}
                              </button>
                            );
                          })}
                        </div>
                        <button
                          type="button"
                          onClick={() => payInvoiceMutation.mutate()}
                          disabled={payInvoiceMutation.isPending}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                        >
                          <CheckCircle2 className="h-4 w-4" />
                          {payInvoiceMutation.isPending
                            ? "Saving..."
                            : `Collect ₹${activeInvoice.balanceDue.toFixed(2)}`}
                        </button>
                      </div>
                    )}

                    {activeInvoice && (
                      <button
                        type="button"
                        onClick={() => setPreviewInvoice(activeInvoice)}
                        className="inline-flex items-center gap-1.5 rounded-xl border bg-background px-3.5 py-2 text-xs font-semibold hover:bg-muted"
                      >
                        <Printer className="h-4 w-4" />
                        Print Bill
                      </button>
                    )}
                  </div>
                </div>
                {showDiscountBox && !isFinished && (!activeInvoice || activeInvoice.status === "DRAFT" || activeInvoice.paidAmount === 0) && (
                  <BillDiscountControl
                    baseAmount={
                      activeInvoice
                        ? Math.max(
                            0,
                            activeInvoice.subtotal -
                              (activeInvoice.lines || []).reduce((acc, l) => acc + (l.discountAmount || 0), 0)
                          )
                        : Number(detail.order.billTotal || 0)
                    }
                    discount={billDiscount}
                    reason={billDiscountReason}
                    onChangeDiscount={setBillDiscount}
                    onChangeReason={setBillDiscountReason}
                    onApply={activeInvoice?.status === "ISSUED" ? () => reviseDiscountMutation.mutate() : undefined}
                    onCancel={() => setShowDiscountBox(false)}
                    isApplying={reviseDiscountMutation.isPending}
                    applyLabel="Save & Update Bill"
                  />
                )}
                {detail.order.pricingStatus === "PENDING" && !activeInvoice && !isFinished && (settings?.addOnRates?.filter((a) => a.isActive !== false).length || 0) > 0 && (
                  <div className="rounded-lg border bg-background p-2.5 space-y-1.5">
                    <div className="text-[11px] font-medium text-muted-foreground">Optional Extra Add-Ons</div>
                    <div className="flex flex-wrap gap-3">
                      {settings?.addOnRates
                        .filter((a) => a.isActive !== false)
                        .map((a) => {
                          const existing = selectedAddOns.find((x) => x.code === a.code);
                          return (
                            <div key={a.code} className="inline-flex items-center gap-1.5 text-xs">
                              <label className="inline-flex items-center gap-1 cursor-pointer">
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
                                  className="w-12 rounded border px-1.5 py-0.5 text-xs"
                                />
                              )}
                            </div>
                          );
                        })}
                    </div>
                  </div>
                )}
                {isHomeDelivery && !isPaid && !isFinished && (
                  <div className="rounded-lg border border-sky-200 bg-sky-50 px-3 py-2 text-xs text-sky-900">
                    Home delivery order — you can take payment now, or later at delivery time in{" "}
                    <Link href="/pickup-delivery" className="font-semibold underline">
                      4. Delivery
                    </Link>
                    .
                  </div>
                )}
              </div>

              {/* Step 3: Ready & Handover */}
              <div
                className={`rounded-xl border p-4 space-y-3 text-xs ${
                  isPacked && (!isReady || !isFinished) ? "border-primary bg-primary/5" : "bg-muted/20"
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 font-semibold text-sm">
                    {isFinished ? (
                      <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                    ) : (
                      <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-muted text-[11px] font-bold text-foreground">
                        3
                      </span>
                    )}
                    <span>Ready &amp; Handover</span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {isReady && !isFinished && detail.order.customer.phone && (
                      <button
                        type="button"
                        onClick={() => readyWaMutation.mutate()}
                        disabled={readyWaMutation.isPending}
                        className="inline-flex items-center gap-1.5 rounded-lg border bg-background px-3 py-1.5 text-xs font-medium hover:bg-muted disabled:opacity-50"
                      >
                        <MessageSquare className="h-3.5 w-3.5 text-emerald-600" />
                        {readyWaMutation.isPending ? "Sending..." : "Send Ready WhatsApp"}
                      </button>
                    )}
                    {!isFinished && !isReady && (
                      <button
                        type="button"
                        onClick={() => readyMutation.mutate()}
                      disabled={!isPacked || readyMutation.isPending}
                      title={!isPacked ? "Pack clothes in Step 1 first" : undefined}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold disabled:opacity-45 ${
                        isPacked
                          ? "bg-emerald-600 text-white hover:bg-emerald-700"
                          : "border bg-background text-muted-foreground"
                      }`}
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      {readyMutation.isPending ? "Saving..." : "Mark Ready for Customer"}
                    </button>
                  )}
                  </div>
                </div>

                {!isFinished && !isPacked && !isReady && (
                  <div className="text-muted-foreground">
                    Pack clothes in Step 1 first before marking ready.
                  </div>
                )}

                {isReady && !isFinished && isHomeDelivery && (
                  <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-xs font-semibold text-emerald-800 flex flex-wrap items-center justify-between gap-2">
                    <span>Ready for delivery — go to 4. Delivery to start trip.</span>
                    <Link
                      href="/pickup-delivery"
                      className="inline-flex items-center rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                    >
                      Go to 4. Delivery
                    </Link>
                  </div>
                )}

                {isReady && !isFinished && !isHomeDelivery && !canHandover && (
                  <div className="rounded-lg bg-amber-50 border border-amber-200 px-3 py-2 text-xs font-semibold text-amber-800">
                    👆 First collect payment in Step 2 before giving clothes to the customer.
                  </div>
                )}

                {detail.packages.length === 0 ? (
                  <div className="rounded-lg border border-dashed p-4 text-center text-muted-foreground">
                    No bags packed yet.
                  </div>
                ) : (
                  <div className="space-y-2">
                    {detail.packages.map((p: any, idx: number) => (
                      <div
                        key={p._id}
                        onClick={() => setActivePackageId(p._id)}
                        className={`rounded-xl border bg-background p-3.5 text-xs flex items-center justify-between cursor-pointer ${
                          (activePackageId || detail.packages[0]?._id) === p._id ? "border-primary ring-1 ring-primary/30" : ""
                        }`}
                      >
                        <div>
                          <div className="font-semibold text-sm">
                            Bag #{idx + 1} <span className="text-xs font-normal text-muted-foreground">({p.packageNumber})</span>
                          </div>
                          <div className="text-muted-foreground mt-0.5">
                            {p.garmentIds?.length || 0} clothes ·{" "}
                            {p.status === "HANDED_OVER"
                              ? "Given to customer"
                              : p.status === "READY"
                              ? "Ready for pickup"
                              : p.status === "DISPATCHED"
                              ? "Out for delivery"
                              : p.status === "PACKING"
                              ? "Packed (not ready yet)"
                              : p.status}
                          </div>
                        </div>
                        {p.status === "READY" && (
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              handoverMutation.mutate([p._id]);
                            }}
                            disabled={!canHandover || handoverMutation.isPending}
                            title={!canHandover ? "Collect payment first" : undefined}
                            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold transition-colors disabled:opacity-45 ${
                              isHomeDelivery
                                ? "border bg-background text-foreground hover:bg-muted"
                                : canHandover
                                ? "bg-emerald-600 text-white hover:bg-emerald-700"
                                : "bg-primary text-primary-foreground"
                            }`}
                          >
                            <HandHeart className="h-4 w-4" /> Give to Customer
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>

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
