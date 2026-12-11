"use client";

import React, { Suspense, useEffect, useMemo, useState } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  ArrowRight,
  Briefcase,
  Building2,
  Calendar,
  CheckCircle2,
  Clock,
  ExternalLink,
  Loader2,
  Mail,
  MapPin,
  MessageSquare,
  MoreHorizontal,
  Pencil,
  Phone,
  Plus,
  Search,
  Target,
  User,
  UserCheck,
  Users,
  X,
} from "lucide-react";

import { Button } from "../../../../components/ui/button";
import { Input } from "../../../../components/ui/input";
import {
  DEFAULT_COUNTRY_CODE,
  DEFAULT_DIAL_CODE,
  PhoneInput,
  formatPhoneSubmission,
  splitPhoneWithCountry,
} from "../../../../components/ui/phone-input";
import { CustomerAddressesSection } from "../../../../components/crm/CustomerAddressesSection";
import { DealFormModal } from "../../../../features/deals/components/DealFormModal";
import { LeadFormModal } from "../../../../features/leads/components/LeadFormModal";
import { TaskFormModal } from "../../../../features/tasks/components/TaskFormModal";
import {
  addPersonAddress,
  createPerson,
  deletePersonAddress,
  listPeoplePaginated,
  setDefaultPersonAddress,
  updatePerson,
  updatePersonAddress,
} from "../../../../features/people/people.api";
import { createContact } from "../../../../features/contacts/contact.api";
import { createActivity } from "../../../../features/activities/activity.api";
import { archiveCompany, listCompaniesPaginated, updateCompany } from "../../../../features/companies/company.api";
import { archivePerson } from "../../../../features/people/people.api";
import {
  Customer360Data,
  normalizeCustomer360Response,
} from "../../../../features/crm/customer-360.utils";
import { fetchCustomer360 } from "../../../../features/crm/customer-360.api";

const CUSTOMER_SOURCES = [
  "Social",
  "Instagram",
  "Facebook",
  "WhatsApp",
  "Google",
  "Website",
  "Referral",
  "Walk-in",
  "Ads",
  "Other",
] as const;

const toDateInput = (val?: string | null) => {
  if (!val) return "";
  const d = new Date(val);
  return Number.isNaN(d.getTime()) ? "" : d.toISOString().slice(0, 10);
};

