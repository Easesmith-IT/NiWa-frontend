import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { AxiosError, AxiosHeaders } from "axios";
import {
  filterNavigationForExperience,
  navigationGroups,
} from "../../components/layout/navigation";
import { getUiCopy } from "../../lib/i18n/ui-copy";
import { resolveBusinessExperience } from "../../lib/workspace/use-workspace-experience";
import { isModuleEnabledInState } from "../../lib/workspace/use-workspace-modules";
import {
  classifyOnboardingSaveError,
  clearOnboardingDraft,
  filterValidModuleKeys,
  getBlockingDependents,
  loadOnboardingDraft,
  resolveCatalogSelection,
  saveOnboardingDraft,
} from "./onboarding.logic";
import type {
  BusinessTypeId,
  CatalogModuleDefinition,
  OnboardingCatalog,
  WorkspaceModuleView,
} from "./onboarding.types";

const SAMPLE_MODULES: CatalogModuleDefinition[] = [
  { key: "crm", name: "CRM Suite", description: "CRM", dependencies: [], isCore: true },
  { key: "communication", name: "Communication", description: "WhatsApp", dependencies: [], isCore: true },
  { key: "products", name: "Products", description: "Products", dependencies: [], isCore: false },
  { key: "inventory", name: "Inventory", description: "Inventory", dependencies: ["products"], isCore: false },
  { key: "sales", name: "Sales", description: "Sales", dependencies: ["products"], isCore: false },
  { key: "purchasing", name: "Purchasing", description: "Purchasing", dependencies: ["products", "inventory"], isCore: false },
  { key: "finance", name: "Finance", description: "Finance", dependencies: [], isCore: false },
];

const SAMPLE_CATALOG: OnboardingCatalog = {
  moduleCatalogVersion: 2,
  modules: SAMPLE_MODULES,
  businessTypes: [],
};

class StorageMock implements Storage {
  private store: Record<string, string> = {};
  get length() {
    return Object.keys(this.store).length;
  }
  key(index: number) {
    return Object.keys(this.store)[index] ?? null;
  }
  getItem(key: string) {
    return this.store[key] ?? null;
  }
  setItem(key: string, value: string) {
    this.store[key] = String(value);
  }
  removeItem(key: string) {
    delete this.store[key];
  }
  clear() {
    this.store = {};
  }
}

describe("Workspace modules confirmed state", () => {
  const sampleViews: WorkspaceModuleView[] = [
    {
      key: "crm",
      name: "CRM",
      description: "CRM",
      isCore: true,
      dependencies: [],
      status: "ENABLED",
      setupStatus: "READY",
      selectionSource: "required",
      catalogVersion: 1,
    },
    {
      key: "sales",
      name: "Sales",
      description: "Sales",
      isCore: false,
      dependencies: ["products"],
      status: "DISABLED",
      setupStatus: "DISABLED",
      selectionSource: "user_disabled",
      catalogVersion: 1,
    },
  ];

  it("does not enable modules while unconfirmed/loading", () => {
    expect(isModuleEnabledInState("sales", sampleViews, false)).toBe(false);
    expect(isModuleEnabledInState("communication", sampleViews, false)).toBe(false);
  });

  it("returns true only for confirmed ENABLED modules", () => {
    expect(isModuleEnabledInState("crm", sampleViews, true)).toBe(true);
    expect(isModuleEnabledInState("sales", sampleViews, true)).toBe(false);
    expect(isModuleEnabledInState("communication", sampleViews, true)).toBe(false);
  });
});

