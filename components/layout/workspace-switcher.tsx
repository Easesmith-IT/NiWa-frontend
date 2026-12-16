"use client";

import React, { useState } from "react";
import { Building2, Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCreateWorkspaceMutation } from "../../features/onboarding/onboarding.queries";
import { useWorkspace } from "../../lib/workspace/workspace-context";
import { useWorkspaceExperience } from "../../lib/workspace/use-workspace-experience";

interface WorkspaceSwitcherProps {
  compact?: boolean;
  darkShell?: boolean;
}

export const WorkspaceSwitcher: React.FC<WorkspaceSwitcherProps> = ({ compact = false, darkShell = false }) => {
  const router = useRouter();
  const { activeWorkspaceId, activeMembership, setActiveWorkspace, user } = useWorkspace();
  const { workspaces, activeBusinessName, copy } = useWorkspaceExperience();
  const createWorkspaceMutation = useCreateWorkspaceMutation();
  const [creating, setCreating] = useState(false);
  const [newBusinessName, setNewBusinessName] = useState("");
  const [createError, setCreateError] = useState<string | null>(null);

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

  const handleCreateWorkspace = async (event: React.FormEvent) => {
    event.preventDefault();
    setCreateError(null);
    try {
      const created = await createWorkspaceMutation.mutateAsync(newBusinessName.trim() || undefined);
      setCreating(false);
      setNewBusinessName("");
      setActiveWorkspace(created.activeWorkspaceId, {
        workspaceId: created.activeMembership.workspaceId,
        role: created.activeMembership.role,
        status: created.activeMembership.status,
        jobTitle: created.activeMembership.jobTitle,
        presetId: created.activeMembership.presetId,
        accessMode: created.activeMembership.accessMode,
        permissions: created.activeMembership.permissions,
        dataScope: {
          customers: created.activeMembership.dataScope?.customers,
          pickupDelivery: created.activeMembership.dataScope?.pickupDelivery,
          orders: created.activeMembership.dataScope?.orders,
        },
        manageAttendance: created.activeMembership.manageAttendance,
      }, user);
      router.push("/onboarding");
    } catch {
      setCreateError("Could not create workspace. Try again.");
    }
  };

  return (
    <div
      className={
        darkShell
          ? "rounded-xl border border-white/10 bg-white/[0.06] px-2.5 py-2"
          : "rounded-md border border-[#E4E4E7] bg-[#FAFAFA] px-2.5 py-2 dark:border-[#24272A] dark:bg-[#17191B]"
      }
    >
      <div className="flex items-center justify-between gap-1">
        <span
          className={
            darkShell
              ? "inline-flex items-center gap-1 text-[10px] font-semibold tracking-wider uppercase text-emerald-200/60"
              : "inline-flex items-center gap-1 text-[10px] font-semibold tracking-wider uppercase text-muted-foreground"
          }
        >
          <Building2 className="h-3 w-3" />
          {copy.nav.activeBusiness}
        </span>
        {activeMembership?.role ? (
          <span
            className={
              darkShell
                ? "shrink-0 rounded bg-emerald-400/15 px-1.5 py-0.5 text-[10px] font-medium capitalize text-emerald-200"
                : "shrink-0 rounded border border-[#E4E4E7] bg-white px-1.5 py-0.5 text-[10px] font-medium capitalize text-[#52525B] dark:border-[#303438] dark:bg-[#121416] dark:text-[#A1A1AA]"
            }
          >
            {activeMembership.role.toLowerCase()}
          </span>
        ) : null}
      </div>

      {workspaces.length > 1 ? (
        <select
          aria-label={copy.nav.switchBusiness}
          className={
            darkShell
              ? "mt-1.5 w-full rounded-lg border border-white/15 bg-[#0A1E17] px-2 py-1 text-xs font-medium text-white focus:outline-none focus:ring-2 focus:ring-emerald-400/50"
              : "mt-1.5 w-full rounded border border-[#D4D4D8] bg-white px-2 py-1 text-xs font-medium text-foreground focus:outline-none focus:ring-2 focus:ring-[#176B4D] dark:border-[#303438] dark:bg-[#121416]"
          }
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
          className={
            darkShell
              ? "mt-1 truncate text-xs font-semibold text-white"
              : compact
              ? "mt-1 truncate text-xs font-medium text-foreground"
              : "mt-1 truncate text-sm font-semibold text-foreground"
          }
          title={activeBusinessName}
        >
          {activeBusinessName}
        </p>
      )}

      {!compact ? (
        creating ? (
          <form className="mt-2 space-y-1.5 border-t border-[#E4E4E7] pt-2 dark:border-[#24272A]" onSubmit={handleCreateWorkspace}>
            <input
              aria-label="New business name"
              className="w-full rounded border border-[#D4D4D8] bg-white px-2 py-1 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-[#176B4D] dark:border-[#303438] dark:bg-[#121416]"
              maxLength={120}
              onChange={(e) => setNewBusinessName(e.target.value)}
              placeholder="New business name"
              value={newBusinessName}
            />
            {createError ? <p className="text-[11px] text-red-600">{createError}</p> : null}
            <div className="flex items-center justify-end gap-1.5">
              <button
                className="rounded px-2 py-1 text-[11px] font-medium text-muted-foreground hover:text-foreground"
                onClick={() => {
                  setCreating(false);
                  setCreateError(null);
                }}
                type="button"
              >
                Cancel
              </button>
              <button
                className="rounded bg-[#176B4D] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#135940] disabled:opacity-60"
                disabled={createWorkspaceMutation.isPending}
                type="submit"
              >
                {createWorkspaceMutation.isPending ? "Creating..." : "Create"}
              </button>
            </div>
          </form>
        ) : (
          <button
            className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-medium text-[#176B4D] hover:underline dark:text-[#63B592]"
            onClick={() => setCreating(true)}
            type="button"
          >
            <Plus className="h-3 w-3" />
            Add business workspace
          </button>
        )
      ) : null}
    </div>
  );
};
