"use client";

import React, { useMemo } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Boxes,
  Clock,
  ExternalLink,
  FileJson,
  FileText,
  Landmark,
  MessageSquare,
  ScrollText,
  Shirt,
  Sliders,
  Smartphone,
  User,
  Users,
  Webhook,
} from "lucide-react";

import { Card } from "../../../components/ui/card";
import { cn } from "../../../lib/utils";
import { useWorkspace } from "../../../lib/workspace/workspace-context";
import { useWorkspaceExperience } from "../../../lib/workspace/use-workspace-experience";
import { AttendanceSettingsView } from "../../attendance";
import { SettingsView as FinanceSettingsView } from "../../finance";
import { LaundrySettingsView } from "../../laundry/LaundrySettingsView";
import { BusinessSettingsCard } from "../../onboarding/components/BusinessSettingsCard";
import { ModuleManagementView } from "../../onboarding/components/ModuleManagementView";
import { WhatsAppSettingsModule } from "../../whatsapp-connections/WhatsAppSettingsModule";
import { WhatsAppNotifications } from "./WhatsAppNotifications";
import { WorkspaceMembersCard } from "../../workspace-members";
import { useSettingsOrchestration } from "../hooks/useSettingsOrchestration";
import {
  getVisibleSettingsTabs,
  resolveActiveSettingsTab,
  type SettingsTabId,
  type SettingsTabMeta,
} from "../settings-tabs";
import { CustomFieldsSettingsCard } from "./CustomFieldsSettingsCard";
import { InvoiceSettingsCard } from "./InvoiceSettingsCard";
import { MetaCredentialsCard } from "./MetaCredentialsCard";
import { OperatorProfileCard } from "./OperatorProfileCard";
import { SecurityCredentialsCard } from "./SecurityCredentialsCard";
import { SettingsHeader } from "./SettingsHeader";

export type { SettingsTabId, SettingsTabMeta };
export { getVisibleSettingsTabs, resolveActiveSettingsTab };

const TAB_ICONS: Record<SettingsTabId, typeof User> = {
  account: User,
  business: Boxes,
  whatsapp: Smartphone,
  "whatsapp-notifications": MessageSquare,
  team: Users,
  billing: FileText,
  attendance: Clock,
  laundry: Shirt,
  finance: Landmark,
  advanced: Sliders,
};

const DEVELOPER_SHORTCUTS = [
  {
    href: "/webhooks",
    icon: Webhook,
    label: "Webhooks",
    description: "Check Meta webhook connection and incoming event status.",
  },
  {
    href: "/logs/api",
    icon: ScrollText,
    label: "API Logs",
    description: "Inspect outbound WhatsApp and backend request logs.",
  },
  {
    href: "/logs/webhooks",
    icon: FileJson,
    label: "Webhook Logs",
    description: "Review raw incoming webhook payloads and failures.",
  },
  {
    href: "/message-studio",
    icon: MessageSquare,
    label: "Message Studio",
    description: "Developer tool to test WhatsApp API payloads.",
  },
];

