"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { formatPhoneSubmission } from "../../components/ui/phone-input";
import { createActivity } from "../activities/activity.api";
import { archiveCompany, listCompaniesPaginated, updateCompany } from "../companies/company.api";
import { createContact } from "../contacts/contact.api";
import {
  addPersonAddress,
  archivePerson,
  createPerson,
  deletePersonAddress,
  listPeoplePaginated,
  setDefaultPersonAddress,
  updatePerson,
  updatePersonAddress,
} from "../people/people.api";
import { fetchCustomer360 } from "./customer-360.api";
import {
  buildAvailableCustomerSources,
  deriveCustomerProfileSummary,
  isDeliveryReceiptActivity,
  normalizeCustomer360Response,
  type Customer360Data,
} from "./customer-360.utils";

export type Customer360Tab = "overview" | "sales" | "deals" | "leads" | "tasks" | "timeline";

export function useCustomer360Orchestration() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const queryClient = useQueryClient();

  const recordTypeParam = (searchParams.get("recordType") as "Person" | "Company") || "Person";
  const recordIdParam = searchParams.get("recordId") || searchParams.get("id") || "";

  const [activeTab, setActiveTab] = useState<Customer360Tab>("overview");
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
    const timer = setTimeout(() => setDebouncedSearch(directorySearch.trim()), 300);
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

  const availableSources = useMemo(
    () => buildAvailableCustomerSources(peopleDirectory),
    [peopleDirectory],
  );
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

  const createCustomerProfile = async (input: {
    firstName: string;
    lastName: string;
    phone: string;
    phoneCountryCode: string;
    phoneDialCode: string;
    email: string;
    source: string;
    addressLine1: string;
    city: string;
  }) => {
    const f = input.firstName.trim();
    const l = input.lastName.trim();
    const displayName = `${f} ${l}`.trim();
    const formattedPhone = formatPhoneSubmission(
      input.phone,
      input.phoneCountryCode,
      input.phoneDialCode,
    );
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
    const emails = input.email.trim()
      ? [{ email: input.email.trim().toLowerCase(), label: "work", primary: true }]
      : [];
    const addresses = input.addressLine1.trim()
      ? [{ label: "Home", line1: input.addressLine1.trim(), city: input.city.trim(), country: "IN", isDefault: true }]
      : [];

    const person = await createPerson({
      firstName: f,
      lastName: l,
      displayName,
      phones,
      emails,
      addresses,
      source: input.source.trim() || undefined,
    });

    if (formattedPhone.e164) {
      try {
        await createContact({
          countryCode: formattedPhone.countryCode,
          dialCode: formattedPhone.dialCode,
          displayName,
          email: input.email.trim() || undefined,
          phoneNumber: formattedPhone.e164,
          phoneNumberE164: formattedPhone.e164,
          waId: formattedPhone.waId,
        });
      } catch {
        // Best-effort
      }
    }

    return person._id;
  };

  const updatePersonProfile = async (
    personId: string,
    fallbackDisplayName: string,
    input: {
      firstName: string;
      lastName: string;
      phone: string;
      phoneCountryCode: string;
      phoneDialCode: string;
      email: string;
      source: string;
      lastVisitAt: string;
      lastConnectedAt: string;
      notes: string;
    },
  ) => {
    const f = input.firstName.trim();
    const l = input.lastName.trim();
    const formattedPhone = formatPhoneSubmission(
      input.phone,
      input.phoneCountryCode,
      input.phoneDialCode,
    );
    return updatePerson(personId, {
      firstName: f,
      lastName: l,
      displayName: `${f} ${l}`.trim() || fallbackDisplayName,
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
      emails: input.email.trim()
        ? [{ email: input.email.trim().toLowerCase(), label: "work", primary: true }]
        : [],
      source: input.source.trim(),
      lastVisitAt: input.lastVisitAt ? new Date(input.lastVisitAt).toISOString() : null,
      lastConnectedAt: input.lastConnectedAt ? new Date(input.lastConnectedAt).toISOString() : null,
      notes: input.notes.trim(),
    });
  };

  const normalizedData = useMemo(
    () => (customerData ? normalizeCustomer360Response(customerData, recordTypeParam) : null),
    [customerData, recordTypeParam],
  );
  const profileSummary = useMemo(
    () => (normalizedData ? deriveCustomerProfileSummary(normalizedData) : null),
    [normalizedData],
  );
  const visibleActivities = useMemo(() => {
    if (!profileSummary) return [];
    return showDeliveryReceipts
      ? profileSummary.allActivities
      : profileSummary.allActivities.filter((act) => !isDeliveryReceiptActivity(act));
  }, [profileSummary, showDeliveryReceipts]);

  return {
    router,
    queryClient,
    recordTypeParam,
    recordIdParam,
    activeTab,
    setActiveTab,
    dealModalOpen,
    setDealModalOpen,
    leadModalOpen,
    setLeadModalOpen,
    taskModalOpen,
    setTaskModalOpen,
    addCustomerOpen,
    setAddCustomerOpen,
    editingPerson,
    setEditingPerson,
    editingCompany,
    setEditingCompany,
    moreMenuOpen,
    setMoreMenuOpen,
    showDeliveryReceipts,
    setShowDeliveryReceipts,
    noteText,
    setNoteText,
    directoryType,
    setDirectoryType,
    directorySearch,
    setDirectorySearch,
    sourceFilter,
    setSourceFilter,
    activityFilter,
    setActivityFilter,
    page,
    setPage,
    pageSize,
    setPageSize,
    peopleTotal: peopleResponse?.pagination?.total ?? peopleDirectory.length,
    companiesTotal: companiesResponse?.pagination?.total ?? companiesDirectory.length,
    activePagination,
    availableSources,
    filteredDirectoryItems,
    isDirectoryLoading: directoryType === "Person" ? isLoadingPeople : isLoadingCompanies,
    customerData,
    normalizedData,
    profileSummary,
    visibleActivities,
    isLoading,
    isError,
    error,
    handleOpenProfile,
    handleSearchSubmit,
    addNoteMutation,
    markVisitedTodayMutation,
    createCustomerProfile,
    updatePersonProfile,
    archivePersonProfile: archivePerson,
    addPersonAddress,
    updatePersonAddress,
    setDefaultPersonAddress,
    deletePersonAddress,
    updateCompanyProfile: updateCompany,
    archiveCompanyProfile: archiveCompany,
  };
}
