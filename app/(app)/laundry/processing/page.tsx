"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  Clock,
  Layers,
  MoreHorizontal,
  Play,
  Plus,
  RotateCcw,
  Search,
  Sparkles,
  X,
} from "lucide-react";
import {
  useLaundryOrders,
  useLaundryBatches,
  useLaundrySettings,
  useLaundryStations,
} from "../../../../features/laundry/laundry.queries";
import {
  executeGarmentOperations,
  createLaundryBatch,
  createLaundryStation,
  updateLaundryStation,
  transferBatchGarments,
  type LaundryGarment,
  type LaundryOrder,
} from "../../../../features/laundry/laundry-api";
import { useWorkspace } from "../../../../lib/workspace/workspace-context";
import { apiClient } from "../../../../lib/api/api-client";
import { LaundryStageNav } from "../../../../features/laundry/LaundryStageNav";
import { LaundryWorkTimeline } from "../../../../features/laundry/LaundryWorkTimeline";
import { formatHumanDate, getServiceLabel } from "../../../../features/laundry/laundry-labels";

type FilterTab = "PENDING" | "DONE" | "ALL";

const STAGE_LABELS: Record<string, string> = {
  WASHING: "Washing",
  DRYING: "Drying",
  IRONING: "Ironing",
  DRY_CLEANING: "Dry Cleaning",
  REWORK: "Needs Re-wash",
};

const WORK_STEPS = [
  { key: "WASHING", label: "1. Wash" },
  { key: "DRYING", label: "2. Dry" },
  { key: "IRONING", label: "3. Iron" },
  { key: "DONE", label: "4. Ready" },
] as const;

function getNextStepForOrder(pendingGarments: LaundryGarment[]): {
  label: string;
  action: "START" | "MARK_PROCESSING_COMPLETE";
  stage?: string;
} {
  if (pendingGarments.length === 0) {
    return { label: "Mark Ready for Packing", action: "MARK_PROCESSING_COMPLETE" };
  }

  const stages = new Set(pendingGarments.map((g) => g.activeStage || "NONE"));
  if (stages.has("NONE") && pendingGarments.every((g) => g.processingStatus === "RECEIVED")) {
    if (pendingGarments.every((g) => g.serviceCode === "DC")) {
      return { label: "Start Dry Cleaning", action: "START", stage: "DRY_CLEANING" };
    }
    if (pendingGarments.every((g) => g.serviceCode === "SI" || g.serviceCode === "RI")) {
      return { label: "Start Ironing", action: "START", stage: "IRONING" };
    }
    return { label: "Start Washing", action: "START", stage: "WASHING" };
  }
  if (stages.has("WASHING")) {
    return { label: "Move to Drying", action: "START", stage: "DRYING" };
  }
  if (stages.has("DRYING")) {
    return { label: "Move to Ironing", action: "START", stage: "IRONING" };
  }
  return { label: "Mark Ready for Packing", action: "MARK_PROCESSING_COMPLETE" };
}

function getOrderStageBadge(
  garments: LaundryGarment[],
  pendingGarments: LaundryGarment[],
): { label: string; className: string; stepIndex: number } {
  if (pendingGarments.length === 0 && garments.length > 0) {
    return {
      label: "Ready for Packing",
      className: "bg-emerald-50 text-emerald-700 border-emerald-200",
      stepIndex: 3,
    };
  }
  if (pendingGarments.some((g) => g.processingStatus === "REWORK" || g.activeStage === "REWORK")) {
    return {
      label: "Needs Re-wash",
      className: "bg-rose-50 text-rose-700 border-rose-200",
      stepIndex: 0,
    };
  }
  const activeStage = pendingGarments.find((g) => g.activeStage)?.activeStage;
  if (activeStage === "WASHING" || activeStage === "DRY_CLEANING") {
    return {
      label: STAGE_LABELS[activeStage],
      className: "bg-amber-50 text-amber-700 border-amber-200",
      stepIndex: 0,
    };
  }
  if (activeStage === "DRYING") {
    return {
      label: "Drying",
      className: "bg-amber-50 text-amber-700 border-amber-200",
      stepIndex: 1,
    };
  }
  if (activeStage === "IRONING") {
    return {
      label: "Ironing",
      className: "bg-amber-50 text-amber-700 border-amber-200",
      stepIndex: 2,
    };
  }
  return {
    label: "Not Started",
    className: "bg-blue-50 text-blue-700 border-blue-200",
    stepIndex: -1,
  };
}

