"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Package, ScanLine, CheckCircle2, HandHeart, Receipt, CreditCard, Printer, Banknote, Smartphone, Landmark } from "lucide-react";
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
import { LIFECYCLE_UI } from "../../../../features/laundry/laundry-labels";
import {
  getInvoices,
  getInvoiceSettings,
  createInvoiceFromSalesOrder,
  issueInvoice,
  recordInvoicePayment,
  type InvoiceItem,
  type PaymentMethod,
} from "../../../../lib/api/sales-api";
import { InvoicePrintPreviewModal } from "../../../../components/sales/InvoicePrintPreviewModal";
import { mapInvoiceSettingsToDocumentProps } from "../../../../lib/utils/invoice-settings-mapper";
import { useWorkspace } from "../../../../lib/workspace/workspace-context";

export default function LaundryPackingPage() {
  const { activeWorkspaceId: workspaceId } = useWorkspace();
  const searchParams = useSearchParams();
  const qc = useQueryClient();

  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [scanToken, setScanToken] = useState("");
  const [useScanner, setUseScanner] = useState(false);
  const [activePackageId, setActivePackageId] = useState<string | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("CASH");
  const [previewInvoice, setPreviewInvoice] = useState<InvoiceItem | null>(null);
  const [feedback, setFeedback] = useState<{ text: string; isError?: boolean } | null>(null);

  useEffect(() => {
    const orderId = searchParams.get("orderId");
    if (orderId) setSelectedOrderId(orderId);
  }, [searchParams]);

  const { data: ordersData } = useLaundryOrders({ limit: 50 });
  const { data: detail } = useLaundryOrder(selectedOrderId);
  const { data: settings } = useLaundrySettings();

  const orders = ordersData?.items || [];

  useEffect(() => {
    if (!selectedOrderId && orders.length > 0) {
      const next = orders.find((o) => ["PROCESSING", "READY", "PARTIALLY_HANDED_OVER"].includes(o.lifecycle));
      setSelectedOrderId((next || orders[0])._id);
    }
  }, [orders, selectedOrderId]);

  const salesOrderId = detail?.order?.salesOrderId || null;
  const { data: orderInvoicesData } = useQuery({
    queryKey: ["laundry", workspaceId, "order-invoice", salesOrderId],
    queryFn: () => getInvoices({ salesOrderId: salesOrderId!, limit: 5 }),
    enabled: Boolean(workspaceId && salesOrderId),
  });
  const activeInvoice =
    (orderInvoicesData?.data || []).find((inv) => inv.status === "ISSUED" || inv.status === "DRAFT") || null;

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
      setFeedback({ text: err?.response?.data?.message || err?.message || "Failed to pack clothes", isError: true }),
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
      setFeedback({ text: err?.response?.data?.message || err?.message || "Scan failed", isError: true }),
  });

  const readyMutation = useMutation({
    mutationFn: () =>
      markLaundryOrderReady(detail!.order._id, { expectedRevision: detail!.order.revision }),
    onSuccess: () => {
      setFeedback({ text: "Order is now Ready for Customer!" });
      invalidate();
    },
    onError: (err: any) =>
      setFeedback({ text: err?.response?.data?.message || err?.message || "Could not mark ready", isError: true }),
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
      setFeedback({ text: err?.response?.data?.message || err?.message || "Handover failed", isError: true }),
  });

  const generateAndIssueMutation = useMutation({
    mutationFn: async () => {
      let soId = detail!.order.salesOrderId;
      if (detail!.order.pricingStatus !== "CONFIRMED" || !soId) {
        const res = await confirmLaundryPrice(detail!.order._id, {
          commandId: crypto.randomUUID(),
          expectedRevision: detail!.order.revision,
        });
        soId = res?.order?.salesOrderId || res?.salesOrder?._id;
      }
      if (!soId) throw new Error("Failed to create bill");

      let inv = activeInvoice;
      if (!inv) {
        inv = await createInvoiceFromSalesOrder(soId);
      }
      if (inv.status === "DRAFT") {
        inv = await issueInvoice(inv._id);
      }
      return inv;
    },
    onSuccess: (inv) => {
      setFeedback({ text: `Bill ${inv.invoiceId} ready (₹${inv.grandTotal.toFixed(2)}).` });
      invalidate();
    },
    onError: (err: any) =>
      setFeedback({ text: err?.response?.data?.message || err?.message || "Failed to create bill", isError: true }),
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
      setFeedback({ text: err?.response?.data?.message || err?.message || "Failed to record payment", isError: true }),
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

  return (
    <div className="p-6 space-y-5 max-w-7xl mx-auto">
      <LaundryStageNav />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Packing, Billing &amp; Handover</h1>
          <p className="text-sm text-muted-foreground">
            Pack washed clothes into bags, collect payment, and hand over to the customer.
          </p>
        </div>
        {!isFinished && order && (
          <label className="inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs text-muted-foreground cursor-pointer hover:text-foreground">
            <input
              type="checkbox"
              checked={useScanner}
              onChange={(e) => setUseScanner(e.target.checked)}
            />
            <ScanLine className="h-3.5 w-3.5" /> I have a barcode scanner
          </label>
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
        <div className="lg:col-span-4 rounded-xl border bg-card p-3 space-y-2">
          <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground px-1">
            Orders
          </div>
          {orders.map((o) => {
            const ui = LIFECYCLE_UI[o.lifecycle];
            return (
              <button
                key={o._id}
                onClick={() => {
                  setSelectedOrderId(o._id);
                  setActivePackageId(null);
                  setFeedback(null);
                }}
                className={`w-full text-left rounded-lg border p-3 text-sm transition-colors ${
                  selectedOrderId === o._id ? "border-primary bg-muted/60" : "hover:bg-muted/30"
                }`}
              >
                <div className="flex justify-between items-center gap-2">
                  <span className="font-semibold">{o.customer.displayName}</span>
                  <span className={`rounded-full border px-2 py-0.5 text-[11px] font-medium ${ui.badgeClass}`}>
                    {ui.label}
                  </span>
                </div>
                <div className="text-xs text-muted-foreground mt-0.5">{o.orderNumber}</div>
              </button>
            );
          })}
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
                  <div className="flex items-center gap-2">
                    <h2 className="text-lg font-semibold">{order.customer.displayName}</h2>
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                        LIFECYCLE_UI[order.lifecycle].badgeClass
                      }`}
                    >
                      {LIFECYCLE_UI[order.lifecycle].label}
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {order.orderNumber} · {detail.garments.length} clothes · {detail.packages.length} bag(s)
                  </p>
                </div>

                {/* Only show Pack / Mark Ready when the order is NOT already finished or ready */}
                {!isFinished && (
                  <div className="flex flex-wrap gap-2">
                    {unpackedCount > 0 && (
                      <button
                        onClick={() => createPkgMutation.mutate()}
                        disabled={createPkgMutation.isPending}
                        className="inline-flex items-center gap-1.5 rounded-lg border px-3.5 py-2 text-xs font-medium hover:bg-muted"
                      >
                        <Package className="h-3.5 w-3.5" />
                        {createPkgMutation.isPending ? "Packing..." : `Pack ${unpackedCount} Clothes`}
                      </button>
                    )}
                    {order.lifecycle !== "READY" && order.lifecycle !== "PARTIALLY_HANDED_OVER" && (
                      <button
                        onClick={() => readyMutation.mutate()}
                        disabled={readyMutation.isPending}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-emerald-700"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        {readyMutation.isPending ? "Saving..." : "Mark Ready for Customer"}
                      </button>
                    )}
                  </div>
                )}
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

              {/* Bill & Payment Card */}
              <div className="rounded-xl border bg-muted/20 p-4 space-y-3 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 font-semibold text-sm">
                    <Receipt className="h-4 w-4 text-muted-foreground" />
                    <span>Customer Bill</span>
                    {activeInvoice ? (
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
                          activeInvoice.status === "ISSUED" && activeInvoice.balanceDue <= 0
                            ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                            : "border-amber-200 bg-amber-50 text-amber-700"
                        }`}
                      >
                        {activeInvoice.balanceDue <= 0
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
                      <button
                        type="button"
                        onClick={() => generateAndIssueMutation.mutate()}
                        disabled={generateAndIssueMutation.isPending}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3.5 py-2 text-xs font-medium text-primary-foreground disabled:opacity-50"
                      >
                        <Receipt className="h-3.5 w-3.5" />
                        {generateAndIssueMutation.isPending ? "Creating Bill..." : "Create & Send Bill"}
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
                      <>
                        <button
                          type="button"
                          onClick={() => setPreviewInvoice(activeInvoice)}
                          className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium hover:bg-muted"
                        >
                          <Printer className="h-3.5 w-3.5" />
                          View &amp; Print Invoice
                        </button>
                        <Link href="/sales/invoices" className="underline text-muted-foreground hover:text-foreground">
                          All Invoices
                        </Link>
                      </>
                    )}
                  </div>
                </div>
                {!canHandover && !isFinished && (
                  <div className="text-[11px] text-amber-700">
                    Collect payment above before handing over the clothes to the customer.
                  </div>
                )}
              </div>

              {/* Packed Bags */}
              <div className="space-y-2.5 border-t pt-4">
                <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Packed Bags ({detail.packages.length})
                </div>
                {detail.packages.length === 0 ? (
                  <div className="rounded-lg border border-dashed p-5 text-center text-xs text-muted-foreground">
                    No bags packed yet. Click <strong>Pack Clothes</strong> above when washing is done.
                  </div>
                ) : (
                  detail.packages.map((p: any, idx: number) => (
                    <div
                      key={p._id}
                      onClick={() => setActivePackageId(p._id)}
                      className={`rounded-xl border p-3.5 text-xs flex items-center justify-between cursor-pointer ${
                        (activePackageId || detail.packages[0]?._id) === p._id ? "border-primary bg-muted/30" : ""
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
                          className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3.5 py-2 text-xs font-medium text-primary-foreground disabled:opacity-50"
                        >
                          <HandHeart className="h-3.5 w-3.5" /> Give to Customer
                        </button>
                      )}
                    </div>
                  ))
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
        businessInfo={docProps.businessInfo}
        paymentInstructions={docProps.paymentInstructions}
        design={docProps.design}
      />
    </div>
  );
}
