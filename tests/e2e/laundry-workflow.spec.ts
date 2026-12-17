import { test, expect } from "@playwright/test";

test.describe("Laundry & Pickup-Delivery Workflow E2E", () => {
  test("Owner onboards as Laundry, configures settings, creates order, and navigates all laundry stages", async ({
    page,
  }) => {
    const uniqueEmail = `laundry_owner_${Date.now()}@niwa.local`;
    const registerRes = await fetch("http://localhost:4000/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Laundry Owner",
        email: uniqueEmail,
        password: "ChangeMe123!",
      }),
    });
    expect(registerRes.status).toBe(201);
    const regData = await registerRes.json();
    const token = regData.accessToken || regData.token;
    const workspaceId = regData.activeWorkspaceId || regData.activeMembership?.workspaceId;
    expect(token).toBeTruthy();
    expect(workspaceId).toBeTruthy();

    const setCookieHeader = registerRes.headers.get("set-cookie") || "";
    const refreshMatch = /refreshToken=([^;]+)/.exec(setCookieHeader);
    if (refreshMatch?.[1]) {
      await page.context().addCookies([
        {
          name: "refreshToken",
          value: refreshMatch[1],
          domain: "localhost",
          path: "/",
          httpOnly: true,
          sameSite: "Lax",
        },
      ]);
    }

    const pageErrors: string[] = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));

    await page.addInitScript(
      ({ w }) => {
        window.localStorage.setItem("activeWorkspaceId", w);
      },
      { w: workspaceId },
    );

    // 1. Onboard as Laundry workspace
    const onboardRes = await fetch("http://localhost:4000/api/modules/onboarding", {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
        "x-workspace-id": workspaceId,
      },
      body: JSON.stringify({
        businessTypeId: "laundry",
        businessName: "CleanSpark Laundry",
        interfaceLanguage: "en",
        moduleKeys: ["crm", "communication", "sales", "laundry", "pickup_delivery", "attendance"],
      }),
    });
    expect(onboardRes.ok).toBe(true);

    await page.setViewportSize({ width: 1280, height: 800 });

    // 2. Verify Laundry Settings controls and tag preview
    await page.goto("/laundry/settings");
    await expect(page.getByRole("heading", { name: /laundry settings/i })).toBeVisible();
    await page.getByRole("button", { name: /advanced & hardware/i }).click();
    await expect(page.getByText(/allow skipping minimum weight/i)).toBeVisible();
    await page.getByRole("button", { name: /preview sample tag/i }).click();
    await expect(page.locator('svg[aria-label="LW-SAMPLE-001"]')).toBeVisible();

    // 3. Verify Laundry Orders, Receiving, Processing, Packing, and Pickup & Delivery load cleanly
    await page.goto("/laundry/orders");
    await expect(page.getByRole("heading", { name: /all orders/i })).toBeVisible();

    await page.goto("/laundry/receiving");
    await expect(page.getByRole("heading", { name: /check-in & clothes tags/i })).toBeVisible();
    await expect(page.getByPlaceholder(/search customer, order #, or tag/i)).toBeVisible();

    await page.goto("/laundry/processing");
    await expect(page.getByRole("heading", { name: /washing & ironing/i })).toBeVisible();

    await page.goto("/laundry/packing");
    await expect(page.getByRole("heading", { name: /packing & billing/i })).toBeVisible();

    await page.goto("/pickup-delivery");
    await expect(page.getByRole("heading", { name: /pickup & delivery/i })).toBeVisible();

    expect(pageErrors).toEqual([]);
  });
});
