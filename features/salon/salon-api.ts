import { apiClient } from "../../lib/api/api-client";

export type SalonAppointmentStatus =
  | "WAITING"
  | "CONFIRMED"
  | "CHECKED_IN"
  | "IN_SERVICE"
  | "COMPLETED"
  | "CANCELLED"
  | "NO_SHOW";

export type SalonTipMethod = "CASH" | "UPI" | "CARD";
export type SalonPaymentMethod = "CASH" | "UPI" | "CREDIT_CARD" | "DEBIT_CARD" | "BANK_TRANSFER" | "OTHER";

export interface SalonSettings {
  workspaceId: string;
  setupRequired: boolean;
  timezone: string;
  currency: string;
  slotStepMinutes: number;
  defaultBufferMinutes: number;
  openingTime: string;
  closingTime: string;
  workingDays: number[];
  chairCount: number;
  closedRanges: Array<{ startAt: string; endAt: string; reason: string }>;
  allowWalkIns: boolean;
  maxAdvanceBookingDays: number;
  minNoticeMinutes: number;
  maxActiveOnlineBookingsPerPhone: number;
  maxOnlineBookingsPerDay: number;
  reminders: {
    confirmationEnabled: boolean;
    cancelEnabled: boolean;
    reminder2hEnabled: boolean;
  };
  publicBooking: {
    published: boolean;
    shopLink: string | null;
    shopName: string;
    whatsappNumber: string;
    bookingsPaused: boolean;
    cancellationPolicyText: string;
    branding: { primaryColor: string | null; headline: string };
  };
}

export interface SalonReadiness {
  readyForCounter: boolean;
  missingForCounter: string[];
  readyToPublish: boolean;
  missingToPublish: string[];
  currencyLocked: boolean;
  activeServices: number;
  activeStaff: number;
}

export interface SalonServiceVariant {
  key: string;
  name: string;
  price: number;
  durationMinutes: number;
  isActive: boolean;
}

export interface SalonService {
  _id: string;
  name: string;
  category: string;
  description: string;
  price: number;
  durationMinutes: number;
  bufferMinutes: number | null;
  variants: SalonServiceVariant[];
  eligibleMemberProfileIds: string[];
  commissionOverride: { type: "PERCENT" | "FLAT"; value: number } | null;
  showOnBookingPage: boolean;
  isActive: boolean;
  sortOrder: number;
}

export interface SalonStaffProfile {
  _id: string;
  displayName: string;
  specialtyTags: string[];
  displayOrder: number;
  showOnBookingPage: boolean;
  acceptsWalkIns: boolean;
  status: "ACTIVE" | "INACTIVE" | "DEACTIVATED";
  defaultCommissionRule: { serviceType: "PERCENT" | "FLAT"; serviceValue: number };
  workingHours: { workingDays: number[]; openingTime: string; closingTime: string } | null;
  blocks: Array<{ startAt: string; endAt: string; reason: string }>;
}

export interface SalonAppointmentLine {
  lineRef: string;
  serviceId: string;
  name: string;
  variantKey: string | null;
  variantName: string | null;
  durationMinutes: number;
  bufferMinutes: number;
  cataloguePrice: number;
  unitPrice: number;
  discount: { type: "PERCENT" | "FIXED"; value: number } | null;
  lineStatus: "PENDING" | "IN_SERVICE" | "COMPLETED" | "REMOVED";
}

export interface SalonAppointment {
  _id: string;
  appointmentNumber: string;
  contactId: string;
  customerName: string;
  customerPhone: string;
  attendeeName: string | null;
  services: SalonAppointmentLine[];
  assignedProfileId: string | null;
  assignedMemberName: string;
  startAt: string | null;
  endAt: string | null;
  blockedUntil: string | null;
  estimatedFinishAt: string | null;
  source: "STAFF" | "WHATSAPP" | "PHONE" | "WALK_IN" | "ONLINE";
  status: SalonAppointmentStatus;
  queuePosition: number | null;
  notes: string;
  invoiceId: string | null;
  tipAmount: number;
  tipMethod: SalonTipMethod | null;
  tipPaidOutAt: string | null;
  tipReversedAt: string | null;
  revision: number;
  createdAt?: string;
}

