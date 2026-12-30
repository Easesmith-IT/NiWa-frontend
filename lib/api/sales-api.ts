import { apiClient } from "./api-client";

export type OrderStatus = "DRAFT" | "CONFIRMED" | "FULFILLED" | "CANCELLED";

export interface CustomerSnapshot {
  customerType: "PERSON" | "COMPANY";
  customerId: string;
  displayName: string;
  email?: string | null;
  phone?: string | null;
  billingAddress?: string | null;
  shippingAddress?: string | null;
}

export type SalesLineType = "CATALOG" | "SERVICE";
export type SalesLineStockPolicy = "TRACKED" | "NONE";
export type OrderFulfillmentPolicy = "LEGACY" | "SERVICE_ONLY";

export interface SalesOrderLineItem {
  _id?: string;
  lineType?: SalesLineType;
  stockPolicy?: SalesLineStockPolicy;
  sourceLineId?: string | null;
  productId: string | null;
  productName: string;
  productVariantId: string | null;
  variantName: string;
  sku?: string;
  unitId?: string | null;
  unitCode?: string;
  quantity: number;
  unitPrice: number;
  discountType?: "PERCENT" | "FIXED" | null;
  discountValue?: number;
  discountAmount?: number;
  taxRatePercent?: number;
  subtotal: number;
  netAmount: number;
  taxAmount: number;
  lineTotal: number;
  isCustomPrice?: boolean;
}

export interface OrderInvoiceSummary {
  invoiceId: string;
  status: "DRAFT" | "ISSUED";
  paymentStatus: "UNPAID" | "PARTIAL" | "PAID";
  grandTotal: number;
  paidAmount: number;
  balanceDue: number;
}

export interface LaundryOrderVerticalContext {
  kind: "laundry";
  laundryOrderId: string;
  laundryOrderNumber: string;
  useOrderNumberAsPrimaryBillId?: boolean;
  lifecycle:
    | "REQUESTED"
    | "COLLECTED"
    | "RECEIVED"
    | "PROCESSING"
    | "READY"
    | "PARTIALLY_HANDED_OVER"
    | "COMPLETED"
    | "CANCELLED";
  source: "PHONE" | "WHATSAPP" | "COUNTER";
  arrivalMethod: "HOME_PICKUP" | "COUNTER_DROP_OFF";
  returnMethod: "HOME_DELIVERY" | "COUNTER_COLLECTION";
  promisedReturnAt: string | null;
  priority: "NORMAL" | "URGENT";
  pricingStatus: "PENDING" | "CONFIRMED";
  totalPieces: number;
  totalWeightKg: number;
  activeVisitType: "PICKUP" | "DELIVERY" | null;
  activeVisitStatus: string | null;
  riderName: string | null;
}

export interface SalesOrderVerticalCounts {
  all: number;
  newPickup: number;
  inProcess: number;
  ready: number;
  delivered: number;
  cancelled: number;
  pickupAssigned: number;
  dropAssigned: number;
}

export interface SalesOrderItem {
  _id: string;
  recordKind?: "SALES_ORDER" | "LAUNDRY_ORDER";
  orderId: string;
  orderNumber?: string;
  quoteId?: string | null;
  fulfillmentPolicy?: OrderFulfillmentPolicy;
  locationId?: string | { _id: string; name: string; locationId: string } | null;
  customer: CustomerSnapshot;
  lines: SalesOrderLineItem[];
  currency: string;
  subtotal: number;
  discountAmount: number;
  netAmount: number;
  taxAmount: number;
  grandTotal: number;
  status: OrderStatus;
  notes?: string | null;
  confirmedAt?: string | null;
  fulfilledAt?: string | null;
  cancelledAt?: string | null;
  cancelledReason?: string | null;
  createdAt: string;
  updatedAt: string;
  customFields?: Record<string, any>;
  invoiceSummary?: OrderInvoiceSummary | null;
  verticalContext?: LaundryOrderVerticalContext | null;
}

