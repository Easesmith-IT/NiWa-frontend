"use client";

import { useMemo } from "react";
import { Car, Briefcase, ShoppingBag, Target, UserPlus } from "lucide-react";
import {
  useUserWorkspacesQuery,
  useWorkspaceOnboardingQuery,
} from "../../features/onboarding/onboarding.queries";
import type {
  BusinessTypeId,
  InterfaceLanguage,
} from "../../features/onboarding/onboarding.types";
import { useWhatsAppConnections } from "../../features/whatsapp-connections/whatsapp-connections.queries";
import { getStoredInterfaceLanguage, getUiCopy, type UiCopy } from "../i18n/ui-copy";
import { useWorkspaceModules } from "./use-workspace-modules";
import { useWorkspace } from "./workspace-context";

export interface ThirdDestination {
  href: string;
  label: string;
  icon: typeof ShoppingBag;
  primaryActionLabel: string;
  primaryActionHref: string;
}

export interface UnsupportedBusinessWorkflow {
  businessTypeId: BusinessTypeId;
  expectedTabLabel: string;
  expectedPrimaryAction: string;
  missingContract: string;
}

export function resolveBusinessExperience(params: {
  businessTypeId: BusinessTypeId | null | undefined;
  enabledModuleKeys: string[];
  isConfirmed: boolean;
  copy: UiCopy;
}): {
  thirdDestination: ThirdDestination | null;
  primaryActionLabel: string;
  primaryActionHref: string;
  unsupportedWorkflow: UnsupportedBusinessWorkflow | null;
} {
  const { businessTypeId, enabledModuleKeys, isConfirmed, copy } = params;
  const enabledSet = new Set(enabledModuleKeys.map((k) => k.toLowerCase()));

  if (!isConfirmed) {
    return {
      thirdDestination: null,
      primaryActionLabel: copy.actions.addCustomer,
      primaryActionHref: "/contacts",
      unsupportedWorkflow: null,
    };
  }

  if (
    (businessTypeId === "retail" ||
      businessTypeId === "wholesale_distribution" ||
      businessTypeId === "online_sellers") &&
    enabledSet.has("sales")
  ) {
    return {
      thirdDestination: {
        href: "/sales/orders",
        label: copy.nav.orders,
        icon: ShoppingBag,
        primaryActionLabel: copy.actions.newOrder,
        primaryActionHref: "/sales/orders?action=create",
      },
      primaryActionLabel: copy.actions.newOrder,
      primaryActionHref: "/sales/orders?action=create",
      unsupportedWorkflow: null,
    };
  }

  if (businessTypeId === "real_estate" && enabledSet.has("crm")) {
    return {
      thirdDestination: {
        href: "/leads",
        label: copy.nav.leads,
        icon: Target,
        primaryActionLabel: copy.actions.addLead,
        primaryActionHref: "/leads?action=create",
      },
      primaryActionLabel: copy.actions.addLead,
      primaryActionHref: "/leads?action=create",
      unsupportedWorkflow: null,
    };
  }

  if (businessTypeId === "vehicle_rentals" && enabledSet.has("vehicle_rentals")) {
    const action = { primaryActionLabel: "Check availability", primaryActionHref: "/vehicle-rentals" };
    return {
      thirdDestination: { href: "/vehicle-rentals", label: "Vehicles", icon: Car, ...action },
      ...action,
      unsupportedWorkflow: null,
    };
  }

  if (businessTypeId === "laundry" && enabledSet.has("laundry")) {
    return {
      thirdDestination: {
        href: "/laundry/orders",
        label: "Laundry",
        icon: ShoppingBag,
        primaryActionLabel: "New laundry order",
        primaryActionHref: "/laundry/orders?action=create",
      },
      primaryActionLabel: "New laundry order",
      primaryActionHref: "/laundry/orders?action=create",
      unsupportedWorkflow: null,
    };
  }

  if (businessTypeId === "salon" && enabledSet.has("salon")) {
    return {
      thirdDestination: {
        href: "/salon",
        label: "Appointments",
        icon: Briefcase,
        primaryActionLabel: "New appointment",
        primaryActionHref: "/salon?action=create",
      },
      primaryActionLabel: "New appointment",
      primaryActionHref: "/salon?action=create",
      unsupportedWorkflow: null,
    };
  }

  if (
    businessTypeId === "services_bookings" ||
    businessTypeId === "travel_agents"
  ) {
    return {
      thirdDestination: null,
      primaryActionLabel: copy.actions.addCustomer,
      primaryActionHref: "/contacts",
      unsupportedWorkflow: {
        businessTypeId,
        expectedTabLabel: "Bookings",
        expectedPrimaryAction: "New booking",
        missingContract: "Backend booking module & list/create endpoints do not exist yet.",
      },
    };
  }

  if (businessTypeId === "b2b_manufacturing_trading") {
    return {
      thirdDestination: null,
      primaryActionLabel: copy.actions.addCustomer,
      primaryActionHref: "/contacts",
      unsupportedWorkflow: {
        businessTypeId,
        expectedTabLabel: "Enquiries",
        expectedPrimaryAction: "Add enquiry",
        missingContract: "Backend enquiry module & list/create endpoints do not exist yet.",
      },
    };
  }

  if (businessTypeId === "clinics_diagnostics") {
    return {
      thirdDestination: null,
      primaryActionLabel: copy.actions.addCustomer,
      primaryActionHref: "/contacts",
      unsupportedWorkflow: {
        businessTypeId,
        expectedTabLabel: "Appointments",
        expectedPrimaryAction: "New appointment",
        missingContract: "Backend appointment module & clinic reception endpoints do not exist yet.",
      },
    };
  }

  if (businessTypeId === "auto_machinery_equipment") {
    return {
      thirdDestination: null,
      primaryActionLabel: copy.actions.addCustomer,
      primaryActionHref: "/contacts",
      unsupportedWorkflow: {
        businessTypeId,
        expectedTabLabel: "Jobs",
        expectedPrimaryAction: "New job",
        missingContract: "Backend service job module & list/create endpoints do not exist yet.",
      },
    };
  }

  // Default fallback when onboarding not yet set or sales disabled for order-based business
  return {
    thirdDestination: enabledSet.has("sales")
      ? {
          href: "/sales/orders",
          label: copy.nav.orders,
          icon: Briefcase,
          primaryActionLabel: copy.actions.newOrder,
          primaryActionHref: "/sales/orders?action=create",
        }
      : null,
    primaryActionLabel: enabledSet.has("sales") ? copy.actions.newOrder : copy.actions.addCustomer,
    primaryActionHref: enabledSet.has("sales") ? "/sales/orders?action=create" : "/contacts",
    unsupportedWorkflow: null,
  };
}

