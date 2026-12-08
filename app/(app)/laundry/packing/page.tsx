"use client";

import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Package, ScanLine, CheckCircle2, HandHeart } from "lucide-react";
import {
  useLaundryOrders,
  useLaundryOrder,
} from "../../../../features/laundry/laundry.queries";
import {
  createLaundryPackage,
  scanPackageGarment,
  markLaundryOrderReady,
  counterHandover,
} from "../../../../features/laundry/laundry-api";
import { useWorkspace } from "../../../../lib/workspace/workspace-context";

export default function LaundryPackingPage() {
  const { activeWorkspaceId: workspaceId } = useWorkspace();
  const qc = useQueryClient();

  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [scanToken, setScanToken] = useState("");
  const [activePackageId, setActivePackageId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const { data: ordersData } = useLaundryOrders({ limit: 50 });
  const { data: detail } = useLaundryOrder(selectedOrderId);

  const invalidate = () => qc.invalidateQueries({ queryKey: ["laundry", workspaceId] });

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
                        className="inline-flex items-center gap-1 rounded bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground"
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
