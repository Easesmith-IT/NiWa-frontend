"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Plus,
  Search,
  Zap,
  Clock,
  CheckCircle2,
  Loader2,
  FileText,
  Ban,
  History,
} from "lucide-react";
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
  cancelLaundryOrder,
  getLaundryOrderHistory,
} from "../../../../features/laundry/laundry-api";
import { CreateLaundryOrderModal } from "../../../../features/laundry/CreateLaundryOrderModal";
import { useWorkspace } from "../../../../lib/workspace/workspace-context";

export default function LaundryOrdersPage() {
  const { activeWorkspaceId: workspaceId } = useWorkspace();
  const searchParams = useSearchParams();
  const qc = useQueryClient();

  const [search, setSearch] = useState("");
  const [lifecycle, setLifecycle] = useState("");
  const [priority, setPriority] = useState("");
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(false);

  useEffect(() => {
    if (searchParams.get("action") === "create") {
      setShowCreate(true);
    }
  }, [searchParams]);

  // Detail action states (per-group collection inputs keyed by groupId)
  const [collectGroupInputs, setCollectGroupInputs] = useState<
    Record<string, { weight: string; note: string; dcVariantId: string; dcPieces: string }>
  >({});
  const [collectPromise, setCollectPromise] = useState("");
  const [newPromise, setNewPromise] = useState("");
  const [promiseReason, setPromiseReason] = useState("");
  const [cancelReason, setCancelReason] = useState("");
  const [selectedAddOnCode, setSelectedAddOnCode] = useState("");
  const [selectedAddOnQty, setSelectedAddOnQty] = useState("1");

  const { data: settings } = useLaundrySettings();
  const { data: dashboard } = useLaundryDashboard();
  const { data: ordersData, isLoading } = useLaundryOrders({
    search: search || undefined,
    lifecycle: lifecycle || undefined,
    priority: priority || undefined,
  });
  const { data: detail } = useLaundryOrder(selectedOrderId);
  const { data: historyData } = useQuery({
    queryKey: ["laundry", workspaceId, "history", selectedOrderId],
    queryFn: () => getLaundryOrderHistory(selectedOrderId!),
    enabled: Boolean(workspaceId && selectedOrderId),
  });

  const invalidate = () => qc.invalidateQueries({ queryKey: ["laundry", workspaceId] });

  const collectMutation = useMutation({
    mutationFn: () => {
      if (!detail?.order) throw new Error("No order selected");
      const groups = detail.order.serviceGroups.map((g) => {
        const entry = collectGroupInputs[g.groupId] || {
          weight: "3",
          note: "",
          dcVariantId: g.dcItems?.[0]?.productVariantId || settings?.dcItemRates?.[0]?.productVariantId || "",
          dcPieces: String(g.dcItems?.[0]?.pieces || 1),
        };
        if (g.code === "DC") {
          return {
            groupId: g.groupId,
            code: "DC",
            dcItems: g.dcItems?.length
              ? g.dcItems
              : [{ productVariantId: entry.dcVariantId, pieces: Number(entry.dcPieces || 1) }],
          };
        }
        return {
          groupId: g.groupId,
          code: g.code,
          collectedQuantity: Number(entry.weight || 3),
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
    onSuccess: invalidate,
  });

  const confirmPriceMutation = useMutation({
    mutationFn: () => {
      if (!detail?.order) throw new Error("No order selected");
      return confirmLaundryPrice(detail.order._id, {
        commandId: crypto.randomUUID(),
        expectedRevision: detail.order.revision,
        addOns: selectedAddOnCode
          ? [{ code: selectedAddOnCode, quantity: Number(selectedAddOnQty || 1) }]
          : undefined,
      });
    },
    onSuccess: invalidate,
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
      invalidate();
    },
  });

  const priorityMutation = useMutation({
    mutationFn: (nextPriority: "NORMAL" | "URGENT") =>
      updateLaundryPriority(detail!.order._id, {
        expectedRevision: detail!.order.revision,
        priority: nextPriority,
      }),
    onSuccess: invalidate,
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
      invalidate();
    },
  });

  const counts = dashboard?.counts;

  return (
    <div className="p-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">Laundry Orders</h1>
          <p className="text-sm text-muted-foreground">
            Manage multi-service intake (Kg + DC pieces), condition photos, collection, pricing, and history.
          </p>
        </div>
        <button
          onClick={() => setShowCreate(true)}
          className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90"
        >
          <Plus className="h-4 w-4" />
          New laundry order
        </button>
      </div>

      {counts && (
        <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
          <div className="rounded-lg border p-3 bg-card">
            <div className="text-xs text-muted-foreground">Requested</div>
            <div className="text-xl font-semibold">{counts.requested}</div>
          </div>
          <div className="rounded-lg border p-3 bg-card">
            <div className="text-xs text-muted-foreground">Received / Processing</div>
            <div className="text-xl font-semibold">{counts.received + counts.processing}</div>
          </div>
          <div className="rounded-lg border p-3 bg-card">
            <div className="text-xs text-muted-foreground">Ready</div>
            <div className="text-xl font-semibold">{counts.ready}</div>
          </div>
          <div className="rounded-lg border p-3 bg-card">
            <div className="text-xs text-muted-foreground">Urgent Open</div>
            <div className="text-xl font-semibold text-amber-600">{counts.urgentOpen}</div>
          </div>
          <div className="rounded-lg border p-3 bg-card">
            <div className="text-xs text-muted-foreground">Overdue</div>
            <div className="text-xl font-semibold text-red-600">{counts.overdue}</div>
          </div>
        </div>
      )}

      <div className="flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search order #, customer, phone..."
            className="w-full rounded-lg border pl-9 pr-3 py-2 text-sm bg-background"
          />
        </div>
        <select
          value={lifecycle}
          onChange={(e) => setLifecycle(e.target.value)}
          className="rounded-lg border px-3 py-2 text-sm bg-background"
        >
          <option value="">All statuses</option>
          <option value="REQUESTED">Requested</option>
          <option value="COLLECTED">Collected</option>
          <option value="RECEIVED">Received</option>
          <option value="PROCESSING">Processing</option>
          <option value="READY">Ready</option>
          <option value="PARTIALLY_HANDED_OVER">Partially Handed Over</option>
          <option value="COMPLETED">Completed</option>
          <option value="CANCELLED">Cancelled</option>
        </select>
        <select
          value={priority}
          onChange={(e) => setPriority(e.target.value)}
          className="rounded-lg border px-3 py-2 text-sm bg-background"
        >
          <option value="">All priorities</option>
          <option value="URGENT">Urgent only</option>
          <option value="NORMAL">Normal</option>
        </select>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 rounded-lg border bg-card overflow-hidden">
          {isLoading ? (
            <div className="p-8 flex items-center justify-center text-muted-foreground">
              <Loader2 className="h-5 w-5 animate-spin mr-2" /> Loading orders...
            </div>
          ) : (
            <table className="w-full text-sm">
              <thead className="bg-muted/50 text-left">
                <tr>
                  <th className="p-3 font-medium">Order</th>
                  <th className="p-3 font-medium">Customer</th>
                  <th className="p-3 font-medium">Flow</th>
                  <th className="p-3 font-medium">Status</th>
                  <th className="p-3 font-medium">Promised</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {(ordersData?.items || []).map((o) => (
                  <tr
                    key={o._id}
                    onClick={() => setSelectedOrderId(o._id)}
                    className={`cursor-pointer hover:bg-muted/40 ${
                      selectedOrderId === o._id ? "bg-muted/60" : ""
                    }`}
                  >
                    <td className="p-3 font-medium">
                      <div className="flex items-center gap-1.5">
                        {o.orderNumber}
                        {o.priority === "URGENT" && (
                          <span className="inline-flex items-center rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800">
                            <Zap className="h-3 w-3 mr-0.5" /> URGENT
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="p-3">
                      <div>{o.customer.displayName}</div>
                      <div className="text-xs text-muted-foreground">{o.customer.phone || "—"}</div>
                    </td>
                    <td className="p-3 text-xs text-muted-foreground">
                      {o.arrivalMethod === "HOME_PICKUP" ? "Pickup" : "Counter"} →{" "}
                      {o.returnMethod === "HOME_DELIVERY" ? "Delivery" : "Counter"}
                    </td>
                    <td className="p-3">
                      <span className="rounded-full border px-2 py-0.5 text-xs font-medium">
                        {o.lifecycle}
                      </span>
                    </td>
                    <td className="p-3 text-xs text-muted-foreground">
                      {o.promisedReturnAt ? new Date(o.promisedReturnAt).toLocaleString() : "Pending"}
                    </td>
                  </tr>
                ))}
                {(ordersData?.items || []).length === 0 && (
                  <tr>
                    <td colSpan={5} className="p-8 text-center text-muted-foreground">
                      No laundry orders found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          )}
        </div>

        <div className="rounded-lg border bg-card p-4 space-y-4">
          {!detail ? (
            <div className="text-sm text-muted-foreground py-8 text-center">
              Select an order to inspect details, collect, confirm pricing, or update promise/priority.
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-lg font-semibold">{detail.order.orderNumber}</h2>
                  <p className="text-xs text-muted-foreground">
                    {detail.order.customer.displayName} · rev {detail.order.revision}
                  </p>
                </div>
                <button
                  onClick={() =>
                    priorityMutation.mutate(detail.order.priority === "URGENT" ? "NORMAL" : "URGENT")
                  }
                  className="rounded border px-2 py-1 text-xs font-medium hover:bg-muted"
                >
                  {detail.order.priority === "URGENT" ? "Set Normal" : "Mark Urgent"}
                </button>
              </div>

              <div className="space-y-1 text-xs border-t pt-3">
                <div>Status: {detail.order.lifecycle} · Source: {detail.order.source}</div>
                <div>Pricing: {detail.order.pricingStatus}</div>
                {detail.salesOrder && (
                  <div className="flex items-center gap-1 text-emerald-700 font-medium">
                    <FileText className="h-3.5 w-3.5" />
                    Sales Order {detail.salesOrder.orderId} · ₹{detail.salesOrder.grandTotal}
                  </div>
                )}
              </div>

              <div className="space-y-2 border-t pt-3">
                <div className="text-xs font-medium uppercase text-muted-foreground">Service Groups</div>
                {detail.order.serviceGroups.map((g) => (
                  <div key={g.groupId} className="rounded border p-2 text-xs flex justify-between">
                    <span className="font-medium">{g.code} ({g.billingMode})</span>
                    <span>
                      Coll: {g.collectedQuantity ?? "—"} · Recv: {g.receivedQuantity ?? "—"} · Tags: {g.garmentCount ?? "—"}
                    </span>
                  </div>
                ))}
              </div>

              {detail.order.lifecycle === "REQUESTED" && (
                <div className="border-t pt-3 space-y-2">
                  <div className="text-xs font-semibold flex items-center gap-1">
                    <Clock className="h-3.5 w-3.5" /> Confirm Collection
                  </div>
                  <input
                    type="datetime-local"
                    value={collectPromise}
                    onChange={(e) => setCollectPromise(e.target.value)}
                    className="w-full rounded border px-2 py-1.5 text-xs"
                  />
                  {detail.order.serviceGroups.map((g) => {
                    const entry = collectGroupInputs[g.groupId] || {
                      weight: "3",
                      note: "",
                      dcVariantId: g.dcItems?.[0]?.productVariantId || settings?.dcItemRates?.[0]?.productVariantId || "",
                      dcPieces: String(g.dcItems?.[0]?.pieces || 1),
                    };
                    return (
                      <div key={g.groupId} className="rounded border p-2 space-y-1.5">
                        <div className="text-[11px] font-semibold">{g.code} ({g.billingMode})</div>
                        {g.code === "DC" ? (
                          <div className="grid grid-cols-3 gap-1.5">
                            <select
                              value={entry.dcVariantId}
                              onChange={(e) =>
                                setCollectGroupInputs((prev) => ({
                                  ...prev,
                                  [g.groupId]: { ...entry, dcVariantId: e.target.value },
                                }))
                              }
                              className="col-span-2 rounded border px-2 py-1 text-xs bg-background"
                            >
                              <option value="">DC item...</option>
                              {(settings?.dcItemRates || []).map((r) => (
                                <option key={r.productVariantId} value={r.productVariantId}>
                                  {r.label}
                                </option>
                              ))}
                            </select>
                            <input
                              type="number"
                              min={1}
                              value={entry.dcPieces}
                              onChange={(e) =>
                                setCollectGroupInputs((prev) => ({
                                  ...prev,
                                  [g.groupId]: { ...entry, dcPieces: e.target.value },
                                }))
                              }
                              className="rounded border px-2 py-1 text-xs"
                            />
                          </div>
                        ) : (
                          <div className="grid grid-cols-2 gap-1.5">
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
                              placeholder="Provisional kg"
                              className="rounded border px-2 py-1 text-xs"
                            />
                            <input
                              value={entry.note}
                              onChange={(e) =>
                                setCollectGroupInputs((prev) => ({
                                  ...prev,
                                  [g.groupId]: { ...entry, note: e.target.value },
                                }))
                              }
                              placeholder="Garment count note"
                              className="rounded border px-2 py-1 text-xs"
                            />
                          </div>
                        )}
                      </div>
                    );
                  })}
                  <button
                    onClick={() => collectMutation.mutate()}
                    disabled={collectMutation.isPending || !collectPromise}
                    className="w-full rounded bg-primary py-1.5 text-xs font-medium text-primary-foreground disabled:opacity-50"
                  >
                    {collectMutation.isPending ? "Saving..." : "Confirm Collection"}
                  </button>
                </div>
              )}

              {detail.order.pricingStatus === "PENDING" &&
                ["COLLECTED", "RECEIVED", "PROCESSING", "READY"].includes(detail.order.lifecycle) && (
                  <div className="border-t pt-3 space-y-2">
                    {(settings?.addOnRates?.length || 0) > 0 && (
                      <div className="flex gap-2">
                        <select
                          value={selectedAddOnCode}
                          onChange={(e) => setSelectedAddOnCode(e.target.value)}
                          className="flex-1 rounded border px-2 py-1 text-xs bg-background"
                        >
                          <option value="">No add-on</option>
                          {settings?.addOnRates.map((a) => (
                            <option key={a.code} value={a.code}>
                              {a.label} (₹{a.rate})
                            </option>
                          ))}
                        </select>
                        <input
                          type="number"
                          value={selectedAddOnQty}
                          onChange={(e) => setSelectedAddOnQty(e.target.value)}
                          className="w-16 rounded border px-2 py-1 text-xs"
                        />
                      </div>
                    )}
                    <button
                      onClick={() => confirmPriceMutation.mutate()}
                      disabled={confirmPriceMutation.isPending}
                      className="w-full inline-flex items-center justify-center gap-1.5 rounded bg-emerald-600 py-2 text-xs font-medium text-white hover:bg-emerald-700 disabled:opacity-50"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      {confirmPriceMutation.isPending ? "Confirming..." : "Confirm Price & Create Sales Order"}
                    </button>
                  </div>
                )}

              {!["COMPLETED", "CANCELLED"].includes(detail.order.lifecycle) && (
                <div className="border-t pt-3 space-y-2">
                  <div className="text-xs font-semibold">Change Promised Return</div>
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
                      placeholder="Reason"
                      className="flex-1 rounded border px-2 py-1 text-xs"
                    />
                    <button
                      onClick={() => promiseMutation.mutate()}
                      disabled={!newPromise || !promiseReason.trim()}
                      className="rounded border px-2.5 py-1 text-xs font-medium disabled:opacity-50"
                    >
                      Update
                    </button>
                  </div>

                  <div className="flex gap-2 pt-2">
                    <input
                      value={cancelReason}
                      onChange={(e) => setCancelReason(e.target.value)}
                      placeholder="Cancellation reason"
                      className="flex-1 rounded border px-2 py-1 text-xs"
                    />
                    <button
                      onClick={() => cancelMutation.mutate()}
                      disabled={!cancelReason.trim()}
                      className="inline-flex items-center gap-1 rounded border border-red-300 px-2.5 py-1 text-xs text-red-700 disabled:opacity-50"
                    >
                      <Ban className="h-3 w-3" /> Cancel
                    </button>
                  </div>
                </div>
              )}

              {(historyData?.items?.length || 0) > 0 && (
                <div className="border-t pt-3 space-y-1">
                  <div className="text-xs font-semibold flex items-center gap-1">
                    <History className="h-3.5 w-3.5" /> Operation History
                  </div>
                  {historyData!.items.slice(0, 5).map((h: any, i: number) => (
                    <div key={i} className="text-[11px] text-muted-foreground">
                      {h.action} {h.stage ? `(${h.stage})` : ""} · {new Date(h.recordedAt).toLocaleString()}
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {showCreate && (
        <CreateLaundryOrderModal
          workspaceId={workspaceId}
          settings={settings}
          onClose={() => setShowCreate(false)}
          onCreated={(created) => {
            setShowCreate(false);
            setSelectedOrderId(created._id);
            invalidate();
          }}
        />
      )}
    </div>
  );
}
