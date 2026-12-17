"use client";

import { Plus, Search, SlidersHorizontal, Truck } from "lucide-react";
import type { VisitDayFilter, VisitStatusTab } from "../pickup-delivery.utils";

interface PickupDeliveryHeaderFiltersProps {
  canBookVisit: boolean;
  onToggleCreate: () => void;
  statusTab: VisitStatusTab;
  onStatusTabChange: (tab: VisitStatusTab) => void;
  unscheduledTotal: number;
  typeFilter: string;
  onTypeFilterChange: (type: string) => void;
  search: string;
  onSearchChange: (val: string) => void;
  showFilters: boolean;
  onToggleFilters: () => void;
  dayFilter: VisitDayFilter;
  onDayFilterChange: (day: VisitDayFilter) => void;
  pickedDate: string;
  onPickedDateChange: (val: string) => void;
  riderFilter: string;
  onRiderFilterChange: (val: string) => void;
  members: any[];
}

export function PickupDeliveryHeaderFilters({
  canBookVisit,
  onToggleCreate,
  statusTab,
  onStatusTabChange,
  unscheduledTotal,
  typeFilter,
  onTypeFilterChange,
  search,
  onSearchChange,
  showFilters,
  onToggleFilters,
  dayFilter,
  onDayFilterChange,
  pickedDate,
  onPickedDateChange,
  riderFilter,
  onRiderFilterChange,
  members,
}: PickupDeliveryHeaderFiltersProps) {
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2.5">
            <Truck className="h-7 w-7 text-[#006948]" />
            Pickup &amp; delivery
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            Schedule home pickups or deliveries, assign a rider, and mark them done.
          </p>
        </div>
        {canBookVisit && (
          <button
            onClick={onToggleCreate}
            className="inline-flex items-center gap-2 rounded-lg bg-[#006948] hover:bg-[#00855d] px-5 py-3 text-sm font-semibold text-white shadow-sm transition-colors"
          >
            <Plus className="h-4 w-4" /> Schedule visit
          </button>
        )}
      </div>

      {/* Filters */}
      <div className="bg-card border rounded-xl p-3.5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-full border bg-muted/40 p-0.5">
              {(
                [
                  { value: "ACTIVE", label: "Active" },
                  ...(canBookVisit
                    ? [{ value: "NEEDS_SCHEDULING" as const, label: `Waiting (${unscheduledTotal})` }]
                    : []),
                  { value: "COMPLETED", label: "Completed" },
                ] satisfies Array<{ value: VisitStatusTab; label: string }>
              ).map((tab) => (
                <button
                  key={tab.value}
                  type="button"
                  onClick={() => onStatusTabChange(tab.value)}
                  className={`rounded-full px-3.5 py-1.5 text-xs sm:text-sm font-semibold transition-colors ${
                    statusTab === tab.value
                      ? "bg-[#006948] text-white"
                      : "text-foreground hover:bg-muted"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
            {statusTab !== "NEEDS_SCHEDULING" &&
              [
                { value: "", label: "All" },
                { value: "PICKUP", label: "Pickups" },
                { value: "DELIVERY", label: "Deliveries" },
              ].map((t) => (
                <button
                  key={t.value}
                  type="button"
                  onClick={() => onTypeFilterChange(t.value)}
                  className={`rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
                    typeFilter === t.value
                      ? "bg-[#006948] text-white"
                      : "bg-[#eff4ff] dark:bg-muted text-foreground hover:bg-[#dce9ff] dark:hover:bg-muted/80"
                  }`}
                >
                  {t.label}
                </button>
              ))}
          </div>

          <div className="flex flex-wrap items-center gap-2 flex-1 justify-end min-w-[220px]">
            {statusTab !== "NEEDS_SCHEDULING" && (
              <>
                <div className="relative flex-1 max-w-xs min-w-[160px]">
                  <Search className="h-3.5 w-3.5 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    value={search}
                    onChange={(e) => onSearchChange(e.target.value)}
                    placeholder="Search customer, phone, visit #..."
                    className="h-9 w-full rounded-lg border bg-background pl-8 pr-3 text-xs"
                  />
                </div>
                <button
                  type="button"
                  onClick={onToggleFilters}
                  className={`inline-flex items-center gap-1.5 h-9 rounded-lg border px-3 text-xs font-semibold transition-colors ${
                    showFilters || dayFilter !== "ALL" || riderFilter !== ""
                      ? "border-[#006948] bg-[#006948]/10 text-[#005137]"
                      : "bg-background text-foreground hover:bg-muted"
                  }`}
                >
                  <SlidersHorizontal className="h-3.5 w-3.5" />
                  Filters
                  {(dayFilter !== "ALL" || riderFilter !== "") && (
                    <span className="h-2 w-2 rounded-full bg-[#006948]" />
                  )}
                </button>
              </>
            )}
          </div>
        </div>

        {showFilters && statusTab !== "NEEDS_SCHEDULING" && (
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { value: "ALL", label: "All dates" },
                  { value: "TODAY", label: "Today" },
                  { value: "TOMORROW", label: "Tomorrow" },
                  { value: "YESTERDAY", label: "Yesterday" },
                ] as const
              ).map((d) => (
                <button
                  key={d.value}
                  type="button"
                  onClick={() => onDayFilterChange(d.value)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold border transition-colors ${
                    dayFilter === d.value
                      ? "bg-[#006948]/10 border-[#006948] text-[#005137]"
                      : "bg-background text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {d.label}
                </button>
              ))}
              <input
                type="date"
                aria-label="Pick a date"
                value={dayFilter === "DATE" ? pickedDate : ""}
                onChange={(e) => {
                  const val = e.target.value;
                  onPickedDateChange(val);
                  onDayFilterChange(val ? "DATE" : "ALL");
                }}
                className={`h-8 rounded-lg border px-2.5 text-xs bg-background ${
                  dayFilter === "DATE"
                    ? "border-[#006948] text-[#005137] font-semibold"
                    : "text-muted-foreground"
                }`}
              />
            </div>

            <select
              aria-label="Filter by rider"
              value={riderFilter}
              onChange={(e) => onRiderFilterChange(e.target.value)}
              className="h-9 rounded-lg border bg-background px-2.5 text-xs"
            >
              <option value="">All riders</option>
              {members.map((m: any) => (
                <option key={m.userId} value={m.userId}>
                  {m.name || m.email || m.userId}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>
    </>
  );
}
