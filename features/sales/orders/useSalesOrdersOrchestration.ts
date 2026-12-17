"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { DEFAULT_COUNTRY_CODE, DEFAULT_DIAL_CODE, formatPhoneSubmission } from "components/ui/phone-input";
import { createPersonFromContact, listContacts } from "features/contacts/contact.api";
import type { ContactRecord } from "features/contacts/contact.types";
import { getLaundrySettings } from "features/laundry/laundry-api";
import { apiClient } from "lib/api/api-client";
import { crmFieldsApi, type CrmFieldDefinition } from "lib/api/crm-fields-api";
import { getLocations } from "lib/api/inventory-api";
import { productsApi, type ProductItem } from "lib/api/products-api";
import { queryKeys } from "lib/api/query-keys";
import {
  cancelSalesOrder,
  confirmSalesOrder,
  createSalesOrder,
  fulfillSalesOrder,
  getCurrencies,
  getInvoiceSettings,
  getSalesOrders,
  type SalesOrderItem,
} from "lib/api/sales-api";
import { useWorkspace } from "lib/workspace/workspace-context";
import { useWorkspaceExperience } from "lib/workspace/use-workspace-experience";
import { useWorkspaceModules } from "lib/workspace/use-workspace-modules";
import { resolveSalesOrderVerticalConfig } from "./sales-order-vertical-config";
import {
  buildSalesOrderLinePayloads,
  computeOrderLinesSubtotal,
  extractSalesApiError,
  isServiceOnlyOrder,
  resolveOrderLocationId,
  type CrmCompanySummary,
  type CrmPersonSummary,
  type DraftOrderLine,
} from "./sales-orders-page.utils";

