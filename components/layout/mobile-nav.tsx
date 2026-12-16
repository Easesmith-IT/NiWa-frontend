"use client";

import React, { useEffect, useMemo } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { X } from "lucide-react";

import { cn } from "../../lib/utils";
import { useWorkspace } from "../../lib/workspace/workspace-context";
import { useWorkspaceDefaultCurrency } from "../../lib/workspace/use-workspace-currency";
import { useWorkspaceExperience } from "../../lib/workspace/use-workspace-experience";
import {
  Drawer,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
} from "../ui/drawer";
import { navigationGroups, filterNavigationForExperience, secondaryActions } from "./navigation";
import { WorkspaceSwitcher } from "./workspace-switcher";

interface MobileNavProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export const MobileNav = ({ open, onOpenChange }: MobileNavProps) => {
  const pathname = usePathname();
  const { activeMembership } = useWorkspace();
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

  const handleLinkClick = () => {
    onOpenChange(false);
  };

  useEffect(() => {
    onOpenChange(false);
  }, [pathname, onOpenChange]);

  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth >= 1024 && open) {
        onOpenChange(false);
      }
    };
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, [open, onOpenChange]);

  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerContent
        hideClose
        side="left"
        className="w-[280px] max-w-[85vw] p-0 flex flex-col h-full bg-[#E6ECF4] dark:bg-[#11151C] border-r border-[#CFD9E6] dark:border-[#222936]"
      >
        <div className="flex items-center justify-between border-b border-[#CFD9E6] dark:border-[#222936] px-4 py-3">
          <Link
            className="flex items-center gap-2"
            href="/"
            onClick={handleLinkClick}
          >
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/85 shadow-sm ring-1 ring-[#CFD9E6]/80 dark:bg-[#1A212C] dark:ring-[#263040]">
              <Image
                alt="NiWa logo"
                className="h-5 w-5 object-contain dark:brightness-110"
                height={20}
                src="/niwa-logo.png"
                width={20}
              />
            </div>
            <span className="font-semibold text-base tracking-tight text-[#0F172A] dark:text-[#F1F5F9]">
              NiWa
            </span>
          </Link>
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            className="rounded-md p-1.5 text-[#5B6B82] hover:bg-[#DBE4F0] hover:text-[#0F172A] dark:text-[#7E8DA3] dark:hover:bg-[#1A212C] dark:hover:text-[#F1F5F9]"
            aria-label="Close navigation menu"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <DrawerHeader className="sr-only">
          <DrawerTitle>Navigation Menu</DrawerTitle>
        </DrawerHeader>

        <div className="flex-1 space-y-4 overflow-y-auto px-3 py-3 niwa-scrollbar">
          {visibleGroups.map((group) => (
            <div key={group.label}>
              <div className="px-2.5 pb-1.5 text-[11px] font-semibold tracking-wider uppercase text-[#5B6B82] dark:text-[#7E8DA3]">
                {group.label}
              </div>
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
                        "group relative flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] font-medium transition-colors focus:outline-none focus:ring-2 focus:ring-[#2563EB]/25",
                        active
                          ? "bg-white text-[#0F172A] shadow-sm ring-1 ring-[#CFD9E6]/90 dark:bg-[#1B2330] dark:text-white dark:ring-[#2C3648]"
                          : "text-[#334155] hover:bg-[#DBE4F0]/80 hover:text-[#0F172A] dark:text-[#A3B1C6] dark:hover:bg-[#1A212C] dark:hover:text-[#F1F5F9]",
                      )}
                      href={href}
                      key={href}
                      onClick={handleLinkClick}
                    >
                      {active ? (
                        <span className="absolute left-0 top-1/2 -translate-y-1/2 h-4 w-[3px] rounded-r bg-[#2563EB] dark:bg-[#60A5FA]" />
                      ) : null}
                      <Icon
                        className={cn(
                          "h-4 w-4 shrink-0 transition-colors",
                          active
                            ? "text-[#2563EB] dark:text-[#60A5FA]"
                            : "text-[#5B6B82] dark:text-[#7E8DA3] group-hover:text-[#0F172A] dark:group-hover:text-[#F1F5F9]",
                        )}
                      />
                      <span className="truncate">{label}</span>
                    </Link>
                  );
                })}
              </nav>
            </div>
          ))}
        </div>

        <div className="border-t border-[#CFD9E6] px-3 pt-3 pb-4 dark:border-[#222936]">
          <div className="space-y-0.5">
            {secondaryActions.map(({ href, icon: Icon, label }) => (
              <Link
                aria-label={label}
                className="flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-[13px] font-medium text-[#334155] transition-colors hover:bg-[#DBE4F0]/80 hover:text-[#0F172A] dark:text-[#A3B1C6] dark:hover:bg-[#1A212C] dark:hover:text-[#F1F5F9]"
                href={href}
                key={href}
                onClick={handleLinkClick}
              >
                <Icon className="h-4 w-4 shrink-0 text-[#5B6B82] dark:text-[#7E8DA3]" />
                <span>{label}</span>
              </Link>
            ))}
          </div>

          <div className="mt-3 space-y-2">
            <WorkspaceSwitcher compact />
            {currency ? (
              <div className="flex items-center justify-end px-1">
                <span className="inline-flex items-center gap-1 rounded bg-[#DBE4F0] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#1E3A8A] dark:bg-[#1C2536] dark:text-[#93C5FD]">
                  {currency} ({symbol})
                </span>
              </div>
            ) : null}
          </div>
        </div>
      </DrawerContent>
    </Drawer>
  );
};
