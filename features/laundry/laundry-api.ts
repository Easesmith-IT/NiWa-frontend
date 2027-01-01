import { apiClient } from "../../lib/api/api-client";

export type LaundryServiceCode = "PL" | "DC" | "WI" | "WF" | "SI" | "RI" | "WG";
export type LaundryOrderLifecycle =
  | "REQUESTED"
  | "COLLECTED"
  | "RECEIVED"
  | "PROCESSING"
  | "READY"
  | "PARTIALLY_HANDED_OVER"
  | "COMPLETED"
  | "CANCELLED";

export interface LaundryServiceMapping {
  code: LaundryServiceCode;
  label: string;
  billingMode: "KG" | "PIECE";
  productVariantId?: string | null;
  ratePerUnit: number | null;
  minimumBillingWeightKg: number | null;
  isProvided?: boolean;
  isActive: boolean;
}

export type DcBillingUnit = "PC" | "SQ_FT" | "SEAT";
export type DcTagMode = "PER_UNIT" | "EXPLICIT_COUNT";

export interface LaundryItemRate {
  itemId?: string;
  productVariantId?: string | null;
  label: string;
  category?: string | null;
  billingUnit?: DcBillingUnit;
  tagMode?: DcTagMode;
  ratePerPiece: number;
  isActive: boolean;
}

export interface LaundrySettings {
  _id: string;
  revision: number;
  timezone: string;
  serviceMappings: LaundryServiceMapping[];
  dcItemRates: LaundryItemRate[];
  siItemRates?: LaundryItemRate[];
  riItemRates?: LaundryItemRate[];
  addOnRates: Array<{
    code: string;
    label: string;
    billingMode: "KG" | "PIECE" | "FIXED";
    productVariantId?: string | null;
    rate: number;
    isActive: boolean;
  }>;
  urgentFeePolicy: {
    mode: "FLAT" | "PERCENT" | "PER_UNIT";
    value: number;
    productVariantId?: string | null;
    allowPartialUrgency: boolean;
  };
  whatsappNotifications?: Record<string, boolean>;
  policies: {
    allowPartialHandover: boolean;
    allowUnpaidHandover: boolean;
    allowOverrideMinimumWeight: boolean;
    allowDriverPriceOverride?: boolean;
    allowDriverDiscount?: boolean;
    allowDriverCreateBill?: boolean;
    printTemplateVersion: number;
    tagPaperWidthMm: number;
    tagPaperHeightMm: number;
    showBarcodeOnTag?: boolean;
    tagCodeType?: "BARCODE" | "QR" | "NONE";
    tagFields?: string[];
    tagCustomLine?: string;
    useOrderNumberAsPrimaryBillId?: boolean;
    orderNumberPrefix?: string;
  };
}

export interface LaundryOrder {
  _id: string;
  orderNumber: string;
  revision: number;
  customer: {
    customerType: "PERSON" | "COMPANY";
    customerId: string;
    displayName: string;
    phone?: string | null;
  };
  source: "PHONE" | "WHATSAPP" | "COUNTER";
  arrivalMethod: "HOME_PICKUP" | "COUNTER_DROP_OFF";
  returnMethod: "HOME_DELIVERY" | "COUNTER_COLLECTION";
  pickupAddress?: string | null;
  returnAddress?: string | null;
  promisedReturnAt?: string | null;
  timezone: string;
  priority: "NORMAL" | "URGENT";
  lifecycle: LaundryOrderLifecycle;
  pricingStatus: "PENDING" | "CONFIRMED";
  urgentSurchargeAmount: number;
  discountType?: "PERCENT" | "FIXED" | null;
  discountValue?: number;
  discountReason?: string | null;
  salesOrderId?: string | null;
  billTotal?: number | null;
  billPaid?: boolean;
  notes?: string | null;
  serviceGroups: Array<{
    groupId: string;
    code: LaundryServiceCode;
    billingMode: "KG" | "PIECE";
    collectedQuantity: number | null;
    receivedQuantity: number | null;
    billableQuantity: number | null;
    garmentCount: number | null;
    garmentCountNote?: string | null;
    discrepancyReason?: string | null;
    priority: "NORMAL" | "URGENT";
    standardUnitPrice?: number | null;
    agreedRatePerUnit?: number | null;
    lineTotal?: number | null;
    priceOverridden?: boolean;
    priceOverrideReason?: string | null;
    dcItems: Array<{
      itemId?: string | null;
      productVariantId?: string | null;
      label: string;
      billingUnit?: DcBillingUnit;
      pieces: number;
      tagCount?: number | null;
      standardUnitPrice?: number | null;
      agreedRate?: number | null;
      lineTotal?: number | null;
      priceOverridden?: boolean;
      priceOverrideReason?: string | null;
    }>;
  }>;
  createdAt: string;
  updatedAt?: string;
}

