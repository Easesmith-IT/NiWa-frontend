"use client";

import React, { useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ChevronDown, PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { usePathname } from "next/navigation";

import { cn } from "../../lib/utils";
import { useWorkspace } from "../../lib/workspace/workspace-context";
import { useWorkspaceDefaultCurrency } from "../../lib/workspace/use-workspace-currency";
import { useWorkspaceExperience } from "../../lib/workspace/use-workspace-experience";
import { Button } from "../ui/button";
import { navigationGroups, filterNavigationForExperience, secondaryActions } from "./navigation";
import { WorkspaceSwitcher } from "./workspace-switcher";

interface SidebarProps {
  collapsed: boolean;
  onToggle: () => void;
}

export const Sidebar = ({ collapsed, onToggle }: SidebarProps) => {
  const pathname = usePathname();
  const { user, activeMembership } = useWorkspace();
  const { currency, symbol } = useWorkspaceDefaultCurrency();
  const {
    enabledModuleKeys,
    canManage,
    hasConnectedWhatsApp,
    hasSharedWhatsApp,
    isWhatsAppStatusKnown,
    thirdDestination,
    copy,
  } = useWorkspaceExperience();
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>({});

  const visibleGroups = useMemo(() => {
    const filtered = filterNavigationForExperience(navigationGroups, {
      enabledModuleKeys,
      canManage,
      hasConnectedWhatsApp,
      hasSharedWhatsApp,
      isWhatsAppStatusKnown,
      membershipAccess: activeMembership,
    });
    return filtered.map((group, idx) => {
      if (idx !== 0) return group;
      const items = group.items.map((item) => {
        if (item.href === "/") return { ...item, label: copy.nav.today };
        if (item.href === "/inbox") return { ...item, label: copy.nav.chats };
        if (item.href === "/tasks") return { ...item, label: copy.nav.tasks };
        return item;
      });
      if (thirdDestination && !items.some((i) => i.href === thirdDestination.href)) {
        items.splice(2, 0, {
          href: thirdDestination.href,
          icon: thirdDestination.icon,
          label: thirdDestination.label,
          description: thirdDestination.primaryActionLabel,
        });
      }
      return { ...group, items };
    });
  }, [enabledModuleKeys, canManage, hasConnectedWhatsApp, isWhatsAppStatusKnown, thirdDestination, copy, activeMembership]);

  return (
    <aside
      className={cn(
        "sticky top-0 hidden h-screen shrink-0 border-r border-[#233044] bg-[#161F2C] px-3 py-3 transition-[width] duration-200 ease-out dark:border-[#1E293B] dark:bg-[#0F1621] lg:flex lg:flex-col",
        collapsed ? "w-[68px]" : "w-[230px]",
      )}
    >
      <div className="flex items-center justify-between gap-2 px-2 py-1">
        <Link className="min-w-0 flex items-center" href="/">
          {collapsed ? (
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/95 shadow-sm">
              <Image alt="NiWa logo" className="h-5 w-5 object-contain" height={20} src="/niwa-logo.png" width={20} />
            </div>
          ) : (
            <div className="flex h-8 items-center rounded-lg bg-white/95 px-2 shadow-sm">
              <Image
                alt="NiWa logo"
                className="h-6 w-auto max-w-[125px] object-contain"
                height={24}
                priority
                src="/niwa-logo.png"
                width={110}
              />
            </div>
          )}
        </Link>
        <Button
          aria-label={collapsed ? "Expand navigation" : "Collapse navigation"}
          className="h-8 w-8 rounded-md px-0 text-[#94A3B8] hover:bg-white/10 hover:text-white"
          onClick={onToggle}
          type="button"
          variant="ghost"
        >
          {collapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
        </Button>
      </div>

      <div className="mt-5 flex-1 space-y-4 overflow-y-auto px-0.5 pb-3 niwa-scrollbar">
        {visibleGroups.map((group) => {
          const isCollapsible = Boolean(group.collapsible);
          const hasActiveRoute = group.items.some(({ href }) =>
            href === "/" ? pathname === href : pathname === href || pathname.startsWith(`${href}/`)
          );
          const isExpanded = expandedGroups[group.label] !== undefined
            ? expandedGroups[group.label]
            : hasActiveRoute || !group.defaultCollapsed;

          return (
            <div key={group.label}>
              {!collapsed ? (
                isCollapsible ? (
                  <button
                    type="button"
                    onClick={() =>
                      setExpandedGroups((prev) => ({
                        ...prev,
                        [group.label]: !isExpanded,
                      }))
                    }
                    className="flex w-full items-center justify-between px-2.5 pb-1.5 text-[11px] font-semibold tracking-wider uppercase text-[#64748B] hover:text-[#CBD5E1] transition-colors group/header"
                  >
                    <span>{group.label}</span>
                    <ChevronDown className={cn("h-3 w-3 transition-transform duration-150 text-[#64748B] group-hover/header:text-[#CBD5E1]", isExpanded ? "rotate-0" : "-rotate-90")} />
                  </button>
                ) : (
                  <div className="px-2.5 pb-1.5 text-[11px] font-semibold tracking-wider uppercase text-[#64748B]">
                    {group.label}
                  </div>
                )
              ) : null}
              {(!isCollapsible || isExpanded || collapsed) ? (
                <nav className="space-y-0.5">
              {group.items.map(({ href, icon: Icon, label }) => {
                const active =
                  href === "/"
                    ? pathname === href
                    : pathname === href || pathname.startsWith(`${href}/`);
                return (
                  <Link
                    aria-label={label}
                    className={cn(
                      "group relative flex items-center gap-2.5 rounded-lg px-2 py-1.5 text-[13px] font-medium transition-colors focus:outline-none focus:ring-2 focus:ring-[#38BDF8]/30",
                      active
                        ? "bg-white/[0.11] text-white shadow-sm ring-1 ring-white/10"
                        : "text-[#CBD5E1] hover:bg-white/[0.06] hover:text-white",
                      collapsed && "justify-center px-0",
                    )}
                    href={href}
                    key={href}
                    title={collapsed ? label : undefined}
                  >
                    {active ? (
                      <span className="absolute left-0 top-1/2 -translate-y-1/2 h-4 w-[3px] rounded-r bg-[#38BDF8]" />
                    ) : null}
                    <span
                      className={cn(
                        "inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md transition-colors",
                        active
                          ? "bg-[#2563EB]/25 text-[#38BDF8]"
                          : "bg-transparent text-[#94A3B8] group-hover:text-white",
                      )}
                    >
                      <Icon className="h-3.5 w-3.5 shrink-0 transition-colors" />
                    </span>
                    {!collapsed ? <span className="truncate">{label}</span> : null}
                  </Link>
                );
              })}
                </nav>
              ) : null}
            </div>
          );
        })}
      </div>

      <div className="border-t border-[#233044] px-0.5 pt-3 dark:border-[#1E293B]">
        <div className="space-y-0.5">
          {secondaryActions.map(({ href, icon: Icon, label }) => (
            <Link
              aria-label={label}
              className={cn(
                "flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-[13px] font-medium text-[#CBD5E1] transition-colors hover:bg-white/[0.06] hover:text-white",
                collapsed && "justify-center px-0",
              )}
              href={href}
              key={href}
              title={collapsed ? label : undefined}
            >
              <Icon className="h-4 w-4 shrink-0 text-[#94A3B8]" />
              {!collapsed ? <span>{label}</span> : null}
            </Link>
          ))}
        </div>
        {!collapsed ? (
          <div className="mt-3 space-y-2">
            <WorkspaceSwitcher compact darkShell />
            {currency ? (
              <div className="flex items-center justify-end px-1">
                <span className="inline-flex items-center gap-1 rounded bg-[#2563EB]/20 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#93C5FD]">
                  {currency} ({symbol})
                </span>
              </div>
            ) : null}
          </div>
        ) : null}
      </div>
    </aside>
  );
};
