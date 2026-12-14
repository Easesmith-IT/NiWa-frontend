import { describe, it, expect } from "vitest";
import { resolveAttendancePermissions } from "./attendance.permissions";
import { formatMinutesToHours, getStatusBadgeClass, holidayDate } from "./attendance.mappers";
import { filterNavigationByModules, navigationGroups } from "../../components/layout/navigation";

describe("Attendance Frontend Logic", () => {
  it("resolves permissions accurately for owner, admin, attendance manager, member, and viewer", () => {
    const owner = resolveAttendancePermissions({ role: "owner" });
    expect(owner.canPunch).toBe(true);
    expect(owner.canConfigurePolicyAndGeofences).toBe(true);
    expect(owner.canReopenLockedPeriod).toBe(true);

    const admin = resolveAttendancePermissions({ role: "admin" });
    expect(admin.canViewTeamOperations).toBe(true);
    expect(admin.canConfigurePolicyAndGeofences).toBe(true);
    expect(admin.canReopenLockedPeriod).toBe(false);

    const manager = resolveAttendancePermissions({ role: "member", manageAttendance: true });
    expect(manager.canPunch).toBe(true);
    expect(manager.canViewTeamOperations).toBe(true);
    expect(manager.canApproveLeaveAndCorrections).toBe(true);
    expect(manager.canManageOperationalShifts).toBe(true);
    expect(manager.canConfigurePolicyAndGeofences).toBe(false);
    expect(manager.canAdjustLeaveBalances).toBe(false);
    expect(manager.canReopenLockedPeriod).toBe(false);

    const member = resolveAttendancePermissions({ role: "member", manageAttendance: false });
    expect(member.canPunch).toBe(true);
    expect(member.canViewTeamOperations).toBe(false);

    const viewer = resolveAttendancePermissions({ role: "viewer" });
    expect(viewer.canPunch).toBe(false);
    expect(viewer.canViewOwnHistory).toBe(false);
  });

  it("shows annual holidays in the selected year and keeps one-time dates unchanged", () => {
    expect(holidayDate({ date: "2025-01-26", recurrence: "ANNUAL_FIXED" }, 2027)).toBe("2027-01-26");
    expect(holidayDate({ date: "2025-01-26", recurrence: "NONE" }, 2027)).toBe("2025-01-26");
  });

  it("formats minutes and status badges cleanly", () => {
    expect(formatMinutesToHours(515)).toBe("8h 35m");
    expect(formatMinutesToHours(0)).toBe("0h 00m");
    expect(getStatusBadgeClass("PRESENT")).toContain("emerald");
    expect(getStatusBadgeClass("MISSING_CHECK_OUT")).toContain("rose");
  });

  it("gates Attendance navigation group behind moduleKey 'attendance'", () => {
    const withoutAttendance = filterNavigationByModules(navigationGroups, ["crm", "communication"]);
    expect(withoutAttendance.some((g) => g.label === "Attendance")).toBe(false);

    const withAttendance = filterNavigationByModules(navigationGroups, ["crm", "attendance"]);
    const group = withAttendance.find((g) => g.label === "Attendance");
    expect(group).toBeDefined();
    expect(group?.items.length).toBe(7);
    expect(group?.items.map((i) => i.href)).toContain("/attendance/register");
    expect(group?.items.map((i) => i.href)).toContain("/attendance/holidays");
    expect(group?.items.map((i) => i.href)).toContain("/attendance/geofences");
  });
});
