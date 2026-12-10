"use client";

import Link from "next/link";
import {
  CalendarClock,
  CheckCircle2,
  Clock,
  CreditCard,
  IndianRupee,
  Landmark,
  MessageSquare,
  Package,
  Receipt,
  ShoppingBag,
  Target,
} from "lucide-react";
import type {
  AttentionItem,
  KpiCardData,
  StatusStripItem,
  TopBreakdownItem,
  WorkRow,
} from "../dashboard-view-model";

const KPI_ICON_MAP = {
  currency: {
    Icon: IndianRupee,
    boxClass: "bg-[#E8F5F0] text-[#0B4632] dark:bg-[#13251E] dark:text-[#63B592]",
  },
  orders: {
    Icon: ShoppingBag,
    boxClass: "bg-[#EFF6FF] text-[#1E40AF] dark:bg-[#172554] dark:text-[#93C5FD]",
  },
  payments: {
    Icon: CreditCard,
    boxClass: "bg-[#E8F5F0] text-[#0B4632] dark:bg-[#13251E] dark:text-[#63B592]",
  },
  balance: {
    Icon: Landmark,
    boxClass: "bg-[#FEF3C7] text-[#78350F] dark:bg-[#3A280F] dark:text-[#FCD34D]",
  },
  chats: {
    Icon: MessageSquare,
    boxClass: "bg-[#EFF6FF] text-[#1E40AF] dark:bg-[#172554] dark:text-[#93C5FD]",
  },
  tasks: {
    Icon: CalendarClock,
    boxClass: "bg-[#FEF3C7] text-[#78350F] dark:bg-[#3A280F] dark:text-[#FCD34D]",
  },
  leads: {
    Icon: Target,
    boxClass: "bg-[#EFF6FF] text-[#1E40AF] dark:bg-[#172554] dark:text-[#93C5FD]",
  },
};

const TONE_PILL_CLASSES: Record<WorkRow["statusTone"], string> = {
  info: "bg-[#EFF6FF] text-[#1E40AF] dark:bg-[#172554] dark:text-[#93C5FD]",
  warning: "bg-[#FEF3C7] text-[#78350F] dark:bg-[#3A280F] dark:text-[#FCD34D]",
  success: "bg-[#E8F5F0] text-[#0B4632] dark:bg-[#13251E] dark:text-[#63B592]",
  danger: "bg-[#FEE2E2] text-[#991B1B] dark:bg-[#3F1616] dark:text-[#FCA5A5]",
  neutral: "bg-[#F1F5F9] text-[#0F172A] dark:bg-[#1E2226] dark:text-[#E4E4E7]",
};

export function KpiCard({ item }: { item: KpiCardData }) {
  const { Icon, boxClass } = KPI_ICON_MAP[item.icon];
  const badgeColor =
    item.badgeTone === "success"
      ? "text-[#157454] dark:text-[#63B592]"
      : item.badgeTone === "warning"
        ? "text-[#B45309] dark:text-[#FCD34D]"
        : item.badgeTone === "danger"
          ? "text-[#DC2626] dark:text-[#FCA5A5]"
          : "text-muted-foreground";

  const content = (
    <article className="h-full rounded-xl border border-[#E2E8F0] bg-white p-4 shadow-subtle transition-colors hover:border-[#157454] dark:border-[#292C2F] dark:bg-[#121416] flex flex-col justify-between gap-3">
      <header className="flex items-center justify-between gap-2">
        <span className="text-[13px] font-medium text-muted-foreground">{item.label}</span>
        <span className={`inline-flex h-8 w-8 items-center justify-center rounded-lg ${boxClass}`}>
          <Icon className="h-4 w-4" />
        </span>
      </header>
      <div className="flex flex-col gap-1">
        <p className="text-[26px] font-bold leading-8 tracking-tight text-foreground tabular-nums">
          {item.value}
        </p>
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs text-muted-foreground truncate">{item.subtitle}</span>
          {item.badgeText ? (
            <span className={`text-[11px] font-medium tabular-nums shrink-0 ${badgeColor}`}>
              {item.badgeText}
            </span>
          ) : null}
        </div>
      </div>
    </article>
  );

  if (item.href) {
    return (
      <Link className="block h-full" href={item.href}>
        {content}
      </Link>
    );
  }
  return content;
}

