"use client";

import React, { useEffect, useState } from "react";
import {
  Bell,
  Coffee,
  History,
  LogIn,
  LogOut,
  MapPin,
  RefreshCw,
} from "lucide-react";
import { Button } from "../../../components/ui/button";
import { Card } from "../../../components/ui/card";
import {
  useAttendanceNotificationsQuery,
  useAttendancePermissions,
  useEndBreakMutation,
  useMyAttendanceHistoryQuery,
  useMyAttendanceTodayQuery,
  useMyLocationsQuery,
  usePunchInMutation,
  usePunchOutMutation,
  useStartBreakMutation,
} from "../attendance.queries";
import { formatMinutesToHours, getStatusBadgeClass } from "../attendance.mappers";
import { AttendanceCorrectionDialog } from "./AttendanceCorrectionDialog";
import { PunchLocationMap } from "./PunchLocationMap";
import { attendanceApi } from "../attendance.api";
import { useQueryClient } from "@tanstack/react-query";

function requestBrowserLocation(): Promise<{
  latitude: number;
  longitude: number;
  accuracyMeters: number;
}> {
  return new Promise((resolve, reject) => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      reject(new Error("Browser geolocation is not supported on this device."));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) =>
        resolve({
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
          accuracyMeters: Math.round(pos.coords.accuracy || 0),
        }),
      (err) => reject(err),
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 }
    );
  });
}

