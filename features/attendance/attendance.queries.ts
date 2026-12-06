"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "../../lib/api/query-keys";
import { attendanceApi } from "./attendance.api";
import { useWorkspace } from "../../lib/workspace/workspace-context";
import { useWorkspaceMembers } from "../workspace-members/workspace-members.queries";
import { resolveAttendancePermissions } from "./attendance.permissions";

export function useAttendancePermissions() {
  const { activeMembership, user } = useWorkspace();
  const { data: membersData } = useWorkspaceMembers();
  const members = (membersData as any)?.members ?? [];
  const currentMember = Array.isArray(members)
    ? members.find((m: any) => m.userId === user?.id)
    : undefined;

  return resolveAttendancePermissions({
    role: currentMember?.role ?? activeMembership?.role,
    manageAttendance: Boolean(currentMember?.manageAttendance),
  });
}

export const useMyAttendanceTodayQuery = () =>
  useQuery({
    queryKey: queryKeys.attendance.today,
    queryFn: async () => (await attendanceApi.getMyToday()).data,
  });

export const useMyAttendanceHistoryQuery = (params?: { from?: string; to?: string }) =>
  useQuery({
    queryKey: queryKeys.attendance.history(params),
    queryFn: async () => (await attendanceApi.getMyHistory(params)).data,
  });

export const useMyLocationsQuery = (params?: { from?: string; to?: string }, enabled = true) =>
  useQuery({
    queryKey: queryKeys.attendance.locations(params),
    queryFn: async () => (await attendanceApi.getMyLocations(params)).data,
    enabled,
  });

export const useAttendanceNotificationsQuery = () =>
  useQuery({
    queryKey: queryKeys.attendance.notifications,
    queryFn: async () => (await attendanceApi.getNotifications()).data,
  });

export const useTeamRegisterQuery = (
  params?: { workDate?: string; status?: string; shiftId?: string },
  enabled = true
) =>
  useQuery({
    queryKey: queryKeys.attendance.register(params),
    queryFn: async () => (await attendanceApi.getRegister(params)).data,
    enabled,
  });

export const useTeamOverviewQuery = (workDate?: string, enabled = true) =>
  useQuery({
    queryKey: queryKeys.attendance.teamOverview(workDate),
    queryFn: async () => (await attendanceApi.getTeamOverview(workDate)).data,
    enabled,
  });

export const useAttendanceCorrectionsQuery = () =>
  useQuery({
    queryKey: queryKeys.attendance.corrections,
    queryFn: async () => (await attendanceApi.getCorrections()).data,
  });

export const useAttendanceShiftsQuery = () =>
  useQuery({
    queryKey: queryKeys.attendance.shifts,
    queryFn: async () => (await attendanceApi.getShifts()).data,
  });

export const useMemberPoliciesQuery = (enabled = true) =>
  useQuery({
    queryKey: queryKeys.attendance.memberPolicies,
    queryFn: async () => (await attendanceApi.getMemberPolicies()).data,
    enabled,
  });

export const useGeofencesQuery = (enabled = true) =>
  useQuery({
    queryKey: queryKeys.attendance.geofences,
    queryFn: async () => (await attendanceApi.getGeofences()).data,
    enabled,
  });

export const useLeaveTypesQuery = () =>
  useQuery({
    queryKey: queryKeys.attendance.leaveTypes,
    queryFn: async () => (await attendanceApi.getLeaveTypes()).data,
  });

export const useLeaveBalancesQuery = (params?: { userId?: string; leaveYear?: number }) =>
  useQuery({
    queryKey: queryKeys.attendance.leaveBalances(params),
    queryFn: async () => (await attendanceApi.getLeaveBalances(params)).data,
  });

export const useLeaveRequestsQuery = () =>
  useQuery({
    queryKey: queryKeys.attendance.leaveRequests,
    queryFn: async () => (await attendanceApi.getLeaveRequests()).data,
  });

export const useHolidaysQuery = (year?: number) =>
  useQuery({
    queryKey: queryKeys.attendance.holidays(year),
    queryFn: async () => (await attendanceApi.getHolidays(year)).data,
  });

export const useRecommendedHolidaysQuery = (year?: number, stateCode?: string, enabled = false) =>
  useQuery({
    queryKey: queryKeys.attendance.recommendedHolidays(year, stateCode),
    queryFn: async () => (await attendanceApi.getRecommendedHolidays(year, stateCode)).data,
    enabled,
  });

export const useMonthlyReportQuery = (params?: {
  month?: string;
  userId?: string;
  shiftId?: string;
  status?: string;
  reportType?: string;
}) =>
  useQuery({
    queryKey: queryKeys.attendance.reports(params),
    queryFn: async () => (await attendanceApi.getMonthlyReport(params)).data,
  });

export const useLocationAuditQuery = (
  params?: { from?: string; to?: string; userId?: string },
  enabled = false
) =>
  useQuery({
    queryKey: queryKeys.attendance.locationAudit(params),
    queryFn: async () => (await attendanceApi.getLocationAudit(params)).data,
    enabled,
  });

export const useAttendanceSettingsQuery = () =>
  useQuery({
    queryKey: queryKeys.attendance.settings,
    queryFn: async () => (await attendanceApi.getSettings()).data,
  });

export const usePunchInMutation = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: attendanceApi.punchIn,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["attendance"] });
    },
  });
};

export const usePunchOutMutation = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: attendanceApi.punchOut,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["attendance"] });
    },
  });
};

export const useStartBreakMutation = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: attendanceApi.startBreak,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["attendance"] });
    },
  });
};

export const useEndBreakMutation = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: attendanceApi.endBreak,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["attendance"] });
    },
  });
};

export const useUpdateAttendanceSettingsMutation = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: attendanceApi.updateSettings,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["attendance"] });
    },
  });
};
