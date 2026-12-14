import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useWorkspace } from "../../lib/workspace/workspace-context";
import {
  applyWorkspaceOnboarding,
  createWorkspace,
  getOnboardingCatalog,
  getUserWorkspaces,
  getWorkspaceOnboarding,
  updateWorkspaceModuleStatus,
} from "./onboarding.api";
import type { ApplyOnboardingPayload } from "./onboarding.types";

export const onboardingKeys = {
  catalog: (workspaceId: string | null) => ["onboarding-catalog", workspaceId] as const,
  onboarding: (workspaceId: string | null) => ["workspace-onboarding", workspaceId] as const,
  modules: (workspaceId: string | null) => ["workspace-modules", workspaceId] as const,
  workspaces: ["auth-workspaces"] as const,
};

export function useOnboardingCatalogQuery() {
  const { activeWorkspaceId } = useWorkspace();
  return useQuery({
    queryKey: onboardingKeys.catalog(activeWorkspaceId),
    queryFn: getOnboardingCatalog,
    enabled: !!activeWorkspaceId,
    staleTime: 60_000,
  });
}

export function useWorkspaceOnboardingQuery() {
  const { activeWorkspaceId } = useWorkspace();
  return useQuery({
    queryKey: onboardingKeys.onboarding(activeWorkspaceId),
    queryFn: getWorkspaceOnboarding,
    enabled: !!activeWorkspaceId,
    staleTime: 60_000,
  });
}

export function useUserWorkspacesQuery(enabled = true) {
  return useQuery({
    queryKey: onboardingKeys.workspaces,
    queryFn: getUserWorkspaces,
    enabled,
    staleTime: 60_000,
  });
}

export function useApplyOnboardingMutation() {
  const queryClient = useQueryClient();
  const { activeWorkspaceId } = useWorkspace();

  return useMutation({
    mutationFn: (payload: ApplyOnboardingPayload) => applyWorkspaceOnboarding(payload),
    onSuccess: async () => {
      // Refresh effective state after saving because the apply response is partial.
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: onboardingKeys.onboarding(activeWorkspaceId) }),
        queryClient.invalidateQueries({ queryKey: onboardingKeys.modules(activeWorkspaceId) }),
        queryClient.invalidateQueries({ queryKey: onboardingKeys.workspaces }),
      ]);
    },
  });
}

export function useCreateWorkspaceMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (businessName?: string) => createWorkspace(businessName),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: onboardingKeys.workspaces });
    },
  });
}

export function useUpdateModuleStatusMutation() {
  const queryClient = useQueryClient();
  const { activeWorkspaceId } = useWorkspace();

  return useMutation({
    mutationFn: ({ moduleKey, status }: { moduleKey: string; status: "ENABLED" | "DISABLED" }) =>
      updateWorkspaceModuleStatus(moduleKey, status),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: onboardingKeys.modules(activeWorkspaceId) }),
        queryClient.invalidateQueries({ queryKey: onboardingKeys.onboarding(activeWorkspaceId) }),
      ]);
    },
  });
}
