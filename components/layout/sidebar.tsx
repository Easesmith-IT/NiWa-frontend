"use client";

import React, { useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ChevronDown, PanelLeftClose, PanelLeftOpen, ShieldCheck } from "lucide-react";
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
  const isPlatformAdmin = user?.platformRole === "SUPER_ADMIN" || user?.platformRole === "SUB_ADMIN";
  const { currency, symbol } = useWorkspaceDefaultCurrency();
  const {
    enabledModuleKeys,
    canManage,
    hasConnectedWhatsApp,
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
        "sticky top-0 hidden h-screen shrink-0 border-r border-[#E4E4E7] bg-[#FCFCFD] px-3 py-3 transition-[width] duration-200 ease-out dark:border-[#24272A] dark:bg-[#101214] lg:flex lg:flex-col",
        collapsed ? "w-[68px]" : "w-[230px]",
      )}
    >
      <div className="flex items-center justify-between gap-2 px-2 py-1">
        <Link className="min-w-0 flex items-center" href="/">
          {collapsed ? (
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#EDF8F3] dark:bg-[#15271F]">
              <Image alt="NiWa logo" className="h-5 w-5 object-contain dark:brightness-110" height={20} src="/niwa-logo.png" width={20} />
            </div>
          ) : (
            <div className="flex items-center h-8 px-1">
              <Image
                alt="NiWa logo"
                className="h-7 w-auto max-w-[135px] object-contain dark:brightness-110"
                height={28}
                priority
                src="/niwa-logo.png"
                width={120}
              />
            </div>
          )}
        </Link>
        <Button
          aria-label={collapsed ? "Expand navigation" : "Collapse navigation"}
          className="h-8 w-8 rounded-md px-0 text-muted-foreground hover:bg-[#F4F4F5] hover:text-foreground dark:hover:bg-[#191C1E]"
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
                    className="flex w-full items-center justify-between px-2.5 pb-1.5 text-[11px] font-medium tracking-wider uppercase text-muted-foreground hover:text-foreground transition-colors group/header"
                  >
                    <span>{group.label}</span>
                    <ChevronDown className={cn("h-3 w-3 transition-transform duration-150 text-muted-foreground group-hover/header:text-foreground", isExpanded ? "rotate-0" : "-rotate-90")} />
                  </button>
                ) : (
                  <div className="px-2.5 pb-1.5 text-[11px] font-medium tracking-wider uppercase text-muted-foreground">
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
                      "group relative flex items-center gap-2.5 rounded-md px-2.5 py-1.5 text-[13px] font-medium transition-colors focus:outline-none focus:ring-2 focus:ring-primary/20",
                      active
                        ? "bg-[#EDF8F3] text-[#176B4D] dark:bg-[#15271F] dark:text-[#63B592]"
                        : "text-[#52525B] hover:bg-[#F4F4F5] hover:text-[#27272A] dark:text-[#A7ABAF] dark:hover:bg-[#191C1E] dark:hover:text-[#E4E4E7]",
                      collapsed && "justify-center px-0",
                    )}
                    href={href}
                    key={href}
                    title={collapsed ? label : undefined}
                  >
                    {active ? (
                      <span className="absolute left-0 top-1/2 -translate-y-1/2 h-4 w-[2px] rounded-r bg-[#176B4D] dark:bg-[#3B9B77]" />
                    ) : null}
                    <Icon className={cn("h-4 w-4 shrink-0 transition-colors", active ? "text-[#176B4D] dark:text-[#63B592]" : "text-[#71717A] dark:text-[#81868B] group-hover:text-[#27272A] dark:group-hover:text-[#E4E4E7]")} />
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

      <div className="border-t border-[#E4E4E7] px-0.5 pt-3 dark:border-[#24272A]">
        <div className="space-y-0.5">
          {secondaryActions.map(({ href, icon: Icon, label }) => (
            <Link
              aria-label={label}
              className={cn(
                "flex items-center gap-2.5 rounded-md px-2.5 py-1.5 text-[13px] font-medium text-[#52525B] transition-colors hover:bg-[#F4F4F5] hover:text-[#27272A] dark:text-[#A7ABAF] dark:hover:bg-[#191C1E] dark:hover:text-[#E4E4E7]",
                collapsed && "justify-center px-0",
              )}
              href={href}
              key={href}
              title={collapsed ? label : undefined}
            >
              <Icon className="h-4 w-4 shrink-0 text-[#71717A] dark:text-[#81868B]" />
              {!collapsed ? <span>{label}</span> : null}
            </Link>
          ))}
          {isPlatformAdmin ? (
            <Link
              aria-label="Platform Admin Console"
              className={cn(
                "flex items-center gap-2.5 rounded-md px-2.5 py-1.5 text-[13px] font-semibold text-blue-600 transition-colors hover:bg-blue-50 dark:text-blue-400 dark:hover:bg-blue-950/40",
                collapsed && "justify-center px-0",
              )}
              href="/admin"
              title={collapsed ? "Platform Admin Console" : undefined}
            >
              <ShieldCheck className="h-4 w-4 shrink-0 text-blue-600 dark:text-blue-400" />
              {!collapsed ? <span>Platform Admin</span> : null}
            </Link>
          ) : null}
        </div>
        {!collapsed ? (
          <div className="mt-3 space-y-2">
            <WorkspaceSwitcher compact />
            {currency ? (
              <div className="flex items-center justify-end px-1">
                <span className="inline-flex items-center gap-1 rounded bg-[#EDF8F3] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-emerald-700 dark:bg-[#15271F] dark:text-emerald-400">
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