export const SettingsHubShell: React.FC = () => {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user } = useWorkspace();
  const isPlatformAdmin =
    user?.platformRole === "SUPER_ADMIN" || user?.platformRole === "SUB_ADMIN";
  const { canManage, enabledModuleKeys, activeBusinessName, onboardingLoading } =
    useWorkspaceExperience();
  const { profile, security, meta } = useSettingsOrchestration({
    canManageMeta: canManage && isPlatformAdmin,
  });

  const visibleTabs = useMemo(
    () => getVisibleSettingsTabs({ canManage, enabledModuleKeys }),
    [canManage, enabledModuleKeys],
  );

  const requestedTab = searchParams.get("tab");
  const activeTab = resolveActiveSettingsTab(requestedTab, visibleTabs, canManage);

  const selectTab = (tabId: SettingsTabId) => {
    router.replace(`/settings?tab=${tabId}`, { scroll: false });
  };

  return (
    <div className="space-y-4">
      <SettingsHeader businessName={activeBusinessName} />

      <div className="grid gap-4 lg:grid-cols-[240px_minmax(0,1fr)] lg:items-start">
        <nav
          aria-label="Settings sections"
          className="flex gap-1.5 overflow-x-auto rounded-lg border border-[#E4E4E7] bg-white p-2 dark:border-[#24272A] dark:bg-[#121416] lg:flex-col"
        >
          {visibleTabs.map((tab) => {
            const Icon = TAB_ICONS[tab.id];
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                aria-current={active ? "page" : undefined}
                onClick={() => selectTab(tab.id)}
                className={cn(
                  "flex shrink-0 items-start gap-2.5 rounded-md px-3 py-2 text-left transition-colors",
                  active
                    ? "bg-[#EDF8F3] text-[#176B4D] dark:bg-[#15271F] dark:text-[#63B592]"
                    : "text-[#52525B] hover:bg-[#F4F4F5] hover:text-foreground dark:text-[#A7ABAF] dark:hover:bg-[#191C1E]",
                )}
              >
                <Icon className="mt-0.5 h-4 w-4 shrink-0" />
                <div className="min-w-0">
                  <div className="text-xs font-semibold whitespace-nowrap lg:whitespace-normal">
                    {tab.label}
                  </div>
                  <div className="hidden text-[11px] text-muted-foreground lg:block">
                    {tab.hint}
                  </div>
                </div>
              </button>
            );
          })}
        </nav>

        <div className="min-w-0 space-y-4">
          {activeTab === "account" ? (
            <div className="grid gap-4 lg:grid-cols-2">
              <OperatorProfileCard profile={profile} />
              <SecurityCredentialsCard security={security} />
            </div>
          ) : null}

          {!onboardingLoading && !canManage && activeTab !== "account" ? (
            <Card className="p-6 text-xs text-muted-foreground">
              Only workspace owners or admins can view or update business settings.
            </Card>
          ) : null}

          {canManage && activeTab === "business" ? (
            <div className="space-y-4">
              <BusinessSettingsCard />
              <Card className="p-5">
                <ModuleManagementView embedded />
              </Card>
            </div>
          ) : null}

          {canManage && activeTab === "whatsapp" ? (
            <div className="space-y-4">
              <WhatsAppSettingsModule />
            </div>
          ) : null}

          {canManage && activeTab === "whatsapp-notifications" ? <WhatsAppNotifications /> : null}
          {canManage && activeTab === "team" ? <WorkspaceMembersCard /> : null}

          {canManage && activeTab === "billing" ? <InvoiceSettingsCard /> : null}

          {canManage && activeTab === "attendance" ? <AttendanceSettingsView /> : null}

          {canManage && activeTab === "laundry" ? <LaundrySettingsView showStageNav={false} /> : null}

          {canManage && activeTab === "finance" ? <FinanceSettingsView /> : null}

          {canManage && activeTab === "advanced" ? (
            <div className="space-y-4">
              {isPlatformAdmin ? <MetaCredentialsCard meta={meta} /> : null}
              <CustomFieldsSettingsCard />

              <Card className="space-y-3 p-5">
                <div>
                  <h2 className="text-sm font-semibold text-foreground">Developer &amp; Diagnostic Tools</h2>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    Technical logs and payload tools for troubleshooting integrations.
                  </p>
                </div>
                <div className="grid gap-2.5 sm:grid-cols-2">
                  {DEVELOPER_SHORTCUTS.map((tool) => {
                    const ToolIcon = tool.icon;
                    return (
                      <Link
                        key={tool.href}
                        href={tool.href}
                        className="flex items-start justify-between gap-3 rounded-lg border border-border bg-background p-3 transition-colors hover:border-[#176B4D] hover:bg-[#EDF8F3]/40 dark:hover:bg-[#15271F]/40"
                      >
                        <div className="flex items-start gap-2.5">
                          <ToolIcon className="mt-0.5 h-4 w-4 shrink-0 text-[#176B4D] dark:text-[#63B592]" />
                          <div>
                            <div className="text-xs font-semibold text-foreground">{tool.label}</div>
                            <p className="mt-0.5 text-[11px] text-muted-foreground">{tool.description}</p>
                          </div>
                        </div>
                        <ExternalLink className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                      </Link>
                    );
                  })}
                </div>
              </Card>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
};
