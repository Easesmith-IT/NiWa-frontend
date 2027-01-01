import {
  BellRing,
  Bot,
  CalendarClock,
  ContactRound,
  FileJson,
  Globe,
  ImagePlus,
  Inbox,
  LayoutDashboard,
  LayoutTemplate,
  MessageSquare,
  ScrollText,
  Settings,
  Slash,
  Sparkles,
  ListTodo,
  Webhook,
  Megaphone,
  Briefcase,
  Building2,
  GitFork,
  Package,
  Tag,
  Layers,
  Truck,
  Boxes,
  MapPin,
  History,
  ShoppingBag,
  FileText,
  CreditCard,
  RotateCcw,
  Users,
  ShoppingCart,
  Landmark,
  Receipt,
  Scale,
  BookOpen,
  TrendingUp,
  Wallet,
  FileSpreadsheet,
  Percent,
  Target,
  UserCheck,
  PhoneCall,
  Clock,
  CalendarDays,
  CalendarOff,
  Compass,
  ClipboardCheck,
} from "lucide-react";


export interface NavigationItem {
  href: string;
  icon: typeof Inbox;
  label: string;
  shortLabel?: string;
  keywords?: string[];
  description: string;
  moduleKey?: string;
  requiresWhatsApp?: boolean;
  allowSharedWhatsApp?: boolean;
  requiresManage?: boolean;
}

export interface NavigationGroup {
  label: string;
  items: NavigationItem[];
  moduleKey?: string;
  collapsible?: boolean;
  defaultCollapsed?: boolean;
}

