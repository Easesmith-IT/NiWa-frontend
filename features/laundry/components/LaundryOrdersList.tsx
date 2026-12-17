"use client";

import { Loader2, Plus, Zap } from "lucide-react";
import type { LaundryOrder, LaundrySettings } from "../laundry-api";
import {
  LIFECYCLE_UI,
  formatHumanDate,
  getOrderDayGroup,
  getOrderFlowLabel,
  getServiceLabel,
} from "../laundry-labels";
import {
  DAY_GROUP_HEADER_CLASS,
  ROW_ACCENT_BY_LIFECYCLE,
  SOURCE_BADGE,
  computeOrderServiceTotals,
  type DayFilter,
  type StageTab,
} from "../laundry-orders-view.utils";

interface LaundryOrdersListProps {
  orders: LaundryOrder[];
  settings?: LaundrySettings;
  selectedOrderId: string | null;
  showDetailPane: boolean;
  isLoading: boolean;
  isPlaceholderData: boolean;
  isSearching: boolean;
  isCreatedDayTab: boolean;
  showDayGroups: boolean;
  dayFilter: DayFilter;
  stageTab: StageTab;
  page: number;
  pageSize: number;
  totalOrders: number;
  totalPages: number;
  onSelectOrder: (orderId: string) => void;
  onClearDayFilter: () => void;
  onOpenCreate: () => void;
  onPageChange: (nextPage: number) => void;
  onPageSizeChange: (nextSize: number) => void;
}