export function useWorkspaceExperience() {
  const { activeWorkspaceId, activeMembership } = useWorkspace();
  const onboardingQuery = useWorkspaceOnboardingQuery();
  const workspacesQuery = useUserWorkspacesQuery(!!activeWorkspaceId);
  const {
    modules,
    enabledModuleKeys,
    isModuleEnabled,
    isConfirmed: modulesConfirmed,
    isLoading: modulesLoading,
    isError: modulesError,
    refetch: refetchModules,
  } = useWorkspaceModules();
  const whatsappQuery = useWhatsAppConnections();

  const onboarding = onboardingQuery.data?.onboarding ?? null;
  const catalog = onboardingQuery.data?.catalog ?? null;
  const canManage =
    onboardingQuery.data?.canManage ??
    (activeMembership?.role === "owner" || activeMembership?.role === "admin");

  const interfaceLanguage: InterfaceLanguage =
    onboarding?.interfaceLanguage ?? getStoredInterfaceLanguage(activeWorkspaceId);
  const copy = useMemo(() => getUiCopy(interfaceLanguage), [interfaceLanguage]);

  const activeWorkspaceMeta = useMemo(
    () => (workspacesQuery.data ?? []).find((w) => w.workspaceId === activeWorkspaceId) ?? null,
    [workspacesQuery.data, activeWorkspaceId],
  );

  const activeBusinessName =
    onboarding?.businessName?.trim() ||
    activeWorkspaceMeta?.businessName?.trim() ||
    (activeWorkspaceId ? `Workspace #${activeWorkspaceId.slice(-6)}` : "No Active Workspace");

  const connections = whatsappQuery.data?.connections ?? [];
  const hasConnectedWhatsApp = connections.some(
    (c) => !c.shared && c.connectionStatus?.toUpperCase() === "CONNECTED",
  );
  const hasSharedWhatsApp = connections.some(
    (c) => Boolean(c.shared) && c.connectionStatus?.toUpperCase() === "CONNECTED",
  );
  const isWhatsAppStatusKnown = !whatsappQuery.isLoading && !whatsappQuery.isError;

  const businessExperience = useMemo(
    () =>
      resolveBusinessExperience({
        businessTypeId: onboarding?.businessTypeId,
        enabledModuleKeys,
        isConfirmed: modulesConfirmed,
        copy,
      }),
    [onboarding?.businessTypeId, enabledModuleKeys, modulesConfirmed, copy],
  );

  const isClinicWorkspace = onboarding?.businessTypeId === "clinics_diagnostics";

  return {
    activeWorkspaceId,
    activeWorkspaceMeta,
    workspaces: workspacesQuery.data ?? [],
    workspacesLoading: workspacesQuery.isLoading,
    activeBusinessName,
    onboarding,
    catalog,
    canManage,
    canBook: onboardingQuery.data?.canBook === true,
    interfaceLanguage,
    copy,
    modules,
    enabledModuleKeys,
    isModuleEnabled,
    modulesConfirmed,
    modulesLoading,
    modulesError,
    refetchModules,
    onboardingLoading: onboardingQuery.isLoading,
    onboardingError: onboardingQuery.isError,
    refetchOnboarding: onboardingQuery.refetch,
    hasConnectedWhatsApp,
    hasSharedWhatsApp,
    isWhatsAppStatusKnown,
    isClinicWorkspace,
    ...businessExperience,
    fallbackIcon: UserPlus,
  };
}
