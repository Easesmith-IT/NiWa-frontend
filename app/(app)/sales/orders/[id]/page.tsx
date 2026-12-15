"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertCircle,
  ArrowLeft,
  Building2,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  CreditCard,
  ExternalLink,
  FileText,
  Loader2,
  Mail,
  MapPin,
  Package,
  Phone,
  Printer,
  Receipt,
  RotateCcw,
  Save,
  ShoppingBag,
  Tag,
  Truck,
  User,
  X,
  XCircle,
} from "lucide-react";
import {
  cancelSalesOrder,
  confirmSalesOrder,
  createInvoiceFromSalesOrder,
  fulfillSalesOrder,
  getInvoices,
  getInvoiceSettings,
  getOrderReturns,
  getPayments,
  getSalesOrder,
  getSalesOrders,
  InvoiceItem,
  OrderStatus,
  PaymentItem,
  SalesOrderItem,
  SalesReturnItem,
  updateSalesOrder,
} from "lib/api/sales-api";
import { crmFieldsApi, CrmFieldDefinition } from "lib/api/crm-fields-api";
import { getLocations, LocationItem } from "lib/api/inventory-api";
import { queryKeys } from "lib/api/query-keys";
import { useWorkspace } from "lib/workspace/workspace-context";
import { useWorkspaceModules } from "lib/workspace/use-workspace-modules";
import { getPerson } from "features/people/people.api";
import { getCompany } from "features/companies/company.api";
import { formatCurrency } from "features/sales/utils/currency-formatter";
import { InvoicePrintPreviewModal } from "components/sales/InvoicePrintPreviewModal";
import { mapInvoiceSettingsToDocumentProps } from "lib/utils/invoice-settings-mapper";
import { LIFECYCLE_UI, formatHumanDate, getOrderFlowLabel } from "features/laundry/laundry-labels";

