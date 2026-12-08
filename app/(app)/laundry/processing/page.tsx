"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowRight,
  ArrowRightLeft,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Layers,
  Play,
  Plus,
  RotateCcw,
  Search,
  X,
} from "lucide-react";
import {
  useLaundryOrders,
  useLaundryBatches,
  useLaundryStations,
} from "../../../../features/laundry/laundry.queries";
import {
  executeGarmentOperations,
  createLaundryBatch,
  createLaundryStation,
  transferBatchGarments,
  type LaundryGarment,
  type LaundryOrder,
} from "../../../../features/laundry/laundry-api";
import { useWorkspace } from "../../../../lib/workspace/workspace-context";
import { apiClient } from "../../../../lib/api/api-client";

type FilterTab = "PENDING" | "DONE" | "ALL";

const STAGE_LABELS: Record<string, string> = {
  WASHING: "Washing",
  DRYING: "Drying",
  IRONING: "Ironing",
  DRY_CLEANING: "Dry Cleaning",
  REWORK: "Rework",
};

const STATUS_BADGE: Record<string, string> = {
  RECEIVED: "bg-blue-50 text-blue-700 border-blue-200",
  IN_PROCESSING: "bg-amber-50 text-amber-700 border-amber-200",
  REWORK: "bg-rose-50 text-rose-700 border-rose-200",
  PROCESSING_COMPLETE: "bg-emerald-50 text-emerald-700 border-emerald-200",
};

