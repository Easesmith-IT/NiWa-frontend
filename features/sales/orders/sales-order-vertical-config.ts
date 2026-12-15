import type { BusinessTypeId } from "../../onboarding/onboarding.types";
import type { SalesOrderVerticalCounts } from "../../../lib/api/sales-api";

export type SalesOrderVerticalKind = "laundry" | "default";

export interface SalesOrderFilterTab {
  id: string;
  label: string;
  countKey?: keyof SalesOrderVerticalCounts;
  query: {
    status?: string;
    laundryStage?: string;
    visitFilter?: string;
  };
}

export interface SalesOrderVerticalConfig {
  kind: SalesOrderVerticalKind;
  title: string;
  subtitle: string;
  searchPlaceholder: string;
  createButtonLabel: string;
  emptyTitle: string;
  emptySubtitle: string;
  showDateRangeFilter: boolean;
  filterTabs: SalesOrderFilterTab[];
}

const DEFAULT_CONFIG: SalesOrderVerticalConfig = {
  kind: "default",
  title: "Sales Orders",
  subtitle: "Manage commercial orders, track lifecycle transitions, and fulfill inventory.",
  searchPlaceholder: "Search by order ID or customer name...",
  createButtonLabel: "Create Order",
  emptyTitle: "No sales orders found",
  emptySubtitle: "Get started by creating your first sales order.",
  showDateRangeFilter: true,
  filterTabs: [
    { id: "ALL", label: "All", query: {} },
    { id: "CONFIRMED", label: "Pending fulfilment", query: { status: "CONFIRMED" } },
    { id: "FULFILLED", label: "Fulfilled", query: { status: "FULFILLED" } },
    { id: "DRAFT", label: "Draft", query: { status: "DRAFT" } },
    { id: "CANCELLED", label: "Cancelled", query: { status: "CANCELLED" } },
  ],
};

const LAUNDRY_CONFIG: SalesOrderVerticalConfig = {
  kind: "laundry",
  title: "Sales & Laundry Orders",
  subtitle: "Track laundry jobs, pickup/delivery riders, ready dates, and customer balances in one place.",
  searchPlaceholder: "Search by LAU #, ORD #, customer name or phone...",
  createButtonLabel: "New Laundry Order",
  emptyTitle: "No laundry orders found",
  emptySubtitle: "Create a laundry order to track clothes, due dates, and payments.",
  showDateRangeFilter: true,
  filterTabs: [
    { id: "ALL", label: "All Orders", countKey: "all", query: {} },
    { id: "NEW", label: "New / Pickup", countKey: "newPickup", query: { laundryStage: "NEW" } },
    { id: "IN_PROCESS", label: "In-Process", countKey: "inProcess", query: { laundryStage: "IN_PROCESS" } },
    { id: "READY", label: "Ready", countKey: "ready", query: { laundryStage: "READY" } },
    { id: "DELIVERED", label: "Delivered", countKey: "delivered", query: { laundryStage: "DELIVERED" } },
    { id: "CANCELLED", label: "Cancelled", countKey: "cancelled", query: { laundryStage: "CANCELLED" } },
    { id: "PICKUP_ASSIGNED", label: "Pickup Assigned", countKey: "pickupAssigned", query: { visitFilter: "PICKUP_ASSIGNED" } },
    { id: "DROP_ASSIGNED", label: "Drop Assigned", countKey: "dropAssigned", query: { visitFilter: "DROP_ASSIGNED" } },
  ],
};

const VERTICAL_REGISTRY: Partial<Record<BusinessTypeId, SalesOrderVerticalConfig>> = {
  laundry: LAUNDRY_CONFIG,
};

export function resolveSalesOrderVerticalConfig(
  businessTypeId: BusinessTypeId | null | undefined,
  isLaundryModuleEnabled: boolean,
): SalesOrderVerticalConfig {
  if (businessTypeId === "laundry") {
    return isLaundryModuleEnabled ? (VERTICAL_REGISTRY.laundry ?? DEFAULT_CONFIG) : DEFAULT_CONFIG;
  }
  return (businessTypeId && VERTICAL_REGISTRY[businessTypeId]) || DEFAULT_CONFIG;
}
