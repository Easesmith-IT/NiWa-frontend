import { test, expect } from "@playwright/test";
import { assertNoClientErrors } from "../helpers/auth";

test.describe("Live Business Onboarding, Today, Modules & AI Setup E2E", () => {
  test("Fresh owner completes onboarding without WhatsApp, uses Today, manages modules, and views AI setup", async ({
    page,
  }) => {
    const uniqueEmail = `owner_${Date.now()}@niwa.local`;
    const registerRes = await fetch("http://localhost:4000/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Meera Owner",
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

    // 1. Guided onboarding
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/onboarding");
    await expect(page.getByRole("heading", { name: /welcome to niwa/i })).toBeVisible();

    // Select Hinglish & enter business name
    await page.getByRole("radio", { name: /hinglish/i }).click();
    await page.getByLabel(/business ka naam/i).fill("Meera Live Stores");
    await page.getByRole("button", { name: /aage badhein/i }).click();

    // Step 2: Business types rendered, choose Shop / Retail
    await expect(page.getByRole("radio")).toHaveCount(10);
    await expect(page.getByRole("radio", { name: /laundry/i })).toBeVisible();
    await page.getByRole("radio", { name: /shop \/ retail/i }).click();
    await page.getByRole("button", { name: /aage badhein/i }).click();

    // Step 3: Included CRM + Add more tools + Advance to Step 4
    await expect(page.getByText(/customer records \(included\)/i)).toBeVisible();
    await page.getByRole("button", { name: /aur tools add karein/i }).click();
    await page.getByRole("button", { name: /setup complete karein/i }).click();

    // Step 4: WhatsApp setup or Skip for now
    await expect(page.getByRole("heading", { name: /connect your whatsapp/i })).toBeVisible();
    await expect(page.getByRole("link", { name: /configure later in settings/i })).toHaveAttribute(
      "href",
      "/settings?tab=whatsapp",
    );
    await page.getByRole("button", { name: /skip for now/i }).click();

    // 2. Redirected to Today
    await page.waitForURL((url) => url.pathname === "/", { timeout: 15000 });
    await expect(page.getByText("Meera Live Stores").first()).toBeVisible();
    await expect(page.getByText(/manual mode active hai/i).first()).toBeVisible();
    await expect(page.getByRole("button", { name: /naya order/i }).first()).toBeVisible();

    // Sidebar shows Orders and hides WhatsApp-only Campaigns/Templates when disconnected
    const sidebar = page.locator("aside");
    await expect(sidebar.getByRole("link", { name: /^orders$/i })).toBeVisible();
    await expect(sidebar.getByRole("link", { name: /^campaigns$/i })).toHaveCount(0);
    await expect(sidebar.getByRole("link", { name: /^templates$/i })).toHaveCount(0);

    // 3. Module Management (/settings/modules)
    await page.goto("/settings/modules");
    await expect(page.getByRole("heading", { name: /business tools/i })).toBeVisible();
    // Products is required by Sales/Inventory/Purchasing, so its disable button is blocked
    await expect(page.getByText(/required by:/i).first()).toBeVisible();

    // 4. Simple AI Setup (/ai-agent)
    await page.goto("/ai-agent");
    await expect(page.getByRole("heading", { name: /simple ai assistant setup/i })).toBeVisible();
    await page.getByRole("button", { name: /open advanced ai studio/i }).click();
    await expect(page.getByRole("button", { name: /hide advanced studio/i })).toBeVisible();

    // 5. Narrow mobile viewport on Today
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");
    await expect(page.getByRole("button", { name: /naya order/i }).first()).toBeVisible();
    await page.getByRole("button", { name: /open mobile navigation menu/i }).click();
    await expect(page.getByRole("dialog")).toBeVisible();

    await assertNoClientErrors(page);
    expect(pageErrors).toEqual([]);
  });
});
