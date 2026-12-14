"use client";

import { useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Lock,
  MessageCircle,
  RefreshCw,
  ShieldAlert,
  Sparkles,
} from "lucide-react";

import { MetaEmbeddedSignup } from "../../../components/whatsapp/MetaEmbeddedSignup";
import { Button } from "../../../components/ui/button";
import { Card } from "../../../components/ui/card";
import { Input } from "../../../components/ui/input";
import { queryKeys } from "../../../lib/api/query-keys";
import { getUiCopy, setStoredInterfaceLanguage } from "../../../lib/i18n/ui-copy";
import { cn } from "../../../lib/utils";
import { useWorkspace } from "../../../lib/workspace/workspace-context";
import { useWhatsAppConnections } from "../../whatsapp-connections/whatsapp-connections.queries";
import {
  classifyOnboardingSaveError,
  clearOnboardingDraft,
  filterValidModuleKeys,
  getBlockingDependents,
  loadOnboardingDraft,
  resolveCatalogSelection,
  saveOnboardingDraft,
} from "../onboarding.logic";
import {
  useApplyOnboardingMutation,
  useWorkspaceOnboardingQuery,
} from "../onboarding.queries";
import type {
  BusinessTypeId,
  CatalogModuleDefinition,
  InterfaceLanguage,
} from "../onboarding.types";

const LANGUAGES: Array<{ id: InterfaceLanguage; label: string; hint: string }> = [
  { id: "english", label: "English", hint: "Simple business English" },
  { id: "hindi", label: "हिन्दी (Hindi)", hint: "आसान हिंदी में" },
  { id: "hinglish", label: "Hinglish", hint: "Hindi + English mix" },
];