export interface LaundryGarment {
  _id: string;
  orderId: string;
  orderNumber: string;
  serviceGroupId: string;
  serviceCode: LaundryServiceCode;
  garmentNumber: string;
  barcodeToken: string;
  sequenceNumber: number;
  categoryTotal: number;
  description?: string | null;
  priority: "NORMAL" | "URGENT";
  processingStatus: string;
  activeStage?: string | null;
  packageId?: string | null;
  custodyStatus: string;
  exceptionType: string;
  revision: number;
}

export interface PickupDeliveryVisit {
  _id: string;
  visitNumber: string;
  type: "PICKUP" | "DELIVERY";
  subjectType: "LAUNDRY_ORDER";
  subjectId?: string | null;
  customer?: {
    customerType: "PERSON" | "COMPANY";
    customerId: string;
    displayName: string;
    phone?: string | null;
  } | null;
  notes?: string | null;
  assignedUserId?: string | null;
  scheduledStart?: string | null;
  addressSnapshot: string;
  status: string;
  packageIds: string[];
  revision: number;
  orderSummary?: {
    orderId: string;
    orderNumber: string;
    lifecycle: string;
    pricingStatus: "PENDING" | "CONFIRMED";
    priority: "NORMAL" | "URGENT";
    promisedReturnAt?: string | null;
    garmentCount?: number;
    totalKg: number;
    totalPieces?: number;
  } | null;
  billingSummary?: {
    state: "UNBILLED" | "DRAFT" | "DUE" | "ISSUED" | "PARTIAL" | "PAID";
    estimatedTotal?: number | null;
    invoiceId?: string | null;
    invoiceNumber?: string | null;
    invoiceStatus?: string | null;
    grandTotal?: number | null;
    paidAmount?: number | null;
    balanceDue?: number | null;
  } | null;
}

export async function getLaundryDashboard() {
  const res = await apiClient.get("/laundry/dashboard");
  return res.data.data;
}

export async function getLaundrySettings(): Promise<LaundrySettings> {
  const res = await apiClient.get("/laundry/settings");
  return res.data.data;
}

export async function getLaundryIntakeSettings(): Promise<LaundrySettings> {
  const res = await apiClient.get("/laundry/settings", { params: { intake: true } });
  return res.data.data;
}

export async function updateLaundrySettings(payload: Record<string, unknown>): Promise<LaundrySettings> {
  const res = await apiClient.patch("/laundry/settings", payload);
  return res.data.data;
}

export async function listLaundryOrders(params?: Record<string, unknown>) {
  const res = await apiClient.get("/laundry/orders", { params });
  return res.data.data as { items: LaundryOrder[]; total: number; page: number; limit: number };
}

export async function getLaundryOrder(id: string) {
  const res = await apiClient.get(`/laundry/orders/${id}`);
  return res.data.data as {
    order: LaundryOrder;
    garments: LaundryGarment[];
    packages: any[];
    visits: PickupDeliveryVisit[];
    salesOrder: any;
  };
}

export async function createLaundryOrder(payload: Record<string, unknown>): Promise<LaundryOrder> {
  const res = await apiClient.post("/laundry/orders", payload);
  return res.data.data;
}

export async function updateLaundryDraft(id: string, payload: Record<string, unknown>) {
  const res = await apiClient.patch(`/laundry/orders/${id}`, payload);
  return res.data.data;
}

export async function collectLaundryOrder(id: string, payload: Record<string, unknown>) {
  const res = await apiClient.post(`/laundry/orders/${id}/collect`, payload);
  return res.data.data;
}

export async function receiveLaundryOrder(id: string, payload: Record<string, unknown>) {
  const res = await apiClient.post(`/laundry/orders/${id}/receive`, payload);
  return res.data.data;
}

export async function confirmLaundryPrice(id: string, payload: Record<string, unknown>) {
  const res = await apiClient.post(`/laundry/orders/${id}/confirm-price`, payload);
  return res.data.data;
}

export async function changeLaundryPromise(id: string, payload: Record<string, unknown>) {
  const res = await apiClient.post(`/laundry/orders/${id}/change-promise`, payload);
  return res.data.data;
}

export async function updateLaundryPriority(id: string, payload: Record<string, unknown>) {
  const res = await apiClient.post(`/laundry/orders/${id}/priority`, payload);
  return res.data.data;
}

export async function cancelLaundryOrder(id: string, payload: Record<string, unknown>) {
  const res = await apiClient.post(`/laundry/orders/${id}/cancel`, payload);
  return res.data.data;
}

export async function getLaundryOrderHistory(id: string) {
  const res = await apiClient.get(`/laundry/orders/${id}/history`);
  return res.data.data as { items: any[]; total: number };
}

export async function createTagPrintJob(id: string, payload?: Record<string, unknown>) {
  const res = await apiClient.post(`/laundry/orders/${id}/tag-jobs`, payload || {});
  return res.data.data;
}

export async function adjustOrderGarments(id: string, payload: Record<string, unknown>) {
  const res = await apiClient.post(`/laundry/orders/${id}/adjust-garments`, payload);
  return res.data.data;
}

export async function lookupGarmentByBarcode(token: string) {
  const res = await apiClient.get("/laundry/garments/lookup", { params: { token } });
  return res.data.data;
}