function Customer360Content() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const queryClient = useQueryClient();

  const recordTypeParam = (searchParams.get("recordType") as "Person" | "Company") || "Person";
  const recordIdParam = searchParams.get("recordId") || searchParams.get("id") || "";

  const [activeTab, setActiveTab] = useState<"overview" | "sales" | "deals" | "leads" | "tasks" | "timeline">("overview");
  const [dealModalOpen, setDealModalOpen] = useState(false);
  const [leadModalOpen, setLeadModalOpen] = useState(false);
  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [addCustomerOpen, setAddCustomerOpen] = useState(false);
  const [editingPerson, setEditingPerson] = useState<any | null>(null);
  const [editingCompany, setEditingCompany] = useState<any | null>(null);
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const [showDeliveryReceipts, setShowDeliveryReceipts] = useState(false);
  const [noteText, setNoteText] = useState("");

  const [directoryType, setDirectoryType] = useState<"Person" | "Company">(recordTypeParam);
  const [directorySearch, setDirectorySearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [sourceFilter, setSourceFilter] = useState("ALL");
  const [activityFilter, setActivityFilter] = useState("ALL");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(24);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(directorySearch.trim());
    }, 300);
    return () => clearTimeout(timer);
  }, [directorySearch]);

  useEffect(() => {
    setPage(1);
  }, [directoryType, debouncedSearch, sourceFilter, activityFilter, pageSize]);

  const { data: peopleResponse, isLoading: isLoadingPeople } = useQuery({
    queryKey: [
      "crm-people",
      "paginated",
      { page, limit: pageSize, search: debouncedSearch, source: sourceFilter, activity: activityFilter },
    ],
    queryFn: () =>
      listPeoplePaginated({
        page,
        limit: pageSize,
        search: debouncedSearch || undefined,
        source: sourceFilter !== "ALL" ? sourceFilter : undefined,
        activity: activityFilter !== "ALL" ? activityFilter : undefined,
      }),
    enabled: !recordIdParam,
  });

  const { data: companiesResponse, isLoading: isLoadingCompanies } = useQuery({
    queryKey: ["crm-companies", "paginated", { page, limit: pageSize, search: debouncedSearch }],
    queryFn: () =>
      listCompaniesPaginated({
        page,
        limit: pageSize,
        search: debouncedSearch || undefined,
      }),
    enabled: !recordIdParam,
  });

  const peopleDirectory = peopleResponse?.data || [];
  const companiesDirectory = companiesResponse?.data || [];
  const activePagination =
    directoryType === "Person" ? peopleResponse?.pagination : companiesResponse?.pagination;

  const availableSources = useMemo(() => {
    return Array.from(
      new Set([
        ...CUSTOMER_SOURCES.filter((s) => s !== "Other"),
        ...peopleDirectory.map((p: any) => p.source?.trim()).filter((s): s is string => Boolean(s)),
      ]),
    );
  }, [peopleDirectory]);

  const filteredDirectoryItems = directoryType === "Person" ? peopleDirectory : companiesDirectory;

  const { data: customerData, isLoading, isError, error } = useQuery<Customer360Data>({
    queryKey: ["customer-360", recordTypeParam, recordIdParam],
    queryFn: async () => {
      if (!recordIdParam) throw new Error("No record selected");
      return fetchCustomer360(recordTypeParam, recordIdParam);
    },
    enabled: !!recordIdParam,
  });

  const handleOpenProfile = (type: "Person" | "Company", id: string) => {
    router.push(`/crm/customer-360?recordType=${type}&recordId=${encodeURIComponent(id)}`);
  };

  const addNoteMutation = useMutation({
    mutationFn: () =>
      createActivity({
        type: "NOTE",
        subject: "Customer note",
        description: noteText.trim(),
        relatedRecordType: recordTypeParam,
        relatedRecordId: recordIdParam,
      }),
    onSuccess: () => {
      setNoteText("");
      queryClient.invalidateQueries({ queryKey: ["customer-360", recordTypeParam, recordIdParam] });
    },
  });

  const markVisitedTodayMutation = useMutation({
    mutationFn: () => updatePerson(recordIdParam, { lastVisitAt: new Date().toISOString() }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["customer-360", "Person", recordIdParam] });
      queryClient.invalidateQueries({ queryKey: ["crm-people"] });
    },
  });

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = directorySearch.trim();
    if (!trimmed) return;
    if (filteredDirectoryItems.length === 1) {
      handleOpenProfile(directoryType, filteredDirectoryItems[0]._id);
      return;
    }
    if (/^[a-f\d]{24}$/i.test(trimmed)) {
      handleOpenProfile(directoryType, trimmed);
    }
  };

  if (!recordIdParam) {
    const isDirectoryLoading = directoryType === "Person" ? isLoadingPeople : isLoadingCompanies;

    return (
      <div className="space-y-6">
        {/* Directory Header */}
        <div className="rounded-xl border border-[#E4E4E7] bg-white p-6 shadow-xs dark:border-[#282B2E] dark:bg-[#17191B]">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3.5">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#EDF8F3] text-[#176B4D] dark:bg-[#15271F] dark:text-[#63B592]">
                <UserCheck className="h-6 w-6" />
              </div>
              <div>
                <h1 className="text-lg font-bold tracking-tight text-foreground">
                  Customers
                </h1>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Search, add, or open any customer or company to view chats, addresses, orders, and activity.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 relative">
              <Button
                size="sm"
                onClick={() => setAddCustomerOpen(true)}
                className="bg-[#176B4D] text-xs text-white hover:bg-[#12583F] dark:bg-[#208560]"
              >
                <Plus className="mr-1.5 h-3.5 w-3.5" /> Add Customer
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setMoreMenuOpen((prev) => !prev)}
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
                      setMoreMenuOpen(false);
                      router.push("/contacts");
                    }}
                    className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-left text-xs text-foreground hover:bg-[#F4F4F5] dark:hover:bg-[#25282B]"
                  >
                    <Phone className="h-3.5 w-3.5 text-muted-foreground" />
                    Phone Numbers &amp; Imports
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMoreMenuOpen(false);
                      router.push("/people");
                    }}
                    className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-left text-xs text-foreground hover:bg-[#F4F4F5] dark:hover:bg-[#25282B]"
                  >
                    <Users className="h-3.5 w-3.5 text-muted-foreground" />
                    Table View (People)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMoreMenuOpen(false);
                      router.push("/companies");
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
                onClick={() => setDirectoryType("Person")}
                className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                  directoryType === "Person"
                    ? "bg-[#176B4D] text-white shadow-xs dark:bg-[#208560]"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <User className="h-3.5 w-3.5" />
                Individuals ({peopleResponse?.pagination?.total ?? peopleDirectory.length})
              </button>
              <button
                type="button"
                onClick={() => setDirectoryType("Company")}
                className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                  directoryType === "Company"
                    ? "bg-[#176B4D] text-white shadow-xs dark:bg-[#208560]"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <Building2 className="h-3.5 w-3.5" />
                Companies ({companiesResponse?.pagination?.total ?? companiesDirectory.length})
              </button>
            </div>

            <div className="flex flex-1 flex-wrap items-center gap-2 lg:justify-end">
              {directoryType === "Person" && (
                <>
                  <select
                    value={sourceFilter}
                    onChange={(e) => setSourceFilter(e.target.value)}
                    className="h-9 rounded-md border border-[#E4E4E7] bg-[#FAFAFA] px-2.5 text-xs text-foreground dark:border-[#303438] dark:bg-[#121416]"
                  >
                    <option value="ALL">All Sources</option>
                    {availableSources.map((src) => (
                      <option key={src} value={src}>{src}</option>
                    ))}
                  </select>
                  <select
                    value={activityFilter}
                    onChange={(e) => setActivityFilter(e.target.value)}
                    className="h-9 rounded-md border border-[#E4E4E7] bg-[#FAFAFA] px-2.5 text-xs text-foreground dark:border-[#303438] dark:bg-[#121416]"
                  >
                    <option value="ALL">All Activity</option>
                    <option value="HAS_VISIT">Has Visit</option>
                    <option value="HAS_CONNECT">Has Connect</option>
                    <option value="HAS_ORDER">Has Order</option>
                  </select>
                </>
              )}
              <form onSubmit={handleSearchSubmit} className="relative flex-1 sm:max-w-xs">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  placeholder={
                    directoryType === "Person"
                      ? "Search name, phone, email, source..."
                      : "Search company by name or industry..."
                  }
                  value={directorySearch}
                  onChange={(e) => setDirectorySearch(e.target.value)}
                  className="h-9 border-[#E4E4E7] bg-[#FAFAFA] pl-9 text-xs dark:border-[#303438] dark:bg-[#121416]"
                />
              </form>
            </div>
          </div>
        </div>

        {/* Directory Cards Grid */}
        {isDirectoryLoading ? (
          <div className="rounded-xl border border-[#E4E4E7] bg-white p-12 text-center text-xs text-muted-foreground dark:border-[#282B2E] dark:bg-[#17191B]">
            Loading {directoryType === "Person" ? "customer people" : "companies"} directory…
          </div>
        ) : filteredDirectoryItems.length === 0 ? (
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
                <Button variant="outline" size="sm" onClick={() => setDirectorySearch("")} className="text-xs">
                  Clear search
                </Button>
              )}
              <Button
                size="sm"
                onClick={() => router.push(directoryType === "Person" ? "/people" : "/companies")}
                className="bg-[#176B4D] text-xs text-white hover:bg-[#12583F]"
              >
                Go to {directoryType === "Person" ? "People" : "Companies"}
              </Button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {filteredDirectoryItems.map((item: any) => {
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
                  onClick={() => handleOpenProfile(directoryType, item._id)}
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
                          {directoryType === "Person" && item.source ? item.source : directoryType === "Person" ? "Customer" : "Company"}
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
                          {item.lastConnectedAt && <span>Connect: {new Date(item.lastConnectedAt).toLocaleDateString()}</span>}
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
                        if (directoryType === "Person") {
                          setEditingPerson(item);
                        } else {
                          setEditingCompany(item);
                        }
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

        {activePagination && activePagination.total > 0 && (
          <div className="mt-5 flex flex-col gap-3 rounded-xl border border-[#E4E4E7] bg-white px-4 py-3 text-xs dark:border-[#282B2E] dark:bg-[#17191B] sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-3 text-muted-foreground">
              <span>
                Showing{" "}
                <strong className="text-foreground">
                  {(activePagination.page - 1) * activePagination.limit + 1}
                </strong>
                –
                <strong className="text-foreground">
                  {Math.min(activePagination.page * activePagination.limit, activePagination.total)}
                </strong>{" "}
                of <strong className="text-foreground">{activePagination.total}</strong>{" "}
                {directoryType === "Person" ? "customers" : "companies"}
              </span>
              <select
                value={pageSize}
                onChange={(e) => setPageSize(Number(e.target.value))}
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
                disabled={activePagination.page <= 1}
                onClick={() => {
                  setPage((p) => Math.max(1, p - 1));
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }}
                className="h-8 px-3 text-xs"
              >
                Previous
              </Button>
              <span className="px-2 text-xs font-medium text-foreground">
                Page {activePagination.page} of {activePagination.pages}
              </span>
              <Button
                variant="outline"
                size="sm"
                disabled={activePagination.page >= activePagination.pages}
                onClick={() => {
                  setPage((p) => Math.min(activePagination.pages, p + 1));
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }}
                className="h-8 px-3 text-xs"
              >
                Next
              </Button>
            </div>
          </div>
        )}

        {addCustomerOpen && (
          <AddCustomerModal
            onClose={() => setAddCustomerOpen(false)}
            onCreated={(personId) => {
              queryClient.invalidateQueries({ queryKey: ["crm-people"] });
              queryClient.invalidateQueries({ queryKey: ["contacts"] });
              setAddCustomerOpen(false);
              handleOpenProfile("Person", personId);
            }}
          />
        )}

        {editingPerson && (
          <EditCustomerModal
            person={editingPerson}
            onClose={() => setEditingPerson(null)}
            onUpdated={() => {
              queryClient.invalidateQueries({ queryKey: ["crm-people"] });
              queryClient.invalidateQueries({ queryKey: ["customer-360", "Person", editingPerson._id] });
            }}
          />
        )}

        {editingCompany && (
          <EditCompanyModal
            company={editingCompany}
            onClose={() => setEditingCompany(null)}
            onUpdated={() => {
              queryClient.invalidateQueries({ queryKey: ["crm-companies"] });
              queryClient.invalidateQueries({ queryKey: ["customer-360", "Company", editingCompany._id] });
            }}
          />
        )}
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="flex h-64 items-center justify-center text-xs text-muted-foreground">
        Loading Customer 360 profile…
      </div>
    );
  }

  if (isError || !customerData) {
    return (
      <div className="p-8 text-center">
        <p className="text-sm font-medium text-destructive">
          Failed to load customer profile.
        </p>
        <p className="mt-1 text-xs text-muted-foreground">
          {(error as Error)?.message || "Record not found or access denied."}
        </p>
        <Button
          onClick={() => router.push("/crm/customer-360")}
          variant="outline"
          size="sm"
          className="mt-4 text-xs"
        >
          <ArrowLeft className="mr-1.5 h-3.5 w-3.5" /> Back to Customer 360 Directory
        </Button>
      </div>
    );
  }

  const normalizedData = normalizeCustomer360Response(customerData, recordTypeParam);
  const { record, deals, leads, tasks, timeline, communication, sales } = normalizedData;

  const displayName =
    record?.name ||
    record?.displayName ||
    `${record?.firstName || ""} ${record?.lastName || ""}`.trim() ||
    "Customer";

  const primaryEmail =
    record?.email ||
    (Array.isArray(record?.emails) ? record.emails[0]?.email : undefined);

  const primaryPhone =
    record?.phone ||
    (Array.isArray(record?.phones) ? record.phones[0]?.phone : undefined);

  const companyName =
    record?.companyName ||
    (Array.isArray(normalizedData.linkedEntities?.companies)
      ? normalizedData.linkedEntities.companies[0]?.name
      : undefined);

  const friendlySource =
    record?.source === "contact_conversion" ? "WhatsApp" : record?.source || "";

  const allActivities = Array.isArray(timeline?.activities) ? timeline.activities : [];
  const isDeliveryReceipt = (act: any) =>
    /^Message status changed to (read|delivered|sent)$/i.test((act?.description || "").trim());
  const receiptCount = allActivities.filter(isDeliveryReceipt).length;
  const visibleActivities = showDeliveryReceipts
    ? allActivities
    : allActivities.filter((act: any) => !isDeliveryReceipt(act));

  return (
    <div className="space-y-5">
      {/* Header Profile Bar */}
      <div className="rounded-xl border border-[#E4E4E7] bg-white p-4 sm:p-5 shadow-xs dark:border-[#282B2E] dark:bg-[#17191B]">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3.5">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => router.push("/crm/customer-360")}
              className="h-8 w-8 rounded-lg p-0 text-muted-foreground hover:bg-[#F4F4F5] dark:hover:bg-[#202326]"
              aria-label="Back to Customers"
            >
              <ArrowLeft className="h-4 w-4" />
            </Button>
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#EDF8F3] text-lg font-bold text-[#176B4D] dark:bg-[#15271F] dark:text-[#63B592]">
              {displayName.charAt(0).toUpperCase()}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-lg font-bold text-foreground">{displayName}</h1>
                {friendlySource && (
                  <span className="rounded-full bg-[#EDF8F3] px-2.5 py-0.5 text-[11px] font-semibold text-[#176B4D] dark:bg-[#15271F] dark:text-[#63B592]">
                    {friendlySource}
                  </span>
                )}
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                {primaryPhone && (
                  <a href={`tel:${primaryPhone}`} className="inline-flex items-center gap-1 hover:text-foreground">
                    <Phone className="h-3 w-3 text-[#176B4D] dark:text-[#63B592]" /> {primaryPhone}
                  </a>
                )}
                {primaryEmail && (
                  <span className="inline-flex items-center gap-1">
                    <Mail className="h-3 w-3" /> {primaryEmail}
                  </span>
                )}
                {companyName && (
                  <span className="inline-flex items-center gap-1">
                    <Building2 className="h-3 w-3" /> {companyName}
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {communication?.conversations?.[0]?._id && (
              <Button
                onClick={() => router.push(`/inbox?conversationId=${encodeURIComponent(communication.conversations[0]._id)}`)}
                size="sm"
                className="bg-[#176B4D] text-xs text-white hover:bg-[#12583F] dark:bg-[#208560] dark:hover:bg-[#176B4D]"
              >
                <MessageSquare className="mr-1.5 h-3.5 w-3.5" /> Open WhatsApp Chat
              </Button>
            )}
            <Button
              onClick={() => {
                if (recordTypeParam === "Person") setEditingPerson(record);
                else setEditingCompany(record);
              }}
              size="sm"
              variant="outline"
              className="border-[#176B4D]/40 text-xs font-semibold text-[#176B4D] hover:bg-[#EDF8F3] dark:border-[#63B592]/40 dark:text-[#63B592]"
            >
              <Pencil className="mr-1 h-3.5 w-3.5" /> Edit
            </Button>
            <Button onClick={() => setDealModalOpen(true)} size="sm" variant="outline" className="text-xs">
              <Plus className="mr-1 h-3.5 w-3.5" /> Deal
            </Button>
            <Button onClick={() => setTaskModalOpen(true)} size="sm" variant="outline" className="text-xs">
              <Plus className="mr-1 h-3.5 w-3.5" /> Task
            </Button>
          </div>
        </div>
      </div>

      {/* 2-Column Customer Workspace */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Left Column: Customer Snapshot */}
        <div className="space-y-4 lg:col-span-4">
          {recordTypeParam === "Person" && (
            <div className="rounded-xl border border-[#E4E4E7] bg-white p-4 space-y-3 dark:border-[#282B2E] dark:bg-[#17191B]">
              <h3 className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Recent Activity
              </h3>
              <div className="divide-y divide-[#F4F4F5] dark:divide-[#25282B]">
                <div className="flex items-center justify-between py-2.5 first:pt-0">
                  <div>
                    <p className="text-xs font-medium text-foreground">Last Visit</p>
                    <p className="text-[11px] text-muted-foreground">
                      {record?.lastVisitAt ? new Date(record.lastVisitAt).toLocaleDateString() : "Not visited yet"}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={markVisitedTodayMutation.isPending}
                    onClick={() => markVisitedTodayMutation.mutate()}
                    className="rounded-md bg-[#EDF8F3] px-2.5 py-1 text-[11px] font-semibold text-[#176B4D] hover:bg-[#D7F0E5] dark:bg-[#15271F] dark:text-[#63B592]"
                  >
                    {markVisitedTodayMutation.isPending ? "Saving..." : "Visited Today"}
                  </button>
                </div>
                <div className="flex items-center justify-between py-2.5">
                  <p className="text-xs font-medium text-foreground">Last Message / Call</p>
                  <span className="text-xs font-semibold text-foreground">
                    {record?.lastConnectedAt || communication?.lastContactedAt
                      ? new Date(record?.lastConnectedAt || communication?.lastContactedAt).toLocaleDateString()
                      : "Not yet"}
                  </span>
                </div>
                <div className="flex items-center justify-between py-2.5 last:pb-0">
                  <p className="text-xs font-medium text-foreground">Last Order</p>
                  <span className="text-xs font-semibold text-foreground">
                    {record?.lastOrderAt || sales?.summary?.lastOrderAt
                      ? new Date(record?.lastOrderAt || sales?.summary?.lastOrderAt!).toLocaleDateString()
                      : "No orders yet"}
                  </span>
                </div>
              </div>
            </div>
          )}

          {recordTypeParam === "Person" && (
            <div className="rounded-xl border border-[#E4E4E7] bg-white p-4 space-y-2.5 dark:border-[#282B2E] dark:bg-[#17191B]">
              <div className="flex items-center justify-between">
                <h3 className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Saved Addresses
                </h3>
                <button
                  type="button"
                  onClick={() => setEditingPerson(record)}
                  className="text-[11px] font-semibold text-[#176B4D] hover:underline dark:text-[#63B592]"
                >
                  + Add / Edit
                </button>
              </div>
              {Array.isArray(record?.addresses) && record.addresses.length > 0 ? (
                <div className="space-y-2">
                  {record.addresses.map((addr: any, idx: number) => (
                    <div key={addr._id || idx} className="rounded-lg border border-[#E4E4E7] bg-[#FAFAFA] p-2.5 text-xs dark:border-[#282B2E] dark:bg-[#121416]">
                      <div className="flex items-center gap-1.5 font-semibold text-foreground">
                        <MapPin className="h-3.5 w-3.5 text-[#176B4D] dark:text-[#63B592]" />
                        <span>{addr.label || "Address"}</span>
                        {addr.isDefault && (
                          <span className="rounded bg-[#EDF8F3] px-1.5 py-0.5 text-[10px] text-[#176B4D]">Default</span>
                        )}
                      </div>
                      <p className="mt-1 text-[11px] text-muted-foreground">
                        {addr.formattedAddress || [addr.line1, addr.line2, addr.city, addr.postalCode].filter(Boolean).join(", ")}
                      </p>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-muted-foreground">No address saved yet.</p>
              )}
            </div>
          )}

          <div className="rounded-xl border border-[#E4E4E7] bg-white p-4 space-y-2 dark:border-[#282B2E] dark:bg-[#17191B]">
            <div className="flex items-center justify-between">
              <h3 className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Notes</h3>
              <button
                type="button"
                onClick={() => (recordTypeParam === "Person" ? setEditingPerson(record) : setEditingCompany(record))}
                className="text-[11px] font-semibold text-[#176B4D] hover:underline dark:text-[#63B592]"
              >
                Edit
              </button>
            </div>
            <p className="text-xs text-foreground whitespace-pre-wrap">
              {record?.notes?.trim() ? record.notes : <span className="text-muted-foreground">No notes added yet.</span>}
            </p>
          </div>
        </div>

        {/* Right Column: Stats, Quick Note & Clean Timeline */}
        <div className="space-y-4 lg:col-span-8">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-xl border border-[#E4E4E7] bg-white p-3.5 dark:border-[#282B2E] dark:bg-[#17191B]">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Total Sales</span>
              <p className="mt-1 text-lg font-bold text-foreground">₹{(sales?.summary?.totalInvoiced || 0).toLocaleString("en-IN")}</p>
              <p className="text-[11px] text-muted-foreground">₹{(sales?.summary?.totalPaid || 0).toLocaleString("en-IN")} paid</p>
            </div>
            <div className={`rounded-xl border p-3.5 ${
              (sales?.summary?.balanceDue || 0) > 0
                ? "border-amber-200 bg-amber-50/50 dark:border-amber-900/60 dark:bg-amber-950/20"
                : "border-[#E4E4E7] bg-white dark:border-[#282B2E] dark:bg-[#17191B]"
            }`}>
              <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Balance Due</span>
              <p className={`mt-1 text-lg font-bold ${
                (sales?.summary?.balanceDue || 0) > 0 ? "text-amber-700 dark:text-amber-400" : "text-foreground"
              }`}>
                ₹{(sales?.summary?.balanceDue || 0).toLocaleString("en-IN")}
              </p>
              <p className="text-[11px] text-muted-foreground">
                {sales?.invoices?.length || 0} {(sales?.invoices?.length || 0) === 1 ? "bill" : "bills"}
              </p>
            </div>
            <div className="rounded-xl border border-[#E4E4E7] bg-white p-3.5 dark:border-[#282B2E] dark:bg-[#17191B]">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Orders</span>
              <p className="mt-1 text-lg font-bold text-foreground">{sales?.summary?.totalOrders || 0}</p>
              <p className="text-[11px] text-muted-foreground">{deals?.openCount || 0} open deals</p>
            </div>
            <div className="rounded-xl border border-[#E4E4E7] bg-white p-3.5 dark:border-[#282B2E] dark:bg-[#17191B]">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Chats</span>
              <p className="mt-1 text-lg font-bold text-foreground">{communication?.conversations?.length || 0}</p>
              <p className="text-[11px] text-muted-foreground truncate">
                {communication?.lastContactedAt ? `Last ${new Date(communication.lastContactedAt).toLocaleDateString()}` : "No chats"}
              </p>
            </div>
          </div>

          {/* Tabs */}
          <div className="border-b border-[#E4E4E7] dark:border-[#282B2E]">
            <nav className="flex flex-wrap gap-x-6 gap-y-1">
              {[
                { id: "overview", label: `Activity (${visibleActivities.length})` },
                { id: "sales", label: `Orders & Bills (${(sales?.orders?.length || 0) + (sales?.invoices?.length || 0)})` },
                { id: "deals", label: `Deals (${deals?.items?.length || 0})` },
                { id: "leads", label: `Leads (${leads?.items?.length || 0})` },
                { id: "tasks", label: `Tasks (${tasks?.items?.length || 0})` },
              ].map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id as any)}
                  className={`pb-3 text-xs font-semibold border-b-2 transition-colors ${
                    activeTab === tab.id
                      ? "border-[#176B4D] text-[#176B4D] dark:border-[#63B592] dark:text-[#63B592]"
                      : "border-transparent text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </nav>
          </div>

          {/* Tab Content */}
          <div className="space-y-4">
            {activeTab === "overview" && (
              <div className="rounded-xl border border-[#E4E4E7] bg-white p-4 sm:p-5 dark:border-[#282B2E] dark:bg-[#17191B] space-y-4">
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!noteText.trim()) return;
                    addNoteMutation.mutate();
                  }}
                  className="flex gap-2"
                >
                  <Input
                    value={noteText}
                    onChange={(e) => setNoteText(e.target.value)}
                    placeholder="Write a quick note about this customer (e.g. Called, asked for pickup tomorrow)..."
                    className="h-9 flex-1 text-xs"
                  />
                  <Button
                    type="submit"
                    size="sm"
                    disabled={!noteText.trim() || addNoteMutation.isPending}
                    className="bg-[#176B4D] text-xs text-white hover:bg-[#12583F]"
                  >
                    {addNoteMutation.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : "Add Note"}
                  </Button>
                </form>

                <div className="flex items-center justify-between pt-1">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Customer History
                  </h3>
                  {receiptCount > 0 && (
                    <button
                      type="button"
                      onClick={() => setShowDeliveryReceipts((prev) => !prev)}
                      className="text-[11px] font-medium text-muted-foreground hover:text-foreground"
                    >
                      {showDeliveryReceipts
                        ? `Hide delivery receipts (${receiptCount})`
                        : `Show delivery receipts (${receiptCount})`}
                    </button>
                  )}
                </div>

                <div className="space-y-3">
                  {visibleActivities.length === 0 ? (
                    <p className="py-6 text-center text-xs text-muted-foreground">
                      No customer updates yet. Add a note above or open WhatsApp chat to get started.
                    </p>
                  ) : (
                    visibleActivities.map((act: any) => (
                      <div key={act._id || act.createdAt} className="flex items-start gap-3 border-b border-border/50 pb-3 last:border-0">
                        <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#EDF8F3] text-[#176B4D] dark:bg-[#15271F] dark:text-[#63B592]">
                          <Calendar className="h-3.5 w-3.5" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-medium text-foreground">
                            {act.description || act.subject || act.type}
                          </p>
                          <span className="text-[10px] text-muted-foreground">
                            {new Date(act.createdAt).toLocaleString()}
                          </span>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}

        {activeTab === "sales" && (
          <div className="space-y-4">
            {/* Unified Orders */}
            <div className="rounded-xl border border-[#E4E4E7] bg-white p-5 dark:border-[#282B2E] dark:bg-[#17191B]">
              <div className="flex items-center justify-between pb-3">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Orders ({sales?.orders?.length || 0})
                </h3>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => router.push("/sales/orders")}
                  className="h-7 text-xs"
                >
                  Open Orders <ExternalLink className="ml-1 h-3 w-3" />
                </Button>
              </div>
              <div className="space-y-2">
                {(sales?.orders || []).length === 0 ? (
                  <p className="py-5 text-center text-xs text-muted-foreground">No orders placed by this customer yet.</p>
                ) : (
                  sales.orders.map((order) => (
                    <div
                      key={`${order.kind}-${order._id}`}
                      onClick={() =>
                        router.push(order.kind === "LAUNDRY" ? "/laundry/orders" : "/sales/orders")
                      }
                      className="cursor-pointer flex items-center justify-between rounded-lg border border-[#E4E4E7] p-3 hover:bg-[#FAFAFA] dark:border-[#282B2E] dark:hover:bg-[#1D2022]"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-semibold text-foreground">{order.orderNumber}</span>
                          <span className="rounded bg-[#F4F4F5] px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground dark:bg-[#25282B]">
                            {order.kind === "LAUNDRY" ? "Laundry" : "Sales"}
                          </span>
                          <span className="rounded bg-[#EDF8F3] px-1.5 py-0.5 text-[10px] font-semibold text-[#176B4D] dark:bg-[#15271F] dark:text-[#63B592]">
                            {order.status}
                          </span>
                        </div>
                        <p className="mt-0.5 text-[11px] text-muted-foreground">
                          {new Date(order.createdAt).toLocaleDateString()}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-xs font-bold text-foreground">
                          {order.grandTotal !== null ? `₹${Number(order.grandTotal).toLocaleString("en-IN")}` : "Pending bill"}
                        </p>
                        {order.paymentStatus && (
                          <p className="text-[10px] text-muted-foreground">{order.paymentStatus}</p>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Invoices / Bills */}
            <div className="rounded-xl border border-[#E4E4E7] bg-white p-5 dark:border-[#282B2E] dark:bg-[#17191B]">
              <div className="flex items-center justify-between pb-3">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Bills &amp; Invoices ({sales?.invoices?.length || 0})
                </h3>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => router.push("/sales/invoices")}
                  className="h-7 text-xs"
                >
                  Open Invoices <ExternalLink className="ml-1 h-3 w-3" />
                </Button>
              </div>
              <div className="space-y-2">
                {(sales?.invoices || []).length === 0 ? (
                  <p className="py-5 text-center text-xs text-muted-foreground">No bills or invoices yet.</p>
                ) : (
                  sales.invoices.map((inv: any) => {
                    const due = Number(inv.balanceDue) || 0;
                    return (
                      <div
                        key={inv._id}
                        onClick={() => router.push("/sales/invoices")}
                        className="cursor-pointer flex items-center justify-between rounded-lg border border-[#E4E4E7] p-3 hover:bg-[#FAFAFA] dark:border-[#282B2E] dark:hover:bg-[#1D2022]"
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-semibold text-foreground">{inv.invoiceId}</span>
                            <span
                              className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                                due > 0
                                  ? "bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300"
                                  : "bg-[#EDF8F3] text-[#176B4D] dark:bg-[#15271F] dark:text-[#63B592]"
                              }`}
                            >
                              {due > 0 ? `₹${due.toLocaleString("en-IN")} Due` : "Paid"}
                            </span>
                          </div>
                          <p className="mt-0.5 text-[11px] text-muted-foreground">
                            {new Date(inv.createdAt).toLocaleDateString()}
                            {inv.dueDate ? ` • Due ${new Date(inv.dueDate).toLocaleDateString()}` : ""}
                          </p>
                        </div>
                        <p className="text-xs font-bold text-foreground">
                          ₹{(Number(inv.grandTotal) || 0).toLocaleString("en-IN")}
                        </p>
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            {/* Quotes & Payments (shown only when present) */}
            {((sales?.quotes?.length || 0) > 0 || (sales?.payments?.length || 0) > 0) && (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {(sales?.quotes?.length || 0) > 0 && (
                  <div className="rounded-xl border border-[#E4E4E7] bg-white p-4 dark:border-[#282B2E] dark:bg-[#17191B]">
                    <h4 className="pb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      Quotes ({sales.quotes.length})
                    </h4>
                    <div className="space-y-2">
                      {sales.quotes.map((q: any) => (
                        <div key={q._id} className="flex items-center justify-between text-xs border-b border-border/40 pb-1.5 last:border-0">
                          <div>
                            <span className="font-semibold text-foreground">{q.quoteId}</span>
                            <span className="ml-2 text-[10px] text-muted-foreground">{q.status}</span>
                          </div>
                          <span className="font-semibold">₹{(Number(q.grandTotal) || 0).toLocaleString("en-IN")}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
                {(sales?.payments?.length || 0) > 0 && (
                  <div className="rounded-xl border border-[#E4E4E7] bg-white p-4 dark:border-[#282B2E] dark:bg-[#17191B]">
                    <h4 className="pb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      Payments ({sales.payments.length})
                    </h4>
                    <div className="space-y-2">
                      {sales.payments.map((p: any) => (
                        <div key={p._id} className="flex items-center justify-between text-xs border-b border-border/40 pb-1.5 last:border-0">
                          <div>
                            <span className="font-semibold text-foreground">{p.method || "Payment"}</span>
                            <span className="ml-2 text-[10px] text-muted-foreground">
                              {new Date(p.createdAt).toLocaleDateString()}
                            </span>
                          </div>
                          <span className="font-semibold text-[#176B4D] dark:text-[#63B592]">
                            +₹{(Number(p.amount) || 0).toLocaleString("en-IN")}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {activeTab === "deals" && (
          <div className="rounded-xl border border-[#E4E4E7] bg-white p-5 dark:border-[#282B2E] dark:bg-[#17191B]">
            <div className="flex items-center justify-between pb-3">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Associated Deals</h3>
              <Button size="sm" onClick={() => setDealModalOpen(true)} className="h-7 text-xs">
                <Plus className="mr-1 h-3 w-3" /> Add Deal
              </Button>
            </div>
            <div className="space-y-2">
              {(deals?.items || []).length === 0 ? (
                <p className="py-6 text-center text-xs text-muted-foreground">No deals linked to this customer yet.</p>
              ) : (
                (deals?.items || []).map((deal: any) => (
                  <div
                    key={deal._id}
                    className="flex items-center justify-between rounded-lg border border-[#E4E4E7] p-3 hover:bg-[#FAFAFA] dark:border-[#282B2E] dark:hover:bg-[#1D2022]"
                  >
                    <div>
                      <p className="text-xs font-semibold text-foreground">{deal.title}</p>
                      <p className="text-[11px] text-muted-foreground">Status: {deal.status}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-xs font-bold text-foreground">
                        ${(deal.value || 0).toLocaleString()}
                      </p>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => router.push(`/deals?dealId=${deal._id}`)}
                        className="h-6 px-1.5 text-[11px] text-primary"
                      >
                        View <ExternalLink className="ml-1 h-2.5 w-2.5" />
                      </Button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {activeTab === "leads" && (
          <div className="rounded-xl border border-[#E4E4E7] bg-white p-5 dark:border-[#282B2E] dark:bg-[#17191B]">
            <div className="flex items-center justify-between pb-3">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Active Leads</h3>
              <Button size="sm" onClick={() => setLeadModalOpen(true)} className="h-7 text-xs">
                <Plus className="mr-1 h-3 w-3" /> Add Lead
              </Button>
            </div>
            <div className="space-y-2">
              {(leads?.items || []).length === 0 ? (
                <p className="py-6 text-center text-xs text-muted-foreground">No leads recorded for this customer.</p>
              ) : (
                (leads?.items || []).map((lead: any) => (
                  <div
                    key={lead._id}
                    className="flex items-center justify-between rounded-lg border border-[#E4E4E7] p-3 hover:bg-[#FAFAFA] dark:border-[#282B2E] dark:hover:bg-[#1D2022]"
                  >
                    <div>
                      <p className="text-xs font-semibold text-foreground">{lead.title}</p>
                      <span className="text-[11px] text-muted-foreground">Source: {lead.leadSource || "Direct"} • Status: {lead.status}</span>
                    </div>
                    {lead.value ? (
                      <span className="text-xs font-bold text-foreground">${lead.value.toLocaleString()}</span>
                    ) : null}
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {activeTab === "tasks" && (
          <div className="rounded-xl border border-[#E4E4E7] bg-white p-5 dark:border-[#282B2E] dark:bg-[#17191B]">
            <div className="flex items-center justify-between pb-3">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Customer Tasks</h3>
              <Button size="sm" onClick={() => setTaskModalOpen(true)} className="h-7 text-xs">
                <Plus className="mr-1 h-3 w-3" /> Add Task
              </Button>
            </div>
            <div className="space-y-2">
              {(tasks?.items || []).length === 0 ? (
                <p className="py-6 text-center text-xs text-muted-foreground">No tasks scheduled for this customer.</p>
              ) : (
                (tasks?.items || []).map((t: any) => (
                  <div
                    key={t._id}
                    className="flex items-center justify-between rounded-lg border border-[#E4E4E7] p-3 hover:bg-[#FAFAFA] dark:border-[#282B2E] dark:hover:bg-[#1D2022]"
                  >
                    <div className="flex items-center gap-2.5">
                      <CheckCircle2 className="h-4 w-4 text-muted-foreground" />
                      <div>
                        <p className="text-xs font-semibold text-foreground">{t.title}</p>
                        <p className="text-[11px] text-muted-foreground">
                          Priority: {t.priority} {t.dueAt ? `• Due: ${new Date(t.dueAt).toLocaleDateString()}` : ""}
                        </p>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}
          </div>
        </div>
      </div>

      {/* Creation Modals Pre-populated with Customer Context */}
      {dealModalOpen && (
        <DealFormModal
          isOpen={dealModalOpen}
          onClose={() => setDealModalOpen(false)}
          defaultPrimaryPersonId={normalizedData.recordType === "Person" ? recordIdParam : null}
          defaultCompanyId={normalizedData.recordType === "Company" ? recordIdParam : record?.companyId || null}
          defaultTitle={`Deal for ${displayName}`}
        />
      )}

      {leadModalOpen && (
        <LeadFormModal
          isOpen={leadModalOpen}
          onClose={() => setLeadModalOpen(false)}
          defaultPrimaryPersonId={normalizedData.recordType === "Person" ? recordIdParam : null}
          defaultCompanyId={normalizedData.recordType === "Company" ? recordIdParam : record?.companyId || null}
          defaultTitle={`Lead for ${displayName}`}
        />
      )}

      {taskModalOpen && (
        <TaskFormModal
          isOpen={taskModalOpen}
          onClose={() => setTaskModalOpen(false)}
          defaultLinkedRecord={{
            recordId: recordIdParam,
            recordType: normalizedData.recordType === "Person" ? "Person" : "Company",
          }}
        />
      )}
      {editingPerson && (
        <EditCustomerModal
          person={editingPerson}
          fallbackLastConnectedAt={communication?.lastContactedAt}
          onClose={() => setEditingPerson(null)}
          onUpdated={() => {
            queryClient.invalidateQueries({ queryKey: ["customer-360", "Person", recordIdParam] });
            queryClient.invalidateQueries({ queryKey: ["crm-people"] });
          }}
          onArchived={() => {
            queryClient.invalidateQueries({ queryKey: ["crm-people"] });
            setEditingPerson(null);
            router.push("/crm/customer-360");
          }}
        />
      )}

      {editingCompany && (
        <EditCompanyModal
          company={editingCompany}
          onClose={() => setEditingCompany(null)}
          onUpdated={() => {
            queryClient.invalidateQueries({ queryKey: ["customer-360", "Company", recordIdParam] });
            queryClient.invalidateQueries({ queryKey: ["crm-companies"] });
          }}
          onArchived={() => {
            queryClient.invalidateQueries({ queryKey: ["crm-companies"] });
            setEditingCompany(null);
            router.push("/crm/customer-360");
          }}
        />
      )}
    </div>
  );
}

export default function Customer360Page() {
  return (
    <Suspense fallback={<div className="p-8 text-xs text-muted-foreground">Loading Customers…</div>}>
      <Customer360Content />
    </Suspense>
  );
}

function AddCustomerModal({
  onClose,
  onCreated,
}: {
  onClose: () => void;
  onCreated: (personId: string) => void;
}) {
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [phone, setPhone] = useState("");
  const [phoneCountryCode, setPhoneCountryCode] = useState(DEFAULT_COUNTRY_CODE);
  const [phoneDialCode, setPhoneDialCode] = useState(DEFAULT_DIAL_CODE);
  const [email, setEmail] = useState("");
  const [source, setSource] = useState("");
  const [addressLine1, setAddressLine1] = useState("");
  const [city, setCity] = useState("");
  const [error, setError] = useState("");

  const createMutation = useMutation({
    mutationFn: async () => {
      const f = firstName.trim();
      const l = lastName.trim();
      const displayName = `${f} ${l}`.trim();
      const formattedPhone = formatPhoneSubmission(phone, phoneCountryCode, phoneDialCode);
      const phones = formattedPhone.e164
        ? [
            {
              phone: formattedPhone.e164,
              countryCode: formattedPhone.countryCode,
              dialCode: formattedPhone.dialCode,
              label: "mobile",
              primary: true,
            },
          ]
        : [];
      const emails = email.trim() ? [{ email: email.trim().toLowerCase(), label: "work", primary: true }] : [];
      const addresses = addressLine1.trim()
        ? [{ label: "Home", line1: addressLine1.trim(), city: city.trim(), country: "IN", isDefault: true }]
        : [];

      const person = await createPerson({
        firstName: f,
        lastName: l,
        displayName,
        phones,
        emails,
        addresses,
        source: source.trim() || undefined,
      });

      if (formattedPhone.e164) {
        try {
          await createContact({
            countryCode: formattedPhone.countryCode,
            dialCode: formattedPhone.dialCode,
            displayName,
            email: email.trim() || undefined,
            phoneNumber: formattedPhone.e164,
            phoneNumberE164: formattedPhone.e164,
            waId: formattedPhone.waId,
          });
        } catch {
          // Best-effort: Contact may already exist or phone may be non-WhatsApp
        }
      }

      return person._id;
    },
    onSuccess: (personId) => onCreated(personId),
    onError: (err: any) => setError(err?.response?.data?.message || err?.message || "Failed to add customer"),
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (!firstName.trim() && !lastName.trim()) {
      setError("Please enter the customer's name.");
      return;
    }
    createMutation.mutate();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
      <div className="w-full max-w-md rounded-2xl border border-[#E4E4E7] bg-white shadow-2xl dark:border-[#282B2E] dark:bg-[#17191B]">
        <div className="flex items-center justify-between border-b border-[#E4E4E7] p-4 dark:border-[#282B2E]">
          <div>
            <h3 className="text-sm font-semibold text-foreground">Add Customer</h3>
            <p className="text-[11px] text-muted-foreground">Creates customer profile &amp; WhatsApp contact in one step</p>
          </div>
          <button type="button" onClick={onClose} className="rounded-lg p-1 text-muted-foreground hover:bg-[#F4F4F5] dark:hover:bg-[#25282B]">
            <X className="h-4 w-4" />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="space-y-3 p-4">
          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
              {error}
            </div>
          )}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-foreground">First Name *</label>
              <Input value={firstName} onChange={(e) => setFirstName(e.target.value)} placeholder="e.g. Riya" className="h-9 text-xs" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-foreground">Last Name</label>
              <Input value={lastName} onChange={(e) => setLastName(e.target.value)} placeholder="e.g. Shah" className="h-9 text-xs" />
            </div>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-foreground">Phone / WhatsApp</label>
              <PhoneInput
                countryCode={phoneCountryCode}
                dialCode={phoneDialCode}
                inputClassName="h-9 text-xs"
                onChange={(next) => {
                  setPhone(next.phone);
                  setPhoneCountryCode(next.countryCode);
                  setPhoneDialCode(next.dialCode);
                }}
                placeholder="98765 43210"
                selectClassName="h-9 px-2 text-xs"
                value={phone}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-foreground">Email</label>
              <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="riya@example.com" className="h-9 text-xs" />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-foreground">How did they reach us? (Source)</label>
            <select
              value={(CUSTOMER_SOURCES as readonly string[]).includes(source) ? source : source ? "Other" : ""}
              onChange={(e) => setSource(e.target.value === "Other" ? "" : e.target.value)}
              className="h-9 w-full rounded-md border border-[#E4E4E7] bg-white px-2.5 text-xs text-foreground dark:border-[#303438] dark:bg-[#121416]"
            >
              <option value="">Select source...</option>
              {CUSTOMER_SOURCES.map((opt) => (
                <option key={opt} value={opt}>{opt}</option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-foreground">Address (Optional)</label>
              <Input value={addressLine1} onChange={(e) => setAddressLine1(e.target.value)} placeholder="Street / Area" className="h-9 text-xs" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-foreground">City</label>
              <Input value={city} onChange={(e) => setCity(e.target.value)} placeholder="Mumbai" className="h-9 text-xs" />
            </div>
          </div>
          <div className="flex justify-end gap-2 border-t border-[#E4E4E7] pt-3 dark:border-[#282B2E]">
            <Button type="button" variant="outline" size="sm" onClick={onClose} className="text-xs">Cancel</Button>
            <Button type="submit" size="sm" disabled={createMutation.isPending} className="bg-[#176B4D] text-xs text-white hover:bg-[#12583F]">
              {createMutation.isPending ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : <Plus className="mr-1.5 h-3.5 w-3.5" />}
              Save Customer
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}

function EditCustomerModal({
  person,
  fallbackLastConnectedAt,
  onClose,
  onUpdated,
  onArchived,
}: {
  person: any;
  fallbackLastConnectedAt?: string | null;
  onClose: () => void;
  onUpdated: () => void;
  onArchived?: () => void;
}) {
  const nameParts = (person.displayName || "").trim().split(/\s+/).filter(Boolean);
  const initialFirst = person.firstName?.trim() || nameParts[0] || "";
  const initialLast = person.lastName?.trim() || (nameParts.length > 1 ? nameParts.slice(1).join(" ") : "");
  const initialSource = person.source === "contact_conversion" ? "WhatsApp" : person.source || "";

  const [firstName, setFirstName] = useState(initialFirst);
  const [lastName, setLastName] = useState(initialLast);
  const initialSplit = splitPhoneWithCountry(
    person.phones?.[0]?.phone,
    person.phones?.[0]?.countryCode,
    person.phones?.[0]?.dialCode,
  );
  const [phone, setPhone] = useState(initialSplit.nationalNumber);
  const [phoneCountryCode, setPhoneCountryCode] = useState(initialSplit.countryCode);
  const [phoneDialCode, setPhoneDialCode] = useState(initialSplit.dialCode);
  const [email, setEmail] = useState(person.emails?.[0]?.email || "");
  const [source, setSource] = useState(initialSource);
  const [lastVisitAt, setLastVisitAt] = useState(toDateInput(person.lastVisitAt));
  const [lastConnectedAt, setLastConnectedAt] = useState(
    toDateInput(person.lastConnectedAt || fallbackLastConnectedAt),
  );
  const [notes, setNotes] = useState(person.notes || "");
  const [error, setError] = useState("");

  const todayStr = () => new Date().toISOString().slice(0, 10);
  const yesterdayStr = () => new Date(Date.now() - 86400000).toISOString().slice(0, 10);

  const isPresetSource = (CUSTOMER_SOURCES as readonly string[]).includes(source);
  const sourceSelectVal = !source ? "" : isPresetSource ? source : "Other";

  const updateMutation = useMutation({
    mutationFn: async () => {
      const f = firstName.trim();
      const l = lastName.trim();
      const formattedPhone = formatPhoneSubmission(phone, phoneCountryCode, phoneDialCode);
      return updatePerson(person._id, {
        firstName: f,
        lastName: l,
        displayName: `${f} ${l}`.trim() || person.displayName,
        phones: formattedPhone.e164
          ? [
              {
                phone: formattedPhone.e164,
                countryCode: formattedPhone.countryCode,
                dialCode: formattedPhone.dialCode,
                label: "mobile",
                primary: true,
              },
            ]
          : [],
        emails: email.trim() ? [{ email: email.trim().toLowerCase(), label: "work", primary: true }] : [],
        source: source.trim(),
        lastVisitAt: lastVisitAt ? new Date(lastVisitAt).toISOString() : null,
        lastConnectedAt: lastConnectedAt ? new Date(lastConnectedAt).toISOString() : null,
        notes: notes.trim(),
      });
    },
    onSuccess: () => {
      onUpdated();
      onClose();
    },
    onError: (err: any) => setError(err?.response?.data?.message || err?.message || "Failed to update customer"),
  });

  const archiveMutation = useMutation({
    mutationFn: () => archivePerson(person._id),
    onSuccess: () => {
      if (onArchived) onArchived();
      else {
        onUpdated();
        onClose();
      }
    },
    onError: (err: any) => setError(err?.response?.data?.message || err?.message || "Failed to remove customer"),
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
      <div className="flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-[#E4E4E7] bg-white shadow-2xl dark:border-[#282B2E] dark:bg-[#17191B]">
        <div className="flex items-center justify-between border-b border-[#E4E4E7] p-4 dark:border-[#282B2E]">
          <div>
            <h3 className="text-sm font-semibold text-foreground">Edit Customer</h3>
            <p className="text-[11px] text-muted-foreground">Update name, phone, source, visit/connect dates, or address</p>
          </div>
          <button type="button" onClick={onClose} className="rounded-lg p-1 text-muted-foreground hover:bg-[#F4F4F5] dark:hover:bg-[#25282B]">
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="flex-1 space-y-4 overflow-y-auto p-4">
          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
              {error}
            </div>
          )}
          <div className="rounded-xl border border-[#E4E4E7] bg-[#FAFAFA] p-3.5 space-y-3 dark:border-[#282B2E] dark:bg-[#121416]">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">1. Basic Details</p>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-foreground">First Name</label>
                <Input value={firstName} onChange={(e) => setFirstName(e.target.value)} placeholder="e.g. Kunal" className="h-9 bg-white text-xs dark:bg-[#17191B]" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-foreground">Last Name</label>
                <Input value={lastName} onChange={(e) => setLastName(e.target.value)} placeholder="e.g. Singh" className="h-9 bg-white text-xs dark:bg-[#17191B]" />
              </div>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-foreground">Phone / WhatsApp</label>
                <PhoneInput
                  countryCode={phoneCountryCode}
                  dialCode={phoneDialCode}
                  inputClassName="h-9 bg-white text-xs dark:bg-[#17191B]"
                  onChange={(next) => {
                    setPhone(next.phone);
                    setPhoneCountryCode(next.countryCode);
                    setPhoneDialCode(next.dialCode);
                  }}
                  placeholder="98765 43210"
                  selectClassName="h-9 bg-white px-2 text-xs dark:bg-[#17191B]"
                  value={phone}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-foreground">Email</label>
                <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@example.com" className="h-9 bg-white text-xs dark:bg-[#17191B]" />
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-[#E4E4E7] bg-[#FAFAFA] p-3.5 space-y-3 dark:border-[#282B2E] dark:bg-[#121416]">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">2. Source &amp; Recent Activity</p>
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-foreground">How did they reach us?</label>
              <select
                value={sourceSelectVal}
                onChange={(e) => {
                  const next = e.target.value;
                  setSource(next === "Other" ? (isPresetSource ? "" : source) : next);
                }}
                className="h-9 w-full rounded-md border border-[#E4E4E7] bg-white px-2.5 text-xs text-foreground dark:border-[#303438] dark:bg-[#17191B]"
              >
                <option value="">Select source...</option>
                {CUSTOMER_SOURCES.map((opt) => (
                  <option key={opt} value={opt}>{opt}</option>
                ))}
              </select>
              {(sourceSelectVal === "Other" || (source && !isPresetSource)) && (
                <Input value={source} onChange={(e) => setSource(e.target.value)} placeholder="Type custom source..." className="h-9 bg-white text-xs dark:bg-[#17191B]" />
              )}
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <div className="mb-1 flex items-center justify-between">
                  <label className="text-xs font-medium text-foreground">Last Visit</label>
                  <div className="flex items-center gap-1.5 text-[10px]">
                    <button type="button" onClick={() => setLastVisitAt(todayStr())} className="rounded bg-[#EDF8F3] px-1.5 py-0.5 font-semibold text-[#176B4D]">Today</button>
                    <button type="button" onClick={() => setLastVisitAt(yesterdayStr())} className="rounded bg-white px-1.5 py-0.5 font-medium text-muted-foreground border border-[#E4E4E7] dark:bg-[#17191B] dark:border-[#303438]">Yesterday</button>
                    {lastVisitAt && <button type="button" onClick={() => setLastVisitAt("")} className="text-muted-foreground hover:text-foreground">Clear</button>}
                  </div>
                </div>
                <Input type="date" value={lastVisitAt} onChange={(e) => setLastVisitAt(e.target.value)} className="h-9 bg-white text-xs dark:bg-[#17191B]" />
              </div>
              <div>
                <div className="mb-1 flex items-center justify-between">
                  <label className="text-xs font-medium text-foreground">Last Message / Call</label>
                  <div className="flex items-center gap-1.5 text-[10px]">
                    <button type="button" onClick={() => setLastConnectedAt(todayStr())} className="rounded bg-[#EDF8F3] px-1.5 py-0.5 font-semibold text-[#176B4D]">Today</button>
                    <button type="button" onClick={() => setLastConnectedAt(yesterdayStr())} className="rounded bg-white px-1.5 py-0.5 font-medium text-muted-foreground border border-[#E4E4E7] dark:bg-[#17191B] dark:border-[#303438]">Yesterday</button>
                    {lastConnectedAt && <button type="button" onClick={() => setLastConnectedAt("")} className="text-muted-foreground hover:text-foreground">Clear</button>}
                  </div>
                </div>
                <Input type="date" value={lastConnectedAt} onChange={(e) => setLastConnectedAt(e.target.value)} className="h-9 bg-white text-xs dark:bg-[#17191B]" />
              </div>
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-foreground">Notes</label>
            <Input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="e.g. Prefers evening pickup" className="h-9 text-xs" />
          </div>
          <div className="border-t border-[#E4E4E7] pt-3 dark:border-[#282B2E]">
            <CustomerAddressesSection
              addresses={person.addresses || []}
              onAdd={async (addr) => {
                await addPersonAddress(person._id, addr);
                onUpdated();
              }}
              onUpdate={async (addressId, addr) => {
                await updatePersonAddress(person._id, addressId, addr);
                onUpdated();
              }}
              onSetDefault={async (addressId) => {
                await setDefaultPersonAddress(person._id, addressId);
                onUpdated();
              }}
              onDelete={async (addressId) => {
                await deletePersonAddress(person._id, addressId);
                onUpdated();
              }}
            />
          </div>
        </div>
        <div className="flex items-center justify-between border-t border-[#E4E4E7] p-4 dark:border-[#282B2E]">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={archiveMutation.isPending}
            onClick={() => {
              if (window.confirm(`Remove ${person.displayName || "this customer"}?`)) {
                archiveMutation.mutate();
              }
            }}
            className="text-xs text-red-600 hover:bg-red-50 hover:text-red-700"
          >
            Remove Customer
          </Button>
          <div className="flex gap-2">
            <Button type="button" variant="outline" size="sm" onClick={onClose} className="text-xs">Cancel</Button>
            <Button
              type="button"
              size="sm"
              disabled={updateMutation.isPending}
              onClick={() => updateMutation.mutate()}
              className="bg-[#176B4D] text-xs text-white hover:bg-[#12583F]"
            >
              {updateMutation.isPending && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />}
              Save Changes
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

function EditCompanyModal({
  company,
  onClose,
  onUpdated,
  onArchived,
}: {
  company: any;
  onClose: () => void;
  onUpdated: () => void;
  onArchived?: () => void;
}) {
  const [name, setName] = useState(company.name || "");
  const [phone, setPhone] = useState(company.primaryPhone || "");
  const [email, setEmail] = useState(company.primaryEmail || "");
  const [industry, setIndustry] = useState(company.industry || "");
  const [city, setCity] = useState(company.city || "");
  const [address, setAddress] = useState(company.address || "");
  const [notes, setNotes] = useState(company.notes || "");
  const [error, setError] = useState("");

  const updateMutation = useMutation({
    mutationFn: () =>
      updateCompany(company._id, {
        name: name.trim(),
        primaryPhone: phone.trim() || null,
        primaryEmail: email.trim() || null,
        industry: industry.trim(),
        city: city.trim() || null,
        address: address.trim() || null,
        notes: notes.trim() || null,
      }),
    onSuccess: () => {
      onUpdated();
      onClose();
    },
    onError: (err: any) => setError(err?.response?.data?.message || err?.message || "Failed to update company"),
  });

  const archiveMutation = useMutation({
    mutationFn: () => archiveCompany(company._id),
    onSuccess: () => {
      if (onArchived) onArchived();
      else {
        onUpdated();
        onClose();
      }
    },
    onError: (err: any) => setError(err?.response?.data?.message || err?.message || "Failed to remove company"),
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
      <div className="w-full max-w-md rounded-2xl border border-[#E4E4E7] bg-white shadow-2xl dark:border-[#282B2E] dark:bg-[#17191B]">
        <div className="flex items-center justify-between border-b border-[#E4E4E7] p-4 dark:border-[#282B2E]">
          <div>
            <h3 className="text-sm font-semibold text-foreground">Edit Company</h3>
            <p className="text-[11px] text-muted-foreground">Update business name, phone, email, and address</p>
          </div>
          <button type="button" onClick={onClose} className="rounded-lg p-1 text-muted-foreground hover:bg-[#F4F4F5] dark:hover:bg-[#25282B]">
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="space-y-3 p-4">
          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
              {error}
            </div>
          )}
          <div>
            <label className="mb-1 block text-xs font-medium text-foreground">Company Name *</label>
            <Input value={name} onChange={(e) => setName(e.target.value)} className="h-9 text-xs" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-foreground">Phone</label>
              <Input value={phone} onChange={(e) => setPhone(e.target.value)} className="h-9 text-xs" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-foreground">Email</label>
              <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="h-9 text-xs" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-foreground">Business Type</label>
              <Input value={industry} onChange={(e) => setIndustry(e.target.value)} placeholder="e.g. Hotel, Retail" className="h-9 text-xs" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-foreground">City</label>
              <Input value={city} onChange={(e) => setCity(e.target.value)} className="h-9 text-xs" />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-foreground">Address</label>
            <Input value={address} onChange={(e) => setAddress(e.target.value)} className="h-9 text-xs" />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-foreground">Notes</label>
            <Input value={notes} onChange={(e) => setNotes(e.target.value)} className="h-9 text-xs" />
          </div>
        </div>
        <div className="flex items-center justify-between border-t border-[#E4E4E7] p-4 dark:border-[#282B2E]">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={archiveMutation.isPending}
            onClick={() => {
              if (window.confirm(`Remove ${company.name || "this company"}?`)) {
                archiveMutation.mutate();
              }
            }}
            className="text-xs text-red-600 hover:bg-red-50 hover:text-red-700"
          >
            Remove Company
          </Button>
          <div className="flex gap-2">
            <Button type="button" variant="outline" size="sm" onClick={onClose} className="text-xs">Cancel</Button>
            <Button
              type="button"
              size="sm"
              disabled={updateMutation.isPending || !name.trim()}
              onClick={() => updateMutation.mutate()}
              className="bg-[#176B4D] text-xs text-white hover:bg-[#12583F]"
            >
              {updateMutation.isPending && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />}
              Save Changes
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
