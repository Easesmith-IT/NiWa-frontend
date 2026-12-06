import { apiClient } from "../../lib/api/api-client";

export const attendanceApi = {
  // Personal
  punchIn: (payload: {
    latitude?: number;
    longitude?: number;
    accuracyMeters?: number;
    locationDenied?: boolean;
    segmentKey?: string;
    idempotencyKey?: string;
  }) => apiClient.post("/attendance/punch-in", payload),
  punchOut: (payload: {
    latitude?: number;
    longitude?: number;
    accuracyMeters?: number;
    locationDenied?: boolean;
    segmentKey?: string;
    idempotencyKey?: string;
  }) => apiClient.post("/attendance/punch-out", payload),
  startBreak: (payload?: { segmentKey?: string }) =>
    apiClient.post("/attendance/breaks/start", payload ?? {}),
  endBreak: () => apiClient.post("/attendance/breaks/end", {}),
  getMyToday: () => apiClient.get("/attendance/me/today"),
  getMyHistory: (params?: { from?: string; to?: string }) =>
    apiClient.get("/attendance/me/history", { params }),
  getMyLocations: (params?: { from?: string; to?: string }) =>
    apiClient.get("/attendance/me/locations", { params }),
  getNotifications: () => apiClient.get("/attendance/notifications"),
  markNotificationRead: (notificationId: string) =>
    apiClient.patch(`/attendance/notifications/${notificationId}/read`),

  // Team Register & Corrections
  getRegister: (params?: {
    workDate?: string;
    status?: string;
    shiftId?: string;
    includeLocations?: boolean;
  }) => apiClient.get("/attendance/register", { params }),
  getTeamOverview: (workDate?: string) =>
    apiClient.get("/attendance/team/overview", { params: { workDate } }),
  patchRecord: (recordId: string, payload: Record<string, unknown>) =>
    apiClient.patch(`/attendance/records/${recordId}`, payload),
  getCorrections: () => apiClient.get("/attendance/corrections"),
  createCorrection: (payload: Record<string, unknown>) =>
    apiClient.post("/attendance/corrections", payload),
  decideCorrection: (
    requestId: string,
    payload: { decision: "APPROVED" | "REJECTED"; decisionReason: string }
  ) => apiClient.patch(`/attendance/corrections/${requestId}`, payload),

  // Shifts & Rosters
  getShifts: () => apiClient.get("/attendance/shifts"),
  createShift: (payload: Record<string, unknown>) =>
    apiClient.post("/attendance/shifts", payload),
  updateShift: (shiftId: string, payload: Record<string, unknown>) =>
    apiClient.patch(`/attendance/shifts/${shiftId}`, payload),
  deleteShift: (shiftId: string) => apiClient.delete(`/attendance/shifts/${shiftId}`),
  upsertShiftAssignment: (payload: Record<string, unknown>) =>
    apiClient.put("/attendance/shift-assignments", payload),
  upsertRosterOverride: (payload: Record<string, unknown>) =>
    apiClient.put("/attendance/roster-overrides", payload),
  getMemberPolicies: () => apiClient.get("/attendance/member-policies"),
  updateMemberPolicy: (userId: string, payload: Record<string, unknown>) =>
    apiClient.patch(`/attendance/member-policies/${userId}`, payload),

  // Geofences
  getGeofences: () => apiClient.get("/attendance/geofences"),
  createGeofence: (payload: Record<string, unknown>) =>
    apiClient.post("/attendance/geofences", payload),
  updateGeofence: (areaId: string, payload: Record<string, unknown>) =>
    apiClient.patch(`/attendance/geofences/${areaId}`, payload),
  deleteGeofence: (areaId: string) => apiClient.delete(`/attendance/geofences/${areaId}`),

  // Leave
  getLeaveTypes: () => apiClient.get("/attendance/leaves/types"),
  createLeaveType: (payload: Record<string, unknown>) =>
    apiClient.post("/attendance/leaves/types", payload),
  getLeaveBalances: (params?: { userId?: string; leaveYear?: number }) =>
    apiClient.get("/attendance/leaves/balances", { params }),
  adjustLeaveBalance: (userId: string, payload: Record<string, unknown>) =>
    apiClient.patch(`/attendance/leaves/balances/${userId}`, payload),
  getLeaveRequests: () => apiClient.get("/attendance/leaves/requests"),
  createLeaveRequest: (payload: Record<string, unknown>) =>
    apiClient.post("/attendance/leaves/requests", payload),
  decideLeaveRequest: (
    requestId: string,
    payload: { decision: "APPROVED" | "REJECTED" | "CANCELLED"; decisionReason?: string }
  ) => apiClient.patch(`/attendance/leaves/requests/${requestId}`, payload),

  // Holidays
  getHolidays: (year?: number) => apiClient.get("/attendance/holidays", { params: { year } }),
  createHoliday: (payload: Record<string, unknown>) =>
    apiClient.post("/attendance/holidays", payload),
  updateHoliday: (holidayId: string, payload: Record<string, unknown>) =>
    apiClient.patch(`/attendance/holidays/${holidayId}`, payload),
  deleteHoliday: (holidayId: string) => apiClient.delete(`/attendance/holidays/${holidayId}`),
  selectOptionalHoliday: (holidayId: string) =>
    apiClient.post(`/attendance/holidays/${holidayId}/select`, {}),
  getRecommendedHolidays: (year?: number, stateCode?: string) =>
    apiClient.get("/attendance/holidays/recommended", { params: { year, stateCode } }),

  // Reports & Exports
  getMonthlyReport: (params?: {
    month?: string;
    userId?: string;
    shiftId?: string;
    status?: string;
    reportType?: string;
  }) => apiClient.get("/attendance/reports/monthly", { params }),
  exportReport: (params?: { month?: string; format?: "csv" | "pdf"; userId?: string; status?: string }) =>
    apiClient.get("/attendance/reports/export", { params, responseType: "blob" }),
  getLocationAudit: (params?: { from?: string; to?: string; userId?: string; format?: "json" | "csv" }) =>
    apiClient.get("/attendance/reports/location-audit", {
      params,
      responseType: params?.format === "csv" ? "blob" : "json",
    }),

  // Settings & Period Locks
  getSettings: () => apiClient.get("/attendance/settings"),
  updateSettings: (payload: Record<string, unknown>) =>
    apiClient.put("/attendance/settings", payload),
  lockPeriod: (periodKey: string) =>
    apiClient.post("/attendance/period-locks", { periodKey }),
  reopenPeriod: (periodKey: string, reason: string) =>
    apiClient.post(`/attendance/period-locks/${periodKey}/reopen`, { reason }),
};
