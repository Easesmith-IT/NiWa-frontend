import { apiClient } from "../../lib/api/api-client";
import type {
  ApplyOnboardingPayload,
  ApplyOnboardingResponse,
  OnboardingCatalog,
  UserWorkspaceSummary,
  WorkspaceModuleView,
  WorkspaceOnboardingResponse,
} from "./onboarding.types";

interface ApiEnvelope<T> {
  success: boolean;
  data: T;
}

export async function getOnboardingCatalog(): Promise<OnboardingCatalog> {
  const res = await apiClient.get<ApiEnvelope<OnboardingCatalog>>("/modules/catalog");
  return res.data.data;
}

export async function getWorkspaceOnboarding(): Promise<WorkspaceOnboardingResponse> {
  const res = await apiClient.get<ApiEnvelope<WorkspaceOnboardingResponse>>("/modules/onboarding");
  return res.data.data;
}

export async function applyWorkspaceOnboarding(
  payload: ApplyOnboardingPayload,
): Promise<ApplyOnboardingResponse> {
  const res = await apiClient.put<ApiEnvelope<ApplyOnboardingResponse>>("/modules/onboarding", payload);
  return res.data.data;
}

export async function updateWorkspaceModuleStatus(
  moduleKey: string,
  status: "ENABLED" | "DISABLED",
): Promise<WorkspaceModuleView> {
  const res = await apiClient.patch<ApiEnvelope<WorkspaceModuleView>>(`/modules/${moduleKey}`, {
    status,
  });
  return res.data.data;
}

export async function getUserWorkspaces(): Promise<UserWorkspaceSummary[]> {
  const res = await apiClient.get<ApiEnvelope<UserWorkspaceSummary[]> | UserWorkspaceSummary[]>(
    "/auth/workspaces",
  );
  if (Array.isArray(res.data)) {
    return res.data;
  }
  if (Array.isArray((res.data as ApiEnvelope<UserWorkspaceSummary[]> | undefined)?.data)) {
    return (res.data as ApiEnvelope<UserWorkspaceSummary[]>).data;
  }
  return [];
}
