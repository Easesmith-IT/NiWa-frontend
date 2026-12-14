"use client";

import React, { useEffect, useState } from "react";
import { Bot, CheckCircle2, RefreshCw, Sparkles } from "lucide-react";
import { Button } from "../../../components/ui/button";
import { Card } from "../../../components/ui/card";
import { useWorkspaceExperience } from "../../../lib/workspace/use-workspace-experience";
import type { BusinessAISettings } from "../ai-agent.api";
import type { useAIAgentOrchestration } from "../hooks/useAIAgentOrchestration";

interface SimpleAISetupCardProps {
  orchestration: ReturnType<typeof useAIAgentOrchestration>;
  showAdvanced: boolean;
  onToggleAdvanced: () => void;
}

export const SimpleAISetupCard: React.FC<SimpleAISetupCardProps> = ({
  orchestration,
  showAdvanced,
  onToggleAdvanced,
}) => {
  const { interfaceLanguage, hasConnectedWhatsApp, isWhatsAppStatusKnown } =
    useWorkspaceExperience();
  const { settingsQuery, templatesQuery, applyTemplateMutation, updateSettingsMutation } =
    orchestration;

  const settings = settingsQuery.data?.settings;
  const templates = templatesQuery.data?.templates ?? [];

  const [selectedTemplateId, setSelectedTemplateId] = useState<string>("");
  const [languageMode, setLanguageMode] = useState<BusinessAISettings["languageMode"]>("auto");
  const [enabled, setEnabled] = useState(false);
  const [autoReplyEnabled, setAutoReplyEnabled] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!settings) return;
    setSelectedTemplateId(settings.templateId || "");
    setLanguageMode(settings.languageMode || interfaceLanguage || "auto");
    setEnabled(Boolean(settings.enabled));
    setAutoReplyEnabled(Boolean(settings.autoReplyEnabled));
  }, [settings, interfaceLanguage]);

  const handleApplyTemplate = async (templateId: string) => {
    setSelectedTemplateId(templateId);
    setStatusMessage(null);
    setErrorMessage(null);
    try {
      await applyTemplateMutation.mutateAsync(templateId);
      setStatusMessage("Business AI preset applied. Choose your language and save below when ready.");
    } catch (err: any) {
      setErrorMessage(err?.response?.data?.message || err?.message || "Could not apply this preset. Please try again.");
    }
  };

  const handleSaveSimple = async () => {
    if (!settings) return;
    setStatusMessage(null);
    setErrorMessage(null);
    try {
      await updateSettingsMutation.mutateAsync({
        ...settings,
        languageMode,
        enabled,
        autoReplyEnabled: enabled ? autoReplyEnabled : false,
        humanHandoffEnabled: true,
      });
      setStatusMessage(
        enabled
          ? "AI assistant settings saved."
          : "AI assistant paused. Staff will handle all chats.",
      );
    } catch (err: any) {
      setErrorMessage(err?.response?.data?.message || err?.message || "Could not save AI settings. Please try again.");
    }
  };

  if (settingsQuery.isLoading || templatesQuery.isLoading) {
    return (
      <Card className="p-5">
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <RefreshCw className="h-4 w-4 animate-spin" />
          Loading AI assistant setup...
        </div>
      </Card>
    );
  }

  return (
    <Card className="space-y-4 p-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-2.5">
          <Sparkles className="mt-0.5 h-5 w-5 shrink-0 text-[#176B4D]" />
          <div>
            <h1 className="text-base font-semibold text-foreground">Simple AI Assistant Setup</h1>
            <p className="text-xs text-muted-foreground">
              Choose what your AI should help with, pick a reply language, and activate when ready.
            </p>
          </div>
        </div>
        <Button onClick={onToggleAdvanced} size="sm" type="button" variant="secondary">
          {showAdvanced ? "Hide advanced studio" : "Open advanced AI studio"}
        </Button>
      </div>

      {isWhatsAppStatusKnown && !hasConnectedWhatsApp ? (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">
          WhatsApp is currently disconnected. You can prepare your AI preset now; automatic replies will start only after{" "}
          <a href="/settings?tab=whatsapp" className="font-semibold underline hover:opacity-80">
            connecting WhatsApp
          </a>
          .
        </div>
      ) : null}

      {templates.length > 0 ? (
        <div className="space-y-2">
          <label className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            1. What should the AI help customers with?
          </label>
          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {templates.slice(0, 6).map((tpl) => {
              const active = selectedTemplateId === tpl.id;
              return (
                <button
                  className={`rounded-lg border p-3 text-left transition-colors ${
                    active
                      ? "border-[#176B4D] bg-[#EDF8F3] dark:border-[#359B76] dark:bg-[#15271F]"
                      : "border-border bg-background hover:border-[#A1A1AA]"
                  }`}
                  disabled={applyTemplateMutation.isPending}
                  key={tpl.id}
                  onClick={() => void handleApplyTemplate(tpl.id)}
                  type="button"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-foreground">{tpl.name}</span>
                    {active ? <CheckCircle2 className="h-3.5 w-3.5 text-[#176B4D]" /> : null}
                  </div>
                  <p className="mt-1 line-clamp-2 text-[11px] text-muted-foreground">
                    {tpl.description}
                  </p>
                </button>
              );
            })}
          </div>
        </div>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <label className="block text-xs font-semibold text-foreground" htmlFor="simple-ai-lang">
            2. Which language should AI use?
          </label>
          <select
            className="h-9 w-full rounded-md border border-border bg-background px-3 text-xs text-foreground"
            id="simple-ai-lang"
            onChange={(e) => setLanguageMode(e.target.value as BusinessAISettings["languageMode"])}
            value={languageMode}
          >
            <option value="auto">Match customer language</option>
            <option value="english">English</option>
            <option value="hindi">Hindi</option>
            <option value="hinglish">Hinglish (Hindi + English)</option>
          </select>
        </div>

        <div className="space-y-2">
          <span className="block text-xs font-semibold text-foreground">
            3. Activation & handoff
          </span>
          <label className="flex items-center gap-2 text-xs text-foreground">
            <input
              checked={enabled}
              onChange={(e) => setEnabled(e.target.checked)}
              type="checkbox"
            />
            Enable AI assistant for this workspace
          </label>
          <label className="flex items-center gap-2 text-xs text-muted-foreground">
            <input
              checked={enabled && autoReplyEnabled}
              disabled={!enabled}
              onChange={(e) => setAutoReplyEnabled(e.target.checked)}
              type="checkbox"
            />
            Automatically reply to new eligible chats (hands off to human when needed)
          </label>
        </div>
      </div>

      {statusMessage ? (
        <p className="flex items-center gap-1.5 text-xs font-medium text-[#176B4D] dark:text-[#63B592]" role="status">
          <Bot className="h-3.5 w-3.5" />
          {statusMessage}
        </p>
      ) : null}

      {errorMessage ? (
        <p className="text-xs font-medium text-[#C2413A] dark:text-[#D7685C]" role="alert">
          {errorMessage}
        </p>
      ) : null}

      <div className="flex justify-end border-t border-border pt-3">
        <Button
          disabled={updateSettingsMutation.isPending || !settings}
          onClick={() => void handleSaveSimple()}
          size="sm"
          type="button"
          variant="primary"
        >
          {updateSettingsMutation.isPending ? "Saving..." : "Save AI setup"}
        </Button>
      </div>
    </Card>
  );
};
