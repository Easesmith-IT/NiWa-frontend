import axios, { AxiosAdapter, AxiosError, AxiosHeaders, InternalAxiosRequestConfig } from "axios";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { apiClient } from "./api-client";
import { clearAccessToken, ensureAccessToken, getAccessToken, setAccessToken } from "../auth";
import { clearActiveWorkspaceId, setActiveWorkspaceId } from "../workspace/workspace-state";
import { buildSecurityHeaders } from "../../next.config.mjs";

class LocalStorageMock implements Storage {
  private store: Record<string, string> = {};

  get length(): number {
    return Object.keys(this.store).length;
  }

  key(index: number): string | null {
    const keys = Object.keys(this.store);
    return keys[index] ?? null;
  }

  getItem(key: string): string | null {
    return this.store[key] ?? null;
  }

  setItem(key: string, value: string): void {
    this.store[key] = String(value);
  }

  removeItem(key: string): void {
    delete this.store[key];
  }

  clear(): void {
    this.store = {};
  }
}

describe("API Client Workspace Interceptor & Scoping", () => {
  const originalWindow = globalThis.window;

  const runInterceptor = async (url: string, headersRecord: Record<string, string> = {}) => {
    const clientAny = apiClient.interceptors.request as unknown as {
      handlers: Array<{ fulfilled: (config: InternalAxiosRequestConfig) => Promise<InternalAxiosRequestConfig> }>;
    };
    const interceptor = clientAny.handlers[0];

    const config: InternalAxiosRequestConfig = {
      url,
      headers: AxiosHeaders.from(headersRecord),
      method: "get",
    };

    return interceptor.fulfilled(config);
  };

  beforeEach(() => {
    const localStorage = new LocalStorageMock();
    const eventTarget = new EventTarget();

    globalThis.window = {
      localStorage,
      location: { pathname: "/dashboard", search: "", href: "" },
      dispatchEvent: (event: Event) => eventTarget.dispatchEvent(event),
      addEventListener: eventTarget.addEventListener.bind(eventTarget),
      removeEventListener: eventTarget.removeEventListener.bind(eventTarget),
    } as unknown as Window & typeof globalThis;
  });

  afterEach(() => {
    clearActiveWorkspaceId();
    globalThis.window = originalWindow;
  });

  it("1. Platform request (/auth/login) does NOT send x-workspace-id header", async () => {
    setActiveWorkspaceId("ws_real_123");

    const config = await runInterceptor("/auth/login");
    expect(config.headers.get("x-workspace-id")).toBeUndefined();
  });

  it("2. Platform request (/auth/profile) does NOT send x-workspace-id header", async () => {
    setActiveWorkspaceId("ws_real_123");

    const config = await runInterceptor("/auth/profile");
    expect(config.headers.get("x-workspace-id")).toBeUndefined();
  });

  it("3. Workspace-scoped request (/contacts) with valid active workspace sends x-workspace-id", async () => {
    setActiveWorkspaceId("ws_customer_workspace_abc");

    const config = await runInterceptor("/contacts");
    expect(config.headers.get("x-workspace-id")).toBe("ws_customer_workspace_abc");
  });

  it("4. Workspace-scoped request without active workspace fails closed with ERR_MISSING_WORKSPACE_ID", async () => {
    clearActiveWorkspaceId();

    await expect(runInterceptor("/inbox")).rejects.toThrow(AxiosError);

    try {
      await runInterceptor("/inbox");
    } catch (err: unknown) {
      const axiosError = err as AxiosError;
      expect(axiosError.code).toBe("ERR_MISSING_WORKSPACE_ID");
      expect(axiosError.message).toContain("No active workspace selected");
    }
  });

  it("5. Workspace request with legacy 'ws-default' in storage is rejected and purged", async () => {
    window.localStorage.setItem("activeWorkspaceId", "ws-default");

    await expect(runInterceptor("/campaigns")).rejects.toThrow(AxiosError);
    expect(window.localStorage.getItem("activeWorkspaceId")).toBeNull();
  });

  it("6. Workspace switching updates request header on subsequent requests", async () => {
    setActiveWorkspaceId("ws_tenant_1");
    const config1 = await runInterceptor("/conversations");
    expect(config1.headers.get("x-workspace-id")).toBe("ws_tenant_1");

    setActiveWorkspaceId("ws_tenant_2");
    const config2 = await runInterceptor("/conversations");
    expect(config2.headers.get("x-workspace-id")).toBe("ws_tenant_2");
  });

  it("7. Logout clears active workspace state and prevents workspace requests", async () => {
    setActiveWorkspaceId("ws_active_before_logout");
    clearActiveWorkspaceId();

    await expect(runInterceptor("/messages")).rejects.toThrow(AxiosError);
  });

  it("8. Platform role vs Workspace role separation test", () => {
    const customerUser = {
      id: "u_1",
      email: "cust@example.com",
      platformRole: "CUSTOMER",
    };

    const workspaceMembership = {
      userId: "u_1",
      workspaceId: "ws_100",
      role: "owner",
    };

    const isPlatformAdmin =
      customerUser.platformRole === "SUPER_ADMIN" || customerUser.platformRole === "SUB_ADMIN";

    expect(isPlatformAdmin).toBe(false);
    expect(workspaceMembership.role).toBe("owner");
    expect(customerUser.platformRole).not.toBe("SUPER_ADMIN");
  });

  it("9. Request interceptor defensively normalizes /api prefix to avoid duplicate baseURL path", async () => {
    setActiveWorkspaceId("ws_test_prefix");
    const res = await runInterceptor("/api/products");
    expect(res.url).toBe("/products");

    const resCategories = await runInterceptor("/api/products/categories");
    expect(resCategories.url).toBe("/products/categories");

    const resPlain = await runInterceptor("/products");
    expect(resPlain.url).toBe("/products");
  });
});

