"use client";

import { useQuery } from "@tanstack/react-query";
import { apiClient } from "../api/api-client";
import { useWorkspace } from "./workspace-context";
import type { WorkspaceModuleView } from "../../features/onboarding/onboarding.types";

export type WorkspaceModuleItem = WorkspaceModuleView;

export function normalizeWorkspaceModulesResponse(
  data: { data: WorkspaceModuleItem[] } | WorkspaceModuleItem[] | undefined,
): WorkspaceModuleItem[] {
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.data)) return data.data;
  return [];
}

export function isModuleEnabledInState(
  moduleKey: string,
  modules: WorkspaceModuleItem[],
  isConfirmed: boolean,
): boolean {
  const key = moduleKey.toLowerCase();
  if (!isConfirmed) {
    return false;
  }
  return modules.some((m) => m.key.toLowerCase() === key && m.status === "ENABLED");
}

export function useWorkspaceModules() {
  const { activeWorkspaceId } = useWorkspace();

  const { data, isLoading, isError, error, refetch } = useQuery<
    { data: WorkspaceModuleItem[] } | WorkspaceModuleItem[]
  >({
    queryKey: ["workspace-modules", activeWorkspaceId],
    queryFn: async () => {
      const res = await apiClient.get<{ data: WorkspaceModuleItem[] } | WorkspaceModuleItem[]>(
        "/api/modules",
      );
      return res.data;
    },
    enabled: !!activeWorkspaceId,
    staleTime: 60_000,
  });

  const modules = normalizeWorkspaceModulesResponse(data);
  const isConfirmed = !!activeWorkspaceId && !isLoading && !isError && data !== undefined;

  const enabledModuleKeys = isConfirmed
    ? modules.filter((m) => m.status === "ENABLED").map((m) => m.key.toLowerCase())
    : [];

  const isModuleEnabled = (moduleKey: string): boolean =>
    isModuleEnabledInState(moduleKey, modules, isConfirmed);

  return {
    modules,
    enabledModuleKeys,
    isModuleEnabled,
    isConfirmed,
    isLoading,
    isError,
    error,
    refetch,
  };
}
