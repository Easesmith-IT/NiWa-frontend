"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { queryKeys } from "../../lib/api/query-keys";
import { useWorkspace } from "../../lib/workspace/workspace-context";
import * as api from "./laundry-api";

export function useLaundryDashboard(enabled = true) {
  const { activeWorkspaceId: workspaceId } = useWorkspace();
  return useQuery({
    queryKey: queryKeys.laundry.dashboard(workspaceId),
    queryFn: api.getLaundryDashboard,
    enabled: Boolean(workspaceId && enabled),
  });
}

export function useLaundrySettings(intake = false) {
  const { activeWorkspaceId: workspaceId } = useWorkspace();
  return useQuery({
    queryKey: [...queryKeys.laundry.settings(workspaceId), { intake }],
    queryFn: intake ? api.getLaundryIntakeSettings : api.getLaundrySettings,
    enabled: Boolean(workspaceId),
  });
}

export function useLaundryOrders(params?: Record<string, unknown>, enabled = true) {
  const { activeWorkspaceId: workspaceId } = useWorkspace();
  return useQuery({
    queryKey: queryKeys.laundry.orders(workspaceId, params),
    queryFn: () => api.listLaundryOrders(params),
    enabled: Boolean(workspaceId && enabled),
    placeholderData: keepPreviousData,
  });
}

export function useLaundryOrder(id: string | null) {
  const { activeWorkspaceId: workspaceId } = useWorkspace();
  return useQuery({
    queryKey: queryKeys.laundry.order(workspaceId, id || ""),
    queryFn: () => api.getLaundryOrder(id!),
    enabled: Boolean(workspaceId && id),
  });
}

export function useLaundryBatches(params?: Record<string, unknown>) {
  const { activeWorkspaceId: workspaceId } = useWorkspace();
  return useQuery({
    queryKey: queryKeys.laundry.batches(workspaceId, params),
    queryFn: () => api.listLaundryBatches(params),
    enabled: Boolean(workspaceId),
  });
}

export function useLaundryStations() {
  const { activeWorkspaceId: workspaceId } = useWorkspace();
  return useQuery({
    queryKey: queryKeys.laundry.stations(workspaceId),
    queryFn: api.listLaundryStations,
    enabled: Boolean(workspaceId),
  });
}

export function usePickupDeliveryVisits(params?: Record<string, unknown>) {
  const { activeWorkspaceId: workspaceId } = useWorkspace();
  return useQuery({
    queryKey: queryKeys.pickupDelivery.visits(workspaceId, params),
    queryFn: () => api.listPickupDeliveryVisits(params),
    enabled: Boolean(workspaceId),
  });
}

export function useUnscheduledVisits(params?: Record<string, unknown>, enabled = true) {
  const { activeWorkspaceId: workspaceId } = useWorkspace();
  return useQuery({
    queryKey: queryKeys.pickupDelivery.unscheduled(workspaceId, params),
    queryFn: () => api.listUnscheduledVisits(params),
    enabled: Boolean(workspaceId && enabled),
    placeholderData: keepPreviousData,
  });
}
