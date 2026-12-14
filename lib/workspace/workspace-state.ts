const ACTIVE_WORKSPACE_ID_KEY = "activeWorkspaceId";

const INVALID_WORKSPACE_IDS = new Set([
  "ws-default",
  "ws_default",
  "default",
  "undefined",
  "null",
]);

export const isValidWorkspaceId = (id: unknown): id is string => {
  if (typeof id !== "string") return false;
  const trimmed = id.trim();
  if (!trimmed) return false;
  if (INVALID_WORKSPACE_IDS.has(trimmed.toLowerCase())) return false;
  if (
    typeof process !== "undefined" &&
    process.env.NEXT_PUBLIC_WORKSPACE_ID &&
    trimmed !== process.env.NEXT_PUBLIC_WORKSPACE_ID
  ) {
    return false;
  }
  return true;
};

export const getActiveWorkspaceId = (): string | null => {
  if (typeof window === "undefined") {
    return null;
  }

  const stored = window.localStorage.getItem(ACTIVE_WORKSPACE_ID_KEY);
  if (!stored || !isValidWorkspaceId(stored)) {
    if (stored) {
      window.localStorage.removeItem(ACTIVE_WORKSPACE_ID_KEY);
    }
    return null;
  }

  return stored.trim();
};

export const setActiveWorkspaceId = (id: string | null): void => {
  if (typeof window === "undefined") {
    return;
  }

  const previousId = getActiveWorkspaceId();
  const nextId = id && isValidWorkspaceId(id) ? id.trim() : null;

  if (nextId) {
    window.localStorage.setItem(ACTIVE_WORKSPACE_ID_KEY, nextId);
  } else {
    window.localStorage.removeItem(ACTIVE_WORKSPACE_ID_KEY);
  }

  if (previousId !== nextId) {
    window.dispatchEvent(
      new CustomEvent("niwa:workspace-changed", {
        detail: { workspaceId: nextId },
      }),
    );
  }
};

export const clearActiveWorkspaceId = (): void => {
  if (typeof window === "undefined") {
    return;
  }

  window.localStorage.removeItem(ACTIVE_WORKSPACE_ID_KEY);
  window.dispatchEvent(
    new CustomEvent("niwa:workspace-changed", {
      detail: { workspaceId: null },
    }),
  );
};

export interface WorkspaceCandidate {
  workspaceId: string;
  role: string;
  status: string;
  accessMode?: "FULL" | "RESTRICTED";
  permissions?: Record<string, "NONE" | "READ" | "WRITE">;
  dataScope?: {
    customers?: "ALL" | "ASSIGNED_ONLY" | "NONE";
    pickupDelivery?: "ALL" | "ASSIGNED_ONLY";
    orders?: "ALL" | "ASSIGNED_ONLY" | "STAGE_ONLY" | "NONE";
  };
  manageAttendance?: boolean;
}

/**
 * Resolves which workspace should remain active after auth profile hydration:
 * keeps the locally selected workspace if the authenticated user belongs to it,
 * otherwise falls back to the server-assigned default workspace.
 */
export const resolveWorkspaceSelection = (params: {
  storedWorkspaceId: string | null;
  serverWorkspaceId: string | null | undefined;
  serverMembership: WorkspaceCandidate | null | undefined;
  userWorkspaces?: WorkspaceCandidate[];
}): {
  workspaceId: string | null;
  membership: WorkspaceCandidate | null;
  shouldPersistServerWorkspace: boolean;
} => {
  const { storedWorkspaceId, serverWorkspaceId, serverMembership, userWorkspaces } = params;

  if (storedWorkspaceId && isValidWorkspaceId(storedWorkspaceId) && Array.isArray(userWorkspaces)) {
    const matched = userWorkspaces.find((ws) => ws.workspaceId === storedWorkspaceId);
    if (matched) {
      return {
        workspaceId: matched.workspaceId,
        membership:
          matched.workspaceId === serverWorkspaceId && serverMembership ? serverMembership : matched,
        shouldPersistServerWorkspace: false,
      };
    }
  }

  const validServerId =
    serverWorkspaceId && isValidWorkspaceId(serverWorkspaceId) ? serverWorkspaceId.trim() : null;

  return {
    workspaceId: validServerId,
    membership: serverMembership ?? null,
    shouldPersistServerWorkspace: Boolean(validServerId && storedWorkspaceId !== validServerId),
  };
};
