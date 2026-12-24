export type SettingsTabId =
  | "account"
  | "business"
  | "whatsapp"
  | "whatsapp-notifications"
  | "team"
  | "billing"
  | "attendance"
  | "laundry"
  | "finance"
  | "advanced";

export interface SettingsTabMeta {
  id: SettingsTabId;
  label: string;
  hint: string;
}

export function getVisibleSettingsTabs(options: {
  canManage: boolean;
  enabledModuleKeys: string[];
}): SettingsTabMeta[] {
  const enabled = new Set(options.enabledModuleKeys.map((k) => k.toLowerCase()));
  const tabs: SettingsTabMeta[] = [
    {
      id: "account",
      label: "My Profile & Password",
      hint: "Your name and sign-in password",
    },
  ];

  if (!options.canManage) {
    return tabs;
  }

  tabs.push(
    {
      id: "business",
      label: "Business & Tools",
      hint: "Business name, language, and active tools",
    },
    {
      id: "whatsapp",
      label: "WhatsApp",
      hint: "Connect and check your WhatsApp number",
    },
    ...(enabled.has("laundry") ? [{
      id: "whatsapp-notifications" as const,
      label: "WhatsApp notifications",
      hint: "Choose automatic laundry updates for customers",
    }] : []),
    {
      id: "team",
      label: "Team & Access",
      hint: "Staff accounts and permissions",
    },
    {
      id: "billing",
      label: "Bills, Tax & Currency",
      hint: "Logo, GST, UPI / bank, and invoice layout",
    },
  );

  if (enabled.has("attendance")) {
    tabs.push({
      id: "attendance",
      label: "Attendance Rules",
      hint: "Default shift, weekly offs, late rules, and locks",
    });
  }

  if (enabled.has("laundry")) {
    tabs.push({
      id: "laundry",
      label: "Laundry Prices & Tags",
      hint: "Per-Kg rates, dry clean prices, and tag printer",
    });
  }

  if (enabled.has("finance")) {
    tabs.push({
      id: "finance",
      label: "Accounting & Locks",
      hint: "Activation date, period locks, and tax codes",
    });
  }

  tabs.push({
    id: "advanced",
    label: "More & Developer",
    hint: "Custom fields, webhooks, API logs, and test tools",
  });

  return tabs;
}

export function resolveActiveSettingsTab(
  requestedTab: string | null | undefined,
  visibleTabs: SettingsTabMeta[],
  canManage: boolean,
): SettingsTabId {
  if (requestedTab && visibleTabs.some((t) => t.id === requestedTab)) {
    return requestedTab as SettingsTabId;
  }
  if (canManage && visibleTabs.some((t) => t.id === "business")) {
    return "business";
  }
  return visibleTabs[0]?.id ?? "account";
}