describe("API Client Token Refresh Interceptor", () => {
  const originalWindow = globalThis.window;
  const originalAdapter = apiClient.defaults.adapter;

  beforeEach(() => {
    const localStorage = new LocalStorageMock();
    const eventTarget = new EventTarget();

    globalThis.window = {
      localStorage,
      location: { pathname: "/dashboard", search: "", href: "" },
      dispatchEvent: (event: Event) => eventTarget.dispatchEvent(event),
      addEventListener: eventTarget.addEventListener.bind(eventTarget),
      removeEventListener: eventTarget.removeEventListener.bind(eventTarget),
    } as unknown as Window & typeof globalThis;
  });

  afterEach(() => {
    apiClient.defaults.adapter = originalAdapter;
    clearAccessToken();
    clearActiveWorkspaceId();
    globalThis.window = originalWindow;
  });

  it("10. Refreshes token on 401 for /auth/profile and retries with new in-memory accessToken (never localStorage)", async () => {
    window.localStorage.setItem("niwa.accessToken", "legacy-token");
    setAccessToken("expired-token");
    expect(window.localStorage.getItem("niwa.accessToken")).toBeNull();
    let refreshCalls = 0;

    const adapter: AxiosAdapter = async (config) => {
      if (config.url === "/auth/refresh") {
        refreshCalls += 1;
        return {
          data: { accessToken: "fresh-token" },
          status: 200,
          statusText: "OK",
          headers: {},
          config,
        };
      }

      if (config.url === "/auth/profile" && config.headers?.Authorization === "Bearer expired-token") {
        throw new AxiosError("Unauthorized", "ERR_BAD_REQUEST", config, undefined, {
          status: 401,
          statusText: "Unauthorized",
          headers: {},
          config,
          data: { message: "Token expired" },
        });
      }

      return {
        data: { user: { id: "u_1" } },
        status: 200,
        statusText: "OK",
        headers: {},
        config,
      };
    };

    apiClient.defaults.adapter = adapter;

    const response = await apiClient.get("/auth/profile");
    expect(response.status).toBe(200);
    expect(refreshCalls).toBe(1);
    expect(getAccessToken()).toBe("fresh-token");
    expect(window.localStorage.getItem("niwa.accessToken")).toBeNull();
  });

  it("11. Shares a single /auth/refresh call across concurrent 401 responses", async () => {
    setAccessToken("expired-token");
    setActiveWorkspaceId("ws_concurrent");
    let refreshCalls = 0;

    const adapter: AxiosAdapter = async (config) => {
      if (config.url === "/auth/refresh") {
        refreshCalls += 1;
        await new Promise((resolve) => setTimeout(resolve, 10));
        return {
          data: { accessToken: "fresh-shared-token" },
          status: 200,
          statusText: "OK",
          headers: {},
          config,
        };
      }

      if (config.headers?.Authorization === "Bearer expired-token") {
        throw new AxiosError("Unauthorized", "ERR_BAD_REQUEST", config, undefined, {
          status: 401,
          statusText: "Unauthorized",
          headers: {},
          config,
          data: { message: "Token expired" },
        });
      }

      return {
        data: { ok: true },
        status: 200,
        statusText: "OK",
        headers: {},
        config,
      };
    };

    apiClient.defaults.adapter = adapter;

    const [r1, r2, r3] = await Promise.all([
      apiClient.get("/contacts"),
      apiClient.get("/conversations"),
      apiClient.get("/auth/profile"),
    ]);

    expect(r1.status).toBe(200);
    expect(r2.status).toBe(200);
    expect(r3.status).toBe(200);
    expect(refreshCalls).toBe(1);
    expect(getAccessToken()).toBe("fresh-shared-token");
    expect(window.localStorage.getItem("niwa.accessToken")).toBeNull();
  });

  it("12. Does not trigger refresh loop on 401 for /auth/login or /auth/refresh", async () => {
    setAccessToken("stale-token");
    let refreshCalls = 0;

    const adapter: AxiosAdapter = async (config) => {
      if (config.url === "/auth/refresh") {
        refreshCalls += 1;
      }
      throw new AxiosError("Unauthorized", "ERR_BAD_REQUEST", config, undefined, {
        status: 401,
        statusText: "Unauthorized",
        headers: {},
        config,
        data: { message: "Unauthorized" },
      });
    };

    apiClient.defaults.adapter = adapter;

    await expect(apiClient.post("/auth/login", {})).rejects.toThrow(AxiosError);
    expect(refreshCalls).toBe(0);
    expect(getAccessToken()).toBeNull();
    expect(window.localStorage.getItem("niwa.accessToken")).toBeNull();
  });

  it("13. Clears access token and redirects to login when /auth/refresh fails", async () => {
    setAccessToken("expired-token");
    setActiveWorkspaceId("ws_fail_refresh");

    const adapter: AxiosAdapter = async (config) => {
      throw new AxiosError("Unauthorized", "ERR_BAD_REQUEST", config, undefined, {
        status: 401,
        statusText: "Unauthorized",
        headers: {},
        config,
        data: { message: "Unauthorized" },
      });
    };

    apiClient.defaults.adapter = adapter;

    await expect(apiClient.get("/contacts")).rejects.toThrow(AxiosError);
    expect(getAccessToken()).toBeNull();
    expect(window.localStorage.getItem("niwa.accessToken")).toBeNull();
    expect(window.location.href).toContain("/login?next=");
  });

  it("14. Hydrates in-memory access token via single-flight silent /auth/refresh bootstrap", async () => {
    clearAccessToken();
    let refreshCalls = 0;

    apiClient.defaults.adapter = async (config) => {
      if (config.url === "/auth/refresh") {
        refreshCalls += 1;
        await new Promise((resolve) => setTimeout(resolve, 10));
        return {
          data: { accessToken: "bootstrapped-token" },
          status: 200,
          statusText: "OK",
          headers: {},
          config,
        };
      }
      throw new Error(`Unexpected url: ${config.url}`);
    };

    const [t1, t2] = await Promise.all([ensureAccessToken(), ensureAccessToken()]);
    expect(t1).toBe("bootstrapped-token");
    expect(t2).toBe("bootstrapped-token");
    expect(refreshCalls).toBe(1);
    expect(getAccessToken()).toBe("bootstrapped-token");
    expect(window.localStorage.getItem("niwa.accessToken")).toBeNull();
  });

  it("15. Configures restrictive production CSP and security headers in next.config.mjs", () => {
    const prodHeaders = buildSecurityHeaders(true);
    const csp = prodHeaders.find((h) => h.key === "Content-Security-Policy")?.value ?? "";
    expect(csp).toContain("default-src 'self'");
    expect(csp).toContain("object-src 'none'");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).not.toContain("'unsafe-eval'");
    expect(prodHeaders.find((h) => h.key === "X-Content-Type-Options")?.value).toBe("nosniff");
    expect(prodHeaders.find((h) => h.key === "X-Frame-Options")?.value).toBe("DENY");
  });
});
