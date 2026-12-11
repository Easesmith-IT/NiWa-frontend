"use client";

import { useState, useEffect } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  ShoppingBag,
  Search,
  Plus,
  CheckCircle2,
  XCircle,
  Clock,
  Truck,
  Building2,
  User,
  AlertCircle,
  Layers,
  MapPin,
  Trash2,
  Eye,
  FileText,
  RotateCcw,
  Sparkles,
  Loader2,
  X,
  Save,
  Tag,
  Sliders,
} from "lucide-react";
import Link from "next/link";
import {
  DEFAULT_COUNTRY_CODE,
  DEFAULT_DIAL_CODE,
  PhoneInput,
  formatPhoneSubmission,
} from "components/ui/phone-input";
import {
  getSalesOrders,
  getSalesOrder,
  createSalesOrder,
  updateSalesOrder,
  confirmSalesOrder,
  fulfillSalesOrder,
  cancelSalesOrder,
  getOrderReturns,
  getInvoiceSettings,
  getCurrencies,
  SalesOrderItem,
  SalesReturnItem,
  OrderStatus,
  CreateOrderLineInput,
} from "lib/api/sales-api";
import { crmFieldsApi, CrmFieldDefinition } from "lib/api/crm-fields-api";
import { productsApi, ProductItem } from "lib/api/products-api";
import { getLocations, LocationItem } from "lib/api/inventory-api";
import { apiClient } from "lib/api/api-client";
import { queryKeys } from "lib/api/query-keys";
import { useWorkspaceModules } from "lib/workspace/use-workspace-modules";
import { useWorkspace } from "lib/workspace/workspace-context";
import { listContacts, createPersonFromContact } from "features/contacts/contact.api";
import type { ContactRecord } from "features/contacts/contact.types";
import { formatCurrency, getCurrencySymbol, COMMON_CURRENCIES } from "features/sales/utils/currency-formatter";

interface CrmPerson {
  _id: string;
  displayName: string;
  emails?: Array<{ email: string; primary?: boolean }>;
  phones?: Array<{ phone: string; primary?: boolean }>;
  isArchived?: boolean;
}

interface CrmCompany {
  _id: string;
  name: string;
  isArchived?: boolean;
}

