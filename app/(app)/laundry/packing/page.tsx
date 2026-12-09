"use client";

import { useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Package, ScanLine, CheckCircle2, HandHeart, Receipt, CreditCard } from "lucide-react";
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
import {
  getInvoices,
  createInvoiceFromSalesOrder,
  issueInvoice,
  recordInvoicePayment,
  type PaymentMethod,
} from "../../../../lib/api/sales-api";
import { useWorkspace } from "../../../../lib/workspace/workspace-context";

export default function LaundryPackingPage() {
  const { activeWorkspaceId: workspaceId } = useWorkspace();
  const qc = useQueryClient();

  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [scanToken, setScanToken] = useState("");
  const [activePackageId, setActivePackageId] = useState<string | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("CASH");
  const [feedback, setFeedback] = useState<string | null>(null);

  const { data: ordersData } = useLaundryOrders({ limit: 50 });
  const { data: detail } = useLaundryOrder(selectedOrderId);
  const { data: settings } = useLaundrySettings();

  const salesOrderId = detail?.order?.salesOrderId || null;
  const { data: orderInvoicesData } = useQuery({
    queryKey: ["laundry", workspaceId, "order-invoice", salesOrderId],
    queryFn: () => getInvoices({ salesOrderId: salesOrderId!, limit: 5 }),
    enabled: Boolean(workspaceId && salesOrderId),
  });
  const activeInvoice =
    (orderInvoicesData?.data || []).find((inv) => inv.status === "ISSUED" || inv.status === "DRAFT") || null;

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
      setFeedback(`Created package ${pkg.packageNumber}`);
      invalidate();
    },
    onError: (err: any) => setFeedback(err?.response?.data?.message || err?.message || "Failed to create package"),
  });

  const scanMutation = useMutation({
    mutationFn: () => {
      const pkgId = activePackageId || detail?.packages?.[0]?._id;
      if (!pkgId) throw new Error("Create or select a package first");
      return scanPackageGarment(pkgId, { garmentToken: scanToken });
    },
    onSuccess: (res) => {
      setScanToken("");
      setFeedback(
        res.duplicateScan
          ? `Already scanned (${res.scannedCount}/${res.expectedCount})`
          : `Scanned (${res.scannedCount}/${res.expectedCount})`
      );
      invalidate();
    },
    onError: (err: any) => setFeedback(err?.response?.data?.message || err?.message || "Scan failed"),
  });

  const readyMutation = useMutation({
    mutationFn: () =>
      markLaundryOrderReady(detail!.order._id, { expectedRevision: detail!.order.revision }),
    onSuccess: () => {
      setFeedback("Order marked READY.");
      invalidate();
    },
    onError: (err: any) => setFeedback(err?.response?.data?.message || err?.message || "Failed"),
  });

  const handoverMutation = useMutation({
    mutationFn: (packageIds: string[]) =>
      counterHandover(detail!.order._id, {
        commandId: crypto.randomUUID(),
        expectedRevision: detail!.order.revision,
        packageIds,
      }),
    onSuccess: () => {
      setFeedback("Counter handover recorded.");
      invalidate();
    },
    onError: (err: any) => setFeedback(err?.response?.data?.message || err?.message || "Handover failed"),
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
      if (!soId) throw new Error("Failed to create Sales Order for invoice");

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
      setFeedback(`Invoice ${inv.invoiceId} issued (₹${inv.grandTotal.toFixed(2)}).`);
      invalidate();
    },
    onError: (err: any) =>
      setFeedback(err?.response?.data?.message || err?.message || "Failed to generate/issue invoice"),
  });

  const payInvoiceMutation = useMutation({
    mutationFn: async () => {
      if (!activeInvoice) throw new Error("No invoice found");
      return recordInvoicePayment(activeInvoice._id, {
        amount: activeInvoice.balanceDue,
        paymentMethod,
        idempotencyKey: crypto.randomUUID(),
        notes: `Laundry Order ${detail!.order.orderNumber}`,
      });
    },
    onSuccess: () => {
      setFeedback("Payment recorded. Ready for Counter Handover!");
      invalidate();
    },
    onError: (err: any) =>
      setFeedback(err?.response?.data?.message || err?.message || "Failed to record payment"),
  });

  const allowUnpaidHandover = Boolean(settings?.policies?.allowUnpaidHandover);
  const canHandover =
    allowUnpaidHandover ||
    (activeInvoice?.status === "ISSUED" && (activeInvoice?.balanceDue ?? 0) <= 0);

  return (
    <div className="p-6 space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Sorting, Packing & Counter Handover</h1>
        <p className="text-sm text-muted-foreground">
          Assemble garments into packages, reconcile barcode scans, mark Ready, and record counter handovers.
        </p>
      </div>

      {feedback && <div className="rounded-lg border bg-muted/50 p-3 text-sm">{feedback}</div>}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="rounded-lg border bg-card p-3 space-y-2">
          <div className="text-xs font-semibold uppercase text-muted-foreground">Orders</div>
          {(ordersData?.items || []).map((o) => (
            <button
              key={o._id}
              onClick={() => {
                setSelectedOrderId(o._id);
                setActivePackageId(null);
                setFeedback(null);
              }}
              className={`w-full text-left rounded border p-2.5 text-sm ${
                selectedOrderId === o._id ? "border-primary bg-muted/60" : "hover:bg-muted/30"
              }`}
            >
              <div className="flex justify-between font-medium">
                <span>{o.orderNumber}</span>
                <span className="text-xs">{o.lifecycle}</span>
              </div>
              <div className="text-xs text-muted-foreground">{o.customer.displayName}</div>
            </button>
          ))}
        </div>

        <div className="lg:col-span-2 rounded-lg border bg-card p-4 space-y-4">
          {!detail ? (
            <div className="text-sm text-muted-foreground py-8 text-center">
              Select an order to pack, scan barcodes, or complete counter handover.
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-semibold">
                    {detail.order.orderNumber} — {detail.order.customer.displayName}
                  </h2>
                  <p className="text-xs text-muted-foreground">
                    {detail.garments.length} garments · {detail.packages.length} package(s)
                  </p>
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() => createPkgMutation.mutate()}
                    disabled={createPkgMutation.isPending}
                    className="inline-flex items-center gap-1.5 rounded border px-3 py-1.5 text-xs font-medium hover:bg-muted"
                  >
                    <Package className="h-3.5 w-3.5" /> Pack Remaining Garments
                  </button>
                  <button
                    onClick={() => readyMutation.mutate()}
                    disabled={readyMutation.isPending}
                    className="inline-flex items-center gap-1.5 rounded bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-700"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" /> Mark Ready
                  </button>
                </div>
              </div>

              <div className="flex gap-2 border-t pt-3">
                <div className="relative flex-1">
                  <ScanLine className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                  <input
                    value={scanToken}
                    onChange={(e) => setScanToken(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && scanToken.trim()) scanMutation.mutate();
                    }}
                    placeholder="Scan barcode token or enter garment code (e.g. LW-...)"
                    className="w-full rounded border pl-9 pr-3 py-2 text-sm"
                  />
                </div>
                <button
                  onClick={() => scanMutation.mutate()}
                  disabled={!scanToken.trim() || scanMutation.isPending}
                  className="rounded bg-primary px-4 py-2 text-sm font-medium text-primary-foreground disabled:opacity-50"
                >
                  Scan
                </button>
              </div>

              {/* Billing & Invoice Step */}
              <div className="rounded-lg border bg-muted/30 p-3 space-y-2 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 font-semibold">
                    <Receipt className="h-4 w-4 text-muted-foreground" />
                    <span>Billing &amp; Invoice</span>
                    {activeInvoice ? (
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[10px] font-medium ${
                          activeInvoice.status === "ISSUED" && activeInvoice.balanceDue <= 0
                            ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                            : "border-amber-200 bg-amber-50 text-amber-700"
                        }`}
                      >
                        {activeInvoice.invoiceId} · {activeInvoice.status} ·{" "}
                        {activeInvoice.balanceDue <= 0
                          ? "PAID"
                          : `Due ₹${activeInvoice.balanceDue.toFixed(2)}`}
                      </span>
                    ) : (
                      <span className="rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-medium text-amber-700">
                        Not invoiced yet
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {(!activeInvoice || activeInvoice.status === "DRAFT") && (
                      <button
                        type="button"
                        onClick={() => generateAndIssueMutation.mutate()}
                        disabled={generateAndIssueMutation.isPending}
                        className="inline-flex items-center gap-1 rounded bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground disabled:opacity-50"
                      >
                        <Receipt className="h-3.5 w-3.5" />
                        {generateAndIssueMutation.isPending
                          ? "Issuing..."
                          : activeInvoice?.status === "DRAFT"
                          ? "Issue Invoice"
                          : "Generate & Issue Invoice"}
                      </button>
                    )}

                    {activeInvoice?.status === "ISSUED" && activeInvoice.balanceDue > 0 && (
                      <>
                        <select
                          value={paymentMethod}
                          onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                          className="rounded border px-2 py-1 text-xs bg-background"
                        >
                          <option value="CASH">Cash</option>
                          <option value="UPI">UPI</option>
                          <option value="CARD">Card</option>
                          <option value="BANK_TRANSFER">Bank Transfer</option>
                        </select>
                        <button
                          type="button"
                          onClick={() => payInvoiceMutation.mutate()}
                          disabled={payInvoiceMutation.isPending}
                          className="inline-flex items-center gap-1 rounded bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-700 disabled:opacity-50"
                        >
                          <CreditCard className="h-3.5 w-3.5" />
                          {payInvoiceMutation.isPending
                            ? "Recording..."
                            : `Record Payment (₹${activeInvoice.balanceDue.toFixed(2)})`}
                        </button>
                      </>
                    )}

                    {activeInvoice && (
                      <Link href="/sales/invoices" className="underline text-muted-foreground">
                        View Invoices
                      </Link>
                    )}
                  </div>
                </div>
                {!canHandover && (
                  <div className="text-[11px] text-amber-700">
                    Issue the invoice and record payment above before Counter Handover (or enable Allow Unpaid Handover in Laundry Settings).
                  </div>
                )}
              </div>

              <div className="space-y-2 border-t pt-3">
                <div className="text-xs font-semibold uppercase text-muted-foreground">Packages</div>
                {detail.packages.map((p: any) => (
                  <div
                    key={p._id}
                    onClick={() => setActivePackageId(p._id)}
                    className={`rounded border p-3 text-xs flex items-center justify-between cursor-pointer ${
                      (activePackageId || detail.packages[0]?._id) === p._id ? "border-primary bg-muted/40" : ""
                    }`}
                  >
                    <div>
                      <div className="font-semibold">{p.packageNumber}</div>
                      <div className="text-muted-foreground">
                        Scanned {p.scannedGarmentIds?.length || 0} / {p.garmentIds?.length || 0} · {p.status}
                      </div>
                    </div>
                    {p.status === "READY" && (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handoverMutation.mutate([p._id]);
                        }}
                        disabled={!canHandover || handoverMutation.isPending}
                        title={!canHandover ? "Issue and pay invoice before handover" : undefined}
                        className="inline-flex items-center gap-1 rounded bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground disabled:opacity-50"
                      >
                        <HandHeart className="h-3.5 w-3.5" /> Counter Handover
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
