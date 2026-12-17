"use client";

import type { FormEvent } from "react";
import {
  ArrowRight,
  Building2,
  Mail,
  MoreHorizontal,
  Pencil,
  Phone,
  Plus,
  Search,
  User,
  UserCheck,
  Users,
} from "lucide-react";
import { Button } from "../../../components/ui/button";
import { Input } from "../../../components/ui/input";

interface Customer360DirectoryProps {
  directoryType: "Person" | "Company";
  onDirectoryTypeChange: (type: "Person" | "Company") => void;
  peopleTotal: number;
  companiesTotal: number;
  availableSources: string[];
  sourceFilter: string;
  onSourceFilterChange: (val: string) => void;
  activityFilter: string;
  onActivityFilterChange: (val: string) => void;
  directorySearch: string;
  onDirectorySearchChange: (val: string) => void;
  onSearchSubmit: (e: FormEvent) => void;
  moreMenuOpen: boolean;
  onToggleMoreMenu: () => void;
  onCloseMoreMenu: () => void;
  onNavigate: (path: string) => void;
  onOpenAddCustomer: () => void;
  isDirectoryLoading: boolean;
  items: any[];
  onOpenProfile: (type: "Person" | "Company", id: string) => void;
  onEditPerson: (person: any) => void;
  onEditCompany: (company: any) => void;
  pagination?: { page: number; limit: number; total: number; pages: number };
  pageSize: number;
  onPageSizeChange: (nextSize: number) => void;
  onPageChange: (updater: (prev: number) => number) => void;
}