export async function executeGarmentOperations(payload: Record<string, unknown>) {
  const res = await apiClient.post("/laundry/operations", payload);
  return res.data.data;
}

export async function listLaundryBatches(params?: Record<string, unknown>) {
  const res = await apiClient.get("/laundry/batches", { params });
  return res.data.data;
}

export async function createLaundryBatch(payload: Record<string, unknown>) {
  const res = await apiClient.post("/laundry/batches", payload);
  return res.data.data;
}

export async function transferBatchGarments(batchId: string, payload: Record<string, unknown>) {
  const res = await apiClient.post(`/laundry/batches/${batchId}/transfer`, payload);
  return res.data.data;
}

export async function listLaundryStations() {
  const res = await apiClient.get("/laundry/stations");
  return res.data.data;
}

export async function createLaundryStation(payload: { name: string; type: string }) {
  const res = await apiClient.post("/laundry/stations", payload);
  return res.data.data;
}

export async function updateLaundryStation(stationId: string, payload: { name?: string; isActive?: boolean }) {
  const res = await apiClient.patch(`/laundry/stations/${stationId}`, payload);
  return res.data.data;
}

export async function createLaundryPackage(orderId: string, payload: Record<string, unknown>) {
  const res = await apiClient.post(`/laundry/orders/${orderId}/packages`, payload);
  return res.data.data;
}

export async function scanPackageGarment(packageId: string, payload: { garmentToken: string; expectedRevision?: number }) {
  const res = await apiClient.post(`/laundry/packages/${packageId}/scan`, payload);
  return res.data.data;
}

export async function markLaundryOrderReady(orderId: string, payload: { expectedRevision: number }) {
  const res = await apiClient.post(`/laundry/orders/${orderId}/ready`, payload);
  return res.data.data;
}

export async function counterHandover(orderId: string, payload: Record<string, unknown>) {
  const res = await apiClient.post(`/laundry/orders/${orderId}/counter-handover`, payload);
  return res.data.data;
}

export async function listPickupDeliveryVisits(params?: Record<string, unknown>) {
  const res = await apiClient.get("/pickup-delivery/visits", { params });
  return res.data.data as { items: PickupDeliveryVisit[]; total: number; page?: number; limit?: number };
}

export async function createPickupDeliveryVisit(payload: Record<string, unknown>) {
  const res = await apiClient.post("/pickup-delivery/visits", payload);
  return res.data.data;
}

export async function assignPickupDeliveryVisit(visitId: string, payload: { memberId: string; expectedRevision: number }) {
  const res = await apiClient.post(`/pickup-delivery/visits/${visitId}/assign`, payload);
  return res.data.data as { visit: PickupDeliveryVisit; attendanceWarnings: string[] };
}

export async function dispatchPickupDeliveryVisit(visitId: string, payload: Record<string, unknown>) {
  const res = await apiClient.post(`/pickup-delivery/visits/${visitId}/dispatch`, payload);
  return res.data.data;
}

export async function recordVisitAttempt(visitId: string, payload: Record<string, unknown>) {
  const res = await apiClient.post(`/pickup-delivery/visits/${visitId}/attempt`, payload);
  return res.data.data;
}

export async function reschedulePickupDeliveryVisit(visitId: string, payload: Record<string, unknown>) {
  const res = await apiClient.post(`/pickup-delivery/visits/${visitId}/reschedule`, payload);
  return res.data.data;
}

export async function collectVisitAndCreateOrder(visitId: string, payload: Record<string, unknown>) {
  const res = await apiClient.post(`/pickup-delivery/visits/${visitId}/collect-and-create-order`, payload);
  return res.data.data as { visit: PickupDeliveryVisit; order: LaundryOrder };
}

export async function listUnscheduledVisits(params?: Record<string, unknown>) {
  const res = await apiClient.get("/pickup-delivery/unscheduled", { params });
  return res.data.data as {
    items: Array<{ order: LaundryOrder; visitType: "PICKUP" | "DELIVERY"; address: string }>;
    total: number;
    page: number;
    limit: number;
  };
}

export async function prepareDeliveryBill(visitId: string, payload: Record<string, unknown>) {
  const res = await apiClient.post(`/pickup-delivery/visits/${visitId}/prepare-bill`, payload);
  return res.data.data as { visit: PickupDeliveryVisit; order: LaundryOrder; invoice: any };
}

export async function collectAndCompleteDeliveryVisit(visitId: string, payload: Record<string, unknown>) {
  const res = await apiClient.post(`/pickup-delivery/visits/${visitId}/collect-and-complete`, payload);
  return res.data.data as { visit: PickupDeliveryVisit; order: LaundryOrder; invoice: any; payment?: any };
}

export async function getVisitInvoicePdf(visitId: string): Promise<Blob> {
  const res = await apiClient.get(`/pickup-delivery/visits/${visitId}/invoice-pdf`, {
    responseType: "blob",
  });
  return res.data as Blob;
}
