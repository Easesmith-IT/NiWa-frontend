import { afterAll, beforeAll, expect, test } from "vitest";
import { chromium, type Browser } from "@playwright/test";
import { buildSync } from "esbuild";

let browser: Browser;
let bundle: string;

beforeAll(async () => {
  bundle = buildSync({
    stdin: { resolveDir: process.cwd(), loader: "tsx", contents: `
      import { createRoot } from "react-dom/client";
      import { useEffect } from "react";
      import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
      import { WorkspaceProvider, useWorkspace } from "./lib/workspace/workspace-context";
      import { WhatsAppSettingsModule } from "./features/whatsapp-connections/WhatsAppSettingsModule";
      import InboxPage from "./app/(app)/inbox/page";
      import { SearchParamsContext } from "next/dist/shared/lib/hooks-client-context.shared-runtime";
      localStorage.activeWorkspaceId = "shop";
      function Screen() {
        const { setWorkspaceContext } = useWorkspace();
        useEffect(() => setWorkspaceContext({ activeWorkspaceId: "shop",
          activeMembership: { workspaceId: "shop", role: location.hash.slice(1) } }), []);
        return location.pathname === "/inbox" ? (
          <SearchParamsContext.Provider value={new URLSearchParams(location.search)}>
            <InboxPage />
          </SearchParamsContext.Provider>
        ) : <WhatsAppSettingsModule />;
      }
      createRoot(document.body).render(<QueryClientProvider client={new QueryClient()}>
        <WorkspaceProvider><Screen /></WorkspaceProvider></QueryClientProvider>);
    ` },
    define: {
      "process.env.NODE_ENV": '"production"', "process.env.NEXT_PUBLIC_META_APP_ID": '"123"',
      "process.env.NEXT_PUBLIC_META_CONFIG_ID": '"456"', "process.env.NEXT_PUBLIC_API_URL": '"https://shop.test/api"',
      "process.env": "{}",
    },
    jsx: "automatic", bundle: true, write: false,
  }).outputFiles[0].text;
  browser = await chromium.launch();
});
afterAll(async () => browser?.close());

async function screen(role = "owner", failOnce = false, multiple = false, shared = false, inbox = false) {
  const page = await browser.newPage();
  page.setDefaultTimeout(3000);
  const calls: Record<string, unknown>[] = [];
  await page.route("**/*", route => {
    const req = route.request();
    if (req.url().endsWith("/sdk.js")) {
      if (failOnce) { failOnce = false; return route.abort(); }
      return route.fulfill({ contentType: "application/javascript", body: `
        window.FB = { init: opts => window.init = opts,
          login: (callback, options) => { window.reply = callback; window.options = options; } };
        window.fbAsyncInit();
      ` });
    }
    const connection = { id: "one", connectionStatus: calls.length ? "CONNECTED" : "TOKEN_EXPIRED", displayPhoneNumber: "555" };
    if (req.url().endsWith("/whatsapp/connections")) {
      if (shared && !calls.length) return route.fulfill({ json: { workspaceId: "shop", connections: [
        { ...connection, connectionStatus: "CONNECTED", shared: true },
      ] } });
      const connections = [connection];
      if (multiple) connections.push({ id: "two", connectionStatus: "CONNECTED", displayPhoneNumber: "556" });
      return route.fulfill({ json: { workspaceId: "shop", connections } });
    }
    if (req.url().endsWith("/embedded-signup/complete")) {
      calls.push(req.postDataJSON());
      return route.fulfill({ json: { success: true, connection } });
    }
    return route.fulfill({ contentType: "text/html", body: "<body></body>" });
  });
  await page.goto("https://shop.test/" + (inbox ? "inbox" : "") + "#" + role);
  await page.addScriptTag({ content: bundle });
  if (inbox) return { page, calls };
  await page.getByText(shared ? "NiWa shared messaging" : multiple ? "Open inbox" : "Reconnect WhatsApp", { exact: true }).waitFor();
  return { page, calls };
}

test.each(["owner", "member"])("inbox guides %s without showing chats for a shared sender", async role => {
  const { page } = await screen(role, false, false, true, true);
  await page.getByText("Connect WhatsApp to start chatting").waitFor();
  expect(await page.getByPlaceholder("Search conversations...").count()).toBe(0);
  const setup = page.getByRole("link", { name: "Connect WhatsApp" });
  if (role === "owner") expect(await setup.getAttribute("href")).toBe("/settings?tab=whatsapp");
  else {
    expect(await setup.count()).toBe(0);
    await page.getByText(/Ask your workspace owner/).waitFor();
  }
});

test("inbox opens chats when a workspace number is connected", async () => {
  const { page } = await screen("owner", false, true, false, true);
  await page.getByPlaceholder("Search conversations...").waitFor();
  expect(await page.getByText("Connect WhatsApp to start chatting").count()).toBe(0);
});

test("shared sending stays separate from workspace number setup", async () => {
  const { page } = await screen("owner", false, false, true);
  await page.getByText("No WhatsApp number connected to this workspace").waitFor();
  await page.getByText("Connect WhatsApp", { exact: true }).waitFor();
  expect(await page.getByText(/555|Manage Connection|Reconnect WhatsApp|Open inbox/).count()).toBe(0);
  expect(await page.getByRole("combobox").count()).toBe(0);
});

test("a connected number is preferred and an expired number can be selected for reconnection", async () => {
  const { page } = await screen("owner", false, true);
  const numbers = page.getByRole("combobox");
  expect(await numbers.inputValue()).toBe("two");
  await numbers.selectOption("one");
  await page.getByText("Reconnect WhatsApp", { exact: true }).waitFor();
});