describe("Onboarding dependency resolution and error handling", () => {
  it("resolves transitive dependencies and reports auto-added keys", () => {
    const salesOnly = resolveCatalogSelection(["sales"], SAMPLE_MODULES);
    expect(salesOnly.resolvedKeys).toEqual(expect.arrayContaining(["sales", "products"]));
    expect(salesOnly.autoAddedKeys).toEqual(["products"]);

    const purchasingOnly = resolveCatalogSelection(["purchasing"], SAMPLE_MODULES);
    expect(purchasingOnly.resolvedKeys).toEqual(
      expect.arrayContaining(["purchasing", "inventory", "products"]),
    );
    expect(purchasingOnly.autoAddedKeys).toEqual(expect.arrayContaining(["inventory", "products"]));
  });

  it("identifies blocking dependents before disabling a required module", () => {
    const blockers = getBlockingDependents("products", ["sales", "products"], SAMPLE_MODULES);
    expect(blockers.map((b) => b.key)).toEqual(["sales"]);

    const noBlockers = getBlockingDependents("products", ["products", "finance"], SAMPLE_MODULES);
    expect(noBlockers).toEqual([]);
  });

  it("retains valid optional keys on stale catalog 409", () => {
    expect(filterValidModuleKeys(["sales", "removed_module", "crm"], SAMPLE_CATALOG)).toEqual(["sales"]);
  });

  it("classifies 409, 403, 400 and lost-response errors accurately", () => {
    const headers = new AxiosHeaders();
    const err409 = new AxiosError("Conflict", "ERR_BAD_REQUEST", undefined, undefined, {
      status: 409,
      statusText: "Conflict",
      headers,
      config: { headers },
      data: { message: "Setup options have changed." },
    });
    expect(classifyOnboardingSaveError(err409).kind).toBe("stale_catalog");

    const err403 = new AxiosError("Forbidden", "ERR_BAD_REQUEST", undefined, undefined, {
      status: 403,
      statusText: "Forbidden",
      headers,
      config: { headers },
      data: { message: "Forbidden" },
    });
    expect(classifyOnboardingSaveError(err403).kind).toBe("forbidden");

    const err400 = new AxiosError("Bad Request", "ERR_BAD_REQUEST", undefined, undefined, {
      status: 400,
      statusText: "Bad Request",
      headers,
      config: { headers },
      data: { message: "Unsupported business type" },
    });
    expect(classifyOnboardingSaveError(err400).kind).toBe("validation");

    const lostErr = new AxiosError("Network Error", "ERR_NETWORK");
    expect(classifyOnboardingSaveError(lostErr).kind).toBe("lost_response");
  });
});

describe("Onboarding draft isolation across workspaces", () => {
  const originalWindow = globalThis.window;

  beforeEach(() => {
    globalThis.window = {
      sessionStorage: new StorageMock(),
    } as unknown as Window & typeof globalThis;
  });

  afterEach(() => {
    globalThis.window = originalWindow;
  });

  it("scopes drafts by workspaceId and clears all drafts on workspace switch", () => {
    saveOnboardingDraft({
      workspaceId: "ws_1",
      step: 2,
      interfaceLanguage: "hinglish",
      businessName: "Shop A",
      businessTypeId: "retail",
      selectedModuleKeys: ["sales", "products"],
      showAllTools: false,
    });
    expect(loadOnboardingDraft("ws_1")?.businessName).toBe("Shop A");
    expect(loadOnboardingDraft("ws_2")).toBeNull();

    clearOnboardingDraft();
    expect(loadOnboardingDraft("ws_1")).toBeNull();
  });
});