export function Customer360Directory({
  directoryType,
  onDirectoryTypeChange,
  peopleTotal,
  companiesTotal,
  availableSources,
  sourceFilter,
  onSourceFilterChange,
  activityFilter,
  onActivityFilterChange,
  directorySearch,
  onDirectorySearchChange,
  onSearchSubmit,
  moreMenuOpen,
  onToggleMoreMenu,
  onCloseMoreMenu,
  onNavigate,
  onOpenAddCustomer,
  isDirectoryLoading,
  items,
  onOpenProfile,
  onEditPerson,
  onEditCompany,
  pagination,
  pageSize,
  onPageSizeChange,
  onPageChange,
}: Customer360DirectoryProps) {
  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-[#E4E4E7] bg-white p-6 shadow-xs dark:border-[#282B2E] dark:bg-[#17191B]">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3.5">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#EDF8F3] text-[#176B4D] dark:bg-[#15271F] dark:text-[#63B592]">
              <UserCheck className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-lg font-bold tracking-tight text-foreground">Customers</h1>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Search, add, or open any customer or company to view chats, addresses, orders, and activity.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 relative">
            <Button
              size="sm"
              onClick={onOpenAddCustomer}
              className="bg-[#176B4D] text-xs text-white hover:bg-[#12583F] dark:bg-[#208560]"
            >
              <Plus className="mr-1.5 h-3.5 w-3.5" /> Add Customer
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={onToggleMoreMenu}
              className="text-xs"
              aria-label="More customer tools"
            >
              <MoreHorizontal className="h-4 w-4" />
            </Button>
            {moreMenuOpen && (
              <div className="absolute right-0 top-10 z-30 w-52 rounded-lg border border-[#E4E4E7] bg-white p-1 shadow-lg dark:border-[#303438] dark:bg-[#17191B]">
                <button
                  type="button"
                  onClick={() => {
                    onCloseMoreMenu();
                    onNavigate("/contacts");
                  }}
                  className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-left text-xs text-foreground hover:bg-[#F4F4F5] dark:hover:bg-[#25282B]"
                >
                  <Phone className="h-3.5 w-3.5 text-muted-foreground" />
                  Phone Numbers &amp; Imports
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onCloseMoreMenu();
                    onNavigate("/people");
                  }}
                  className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-left text-xs text-foreground hover:bg-[#F4F4F5] dark:hover:bg-[#25282B]"
                >
                  <Users className="h-3.5 w-3.5 text-muted-foreground" />
                  Table View (People)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onCloseMoreMenu();
                    onNavigate("/companies");
                  }}
                  className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-left text-xs text-foreground hover:bg-[#F4F4F5] dark:hover:bg-[#25282B]"
                >
                  <Building2 className="h-3.5 w-3.5 text-muted-foreground" />
                  Manage Companies
                </button>
              </div>
            )}
          </div>
        </div>

        <div className="mt-5 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="inline-flex rounded-lg border border-[#E4E4E7] bg-[#FAFAFA] p-1 dark:border-[#303438] dark:bg-[#121416]">
            <button
              type="button"
              onClick={() => onDirectoryTypeChange("Person")}
              className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                directoryType === "Person"
                  ? "bg-[#176B4D] text-white shadow-xs dark:bg-[#208560]"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <User className="h-3.5 w-3.5" />
              Individuals ({peopleTotal})
            </button>
            <button
              type="button"
              onClick={() => onDirectoryTypeChange("Company")}
              className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                directoryType === "Company"
                  ? "bg-[#176B4D] text-white shadow-xs dark:bg-[#208560]"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <Building2 className="h-3.5 w-3.5" />
              Companies ({companiesTotal})
            </button>
          </div>

          <div className="flex flex-1 flex-wrap items-center gap-2 lg:justify-end">
            {directoryType === "Person" && (
              <>
                <select
                  value={sourceFilter}
                  onChange={(e) => onSourceFilterChange(e.target.value)}
                  className="h-9 rounded-md border border-[#E4E4E7] bg-[#FAFAFA] px-2.5 text-xs text-foreground dark:border-[#303438] dark:bg-[#121416]"
                >
                  <option value="ALL">All Sources</option>
                  {availableSources.map((src) => (
                    <option key={src} value={src}>
                      {src}
                    </option>
                  ))}
                </select>
                <select
                  value={activityFilter}
                  onChange={(e) => onActivityFilterChange(e.target.value)}
                  className="h-9 rounded-md border border-[#E4E4E7] bg-[#FAFAFA] px-2.5 text-xs text-foreground dark:border-[#303438] dark:bg-[#121416]"
                >
                  <option value="ALL">All Activity</option>
                  <option value="HAS_VISIT">Has Visit</option>
                  <option value="HAS_CONNECT">Has Connect</option>
                  <option value="HAS_ORDER">Has Order</option>
                </select>
              </>
            )}
            <form onSubmit={onSearchSubmit} className="relative flex-1 sm:max-w-xs">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder={
                  directoryType === "Person"
                    ? "Search name, phone, email, source..."
                    : "Search company by name or industry..."
                }
                value={directorySearch}
                onChange={(e) => onDirectorySearchChange(e.target.value)}
                className="h-9 border-[#E4E4E7] bg-[#FAFAFA] pl-9 text-xs dark:border-[#303438] dark:bg-[#121416]"
              />
            </form>
          </div>
        </div>
      </div>

      {isDirectoryLoading ? (
        <div className="rounded-xl border border-[#E4E4E7] bg-white p-12 text-center text-xs text-muted-foreground dark:border-[#282B2E] dark:bg-[#17191B]">
          Loading {directoryType === "Person" ? "customer people" : "companies"} directory…
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-xl border border-[#E4E4E7] bg-white p-12 text-center dark:border-[#282B2E] dark:bg-[#17191B]">
          <User className="mx-auto h-8 w-8 text-muted-foreground" />
          <p className="mt-3 text-sm font-semibold text-foreground">
            No {directoryType === "Person" ? "customers" : "companies"} matched your search
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            {directorySearch
              ? "Try clearing your search filter or switching tabs."
              : `Add your first ${directoryType.toLowerCase()} record to view their 360 profile.`}
          </p>
          <div className="mt-4 flex justify-center gap-2">
            {directorySearch && (
              <Button variant="outline" size="sm" onClick={() => onDirectorySearchChange("")} className="text-xs">
                Clear search
              </Button>
            )}
            <Button
              size="sm"
              onClick={() => onNavigate(directoryType === "Person" ? "/people" : "/companies")}
              className="bg-[#176B4D] text-xs text-white hover:bg-[#12583F]"
            >
              Go to {directoryType === "Person" ? "People" : "Companies"}
            </Button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((item: any) => {
            const title =
              directoryType === "Person"
                ? item.displayName || `${item.firstName || ""} ${item.lastName || ""}`.trim() || "Unnamed Person"
                : item.name || "Unnamed Company";
            const primaryEmail = directoryType === "Person" ? item.emails?.[0]?.email : undefined;
            const primaryPhone = directoryType === "Person" ? item.phones?.[0]?.phone : undefined;
            const subtitle =
              directoryType === "Person"
                ? item.jobTitle || item.department || "Customer"
                : item.industry || item.domain || "Company Account";

            return (
              <div
                key={item._id}
                onClick={() => onOpenProfile(directoryType, item._id)}
                className="group cursor-pointer flex flex-col justify-between rounded-xl border border-[#E4E4E7] bg-white p-4 text-left transition-all hover:border-[#176B4D]/60 hover:shadow-sm dark:border-[#282B2E] dark:bg-[#17191B] dark:hover:border-[#3B9B77]/60"
              >
                <div className="flex items-start gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EDF8F3] text-sm font-bold text-[#176B4D] dark:bg-[#15271F] dark:text-[#63B592]">
                    {title.charAt(0).toUpperCase()}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate text-sm font-semibold text-foreground group-hover:text-[#176B4D] dark:group-hover:text-[#63B592]">
                        {title}
                      </p>
                      <span className="shrink-0 rounded bg-[#F4F4F5] px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground dark:bg-[#25282B]">
                        {directoryType === "Person" && item.source
                          ? item.source
                          : directoryType === "Person"
                            ? "Customer"
                            : "Company"}
                      </span>
                    </div>
                    <p className="mt-0.5 truncate text-xs text-muted-foreground">{subtitle}</p>
                    <div className="mt-2 space-y-1 text-[11px] text-muted-foreground">
                      {primaryPhone && (
                        <div className="flex items-center gap-1.5 truncate">
                          <Phone className="h-3 w-3 shrink-0 text-[#176B4D] dark:text-[#63B592]" />
                          <span>{primaryPhone}</span>
                        </div>
                      )}
                      {primaryEmail && (
                        <div className="flex items-center gap-1.5 truncate">
                          <Mail className="h-3 w-3 shrink-0" />
                          <span className="truncate">{primaryEmail}</span>
                        </div>
                      )}
                    </div>
                    {directoryType === "Person" && (item.lastVisitAt || item.lastConnectedAt || item.lastOrderAt) && (
                      <div className="mt-2 flex flex-wrap gap-1.5 text-[10px] text-muted-foreground">
                        {item.lastVisitAt && <span>Visit: {new Date(item.lastVisitAt).toLocaleDateString()}</span>}
                        {item.lastConnectedAt && (
                          <span>Connect: {new Date(item.lastConnectedAt).toLocaleDateString()}</span>
                        )}
                        {item.lastOrderAt && <span>Order: {new Date(item.lastOrderAt).toLocaleDateString()}</span>}
                      </div>
                    )}
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-[#F4F4F5] pt-2.5 text-xs dark:border-[#25282B]">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      if (directoryType === "Person") onEditPerson(item);
                      else onEditCompany(item);
                    }}
                    className="inline-flex items-center gap-1 rounded-md border border-[#E4E4E7] bg-[#FAFAFA] px-2.5 py-1 text-[11px] font-semibold text-foreground hover:bg-[#EDF8F3] hover:text-[#176B4D] dark:border-[#303438] dark:bg-[#121416] dark:hover:bg-[#15271F] dark:hover:text-[#63B592]"
                  >
                    <Pencil className="h-3 w-3" /> Edit
                  </button>
                  <span className="inline-flex items-center gap-1 font-semibold text-[#176B4D] dark:text-[#63B592]">
                    Open Profile
                    <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {pagination && pagination.total > 0 && (
        <div className="mt-5 flex flex-col gap-3 rounded-xl border border-[#E4E4E7] bg-white px-4 py-3 text-xs dark:border-[#282B2E] dark:bg-[#17191B] sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-3 text-muted-foreground">
            <span>
              Showing{" "}
              <strong className="text-foreground">
                {(pagination.page - 1) * pagination.limit + 1}
              </strong>
              –
              <strong className="text-foreground">
                {Math.min(pagination.page * pagination.limit, pagination.total)}
              </strong>{" "}
              of <strong className="text-foreground">{pagination.total}</strong>{" "}
              {directoryType === "Person" ? "customers" : "companies"}
            </span>
            <select
              value={pageSize}
              onChange={(e) => onPageSizeChange(Number(e.target.value))}
              aria-label="Items per page"
              className="h-8 rounded-md border border-[#E4E4E7] bg-[#FAFAFA] px-2 text-xs text-foreground dark:border-[#303438] dark:bg-[#121416]"
            >
              <option value={24}>24 per page</option>
              <option value={48}>48 per page</option>
              <option value={96}>96 per page</option>
            </select>
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={pagination.page <= 1}
              onClick={() => {
                onPageChange((p) => Math.max(1, p - 1));
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
              className="h-8 px-3 text-xs"
            >
              Previous
            </Button>
            <span className="px-2 text-xs font-medium text-foreground">
              Page {pagination.page} of {pagination.pages}
            </span>
            <Button
              variant="outline"
              size="sm"
              disabled={pagination.page >= pagination.pages}
              onClick={() => {
                onPageChange((p) => Math.min(pagination.pages, p + 1));
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
              className="h-8 px-3 text-xs"
            >
              Next
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
