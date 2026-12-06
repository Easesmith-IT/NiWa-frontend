export type ShiftType = "FIXED" | "FLEXIBLE" | "OVERNIGHT" | "SPLIT";
export type GeofenceMode = "INHERIT" | "AREAS" | "NO_GEOFENCE_REQUIRED";

export type AttendanceStatus =
  | "PRESENT"
  | "LATE"
  | "ABSENT"
  | "HALF_DAY"
  | "ON_LEAVE"
  | "HOLIDAY"
  | "WEEKLY_OFF"
  | "ON_BREAK"
  | "CHECKED_OUT"
  | "MISSING_CHECK_OUT"
  | "WORKED_ON_HOLIDAY"
  | "WORKED_ON_WEEKLY_OFF"
  | "MIXED_SPLIT"
  | "NOT_EXPECTED";

export interface ShiftSegment {
  key: string;
  label: string;
  startTime: string;
  endTime: string;
}

export interface AttendanceShift {
  _id: string;
  name: string;
  type: ShiftType;
  isDefault: boolean;
  isActive: boolean;
  startTime?: string | null;
  endTime?: string | null;
  flexibleWindowStart?: string | null;
  flexibleWindowEnd?: string | null;
  targetWorkMinutes: number;
  segments: ShiftSegment[];
  workingDays: number[];
  weeklyOffOverrideDays?: number[] | null;
  lateGraceMinutes?: number | null;
  earlyDepartureGraceMinutes?: number | null;
  halfDayThresholdMinutes?: number | null;
  absenceCutoffMinutes?: number | null;
  breakAllowanceMinutes?: number | null;
  geofenceMode: GeofenceMode;
  permittedAreaIds: string[];
}

export interface AttendanceSettings {
  _id: string;
  setupCompleted: boolean;
  activatedAt: string;
  timezone: string;
  timezoneHistory: Array<{
    timezone: string;
    effectiveDate: string;
    changedBy: string;
    changedAt: string;
  }>;
  defaultShiftId?: string | null;
  weeklyOffDays: number[];
  defaultLateGraceMinutes: number;
  defaultEarlyDepartureGraceMinutes: number;
  defaultHalfDayThresholdMinutes: number;
  defaultAbsenceCutoffMinutes: number;
  defaultBreakAllowanceMinutes: number;
  geofenceEnabled: boolean;
  geofenceAccuracyToleranceMeters: number;
  missedPunchCorrectionWindowDays: number;
  leaveYearStartMonth: number;
  leaveYearStartDay: number;
  whatsappNotificationsEnabled: boolean;
  whatsappTemplates: {
    missedPunch?: string;
    approvalRequest?: string;
    leaveDecision?: string;
    exceptionAlert?: string;
  };
}

export interface AttendancePeriodLock {
  _id: string;
  periodKey: string;
  status: "LOCKED" | "REOPENED";
  lockedBy: string;
  lockedAt: string;
  reopenedBy?: string | null;
  reopenedAt?: string | null;
  reopenReason?: string | null;
}

export interface AttendanceRecord {
  _id: string;
  userId: string;
  workDate: string;
  status: AttendanceStatus;
  displayStatus: string;
  isProvisional: boolean;
  scheduleSnapshot: {
    shiftId?: string | null;
    shiftName?: string | null;
    shiftType?: ShiftType | null;
    expectedStart?: string | null;
    expectedEnd?: string | null;
    targetWorkMinutes: number;
    isHoliday: boolean;
    holidayName?: string | null;
    isWeeklyOff: boolean;
    geofenceMode: GeofenceMode;
    timezone: string;
    segments?: ShiftSegment[];
  };
  segments: Array<{
    segmentKey: string;
    label: string;
    status: AttendanceStatus;
    checkInAt?: string | null;
    checkOutAt?: string | null;
    workedMinutes: number;
    breakMinutes: number;
    lateMinutes: number;
  }>;
  totalWorkedMinutes: number;
  totalBreakMinutes: number;
  excessBreakMinutes: number;
  lateMinutes: number;
  earlyDepartureMinutes: number;
  overtimeMinutes: number;
  overtimeApproved: boolean | null;
  isManualEntry: boolean;
  manualLocationUnavailable: boolean;
  actingManagerId?: string | null;
  firstCheckInAt?: string | null;
  lastCheckOutAt?: string | null;
  hasOpenSession: boolean;
  activeSegmentKey?: string | null;
}

export interface AttendancePunch {
  _id: string;
  attendanceRecordId: string;
  userId: string;
  workDate: string;
  segmentKey: string;
  punchType: "IN" | "OUT";
  occurredAt: string;
  source: "NORMAL" | "MANUAL";
  latitude?: number | null;
  longitude?: number | null;
  accuracyMeters?: number | null;
  locationDenied: boolean;
  manualLocationUnavailable: boolean;
  geofenceStatus: string;
  geofenceAreaName?: string | null;
  distanceMeters?: number | null;
}

export interface GeofenceArea {
  _id: string;
  name: string;
  addressLabel: string;
  latitude?: number;
  longitude?: number;
  radiusMeters?: number;
  isActive: boolean;
}

export interface LeaveType {
  _id: string;
  code: string;
  name: string;
  annualEntitlementDays: number;
  isPaid: boolean;
  allowUnpaidFallback: boolean;
  allowCarryForward: boolean;
  carryForwardCapDays: number;
}

export interface LeaveBalance {
  _id: string;
  userId: string;
  leaveTypeId: string;
  leaveYear: number;
  entitledDays: number;
  adjustedDays: number;
  carriedForwardDays: number;
  usedDays: number;
  remainingDays: number;
}

export interface LeaveRequest {
  _id: string;
  userId: string;
  leaveTypeId: string;
  startDate: string;
  endDate: string;
  durationType: "FULL_DAY" | "HALF_DAY";
  halfDaySession?: "AM" | "PM" | null;
  segmentKey?: string | null;
  consumedDays: number;
  isUnpaid: boolean;
  reason: string;
  attachmentMediaIds: string[];
  status: "PENDING" | "APPROVED" | "REJECTED" | "CANCELLED";
  approverId?: string | null;
  decisionReason?: string | null;
}

export interface AttendanceHoliday {
  _id: string;
  date: string;
  name: string;
  type: "MANDATORY" | "OPTIONAL";
  recurrence: "NONE" | "ANNUAL_FIXED";
  stateCode?: string | null;
  isFestivalVerified: boolean;
  year: number;
  selectedByUserIds: string[];
}

export interface AttendanceCorrectionRequest {
  _id: string;
  userId: string;
  workDate: string;
  attendanceRecordId?: string | null;
  requestType: "MISSED_PUNCH_IN" | "MISSED_PUNCH_OUT" | "TIME_ADJUSTMENT" | "MANUAL_DAY" | "OVERTIME_APPROVAL";
  segmentKey: string;
  proposedCheckInAt?: string | null;
  proposedCheckOutAt?: string | null;
  proposedStatus?: string | null;
  reason: string;
  status: "PENDING" | "APPROVED" | "REJECTED";
  decisionReason?: string | null;
}

export interface AttendanceNotification {
  _id: string;
  category: string;
  title: string;
  message: string;
  isRead: boolean;
  whatsappStatus: string;
  whatsappNote?: string | null;
  createdAt: string;
}
