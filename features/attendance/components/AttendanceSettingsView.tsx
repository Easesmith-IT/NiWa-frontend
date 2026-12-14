"use client";

import React, { useEffect, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ChevronDown, ChevronUp, Lock, Settings, Unlock } from "lucide-react";
import { Button } from "../../../components/ui/button";
import { Card } from "../../../components/ui/card";
import { Input } from "../../../components/ui/input";
import { DAY_OF_WEEK_LABELS } from "../attendance.mappers";
import {
  useAttendancePermissions,
  useAttendanceSettingsQuery,
  useAttendanceShiftsQuery,
  useUpdateAttendanceSettingsMutation,
} from "../attendance.queries";
import { attendanceApi } from "../attendance.api";

const TIMEZONE_OPTIONS = [
  { value: "Asia/Kolkata", label: "Asia/Kolkata (IST)" },
  { value: "Asia/Calcutta", label: "Asia/Calcutta (IST)" },
  { value: "Asia/Dubai", label: "Asia/Dubai (GST)" },
  { value: "Asia/Singapore", label: "Asia/Singapore (SGT)" },
  { value: "Europe/London", label: "Europe/London (GMT/BST)" },
  { value: "America/New_York", label: "America/New_York (EST/EDT)" },
  { value: "UTC", label: "UTC" },
];