test("member cannot launch signup", async () => {
  const { page } = await screen("member");
  expect(await page.getByText(/Ask a workspace owner/).count()).toBe(1);
  expect(await page.locator("input[name=pin]").count()).toBe(0);
});

test("SDK retry, cancellation and account-only completion allow a fresh attempt", async () => {
  const { page, calls } = await screen("admin", true);
  await page.getByText("Retry loading Facebook").click();
  await page.getByRole("checkbox").check();
  const connect = page.getByText("Connect WhatsApp", { exact: true });
  await connect.click();
  await page.getByText("Cancel sign-in").click();
  await connect.click();
  await page.evaluate(() => dispatchEvent(new MessageEvent("message", {
    origin: "https://www.facebook.com", data: { type: "WA_EMBEDDED_SIGNUP", event: "FINISH_ONLY_WABA", data: { waba_id: "12" } },
  })));
  await page.getByText(/add or select a phone/).waitFor();
  expect(calls).toHaveLength(0);
});

test.each([false, true])("signup completes once, keep phone app = %s", async keepApp => {
  const { page, calls } = await screen();
  const connect = page.getByText("Connect WhatsApp", { exact: true });
  if (keepApp) await page.getByRole("checkbox").check();
  else {
    await page.locator("input[name=pin]").fill("012345");
    await page.locator("input[name=confirmPin]").fill("123456");
    await connect.click();
    await page.getByRole("alert").waitFor();
    await page.locator("input[name=confirmPin]").fill("012345");
  }
  await connect.click();
  const opts = await page.evaluate(() => (window as any).options);
  expect(await page.evaluate(() => (window as any).init.version)).toBe("v27.0");
  expect(opts.config_id).toBe("456");
  expect(opts.extras.version).toBe("v4");
  expect(opts.extras.featureType).toBe(keepApp ? "whatsapp_business_app_onboarding" : undefined);
  await page.evaluate(app => {
    const reply = () => (window as any).reply({ authResponse: { code: "auth" } });
    const send = (origin: string, id: string) => dispatchEvent(new MessageEvent("message", { origin, data: {
      type: "WA_EMBEDDED_SIGNUP", event: app ? "FINISH_WHATSAPP_BUSINESS_APP_ONBOARDING" : "FINISH",
      data: { waba_id: "12", phone_number_id: id },
    } }));
    if (!app) reply();
    send("https://untrusted.invalid", "wrong");
    send("https://www.facebook.com", "34");
    if (app) reply();
    send("https://www.facebook.com", "34");
  }, keepApp);
  await page.getByText("Open inbox").waitFor();
  expect(calls).toHaveLength(1);
  expect(calls[0]).toMatchObject({ code: "auth", phoneNumberId: "34", pin: keepApp ? "" : "012345", isCoexistence: keepApp });
});

test("PIN_REQUIRED_FOR_CLOUD_API opens inline PIN recovery and completes with pendingSignupToken", async () => {
  const { page, calls } = await screen();
  const initialPayloads: Array<Record<string, unknown>> = [];
  let postCount = 0;

  await page.route("**/whatsapp/connections/embedded-signup/complete", async (route) => {
    postCount += 1;
    if (postCount === 1) {
      initialPayloads.push((route.request().postDataJSON() ?? {}) as Record<string, unknown>);
      return route.fulfill({
        status: 400,
        json: {
          message: "Meta connected this number in Cloud API mode. Enter a six-digit WhatsApp PIN to finish setup.",
          code: "PIN_REQUIRED_FOR_CLOUD_API",
          details: { pendingSignupToken: "pending-pin-tok" },
        },
      });
    }
    return route.fallback();
  });

  await page.getByRole("checkbox").check();
  await page.getByText("Connect WhatsApp", { exact: true }).click();
  await page.evaluate(() => {
    (window as any).reply({ authResponse: { code: "auth" } });
    dispatchEvent(new MessageEvent("message", {
      origin: "https://www.facebook.com",
      data: { type: "WA_EMBEDDED_SIGNUP", event: "FINISH", data: { waba_id: "12", phone_number_id: "34" } },
    }));
  });

  await page.getByText("Enter your WhatsApp PIN").waitFor();
  await page.locator("input[name=pin]").fill("012345");
  await page.locator("input[name=confirmPin]").fill("012345");
  await page.getByText("Finish Setup", { exact: true }).click();
  await page.getByText("Open inbox").waitFor();

  expect(initialPayloads).toHaveLength(1);
  expect(initialPayloads[0]).toMatchObject({ code: "auth", phoneNumberId: "34", isCoexistence: false });
  expect(calls).toHaveLength(1);
  expect(calls[0]).toMatchObject({ pendingSignupToken: "pending-pin-tok", pin: "012345" });
});

test("multi-number allows adding another number, health checks, and non-CONNECTED allows disconnect", async () => {
  const expired = await screen("owner", false, false, false);
  await expired.page.getByText("Disconnect this number").waitFor();
  await expired.page.getByText("Check Status").waitFor();

  const connected = await screen("owner", false, true, false);
  await connected.page.route("**/whatsapp/connections/*/health", (route) =>
    route.fulfill({ json: { success: true, connectionStatus: "CONNECTED" } }),
  );
  await connected.page.getByText("Check Status").click();
  await connected.page.getByText("WhatsApp connection check completed (CONNECTED).").waitFor();

  await connected.page.getByText("Add Another Number").click();
  await connected.page.getByText("Connect another WhatsApp number").waitFor();
  await connected.page.getByText("Close Add Number").click();
});