function formatShortDateTime(value?: string | null) {
  if (!value) return "—";
  return new Date(value).toLocaleString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function formatShortDate(value?: string | null) {
  if (!value) return "—";
  return new Date(value).toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function isServiceOnlyOrder(order: SalesOrderItem) {
  return (
    order.fulfillmentPolicy === "SERVICE_ONLY" ||
    (order.lines.length > 0 &&
      order.lines.every((l) => l.lineType === "SERVICE" || l.stockPolicy === "NONE"))
  );
}

function getOrderStatusBadge(status: OrderStatus) {
  switch (status) {
    case "DRAFT":
      return (
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-200">
          <Clock className="w-3.5 h-3.5 text-slate-500" />
          Draft
        </span>
      );
    case "CONFIRMED":
      return (
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-200">
          <CheckCircle2 className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
          Confirmed
        </span>
      );
    case "FULFILLED":
      return (
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200">
          <Truck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
          Fulfilled
        </span>
      );
    case "CANCELLED":
      return (
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-200">
          <XCircle className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400" />
          Cancelled
        </span>
      );
  }
}

function getPaymentSummaryBadge(invoices: InvoiceItem[]) {
  if (invoices.length === 0) {
    return (
      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
        <Receipt className="w-3.5 h-3.5" />
        No Invoice
      </span>
    );
  }
  const activeInvoices = invoices.filter((inv) => inv.status !== "VOID");
  if (activeInvoices.length === 0) {
    return (
      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
        Invoice Voided
      </span>
    );
  }
  const allPaid = activeInvoices.every((inv) => inv.paymentStatus === "PAID");
  const anyPaid = activeInvoices.some(
    (inv) => inv.paymentStatus === "PAID" || inv.paymentStatus === "PARTIAL"
  );
  if (allPaid) {
    return (
      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
        <CheckCircle2 className="w-3.5 h-3.5" />
        Paid
      </span>
    );
  }
  if (anyPaid) {
    return (
      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
        <CreditCard className="w-3.5 h-3.5" />
        Partially Paid
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300 border border-rose-200 dark:border-rose-800">
      <CreditCard className="w-3.5 h-3.5" />
      Unpaid
    </span>
  );
}

export default function SalesOrderDetailPage() {
  const params = useParams();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { activeWorkspaceId } = useWorkspace();
  const { isModuleEnabled, isConfirmed: isModulesConfirmed } = useWorkspaceModules();
  const isInventoryEnabled = isModuleEnabled("inventory");

  const rawIdParam = Array.isArray(params?.id) ? params.id[0] : (params?.id as string);
  const orderIdParam = rawIdParam ? decodeURIComponent(rawIdParam) : "";

  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Confirm modal state
  const [isConfirmModalOpen, setIsConfirmModalOpen] = useState(false);
  const [confirmLocationId, setConfirmLocationId] = useState("");
  const [previewInvoice, setPreviewInvoice] = useState<InvoiceItem | null>(null);

  // Custom fields state
  const [customFields, setCustomFields] = useState<Record<string, any>>({});
  const [isSavingCustomFields, setIsSavingCustomFields] = useState(false);

  const {
    data: order,
    isLoading,
    isError,
  } = useQuery({
    queryKey: queryKeys.salesOrder(orderIdParam),
    queryFn: () => getSalesOrder(orderIdParam),
    enabled: !!orderIdParam,
  });

  useEffect(() => {
    if (order) {
      setCustomFields(order.customFields || {});
    }
  }, [order]);

  // Linked returns
  const { data: returnsData } = useQuery({
    queryKey: order ? queryKeys.orderReturns(order.orderId) : ["order-returns", "none"],
    queryFn: () => getOrderReturns(order!.orderId),
    enabled: !!order,
  });
  const relatedReturns: SalesReturnItem[] = returnsData?.data || [];

  // Linked invoices
  const { data: invoicesData } = useQuery({
    queryKey: order ? ["sales-order-invoices", order._id] : ["sales-order-invoices", "none"],
    queryFn: () => getInvoices({ salesOrderId: order!._id, limit: 20 }),
    enabled: !!order?._id,
  });
  const linkedInvoices: InvoiceItem[] = invoicesData?.data || [];
  const activeInvoice =
    linkedInvoices.find((inv) => inv.status !== "VOID") ?? linkedInvoices[0] ?? null;

  const { data: invoiceSettings } = useQuery({
    queryKey: queryKeys.invoiceSettings,
    queryFn: getInvoiceSettings,
  });
  const docProps = mapInvoiceSettingsToDocumentProps(invoiceSettings);

  // Linked payments
  const { data: paymentsData } = useQuery({
    queryKey: order ? ["sales-order-payments", order._id] : ["sales-order-payments", "none"],
    queryFn: () => getPayments({ orderId: order!._id, limit: 20 }),
    enabled: !!order?._id,
  });
  const linkedPayments: PaymentItem[] = paymentsData?.data || [];

  // Locations (for resolving location name + confirm modal)
  const { data: locationsData } = useQuery({
    queryKey: [...queryKeys.locations, activeWorkspaceId],
    queryFn: () => getLocations({ limit: 100 }),
    enabled: isModulesConfirmed && isInventoryEnabled,
  });
  const locations: LocationItem[] = locationsData?.data || [];

  // Live CRM Customer Details
  const customerId = order?.customer?.customerId;
  const customerType = order?.customer?.customerType;

  const { data: personProfile } = useQuery({
    queryKey: ["crm-person", customerId],
    queryFn: () => getPerson(customerId!),
    enabled: !!customerId && customerType === "PERSON",
    retry: false,
  });

  const { data: companyProfile } = useQuery({
    queryKey: ["crm-company", customerId],
    queryFn: () => getCompany(customerId!),
    enabled: !!customerId && customerType === "COMPANY",
    retry: false,
  });

  // Customer Order History
  const { data: customerOrdersData } = useQuery({
    queryKey: ["customer-recent-orders", customerId],
    queryFn: () => getSalesOrders({ customerId: customerId!, limit: 5 }),
    enabled: !!customerId,
  });
  const customerRecentOrders = (customerOrdersData?.data || []).filter(
    (o) => o.orderId !== order?.orderId
  );
  const customerTotalOrders = customerOrdersData?.pagination?.total ?? 0;

  // Custom fields definitions
  const { data: fieldDefsData } = useQuery({
    queryKey: ["crm-fields", "SalesOrder"],
    queryFn: () => crmFieldsApi.getFieldDefinitions("SalesOrder"),
  });
  const salesOrderFieldDefs: CrmFieldDefinition[] = (fieldDefsData?.data || []).filter(
    (d) => d.active !== false
  );

  // Mutations
  const confirmOrderMutation = useMutation({
    mutationFn: ({ id, locationId }: { id: string; locationId?: string }) =>
      confirmSalesOrder(id, locationId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.salesOrders });
      queryClient.invalidateQueries({ queryKey: queryKeys.salesOrder(orderIdParam) });
      setIsConfirmModalOpen(false);
      setActionError(null);
      setActionSuccess("Order confirmed.");
    },
    onError: (err: any) => {
      setActionError(err.response?.data?.message || err.message || "Could not confirm order.");
    },
  });

  const fulfillOrderMutation = useMutation({
    mutationFn: (id: string) => fulfillSalesOrder(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.salesOrders });
      queryClient.invalidateQueries({ queryKey: queryKeys.salesOrder(orderIdParam) });
      setActionError(null);
      setActionSuccess("Order marked as fulfilled.");
    },
    onError: (err: any) => {
      setActionError(err.response?.data?.message || err.message || "Could not fulfill order.");
    },
  });

  const cancelOrderMutation = useMutation({
    mutationFn: (id: string) => cancelSalesOrder(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.salesOrders });
      queryClient.invalidateQueries({ queryKey: queryKeys.salesOrder(orderIdParam) });
      setActionError(null);
      setActionSuccess("Order cancelled.");
    },
    onError: (err: any) => {
      setActionError(err.response?.data?.message || err.message || "Could not cancel order.");
    },
  });

  const createInvoiceMutation = useMutation({
    mutationFn: (id: string) => createInvoiceFromSalesOrder(id),
    onSuccess: (inv) => {
      if (order?._id) {
        queryClient.invalidateQueries({ queryKey: ["sales-order-invoices", order._id] });
      }
      setActionError(null);
      setActionSuccess(`Invoice ${inv.invoiceId} created.`);
    },
    onError: (err: any) => {
      setActionError(err.response?.data?.message || err.message || "Could not create invoice.");
    },
  });

  const handleCopy = (key: string, value: string) => {
    navigator.clipboard.writeText(value);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1500);
  };

  const handleOpenConfirm = () => {
    if (!order) return;
    if (isServiceOnlyOrder(order)) {
      confirmOrderMutation.mutate({ id: order.orderId });
      return;
    }
    const locId =
      typeof order.locationId === "object" && order.locationId !== null
        ? order.locationId._id
        : (order.locationId as string) || "";
    setConfirmLocationId(locId || (locations.length === 1 ? locations[0]._id : ""));
    setActionError(null);
    setIsConfirmModalOpen(true);
  };

  const handleSaveCustomFields = async () => {
    if (!order) return;
    setIsSavingCustomFields(true);
    setActionError(null);
    try {
      await updateSalesOrder(order.orderId, { customFields });
      queryClient.invalidateQueries({ queryKey: queryKeys.salesOrder(orderIdParam) });
      setActionSuccess("Order fields saved.");
    } catch (err: any) {
      setActionError(err.response?.data?.message || err.message || "Could not save fields.");
    } finally {
      setIsSavingCustomFields(false);
    }
  };

  if (isLoading) {
    return (
      <div className="p-6 max-w-7xl mx-auto flex items-center justify-center min-h-[400px]">
        <div className="flex items-center gap-2 text-sm text-slate-500">
          <Loader2 className="w-4 h-4 animate-spin" />
          Loading order details...
        </div>
      </div>
    );
  }

  if (isError || !order) {
    return (
      <div className="p-6 max-w-3xl mx-auto mt-12 text-center space-y-4">
        <div className="w-12 h-12 rounded-full bg-rose-50 dark:bg-rose-950/40 text-rose-600 flex items-center justify-center mx-auto">
          <AlertCircle className="w-6 h-6" />
        </div>
        <h1 className="text-xl font-bold text-slate-900 dark:text-white">Order Not Found</h1>
        <p className="text-sm text-slate-500">
          We could not find order <span className="font-mono font-semibold">{orderIdParam}</span> in this business.
        </p>
        <Link
          href="/sales/orders"
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-slate-900 text-white dark:bg-white dark:text-slate-900 text-sm font-medium"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Sales Orders
        </Link>
      </div>
    );
  }

  const totalReturnedAmount = relatedReturns
    .filter((r) => r.status !== "CANCELLED")
    .reduce((sum, r) => sum + (r.refundAmount || 0), 0);
  const netOrderTotal = Math.max(0, order.grandTotal - totalReturnedAmount);

  const resolvedLocationName = (() => {
    if (!order.locationId) return null;
    if (typeof order.locationId === "object") return order.locationId.name;
    const found = locations.find((l) => l._id === order.locationId);
    return found?.name || null;
  })();

  const hasActiveInvoice = linkedInvoices.some((inv) => inv.status !== "VOID");
  const crmRecordType = order.customer.customerType === "COMPANY" ? "Company" : "Person";
  const crmProfileHref = `/crm/customer-360?recordType=${crmRecordType}&recordId=${encodeURIComponent(
    order.customer.customerId
  )}`;

  const billingAddress =
    order.customer.billingAddress || companyProfile?.billingAddress || null;
  const shippingAddress =
    order.customer.shippingAddress || companyProfile?.shippingAddress || null;

  return (
    <div className="p-4 sm:p-6 max-w-7xl mx-auto space-y-6 pb-20">
      {/* Top Navigation & Header */}
      <div className="flex flex-col gap-4 border-b border-slate-200 dark:border-slate-800 pb-5">
        <Link
          href="/sales/orders"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-900 dark:hover:text-white w-fit"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to Sales Orders
        </Link>

        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2.5">
              {order.verticalContext?.kind === "laundry" && (
                <span className="px-2.5 py-1 rounded-lg text-sm font-bold font-mono bg-[#EDF8F3] text-[#176B4D] dark:bg-emerald-950/60 dark:text-emerald-300 border border-[#C4E8DA] dark:border-emerald-800">
                  {order.verticalContext.laundryOrderNumber}
                </span>
              )}
              <h1 className="text-2xl font-bold font-mono text-slate-900 dark:text-white">
                {order.orderId}
              </h1>
              {order.verticalContext?.kind === "laundry" ? (
                <span
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border ${
                    LIFECYCLE_UI[order.verticalContext.lifecycle].badgeClass
                  }`}
                >
                  {LIFECYCLE_UI[order.verticalContext.lifecycle].label}
                </span>
              ) : (
                getOrderStatusBadge(order.status)
              )}
              {getPaymentSummaryBadge(linkedInvoices)}
            </div>
            <p className="text-xs text-slate-500">
              Created {formatShortDateTime(order.createdAt)} · Customer:{" "}
              <Link href={crmProfileHref} className="font-medium text-slate-700 dark:text-slate-300 hover:underline">
                {order.customer.displayName}
              </Link>
            </p>
          </div>

          {/* Primary Actions */}
          <div className="flex flex-wrap items-center gap-2 print:hidden">
            {order.verticalContext?.kind === "laundry" && (
              <Link
                href={`/laundry/orders?orderId=${encodeURIComponent(order.verticalContext.laundryOrderId)}`}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-[#176B4D] text-white hover:bg-[#12563E] shadow-xs"
              >
                Manage in Laundry
                <ExternalLink className="w-3.5 h-3.5" />
              </Link>
            )}

            {order.status === "DRAFT" && !order.verticalContext && (
              <button
                onClick={handleOpenConfirm}
                disabled={confirmOrderMutation.isPending}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50 shadow-xs"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                {confirmOrderMutation.isPending ? "Confirming..." : "Confirm Order"}
              </button>
            )}

            {order.status === "CONFIRMED" && !order.verticalContext && (
              <button
                onClick={() => fulfillOrderMutation.mutate(order.orderId)}
                disabled={fulfillOrderMutation.isPending}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-50 shadow-xs"
              >
                <Truck className="w-3.5 h-3.5" />
                {fulfillOrderMutation.isPending ? "Updating..." : "Mark as Fulfilled"}
              </button>
            )}

            {(order.status === "CONFIRMED" || order.status === "FULFILLED") && !hasActiveInvoice && (
              <button
                onClick={() => createInvoiceMutation.mutate(order.orderId)}
                disabled={createInvoiceMutation.isPending}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-slate-900 text-white hover:bg-slate-800 dark:bg-white dark:text-slate-900 dark:hover:bg-slate-100 disabled:opacity-50 shadow-xs"
              >
                <Receipt className="w-3.5 h-3.5" />
                {createInvoiceMutation.isPending ? "Creating..." : "Create Invoice"}
              </button>
            )}

            {(order.status === "CONFIRMED" || order.status === "FULFILLED") && !order.verticalContext && (
              <Link
                href={`/sales/returns?orderId=${encodeURIComponent(order.orderId)}`}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Return Items
              </Link>
            )}

            {order.status === "CONFIRMED" && !order.verticalContext && (
              <button
                onClick={() => {
                  if (confirm("Cancel this order? Reserved stock will be returned.")) {
                    cancelOrderMutation.mutate(order.orderId);
                  }
                }}
                disabled={cancelOrderMutation.isPending}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium border border-rose-200 dark:border-rose-900 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
              >
                <XCircle className="w-3.5 h-3.5" />
                Cancel Order
              </button>
            )}

            {activeInvoice && (
              <button
                onClick={() => setPreviewInvoice(activeInvoice)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                title="Print or Download Tax Invoice"
              >
                <Printer className="w-3.5 h-3.5" />
                Print Invoice
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Feedback Alerts */}
      {actionError && (
        <div className="p-3 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 rounded-xl text-xs text-rose-700 dark:text-rose-300 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{actionError}</span>
          </div>
          <button onClick={() => setActionError(null)} className="text-rose-500 hover:text-rose-700">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {actionSuccess && (
        <div className="p-3 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 rounded-xl text-xs text-emerald-700 dark:text-emerald-300 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{actionSuccess}</span>
          </div>
          <button onClick={() => setActionSuccess(null)} className="text-emerald-500 hover:text-emerald-700">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Main 2-Column Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* LEFT COLUMN (2/3): Progress, Items, Invoices/Payments, Returns, Notes */}
        <div className="lg:col-span-2 space-y-6">
          {order.verticalContext?.kind === "laundry" && (
            <div className="bg-[#EDF8F3]/60 dark:bg-emerald-950/20 border border-[#C4E8DA] dark:border-emerald-900/60 rounded-2xl p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-xs font-semibold uppercase tracking-wider text-[#176B4D] dark:text-emerald-300">
                    Laundry Operations Summary
                  </h2>
                  <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                    Laundry Order{" "}
                    <span className="font-mono font-bold text-[#176B4D] dark:text-emerald-300">
                      {order.verticalContext.laundryOrderNumber}
                    </span>{" "}
                    ·{" "}
                    {getOrderFlowLabel({
                      arrivalMethod: order.verticalContext.arrivalMethod,
                      returnMethod: order.verticalContext.returnMethod,
                    })}
                  </p>
                </div>
                <span
                  className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${
                    LIFECYCLE_UI[order.verticalContext.lifecycle].badgeClass
                  }`}
                >
                  {LIFECYCLE_UI[order.verticalContext.lifecycle].label}
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <div className="bg-white/80 dark:bg-slate-900/60 rounded-xl p-3 border border-slate-200/70 dark:border-slate-800">
                  <div className="text-slate-400 text-[11px]">Due Date</div>
                  <div className="font-semibold text-slate-900 dark:text-white mt-0.5">
                    {formatHumanDate(order.verticalContext.promisedReturnAt)}
                  </div>
                </div>
                <div className="bg-white/80 dark:bg-slate-900/60 rounded-xl p-3 border border-slate-200/70 dark:border-slate-800">
                  <div className="text-slate-400 text-[11px]">Clothes</div>
                  <div className="font-semibold text-slate-900 dark:text-white mt-0.5">
                    {order.verticalContext.totalPieces} pcs
                    {order.verticalContext.totalWeightKg > 0
                      ? ` · ${order.verticalContext.totalWeightKg} kg`
                      : ""}
                  </div>
                </div>
                <div className="bg-white/80 dark:bg-slate-900/60 rounded-xl p-3 border border-slate-200/70 dark:border-slate-800">
                  <div className="text-slate-400 text-[11px]">Source</div>
                  <div className="font-semibold text-slate-900 dark:text-white mt-0.5">
                    {order.verticalContext.source === "COUNTER"
                      ? "Walk-in"
                      : order.verticalContext.source === "WHATSAPP"
                        ? "WhatsApp"
                        : "Called"}
                  </div>
                </div>
                <div className="bg-white/80 dark:bg-slate-900/60 rounded-xl p-3 border border-slate-200/70 dark:border-slate-800">
                  <div className="text-slate-400 text-[11px]">Rider</div>
                  <div className="font-semibold text-slate-900 dark:text-white mt-0.5">
                    {order.verticalContext.riderName || "Not assigned"}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 1. Order Progress Timeline */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-4">
              Order Progress
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="flex items-start gap-3">
                <div className="w-7 h-7 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                  <Check className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-xs font-semibold text-slate-900 dark:text-white">Created</div>
                  <div className="text-[11px] text-slate-500">{formatShortDateTime(order.createdAt)}</div>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <div
                  className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 ${
                    order.confirmedAt || order.status === "CONFIRMED" || order.status === "FULFILLED"
                      ? "bg-emerald-100 dark:bg-emerald-950 text-emerald-600 dark:text-emerald-400"
                      : "bg-slate-100 dark:bg-slate-800 text-slate-400"
                  }`}
                >
                  {order.confirmedAt || order.status === "CONFIRMED" || order.status === "FULFILLED" ? (
                    <Check className="w-4 h-4" />
                  ) : (
                    <Clock className="w-4 h-4" />
                  )}
                </div>
                <div>
                  <div className="text-xs font-semibold text-slate-900 dark:text-white">Confirmed</div>
                  <div className="text-[11px] text-slate-500">
                    {order.confirmedAt ? formatShortDateTime(order.confirmedAt) : "Waiting"}
                  </div>
                </div>
              </div>

              {order.status === "CANCELLED" ? (
                <div className="flex items-start gap-3">
                  <div className="w-7 h-7 rounded-full bg-rose-100 dark:bg-rose-950 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
                    <XCircle className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-xs font-semibold text-rose-700 dark:text-rose-300">Cancelled</div>
                    <div className="text-[11px] text-slate-500">
                      {formatShortDateTime(order.cancelledAt)}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="flex items-start gap-3">
                  <div
                    className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 ${
                      order.fulfilledAt || order.status === "FULFILLED"
                        ? "bg-emerald-100 dark:bg-emerald-950 text-emerald-600 dark:text-emerald-400"
                        : "bg-slate-100 dark:bg-slate-800 text-slate-400"
                    }`}
                  >
                    {order.fulfilledAt || order.status === "FULFILLED" ? (
                      <Truck className="w-4 h-4" />
                    ) : (
                      <Clock className="w-4 h-4" />
                    )}
                  </div>
                  <div>
                    <div className="text-xs font-semibold text-slate-900 dark:text-white">Fulfilled</div>
                    <div className="text-[11px] text-slate-500">
                      {order.fulfilledAt ? formatShortDateTime(order.fulfilledAt) : "Not yet"}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* 2. Items & Totals */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                <Package className="w-4 h-4 text-slate-400" />
                Items ({order.lines.length})
              </h2>
              <span className="text-xs text-slate-400 font-mono">{order.currency}</span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 border-b border-slate-100 dark:border-slate-800">
                  <tr>
                    <th className="py-3 px-5 font-semibold">Item</th>
                    <th className="py-3 px-3 text-center font-semibold">Qty</th>
                    <th className="py-3 px-3 text-right font-semibold">Price</th>
                    <th className="py-3 px-3 text-right font-semibold">Discount</th>
                    <th className="py-3 px-3 text-right font-semibold">Tax</th>
                    <th className="py-3 px-5 text-right font-semibold">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {order.lines.map((line, idx) => (
                    <tr key={idx}>
                      <td className="py-3.5 px-5">
                        <div className="font-medium text-slate-900 dark:text-white">
                          {line.variantName || line.productName}
                        </div>
                        <div className="flex items-center gap-2 mt-0.5 text-[11px] text-slate-400">
                          {line.sku && <span className="font-mono">SKU: {line.sku}</span>}
                          {line.unitCode && <span>Unit: {line.unitCode}</span>}
                        </div>
                      </td>
                      <td className="py-3.5 px-3 text-center font-mono text-slate-700 dark:text-slate-300">
                        {line.quantity}
                      </td>
                      <td className="py-3.5 px-3 text-right font-mono text-slate-700 dark:text-slate-300">
                        {formatCurrency(line.unitPrice, order.currency)}
                      </td>
                      <td className="py-3.5 px-3 text-right font-mono text-slate-500">
                        {(line.discountAmount ?? 0) > 0
                          ? `-${formatCurrency(line.discountAmount ?? 0, order.currency)}`
                          : "—"}
                      </td>
                      <td className="py-3.5 px-3 text-right font-mono text-slate-500">
                        {(line.taxAmount ?? 0) > 0
                          ? `${formatCurrency(line.taxAmount ?? 0, order.currency)} (${line.taxRatePercent ?? 0}%)`
                          : "—"}
                      </td>
                      <td className="py-3.5 px-5 text-right font-mono font-semibold text-slate-900 dark:text-white">
                        {formatCurrency(line.lineTotal, order.currency)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Financial Breakdown */}
            <div className="px-5 py-4 bg-slate-50/70 dark:bg-slate-800/30 border-t border-slate-100 dark:border-slate-800 space-y-2 text-xs">
              <div className="flex justify-between text-slate-500">
                <span>Subtotal</span>
                <span className="font-mono">{formatCurrency(order.subtotal, order.currency)}</span>
              </div>
              {order.discountAmount > 0 && (
                <div className="flex justify-between text-rose-600">
                  <span>Discount</span>
                  <span className="font-mono">-{formatCurrency(order.discountAmount, order.currency)}</span>
                </div>
              )}
              {order.taxAmount > 0 && (
                <div className="flex justify-between text-slate-500">
                  <span>Tax</span>
                  <span className="font-mono">+{formatCurrency(order.taxAmount, order.currency)}</span>
                </div>
              )}
              <div className="flex justify-between text-sm font-bold text-slate-900 dark:text-white pt-2 border-t border-slate-200 dark:border-slate-700">
                <span>Order Total</span>
                <span className="font-mono">{formatCurrency(order.grandTotal, order.currency)}</span>
              </div>

              {totalReturnedAmount > 0 && (
                <>
                  <div className="flex justify-between text-amber-700 dark:text-amber-400">
                    <span>Returned / Refunded</span>
                    <span className="font-mono">-{formatCurrency(totalReturnedAmount, order.currency)}</span>
                  </div>
                  <div className="flex justify-between text-sm font-bold text-emerald-700 dark:text-emerald-400 pt-1.5 border-t border-slate-200 dark:border-slate-700">
                    <span>Net Total</span>
                    <span className="font-mono">{formatCurrency(netOrderTotal, order.currency)}</span>
                  </div>
                </>
              )}
            </div>
          </div>

          {/* 3. Invoices & Payments */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                <Receipt className="w-4 h-4 text-slate-400" />
                Invoices & Payments
              </h2>
              {(order.status === "CONFIRMED" || order.status === "FULFILLED") && !hasActiveInvoice && (
                <button
                  onClick={() => createInvoiceMutation.mutate(order.orderId)}
                  disabled={createInvoiceMutation.isPending}
                  className="text-xs font-semibold text-primary hover:underline"
                >
                  {createInvoiceMutation.isPending ? "Creating..." : "+ Create Invoice"}
                </button>
              )}
            </div>

            {linkedInvoices.length === 0 ? (
              <div className="text-xs text-slate-500 bg-slate-50 dark:bg-slate-800/40 rounded-xl p-4">
                No invoice created for this order yet.
              </div>
            ) : (
              <div className="space-y-2.5">
                {linkedInvoices.map((inv) => (
                  <div
                    key={inv._id}
                    className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-semibold text-slate-900 dark:text-white">
                          {inv.invoiceId}
                        </span>
                        <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                          {inv.paymentStatus}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-500 mt-1">
                        Total {formatCurrency(inv.grandTotal, inv.currency)} · Paid{" "}
                        {formatCurrency(inv.paidAmount, inv.currency)} · Balance Due{" "}
                        <span className="font-semibold text-slate-800 dark:text-slate-200">
                          {formatCurrency(inv.balanceDue, inv.currency)}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <button
                        type="button"
                        onClick={() => setPreviewInvoice(inv)}
                        className="inline-flex items-center gap-1 text-xs font-medium text-slate-700 dark:text-slate-200 hover:text-primary"
                      >
                        <Printer className="w-3.5 h-3.5" />
                        Print / PDF
                      </button>
                      <Link
                        href={`/sales/invoices?invoiceId=${encodeURIComponent(inv.invoiceId)}`}
                        className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                      >
                        Open Invoice
                        <ExternalLink className="w-3 h-3" />
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {linkedPayments.length > 0 && (
              <div className="pt-2 space-y-2">
                <div className="text-xs font-semibold text-slate-500">Payment History</div>
                <div className="border border-slate-200 dark:border-slate-800 rounded-xl divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                  {linkedPayments.map((pay) => (
                    <div key={pay._id} className="p-3 flex items-center justify-between">
                      <div>
                        <div className="font-medium text-slate-900 dark:text-white">
                          {pay.paymentMethod.replace(/_/g, " ")} ·{" "}
                          <span className="font-mono">{pay.paymentId}</span>
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {formatShortDate(pay.paymentDate)}
                          {pay.transactionReference ? ` · Ref: ${pay.transactionReference}` : ""}
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="font-mono font-semibold text-emerald-700 dark:text-emerald-400">
                          {formatCurrency(pay.amount, pay.currency)}
                        </div>
                        <div className="text-[10px] text-slate-400">{pay.status}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* 4. Returns */}
          {relatedReturns.length > 0 && (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                  <RotateCcw className="w-4 h-4 text-slate-400" />
                  Returns ({relatedReturns.length})
                </h2>
                <Link
                  href={`/sales/returns?orderId=${encodeURIComponent(order.orderId)}`}
                  className="text-xs font-medium text-primary hover:underline"
                >
                  Manage Returns
                </Link>
              </div>
              <div className="border border-slate-200 dark:border-slate-800 rounded-xl divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                {relatedReturns.map((ret) => (
                  <div key={ret.returnId} className="p-3.5 flex items-center justify-between">
                    <div>
                      <div className="font-mono font-semibold text-slate-900 dark:text-white">
                        {ret.returnId}
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        {formatShortDate(ret.createdAt)} · {ret.lines.length} item(s) · Refund{" "}
                        {formatCurrency(ret.refundAmount, ret.currency || order.currency)}
                      </div>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
                        ret.status === "CONFIRMED"
                          ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"
                          : ret.status === "DRAFT"
                          ? "bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300"
                          : "bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300"
                      }`}
                    >
                      {ret.status}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 5. Notes & Cancellation */}
          {(order.notes || order.cancelledReason) && (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                <FileText className="w-4 h-4 text-slate-400" />
                Notes
              </h2>
              {order.notes && (
                <p className="text-xs text-slate-600 dark:text-slate-300 whitespace-pre-wrap">
                  {order.notes}
                </p>
              )}
              {order.cancelledReason && (
                <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-xs text-rose-700 dark:text-rose-300">
                  <span className="font-semibold">Cancellation Reason: </span>
                  {order.cancelledReason}
                </div>
              )}
            </div>
          )}
        </div>

        {/* RIGHT COLUMN (1/3): Customer Details, Order Info, Extra Fields */}
        <div className="space-y-6">
          {/* 1. Customer Details Card */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                {order.customer.customerType === "COMPANY" ? (
                  <Building2 className="w-4 h-4 text-slate-400" />
                ) : (
                  <User className="w-4 h-4 text-slate-400" />
                )}
                Customer
              </h2>
              <Link
                href={crmProfileHref}
                className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
              >
                Full Profile
                <ExternalLink className="w-3 h-3" />
              </Link>
            </div>

            <div className="space-y-2.5">
              <div>
                <div className="font-semibold text-sm text-slate-900 dark:text-white">
                  {order.customer.displayName}
                </div>
                {companyProfile?.legalName && companyProfile.legalName !== order.customer.displayName && (
                  <div className="text-xs text-slate-500">{companyProfile.legalName}</div>
                )}
                <div className="text-[11px] text-slate-400 mt-0.5">
                  {order.customer.customerType === "COMPANY" ? "Business Account" : "Individual Customer"}
                </div>
              </div>

              {order.customer.phone && (
                <div className="flex items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-300">
                  <div className="flex items-center gap-2 min-w-0">
                    <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span className="truncate">{order.customer.phone}</span>
                  </div>
                  <button
                    onClick={() => handleCopy("phone", order.customer.phone!)}
                    className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                    title="Copy phone"
                  >
                    {copiedKey === "phone" ? (
                      <Check className="w-3.5 h-3.5 text-emerald-500" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>
              )}

              {order.customer.email && (
                <div className="flex items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-300">
                  <div className="flex items-center gap-2 min-w-0">
                    <Mail className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span className="truncate">{order.customer.email}</span>
                  </div>
                  <button
                    onClick={() => handleCopy("email", order.customer.email!)}
                    className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                    title="Copy email"
                  >
                    {copiedKey === "email" ? (
                      <Check className="w-3.5 h-3.5 text-emerald-500" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>
              )}

              {/* Company Tax IDs */}
              {companyProfile && (companyProfile.gstin || companyProfile.pan) && (
                <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-1 text-xs">
                  {companyProfile.gstin && (
                    <div className="flex justify-between">
                      <span className="text-slate-400">GSTIN</span>
                      <span className="font-mono font-medium text-slate-700 dark:text-slate-200">
                        {companyProfile.gstin}
                      </span>
                    </div>
                  )}
                  {companyProfile.pan && (
                    <div className="flex justify-between">
                      <span className="text-slate-400">PAN</span>
                      <span className="font-mono font-medium text-slate-700 dark:text-slate-200">
                        {companyProfile.pan}
                      </span>
                    </div>
                  )}
                </div>
              )}

              {/* Addresses */}
              {(shippingAddress || billingAddress || (personProfile?.addresses && personProfile.addresses.length > 0)) && (
                <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-2 text-xs">
                  {shippingAddress && (
                    <div className="flex items-start gap-2">
                      <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                      <div>
                        <div className="text-[11px] font-semibold text-slate-500">Delivery Address</div>
                        <div className="text-slate-700 dark:text-slate-300">{shippingAddress}</div>
                      </div>
                    </div>
                  )}
                  {billingAddress && billingAddress !== shippingAddress && (
                    <div className="flex items-start gap-2">
                      <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                      <div>
                        <div className="text-[11px] font-semibold text-slate-500">Billing Address</div>
                        <div className="text-slate-700 dark:text-slate-300">{billingAddress}</div>
                      </div>
                    </div>
                  )}
                  {!shippingAddress &&
                    !billingAddress &&
                    personProfile?.addresses?.slice(0, 2).map((addr, i) => (
                      <div key={i} className="flex items-start gap-2">
                        <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                        <div>
                          <div className="text-[11px] font-semibold text-slate-500">
                            {addr.label || "Saved Address"}
                          </div>
                          <div className="text-slate-700 dark:text-slate-300">
                            {addr.formattedAddress ||
                              [addr.line1, addr.line2, addr.city, addr.state, addr.postalCode]
                                .filter(Boolean)
                                .join(", ")}
                          </div>
                        </div>
                      </div>
                    ))}
                </div>
              )}

              {/* CRM Tags */}
              {((personProfile?.tags && personProfile.tags.length > 0) ||
                (companyProfile?.tags && companyProfile.tags.length > 0)) && (
                <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex flex-wrap gap-1.5">
                  {(personProfile?.tags || companyProfile?.tags || []).map((t) => (
                    <span
                      key={t}
                      className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
                    >
                      {t}
                    </span>
                  ))}
                </div>
              )}

              {/* Customer Order History */}
              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-500">Past Orders</span>
                  <span className="text-slate-400">{customerTotalOrders} total</span>
                </div>
                {customerRecentOrders.length === 0 ? (
                  <div className="text-[11px] text-slate-400">First order from this customer</div>
                ) : (
                  <div className="space-y-1.5">
                    {customerRecentOrders.slice(0, 3).map((prev) => {
                      const prevVc = prev.verticalContext;
                      const prevHref = prev.orderId
                        ? `/sales/orders/${encodeURIComponent(prev.orderId)}`
                        : prevVc?.laundryOrderId
                          ? `/laundry/orders?orderId=${encodeURIComponent(prevVc.laundryOrderId)}`
                          : "#";
                      const prevLabel = prevVc?.laundryOrderNumber
                        ? prev.orderId
                          ? `${prevVc.laundryOrderNumber} · ${prev.orderId}`
                          : prevVc.laundryOrderNumber
                        : prev.orderId || prev.orderNumber || "Order";
                      const prevStatusLabel = prevVc
                        ? LIFECYCLE_UI[prevVc.lifecycle].label
                        : prev.status;
                      return (
                        <Link
                          key={prev._id}
                          href={prevHref}
                          className="flex items-center justify-between p-2 rounded-lg bg-slate-50 dark:bg-slate-800/40 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs transition-colors"
                        >
                          <div>
                            <div className="font-mono font-semibold text-slate-800 dark:text-slate-200">
                              {prevLabel}
                            </div>
                            <div className="text-[10px] text-slate-400">
                              {formatShortDate(prev.createdAt)}
                            </div>
                          </div>
                          <div className="text-right">
                            <div className="font-mono font-semibold text-slate-900 dark:text-white">
                              {prev.orderId
                                ? formatCurrency(prev.grandTotal, prev.currency)
                                : "Pending bill"}
                            </div>
                            <div className="text-[10px] text-slate-500">{prevStatusLabel}</div>
                          </div>
                        </Link>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* 2. Order Info & Location */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3 text-xs">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
              <ShoppingBag className="w-4 h-4 text-slate-400" />
              Order Details
            </h2>
            <div className="space-y-2">
              <div className="flex justify-between">
                <span className="text-slate-500">Order ID</span>
                <span className="font-mono font-medium text-slate-900 dark:text-white">
                  {order.orderId}
                </span>
              </div>
              {resolvedLocationName && (
                <div className="flex justify-between">
                  <span className="text-slate-500">Location</span>
                  <span className="font-medium text-slate-900 dark:text-white">
                    {resolvedLocationName}
                  </span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-slate-500">Order Type</span>
                <span className="font-medium text-slate-900 dark:text-white">
                  {isServiceOnlyOrder(order) ? "Service Order" : "Product Order"}
                </span>
              </div>
              {order.quoteId && (
                <div className="flex justify-between items-center">
                  <span className="text-slate-500">From Quote</span>
                  <Link
                    href="/sales/quotes"
                    className="font-medium text-primary hover:underline inline-flex items-center gap-1"
                  >
                    View Quote
                    <ExternalLink className="w-3 h-3" />
                  </Link>
                </div>
              )}
            </div>
          </div>

          {/* 3. Custom Fields (Only shown when configured) */}
          {salesOrderFieldDefs.length > 0 && (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                  <Tag className="w-4 h-4 text-slate-400" />
                  Extra Details
                </h2>
                {order.status !== "CANCELLED" && (
                  <button
                    type="button"
                    onClick={handleSaveCustomFields}
                    disabled={isSavingCustomFields}
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-white bg-primary hover:bg-primary/90 rounded-md"
                  >
                    {isSavingCustomFields ? (
                      <Loader2 className="w-3 h-3 animate-spin" />
                    ) : (
                      <Save className="w-3 h-3" />
                    )}
                    Save
                  </button>
                )}
              </div>

              <div className="space-y-3">
                {salesOrderFieldDefs.map((def) => {
                  const val = customFields[def.key] ?? "";
                  const isLocked = order.status === "CANCELLED";

                  if (def.type === "BOOLEAN") {
                    return (
                      <label key={def.key} className="flex items-center gap-2 text-xs cursor-pointer">
                        <input
                          type="checkbox"
                          disabled={isLocked}
                          checked={!!customFields[def.key]}
                          onChange={(e) =>
                            setCustomFields((prev) => ({ ...prev, [def.key]: e.target.checked }))
                          }
                          className="w-4 h-4 rounded border-slate-300"
                        />
                        <span className="font-medium text-slate-700 dark:text-slate-300">
                          {def.label}
                        </span>
                      </label>
                    );
                  }

                  if (def.type === "OPTION" && def.options && def.options.length > 0) {
                    return (
                      <div key={def.key}>
                        <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                          {def.label}
                        </label>
                        <select
                          disabled={isLocked}
                          value={val}
                          onChange={(e) =>
                            setCustomFields((prev) => ({ ...prev, [def.key]: e.target.value }))
                          }
                          className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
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
                      <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                        {def.label}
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
                          setCustomFields((prev) => ({
                            ...prev,
                            [def.key]:
                              def.type === "NUMBER" || def.type === "CURRENCY"
                                ? e.target.value === ""
                                  ? ""
                                  : Number(e.target.value)
                                : e.target.value,
                          }))
                        }
                        className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                      />
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Confirm Order Location Modal */}
      {isConfirmModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
          <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-xl w-full max-w-md p-6 border border-slate-200 dark:border-slate-800 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">Confirm Order</h3>
              <button
                onClick={() => setIsConfirmModalOpen(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-xs text-slate-500">
              Choose which store or warehouse will fulfill this order.
            </p>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!confirmLocationId) {
                  setActionError("Please select a location.");
                  return;
                }
                confirmOrderMutation.mutate({
                  id: order.orderId,
                  locationId: confirmLocationId,
                });
              }}
              className="space-y-4"
            >
              <select
                value={confirmLocationId}
                onChange={(e) => setConfirmLocationId(e.target.value)}
                required
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
              >
                <option value="">Select location...</option>
                {locations.map((loc) => (
                  <option key={loc._id} value={loc._id}>
                    {loc.name}
                  </option>
                ))}
              </select>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsConfirmModalOpen(false)}
                  className="px-4 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={confirmOrderMutation.isPending}
                  className="px-4 py-2 text-xs font-semibold rounded-lg bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50"
                >
                  {confirmOrderMutation.isPending ? "Confirming..." : "Confirm Order"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <InvoicePrintPreviewModal
        isOpen={Boolean(previewInvoice)}
        invoice={previewInvoice}
        onClose={() => setPreviewInvoice(null)}
        onInvoiceUpdated={(updated) => {
          setPreviewInvoice(updated);
          queryClient.invalidateQueries({ queryKey: ["invoices"] });
          queryClient.invalidateQueries({ queryKey: ["sales-order"] });
        }}
        businessInfo={docProps.businessInfo}
        paymentInstructions={docProps.paymentInstructions}
        design={docProps.design}
      />
    </div>
  );
}
