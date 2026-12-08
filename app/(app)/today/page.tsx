"use client";

import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  Bot,
  CalendarClock,
  CheckCircle2,
  CreditCard,
  Inbox,
  MessageSquareText,
  Plus,
  RefreshCw,
  Settings,
  ShoppingBag,
  Sparkles,
  Users,
} from "lucide-react";

import { WorkspaceSwitcher } from "../../../components/layout/workspace-switcher";
import { Button } from "../../../components/ui/button";
import { Card } from "../../../components/ui/card";
import { useDashboardSummaryQuery } from "../../../features/search";
import { useLaundryDashboard } from "../../../features/laundry/laundry.queries";
import { useWorkspaceDefaultCurrency } from "../../../lib/workspace/use-workspace-currency";
import { useWorkspaceExperience } from "../../../lib/workspace/use-workspace-experience";
import { useWorkspace } from "../../../lib/workspace/workspace-context";

export default function TodayPage() {
  const dashboardQuery = useDashboardSummaryQuery();
  const { activeMembership } = useWorkspace();
  const { symbol } = useWorkspaceDefaultCurrency();
  const {
    activeBusinessName,
    onboarding,
    canManage,
    copy,
    isModuleEnabled,
    modulesConfirmed,
    modulesLoading,
    modulesError,
    refetchModules,
    onboardingLoading,
    hasConnectedWhatsApp,
    isWhatsAppStatusKnown,
    isClinicWorkspace,
    primaryActionLabel,
    primaryActionHref,
    thirdDestination,
    unsupportedWorkflow,
  } = useWorkspaceExperience();
  const laundryEnabled = isModuleEnabled("laundry");
  const laundryDashboardQuery = useLaundryDashboard(laundryEnabled);

  const isLoading = modulesLoading || onboardingLoading || dashboardQuery.isPending;

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Card className="p-8 text-center">
          <RefreshCw className="mx-auto h-6 w-6 animate-spin text-[#176B4D]" />
          <p className="mt-3 text-sm text-muted-foreground">{copy.today.loading}</p>
        </Card>
      </div>
    );
  }

  if (dashboardQuery.isError || modulesError) {
    return (
      <Card className="p-6">
        <div className="flex items-start gap-3">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
          <div>
            <p className="text-sm font-medium text-foreground">{copy.today.loadError}</p>
            <Button
              className="mt-4"
              onClick={() => {
                void dashboardQuery.refetch();
                void refetchModules();
              }}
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

  const data = dashboardQuery.data?.data;
  const awaitingReply = data?.inbox.awaitingBusinessReply ?? 0;
  const unreadChats = data?.snapshot.unreadConversations ?? 0;
  const overdueTasks = data?.tasks.overdue ?? 0;
  const dueTodayTasks = data?.tasks.dueToday ?? 0;
  const pendingOrders = data?.commerce?.pendingOrdersCount ?? 0;
  const overdueInvoices = data?.commerce?.overdueInvoicesCount ?? 0;
  const todayRevenue = data?.commerce?.todayRevenue ?? 0;

  const hasSales = modulesConfirmed && isModuleEnabled("sales");
  const hasFinance = modulesConfirmed && isModuleEnabled("finance");
  const canViewBilling =
    (hasFinance || hasSales) &&
    (!isClinicWorkspace || canManage) &&
    activeMembership?.role !== "viewer";

  const waitingForHumanThreads = (data?.hotThreads ?? []).filter((t) => {
    const mode = t.conversation.aiMode || t.conversation.metadata?.aiMode;
    return mode === "AI_PAUSED" || mode === "HUMAN_ONLY";
  });

  const hasActionItems =
    (hasConnectedWhatsApp && (awaitingReply > 0 || unreadChats > 0)) ||
    waitingForHumanThreads.length > 0 ||
    dueTodayTasks > 0 ||
    overdueTasks > 0 ||
    (hasSales && pendingOrders > 0) ||
    (canViewBilling && overdueInvoices > 0);

  return (
    <div className="space-y-5">
      {/* Header & Workspace Switcher + Primary Action */}
      <section className="rounded-xl border border-[#E4E4E7] bg-white p-5 shadow-subtle dark:border-[#292C2F] dark:bg-[#121416]">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="min-w-0 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                {activeBusinessName}
              </span>
              {isWhatsAppStatusKnown ? (
                hasConnectedWhatsApp ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-[#EDF8F3] px-2.5 py-0.5 text-xs font-semibold text-[#176B4D] dark:border-[#24483A] dark:bg-[#13251E] dark:text-[#359B76]">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#176B4D] dark:bg-[#359B76]" />
                    WhatsApp Ready
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E4E4E7] bg-[#FAFAFA] px-2.5 py-0.5 text-xs font-medium text-[#52525B] dark:border-[#303438] dark:bg-[#17191B] dark:text-[#A1A1AA]">
                    {copy.today.manualModeTitle}
                  </span>
                )
              ) : null}
            </div>

            <h1 className="text-2xl font-semibold tracking-tight text-foreground">
              {copy.today.title}
            </h1>
            <p className="text-xs text-muted-foreground">{copy.today.subtitle}</p>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="min-w-[200px]">
              <WorkspaceSwitcher compact />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Link href={primaryActionHref}>
                <Button size="md" type="button" variant="primary">
                  <Plus className="mr-1.5 h-4 w-4" />
                  {primaryActionLabel}
                </Button>
              </Link>
              <Link href="/tasks">
                <Button size="sm" type="button" variant="secondary">
                  <CalendarClock className="mr-1.5 h-3.5 w-3.5" />
                  {copy.actions.remindMe}
                </Button>
              </Link>
              <Link href="/contacts">
                <Button size="sm" type="button" variant="ghost">
                  <Users className="mr-1.5 h-3.5 w-3.5" />
                  {copy.nav.customers}
                </Button>
              </Link>
            </div>
          </div>
        </div>

        {/* Onboarding prompt for owners/admins */}
        {canManage && !onboarding ? (
          <div className="mt-4 flex flex-col gap-2 rounded-lg border border-emerald-200 bg-[#EDF8F3]/70 p-3.5 sm:flex-row sm:items-center sm:justify-between dark:border-[#24483A] dark:bg-[#13251E]">
            <div className="flex items-start gap-2.5">
              <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-[#176B4D] dark:text-[#63B592]" />
              <p className="text-xs font-medium text-foreground">
                Personalize NiWa for your business type and language in under a minute.
              </p>
            </div>
            <Link href="/onboarding">
              <Button size="sm" type="button" variant="primary">
                {copy.actions.setupBusiness}
                <ArrowRight className="ml-1.5 h-3.5 w-3.5" />
              </Button>
            </Link>
          </div>
        ) : null}

        {/* Optional WhatsApp non-blocking banner */}
        {isWhatsAppStatusKnown && !hasConnectedWhatsApp ? (
          <div className="mt-3 flex flex-col gap-2 rounded-lg border border-[#E4E4E7] bg-[#FAFAFA] px-3.5 py-2.5 sm:flex-row sm:items-center sm:justify-between dark:border-[#24272A] dark:bg-[#17191B]">
            <p className="text-xs text-muted-foreground">{copy.today.manualModeDesc}</p>
            {canManage ? (
              <Link className="shrink-0 text-xs font-semibold text-[#176B4D] hover:underline dark:text-[#63B592]" href="/settings">
                {copy.actions.connectWhatsapp} →
              </Link>
            ) : null}
          </div>
        ) : null}

        {/* Honest notice when industry preset workflow awaits backend */}
        {unsupportedWorkflow ? (
          <div className="mt-3 rounded-lg border border-amber-200 bg-amber-50/70 px-3.5 py-2.5 text-xs text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">
            <strong>{unsupportedWorkflow.expectedTabLabel}</strong> ({unsupportedWorkflow.expectedPrimaryAction}) is not yet available in this workspace backend. You can manage customers, chats, and reminders manually in the meantime.
          </div>
        ) : null}
      </section>

      {/* Actionable Queues */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {hasConnectedWhatsApp ? (
          <Link className="block" href="/inbox">
            <Card className="h-full p-4 transition-colors hover:border-[#176B4D]">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-muted-foreground">
                  {copy.today.unansweredChats}
                </span>
                <Inbox className="h-4 w-4 text-[#176B4D]" />
              </div>
              <p className="mt-2 text-2xl font-semibold text-foreground">{awaitingReply}</p>
              <p className="mt-1 text-xs text-muted-foreground">
                {unreadChats} unread · {copy.actions.reply} →
              </p>
            </Card>
          </Link>
        ) : null}

        <Link className="block" href="/tasks">
          <Card className="h-full p-4 transition-colors hover:border-[#176B4D]">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-muted-foreground">
                {copy.today.followUpsDue}
              </span>
              <CalendarClock className="h-4 w-4 text-[#176B4D]" />
            </div>
            <p className="mt-2 text-2xl font-semibold text-foreground">
              {dueTodayTasks + overdueTasks}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              {overdueTasks > 0 ? `${overdueTasks} overdue` : "On schedule"}
            </p>
          </Card>
        </Link>

        {hasSales ? (
          <Link className="block" href={thirdDestination?.href ?? "/sales/orders"}>
            <Card className="h-full p-4 transition-colors hover:border-[#176B4D]">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-muted-foreground">
                  {copy.today.pendingOrders}
                </span>
                <ShoppingBag className="h-4 w-4 text-[#176B4D]" />
              </div>
              <p className="mt-2 text-2xl font-semibold text-foreground">{pendingOrders}</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Today: {symbol}
                {todayRevenue.toLocaleString()}
              </p>
            </Card>
          </Link>
        ) : null}

        {canViewBilling ? (
          <Link className="block" href={hasFinance ? "/finance/receivables" : "/sales/invoices"}>
            <Card className="h-full p-4 transition-colors hover:border-[#176B4D]">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-muted-foreground">
                  {copy.today.overduePayments}
                </span>
                <CreditCard className="h-4 w-4 text-[#176B4D]" />
              </div>
              <p className="mt-2 text-2xl font-semibold text-foreground">{overdueInvoices}</p>
              <p className="mt-1 text-xs text-muted-foreground">Review due invoices →</p>
            </Card>
          </Link>
        ) : null}
      </div>

      {/* Laundry Today summary when Laundry module is enabled */}
      {laundryEnabled && laundryDashboardQuery.data?.counts ? (
        <Card className="p-5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-foreground">Laundry Operations Today</h2>
            <Link className="text-xs font-medium text-[#176B4D] hover:underline" href="/laundry/orders">
              Open Laundry →
            </Link>
          </div>
          <div className="mt-3 grid grid-cols-2 md:grid-cols-5 gap-3 text-xs">
            <div className="rounded border p-2.5">
              <div className="text-muted-foreground">Pickups Scheduled</div>
              <div className="text-lg font-semibold">{laundryDashboardQuery.data.counts.scheduledPickups}</div>
            </div>
            <div className="rounded border p-2.5">
              <div className="text-muted-foreground">Deliveries Active</div>
              <div className="text-lg font-semibold">{laundryDashboardQuery.data.counts.readyDeliveries}</div>
            </div>
            <div className="rounded border p-2.5">
              <div className="text-muted-foreground">Urgent Open</div>
              <div className="text-lg font-semibold text-amber-600">{laundryDashboardQuery.data.counts.urgentOpen}</div>
            </div>
            <div className="rounded border p-2.5">
              <div className="text-muted-foreground">Overdue</div>
              <div className="text-lg font-semibold text-red-600">{laundryDashboardQuery.data.counts.overdue}</div>
            </div>
            <div className="rounded border p-2.5">
              <div className="text-muted-foreground">Exceptions</div>
              <div className="text-lg font-semibold">{laundryDashboardQuery.data.counts.exceptions}</div>
            </div>
          </div>
        </Card>
      ) : null}

      {/* Waiting for human handoff queue */}
      {waitingForHumanThreads.length > 0 ? (
        <Card className="p-5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Bot className="h-4 w-4 text-amber-600" />
              <h2 className="text-sm font-semibold text-foreground">
                {copy.today.waitingForHuman} ({waitingForHumanThreads.length})
              </h2>
            </div>
            <Link className="text-xs font-medium text-[#176B4D] hover:underline" href="/inbox">
              Open {copy.nav.chats} →
            </Link>
          </div>
          <ul className="mt-3 divide-y divide-border">
            {waitingForHumanThreads.slice(0, 5).map(({ contact, conversation }) => {
              const displayName = isClinicWorkspace
                ? contact?.displayName || "Patient"
                : contact?.displayName || contact?.profileName || contact?.phoneNumber || "Customer";
              const preview = isClinicWorkspace
                ? "Requires staff attention"
                : conversation.lastMessageText || "Waiting for human reply";
              return (
                <li
                  className="flex items-center justify-between gap-3 py-2.5"
                  key={conversation._id}
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-foreground">{displayName}</p>
                    <p className="truncate text-xs text-muted-foreground">{preview}</p>
                  </div>
                  <Link href={`/inbox?conversationId=${encodeURIComponent(conversation._id)}`}>
                    <Button size="sm" type="button" variant="secondary">
                      <MessageSquareText className="mr-1.5 h-3.5 w-3.5" />
                      {copy.actions.takeOver}
                    </Button>
                  </Link>
                </li>
              );
            })}
          </ul>
        </Card>
      ) : null}

      {/* Empty Today state */}
      {!hasActionItems ? (
        <Card className="p-6 text-center">
          <CheckCircle2 className="mx-auto h-7 w-7 text-[#176B4D]" />
          <h2 className="mt-2 text-base font-semibold text-foreground">{copy.today.emptyTitle}</h2>
          <p className="mt-1 text-xs text-muted-foreground">{copy.today.emptyDesc}</p>
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
            <Link href={primaryActionHref}>
              <Button size="sm" type="button" variant="primary">
                <Plus className="mr-1.5 h-3.5 w-3.5" />
                {primaryActionLabel}
              </Button>
            </Link>
            {canManage ? (
              <Link href="/onboarding">
                <Button size="sm" type="button" variant="secondary">
                  <Settings className="mr-1.5 h-3.5 w-3.5" />
                  {copy.actions.reviewSetup}
                </Button>
              </Link>
            ) : null}
          </div>
        </Card>
      ) : null}
    </div>
  );
}
