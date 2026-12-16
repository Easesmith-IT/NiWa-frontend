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
        "sticky top-0 hidden h-screen shrink-0 border-r border-[#193A2E] bg-[#0F2920] px-3 py-3.5 text-emerald-50/90 transition-[width] duration-200 ease-out lg:flex lg:flex-col",
        collapsed ? "w-[68px]" : "w-[232px]",
      )}
    >
      <div className="flex items-center justify-between gap-2 px-1 py-0.5">
        <Link className="min-w-0 flex items-center" href="/">
          {collapsed ? (
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/95 shadow-sm">
              <Image alt="NiWa logo" className="h-5 w-5 object-contain" height={20} src="/niwa-logo.png" width={20} />
            </div>
          ) : (
            <div className="flex items-center h-8 rounded-lg bg-white/95 px-2.5 shadow-sm">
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
          className="h-8 w-8 rounded-lg px-0 text-emerald-200/70 hover:bg-white/10 hover:text-white"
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
                    className="flex w-full items-center justify-between px-2.5 pb-1.5 text-[10.5px] font-semibold tracking-[0.08em] uppercase text-emerald-200/50 hover:text-emerald-100 transition-colors group/header"
                  >
                    <span>{group.label}</span>
                    <ChevronDown className={cn("h-3 w-3 transition-transform duration-150 text-emerald-200/45 group-hover/header:text-emerald-100", isExpanded ? "rotate-0" : "-rotate-90")} />
                  </button>
                ) : (
                  <div className="px-2.5 pb-1.5 text-[10.5px] font-semibold tracking-[0.08em] uppercase text-emerald-200/50">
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
                      "group relative flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] font-medium transition-colors focus:outline-none focus:ring-2 focus:ring-emerald-400/30",
                      active
                        ? "bg-white/[0.13] text-white font-semibold shadow-sm"
                        : "text-emerald-100/75 hover:bg-white/[0.07] hover:text-white",
                      collapsed && "justify-center px-0",
                    )}
                    href={href}
                    key={href}
                    title={collapsed ? label : undefined}
                  >
                    {active ? (
                      <span className="absolute left-0 top-1/2 -translate-y-1/2 h-4 w-[3px] rounded-r bg-emerald-400" />
                    ) : null}
                    <Icon
                      className={cn(
                        "h-4 w-4 shrink-0 transition-colors",
                        active ? "text-emerald-300" : "text-emerald-200/60 group-hover:text-emerald-200",
                      )}
                    />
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

      <div className="border-t border-white/10 px-0.5 pt-3">
        <div className="space-y-0.5">
          {secondaryActions.map(({ href, icon: Icon, label }) => (
            <Link
              aria-label={label}
              className={cn(
                "flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-[13px] font-medium text-emerald-100/75 transition-colors hover:bg-white/[0.07] hover:text-white",
                collapsed && "justify-center px-0",
              )}
              href={href}
              key={href}
              title={collapsed ? label : undefined}
            >
              <Icon className="h-4 w-4 shrink-0 text-emerald-200/60" />
              {!collapsed ? <span>{label}</span> : null}
            </Link>
          ))}
        </div>
        {!collapsed ? (
          <div className="mt-3 space-y-2">
            <WorkspaceSwitcher compact darkShell />
            {currency ? (
              <div className="flex items-center justify-end px-1">
                <span className="inline-flex items-center gap-1 rounded bg-emerald-400/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-emerald-300">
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