export const navigationGroups: NavigationGroup[] = [
  {
    label: "Workspace",
    items: [
      {
        href: "/",
        icon: LayoutDashboard,
        label: "Dashboard",
        description: "Operational overview, store summary, and attention queues.",
      },
      {
        href: "/inbox",
        icon: Inbox,
        label: "Inbox",
        description: "Live customer conversations, context, and WhatsApp actions.",
      },
      {
        href: "/tasks",
        icon: ListTodo,
        label: "Tasks",
        description: "Follow-up execution, reminders, and due work.",
      },
    ],
  },
  {
    label: "CRM & Customers",
    items: [
      {
        href: "/crm/customer-360",
        icon: Users,
        label: "Customers",
        description: "All customers, companies, chats, addresses, and order history.",
      },
      {
        href: "/leads",
        icon: Target,
        label: "Leads",
        description: "Inbound prospects, qualification, and deal conversions.",
      },
      {
        href: "/deals",
        icon: Briefcase,
        label: "Deals",
        description: "Sales opportunities, stages, and pipeline progress.",
      },
    ],
  },
  {
    label: "Laundry",
    moduleKey: "laundry",
    collapsible: true,
    defaultCollapsed: false,
    items: [
      {
        href: "/laundry/orders",
        icon: ShoppingBag,
        label: "All Orders",
        description: "Create orders, track progress, and see what's due.",
        moduleKey: "laundry",
      },
      {
        href: "/laundry/receiving",
        icon: ClipboardCheck,
        label: "Check-In & Tags",
        description: "Confirm weight or pieces and print clothes tags.",
        moduleKey: "laundry",
      },
      {
        href: "/laundry/processing",
        icon: Layers,
        label: "Washing",
        description: "Mark orders as washed, dried, and ironed.",
        moduleKey: "laundry",
      },
      {
        href: "/laundry/packing",
        icon: Package,
        label: "Packing & Billing",
        description: "Pack bags, collect payment, and hand over to customer.",
        moduleKey: "laundry",
      },
      {
        href: "/pickup-delivery",
        icon: Truck,
        label: "Pickup & Delivery",
        description: "Assign riders and track home pickups and deliveries.",
        moduleKey: "pickup_delivery",
      },
      {
        href: "/laundry/settings",
        icon: Settings,
        label: "Prices & Settings",
        description: "Set per-Kg rates, dry clean prices, add-ons, and tag printer.",
        moduleKey: "laundry",
      },
    ],
  },
  {
    label: "Sales",
    moduleKey: "sales",
    collapsible: true,
    defaultCollapsed: true,
    items: [
      {
        href: "/sales/quotes",
        icon: FileText,
        label: "Quotes",
        description: "Customer price quotations, proposals, and orders conversion.",
        moduleKey: "sales",
      },
      {
        href: "/sales/orders",
        icon: ShoppingBag,
        label: "Sales Orders",
        description: "Commercial orders, status tracking, and inventory fulfillment.",
        moduleKey: "sales",
      },
      {
        href: "/sales/invoices",
        icon: FileText,
        label: "Invoices",
        description: "Billing documents, balance tracking, and financial records.",
        moduleKey: "sales",
      },
      {
        href: "/sales/payments",
        icon: CreditCard,
        label: "Payments",
        description: "Payment collection, receipt records, and invoice settlements.",
        moduleKey: "sales",
      },
      {
        href: "/sales/returns",
        icon: RotateCcw,
        label: "Sales Returns",
        description: "Customer returns, product restocking, and credit tracking.",
        moduleKey: "sales",
      },
    ],
  },
  {
    label: "Catalog & Stock",
    collapsible: true,
    defaultCollapsed: false,
    items: [
      {
        href: "/products",
        icon: Package,
        label: "Products",
        description: "Product catalog, variants, and pricing.",
        moduleKey: "products",
      },
      {
        href: "/inventory",
        icon: Boxes,
        label: "Stock",
        description: "Stock levels, on-hand counts, and availability.",
        moduleKey: "inventory",
      },
      {
        href: "/inventory/locations",
        icon: MapPin,
        label: "Locations",
        description: "Warehouses, stores, and stock locations.",
        moduleKey: "inventory",
      },
      {
        href: "/purchasing/orders",
        icon: ShoppingCart,
        label: "Purchase Orders",
        description: "Replenish stock, supplier orders, and receiving.",
        moduleKey: "purchasing",
      },
      {
        href: "/purchasing/returns",
        icon: RotateCcw,
        label: "Purchase Returns",
        description: "Supplier returns, debit notes, and stock deduction.",
        moduleKey: "purchasing",
      },
      {
        href: "/inventory/movements",
        icon: History,
        label: "Movements",
        description: "Stock movement ledger and audit history.",
        moduleKey: "inventory",
      },
      {
        href: "/products/categories",
        icon: Layers,
        label: "Categories",
        description: "Hierarchical product category tree.",
        moduleKey: "products",
      },
      {
        href: "/products/brands",
        icon: Tag,
        label: "Brands",
        description: "Product brand registry.",
        moduleKey: "products",
      },
      {
        href: "/products/suppliers",
        icon: Truck,
        label: "Suppliers",
        description: "Supplier contacts and variant links.",
        moduleKey: "products",
      },
    ],
  },
  {
    label: "Finance",
    moduleKey: "finance",
    collapsible: true,
    defaultCollapsed: true,
    items: [
      {
        href: "/finance",
        icon: Landmark,
        label: "Overview",
        description: "Financial overview, KPIs, and quick actions.",
        moduleKey: "finance",
      },
      {
        href: "/finance/receivables",
        icon: Wallet,
        label: "Receivables",
        description: "AR aging, customer balances, and ledger reconciliation.",
        moduleKey: "finance",
      },
      {
        href: "/finance/payables",
        icon: CreditCard,
        label: "Payables",
        description: "Supplier bills, payments, AP aging, and reconciliation.",
        moduleKey: "finance",
      },
      {
        href: "/finance/expenses",
        icon: Receipt,
        label: "Expenses",
        description: "Operating expenses, bills, and payment records.",
        moduleKey: "finance",
      },
      {
        href: "/finance/income",
        icon: TrendingUp,
        label: "Other Income",
        description: "Non-sales revenues and misc income tracking.",
        moduleKey: "finance",
      },
      {
        href: "/finance/journals",
        icon: BookOpen,
        label: "Journals",
        description: "Double-entry general journals and manual adjusting entries.",
        moduleKey: "finance",
      },
      {
        href: "/finance/accounts",
        icon: Layers,
        label: "Chart of Accounts",
        description: "Chart of Accounts hierarchy, balances, and ledger activity.",
        moduleKey: "finance",
      },
      {
        href: "/finance/reports",
        icon: FileSpreadsheet,
        label: "Reports",
        description: "Trial Balance, P&L, Balance Sheet, Cash Flow, and Tax Summary.",
        moduleKey: "finance",
      },
      {
        href: "/finance/reconciliation",
        icon: Scale,
        label: "Reconciliation",
        description: "AR, AP, and Bank statement reconciliation.",
        moduleKey: "finance",
      },
      {
        href: "/finance/taxes",
        icon: Percent,
        label: "Tax Codes",
        description: "Tax rates, GST codes, and default account mappings.",
        moduleKey: "finance",
      },
    ],
  },
  {
    label: "Attendance",
    moduleKey: "attendance",
    collapsible: true,
    defaultCollapsed: false,
    items: [
      {
        href: "/attendance",
        icon: Clock,
        label: "Overview",
        description: "Personal check-in/out, breaks, status, and attendance dashboard.",
        moduleKey: "attendance",
      },
      {
        href: "/attendance/register",
        icon: ClipboardCheck,
        label: "Team Register",
        description: "Daily team attendance register, exceptions, and manual entries.",
        moduleKey: "attendance",
      },
      {
        href: "/attendance/shifts",
        icon: CalendarClock,
        label: "Shifts & Rosters",
        description: "Fixed, flexible, overnight, and split shifts plus roster overrides.",
        moduleKey: "attendance",
      },
      {
        href: "/attendance/leave",
        icon: CalendarOff,
        label: "Leave",
        description: "Leave balances, requests, approvals, and leave types.",
        moduleKey: "attendance",
      },
      {
        href: "/attendance/holidays",
        icon: CalendarDays,
        label: "Holidays",
        description: "Workspace holidays, state-wise recommendations, and optional holidays.",
        moduleKey: "attendance",
      },
      {
        href: "/attendance/geofences",
        icon: Compass,
        label: "Geofences",
        description: "Office and branch geofence areas and member assignments.",
        moduleKey: "attendance",
      },
      {
        href: "/attendance/reports",
        icon: FileSpreadsheet,
        label: "Reports",
        description: "Monthly matrix, exception reports, CSV/PDF exports, and location audit.",
        moduleKey: "attendance",
      },
    ],
  },
  {
    label: "Automate",
    collapsible: true,
    defaultCollapsed: true,
    items: [
      {
        href: "/ai-agent",
        icon: Sparkles,
        label: "AI Assistant",
        description: "AI auto-reply setup, testing playground, and activity logs.",
        requiresManage: true,
      },
      {
        href: "/ai-calling",
        icon: PhoneCall,
        label: "AI Calling",
        description: "AI voice call sessions, recordings, transcripts, and handoffs.",
        moduleKey: "ai_calling",
        requiresManage: true,
      },
      {
        href: "/campaigns",
        icon: Megaphone,
        label: "Campaigns",
        description: "Bulk messaging operations.",
        requiresWhatsApp: true,
      },
      {
        href: "/templates",
        icon: LayoutTemplate,
        label: "Templates",
        description: "Synced WhatsApp message templates.",
        requiresWhatsApp: true,
      },
      {
        href: "/automations",
        icon: Bot,
        label: "Auto-Replies",
        description: "Automatic WhatsApp rules and follow-up actions.",
        requiresManage: true,
      },
      {
        href: "/scheduled",
        icon: CalendarClock,
        label: "Scheduled",
        description: "Queued, upcoming, and failed scheduled messages.",
        requiresWhatsApp: true,
      },
      {
        href: "/quick-replies",
        icon: Slash,
        label: "Quick Replies",
        description: "Reusable shortcut replies and variables.",
      },
      {
        href: "/media",
        icon: ImagePlus,
        label: "Media",
        description: "Media library for reusable assets.",
      },
      {
        href: "/usage",
        icon: Receipt,
        label: "WhatsApp Usage",
        description: "WhatsApp message pricing, allowance, and financial ledger.",
        requiresWhatsApp: true,
        allowSharedWhatsApp: true,
      },
    ],
  },
  {
    label: "Salon",
    moduleKey: "salon",
    items: [
      {
        href: "/salon",
        icon: CalendarDays,
        label: "Appointments & Queue",
        description: "Walk-ins, bookings, chairs in use, and taking payment.",
        moduleKey: "salon",
      },
      {
        href: "/salon/services",
        icon: Tag,
        label: "Services & Prices",
        description: "Add services, prices, and time needed.",
        moduleKey: "salon",
      },
      {
        href: "/salon/staff",
        icon: Users,
        label: "Stylists",
        description: "Add staff, working hours, and pay per job.",
        moduleKey: "salon",
      },
      {
        href: "/salon/reports",
        icon: TrendingUp,
        label: "Money & Staff Pay",
        description: "Daily money, paying staff commissions, tips, and top services.",
        moduleKey: "salon",
      },
      {
        href: "/salon/settings",
        icon: Settings,
        label: "Shop & Online Link",
        description: "Shop hours, chairs, WhatsApp reminders, and booking link.",
        moduleKey: "salon",
        requiresManage: true,
      },
    ],
  },
  {
    label: "Settings",
    items: [
      {
        href: "/settings",
        icon: Settings,
        label: "Settings",
        description: "Account, business tools, WhatsApp, team, bills, and module rules.",
      },
      {
        href: "/my-website",
        icon: Globe,
        label: "My Website",
        description: "Choose vehicles to show and publish or hide your website.",
        requiresManage: true,
        moduleKey: "vehicle_rentals",
      },
      {
        href: "/settings/modules",
        icon: Boxes,
        label: "Business Tools",
        description: "Enable or disable workspace tools and view setup status.",
        requiresManage: true,
      },
    ],
  },
];