export type CreateOrderLineInput =
  | {
      lineType?: "CATALOG";
      productVariantId: string;
      quantity: number;
      customUnitPrice?: number | null;
      discount?: { type: "PERCENT" | "FIXED"; value: number } | null;
      taxRatePercent?: number | null;
    }
  | {
      lineType: "SERVICE";
      description: string;
      unitCode: string;
      unitPrice: number;
      quantity: number;
      sku?: string | null;
      discount?: { type: "PERCENT" | "FIXED"; value: number } | null;
      taxRatePercent?: number | null;
    };

export interface CreateSalesOrderInput {
  customerType: "PERSON" | "COMPANY";
  customerId: string;
  addresses?: {
    billingAddress?: string | null;
    shippingAddress?: string | null;
  };
  lines: CreateOrderLineInput[];
  locationId?: string | null;
  currency?: string;
  notes?: string | null;
  customFields?: Record<string, any>;
}

export interface OrderFilterParams {
  status?: string;
  customerId?: string;
  quoteId?: string;
  search?: string;
  fromDate?: string;
  toDate?: string;
  laundryStage?: string;
  visitFilter?: string;
  page?: number;
  limit?: number;
}

export interface PaginatedOrdersResponse {
  data: SalesOrderItem[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    pages: number;
  };
  counts?: SalesOrderVerticalCounts;
  vertical?: string;
}

export async function getSalesOrders(params?: OrderFilterParams): Promise<PaginatedOrdersResponse> {
  const res = await apiClient.get<{ success: boolean; data: PaginatedOrdersResponse }>("/api/sales/orders", {
    params,
  });
  return res.data.data;
}

export async function getSalesOrder(id: string): Promise<SalesOrderItem> {
  const res = await apiClient.get<{ success: boolean; data: SalesOrderItem }>(`/api/sales/orders/${id}`);
  return res.data.data;
}

export async function createSalesOrder(data: CreateSalesOrderInput): Promise<SalesOrderItem> {
  const res = await apiClient.post<{ success: boolean; data: SalesOrderItem }>("/api/sales/orders", data);
  return res.data.data;
}

export async function updateSalesOrder(id: string, data: Partial<CreateSalesOrderInput>): Promise<SalesOrderItem> {
  const res = await apiClient.patch<{ success: boolean; data: SalesOrderItem }>(`/api/sales/orders/${id}`, data);
  return res.data.data;
}

export async function confirmSalesOrder(id: string, locationId?: string): Promise<SalesOrderItem> {
  const res = await apiClient.post<{ success: boolean; data: SalesOrderItem }>(`/api/sales/orders/${id}/confirm`, {
    locationId,
  });
  return res.data.data;
}

export async function fulfillSalesOrder(id: string): Promise<SalesOrderItem> {
  const res = await apiClient.post<{ success: boolean; data: SalesOrderItem }>(`/api/sales/orders/${id}/fulfill`);
  return res.data.data;
}

export async function cancelSalesOrder(id: string, reason?: string): Promise<SalesOrderItem> {
  const res = await apiClient.post<{ success: boolean; data: SalesOrderItem }>(`/api/sales/orders/${id}/cancel`, {
    reason,
  });
  return res.data.data;
}

export async function convertQuoteToSalesOrder(quoteId: string, locationId?: string): Promise<SalesOrderItem> {
  const res = await apiClient.post<{ success: boolean; data: SalesOrderItem }>(
    `/api/sales/orders/convert-quote/${quoteId}`,
    { locationId }
  );
  return res.data.data;
}

// ==========================================
// INVOICE API & TYPES (PHASE E)
// ==========================================

export type InvoiceStatus = "DRAFT" | "ISSUED" | "VOID";
export type PaymentStatus = "UNPAID" | "PARTIAL" | "PAID";

export interface InvoiceTaxBreakdownItem {
  taxConfigurationId?: string | null;
  taxCode?: string | null;
  taxType: "CGST" | "SGST" | "IGST" | "CESS" | "VAT" | "OTHER";
  ratePercent: number;
  amount: number;
}

export function getInvoicePrimaryId(
  invoice: Pick<InvoiceItem, "invoiceId" | "referenceNumber" | "useOrderNumberAsPrimaryBillId">
): string {
  const ref = invoice.referenceNumber?.trim();
  return invoice.useOrderNumberAsPrimaryBillId && ref ? ref : invoice.invoiceId;
}