export interface SalonSlot {
  startAt: string;
  endAt: string;
  blockedUntil: string;
  stylistProfileId: string;
  stylistName: string;
  totalPrice: number;
  totalDurationMinutes: number;
  trailingBufferMinutes: number;
}

export interface SalonCommissionEntry {
  _id: string;
  memberProfileId: string;
  memberName: string;
  memberStatus: string;
  appointmentId: string;
  invoiceId: string;
  type: "SERVICE" | "ADJUSTMENT" | "REVERSAL";
  currency: string;
  paymentDate: string;
  basisAmount: number;
  commissionAmount: number;
  status: "ACCRUED" | "PAID" | "REVERSED";
  paidAt: string | null;
  payoutMethod: string | null;
}

export const salonApi = {
  getSettings: () =>
    apiClient.get<{ success: boolean; data: { settings: SalonSettings | null; readiness: SalonReadiness } }>("/salon/settings").then((r) => r.data.data),
  saveSettings: (payload: Record<string, unknown>) =>
    apiClient.put<{ success: boolean; data: SalonSettings }>("/salon/settings", payload).then((r) => r.data.data),
  savePublicBooking: (payload: Record<string, unknown>) =>
    apiClient.put<{ success: boolean; data: SalonSettings["publicBooking"] }>("/salon/public-booking", payload).then((r) => r.data.data),
  setPublicState: (action: "publish" | "pause" | "unpublish") =>
    apiClient.post<{ success: boolean; data: SalonSettings["publicBooking"] }>(`/salon/public-booking/${action}`, {}).then((r) => r.data.data),

  listServices: () => apiClient.get<{ success: boolean; data: SalonService[] }>("/salon/services").then((r) => r.data.data),
  createService: (payload: Record<string, unknown>) =>
    apiClient.post<{ success: boolean; data: SalonService }>("/salon/services", payload).then((r) => r.data.data),
  updateService: (id: string, payload: Record<string, unknown>) =>
    apiClient.patch<{ success: boolean; data: SalonService }>(`/salon/services/${id}`, payload).then((r) => r.data.data),
  deactivateService: (id: string) =>
    apiClient.delete<{ success: boolean; data: SalonService }>(`/salon/services/${id}`).then((r) => r.data.data),

  listStaff: () => apiClient.get<{ success: boolean; data: SalonStaffProfile[] }>("/salon/staff").then((r) => r.data.data),
  createStaff: (payload: Record<string, unknown>) =>
    apiClient.post<{ success: boolean; data: SalonStaffProfile }>("/salon/staff", payload).then((r) => r.data.data),
  updateStaff: (id: string, payload: Record<string, unknown>) =>
    apiClient.patch<{ success: boolean; data: SalonStaffProfile }>(`/salon/staff/${id}`, payload).then((r) => r.data.data),
  deactivateStaff: (id: string, payload: { confirmOverlap?: boolean; reason?: string; status?: "INACTIVE" | "DEACTIVATED" }) =>
    apiClient.post<{ success: boolean; data: SalonStaffProfile }>(`/salon/staff/${id}/deactivate`, payload).then((r) => r.data.data),
  reactivateStaff: (id: string) =>
    apiClient.post<{ success: boolean; data: SalonStaffProfile }>(`/salon/staff/${id}/reactivate`, {}).then((r) => r.data.data),

  getAvailability: (date: string, services: string, stylistId?: string) =>
    apiClient.get<{ success: boolean; data: SalonSlot[] }>("/salon/availability", { params: { date, services, stylistId: stylistId || undefined } }).then((r) => r.data.data),

  listAppointments: (params: { date?: string; status?: string; contactId?: string; page?: number; limit?: number }) =>
    apiClient.get<{ success: boolean; data: { items: SalonAppointment[]; total: number; estimatedWaitMinutes: number } }>("/salon/appointments", { params }).then((r) => r.data.data),
  createAppointment: (payload: Record<string, unknown>, idempotencyKey?: string) =>
    apiClient.post<{ success: boolean; data: SalonAppointment }>("/salon/appointments", payload, {
      headers: idempotencyKey ? { "Idempotency-Key": idempotencyKey } : undefined,
    }).then((r) => r.data.data),
  patchAppointment: (id: string, payload: Record<string, unknown>) =>
    apiClient.patch<{ success: boolean; data: SalonAppointment }>(`/salon/appointments/${id}`, payload).then((r) => r.data.data),
  transitionStatus: (id: string, payload: Record<string, unknown>) =>
    apiClient.post<{ success: boolean; data: SalonAppointment }>(`/salon/appointments/${id}/status`, payload).then((r) => r.data.data),
  reorderQueue: (orderedIds: string[]) =>
    apiClient.post<{ success: boolean; data: SalonAppointment[] }>("/salon/appointments/reorder-queue", { orderedIds }).then((r) => r.data.data),

  checkout: (id: string, payload: Record<string, unknown>) =>
    apiClient.post<{ success: boolean; data: any }>(`/salon/appointments/${id}/checkout`, payload).then((r) => r.data.data),
  recordTip: (id: string, payload: { tipAmount: number; tipMethod: SalonTipMethod }) =>
    apiClient.post<{ success: boolean; data: SalonAppointment }>(`/salon/appointments/${id}/tip`, payload).then((r) => r.data.data),
  reverseTip: (id: string, reason: string) =>
    apiClient.post<{ success: boolean; data: SalonAppointment }>(`/salon/appointments/${id}/tip/reverse`, { reason }).then((r) => r.data.data),

  listCommissions: (params?: { memberProfileId?: string; status?: string }) =>
    apiClient.get<{ success: boolean; data: SalonCommissionEntry[] }>("/salon/commissions", { params }).then((r) => r.data.data),
  markCommissionsPaid: (payload: { entryIds: string[]; payoutMethod: string; payoutRef?: string; payoutNotes?: string }) =>
    apiClient.post<{ success: boolean; data: { paidCount: number; netTotal: number } }>("/salon/commissions/mark-paid", payload).then((r) => r.data.data),
  listTips: (unpaidOnly = false) =>
    apiClient.get<{ success: boolean; data: SalonAppointment[] }>("/salon/tips", { params: { unpaidOnly } }).then((r) => r.data.data),
  markTipsPaid: (payload: { appointmentIds: string[]; payoutMethod: string; payoutRef?: string }) =>
    apiClient.post<{ success: boolean; data: { paidCount: number } }>("/salon/tips/mark-paid", payload).then((r) => r.data.data),

  getSummaryReport: (from?: string, to?: string) =>
    apiClient.get<{ success: boolean; data: any }>("/salon/reports/summary", { params: { from, to } }).then((r) => r.data.data),
  getStylistsReport: () =>
    apiClient.get<{ success: boolean; data: any[] }>("/salon/reports/stylists-and-commissions").then((r) => r.data.data),
  getTopItemsReport: () =>
    apiClient.get<{ success: boolean; data: any[] }>("/salon/reports/top-items").then((r) => r.data.data),
};

export const salonPublicApi = {
  getPage: (shopLink: string) =>
    apiClient.get<{ success: boolean; data: any }>(`/salon-public/${encodeURIComponent(shopLink)}`).then((r) => r.data.data),
  getAvailability: (shopLink: string, date: string, services: string, stylistId?: string) =>
    apiClient.get<{ success: boolean; data: SalonSlot[] }>(`/salon-public/${encodeURIComponent(shopLink)}/availability`, {
      params: { date, services, stylistId: stylistId || undefined },
    }).then((r) => r.data.data),
  book: (shopLink: string, payload: Record<string, unknown>) =>
    apiClient.post<{ success: boolean; data: any }>(`/salon-public/${encodeURIComponent(shopLink)}/book`, payload).then((r) => r.data.data),
};
