import { describe, expect, it } from "vitest";
import {
  buildCrmDashboardModel,
  buildDateRangeWindow,
  buildLaundryDashboardModel,
  buildRetailDashboardModel,
  buildSalonDashboardModel,
  resolveDashboardKind,
} from "./dashboard-view-model";

describe("dashboard-view-model", () => {
  const fixedNow = new Date("2026-12-11T10:00:00.000Z");

  it("resolves dashboard kind dynamically by businessTypeId and enabled modules", () => {
    expect(
      resolveDashboardKind({
        businessTypeId: "laundry",
        enabledModuleKeys: ["crm", "laundry", "sales"],
        isConfirmed: true,
      }),
    ).toBe("laundry");

    expect(
      resolveDashboardKind({
        businessTypeId: "retail",
        enabledModuleKeys: ["crm", "sales", "inventory"],
        isConfirmed: true,
      }),
    ).toBe("retail");

    expect(
      resolveDashboardKind({
        businessTypeId: "real_estate",
        enabledModuleKeys: ["crm"],
        isConfirmed: true,
      }),
    ).toBe("crm");

    expect(
      resolveDashboardKind({
        businessTypeId: "clinics_diagnostics",
        enabledModuleKeys: ["crm"],
        isConfirmed: true,
      }),
    ).toBe("operations");
  });

  it("builds month date range window with daily buckets", () => {
    const win = buildDateRangeWindow("month", fixedNow);
    expect(win.period).toBe("month");
    expect(win.buckets.length).toBe(11);
    expect(win.buckets[0]?.key).toBe("2026-12-01");
    expect(win.buckets[10]?.key).toBe("2026-12-11");
  });

  it("builds laundry dashboard model with pickups/deliveries tabs and top services", () => {
    const win = buildDateRangeWindow("month", fixedNow);
    const model = buildLaundryDashboardModel({
      window: win,
      symbol: "₹",
      summary: undefined,
      salesOrders: [
        {
          _id: "so1",
          orderId: "SO-1",
          customer: { customerType: "PERSON", customerId: "c1", displayName: "Meera Nair" },
          lines: [
            {
              productId: "p1",
              productName: "Wash & Fold",
              productVariantId: "v1",
              variantName: "Standard",
              quantity: 5,
              unitPrice: 100,
              subtotal: 500,
              netAmount: 500,
              taxAmount: 0,
              lineTotal: 500,
            },
          ],
          currency: "INR",
          subtotal: 500,
          discountAmount: 0,
          netAmount: 500,
          taxAmount: 0,
          grandTotal: 500,
          status: "CONFIRMED",
          createdAt: "2026-12-10T08:00:00.000Z",
          updatedAt: "2026-12-10T08:00:00.000Z",
        },
      ],
      invoices: [],
      payments: [],
      laundryOrders: [
        {
          _id: "lo1",
          orderNumber: "NW-2041",
          revision: 1,
          customer: { customerType: "PERSON", customerId: "c1", displayName: "Meera Nair" },
          source: "COUNTER",
          arrivalMethod: "HOME_PICKUP",
          returnMethod: "HOME_DELIVERY",
          timezone: "Asia/Kolkata",
          priority: "NORMAL",
          lifecycle: "REQUESTED",
          pricingStatus: "CONFIRMED",
          urgentSurchargeAmount: 0,
          serviceGroups: [],
          createdAt: "2026-12-10T08:00:00.000Z",
        },
      ],
      visits: [],
      hasConnectedWhatsApp: true,
    });

    expect(model.kpis[0]?.value).toBe("₹500");
    expect(model.kpis[1]?.value).toBe("1");
    expect(model.workTabs.map((t) => t.key)).toEqual(["pickups", "deliveries"]);
    expect(model.topBreakdown[0]?.name).toBe("Wash & Fold");
  });

  it("builds retail dashboard model with packing/dispatch tabs and low stock rows", () => {
    const win = buildDateRangeWindow("month", fixedNow);
    const model = buildRetailDashboardModel({
      window: win,
      symbol: "₹",
      summary: undefined,
      salesOrders: [],
      invoices: [],
      payments: [],
      inventoryLevels: [
        {
          _id: "lvl1",
          levelId: "L1",
          onHand: 4,
          reserved: 0,
          available: 4,
          reorderPoint: 10,
          reorderQuantity: 20,
          isLowStock: true,
          locationId: { _id: "loc1", locationId: "LOC1", name: "Main", status: "ACTIVE" },
          inventoryItemId: {
            _id: "ii1",
            inventoryItemId: "II1",
            trackQuantity: true,
            allowNegativeStock: false,
            trackingMode: "NONE",
            productVariantId: {
              _id: "pv1",
              variantId: "PV1",
              name: "1 L",
              sellingPrice: 200,
              productId: { _id: "p1", productId: "P1", name: "Mustard Oil", status: "ACTIVE" },
              unitId: { _id: "u1", name: "Bottles", code: "bottles" },
            },
          },
          createdAt: "2026-12-01T00:00:00.000Z",
          updatedAt: "2026-12-01T00:00:00.000Z",
        },
      ],
      hasInventory: true,
      hasConnectedWhatsApp: false,
    });

    expect(model.workTabs.map((t) => t.key)).toEqual(["packing", "dispatch"]);
    expect(model.lowStockRows[0]?.name).toBe("Mustard Oil");
    expect(model.lowStockRows[0]?.statusLabel).toBe("Low stock");
  });

  it("builds crm dashboard model with leads and deals tabs", () => {
    const win = buildDateRangeWindow("month", fixedNow);
    const model = buildCrmDashboardModel({
      window: win,
      symbol: "₹",
      summary: undefined,
      leads: [
        {
          _id: "l1",
          workspaceId: "ws1",
          title: "3BHK Flat Enquiry",
          status: "NEW",
          leadSource: "WhatsApp",
          value: 500000,
          createdAt: "2026-12-11T08:00:00.000Z",
          updatedAt: "2026-12-11T08:00:00.000Z",
        },
      ],
      deals: [],
      hasConnectedWhatsApp: true,
    });

    expect(model.kpis[1]?.value).toBe("1");
    expect(model.workTabs.map((t) => t.key)).toEqual(["leads", "deals"]);
    expect(model.topBreakdown[0]?.name).toBe("WhatsApp");
  });

  it("builds salon dashboard model with waiting/active tabs and tips KPI", () => {
    const win = buildDateRangeWindow("month", fixedNow);
    const model = buildSalonDashboardModel({
      window: win,
      symbol: "₹",
      summary: undefined,
      invoices: [],
      payments: [
        {
          _id: "pay1",
          paymentId: "PAY-1",
          amount: 300,
          currency: "INR",
          paymentMethod: "CASH",
          paymentDate: "2026-12-10T08:00:00.000Z",
          status: "COMPLETED",
          createdAt: "2026-12-10T08:00:00.000Z",
        } as any,
      ],
      appointments: [
        {
          _id: "a1",
          appointmentNumber: "APT-1",
          contactId: "c1",
          customerName: "Riya",
          customerPhone: "+919000000001",
          attendeeName: null,
          services: [
            {
              lineRef: "l1",
              serviceId: "s1",
              name: "Haircut",
              variantKey: null,
              variantName: null,
              durationMinutes: 30,
              bufferMinutes: 0,
              cataloguePrice: 300,
              unitPrice: 300,
              discount: null,
              lineStatus: "COMPLETED",
            },
          ],
          assignedProfileId: "st1",
          assignedMemberName: "Asha",
          startAt: "2026-12-10T08:00:00.000Z",
          endAt: "2026-12-10T08:30:00.000Z",
          blockedUntil: "2026-12-10T08:30:00.000Z",
          estimatedFinishAt: null,
          source: "WALK_IN",
          status: "COMPLETED",
          queuePosition: null,
          notes: "",
          invoiceId: "inv1",
          tipAmount: 50,
          tipMethod: "CASH",
          tipPaidOutAt: null,
          tipReversedAt: null,
          revision: 2,
        },
      ],
      hasConnectedWhatsApp: true,
    });

    expect(model.kpis[0]?.value).toBe("₹300");
    expect(model.kpis[3]?.value).toBe("₹50");
    expect(model.workTabs.map((t) => t.key)).toEqual(["waiting", "active"]);
    expect(model.topBreakdown[0]?.name).toBe("Haircut (1)");
  });
});