export function getInvoiceSecondaryId(
  invoice: Pick<InvoiceItem, "invoiceId" | "referenceNumber" | "useOrderNumberAsPrimaryBillId">
): string | null {
  const primary = getInvoicePrimaryId(invoice);
  return primary !== invoice.invoiceId ? invoice.invoiceId : null;
}

export interface BillDiscountInput {
  type: "PERCENT" | "FIXED";
  value: number;
}

export interface LaundryServiceClothSummary {
  code: string;
  label: string;
  billingMode: "KG" | "PIECE";
  weightKg: number | null;
  clothCount: number;
}

export interface LaundryClothSummary {
  totalCloths: number;
  byService: LaundryServiceClothSummary[];
  itemClothCounts?: Record<string, number>;
}

export function getLaundryLineClothCount(
  line: Pick<SalesOrderLineItem, "productName" | "unitCode" | "quantity">,
  summary?: LaundryClothSummary | null
): number | null {
  if (!summary || !summary.byService?.length) return null;
  const desc = String(line.productName || "").trim();
  const unit = String(line.unitCode || "").trim().toUpperCase();
  if (!desc || unit === "SVC") return null;

  if (unit === "KG") {
    const match = summary.byService.find(
      (s) => s.billingMode === "KG" && s.label.trim().toLowerCase() === desc.toLowerCase()
    );
    return match && match.clothCount > 0 ? match.clothCount : null;
  }

  const exactKey = `${desc}::${unit}`;
  if (summary.itemClothCounts && exactKey in summary.itemClothCounts) {
    const c = summary.itemClothCounts[exactKey];
    return c > 0 ? c : null;
  }

  if (unit === "PCS") {
    const lowerDesc = desc.toLowerCase();
    const isPieceService = summary.byService.some(
      (s) =>
        s.billingMode === "PIECE" &&
        (lowerDesc === s.label.trim().toLowerCase() || lowerDesc.startsWith(`${s.label.trim().toLowerCase()} — `))
    );
    if (isPieceService && typeof line.quantity === "number" && line.quantity > 0) {
      return Math.round(line.quantity);
    }
  }

  return null;
}

