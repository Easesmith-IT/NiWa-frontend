import fs from "node:fs";
import path from "node:path";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { getVisibleSettingsTabs, resolveActiveSettingsTab } from "./settings-tabs";
import { profileSchema } from "./hooks/useOperatorProfileState";
import { passwordSchema } from "./hooks/useSecuritySettingsState";
import { OperatorProfileCard } from "./components/OperatorProfileCard";
import { SecurityCredentialsCard } from "./components/SecurityCredentialsCard";

const readFrontendFile = (relativePath: string) =>
  fs.readFileSync(path.resolve(__dirname, "../..", relativePath), "utf8");

describe("settings hub tabs, validation, and guardrails", () => {
  it("shows only personal profile tab for non-admin staff and blocks forbidden tab params", () => {
    const visible = getVisibleSettingsTabs({
      canManage: false,
      enabledModuleKeys: ["attendance", "laundry", "finance"],
    });

    expect(visible.map((t) => t.id)).toEqual(["account"]);
    expect(resolveActiveSettingsTab("billing", visible, false)).toBe("account");
    expect(resolveActiveSettingsTab("attendance", visible, false)).toBe("account");
    expect(resolveActiveSettingsTab(null, visible, false)).toBe("account");
  });

  it("shows enabled module tabs for admins and falls back when a module is disabled", () => {
    const allEnabled = getVisibleSettingsTabs({
      canManage: true,
      enabledModuleKeys: ["attendance", "laundry", "finance"],
    });

    expect(allEnabled.map((t) => t.id)).toEqual([
      "account",
      "business",
      "whatsapp",
      "whatsapp-notifications",
      "team",
      "billing",
      "attendance",
      "laundry",
      "finance",
      "advanced",
    ]);
    expect(resolveActiveSettingsTab(null, allEnabled, true)).toBe("business");
    expect(resolveActiveSettingsTab("laundry", allEnabled, true)).toBe("laundry");

    const attendanceOnly = getVisibleSettingsTabs({
      canManage: true,
      enabledModuleKeys: ["attendance"],
    });
    expect(attendanceOnly.map((t) => t.id)).not.toContain("whatsapp-notifications");
    expect(attendanceOnly.map((t) => t.id)).not.toContain("laundry");
    expect(attendanceOnly.map((t) => t.id)).not.toContain("finance");
    expect(resolveActiveSettingsTab("laundry", attendanceOnly, true)).toBe("business");
  });

  it("validates profile and password forms with clear user-facing errors", () => {
    const shortName = profileSchema.safeParse({ name: "A" });
    expect(shortName.success).toBe(false);
    if (!shortName.success) {
      expect(shortName.error.issues[0]?.message).toContain("at least 2 characters");
    }

    const mismatch = passwordSchema.safeParse({
      currentPassword: "oldpassword123",
      newPassword: "newpassword123",
      confirmPassword: "differentpassword",
    });
    expect(mismatch.success).toBe(false);
    if (!mismatch.success) {
      expect(mismatch.error.issues[0]?.path).toEqual(["confirmPassword"]);
      expect(mismatch.error.issues[0]?.message).toContain("do not match");
    }
  });

  it("renders inline validation errors on profile and security cards and passes membershipAccess in mobile nav", () => {
    const profileHtml = renderToStaticMarkup(
      React.createElement(OperatorProfileCard, {
        profile: {
          profileQuery: {
            data: { user: { email: "owner@niwa.test", platformRole: "OWNER" } },
          },
          profileForm: {
            register: (name: string) => ({ name }),
            formState: {
              errors: {
                name: { message: "Please enter your name (at least 2 characters)." },
              },
            },
          },
          profileMutation: { isPending: false },
          handleProfileSubmit: vi.fn(),
          profileMessage: null,
          profileError: null,
        } as never,
      }),
    );

    const securityHtml = renderToStaticMarkup(
      React.createElement(SecurityCredentialsCard, {
        security: {
          passwordForm: {
            register: (name: string) => ({ name }),
            formState: {
              errors: {
                currentPassword: { message: "Enter your current password (at least 8 characters)." },
                newPassword: { message: "New password must be at least 8 characters." },
                confirmPassword: { message: "New password and confirmation do not match." },
              },
            },
          },
          passwordMutation: { isPending: false },
          handlePasswordSubmit: vi.fn(),
          passwordMessage: null,
          passwordError: null,
        } as never,
      }),
    );

    expect(profileHtml).toContain("Please enter your name (at least 2 characters).");
    expect(securityHtml).toContain("Enter your current password (at least 8 characters).");
    expect(securityHtml).toContain("New password must be at least 8 characters.");
    expect(securityHtml).toContain("New password and confirmation do not match.");

    const mobileNav = readFrontendFile("components/layout/mobile-nav.tsx");
    const whatsappSettings = readFrontendFile("features/whatsapp-connections/WhatsAppSettingsModule.tsx");
    const embeddedSignup = readFrontendFile("components/whatsapp/MetaEmbeddedSignup.tsx");

    expect(mobileNav).toContain("membershipAccess");

    for (const fileSource of [whatsappSettings, embeddedSignup]) {
      expect(fileSource).not.toContain("\u00e2\u20ac\u2122");
      expect(fileSource).not.toContain("\u00c3\u00a2");
      expect(fileSource).not.toContain("\u00e2\u20ac\u0153");
      expect(fileSource).not.toContain("\u00e2\u20ac\u00a6");
    }
  });
});