export default function LaundryProcessingPage() {
  const { activeWorkspaceId: workspaceId } = useWorkspace();
  const qc = useQueryClient();

  const [tab, setTab] = useState<FilterTab>("ALL");
  const [search, setSearch] = useState("");
  const [pickTagsOrderIds, setPickTagsOrderIds] = useState<Record<string, boolean>>({});
  const [historyOrderIds, setHistoryOrderIds] = useState<Record<string, boolean>>({});
  const [openMenuOrderId, setOpenMenuOrderId] = useState<string | null>(null);
  const [reworkOrderId, setReworkOrderId] = useState<string | null>(null);
  const [reworkReason, setReworkReason] = useState("Stain / quality re-wash");
  const [selectedGarmentIds, setSelectedGarmentIds] = useState<string[]>([]);
  const [bulkStage, setBulkStage] = useState("WASHING");
  const [stationId, setStationId] = useState("");
  const [newStationName, setNewStationName] = useState("");
  const [newStationType, setNewStationType] = useState("WASHER");
  const [transferBatchId, setTransferBatchId] = useState("");
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{ text: string; isError?: boolean } | null>(null);

  const { data: settings } = useLaundrySettings();
  const { data: ordersData } = useLaundryOrders({ limit: 50 });
  const { data: batchesData } = useLaundryBatches();
  const { data: stations } = useLaundryStations();

  const activeOrders = useMemo(
    () =>
      (ordersData?.items || []).filter((o) =>
        ["RECEIVED", "PROCESSING"].includes(o.lifecycle),
      ),
    [ordersData?.items],
  );

  const { data: poolGarments = [], isLoading } = useQuery({
    queryKey: ["laundry", workspaceId, "processing-pool", activeOrders.map((o) => o._id).join(",")],
    queryFn: async () => {
      const results = await Promise.all(
        activeOrders.map((o) =>
          apiClient.get(`/laundry/orders/${o._id}/garments`, { params: { limit: 100 } }),
        ),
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

  const orderGroupsAll = useMemo(() => {
    const groups = new Map<
      string,
      { order: LaundryOrder | undefined; orderNumber: string; garments: LaundryGarment[] }
    >();
    for (const g of poolGarments) {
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
    return Array.from(groups.entries()).map(([orderId, data]) => {
      const pending = data.garments.filter(
        (g) => !["PROCESSING_COMPLETE", "PACKED", "HANDED_OVER", "RETIRED"].includes(g.processingStatus),
      );
      return {
        orderId,
        ...data,
        pendingGarments: pending,
        isReadyForPacking: pending.length === 0 && data.garments.length > 0,
      };
    });
  }, [poolGarments, orderMap]);

  const orderCounts = useMemo(() => {
    let pending = 0;
    let done = 0;
    for (const grp of orderGroupsAll) {
      if (grp.isReadyForPacking) done += 1;
      else pending += 1;
    }
    return { pending, done, all: orderGroupsAll.length };
  }, [orderGroupsAll]);

  const visibleOrders = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orderGroupsAll.filter((grp) => {
      if (tab === "PENDING" && grp.isReadyForPacking) return false;
      if (tab === "DONE" && !grp.isReadyForPacking) return false;
      if (!q) return true;
      const customerName = grp.order?.customer?.displayName?.toLowerCase() || "";
      return (
        grp.orderNumber.toLowerCase().includes(q) ||
        customerName.includes(q) ||
        grp.garments.some(
          (g) =>
            g.garmentNumber.toLowerCase().includes(q) ||
            g.barcodeToken.toLowerCase().includes(q),
        )
      );
    });
  }, [orderGroupsAll, tab, search]);

  const opMutation = useMutation({
    mutationFn: ({
      action,
      garmentIds,
      stageOverride,
      reasonOverride,
    }: {
      action: "START" | "COMPLETE" | "MARK_PROCESSING_COMPLETE" | "REWORK";
      garmentIds?: string[];
      stageOverride?: string;
      reasonOverride?: string;
    }) => {
      const ids = garmentIds || selectedGarmentIds;
      const garments = poolGarments.filter((g) => ids.includes(g._id));
      const targetStage = stageOverride || bulkStage;
      return executeGarmentOperations({
        commandId: crypto.randomUUID(),
        targets: garments.map((g) => ({ garmentId: g._id, expectedRevision: g.revision })),
        action,
        stage: action === "MARK_PROCESSING_COMPLETE" ? undefined : targetStage,
        stationId: stationId || undefined,
        reason: action === "REWORK" ? reasonOverride || reworkReason || "Quality re-wash" : undefined,
      });
    },
    onSuccess: (res, vars) => {
      const applied = res.outcomes?.filter((o: any) => o.outcome === "APPLIED").length || 0;
      const stageName = STAGE_LABELS[vars.stageOverride || bulkStage] || vars.stageOverride || bulkStage;
      const msg =
        vars.action === "MARK_PROCESSING_COMPLETE"
          ? `${applied} clothes marked Ready for Packing.`
          : vars.action === "START"
            ? `${applied} clothes moved to ${stageName}.`
            : vars.action === "COMPLETE"
              ? `${applied} clothes finished ${stageName}.`
              : `${applied} clothes sent back for Re-wash.`;
      setStatusMessage({ text: msg });
      if (!vars.garmentIds) setSelectedGarmentIds([]);
      setReworkOrderId(null);
      setOpenMenuOrderId(null);
      invalidate();
    },
    onError: (err: any) => {
      setStatusMessage({
        text: err?.response?.data?.message || err?.message || "Could not update order",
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
        stage: bulkStage,
        stationId: stationId || undefined,
        targets: garments.map((g) => ({ garmentId: g._id, expectedRevision: g.revision })),
      });
    },
    onSuccess: (res) => {
      setStatusMessage({
        text: `Created batch ${res.batch?.batchNumber} with ${res.addedCount} clothes.`,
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

  const updateStationMutation = useMutation({
    mutationFn: (vars: { id: string; name?: string; isActive?: boolean }) =>
      updateLaundryStation(vars.id, { name: vars.name, isActive: vars.isActive }),
    onSuccess: () => {
      setStatusMessage({ text: "Machine updated." });
      invalidate();
    },
  });

  const transferMutation = useMutation({
    mutationFn: (sourceBatchId: string) =>
      transferBatchGarments(sourceBatchId, {
        commandId: crypto.randomUUID(),
        garmentIds: selectedGarmentIds,
        targetStage: bulkStage,
        reason: "Batch transfer",
      }),
    onSuccess: (res) => {
      setStatusMessage({ text: `Transferred ${res.transferredCount} clothes.` });
      setSelectedGarmentIds([]);
      invalidate();
    },
  });

  return (
    <div className="p-6 max-w-5xl mx-auto space-y-5">
      <LaundryStageNav />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Washing &amp; Ironing</h1>
          <p className="text-sm text-muted-foreground">
            Tap the green button or any step to update clothes.
          </p>
        </div>
        {orderCounts.done > 0 && (
          <Link
            href="/laundry/packing"
            className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium hover:bg-muted"
          >
            Go to Packing &amp; Billing ({orderCounts.done} ready)
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        )}
      </div>

      {statusMessage && (
        <div
          className={`flex items-center justify-between rounded-xl border px-4 py-2.5 text-sm ${
            statusMessage.isError
              ? "bg-rose-50 border-rose-200 text-rose-800"
              : "bg-emerald-50 border-emerald-200 text-emerald-800"
          }`}
        >
          <span>{statusMessage.text}</span>
          <button onClick={() => setStatusMessage(null)}>
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Simple Tabs + Search */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-xl border bg-muted/40 p-1 text-sm font-medium">
          <button
            type="button"
            onClick={() => setTab("ALL")}
            className={`rounded-lg px-3.5 py-1.5 transition-colors ${
              tab === "ALL" ? "bg-background shadow-sm text-foreground" : "text-muted-foreground"
            }`}
          >
            All Orders ({orderCounts.all})
          </button>
          <button
            type="button"
            onClick={() => setTab("PENDING")}
            className={`rounded-lg px-3.5 py-1.5 transition-colors ${
              tab === "PENDING" ? "bg-background shadow-sm text-foreground" : "text-muted-foreground"
            }`}
          >
            Needs Washing ({orderCounts.pending})
          </button>
          <button
            type="button"
            onClick={() => setTab("DONE")}
            className={`rounded-lg px-3.5 py-1.5 transition-colors ${
              tab === "DONE" ? "bg-background shadow-sm text-foreground" : "text-muted-foreground"
            }`}
          >
            Ready to Pack ({orderCounts.done})
          </button>
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name or order #..."
            className="w-full rounded-xl border bg-background pl-9 pr-3 py-2 text-sm"
          />
        </div>
      </div>

      {/* Bulk Toolbar — ONLY shown when user picks individual clothes */}
      {selectedGarmentIds.length > 0 && (
        <div className="sticky top-2 z-10 rounded-xl border bg-card p-3 shadow-md flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-medium">
            <span>{selectedGarmentIds.length} clothes selected</span>
            <button
              type="button"
              onClick={() => setSelectedGarmentIds([])}
              className="text-muted-foreground underline hover:text-foreground"
            >
              Clear
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => opMutation.mutate({ action: "MARK_PROCESSING_COMPLETE" })}
              disabled={opMutation.isPending}
              className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-700"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              Mark Ready for Packing
            </button>
            <select
              value={bulkStage}
              onChange={(e) => setBulkStage(e.target.value)}
              className="rounded-lg border px-2.5 py-1.5 text-xs bg-background"
            >
              <option value="WASHING">Washing</option>
              <option value="DRYING">Drying</option>
              <option value="IRONING">Ironing</option>
              <option value="DRY_CLEANING">Dry Cleaning</option>
            </select>
            <button
              type="button"
              onClick={() => opMutation.mutate({ action: "START" })}
              disabled={opMutation.isPending}
              className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs hover:bg-muted"
            >
              <Play className="h-3.5 w-3.5" />
              Move Selected
            </button>
          </div>
        </div>
      )}

      {/* Order Cards */}
      {isLoading ? (
        <div className="rounded-xl border bg-card p-10 text-center text-sm text-muted-foreground">
          Loading orders...
        </div>
      ) : visibleOrders.length === 0 ? (
        <div className="rounded-xl border bg-card p-10 text-center space-y-2">
          <Sparkles className="h-8 w-8 text-muted-foreground mx-auto" />
          <div className="text-sm font-medium">
            {tab === "PENDING" ? "All caught up! Nothing waiting to wash." : "No matching orders."}
          </div>
          <p className="text-xs text-muted-foreground">
            Orders appear here after Check-In &amp; Tags.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {visibleOrders.map(({ orderId, order, orderNumber, garments, pendingGarments, isReadyForPacking }) => {
            const badge = getOrderStageBadge(garments, pendingGarments);
            const nextStep = getNextStepForOrder(pendingGarments);
            const showTags = Boolean(pickTagsOrderIds[orderId]);
            const showHistory = Boolean(historyOrderIds[orderId]);
            const totalKg = (order?.serviceGroups || []).reduce(
              (sum, sg) => sum + (sg.receivedQuantity ?? sg.collectedQuantity ?? 0),
              0,
            );
            const serviceSummary = (order?.serviceGroups || [])
              .map((sg) => getServiceLabel(sg.code, settings))
              .join(", ");

            return (
              <div key={orderId} className="rounded-xl border bg-card shadow-sm">
                <div className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
                  {/* Left: Customer, Order Info, and 4-Step Progress */}
                  <div className="space-y-2 flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-semibold text-base text-foreground">
                        {order?.customer?.displayName || orderNumber}
                      </span>
                      <span className="text-xs text-muted-foreground font-mono">{orderNumber}</span>
                      <span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${badge.className}`}>
                        {badge.label}
                      </span>
                      {order?.priority === "URGENT" && (
                        <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-semibold text-rose-700">
                          URGENT
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-2 flex-wrap text-xs text-muted-foreground">
                      {serviceSummary && <span className="font-medium text-foreground">{serviceSummary}</span>}
                      {totalKg > 0 && <span>· {totalKg} Kg</span>}
                      <span>· {garments.length} clothes</span>
                      {order?.promisedReturnAt && (
                        <span>· Ready by {formatHumanDate(order.promisedReturnAt)}</span>
                      )}
                    </div>

                    {/* Visual 4-Step Progress Strip (clickable to jump to any step) */}
                    <div className="flex items-center gap-1.5 pt-0.5 flex-wrap">
                      {WORK_STEPS.map((s, idx) => {
                        const isDone = badge.stepIndex > idx || (isReadyForPacking && idx === 3);
                        const isCurrent = !isReadyForPacking && badge.stepIndex === idx;
                        const canClick = !isReadyForPacking && !opMutation.isPending;
                        const targetStage =
                          s.key === "WASHING" &&
                          pendingGarments.length > 0 &&
                          pendingGarments.every((g) => g.serviceCode === "DC")
                            ? "DRY_CLEANING"
                            : s.key === "WASHING" &&
                                pendingGarments.length > 0 &&
                                pendingGarments.every((g) => g.serviceCode === "SI" || g.serviceCode === "RI")
                              ? "IRONING"
                              : s.key;
                        return (
                          <button
                            key={s.key}
                            type="button"
                            disabled={!canClick}
                            onClick={() => {
                              if (!canClick) return;
                              opMutation.mutate(
                                s.key === "DONE"
                                  ? {
                                      action: "MARK_PROCESSING_COMPLETE",
                                      garmentIds: pendingGarments.map((g) => g._id),
                                    }
                                  : {
                                      action: "START",
                                      garmentIds: pendingGarments.map((g) => g._id),
                                      stageOverride: targetStage,
                                    },
                              );
                            }}
                            className={`rounded-md px-2.5 py-1 text-xs border transition-colors ${
                              isDone
                                ? "bg-emerald-50 border-emerald-200 text-emerald-700 font-medium"
                                : isCurrent
                                  ? "bg-amber-50 border-amber-300 text-amber-800 font-semibold"
                                  : "bg-muted/30 border-border text-muted-foreground"
                            } ${canClick ? "hover:border-emerald-400 hover:bg-emerald-50/60 cursor-pointer" : "cursor-default"}`}
                          >
                            {isDone ? "✓ " : ""}
                            {s.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Right: ONE Clear Next Action + History + More */}
                  <div className="flex items-center gap-2 flex-wrap shrink-0">
                    {!isReadyForPacking ? (
                      <button
                        type="button"
                        disabled={opMutation.isPending}
                        onClick={() =>
                          opMutation.mutate({
                            action: nextStep.action,
                            garmentIds: pendingGarments.map((g) => g._id),
                            stageOverride: nextStep.stage,
                          })
                        }
                        className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                      >
                        {nextStep.action === "MARK_PROCESSING_COMPLETE" ? (
                          <CheckCircle2 className="h-4 w-4" />
                        ) : (
                          <Play className="h-4 w-4" />
                        )}
                        {nextStep.label}
                      </button>
                    ) : (
                      <Link
                        href="/laundry/packing"
                        className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700"
                      >
                        <CheckCircle2 className="h-4 w-4" />
                        Pack &amp; Bill →
                      </Link>
                    )}

                    <button
                      type="button"
                      onClick={() =>
                        setHistoryOrderIds((prev) => ({ ...prev, [orderId]: !showHistory }))
                      }
                      className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-2 text-xs hover:bg-muted ${
                        showHistory ? "bg-muted font-medium" : ""
                      }`}
                    >
                      <Clock className="h-3.5 w-3.5" />
                      History
                    </button>

                    <div className="relative">
                      <button
                        type="button"
                        onClick={() =>
                          setOpenMenuOrderId((prev) => (prev === orderId ? null : orderId))
                        }
                        className="inline-flex items-center justify-center rounded-lg border p-2 text-xs hover:bg-muted"
                        title="More actions"
                      >
                        <MoreHorizontal className="h-4 w-4" />
                      </button>
                      {openMenuOrderId === orderId && (
                        <div className="absolute right-0 mt-1 w-48 rounded-xl border bg-card p-1 shadow-lg z-20 text-xs">
                          {!isReadyForPacking && (
                            <button
                              type="button"
                              onClick={() =>
                                opMutation.mutate({
                                  action: "MARK_PROCESSING_COMPLETE",
                                  garmentIds: pendingGarments.map((g) => g._id),
                                })
                              }
                              className="w-full text-left rounded-lg px-3 py-2 hover:bg-muted font-medium text-emerald-700"
                            >
                              Skip to Ready for Packing
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              setPickTagsOrderIds((prev) => ({ ...prev, [orderId]: !showTags }));
                              setOpenMenuOrderId(null);
                            }}
                            className="w-full text-left rounded-lg px-3 py-2 hover:bg-muted"
                          >
                            {showTags ? "Hide Individual Clothes" : `Pick Individual Clothes (${garments.length})`}
                          </button>
                          {!isReadyForPacking && (
                            <button
                              type="button"
                              onClick={() => {
                                setReworkOrderId(orderId);
                                setOpenMenuOrderId(null);
                              }}
                              className="w-full text-left rounded-lg px-3 py-2 hover:bg-muted text-rose-700"
                            >
                              Send Back for Re-wash
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* Inline Re-wash Prompt */}
                {reworkOrderId === orderId && (
                  <div className="border-t bg-rose-50/50 px-4 py-3 flex flex-wrap items-center gap-2 text-xs">
                    <RotateCcw className="h-3.5 w-3.5 text-rose-600" />
                    <input
                      value={reworkReason}
                      onChange={(e) => setReworkReason(e.target.value)}
                      placeholder="Reason for re-wash (e.g. tough stain)"
                      className="flex-1 min-w-[200px] rounded-lg border bg-background px-2.5 py-1.5 text-xs"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        opMutation.mutate({
                          action: "REWORK",
                          garmentIds: pendingGarments.map((g) => g._id),
                          stageOverride: "REWORK",
                          reasonOverride: reworkReason,
                        })
                      }
                      className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-rose-700"
                    >
                      Confirm Re-wash
                    </button>
                    <button
                      type="button"
                      onClick={() => setReworkOrderId(null)}
                      className="px-2 py-1 text-muted-foreground hover:text-foreground"
                    >
                      Cancel
                    </button>
                  </div>
                )}

                {/* Expandable Work History Timeline */}
                {showHistory && order && (
                  <div className="border-t bg-muted/15 px-4 py-3">
                    <LaundryWorkTimeline order={order} workspaceId={workspaceId} />
                  </div>
                )}

                {/* Optional Individual Clothes Picker */}
                {showTags && (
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
                                  checked ? prev.filter((id) => id !== g._id) : [...prev, g._id],
                                )
                              }
                            />
                            <div>
                              <div className="font-medium">
                                {getServiceLabel(g.serviceCode, settings)} #{g.sequenceNumber}/{g.categoryTotal}
                              </div>
                              <div className="text-[11px] text-muted-foreground font-mono">
                                {g.barcodeToken}
                              </div>
                            </div>
                          </div>
                          <span className="text-[11px] text-muted-foreground">
                            {["PROCESSING_COMPLETE", "PACKED", "HANDED_OVER"].includes(g.processingStatus)
                              ? g.processingStatus === "PACKED"
                                ? "Packed"
                                : "Ready"
                              : g.activeStage
                                ? STAGE_LABELS[g.activeStage] || g.activeStage
                                : "Not Started"}
                          </span>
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

      {/* Advanced Machine & Batch Setup (Hidden/Collapsed for Non-Techies) */}
      <div className="pt-2">
        <button
          type="button"
          onClick={() => setShowAdvanced((v) => !v)}
          className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground"
        >
          <ChevronDown className={`h-3.5 w-3.5 transition-transform ${showAdvanced ? "rotate-180" : ""}`} />
          <Layers className="h-3.5 w-3.5" />
          Advanced: Machines &amp; Daily Batches ({(batchesData?.items || []).length} batches · {(stations || []).length} machines)
        </button>

        {showAdvanced && (
          <div className="mt-2 rounded-xl border bg-card p-4 grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div className="space-y-2">
              <div className="font-medium">Daily Processing Batches</div>
              <div className="flex gap-2">
                <select
                  value={transferBatchId}
                  onChange={(e) => setTransferBatchId(e.target.value)}
                  className="flex-1 rounded-lg border px-2 py-1.5 bg-background"
                >
                  <option value="">Select batch to transfer...</option>
                  {(batchesData?.items || []).map((b: any) => (
                    <option key={b._id} value={b._id}>
                      {b.batchNumber} ({b.stage})
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  disabled={!transferBatchId || selectedGarmentIds.length === 0}
                  onClick={() => transferBatchId && transferMutation.mutate(transferBatchId)}
                  className="rounded-lg border px-2.5 py-1.5 disabled:opacity-50"
                >
                  Transfer
                </button>
                <button
                  type="button"
                  disabled={selectedGarmentIds.length === 0}
                  onClick={() => batchMutation.mutate()}
                  className="rounded-lg border px-2.5 py-1.5 disabled:opacity-50"
                >
                  New Batch
                </button>
              </div>
            </div>

            <div className="space-y-2">
              <div className="font-medium">Machines / Stations</div>
              <div className="flex gap-2">
                <select
                  value={stationId}
                  onChange={(e) => setStationId(e.target.value)}
                  className="rounded-lg border px-2 py-1.5 bg-background"
                >
                  <option value="">Any machine</option>
                  {(stations || []).map((s: any) => (
                    <option key={s._id} value={s._id}>
                      {s.name} ({s.type})
                    </option>
                  ))}
                </select>
                <input
                  value={newStationName}
                  onChange={(e) => setNewStationName(e.target.value)}
                  placeholder="Add machine (e.g. Washer 1)"
                  className="flex-1 rounded-lg border px-2 py-1.5 bg-background"
                />
                <select
                  value={newStationType}
                  onChange={(e) => setNewStationType(e.target.value)}
                  className="rounded-lg border px-2 py-1.5 bg-background"
                >
                  <option value="WASHER">Washer</option>
                  <option value="DRYER">Dryer</option>
                  <option value="IRON_PRESS">Iron</option>
                </select>
                <button
                  type="button"
                  disabled={!newStationName.trim()}
                  onClick={() => stationMutation.mutate()}
                  className="rounded-lg border px-2.5 py-1.5 disabled:opacity-50"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </div>
              {(stations || []).length > 0 && (
                <div className="flex flex-wrap gap-2 pt-1">
                  {(stations || []).map((s: any) => (
                    <div key={s._id} className="inline-flex items-center gap-1.5 rounded-lg border bg-background px-2.5 py-1 text-xs">
                      <span className={s.isActive === false ? "line-through text-muted-foreground" : "font-medium"}>
                        {s.name}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          const next = window.prompt("Rename machine", s.name);
                          if (next && next.trim() && next.trim() !== s.name) {
                            updateStationMutation.mutate({ id: s._id, name: next.trim() });
                          }
                        }}
                        className="text-[11px] text-primary hover:underline"
                      >
                        Rename
                      </button>
                      <button
                        type="button"
                        onClick={() => updateStationMutation.mutate({ id: s._id, isActive: s.isActive === false })}
                        className="text-[11px] text-muted-foreground hover:underline"
                      >
                        {s.isActive === false ? "Enable" : "Disable"}
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