export interface InvoiceItem {
  _id: string;
  invoiceId: string;
  salesOrderId?: string | { _id: string; orderId: string } | null;
  referenceNumber?: string | null;
  useOrderNumberAsPrimaryBillId?: boolean;
  laundryClothSummary?: LaundryClothSummary | null;
  promisedReturnAt?: string | null;
  customer: CustomerSnapshot;
  lines: SalesOrderLineItem[];
  currency: string;
  subtotal: number;
  discountType?: "PERCENT" | "FIXED" | null;
  discountValue?: number;
  documentDiscountAmount?: number;
  discountReason?: string | null;
  discountAmount: number;
  netAmount: number;
  taxAmount: number;
  taxBreakdown?: InvoiceTaxBreakdownItem[];
  grandTotal: number;
  paidAmount: number;
  balanceDue: number;
  status: InvoiceStatus;
  paymentStatus: PaymentStatus;
  invoiceKind?: "STANDARD" | "SUBSCRIPTION" | "ORDER_OVERAGE" | "OPENING_BALANCE";
  showPreviousDue?: boolean;
  previousDueAmount?: number;
  previousDueAsOf?: string;
  dueDate?: string | null;
  notes?: string | null;
  issuedAt?: string | null;
  voidedAt?: string | null;
  voidReason?: string | null;
  cancelledAt?: string | null;
  cancelledReason?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateInvoiceInput {
  customerType: "PERSON" | "COMPANY";
  customerId: string;
  addresses?: {
    billingAddress?: string | null;
    shippingAddress?: string | null;
  };
  lines: CreateOrderLineInput[];
  salesOrderId?: string | null;
  discount?: BillDiscountInput | null;
  discountReason?: string | null;
  currency?: string;
  dueDate?: string | null;
  notes?: string | null;
  showPreviousDue?: boolean;
}

export interface InvoiceFilterParams {
  status?: string;
  paymentStatus?: string;
  customerId?: string;
  salesOrderId?: string;
  search?: string;
  page?: number;
  limit?: number;
}

export interface PaginatedInvoicesResponse {
  data: InvoiceItem[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    pages: number;
  };
}

export async function getInvoices(params?: InvoiceFilterParams): Promise<PaginatedInvoicesResponse> {
  const res = await apiClient.get<{ success: boolean; data: PaginatedInvoicesResponse }>("/api/sales/invoices", {
    params,
  });
  return res.data.data;
}

export async function getInvoice(id: string): Promise<InvoiceItem> {
  const res = await apiClient.get<{ success: boolean; data: InvoiceItem }>(`/api/sales/invoices/${id}`);
  return res.data.data;
}

export async function createInvoice(data: CreateInvoiceInput): Promise<InvoiceItem> {
  const res = await apiClient.post<{ success: boolean; data: InvoiceItem }>("/api/sales/invoices", data);
  return res.data.data;
}

export async function updateInvoice(id: string, data: Partial<CreateInvoiceInput>): Promise<InvoiceItem> {
  const res = await apiClient.patch<{ success: boolean; data: InvoiceItem }>(`/api/sales/invoices/${id}`, data);
  return res.data.data;
}

export async function createInvoiceFromSalesOrder(
  orderId: string,
  options?: {
    dueDate?: string | null;
    notes?: string | null;
    discount?: BillDiscountInput | null;
    discountReason?: string | null;
  }
): Promise<InvoiceItem> {
  const res = await apiClient.post<{ success: boolean; data: InvoiceItem }>(
    `/api/sales/invoices/convert-order/${orderId}`,
    options || {}
  );
  return res.data.data;
}

export async function reviseInvoiceDiscount(
  id: string,
  payload: { discount?: BillDiscountInput | null; discountReason?: string | null }
): Promise<InvoiceItem> {
  const res = await apiClient.post<{ success: boolean; data: InvoiceItem }>(
    `/api/sales/invoices/${id}/revise-discount`,
    payload
  );
  return res.data.data;
}

export async function issueInvoice(id: string): Promise<InvoiceItem> {
  const res = await apiClient.post<{ success: boolean; data: InvoiceItem }>(`/api/sales/invoices/${id}/issue`);
  return res.data.data;
}

export async function voidInvoice(id: string, reason?: string): Promise<InvoiceItem> {
  const res = await apiClient.post<{ success: boolean; data: InvoiceItem }>(`/api/sales/invoices/${id}/void`, {
    reason,
  });
  return res.data.data;
}

export const cancelInvoice = voidInvoice;

// ==========================================
// PAYMENT API & TYPES (PHASE F)
// ==========================================

export type PaymentMethod = "CASH" | "BANK_TRANSFER" | "CREDIT_CARD" | "DEBIT_CARD" | "UPI" | "OTHER";
export type PaymentRecordStatus = "COMPLETED" | "VOIDED";

export interface PaymentItem {
  _id: string;
  paymentId: string;
  invoiceId:
    | string
    | {
        _id: string;
        invoiceId: string;
        grandTotal: number;
        paidAmount: number;
        balanceDue: number;
        currency: string;
        status: InvoiceStatus;
        paymentStatus: PaymentStatus;
      };
  orderId?: string | null;
  customerId: string;
  customerType: "PERSON" | "COMPANY";
  amount: number;
  currency: string;
  paymentMethod: PaymentMethod;
  transactionReference?: string | null;
  idempotencyKey?: string | null;
  paymentDate: string;
  status: PaymentRecordStatus;
  notes?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface RecordPaymentInput {
  invoiceId: string;
  amount: number;
  paymentMethod: PaymentMethod;
  currency?: string;
  paymentDate?: string | null;
  transactionReference?: string | null;
  idempotencyKey?: string | null;
  notes?: string | null;
}

export interface PaymentFilterParams {
  invoiceId?: string;
  customerId?: string;
  orderId?: string;
  paymentMethod?: string;
  status?: string;
  startDate?: string;
  endDate?: string;
  search?: string;
  page?: number;
  limit?: number;
}

export interface PaginatedPaymentsResponse {
  data: PaymentItem[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    pages: number;
  };
}

export async function getPayments(params?: PaymentFilterParams): Promise<PaginatedPaymentsResponse> {
  const res = await apiClient.get<{ success: boolean; data: PaginatedPaymentsResponse }>("/api/sales/payments", {
    params,
  });
  return res.data.data;
}

export async function getPayment(id: string): Promise<PaymentItem> {
  const res = await apiClient.get<{ success: boolean; data: PaymentItem }>(`/api/sales/payments/${id}`);
  return res.data.data;
}

export interface AddCustomerPastDueInput {
  customerType: "PERSON" | "COMPANY";
  customerId: string;
  amount: number;
  reason?: string | null;
  dueDate?: string | null;
  currency?: string | null;
  idempotencyKey?: string | null;
}

export async function getPastDueStatus(): Promise<{ hasWorkspaceOpeningAr: boolean }> {
  const res = await apiClient.get<{ success: boolean; data: { hasWorkspaceOpeningAr: boolean } }>(
    "/api/sales/invoices/past-due/status"
  );
  return res.data.data;
}

export async function addCustomerPastDue(data: AddCustomerPastDueInput): Promise<InvoiceItem> {
  const res = await apiClient.post<{ success: boolean; data: InvoiceItem }>(
    "/api/sales/invoices/past-due",
    data
  );
  return res.data.data;
}

export async function updateInvoiceShowPreviousDue(
  id: string,
  showPreviousDue: boolean
): Promise<InvoiceItem> {
  const res = await apiClient.patch<{ success: boolean; data: InvoiceItem }>(
    `/api/sales/invoices/${id}/show-previous-due`,
    { showPreviousDue }
  );
  return res.data.data;
}

export interface CollectCustomerMoneyInput {
  customerType: "PERSON" | "COMPANY";
  customerId: string;
  amount: number;
  paymentMethod: PaymentMethod;
  currency?: string;
  paymentDate?: string | null;
  transactionReference?: string | null;
  idempotencyKey?: string | null;
  notes?: string | null;
}

export async function collectCustomerMoney(data: CollectCustomerMoneyInput): Promise<{
  totalCollected: number;
  currency: string;
  allocations: PaymentItem[];
  remainingBalance: number;
}> {
  const res = await apiClient.post<{
    success: boolean;
    data: {
      totalCollected: number;
      currency: string;
      allocations: PaymentItem[];
      remainingBalance: number;
    };
  }>("/api/sales/payments/collect-customer", data);
  return res.data.data;
}

export async function recordPayment(data: RecordPaymentInput): Promise<PaymentItem> {
  const res = await apiClient.post<{ success: boolean; data: PaymentItem }>("/api/sales/payments", data);
  return res.data.data;
}

export async function recordInvoicePayment(
  invoiceId: string,
  data: Omit<RecordPaymentInput, "invoiceId">
): Promise<PaymentItem> {
  const res = await apiClient.post<{ success: boolean; data: PaymentItem }>(
    `/api/sales/invoices/${invoiceId}/payments`,
    data
  );
  return res.data.data;
}

export async function getInvoicePayments(invoiceId: string): Promise<PaymentItem[]> {
  const res = await apiClient.get<{ success: boolean; data: PaymentItem[] }>(
    `/api/sales/invoices/${invoiceId}/payments`
  );
  return res.data.data;
}

// ==========================================
// 4. SALES RETURNS
// ==========================================

export type ReturnStatus = "DRAFT" | "CONFIRMED" | "CANCELLED";
export type ReturnItemCondition = "RESTOCKABLE" | "DAMAGED";

export interface SalesReturnLineItem {
  _id?: string;
  sourceLineId?: string | null;
  lineType?: SalesLineType;
  stockPolicy?: SalesLineStockPolicy;
  productVariantId: string | null;
  productId: string | null;
  sku: string;
  productName: string;
  variantName: string;
  unitId?: string | null;
  unitCode?: string;
  quantity: number;
  unitPrice: number;
  taxRatePercent: number;
  subtotal: number;
  taxAmount: number;
  lineTotal: number;
  condition: ReturnItemCondition;
}

export interface SalesReturnItem {
  _id: string;
  returnId: string;
  salesOrderId: string | { _id: string; orderId: string };
  invoiceId?: string | { _id: string; invoiceId: string } | null;
  customer: CustomerSnapshot;
  lines: SalesReturnLineItem[];
  reason?: string | null;
  status: ReturnStatus;
  returnDate: string;
  refundAmount: number;
  currency: string;
  confirmedAt?: string | null;
  cancelledAt?: string | null;
  cancelledReason?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateReturnLineInput {
  sourceLineId?: string;
  productVariantId?: string | null;
  quantity: number;
  condition?: ReturnItemCondition;
}

export interface CreateSalesReturnInput {
  salesOrderId: string;
  invoiceId?: string | null;
  lines: CreateReturnLineInput[];
  reason?: string | null;
  returnDate?: string | null;
  currency?: string;
}

export interface ReturnFilterParams {
  status?: string;
  salesOrderId?: string;
  invoiceId?: string;
  customerId?: string;
  search?: string;
  page?: number;
  limit?: number;
}

export interface PaginatedReturnsResponse {
  data: SalesReturnItem[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    pages: number;
  };
}

export interface ReturnableLineQuantity {
  sourceLineId?: string;
  lineType?: SalesLineType;
  stockPolicy?: SalesLineStockPolicy;
  productVariantId: string | null;
  sku: string;
  productName: string;
  variantName: string;
  unitCode: string;
  unitPrice: number;
  soldQuantity: number;
  confirmedReturnedQuantity: number;
  remainingReturnableQuantity: number;
}

export interface ReturnableQuantitiesResponse {
  order: SalesOrderItem;
  returnableLines: ReturnableLineQuantity[];
}

export async function getSalesReturns(params?: ReturnFilterParams): Promise<PaginatedReturnsResponse> {
  const res = await apiClient.get<{ success: boolean; data: PaginatedReturnsResponse }>("/api/sales/returns", {
    params,
  });
  return res.data.data;
}

export async function getSalesReturn(id: string): Promise<SalesReturnItem> {
  const res = await apiClient.get<{ success: boolean; data: SalesReturnItem }>(`/api/sales/returns/${id}`);
  return res.data.data;
}

export async function createSalesReturn(data: CreateSalesReturnInput): Promise<SalesReturnItem> {
  const res = await apiClient.post<{ success: boolean; data: SalesReturnItem }>("/api/sales/returns", data);
  return res.data.data;
}

export async function confirmSalesReturn(id: string): Promise<SalesReturnItem> {
  const res = await apiClient.post<{ success: boolean; data: SalesReturnItem }>(`/api/sales/returns/${id}/confirm`);
  return res.data.data;
}

export async function cancelSalesReturn(id: string, reason?: string): Promise<SalesReturnItem> {
  const res = await apiClient.post<{ success: boolean; data: SalesReturnItem }>(`/api/sales/returns/${id}/cancel`, {
    reason,
  });
  return res.data.data;
}

export async function getOrderReturnableQuantities(orderId: string): Promise<ReturnableQuantitiesResponse> {
  const res = await apiClient.get<{ success: boolean; data: ReturnableQuantitiesResponse }>(
    `/api/sales/returns/order/${orderId}/returnable-quantities`
  );
  return res.data.data;
}

export async function getOrderReturns(orderId: string): Promise<PaginatedReturnsResponse> {
  const res = await apiClient.get<{ success: boolean; data: PaginatedReturnsResponse }>(
    `/api/sales/orders/${orderId}/returns`
  );
  return res.data.data;
}

// ==========================================
// WORKSPACE INVOICE SETTINGS
// ==========================================

export interface InvoiceDesignConfig {
  accentColor?: string;
  paperSize?: "A4" | "LETTER";
  showWatermark?: boolean;
  showAmountInWords?: boolean;
  showPaymentInstructions?: boolean;
  showSignatory?: boolean;
  showSku?: boolean;
  showUpiQr?: boolean;
  showTaxBreakdown?: boolean;
}

export interface DefaultInvoiceTaxConfig {
  enabled?: boolean;
  mode?: "CGST_SGST" | "IGST";
  ratePercent?: number;
}

export interface WorkspaceInvoiceSettings {
  whatsappAutoSend?: boolean;
  workspaceId?: string;
  defaultCurrency?: string | null;
  businessName?: string | null;
  address?: string | null;
  email?: string | null;
  phone?: string | null;
  taxId?: string | null;
  website?: string | null;
  logoUrl?: string | null;
  shortName?: string | null;
  documentTitle?: string | null;
  taxLabel?: string | null;
  signatoryLabel?: string | null;
  signatureUrl?: string | null;
  design?: InvoiceDesignConfig;
  defaultTax?: DefaultInvoiceTaxConfig;
  bankName?: string | null;
  accountHolderName?: string | null;
  accountNumber?: string | null;
  ifscOrRoutingCode?: string | null;
  swiftCode?: string | null;
  upiId?: string | null;
  paymentTerms?: string | null;
  paymentNotes?: string | null;
}

export type UpdateInvoiceSettingsInput = Partial<WorkspaceInvoiceSettings>;

export async function getInvoiceSettings(): Promise<WorkspaceInvoiceSettings | null> {
  const res = await apiClient.get<{ success: boolean; data: WorkspaceInvoiceSettings | null }>(
    "/settings/invoice"
  );
  return res.data?.data || null;
}

export async function updateInvoiceSettings(
  data: UpdateInvoiceSettingsInput
): Promise<WorkspaceInvoiceSettings> {
  const res = await apiClient.put<{ success: boolean; data: WorkspaceInvoiceSettings }>(
    "/settings/invoice",
    data
  );
  return res.data.data;
}

export async function uploadInvoiceAsset(
  file: File,
  kind: "logo" | "signature"
): Promise<{ url: string; key: string }> {
  const formData = new FormData();
  formData.append("file", file);
  formData.append("kind", kind);
  const res = await apiClient.post<{ success: boolean; data: { url: string; key: string } }>(
    "/settings/invoice/upload",
    formData,
    { headers: { "Content-Type": "multipart/form-data" } }
  );
  return res.data.data;
}

// ==========================================
// CURRENCY REGISTRY
// ==========================================

export interface IsoCurrencyItem {
  code: string;
  name: string;
  digits: number;
  number: string;
  countries: string[];
}

export async function getCurrencies(): Promise<IsoCurrencyItem[]> {
  const res = await apiClient.get<{ success: boolean; data: IsoCurrencyItem[] }>(
    "/api/sales/currencies"
  );
  return res.data?.data || [];
}

// ==========================================
// 5. CUSTOMER REFUNDS
// ==========================================

export interface CustomerRefundItem {
  _id: string;
  refundId: string;
  customerId: string;
  customerType: "PERSON" | "COMPANY";
  customerDisplayName: string;
  source: "SALES_RETURN" | "INVOICE" | "CUSTOMER_CREDIT";
  salesReturnId?: string | null;
  invoiceId?: string | null;
  amount: number;
  currency: string;
  paymentMethod: PaymentMethod;
  paymentAccountId?: string | null;
  transactionReference?: string | null;
  refundDate: string;
  status: "COMPLETED" | "VOIDED";
  notes?: string | null;
  createdAt: string;
}

export interface CreateCustomerRefundInput {
  customerId: string;
  customerType: "PERSON" | "COMPANY";
  amount: number;
  paymentMethod: PaymentMethod;
  currency?: string;
  source?: "SALES_RETURN" | "INVOICE" | "CUSTOMER_CREDIT";
  salesReturnId?: string | null;
  invoiceId?: string | null;
  refundDate?: string | null;
  transactionReference?: string | null;
  notes?: string | null;
}

export async function createCustomerRefund(
  data: CreateCustomerRefundInput
): Promise<CustomerRefundItem> {
  const res = await apiClient.post<{ success: boolean; data: CustomerRefundItem }>(
    "/api/sales/refunds",
    data
  );
  return res.data.data;
}

export async function getCustomerRefunds(
  params?: any
): Promise<{ data: CustomerRefundItem[]; total: number }> {
  const res = await apiClient.get<{ success: boolean; data: CustomerRefundItem[]; total: number }>(
    "/api/sales/refunds",
    { params }
  );
  return res.data;
}

