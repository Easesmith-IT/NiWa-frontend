"use client";

import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { ChevronRight, Clock, LogOut, Menu, Plus, Search, Settings } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";

import { clearAccessToken } from "../../lib/auth";
import { clearActiveWorkspaceId } from "../../lib/workspace/workspace-state";
import { useWorkspace } from "../../lib/workspace/workspace-context";
import { disconnectCampaignSocket } from "../../features/campaigns/campaign.realtime";
import { logout } from "../../features/auth";
import { Button } from "../ui/button";
import { getRouteBreadcrumb } from "./navigation";
import { ThemeSwitcher } from "./theme-switcher";

const istDateFormatter = new Intl.DateTimeFormat("en-IN", {
  timeZone: "Asia/Kolkata",
  weekday: "short",
  day: "numeric",
  month: "short",
});

const istTimeFormatter = new Intl.DateTimeFormat("en-IN", {
  timeZone: "Asia/Kolkata",
  hour: "numeric",
  minute: "2-digit",
  hour12: true,
});

function getInitials(name?: string | null, email?: string | null): string {
  const source = name?.trim() || email?.trim() || "U";
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

interface TopbarProps {
  onOpenCommandPalette: () => void;
  onOpenMobileNav?: () => void;
  onOpenUniversalCreate?: () => void;
  onToggleSidebar: () => void;
}

export const Topbar = ({
  onOpenCommandPalette,
  onOpenMobileNav,
  onOpenUniversalCreate,
  onToggleSidebar,
}: TopbarProps) => {
  const router = useRouter();
  const pathname = usePathname();
  const queryClient = useQueryClient();
  const { user, activeMembership } = useWorkspace();
  const [istNow, setIstNow] = useState<{ date: string; time: string } | null>(null);
  const [accountOpen, setAccountOpen] = useState(false);
  const accountRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const updateClock = () => {
      const now = new Date();
      setIstNow({
        date: istDateFormatter.format(now),
        time: istTimeFormatter.format(now).toUpperCase(),
      });
    };
    updateClock();
    const timer = setInterval(updateClock, 15_000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!accountOpen) return;
    const handleOutside = (event: MouseEvent) => {
      if (accountRef.current && !accountRef.current.contains(event.target as Node)) {
        setAccountOpen(false);
      }
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setAccountOpen(false);
    };
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [accountOpen]);

  const handleLogout = async () => {
    try {
      await logout();
    } finally {
      clearAccessToken();
      clearActiveWorkspaceId();
      disconnectCampaignSocket();
      queryClient.clear();
      router.replace("/login");
    }
  };

  const breadcrumb = getRouteBreadcrumb(pathname);
  const RouteIcon = breadcrumb.item.icon;
  const initials = getInitials(user?.name, user?.email);

  return (
    <header className="sticky top-0 z-30 flex h-14 shrink-0 items-center justify-between gap-3 border-b border-[#D5DFEC] bg-[#EDF2F8]/90 px-4 backdrop-blur-md transition-colors dark:border-[#222936] dark:bg-[#131820]/90 md:px-5 lg:grid lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] lg:px-6">
      <div className="flex min-w-0 items-center gap-3">
        <Button
          aria-label="Open mobile navigation menu"
          className="h-8 w-8 rounded-md px-0 text-[#334155] hover:bg-[#DCE4F0] lg:hidden dark:text-[#CBD5E1] dark:hover:bg-[#1A212C]"
          onClick={onOpenMobileNav || onToggleSidebar}
          type="button"
          variant="ghost"
        >
          <Menu className="h-4 w-4" />
        </Button>
        <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-1.5 text-xs">
          <span className="hidden font-medium text-[#5B6B82] dark:text-[#7E8DA3] sm:inline">
            {breadcrumb.groupLabel}
          </span>
          <ChevronRight className="hidden h-3.5 w-3.5 shrink-0 text-[#94A3B8] dark:text-[#475569] sm:inline" />
          <Link
            className="inline-flex min-w-0 items-center gap-1.5 rounded-lg px-1.5 py-1 text-sm font-semibold text-[#0F172A] transition-colors hover:bg-white/70 dark:text-[#F1F5F9] dark:hover:bg-[#1A212C]"
            href={breadcrumb.item.href}
            title={breadcrumb.item.description}
          >
            <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-[#D5DFEC] bg-white/90 text-[#2563EB] shadow-sm dark:border-[#263040] dark:bg-[#1B2330] dark:text-[#60A5FA]">
              <RouteIcon className="h-3.5 w-3.5 shrink-0" />
            </span>
            <span className="truncate">{breadcrumb.item.label}</span>
          </Link>
          {breadcrumb.isDetailSubpage ? (
            <>
              <ChevronRight className="h-3.5 w-3.5 shrink-0 text-[#94A3B8] dark:text-[#475569]" />
              <span className="truncate rounded bg-white/80 px-2 py-0.5 text-[11px] font-medium text-[#475569] ring-1 ring-[#D5DFEC] dark:bg-[#1A212C] dark:text-[#94A3B8] dark:ring-[#263040]">
                Detail View
              </span>
            </>
          ) : null}
        </nav>
      </div>

      {/* Centered 12-hour Indian Standard Time (IST) clock with date */}
      <div
        aria-label="Indian Standard Time clock"
        className="hidden items-center justify-center md:flex"
      >
        <div className="inline-flex items-center gap-2 rounded-full border border-[#D5DFEC] bg-white/80 px-3 py-1 text-xs font-medium text-[#1E293B] shadow-sm dark:border-[#263040] dark:bg-[#1A212C]/85 dark:text-[#E2E8F0]">
          <Clock className="h-3.5 w-3.5 shrink-0 text-[#2563EB] dark:text-[#60A5FA]" />
          {istNow ? (
            <span className="flex items-center gap-1.5 tabular-nums whitespace-nowrap">
              <span className="text-[#5B6B82] dark:text-[#94A3B8]">{istNow.date}</span>
              <span className="text-[#CBD5E1] dark:text-[#334155]">•</span>
              <span className="font-semibold">{istNow.time}</span>
              <span className="rounded bg-[#EDF2F8] px-1 py-0.5 text-[10px] font-semibold text-[#475569] dark:bg-[#11151C] dark:text-[#94A3B8]">
                IST
              </span>
            </span>
          ) : (
            <span className="h-3.5 w-28 animate-pulse rounded bg-[#DCE4F0] dark:bg-[#263040]" />
          )}
        </div>
      </div>

      <div className="flex items-center justify-end gap-2">
        {onOpenUniversalCreate && (
          <Button
            aria-label="Open Universal Create menu"
            className="h-8.5 gap-1.5 rounded-lg bg-[#176B4D] px-3 text-xs font-medium text-white shadow-sm hover:bg-[#12583F] dark:bg-[#208560] dark:hover:bg-[#176B4D]"
            onClick={onOpenUniversalCreate}
            type="button"
          >
            <Plus className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Create</span>
          </Button>
        )}
        <button
          className="hidden h-8.5 w-[210px] items-center gap-2 rounded-lg border border-[#D5DFEC] bg-white/85 px-2.5 text-xs text-[#5B6B82] shadow-sm transition-colors hover:border-[#94A3B8] hover:text-[#0F172A] dark:border-[#263040] dark:bg-[#1A212C]/90 dark:text-[#94A3B8] dark:hover:border-[#3B4961] dark:hover:text-[#F1F5F9] xl:flex xl:w-[240px]"
          onClick={onOpenCommandPalette}
          type="button"
        >
          <Search className="h-3.5 w-3.5 shrink-0 text-[#5B6B82] dark:text-[#7E8DA3]" />
          <span className="flex-1 truncate text-left">Search...</span>
          <kbd className="rounded border border-[#D5DFEC] bg-[#EDF2F8] px-1.5 py-0.5 text-[10px] font-medium text-[#475569] dark:border-[#263040] dark:bg-[#11151C] dark:text-[#94A3B8]">
            Ctrl K
          </kbd>
        </button>
        <Button
          aria-label="Search"
          className="h-8 w-8 rounded-md px-0 text-[#5B6B82] hover:bg-[#DCE4F0] hover:text-[#0F172A] xl:hidden dark:text-[#94A3B8] dark:hover:bg-[#1A212C]"
          onClick={onOpenCommandPalette}
          type="button"
          variant="ghost"
        >
          <Search className="h-4 w-4" />
        </Button>

        <ThemeSwitcher />

        <div className="relative" ref={accountRef}>
          <button
            aria-expanded={accountOpen}
            aria-haspopup="menu"
            aria-label="Account menu"
            className="relative flex h-8.5 items-center gap-2 rounded-full border border-[#D5DFEC] bg-white/85 p-0.5 pr-2 text-xs font-medium text-[#0F172A] shadow-sm transition-colors hover:border-[#94A3B8] dark:border-[#263040] dark:bg-[#1A212C] dark:text-[#F1F5F9]"
            onClick={() => setAccountOpen((prev) => !prev)}
            title="Account & Status"
            type="button"
          >
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#1E293B] text-[11px] font-semibold text-white dark:bg-[#2563EB]">
              {initials}
            </span>
            <span
              className="h-2 w-2 rounded-full bg-emerald-500"
              title="Connected"
            />
          </button>

          {accountOpen ? (
            <div
              aria-orientation="vertical"
              className="absolute right-0 top-full z-50 mt-1.5 w-56 rounded-lg border border-[#D5DFEC] bg-white p-1.5 shadow-floating dark:border-[#263040] dark:bg-[#171C24] dark:shadow-modal"
              role="menu"
            >
              <div className="border-b border-[#E2E8F0] px-2.5 py-2 dark:border-[#222936]">
                <p className="truncate text-xs font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                  {user?.name || "Workspace User"}
                </p>
                {user?.email ? (
                  <p className="truncate text-[11px] text-[#5B6B82] dark:text-[#7E8DA3]">
                    {user.email}
                  </p>
                ) : null}
                <div className="mt-1.5 flex items-center justify-between text-[10px]">
                  <span className="inline-flex items-center gap-1 font-medium text-emerald-700 dark:text-emerald-400">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                    Live
                  </span>
                  {activeMembership?.role ? (
                    <span className="rounded bg-[#EDF2F8] px-1.5 py-0.5 font-medium capitalize text-[#475569] dark:bg-[#1A212C] dark:text-[#94A3B8]">
                      {activeMembership.role.toLowerCase()}
                    </span>
                  ) : null}
                </div>
              </div>
              <div className="mt-1 space-y-0.5">
                <Link
                  className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-xs font-medium text-[#334155] transition-colors hover:bg-[#EDF2F8] hover:text-[#0F172A] dark:text-[#CBD5E1] dark:hover:bg-[#1A212C]"
                  href="/settings/workspace"
                  onClick={() => setAccountOpen(false)}
                  role="menuitem"
                >
                  <Settings className="h-3.5 w-3.5 text-[#5B6B82] dark:text-[#7E8DA3]" />
                  Workspace Settings
                </Link>
                <button
                  className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-xs font-medium text-rose-600 transition-colors hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/30"
                  onClick={() => {
                    setAccountOpen(false);
                    void handleLogout();
                  }}
                  role="menuitem"
                  type="button"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Sign out
                </button>
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </header>
  );
};