export const OnboardingWizard: React.FC = () => {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { activeWorkspaceId } = useWorkspace();
  const onboardingQuery = useWorkspaceOnboardingQuery();
  const whatsappQuery = useWhatsAppConnections();
  const applyMutation = useApplyOnboardingMutation();

  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [whatsappJustConnected, setWhatsappJustConnected] = useState(false);
  const [interfaceLanguage, setInterfaceLanguage] = useState<InterfaceLanguage>("english");
  const [businessName, setBusinessName] = useState("");
  const [businessTypeId, setBusinessTypeId] = useState<BusinessTypeId | "">("");
  const [selectedModuleKeys, setSelectedModuleKeys] = useState<string[]>([]);
  const [showAllTools, setShowAllTools] = useState(false);

  const [feedback, setFeedback] = useState<{
    type: "error" | "info";
    message: string;
  } | null>(null);
  const [dependencyNotice, setDependencyNotice] = useState<string | null>(null);
  const initializedWorkspaceRef = useRef<string | null>(null);
  const isSubmittingRef = useRef(false);

  const data = onboardingQuery.data;
  const catalog = data?.catalog;
  const existingOnboarding = data?.onboarding ?? null;
  const currentModules = data?.modules ?? [];
  const canManage = data?.canManage ?? false;

  const hasExistingEnabledTools = useMemo(
    () => currentModules.some((m) => !m.isCore && m.status === "ENABLED"),
    [currentModules],
  );

  // Initialize from draft or existing workspace state once per workspace load
  useEffect(() => {
    if (!activeWorkspaceId || !data || initializedWorkspaceRef.current === activeWorkspaceId) {
      return;
    }

    const draft = loadOnboardingDraft(activeWorkspaceId);
    if (draft) {
      setStep(draft.step);
      setInterfaceLanguage(draft.interfaceLanguage);
      setBusinessName(draft.businessName);
      setBusinessTypeId(draft.businessTypeId);
      setSelectedModuleKeys(draft.selectedModuleKeys);
      setShowAllTools(draft.showAllTools);
      initializedWorkspaceRef.current = activeWorkspaceId;
      return;
    }

    const enabledOptional = currentModules
      .filter((m) => !m.isCore && m.status === "ENABLED")
      .map((m) => m.key.toLowerCase());

    setInterfaceLanguage(existingOnboarding?.interfaceLanguage ?? "english");
    setBusinessName(existingOnboarding?.businessName ?? "");
    setBusinessTypeId(existingOnboarding?.businessTypeId ?? "");

    if (existingOnboarding?.businessTypeId) {
      setSelectedModuleKeys(enabledOptional);
    } else if (hasExistingEnabledTools) {
      // Existing workspace with live data and no onboarding record: preserve current selections
      setSelectedModuleKeys(enabledOptional);
    } else {
      setSelectedModuleKeys([]);
    }

    initializedWorkspaceRef.current = activeWorkspaceId;
  }, [activeWorkspaceId, data, existingOnboarding, currentModules, hasExistingEnabledTools]);

  // Persist draft across back/forward navigation for the active workspace only
  useEffect(() => {
    if (!activeWorkspaceId || initializedWorkspaceRef.current !== activeWorkspaceId) return;
    saveOnboardingDraft({
      workspaceId: activeWorkspaceId,
      step,
      interfaceLanguage,
      businessName,
      businessTypeId,
      selectedModuleKeys,
      showAllTools,
    });
  }, [
    activeWorkspaceId,
    step,
    interfaceLanguage,
    businessName,
    businessTypeId,
    selectedModuleKeys,
    showAllTools,
  ]);

  const copy = useMemo(() => getUiCopy(interfaceLanguage), [interfaceLanguage]);

  const selectedPreset = useMemo(
    () => catalog?.businessTypes.find((b) => b.id === businessTypeId) ?? null,
    [catalog?.businessTypes, businessTypeId],
  );

  const optionalCatalogModules = useMemo(
    () => (catalog?.modules ?? []).filter((m) => !m.isCore),
    [catalog?.modules],
  );

  const recommendedKeysSet = useMemo(() => {
    if (!selectedPreset) return new Set<string>();
    return new Set(selectedPreset.recommendedModules.map((k) => k.toLowerCase()));
  }, [selectedPreset]);

  const recommendedModules = useMemo(
    () => optionalCatalogModules.filter((m) => recommendedKeysSet.has(m.key.toLowerCase())),
    [optionalCatalogModules, recommendedKeysSet],
  );

  const extraModules = useMemo(
    () => optionalCatalogModules.filter((m) => !recommendedKeysSet.has(m.key.toLowerCase())),
    [optionalCatalogModules, recommendedKeysSet],
  );

  const handleSelectBusinessType = (nextId: BusinessTypeId) => {
    setBusinessTypeId(nextId);
    setFeedback(null);
    setDependencyNotice(null);

    if (!catalog) return;
    const preset = catalog.businessTypes.find((b) => b.id === nextId);
    if (!preset) return;

    // For existing workspaces without an onboarding record, do not silently overwrite live tools
    if (!existingOnboarding && hasExistingEnabledTools) {
      return;
    }

    const presetOptional = preset.recommendedModules.filter((key) =>
      optionalCatalogModules.some((m) => m.key.toLowerCase() === key.toLowerCase()),
    );
    const { resolvedKeys } = resolveCatalogSelection(presetOptional, catalog.modules);
    setSelectedModuleKeys(resolvedKeys.filter((k) => optionalCatalogModules.some((m) => m.key === k)));
  };

  const handleToggleModule = (mod: CatalogModuleDefinition) => {
    if (!catalog) return;
    const key = mod.key.toLowerCase();
    const isCurrentlySelected = selectedModuleKeys.includes(key);
    setFeedback(null);

    if (isCurrentlySelected) {
      const blockers = getBlockingDependents(key, selectedModuleKeys, catalog.modules);
      if (blockers.length > 0) {
        const blockerNames = blockers.map((b) => b.outcomeLabel || b.name).join(", ");
        const modName = mod.outcomeLabel || mod.name;
        setDependencyNotice(
          `${blockerNames} uses ${modName}. Turn off ${blockerNames} before turning off ${modName}.`,
        );
        return;
      }
      setSelectedModuleKeys((prev) => prev.filter((k) => k !== key));
      setDependencyNotice(null);
      return;
    }

    const nextRequested = [...selectedModuleKeys, key];
    const { resolvedKeys, autoAddedKeys } = resolveCatalogSelection(nextRequested, catalog.modules);
    setSelectedModuleKeys(
      resolvedKeys.filter((k) => optionalCatalogModules.some((m) => m.key === k)),
    );

    if (autoAddedKeys.length > 0) {
      const addedNames = autoAddedKeys
        .map((k) => {
          const found = catalog.modules.find((m) => m.key.toLowerCase() === k);
          return found?.outcomeLabel || found?.name || k;
        })
        .join(", ");
      const modName = mod.outcomeLabel || mod.name;
      setDependencyNotice(`${modName} uses ${addedNames}. Added automatically.`);
    } else {
      setDependencyNotice(null);
    }
  };

  const hasConnectedOwnWhatsApp =
    whatsappJustConnected ||
    Boolean(
      whatsappQuery.data?.connections?.some(
        (c) => !c.shared && c.connectionStatus?.toUpperCase() === "CONNECTED",
      ),
    );

  const handleCompleteAndLeave = (path: "/" | "/inbox" = "/") => {
    clearOnboardingDraft(activeWorkspaceId);
    router.push(path);
  };

  const handleFinishSetup = async () => {
    if (!catalog || !businessTypeId || isSubmittingRef.current || applyMutation.isPending) {
      return;
    }

    isSubmittingRef.current = true;
    setFeedback(null);

    try {
      await applyMutation.mutateAsync({
        businessTypeId,
        ...(businessName.trim() ? { businessName: businessName.trim() } : {}),
        interfaceLanguage,
        moduleCatalogVersion: catalog.moduleCatalogVersion,
        moduleKeys: selectedModuleKeys,
      });

      setStoredInterfaceLanguage(activeWorkspaceId, interfaceLanguage);
      setStep(4);
    } catch (err) {
      const classified = classifyOnboardingSaveError(err);

      if (classified.kind === "stale_catalog") {
        const refreshed = await onboardingQuery.refetch();
        if (refreshed.data?.catalog) {
          setSelectedModuleKeys((prev) => filterValidModuleKeys(prev, refreshed.data.catalog));
        }
        setFeedback({ type: "error", message: classified.message });
      } else if (classified.kind === "lost_response") {
        const refreshed = await onboardingQuery.refetch();
        const savedOnboarding = refreshed.data?.onboarding;
        if (
          savedOnboarding &&
          savedOnboarding.businessTypeId === businessTypeId &&
          savedOnboarding.interfaceLanguage === interfaceLanguage
        ) {
          setStoredInterfaceLanguage(activeWorkspaceId, interfaceLanguage);
          setStep(4);
          return;
        }
        setFeedback({ type: "error", message: classified.message });
      } else if (classified.kind === "forbidden") {
        await onboardingQuery.refetch();
        setFeedback({ type: "error", message: classified.message });
      } else {
        setFeedback({ type: "error", message: classified.message });
      }
    } finally {
      isSubmittingRef.current = false;
    }
  };

  if (onboardingQuery.isLoading) {
    return (
      <Card className="mx-auto max-w-3xl p-8 text-center">
        <RefreshCw className="mx-auto h-6 w-6 animate-spin text-[#176B4D]" />
        <p className="mt-3 text-sm text-muted-foreground">{copy.today.loading}</p>
      </Card>
    );
  }

  if (onboardingQuery.isError || !catalog) {
    return (
      <Card className="mx-auto max-w-3xl p-6">
        <div className="flex items-start gap-3">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
          <div>
            <h1 className="text-base font-semibold text-foreground">Unable to load business setup</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Please check your connection and try again.
            </p>
            <Button
              className="mt-4"
              onClick={() => void onboardingQuery.refetch()}
              type="button"
              variant="secondary"
            >
              <RefreshCw className="mr-1.5 h-4 w-4" />
              {copy.actions.retry}
            </Button>
          </div>
        </div>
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
              Only workspace owners or admins can set up or change business tools.
            </p>
            <Button className="mt-4" onClick={() => router.push("/")} type="button" variant="primary">
              {copy.nav.today}
            </Button>
          </div>
        </div>
      </Card>
    );
  }

  return (
    <div className="mx-auto w-full max-w-3xl space-y-5 pb-10">
      {/* Progress bar */}
      <nav aria-label="Onboarding steps" className="flex items-center justify-between gap-2 text-xs">
        {[1, 2, 3, 4].map((idx) => (
          <div
            className={cn(
              "flex flex-1 items-center gap-2 rounded-lg border px-3 py-2 font-medium transition-colors",
              step === idx
                ? "border-[#176B4D] bg-[#EDF8F3] text-[#176B4D] dark:border-[#359B76] dark:bg-[#15271F] dark:text-[#63B592]"
                : step > idx
                ? "border-emerald-200 bg-white text-emerald-700 dark:border-[#24272A] dark:bg-[#121416] dark:text-emerald-400"
                : "border-[#E4E4E7] bg-white text-muted-foreground dark:border-[#24272A] dark:bg-[#121416]",
            )}
            key={idx}
          >
            <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-current text-[11px]">
              {step > idx ? <Check className="h-3 w-3" /> : idx}
            </span>
            <span className="truncate">
              {idx === 1
                ? "Language & Name"
                : idx === 2
                ? "Business Type"
                : idx === 3
                ? "Your Setup"
                : "WhatsApp"}
            </span>
          </div>
        ))}
      </nav>

      {!existingOnboarding && hasExistingEnabledTools ? (
        <div
          className="flex items-start gap-2.5 rounded-lg border border-blue-200 bg-blue-50 px-4 py-3 text-xs text-blue-900 dark:border-blue-900/50 dark:bg-blue-950/30 dark:text-blue-200"
          role="status"
        >
          <Sparkles className="mt-0.5 h-4 w-4 shrink-0" />
          <p>{copy.onboarding.existingWorkspaceBanner}</p>
        </div>
      ) : null}

      {feedback ? (
        <div
          aria-live="assertive"
          className={cn(
            "flex items-start gap-2.5 rounded-lg border px-4 py-3 text-sm",
            feedback.type === "error"
              ? "border-red-200 bg-red-50 text-red-900 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-200"
              : "border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-200",
          )}
          role="alert"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{feedback.message}</span>
        </div>
      ) : null}

      {step === 1 ? (
        <Card className="space-y-6 p-5 sm:p-6">
          <div>
            <h1 className="text-xl font-semibold text-foreground">{copy.onboarding.step1Title}</h1>
            <p className="mt-1 text-sm text-muted-foreground">{copy.onboarding.step1Subtitle}</p>
          </div>

          <fieldset className="space-y-2.5">
            <legend className="text-sm font-medium text-foreground">
              {copy.onboarding.languageLabel}
            </legend>
            <div className="grid gap-3 sm:grid-cols-3" role="radiogroup">
              {LANGUAGES.map((lang) => {
                const active = interfaceLanguage === lang.id;
                return (
                  <button
                    aria-checked={active}
                    className={cn(
                      "flex flex-col items-start rounded-lg border p-3.5 text-left transition-colors focus:outline-none focus:ring-2 focus:ring-[#176B4D]",
                      active
                        ? "border-[#176B4D] bg-[#EDF8F3] dark:border-[#359B76] dark:bg-[#15271F]"
                        : "border-[#E4E4E7] bg-white hover:border-[#A1A1AA] dark:border-[#24272A] dark:bg-[#17191B]",
                    )}
                    key={lang.id}
                    onClick={() => setInterfaceLanguage(lang.id)}
                    role="radio"
                    type="button"
                  >
                    <span className="text-sm font-semibold text-foreground">{lang.label}</span>
                    <span className="mt-0.5 text-xs text-muted-foreground">{lang.hint}</span>
                  </button>
                );
              })}
            </div>
          </fieldset>

          <div className="space-y-2">
            <label className="block text-sm font-medium text-foreground" htmlFor="business-name-input">
              {copy.onboarding.businessNameLabel}
            </label>
            <Input
              id="business-name-input"
              maxLength={120}
              onChange={(e) => setBusinessName(e.target.value)}
              placeholder={copy.onboarding.businessNamePlaceholder}
              value={businessName}
            />
          </div>

          <div className="flex items-center justify-end gap-3 border-t border-border pt-4">
            <Button onClick={() => setStep(2)} type="button" variant="primary">
              {copy.actions.next}
              <ArrowRight className="ml-1.5 h-4 w-4" />
            </Button>
          </div>
        </Card>
      ) : null}

      {step === 2 ? (
        <Card className="space-y-5 p-5 sm:p-6">
          <div>
            <h1 className="text-xl font-semibold text-foreground">{copy.onboarding.step2Title}</h1>
            <p className="mt-1 text-sm text-muted-foreground">{copy.onboarding.step2Subtitle}</p>
            <p className="mt-1 text-xs text-muted-foreground">{copy.onboarding.separateBusinessNote}</p>
          </div>

          <div className="grid gap-3 sm:grid-cols-2" role="radiogroup" aria-label={copy.onboarding.step2Title}>
            {catalog.businessTypes.map((bt) => {
              const selected = businessTypeId === bt.id;
              return (
                <button
                  aria-checked={selected}
                  className={cn(
                    "flex flex-col items-start justify-between rounded-lg border p-4 text-left transition-colors focus:outline-none focus:ring-2 focus:ring-[#176B4D]",
                    selected
                      ? "border-[#176B4D] bg-[#EDF8F3] dark:border-[#359B76] dark:bg-[#15271F]"
                      : "border-[#E4E4E7] bg-white hover:border-[#A1A1AA] dark:border-[#24272A] dark:bg-[#17191B]",
                  )}
                  key={bt.id}
                  onClick={() => handleSelectBusinessType(bt.id)}
                  role="radio"
                  type="button"
                >
                  <div className="flex w-full items-start justify-between gap-2">
                    <span className="text-sm font-semibold text-foreground">{bt.label}</span>
                    {selected ? (
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-[#176B4D] dark:text-[#63B592]" />
                    ) : null}
                  </div>
                  <span className="mt-1.5 text-xs text-muted-foreground">
                    {bt.thirdTabLabel} · {bt.primaryAction}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center justify-between gap-3 border-t border-border pt-4">
            <Button onClick={() => setStep(1)} type="button" variant="secondary">
              <ArrowLeft className="mr-1.5 h-4 w-4" />
              {copy.actions.back}
            </Button>
            <Button
              disabled={!businessTypeId}
              onClick={() => setStep(3)}
              type="button"
              variant="primary"
            >
              {copy.actions.next}
              <ArrowRight className="ml-1.5 h-4 w-4" />
            </Button>
          </div>
        </Card>
      ) : null}

      {step === 3 ? (
        <Card className="space-y-5 p-5 sm:p-6">
          <div>
            <h1 className="text-xl font-semibold text-foreground">{copy.onboarding.step3Title}</h1>
            <p className="mt-1 text-sm text-muted-foreground">{copy.onboarding.step3Subtitle}</p>
            <p className="mt-1 text-xs text-muted-foreground">{copy.onboarding.whatsappOptionalNote}</p>
          </div>

          {/* Core foundation */}
          <div className="rounded-lg border border-emerald-200 bg-[#EDF8F3]/60 p-3.5 dark:border-[#24483A] dark:bg-[#13251E]">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Lock className="h-4 w-4 text-[#176B4D] dark:text-[#63B592]" />
                <span className="text-sm font-semibold text-foreground">
                  {copy.onboarding.includedFoundation}
                </span>
              </div>
              <span className="rounded-full bg-white px-2 py-0.5 text-[11px] font-medium text-[#176B4D] dark:bg-[#101214] dark:text-[#63B592]">
                {copy.statuses.READY}
              </span>
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              {copy.onboarding.includedFoundationDesc}
            </p>
          </div>

          {dependencyNotice ? (
            <div
              aria-live="polite"
              className="rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs font-medium text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200"
              role="status"
            >
              {dependencyNotice}
            </div>
          ) : null}

          {/* Recommended tools */}
          {recommendedModules.length > 0 ? (
            <div className="space-y-2.5">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                {copy.onboarding.recommendedTools}
              </h2>
              <div className="grid gap-2.5 sm:grid-cols-2">
                {recommendedModules.map((mod) => {
                  const checked = selectedModuleKeys.includes(mod.key.toLowerCase());
                  return (
                    <button
                      aria-pressed={checked}
                      className={cn(
                        "flex items-start justify-between gap-3 rounded-lg border p-3.5 text-left transition-colors focus:outline-none focus:ring-2 focus:ring-[#176B4D]",
                        checked
                          ? "border-[#176B4D] bg-[#EDF8F3] dark:border-[#359B76] dark:bg-[#15271F]"
                          : "border-[#E4E4E7] bg-white hover:border-[#A1A1AA] dark:border-[#24272A] dark:bg-[#17191B]",
                      )}
                      key={mod.key}
                      onClick={() => handleToggleModule(mod)}
                      type="button"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-foreground">
                          {mod.outcomeLabel || mod.name}
                        </p>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          {mod.outcomeDescription || mod.description}
                        </p>
                      </div>
                      <span
                        className={cn(
                          "mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded border",
                          checked
                            ? "border-[#176B4D] bg-[#176B4D] text-white"
                            : "border-[#D4D4D8] bg-white dark:border-[#3F3F46] dark:bg-[#121416]",
                        )}
                      >
                        {checked ? <Check className="h-3.5 w-3.5" /> : null}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : null}

          {/* Extra optional tools toggle */}
          {extraModules.length > 0 ? (
            <div className="space-y-2.5">
              <Button
                aria-expanded={showAllTools}
                onClick={() => setShowAllTools((v) => !v)}
                size="sm"
                type="button"
                variant="secondary"
              >
                {showAllTools ? (
                  <>
                    <ChevronUp className="mr-1.5 h-4 w-4" />
                    {copy.actions.hideExtraTools}
                  </>
                ) : (
                  <>
                    <ChevronDown className="mr-1.5 h-4 w-4" />
                    {copy.actions.addMoreTools}
                  </>
                )}
              </Button>

              {showAllTools ? (
                <div className="grid gap-2.5 sm:grid-cols-2">
                  {extraModules.map((mod) => {
                    const checked = selectedModuleKeys.includes(mod.key.toLowerCase());
                    return (
                      <button
                        aria-pressed={checked}
                        className={cn(
                          "flex items-start justify-between gap-3 rounded-lg border p-3.5 text-left transition-colors focus:outline-none focus:ring-2 focus:ring-[#176B4D]",
                          checked
                            ? "border-[#176B4D] bg-[#EDF8F3] dark:border-[#359B76] dark:bg-[#15271F]"
                            : "border-[#E4E4E7] bg-white hover:border-[#A1A1AA] dark:border-[#24272A] dark:bg-[#17191B]",
                        )}
                        key={mod.key}
                        onClick={() => handleToggleModule(mod)}
                        type="button"
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-foreground">
                            {mod.outcomeLabel || mod.name}
                          </p>
                          <p className="mt-0.5 text-xs text-muted-foreground">
                            {mod.outcomeDescription || mod.description}
                          </p>
                        </div>
                        <span
                          className={cn(
                            "mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded border",
                            checked
                              ? "border-[#176B4D] bg-[#176B4D] text-white"
                              : "border-[#D4D4D8] bg-white dark:border-[#3F3F46] dark:bg-[#121416]",
                          )}
                        >
                          {checked ? <Check className="h-3.5 w-3.5" /> : null}
                        </span>
                      </button>
                    );
                  })}
                </div>
              ) : null}
            </div>
          ) : null}

          <div className="flex items-center justify-between gap-3 border-t border-border pt-4">
            <Button
              disabled={applyMutation.isPending}
              onClick={() => setStep(2)}
              type="button"
              variant="secondary"
            >
              <ArrowLeft className="mr-1.5 h-4 w-4" />
              {copy.actions.back}
            </Button>
            <Button
              disabled={applyMutation.isPending || !businessTypeId}
              onClick={() => void handleFinishSetup()}
              type="button"
              variant="primary"
            >
              {applyMutation.isPending ? (
                <>
                  <RefreshCw className="mr-1.5 h-4 w-4 animate-spin" />
                  {copy.onboarding.savingText}
                </>
              ) : (
                copy.actions.finishSetup
              )}
            </Button>
          </div>
        </Card>
      ) : null}
      {step === 4 ? (
        <Card className="space-y-5 p-5 sm:p-6">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EDF8F3] text-[#176B4D] dark:bg-[#15271F] dark:text-[#63B592]">
              <MessageCircle className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-xl font-semibold text-foreground">Connect your WhatsApp</h1>
              <p className="mt-1 text-sm text-muted-foreground">
                Connect your business WhatsApp number to send and receive customer chats here, or skip for now and use NiWa&apos;s shared number for updates and bills.
              </p>
            </div>
          </div>

          {hasConnectedOwnWhatsApp ? (
            <div className="space-y-4 rounded-xl border border-emerald-200 bg-[#EDF8F3] p-5 dark:border-[#24483A] dark:bg-[#13251E]">
              <div className="flex items-center gap-2.5">
                <CheckCircle2 className="h-5 w-5 shrink-0 text-[#176B4D] dark:text-[#63B592]" />
                <div>
                  <h2 className="text-sm font-semibold text-foreground">WhatsApp connected</h2>
                  <p className="text-xs text-muted-foreground">
                    Your business WhatsApp number is ready for incoming and outgoing customer chats.
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap gap-2.5">
                <Button onClick={() => handleCompleteAndLeave("/inbox")} type="button" variant="primary">
                  Open inbox and start chatting
                  <ArrowRight className="ml-1.5 h-4 w-4" />
                </Button>
                <Button onClick={() => handleCompleteAndLeave("/")} type="button" variant="outline">
                  Go to Today
                </Button>
              </div>
            </div>
          ) : (
            <div className="space-y-5">
              <div className="rounded-xl border border-[#E4E4E7] bg-[#FAFAFA] p-4 dark:border-[#24272A] dark:bg-[#17191B]">
                <MetaEmbeddedSignup
                  onSuccess={() => {
                    setWhatsappJustConnected(true);
                    void queryClient.invalidateQueries({ queryKey: queryKeys.whatsappConnections });
                    void queryClient.invalidateQueries({ queryKey: queryKeys.templates });
                    void whatsappQuery.refetch();
                  }}
                />
              </div>

              <div className="flex flex-col gap-3 border-t border-border pt-4 sm:flex-row sm:items-center sm:justify-between">
                <Button onClick={() => setStep(3)} type="button" variant="secondary">
                  <ArrowLeft className="mr-1.5 h-4 w-4" />
                  {copy.actions.back}
                </Button>
                <div className="flex flex-wrap items-center gap-3">
                  <Link
                    className="text-xs font-medium text-muted-foreground hover:text-foreground underline"
                    href="/settings?tab=whatsapp"
                  >
                    Configure later in Settings
                  </Link>
                  <Button
                    onClick={() => handleCompleteAndLeave("/")}
                    type="button"
                    variant="outline"
                  >
                    Skip for now
                  </Button>
                </div>
              </div>
            </div>
          )}
        </Card>
      ) : null}
    </div>
  );
};
