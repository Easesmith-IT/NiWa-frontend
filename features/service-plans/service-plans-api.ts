import { apiClient } from "../../lib/api/api-client";

export type ServicePlanBillingCycle = "MONTHLY" | "QUARTERLY" | "YEARLY" | "CUSTOM_DAYS";
export type ServicePlanExpiryPolicy = "FIXED_PERIOD" | "EXTEND_UNTIL_EXHAUSTED";
export type ServicePlanExhaustionMode = "BY_QUANTITY" | "BY_VALUE" | "BY_ALL_INCLUDED";
export type ServicePlanOnExhaustedAction = "ASK_RENEWAL" | "STOP_BILLING";
export type ServicePlanEntitlementUnit = "PCS" | "KG" | "COUNT" | "AMOUNT" | "UNLIMITED";
export type ServicePlanOverageMode = "CHARGE_STANDARD_RATE" | "CHARGE_CUSTOM_RATE" | "DISALLOW";

export interface ServicePlanEntitlement {
  entitlementKey: string;
  label: string;
  unit: ServicePlanEntitlementUnit;
  includedQuantity: number | null;
  overageMode?: ServicePlanOverageMode;
  overageRate?: number | null;
  isPerk?: boolean;
  scope?: Record<string, unknown> | null;
}

export interface ServicePlanTemplate {
  _id?: string;
  code: string;
  name: string;
  description?: string | null;
  price: number;
  currency?: string;
  taxRatePercent?: number;
  hsnSacCode?: string;
  billingCycle: ServicePlanBillingCycle;
  durationDays: number;
  expiryPolicy: ServicePlanExpiryPolicy;
  exhaustionMode: ServicePlanExhaustionMode;
  maxExtensionDays?: number | null;
  onExhaustedAction: ServicePlanOnExhaustedAction;
  businessTypeHint?: string | null;
  entitlements: ServicePlanEntitlement[];
  isActive?: boolean;
}

export interface CustomerServicePlanBalance {
  entitlementKey: string;
  label: string;
  unit: ServicePlanEntitlementUnit;
  allocated: number | null;
  used: number;
  remaining: number | null;
  isPerk?: boolean;
}

export interface CustomerServicePlan {
  _id: string;
  subscriptionNumber: string;
  customer: {
    customerType: "PERSON" | "COMPANY";
    customerId: string;
    displayName: string;
    email?: string | null;
    phone?: string | null;
  };
  planId: string;
  planCode: string;
  planName: string;
  price: number;
  currency: string;
  durationDays: number;
  expiryPolicy: ServicePlanExpiryPolicy;
  exhaustionMode: ServicePlanExhaustionMode;
  maxExtensionDays?: number | null;
  onExhaustedAction: ServicePlanOnExhaustedAction;
  hasCustomOverrides?: boolean;
  status: string;
  effectiveStatus?: string;
  canRedeem?: boolean;
  paymentAttentionRequired?: boolean;
  periodStart?: string | null;
  periodEnd?: string | null;
  extendedAt?: string | null;
  exhaustedAt?: string | null;
  invoiceId?: string | null;
  salesOrderId?: string | null;
  balances: CustomerServicePlanBalance[];
  createdAt?: string;
}

export const servicePlansApi = {
  getStarterTemplates: async (): Promise<ServicePlanTemplate[]> => {
    const res = await apiClient.get("/service-plans/starter-templates");
    return res.data?.data ?? [];
  },
  listTemplates: async (includeInactive = false): Promise<ServicePlanTemplate[]> => {
    const res = await apiClient.get("/service-plans/templates", {
      params: includeInactive ? { includeInactive: "true" } : undefined,
    });
    return res.data?.data ?? [];
  },
  createTemplate: async (payload: ServicePlanTemplate): Promise<ServicePlanTemplate> => {
    const res = await apiClient.post("/service-plans/templates", payload);
    return res.data?.data;
  },
  updateTemplate: async (id: string, payload: Partial<ServicePlanTemplate>): Promise<ServicePlanTemplate> => {
    const res = await apiClient.patch(`/service-plans/templates/${id}`, payload);
    return res.data?.data;
  },
  listSubscriptions: async (params?: { status?: string; needsRenewal?: boolean; customerId?: string }) => {
    const res = await apiClient.get("/service-plans/subscriptions", { params });
    return {
      data: (res.data?.data ?? []) as CustomerServicePlan[],
      pagination: res.data?.pagination,
    };
  },
  getActiveForCustomer: async (customerId: string): Promise<CustomerServicePlan | null> => {
    const res = await apiClient.get(`/service-plans/subscriptions/customer/${customerId}/active`);
    return res.data?.data ?? null;
  },
  enrollSubscription: async (payload: {
    customerType: "PERSON" | "COMPANY";
    customerId: string;
    planId: string;
    activateImmediately?: boolean;
    notes?: string;
    overrides?: {
      price?: number;
      durationDays?: number;
      expiryPolicy?: ServicePlanExpiryPolicy;
      maxExtensionDays?: number | null;
      onExhaustedAction?: ServicePlanOnExhaustedAction;
      entitlements?: ServicePlanEntitlement[];
    };
  }) => {
    const res = await apiClient.post("/service-plans/subscriptions", payload);
    return res.data?.data;
  },
  activateSubscription: async (id: string) => {
    const res = await apiClient.post(`/service-plans/subscriptions/${id}/activate`);
    return res.data?.data;
  },
  pauseSubscription: async (id: string) => {
    const res = await apiClient.post(`/service-plans/subscriptions/${id}/pause`);
    return res.data?.data;
  },
  resumeSubscription: async (id: string) => {
    const res = await apiClient.post(`/service-plans/subscriptions/${id}/resume`);
    return res.data?.data;
  },
  stopSubscription: async (id: string, reason: string, action: "STOP" | "CANCEL" = "STOP") => {
    const res = await apiClient.post(`/service-plans/subscriptions/${id}/stop`, { reason, action });
    return res.data?.data;
  },
  renewSubscription: async (id: string, payload?: { activateImmediately?: boolean; planId?: string }) => {
    const res = await apiClient.post(`/service-plans/subscriptions/${id}/renew`, payload ?? {});
    return res.data?.data;
  },
  deductUsage: async (id: string, payload: { entitlementKey: string; quantity: number; note?: string }) => {
    const res = await apiClient.post(`/service-plans/subscriptions/${id}/deduct`, payload);
    return res.data?.data;
  },
  adjustSubscription: async (
    id: string,
    payload: { entitlementKey?: string; quantityDelta?: number; extendDays?: number; reason: string }
  ) => {
    const res = await apiClient.post(`/service-plans/subscriptions/${id}/adjust`, payload);
    return res.data?.data;
  },
};
