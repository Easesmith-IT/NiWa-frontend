"use client";

import { Search } from "lucide-react";

interface FilterTabDef {
  id: string;
  label: string;
  countKey?: string;
}

interface SalesOrdersToolbarProps {
  search: string;
  onSearchChange: (val: string) => void;
  searchPlaceholder: string;
  showDateRangeFilter: boolean;
  fromDate: string;
  onFromDateChange: (val: string) => void;
  toDate: string;
  onToDateChange: (val: string) => void;
  statusFilter: string;
  onStatusFilterChange: (id: string) => void;
  onResetFilters: () => void;
  filterTabs: FilterTabDef[];
  counts?: Record<string, number>;
}

export function SalesOrdersToolbar({
  search,
  onSearchChange,
  searchPlaceholder,
  showDateRangeFilter,
  fromDate,
  onFromDateChange,
  toDate,
  onToDateChange,
  statusFilter,
  onStatusFilterChange,
  onResetFilters,
  filterTabs,
  counts,
}: SalesOrdersToolbarProps) {
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col md:flex-row gap-3 justify-between items-stretch md:items-center">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            type="text"
            placeholder={searchPlaceholder}
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            className="w-full pl-9 pr-4 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-primary"
          />
        </div>

        {showDateRangeFilter && (
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <div className="flex items-center gap-1.5">
              <span className="text-slate-500 font-medium">From</span>
              <input
                type="date"
                aria-label="From date"
                value={fromDate}
                onChange={(e) => onFromDateChange(e.target.value)}
                className="h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
              />
            </div>
            <div className="flex items-center gap-1.5">
              <span className="text-slate-500 font-medium">To</span>
              <input
                type="date"
                aria-label="To date"
                value={toDate}
                onChange={(e) => onToDateChange(e.target.value)}
                className="h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
              />
            </div>
            {(search || fromDate || toDate || statusFilter !== "ALL") && (
              <button
                type="button"
                onClick={onResetFilters}
                className="h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 font-medium"
              >
                Reset
              </button>
            )}
          </div>
        )}
      </div>

      {/* Status Filter Tabs */}
      <div className="flex flex-wrap items-center gap-1.5 bg-slate-100 dark:bg-slate-800 p-1 rounded-lg text-xs font-medium w-fit max-w-full">
        {filterTabs.map((tab) => {
          const countVal = tab.countKey && counts ? counts[tab.countKey] : undefined;
          return (
            <button
              key={tab.id}
              onClick={() => onStatusFilterChange(tab.id)}
              className={`px-3 py-1.5 rounded-md transition-all inline-flex items-center gap-1.5 ${
                statusFilter === tab.id
                  ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm font-semibold"
                  : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
              }`}
            >
              <span>{tab.label}</span>
              {countVal !== undefined && (
                <span className="px-1.5 py-0.2 rounded-full text-[10px] font-bold bg-slate-200/80 dark:bg-slate-700 text-slate-700 dark:text-slate-200">
                  {countVal}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
