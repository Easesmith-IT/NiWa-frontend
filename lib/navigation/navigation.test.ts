import { describe, it, expect } from "vitest";
import {
  filterNavigationByModules,
  filterNavigationForExperience,
  getRouteBreadcrumb,
  navigationGroups,
  NavigationGroup,
} from "../../components/layout/navigation";
import { LayoutDashboard, Inbox, ContactRound, Briefcase, Package, Boxes } from "lucide-react";

describe("Frontend Navigation Module Filtering", () => {
  const mockGroups: NavigationGroup[] = [
    {
      label: "Workspace",
      items: [
        {
          href: "/",
          icon: LayoutDashboard,
          label: "Dashboard",
          description: "Dashboard",
        },
        {
          href: "/inbox",
          icon: Inbox,
          label: "Inbox",
          description: "Inbox",
        },
      ],
    },
    {
      label: "CRM",
      moduleKey: "crm",
      items: [
        {
          href: "/contacts",
          icon: ContactRound,
          label: "Contacts",
          description: "Contacts",
        },
        {
          href: "/deals",
          icon: Briefcase,
          label: "Deals",
          description: "Deals",
        },
      ],
    },
    {
      label: "Catalog",
      moduleKey: "products",
      items: [
        {
          href: "/products",
          icon: Package,
          label: "Products",
          description: "Products",
        },
      ],
    },
    {
      label: "Operations",
      items: [
        {
          href: "/inventory",
          icon: Boxes,
          label: "Inventory",
          description: "Inventory",
          moduleKey: "inventory",
        },
      ],
    },
  ];

  it("always keeps core workspace items without moduleKey", () => {
    const filtered = filterNavigationByModules(mockGroups, []);
    expect(filtered.length).toBe(1);
    expect(filtered[0].label).toBe("Workspace");
    expect(filtered[0].items.map((i) => i.label)).toEqual(["Dashboard", "Inbox"]);
  });

  it("includes modules when they are in enabledModuleKeys", () => {
    const filtered = filterNavigationByModules(mockGroups, ["crm", "products"]);
    expect(filtered.map((g) => g.label)).toEqual(["Workspace", "CRM", "Catalog"]);
  });

  it("hides groups when their module is not enabled", () => {
    const filtered = filterNavigationByModules(mockGroups, ["crm"]);
    const labels = filtered.map((g) => g.label);
    expect(labels).toContain("Workspace");
    expect(labels).toContain("CRM");
    expect(labels).not.toContain("Catalog");
    expect(labels).not.toContain("Operations");
  });

  it("hides individual items whose moduleKey is disabled even if group has no moduleKey", () => {
    // When inventory is enabled, Operations group appears
    const withInventory = filterNavigationByModules(mockGroups, ["inventory"]);
    expect(withInventory.map((g) => g.label)).toContain("Operations");

    // When inventory is not enabled, Operations group has 0 items and is omitted
    const withoutInventory = filterNavigationByModules(mockGroups, ["crm"]);
    expect(withoutInventory.map((g) => g.label)).not.toContain("Operations");
  });

  it("consolidates production navigationGroups into task-oriented groups with one Settings group", () => {
    expect(navigationGroups.map((g) => g.label)).toEqual([
      "Workspace",
      "CRM & Customers",
      "Laundry",
      "Sales",
      "Catalog & Stock",
      "Finance",
      "Attendance",
      "Automate",
      "Salon",
      "Settings",
    ]);

    const settingsItems = navigationGroups.flatMap((g) => g.items).filter((i) => i.label === "Settings");
    expect(settingsItems.map((i) => i.href)).toEqual(["/settings"]);
  });

  it("resolves accurate breadcrumbs via getRouteBreadcrumb", () => {
    const rootCrumb = getRouteBreadcrumb("/");
    expect(rootCrumb.groupLabel).toBe("Workspace");
    expect(rootCrumb.item.label).toBe("Dashboard");
    expect(rootCrumb.isDetailSubpage).toBe(false);

    const c360Crumb = getRouteBreadcrumb("/crm/customer-360/person/507f1f77bcf86cd799439011");
    expect(c360Crumb.groupLabel).toBe("CRM & Customers");
    expect(c360Crumb.item.label).toBe("Customers");
    expect(c360Crumb.isDetailSubpage).toBe(true);

    const poCrumb = getRouteBreadcrumb("/purchasing/orders/123");
    expect(poCrumb.groupLabel).toBe("Catalog & Stock");
    expect(poCrumb.item.label).toBe("Purchase Orders");
    expect(poCrumb.isDetailSubpage).toBe(true);

    const attendanceSettingsCrumb = getRouteBreadcrumb("/attendance/settings");
    expect(attendanceSettingsCrumb.groupLabel).toBe("Attendance");
    expect(attendanceSettingsCrumb.item.label).toBe("Attendance Settings");
    expect(attendanceSettingsCrumb.isDetailSubpage).toBe(false);
  });

  it("keeps /usage visible for shared WhatsApp while hiding own-WABA routes", () => {
    const filtered = filterNavigationForExperience(navigationGroups, {
      enabledModuleKeys: ["crm", "communication", "finance"],
      canManage: true,
      hasConnectedWhatsApp: false,
      hasSharedWhatsApp: true,
      isWhatsAppStatusKnown: true,
    });
    const hrefs = filtered.flatMap((group) => group.items.map((item) => item.href));
    expect(hrefs).toContain("/usage");
    expect(hrefs).not.toContain("/campaigns");
    expect(hrefs).not.toContain("/templates");
    expect(hrefs).not.toContain("/scheduled");
  });
});
