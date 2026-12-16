"use client";

import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { ChevronDown, ChevronRight, LogOut, Menu, Plus, Search, Settings } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";

import { clearAccessToken } from "../../lib/auth";
import { clearActiveWorkspaceId } from "../../lib/workspace/workspace-state";
import { useWorkspace } from "../../lib/workspace/workspace-context";
import { disconnectCampaignSocket } from "../../features/campaigns/campaign.realtime";
import { logout } from "../../features/auth";
import { Button } from "../ui/button";
import { getGroupAccentClasses, getRouteBreadcrumb } from "./navigation";
import { ThemeSwitcher } from "./theme-switcher";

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
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenuOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [menuOpen]);

  const userName = user?.name?.trim() || user?.email || "Account";
  const initials = userName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || "")
    .join("") || "U";

  const handleLogout = async () => {
    setMenuOpen(false);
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
  const groupAccent = getGroupAccentClasses(breadcrumb.groupLabel);

  return (
    <header className="sticky top-0 z-30 flex h-14 shrink-0 items-center justify-between gap-3 border-b border-[#E4E4E7]/80 bg-[#FAF9F6]/85 px-4 backdrop-blur-md transition-colors dark:border-[#24272A]/80 dark:bg-[#121416]/85 md:px-5 lg:px-6">
      <div className="flex min-w-0 items-center gap-3">
        <Button
          aria-label="Open mobile navigation menu"
          className="h-8 w-8 rounded-lg px-0 lg:hidden"
          onClick={onOpenMobileNav || onToggleSidebar}
          type="button"
          variant="ghost"
        >
          <Menu className="h-4 w-4" />
        </Button>
        <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-1.5 text-xs">
          <span className="hidden font-medium text-muted-foreground sm:inline">
            {breadcrumb.groupLabel}
          </span>
          <ChevronRight className="hidden h-3.5 w-3.5 shrink-0 text-muted-foreground/60 sm:inline" />
          <Link
            className="inline-flex min-w-0 items-center gap-2 rounded-lg px-1.5 py-1 text-[15px] font-semibold tracking-tight text-foreground transition-colors hover:bg-black/[0.04] dark:hover:bg-white/[0.06]"
            href={breadcrumb.item.href}
            title={breadcrumb.item.description}
          >
            <span className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md ${groupAccent.iconBg}`}>
              <RouteIcon className="h-3.5 w-3.5 shrink-0" />
            </span>
            <span className="truncate">{breadcrumb.item.label}</span>
          </Link>
          {breadcrumb.isDetailSubpage ? (
            <>
              <ChevronRight className="h-3.5 w-3.5 shrink-0 text-muted-foreground/60" />
              <span className="truncate rounded-md bg-black/[0.05] px-2 py-0.5 text-[11px] font-medium text-muted-foreground dark:bg-white/[0.07]">
                Detail View
              </span>
            </>
          ) : null}
        </nav>
      </div>

      <div className="flex items-center gap-2">
        {onOpenUniversalCreate && (
          <Button
            aria-label="Open Universal Create menu"
            className="h-8.5 gap-1.5 rounded-lg bg-[#176B4D] px-3 text-xs font-semibold text-white shadow-sm hover:bg-[#12583F] dark:bg-[#208560] dark:hover:bg-[#176B4D]"
            onClick={onOpenUniversalCreate}
            type="button"
          >
            <Plus className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Create</span>
          </Button>
        )}
        <button
          className="hidden h-8.5 min-w-[240px] items-center gap-2 rounded-lg border border-black/10 bg-black/[0.03] px-3 text-xs text-muted-foreground transition-colors hover:border-black/20 hover:bg-black/[0.05] hover:text-foreground dark:border-white/10 dark:bg-white/[0.04] dark:hover:border-white/20 md:flex"
          onClick={onOpenCommandPalette}
          type="button"
        >
          <Search className="h-3.5 w-3.5 shrink-0" />
          <span className="flex-1 text-left truncate">Search anything or jump to a page...</span>
          <kbd className="rounded border border-black/10 bg-white/80 px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground dark:border-white/10 dark:bg-[#1B1D20]">Ctrl K</kbd>
        </button>
        <Button
          aria-label="Search"
          className="h-8 w-8 rounded-lg px-0 text-muted-foreground md:hidden"
          onClick={onOpenCommandPalette}
          type="button"
          variant="ghost"
        >
          <Search className="h-4 w-4" />
        </Button>
        <ThemeSwitcher />
        <div className="relative" ref={menuRef}>
          <button
            type="button"
            aria-label="Account menu"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((v) => !v)}
            title={`${userName} · API Live`}
            className="inline-flex h-8.5 items-center gap-2 rounded-lg border border-black/10 bg-white/80 px-2 py-1 text-xs font-medium text-foreground shadow-sm transition-colors hover:bg-white dark:border-white/10 dark:bg-[#1B1D20] dark:hover:bg-[#22252A]"
          >
            <span className="relative flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-[#176B4D] text-[11px] font-bold text-white">
              {initials}
              <span className="absolute -bottom-0.5 -right-0.5 h-2 w-2 rounded-full border border-white bg-emerald-500 dark:border-[#1B1D20]" />
            </span>
            <span className="hidden max-w-[110px] truncate sm:inline">{userName}</span>
            <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
          </button>

          {menuOpen ? (
            <div className="absolute right-0 mt-1.5 w-52 rounded-xl border border-border bg-card p-1.5 shadow-floating z-50">
              <div className="border-b border-border/70 px-2.5 py-2">
                <p className="truncate text-xs font-semibold text-foreground">{userName}</p>
                <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-muted-foreground">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                  <span>API Live</span>
                  {activeMembership?.role ? (
                    <span>· {activeMembership.role.toLowerCase()}</span>
                  ) : null}
                </div>
              </div>
              <div className="pt-1 space-y-0.5">
                <Link
                  href="/settings"
                  onClick={() => setMenuOpen(false)}
                  className="flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-medium text-foreground hover:bg-muted transition-colors"
                >
                  <Settings className="h-3.5 w-3.5 text-muted-foreground" />
                  Settings
                </Link>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-medium text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/40 transition-colors"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Logout
                </button>
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </header>
  );
};
