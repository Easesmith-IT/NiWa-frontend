"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Lock,
  RefreshCw,
  ShieldAlert,
  Wrench,
} from "lucide-react";

import { Button } from "../../../components/ui/button";
import { Card } from "../../../components/ui/card";
import { cn } from "../../../lib/utils";
import { useWorkspaceExperience } from "../../../lib/workspace/use-workspace-experience";
import { useUpdateModuleStatusMutation } from "../onboarding.queries";
import type { WorkspaceModuleView } from "../onboarding.types";

export const ModuleManagementView: React.FC<{ embedded?: boolean }> = ({
  embedded = false,
}) => {
  const router = useRouter();
  const {
    modules,
    modulesLoading,
    modulesError,
    refetchModules,
    canManage,
    copy,
    onboarding,
  } = useWorkspaceExperience();
  const toggleMutation = useUpdateModuleStatusMutation();

  const [pendingConfirmKey, setPendingConfirmKey] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  const enabledKeys = useMemo(
    () => new Set(modules.filter((m) => m.status === "ENABLED").map((m) => m.key.toLowerCase())),
    [modules],
  );

  const getEnabledDependents = (mod: WorkspaceModuleView) =>
    modules.filter(
      (other) =>
        other.status === "ENABLED" &&
        other.key.toLowerCase() !== mod.key.toLowerCase() &&
        other.dependencies.some((d) => d.toLowerCase() === mod.key.toLowerCase()),
    );

  const getMissingDependencies = (mod: WorkspaceModuleView) =>
    mod.dependencies
      .filter((d) => !enabledKeys.has(d.toLowerCase()))
      .map((d) => modules.find((m) => m.key.toLowerCase() === d.toLowerCase())?.outcomeLabel || d);

  const handleToggle = async (mod: WorkspaceModuleView) => {
    setFeedback(null);
    const nextStatus = mod.status === "ENABLED" ? "DISABLED" : "ENABLED";
    try {
      await toggleMutation.mutateAsync({ moduleKey: mod.key, status: nextStatus });
      setPendingConfirmKey(null);
      if (mod.key.toLowerCase() === "attendance" && nextStatus === "ENABLED") {
        router.push("/attendance");
        return;
      }
      setFeedback({
        type: "success",
        message:
          nextStatus === "ENABLED"
            ? `${mod.outcomeLabel || mod.name} is now enabled.`
            : `${mod.outcomeLabel || mod.name} has been disabled. Existing records are preserved.`,
      });
    } catch (err) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        "Could not update this tool. Please try again.";
      setFeedback({ type: "error", message: msg });
    }
  };

  if (modulesLoading) {
    return (
      <Card className="p-8 text-center">
        <RefreshCw className="mx-auto h-6 w-6 animate-spin text-[#176B4D]" />
        <p className="mt-3 text-sm text-muted-foreground">{copy.today.loading}</p>
      </Card>
    );
  }

  if (modulesError) {
    return (
      <Card className="p-6">
        <p className="text-sm text-red-600">Unable to load business tools.</p>
        <Button className="mt-3" onClick={() => void refetchModules()} size="sm" type="button" variant="secondary">
          {copy.actions.retry}
        </Button>
      </Card>
    );
  }

  if (!canManage) {
    return (
      <Card className="mx-auto max-w-2xl p-6">
        <div className="flex items-start gap-3">
          <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
          <div>
            <h1 className="text-base font-semibold text-foreground">Admin access required</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Only workspace owners or admins can enable or disable business tools.
            </p>
            <Link href="/settings">
              <Button className="mt-4" size="sm" type="button" variant="secondary">
                Back to Settings
              </Button>
            </Link>
          </div>
        </div>
      </Card>
    );
  }

  return (
    <div className="space-y-5">
      {!embedded ? (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <Link className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground" href="/settings">
              <ArrowLeft className="h-3.5 w-3.5" />
              Settings
            </Link>
            <h1 className="mt-1 text-xl font-semibold text-foreground">{copy.nav.modules}</h1>
            <p className="text-xs text-muted-foreground">
              Manage optional tools for your workspace. Turning off a tool preserves all existing data.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Link href="/onboarding">
              <Button size="sm" type="button" variant="secondary">
                <Wrench className="mr-1.5 h-3.5 w-3.5" />
                {copy.actions.reviewSetup}
              </Button>
            </Link>
          </div>
        </div>
      ) : null}

      {onboarding ? (
        <div className="rounded-lg border border-border bg-muted/30 px-3.5 py-2 text-xs text-muted-foreground">
          Preset: <strong className="text-foreground">{onboarding.workflowPresetId}</strong> · Catalog v{onboarding.moduleCatalogVersion}
        </div>
      ) : null}

      {feedback ? (
        <div
          className={cn(
            "flex items-center gap-2 rounded-lg border px-4 py-3 text-xs font-medium",
            feedback.type === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-200"
              : "border-red-200 bg-red-50 text-red-900 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-200",
          )}
          role="status"
        >
          {feedback.type === "success" ? (
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          ) : (
            <AlertCircle className="h-4 w-4 shrink-0" />
          )}
          <span>{feedback.message}</span>
        </div>
      ) : null}

      <div className="grid gap-3 md:grid-cols-2">
        {modules.map((mod) => {
          const isEnabled = mod.status === "ENABLED";
          const dependents = isEnabled ? getEnabledDependents(mod) : [];
          const missingDeps = !isEnabled ? getMissingDependencies(mod) : [];
          const isBlockedDisable = isEnabled && (mod.isCore || dependents.length > 0);
          const isBlockedEnable = !isEnabled && missingDeps.length > 0;
          const isConfirming = pendingConfirmKey === mod.key;

          return (
            <Card className="flex flex-col justify-between gap-3 p-4" key={mod.key}>
              <div className="space-y-1.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    {mod.isCore ? <Lock className="h-3.5 w-3.5 text-[#176B4D]" /> : null}
                    <h2 className="text-sm font-semibold text-foreground">
                      {mod.outcomeLabel || mod.name}
                    </h2>
                  </div>
                  <span
                    className={cn(
                      "rounded-full px-2 py-0.5 text-[11px] font-medium",
                      mod.setupStatus === "READY"
                        ? "bg-[#EDF8F3] text-[#176B4D] dark:bg-[#15271F] dark:text-[#63B592]"
                        : mod.setupStatus === "NEEDS_ATTENTION"
                        ? "bg-red-50 text-red-700 dark:bg-red-950/40 dark:text-red-300"
                        : mod.setupStatus === "SETTING_UP"
                        ? "bg-amber-50 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300"
                        : "bg-muted text-muted-foreground",
                    )}
                  >
                    {copy.statuses[mod.setupStatus]}
                  </span>
                </div>
                <p className="text-xs text-muted-foreground">
                  {mod.outcomeDescription || mod.description}
                </p>

                {mod.setupStatus === "NEEDS_ATTENTION" && mod.setupErrorMessage ? (
                  <p className="rounded bg-red-50 px-2.5 py-1.5 text-xs text-red-800 dark:bg-red-950/30 dark:text-red-200">
                    {mod.setupErrorMessage}
                  </p>
                ) : null}

                {isEnabled && dependents.length > 0 ? (
                  <p className="text-[11px] text-amber-700 dark:text-amber-300">
                    Required by: {dependents.map((d) => d.outcomeLabel || d.name).join(", ")}. Turn those off first.
                  </p>
                ) : null}

                {!isEnabled && missingDeps.length > 0 ? (
                  <p className="text-[11px] text-amber-700 dark:text-amber-300">
                    Requires {missingDeps.join(", ")} to be enabled first.
                  </p>
                ) : null}
              </div>

              {!mod.isCore ? (
                <div className="border-t border-border pt-3">
                  {isConfirming ? (
                    <div className="space-y-2">
                      <p className="text-xs text-muted-foreground">
                        Disabling {mod.outcomeLabel || mod.name} hides its screens and stops new module automations. Existing data will be kept.
                      </p>
                      <div className="flex items-center gap-2">
                        <Button
                          disabled={toggleMutation.isPending}
                          onClick={() => void handleToggle(mod)}
                          size="sm"
                          type="button"
                          variant="destructive"
                        >
                          Confirm disable
                        </Button>
                        <Button
                          onClick={() => setPendingConfirmKey(null)}
                          size="sm"
                          type="button"
                          variant="ghost"
                        >
                          Cancel
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <Button
                      disabled={toggleMutation.isPending || isBlockedDisable || isBlockedEnable}
                      onClick={() => {
                        if (isEnabled) {
                          setPendingConfirmKey(mod.key);
                        } else {
                          void handleToggle(mod);
                        }
                      }}
                      size="sm"
                      type="button"
                      variant={isEnabled ? "secondary" : "primary"}
                    >
                      {isEnabled ? "Disable tool" : "Enable tool"}
                    </Button>
                  )}
                </div>
              ) : (
                <p className="border-t border-border pt-2.5 text-[11px] text-muted-foreground">
                  Core tool — always included
                </p>
              )}
            </Card>
          );
        })}
      </div>
    </div>
  );
};
