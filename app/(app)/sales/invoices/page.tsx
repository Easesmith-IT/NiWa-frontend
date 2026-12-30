"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  FileText,
  Search,
  Plus,
  CheckCircle2,
  XCircle,
  Clock,
  Building2,
  User,
  AlertCircle,
  Eye,
  ArrowRight,
  Receipt,
  DollarSign,
  Trash2,
  CreditCard,
  Printer,
} from "lucide-react";
import {
  getInvoices,
  getInvoice,
  getInvoicePrimaryId,
  getInvoiceSecondaryId,
  getLaundryLineClothCount,
  createInvoice,
  createInvoiceFromSalesOrder,
  issueInvoice,
  cancelInvoice,
  updateInvoiceShowPreviousDue,
  recordPayment,
  getInvoicePayments,
  getInvoiceSettings,
  getCurrencies,
  InvoiceItem,
  InvoiceStatus,
  PaymentStatus,
  PaymentItem,
  PaymentMethod,
  getSalesOrders,
  BillDiscountInput,
} from "lib/api/sales-api";
import { BillDiscountControl, computeBillDiscountPreview } from "components/sales/BillDiscountControl";

import { productsApi, ProductItem } from "lib/api/products-api";
import { apiClient } from "lib/api/api-client";
import { queryKeys } from "lib/api/query-keys";
import { useWorkspaceModules } from "lib/workspace/use-workspace-modules";
import { useWorkspace } from "lib/workspace/workspace-context";
import { InvoicePrintPreviewModal } from "components/sales/InvoicePrintPreviewModal";
import { mapInvoiceSettingsToDocumentProps } from "lib/utils/invoice-settings-mapper";
import { getDueDateStatus } from "features/sales/utils/due-date-helper";
import { formatCurrency, getCurrencySymbol, COMMON_CURRENCIES } from "features/sales/utils/currency-formatter";

interface VariantOption {
  _id: string;
  variantId?: string;
  name: string;
  sku?: string;
  sellingPrice: number;
}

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