export default function LaundryProcessingPage() {
  const { activeWorkspaceId: workspaceId } = useWorkspace();
  const qc = useQueryClient();

  const [tab, setTab] = useState<FilterTab>("PENDING");
  const [search, setSearch] = useState("");
  const [expandedOrderIds, setExpandedOrderIds] = useState<Record<string, boolean>>({});
  const [selectedGarmentIds, setSelectedGarmentIds] = useState<string[]>([]);
  const [stage, setStage] = useState("WASHING");
  const [stationId, setStationId] = useState("");
  const [reworkReason, setReworkReason] = useState("Stain / quality rework");
  const [showReworkInput, setShowReworkInput] = useState(false);
  const [newStationName, setNewStationName] = useState("");
  const [newStationType, setNewStationType] = useState("WASHER");
  const [transferBatchId, setTransferBatchId] = useState("");
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{ text: string; isError?: boolean } | null>(null);

  const { data: ordersData } = useLaundryOrders({ limit: 50 });
  const { data: batchesData } = useLaundryBatches();
  const { data: stations } = useLaundryStations();

  const activeOrders = useMemo(
    () =>
      (ordersData?.items || []).filter((o) =>
        ["RECEIVED", "PROCESSING"].includes(o.lifecycle)
      ),
    [ordersData?.items]
  );

  const { data: poolGarments = [], isLoading } = useQuery({
    queryKey: ["laundry", workspaceId, "processing-pool", activeOrders.map((o) => o._id).join(",")],
    queryFn: async () => {
      const results = await Promise.all(
        activeOrders.map((o) =>
          apiClient.get(`/laundry/orders/${o._id}/garments`, { params: { limit: 100 } })
        )
      );
      return results.flatMap((r) => (r.data?.data?.items || []) as LaundryGarment[]);
    },
    enabled: Boolean(workspaceId && activeOrders.length > 0),
  });

  const invalidate = () => qc.invalidateQueries({ queryKey: ["laundry", workspaceId] });

  const orderMap = useMemo(() => {
    const map = new Map<string, LaundryOrder>();
    for (const o of activeOrders) map.set(o._id, o);
    return map;
  }, [activeOrders]);

  const counts = useMemo(() => {
    let pending = 0;
    let done = 0;
    for (const g of poolGarments) {
      if (g.processingStatus === "PROCESSING_COMPLETE") done += 1;
      else pending += 1;
    }
    return { pending, done, total: poolGarments.length };
  }, [poolGarments]);

  const filteredGarments = useMemo(() => {
    const q = search.trim().toLowerCase();
    return poolGarments.filter((g) => {
      if (tab === "PENDING" && g.processingStatus === "PROCESSING_COMPLETE") return false;
      if (tab === "DONE" && g.processingStatus !== "PROCESSING_COMPLETE") return false;
      if (!q) return true;
      return (
        g.orderNumber.toLowerCase().includes(q) ||
        g.barcodeToken.toLowerCase().includes(q) ||
        g.serviceCode.toLowerCase().includes(q)
      );
    });
  }, [poolGarments, tab, search]);

  const groupedByOrder = useMemo(() => {
    const groups = new Map<string, { order?: LaundryOrder; orderNumber: string; garments: LaundryGarment[] }>();
    for (const g of filteredGarments) {
      const existing = groups.get(g.orderId);
      if (existing) {
        existing.garments.push(g);
      } else {
        groups.set(g.orderId, {
          order: orderMap.get(g.orderId),
          orderNumber: g.orderNumber,
          garments: [g],
        });
      }
    }
    return Array.from(groups.entries()).map(([orderId, data]) => ({
      orderId,
      ...data,
    }));
  }, [filteredGarments, orderMap]);

  const opMutation = useMutation({
    mutationFn: ({
      action,
      garmentIds,
    }: {
      action: "START" | "COMPLETE" | "MARK_PROCESSING_COMPLETE" | "REWORK";
      garmentIds?: string[];
    }) => {
      const ids = garmentIds || selectedGarmentIds;
      const garments = poolGarments.filter((g) => ids.includes(g._id));
      return executeGarmentOperations({
        commandId: crypto.randomUUID(),
        targets: garments.map((g) => ({ garmentId: g._id, expectedRevision: g.revision })),
        action,
        stage: action === "MARK_PROCESSING_COMPLETE" ? undefined : stage,
        stationId: stationId || undefined,
        reason: action === "REWORK" ? reworkReason || "Quality rework" : undefined,
      });
    },
    onSuccess: (res, vars) => {
      const applied = res.outcomes?.filter((o: any) => o.outcome === "APPLIED").length || 0;
      const total = res.outcomes?.length || 0;
      const label =
        vars.action === "MARK_PROCESSING_COMPLETE"
          ? "marked ready for packing"
          : vars.action === "START"
          ? `started ${STAGE_LABELS[stage] || stage}`
          : vars.action === "COMPLETE"
          ? `completed ${STAGE_LABELS[stage] || stage}`
          : "sent for rework";
      setStatusMessage({ text: `${applied}/${total} garment(s) ${label}.` });
      if (!vars.garmentIds) setSelectedGarmentIds([]);
      setShowReworkInput(false);
      invalidate();
    },
    onError: (err: any) => {
      setStatusMessage({
        text: err?.response?.data?.message || err?.message || "Operation failed",
        isError: true,
      });
    },
  });

  const batchMutation = useMutation({
    mutationFn: () => {
      const garments = poolGarments.filter((g) => selectedGarmentIds.includes(g._id));
      return createLaundryBatch({
        commandId: crypto.randomUUID(),
        processingDate: new Date().toISOString(),
        stage,
        stationId: stationId || undefined,
        targets: garments.map((g) => ({ garmentId: g._id, expectedRevision: g.revision })),
      });
    },
    onSuccess: (res) => {
      setStatusMessage({
        text: `Created batch ${res.batch?.batchNumber} with ${res.addedCount} garment(s).`,
      });
      setSelectedGarmentIds([]);
      invalidate();
    },
    onError: (err: any) => {
      setStatusMessage({
        text: err?.response?.data?.message || err?.message || "Failed to create batch",
        isError: true,
      });
    },
  });

  const stationMutation = useMutation({
    mutationFn: () => createLaundryStation({ name: newStationName, type: newStationType }),
    onSuccess: () => {
      setNewStationName("");
      invalidate();
    },
  });

  const transferMutation = useMutation({
    mutationFn: (sourceBatchId: string) =>
      transferBatchGarments(sourceBatchId, {
        commandId: crypto.randomUUID(),
        garmentIds: selectedGarmentIds,
        targetStage: stage,
        reason: "Batch transfer",
      }),
    onSuccess: (res) => {
      setStatusMessage({ text: `Transferred ${res.transferredCount} garment(s).` });
      setSelectedGarmentIds([]);
      invalidate();
    },
  });

  const toggleOrderSelection = (garments: LaundryGarment[]) => {
    const ids = garments.map((g) => g._id);
    const allSelected = ids.every((id) => selectedGarmentIds.includes(id));
    if (allSelected) {
      setSelectedGarmentIds((prev) => prev.filter((id) => !ids.includes(id)));
    } else {
      setSelectedGarmentIds((prev) => Array.from(new Set([...prev, ...ids])));
    }
  };

  return (
    <div className="p-6 space-y-5 max-w-6xl mx-auto">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Washing &amp; Processing</h1>
          <p className="text-sm text-muted-foreground">
            Process orders in 1 click, or expand an order to update individual garment tags.
          </p>
        </div>
        <Link
          href="/laundry/packing"
          className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium hover:bg-muted"
        >
          Next: Sorting &amp; Packing ({counts.done} ready)
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      {/* Feedback Banner */}
      {statusMessage && (
        <div
          className={`flex items-center justify-between rounded-lg border px-3.5 py-2.5 text-sm ${
            statusMessage.isError
              ? "border-red-200 bg-red-50 text-red-700"
              : "border-emerald-200 bg-emerald-50 text-emerald-800"
          }`}
        >
          <span>{statusMessage.text}</span>
          <button type="button" onClick={() => setStatusMessage(null)}>
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Filter Tabs & Search */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-lg border bg-muted/40 p-1 text-xs font-medium">
          <button
            type="button"
            onClick={() => {
              setTab("PENDING");
              setSelectedGarmentIds([]);
            }}
            className={`rounded-md px-3 py-1.5 ${
              tab === "PENDING" ? "bg-background shadow-sm text-foreground" : "text-muted-foreground"
            }`}
          >
            To Process ({counts.pending})
          </button>
          <button
            type="button"
            onClick={() => {
              setTab("DONE");
              setSelectedGarmentIds([]);
            }}
            className={`rounded-md px-3 py-1.5 ${
              tab === "DONE" ? "bg-background shadow-sm text-foreground" : "text-muted-foreground"
            }`}
          >
            Ready for Packing ({counts.done})
          </button>
          <button
            type="button"
            onClick={() => {
              setTab("ALL");
              setSelectedGarmentIds([]);
            }}
            className={`rounded-md px-3 py-1.5 ${
              tab === "ALL" ? "bg-background shadow-sm text-foreground" : "text-muted-foreground"
            }`}
          >
            All ({counts.total})
          </button>
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="h-3.5 w-3.5 absolute left-2.5 top-2.5 text-muted-foreground" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search order # or tag..."
            className="w-full rounded-lg border pl-8 pr-3 py-1.5 text-xs bg-background"
          />
        </div>
      </div>

      {/* Action Bar (shown prominently when garments are selected) */}
      {selectedGarmentIds.length > 0 && (
        <div className="sticky top-2 z-20 rounded-xl border-2 border-primary/30 bg-card shadow-md p-3 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs font-semibold">
              {selectedGarmentIds.length} garment(s) selected
              <button
                type="button"
                onClick={() => setSelectedGarmentIds([])}
                className="ml-2 font-normal text-muted-foreground underline"
              >
                Clear
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => opMutation.mutate({ action: "MARK_PROCESSING_COMPLETE" })}
                disabled={opMutation.isPending}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-emerald-700 disabled:opacity-50"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                Mark Ready for Packing
              </button>

              <div className="h-5 w-px bg-border hidden sm:block" />

              <select
                value={stage}
                onChange={(e) => setStage(e.target.value)}
                className="rounded border px-2.5 py-1.5 text-xs bg-background"
              >
                <option value="WASHING">Washing</option>
                <option value="DRYING">Drying</option>
                <option value="IRONING">Ironing</option>
                <option value="DRY_CLEANING">Dry Cleaning</option>
              </select>

              {(stations || []).length > 0 && (
                <select
                  value={stationId}
                  onChange={(e) => setStationId(e.target.value)}
                  className="rounded border px-2.5 py-1.5 text-xs bg-background"
                >
                  <option value="">Any machine</option>
                  {(stations || []).map((s: any) => (
                    <option key={s._id} value={s._id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              )}

              <button
                type="button"
                onClick={() => opMutation.mutate({ action: "START" })}
                disabled={opMutation.isPending}
                className="inline-flex items-center gap-1 rounded border px-2.5 py-1.5 text-xs font-medium hover:bg-muted disabled:opacity-50"
              >
                <Play className="h-3 w-3" /> Start
              </button>

              <button
                type="button"
                onClick={() => opMutation.mutate({ action: "COMPLETE" })}
                disabled={opMutation.isPending}
                className="rounded border px-2.5 py-1.5 text-xs font-medium hover:bg-muted disabled:opacity-50"
              >
                Finish Stage
              </button>

              <button
                type="button"
                onClick={() => batchMutation.mutate()}
                disabled={batchMutation.isPending}
                className="inline-flex items-center gap-1 rounded border px-2.5 py-1.5 text-xs font-medium hover:bg-muted disabled:opacity-50"
              >
                <Layers className="h-3.5 w-3.5" /> Batch
              </button>

              <button
                type="button"
                onClick={() => setShowReworkInput((v) => !v)}
                className="inline-flex items-center gap-1 rounded border border-amber-300 px-2.5 py-1.5 text-xs font-medium text-amber-700 hover:bg-amber-50"
              >
                <RotateCcw className="h-3.5 w-3.5" /> Rework
              </button>
            </div>
          </div>

          {showReworkInput && (
            <div className="flex items-center gap-2 pt-1 border-t">
              <input
                value={reworkReason}
                onChange={(e) => setReworkReason(e.target.value)}
                placeholder="Reason (e.g. Collar stain remains)"
                className="flex-1 rounded border px-2.5 py-1 text-xs bg-background"
              />
              <button
                type="button"
                onClick={() => opMutation.mutate({ action: "REWORK" })}
                disabled={opMutation.isPending}
                className="rounded bg-amber-600 px-3 py-1 text-xs font-medium text-white"
              >
                Send to Rework
              </button>
            </div>
          )}
        </div>
      )}

      {/* Order-Grouped Garments */}
      {isLoading ? (
        <div className="rounded-xl border bg-card p-8 text-center text-sm text-muted-foreground">
          Loading active orders...
        </div>
      ) : groupedByOrder.length === 0 ? (
        <div className="rounded-xl border bg-card p-8 text-center space-y-2">
          <div className="text-sm font-medium">
            {tab === "PENDING"
              ? "All received garments have finished processing!"
              : "No garments match this filter."}
          </div>
          {tab === "PENDING" && counts.done > 0 && (
            <Link
              href="/laundry/packing"
              className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-xs font-medium text-primary-foreground"
            >
              Continue to Sorting &amp; Packing ({counts.done} garments)
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {groupedByOrder.map(({ orderId, order, orderNumber, garments }) => {
            const expanded = Boolean(expandedOrderIds[orderId]);
            const allSelected = garments.every((g) => selectedGarmentIds.includes(g._id));
            const someSelected = !allSelected && garments.some((g) => selectedGarmentIds.includes(g._id));
            const pendingInOrder = garments.filter((g) => g.processingStatus !== "PROCESSING_COMPLETE");

            // Summarize service codes & statuses
            const statusSummary = garments.reduce<Record<string, number>>((acc, g) => {
              acc[g.processingStatus] = (acc[g.processingStatus] || 0) + 1;
              return acc;
            }, {});

            return (
              <div key={orderId} className="rounded-xl border bg-card overflow-hidden">
                {/* Order Summary Row */}
                <div className="flex flex-wrap items-center justify-between gap-3 p-4">
                  <div className="flex items-center gap-3">
                    <input
                      type="checkbox"
                      checked={allSelected}
                      ref={(el) => {
                        if (el) el.indeterminate = someSelected;
                      }}
                      onChange={() => toggleOrderSelection(garments)}
                      className="h-4 w-4 rounded"
                      aria-label={`Select all garments in ${orderNumber}`}
                    />
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-semibold text-sm">{orderNumber}</span>
                        {order?.customer?.displayName && (
                          <span className="text-xs text-muted-foreground">
                            · {order.customer.displayName}
                          </span>
                        )}
                        {order?.priority === "URGENT" && (
                          <span className="rounded-full bg-red-100 px-2 py-0.5 text-[10px] font-semibold text-red-700">
                            URGENT
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2 mt-1 flex-wrap text-xs text-muted-foreground">
                        <span>{garments.length} garment(s)</span>
                        {Object.entries(statusSummary).map(([status, count]) => (
                          <span
                            key={status}
                            className={`rounded-full border px-2 py-0.5 text-[10px] font-medium ${
                              STATUS_BADGE[status] || "bg-muted text-foreground"
                            }`}
                          >
                            {count} {status.replaceAll("_", " ")}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    {pendingInOrder.length > 0 && (
                      <button
                        type="button"
                        onClick={() =>
                          opMutation.mutate({
                            action: "MARK_PROCESSING_COMPLETE",
                            garmentIds: pendingInOrder.map((g) => g._id),
                          })
                        }
                        disabled={opMutation.isPending}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-700 disabled:opacity-50"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Complete All ({pendingInOrder.length})
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() =>
                        setExpandedOrderIds((prev) => ({ ...prev, [orderId]: !expanded }))
                      }
                      className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs hover:bg-muted"
                    >
                      {expanded ? (
                        <>
                          <ChevronDown className="h-3.5 w-3.5" /> Hide Tags
                        </>
                      ) : (
                        <>
                          <ChevronRight className="h-3.5 w-3.5" /> Pick Tags ({garments.length})
                        </>
                      )}
                    </button>
                  </div>
                </div>

                {/* Expandable Individual Garment Tags */}
                {expanded && (
                  <div className="border-t bg-muted/20 p-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                    {garments.map((g) => {
                      const checked = selectedGarmentIds.includes(g._id);
                      return (
                        <label
                          key={g._id}
                          className={`flex items-center justify-between rounded-lg border bg-background p-2.5 text-xs cursor-pointer ${
                            checked ? "border-primary ring-1 ring-primary/30" : ""
                          }`}
                        >
                          <div className="flex items-center gap-2">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() =>
                                setSelectedGarmentIds((prev) =>
                                  checked ? prev.filter((id) => id !== g._id) : [...prev, g._id]
                                )
                              }
                            />
                            <div>
                              <div className="font-medium">
                                {g.serviceCode} #{g.sequenceNumber}/{g.categoryTotal}
                              </div>
                              <div className="text-[11px] text-muted-foreground font-mono">
                                {g.barcodeToken}
                              </div>
                            </div>
                          </div>
                          <div className="text-right">
                            <span
                              className={`inline-block rounded-full border px-2 py-0.5 text-[10px] font-medium ${
                                STATUS_BADGE[g.processingStatus] || ""
                              }`}
                            >
                              {g.processingStatus.replaceAll("_", " ")}
                            </span>
                            {g.activeStage && (
                              <div className="text-[10px] text-muted-foreground mt-0.5">
                                {STAGE_LABELS[g.activeStage] || g.activeStage}
                              </div>
                            )}
                          </div>
                        </label>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Optional Batches & Machines Section (Collapsed by Default) */}
      <div className="rounded-xl border bg-card">
        <button
          type="button"
          onClick={() => setShowAdvanced((v) => !v)}
          className="w-full flex items-center justify-between px-4 py-3 text-sm font-medium hover:bg-muted/30"
        >
          <span>
            Machines, Stations &amp; Daily Batches ({(batchesData?.items || []).length} batches ·{" "}
            {(stations || []).length} machines)
          </span>
          {showAdvanced ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
        </button>

        {showAdvanced && (
          <div className="border-t p-4 grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-3">
              <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Daily Processing Batches
              </div>
              <div className="flex gap-2">
                <select
                  value={transferBatchId}
                  onChange={(e) => setTransferBatchId(e.target.value)}
                  className="flex-1 rounded border px-2 py-1 text-xs bg-background"
                >
                  <option value="">Transfer selected garments from batch...</option>
                  {(batchesData?.items || []).map((b: any) => (
                    <option key={b._id} value={b._id}>
                      {b.batchNumber}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => transferBatchId && transferMutation.mutate(transferBatchId)}
                  disabled={!transferBatchId || selectedGarmentIds.length === 0}
                  className="inline-flex items-center gap-1 rounded border px-2.5 py-1 text-xs font-medium disabled:opacity-50"
                >
                  <ArrowRightLeft className="h-3.5 w-3.5" /> Transfer
                </button>
              </div>
              {(batchesData?.items || []).length === 0 ? (
                <div className="text-xs text-muted-foreground">No batches created yet.</div>
              ) : (
                (batchesData?.items || []).map((b: any) => (
                  <div key={b._id} className="rounded border p-2.5 text-xs flex justify-between">
                    <span className="font-medium">
                      {b.batchNumber} · {b.stage || "General"}
                    </span>
                    <span className="text-muted-foreground">
                      {b.garmentCount} garments · {b.status}
                    </span>
                  </div>
                ))
              )}
            </div>

            <div className="space-y-3">
              <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Machines &amp; Stations
              </div>
              <div className="flex gap-2">
                <input
                  value={newStationName}
                  onChange={(e) => setNewStationName(e.target.value)}
                  placeholder="Station name (e.g. Washer 1)"
                  className="flex-1 rounded border px-2.5 py-1 text-xs"
                />
                <select
                  value={newStationType}
                  onChange={(e) => setNewStationType(e.target.value)}
                  className="rounded border px-2 py-1 text-xs bg-background"
                >
                  <option value="WASHER">Washer</option>
                  <option value="DRYER">Dryer</option>
                  <option value="IRONING">Ironing</option>
                  <option value="DRY_CLEANING">Dry Cleaning</option>
                  <option value="OTHER">Other</option>
                </select>
                <button
                  type="button"
                  onClick={() => stationMutation.mutate()}
                  disabled={!newStationName.trim()}
                  className="inline-flex items-center gap-1 rounded bg-primary px-3 py-1 text-xs font-medium text-primary-foreground disabled:opacity-50"
                >
                  <Plus className="h-3.5 w-3.5" /> Add
                </button>
              </div>
              {(stations || []).length === 0 ? (
                <div className="text-xs text-muted-foreground">No machines added yet.</div>
              ) : (
                (stations || []).map((s: any) => (
                  <div key={s._id} className="rounded border p-2 text-xs flex justify-between">
                    <span className="font-medium">{s.name}</span>
                    <span className="text-muted-foreground">{s.type}</span>
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
