export interface AttendancePermissions {
  canPunch: boolean;
  canViewOwnHistory: boolean;
  canViewTeamOperations: boolean;
  canApproveLeaveAndCorrections: boolean;
  canManageOperationalShifts: boolean;
  canConfigurePolicyAndGeofences: boolean;
  canAdjustLeaveBalances: boolean;
  canReopenLockedPeriod: boolean;
}

export function resolveAttendancePermissions(params: {
  role?: string | null;
  manageAttendance?: boolean;
}): AttendancePermissions {
  const role = (params.role || "").toLowerCase();
  const isOwner = role === "owner";
  const isOwnerOrAdmin = isOwner || role === "admin";
  const isManager = isOwnerOrAdmin || (role === "member" && Boolean(params.manageAttendance));
  const isViewer = role === "viewer";

  return {
    canPunch: !isViewer && Boolean(role),
    canViewOwnHistory: !isViewer && Boolean(role),
    canViewTeamOperations: isManager,
    canApproveLeaveAndCorrections: isManager,
    canManageOperationalShifts: isManager,
    canConfigurePolicyAndGeofences: isOwnerOrAdmin,
    canAdjustLeaveBalances: isOwnerOrAdmin,
    canReopenLockedPeriod: isOwner,
  };
}