const hiddenSettingsRoutes: Array<{ groupLabel: string; item: NavigationItem }> = [
  {
    groupLabel: "Laundry",
    item: {
      href: "/laundry/settings",
      icon: Settings,
      label: "Laundry Settings",
      description: "Configure kg/piece rate cards, urgent fees, and operational policies.",
      moduleKey: "laundry",
      requiresManage: true,
    },
  },
  {
    groupLabel: "Finance",
    item: {
      href: "/finance/settings",
      icon: Settings,
      label: "Finance Settings",
      description: "Activation date, period locks, and opening balances.",
      moduleKey: "finance",
      requiresManage: true,
    },
  },
  {
    groupLabel: "Attendance",
    item: {
      href: "/attendance/settings",
      icon: Settings,
      label: "Attendance Settings",
      description: "Timezone, default shift, rules, period locks, and WhatsApp templates.",
      moduleKey: "attendance",
      requiresManage: true,
    },
  },
  {
    groupLabel: "Settings",
    item: {
      href: "/webhooks",
      icon: Webhook,
      label: "Webhooks",
      description: "Webhook status and event processing.",
      requiresManage: true,
    },
  },
  {
    groupLabel: "Settings",
    item: {
      href: "/logs/api",
      icon: ScrollText,
      label: "API Logs",
      description: "Outbound and backend API request logs.",
      requiresManage: true,
    },
  },
  {
    groupLabel: "Settings",
    item: {
      href: "/logs/webhooks",
      icon: FileJson,
      label: "Webhook Logs",
      description: "Inbound webhook payload and processing logs.",
      requiresManage: true,
    },
  },
  {
    groupLabel: "Settings",
    item: {
      href: "/message-studio",
      icon: MessageSquare,
      label: "Message Studio",
      description: "Developer-oriented message payload testing.",
      requiresWhatsApp: true,
      requiresManage: true,
    },
  },
];