export function NeedsAttentionCard({ items }: { items: AttentionItem[] }) {
  const totalBadge = items.length;

  const iconFor = (icon: AttentionItem["icon"]) => {
    if (icon === "schedule") return Clock;
    if (icon === "receipt") return Receipt;
    if (icon === "inventory") return Package;
    return MessageSquare;
  };

  const toneBoxFor = (tone: AttentionItem["tone"]) => {
    if (tone === "danger") return "bg-[#FEE2E2] text-[#991B1B] dark:bg-[#3F1616] dark:text-[#FCA5A5]";
    if (tone === "warning") return "bg-[#FEF3C7] text-[#78350F] dark:bg-[#3A280F] dark:text-[#FCD34D]";
    return "bg-[#EFF6FF] text-[#1E40AF] dark:bg-[#172554] dark:text-[#93C5FD]";
  };

  return (
    <article className="lg:col-span-4 rounded-xl border border-[#E2E8F0] bg-white p-4 shadow-subtle dark:border-[#292C2F] dark:bg-[#121416] flex flex-col gap-3">
      <header className="flex items-center justify-between gap-2">
        <h2 className="text-[15px] font-semibold text-foreground">Needs attention</h2>
        <span className="inline-flex items-center rounded-full bg-[#FEE2E2] px-2.5 py-0.5 text-[11px] font-medium text-[#991B1B] tabular-nums dark:bg-[#3F1616] dark:text-[#FCA5A5]">
          {totalBadge} {totalBadge === 1 ? "item" : "items"}
        </span>
      </header>

      <div className="flex flex-col divide-y divide-[#E2E8F0] dark:divide-[#292C2F]">
        {items.map((item) => {
          const Icon = iconFor(item.icon);
          return (
            <div className="flex items-center justify-between gap-3 py-3 first:pt-1 last:pb-1" key={item.id}>
              <div className="flex items-center gap-3 min-w-0">
                <span className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${toneBoxFor(item.tone)}`}>
                  <Icon className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-foreground tabular-nums truncate">{item.title}</p>
                  <p className="text-xs text-muted-foreground truncate">{item.subtitle}</p>
                </div>
              </div>
              <Link
                className="shrink-0 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:border-[#157454] dark:border-[#292C2F] dark:bg-[#17191B]"
                href={item.href}
              >
                {item.actionLabel}
              </Link>
            </div>
          );
        })}
      </div>
    </article>
  );
}

export function TodaysWorkCard({
  tabs,
  activeTabKey,
  onSelectTab,
  statusStrip,
  stripLabel,
  firstColumnLabel = "Customer",
  secondColumnLabel = "Order",
  thirdColumnLabel = "Due time",
}: {
  tabs: Array<{ key: string; label: string; rows: WorkRow[] }>;
  activeTabKey: string;
  onSelectTab: (key: string) => void;
  statusStrip: StatusStripItem[];
  stripLabel: string;
  firstColumnLabel?: string;
  secondColumnLabel?: string;
  thirdColumnLabel?: string;
}) {
  const activeTab = tabs.find((t) => t.key === activeTabKey) ?? tabs[0];

  return (
    <article className="lg:col-span-8 rounded-xl border border-[#E2E8F0] bg-white p-4 shadow-subtle dark:border-[#292C2F] dark:bg-[#121416] flex flex-col justify-between gap-3">
      <div className="flex flex-col gap-3">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-[15px] font-semibold text-foreground">Today’s work</h2>
          <div
            className="inline-flex items-center gap-1 rounded-lg border border-[#E2E8F0] bg-[#F1F5F9] p-1 dark:border-[#292C2F] dark:bg-[#17191B]"
            role="tablist"
          >
            {tabs.map((tab) => {
              const selected = tab.key === activeTab?.key;
              return (
                <button
                  aria-selected={selected}
                  className={
                    selected
                      ? "rounded-md bg-white px-3 py-1 text-xs font-medium text-foreground shadow-sm dark:bg-[#232629]"
                      : "rounded-md px-3 py-1 text-xs font-medium text-muted-foreground hover:text-foreground"
                  }
                  key={tab.key}
                  onClick={() => onSelectTab(tab.key)}
                  role="tab"
                  type="button"
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </header>

        {activeTab && activeTab.rows.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-[#E2E8F0] dark:border-[#292C2F]">
                  <th className="py-2 pr-3 text-xs font-medium text-muted-foreground">{firstColumnLabel}</th>
                  <th className="py-2 px-3 text-xs font-medium text-muted-foreground">{secondColumnLabel}</th>
                  <th className="py-2 px-3 text-xs font-medium text-muted-foreground">{thirdColumnLabel}</th>
                  <th className="py-2 px-3 text-xs font-medium text-muted-foreground">Status</th>
                  <th className="py-2 pl-3 text-right text-xs font-medium text-muted-foreground">Next action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#292C2F]">
                {activeTab.rows.map((row) => (
                  <tr key={row.id}>
                    <td className="py-2.5 pr-3 text-[13px] text-foreground">{row.customer}</td>
                    <td className="py-2.5 px-3 text-xs font-medium text-muted-foreground tabular-nums">{row.code}</td>
                    <td className="py-2.5 px-3 text-[13px] text-foreground tabular-nums">{row.timeLabel}</td>
                    <td className="py-2.5 px-3">
                      <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium ${TONE_PILL_CLASSES[row.statusTone]}`}>
                        {row.statusLabel}
                      </span>
                    </td>
                    <td className="py-2.5 pl-3 text-right">
                      <Link className="text-xs font-medium text-[#157454] hover:underline dark:text-[#63B592]" href={row.href}>
                        {row.actionLabel}
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="flex items-center justify-center gap-2 rounded-lg border border-dashed border-[#E2E8F0] py-8 text-xs text-muted-foreground dark:border-[#292C2F]">
            <CheckCircle2 className="h-4 w-4 text-[#157454]" />
            <span>No pending items in this queue right now.</span>
          </div>
        )}
      </div>

      <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E2E8F0] pt-3 dark:border-[#292C2F]">
        <span className="text-xs font-medium text-muted-foreground">{stripLabel}</span>
        <div className="flex flex-wrap items-center gap-1.5">
          {statusStrip.map((s) => (
            <span
              className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-medium tabular-nums ${TONE_PILL_CLASSES[s.tone]}`}
              key={s.label}
            >
              {s.label} <strong>{s.count}</strong>
            </span>
          ))}
        </div>
      </footer>
    </article>
  );
}

export function TopBreakdownCard({
  title,
  totalLabel,
  items,
  emptyText = "No activity recorded in this period yet.",
}: {
  title: string;
  totalLabel: string;
  items: TopBreakdownItem[];
  emptyText?: string;
}) {
  return (
    <article className="lg:col-span-5 rounded-xl border border-[#E2E8F0] bg-white p-4 shadow-subtle dark:border-[#292C2F] dark:bg-[#121416] flex flex-col gap-3">
      <header className="flex items-center justify-between gap-2">
        <h2 className="text-[15px] font-semibold text-foreground">{title}</h2>
        <span className="text-xs text-muted-foreground tabular-nums">{totalLabel}</span>
      </header>

      {items.length > 0 ? (
        <div className="flex flex-col gap-3">
          {items.map((item) => (
            <div className="flex flex-col gap-1" key={item.name}>
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-foreground truncate">{item.name}</span>
                <span className="text-xs font-medium text-foreground tabular-nums shrink-0">{item.valueLabel}</span>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#F1F5F9] dark:bg-[#1E2226]">
                <div
                  className={`h-full rounded-full ${item.tone === "primary" ? "bg-[#157454]" : "bg-[#2563EB]"}`}
                  style={{ width: `${item.percent}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      ) : (
        <p className="py-6 text-center text-xs text-muted-foreground">{emptyText}</p>
      )}
    </article>
  );
}

export function LowStockFulfilmentCard({
  rows,
}: {
  rows: Array<{
    id: string;
    name: string;
    stockLabel: string;
    statusLabel: string;
    statusTone: WorkRow["statusTone"];
    actionLabel: string;
  }>;
}) {
  return (
    <article className="lg:col-span-7 rounded-xl border border-[#E2E8F0] bg-white p-4 shadow-subtle dark:border-[#292C2F] dark:bg-[#121416] flex flex-col gap-3">
      <header className="flex items-center justify-between gap-2">
        <h2 className="text-[15px] font-semibold text-foreground">Low stock &amp; fulfilment</h2>
        <Link className="text-xs font-medium text-[#157454] hover:underline dark:text-[#63B592]" href="/inventory">
          Manage inventory
        </Link>
      </header>

      {rows.length > 0 ? (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] dark:border-[#292C2F] dark:bg-[#17191B]">
                <th className="px-3 py-2 text-xs font-medium text-muted-foreground">Item</th>
                <th className="px-3 py-2 text-xs font-medium text-muted-foreground">In stock</th>
                <th className="px-3 py-2 text-xs font-medium text-muted-foreground">Status</th>
                <th className="px-3 py-2 text-right text-xs font-medium text-muted-foreground">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#292C2F]">
              {rows.map((row) => (
                <tr key={row.id}>
                  <td className="px-3 py-2.5 text-[13px] text-foreground">{row.name}</td>
                  <td className="px-3 py-2.5 text-xs font-medium text-foreground tabular-nums">{row.stockLabel}</td>
                  <td className="px-3 py-2.5">
                    <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium ${TONE_PILL_CLASSES[row.statusTone]}`}>
                      {row.statusLabel}
                    </span>
                  </td>
                  <td className="px-3 py-2.5 text-right">
                    <Link className="text-xs font-medium text-[#157454] hover:underline dark:text-[#63B592]" href="/inventory">
                      {row.actionLabel}
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="py-6 text-center text-xs text-muted-foreground">No inventory items tracked yet.</p>
      )}
    </article>
  );
}

export function RecentRecordsCard({
  title,
  viewAllHref,
  viewAllLabel = "View all",
  columns,
  rows,
  emptyText = "No records yet.",
}: {
  title: string;
  viewAllHref: string;
  viewAllLabel?: string;
  columns: [string, string, string, string, string];
  rows: Array<{
    id: string;
    code: string;
    customer: string;
    detail: string;
    statusLabel: string;
    statusTone: WorkRow["statusTone"];
    amountLabel: string;
  }>;
  emptyText?: string;
}) {
  return (
    <article className="lg:col-span-7 rounded-xl border border-[#E2E8F0] bg-white p-4 shadow-subtle dark:border-[#292C2F] dark:bg-[#121416] flex flex-col gap-3">
      <header className="flex items-center justify-between gap-2">
        <h2 className="text-[15px] font-semibold text-foreground">{title}</h2>
        <Link className="text-xs font-medium text-[#157454] hover:underline dark:text-[#63B592]" href={viewAllHref}>
          {viewAllLabel}
        </Link>
      </header>

      {rows.length > 0 ? (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] dark:border-[#292C2F] dark:bg-[#17191B]">
                <th className="px-3 py-2 text-xs font-medium text-muted-foreground">{columns[0]}</th>
                <th className="px-3 py-2 text-xs font-medium text-muted-foreground">{columns[1]}</th>
                <th className="px-3 py-2 text-xs font-medium text-muted-foreground">{columns[2]}</th>
                <th className="px-3 py-2 text-xs font-medium text-muted-foreground">{columns[3]}</th>
                <th className="px-3 py-2 text-right text-xs font-medium text-muted-foreground">{columns[4]}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#292C2F]">
              {rows.map((row) => (
                <tr key={row.id}>
                  <td className="px-3 py-2.5 text-xs font-medium text-foreground tabular-nums">{row.code}</td>
                  <td className="px-3 py-2.5 text-[13px] text-foreground">{row.customer}</td>
                  <td className="px-3 py-2.5 text-[13px] text-muted-foreground">{row.detail}</td>
                  <td className="px-3 py-2.5">
                    <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium ${TONE_PILL_CLASSES[row.statusTone]}`}>
                      {row.statusLabel}
                    </span>
                  </td>
                  <td className="px-3 py-2.5 text-right text-xs font-medium text-foreground tabular-nums">{row.amountLabel}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="py-6 text-center text-xs text-muted-foreground">{emptyText}</p>
      )}
    </article>
  );
}
