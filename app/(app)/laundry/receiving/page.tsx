"use client";

import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Printer, CheckCircle2, Tag, SlidersHorizontal } from "lucide-react";
import {
  useLaundryOrders,
  useLaundryOrder,
  useLaundrySettings,
} from "../../../../features/laundry/laundry.queries";
import {
  receiveLaundryOrder,
  createTagPrintJob,
  adjustOrderGarments,
} from "../../../../features/laundry/laundry-api";
import { useWorkspace } from "../../../../lib/workspace/workspace-context";

export default function LaundryReceivingPage() {
  const { activeWorkspaceId: workspaceId } = useWorkspace();
  const qc = useQueryClient();

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [groupInputs, setGroupInputs] = useState<
    Record<string, { receivedKg: string; garmentCount: string; dcVariantId: string; dcPieces: string; discrepancyReason: string }>
  >({});
  const [promisedReturnAt, setPromisedReturnAt] = useState("");
  const [printJob, setPrintJob] = useState<any>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Post-allocation garment adjustment state
  const [retireIds, setRetireIds] = useState<string[]>([]);
  const [appendCount, setAppendCount] = useState("0");
  const [adjustGroupId, setAdjustGroupId] = useState("");
  const [adjustReason, setAdjustReason] = useState("");

  const { data: settings } = useLaundrySettings();
  const { data: ordersData } = useLaundryOrders({ limit: 50 });
  const { data: detail } = useLaundryOrder(selectedId);

  const receiveMutation = useMutation({
    mutationFn: () => {
      if (!detail?.order) throw new Error("Select an order first");
      const serviceGroups = detail.order.serviceGroups.map((g) => {
        const entry = groupInputs[g.groupId] || {
          receivedKg: String(g.collectedQuantity || 3),
          garmentCount: String(g.garmentCount || 5),
          dcVariantId: g.dcItems?.[0]?.productVariantId || settings?.dcItemRates?.[0]?.productVariantId || "",
          dcPieces: String(g.dcItems?.[0]?.pieces || 1),
          discrepancyReason: "",
        };
        if (g.code === "DC") {
          return {
            groupId: g.groupId,
            code: "DC",
            dcItems: g.dcItems?.length
              ? g.dcItems
              : [{ productVariantId: entry.dcVariantId, pieces: Number(entry.dcPieces || 1) }],
            discrepancyReason: entry.discrepancyReason || undefined,
          };
        }
        return {
          groupId: g.groupId,
          code: g.code,
          receivedQuantity: Number(entry.receivedKg || 3),
          garmentCount: Number(entry.garmentCount || 1),
          discrepancyReason: entry.discrepancyReason || undefined,
        };
      });

      return receiveLaundryOrder(detail.order._id, {
        commandId: crypto.randomUUID(),
        expectedRevision: detail.order.revision,
        promisedReturnAt: promisedReturnAt ? new Date(promisedReturnAt).toISOString() : undefined,
        serviceGroups,
      });
    },
    onSuccess: () => {
      setErrorMsg(null);
      qc.invalidateQueries({ queryKey: ["laundry", workspaceId] });
    },
    onError: (err: any) => setErrorMsg(err?.response?.data?.message || err?.message || "Receiving failed"),
  });

  const adjustMutation = useMutation({
    mutationFn: () => {
      if (!detail?.order) throw new Error("Select an order first");
      const targetGroupId = adjustGroupId || detail.order.serviceGroups[0]?.groupId;
      return adjustOrderGarments(detail.order._id, {
        commandId: crypto.randomUUID(),
        expectedRevision: detail.order.revision,
        serviceGroupId: targetGroupId,
        retireGarmentIds: retireIds,
        appendCount: Number(appendCount || 0),
        reason: adjustReason,
      });
    },
    onSuccess: () => {
      setRetireIds([]);
      setAppendCount("0");
      setAdjustReason("");
      setErrorMsg(null);
      qc.invalidateQueries({ queryKey: ["laundry", workspaceId] });
    },
    onError: (err: any) => setErrorMsg(err?.response?.data?.message || err?.message || "Adjustment failed"),
  });

  const printMutation = useMutation({
    mutationFn: (garmentIds?: string[]) =>
      createTagPrintJob(detail!.order._id, garmentIds ? { garmentIds } : {}),
    onSuccess: (job) => {
      setPrintJob(job);
      setTimeout(() => window.print(), 150);
    },
  });

  return (
    <div className="p-6 space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Receiving & Garment Tags</h1>
        <p className="text-sm text-muted-foreground">
          Verify multi-service weights and DC piece counts, adjust allocated garments, and print tags.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="rounded-lg border bg-card p-3 space-y-2">
          <div className="text-xs font-semibold uppercase text-muted-foreground">Orders</div>
          {(ordersData?.items || []).map((o) => (
            <button
              key={o._id}
              onClick={() => {
                setSelectedId(o._id);
                setPrintJob(null);
                setRetireIds([]);
                setErrorMsg(null);
              }}
              className={`w-full text-left rounded-lg border p-2.5 text-sm ${
                selectedId === o._id ? "border-primary bg-muted/60" : "hover:bg-muted/30"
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

        <div className="lg:col-span-2 space-y-6">
          {!detail ? (
            <div className="rounded-lg border bg-card p-8 text-center text-sm text-muted-foreground">
              Select an order to verify receiving, adjust garments, or print tags.
            </div>
          ) : (
            <>
              <div className="rounded-lg border bg-card p-4 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="font-semibold">
                    {detail.order.orderNumber} — {detail.order.customer.displayName}
                  </h2>
                  <span className="text-xs rounded-full border px-2.5 py-0.5">
                    {detail.order.lifecycle}
                  </span>
                </div>

                {errorMsg && (
                  <div className="rounded bg-red-50 border border-red-200 p-2 text-xs text-red-700">
                    {errorMsg}
                  </div>
                )}

                {(detail.order.lifecycle === "COLLECTED" ||
                  (detail.order.lifecycle === "REQUESTED" &&
                    detail.order.arrivalMethod === "COUNTER_DROP_OFF")) && (
                  <div className="space-y-3 text-sm">
                    {detail.order.lifecycle === "REQUESTED" && (
                      <div>
                        <label className="text-xs font-medium">Promised Return Date/Time</label>
                        <input
                          type="datetime-local"
                          value={promisedReturnAt}
                          onChange={(e) => setPromisedReturnAt(e.target.value)}
                          className="w-full rounded border px-3 py-1.5 text-sm"
                        />
                      </div>
                    )}
                    {detail.order.serviceGroups.map((g) => {
                      const entry = groupInputs[g.groupId] || {
                        receivedKg: String(g.collectedQuantity || 3),
                        garmentCount: String(g.garmentCount || 5),
                        dcVariantId: g.dcItems?.[0]?.productVariantId || settings?.dcItemRates?.[0]?.productVariantId || "",
                        dcPieces: String(g.dcItems?.[0]?.pieces || 1),
                        discrepancyReason: "",
                      };
                      return (
                        <div key={g.groupId} className="rounded border p-3 space-y-2 bg-muted/20">
                          <div className="text-xs font-semibold">{g.code} ({g.billingMode})</div>
                          <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                            {g.code === "DC" ? (
                              <>
                                <select
                                  value={entry.dcVariantId}
                                  onChange={(e) =>
                                    setGroupInputs((prev) => ({
                                      ...prev,
                                      [g.groupId]: { ...entry, dcVariantId: e.target.value },
                                    }))
                                  }
                                  className="rounded border px-2 py-1.5 text-xs bg-background"
                                >
                                  <option value="">Collected / Default DC item</option>
                                  {(settings?.dcItemRates || []).map((r) => (
                                    <option key={r.productVariantId} value={r.productVariantId}>
                                      {r.label} (₹{r.ratePerPiece})
                                    </option>
                                  ))}
                                </select>
                                <input
                                  type="number"
                                  min={1}
                                  value={entry.dcPieces}
                                  onChange={(e) =>
                                    setGroupInputs((prev) => ({
                                      ...prev,
                                      [g.groupId]: { ...entry, dcPieces: e.target.value },
                                    }))
                                  }
                                  placeholder="DC pieces"
                                  className="rounded border px-2 py-1.5 text-xs"
                                />
                              </>
                            ) : (
                              <>
                                <input
                                  type="number"
                                  step="0.1"
                                  value={entry.receivedKg}
                                  onChange={(e) =>
                                    setGroupInputs((prev) => ({
                                      ...prev,
                                      [g.groupId]: { ...entry, receivedKg: e.target.value },
                                    }))
                                  }
                                  placeholder="Verified kg"
                                  className="rounded border px-2 py-1.5 text-xs"
                                />
                                <input
                                  type="number"
                                  value={entry.garmentCount}
                                  onChange={(e) =>
                                    setGroupInputs((prev) => ({
                                      ...prev,
                                      [g.groupId]: { ...entry, garmentCount: e.target.value },
                                    }))
                                  }
                                  placeholder="Tag count"
                                  className="rounded border px-2 py-1.5 text-xs"
                                />
                              </>
                            )}
                            <input
                              value={entry.discrepancyReason}
                              onChange={(e) =>
                                setGroupInputs((prev) => ({
                                  ...prev,
                                  [g.groupId]: { ...entry, discrepancyReason: e.target.value },
                                }))
                              }
                              placeholder="Discrepancy reason"
                              className="rounded border px-2 py-1.5 text-xs"
                            />
                          </div>
                        </div>
                      );
                    })}
                    <button
                      onClick={() => receiveMutation.mutate()}
                      disabled={receiveMutation.isPending}
                      className="inline-flex items-center gap-2 rounded bg-primary px-4 py-2 text-sm font-medium text-primary-foreground disabled:opacity-50"
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      {receiveMutation.isPending ? "Confirming..." : "Confirm Receiving & Generate Tags"}
                    </button>
                  </div>
                )}

                {detail.garments.length > 0 && (
                  <div className="space-y-4 border-t pt-4">
                    <div className="flex items-center justify-between">
                      <div className="text-sm font-medium flex items-center gap-1.5">
                        <Tag className="h-4 w-4" /> Allocated Garments ({detail.garments.length})
                      </div>
                      <button
                        onClick={() => printMutation.mutate(undefined)}
                        className="inline-flex items-center gap-1.5 rounded border px-3 py-1.5 text-xs font-medium hover:bg-muted"
                      >
                        <Printer className="h-3.5 w-3.5" /> Print All Tags
                      </button>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                      {detail.garments.map((g) => {
                        const isRetired = g.processingStatus === "RETIRED";
                        const checked = retireIds.includes(g._id);
                        return (
                          <div
                            key={g._id}
                            className={`rounded border p-2.5 text-xs flex justify-between items-center ${
                              isRetired ? "opacity-50 bg-muted" : ""
                            }`}
                          >
                            <label className="flex items-center gap-2 cursor-pointer">
                              {!isRetired && (
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={() =>
                                    setRetireIds((prev) =>
                                      checked ? prev.filter((id) => id !== g._id) : [...prev, g._id]
                                    )
                                  }
                                />
                              )}
                              <div>
                                <div className="font-semibold">
                                  {g.serviceCode} {g.sequenceNumber}/{g.categoryTotal}{" "}
                                  {isRetired ? "(RETIRED)" : ""}
                                </div>
                                <div className="text-muted-foreground font-mono">{g.barcodeToken}</div>
                              </div>
                            </label>
                            {!isRetired && (
                              <button
                                onClick={() => printMutation.mutate([g._id])}
                                className="rounded border px-2 py-1 text-[11px] hover:bg-muted"
                              >
                                Reprint
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>

                    <div className="rounded border p-3 bg-muted/20 space-y-2 text-xs">
                      <div className="font-semibold flex items-center gap-1.5">
                        <SlidersHorizontal className="h-3.5 w-3.5" /> Post-Allocation Garment Count Adjustment
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-4 gap-2">
                        <select
                          value={adjustGroupId || detail.order.serviceGroups[0]?.groupId || ""}
                          onChange={(e) => setAdjustGroupId(e.target.value)}
                          className="rounded border px-2 py-1 bg-background"
                        >
                          {detail.order.serviceGroups.map((g) => (
                            <option key={g.groupId} value={g.groupId}>
                              {g.code} ({g.billingMode})
                            </option>
                          ))}
                        </select>
                        <input
                          type="number"
                          min={0}
                          value={appendCount}
                          onChange={(e) => setAppendCount(e.target.value)}
                          placeholder="Append tags"
                          className="rounded border px-2 py-1"
                        />
                        <input
                          value={adjustReason}
                          onChange={(e) => setAdjustReason(e.target.value)}
                          placeholder="Adjustment reason"
                          className="rounded border px-2 py-1"
                        />
                        <button
                          onClick={() => adjustMutation.mutate()}
                          disabled={
                            !adjustReason.trim() ||
                            (retireIds.length === 0 && Number(appendCount || 0) <= 0) ||
                            adjustMutation.isPending
                          }
                          className="rounded bg-primary px-3 py-1 font-medium text-primary-foreground disabled:opacity-50"
                        >
                          Apply ({retireIds.length} retire, +{appendCount})
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {printJob && (
                <div className="rounded-lg border bg-white text-black p-4 space-y-3 print:border-0">
                  <div className="text-xs font-semibold uppercase text-gray-500 print:hidden">
                    Printable Tag Preview ({printJob.tags.length} tag(s))
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    {printJob.tags.map((t: any) => (
                      <div
                        key={t.garmentId}
                        className="border border-dashed border-gray-400 p-2 text-[11px] leading-tight"
                      >
                        <div className="flex justify-between font-bold">
                          <span>{t.orderNumber}</span>
                          <span>{t.sequenceLabel}</span>
                        </div>
                        <div className="truncate font-medium">{t.customerName}</div>
                        <div className="flex justify-between mt-1">
                          <span>Due: {t.promisedReturnAt ? new Date(t.promisedReturnAt).toLocaleString() : "—"}</span>
                          <span className="font-semibold">{t.returnMethodLabel}</span>
                        </div>
                        {t.isUrgent && <div className="font-bold uppercase mt-0.5">*** URGENT ***</div>}
                        <div className="font-mono text-[10px] mt-1 tracking-wider">{t.barcodeToken}</div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