export const secondaryActions = [
  {
    href: "/search",
    icon: BellRing,
    label: "Search",
    description: "Cross-record search and discovery.",
  },
];

export const routeMeta = new Map(
  [
    ...navigationGroups.flatMap((group) => group.items),
    ...hiddenSettingsRoutes.map((entry) => entry.item),
    ...secondaryActions,
  ].map((item) => [item.href, item]),
);

export type GroupAccentTone = "emerald" | "violet" | "indigo" | "blue" | "amber" | "cyan" | "whatsapp" | "neutral";

const GROUP_ACCENT_STYLES: Record<GroupAccentTone, { iconBg: string; iconText: string; activeBg: string; activeText: string; bar: string }> = {
  emerald: {
    iconBg: "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300",
    iconText: "text-emerald-600 dark:text-emerald-400",
    activeBg: "bg-emerald-50/90 text-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-200",
    activeText: "text-emerald-700 dark:text-emerald-300",
    bar: "bg-emerald-600 dark:bg-emerald-400",
  },
  whatsapp: {
    iconBg: "bg-green-50 text-green-700 dark:bg-green-950/50 dark:text-green-300",
    iconText: "text-green-600 dark:text-green-400",
    activeBg: "bg-green-50/90 text-green-900 dark:bg-green-950/60 dark:text-green-200",
    activeText: "text-green-700 dark:text-green-300",
    bar: "bg-green-600 dark:bg-green-400",
  },
  violet: {
    iconBg: "bg-violet-50 text-violet-700 dark:bg-violet-950/50 dark:text-violet-300",
    iconText: "text-violet-600 dark:text-violet-400",
    activeBg: "bg-violet-50/90 text-violet-900 dark:bg-violet-950/60 dark:text-violet-200",
    activeText: "text-violet-700 dark:text-violet-300",
    bar: "bg-violet-600 dark:bg-violet-400",
  },
  indigo: {
    iconBg: "bg-indigo-50 text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300",
    iconText: "text-indigo-600 dark:text-indigo-400",
    activeBg: "bg-indigo-50/90 text-indigo-900 dark:bg-indigo-950/60 dark:text-indigo-200",
    activeText: "text-indigo-700 dark:text-indigo-300",
    bar: "bg-indigo-600 dark:bg-indigo-400",
  },
  blue: {
    iconBg: "bg-blue-50 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300",
    iconText: "text-blue-600 dark:text-blue-400",
    activeBg: "bg-blue-50/90 text-blue-900 dark:bg-blue-950/60 dark:text-blue-200",
    activeText: "text-blue-700 dark:text-blue-300",
    bar: "bg-blue-600 dark:bg-blue-400",
  },
  amber: {
    iconBg: "bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300",
    iconText: "text-amber-600 dark:text-amber-400",
    activeBg: "bg-amber-50/90 text-amber-900 dark:bg-amber-950/60 dark:text-amber-200",
    activeText: "text-amber-700 dark:text-amber-300",
    bar: "bg-amber-600 dark:bg-amber-400",
  },
  cyan: {
    iconBg: "bg-cyan-50 text-cyan-700 dark:bg-cyan-950/50 dark:text-cyan-300",
    iconText: "text-cyan-600 dark:text-cyan-400",
    activeBg: "bg-cyan-50/90 text-cyan-900 dark:bg-cyan-950/60 dark:text-cyan-200",
    activeText: "text-cyan-700 dark:text-cyan-300",
    bar: "bg-cyan-600 dark:bg-cyan-400",
  },
  neutral: {
    iconBg: "bg-zinc-100 text-zinc-700 dark:bg-zinc-800/70 dark:text-zinc-300",
    iconText: "text-zinc-600 dark:text-zinc-400",
    activeBg: "bg-primary-soft text-primary dark:bg-primary-soft dark:text-emerald-300",
    activeText: "text-primary dark:text-emerald-300",
    bar: "bg-primary dark:bg-emerald-400",
  },
};

