"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import JsBarcode from "jsbarcode";
import { useSearchParams } from "next/navigation";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Printer, CheckCircle2, Tag, ChevronDown, ChevronUp, SlidersHorizontal, Search, Calendar, Phone } from "lucide-react";
import {
  useLaundryOrders,
  useLaundryOrder,
  useLaundrySettings,
} from "../../../../features/laundry/laundry.queries";
import {
  receiveLaundryOrder,
  createTagPrintJob,
  adjustOrderGarments,
  lookupGarmentByBarcode,
} from "../../../../features/laundry/laundry-api";
import { LaundryStageNav } from "../../../../features/laundry/LaundryStageNav";
import {
  LIFECYCLE_UI,
  defaultReadyByInput,
  formatHumanDate,
  getServiceLabel,
} from "../../../../features/laundry/laundry-labels";
import { useWorkspace } from "../../../../lib/workspace/workspace-context";

type DateFilterPreset = "TODAY" | "YESTERDAY" | "LAST_7_DAYS" | "ALL" | "CUSTOM";
type StatusFilterValue = "ALL" | "NEEDS_CHECKIN" | "RECEIVED" | "PROCESSING" | "COMPLETED";

function getTodayDateString() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function getDateRangeForFilter(preset: DateFilterPreset, customDate: string) {
  if (preset === "ALL") return { createdFrom: undefined, createdTo: undefined };
  const start = new Date();
  const end = new Date();
  if (preset === "TODAY") {
    start.setHours(0, 0, 0, 0);
    end.setHours(23, 59, 59, 999);
  } else if (preset === "YESTERDAY") {
    start.setDate(start.getDate() - 1);
    start.setHours(0, 0, 0, 0);
    end.setDate(end.getDate() - 1);
    end.setHours(23, 59, 59, 999);
  } else if (preset === "LAST_7_DAYS") {
    start.setDate(start.getDate() - 6);
    start.setHours(0, 0, 0, 0);
    end.setHours(23, 59, 59, 999);
  } else if (preset === "CUSTOM" && customDate) {
    const [y, m, d] = customDate.split("-").map(Number);
    if (y && m && d) {
      start.setFullYear(y, m - 1, d);
      start.setHours(0, 0, 0, 0);
      end.setFullYear(y, m - 1, d);
      end.setHours(23, 59, 59, 999);
    }
  }
  return { createdFrom: start.toISOString(), createdTo: end.toISOString() };
}