export default function InvoicesPage() {
  const queryClient = useQueryClient();

  // Search & Filter state
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [paymentStatusFilter, setPaymentStatusFilter] = useState<string>("ALL");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search.trim());
    }, 300);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    setPage(1);
  }, [debouncedSearch, pageSize]);

  // Active drawer & modal state
  const searchParams = useSearchParams();
  const initialInvoiceId = searchParams.get("invoiceId");
  const [selectedInvoiceId, setSelectedInvoiceId] = useState<string | null>(initialInvoiceId);

  useEffect(() => {
    if (initialInvoiceId) {
      setSelectedInvoiceId(initialInvoiceId);
    }
  }, [initialInvoiceId]);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isConvertModalOpen, setIsConvertModalOpen] = useState(false);
  const [isCancelModalOpen, setIsCancelModalOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState("");
  const [actionError, setActionError] = useState<string | null>(null);
  const [previewInvoice, setPreviewInvoice] = useState<InvoiceItem | null>(null);

  // Convert Order form state
  const [convertOrderId, setConvertOrderId] = useState<string>("");
  const [convertDueDate, setConvertDueDate] = useState<string>("");
  const [convertNotes, setConvertNotes] = useState<string>("");

  // Create Invoice form state
  const { activeWorkspaceId } = useWorkspace();
  const { isConfirmed: isModulesConfirmed, isModuleEnabled } = useWorkspaceModules();
  const isProductsEnabled = isModulesConfirmed && isModuleEnabled("products");

  const [customerType, setCustomerType] = useState<"PERSON" | "COMPANY">("PERSON");
  const [selectedCustomerId, setSelectedCustomerId] = useState<string>("");
  const [invoiceDueDate, setInvoiceDueDate] = useState<string>("");
  const [invoiceCurrency, setInvoiceCurrency] = useState<string>("INR");
  const [invoiceNotes, setInvoiceNotes] = useState<string>("");
  const [invoiceShowPreviousDue, setInvoiceShowPreviousDue] = useState<boolean>(false);
  const [isTogglingPrevDue, setIsTogglingPrevDue] = useState<boolean>(false);
  const [invoiceLines, setInvoiceLines] = useState<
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
  const [billDiscount, setBillDiscount] = useState<BillDiscountInput | null>(null);
  const [billDiscountReason, setBillDiscountReason] = useState("");

  // Payment form state
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
  const [paymentTargetInvoice, setPaymentTargetInvoice] = useState<InvoiceItem | null>(null);
  const [paymentAmount, setPaymentAmount] = useState<string>("");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("CASH");
  const [paymentRef, setPaymentRef] = useState<string>("");
  const [paymentDate, setPaymentDate] = useState<string>("");
  const [paymentNotes, setPaymentNotes] = useState<string>("");
  const [paymentError, setPaymentError] = useState<string | null>(null);

  // Queries
  const { data: invoicesData, isLoading: isLoadingInvoices } = useQuery({
    queryKey: [
      ...queryKeys.invoices,
      { status: statusFilter, paymentStatus: paymentStatusFilter, search: debouncedSearch, page, pageSize },
    ],
    queryFn: () =>
      getInvoices({
        status: statusFilter === "ALL" ? undefined : statusFilter,
        paymentStatus: paymentStatusFilter === "ALL" ? undefined : paymentStatusFilter,
        search: debouncedSearch || undefined,
        page,
        limit: pageSize,
      }),
  });
  const pagination = invoicesData?.pagination;

  const { data: activeInvoice, isLoading: isLoadingActiveInvoice } = useQuery({
    queryKey: selectedInvoiceId ? queryKeys.invoice(selectedInvoiceId) : ["null-invoice"],
    queryFn: () => (selectedInvoiceId ? getInvoice(selectedInvoiceId) : null),
    enabled: !!selectedInvoiceId,
  });

  const { data: invoicePayments = [], isLoading: isLoadingInvoicePayments } = useQuery({
    queryKey: selectedInvoiceId ? queryKeys.invoicePayments(selectedInvoiceId) : ["null-invoice-payments"],
    queryFn: () => (selectedInvoiceId ? getInvoicePayments(selectedInvoiceId) : []),
    enabled: !!selectedInvoiceId,
  });


  // Query CRM Customers for modal
  const { data: personsData } = useQuery({
    queryKey: ["crm-people"],
    queryFn: async () => {
      const res = await apiClient.get<{ success: boolean; data: CrmPerson[] }>("/api/crm/people", {
        params: { limit: 100 },
      });
      return res.data.data;
    },
    enabled: isCreateModalOpen && customerType === "PERSON",
  });

  const { data: companiesData } = useQuery({
    queryKey: ["crm-companies"],
    queryFn: async () => {
      const res = await apiClient.get<{ success: boolean; data: CrmCompany[] }>("/api/crm/companies", {
        params: { limit: 100 },
      });
      return res.data.data;
    },
    enabled: isCreateModalOpen && customerType === "COMPANY",
  });

  // Query Catalog Products & Variants for modal
  const { data: productsData } = useQuery({
    queryKey: [...queryKeys.products, activeWorkspaceId],
    queryFn: () => productsApi.getProducts({ limit: 100 }),
    enabled: isCreateModalOpen && isProductsEnabled,
  });

  // Query Confirmed/Fulfilled Sales Orders for conversion modal
  const { data: convertableOrdersData } = useQuery({
    queryKey: [...queryKeys.salesOrders, "convertable"],
    queryFn: async () => {
      const confirmedRes = await getSalesOrders({ status: "CONFIRMED", limit: 50 });
      const fulfilledRes = await getSalesOrders({ status: "FULFILLED", limit: 50 });
      return [...confirmedRes.data, ...fulfilledRes.data];
    },
    enabled: isConvertModalOpen,
  });

  // Query Workspace Invoice Settings for print/preview presentation
  const { data: invoiceSettings } = useQuery({
    queryKey: queryKeys.invoiceSettings,
    queryFn: getInvoiceSettings,
  });

  const { data: currenciesData } = useQuery({
    queryKey: queryKeys.currencies,
    queryFn: getCurrencies,
  });

  const { businessInfo, paymentInstructions, design } = mapInvoiceSettingsToDocumentProps(invoiceSettings);

  // Mutations
  const createInvoiceMutation = useMutation({
    mutationFn: createInvoice,
    onSuccess: (newInvoice) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.invoices });
      setIsCreateModalOpen(false);
      resetCreateForm();
      setSelectedInvoiceId(newInvoice._id);
    },
    onError: (err: any) => {
      setActionError(err.response?.data?.error?.message || err.message || "Failed to create invoice");
    },
  });

  const convertOrderMutation = useMutation({
    mutationFn: ({ orderId, options }: { orderId: string; options?: { dueDate?: string | null; notes?: string | null } }) =>
      createInvoiceFromSalesOrder(orderId, options),
    onSuccess: (newInvoice) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.invoices });
      setIsConvertModalOpen(false);
      setConvertOrderId("");
      setConvertDueDate("");
      setConvertNotes("");
      setSelectedInvoiceId(newInvoice._id);
    },
    onError: (err: any) => {
      setActionError(err.response?.data?.error?.message || err.message || "Failed to convert sales order");
    },
  });

  const issueInvoiceMutation = useMutation({
    mutationFn: issueInvoice,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.invoices });
      if (selectedInvoiceId) {
        queryClient.invalidateQueries({ queryKey: queryKeys.invoice(selectedInvoiceId) });
      }
    },
    onError: (err: any) => {
      setActionError(err.response?.data?.error?.message || err.message || "Failed to issue invoice");
    },
  });

  const cancelInvoiceMutation = useMutation({
    mutationFn: ({ id, reason }: { id: string; reason?: string }) => cancelInvoice(id, reason),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.invoices });
      if (selectedInvoiceId) {
        queryClient.invalidateQueries({ queryKey: queryKeys.invoice(selectedInvoiceId) });
      }
      setIsCancelModalOpen(false);
      setCancelReason("");
    },
    onError: (err: any) => {
      setActionError(err.response?.data?.error?.message || err.message || "Failed to cancel invoice");
    },
  });

  const recordPaymentMutation = useMutation({
    mutationFn: async () => {
      if (!paymentTargetInvoice) throw new Error("No invoice selected");
      const numAmount = parseFloat(paymentAmount);
      if (isNaN(numAmount) || numAmount <= 0) {
        throw new Error("Payment amount must be greater than 0");
      }
      if (numAmount > paymentTargetInvoice.balanceDue) {
        throw new Error(`Amount cannot exceed balance due (${formatCurrency(paymentTargetInvoice.balanceDue, paymentTargetInvoice.currency)})`);
      }
      return recordPayment({
        invoiceId: paymentTargetInvoice._id,
        amount: numAmount,
        currency: paymentTargetInvoice.currency,
        paymentMethod,
        paymentDate: paymentDate || undefined,
        transactionReference: paymentRef.trim() || undefined,
        notes: paymentNotes.trim() || undefined,
      });
    },
    onSuccess: () => {
      const targetId = selectedInvoiceId || paymentTargetInvoice?._id;
      setIsPaymentModalOpen(false);
      setPaymentTargetInvoice(null);
      setPaymentAmount("");
      setPaymentRef("");
      setPaymentNotes("");
      setPaymentError(null);
      queryClient.invalidateQueries({ queryKey: queryKeys.invoices });
      if (targetId) {
        queryClient.invalidateQueries({ queryKey: queryKeys.invoice(targetId) });
        queryClient.invalidateQueries({ queryKey: queryKeys.invoicePayments(targetId) });
      }
      queryClient.invalidateQueries({ queryKey: queryKeys.payments });
    },
    onError: (err: any) => {
      setPaymentError(err.response?.data?.error?.message || err.response?.data?.message || err.message || "Failed to record payment");
    },
  });

  const openPaymentModal = (invoice: InvoiceItem) => {
    setPaymentTargetInvoice(invoice);
    setPaymentAmount(invoice.balanceDue.toString());
    setPaymentMethod("CASH");
    setPaymentRef("");
    setPaymentDate(new Date().toISOString().split("T")[0]);
    setPaymentNotes("");
    setPaymentError(null);
    setIsPaymentModalOpen(true);
  };


  function resetCreateForm() {
    setCustomerType("PERSON");
    setSelectedCustomerId("");
    setInvoiceDueDate("");
    setInvoiceCurrency(invoiceSettings?.defaultCurrency || "INR");
    setInvoiceNotes("");
    setInvoiceLines([]);
    setInvoiceShowPreviousDue(false);
    setServiceDesc("");
    setServiceUnit("SERVICE");
    setServiceQty("1");
    setServicePrice("");
    setActionError(null);
  }

  function handleAddLine(variant: VariantOption, product: ProductItem) {
    setInvoiceLines((prev) => [
      ...prev,
      {
        lineType: "CATALOG",
        productVariantId: variant._id,
        variantName: `${product.name} — ${variant.name}`,
        quantity: 1,
        unitPrice: variant.sellingPrice,
        taxRatePercent: 0,
        discountValue: 0,
      },
    ]);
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
      setActionError("Please enter a valid price (0 or more).");
      return;
    }
    setActionError(null);
    setInvoiceLines((prev) => [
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

  function handleUpdateLineQuantity(index: number, quantity: number) {
    setInvoiceLines((prev) =>
      prev.map((line, idx) => (idx === index ? { ...line, quantity: Math.max(1, quantity) } : line))
    );
  }

  function handleUpdateLineUnitPrice(index: number, unitPrice: number) {
    setInvoiceLines((prev) =>
      prev.map((line, idx) => (idx === index ? { ...line, unitPrice: Math.max(0, isNaN(unitPrice) ? 0 : unitPrice) } : line))
    );
  }

  function handleUpdateLineDiscount(index: number, discountValue: number) {
    const clamped = Math.max(0, Math.min(100, isNaN(discountValue) ? 0 : discountValue));
    setInvoiceLines((prev) =>
      prev.map((line, idx) => (idx === index ? { ...line, discountValue: clamped } : line))
    );
  }

  function handleUpdateLineTax(index: number, taxRatePercent: number) {
    const clamped = Math.max(0, Math.min(100, isNaN(taxRatePercent) ? 0 : taxRatePercent));
    setInvoiceLines((prev) =>
      prev.map((line, idx) => (idx === index ? { ...line, taxRatePercent: clamped } : line))
    );
  }

  function handleRemoveLine(index: number) {
    setInvoiceLines((prev) => prev.filter((_, idx) => idx !== index));
  }

  // Calculate live preview totals for create modal
  const previewSubtotal = invoiceLines.reduce((acc, l) => acc + l.quantity * l.unitPrice, 0);
  const previewLineDiscount = invoiceLines.reduce((acc, l) => acc + (l.quantity * l.unitPrice * (l.discountValue || 0)) / 100, 0);
  const previewLineNet = previewSubtotal - previewLineDiscount;
  const { discountAmount: previewDocDiscount, finalAmount: previewNet } = computeBillDiscountPreview(
    previewLineNet,
    billDiscount
  );
  const previewDiscount = previewLineDiscount + previewDocDiscount;
  const taxScale = previewLineNet > 0 ? previewNet / previewLineNet : 1;
  const previewTax = invoiceLines.reduce((acc, l) => {
    const lineNet = l.quantity * l.unitPrice * (1 - (l.discountValue || 0) / 100) * taxScale;
    return acc + (lineNet * (l.taxRatePercent || 0)) / 100;
  }, 0);
  const previewGrandTotal = previewNet + previewTax;

  // Status badge styling helper
  function renderStatusBadge(status: InvoiceStatus) {
    switch (status) {
      case "DRAFT":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-neutral-100 text-neutral-700 dark:bg-neutral-800 dark:text-neutral-300">
            <Clock className="w-3 h-3" />
            Draft
          </span>
        );
      case "ISSUED":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-50 text-blue-700 border border-blue-200 dark:bg-blue-950/50 dark:text-blue-300 dark:border-blue-800">
            <CheckCircle2 className="w-3 h-3 text-blue-500" />
            Issued
          </span>
        );
      case "VOID":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-neutral-100 text-neutral-600 border border-neutral-300 dark:bg-neutral-800 dark:text-neutral-400 dark:border-neutral-700">
            <XCircle className="w-3 h-3 text-neutral-500" />
            Void
          </span>
        );
    }
  }

  function renderPaymentStatusBadge(status: PaymentStatus) {
    switch (status) {
      case "UNPAID":
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-amber-50 text-amber-700 border border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800">
            Unpaid
          </span>
        );
      case "PARTIAL":
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-sky-50 text-sky-700 border border-sky-200 dark:bg-sky-950/40 dark:text-sky-300 dark:border-sky-800">
            Partial
          </span>
        );
      case "PAID":
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800">
            Paid
          </span>
        );
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-neutral-900 dark:text-neutral-100 flex items-center gap-2">
            <FileText className="w-6 h-6 text-emerald-600 dark:text-emerald-400" />
            Invoices
          </h1>
          <p className="text-sm text-neutral-500 dark:text-neutral-400 mt-1">
            Commercial billing, balance tracking, and financial status management.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => {
              setActionError(null);
              setIsConvertModalOpen(true);
            }}
            className="inline-flex items-center gap-2 px-3 py-2 text-sm font-medium rounded-lg border border-neutral-300 bg-white hover:bg-neutral-50 text-neutral-700 shadow-sm dark:bg-neutral-800 dark:border-neutral-700 dark:text-neutral-200 dark:hover:bg-neutral-700 transition"
          >
            <ArrowRight className="w-4 h-4 text-emerald-600" />
            Convert from Order
          </button>
          <button
            onClick={() => {
              setActionError(null);
              resetCreateForm();
              setIsCreateModalOpen(true);
            }}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm transition"
          >
            <Plus className="w-4 h-4" />
            New Invoice
          </button>
        </div>
      </div>

      {/* Global Error Alert */}
      {actionError && (
        <div className="p-4 rounded-lg bg-red-50 border border-red-200 dark:bg-red-950/40 dark:border-red-800 flex items-start gap-3">
          <AlertCircle className="w-5 h-5 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
          <div className="flex-1 text-sm text-red-700 dark:text-red-300">{actionError}</div>
          <button onClick={() => setActionError(null)} className="text-red-500 hover:text-red-700 text-sm font-medium">
            Dismiss
          </button>
        </div>
      )}

      {/* Search and Filters */}
      <div className="bg-white dark:bg-neutral-900 p-4 rounded-xl border border-neutral-200 dark:border-neutral-800 flex flex-col md:flex-row gap-4 justify-between items-center shadow-sm">
        <div className="relative w-full md:w-96">
          <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search by order #, invoice ID, or customer name..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-4 py-2 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
          />
        </div>

        <div className="flex flex-wrap items-center gap-3 w-full md:w-auto">
          <div className="flex items-center gap-2">
            <span className="text-xs font-medium text-neutral-500">Status:</span>
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              className="text-sm px-3 py-1.5 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent focus:outline-none focus:ring-2 focus:ring-emerald-500"
            >
              <option value="ALL">All Statuses</option>
              <option value="DRAFT">Draft</option>
              <option value="ISSUED">Issued</option>
              <option value="VOID">Void</option>
            </select>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs font-medium text-neutral-500">Payment:</span>
            <select
              value={paymentStatusFilter}
              onChange={(e) => {
                setPaymentStatusFilter(e.target.value);
                setPage(1);
              }}
              className="text-sm px-3 py-1.5 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent focus:outline-none focus:ring-2 focus:ring-emerald-500"
            >
              <option value="ALL">All Payments</option>
              <option value="UNPAID">Unpaid</option>
              <option value="PARTIAL">Partially Paid</option>
              <option value="PAID">Fully Paid</option>
            </select>
          </div>
        </div>
      </div>

      {/* Invoices Table */}
      <div className="bg-white dark:bg-neutral-900 rounded-xl border border-neutral-200 dark:border-neutral-800 shadow-sm overflow-hidden">
        {isLoadingInvoices ? (
          <div className="p-12 text-center text-sm text-neutral-500">Loading invoices...</div>
        ) : !invoicesData?.data || invoicesData.data.length === 0 ? (
          <div className="p-12 text-center space-y-3">
            <Receipt className="w-10 h-10 text-neutral-400 mx-auto" />
            <h3 className="text-base font-semibold text-neutral-800 dark:text-neutral-200">No invoices found</h3>
            <p className="text-sm text-neutral-500 max-w-md mx-auto">
              Create a direct invoice or convert a confirmed sales order to initiate commercial billing.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-neutral-50 dark:bg-neutral-800/50 text-neutral-600 dark:text-neutral-400 border-b border-neutral-200 dark:border-neutral-800 text-xs font-medium uppercase tracking-wider">
                <tr>
                  <th className="px-6 py-3.5">Invoice ID</th>
                  <th className="px-6 py-3.5">Customer</th>
                  <th className="px-6 py-3.5">Status</th>
                  <th className="px-6 py-3.5">Payment</th>
                  <th className="px-6 py-3.5 text-right">Grand Total</th>
                  <th className="px-6 py-3.5 text-right">Balance Due</th>
                  <th className="px-6 py-3.5">Due Date</th>
                  <th className="px-6 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-200 dark:divide-neutral-800">
                {invoicesData.data.map((inv) => (
                  <tr
                    key={inv._id}
                    onClick={() => setSelectedInvoiceId(inv._id)}
                    className="hover:bg-neutral-50 dark:hover:bg-neutral-800/50 cursor-pointer transition"
                  >
                    <td className="px-6 py-4 font-mono font-medium text-neutral-900 dark:text-neutral-100">
                      <div className="flex items-center gap-2">
                        <span>{getInvoicePrimaryId(inv)}</span>
                        {inv.invoiceKind === "OPENING_BALANCE" && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 font-sans font-semibold">
                            Old Due
                          </span>
                        )}
                        {inv.salesOrderId && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-neutral-100 text-neutral-600 dark:bg-neutral-800 dark:text-neutral-400 font-sans">
                            Order
                          </span>
                        )}
                      </div>
                      {getInvoiceSecondaryId(inv) && (
                        <div className="text-[11px] font-normal text-neutral-500">
                          Invoice No: {getInvoiceSecondaryId(inv)}
                        </div>
                      )}
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-2">
                        {inv.customer.customerType === "PERSON" ? (
                          <User className="w-4 h-4 text-neutral-400" />
                        ) : (
                          <Building2 className="w-4 h-4 text-neutral-400" />
                        )}
                        <span className="font-medium text-neutral-800 dark:text-neutral-200">
                          {inv.customer.displayName}
                        </span>
                      </div>
                    </td>
                    <td className="px-6 py-4">{renderStatusBadge(inv.status)}</td>
                    <td className="px-6 py-4">{renderPaymentStatusBadge(inv.paymentStatus)}</td>
                    <td className="px-6 py-4 text-right font-medium text-neutral-900 dark:text-neutral-100">
                      {formatCurrency(inv.grandTotal, inv.currency)}
                    </td>
                    <td className="px-6 py-4 text-right font-medium text-amber-600 dark:text-amber-400">
                      {formatCurrency(inv.balanceDue, inv.currency)}
                    </td>
                    <td className="px-6 py-4 text-neutral-500 text-xs">
                      <div className="flex flex-col gap-1">
                        <span>{inv.dueDate ? new Date(inv.dueDate).toLocaleDateString() : "—"}</span>
                        {(() => {
                          const dueInfo = getDueDateStatus(inv.dueDate, inv.paymentStatus, inv.status);
                          if (dueInfo.status === "OVERDUE") {
                            return (
                              <span className="inline-block px-1.5 py-0.5 rounded text-[10px] font-semibold bg-red-100 text-red-700 dark:bg-red-950/60 dark:text-red-300 w-fit">
                                {dueInfo.label}
                              </span>
                            );
                          }
                          if (dueInfo.status === "DUE_TODAY") {
                            return (
                              <span className="inline-block px-1.5 py-0.5 rounded text-[10px] font-semibold bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 w-fit">
                                {dueInfo.label}
                              </span>
                            );
                          }
                          if (dueInfo.status === "DUE_SOON") {
                            return (
                              <span className="inline-block px-1.5 py-0.5 rounded text-[10px] font-semibold bg-blue-100 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300 w-fit">
                                {dueInfo.label}
                              </span>
                            );
                          }
                          return null;
                        })()}
                      </div>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        {inv.status === "ISSUED" && inv.paymentStatus !== "PAID" && (
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              openPaymentModal(inv);
                            }}
                            title="Record Payment"
                            className="px-2 py-1 rounded-md text-xs font-medium bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:bg-emerald-950/50 dark:text-emerald-400 dark:hover:bg-emerald-900/50 transition flex items-center gap-1"
                          >
                            <CreditCard className="w-3 h-3" />
                            Pay
                          </button>
                        )}
                        <button
                          onClick={async (e) => {
                            e.stopPropagation();
                            if (inv.showPreviousDue) {
                              try {
                                const full = await getInvoice(inv._id);
                                setPreviewInvoice(full);
                                return;
                              } catch {}
                            }
                            setPreviewInvoice(inv);
                          }}
                          title="Print / PDF Preview"
                          className="p-1.5 rounded-lg text-neutral-400 hover:text-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition"
                        >
                          <Printer className="w-4 h-4" />
                        </button>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedInvoiceId(inv._id);
                          }}
                          title="View Details"
                          className="p-1.5 rounded-lg text-neutral-400 hover:text-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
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
      {pagination && pagination.total > 0 && (
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl px-4 py-3 text-xs text-neutral-500">
          <div className="flex flex-wrap items-center gap-3">
            <span>
              Showing{" "}
              <strong className="text-neutral-900 dark:text-white">
                {(pagination.page - 1) * pagination.limit + 1}
              </strong>
              –
              <strong className="text-neutral-900 dark:text-white">
                {Math.min(pagination.page * pagination.limit, pagination.total)}
              </strong>{" "}
              of <strong className="text-neutral-900 dark:text-white">{pagination.total}</strong> invoices
            </span>
            <select
              value={pageSize}
              onChange={(e) => setPageSize(Number(e.target.value))}
              aria-label="Invoices per page"
              className="h-8 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800 px-2 text-xs text-neutral-900 dark:text-white"
            >
              <option value={20}>20 per page</option>
              <option value={50}>50 per page</option>
              <option value={100}>100 per page</option>
            </select>
          </div>
          <div className="flex items-center gap-2">
            <button
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="px-3 py-1.5 rounded-lg border border-neutral-200 dark:border-neutral-700 hover:bg-neutral-50 dark:hover:bg-neutral-800 disabled:opacity-40"
            >
              Previous
            </button>
            <span className="px-2 font-medium text-neutral-700 dark:text-neutral-300">
              Page {pagination.page} of {pagination.pages}
            </span>
            <button
              disabled={page >= pagination.pages}
              onClick={() => setPage((p) => Math.min(pagination.pages, p + 1))}
              className="px-3 py-1.5 rounded-lg border border-neutral-200 dark:border-neutral-700 hover:bg-neutral-50 dark:hover:bg-neutral-800 disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      )}

      {/* Invoice Details Drawer */}
      {selectedInvoiceId && (
        <div className="fixed inset-0 z-50 overflow-hidden bg-black/40 flex justify-end backdrop-blur-xs">
          <div className="w-full max-w-2xl bg-white dark:bg-neutral-900 h-full shadow-2xl flex flex-col justify-between overflow-y-auto">
            {isLoadingActiveInvoice || !activeInvoice ? (
              <div className="p-8 text-center text-sm text-neutral-500">Loading invoice details...</div>
            ) : (
              <>
                <div className="p-6 space-y-6">
                  {/* Drawer Header */}
                  <div className="flex justify-between items-start pb-4 border-b border-neutral-200 dark:border-neutral-800">
                    <div>
                      <div className="flex items-center gap-3">
                        <div>
                          <h2 className="text-xl font-bold font-mono text-neutral-900 dark:text-neutral-100">
                            {getInvoicePrimaryId(activeInvoice)}
                          </h2>
                          {getInvoiceSecondaryId(activeInvoice) && (
                            <p className="text-xs font-mono text-neutral-500">
                              Invoice No: {getInvoiceSecondaryId(activeInvoice)}
                            </p>
                          )}
                        </div>
                        {activeInvoice.invoiceKind === "OPENING_BALANCE" && (
                          <span className="text-[11px] px-2 py-0.5 rounded bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 font-sans font-semibold">
                            Old Due
                          </span>
                        )}
                        {renderStatusBadge(activeInvoice.status)}
                        {renderPaymentStatusBadge(activeInvoice.paymentStatus)}
                      </div>
                      <p className="text-xs text-neutral-500 mt-1">
                        Created on {new Date(activeInvoice.createdAt).toLocaleString()}
                        {activeInvoice.issuedAt && ` • Issued on ${new Date(activeInvoice.issuedAt).toLocaleString()}`}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => setPreviewInvoice(activeInvoice)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-neutral-300 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-800 text-neutral-700 dark:text-neutral-300 transition"
                        title="Print / PDF Preview"
                      >
                        <Printer className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                        <span>Print</span>
                      </button>
                      <button
                        onClick={() => setSelectedInvoiceId(null)}
                        className="p-1.5 rounded-lg text-neutral-400 hover:text-neutral-600 hover:bg-neutral-100 dark:hover:bg-neutral-800"
                      >
                        <XCircle className="w-5 h-5" />
                      </button>
                    </div>
                  </div>

                  {/* Customer Snapshot */}
                  <div className="bg-neutral-50 dark:bg-neutral-800/40 p-4 rounded-xl border border-neutral-200/80 dark:border-neutral-800 space-y-2">
                    <div className="text-xs font-semibold uppercase tracking-wider text-neutral-500">Customer</div>
                    <div className="font-semibold text-neutral-900 dark:text-neutral-100 flex items-center gap-2">
                      {activeInvoice.customer.customerType === "PERSON" ? (
                        <User className="w-4 h-4 text-neutral-400" />
                      ) : (
                        <Building2 className="w-4 h-4 text-neutral-400" />
                      )}
                      {activeInvoice.customer.displayName}
                    </div>
                    {activeInvoice.customer.email && (
                      <div className="text-xs text-neutral-600 dark:text-neutral-400">
                        Email: {activeInvoice.customer.email}
                      </div>
                    )}
                    {activeInvoice.customer.phone && (
                      <div className="text-xs text-neutral-600 dark:text-neutral-400">
                        Phone: {activeInvoice.customer.phone}
                      </div>
                    )}
                  </div>

                  {/* Line Items Table */}
                  <div className="space-y-3">
                    <div className="text-xs font-semibold uppercase tracking-wider text-neutral-500">
                      Line Items ({activeInvoice.lines.length})
                    </div>
                    <div className="rounded-lg border border-neutral-200 dark:border-neutral-800 overflow-hidden">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-neutral-50 dark:bg-neutral-800 text-neutral-500 border-b border-neutral-200 dark:border-neutral-800">
                          <tr>
                            <th className="p-2.5">Item</th>
                            <th className="p-2.5 text-right">Qty</th>
                            {activeInvoice.laundryClothSummary && activeInvoice.laundryClothSummary.totalCloths > 0 && (
                              <th className="p-2.5 text-right">Clothes (Pcs)</th>
                            )}
                            <th className="p-2.5 text-right">Unit Price</th>
                            <th className="p-2.5 text-right">Discount</th>
                            <th className="p-2.5 text-right">Tax</th>
                            <th className="p-2.5 text-right">Total</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-neutral-200 dark:divide-neutral-800">
                          {activeInvoice.lines.map((line, idx) => (
                            <tr key={idx}>
                              <td className="p-2.5 font-medium text-neutral-800 dark:text-neutral-200">
                                {line.variantName || line.productName}
                                {line.sku && <div className="text-[10px] text-neutral-400 font-mono">{line.sku}</div>}
                              </td>
                              <td className="p-2.5 text-right">{line.quantity}</td>
                              {activeInvoice.laundryClothSummary && activeInvoice.laundryClothSummary.totalCloths > 0 && (
                                <td className="p-2.5 text-right tabular-nums">
                                  {(() => {
                                    const count = getLaundryLineClothCount(line, activeInvoice.laundryClothSummary);
                                    return count !== null ? `${count} pcs` : <span className="text-neutral-400">—</span>;
                                  })()}
                                </td>
                              )}
                              <td className="p-2.5 text-right">{formatCurrency(line.unitPrice, activeInvoice.currency)}</td>
                              <td className="p-2.5 text-right">
                                {line.discountValue ? `${line.discountValue}%` : "—"}
                              </td>
                              <td className="p-2.5 text-right">
                                {line.taxRatePercent ? `${line.taxRatePercent}%` : "—"}
                              </td>
                              <td className="p-2.5 text-right font-medium text-neutral-900 dark:text-neutral-100">
                                {formatCurrency(line.lineTotal, activeInvoice.currency)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {/* Clothes Summary (Laundry Only) */}
                  {activeInvoice.laundryClothSummary && activeInvoice.laundryClothSummary.totalCloths > 0 && (
                    <div className="bg-neutral-50 dark:bg-neutral-800/40 px-4 py-3 rounded-xl border border-neutral-200/80 dark:border-neutral-800 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs">
                      <div className="space-y-0.5">
                        <div className="text-[10px] font-semibold uppercase tracking-wider text-neutral-500">
                          Clothes Summary
                        </div>
                        <div className="text-neutral-700 dark:text-neutral-300 flex flex-wrap gap-x-3 gap-y-1">
                          {activeInvoice.laundryClothSummary.byService.map((svc) => (
                            <span key={svc.code}>
                              {svc.label}: <span className="font-semibold text-neutral-900 dark:text-neutral-100">{svc.clothCount} pcs</span>
                            </span>
                          ))}
                        </div>
                      </div>
                      <div className="text-sm font-bold text-neutral-900 dark:text-neutral-100 whitespace-nowrap tabular-nums">
                        Total Clothes: {activeInvoice.laundryClothSummary.totalCloths} pcs
                      </div>
                    </div>
                  )}

                  {/* Financial Breakdown */}
                  <div className="bg-neutral-50 dark:bg-neutral-800/40 p-4 rounded-xl border border-neutral-200/80 dark:border-neutral-800 space-y-2">
                    <div className="text-xs font-semibold uppercase tracking-wider text-neutral-500">
                      Financial Breakdown
                    </div>
                    <div className="space-y-1.5 text-sm">
                      <div className="flex justify-between text-neutral-600 dark:text-neutral-400">
                        <span>Subtotal</span>
                        <span>{formatCurrency(activeInvoice.subtotal, activeInvoice.currency)}</span>
                      </div>
                      {activeInvoice.discountAmount > 0 && (
                        <div className="flex justify-between text-emerald-600 dark:text-emerald-400">
                          <span>Discount</span>
                          <span>-{formatCurrency(activeInvoice.discountAmount, activeInvoice.currency)}</span>
                        </div>
                      )}
                      <div className="flex justify-between text-neutral-600 dark:text-neutral-400">
                        <span>Net Amount</span>
                        <span>{formatCurrency(activeInvoice.netAmount, activeInvoice.currency)}</span>
                      </div>
                      {activeInvoice.taxAmount > 0 && (
                        <div className="flex justify-between text-neutral-600 dark:text-neutral-400">
                          <span>Tax</span>
                          <span>+{formatCurrency(activeInvoice.taxAmount, activeInvoice.currency)}</span>
                        </div>
                      )}
                      <div className="flex justify-between text-base font-bold text-neutral-900 dark:text-neutral-100 pt-2 border-t border-neutral-200 dark:border-neutral-700">
                        <span>Grand Total</span>
                        <span>{formatCurrency(activeInvoice.grandTotal, activeInvoice.currency)}</span>
                      </div>
                      <div className="flex justify-between text-xs text-neutral-500 pt-1">
                        <span>Paid Amount</span>
                        <span>{formatCurrency(activeInvoice.paidAmount, activeInvoice.currency)}</span>
                      </div>
                      <div className="flex justify-between text-sm font-semibold text-amber-600 dark:text-amber-400">
                        <span>Balance Due</span>
                        <span>{formatCurrency(activeInvoice.balanceDue, activeInvoice.currency)}</span>
                      </div>
                    </div>
                  </div>

                  {/* Payment History Section */}
                  <div className="space-y-3">
                    <div className="flex justify-between items-center">
                      <div className="text-xs font-semibold uppercase tracking-wider text-neutral-500">
                        Payment History ({invoicePayments.length})
                      </div>
                      {activeInvoice.status === "ISSUED" && activeInvoice.paymentStatus !== "PAID" && (
                        <button
                          onClick={() => openPaymentModal(activeInvoice)}
                          className="text-xs font-medium text-emerald-600 hover:text-emerald-700 dark:text-emerald-400 flex items-center gap-1 cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          Record Payment
                        </button>
                      )}
                    </div>

                    {isLoadingInvoicePayments ? (
                      <div className="p-4 text-center text-xs text-neutral-400">Loading payments...</div>
                    ) : invoicePayments.length === 0 ? (
                      <div className="p-4 rounded-xl border border-dashed border-neutral-200 dark:border-neutral-800 text-center text-xs text-neutral-400">
                        No payments recorded yet.
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {invoicePayments.map((pmt) => (
                          <div
                            key={pmt._id}
                            className="p-3 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-800/40 flex justify-between items-center text-xs"
                          >
                            <div>
                              <div className="font-mono font-medium text-neutral-900 dark:text-neutral-100 flex items-center gap-2">
                                <span>{pmt.paymentId}</span>
                                <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-neutral-200 dark:bg-neutral-700 text-neutral-700 dark:text-neutral-300">
                                  {pmt.paymentMethod.replace("_", " ")}
                                </span>
                              </div>
                              <div className="text-[11px] text-neutral-500 mt-0.5">
                                {new Date(pmt.paymentDate).toLocaleDateString()}
                                {pmt.transactionReference && ` • Ref: ${pmt.transactionReference}`}
                              </div>
                            </div>
                            <div className="text-right">
                              <div className="font-semibold text-emerald-600 dark:text-emerald-400">
                                +{formatCurrency(pmt.amount, pmt.currency || activeInvoice.currency)}
                              </div>
                              <span className="text-[10px] text-neutral-400 uppercase font-mono">{pmt.status}</span>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Show Old Due toggle (non-VOID standard/regular bills) */}
                  {activeInvoice.status !== "VOID" && activeInvoice.invoiceKind !== "OPENING_BALANCE" && (
                    <label className="flex items-center justify-between p-3 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-800/40 cursor-pointer text-xs">
                      <span className="font-medium text-neutral-800 dark:text-neutral-200">
                        Show old due on this bill
                      </span>
                      <input
                        type="checkbox"
                        checked={Boolean(activeInvoice.showPreviousDue)}
                        disabled={isTogglingPrevDue}
                        onChange={async (e) => {
                          const next = e.target.checked;
                          setIsTogglingPrevDue(true);
                          try {
                            await updateInvoiceShowPreviousDue(activeInvoice._id, next);
                            await Promise.all([
                              queryClient.invalidateQueries({ queryKey: ["invoices", activeInvoice._id] }),
                              queryClient.invalidateQueries({ queryKey: ["invoices"] }),
                            ]);
                          } catch (err: any) {
                            setActionError(err?.response?.data?.error?.message || "Failed to update option");
                          } finally {
                            setIsTogglingPrevDue(false);
                          }
                        }}
                        className="h-4 w-4 accent-emerald-600 rounded disabled:opacity-50"
                      />
                    </label>
                  )}

                  {/* Void details if applicable */}
                  {activeInvoice.status === "VOID" && (
                    <div className="p-4 rounded-xl bg-neutral-100 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 text-xs text-neutral-700 dark:text-neutral-300 space-y-1">
                      <div className="font-semibold">
                        Voided on {new Date(activeInvoice.voidedAt || activeInvoice.cancelledAt!).toLocaleString()}
                      </div>
                      {(activeInvoice.voidReason || activeInvoice.cancelledReason) && (
                        <div>Reason: {activeInvoice.voidReason || activeInvoice.cancelledReason}</div>
                      )}
                    </div>
                  )}
                </div>

                {/* Drawer Footer Actions */}
                <div className="p-6 border-t border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-800/40 flex justify-between items-center gap-3">
                  <div>
                    {activeInvoice.status !== "VOID" && activeInvoice.paidAmount === 0 && (
                      <button
                        onClick={() => {
                          setActionError(null);
                          setIsCancelModalOpen(true);
                        }}
                        className="px-4 py-2 text-sm font-medium rounded-lg text-red-600 hover:bg-red-50 dark:hover:bg-red-950/50 transition"
                      >
                        {activeInvoice.invoiceKind === "OPENING_BALANCE" ? "Remove" : "Void Invoice"}
                      </button>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    {activeInvoice.status === "DRAFT" && (
                      <button
                        onClick={() => issueInvoiceMutation.mutate(activeInvoice._id)}
                        disabled={issueInvoiceMutation.isPending}
                        className="px-4 py-2 text-sm font-medium rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm transition disabled:opacity-50"
                      >
                        {issueInvoiceMutation.isPending ? "Issuing..." : "Issue Invoice"}
                      </button>
                    )}
                    {activeInvoice.status === "ISSUED" && activeInvoice.paymentStatus !== "PAID" && (
                      <button
                        onClick={() => openPaymentModal(activeInvoice)}
                        className="px-4 py-2 text-sm font-medium rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm transition flex items-center gap-1.5 cursor-pointer"
                      >
                        <CreditCard className="w-4 h-4" />
                        Record Payment
                      </button>
                    )}
                  </div>
                </div>

              </>
            )}
          </div>
        </div>
      )}

      {/* Convert from Sales Order Modal */}
      {isConvertModalOpen && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-neutral-900 rounded-2xl max-w-lg w-full p-6 shadow-xl border border-neutral-200 dark:border-neutral-800 space-y-4">
            <h3 className="text-lg font-bold text-neutral-900 dark:text-neutral-100 flex items-center gap-2">
              <ArrowRight className="w-5 h-5 text-emerald-600" />
              Convert Sales Order to Invoice
            </h3>
            <p className="text-xs text-neutral-500">
              Generate a commercial invoice directly from an existing confirmed or fulfilled sales order.
            </p>

            <div className="space-y-3">
              <div>
                <label className="text-xs font-semibold text-neutral-700 dark:text-neutral-300 block mb-1">
                  Select Sales Order *
                </label>
                <select
                  value={convertOrderId}
                  onChange={(e) => setConvertOrderId(e.target.value)}
                  className="w-full text-sm px-3 py-2 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent focus:outline-none focus:ring-2 focus:ring-emerald-500"
                >
                  <option value="">-- Choose confirmed order --</option>
                  {convertableOrdersData?.map((order) => (
                    <option key={order._id} value={order.orderId}>
                      {order.orderId} — {order.customer.displayName} ({formatCurrency(order.grandTotal, order.currency)}) [{order.status}]
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-xs font-semibold text-neutral-700 dark:text-neutral-300 block mb-1">
                  Due Date
                </label>
                <input
                  type="date"
                  value={convertDueDate}
                  onChange={(e) => setConvertDueDate(e.target.value)}
                  className="w-full text-sm px-3 py-2 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-neutral-700 dark:text-neutral-300 block mb-1">
                  Invoice Notes
                </label>
                <textarea
                  value={convertNotes}
                  onChange={(e) => setConvertNotes(e.target.value)}
                  rows={2}
                  placeholder="Terms, payment instructions, etc."
                  className="w-full text-sm px-3 py-2 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => setIsConvertModalOpen(false)}
                className="px-4 py-2 text-sm font-medium rounded-lg text-neutral-600 hover:bg-neutral-100 dark:hover:bg-neutral-800"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  if (!convertOrderId) return;
                  convertOrderMutation.mutate({
                    orderId: convertOrderId,
                    options: {
                      dueDate: convertDueDate || null,
                      notes: convertNotes || null,
                    },
                  });
                }}
                disabled={!convertOrderId || convertOrderMutation.isPending}
                className="px-4 py-2 text-sm font-medium rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white disabled:opacity-50"
              >
                {convertOrderMutation.isPending ? "Converting..." : "Generate Invoice"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Create Direct Invoice Modal */}
      {isCreateModalOpen && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-neutral-900 rounded-2xl max-w-3xl w-full p-6 shadow-xl border border-neutral-200 dark:border-neutral-800 space-y-6 max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center border-b border-neutral-200 dark:border-neutral-800 pb-3">
              <h3 className="text-lg font-bold text-neutral-900 dark:text-neutral-100 flex items-center gap-2">
                <Plus className="w-5 h-5 text-emerald-600" />
                New Direct Invoice
              </h3>
              <button onClick={() => setIsCreateModalOpen(false)} className="text-neutral-400 hover:text-neutral-600">
                <XCircle className="w-5 h-5" />
              </button>
            </div>

            {/* Customer Picker */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-semibold text-neutral-700 dark:text-neutral-300 block mb-1">
                  Customer Type
                </label>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setCustomerType("PERSON");
                      setSelectedCustomerId("");
                    }}
                    className={`flex-1 py-2 text-xs font-medium rounded-lg border transition ${
                      customerType === "PERSON"
                        ? "bg-emerald-50 border-emerald-500 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300"
                        : "border-neutral-300 dark:border-neutral-700"
                    }`}
                  >
                    Person
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setCustomerType("COMPANY");
                      setSelectedCustomerId("");
                    }}
                    className={`flex-1 py-2 text-xs font-medium rounded-lg border transition ${
                      customerType === "COMPANY"
                        ? "bg-emerald-50 border-emerald-500 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300"
                        : "border-neutral-300 dark:border-neutral-700"
                    }`}
                  >
                    Company
                  </button>
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-neutral-700 dark:text-neutral-300 block mb-1">
                  Select Customer *
                </label>
                <select
                  value={selectedCustomerId}
                  onChange={(e) => setSelectedCustomerId(e.target.value)}
                  className="w-full text-sm px-3 py-2 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent focus:outline-none focus:ring-2 focus:ring-emerald-500"
                >
                  <option value="">-- Choose customer --</option>
                  {customerType === "PERSON"
                    ? personsData?.map((p) => (
                        <option key={p._id} value={p._id}>
                          {p.displayName}
                        </option>
                      ))
                    : companiesData?.map((c) => (
                        <option key={c._id} value={c._id}>
                          {c.name}
                        </option>
                      ))}
                </select>
              </div>

              <div>
                <label className="text-xs font-semibold text-neutral-700 dark:text-neutral-300 block mb-1">
                  Due Date
                </label>
                <input
                  type="date"
                  value={invoiceDueDate}
                  onChange={(e) => setInvoiceDueDate(e.target.value)}
                  className="w-full text-sm px-3 py-2 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-neutral-700 dark:text-neutral-300 block mb-1">
                  Currency
                </label>
                <select
                  value={invoiceCurrency}
                  onChange={(e) => setInvoiceCurrency(e.target.value)}
                  className="w-full text-sm px-3 py-2 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 font-medium focus:outline-none focus:ring-2 focus:ring-emerald-500"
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
                    ? currenciesData.some((c) => c.code === invoiceCurrency)
                    : COMMON_CURRENCIES.some((c) => c.code === invoiceCurrency)) && (
                    <option value={invoiceCurrency}>{invoiceCurrency}</option>
                  )}
                </select>
              </div>
            </div>

            {/* Line Items Section */}
            <div className="space-y-3 pt-2 border-t border-neutral-200 dark:border-neutral-800">
              <h4 className="text-sm font-semibold text-neutral-800 dark:text-neutral-200">Services &amp; Items</h4>

              {/* Add Service / Custom Item */}
              <div className="p-3 bg-neutral-50 dark:bg-neutral-800/40 rounded-lg border border-neutral-200 dark:border-neutral-800 space-y-2">
                <div className="text-xs font-medium text-neutral-700 dark:text-neutral-300">Add Service / Custom Item</div>
                <div className="grid grid-cols-12 gap-2">
                  <input
                    type="text"
                    placeholder="Service description (e.g. Delivery fee, Repair)"
                    value={serviceDesc}
                    onChange={(e) => setServiceDesc(e.target.value)}
                    className="col-span-5 px-2.5 py-1.5 text-xs rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-900"
                  />
                  <input
                    type="text"
                    placeholder="Unit"
                    value={serviceUnit}
                    onChange={(e) => setServiceUnit(e.target.value)}
                    className="col-span-2 px-2.5 py-1.5 text-xs rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-900"
                  />
                  <input
                    type="number"
                    min={0.01}
                    step="any"
                    placeholder="Qty"
                    value={serviceQty}
                    onChange={(e) => setServiceQty(e.target.value)}
                    className="col-span-2 px-2.5 py-1.5 text-xs rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-900"
                  />
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    placeholder="Price"
                    value={servicePrice}
                    onChange={(e) => setServicePrice(e.target.value)}
                    className="col-span-3 px-2.5 py-1.5 text-xs rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-900"
                  />
                </div>
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={handleAddServiceLine}
                    className="px-2.5 py-1 rounded bg-emerald-600/10 hover:bg-emerald-600/20 text-emerald-700 dark:text-emerald-300 text-xs font-medium"
                  >
                    + Add Service
                  </button>
                </div>
              </div>

              {/* Quick Add from Catalog */}
              {isProductsEnabled && (
                <div className="p-3 bg-neutral-50 dark:bg-neutral-800/40 rounded-lg border border-neutral-200 dark:border-neutral-800">
                  <div className="text-xs font-medium text-neutral-500 mb-2">Available Products & Variants:</div>
                  <div className="max-h-36 overflow-y-auto space-y-1.5">
                    {(productsData?.data || []).flatMap((p: ProductItem) =>
                      (p.variants || []).map((v: VariantOption) => (
                        <div
                          key={v._id}
                          className="flex justify-between items-center text-xs py-1 px-2 hover:bg-white dark:hover:bg-neutral-800 rounded transition"
                        >
                          <div>
                            <span className="font-semibold text-neutral-800 dark:text-neutral-200">{p.name}</span>{" "}
                            <span className="text-neutral-500">— {v.name}</span>{" "}
                            <span className="font-mono text-emerald-600 dark:text-emerald-400">
                              {formatCurrency(v.sellingPrice, invoiceCurrency)}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleAddLine(v, p)}
                            className="px-2.5 py-0.5 rounded bg-emerald-600/10 hover:bg-emerald-600/20 text-emerald-700 dark:text-emerald-300 font-medium"
                          >
                            + Add
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}

              {/* Added lines list */}
              {invoiceLines.length === 0 ? (
                <div className="text-xs text-center py-4 text-neutral-400 border border-dashed border-neutral-200 dark:border-neutral-800 rounded-lg">
                  {isProductsEnabled
                    ? 'No items added yet. Add a service above or click "+ Add" to select products.'
                    : "No items added yet. Add a service or item above."}
                </div>
              ) : (
                <div className="rounded-lg border border-neutral-200 dark:border-neutral-800 overflow-x-auto text-xs">
                  <table className="w-full text-left">
                    <thead className="bg-neutral-50 dark:bg-neutral-800 text-neutral-500 border-b border-neutral-200 dark:border-neutral-800">
                      <tr>
                        <th className="p-2">Item</th>
                        <th className="p-2 w-16">Qty</th>
                        <th className="p-2 w-24 text-right">Price ({getCurrencySymbol(invoiceCurrency)})</th>
                        <th className="p-2 w-20 text-right">Disc %</th>
                        <th className="p-2 w-20 text-right">Tax %</th>
                        <th className="p-2 text-right">Line Total</th>
                        <th className="p-2 text-right w-10">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-neutral-200 dark:divide-neutral-800">
                      {invoiceLines.map((l, idx) => {
                        const lineBase = l.quantity * l.unitPrice;
                        const lineDisc = (lineBase * (l.discountValue || 0)) / 100;
                        const lineNet = lineBase - lineDisc;
                        const lineTax = (lineNet * (l.taxRatePercent || 0)) / 100;
                        const lineTotal = lineNet + lineTax;

                        return (
                          <tr key={idx}>
                            <td className="p-2 font-medium">{l.variantName}</td>
                            <td className="p-2">
                              <input
                                type="number"
                                min={1}
                                value={l.quantity}
                                onChange={(e) => handleUpdateLineQuantity(idx, parseInt(e.target.value) || 1)}
                                className="w-14 px-1.5 py-1 rounded border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-center"
                              />
                            </td>
                            <td className="p-2 text-right">
                              <input
                                type="number"
                                min={0}
                                step="0.01"
                                value={l.unitPrice}
                                onChange={(e) => handleUpdateLineUnitPrice(idx, parseFloat(e.target.value) || 0)}
                                className="w-20 px-1.5 py-1 text-right font-mono rounded border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-900"
                              />
                            </td>
                            <td className="p-2 text-right">
                              <input
                                type="number"
                                min={0}
                                max={100}
                                step="1"
                                value={l.discountValue || 0}
                                onChange={(e) => handleUpdateLineDiscount(idx, parseFloat(e.target.value) || 0)}
                                className="w-16 px-1.5 py-1 text-right font-mono rounded border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-900"
                              />
                            </td>
                            <td className="p-2 text-right">
                              <input
                                type="number"
                                min={0}
                                max={100}
                                step="0.5"
                                value={l.taxRatePercent || 0}
                                onChange={(e) => handleUpdateLineTax(idx, parseFloat(e.target.value) || 0)}
                                className="w-16 px-1.5 py-1 text-right font-mono rounded border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-900"
                              />
                            </td>
                            <td className="p-2 text-right font-medium font-mono">
                              {formatCurrency(lineTotal, invoiceCurrency)}
                            </td>
                            <td className="p-2 text-right">
                              <button
                                type="button"
                                onClick={() => handleRemoveLine(idx)}
                                className="text-red-500 hover:text-red-700 p-1"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Bill-Level Discount & Live Financial Rollup */}
            {invoiceLines.length > 0 && (
              <div className="space-y-3">
                <BillDiscountControl
                  baseAmount={previewLineNet}
                  currencySymbol={getCurrencySymbol(invoiceCurrency)}
                  discount={billDiscount}
                  reason={billDiscountReason}
                  onChangeDiscount={setBillDiscount}
                  onChangeReason={setBillDiscountReason}
                />
              <div className="bg-neutral-50 dark:bg-neutral-800/40 p-4 rounded-xl border border-neutral-200 dark:border-neutral-800 text-xs space-y-1.5">
                <div className="flex justify-between text-neutral-600 dark:text-neutral-400">
                  <span>Subtotal:</span>
                  <span className="font-mono">{formatCurrency(previewSubtotal, invoiceCurrency)}</span>
                </div>
                {previewDiscount > 0 && (
                  <div className="flex justify-between text-amber-600 dark:text-amber-400">
                    <span>Discount:</span>
                    <span className="font-mono">-{formatCurrency(previewDiscount, invoiceCurrency)}</span>
                  </div>
                )}
                {previewTax > 0 && (
                  <div className="flex justify-between text-neutral-500 dark:text-neutral-400">
                    <span>Tax:</span>
                    <span className="font-mono">+{formatCurrency(previewTax, invoiceCurrency)}</span>
                  </div>
                )}
                <div className="flex justify-between text-sm font-bold pt-1.5 border-t border-neutral-200 dark:border-neutral-700 text-neutral-900 dark:text-neutral-100">
                  <span>Grand Total:</span>
                  <span className="font-mono text-emerald-600 dark:text-emerald-400">{formatCurrency(previewGrandTotal, invoiceCurrency)}</span>
                </div>
              </div>
              </div>
            )}

            <label className="flex items-center justify-between px-3 py-2 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-800/40 cursor-pointer text-xs">
              <span className="font-medium text-neutral-800 dark:text-neutral-200">
                Show old due on this bill
              </span>
              <input
                type="checkbox"
                checked={invoiceShowPreviousDue}
                onChange={(e) => setInvoiceShowPreviousDue(e.target.checked)}
                className="h-4 w-4 accent-emerald-600 rounded"
              />
            </label>

            <div className="flex justify-end gap-2 pt-2 border-t border-neutral-200 dark:border-neutral-800">
              <button
                type="button"
                onClick={() => setIsCreateModalOpen(false)}
                className="px-4 py-2 text-sm font-medium rounded-lg text-neutral-600 hover:bg-neutral-100 dark:hover:bg-neutral-800"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  if (!selectedCustomerId || invoiceLines.length === 0) return;
                  createInvoiceMutation.mutate({
                    customerType,
                    customerId: selectedCustomerId,
                    dueDate: invoiceDueDate || null,
                    notes: invoiceNotes || null,
                    showPreviousDue: invoiceShowPreviousDue,
                    currency: invoiceCurrency,
                    discount: billDiscount && billDiscount.value > 0 ? billDiscount : null,
                    discountReason: billDiscountReason.trim() || null,
                    lines: invoiceLines.map((l) =>
                      l.lineType === "SERVICE"
                        ? {
                            lineType: "SERVICE" as const,
                            description: l.description || l.variantName,
                            unitCode: l.unitCode || "SERVICE",
                            unitPrice: l.unitPrice,
                            quantity: l.quantity,
                            discount: l.discountValue ? { type: "PERCENT" as const, value: l.discountValue } : null,
                            taxRatePercent: l.taxRatePercent,
                          }
                        : {
                            productVariantId: l.productVariantId!,
                            quantity: l.quantity,
                            customUnitPrice: l.unitPrice,
                            discount: l.discountValue ? { type: "PERCENT" as const, value: l.discountValue } : null,
                            taxRatePercent: l.taxRatePercent,
                          }
                    ),
                  });
                }}
                disabled={!selectedCustomerId || invoiceLines.length === 0 || createInvoiceMutation.isPending}
                className="px-4 py-2 text-sm font-medium rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white disabled:opacity-50"
              >
                {createInvoiceMutation.isPending ? "Creating..." : "Save Invoice Draft"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Void Reason Modal */}
      {isCancelModalOpen && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-neutral-900 rounded-2xl max-w-md w-full p-6 shadow-xl border border-neutral-200 dark:border-neutral-800 space-y-4">
            <h3 className="text-base font-bold text-neutral-900 dark:text-neutral-100">
              {activeInvoice?.invoiceKind === "OPENING_BALANCE" ? "Remove Old Due" : "Void Invoice"}
            </h3>
            <p className="text-xs text-neutral-500">
              {activeInvoice?.invoiceKind === "OPENING_BALANCE"
                ? "Are you sure you want to remove this past due? This cannot be undone."
                : "Are you sure you want to void this invoice? This will invalidate the billing document."}
            </p>
            <div>
              <label className="text-xs font-semibold text-neutral-700 dark:text-neutral-300 block mb-1">
                {activeInvoice?.invoiceKind === "OPENING_BALANCE" ? "Reason (optional)" : "Void Reason"}
              </label>
              <input
                type="text"
                placeholder="e.g. Billing error, customer request"
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                className="w-full text-sm px-3 py-2 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent focus:outline-none focus:ring-2 focus:ring-red-500"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => setIsCancelModalOpen(false)}
                className="px-3 py-1.5 text-xs font-medium rounded-lg text-neutral-600 hover:bg-neutral-100 dark:hover:bg-neutral-800"
              >
                Back
              </button>
              <button
                onClick={() => {
                  if (activeInvoice) {
                    cancelInvoiceMutation.mutate({ id: activeInvoice._id, reason: cancelReason });
                  }
                }}
                disabled={cancelInvoiceMutation.isPending}
                className="px-3 py-1.5 text-xs font-medium rounded-lg bg-red-600 hover:bg-red-700 text-white disabled:opacity-50"
              >
                {cancelInvoiceMutation.isPending
                  ? activeInvoice?.invoiceKind === "OPENING_BALANCE"
                    ? "Removing..."
                    : "Voiding..."
                  : activeInvoice?.invoiceKind === "OPENING_BALANCE"
                    ? "Confirm Remove"
                    : "Confirm Void"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Record Payment Modal */}
      {isPaymentModalOpen && paymentTargetInvoice && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-neutral-900 rounded-2xl max-w-md w-full p-6 shadow-xl border border-neutral-200 dark:border-neutral-800 space-y-4">
            <div className="flex justify-between items-start">
              <div>
                <h3 className="text-base font-bold text-neutral-900 dark:text-neutral-100 flex items-center gap-2">
                  <CreditCard className="w-5 h-5 text-emerald-600" />
                  Record Payment
                </h3>
                <p className="text-xs text-neutral-500 mt-0.5 font-mono">
                  Bill: {getInvoicePrimaryId(paymentTargetInvoice)} • Customer: {paymentTargetInvoice.customer.displayName}
                </p>
              </div>
              <button
                onClick={() => {
                  setIsPaymentModalOpen(false);
                  setPaymentError(null);
                }}
                className="p-1 rounded text-neutral-400 hover:text-neutral-600 cursor-pointer"
              >
                <XCircle className="w-4 h-4" />
              </button>
            </div>

            {paymentError && (
              <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-400 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{paymentError}</span>
              </div>
            )}

            <div className="p-3 bg-neutral-50 dark:bg-neutral-800/50 rounded-xl space-y-1 text-xs">
              <div className="flex justify-between text-neutral-500">
                <span>Grand Total:</span>
                <span>{formatCurrency(paymentTargetInvoice.grandTotal, paymentTargetInvoice.currency)}</span>
              </div>
              <div className="flex justify-between text-neutral-500">
                <span>Paid So Far:</span>
                <span>{formatCurrency(paymentTargetInvoice.paidAmount, paymentTargetInvoice.currency)}</span>
              </div>
              <div className="flex justify-between font-bold text-amber-600 dark:text-amber-400 pt-1 border-t border-neutral-200 dark:border-neutral-700">
                <span>Balance Due:</span>
                <span>{formatCurrency(paymentTargetInvoice.balanceDue, paymentTargetInvoice.currency)}</span>
              </div>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="font-semibold text-neutral-700 dark:text-neutral-300 block mb-1">
                  Payment Amount ({paymentTargetInvoice.currency}) *
                </label>
                <div className="relative">
                  <span className="absolute left-3 top-2.5 text-neutral-400 font-mono">
                    {getCurrencySymbol(paymentTargetInvoice.currency)}
                  </span>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    max={paymentTargetInvoice.balanceDue}
                    value={paymentAmount}
                    onChange={(e) => setPaymentAmount(e.target.value)}
                    className="w-full pl-8 pr-3 py-2 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 font-semibold"
                    placeholder="0.00"
                  />
                </div>
                <div className="flex justify-between items-center mt-1 text-[11px] text-neutral-400">
                  <span>Max payable: {formatCurrency(paymentTargetInvoice.balanceDue, paymentTargetInvoice.currency)}</span>
                  <button
                    type="button"
                    onClick={() => setPaymentAmount(paymentTargetInvoice.balanceDue.toString())}
                    className="text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer"
                  >
                    Pay Full Balance
                  </button>
                </div>
              </div>

              <div>
                <label className="font-semibold text-neutral-700 dark:text-neutral-300 block mb-1">
                  Payment Method *
                </label>
                <select
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                  className="w-full text-sm px-3 py-2 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent focus:outline-none focus:ring-2 focus:ring-emerald-500"
                >
                  <option value="CASH">Cash</option>
                  <option value="BANK_TRANSFER">Bank Transfer</option>
                  <option value="CREDIT_CARD">Credit Card</option>
                  <option value="DEBIT_CARD">Debit Card</option>
                  <option value="UPI">UPI / Instant</option>
                  <option value="OTHER">Other</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-neutral-700 dark:text-neutral-300 block mb-1">
                    Payment Date
                  </label>
                  <input
                    type="date"
                    value={paymentDate}
                    onChange={(e) => setPaymentDate(e.target.value)}
                    className="w-full text-sm px-3 py-1.5 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
                <div>
                  <label className="font-semibold text-neutral-700 dark:text-neutral-300 block mb-1">
                    Transaction Ref / Cheque #
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. TXN-998812"
                    value={paymentRef}
                    onChange={(e) => setPaymentRef(e.target.value)}
                    className="w-full text-sm px-3 py-1.5 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent focus:outline-none focus:ring-2 focus:ring-emerald-500 font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="font-semibold text-neutral-700 dark:text-neutral-300 block mb-1">
                  Notes (Optional)
                </label>
                <textarea
                  rows={2}
                  placeholder="Additional payment notes or settlement details"
                  value={paymentNotes}
                  onChange={(e) => setPaymentNotes(e.target.value)}
                  className="w-full text-sm px-3 py-1.5 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-neutral-200 dark:border-neutral-800">
              <button
                type="button"
                onClick={() => {
                  setIsPaymentModalOpen(false);
                  setPaymentError(null);
                }}
                className="px-4 py-2 text-xs font-medium rounded-lg text-neutral-600 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => recordPaymentMutation.mutate()}
                disabled={
                  !paymentAmount ||
                  parseFloat(paymentAmount) <= 0 ||
                  parseFloat(paymentAmount) > paymentTargetInvoice.balanceDue ||
                  recordPaymentMutation.isPending
                }
                className="px-4 py-2 text-xs font-medium rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm transition disabled:opacity-50 flex items-center gap-1.5 cursor-pointer"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                {recordPaymentMutation.isPending
                  ? "Recording..."
                  : `Record Payment (${formatCurrency(parseFloat(paymentAmount || "0"), paymentTargetInvoice.currency)})`}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Invoice Document Print / Preview Modal */}
      <InvoicePrintPreviewModal
        isOpen={!!previewInvoice}
        invoice={previewInvoice}
        onClose={() => setPreviewInvoice(null)}
        onInvoiceUpdated={(updated) => {
          setPreviewInvoice(updated);
          queryClient.invalidateQueries({ queryKey: queryKeys.invoices });
          if (selectedInvoiceId) {
            queryClient.invalidateQueries({ queryKey: ["invoices", selectedInvoiceId] });
          }
        }}
        businessInfo={businessInfo}
        paymentInstructions={paymentInstructions}
        design={design}
        onIssueInvoice={
          previewInvoice?.status === "DRAFT"
            ? (id) => {
                issueInvoiceMutation.mutate(id);
                setPreviewInvoice((prev) => (prev ? { ...prev, status: "ISSUED" as InvoiceStatus } : null));
              }
            : undefined
        }
        onRecordPayment={
          previewInvoice?.status === "ISSUED" && previewInvoice?.paymentStatus !== "PAID"
            ? (inv) => {
                setPreviewInvoice(null);
                openPaymentModal(inv);
              }
            : undefined
        }
        isIssuing={issueInvoiceMutation.isPending}
      />
    </div>
  );

}