const GROUP_LABEL_TONE: Record<string, GroupAccentTone> = {
  Workspace: "emerald",
  "CRM & Customers": "violet",
  Laundry: "indigo",
  Salon: "violet",
  Sales: "blue",
  "Catalog & Stock": "amber",
  Purchasing: "amber",
  Finance: "emerald",
  Attendance: "cyan",
  WhatsApp: "whatsapp",
  Automation: "whatsapp",
  Campaigns: "whatsapp",
  Settings: "neutral",
};

/**
 * Returns semantic accent classes for a navigation group so modules are visually distinct.
 */
export function getGroupAccentClasses(groupLabel: string) {
  const tone = GROUP_LABEL_TONE[groupLabel] ?? "neutral";
  return GROUP_ACCENT_STYLES[tone];
}

export interface RouteBreadcrumb {
  groupLabel: string;
  item: NavigationItem;
  isDetailSubpage: boolean;
}

/**
 * Resolves the most specific matching navigation group and item for a pathname
 * so the Topbar can render concise clickable breadcrumbs.
 */
export function getRouteBreadcrumb(pathname: string): RouteBreadcrumb {
  let bestGroup = navigationGroups[0];
  let bestItem = navigationGroups[0].items[0];
  let bestMatchLen = -1;

  for (const group of navigationGroups) {
    for (const item of group.items) {
      const matches =
        item.href === "/"
          ? pathname === "/"
          : pathname === item.href || pathname.startsWith(`${item.href}/`);
      if (matches && item.href.length > bestMatchLen) {
        bestGroup = group;
        bestItem = item;
        bestMatchLen = item.href.length;
      }
    }
  }

  for (const entry of hiddenSettingsRoutes) {
    const matches = pathname === entry.item.href || pathname.startsWith(`${entry.item.href}/`);
    if (matches && entry.item.href.length > bestMatchLen) {
      bestGroup = { label: entry.groupLabel, items: [entry.item] };
      bestItem = entry.item;
      bestMatchLen = entry.item.href.length;
    }
  }

  for (const sec of secondaryActions) {
    const matches = pathname === sec.href || pathname.startsWith(`${sec.href}/`);
    if (matches && sec.href.length > bestMatchLen) {
      bestGroup = { label: "Workspace", items: secondaryActions };
      bestItem = sec;
      bestMatchLen = sec.href.length;
    }
  }

  const isDetailSubpage = bestItem.href !== "/" && pathname !== bestItem.href && pathname.startsWith(`${bestItem.href}/`);
  return {
    groupLabel: bestGroup.label,
    item: bestItem,
    isDetailSubpage,
  };
}