describe("Permission-aware & WhatsApp-aware navigation", () => {
  it("shows My Website only for managers with rental tools", () => {
    const visible = (canManage: boolean, enabledModuleKeys: string[]) =>
      filterNavigationForExperience(navigationGroups, {
        canManage, enabledModuleKeys, hasConnectedWhatsApp: false, isWhatsAppStatusKnown: true,
      }).some(group => group.items.some(item => item.href === "/my-website"));
    expect(visible(true, ["my_website", "vehicle_rentals"])).toBe(true);
    expect(visible(false, ["my_website", "vehicle_rentals"])).toBe(false);
    expect(visible(true, ["my_website", "laundry"])).toBe(false);
  });

  it("hides admin-only and WhatsApp-only routes when unauthorized or disconnected", () => {
    const filtered = filterNavigationForExperience(navigationGroups, {
      enabledModuleKeys: ["crm"],
      canManage: false,
      hasConnectedWhatsApp: false,
      isWhatsAppStatusKnown: true,
    });
    const hrefs = filtered.flatMap((g) => g.items.map((i) => i.href));
    expect(hrefs).toContain("/");
    expect(hrefs).toContain("/inbox");
    expect(hrefs).toContain("/crm/customer-360");
    expect(hrefs).not.toContain("/ai-agent");
    expect(hrefs).not.toContain("/settings/modules");
    expect(hrefs).not.toContain("/campaigns");
    expect(hrefs).not.toContain("/templates");
    expect(hrefs).not.toContain("/sales/orders");
  });
});

describe("Business type third destination & primary action mapping", () => {
  const copy = getUiCopy("english");

  it("maps backed workflows (retail/wholesale/online_sellers with sales, real_estate with crm)", () => {
    for (const bt of ["retail", "wholesale_distribution", "online_sellers"] as BusinessTypeId[]) {
      const res = resolveBusinessExperience({
        businessTypeId: bt,
        enabledModuleKeys: ["crm", "sales", "products"],
        isConfirmed: true,
        copy,
      });
      expect(res.thirdDestination?.href).toBe("/sales/orders");
      expect(res.primaryActionHref).toBe("/sales/orders?action=create");
      expect(res.unsupportedWorkflow).toBeNull();
    }

    const realEstate = resolveBusinessExperience({
      businessTypeId: "real_estate",
      enabledModuleKeys: ["crm"],
      isConfirmed: true,
      copy,
    });
    expect(realEstate.thirdDestination?.href).toBe("/leads");
    expect(realEstate.primaryActionHref).toBe("/leads?action=create");
    expect(realEstate.unsupportedWorkflow).toBeNull();
    const rentals = { businessTypeId: "vehicle_rentals" as const, enabledModuleKeys: ["vehicle_rentals"], isConfirmed: true, copy };
    expect(resolveBusinessExperience(rentals).thirdDestination?.href).toBe("/vehicle-rentals");
    for (const invalid of [{ enabledModuleKeys: [] }, { isConfirmed: false }, { businessTypeId: "retail" as const }]) {
      expect(resolveBusinessExperience({ ...rentals, ...invalid }).thirdDestination?.href).not.toBe("/vehicle-rentals");
    }
    const laundryRes = resolveBusinessExperience({
      businessTypeId: "laundry",
      enabledModuleKeys: ["crm", "sales", "laundry"],
      isConfirmed: true,
      copy,
    });
    expect(laundryRes.thirdDestination?.href).toBe("/laundry/orders");
    expect(laundryRes.primaryActionHref).toBe("/laundry/orders?action=create");
    expect(laundryRes.unsupportedWorkflow).toBeNull();
  });

  it("does not invent fake industry destinations when backend contracts are missing", () => {
    for (const bt of [
      "services_bookings",
      "travel_agents",
      "b2b_manufacturing_trading",
      "clinics_diagnostics",
      "auto_machinery_equipment",
    ] as BusinessTypeId[]) {
      const res = resolveBusinessExperience({
        businessTypeId: bt,
        enabledModuleKeys: ["crm", "sales"],
        isConfirmed: true,
        copy,
      });
      expect(res.thirdDestination).toBeNull();
      expect(res.primaryActionHref).toBe("/contacts");
      expect(res.unsupportedWorkflow).not.toBeNull();
    }
  });

  it("provides localized UI copy for English, Hindi, and Hinglish", () => {
    expect(getUiCopy("english").nav.today).toBe("Today");
    expect(getUiCopy("hindi").nav.today).toBe("आज");
    expect(getUiCopy("hinglish").actions.newOrder).toBe("Naya order");
  });
});
