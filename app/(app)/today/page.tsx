"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import {
  AlertCircle,
  ArrowRight,
  Bot,
  Calendar,
  CalendarClock,
  CheckCircle2,
  MessageSquareText,
  Plus,
  RefreshCw,
  Settings,
  Sparkles,
  Users,
} from "lucide-react";

import { WorkspaceSwitcher } from "../../../components/layout/workspace-switcher";
import { Button } from "../../../components/ui/button";
import { Card } from "../../../components/ui/card";
import { SalesTrendChart, OrdersTrendChart } from "../../../features/dashboard/components/DashboardCharts";
import {
  KpiCard,
  LowStockFulfilmentCard,
  NeedsAttentionCard,
  RecentRecordsCard,
  TodaysWorkCard,
  TopBreakdownCard,
} from "../../../features/dashboard/components/DashboardWidgets";
import {
  buildCrmDashboardModel,
  buildDateRangeWindow,
  buildLaundryDashboardModel,
  buildRetailDashboardModel,
  buildSalonDashboardModel,
  formatCurrencyValue,
  resolveDashboardKind,
  type DashboardPeriod,
  type KpiCardData,
} from "../../../features/dashboard/dashboard-view-model";
import { useDealsQuery } from "../../../features/deals/deal.queries";
import {
  listLaundryOrders,
  listPickupDeliveryVisits,
  type LaundryOrder,
  type PickupDeliveryVisit,
} from "../../../features/laundry/laundry-api";
import { useLaundryDashboard } from "../../../features/laundry/laundry.queries";
import { useLeadsQuery } from "../../../features/leads/lead.queries";
import { useDashboardSummaryQuery } from "../../../features/search";
import { getInventoryLevels } from "../../../lib/api/inventory-api";
import { queryKeys } from "../../../lib/api/query-keys";
import { getInvoices, getPayments, getSalesOrders } from "../../../lib/api/sales-api";
import { useWorkspaceDefaultCurrency } from "../../../lib/workspace/use-workspace-currency";
import { useWorkspaceExperience } from "../../../lib/workspace/use-workspace-experience";
import { RentalToday } from "../vehicle-rentals/rental-today";
import { useWorkspace } from "../../../lib/workspace/workspace-context";
import { salonApi } from "../../../features/salon/salon-api";

export default function TodayPage() {
  const experience = useWorkspaceExperience();
  if (experience.onboarding?.businessTypeId === "vehicle_rentals") {
    const id = experience.activeWorkspaceId;
    if (!id || !experience.modulesConfirmed || !experience.isModuleEnabled("vehicle_rentals"))
      return <p>Rental work is unavailable.</p>;
    return <RentalToday key={id} workspace={id} canBook={experience.canBook} />;
  }
  return <StandardToday experience={experience} />;
}

