"use client";

import type { RefObject } from "react";
import { PhoneCall, Search, X, Zap } from "lucide-react";
import type {
  DayFilter,
  LaundryDashboardCounts,
  StageTab,
} from "../laundry-orders-view.utils";

interface LaundryOrdersFilterBarProps {
  search: string;
  onSearchChange: (val: string) => void;
  searchInputRef: RefObject<HTMLInputElement | null>;
  urgentOnly: boolean;
  onToggleUrgent: () => void;
  stageTab: StageTab;
  onTabChange: (tab: StageTab) => void;
  dayFilter: DayFilter;
  onDayFilterChange: (day: DayFilter) => void;
  pickedDate: string;
  onPickedDateChange: (val: string) => void;
  isSearching: boolean;
  isCreatedDayTab: boolean;
  totalOrders: number;
  counts?: LaundryDashboardCounts;
  phoneOrdersTotal?: number;
}

export function LaundryOrdersFilterBar({
  search,
  onSearchChange,
  searchInputRef,
  urgentOnly,
  onToggleUrgent,
  stageTab,
  onTabChange,
  dayFilter,
  onDayFilterChange,
  pickedDate,
  onPickedDateChange,
  isSearching,
  isCreatedDayTab,
  totalOrders,
  counts,
  phoneOrdersTotal,
}: LaundryOrdersFilterBarProps) {
  return (
    <div className="bg-card border rounded-2xl p-4 sm:p-5 flex flex-col gap-3.5 shadow-xs">
      <div className="flex flex-wrap items-center gap-2.5">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <input
            ref={searchInputRef}
            id="laundry-order-search"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search name, phone, or order # (press /)"
            className="w-full h-11 pl-10 pr-10 rounded-xl border bg-background text-sm focus:border-[#176B4D] focus:ring-2 focus:ring-[#176B4D]/20 focus:outline-none"
          />
          {search && (
            <button
              type="button"
              onClick={() => onSearchChange("")}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-muted-foreground hover:bg-muted"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        <button
          type="button"
          aria-pressed={urgentOnly}
          onClick={onToggleUrgent}
          className={`min-h-[44px] px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-colors inline-flex items-center gap-1.5 border ${
            urgentOnly
              ? "bg-rose-600 text-white border-rose-600 shadow-xs"
              : "bg-rose-50 dark:bg-rose-950/30 text-rose-800 dark:text-rose-200 border-rose-200 dark:border-rose-800 hover:bg-rose-100"
          }`}
        >
          <Zap className="h-4 w-4" />
          <span>Urgent Only{counts?.urgentOpen ? ` (${counts.urgentOpen})` : ""}</span>
        </button>
      </div>

      {/* Mutually-Exclusive Stage Tabs */}
      <div aria-label="Order status filters" className="flex flex-wrap items-center gap-2" role="tablist">
        {[
          {
            id: "ACTIVE" as const,
            label: "Active",
            count: counts
              ? counts.requested + counts.collected + counts.received + counts.processing + counts.ready
              : undefined,
          },
          {
            id: "NEW" as const,
            label: "New / Pickup",
            count: counts ? counts.requested + counts.collected : undefined,
          },
          {
            id: "WASHING" as const,
            label: "Washing",
            count: counts ? counts.received + counts.processing : undefined,
          },
          {
            id: "READY" as const,
            label: "Ready",
            count: counts?.ready,
          },
          {
            id: "DONE" as const,
            label: "Done",
            count: counts?.completed,
          },
          {
            id: "CALLED" as const,
            label: "Called",
            count: phoneOrdersTotal,
            icon: PhoneCall,
          },
        ].map((t) => {
          const Icon = t.icon;
          const active = stageTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => onTabChange(t.id)}
              className={`min-h-[40px] inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs sm:text-sm font-semibold border transition-colors ${
                active
                  ? "bg-[#176B4D] text-white border-[#176B4D] shadow-xs"
                  : "bg-[#F7F8FA] dark:bg-muted text-foreground border-border hover:bg-muted"
              }`}
            >
              {Icon && <Icon className="h-3.5 w-3.5" />}
              <span>
                {t.label}
                {t.count !== undefined ? ` (${t.count})` : ""}
              </span>
            </button>
          );
        })}
      </div>

      {/* Day Filter Bar */}
      {isSearching ? (
        <p className="text-xs text-[#176B4D] font-semibold">
          Showing search results across all dates ({totalOrders} found)
        </p>
      ) : (
        <div className="flex flex-wrap items-center gap-2 pt-2 border-t">
          <span className="text-xs font-semibold text-muted-foreground mr-1">
            {isCreatedDayTab ? "Order day:" : "Ready day:"}
          </span>
          {(isCreatedDayTab
            ? [
                { id: "ALL" as const, label: "All days" },
                { id: "TODAY" as const, label: "Today" },
                { id: "YESTERDAY" as const, label: "Yesterday" },
              ]
            : [
                { id: "ALL" as const, label: "All days" },
                {
                  id: "LATE" as const,
                  label: `Late${counts?.overdue ? ` (${counts.overdue})` : ""}`,
                },
                { id: "YESTERDAY" as const, label: "Yesterday" },
                { id: "TODAY" as const, label: "Today" },
                { id: "TOMORROW" as const, label: "Tomorrow" },
              ]
          ).map((d) => {
            const isLate = d.id === "LATE";
            const active = dayFilter === d.id;
            return (
              <button
                key={d.id}
                type="button"
                onClick={() => onDayFilterChange(d.id)}
                className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-colors border ${
                  active
                    ? isLate
                      ? "bg-rose-600 text-white border-rose-600"
                      : "bg-[#176B4D] text-white border-[#176B4D]"
                    : isLate && (counts?.overdue ?? 0) > 0
                      ? "bg-rose-50 dark:bg-rose-950/30 text-rose-700 dark:text-rose-200 border-rose-200 dark:border-rose-800 hover:bg-rose-100"
                      : "bg-background text-foreground hover:bg-muted"
                }`}
              >
                {d.label}
              </button>
            );
          })}
          <input
            type="date"
            aria-label="Pick a specific date"
            value={dayFilter === "DATE" ? pickedDate : ""}
            onChange={(e) => {
              const val = e.target.value;
              onPickedDateChange(val);
              onDayFilterChange(val ? "DATE" : "ALL");
            }}
            className={`h-[38px] px-3 rounded-xl border text-xs font-semibold ${
              dayFilter === "DATE"
                ? "border-[#176B4D] bg-[#EDF8F3] text-[#176B4D] dark:bg-emerald-950/30 dark:text-emerald-200"
                : "bg-background text-foreground"
            }`}
          />
        </div>
      )}
    </div>
  );
}
