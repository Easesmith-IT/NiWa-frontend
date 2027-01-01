"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Boxes, Globe, Wrench } from "lucide-react";
import { Button } from "../../../components/ui/button";
import { Card } from "../../../components/ui/card";
import { useQueryClient } from "@tanstack/react-query";
import {
  onboardingKeys,
  useApplyOnboardingMutation,
} from "../../../features/onboarding/onboarding.queries";
import { classifyOnboardingSaveError } from "../../../features/onboarding/onboarding.logic";
import type { InterfaceLanguage } from "../../../features/onboarding/onboarding.types";
import { setStoredInterfaceLanguage } from "../../../lib/i18n/ui-copy";
import { useWorkspaceExperience } from "../../../lib/workspace/use-workspace-experience";

export const BusinessSettingsCard: React.FC = () => {
  const {
    activeWorkspaceId,
    activeBusinessName,
    onboarding,
    catalog,
    modules,
    canManage,
    interfaceLanguage,
    copy,
  } = useWorkspaceExperience();
  const queryClient = useQueryClient();
  const applyMutation = useApplyOnboardingMutation();
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const handleLanguageChange = async (nextLang: InterfaceLanguage) => {
    setStoredInterfaceLanguage(activeWorkspaceId, nextLang);
    setSavedNotice(null);

    if (canManage && onboarding?.businessTypeId && catalog) {
      try {
        const currentOptionalKeys = modules
          .filter((m) => !m.isCore && m.status === "ENABLED")
          .map((m) => m.key);
        await applyMutation.mutateAsync({
          businessTypeId: onboarding.businessTypeId,
          ...(onboarding.businessName ? { businessName: onboarding.businessName } : {}),
          interfaceLanguage: nextLang,
          moduleCatalogVersion: catalog.moduleCatalogVersion,
          moduleKeys: currentOptionalKeys,
        });
        setSavedNotice("Interface language updated.");
      } catch (err) {
        if (classifyOnboardingSaveError(err).kind === "stale_catalog") {
          await queryClient.invalidateQueries({
            queryKey: onboardingKeys.onboarding(activeWorkspaceId),
          });
          setSavedNotice("Setup options updated. Please try changing language again.");
          return;
        }
        setSavedNotice("Saved language preference for this browser.");
      }
    } else {
      setSavedNotice("Saved language preference for this browser.");
    }
  };

  return (
    <Card className="p-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-base font-semibold text-foreground">
            Business Setup & Language
          </h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Active business: <strong className="text-foreground">{activeBusinessName}</strong>
            {onboarding?.businessTypeId ? ` · Preset: ${onboarding.workflowPresetId}` : ""}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5">
            <Globe className="h-3.5 w-3.5 text-muted-foreground" />
            <label className="sr-only" htmlFor="settings-interface-language">
              {copy.onboarding.languageLabel}
            </label>
            <select
              aria-label={copy.onboarding.languageLabel}
              className="h-8 rounded-md border border-border bg-background px-2.5 text-xs text-foreground"
              disabled={applyMutation.isPending}
              id="settings-interface-language"
              onChange={(e) => void handleLanguageChange(e.target.value as InterfaceLanguage)}
              value={interfaceLanguage}
            >
              <option value="english">English</option>
              <option value="hindi">हिन्दी (Hindi)</option>
              <option value="hinglish">Hinglish</option>
            </select>
          </div>

          {canManage ? (
            <>
              <Link href="/settings/modules">
                <Button size="sm" type="button" variant="secondary">
                  <Boxes className="mr-1.5 h-3.5 w-3.5" />
                  {copy.nav.modules}
                </Button>
              </Link>
              <Link href="/onboarding">
                <Button size="sm" type="button" variant="primary">
                  <Wrench className="mr-1.5 h-3.5 w-3.5" />
                  {copy.actions.reviewSetup}
                </Button>
              </Link>
            </>
          ) : null}
        </div>
      </div>
      {savedNotice ? (
        <p className="mt-2 text-xs font-medium text-[#176B4D] dark:text-[#63B592]" role="status">
          {savedNotice}
        </p>
      ) : null}
    </Card>
  );
};