/**
 * Filters navigation groups and items based on the active workspace's enabled modules.
 * - Items/groups without moduleKey are core and always included.
 * - Items/groups with moduleKey are included only if moduleKey is in enabledModuleKeys.
 * - Groups with no remaining items are omitted.
 */
export function filterNavigationByModules(
  groups: NavigationGroup[],
  enabledModuleKeys: string[]
): NavigationGroup[] {
  const enabledSet = new Set(enabledModuleKeys.map((k) => k.toLowerCase()));

  return groups
    .filter((group) => {
      if (group.moduleKey && !enabledSet.has(group.moduleKey.toLowerCase())) {
        return false;
      }
      return true;
    })
    .map((group) => ({
      ...group,
      items: group.items.filter((item) => {
        if (item.moduleKey && !enabledSet.has(item.moduleKey.toLowerCase())) {
          return false;
        }
        return true;
      }),
    }))
    .filter((group) => group.items.length > 0);
}

export interface MemberNavigationAccess {
  role?: string;
  accessMode?: "FULL" | "RESTRICTED";
  permissions?: Record<string, "NONE" | "READ" | "WRITE">;
}

function resolveNavPermissionTarget(item: NavigationItem, group: NavigationGroup): string | null {
  if (item.href === "/") return null;
  if (item.href === "/my-website") return "settings";
  if (item.href === "/inbox") return "communication.inbox";
  if (
    item.href === "/tasks" ||
    item.href.startsWith("/crm") ||
    item.href === "/leads" ||
    item.href === "/deals" ||
    item.href === "/contacts"
  ) {
    return "crm.customers";
  }
  if (item.href === "/pickup-delivery" || item.moduleKey === "pickup_delivery") {
    return "pickup_delivery.visits";
  }
  if (item.href === "/laundry/processing") return "laundry.processing";
  if (item.href === "/laundry/packing") return "laundry.packing";
  if (item.href === "/laundry/settings") return "laundry.settings";
  if (item.href.startsWith("/laundry") || group.moduleKey === "laundry") {
    return "laundry.orders";
  }
  if (item.href === "/salon/services") return "salon.services";
  if (item.href === "/salon/staff") return "salon.staff";
  if (item.href === "/salon/reports") return "salon.reports";
  if (item.href === "/salon/settings") return "salon.settings";
  if (item.href.startsWith("/salon") || group.moduleKey === "salon") {
    return "salon.appointments";
  }
  if (item.href.startsWith("/sales/invoices")) return "sales.invoices";
  if (item.href.startsWith("/sales/payments")) return "sales.payments";
  if (item.href.startsWith("/sales/refunds")) return "sales.refunds";
  if (item.href === "/sales") return null;
  if (item.href.startsWith("/sales") || group.moduleKey === "sales") return "sales.billing";
  if (item.href.startsWith("/products") || group.moduleKey === "products") return "products.catalog";
  if (item.href.startsWith("/inventory") || group.moduleKey === "inventory") return "inventory.stock";
  if (item.href.startsWith("/purchasing") || group.moduleKey === "purchasing") return "purchasing.orders";
  if (item.href.startsWith("/finance") || group.moduleKey === "finance") return "finance.overview";
  if (item.href.startsWith("/attendance") || group.moduleKey === "attendance") {
    return item.requiresManage ? "attendance.manage" : "attendance.self";
  }
  return item.moduleKey || group.moduleKey || null;
}

