"use client";

import React from "react";
import { Building2 } from "lucide-react";
import { useWorkspace } from "../../lib/workspace/workspace-context";
import { useWorkspaceExperience } from "../../lib/workspace/use-workspace-experience";

interface WorkspaceSwitcherProps {
  compact?: boolean;
}

export const WorkspaceSwitcher: React.FC<WorkspaceSwitcherProps> = ({ compact = false }) => {
  const { activeWorkspaceId, activeMembership, setActiveWorkspace, user } = useWorkspace();
  const { workspaces, activeBusinessName, copy } = useWorkspaceExperience();

  if (!activeWorkspaceId) {
    return null;
  }

  const handleSwitch = (nextWorkspaceId: string) => {
    if (!nextWorkspaceId || nextWorkspaceId === activeWorkspaceId) return;
    const target = workspaces.find((w) => w.workspaceId === nextWorkspaceId);
    setActiveWorkspace(
      nextWorkspaceId,
      target
        ? {
            workspaceId: target.workspaceId,
            role: target.role,
            status: target.status,
            accessMode: target.accessMode,
            permissions: target.permissions,
            dataScope: target.dataScope,
            manageAttendance: target.manageAttendance,
          }
        : activeMembership,
      user,
    );
  };

  return (
    <div className="rounded-md border border-[#E4E4E7] bg-[#FAFAFA] px-2.5 py-2 dark:border-[#24272A] dark:bg-[#17191B]">
      <div className="flex items-center justify-between gap-1">
        <span className="inline-flex items-center gap-1 text-[10px] font-semibold tracking-wider uppercase text-muted-foreground">
          <Building2 className="h-3 w-3" />
          {copy.nav.activeBusiness}
        </span>
        {activeMembership?.role ? (
          <span className="shrink-0 rounded border border-[#E4E4E7] bg-white px-1.5 py-0.5 text-[10px] font-medium capitalize text-[#52525B] dark:border-[#303438] dark:bg-[#121416] dark:text-[#A1A1AA]">
            {activeMembership.role.toLowerCase()}
          </span>
        ) : null}
      </div>

      {workspaces.length > 1 ? (
        <select
          aria-label={copy.nav.switchBusiness}
          className="mt-1.5 w-full rounded border border-[#D4D4D8] bg-white px-2 py-1 text-xs font-medium text-foreground focus:outline-none focus:ring-2 focus:ring-[#176B4D] dark:border-[#303438] dark:bg-[#121416]"
          onChange={(e) => handleSwitch(e.target.value)}
          value={activeWorkspaceId}
        >
          {workspaces.map((ws) => (
            <option key={ws.workspaceId} value={ws.workspaceId}>
              {ws.businessName?.trim() || `Workspace #${ws.workspaceId.slice(-6)}`}
            </option>
          ))}
        </select>
      ) : (
        <p
          className={compact ? "mt-1 truncate text-xs font-medium text-foreground" : "mt-1 truncate text-sm font-semibold text-foreground"}
          title={activeBusinessName}
        >
          {activeBusinessName}
        </p>
      )}
    </div>
  );
};