export default function LaundryReceivingPage() {
  const { activeWorkspaceId: workspaceId } = useWorkspace();
  const searchParams = useSearchParams();
  const qc = useQueryClient();

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [orderSearch, setOrderSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [dateFilter, setDateFilter] = useState<DateFilterPreset>("TODAY");
  const [customDate, setCustomDate] = useState<string>(() => getTodayDateString());
  const [statusFilter, setStatusFilter] = useState<StatusFilterValue>("ALL");
  const [page, setPage] = useState(1);
  const [tagLookupError, setTagLookupError] = useState<string | null>(null);
  const [groupInputs, setGroupInputs] = useState<
    Record<string, { receivedKg: string; garmentCount: string; dcVariantId: string; dcPieces: string; discrepancyReason: string }>
  >({});
  const [promisedReturnAt, setPromisedReturnAt] = useState(() => defaultReadyByInput(24));
  const printFrame = useRef<HTMLIFrameElement>(null);
  const tagPreview = useRef<HTMLDivElement>(null);
  const [printJob, setPrintJob] = useState<any>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [showIndividualTags, setShowIndividualTags] = useState(false);

  // Post-allocation garment adjustment state
  const [retireIds, setRetireIds] = useState<string[]>([]);
  const [appendCount, setAppendCount] = useState("0");
  const [adjustGroupId, setAdjustGroupId] = useState("");
  const [adjustReason, setAdjustReason] = useState("");

  useEffect(() => {
    const orderId = searchParams.get("orderId");
    if (orderId) setSelectedId(orderId);
  }, [searchParams]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(orderSearch.trim());
    }, 300);
    return () => clearTimeout(timer);
  }, [orderSearch]);

  useEffect(() => {
    setPage(1);
  }, [debouncedSearch, dateFilter, customDate, statusFilter]);

  const { createdFrom, createdTo } = useMemo(
    () => getDateRangeForFilter(dateFilter, customDate),
    [dateFilter, customDate]
  );

  const lifecycleParam =
    statusFilter === "ALL"
      ? undefined
      : statusFilter === "NEEDS_CHECKIN"
        ? "REQUESTED,COLLECTED"
        : statusFilter;

  const { data: settings } = useLaundrySettings();
  const { data: ordersData, isLoading: isLoadingOrders } = useLaundryOrders({
    limit: 25,
    page,
    search: debouncedSearch || undefined,
    lifecycle: lifecycleParam,
    createdFrom,
    createdTo,
  });
  const { data: detail } = useLaundryOrder(selectedId);

  const handleBarcodeFind = async () => {
    const token = orderSearch.trim();
    if (!token) return;
    setTagLookupError(null);
    try {
      const found = await lookupGarmentByBarcode(token);
      if (found?.order?._id) {
        setSelectedId(found.order._id);
        setShowIndividualTags(true);
      }
    } catch {
      setTagLookupError("No tag found for that code.");
    }
  };

  const orders = ordersData?.items || [];
  const totalOrders = ordersData?.total ?? orders.length;
  const totalPages = Math.max(1, Math.ceil(totalOrders / 25));

  useEffect(() => {
    if (orders.length > 0 && (!selectedId || !orders.some((o) => o._id === selectedId))) {
      const needsCheckIn = orders.find(
        (o) =>
          o.lifecycle === "COLLECTED" ||
          (o.lifecycle === "REQUESTED" && o.arrivalMethod === "COUNTER_DROP_OFF")
      );
      setSelectedId((needsCheckIn || orders[0])._id);
    }
  }, [orders, selectedId]);

  const receiveMutation = useMutation({
    mutationFn: () => {
      if (!detail?.order) throw new Error("Select an order first");
      const serviceGroups = detail.order.serviceGroups.map((g) => {
        const defaultCount =
          g.garmentCount ??
          (g.code === "DC" ? g.dcItems?.reduce((sum, item) => sum + (item.pieces || 0), 0) : null);
        const entry = groupInputs[g.groupId] || {
          receivedKg:
            g.collectedQuantity != null
              ? String(g.collectedQuantity)
              : g.receivedQuantity != null
                ? String(g.receivedQuantity)
                : "",
          garmentCount: defaultCount != null ? String(defaultCount) : "",
          dcVariantId:
            g.dcItems?.[0]?.itemId ||
            g.dcItems?.[0]?.productVariantId ||
            settings?.dcItemRates?.[0]?.itemId ||
            settings?.dcItemRates?.[0]?.productVariantId ||
            "",
          dcPieces: String(g.dcItems?.[0]?.pieces || 1),
          discrepancyReason: "",
        };
        if (g.code === "DC") {
          const matchedDc = settings?.dcItemRates?.find(
            (r) => (r.itemId || r.productVariantId || "") === entry.dcVariantId
          );
          return {
            groupId: g.groupId,
            code: "DC",
            dcItems: g.dcItems?.length
              ? g.dcItems
              : [
                  matchedDc?.itemId
                    ? { itemId: matchedDc.itemId, pieces: Number(entry.dcPieces || 1) }
                    : { productVariantId: entry.dcVariantId, pieces: Number(entry.dcPieces || 1) },
                ],
            discrepancyReason: entry.discrepancyReason || undefined,
          };
        }
        return {
          groupId: g.groupId,
          code: g.code,
          receivedQuantity: Number(entry.receivedKg || g.collectedQuantity || 0),
          garmentCount: Number(entry.garmentCount || defaultCount || 1),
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
    onError: (err: any) => setErrorMsg(err?.response?.data?.message || err?.message || "Check-in failed"),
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
    onError: (err: any) => setErrorMsg(err?.response?.data?.message || err?.message || "Update failed"),
  });

  const printMutation = useMutation({
    mutationFn: (garmentIds?: string[]) =>
      createTagPrintJob(detail!.order._id, garmentIds ? { garmentIds } : {}),
    onSuccess: (job) => {
      flushSync(() => setPrintJob(job));
      const frame = printFrame.current!.contentWindow!;
      const page = frame.document;
      const { paperWidthMm, paperHeightMm } = job.tags[0];
      const style = page.createElement("style");
      style.textContent = `@page { size: ${paperWidthMm}mm ${paperHeightMm}mm; margin: 0 }
        body { margin: 0 } body > svg { display: block; break-inside: avoid }
        body > svg + svg { break-before: page }`;
      page.head.replaceChildren(style);
      page.body.replaceChildren(...Array.from(tagPreview.current!.children, tag => tag.cloneNode(true)));
      frame.print();
    },
  });

  const activeGarments = (detail?.garments || []).filter((g) => g.processingStatus !== "RETIRED");

  return (
    <div className="p-6 space-y-5 max-w-7xl mx-auto">
      <LaundryStageNav />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Check-In &amp; Clothes Tags</h1>
          <p className="text-sm text-muted-foreground">
            Confirm the weight or number of clothes and print tags to attach to each piece.
          </p>
        </div>
      </div>

      {/* Date & Status Filter Bar */}
      <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between rounded-xl border bg-card p-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground mr-1">
            <Calendar className="h-3.5 w-3.5" />
            Date:
          </span>
          {(
            [
              { key: "TODAY", label: "Today" },
              { key: "YESTERDAY", label: "Yesterday" },
              { key: "LAST_7_DAYS", label: "Last 7 Days" },
              { key: "ALL", label: "All Dates" },
            ] as const
          ).map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => setDateFilter(item.key)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                dateFilter === item.key
                  ? "bg-primary text-primary-foreground shadow-xs"
                  : "bg-muted/50 text-muted-foreground hover:bg-muted hover:text-foreground"
              }`}
            >
              {item.label}
            </button>
          ))}
          <input
            type="date"
            value={customDate}
            onChange={(e) => {
              setCustomDate(e.target.value);
              setDateFilter("CUSTOM");
            }}
            aria-label="Pick custom date"
            className={`rounded-lg border px-2.5 py-1 text-xs bg-background ${
              dateFilter === "CUSTOM" ? "border-primary ring-1 ring-primary/30" : ""
            }`}
          />
        </div>

        <div className="flex items-center gap-2">
          <label htmlFor="checkin-status-filter" className="text-xs font-medium text-muted-foreground">
            Status:
          </label>
          <select
            id="checkin-status-filter"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as StatusFilterValue)}
            className="rounded-lg border bg-background px-3 py-1.5 text-xs font-medium"
          >
            <option value="ALL">All Statuses</option>
            <option value="NEEDS_CHECKIN">Needs Check-In</option>
            <option value="RECEIVED">Checked In</option>
            <option value="PROCESSING">Washing</option>
            <option value="COMPLETED">Completed</option>
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Orders list */}
        <div className="lg:col-span-4 rounded-xl border bg-card p-3 space-y-2.5">
          <div className="flex items-center justify-between px-1">
            <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Orders ({totalOrders})
            </span>
            {dateFilter === "TODAY" && (
              <span className="text-[11px] text-muted-foreground">Today</span>
            )}
          </div>
          <div className="flex gap-1.5">
            <div className="relative flex-1">
              <Search className="h-3.5 w-3.5 text-muted-foreground absolute left-2.5 top-2.5" />
              <input
                value={orderSearch}
                onChange={(e) => {
                  setOrderSearch(e.target.value);
                  setTagLookupError(null);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter") handleBarcodeFind();
                }}
                placeholder="Search customer, order #, or tag..."
                className="w-full rounded-lg border pl-8 pr-2.5 py-1.5 text-xs bg-background"
              />
            </div>
            {orderSearch.trim() && (
              <button
                type="button"
                onClick={handleBarcodeFind}
                className="rounded-lg border px-2.5 py-1.5 text-xs font-medium hover:bg-muted shrink-0"
              >
                Find Tag
              </button>
            )}
          </div>
          {tagLookupError && <div className="text-[11px] text-rose-600 px-1">{tagLookupError}</div>}
          {isLoadingOrders ? (
            <div className="p-6 text-center text-xs text-muted-foreground">Loading orders...</div>
          ) : orders.length === 0 ? (
            <div className="p-6 text-center space-y-2.5">
              <p className="text-xs text-muted-foreground">
                {dateFilter === "TODAY"
                  ? "No orders found for today."
                  : "No orders match the selected filters."}
              </p>
              {(dateFilter !== "ALL" || statusFilter !== "ALL" || orderSearch.trim() !== "") && (
                <button
                  type="button"
                  onClick={() => {
                    setDateFilter("ALL");
                    setStatusFilter("ALL");
                    setOrderSearch("");
                  }}
                  className="rounded-lg border px-3 py-1.5 text-xs font-medium hover:bg-muted"
                >
                  Show All Dates
                </button>
              )}
            </div>
          ) : (
            <div className="max-h-[calc(100vh-340px)] overflow-y-auto space-y-2 pr-0.5">
              {orders.map((o) => {
                const ui = LIFECYCLE_UI[o.lifecycle];
                const totalKg = o.serviceGroups.reduce(
                  (sum, g) => sum + (g.receivedQuantity ?? g.collectedQuantity ?? 0),
                  0
                );
                const totalPieces = o.serviceGroups.reduce(
                  (sum, g) => sum + (g.garmentCount ?? 0),
                  0
                );
                return (
                  <button
                    key={o._id}
                    onClick={() => {
                      setSelectedId(o._id);
                      setPrintJob(null);
                      setRetireIds([]);
                      setErrorMsg(null);
                      setShowIndividualTags(false);
                    }}
                    className={`w-full text-left rounded-lg border p-3 text-sm transition-colors ${
                      selectedId === o._id ? "border-primary bg-muted/60" : "hover:bg-muted/30"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold truncate">{o.customer.displayName}</span>
                      <span className={`shrink-0 rounded-full border px-2 py-0.5 text-[11px] font-medium ${ui.badgeClass}`}>
                        {ui.label}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-xs text-muted-foreground mt-1">
                      <span>{o.orderNumber}</span>
                      <span>
                        {totalKg > 0 ? `${totalKg} kg` : ""}
                        {totalKg > 0 && totalPieces > 0 ? " · " : ""}
                        {totalPieces > 0 ? `${totalPieces} clothes` : ""}
                      </span>
                    </div>
                    <div className="text-[11px] text-muted-foreground mt-0.5">
                      {formatHumanDate(o.createdAt)}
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

        {/* Detail area */}
        <div className="lg:col-span-8 space-y-5">
          {!detail ? (
            <div className="rounded-xl border bg-card p-10 text-center text-sm text-muted-foreground">
              Select an order on the left to check in clothes or print tags.
            </div>
          ) : (
            <>
              <div className="rounded-xl border bg-card p-5 space-y-5">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h2 className="text-lg font-semibold">{detail.order.customer.displayName}</h2>
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs text-muted-foreground mt-0.5">
                      <span>{detail.order.orderNumber}</span>
                      {detail.order.customer.phone && (
                        <span className="inline-flex items-center gap-1">
                          <Phone className="h-3 w-3" />
                          {detail.order.customer.phone}
                        </span>
                      )}
                      <span>· Ready by {formatHumanDate(detail.order.promisedReturnAt)}</span>
                    </div>
                  </div>
                  <span
                    className={`rounded-full border px-2.5 py-1 text-xs font-medium ${
                      LIFECYCLE_UI[detail.order.lifecycle].badgeClass
                    }`}
                  >
                    {LIFECYCLE_UI[detail.order.lifecycle].label}
                  </span>
                </div>

                {errorMsg && (
                  <div className="rounded-lg bg-rose-50 border border-rose-200 p-3 text-xs text-rose-700">
                    {errorMsg}
                  </div>
                )}

                {/* Order Details Summary */}
                <div className="border-t pt-3 space-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold uppercase tracking-wide text-muted-foreground">
                      Order Details
                    </span>
                    <span className="text-muted-foreground">
                      Total:{" "}
                      <span className="font-medium text-foreground">
                        {detail.order.serviceGroups.reduce(
                          (sum, g) => sum + (g.receivedQuantity ?? g.collectedQuantity ?? 0),
                          0,
                        )}{" "}
                        Kg
                      </span>
                      {" · "}
                      <span className="font-medium text-foreground">
                        {detail.order.serviceGroups.reduce(
                          (sum, g) =>
                            sum +
                            (g.garmentCount ??
                              (g.code === "DC"
                                ? g.dcItems?.reduce((s, d) => s + (d.pieces || 0), 0)
                                : 0)),
                          0,
                        )}{" "}
                        clothes
                      </span>
                    </span>
                  </div>
                  <div className="space-y-1">
                    {detail.order.serviceGroups.map((g) => {
                      const kg = g.receivedQuantity ?? g.collectedQuantity;
                      const count =
                        g.garmentCount ??
                        (g.code === "DC"
                          ? g.dcItems?.reduce((s, d) => s + (d.pieces || 0), 0)
                          : null);
                      return (
                        <div
                          key={g.groupId}
                          className="flex items-center justify-between rounded-lg bg-muted/30 px-3 py-1.5"
                        >
                          <span className="font-medium text-foreground">
                            {getServiceLabel(g.code, settings)}
                          </span>
                          <span className="text-muted-foreground">
                            {g.code === "DC"
                              ? `${count ?? 0} pcs`
                              : [
                                  kg != null ? `${kg} Kg` : null,
                                  count != null ? `${count} clothes` : null,
                                ]
                                  .filter(Boolean)
                                  .join(" · ") || "—"}
                            {g.garmentCountNote ? ` (${g.garmentCountNote})` : ""}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Check-In Form (only when order needs check-in) */}
                {(detail.order.lifecycle === "COLLECTED" ||
                  (detail.order.lifecycle === "REQUESTED" &&
                    detail.order.arrivalMethod === "COUNTER_DROP_OFF")) && (
                  <div className="space-y-3 border-t pt-4 text-sm">
                    <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      Confirm Weight &amp; Clothes Count
                    </div>
                    {detail.order.lifecycle === "REQUESTED" && (
                      <label className="block text-xs text-muted-foreground">
                        Ready By
                        <input
                          type="datetime-local"
                          value={promisedReturnAt}
                          onChange={(e) => setPromisedReturnAt(e.target.value)}
                          className="mt-1 w-full rounded-lg border px-3 py-2 text-sm text-foreground bg-background"
                        />
                      </label>
                    )}
                    {detail.order.serviceGroups.map((g) => {
                      const defaultCount =
                        g.garmentCount ??
                        (g.code === "DC"
                          ? g.dcItems?.reduce((sum, item) => sum + (item.pieces || 0), 0)
                          : null);
                      const entry = groupInputs[g.groupId] || {
                        receivedKg:
                          g.collectedQuantity != null
                            ? String(g.collectedQuantity)
                            : g.receivedQuantity != null
                              ? String(g.receivedQuantity)
                              : "",
                        garmentCount: defaultCount != null ? String(defaultCount) : "",
                        dcVariantId:
                          g.dcItems?.[0]?.itemId ||
                          g.dcItems?.[0]?.productVariantId ||
                          settings?.dcItemRates?.[0]?.itemId ||
                          settings?.dcItemRates?.[0]?.productVariantId ||
                          "",
                        dcPieces: String(g.dcItems?.[0]?.pieces || 1),
                        discrepancyReason: "",
                      };
                      return (
                        <div key={g.groupId} className="rounded-xl border p-3.5 space-y-2.5 bg-muted/20">
                          <div className="text-xs font-semibold">{getServiceLabel(g.code, settings)}</div>
                          <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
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
                                  className="rounded-lg border px-2.5 py-2 text-xs bg-background"
                                >
                                  <option value="">Choose item...</option>
                                  {(settings?.dcItemRates || []).map((r, dcIdx) => {
                                    const dcKey = r.itemId || r.productVariantId || `dc-${dcIdx}`;
                                    return (
                                      <option key={dcKey} value={dcKey}>
                                        {r.label} (₹{r.ratePerPiece})
                                      </option>
                                    );
                                  })}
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
                                  placeholder="No. of pieces"
                                  className="rounded-lg border px-2.5 py-2 text-xs bg-background"
                                />
                              </>
                            ) : (
                              <>
                                <label className="text-[11px] text-muted-foreground">
                                  Weight (Kg)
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
                                    className="mt-1 w-full rounded-lg border px-2.5 py-1.5 text-xs text-foreground bg-background"
                                  />
                                </label>
                                <label className="text-[11px] text-muted-foreground">
                                  No. of Clothes (Tags)
                                  <input
                                    type="number"
                                    value={entry.garmentCount}
                                    onChange={(e) =>
                                      setGroupInputs((prev) => ({
                                        ...prev,
                                        [g.groupId]: { ...entry, garmentCount: e.target.value },
                                      }))
                                    }
                                    className="mt-1 w-full rounded-lg border px-2.5 py-1.5 text-xs text-foreground bg-background"
                                  />
                                </label>
                              </>
                            )}
                            <label className="text-[11px] text-muted-foreground">
                              Note if count changed (optional)
                              <input
                                value={entry.discrepancyReason}
                                onChange={(e) =>
                                  setGroupInputs((prev) => ({
                                    ...prev,
                                    [g.groupId]: { ...entry, discrepancyReason: e.target.value },
                                  }))
                                }
                                placeholder="e.g. 1 extra shirt"
                                className="mt-1 w-full rounded-lg border px-2.5 py-1.5 text-xs text-foreground bg-background"
                              />
                            </label>
                          </div>
                        </div>
                      );
                    })}
                    <button
                      onClick={() => receiveMutation.mutate()}
                      disabled={receiveMutation.isPending}
                      className="inline-flex items-center gap-2 rounded-lg bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50"
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      {receiveMutation.isPending ? "Saving..." : "Confirm Check-In & Create Tags"}
                    </button>
                  </div>
                )}

                {/* Grouped Tags Summary + 1-Click Print All */}
                {detail.garments.length > 0 && (
                  <div className="space-y-4 border-t pt-4">
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-muted/30 p-4">
                      <div className="space-y-1">
                        <div className="text-sm font-semibold flex items-center gap-2">
                          <Tag className="h-4 w-4 text-primary" />
                          {activeGarments.length} Clothes Tags Ready
                        </div>
                        <div className="text-xs text-muted-foreground">
                          {detail.order.serviceGroups
                            .map((g) => `${getServiceLabel(g.code, settings)}: ${g.garmentCount ?? 0} tags`)
                            .join(" · ")}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        {retireIds.length > 0 && (
                          <button
                            type="button"
                            onClick={() => printMutation.mutate(retireIds)}
                            className="inline-flex items-center gap-1.5 rounded-lg border bg-background px-3 py-2 text-xs font-medium hover:bg-muted"
                          >
                            <Printer className="h-3.5 w-3.5" /> Print Selected ({retireIds.length})
                          </button>
                        )}
                        <button
                          onClick={() => printMutation.mutate(undefined)}
                          className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-xs font-medium text-primary-foreground hover:opacity-90"
                        >
                          <Printer className="h-4 w-4" /> Print All Tags
                        </button>
                      </div>
                    </div>

                    {/* Collapsible Individual Tags & Count Adjustment */}
                    <div>
                      <button
                        type="button"
                        onClick={() => setShowIndividualTags((v) => !v)}
                        className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
                      >
                        {showIndividualTags ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                        {showIndividualTags
                          ? "Hide individual tags"
                          : `View individual tags or add/remove clothes (${detail.garments.length})`}
                      </button>

                      {showIndividualTags && (
                        <div className="mt-3 space-y-4">
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-2 max-h-80 overflow-y-auto pr-1">
                            {detail.garments.map((g) => {
                              const isRetired = g.processingStatus === "RETIRED";
                              const checked = retireIds.includes(g._id);
                              return (
                                <div
                                  key={g._id}
                                  className={`rounded-lg border p-2.5 text-xs flex justify-between items-center ${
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
                                        {getServiceLabel(g.serviceCode, settings)} #{g.sequenceNumber} of{" "}
                                        {g.categoryTotal} {isRetired ? "(Removed)" : ""}
                                      </div>
                                      <div className="text-[11px] text-muted-foreground font-mono">
                                        {g.barcodeToken}
                                      </div>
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

                          <div className="rounded-xl border p-3.5 bg-muted/20 space-y-2 text-xs">
                            <div className="font-semibold flex items-center gap-1.5">
                              <SlidersHorizontal className="h-3.5 w-3.5" /> Add or Remove Clothes
                            </div>
                            <div className="grid grid-cols-1 md:grid-cols-4 gap-2">
                              <select
                                value={adjustGroupId || detail.order.serviceGroups[0]?.groupId || ""}
                                onChange={(e) => setAdjustGroupId(e.target.value)}
                                className="rounded-lg border px-2 py-1.5 bg-background"
                              >
                                {detail.order.serviceGroups.map((g) => (
                                  <option key={g.groupId} value={g.groupId}>
                                    {getServiceLabel(g.code, settings)}
                                  </option>
                                ))}
                              </select>
                              <input
                                type="number"
                                min={0}
                                value={appendCount}
                                onChange={(e) => setAppendCount(e.target.value)}
                                placeholder="Add extra tags"
                                className="rounded-lg border px-2 py-1.5 bg-background"
                              />
                              <input
                                value={adjustReason}
                                onChange={(e) => setAdjustReason(e.target.value)}
                                placeholder="Reason (e.g. miscounted)"
                                className="rounded-lg border px-2 py-1.5 bg-background"
                              />
                              <button
                                onClick={() => adjustMutation.mutate()}
                                disabled={
                                  !adjustReason.trim() ||
                                  (retireIds.length === 0 && Number(appendCount || 0) <= 0) ||
                                  adjustMutation.isPending
                                }
                                className="rounded-lg bg-primary px-3 py-1.5 font-medium text-primary-foreground disabled:opacity-50"
                              >
                                Save Changes ({retireIds.length} remove, +{appendCount})
                              </button>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {printJob && (
                <div className="rounded-xl border bg-white text-black p-4 space-y-3 print:border-0">
                  <div className="text-xs font-semibold uppercase text-gray-500 print:hidden">
                    Printable Tag Preview ({printJob.tags.length} tag(s))
                  </div>
                  <iframe ref={printFrame} title="Laundry tag printer" className="absolute h-0 w-0 border-0" />
                  <div ref={tagPreview} className="flex flex-wrap gap-3">
                    {printJob.tags.map((t: any) => (
                      <svg key={t.garmentId} width={`${t.paperWidthMm}mm`} height={`${t.paperHeightMm}mm`}
                        viewBox={t.paperHeightMm > t.paperWidthMm ? "0 0 110 200" : "0 0 200 110"}
                        preserveAspectRatio="none" className="outline outline-1 outline-gray-300" aria-label={t.barcodeToken}>
                        <g transform={t.paperHeightMm > t.paperWidthMm ? "translate(110 0) rotate(90)" : undefined}
                          fontFamily="Arial, sans-serif" fontSize="11" fill="black">
                          <text x="6" y="14" fontWeight="bold">{t.orderNumber}</text>
                          <text x="194" y="14" textAnchor="end" fontWeight="bold">{t.sequenceLabel}</text>
                          <text x="6" y="29">{t.customerName}</text>
                          <text x="6" y="43">Due: {t.promisedReturnAt ? new Date(t.promisedReturnAt).toLocaleString("en-IN", {
                            timeZone: t.timezone, day: "numeric", month: "short", hour: "numeric", minute: "2-digit",
                          }) : "—"}</text>
                          <text x="6" y="57" fontWeight="bold">{t.returnMethodLabel}{t.isUrgent && "   URGENT"}</text>
                          <svg y="61" width="200" height="31" viewBox="0 0 200 31">
                            <svg ref={node => {
                              if (node) {
                                JsBarcode(node, t.barcodeToken, { format: "CODE128", displayValue: false, width: 1, height: 31, margin: 0, marginLeft: 10, marginRight: 10 });
                                node.setAttribute("width", "100%");
                                node.setAttribute("height", "100%");
                                node.setAttribute("preserveAspectRatio", "none");
                              }
                            }} />
                          </svg>
                          <text x="100" y="104" textAnchor="middle">{t.barcodeToken}</text>
                        </g>
                      </svg>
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
