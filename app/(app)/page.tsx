"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Activity,
  ArrowRight,
  Bot,
  Boxes,
  Briefcase,
  CalendarClock,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock3,
  FileText,
  History,
  Layers,
  ListTodo,
  MapPin,
  MessageSquareText,
  Package,
  Receipt,
  Search,
  ShieldCheck,
  ShoppingBag,
  ShoppingCart,
  Sparkles,
  Tag,
  TrendingUp,
  Truck,
  UserCheck,
  Wallet,
} from "lucide-react";

import { Card } from "../../components/ui/card";
import { Button } from "../../components/ui/button";
import { useDashboardSummaryQuery } from "../../features/search";
import { useWorkspaceModules } from "../../lib/workspace/use-workspace-modules";
import { useWorkspaceDefaultCurrency } from "../../lib/workspace/use-workspace-currency";

export default function DashboardPage() {
  const dashboardQuery = useDashboardSummaryQuery();
  const { enabledModuleKeys, isModuleEnabled } = useWorkspaceModules();
  const { symbol } = useWorkspaceDefaultCurrency();
  const [showTelemetry, setShowTelemetry] = useState(true);

  const data = dashboardQuery.data?.data;
  const isLoading = dashboardQuery.isPending;

  const hasSales = isModuleEnabled("sales");
  const hasInventory = isModuleEnabled("inventory");
  const hasPurchasing = isModuleEnabled("purchasing");
  const hasFinance = isModuleEnabled("finance");

  if (dashboardQuery.isError) {
    return (
      <Card className="p-6">
        <p className="text-sm font-medium text-[hsl(var(--danger))]">
          Dashboard summary failed to load. Please try again.
        </p>
        <Button className="mt-4" onClick={() => void dashboardQuery.refetch()} type="button" variant="secondary">
          Retry dashboard
        </Button>
      </Card>
    );
  }

  // Messaging & CRM stats
  const unreadChats = data?.snapshot.unreadConversations ?? 0;
  const awaitingReply = data?.inbox.awaitingBusinessReply ?? 0;
  const expiringWindows = data?.inbox.expiringServiceWindows ?? 0;
  const overdueTasks = data?.tasks.overdue ?? 0;
  const dueTodayTasks = data?.tasks.dueToday ?? 0;

  // Commerce & Stock stats from backend summary
  const todayRevenue = data?.commerce?.todayRevenue ?? 0;
  const todayOrders = data?.commerce?.todayOrdersCount ?? 0;
  const pendingOrders = data?.commerce?.pendingOrdersCount ?? 0;
  const lowStockCount = data?.commerce?.lowStockCount ?? 0;
  const outOfStockCount = data?.commerce?.outOfStockCount ?? 0;
  const overdueInvoices = data?.commerce?.overdueInvoicesCount ?? 0;

  const totalActionItems =
    (unreadChats > 0 ? 1 : 0) +
    (expiringWindows > 0 ? 1 : 0) +
    (overdueTasks > 0 ? 1 : 0) +
    (outOfStockCount > 0 ? 1 : 0) +
    (pendingOrders > 0 ? 1 : 0) +
    (overdueInvoices > 0 ? 1 : 0);

  return (
    <div className="space-y-5">
      {/* 1. Header & Store Greeting with Quick Actions */}
      <section className="rounded-xl border border-[#E4E4E7] bg-white p-5 shadow-subtle dark:border-[#292C2F] dark:bg-[#121416]">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-[#EDF8F3] px-2.5 py-0.5 text-xs font-semibold text-[#176B4D] dark:border-[#24483A] dark:bg-[#13251E] dark:text-[#359B76]">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#176B4D] dark:bg-[#359B76]" />
                WhatsApp Ready
              </span>
              <span className="text-xs text-muted-foreground">
                {data?.metaAnalytics?.accountStatus ?? "Meta Cloud API Connected"}
              </span>
            </div>
            <h1 className="mt-2 text-2xl font-semibold tracking-tight text-foreground">
              Needs Your Attention Today
            </h1>
            <p className="mt-1 text-xs text-muted-foreground">
              Review today's sales, incoming customer chats, orders ready to ship, and stock alerts.
            </p>
          </div>

          {/* Non-Technical Quick Action Bar */}
          <div className="flex flex-wrap items-center gap-2">
            <Link href="/inbox">
              <Button aria-label="Open Inbox" size="sm" type="button" variant="primary">
                <MessageSquareText className="h-3.5 w-3.5" />
                Open Inbox
              </Button>
            </Link>
            {hasSales && (
              <Link href="/sales/orders">
                <Button size="sm" type="button" variant="secondary">
                  <ShoppingBag className="h-3.5 w-3.5" />
                  Orders
                </Button>
              </Link>
            )}
            {hasInventory && (
              <Link href="/inventory">
                <Button size="sm" type="button" variant="secondary">
                  <Boxes className="h-3.5 w-3.5" />
                  Stock
                </Button>
              </Link>
            )}
            <Link href="/crm/customer-360">
              <Button aria-label="Customer 360" size="sm" type="button" variant="secondary">
                <UserCheck className="h-3.5 w-3.5" />
                Customer 360
              </Button>
            </Link>
            <Link href="/search">
              <Button size="sm" type="button" variant="ghost">
                <Search className="h-3.5 w-3.5" />
                Search
              </Button>
            </Link>
          </div>
        </div>

        {/* 2. Morning Coffee: The 4 Big Business Vitals */}
        <div className="mt-5 grid gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
          {/* Card 1: Today's Sales */}
          <Link
            href={hasSales ? "/sales/orders" : "/inbox"}
            className="group flex flex-col justify-between rounded-xl border border-[#E4E4E7] bg-white p-4 transition-all hover:shadow-md dark:border-[#292C2F] dark:bg-[#121416]"
          >
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-foreground">Today's Sales</span>
                <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#EDF8F3] text-[#176B4D] shadow-2xs dark:bg-[#13251E] dark:text-[#359B76]">
                  <TrendingUp className="h-4 w-4" />
                </div>
              </div>
              <p className="mt-2.5 text-3xl font-bold tracking-tight text-foreground">
                {isLoading ? "…" : `${symbol}${todayRevenue.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                {todayOrders > 0 ? `${todayOrders} orders created today` : "No new orders yet today"}
              </p>
            </div>
            <div className="mt-3.5 flex items-center justify-between border-t border-black/5 pt-2.5 text-xs font-semibold text-[#176B4D] dark:border-white/5 dark:text-[#359B76]">
              <span>View Orders</span>
              <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
            </div>
          </Link>

          {/* Card 2: Orders to Pack & Ship */}
          <Link
            href={hasSales ? "/sales/orders?status=CONFIRMED" : "/tasks"}
            className={`group flex flex-col justify-between rounded-xl border p-4 transition-all hover:shadow-md ${
              pendingOrders > 0
                ? "border-amber-300 bg-amber-50/60 dark:border-amber-900/60 dark:bg-amber-950/25"
                : "border-[#E4E4E7] bg-white dark:border-[#292C2F] dark:bg-[#121416]"
            }`}
          >
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-foreground">Orders to Ship</span>
                <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-white/80 text-[#176B4D] shadow-2xs dark:bg-[#17191B] dark:text-[#359B76]">
                  <ShoppingBag className="h-4 w-4" />
                </div>
              </div>
              <p className="mt-2.5 text-3xl font-bold tracking-tight text-foreground">
                {isLoading ? "…" : pendingOrders}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                {pendingOrders > 0 ? "Confirmed & ready to pack" : "All orders fulfilled"}
              </p>
            </div>
            <div className="mt-3.5 flex items-center justify-between border-t border-black/5 pt-2.5 text-xs font-semibold text-[#176B4D] dark:border-white/5 dark:text-[#359B76]">
              <span>Fulfill Orders</span>
              <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
            </div>
          </Link>

          {/* Card 3: Stock Health & Low Stock */}
          <Link
            href={hasInventory ? "/inventory" : "/products"}
            className={`group flex flex-col justify-between rounded-xl border p-4 transition-all hover:shadow-md ${
              outOfStockCount > 0
                ? "border-red-300 bg-red-50/60 dark:border-red-900/60 dark:bg-red-950/25"
                : lowStockCount > 0
                ? "border-amber-300 bg-amber-50/60 dark:border-amber-900/60 dark:bg-amber-950/25"
                : "border-[#E4E4E7] bg-white dark:border-[#292C2F] dark:bg-[#121416]"
            }`}
          >
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-foreground">Items in Stock</span>
                <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-white/80 text-[#176B4D] shadow-2xs dark:bg-[#17191B] dark:text-[#359B76]">
                  <Boxes className="h-4 w-4" />
                </div>
              </div>
              <p className="mt-2.5 text-3xl font-bold tracking-tight text-foreground">
                {isLoading ? "…" : outOfStockCount + lowStockCount}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                {outOfStockCount > 0
                  ? `${outOfStockCount} out of stock • ${lowStockCount} low`
                  : lowStockCount > 0
                  ? `${lowStockCount} items running low`
                  : "All items well-stocked"}
              </p>
            </div>
            <div className="mt-3.5 flex items-center justify-between border-t border-black/5 pt-2.5 text-xs font-semibold text-[#176B4D] dark:border-white/5 dark:text-[#359B76]">
              <span>Check Stock</span>
              <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
            </div>
          </Link>

          {/* Card 4: Customer Messages Waiting */}
          <Link
            href="/inbox"
            className={`group flex flex-col justify-between rounded-xl border p-4 transition-all hover:shadow-md ${
              unreadChats > 0 || awaitingReply > 0
                ? "border-emerald-300 bg-[#EDF8F3]/60 dark:border-[#24483A] dark:bg-[#13251E]/60"
                : "border-[#E4E4E7] bg-white dark:border-[#292C2F] dark:bg-[#121416]"
            }`}
          >
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-foreground">Unread Customer Chats</span>
                <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-white/80 text-[#176B4D] shadow-2xs dark:bg-[#17191B] dark:text-[#359B76]">
                  <MessageSquareText className="h-4 w-4" />
                </div>
              </div>
              <p className="mt-2.5 text-3xl font-bold tracking-tight text-foreground">
                {isLoading ? "…" : unreadChats}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                {awaitingReply > 0 ? `${awaitingReply} waiting for team reply` : "All customer chats answered"}
              </p>
            </div>
            <div className="mt-3.5 flex items-center justify-between border-t border-black/5 pt-2.5 text-xs font-semibold text-[#176B4D] dark:border-white/5 dark:text-[#359B76]">
              <span>Open WhatsApp</span>
              <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
            </div>
          </Link>
        </div>
      </section>

      {/* 3. Action-First Attention Queue (Plain English To-Do List) */}
      <section className="rounded-xl border border-[#E4E4E7] bg-white p-5 shadow-subtle dark:border-[#292C2F] dark:bg-[#121416]">
        <div className="flex items-center justify-between pb-3 border-b border-[#F0F0F2] dark:border-[#202326]">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-[#176B4D] dark:text-[#359B76]" />
            <h2 className="text-sm font-semibold text-foreground">Things Needing Your Attention Today</h2>
            {totalActionItems > 0 ? (
              <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                {totalActionItems} to review
              </span>
            ) : null}
          </div>
          <span className="text-xs text-muted-foreground">Auto-updates live</span>
        </div>

        {/* Operational Status Overview */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 py-3 border-b border-[#F0F0F2] dark:border-[#202326]">
          <Link href="/inbox" className="flex items-center justify-between rounded-lg bg-[#FAFAFA] px-3 py-2 text-xs transition-colors hover:bg-[#F4F4F5] dark:bg-[#17191B] dark:hover:bg-[#202326]">
            <div className="flex items-center gap-2">
              <MessageSquareText className="h-3.5 w-3.5 text-muted-foreground" />
              <span className="font-medium text-muted-foreground">Unread & Awaiting Reply</span>
            </div>
            <span className="font-semibold text-foreground">{unreadChats} / {awaitingReply}</span>
          </Link>
          <Link href="/tasks" className="flex items-center justify-between rounded-lg bg-[#FAFAFA] px-3 py-2 text-xs transition-colors hover:bg-[#F4F4F5] dark:bg-[#17191B] dark:hover:bg-[#202326]">
            <div className="flex items-center gap-2">
              <ListTodo className="h-3.5 w-3.5 text-muted-foreground" />
              <span className="font-medium text-muted-foreground">Tasks Due & Overdue</span>
            </div>
            <span className="font-semibold text-foreground">{overdueTasks > 0 ? `${overdueTasks} overdue` : `${dueTodayTasks} due today`}</span>
          </Link>
          <Link href="/inbox" className="flex items-center justify-between rounded-lg bg-[#FAFAFA] px-3 py-2 text-xs transition-colors hover:bg-[#F4F4F5] dark:bg-[#17191B] dark:hover:bg-[#202326]">
            <div className="flex items-center gap-2">
              <Clock3 className="h-3.5 w-3.5 text-muted-foreground" />
              <span className="font-medium text-muted-foreground">Expiring 24h Windows</span>
            </div>
            <span className="font-semibold text-foreground">{expiringWindows}</span>
          </Link>
        </div>

        <div className="mt-3 divide-y divide-[#F0F0F2] dark:divide-[#202326]">
          {/* Stockout Warning */}
          {outOfStockCount > 0 && (
            <div className="py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div className="flex items-start gap-3">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-red-100 text-red-700 dark:bg-red-950/60 dark:text-red-400">
                  <Boxes className="h-4 w-4" />
                </span>
                <div>
                  <p className="text-xs font-medium text-foreground">
                    <span className="font-semibold text-red-600 dark:text-red-400">Out of Stock Alert:</span> {outOfStockCount} item{outOfStockCount > 1 ? "s have" : " has"} reached 0 stock in your store.
                  </p>
                  <p className="text-[11px] text-muted-foreground">Check your stock levels and create a purchase order to replenish items.</p>
                </div>
              </div>
              <Link href="/inventory">
                <Button size="sm" type="button" variant="secondary">
                  Restock Items
                </Button>
              </Link>
            </div>
          )}

          {/* Expiring WhatsApp SLA */}
          {expiringWindows > 0 && (
            <div className="py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div className="flex items-start gap-3">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-400">
                  <Clock3 className="h-4 w-4" />
                </span>
                <div>
                  <p className="text-xs font-medium text-foreground">
                    <span className="font-semibold text-amber-700 dark:text-amber-400">Expiring 24h Windows:</span> {expiringWindows} customer conversation{expiringWindows > 1 ? "s have" : " has"} a free 24-hour reply window closing soon.
                  </p>
                  <p className="text-[11px] text-muted-foreground">Replying before the window closes avoids template message fees.</p>
                </div>
              </div>
              <Link href="/inbox">
                <Button size="sm" type="button" variant="primary">
                  Reply in Inbox
                </Button>
              </Link>
            </div>
          )}

          {/* Orders Ready to Pack & Ship */}
          {pendingOrders > 0 && (
            <div className="py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div className="flex items-start gap-3">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-blue-100 text-blue-700 dark:bg-blue-950/60 dark:text-blue-400">
                  <ShoppingBag className="h-4 w-4" />
                </span>
                <div>
                  <p className="text-xs font-medium text-foreground">
                    <span className="font-semibold text-blue-700 dark:text-blue-400">Orders to Pack:</span> {pendingOrders} order{pendingOrders > 1 ? "s are" : " is"} confirmed and ready to pack & ship.
                  </p>
                  <p className="text-[11px] text-muted-foreground">Fulfill these orders to notify customers and update your inventory counts.</p>
                </div>
              </div>
              <Link href="/sales/orders?status=CONFIRMED">
                <Button size="sm" type="button" variant="secondary">
                  View Orders
                </Button>
              </Link>
            </div>
          )}

          {/* Overdue Follow-ups / Tasks */}
          {overdueTasks > 0 && (
            <div className="py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div className="flex items-start gap-3">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-400">
                  <ListTodo className="h-4 w-4" />
                </span>
                <div>
                  <p className="text-xs font-medium text-foreground">
                    <span className="font-semibold text-amber-700 dark:text-amber-400">Tasks Due & Overdue:</span> {overdueTasks} customer task{overdueTasks > 1 ? "s are" : " is"} past their scheduled date.
                  </p>
                  <p className="text-[11px] text-muted-foreground">Open your tasks to complete follow-ups or reschedule them.</p>
                </div>
              </div>
              <Link href="/tasks">
                <Button size="sm" type="button" variant="secondary">
                  Open Tasks
                </Button>
              </Link>
            </div>
          )}

          {/* Overdue Invoices */}
          {overdueInvoices > 0 && (
            <div className="py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div className="flex items-start gap-3">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-violet-100 text-violet-700 dark:bg-violet-950/60 dark:text-violet-400">
                  <Receipt className="h-4 w-4" />
                </span>
                <div>
                  <p className="text-xs font-medium text-foreground">
                    <span className="font-semibold text-violet-700 dark:text-violet-400">Unpaid Invoices:</span> {overdueInvoices} customer bill{overdueInvoices > 1 ? "s are" : " is"} overdue.
                  </p>
                  <p className="text-[11px] text-muted-foreground">Send payment reminders to customers via WhatsApp or record received payments.</p>
                </div>
              </div>
              <Link href="/sales/invoices">
                <Button size="sm" type="button" variant="secondary">
                  View Invoices
                </Button>
              </Link>
            </div>
          )}

          {/* All Caught Up State */}
          {totalActionItems === 0 && (
            <div className="py-6 text-center">
              <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-[#EDF8F3] text-[#176B4D] dark:bg-[#13251E] dark:text-[#359B76]">
                <CheckCircle2 className="h-5 w-5" />
              </div>
              <p className="mt-2 text-xs font-semibold text-foreground">Everything is up to date!</p>
              <p className="mt-0.5 text-[11px] text-muted-foreground">No urgent customer messages, stockouts, or overdue orders right now.</p>
            </div>
          )}
        </div>
      </section>

      {/* 4. Dual Operational Hubs: Stock & Products on Left, Customer Chats on Right */}
      <div className="grid gap-4 xl:grid-cols-[1fr_1fr]">
        {/* Left Hub: Stock, Warehouses & Catalog */}
        <Card className="p-5">
          <div className="flex items-center justify-between gap-3 border-b border-[#F0F0F2] pb-3 dark:border-[#202326]">
            <div className="flex items-center gap-2">
              <Boxes className="h-4 w-4 text-[#176B4D] dark:text-[#359B76]" />
              <div>
                <h2 className="text-sm font-semibold text-foreground">Stock & Product Operations</h2>
                <p className="text-[11px] text-muted-foreground">Manage your catalog, stock counts, and store locations</p>
              </div>
            </div>
            {hasInventory && (
              <Link className="text-xs font-medium text-[#176B4D] hover:underline dark:text-[#359B76]" href="/inventory">
                All stock &rarr;
              </Link>
            )}
          </div>

          <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
            <Link
              href="/products"
              className="group flex items-center justify-between rounded-lg border border-[#F0F0F2] bg-[#FAFAFA] p-3 transition-colors hover:border-[#176B4D]/40 dark:border-[#202326] dark:bg-[#17191B]"
            >
              <div className="flex items-center gap-2.5">
                <Package className="h-4 w-4 text-muted-foreground group-hover:text-[#176B4D]" />
                <div>
                  <p className="text-xs font-semibold text-foreground">Product Catalog</p>
                  <p className="text-[11px] text-muted-foreground">Items, prices & sizes</p>
                </div>
              </div>
              <ArrowRight className="h-3.5 w-3.5 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
            </Link>

            <Link
              href="/inventory"
              className="group flex items-center justify-between rounded-lg border border-[#F0F0F2] bg-[#FAFAFA] p-3 transition-colors hover:border-[#176B4D]/40 dark:border-[#202326] dark:bg-[#17191B]"
            >
              <div className="flex items-center gap-2.5">
                <Boxes className="h-4 w-4 text-muted-foreground group-hover:text-[#176B4D]" />
                <div>
                  <p className="text-xs font-semibold text-foreground">Stock Levels</p>
                  <p className="text-[11px] text-muted-foreground">Available on-hand counts</p>
                </div>
              </div>
              <ArrowRight className="h-3.5 w-3.5 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
            </Link>

            <Link
              href="/inventory/locations"
              className="group flex items-center justify-between rounded-lg border border-[#F0F0F2] bg-[#FAFAFA] p-3 transition-colors hover:border-[#176B4D]/40 dark:border-[#202326] dark:bg-[#17191B]"
            >
              <div className="flex items-center gap-2.5">
                <MapPin className="h-4 w-4 text-muted-foreground group-hover:text-[#176B4D]" />
                <div>
                  <p className="text-xs font-semibold text-foreground">Warehouses & Stores</p>
                  <p className="text-[11px] text-muted-foreground">Storage facilities</p>
                </div>
              </div>
              <ArrowRight className="h-3.5 w-3.5 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
            </Link>

            <Link
              href="/purchasing/orders"
              className="group flex items-center justify-between rounded-lg border border-[#F0F0F2] bg-[#FAFAFA] p-3 transition-colors hover:border-[#176B4D]/40 dark:border-[#202326] dark:bg-[#17191B]"
            >
              <div className="flex items-center gap-2.5">
                <ShoppingCart className="h-4 w-4 text-muted-foreground group-hover:text-[#176B4D]" />
                <div>
                  <p className="text-xs font-semibold text-foreground">Supplier Orders</p>
                  <p className="text-[11px] text-muted-foreground">Restock from vendors</p>
                </div>
              </div>
              <ArrowRight className="h-3.5 w-3.5 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
            </Link>
          </div>

          <div className="mt-4 rounded-lg border border-[#F0F0F2] bg-[#FAFAFA] p-3.5 dark:border-[#202326] dark:bg-[#17191B]">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-foreground">Stock Health Status</span>
              <span className="text-[11px] text-muted-foreground">
                {outOfStockCount > 0 ? "⚠️ Immediate attention needed" : "🟢 Warehouse in healthy range"}
              </span>
            </div>
            <div className="mt-2.5 flex items-center gap-2">
              <div className="flex-1 rounded-full bg-[#E4E4E7] h-2 dark:bg-[#292C2F] overflow-hidden flex">
                <div
                  style={{ width: `${Math.max(10, 100 - (outOfStockCount + lowStockCount) * 15)}%` }}
                  className="bg-[#176B4D] h-full"
                />
                {(outOfStockCount > 0 || lowStockCount > 0) && (
                  <div
                    style={{ width: `${Math.min(90, (outOfStockCount + lowStockCount) * 15)}%` }}
                    className="bg-amber-500 h-full"
                  />
                )}
              </div>
            </div>
            <div className="mt-2 flex items-center justify-between text-[11px] text-muted-foreground">
              <span>{lowStockCount} items running low</span>
              <span>{outOfStockCount} items out of stock</span>
            </div>
          </div>
        </Card>

        {/* Right Hub: Priority Customer Chats */}
        <Card className="p-5">
          <div className="flex items-center justify-between gap-3 border-b border-[#F0F0F2] pb-3 dark:border-[#202326]">
            <div className="flex items-center gap-2">
              <MessageSquareText className="h-4 w-4 text-[#176B4D] dark:text-[#359B76]" />
              <div>
                <h2 className="text-sm font-semibold text-foreground">Priority Customer Chats</h2>
                <p className="text-[11px] text-muted-foreground">Customer conversations waiting for an answer</p>
              </div>
            </div>
            <Link className="text-xs font-medium text-[#176B4D] hover:underline dark:text-[#359B76]" href="/inbox">
              Open inbox &rarr;
            </Link>
          </div>

          <div className="mt-3 space-y-2">
            {(data?.hotThreads ?? []).map((item) => (
              <Link
                className="block rounded-md border border-[#F0F0F2] bg-[#FAFAFA] p-3 transition-colors hover:border-[#176B4D]/40 dark:border-[#202326] dark:bg-[#17191B] dark:hover:border-[#359B76]/40"
                href={`/inbox?conversationId=${encodeURIComponent(item.conversation._id)}`}
                key={item.conversation._id}
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-foreground">
                    {item.contact?.displayName || item.contact?.phoneNumber || item.conversation.waId}
                  </p>
                  <span className="rounded-full border border-emerald-200 bg-[#EDF8F3] px-2 py-0.5 text-[10px] font-semibold text-[#176B4D] dark:border-[#24483A] dark:bg-[#13251E] dark:text-[#359B76]">
                    {item.conversation.unreadCount} unread
                  </span>
                </div>
                <p className="mt-1 truncate text-xs text-muted-foreground">
                  {item.conversation.lastMessageText || "No message preview"}
                </p>
              </Link>
            ))}
            {!isLoading && (data?.hotThreads.length ?? 0) === 0 ? (
              <div className="rounded-lg border border-dashed border-[#E4E4E7] p-6 text-center dark:border-[#292C2F]">
                <p className="text-xs font-medium text-foreground">All caught up!</p>
                <p className="mt-0.5 text-[11px] text-muted-foreground">No unread priority customer chats right now.</p>
              </div>
            ) : null}
          </div>
        </Card>
      </div>

      {/* 5. Non-Intrusive Technical WhatsApp Connection & Health Diagnostics */}
      <Card className="overflow-hidden">
        <button
          type="button"
          aria-label="WhatsApp Cloud API & Automation Telemetry"
          onClick={() => setShowTelemetry((prev) => !prev)}
          className="flex w-full items-center justify-between gap-3 px-5 py-3.5 text-left transition-colors hover:bg-[#FAFAFA] dark:hover:bg-[#17191B]"
        >
          <div className="flex items-center gap-2.5">
            <div className="flex h-7 w-7 items-center justify-center rounded-md bg-[#EDF8F3] text-[#176B4D] dark:bg-[#13251E] dark:text-[#359B76]">
              <ShieldCheck className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-xs font-semibold text-foreground">
                WhatsApp Cloud API & Automation Telemetry
              </h3>
              <p className="text-[11px] text-muted-foreground">
                Meta Cloud API delivery health, messaging limits, and connection status.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className="hidden rounded-full bg-[#EDF8F3] px-2.5 py-0.5 text-xs font-medium text-[#16803C] dark:bg-[#13251E] dark:text-[#3FA66F] sm:inline-flex">
              {data?.metaAnalytics?.qualityRating ?? "GREEN (High Quality)"}
            </span>
            {showTelemetry ? (
              <ChevronUp className="h-4 w-4 text-muted-foreground" />
            ) : (
              <ChevronDown className="h-4 w-4 text-muted-foreground" />
            )}
          </div>
        </button>

        {showTelemetry && (
          <div className="space-y-4 border-t border-[#F0F0F2] p-5 dark:border-[#202326]">
            <div className="flex flex-wrap gap-1.5 text-xs">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E4E4E7] bg-[#FAFAFA] px-2.5 py-0.5 font-medium text-foreground dark:border-[#292C2F] dark:bg-[#17191B]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#25D366]" />
                {data?.metaAnalytics?.messagingTier ?? "Tier 1K"} ({data?.metaAnalytics?.messagingTierLimit ?? "1,000 unique customers / 24h"})
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-medium text-blue-700 dark:bg-blue-950/40 dark:text-blue-400">
                {data?.metaAnalytics?.accountStatus ?? "CONNECTED (Live)"}
              </span>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-md border border-[#E4E4E7] bg-[#FAFAFA] p-3 dark:border-[#292C2F] dark:bg-[#17191B]">
                <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">Outbound Dispatched</p>
                <p className="mt-1 text-lg font-bold text-foreground">{data?.metaAnalytics?.totalSent ?? 0}</p>
                <p className="text-[11px] text-muted-foreground">Dispatched via Meta Cloud</p>
              </div>

              <div className="rounded-md border border-[#E4E4E7] bg-[#FAFAFA] p-3 dark:border-[#292C2F] dark:bg-[#17191B]">
                <div className="flex items-center justify-between">
                  <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">Delivered</p>
                  <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-[#16803C] dark:bg-emerald-950/40 dark:text-[#3FA66F]">
                    {data?.metaAnalytics?.deliveryRate ?? 100}%
                  </span>
                </div>
                <p className="mt-1 text-lg font-bold text-foreground">{data?.metaAnalytics?.totalDelivered ?? 0}</p>
                <p className="text-[11px] text-muted-foreground">Confirmed on customer phones</p>
              </div>

              <div className="rounded-md border border-[#E4E4E7] bg-[#FAFAFA] p-3 dark:border-[#292C2F] dark:bg-[#17191B]">
                <div className="flex items-center justify-between">
                  <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">Read / Seen</p>
                  <span className="rounded-full bg-sky-50 px-2 py-0.5 text-[10px] font-semibold text-[#2563EB] dark:bg-sky-950/40 dark:text-[#5794E8]">
                    {data?.metaAnalytics?.readRate ?? 0}%
                  </span>
                </div>
                <p className="mt-1 text-lg font-bold text-[#2563EB] dark:text-[#5794E8]">{data?.metaAnalytics?.totalRead ?? 0}</p>
                <p className="text-[11px] text-muted-foreground">Opened by customers</p>
              </div>

              <div className="rounded-md border border-[#E4E4E7] bg-[#FAFAFA] p-3 dark:border-[#292C2F] dark:bg-[#17191B]">
                <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">Delivery Issues</p>
                <p className="mt-1 text-lg font-bold text-[#C2413A] dark:text-[#D7685C]">{data?.metaAnalytics?.totalFailed ?? 0}</p>
                <p className="text-[11px] text-muted-foreground">Blocked or unreachable</p>
              </div>
            </div>
          </div>
        )}
      </Card>
    </div>
  );
}