export function LaundryOrdersList({
  orders,
  settings,
  selectedOrderId,
  showDetailPane,
  isLoading,
  isPlaceholderData,
  isSearching,
  isCreatedDayTab,
  showDayGroups,
  dayFilter,
  stageTab,
  page,
  pageSize,
  totalOrders,
  totalPages,
  onSelectOrder,
  onClearDayFilter,
  onOpenCreate,
  onPageChange,
  onPageSizeChange,
}: LaundryOrdersListProps) {
  return (
    <div className="bg-card border rounded-2xl overflow-hidden shadow-xs">
      {!showDetailPane && orders.length > 0 && (
        <div className="px-4 py-2.5 bg-[#EDF8F3]/70 dark:bg-emerald-950/20 border-b text-xs font-medium text-[#176B4D] dark:text-emerald-200 flex items-center justify-between">
          <span>Tap any order below to print tags, print bill, edit order, or call the customer.</span>
          <span className="font-bold">{totalOrders} total</span>
        </div>
      )}

      {isLoading ? (
        <div className="p-10 flex items-center justify-center text-muted-foreground">
          <Loader2 className="h-5 w-5 animate-spin mr-2" /> Loading orders...
        </div>
      ) : orders.length === 0 ? (
        <div className="p-10 text-center space-y-3">
          <p className="text-sm text-muted-foreground">
            {dayFilter !== "ALL" && !isSearching
              ? "No orders for this day."
              : stageTab === "CALLED"
                ? "No phone-call orders yet."
                : "No orders in this view yet."}
          </p>
          {dayFilter !== "ALL" && !isSearching ? (
            <button
              type="button"
              onClick={onClearDayFilter}
              className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl border px-4 py-2 text-sm font-semibold hover:bg-muted"
            >
              Show all days
            </button>
          ) : (
            <button
              onClick={onOpenCreate}
              className="min-h-[42px] inline-flex items-center gap-1.5 rounded-xl bg-[#176B4D] hover:bg-[#12563E] px-4 py-2 text-sm font-bold text-white"
            >
              <Plus className="h-4 w-4" /> New Order
            </button>
          )}
        </div>
      ) : (
        <>
          <div className="lg:max-h-[calc(100vh-20rem)] lg:overflow-y-auto divide-y">
            {orders.map((o, idx) => {
              const ui = LIFECYCLE_UI[o.lifecycle];
              const isSelected = selectedOrderId === o._id;
              const groupDate = isCreatedDayTab ? o.createdAt : o.promisedReturnAt;
              const prevGroupDate =
                idx > 0
                  ? isCreatedDayTab
                    ? orders[idx - 1].createdAt
                    : orders[idx - 1].promisedReturnAt
                  : null;
              const group = showDayGroups ? getOrderDayGroup(groupDate, o.lifecycle) : null;
              const prevGroup =
                showDayGroups && idx > 0
                  ? getOrderDayGroup(prevGroupDate, orders[idx - 1].lifecycle)
                  : null;
              const showHeader = Boolean(group && (!prevGroup || prevGroup.key !== group.key));
              const isLateRow = group?.tone === "late";

              const serviceNames = (o.serviceGroups || [])
                .map((g) => getServiceLabel(g.code, settings))
                .join(", ");
              const { totalKg, totalClothes } = computeOrderServiceTotals(o.serviceGroups, {
                preferBillableWeight: true,
              });
              const flowLabel = getOrderFlowLabel(o);
              const sourceInfo = SOURCE_BADGE[o.source || "COUNTER"];
              const SourceIcon = sourceInfo.icon;
              const accentBorder = isSelected
                ? "border-l-[#176B4D]"
                : o.priority === "URGENT" || isLateRow
                  ? "border-l-rose-500"
                  : ROW_ACCENT_BY_LIFECYCLE[o.lifecycle] || "border-l-zinc-300";

              return (
                <div key={o._id}>
                  {showHeader && group && (
                    <div
                      className={`py-1.5 px-4 text-xs font-bold uppercase tracking-wide ${DAY_GROUP_HEADER_CLASS[group.tone]}`}
                    >
                      {group.label}
                    </div>
                  )}
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={() => onSelectOrder(o._id)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        onSelectOrder(o._id);
                      }
                    }}
                    className={`cursor-pointer px-4 py-3.5 border-l-4 transition-colors flex items-start justify-between gap-3 ${accentBorder} ${
                      isSelected
                        ? "bg-[#EDF8F3] dark:bg-emerald-950/30"
                        : "hover:bg-[#F7F8FA] dark:hover:bg-muted/40"
                    }`}
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-sm font-bold text-foreground truncate">
                          {o.customer.displayName}
                        </span>
                        {o.priority === "URGENT" && (
                          <span className="inline-flex items-center gap-0.5 rounded-full bg-rose-100 text-rose-800 border border-rose-200 px-2 py-0.5 text-[11px] font-bold">
                            <Zap className="h-3 w-3" /> Urgent
                          </span>
                        )}
                        {o.source && o.source !== "COUNTER" && (
                          <span
                            className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold ${sourceInfo.className}`}
                          >
                            <SourceIcon className="h-3 w-3" />
                            {sourceInfo.label}
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-x-2 text-xs">
                        <span className="font-bold text-[#176B4D] dark:text-emerald-400">
                          #{o.orderNumber}
                        </span>
                        {o.customer.phone && (
                          <span className="font-medium text-muted-foreground">
                            · {o.customer.phone}
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                        {serviceNames && (
                          <span className="rounded-md bg-zinc-100 dark:bg-muted px-2 py-0.5 font-semibold text-foreground">
                            {serviceNames}
                          </span>
                        )}
                        {totalKg > 0 && <span>{totalKg} kg</span>}
                        {totalClothes > 0 && <span>· {totalClothes} clothes</span>}
                        <span>· {flowLabel}</span>
                      </div>
                    </div>

                    <div className="shrink-0 text-right space-y-1">
                      <div>
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full border text-xs font-bold ${ui.badgeClass}`}
                        >
                          {ui.label}
                        </span>
                      </div>
                      <div className="text-xs font-bold">
                        {o.billTotal != null ? (
                          <span
                            className={
                              o.billPaid
                                ? "text-emerald-700 dark:text-emerald-300"
                                : "text-amber-700 dark:text-amber-300"
                            }
                          >
                            ₹{o.billTotal}{" "}
                            <span
                              className={`ml-0.5 rounded px-1.5 py-0.5 text-[10px] border ${
                                o.billPaid
                                  ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                                  : "bg-amber-50 border-amber-200 text-amber-800"
                              }`}
                            >
                              {o.billPaid ? "Paid" : "Due"}
                            </span>
                          </span>
                        ) : (
                          <span className="text-muted-foreground font-normal">No bill yet</span>
                        )}
                      </div>
                      <div
                        className={`text-xs font-semibold ${
                          isLateRow ? "text-rose-600" : "text-muted-foreground"
                        }`}
                      >
                        {formatHumanDate(o.promisedReturnAt)}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Pagination */}
          {totalOrders > 0 && (
            <div
              className={`px-4 py-3 border-t bg-muted/20 flex flex-wrap items-center justify-between gap-3 text-xs text-muted-foreground ${
                isPlaceholderData ? "opacity-70" : ""
              }`}
            >
              <div className="flex items-center gap-3">
                <span>
                  Showing{" "}
                  <strong className="text-foreground">
                    {(page - 1) * pageSize + 1}–{Math.min(page * pageSize, totalOrders)}
                  </strong>{" "}
                  of <strong className="text-foreground">{totalOrders}</strong>
                </span>
                <select
                  value={pageSize}
                  onChange={(e) => onPageSizeChange(Number(e.target.value))}
                  aria-label="Orders per page"
                  className="h-9 rounded-lg border bg-background px-2.5 text-xs font-medium text-foreground"
                >
                  {[10, 20, 50].map((n) => (
                    <option key={n} value={n}>
                      {n} / page
                    </option>
                  ))}
                </select>
              </div>
              {totalPages > 1 && (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={page <= 1}
                    onClick={() => onPageChange(Math.max(1, page - 1))}
                    className="min-h-[38px] rounded-lg border bg-background px-3 py-1.5 font-semibold text-foreground hover:bg-muted disabled:opacity-40"
                  >
                    Prev
                  </button>
                  <span className="px-2 font-semibold text-foreground">
                    {page} / {totalPages}
                  </span>
                  <button
                    type="button"
                    disabled={page >= totalPages}
                    onClick={() => onPageChange(Math.min(totalPages, page + 1))}
                    className="min-h-[38px] rounded-lg border bg-background px-3 py-1.5 font-semibold text-foreground hover:bg-muted disabled:opacity-40"
                  >
                    Next
                  </button>
                </div>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
