"use client";

import { useQuery } from "@tanstack/react-query";
import { usePathname, useRouter } from "next/navigation";
import { ReactNode, useEffect, useState } from "react";

import { getProfile } from "../features/auth";
import { useUserWorkspacesQuery } from "../features/onboarding/onboarding.queries";
import { ensureAccessToken, getAccessToken } from "../lib/auth";
import { queryKeys } from "../lib/api/query-keys";
import {
  getActiveWorkspaceId,
  isValidWorkspaceId,
  resolveWorkspaceSelection,
  setActiveWorkspaceId,
} from "../lib/workspace/workspace-state";
import { useWorkspace } from "../lib/workspace/workspace-context";

export const AuthGuard = ({ children }: { children: ReactNode }) => {
  const router = useRouter();
  const pathname = usePathname();
  const [sessionState, setSessionState] = useState<"checking" | "authenticated" | "unauthenticated">(
    () => (getAccessToken() ? "authenticated" : "checking"),
  );
  const hasToken = sessionState === "authenticated" && Boolean(getAccessToken());
  const { setWorkspaceContext } = useWorkspace();

  useEffect(() => {
    let active = true;
    if (getAccessToken()) {
      setSessionState("authenticated");
      return;
    }
    ensureAccessToken().then((token) => {
      if (!active) return;
      setSessionState(token ? "authenticated" : "unauthenticated");
    });
    return () => {
      active = false;
    };
  }, []);

  const profileQuery = useQuery({
    queryKey: queryKeys.profile,
    queryFn: getProfile,
    enabled: hasToken,
    retry: false,
  });
  const workspacesQuery = useUserWorkspacesQuery(Boolean(hasToken && profileQuery.isSuccess && profileQuery.data?.user?.id));

  useEffect(() => {
    if (sessionState === "checking") {
      return;
    }

    if (sessionState === "unauthenticated" || !hasToken) {
      router.replace(`/login?next=${encodeURIComponent(pathname)}`);
      return;
    }

    if (profileQuery.isError) {
      router.replace("/login");
      return;
    }

    if (profileQuery.isSuccess && profileQuery.data) {
      const serverWorkspaceId =
        profileQuery.data.activeWorkspaceId || profileQuery.data.activeMembership?.workspaceId;
      const storedWorkspaceId = getActiveWorkspaceId();

      if (storedWorkspaceId && isValidWorkspaceId(storedWorkspaceId) && workspacesQuery.isPending) {
        return;
      }

      const selection = resolveWorkspaceSelection({
        storedWorkspaceId,
        serverWorkspaceId,
        serverMembership: profileQuery.data.activeMembership,
        userWorkspaces: workspacesQuery.data,
      });

      if (selection.shouldPersistServerWorkspace && selection.workspaceId) {
        setActiveWorkspaceId(selection.workspaceId);
      }

      setWorkspaceContext({
        activeWorkspaceId: selection.workspaceId,
        activeMembership: selection.membership,
        user: profileQuery.data.user ?? null,
      });
    }
  }, [
    sessionState,
    hasToken,
    pathname,
    profileQuery.isError,
    profileQuery.isSuccess,
    profileQuery.data,
    workspacesQuery.isPending,
    workspacesQuery.data,
    router,
    setWorkspaceContext,
  ]);

  if (!hasToken || profileQuery.isLoading) {
    return (
      <div className="flex min-h-[320px] items-center justify-center rounded-[2rem] border border-white/50 bg-white/70 p-6 text-sm text-muted-foreground">
        Checking session...
      </div>
    );
  }

  if (profileQuery.isError) {
    return null;
  }

  return <>{children}</>;
};