export function useSalesOrdersOrchestration() {
  const router = useRouter();
  const pathname = usePathname();
  const queryClient = useQueryClient();
  const searchParams = useSearchParams();

  // Search & Filter state
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search.trim()), 300);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    setPage(1);
  }, [debouncedSearch, fromDate, toDate, pageSize]);

  // Active modal state
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);

  useEffect(() => {
    if (searchParams?.get("action") === "create") setIsCreateModalOpen(true);
    const orderIdParam = searchParams?.get("orderId");
    if (orderIdParam) {
      router.replace(`/sales/orders/${encodeURIComponent(orderIdParam)}`);
    }
  }, [searchParams, router]);

  const [isConfirmModalOpen, setIsConfirmModalOpen] = useState(false);
  const [confirmOrderTarget, setConfirmOrderTarget] = useState<SalesOrderItem | null>(null);
  const [confirmLocationId, setConfirmLocationId] = useState<string>("");
  const [actionError, setActionError] = useState<string | null>(null);

  // Create order form state
  const [customerType, setCustomerType] = useState<"PERSON" | "COMPANY">("PERSON");
  const [selectedCustomerId, setSelectedCustomerId] = useState<string>("");

  // Quick Add Company state
  const [showQuickAddCompany, setShowQuickAddCompany] = useState(false);
  const [quickCompanyName, setQuickCompanyName] = useState("");
  const [quickCompanyIndustry, setQuickCompanyIndustry] = useState("");
  const [quickCompanyDomain, setQuickCompanyDomain] = useState("");
  const [quickCompanyWebsite, setQuickCompanyWebsite] = useState("");
  const [isCreatingCompany, setIsCreatingCompany] = useState(false);
  const [quickCompanyError, setQuickCompanyError] = useState("");

  // Quick Add Person state
  const [showQuickAddPerson, setShowQuickAddPerson] = useState(false);
  const [quickPersonFirstName, setQuickPersonFirstName] = useState("");
  const [quickPersonLastName, setQuickPersonLastName] = useState("");
  const [quickPersonEmail, setQuickPersonEmail] = useState("");
  const [quickPersonPhone, setQuickPersonPhone] = useState("");
  const [quickPersonCountryCode, setQuickPersonCountryCode] = useState(DEFAULT_COUNTRY_CODE);
  const [quickPersonDialCode, setQuickPersonDialCode] = useState(DEFAULT_DIAL_CODE);
  const [isCreatingPerson, setIsCreatingPerson] = useState(false);
  const [quickPersonError, setQuickPersonError] = useState("");

  const { activeWorkspaceId } = useWorkspace();
  const { onboarding } = useWorkspaceExperience();
  const { isConfirmed: isModulesConfirmed, isModuleEnabled } = useWorkspaceModules();
  const isProductsEnabled = isModulesConfirmed && isModuleEnabled("products");
  const isInventoryEnabled = isModulesConfirmed && isModuleEnabled("inventory");
  const isLaundryEnabled = isModulesConfirmed && isModuleEnabled("laundry");
  const verticalConfig = resolveSalesOrderVerticalConfig(onboarding?.businessTypeId, isLaundryEnabled);
  const isLaundryVertical = verticalConfig.kind === "laundry";
  const activeTabDef =
    verticalConfig.filterTabs.find((t) => t.id === statusFilter) || verticalConfig.filterTabs[0];

  const [orderLocationId, setOrderLocationId] = useState<string>("");
  const [orderCurrency, setOrderCurrency] = useState<string>("INR");
  const [orderNotes, setOrderNotes] = useState<string>("");
  const [orderLines, setOrderLines] = useState<DraftOrderLine[]>([]);
  const [serviceDesc, setServiceDesc] = useState("");
  const [serviceUnit, setServiceUnit] = useState("SERVICE");
  const [serviceQty, setServiceQty] = useState("1");
  const [servicePrice, setServicePrice] = useState("");
  const [orderCustomFields, setOrderCustomFields] = useState<Record<string, any>>({});

  // Queries
  const { data: ordersData, isLoading: isLoadingOrders } = useQuery({
    queryKey: [
      ...queryKeys.salesOrders,
      {
        vertical: verticalConfig.kind,
        status: activeTabDef?.query.status || "ALL",
        laundryStage: activeTabDef?.query.laundryStage || null,
        visitFilter: activeTabDef?.query.visitFilter || null,
        fromDate: fromDate || null,
        toDate: toDate || null,
        search: debouncedSearch,
        page,
        pageSize,
      },
    ],
    queryFn: () =>
      getSalesOrders({
        status: activeTabDef?.query.status,
        laundryStage: activeTabDef?.query.laundryStage,
        visitFilter: activeTabDef?.query.visitFilter,
        fromDate: fromDate || undefined,
        toDate: toDate || undefined,
        search: debouncedSearch || undefined,
        page,
        limit: pageSize,
      }),
  });

  const { data: laundrySettings } = useQuery({
    queryKey: queryKeys.laundry.settings(activeWorkspaceId),
    queryFn: getLaundrySettings,
    enabled: Boolean(activeWorkspaceId && isLaundryVertical && isCreateModalOpen),
  });

  const { data: locationsData } = useQuery({
    queryKey: [...queryKeys.locations, activeWorkspaceId],
    queryFn: () => getLocations({ limit: 100 }),
    enabled: isModulesConfirmed && isInventoryEnabled,
  });

  const { data: productsData } = useQuery({
    queryKey: [...queryKeys.products, activeWorkspaceId],
    queryFn: () => productsApi.getProducts({ limit: 100 }),
    enabled: isCreateModalOpen && isProductsEnabled,
  });

  const { data: peopleData } = useQuery({
    queryKey: ["crm-people"],
    queryFn: async () => {
      const res = await apiClient.get<{ success: boolean; data: CrmPersonSummary[] }>("/api/crm/people", {
        params: { limit: 100 },
      });
      return res.data.data;
    },
  });

  const { data: companiesData } = useQuery({
    queryKey: ["crm-companies"],
    queryFn: async () => {
      const res = await apiClient.get<{ success: boolean; data: CrmCompanySummary[] }>("/api/crm/companies", {
        params: { limit: 100 },
      });
      return res.data.data;
    },
  });

  const { data: contactsData } = useQuery({
    queryKey: ["contacts-for-order-autofill"],
    queryFn: () => listContacts({ limit: 150 }),
  });

  const { data: invoiceSettings } = useQuery({
    queryKey: queryKeys.invoiceSettings,
    queryFn: getInvoiceSettings,
  });

  const { data: currenciesData } = useQuery({
    queryKey: queryKeys.currencies,
    queryFn: getCurrencies,
  });

  const { data: fieldDefsData } = useQuery({
    queryKey: ["crm-fields", "SalesOrder"],
    queryFn: () => crmFieldsApi.getFieldDefinitions("SalesOrder"),
  });
  const salesOrderFieldDefs: CrmFieldDefinition[] = (fieldDefsData?.data || []).filter((d) => d.active !== false);

  const contactList: ContactRecord[] = (contactsData as any)?.data || [];
  const unlinkedContacts: ContactRecord[] = contactList.filter((c) => !c.personId);

  function resetCreateForm() {
    setSelectedCustomerId("");
    setOrderLocationId("");
    setOrderCurrency(invoiceSettings?.defaultCurrency || "INR");
    setOrderLines([]);
    setOrderNotes("");
    setOrderCustomFields({});
    setActionError(null);
  }

  const handleCloseCreateModal = () => {
    setIsCreateModalOpen(false);
    resetCreateForm();
    if (searchParams?.has("action")) {
      const params = new URLSearchParams(searchParams.toString());
      params.delete("action");
      const nextQuery = params.toString();
      const currentPath = pathname || "/sales/orders";
      router.replace(nextQuery ? `${currentPath}?${nextQuery}` : currentPath, { scroll: false });
    }
  };

  const createOrderMutation = useMutation({
    mutationFn: createSalesOrder,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.salesOrders });
      handleCloseCreateModal();
      setActionError(null);
    },
    onError: (err) => setActionError(extractSalesApiError(err, "Failed to create sales order")),
  });

  const confirmOrderMutation = useMutation({
    mutationFn: ({ id, locationId }: { id: string; locationId?: string }) => confirmSalesOrder(id, locationId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.salesOrders });
      setIsConfirmModalOpen(false);
      setConfirmOrderTarget(null);
      setActionError(null);
    },
    onError: (err) => setActionError(extractSalesApiError(err, "Failed to confirm sales order")),
  });

  const fulfillOrderMutation = useMutation({
    mutationFn: fulfillSalesOrder,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.salesOrders });
      setActionError(null);
    },
    onError: (err) => setActionError(extractSalesApiError(err, "Failed to fulfill sales order")),
  });

  const cancelOrderMutation = useMutation({
    mutationFn: ({ id, reason }: { id: string; reason?: string }) => cancelSalesOrder(id, reason),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.salesOrders });
      setActionError(null);
    },
    onError: (err) => setActionError(extractSalesApiError(err, "Failed to cancel sales order")),
  });

  function handleAddLine(variant: any, product: ProductItem) {
    const existingIndex = orderLines.findIndex(
      (l) => l.lineType !== "SERVICE" && l.productVariantId === variant._id,
    );
    if (existingIndex >= 0) {
      const updated = [...orderLines];
      updated[existingIndex].quantity += 1;
      setOrderLines(updated);
    } else {
      setOrderLines([
        ...orderLines,
        {
          lineType: "CATALOG",
          productVariantId: variant._id,
          variantName: `${product.name} - ${variant.name}`,
          quantity: 1,
          unitPrice: variant.sellingPrice,
          taxRatePercent: 0,
          discountValue: 0,
        },
      ]);
    }
  }

  function handleAddServiceLine() {
    const desc = serviceDesc.trim();
    const unit = serviceUnit.trim() || "SERVICE";
    const qty = Number(serviceQty);
    const price = Number(servicePrice);
    if (!desc) {
      setActionError("Please enter a service description.");
      return;
    }
    if (!Number.isFinite(qty) || qty <= 0) {
      setActionError("Quantity must be greater than 0.");
      return;
    }
    if (servicePrice.trim() === "" || !Number.isFinite(price) || price < 0) {
      setActionError("Please enter a valid unit price (0 or more).");
      return;
    }
    setActionError(null);
    setOrderLines((prev) => [
      ...prev,
      {
        lineType: "SERVICE",
        description: desc,
        unitCode: unit,
        variantName: `${desc} (${unit})`,
        quantity: qty,
        unitPrice: price,
        taxRatePercent: 0,
        discountValue: 0,
      },
    ]);
    setServiceDesc("");
    setServiceQty("1");
    setServicePrice("");
  }

  function handleRemoveLine(index: number) {
    setOrderLines(orderLines.filter((_, i) => i !== index));
  }

  function handleUpdateLineQuantity(index: number, qty: number) {
    if (qty < 1) return;
    const updated = [...orderLines];
    updated[index].quantity = qty;
    setOrderLines(updated);
  }

  function handleUpdateLinePrice(index: number, price: number) {
    if (price < 0) return;
    const updated = [...orderLines];
    updated[index].unitPrice = price;
    setOrderLines(updated);
  }

  const previewSubtotal = computeOrderLinesSubtotal(orderLines);
  const previewGrandTotal = previewSubtotal;

  const openQuickAddPersonModal = () => {
    setQuickPersonError("");
    setQuickPersonFirstName("");
    setQuickPersonLastName("");
    setQuickPersonEmail("");
    setQuickPersonPhone("");
    setQuickPersonCountryCode(DEFAULT_COUNTRY_CODE);
    setQuickPersonDialCode(DEFAULT_DIAL_CODE);
    setShowQuickAddPerson(true);
  };

  const openQuickAddCompanyModal = () => {
    setQuickCompanyError("");
    setQuickCompanyName("");
    setQuickCompanyIndustry("");
    setQuickCompanyDomain("");
    setQuickCompanyWebsite("");
    setShowQuickAddCompany(true);
  };

  const handleCreateQuickCompany = async (e: React.FormEvent) => {
    e.preventDefault();
    setQuickCompanyError("");
    if (!quickCompanyName.trim()) {
      setQuickCompanyError("Company name is required");
      return;
    }
    setIsCreatingCompany(true);
    try {
      const res = await apiClient.post<{ success: boolean; data: CrmCompanySummary }>("/api/crm/companies", {
        name: quickCompanyName.trim(),
        industry: quickCompanyIndustry.trim() || undefined,
        domain: quickCompanyDomain.trim() || undefined,
        website: quickCompanyWebsite.trim() || undefined,
      });
      await queryClient.invalidateQueries({ queryKey: ["crm-companies"] });
      if (res.data?.data?._id) setSelectedCustomerId(res.data.data._id);
      setShowQuickAddCompany(false);
    } catch (err) {
      setQuickCompanyError(extractSalesApiError(err, "Failed to create company"));
    } finally {
      setIsCreatingCompany(false);
    }
  };

  const handleCreateQuickPerson = async (e: React.FormEvent) => {
    e.preventDefault();
    setQuickPersonError("");
    const displayName = `${quickPersonFirstName} ${quickPersonLastName}`.trim();
    if (!displayName) {
      setQuickPersonError("First name or last name is required");
      return;
    }
    setIsCreatingPerson(true);
    try {
      const payload: any = {
        firstName: quickPersonFirstName.trim(),
        lastName: quickPersonLastName.trim(),
        displayName,
      };
      if (quickPersonEmail.trim()) {
        payload.emails = [{ email: quickPersonEmail.trim(), primary: true, label: "work" }];
      }
      const formattedPhone = formatPhoneSubmission(
        quickPersonPhone,
        quickPersonCountryCode,
        quickPersonDialCode,
      );
      if (formattedPhone.e164) {
        payload.phones = [
          {
            phone: formattedPhone.e164,
            countryCode: formattedPhone.countryCode,
            dialCode: formattedPhone.dialCode,
            primary: true,
            label: "mobile",
          },
        ];
      }

      const res = await apiClient.post<{ success: boolean; data: CrmPersonSummary }>("/api/crm/people", payload);
      await queryClient.invalidateQueries({ queryKey: ["crm-people"] });
      if (res.data?.data?._id) setSelectedCustomerId(res.data.data._id);
      setShowQuickAddPerson(false);
    } catch (err) {
      setQuickPersonError(extractSalesApiError(err, "Failed to create person"));
    } finally {
      setIsCreatingPerson(false);
    }
  };

  async function handleCreateSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedCustomerId) {
      setActionError("Please select a customer.");
      return;
    }
    if (orderLines.length === 0) {
      setActionError("Please add at least one line item to the order.");
      return;
    }

    let resolvedCustomerId = selectedCustomerId;
    if (customerType === "PERSON" && selectedCustomerId.startsWith("contact:")) {
      const contactId = selectedCustomerId.replace("contact:", "");
      const targetContact = unlinkedContacts.find((c) => c._id === contactId);
      try {
        const promoted = await createPersonFromContact(contactId, {
          displayName: targetContact?.displayName || "Customer",
        });
        const newPersonId = promoted?.data?.person?._id;
        if (!newPersonId) throw new Error("Could not create CRM customer profile from contact.");
        resolvedCustomerId = newPersonId;
        setSelectedCustomerId(newPersonId);
        await queryClient.invalidateQueries({ queryKey: ["crm-people"] });
        await queryClient.invalidateQueries({ queryKey: ["contacts-for-order-autofill"] });
      } catch (err) {
        setActionError(
          extractSalesApiError(err, "Failed to promote WhatsApp contact to CRM Person."),
        );
        return;
      }
    }

    const hasCatalogLine = orderLines.some((l) => l.lineType !== "SERVICE");
    createOrderMutation.mutate({
      customerType,
      customerId: resolvedCustomerId,
      locationId: hasCatalogLine ? orderLocationId || null : null,
      currency: orderCurrency,
      notes: orderNotes || null,
      lines: buildSalesOrderLinePayloads(orderLines),
      customFields: Object.keys(orderCustomFields).length > 0 ? orderCustomFields : undefined,
    });
  }

  function handleOpenConfirmDialog(order: SalesOrderItem) {
    setConfirmOrderTarget(order);
    setConfirmLocationId(resolveOrderLocationId(order));
    setActionError(null);
    setIsConfirmModalOpen(true);
  }

  function handleConfirmSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!confirmOrderTarget) return;
    const serviceOnly = isServiceOnlyOrder(confirmOrderTarget);
    if (!serviceOnly && !confirmLocationId) {
      setActionError("Please select a fulfillment warehouse location.");
      return;
    }
    confirmOrderMutation.mutate({
      id: confirmOrderTarget.orderId!,
      locationId: serviceOnly ? undefined : confirmLocationId,
    });
  }

  const orders = ordersData?.data || [];
  const pagination = ordersData?.pagination;

  return {
    router,
    queryClient,
    activeWorkspaceId,
    verticalConfig,
    isLaundryVertical,
    isProductsEnabled,
    isInventoryEnabled,
    search,
    setSearch,
    statusFilter,
    setStatusFilter,
    fromDate,
    setFromDate,
    toDate,
    setToDate,
    page,
    setPage,
    pageSize,
    setPageSize,
    ordersData,
    orders,
    pagination,
    isLoadingOrders,
    laundrySettings,
    locations: locationsData?.data || [],
    products: productsData?.data || [],
    people: peopleData || [],
    companies: companiesData || [],
    contactList,
    unlinkedContacts,
    currenciesData,
    salesOrderFieldDefs,
    isCreateModalOpen,
    setIsCreateModalOpen,
    isConfirmModalOpen,
    setIsConfirmModalOpen,
    confirmOrderTarget,
    confirmLocationId,
    setConfirmLocationId,
    actionError,
    customerType,
    setCustomerType,
    selectedCustomerId,
    setSelectedCustomerId,
    orderLocationId,
    setOrderLocationId,
    orderCurrency,
    setOrderCurrency,
    orderNotes,
    setOrderNotes,
    orderLines,
    serviceDesc,
    setServiceDesc,
    serviceUnit,
    setServiceUnit,
    serviceQty,
    setServiceQty,
    servicePrice,
    setServicePrice,
    orderCustomFields,
    setOrderCustomFields,
    previewSubtotal,
    previewGrandTotal,
    showQuickAddCompany,
    setShowQuickAddCompany,
    quickCompanyName,
    setQuickCompanyName,
    quickCompanyIndustry,
    setQuickCompanyIndustry,
    quickCompanyDomain,
    setQuickCompanyDomain,
    quickCompanyWebsite,
    setQuickCompanyWebsite,
    isCreatingCompany,
    quickCompanyError,
    showQuickAddPerson,
    setShowQuickAddPerson,
    quickPersonFirstName,
    setQuickPersonFirstName,
    quickPersonLastName,
    setQuickPersonLastName,
    quickPersonEmail,
    setQuickPersonEmail,
    quickPersonPhone,
    setQuickPersonPhone,
    quickPersonCountryCode,
    setQuickPersonCountryCode,
    quickPersonDialCode,
    setQuickPersonDialCode,
    isCreatingPerson,
    quickPersonError,
    resetCreateForm,
    handleCloseCreateModal,
    handleAddLine,
    handleAddServiceLine,
    handleRemoveLine,
    handleUpdateLineQuantity,
    handleUpdateLinePrice,
    openQuickAddCompanyModal,
    openQuickAddPersonModal,
    handleCreateQuickCompany,
    handleCreateQuickPerson,
    handleCreateSubmit,
    handleOpenConfirmDialog,
    handleConfirmSubmit,
    createOrderMutation,
    confirmOrderMutation,
    fulfillOrderMutation,
    cancelOrderMutation,
  };
}