function StandardToday({ experience }: { experience: ReturnType<typeof useWorkspaceExperience> }) {
  const { activeWorkspaceId, activeMembership } = useWorkspace();
  const { symbol } = useWorkspaceDefaultCurrency();
  const {
    activeBusinessName,
    onboarding,
    canManage,
    copy,
    enabledModuleKeys,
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
    unsupportedWorkflow,
  } = experience;

  const [period, setPeriod] = useState<DashboardPeriod>("month");
  const [customStart, setCustomStart] = useState<string>("");
  const [customEnd, setCustomEnd] = useState<string>("");
  const [activeWorkTab, setActiveWorkTab] = useState<string>("");

  const dashboardKind = useMemo(
    () =>
      resolveDashboardKind({
        businessTypeId: onboarding?.businessTypeId,
        enabledModuleKeys,
        isConfirmed: modulesConfirmed,
      }),
    [onboarding?.businessTypeId, enabledModuleKeys, modulesConfirmed],
  );

  const hasSales = modulesConfirmed && isModuleEnabled("sales");
  const hasFinance = modulesConfirmed && isModuleEnabled("finance");
  const hasInventory = modulesConfirmed && isModuleEnabled("inventory");
  const hasLaundry = modulesConfirmed && isModuleEnabled("laundry");
  const hasSalon = modulesConfirmed && isModuleEnabled("salon");
  const hasCrm = modulesConfirmed && isModuleEnabled("crm");

  const canViewBilling =
    (hasFinance || hasSales) &&
    (!isClinicWorkspace || canManage) &&
    activeMembership?.role !== "viewer";

  const dashboardQuery = useDashboardSummaryQuery();
  const laundryDashboardQuery = useLaundryDashboard(dashboardKind === "laundry" && hasLaundry);

  const laundryOrdersQuery = useQuery({
    queryKey: queryKeys.laundry.orders(activeWorkspaceId, { limit: 100 }),
    queryFn: () => listLaundryOrders({ limit: 100 }),
    enabled: Boolean(activeWorkspaceId && dashboardKind === "laundry" && hasLaundry),
  });

  const visitsQuery = useQuery({
    queryKey: queryKeys.pickupDelivery.visits(activeWorkspaceId, { limit: 50 }),
    queryFn: () => listPickupDeliveryVisits({ limit: 50 }),
    enabled: Boolean(activeWorkspaceId && dashboardKind === "laundry" && hasLaundry),
  });

  const salesOrdersQuery = useQuery({
    queryKey: ["dashboard", activeWorkspaceId, "salesOrders"],
    queryFn: () => getSalesOrders({ limit: 100 }),
    enabled: Boolean(activeWorkspaceId && hasSales && (dashboardKind === "retail" || dashboardKind === "laundry")),
  });

  const invoicesQuery = useQuery({
    queryKey: ["dashboard", activeWorkspaceId, "invoices"],
    queryFn: () => getInvoices({ limit: 100 }),
    enabled: Boolean(activeWorkspaceId && canViewBilling && hasSales && (dashboardKind === "retail" || dashboardKind === "laundry" || dashboardKind === "salon")),
  });

  const paymentsQuery = useQuery({
    queryKey: ["dashboard", activeWorkspaceId, "payments"],
    queryFn: () => getPayments({ limit: 100 }),
    enabled: Boolean(activeWorkspaceId && canViewBilling && hasSales && (dashboardKind === "retail" || dashboardKind === "laundry" || dashboardKind === "salon")),
  });

  const salonApptsQuery = useQuery({
    queryKey: ["dashboard", activeWorkspaceId, "salonAppts"],
    queryFn: () => salonApi.listAppointments({ limit: 100 }),
    enabled: Boolean(activeWorkspaceId && dashboardKind === "salon" && hasSalon),
  });

  const salonSettingsQuery = useQuery({
    queryKey: ["dashboard", activeWorkspaceId, "salonSettings"],
    queryFn: salonApi.getSettings,
    enabled: Boolean(activeWorkspaceId && dashboardKind === "salon" && hasSalon),
  });

  const inventoryLevelsQuery = useQuery({
    queryKey: ["dashboard", activeWorkspaceId, "inventoryLevels"],
    queryFn: () => getInventoryLevels({ limit: 20 }),
    enabled: Boolean(activeWorkspaceId && hasInventory && dashboardKind === "retail"),
  });

  const leadsQuery = useLeadsQuery(
    { limit: 100 },
    { enabled: Boolean(activeWorkspaceId && hasCrm && dashboardKind === "crm") },
  );

  const dealsQuery = useDealsQuery(
    undefined,
    { enabled: Boolean(activeWorkspaceId && hasCrm && dashboardKind === "crm") },
  );

  const dateWindow = useMemo(
    () => buildDateRangeWindow(period, new Date(), customStart, customEnd),
    [period, customStart, customEnd],
  );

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
  const salesOrders = salesOrdersQuery.data?.data ?? [];
  const invoices = invoicesQuery.data?.data ?? [];
  const payments = paymentsQuery.data?.data ?? [];
  const inventoryLevels = inventoryLevelsQuery.data?.data ?? [];
  const laundryOrders: LaundryOrder[] = laundryOrdersQuery.data?.items ?? [];
  const visits: PickupDeliveryVisit[] = visitsQuery.data?.items ?? [];
  const leads = leadsQuery.data ?? [];
  const deals = dealsQuery.data ?? [];

  const waitingForHumanThreads = (data?.hotThreads ?? []).filter((t) => {
    const mode = t.conversation.aiMode || t.conversation.metadata?.aiMode;
    return mode === "AI_PAUSED" || mode === "HUMAN_ONLY";
  });

  const todayFormatted = new Intl.DateTimeFormat("en-IN", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date());

  const laundryModel =
    dashboardKind === "laundry"
      ? buildLaundryDashboardModel({
          window: dateWindow,
          symbol,
          summary: data,
          salesOrders,
          invoices,
          payments,
          laundryOrders,
          visits,
          laundryCounts: laundryDashboardQuery.data?.counts,
          hasConnectedWhatsApp,
        })
      : null;

  const retailModel =
    dashboardKind === "retail"
      ? buildRetailDashboardModel({
          window: dateWindow,
          symbol,
          summary: data,
          salesOrders,
          invoices,
          payments,
          inventoryLevels,
          hasInventory,
          hasConnectedWhatsApp,
        })
      : null;

  const crmModel =
    dashboardKind === "crm"
      ? buildCrmDashboardModel({
          window: dateWindow,
          symbol,
          summary: data,
          leads,
          deals,
          hasConnectedWhatsApp,
        })
      : null;

  const salonModel =
    dashboardKind === "salon"
      ? buildSalonDashboardModel({
          window: dateWindow,
          symbol,
          summary: data,
          invoices,
          payments,
          appointments: salonApptsQuery.data?.items ?? [],
          readiness: salonSettingsQuery.data?.readiness ?? null,
          hasConnectedWhatsApp,
        })
      : null;

  const activeModel = laundryModel ?? salonModel ?? retailModel ?? crmModel;
  const daysInWindow = Math.max(1, dateWindow.buckets.length);

  const operationsKpis: KpiCardData[] = [
    {
      id: "chats",
      label: copy.today.unansweredChats,
      value: String(data?.inbox.awaitingBusinessReply ?? 0),
      subtitle: `${data?.snapshot.unreadConversations ?? 0} unread`,
      icon: "chats",
      href: "/inbox",
    },
    {
      id: "tasks",
      label: copy.today.followUpsDue,
      value: String((data?.tasks.dueToday ?? 0) + (data?.tasks.overdue ?? 0)),
      subtitle: (data?.tasks.overdue ?? 0) > 0 ? `${data?.tasks.overdue} overdue` : "On schedule",
      badgeTone: (data?.tasks.overdue ?? 0) > 0 ? "warning" : "success",
      icon: "tasks",
      href: "/tasks",
    },
    {
      id: "contacts",
      label: copy.nav.customers,
      value: String(data?.snapshot.contactsTotal ?? 0),
      subtitle: "Active contacts",
      icon: "leads",
      href: "/contacts",
    },
    {
      id: "messages",
      label: "Messages today",
      value: String(data?.snapshot.messagesToday ?? 0),
      subtitle: `${data?.snapshot.openConversations ?? 0} open chats`,
      icon: "payments",
      href: "/inbox",
    },
  ];

  const kpis = activeModel ? activeModel.kpis : operationsKpis;
  const resolvedWorkTab =
    activeModel?.workTabs.some((t) => t.key === activeWorkTab)
      ? activeWorkTab
      : activeModel?.workTabs[0]?.key ?? "";

  return (
    <div className="space-y-4">
      {/* Top Header */}
      <header className="flex flex-col gap-3 rounded-xl border border-[#E2E8F0] bg-white p-4 shadow-subtle lg:flex-row lg:items-center lg:justify-between dark:border-[#292C2F] dark:bg-[#121416]">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-bold tracking-tight text-foreground">
              {copy.today.title}
            </h1>
            <span className="text-xs text-muted-foreground">{todayFormatted}</span>
            <span className="inline-flex items-center rounded-full bg-[#F1F5F9] px-2.5 py-0.5 text-[11px] font-medium text-muted-foreground dark:bg-[#1E2226]">
              {activeBusinessName}
            </span>
            {isWhatsAppStatusKnown ? (
              hasConnectedWhatsApp ? (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-[#EDF8F3] px-2.5 py-0.5 text-[11px] font-semibold text-[#176B4D] dark:border-[#24483A] dark:bg-[#13251E] dark:text-[#359B76]">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#176B4D] dark:bg-[#359B76]" />
                  WhatsApp Ready
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E4E4E7] bg-[#FAFAFA] px-2.5 py-0.5 text-[11px] font-medium text-[#52525B] dark:border-[#303438] dark:bg-[#17191B] dark:text-[#A1A1AA]">
                  {copy.today.manualModeTitle}
                </span>
              )
            ) : null}
          </div>
          <p className="text-xs text-muted-foreground">{copy.today.subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="min-w-[190px]">
            <WorkspaceSwitcher compact />
          </div>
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
          <Link href={primaryActionHref}>
            <Button size="md" type="button" variant="primary">
              <Plus className="mr-1.5 h-4 w-4" />
              {primaryActionLabel}
            </Button>
          </Link>
        </div>
      </header>

      {/* Onboarding / WhatsApp / Unsupported Workflow Notices */}
      {canManage && !onboarding ? (
        <div className="flex flex-col gap-2 rounded-xl border border-emerald-200 bg-[#EDF8F3]/80 p-3.5 sm:flex-row sm:items-center sm:justify-between dark:border-[#24483A] dark:bg-[#13251E]">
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

      {isWhatsAppStatusKnown && !hasConnectedWhatsApp ? (
        <div className="flex flex-col gap-2.5 rounded-xl border border-emerald-200/80 bg-gradient-to-r from-emerald-50 via-teal-50/60 to-white px-4 py-3 sm:flex-row sm:items-center sm:justify-between dark:border-emerald-900/50 dark:from-emerald-950/40 dark:via-teal-950/20 dark:to-[#121416]">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-100 text-emerald-700 dark:bg-emerald-950/80 dark:text-emerald-300">
              <MessageSquareText className="h-4 w-4" />
            </span>
            <p className="text-xs font-medium text-foreground">{copy.today.manualModeDesc}</p>
          </div>
          {canManage ? (
            <Link
              className="inline-flex shrink-0 items-center gap-1 rounded-full bg-primary px-3.5 py-1.5 text-xs font-semibold text-primary-foreground shadow-xs transition-colors hover:bg-primary-hover"
              href="/settings?tab=whatsapp"
            >
              {copy.actions.connectWhatsapp} →
            </Link>
          ) : null}
        </div>
      ) : null}

      {unsupportedWorkflow ? (
        <div className="rounded-xl border border-amber-200 bg-amber-50/70 px-4 py-2.5 text-xs text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">
          <strong>{unsupportedWorkflow.expectedTabLabel}</strong> ({unsupportedWorkflow.expectedPrimaryAction}) is not yet available in this workspace backend. You can manage customers, chats, and reminders manually in the meantime.
        </div>
      ) : null}

      {/* Shared Date Filter Bar */}
      <section aria-label="Date range filter" className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div
            aria-label="Period selector"
            className="inline-flex items-center gap-1 rounded-lg border border-[#E2E8F0] bg-white p-1 dark:border-[#292C2F] dark:bg-[#121416]"
            role="group"
          >
            {(
              [
                { key: "today", label: "Today" },
                { key: "week", label: "This week" },
                { key: "month", label: "This month" },
                { key: "custom", label: "Custom" },
              ] as const
            ).map((opt) => {
              const selected = period === opt.key;
              return (
                <button
                  aria-pressed={selected}
                  className={
                    selected
                      ? "rounded-md bg-[#E8F5F0] px-3 py-1 text-xs font-medium text-[#0B4632] dark:bg-[#13251E] dark:text-[#63B592]"
                      : "rounded-md px-3 py-1 text-xs font-medium text-muted-foreground hover:text-foreground"
                  }
                  key={opt.key}
                  onClick={() => setPeriod(opt.key)}
                  type="button"
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          {period === "custom" ? (
            <div className="flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1 text-xs dark:border-[#292C2F] dark:bg-[#121416]">
              <input
                aria-label="Start date"
                className="bg-transparent text-xs text-foreground outline-none"
                onChange={(e) => setCustomStart(e.target.value)}
                type="date"
                value={customStart}
              />
              <span className="text-muted-foreground">–</span>
              <input
                aria-label="End date"
                className="bg-transparent text-xs text-foreground outline-none"
                onChange={(e) => setCustomEnd(e.target.value)}
                type="date"
                value={customEnd}
              />
            </div>
          ) : null}
        </div>

        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <Calendar className="h-3.5 w-3.5" />
          <span className="font-medium text-foreground tabular-nums">{dateWindow.rangeLabel}</span>
          <span>({dateWindow.compareLabel})</span>
        </div>
      </section>

      {/* Four Equal KPI Cards */}
      <section aria-label="Key business metrics" className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {kpis.map((item) => (
          <KpiCard item={item} key={item.id} />
        ))}
      </section>

      {/* Side-by-Side Prominent Charts (for Sales / Laundry / CRM workspaces) */}
      {activeModel ? (
        <section aria-label="Business trends" className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <SalesTrendChart
            avgLabel={`Avg ${formatCurrencyValue(activeModel.salesTotal / daysInWindow, symbol)} / day`}
            points={activeModel.salesTrend}
            subtitle={
              dashboardKind === "crm"
                ? `Pipeline value in ${symbol} (${dateWindow.rangeLabel})`
                : dashboardKind === "salon"
                  ? `Daily money collected in ${symbol} (${dateWindow.rangeLabel})`
                  : `Daily invoiced sales in ${symbol} (${dateWindow.rangeLabel})`
            }
            symbol={symbol}
            title={dashboardKind === "crm" ? "Pipeline trend" : dashboardKind === "salon" ? "Money collected" : "Sales trend"}
            totalLabel={formatCurrencyValue(activeModel.salesTotal, symbol)}
          />
          <OrdersTrendChart
            avgLabel={`Avg ${(activeModel.ordersTotal / daysInWindow).toFixed(1)} / day`}
            points={activeModel.ordersTrend}
            subtitle={
              dashboardKind === "crm"
                ? `Daily new leads (${dateWindow.rangeLabel})`
                : dashboardKind === "salon"
                  ? `Daily visits & bookings (${dateWindow.rangeLabel})`
                  : `Daily order count (${dateWindow.rangeLabel})`
            }
            title={dashboardKind === "crm" ? "Leads trend" : dashboardKind === "salon" ? "Visits trend" : "Orders trend"}
            totalLabel={`${activeModel.ordersTotal} ${dashboardKind === "crm" ? "leads" : dashboardKind === "salon" ? "visits" : "orders"}`}
          />
        </section>
      ) : null}

      {/* Middle Row: Needs attention + Today's work */}
      {activeModel ? (
        <section aria-label="Operational tasks" className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <NeedsAttentionCard items={activeModel.attentionItems} />
          <TodaysWorkCard
            activeTabKey={resolvedWorkTab}
            firstColumnLabel={dashboardKind === "crm" ? "Lead / Deal" : "Customer"}
            onSelectTab={setActiveWorkTab}
            secondColumnLabel={dashboardKind === "crm" ? "Source / Value" : dashboardKind === "salon" ? "Stylist" : "Order"}
            statusStrip={activeModel.statusStrip}
            stripLabel={
              dashboardKind === "crm"
                ? `Leads created (${dateWindow.rangeLabel})`
                : dashboardKind === "salon"
                  ? `Visits (${dateWindow.rangeLabel})`
                  : `Orders created (${dateWindow.rangeLabel})`
            }
            tabs={activeModel.workTabs}
            thirdColumnLabel={dashboardKind === "crm" ? "Created" : dashboardKind === "salon" ? "Time" : "Due time"}
          />
        </section>
      ) : null}

      {/* Lower Section: Top services/products + Low stock or Recent orders */}
      {activeModel ? (
        <section aria-label="Breakdown and recent activity" className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <TopBreakdownCard
            items={activeModel.topBreakdown}
            title={activeModel.topBreakdownTitle}
            totalLabel={activeModel.topBreakdownTotalLabel}
          />
          {dashboardKind === "retail" && hasInventory && retailModel ? (
            <LowStockFulfilmentCard rows={retailModel.lowStockRows} />
          ) : (
            <RecentRecordsCard
              columns={
                dashboardKind === "crm"
                  ? ["Source", "Lead", "Detail", "Status", "Value"]
                  : dashboardKind === "salon"
                    ? ["Visit", "Customer", "Service", "Status", "Amount"]
                    : ["Order", "Customer", "Service", "Status", "Amount"]
              }
              rows={activeModel.recentOrdersRows}
              title={dashboardKind === "crm" ? "Recent leads" : dashboardKind === "salon" ? "Recent visits" : "Recent orders"}
              viewAllHref={
                dashboardKind === "laundry"
                  ? "/laundry/orders"
                  : dashboardKind === "salon"
                    ? "/salon"
                    : dashboardKind === "crm"
                      ? "/leads"
                      : "/sales/orders"
              }
            />
          )}
        </section>
      ) : null}

      {/* Waiting for human handoff queue */}
      {waitingForHumanThreads.length > 0 ? (
        <Card className="p-4">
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
                <li className="flex items-center justify-between gap-3 py-2.5" key={conversation._id}>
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

      {/* Empty / Operations fallback when no commerce/laundry/crm model is active */}
      {!activeModel ? (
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
