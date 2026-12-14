import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  clearActiveWorkspaceId,
  getActiveWorkspaceId,
  isValidWorkspaceId,
  resolveWorkspaceSelection,
  setActiveWorkspaceId,
} from "./workspace-state";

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

describe("Workspace State & Isolation", () => {
  const originalWindow = globalThis.window;

  beforeEach(() => {
    const localStorage = new LocalStorageMock();
    const eventTarget = new EventTarget();

    globalThis.window = {
      localStorage,
      dispatchEvent: (event: Event) => eventTarget.dispatchEvent(event),
      addEventListener: eventTarget.addEventListener.bind(eventTarget),
      removeEventListener: eventTarget.removeEventListener.bind(eventTarget),
    } as unknown as Window & typeof globalThis;
  });

  afterEach(() => {
    globalThis.window = originalWindow;
  });

  it("1. isValidWorkspaceId correctly identifies real vs legacy default workspace IDs", () => {
    expect(isValidWorkspaceId("ws_12345")).toBe(true);
    expect(isValidWorkspaceId("workspace-alpha")).toBe(true);

    expect(isValidWorkspaceId("ws-default")).toBe(false);
    expect(isValidWorkspaceId("ws_default")).toBe(false);
    expect(isValidWorkspaceId("default")).toBe(false);
    expect(isValidWorkspaceId("")).toBe(false);
    expect(isValidWorkspaceId("   ")).toBe(false);
    expect(isValidWorkspaceId(null)).toBe(false);
    expect(isValidWorkspaceId(undefined)).toBe(false);
  });

  it("2. getActiveWorkspaceId returns null and purges legacy defaults", () => {
    window.localStorage.setItem("activeWorkspaceId", "ws-default");
    expect(getActiveWorkspaceId()).toBeNull();
    expect(window.localStorage.getItem("activeWorkspaceId")).toBeNull();

    window.localStorage.setItem("activeWorkspaceId", "ws_default");
    expect(getActiveWorkspaceId()).toBeNull();
    expect(window.localStorage.getItem("activeWorkspaceId")).toBeNull();
  });

  it("3. setActiveWorkspaceId stores valid workspace and clears invalid ones", () => {
    setActiveWorkspaceId("ws_tenant_99");
    expect(getActiveWorkspaceId()).toBe("ws_tenant_99");
    expect(window.localStorage.getItem("activeWorkspaceId")).toBe("ws_tenant_99");

    setActiveWorkspaceId("ws-default");
    expect(getActiveWorkspaceId()).toBeNull();
    expect(window.localStorage.getItem("activeWorkspaceId")).toBeNull();
  });

  it("4. clearActiveWorkspaceId completely removes workspace state", () => {
    setActiveWorkspaceId("ws_tenant_99");
    expect(getActiveWorkspaceId()).toBe("ws_tenant_99");

    clearActiveWorkspaceId();
    expect(getActiveWorkspaceId()).toBeNull();
    expect(window.localStorage.getItem("activeWorkspaceId")).toBeNull();
  });

  it("5. Workspace switching dispatches event to notify consumers", () => {
    const listener = vi.fn();
    window.addEventListener("niwa:workspace-changed", listener);

    setActiveWorkspaceId("ws_tenant_A");
    expect(listener).toHaveBeenCalledTimes(1);

    setActiveWorkspaceId("ws_tenant_B");
    expect(listener).toHaveBeenCalledTimes(2);

    clearActiveWorkspaceId();
    expect(listener).toHaveBeenCalledTimes(3);
  });

  it("6. resolveWorkspaceSelection preserves a valid switched workspace and its restricted membership", () => {
    const result = resolveWorkspaceSelection({
      storedWorkspaceId: "ws_tenant_B",
      serverWorkspaceId: "ws_tenant_A",
      serverMembership: {
        workspaceId: "ws_tenant_A",
        role: "OWNER",
        status: "ACTIVE",
        accessMode: "FULL",
      },
      userWorkspaces: [
        {
          workspaceId: "ws_tenant_A",
          role: "OWNER",
          status: "ACTIVE",
          accessMode: "FULL",
        },
        {
          workspaceId: "ws_tenant_B",
          role: "AGENT",
          status: "ACTIVE",
          accessMode: "RESTRICTED",
          permissions: { settings: "NONE", attendance: "READ" },
          manageAttendance: true,
        },
      ],
    });

    expect(result.workspaceId).toBe("ws_tenant_B");
    expect(result.shouldPersistServerWorkspace).toBe(false);
    expect(result.membership).toMatchObject({
      workspaceId: "ws_tenant_B",
      role: "AGENT",
      accessMode: "RESTRICTED",
      manageAttendance: true,
    });
  });

  it("7. resolveWorkspaceSelection resets stale workspace IDs back to the server workspace", () => {
    const serverMembership = {
      workspaceId: "ws_tenant_A",
      role: "ADMIN",
      status: "ACTIVE",
      accessMode: "FULL" as const,
    };

    const result = resolveWorkspaceSelection({
      storedWorkspaceId: "ws_other_user_stale",
      serverWorkspaceId: "ws_tenant_A",
      serverMembership,
      userWorkspaces: [serverMembership],
    });

    expect(result.workspaceId).toBe("ws_tenant_A");
    expect(result.shouldPersistServerWorkspace).toBe(true);
    expect(result.membership).toEqual(serverMembership);
  });
});