export const AttendanceSettingsView: React.FC = () => {
  const perms = useAttendancePermissions();
  const qc = useQueryClient();
  const { data } = useAttendanceSettingsQuery();
  const { data: shiftsData } = useAttendanceShiftsQuery();
  const updateMut = useUpdateAttendanceSettingsMutation();

  const settings = data?.settings;
  const locks = data?.periodLocks || [];
  const shifts = shiftsData?.shifts || [];

  const [lateGrace, setLateGrace] = useState(15);
  const [halfDayMins, setHalfDayMins] = useState(240);
  const [correctionDays, setCorrectionDays] = useState(7);
  const [defaultShiftId, setDefaultShiftId] = useState("");
  const [weeklyOffDays, setWeeklyOffDays] = useState<number[]>([0]);
  const [geofenceEnabled, setGeofenceEnabled] = useState(false);
  const [whatsappEnabled, setWhatsappEnabled] = useState(false);

  const [showMoreOptions, setShowMoreOptions] = useState(false);
  const [timezone, setTimezone] = useState("Asia/Kolkata");
  const [timezoneEffectiveDate, setTimezoneEffectiveDate] = useState("");
  const [earlyDepartureGrace, setEarlyDepartureGrace] = useState(15);
  const [absenceCutoff, setAbsenceCutoff] = useState(240);
  const [breakAllowance, setBreakAllowance] = useState(60);
  const [geofenceTolerance, setGeofenceTolerance] = useState(50);
  const [leaveYearStartMonth, setLeaveYearStartMonth] = useState(1);
  const [leaveYearStartDay, setLeaveYearStartDay] = useState(1);
  const [waMissedPunch, setWaMissedPunch] = useState("");
  const [waApprovalRequest, setWaApprovalRequest] = useState("");
  const [waLeaveDecision, setWaLeaveDecision] = useState("");
  const [waExceptionAlert, setWaExceptionAlert] = useState("");

  const [periodKey, setPeriodKey] = useState(new Date().toISOString().slice(0, 7));
  const [reopenReason, setReopenReason] = useState("");
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; message: string } | null>(null);

  useEffect(() => {
    if (!settings) return;
    setLateGrace(settings.defaultLateGraceMinutes ?? 15);
    setHalfDayMins(settings.defaultHalfDayThresholdMinutes ?? 240);
    setCorrectionDays(settings.missedPunchCorrectionWindowDays ?? 7);
    setDefaultShiftId(settings.defaultShiftId || "");
    setWeeklyOffDays(Array.isArray(settings.weeklyOffDays) ? settings.weeklyOffDays : [0]);
    setGeofenceEnabled(Boolean(settings.geofenceEnabled));
    setWhatsappEnabled(Boolean(settings.whatsappNotificationsEnabled));
    setTimezone(settings.timezone || "Asia/Kolkata");
    setEarlyDepartureGrace(settings.defaultEarlyDepartureGraceMinutes ?? 15);
    setAbsenceCutoff(settings.defaultAbsenceCutoffMinutes ?? 240);
    setBreakAllowance(settings.defaultBreakAllowanceMinutes ?? 60);
    setGeofenceTolerance(settings.geofenceAccuracyToleranceMeters ?? 50);
    setLeaveYearStartMonth(settings.leaveYearStartMonth ?? 1);
    setLeaveYearStartDay(settings.leaveYearStartDay ?? 1);
    setWaMissedPunch(settings.whatsappTemplates?.missedPunch || "");
    setWaApprovalRequest(settings.whatsappTemplates?.approvalRequest || "");
    setWaLeaveDecision(settings.whatsappTemplates?.leaveDecision || "");
    setWaExceptionAlert(settings.whatsappTemplates?.exceptionAlert || "");
  }, [settings]);

  const toggleOffDay = (day: number) => {
    setWeeklyOffDays((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day],
    );
  };

  const lockMut = useMutation({
    mutationFn: () => attendanceApi.lockPeriod(periodKey),
    onSuccess: () => {
      setFeedback({ type: "success", message: `Month ${periodKey} locked.` });
      qc.invalidateQueries({ queryKey: ["attendance"] });
    },
    onError: (err: any) =>
      setFeedback({ type: "error", message: err?.response?.data?.message || "Lock failed" }),
  });

  const reopenMut = useMutation({
    mutationFn: (key: string) => attendanceApi.reopenPeriod(key, reopenReason),
    onSuccess: () => {
      setReopenReason("");
      setFeedback({ type: "success", message: "Month reopened for edits." });
      qc.invalidateQueries({ queryKey: ["attendance"] });
    },
    onError: (err: any) =>
      setFeedback({ type: "error", message: err?.response?.data?.message || "Reopen failed" }),
  });

  if (!perms.canConfigurePolicyAndGeofences) {
    return (
      <Card className="p-6 text-xs text-muted-foreground">
        Attendance policy settings and period locks are restricted to Workspace Owners and Admins.
      </Card>
    );
  }

  return (
    <div className="space-y-5">
      <Card className="p-4 space-y-4">
        <div>
          <h1 className="text-base font-semibold text-foreground flex items-center gap-2">
            <Settings className="h-4 w-4 text-primary" />
            Attendance Rules &amp; Notifications
          </h1>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Set your default work shift, weekly offs, late allowance, location check, and WhatsApp alerts.
          </p>
        </div>

        <form
          onSubmit={async (e) => {
            e.preventDefault();
            setFeedback(null);
            try {
              const payload: Record<string, unknown> = {
                defaultShiftId: defaultShiftId || null,
                weeklyOffDays,
                defaultLateGraceMinutes: lateGrace,
                defaultHalfDayThresholdMinutes: halfDayMins,
                missedPunchCorrectionWindowDays: correctionDays,
                geofenceEnabled,
                whatsappNotificationsEnabled: whatsappEnabled,
                defaultEarlyDepartureGraceMinutes: earlyDepartureGrace,
                defaultAbsenceCutoffMinutes: absenceCutoff,
                defaultBreakAllowanceMinutes: breakAllowance,
                geofenceAccuracyToleranceMeters: geofenceTolerance,
                leaveYearStartMonth,
                leaveYearStartDay,
                whatsappTemplates: {
                  missedPunch: waMissedPunch.trim() || undefined,
                  approvalRequest: waApprovalRequest.trim() || undefined,
                  leaveDecision: waLeaveDecision.trim() || undefined,
                  exceptionAlert: waExceptionAlert.trim() || undefined,
                },
              };
              if (perms.canReopenLockedPeriod && settings && timezone !== settings.timezone) {
                payload.timezone = timezone;
                if (timezoneEffectiveDate) {
                  payload.timezoneEffectiveDate = timezoneEffectiveDate;
                }
              }
              await updateMut.mutateAsync(payload);
              setFeedback({ type: "success", message: "Attendance settings saved." });
            } catch (err: any) {
              setFeedback({
                type: "error",
                message: err?.response?.data?.message || "Failed to save settings",
              });
            }
          }}
          className="space-y-4 text-xs"
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block font-medium">Default Work Shift</label>
              <select
                className="h-9 w-full rounded-md border border-input bg-background px-3 text-xs text-foreground"
                value={defaultShiftId}
                onChange={(e) => setDefaultShiftId(e.target.value)}
              >
                <option value="">Select default shift...</option>
                {shifts.map((s: any) => (
                  <option key={s._id} value={s._id}>
                    {s.name} ({s.type})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1.5 block font-medium">Weekly Off Days</label>
              <div className="flex flex-wrap gap-1.5">
                {DAY_OF_WEEK_LABELS.map((label, idx) => {
                  const active = weeklyOffDays.includes(idx);
                  return (
                    <button
                      key={label}
                      type="button"
                      onClick={() => toggleOffDay(idx)}
                      className={`rounded-md border px-2.5 py-1 text-xs font-medium transition ${
                        active
                          ? "border-primary bg-primary/10 text-primary"
                          : "border-border bg-background text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1 block font-medium">Late Allowance (minutes)</label>
              <Input type="number" min={0} max={240} value={lateGrace} onChange={(e) => setLateGrace(Number(e.target.value))} />
            </div>
            <div>
              <label className="mb-1 block font-medium">Half-day Minimum Work (minutes)</label>
              <Input type="number" min={30} max={720} value={halfDayMins} onChange={(e) => setHalfDayMins(Number(e.target.value))} />
            </div>
            <div>
              <label className="mb-1 block font-medium">Missed-Punch Edit Window (days)</label>
              <Input type="number" min={1} max={90} value={correctionDays} onChange={(e) => setCorrectionDays(Number(e.target.value))} />
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={geofenceEnabled}
                onChange={(e) => setGeofenceEnabled(e.target.checked)}
              />
              <span>Require check-in inside office/branch location (Geofence)</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={whatsappEnabled}
                onChange={(e) => setWhatsappEnabled(e.target.checked)}
              />
              <span>Send WhatsApp alerts for attendance updates (uses in-app fallback if disconnected)</span>
            </label>
          </div>

          <div className="border-t border-border pt-3">
            <button
              type="button"
              onClick={() => setShowMoreOptions((v) => !v)}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline"
            >
              {showMoreOptions ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
              {showMoreOptions ? "Hide More Options" : "More Options (Timezone, Cutoffs & WhatsApp Templates)"}
            </button>

            {showMoreOptions ? (
              <div className="mt-3 space-y-4 rounded-lg border border-border bg-muted/20 p-3.5">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block font-medium">Workspace Timezone</label>
                    <select
                      disabled={!perms.canReopenLockedPeriod}
                      className="h-9 w-full rounded-md border border-input bg-background px-3 text-xs text-foreground disabled:opacity-60"
                      value={timezone}
                      onChange={(e) => setTimezone(e.target.value)}
                    >
                      {!TIMEZONE_OPTIONS.some((tz) => tz.value === timezone) && timezone ? (
                        <option value={timezone}>{timezone}</option>
                      ) : null}
                      {TIMEZONE_OPTIONS.map((tz) => (
                        <option key={tz.value} value={tz.value}>
                          {tz.label}
                        </option>
                      ))}
                    </select>
                    <p className="mt-1 text-[11px] text-muted-foreground">
                      {perms.canReopenLockedPeriod
                        ? "Timezone changes apply from a future date so past logs stay accurate."
                        : "Only the workspace owner can change timezone."}
                    </p>
                  </div>
                  {perms.canReopenLockedPeriod && settings && timezone !== settings.timezone ? (
                    <div>
                      <label className="mb-1 block font-medium">Apply New Timezone From</label>
                      <Input
                        type="date"
                        value={timezoneEffectiveDate}
                        onChange={(e) => setTimezoneEffectiveDate(e.target.value)}
                      />
                    </div>
                  ) : null}
                </div>

                <div className="grid gap-3 sm:grid-cols-4">
                  <div>
                    <label className="mb-1 block font-medium">Early Leave Grace (min)</label>
                    <Input type="number" min={0} max={240} value={earlyDepartureGrace} onChange={(e) => setEarlyDepartureGrace(Number(e.target.value))} />
                  </div>
                  <div>
                    <label className="mb-1 block font-medium">Absent Cutoff (min)</label>
                    <Input type="number" min={15} max={720} value={absenceCutoff} onChange={(e) => setAbsenceCutoff(Number(e.target.value))} />
                  </div>
                  <div>
                    <label className="mb-1 block font-medium">Break Allowance (min)</label>
                    <Input type="number" min={0} max={240} value={breakAllowance} onChange={(e) => setBreakAllowance(Number(e.target.value))} />
                  </div>
                  <div>
                    <label className="mb-1 block font-medium">GPS Buffer (meters)</label>
                    <Input type="number" min={0} max={1000} value={geofenceTolerance} onChange={(e) => setGeofenceTolerance(Number(e.target.value))} />
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block font-medium">Leave Year Starts Month (1-12)</label>
                    <Input type="number" min={1} max={12} value={leaveYearStartMonth} onChange={(e) => setLeaveYearStartMonth(Number(e.target.value))} />
                  </div>
                  <div>
                    <label className="mb-1 block font-medium">Leave Year Starts Day (1-31)</label>
                    <Input type="number" min={1} max={31} value={leaveYearStartDay} onChange={(e) => setLeaveYearStartDay(Number(e.target.value))} />
                  </div>
                </div>

                {whatsappEnabled ? (
                  <div className="space-y-2 border-t border-border pt-3">
                    <p className="font-medium text-foreground">Approved WhatsApp Alert Template Names (Optional)</p>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div>
                        <label className="mb-1 block text-muted-foreground">Missed Punch Template</label>
                        <Input placeholder="e.g. attendance_missed_punch" value={waMissedPunch} onChange={(e) => setWaMissedPunch(e.target.value)} />
                      </div>
                      <div>
                        <label className="mb-1 block text-muted-foreground">Approval Request Template</label>
                        <Input placeholder="e.g. attendance_approval_request" value={waApprovalRequest} onChange={(e) => setWaApprovalRequest(e.target.value)} />
                      </div>
                      <div>
                        <label className="mb-1 block text-muted-foreground">Leave Decision Template</label>
                        <Input placeholder="e.g. attendance_leave_decision" value={waLeaveDecision} onChange={(e) => setWaLeaveDecision(e.target.value)} />
                      </div>
                      <div>
                        <label className="mb-1 block text-muted-foreground">Exception Alert Template</label>
                        <Input placeholder="e.g. attendance_exception_alert" value={waExceptionAlert} onChange={(e) => setWaExceptionAlert(e.target.value)} />
                      </div>
                    </div>
                  </div>
                ) : null}
              </div>
            ) : null}
          </div>

          <Button type="submit" size="sm" variant="primary" disabled={updateMut.isPending}>
            {updateMut.isPending ? "Saving..." : "Save Attendance Rules"}
          </Button>
        </form>
      </Card>

      <Card className="p-4 space-y-4">
        <div>
          <h2 className="text-sm font-semibold text-foreground flex items-center gap-2">
            <Lock className="h-4 w-4 text-primary" />
            Monthly Attendance Locks
          </h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Lock completed months after payroll so past attendance entries cannot be changed.
          </p>
        </div>
        <div className="flex flex-wrap items-end gap-2 text-xs">
          <div>
            <label className="mb-1 block font-medium">Month (YYYY-MM)</label>
            <Input type="month" value={periodKey} onChange={(e) => setPeriodKey(e.target.value)} />
          </div>
          <Button size="sm" variant="primary" onClick={() => lockMut.mutate()} disabled={lockMut.isPending}>
            <Lock className="mr-1.5 h-3.5 w-3.5" />
            Lock Month
          </Button>
        </div>

        <div className="space-y-2 text-xs">
          {locks.map((l: any) => (
            <div key={l._id} className="flex flex-col gap-2 rounded border border-border p-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <span className="font-mono font-semibold">{l.periodKey}</span> · {l.status}
              </div>
              {l.status === "LOCKED" && perms.canReopenLockedPeriod && (
                <div className="flex items-center gap-2">
                  <Input
                    placeholder="Reason to reopen (Owner only)"
                    value={reopenReason}
                    onChange={(e) => setReopenReason(e.target.value)}
                    className="w-48 text-xs"
                  />
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={reopenReason.trim().length < 3 || reopenMut.isPending}
                    onClick={() => reopenMut.mutate(l.periodKey)}
                  >
                    <Unlock className="mr-1 h-3 w-3" />
                    Reopen
                  </Button>
                </div>
              )}
            </div>
          ))}
        </div>

        {feedback ? (
          <p
            className={`text-xs font-medium ${
              feedback.type === "success"
                ? "text-[#16803C] dark:text-[#3FA66F]"
                : "text-[#C2413A] dark:text-[#D7685C]"
            }`}
            role={feedback.type === "error" ? "alert" : "status"}
          >
            {feedback.message}
          </p>
        ) : null}
      </Card>
    </div>
  );
};
