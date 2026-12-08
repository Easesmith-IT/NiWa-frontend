"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Layers, CheckCircle2, RotateCcw, Plus, ArrowRightLeft } from "lucide-react";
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
} from "../../../../features/laundry/laundry-api";
import { useWorkspace } from "../../../../lib/workspace/workspace-context";
import { apiClient } from "../../../../lib/api/api-client";

export default function LaundryProcessingPage() {
  const { activeWorkspaceId: workspaceId } = useWorkspace();
  const qc = useQueryClient();

  const [selectedGarmentIds, setSelectedGarmentIds] = useState<string[]>([]);
  const [stage, setStage] = useState("WASHING");
  const [stationId, setStationId] = useState("");
  const [reworkReason, setReworkReason] = useState("Stain / quality rework");
  const [newStationName, setNewStationName] = useState("");
  const [newStationType, setNewStationType] = useState("WASHER");
  const [transferBatchId, setTransferBatchId] = useState("");
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const { data: ordersData } = useLaundryOrders({ limit: 30 });
  const { data: batchesData } = useLaundryBatches();
  const { data: stations } = useLaundryStations();

  // Load garments across all active orders for multi-order daily batching
  const activeOrders = (ordersData?.items || []).filter((o) =>
    ["RECEIVED", "PROCESSING"].includes(o.lifecycle)
  );
  const { data: poolGarments = [] } = useQuery({
    queryKey: ["laundry", workspaceId, "processing-pool", activeOrders.map((o) => o._id).join(",")],
    queryFn: async () => {
      const results = await Promise.all(
        activeOrders.map((o) => apiClient.get(`/laundry/orders/${o._id}/garments`, { params: { limit: 100 } }))
      );
      return results.flatMap((r) => (r.data?.data?.items || []) as LaundryGarment[]);
    },
    enabled: Boolean(workspaceId && activeOrders.length > 0),
  });

  const invalidate = () => qc.invalidateQueries({ queryKey: ["laundry", workspaceId] });

  const opMutation = useMutation({
    mutationFn: (action: "START" | "COMPLETE" | "MARK_PROCESSING_COMPLETE" | "REWORK") => {
      const garments = poolGarments.filter((g) => selectedGarmentIds.includes(g._id));
      return executeGarmentOperations({
        commandId: crypto.randomUUID(),
        targets: garments.map((g) => ({ garmentId: g._id, expectedRevision: g.revision })),
        action,
        stage: action === "MARK_PROCESSING_COMPLETE" ? undefined : stage,
        stationId: stationId || undefined,
        reason: action === "REWORK" ? reworkReason || "Quality rework" : undefined,
      });
    },
    onSuccess: (res) => {
      const applied = res.outcomes?.filter((o: any) => o.outcome === "APPLIED").length || 0;
      setStatusMessage(`Command ${res.status}: ${applied}/${res.outcomes?.length || 0} garments updated.`);
      setSelectedGarmentIds([]);
      invalidate();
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
      setStatusMessage(`Created batch ${res.batch?.batchNumber} with ${res.addedCount} garment(s).`);
      setSelectedGarmentIds([]);
      invalidate();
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
      setStatusMessage(`Transferred ${res.transferredCount} garment(s).`);
      setSelectedGarmentIds([]);
      invalidate();
    },
  });

  return (
    <div className="p-6 space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Processing & Multi-Order Daily Batches</h1>
        <p className="text-sm text-muted-foreground">
          Select garments across received orders, manage optional stages, create batches, and configure stations.
        </p>
      </div>

      {statusMessage && (
        <div className="rounded-lg border bg-muted/50 p-3 text-sm">{statusMessage}</div>
      )}

      <div className="rounded-lg border bg-card p-4 space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={stage}
            onChange={(e) => setStage(e.target.value)}
            className="rounded border px-3 py-1.5 text-sm bg-background"
          >
            <option value="WASHING">Washing</option>
            <option value="DRYING">Drying</option>
            <option value="IRONING">Ironing</option>
            <option value="DRY_CLEANING">Dry Cleaning</option>
            <option value="REWORK">Rework</option>
          </select>
          <select
            value={stationId}
            onChange={(e) => setStationId(e.target.value)}
            className="rounded border px-3 py-1.5 text-sm bg-background"
          >
            <option value="">No station selected</option>
            {(stations || []).map((s: any) => (
              <option key={s._id} value={s._id}>
                {s.name} ({s.type})
              </option>
            ))}
          </select>
          <button
            onClick={() => opMutation.mutate("START")}
            disabled={selectedGarmentIds.length === 0 || opMutation.isPending}
            className="rounded border px-3 py-1.5 text-xs font-medium hover:bg-muted disabled:opacity-50"
          >
            Start Stage
          </button>
          <button
            onClick={() => opMutation.mutate("COMPLETE")}
            disabled={selectedGarmentIds.length === 0 || opMutation.isPending}
            className="rounded border px-3 py-1.5 text-xs font-medium hover:bg-muted disabled:opacity-50"
          >
            Complete Stage
          </button>
          <button
            onClick={() => opMutation.mutate("MARK_PROCESSING_COMPLETE")}
            disabled={selectedGarmentIds.length === 0 || opMutation.isPending}
            className="inline-flex items-center gap-1 rounded bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white disabled:opacity-50"
          >
            <CheckCircle2 className="h-3.5 w-3.5" /> Mark Processing Complete
          </button>
          <button
            onClick={() => batchMutation.mutate()}
            disabled={selectedGarmentIds.length === 0 || batchMutation.isPending}
            className="inline-flex items-center gap-1 rounded bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground disabled:opacity-50"
          >
            <Layers className="h-3.5 w-3.5" /> Create Batch
          </button>
          <input
            value={reworkReason}
            onChange={(e) => setReworkReason(e.target.value)}
            placeholder="Rework reason"
            className="rounded border px-2 py-1 text-xs"
          />
          <button
            onClick={() => opMutation.mutate("REWORK")}
            disabled={selectedGarmentIds.length === 0 || opMutation.isPending}
            className="inline-flex items-center gap-1 rounded border border-amber-300 px-3 py-1.5 text-xs font-medium text-amber-700 disabled:opacity-50"
          >
            <RotateCcw className="h-3.5 w-3.5" /> Rework
          </button>
        </div>

        <div className="flex justify-between text-xs text-muted-foreground">
          <span>
            {poolGarments.length} garment(s) across {activeOrders.length} active order(s)
          </span>
          <button
            onClick={() =>
              setSelectedGarmentIds(
                selectedGarmentIds.length === poolGarments.length
                  ? []
                  : poolGarments.map((g) => g._id)
              )
            }
            className="underline"
          >
            {selectedGarmentIds.length === poolGarments.length ? "Clear all" : "Select all"}
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
          {poolGarments.map((g) => {
            const checked = selectedGarmentIds.includes(g._id);
            return (
              <label
                key={g._id}
                className={`flex items-center justify-between rounded border p-2.5 text-xs cursor-pointer ${
                  checked ? "border-primary bg-muted/50" : ""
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
                    <div className="font-semibold">
                      {g.orderNumber} · {g.serviceCode} {g.sequenceNumber}/{g.categoryTotal}
                    </div>
                    <div className="text-muted-foreground font-mono">{g.barcodeToken}</div>
                  </div>
                </div>
                <div className="text-right">
                  <div className="font-medium">{g.processingStatus}</div>
                  <div className="text-muted-foreground">{g.activeStage || "—"}</div>
                </div>
              </label>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="rounded-lg border bg-card p-4 space-y-3">
          <div className="text-sm font-semibold">Recent Processing Batches</div>
          <div className="flex gap-2">
            <select
              value={transferBatchId}
              onChange={(e) => setTransferBatchId(e.target.value)}
              className="flex-1 rounded border px-2 py-1 text-xs bg-background"
            >
              <option value="">Select batch to transfer selected garments out...</option>
              {(batchesData?.items || []).map((b: any) => (
                <option key={b._id} value={b._id}>{b.batchNumber}</option>
              ))}
            </select>
            <button
              onClick={() => transferBatchId && transferMutation.mutate(transferBatchId)}
              disabled={!transferBatchId || selectedGarmentIds.length === 0}
              className="inline-flex items-center gap-1 rounded border px-2.5 py-1 text-xs font-medium disabled:opacity-50"
            >
              <ArrowRightLeft className="h-3.5 w-3.5" /> Transfer
            </button>
          </div>
          {(batchesData?.items || []).map((b: any) => (
            <div key={b._id} className="rounded border p-2.5 text-xs flex justify-between">
              <span className="font-medium">
                {b.batchNumber} · {b.stage || "General"}
              </span>
              <span className="text-muted-foreground">
                {b.garmentCount} garments · {b.status}
              </span>
            </div>
          ))}
        </div>

        <div className="rounded-lg border bg-card p-4 space-y-3">
          <div className="text-sm font-semibold">Machines / Stations</div>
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
              onClick={() => stationMutation.mutate()}
              disabled={!newStationName.trim()}
              className="inline-flex items-center gap-1 rounded bg-primary px-3 py-1 text-xs font-medium text-primary-foreground disabled:opacity-50"
            >
              <Plus className="h-3.5 w-3.5" /> Add
            </button>
          </div>
          {(stations || []).map((s: any) => (
            <div key={s._id} className="rounded border p-2 text-xs flex justify-between">
              <span className="font-medium">{s.name}</span>
              <span className="text-muted-foreground">{s.type}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