function hasNavPermission(
  access: MemberNavigationAccess | null | undefined,
  target: string | null,
): boolean {
  if (!target || !access || access.role === "owner" || access.accessMode !== "RESTRICTED") {
    return true;
  }
  const perms = access.permissions || {};
  const domain = target.split(".")[0];
  const level =
    perms[target] ??
    perms[`${domain}.*`] ??
    (domain === "sales" ? perms["sales.billing"] : undefined);
  return level === "READ" || level === "WRITE";
}

export function filterNavigationForExperience(
  groups: NavigationGroup[],
  options: {
    enabledModuleKeys: string[];
    canManage: boolean;
    hasConnectedWhatsApp: boolean;
    hasSharedWhatsApp?: boolean;
    isWhatsAppStatusKnown: boolean;
    membershipAccess?: MemberNavigationAccess | null;
  },
): NavigationGroup[] {
  const byModules = filterNavigationByModules(groups, options.enabledModuleKeys);

  return byModules
    .map((group) => ({
      ...group,
      items: group.items.filter((item) => {
        if (item.requiresManage && !options.canManage) {
          return false;
        }
        if (
          item.requiresWhatsApp &&
          options.isWhatsAppStatusKnown &&
          !options.hasConnectedWhatsApp &&
          !(item.allowSharedWhatsApp && options.hasSharedWhatsApp)
        ) {
          return false;
        }
        const target = resolveNavPermissionTarget(item, group);
        if (!hasNavPermission(options.membershipAccess, target)) {
          return false;
        }
        return true;
      }),
    }))
    .filter((group) => group.items.length > 0);
}