export default function SalesOrdersPage() {
  const router = useRouter();
  const pathname = usePathname();
  const queryClient = useQueryClient();
  const searchParams = useSearchParams();

  // Search & Filter state
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [page, setPage] = useState(1);

  // Active drawer & modal state
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);

  useEffect(() => {
    if (searchParams?.get("action") === "create") {
      setIsCreateModalOpen(true);
    }
    const orderIdParam = searchParams?.get("orderId");
    if (orderIdParam) {
      setSelectedOrderId(orderIdParam);
    }
  }, [searchParams]);

  const [isConfirmModalOpen, setIsConfirmModalOpen] = useState(false);
  const [confirmOrderTarget, setConfirmOrderTarget] = useState<SalesOrderItem | null>(null);
  const [confirmLocationId, setConfirmLocationId] = useState<string>("");
  const [actionError, setActionError] = useState<string | null>(null);

  // Form state for creating order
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
  const { isConfirmed: isModulesConfirmed, isModuleEnabled } = useWorkspaceModules();
  const isProductsEnabled = isModulesConfirmed && isModuleEnabled("products");
  const isInventoryEnabled = isModulesConfirmed && isModuleEnabled("inventory");

  const [orderLocationId, setOrderLocationId] = useState<string>("");
  const [orderCurrency, setOrderCurrency] = useState<string>("INR");
  const [orderNotes, setOrderNotes] = useState<string>("");
  const [orderLines, setOrderLines] = useState<
    Array<{
      lineType?: "CATALOG" | "SERVICE";
      productVariantId?: string;
      description?: string;
      unitCode?: string;
      variantName: string;
      quantity: number;
      unitPrice: number;
      taxRatePercent: number;
      discountValue: number;
    }>
  >([]);
  const [serviceDesc, setServiceDesc] = useState("");
  const [serviceUnit, setServiceUnit] = useState("SERVICE");
  const [serviceQty, setServiceQty] = useState("1");
  const [servicePrice, setServicePrice] = useState("");

  // Operational / Custom fields state
  const [orderCustomFields, setOrderCustomFields] = useState<Record<string, any>>({});
  const [drawerCustomFields, setDrawerCustomFields] = useState<Record<string, any>>({});
  const [isSavingCustomFields, setIsSavingCustomFields] = useState(false);
  const [customFieldsSuccess, setCustomFieldsSuccess] = useState(false);

  // Queries
  const { data: ordersData, isLoading: isLoadingOrders } = useQuery({
    queryKey: [...queryKeys.salesOrders, { status: statusFilter, search, page }],
    queryFn: () =>
      getSalesOrders({
        status: statusFilter === "ALL" ? undefined : statusFilter,
        search: search.trim() || undefined,
        page,
        limit: 20,
      }),
  });

  const {
    data: activeOrder,
    isLoading: isLoadingActiveOrder,
    isError: isErrorActiveOrder,
  } = useQuery({
    queryKey: selectedOrderId ? queryKeys.salesOrder(selectedOrderId) : ["null-order"],
    queryFn: () => (selectedOrderId ? getSalesOrder(selectedOrderId) : null),
    enabled: !!selectedOrderId,
  });

  const { data: relatedReturnsData } = useQuery({
    queryKey: activeOrder ? queryKeys.orderReturns(activeOrder.orderId) : ["null-order-returns"],
    queryFn: () => (activeOrder ? getOrderReturns(activeOrder.orderId) : null),
    enabled: !!activeOrder,
  });
  const relatedReturns: SalesReturnItem[] = relatedReturnsData?.data || [];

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
      const res = await apiClient.get<{ success: boolean; data: CrmPerson[] }>("/api/crm/people", {
        params: { limit: 100 },
      });
      return res.data.data;
    },
  });

  const { data: companiesData } = useQuery({
    queryKey: ["crm-companies"],
    queryFn: async () => {
      const res = await apiClient.get<{ success: boolean; data: CrmCompany[] }>("/api/crm/companies", {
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

  useEffect(() => {
    if (activeOrder) {
      setDrawerCustomFields(activeOrder.customFields || {});
      setCustomFieldsSuccess(false);
    }
  }, [activeOrder]);

  const contactList: ContactRecord[] = (contactsData as any)?.data || [];
  const unlinkedContacts: ContactRecord[] = contactList.filter((c) => !c.personId);

  // Mutations
  const createOrderMutation = useMutation({
    mutationFn: createSalesOrder,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.salesOrders });
      handleCloseCreateModal();
      setActionError(null);
    },
    onError: (err: any) => {
      setActionError(err.response?.data?.message || err.message || "Failed to create sales order");
    },
  });

  const confirmOrderMutation = useMutation({
    mutationFn: ({ id, locationId }: { id: string; locationId?: string }) =>
      confirmSalesOrder(id, locationId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.salesOrders });
      if (selectedOrderId) {
        queryClient.invalidateQueries({ queryKey: queryKeys.salesOrder(selectedOrderId) });
      }
      setIsConfirmModalOpen(false);
      setConfirmOrderTarget(null);
      setActionError(null);
    },
    onError: (err: any) => {
      setActionError(err.response?.data?.message || err.message || "Failed to confirm sales order");
    },
  });

  const fulfillOrderMutation = useMutation({
    mutationFn: fulfillSalesOrder,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.salesOrders });
      if (selectedOrderId) {
        queryClient.invalidateQueries({ queryKey: queryKeys.salesOrder(selectedOrderId) });
      }
      setActionError(null);
    },
    onError: (err: any) => {
      setActionError(err.response?.data?.message || err.message || "Failed to fulfill sales order");
    },
  });

  const cancelOrderMutation = useMutation({
    mutationFn: ({ id, reason }: { id: string; reason?: string }) => cancelSalesOrder(id, reason),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.salesOrders });
      if (selectedOrderId) {
        queryClient.invalidateQueries({ queryKey: queryKeys.salesOrder(selectedOrderId) });
      }
      setActionError(null);
    },
    onError: (err: any) => {
      setActionError(err.response?.data?.message || err.message || "Failed to cancel sales order");
    },
  });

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

  const handleCloseOrderDrawer = () => {
    setSelectedOrderId(null);
    if (searchParams?.has("orderId")) {
      const params = new URLSearchParams(searchParams.toString());
      params.delete("orderId");
      const nextQuery = params.toString();
      const currentPath = pathname || "/sales/orders";
      router.replace(nextQuery ? `${currentPath}?${nextQuery}` : currentPath, { scroll: false });
    }
  };

  function isServiceOnlyOrder(order: SalesOrderItem) {
    return (
      order.fulfillmentPolicy === "SERVICE_ONLY" ||
      (order.lines.length > 0 &&
        order.lines.every((l) => l.lineType === "SERVICE" || l.stockPolicy === "NONE"))
    );
  }

  function handleAddLine(variant: any, product: ProductItem) {
    // Check if variant already added
    const existingIndex = orderLines.findIndex(
      (l) => l.lineType !== "SERVICE" && l.productVariantId === variant._id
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

  // Calculate live preview totals
  const previewSubtotal = orderLines.reduce((sum, l) => sum + l.quantity * l.unitPrice, 0);
  const previewGrandTotal = previewSubtotal;

  const handleCreateQuickCompany = async (e: React.FormEvent) => {
    e.preventDefault();
    setQuickCompanyError("");
    if (!quickCompanyName.trim()) {
      setQuickCompanyError("Company name is required");
      return;
    }

    setIsCreatingCompany(true);
    try {
      const res = await apiClient.post<{ success: boolean; data: CrmCompany }>("/api/crm/companies", {
        name: quickCompanyName.trim(),
        industry: quickCompanyIndustry.trim() || undefined,
        domain: quickCompanyDomain.trim() || undefined,
        website: quickCompanyWebsite.trim() || undefined,
      });
      await queryClient.invalidateQueries({ queryKey: ["crm-companies"] });
      if (res.data?.data?._id) {
        setSelectedCustomerId(res.data.data._id);
      }
      setShowQuickAddCompany(false);
      setQuickCompanyName("");
      setQuickCompanyIndustry("");
      setQuickCompanyDomain("");
      setQuickCompanyWebsite("");
    } catch (err: any) {
      setQuickCompanyError(err.response?.data?.message || err.message || "Failed to create company");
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

      const res = await apiClient.post<{ success: boolean; data: CrmPerson }>("/api/crm/people", payload);
      await queryClient.invalidateQueries({ queryKey: ["crm-people"] });
      if (res.data?.data?._id) {
        setSelectedCustomerId(res.data.data._id);
      }
      setShowQuickAddPerson(false);
      setQuickPersonFirstName("");
      setQuickPersonLastName("");
      setQuickPersonEmail("");
      setQuickPersonPhone("");
      setQuickPersonCountryCode(DEFAULT_COUNTRY_CODE);
      setQuickPersonDialCode(DEFAULT_DIAL_CODE);
    } catch (err: any) {
      setQuickPersonError(err.response?.data?.message || err.message || "Failed to create person");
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
        if (!newPersonId) {
          throw new Error("Could not create CRM customer profile from contact.");
        }
        resolvedCustomerId = newPersonId;
        setSelectedCustomerId(newPersonId);
        await queryClient.invalidateQueries({ queryKey: ["crm-people"] });
        await queryClient.invalidateQueries({ queryKey: ["contacts-for-order-autofill"] });
      } catch (err: any) {
        setActionError(
          err.response?.data?.message || err.message || "Failed to promote WhatsApp contact to CRM Person."
        );
        return;
      }
    }

    const payloadLines: CreateOrderLineInput[] = orderLines.map((l) =>
      l.lineType === "SERVICE"
        ? {
            lineType: "SERVICE",
            description: l.description || l.variantName,
            unitCode: l.unitCode || "SERVICE",
            unitPrice: l.unitPrice,
            quantity: l.quantity,
            taxRatePercent: l.taxRatePercent || 0,
            discount: l.discountValue > 0 ? { type: "FIXED", value: l.discountValue } : null,
          }
        : {
            productVariantId: l.productVariantId!,
            quantity: l.quantity,
            customUnitPrice: l.unitPrice,
            taxRatePercent: l.taxRatePercent || 0,
            discount: l.discountValue > 0 ? { type: "FIXED", value: l.discountValue } : null,
          }
    );
    const hasCatalogLine = orderLines.some((l) => l.lineType !== "SERVICE");

    createOrderMutation.mutate({
      customerType,
      customerId: resolvedCustomerId,
      locationId: hasCatalogLine ? orderLocationId || null : null,
      currency: orderCurrency,
      notes: orderNotes || null,
      lines: payloadLines,
      customFields: Object.keys(orderCustomFields).length > 0 ? orderCustomFields : undefined,
    });
  }

  const handleSaveCustomFields = async () => {
    if (!activeOrder) return;
    setIsSavingCustomFields(true);
    setActionError(null);
    setCustomFieldsSuccess(false);
    try {
      await updateSalesOrder(activeOrder.orderId, {
        customFields: drawerCustomFields,
      });
      queryClient.invalidateQueries({ queryKey: queryKeys.salesOrders });
      queryClient.invalidateQueries({ queryKey: queryKeys.salesOrder(activeOrder.orderId) });
      setCustomFieldsSuccess(true);
      setTimeout(() => setCustomFieldsSuccess(false), 3000);
    } catch (err: any) {
      setActionError(err.response?.data?.message || err.message || "Failed to update custom fields");
    } finally {
      setIsSavingCustomFields(false);
    }
  };

  function handleOpenConfirmDialog(order: SalesOrderItem) {
    setConfirmOrderTarget(order);
    const locId = typeof order.locationId === "object" && order.locationId !== null
      ? order.locationId._id
      : (order.locationId as string) || "";
    setConfirmLocationId(locId);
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
      id: confirmOrderTarget.orderId,
      locationId: serviceOnly ? undefined : confirmLocationId,
    });
  }

  // Helper badge color
  function getStatusBadge(status: OrderStatus) {
    switch (status) {
      case "DRAFT":
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-300">
            <Clock className="w-3 h-3 mr-1 text-slate-500" />
            DRAFT
          </span>
        );
      case "CONFIRMED":
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300">
            <CheckCircle2 className="w-3 h-3 mr-1 text-blue-600" />
            CONFIRMED
          </span>
        );
      case "FULFILLED":
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
            <Truck className="w-3 h-3 mr-1 text-emerald-600" />
            FULFILLED
          </span>
        );
      case "CANCELLED":
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300">
            <XCircle className="w-3 h-3 mr-1 text-rose-600" />
            CANCELLED
          </span>
        );
    }
  }

  function getFulfilmentBadge(status: OrderStatus) {
    switch (status) {
      case "CONFIRMED":
        return (
          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-amber-50 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 border border-amber-200/60 dark:border-amber-800/40">
            <Clock className="w-3 h-3 mr-1 text-amber-600 dark:text-amber-400" />
            Not fulfilled
          </span>
        );
      case "FULFILLED":
        return (
          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-emerald-50 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-200/60 dark:border-emerald-800/40">
            <Truck className="w-3 h-3 mr-1 text-emerald-600 dark:text-emerald-400" />
            Fulfilled
          </span>
        );
      case "DRAFT":
      case "CANCELLED":
      default:
        return (
          <span className="text-xs text-slate-400 dark:text-slate-500">
            Not applicable
          </span>
        );
    }
  }

  const orders = ordersData?.data || [];
  const pagination = ordersData?.pagination;

  return (
    <div className="space-y-6 pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-slate-200 dark:border-slate-800 pb-5">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white flex items-center gap-2">
            <ShoppingBag className="w-6 h-6 text-primary" />
            Sales Orders
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Manage commercial orders, track lifecycle transitions, and fulfill inventory.
          </p>
        </div>
        <button
          onClick={() => {
            resetCreateForm();
            setIsCreateModalOpen(true);
          }}
          className="inline-flex items-center justify-center px-4 py-2 text-sm font-medium rounded-lg shadow-sm text-white bg-primary hover:bg-primary/90 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary transition-colors"
        >
          <Plus className="w-4 h-4 mr-2" />
          Create Order
        </button>
      </div>

      {/* Action Bar & Filters */}
      <div className="flex flex-col md:flex-row gap-4 justify-between items-stretch md:items-center">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            type="text"
            placeholder="Search by order ID or customer name..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            className="w-full pl-9 pr-4 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-primary"
          />
        </div>

        {/* Status Filter Tabs */}
        <div className="flex items-center space-x-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-lg text-xs font-medium">
          {[
            { id: "ALL", label: "All" },
            { id: "CONFIRMED", label: "Pending fulfilment" },
            { id: "FULFILLED", label: "Fulfilled" },
            { id: "DRAFT", label: "Draft" },
            { id: "CANCELLED", label: "Cancelled" },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => {
                setStatusFilter(tab.id);
                setPage(1);
              }}
              className={`px-3 py-1.5 rounded-md transition-all ${
                statusFilter === tab.id
                  ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm font-semibold"
                  : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Orders Data Table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden shadow-sm">
        {isLoadingOrders ? (
          <div className="p-12 text-center text-sm text-slate-500">Loading sales orders...</div>
        ) : orders.length === 0 ? (
          <div className="p-12 text-center">
            <ShoppingBag className="w-10 h-10 text-slate-300 dark:text-slate-600 mx-auto mb-3" />
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">No sales orders found</h3>
            <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
              {search || statusFilter !== "ALL"
                ? "Try clearing your search query or status filter."
                : "Get started by creating your first sales order."}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 dark:bg-slate-800/50 border-b border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-500 uppercase tracking-wider">
                <tr>
                  <th className="py-3.5 px-4">Order ID</th>
                  <th className="py-3.5 px-4">Customer</th>
                  <th className="py-3.5 px-4">Lines</th>
                  <th className="py-3.5 px-4">Total</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4">Fulfilment</th>
                  <th className="py-3.5 px-4">Date</th>
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-slate-700 dark:text-slate-300">
                {orders.map((order) => (
                  <tr
                    key={order._id}
                    onClick={() => setSelectedOrderId(order.orderId)}
                    className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 cursor-pointer transition-colors"
                  >
                    <td className="py-3.5 px-4 font-mono font-semibold text-primary">
                      {order.orderId}
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="font-medium text-slate-900 dark:text-white flex items-center gap-1.5">
                        {order.customer.customerType === "COMPANY" ? (
                          <Building2 className="w-3.5 h-3.5 text-slate-400" />
                        ) : (
                          <User className="w-3.5 h-3.5 text-slate-400" />
                        )}
                        {order.customer.displayName}
                      </div>
                      <div className="text-xs text-slate-400 mt-0.5">
                        {order.customer.email || order.customer.phone || "No direct contact"}
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
                        {order.lines.length} {order.lines.length === 1 ? "item" : "items"}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 font-semibold text-slate-900 dark:text-white">
                      {formatCurrency(order.grandTotal, order.currency)}
                    </td>
                    <td className="py-3.5 px-4">{getStatusBadge(order.status)}</td>
                    <td className="py-3.5 px-4">{getFulfilmentBadge(order.status)}</td>
                    <td className="py-3.5 px-4 text-xs text-slate-400">
                      {new Date(order.createdAt).toLocaleDateString()}
                    </td>
                    <td className="py-3.5 px-4 text-right" onClick={(e) => e.stopPropagation()}>
                      <div className="flex items-center justify-end gap-2">
                        <button
                          onClick={() => setSelectedOrderId(order.orderId)}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                          title="View Details"
                        >
                          <Eye className="w-4 h-4" />
                        </button>

                        {order.status === "DRAFT" && (
                          <button
                            onClick={() => handleOpenConfirmDialog(order)}
                            className="px-2.5 py-1 text-xs font-semibold rounded-md bg-blue-50 text-blue-700 hover:bg-blue-100 dark:bg-blue-950/60 dark:text-blue-300 transition-colors"
                          >
                            Confirm
                          </button>
                        )}

                        {order.status === "CONFIRMED" && (
                          <button
                            onClick={() => fulfillOrderMutation.mutate(order.orderId)}
                            disabled={fulfillOrderMutation.isPending}
                            className="px-2.5 py-1 text-xs font-semibold rounded-md bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:bg-emerald-950/60 dark:text-emerald-300 transition-colors"
                          >
                            Fulfill
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Pagination Footer */}
      {pagination && pagination.pages > 1 && (
        <div className="flex items-center justify-between text-xs text-slate-500 px-1">
          <div>
            Showing page {pagination.page} of {pagination.pages} ({pagination.total} total orders)
          </div>
          <div className="flex gap-2">
            <button
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 disabled:opacity-40"
            >
              Previous
            </button>
            <button
              disabled={page >= pagination.pages}
              onClick={() => setPage((p) => p + 1)}
              className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      )}

      {/* CREATE ORDER MODAL */}
      {isCreateModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-in fade-in duration-200"
          onClick={(e) => {
            if (e.target === e.currentTarget) handleCloseCreateModal();
          }}
        >
          <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-xl w-full max-w-3xl max-h-[90vh] flex flex-col border border-slate-200 dark:border-slate-800">
            {/* Modal Header */}
            <div className="p-5 border-b border-slate-200 dark:border-slate-800 flex justify-between items-center">
              <div>
                <h2 className="text-lg font-bold text-slate-900 dark:text-white">Create Sales Order</h2>
                <p className="text-xs text-slate-500">Draft a new commercial order with real CRM customer and product lines.</p>
              </div>
              <button
                type="button"
                onClick={handleCloseCreateModal}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                ✕
              </button>
            </div>

            {/* Modal Body */}
            <form onSubmit={handleCreateSubmit} className="flex-1 overflow-y-auto p-6 space-y-6">
              {actionError && (
                <div className="p-3 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 rounded-lg text-xs text-rose-700 dark:text-rose-300 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{actionError}</span>
                </div>
              )}

              {/* Customer Selector */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400">
                    1. Customer Information
                  </label>
                  {customerType === "PERSON" ? (
                    <button
                      type="button"
                      onClick={() => {
                        setQuickPersonError("");
                        setQuickPersonFirstName("");
                        setQuickPersonLastName("");
                        setQuickPersonEmail("");
                        setQuickPersonPhone("");
      setQuickPersonCountryCode(DEFAULT_COUNTRY_CODE);
      setQuickPersonDialCode(DEFAULT_DIAL_CODE);
                        setShowQuickAddPerson(true);
                      }}
                      className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:text-indigo-800 flex items-center gap-1"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Quick Add Person
                    </button>
                  ) : (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setQuickCompanyError("");
                          setQuickCompanyName("");
                          setQuickCompanyIndustry("");
                          setQuickCompanyDomain("");
                          setQuickCompanyWebsite("");
                          setShowQuickAddCompany(true);
                        }}
                        className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:text-indigo-800 flex items-center gap-1"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        Quick Add Company
                      </button>
                      <span className="text-gray-300">|</span>
                      <Link
                        href="/companies"
                        target="_blank"
                        className="text-xs text-slate-500 hover:text-slate-700"
                      >
                        Directory
                      </Link>
                    </div>
                  )}
                </div>

                <div className="flex gap-4">
                  <button
                    type="button"
                    onClick={() => {
                      setCustomerType("PERSON");
                      setSelectedCustomerId("");
                    }}
                    className={`flex-1 py-2 px-3 text-xs font-semibold rounded-lg border flex items-center justify-center gap-2 transition-all ${
                      customerType === "PERSON"
                        ? "border-primary bg-primary/5 text-primary"
                        : "border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400"
                    }`}
                  >
                    <User className="w-3.5 h-3.5" /> Person
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setCustomerType("COMPANY");
                      setSelectedCustomerId("");
                    }}
                    className={`flex-1 py-2 px-3 text-xs font-semibold rounded-lg border flex items-center justify-center gap-2 transition-all ${
                      customerType === "COMPANY"
                        ? "border-primary bg-primary/5 text-primary"
                        : "border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400"
                    }`}
                  >
                    <Building2 className="w-3.5 h-3.5" /> Company
                  </button>
                </div>

                {customerType === "PERSON" ? (
                  <div>
                    <select
                      value={selectedCustomerId}
                      onChange={(e) => setSelectedCustomerId(e.target.value)}
                      required
                      className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                    >
                      <option value="">Select a Customer or WhatsApp Contact...</option>
                      {(peopleData || []).length > 0 && (
                        <optgroup label="CRM Customers (People)">
                          {(peopleData || []).map((p) => (
                            <option key={p._id} value={p._id}>
                              {p.displayName} {p.emails?.[0]?.email ? `(${p.emails[0].email})` : ""}
                            </option>
                          ))}
                        </optgroup>
                      )}
                      {unlinkedContacts.length > 0 && (
                        <optgroup label="WhatsApp Contacts (Auto-creates CRM Profile)">
                          {unlinkedContacts.map((c) => (
                            <option key={`contact:${c._id}`} value={`contact:${c._id}`}>
                              {c.displayName} ({c.phoneNumber}) — WhatsApp Contact
                            </option>
                          ))}
                        </optgroup>
                      )}
                    </select>
                    {(peopleData || []).length === 0 && unlinkedContacts.length === 0 && (
                      <div className="mt-2 p-2.5 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/50 rounded-lg flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <p className="text-xs text-amber-800 dark:text-amber-300">
                          No CRM persons found in this workspace yet.
                        </p>
                        <button
                          type="button"
                          onClick={() => {
                            setQuickPersonError("");
                            setQuickPersonFirstName("");
                            setQuickPersonLastName("");
                            setQuickPersonEmail("");
                            setQuickPersonPhone("");
      setQuickPersonCountryCode(DEFAULT_COUNTRY_CODE);
      setQuickPersonDialCode(DEFAULT_DIAL_CODE);
                            setShowQuickAddPerson(true);
                          }}
                          className="inline-flex items-center justify-center gap-1 px-2.5 py-1 text-xs font-semibold text-amber-900 bg-amber-200 hover:bg-amber-300 rounded-md transition"
                        >
                          <Plus className="w-3 h-3" />
                          Add Person / From Contact
                        </button>
                      </div>
                    )}
                  </div>
                ) : (
                  <div>
                    <select
                      value={selectedCustomerId}
                      onChange={(e) => setSelectedCustomerId(e.target.value)}
                      required
                      className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                    >
                      <option value="">Select a Company...</option>
                      {(companiesData || []).map((c) => (
                        <option key={c._id} value={c._id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                    {(companiesData || []).length === 0 && (
                      <div className="mt-2 p-2.5 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/50 rounded-lg flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <p className="text-xs text-amber-800 dark:text-amber-300">
                          No CRM companies found in this workspace yet.
                        </p>
                        <button
                          type="button"
                          onClick={() => {
                            setQuickCompanyError("");
                            setQuickCompanyName("");
                            setQuickCompanyIndustry("");
                            setQuickCompanyDomain("");
                            setQuickCompanyWebsite("");
                            setShowQuickAddCompany(true);
                          }}
                          className="inline-flex items-center justify-center gap-1 px-2.5 py-1 text-xs font-semibold text-amber-900 bg-amber-200 hover:bg-amber-300 rounded-md transition"
                        >
                          <Plus className="w-3 h-3" />
                          Add Company / From Contact
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Location & Currency Selectors */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {isInventoryEnabled &&
                (orderLines.length === 0 || orderLines.some((l) => l.lineType !== "SERVICE")) ? (
                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400">
                      2. Fulfillment Location
                    </label>
                    <select
                      value={orderLocationId}
                      onChange={(e) => setOrderLocationId(e.target.value)}
                      className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                    >
                      <option value="">Select warehouse location (optional for services)...</option>
                      {(locationsData?.data || []).map((loc) => (
                        <option key={loc._id} value={loc._id}>
                          {loc.name} {loc.code ? `(${loc.code})` : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400">
                      2. Fulfillment
                    </label>
                    <div className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/40 text-slate-500">
                      {isInventoryEnabled
                        ? "No warehouse needed for service-only orders."
                        : "Service order — no warehouse stock tracking needed."}
                    </div>
                  </div>
                )}

                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400">
                    Currency
                  </label>
                  <select
                    value={orderCurrency}
                    onChange={(e) => setOrderCurrency(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 font-medium"
                  >
                    {(currenciesData && currenciesData.length > 0
                      ? currenciesData.map((c) => ({
                          code: c.code,
                          label: `${c.code} — ${c.name}`,
                        }))
                      : COMMON_CURRENCIES.map((c) => ({
                          code: c.code,
                          label: `${c.code} (${c.symbol}) — ${c.label}`,
                        }))
                    ).map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.label}
                      </option>
                    ))}
                    {!(currenciesData && currenciesData.length > 0
                      ? currenciesData.some((c) => c.code === orderCurrency)
                      : COMMON_CURRENCIES.some((c) => c.code === orderCurrency)) && (
                      <option value={orderCurrency}>{orderCurrency}</option>
                    )}
                  </select>
                </div>
              </div>

              {/* Line Items Picker */}
              <div className="space-y-3">
                <div className="flex justify-between items-center">
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400">
                    3. Order Line Items
                  </label>
                </div>

                {/* Independent Service Entry */}
                <div className="p-3 bg-slate-50 dark:bg-slate-800/40 rounded-lg border border-slate-200 dark:border-slate-800 space-y-2">
                  <div className="text-xs font-medium text-slate-600 dark:text-slate-300">Add Service / Custom Item</div>
                  <div className="grid grid-cols-12 gap-2">
                    <input
                      type="text"
                      placeholder="Service description (e.g. Tailoring, Cleaning)"
                      value={serviceDesc}
                      onChange={(e) => setServiceDesc(e.target.value)}
                      className="col-span-5 px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                    />
                    <input
                      type="text"
                      placeholder="Unit"
                      value={serviceUnit}
                      onChange={(e) => setServiceUnit(e.target.value)}
                      className="col-span-2 px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                    />
                    <input
                      type="number"
                      min={0.01}
                      step="any"
                      placeholder="Qty"
                      value={serviceQty}
                      onChange={(e) => setServiceQty(e.target.value)}
                      className="col-span-2 px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                    />
                    <input
                      type="number"
                      min={0}
                      step={0.01}
                      placeholder="Price"
                      value={servicePrice}
                      onChange={(e) => setServicePrice(e.target.value)}
                      className="col-span-3 px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                    />
                  </div>
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={handleAddServiceLine}
                      className="px-2.5 py-1 rounded bg-primary/10 hover:bg-primary/20 text-primary text-xs font-medium"
                    >
                      + Add Service
                    </button>
                  </div>
                </div>

                {/* Catalog Quick Add */}
                {isProductsEnabled && (
                  <div className="p-3 bg-slate-50 dark:bg-slate-800/40 rounded-lg border border-slate-200 dark:border-slate-800">
                    <div className="text-xs font-medium text-slate-500 mb-2">Available Catalog Products:</div>
                    <div className="max-h-32 overflow-y-auto space-y-1.5">
                      {(productsData?.data || []).flatMap((p) =>
                        (p.variants || []).map((v) => (
                          <div
                            key={v._id}
                            className="flex justify-between items-center text-xs py-1 px-2 hover:bg-white dark:hover:bg-slate-800 rounded transition-colors"
                          >
                            <div>
                              <span className="font-semibold text-slate-800 dark:text-slate-200">{p.name}</span>{" "}
                              <span className="text-slate-500">— {v.name}</span>{" "}
                              <span className="text-primary font-mono">{formatCurrency(v.sellingPrice, orderCurrency)}</span>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleAddLine(v, p)}
                              className="px-2 py-0.5 rounded bg-primary/10 hover:bg-primary/20 text-primary font-medium"
                            >
                              + Add
                            </button>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                )}

                {/* Selected Lines Table */}
                {orderLines.length === 0 ? (
                  <div className="text-xs text-center py-4 text-slate-400 border border-dashed border-slate-200 dark:border-slate-800 rounded-lg">
                    {isProductsEnabled
                      ? 'No items added yet. Add a service above or click "+ Add" to select products.'
                      : "No items added yet. Add a service or item above."}
                  </div>
                ) : (
                  <div className="border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
                    <table className="w-full text-xs text-left">
                      <thead className="bg-slate-50 dark:bg-slate-800 text-slate-500 uppercase">
                        <tr>
                          <th className="p-2.5">Item</th>
                          <th className="p-2.5 w-20">Qty</th>
                          <th className="p-2.5 w-24">Price ({getCurrencySymbol(orderCurrency)})</th>
                          <th className="p-2.5 w-24">Total</th>
                          <th className="p-2.5 w-8"></th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {orderLines.map((line, idx) => (
                          <tr key={idx}>
                            <td className="p-2.5 font-medium">{line.variantName}</td>
                            <td className="p-2.5">
                              <input
                                type="number"
                                min={1}
                                value={line.quantity}
                                onChange={(e) => handleUpdateLineQuantity(idx, parseInt(e.target.value) || 1)}
                                className="w-16 px-1.5 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                              />
                            </td>
                            <td className="p-2.5 font-mono">
                              <input
                                type="number"
                                min={0}
                                step={0.01}
                                value={line.unitPrice}
                                onChange={(e) => handleUpdateLinePrice(idx, parseFloat(e.target.value) || 0)}
                                className="w-20 px-1.5 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                              />
                            </td>
                            <td className="p-2.5 font-mono font-semibold">
                              {formatCurrency(line.quantity * line.unitPrice, orderCurrency)}
                            </td>
                            <td className="p-2.5 text-right">
                              <button
                                type="button"
                                onClick={() => handleRemoveLine(idx)}
                                className="text-slate-400 hover:text-rose-500"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {/* Totals Summary */}
              <div className="bg-slate-50 dark:bg-slate-800/40 p-4 rounded-xl space-y-1.5 text-sm">
                <div className="flex justify-between text-slate-500 text-xs">
                  <span>Subtotal:</span>
                  <span className="font-mono">{formatCurrency(previewSubtotal, orderCurrency)}</span>
                </div>
                <div className="flex justify-between font-bold text-slate-900 dark:text-white pt-2 border-t border-slate-200 dark:border-slate-700">
                  <span>Estimated Total:</span>
                  <span className="font-mono text-primary text-base">{formatCurrency(previewGrandTotal, orderCurrency)}</span>
                </div>
              </div>

              {/* Notes */}
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400">
                  4. Notes / Instructions
                </label>
                <textarea
                  rows={2}
                  value={orderNotes}
                  onChange={(e) => setOrderNotes(e.target.value)}
                  placeholder="Optional delivery notes or customer reference..."
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                />
              </div>

              {/* 5. Custom Operational Fields */}
              {salesOrderFieldDefs.length > 0 && (
                <div className="space-y-3 pt-3 border-t border-slate-200 dark:border-slate-800">
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400">
                    5. Operational & Shipping Custom Fields
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {salesOrderFieldDefs.map((def) => {
                      const val = orderCustomFields[def.key] ?? "";

                      if (def.type === "BOOLEAN") {
                        return (
                          <div key={def.key} className="flex items-center gap-2 pt-2 sm:col-span-2">
                            <input
                              type="checkbox"
                              id={`create-field-${def.key}`}
                              checked={!!orderCustomFields[def.key]}
                              onChange={(e) =>
                                setOrderCustomFields((prev) => ({
                                  ...prev,
                                  [def.key]: e.target.checked,
                                }))
                              }
                              className="w-4 h-4 rounded text-primary focus:ring-primary border-slate-300"
                            />
                            <label
                              htmlFor={`create-field-${def.key}`}
                              className="text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer"
                            >
                              {def.label} {def.required && <span className="text-rose-500">*</span>}
                            </label>
                          </div>
                        );
                      }

                      if (def.type === "OPTION" && def.options && def.options.length > 0) {
                        return (
                          <div key={def.key}>
                            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                              {def.label} {def.required && <span className="text-rose-500">*</span>}
                            </label>
                            <select
                              value={val}
                              onChange={(e) =>
                                setOrderCustomFields((prev) => ({
                                  ...prev,
                                  [def.key]: e.target.value,
                                }))
                              }
                              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                            >
                              <option value="">Select {def.label}...</option>
                              {def.options.map((opt) => (
                                <option key={opt.value} value={opt.value}>
                                  {opt.label}
                                </option>
                              ))}
                            </select>
                          </div>
                        );
                      }

                      return (
                        <div key={def.key}>
                          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                            {def.label} {def.required && <span className="text-rose-500">*</span>}
                          </label>
                          <input
                            type={
                              def.type === "NUMBER" || def.type === "CURRENCY"
                                ? "number"
                                : def.type === "DATE"
                                ? "date"
                                : def.type === "DATE_TIME"
                                ? "datetime-local"
                                : "text"
                            }
                            value={val}
                            placeholder={def.description || `Enter ${def.label}...`}
                            onChange={(e) =>
                              setOrderCustomFields((prev) => ({
                                ...prev,
                                [def.key]:
                                  def.type === "NUMBER" || def.type === "CURRENCY"
                                    ? e.target.value === "" ? "" : Number(e.target.value)
                                    : e.target.value,
                              }))
                            }
                            className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                          />
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Modal Actions */}
              <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={handleCloseCreateModal}
                  className="px-4 py-2 text-sm font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={createOrderMutation.isPending || orderLines.length === 0}
                  className="px-5 py-2 text-sm font-medium rounded-lg text-white bg-primary hover:bg-primary/90 disabled:opacity-50 transition-colors"
                >
                  {createOrderMutation.isPending ? "Creating..." : "Save Draft Order"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CONFIRM ORDER MODAL */}
      {isConfirmModalOpen && confirmOrderTarget && (() => {
        const serviceOnly = isServiceOnlyOrder(confirmOrderTarget);
        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-in fade-in duration-200">
            <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-xl w-full max-w-md p-6 border border-slate-200 dark:border-slate-800 space-y-4">
              <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <CheckCircle2 className="w-5 h-5 text-blue-600" />
                Confirm Sales Order: {confirmOrderTarget.orderId}
              </h3>
              <p className="text-xs text-slate-500 leading-relaxed">
                {serviceOnly
                  ? "Confirming this service order locks the agreed items and prices. No warehouse or stock deduction is required."
                  : "Confirming this order locks the commercial agreement and deducts stock from inventory for tracked product lines."}
              </p>

              {actionError && (
                <div className="p-3 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 rounded-lg text-xs text-rose-700 dark:text-rose-300 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{actionError}</span>
                </div>
              )}

              <form onSubmit={handleConfirmSubmit} className="space-y-4 pt-2">
                {!serviceOnly && (
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Select Fulfillment Warehouse:
                    </label>
                    <select
                      required
                      value={confirmLocationId}
                      onChange={(e) => setConfirmLocationId(e.target.value)}
                      className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                    >
                      <option value="">Select location...</option>
                      {(locationsData?.data || []).map((loc) => (
                        <option key={loc._id} value={loc._id}>
                          {loc.name} {loc.code ? `(${loc.code})` : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div className="flex justify-end gap-3 pt-3 border-t border-slate-200 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => setIsConfirmModalOpen(false)}
                    className="px-4 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={confirmOrderMutation.isPending || (!serviceOnly && !confirmLocationId)}
                    className="px-4 py-2 text-xs font-semibold rounded-lg text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-50"
                  >
                    {confirmOrderMutation.isPending
                      ? serviceOnly
                        ? "Confirming..."
                        : "Deducting Stock..."
                      : serviceOnly
                        ? "Confirm Service Order"
                        : "Confirm & Deduct Stock"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        );
      })()}

      {/* ORDER DETAIL DRAWER */}
      {selectedOrderId && (
        <div
          className="fixed inset-0 z-40 flex justify-end bg-black/40 backdrop-blur-xs animate-in fade-in duration-200"
          onClick={(e) => {
            if (e.target === e.currentTarget) handleCloseOrderDrawer();
          }}
        >
          <div className="w-full max-w-xl bg-white dark:bg-slate-900 h-full shadow-2xl flex flex-col border-l border-slate-200 dark:border-slate-800">
            {/* Drawer Header */}
            <div className="p-5 border-b border-slate-200 dark:border-slate-800 flex justify-between items-center">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-lg font-bold text-slate-900 dark:text-white">
                    {selectedOrderId}
                  </span>
                  {activeOrder && getStatusBadge(activeOrder.status)}
                </div>
                <div className="text-xs text-slate-400 mt-1">
                  Created {activeOrder ? new Date(activeOrder.createdAt).toLocaleString() : ""}
                </div>
              </div>
              <button
                onClick={handleCloseOrderDrawer}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1"
              >
                ✕
              </button>
            </div>

            {/* Drawer Content */}
            <div className="flex-1 overflow-y-auto p-6 space-y-6">
              {isLoadingActiveOrder ? (
                <div className="py-12 text-center text-sm text-slate-400">Loading order details...</div>
              ) : isErrorActiveOrder || !activeOrder ? (
                <div className="py-12 text-center text-slate-500 space-y-3">
                  <div className="w-10 h-10 rounded-full bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-rose-600 dark:text-rose-400 flex items-center justify-center mx-auto">
                    <AlertCircle className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="font-semibold text-slate-900 dark:text-white">Order Not Found</p>
                    <p className="text-xs text-slate-400 mt-1">The requested sales order could not be located in this workspace.</p>
                  </div>
                  <button
                    onClick={handleCloseOrderDrawer}
                    className="px-3 py-1.5 text-xs font-medium rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-900 dark:text-white"
                  >
                    Close
                  </button>
                </div>
              ) : (
                <>
                  {actionError && (
                    <div className="p-3 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 rounded-lg text-xs text-rose-700 dark:text-rose-300 flex items-center gap-2">
                      <AlertCircle className="w-4 h-4 shrink-0" />
                      <span>{actionError}</span>
                    </div>
                  )}

                  {/* Customer Snapshot Card */}
                  <div className="p-4 bg-slate-50 dark:bg-slate-800/40 rounded-xl space-y-2 border border-slate-200 dark:border-slate-800">
                    <div className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
                      Customer Snapshot
                    </div>
                    <div className="font-medium text-slate-900 dark:text-white flex items-center gap-1.5">
                      {activeOrder.customer.customerType === "COMPANY" ? (
                        <Building2 className="w-4 h-4 text-slate-400" />
                      ) : (
                        <User className="w-4 h-4 text-slate-400" />
                      )}
                      {activeOrder.customer.displayName}
                    </div>
                    {activeOrder.customer.email && (
                      <div className="text-xs text-slate-500">Email: {activeOrder.customer.email}</div>
                    )}
                    {activeOrder.customer.phone && (
                      <div className="text-xs text-slate-500">Phone: {activeOrder.customer.phone}</div>
                    )}
                  </div>

                  {/* Line Items */}
                  <div className="space-y-2">
                    <div className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
                      Ordered Line Items ({activeOrder.lines.length})
                    </div>
                    <div className="border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-slate-50 dark:bg-slate-800 text-slate-500">
                          <tr>
                            <th className="p-2.5">Item</th>
                            <th className="p-2.5 text-center">Qty</th>
                            <th className="p-2.5 text-right">Price</th>
                            <th className="p-2.5 text-right">Total</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                          {activeOrder.lines.map((line, i) => (
                            <tr key={i}>
                              <td className="p-2.5">
                                <div className="font-medium text-slate-900 dark:text-white">
                                  {line.variantName || line.productName}
                                </div>
                                {line.sku && <div className="text-[10px] text-slate-400">SKU: {line.sku}</div>}
                              </td>
                              <td className="p-2.5 text-center font-mono">{line.quantity}</td>
                              <td className="p-2.5 text-right font-mono">{formatCurrency(line.unitPrice, activeOrder.currency)}</td>
                              <td className="p-2.5 text-right font-mono font-semibold">
                                {formatCurrency(line.lineTotal, activeOrder.currency)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {/* Financial Breakdown */}
                  <div className="p-4 bg-slate-50 dark:bg-slate-800/40 rounded-xl space-y-2 text-xs">
                    <div className="flex justify-between text-slate-500">
                      <span>Subtotal</span>
                      <span className="font-mono">{formatCurrency(activeOrder.subtotal, activeOrder.currency)}</span>
                    </div>
                    {activeOrder.discountAmount > 0 && (
                      <div className="flex justify-between text-rose-500">
                        <span>Discount</span>
                        <span className="font-mono">-{formatCurrency(activeOrder.discountAmount, activeOrder.currency)}</span>
                      </div>
                    )}
                    {activeOrder.taxAmount > 0 && (
                      <div className="flex justify-between text-slate-500">
                        <span>Tax</span>
                        <span className="font-mono">+{formatCurrency(activeOrder.taxAmount, activeOrder.currency)}</span>
                      </div>
                    )}
                    <div className="flex justify-between text-sm font-bold text-slate-900 dark:text-white pt-2 border-t border-slate-200 dark:border-slate-700">
                      <span>Grand Total</span>
                      <span className="font-mono text-primary">{formatCurrency(activeOrder.grandTotal, activeOrder.currency)}</span>
                    </div>
                  </div>

                  {/* Fulfilment Status Card */}
                  <div className="p-4 bg-slate-50 dark:bg-slate-800/40 rounded-xl space-y-3 border border-slate-200 dark:border-slate-800">
                    <div className="flex items-center justify-between">
                      <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                        <Truck className="w-3.5 h-3.5 text-slate-500" />
                        Fulfilment Status
                      </div>
                      <div>{getFulfilmentBadge(activeOrder.status)}</div>
                    </div>
                    {activeOrder.fulfilledAt ? (
                      <div className="text-xs text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5 bg-emerald-50/50 dark:bg-emerald-950/30 p-2.5 rounded-lg border border-emerald-100 dark:border-emerald-900/40">
                        <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                        <span>Fulfilled on {new Date(activeOrder.fulfilledAt).toLocaleString()}</span>
                      </div>
                    ) : activeOrder.status === "CONFIRMED" ? (
                      <div className="text-xs text-amber-800 dark:text-amber-300 flex items-center justify-between bg-amber-50/60 dark:bg-amber-950/30 p-2.5 rounded-lg border border-amber-200/60 dark:border-amber-900/40">
                        <div className="flex items-center gap-1.5">
                          <Clock className="w-4 h-4 shrink-0 text-amber-600 dark:text-amber-400" />
                          <span>Ready for fulfilment (Stock deducted upon confirmation).</span>
                        </div>
                        <button
                          onClick={() => fulfillOrderMutation.mutate(activeOrder.orderId)}
                          disabled={fulfillOrderMutation.isPending}
                          className="px-2.5 py-1 text-xs font-semibold rounded-md bg-emerald-600 text-white hover:bg-emerald-700 transition-colors shadow-xs ml-2 shrink-0"
                        >
                          {fulfillOrderMutation.isPending ? "Fulfilling..." : "Mark Fulfilled"}
                        </button>
                      </div>
                    ) : (
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        {activeOrder.status === "DRAFT"
                          ? "Order is currently in DRAFT status. Fulfilment is unlocked once order is confirmed."
                          : "Order is CANCELLED."}
                      </div>
                    )}
                  </div>

                  {/* Operational & Shipping Metadata (Field Engine Custom Fields) */}
                  <div className="p-4 bg-slate-50 dark:bg-slate-800/40 rounded-xl space-y-3 border border-slate-200 dark:border-slate-800">
                    <div className="flex items-center justify-between">
                      <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                        <Tag className="w-3.5 h-3.5 text-slate-500" />
                        Operational & Shipping Fields
                      </div>
                      {salesOrderFieldDefs.length > 0 && activeOrder.status !== "CANCELLED" && (
                        <button
                          type="button"
                          onClick={handleSaveCustomFields}
                          disabled={isSavingCustomFields}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-white bg-primary hover:bg-primary/90 rounded-md transition-colors shadow-xs"
                        >
                          {isSavingCustomFields ? (
                            <Loader2 className="w-3 h-3 animate-spin" />
                          ) : (
                            <Save className="w-3 h-3" />
                          )}
                          Save Fields
                        </button>
                      )}
                    </div>

                    {customFieldsSuccess && (
                      <div className="p-2 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 rounded-lg text-xs text-emerald-700 dark:text-emerald-300 flex items-center gap-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                        <span>Custom operational fields updated successfully!</span>
                      </div>
                    )}

                    {salesOrderFieldDefs.length === 0 ? (
                      <div className="text-xs text-slate-500 py-1">
                        No custom fields configured for Sales Orders yet. You can configure fields like Tracking Number, Courier, Shipping Status, or Dispatch Date in{" "}
                        <Link href="/settings" className="text-primary underline font-medium">
                          Settings &gt; Custom Fields
                        </Link>.
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                        {salesOrderFieldDefs.map((def) => {
                          const val = drawerCustomFields[def.key] ?? "";
                          const isLocked = activeOrder.status === "CANCELLED";

                          if (def.type === "BOOLEAN") {
                            return (
                              <div key={def.key} className="flex items-center gap-2 pt-2 sm:col-span-2">
                                <input
                                  type="checkbox"
                                  id={`drawer-field-${def.key}`}
                                  disabled={isLocked}
                                  checked={!!drawerCustomFields[def.key]}
                                  onChange={(e) =>
                                    setDrawerCustomFields((prev) => ({
                                      ...prev,
                                      [def.key]: e.target.checked,
                                    }))
                                  }
                                  className="w-4 h-4 rounded text-primary focus:ring-primary border-slate-300 disabled:opacity-50"
                                />
                                <label
                                  htmlFor={`drawer-field-${def.key}`}
                                  className="text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer"
                                >
                                  {def.label} {def.required && <span className="text-rose-500">*</span>}
                                </label>
                              </div>
                            );
                          }

                          if (def.type === "OPTION" && def.options && def.options.length > 0) {
                            return (
                              <div key={def.key}>
                                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                                  {def.label} {def.required && <span className="text-rose-500">*</span>}
                                </label>
                                <select
                                  disabled={isLocked}
                                  value={val}
                                  onChange={(e) =>
                                    setDrawerCustomFields((prev) => ({
                                      ...prev,
                                      [def.key]: e.target.value,
                                    }))
                                  }
                                  className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 disabled:opacity-50"
                                >
                                  <option value="">Select {def.label}...</option>
                                  {def.options.map((opt) => (
                                    <option key={opt.value} value={opt.value}>
                                      {opt.label}
                                    </option>
                                  ))}
                                </select>
                              </div>
                            );
                          }

                          return (
                            <div key={def.key}>
                              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                                {def.label} {def.required && <span className="text-rose-500">*</span>}
                              </label>
                              <input
                                type={
                                  def.type === "NUMBER" || def.type === "CURRENCY"
                                    ? "number"
                                    : def.type === "DATE"
                                    ? "date"
                                    : def.type === "DATE_TIME"
                                    ? "datetime-local"
                                    : "text"
                                }
                                disabled={isLocked}
                                value={val}
                                placeholder={def.description || `Enter ${def.label}...`}
                                onChange={(e) =>
                                  setDrawerCustomFields((prev) => ({
                                    ...prev,
                                    [def.key]:
                                      def.type === "NUMBER" || def.type === "CURRENCY"
                                        ? e.target.value === "" ? "" : Number(e.target.value)
                                        : e.target.value,
                                  }))
                                }
                                className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 disabled:opacity-50"
                              />
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Order Metadata */}
                  {activeOrder.notes && (
                    <div className="text-xs text-slate-500 p-3 bg-slate-50 dark:bg-slate-800/40 rounded-lg">
                      <span className="font-semibold text-slate-700 dark:text-slate-300">Notes: </span>
                      {activeOrder.notes}
                    </div>
                  )}

                  {activeOrder.cancelledReason && (
                    <div className="text-xs text-rose-600 dark:text-rose-400 p-3 bg-rose-50 dark:bg-rose-950/40 rounded-lg">
                      <span className="font-semibold">Cancellation Reason: </span>
                      {activeOrder.cancelledReason}
                    </div>
                  )}

                  {/* Related Returns */}
                  {relatedReturns && relatedReturns.length > 0 && (
                    <div className="space-y-2">
                      <div className="text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
                        <RotateCcw className="w-3.5 h-3.5" />
                        Related Returns ({relatedReturns.length})
                      </div>
                      <div className="border border-slate-200 dark:border-slate-800 rounded-lg divide-y divide-slate-100 dark:divide-slate-800 bg-white dark:bg-slate-900 overflow-hidden text-xs">
                        {relatedReturns.map((ret) => (
                          <div key={ret.returnId} className="p-3 flex items-center justify-between">
                            <div>
                              <div className="font-semibold text-slate-800 dark:text-slate-200 font-mono">
                                {ret.returnId}
                              </div>
                              <div className="text-[11px] text-slate-500">
                                {new Date(ret.createdAt).toLocaleDateString()} • {ret.lines.length} items • {formatCurrency(ret.refundAmount, ret.currency || activeOrder.currency)}
                              </div>
                            </div>
                            <div className="flex items-center gap-2">
                              <span
                                className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold ${
                                  ret.status === "CONFIRMED"
                                    ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"
                                    : ret.status === "DRAFT"
                                    ? "bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300"
                                    : "bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300"
                                }`}
                              >
                                {ret.status}
                              </span>
                              <Link
                                href="/sales/returns"
                                className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                                title="View in Returns"
                              >
                                <Eye className="w-3.5 h-3.5" />
                              </Link>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Actions Bar */}
                  <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex flex-col gap-2">
                    {activeOrder.status === "DRAFT" && (
                      <button
                        onClick={() => handleOpenConfirmDialog(activeOrder)}
                        className="w-full py-2.5 px-4 text-xs font-semibold rounded-lg text-white bg-blue-600 hover:bg-blue-700 transition-colors shadow-sm"
                      >
                        Confirm Order (Deduct Stock)
                      </button>
                    )}

                    {activeOrder.status === "CONFIRMED" && (
                      <>
                        <button
                          onClick={() => fulfillOrderMutation.mutate(activeOrder.orderId)}
                          disabled={fulfillOrderMutation.isPending}
                          className="w-full py-2.5 px-4 text-xs font-semibold rounded-lg text-white bg-emerald-600 hover:bg-emerald-700 transition-colors shadow-sm"
                        >
                          {fulfillOrderMutation.isPending ? "Fulfilling..." : "Mark as Fulfilled"}
                        </button>
                        <button
                          onClick={() => {
                            if (confirm("Are you sure you want to cancel this order? Deducted stock will be restored.")) {
                              cancelOrderMutation.mutate({ id: activeOrder.orderId });
                            }
                          }}
                          disabled={cancelOrderMutation.isPending}
                          className="w-full py-2 px-4 text-xs font-semibold rounded-lg border border-rose-200 dark:border-rose-900 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950 transition-colors"
                        >
                          {cancelOrderMutation.isPending ? "Cancelling..." : "Cancel Order (Restore Stock)"}
                        </button>
                      </>
                    )}

                    {(activeOrder.status === "CONFIRMED" || activeOrder.status === "FULFILLED") && (
                      <Link
                        href={`/sales/returns?orderId=${activeOrder.orderId}`}
                        className="w-full py-2 px-4 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-850 transition-colors flex items-center justify-center gap-2 text-center"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        Create Sales Return
                      </Link>
                    )}

                    {activeOrder.status === "FULFILLED" && (
                      <div className="p-3 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 rounded-lg text-xs text-center font-medium">
                        Order has been successfully fulfilled. Post-fulfillment item returns require the Sales Return process.
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* QUICK ADD COMPANY MODAL */}
      {showQuickAddCompany && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-in fade-in duration-150">
          <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-xl w-full max-w-md p-6 border border-slate-200 dark:border-slate-800 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
              <h3 className="font-bold text-slate-900 dark:text-white flex items-center gap-2 text-base">
                <Building2 className="w-5 h-5 text-indigo-600" />
                Quick Add Company
              </h3>
              <button
                type="button"
                onClick={() => setShowQuickAddCompany(false)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {quickCompanyError && (
              <div className="p-3 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 text-xs rounded-lg flex items-center gap-1.5">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{quickCompanyError}</span>
              </div>
            )}

            {/* Autofill from contact */}
            {contactList.some((c) => c.company && c.company.trim()) && (
              <div className="p-2.5 bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-100 dark:border-indigo-900/40 rounded-lg">
                <label className="block text-[11px] font-semibold text-indigo-900 dark:text-indigo-300 mb-1">
                  Autofill from Contact's company name:
                </label>
                <select
                  onChange={(e) => {
                    if (e.target.value) {
                      setQuickCompanyName(e.target.value);
                    }
                  }}
                  className="w-full text-xs px-2.5 py-1.5 rounded border border-indigo-200 dark:border-indigo-800 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200"
                >
                  <option value="">Select a contact company...</option>
                  {Array.from(new Set(contactList.map((c) => c.company?.trim()).filter(Boolean) as string[])).map((comp: string) => (
                    <option key={comp} value={comp}>
                      {comp}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <form onSubmit={handleCreateQuickCompany} className="space-y-3 pt-1">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Company Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g., Acme Global Ltd."
                  value={quickCompanyName}
                  onChange={(e) => setQuickCompanyName(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-lg text-sm bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Industry (Optional)
                </label>
                <input
                  type="text"
                  placeholder="e.g., Retail, Manufacturing"
                  value={quickCompanyIndustry}
                  onChange={(e) => setQuickCompanyIndustry(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-lg text-sm bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Domain
                  </label>
                  <input
                    type="text"
                    placeholder="acme.com"
                    value={quickCompanyDomain}
                    onChange={(e) => setQuickCompanyDomain(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-lg text-sm bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Website
                  </label>
                  <input
                    type="text"
                    placeholder="https://acme.com"
                    value={quickCompanyWebsite}
                    onChange={(e) => setQuickCompanyWebsite(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-lg text-sm bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowQuickAddCompany(false)}
                  className="px-3.5 py-1.5 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 text-xs font-medium rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isCreatingCompany}
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 bg-indigo-600 text-white text-xs font-medium rounded-lg hover:bg-indigo-700 transition disabled:opacity-50"
                >
                  {isCreatingCompany ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      Saving...
                    </>
                  ) : (
                    "Save & Select"
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* QUICK ADD PERSON MODAL */}
      {showQuickAddPerson && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-in fade-in duration-150">
          <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-xl w-full max-w-md p-6 border border-slate-200 dark:border-slate-800 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
              <h3 className="font-bold text-slate-900 dark:text-white flex items-center gap-2 text-base">
                <User className="w-5 h-5 text-indigo-600" />
                Quick Add Person
              </h3>
              <button
                type="button"
                onClick={() => setShowQuickAddPerson(false)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {quickPersonError && (
              <div className="p-3 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 text-xs rounded-lg flex items-center gap-1.5">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{quickPersonError}</span>
              </div>
            )}

            {/* Autofill from existing contacts */}
            {contactList.length > 0 && (
              <div className="p-2.5 bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-100 dark:border-indigo-900/40 rounded-lg">
                <label className="block text-[11px] font-semibold text-indigo-900 dark:text-indigo-300 mb-1">
                  Autofill from WhatsApp Contact (optional):
                </label>
                <select
                  onChange={(e) => {
                    const found = contactList.find((c) => c._id === e.target.value);
                    if (found) {
                      const parts = (found.displayName || "").trim().split(" ");
                      setQuickPersonFirstName(parts[0] || "");
                      setQuickPersonLastName(parts.slice(1).join(" ") || "");
                      setQuickPersonPhone(found.phoneNumberE164 || found.phoneNumber || "");
                      setQuickPersonEmail(found.email || "");
                    }
                  }}
                  className="w-full text-xs px-2.5 py-1.5 rounded border border-indigo-200 dark:border-indigo-800 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200"
                >
                  <option value="">Select a contact...</option>
                  {contactList.map((c) => (
                    <option key={c._id} value={c._id}>
                      {c.displayName || c.phoneNumberE164} {c.company ? `(${c.company})` : ""}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <form onSubmit={handleCreateQuickPerson} className="space-y-3 pt-1">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    First Name <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g., Rahul"
                    value={quickPersonFirstName}
                    onChange={(e) => setQuickPersonFirstName(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-lg text-sm bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Last Name
                  </label>
                  <input
                    type="text"
                    placeholder="e.g., Sharma"
                    value={quickPersonLastName}
                    onChange={(e) => setQuickPersonLastName(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-lg text-sm bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Email
                </label>
                <input
                  type="email"
                  placeholder="name@company.com"
                  value={quickPersonEmail}
                  onChange={(e) => setQuickPersonEmail(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-lg text-sm bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Phone Number
                </label>
                <PhoneInput
                  countryCode={quickPersonCountryCode}
                  dialCode={quickPersonDialCode}
                  inputClassName="h-auto px-3 py-2 border-slate-300 dark:border-slate-700 rounded-lg text-sm bg-white dark:bg-slate-800"
                  onChange={(next) => {
                    setQuickPersonPhone(next.phone);
                    setQuickPersonCountryCode(next.countryCode);
                    setQuickPersonDialCode(next.dialCode);
                  }}
                  placeholder="98765 43210"
                  selectClassName="h-auto px-2 py-2 border-slate-300 dark:border-slate-700 rounded-lg text-sm bg-white dark:bg-slate-800"
                  value={quickPersonPhone}
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowQuickAddPerson(false)}
                  className="px-3.5 py-1.5 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 text-xs font-medium rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isCreatingPerson}
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 bg-indigo-600 text-white text-xs font-medium rounded-lg hover:bg-indigo-700 transition disabled:opacity-50"
                >
                  {isCreatingPerson ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      Saving...
                    </>
                  ) : (
                    "Save & Select"
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