export const MyAttendanceView: React.FC = () => {
  const perms = useAttendancePermissions();
  const qc = useQueryClient();
  const { data: todayData, isLoading, refetch } = useMyAttendanceTodayQuery();
  const { data: historyData, refetch: reloadHistory, isError: historyError, isLoading: loadingHistory } = useMyAttendanceHistoryQuery();
  const { data: notificationsData } = useAttendanceNotificationsQuery();
  const [showLocationMap, setShowLocationMap] = useState(false);
  const { data: locationsData } = useMyLocationsQuery(undefined, showLocationMap);

  const punchInMut = usePunchInMutation();
  const punchOutMut = usePunchOutMutation();
  const startBreakMut = useStartBreakMutation();
  const endBreakMut = useEndBreakMutation();

  const [selectedSegment, setSelectedSegment] = useState<string>("");
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [correctionOpen, setCorrectionOpen] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const record = todayData?.record;
  const isCheckedIn = Boolean(record?.hasOpenSession);
  const isOnBreak = Boolean(todayData?.activeBreak);

  useEffect(() => {
    if (!isCheckedIn) return;
    const id = setInterval(() => setNowMs(Date.now()), 30000);
    return () => clearInterval(id);
  }, [isCheckedIn]);

  const runningWorkedMinutes = (() => {
    if (!record) return 0;
    if (!record.hasOpenSession || !record.firstCheckInAt) {
      return record.totalWorkedMinutes || 0;
    }
    const elapsed = Math.max(
      0,
      Math.round((nowMs - new Date(record.firstCheckInAt).getTime()) / 60000)
    );
    return Math.max(0, elapsed - (record.totalBreakMinutes || 0));
  })();

  const [locating, setLocating] = useState(false);
  const handlePunch = async (direction: "IN" | "OUT") => {
    setLocating(true);
    setFeedback(null);
    let coords: { latitude: number; longitude: number; accuracyMeters: number } | null = null;
    try {
      coords = await requestBrowserLocation();
    } catch {
      setFeedback({
        type: "error",
        text: "Turn on location and allow access, then try again. Or tap “Ask to fix my time”.",
      });
      return;
    } finally {
      setLocating(false);
    }

    const idempotencyKey = `${direction}-${todayData?.workDate || "today"}-${Date.now()}`;
    try {
      if (direction === "IN") {
        await punchInMut.mutateAsync({
          ...coords,
          segmentKey: selectedSegment || undefined,
          idempotencyKey,
        });
        setFeedback({ type: "success", text: "Checked in successfully." });
      } else {
        await punchOutMut.mutateAsync({
          ...coords,
          segmentKey: selectedSegment || undefined,
          idempotencyKey,
        });
        setFeedback({ type: "success", text: "Checked out successfully." });
      }
    } catch (err: any) {
      setFeedback({
        type: "error",
        text: err?.response?.data?.message || err?.message || "Punch failed.",
      });
    }
  };

  if (!perms.canPunch) {
    return (
      <Card className="p-6 text-xs text-muted-foreground">
        Viewers have read-only workspace access and do not punch attendance.
      </Card>
    );
  }

  if (isLoading) {
    return (
      <Card className="p-8 text-center text-xs text-muted-foreground">
        <RefreshCw className="mx-auto mb-2 h-5 w-5 animate-spin text-primary" />
        Loading your attendance status...
      </Card>
    );
  }

  if (!todayData) return <Button onClick={() => void refetch()}>Could not load attendance. Try again</Button>;

  const schedule = todayData?.schedule;
  const splitSegments = schedule?.shiftType === "SPLIT" ? schedule?.segments || [] : [];
  const notifications = notificationsData?.notifications || [];

  return (
    <div className="space-y-4">
      {/* Primary Mobile-First Punch Card */}
      <Card className="p-5 space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="text-xs text-muted-foreground">
              {todayData?.workDate} · {todayData?.timezone}
            </div>
            <h2 className="text-lg font-semibold text-foreground">
              {schedule?.shiftName || "Default Shift"}{" "}
              {schedule?.expectedStart && schedule?.expectedEnd
                ? `(${schedule.expectedStart} – ${schedule.expectedEnd})`
                : ""}
            </h2>
          </div>

          <div className="flex items-center gap-2">
            {record ? (
              <span
                className={`inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-semibold ${getStatusBadgeClass(
                  record.status
                )}`}
              >
                {record.displayStatus}
              </span>
            ) : (
              <span className="inline-flex items-center rounded-full border border-border bg-muted px-2.5 py-1 text-xs font-medium text-muted-foreground">
                {todayData?.expected ? "Not Checked In" : schedule?.holidayName || "Day off"}
              </span>
            )}
          </div>
        </div>

        {splitSegments.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="font-medium text-muted-foreground">Split Segment:</span>
            {splitSegments.map((seg: any) => (
              <button
                key={seg.key}
                type="button"
                onClick={() => setSelectedSegment(seg.key)}
                className={`rounded border px-2.5 py-1 text-xs font-medium ${
                  (selectedSegment || splitSegments[0]?.key) === seg.key
                    ? "border-primary bg-primary/10 text-primary"
                    : "border-border text-muted-foreground"
                }`}
              >
                {seg.label} ({seg.startTime}–{seg.endTime})
              </button>
            ))}
          </div>
        )}

        {/* Prominent Punch & Break Actions */}
        <div className="grid gap-3 sm:grid-cols-3">
          {!isCheckedIn ? (
            <Button
              size="lg"
              variant="primary"
              className="h-14 text-sm font-semibold sm:col-span-2"
              disabled={locating || punchInMut.isPending}
              onClick={() => void handlePunch("IN")}
            >
              <LogIn className="mr-2 h-5 w-5" />
              {locating ? "Finding your location…" : punchInMut.isPending ? "Saving…" : "Check In Now"}
            </Button>
          ) : (
            <Button
              size="lg"
              variant="destructive"
              className="h-14 text-sm font-semibold"
              disabled={locating || punchOutMut.isPending}
              onClick={() => void handlePunch("OUT")}
            >
              <LogOut className="mr-2 h-5 w-5" />
              {locating ? "Finding your location…" : punchOutMut.isPending ? "Saving…" : "Check Out Now"}
            </Button>
          )}

          {isCheckedIn && (
            <Button
              size="lg"
              variant="secondary"
              className="h-14 text-sm font-semibold"
              disabled={startBreakMut.isPending || endBreakMut.isPending}
              onClick={() =>
                isOnBreak ? void endBreakMut.mutate() : void startBreakMut.mutate({})
              }
            >
              <Coffee className="mr-2 h-4 w-4" />
              {isOnBreak ? "End Break" : "Start Break"}
            </Button>
          )}

          <Button
            size="lg"
            variant="secondary"
            className="h-14 text-xs"
            onClick={() => setCorrectionOpen(true)}
          >
            Ask to fix my time
          </Button>
        </div>

        {/* Location Capture Notice */}
        <div className="flex flex-col gap-2 rounded-md border border-border bg-muted/30 px-3 py-2 text-[11px] text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-1.5">
            <MapPin className="h-3.5 w-3.5 shrink-0 text-primary" />
            <span>
              Exact coordinates are captured at check-in and check-out only. NIWA never tracks your location continuously.
            </span>
          </div>
          <div className="font-mono text-foreground">
            Worked: <strong>{formatMinutesToHours(runningWorkedMinutes)}</strong>
          </div>
        </div>

        {(startBreakMut.isError || endBreakMut.isError) && <p role="alert">Could not update your break. Try again.</p>}
        {feedback && (
          <div
            role="status" className={`rounded-md border px-3 py-2 text-sm ${
              feedback.type === "success"
                ? "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-200"
                : "border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-900/50 dark:bg-rose-950/30 dark:text-rose-200"
            }`}
          >
            {feedback.text}
          </div>
        )}
      </Card>

      {/* Own Location Map & History */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-foreground flex items-center gap-1.5">
              <History className="h-4 w-4 text-primary" />
              Recent Attendance History
            </h3>
            <Button size="sm" variant="ghost" onClick={() => void reloadHistory()}>
              Refresh
            </Button>
          </div>
          {loadingHistory && <p role="status">Loading history…</p>}
          {historyError && <p role="alert">Could not load history. Tap Refresh to try again.</p>}
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-border text-muted-foreground">
                  <th className="pb-2 font-medium">Date</th>
                  <th className="pb-2 font-medium">Status</th>
                  <th className="pb-2 font-medium">Worked</th>
                  <th className="pb-2 font-medium">Late</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {(historyData?.records || []).slice(0, 10).map((r: any) => (
                  <tr key={r._id}>
                    <td className="py-2 font-mono">{r.workDate}</td>
                    <td className="py-2">
                      <span
                        className={`inline-flex rounded border px-1.5 py-0.5 text-[10px] font-medium ${getStatusBadgeClass(
                          r.status
                        )}`}
                      >
                        {r.displayStatus}
                      </span>
                    </td>
                    <td className="py-2">{formatMinutesToHours(r.totalWorkedMinutes)}</td>
                    <td className="py-2">{r.lateMinutes ? `${r.lateMinutes}m` : "—"}</td>
                  </tr>
                ))}
                {!historyError && !loadingHistory && !historyData?.records?.length && (
                  <tr>
                    <td colSpan={4} className="py-4 text-center text-muted-foreground">
                      No attendance history yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </Card>

        <Card className="p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-foreground flex items-center gap-1.5">
              <MapPin className="h-4 w-4 text-primary" />
              My Punch Locations
            </h3>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => setShowLocationMap((v) => !v)}
            >
              {showLocationMap ? "Hide Map" : "View My Map"}
            </Button>
          </div>
          {showLocationMap ? (
            <PunchLocationMap
              pins={(locationsData?.punches || []).map((p: any) => ({
                id: p._id,
                label: `${p.workDate} ${p.punchType}`,
                latitude: p.latitude,
                longitude: p.longitude,
                occurredAt: p.occurredAt,
                geofenceStatus: p.geofenceStatus,
              }))}
            />
          ) : (
            <p className="text-xs text-muted-foreground">
              Click &ldquo;View My Map&rdquo; to inspect your captured check-in and check-out coordinates. Map views are logged for audit compliance.
            </p>
          )}
        </Card>
      </div>

      {/* Notifications */}
      {notifications.length > 0 && (
        <Card className="p-4 space-y-2">
          <h3 className="text-sm font-semibold text-foreground flex items-center gap-1.5">
            <Bell className="h-4 w-4 text-primary" />
            Attendance Notifications
          </h3>
          <div className="space-y-1.5">
            {notifications.slice(0, 5).map((n: any) => (
              <div
                key={n._id}
                className={`flex items-center justify-between rounded border px-3 py-2 text-xs ${
                  n.isRead ? "border-border bg-background" : "border-primary/30 bg-primary/5"
                }`}
              >
                <div>
                  <div className="font-medium text-foreground">{n.title}</div>
                  <div className="text-muted-foreground">{n.message}</div>
                </div>
                {!n.isRead && (
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={async () => {
                      await attendanceApi.markNotificationRead(n._id);
                      qc.invalidateQueries({ queryKey: ["attendance", "notifications"] });
                    }}
                  >
                    Mark read
                  </Button>
                )}
              </div>
            ))}
          </div>
        </Card>
      )}

      <AttendanceCorrectionDialog
        open={correctionOpen}
        onClose={() => setCorrectionOpen(false)}
        defaultWorkDate={todayData?.workDate}
        mode="MEMBER_REQUEST"
      />
    </div>
  );
};
