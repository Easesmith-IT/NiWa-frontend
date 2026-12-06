"use client";

import React, { useEffect, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Lock, Settings, Unlock } from "lucide-react";
import { Button } from "../../../components/ui/button";
import { Card } from "../../../components/ui/card";
import { Input } from "../../../components/ui/input";
import {
  useAttendancePermissions,
  useAttendanceSettingsQuery,
  useUpdateAttendanceSettingsMutation,
} from "../attendance.queries";
import { attendanceApi } from "../attendance.api";

export const AttendanceSettingsView: React.FC = () => {
  const perms = useAttendancePermissions();
  const qc = useQueryClient();
  const { data } = useAttendanceSettingsQuery();
  const updateMut = useUpdateAttendanceSettingsMutation();

  const settings = data?.settings;
  const locks = data?.periodLocks || [];

  const [lateGrace, setLateGrace] = useState(15);
  const [halfDayMins, setHalfDayMins] = useState(240);
  const [correctionDays, setCorrectionDays] = useState(7);
  const [geofenceEnabled, setGeofenceEnabled] = useState(false);
  const [whatsappEnabled, setWhatsappEnabled] = useState(false);
  const [periodKey, setPeriodKey] = useState(new Date().toISOString().slice(0, 7));
  const [reopenReason, setReopenReason] = useState("");
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    if (!settings) return;
    setLateGrace(settings.defaultLateGraceMinutes);
    setHalfDayMins(settings.defaultHalfDayThresholdMinutes);
    setCorrectionDays(settings.missedPunchCorrectionWindowDays);
    setGeofenceEnabled(settings.geofenceEnabled);
    setWhatsappEnabled(settings.whatsappNotificationsEnabled);
  }, [settings]);

  const lockMut = useMutation({
    mutationFn: () => attendanceApi.lockPeriod(periodKey),
    onSuccess: () => {
      setFeedback(`Period ${periodKey} locked.`);
      qc.invalidateQueries({ queryKey: ["attendance"] });
    },
    onError: (err: any) => setFeedback(err?.response?.data?.message || "Lock failed"),
  });

  const reopenMut = useMutation({
    mutationFn: (key: string) => attendanceApi.reopenPeriod(key, reopenReason),
    onSuccess: () => {
      setReopenReason("");
      setFeedback("Period reopened.");
      qc.invalidateQueries({ queryKey: ["attendance"] });
    },
    onError: (err: any) => setFeedback(err?.response?.data?.message || "Reopen failed"),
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
        <h1 className="text-base font-semibold text-foreground flex items-center gap-2">
          <Settings className="h-4 w-4 text-primary" />
          Attendance Policy &amp; Notification Settings
        </h1>

        <form
          onSubmit={async (e) => {
            e.preventDefault();
            setFeedback(null);
            try {
              await updateMut.mutateAsync({
                defaultLateGraceMinutes: lateGrace,
                defaultHalfDayThresholdMinutes: halfDayMins,
                missedPunchCorrectionWindowDays: correctionDays,
                geofenceEnabled,
                whatsappNotificationsEnabled: whatsappEnabled,
              });
              setFeedback("Settings saved.");
            } catch (err: any) {
              setFeedback(err?.response?.data?.message || "Failed to save settings");
            }
          }}
          className="space-y-4 text-xs"
        >
          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1 block font-medium">Late Grace (minutes)</label>
              <Input type="number" min={0} value={lateGrace} onChange={(e) => setLateGrace(Number(e.target.value))} />
            </div>
            <div>
              <label className="mb-1 block font-medium">Half-day Threshold (minutes)</label>
              <Input type="number" min={30} value={halfDayMins} onChange={(e) => setHalfDayMins(Number(e.target.value))} />
            </div>
            <div>
              <label className="mb-1 block font-medium">Missed-Punch Window (days)</label>
              <Input type="number" min={1} value={correctionDays} onChange={(e) => setCorrectionDays(Number(e.target.value))} />
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={geofenceEnabled}
                onChange={(e) => setGeofenceEnabled(e.target.checked)}
              />
              <span>Enforce Geofence Validation</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={whatsappEnabled}
                onChange={(e) => setWhatsappEnabled(e.target.checked)}
              />
              <span>Send WhatsApp Notifications (requires connected number &amp; Meta-approved templates; falls back to in-app)</span>
            </label>
          </div>

          <Button type="submit" size="sm" variant="primary" disabled={updateMut.isPending}>
            Save Policy Settings
          </Button>
        </form>
      </Card>

      <Card className="p-4 space-y-4">
        <h2 className="text-sm font-semibold text-foreground flex items-center gap-2">
          <Lock className="h-4 w-4 text-primary" />
          Monthly Period Locks
        </h2>
        <div className="flex flex-wrap items-end gap-2 text-xs">
          <div>
            <label className="mb-1 block font-medium">Month (YYYY-MM)</label>
            <Input type="month" value={periodKey} onChange={(e) => setPeriodKey(e.target.value)} />
          </div>
          <Button size="sm" variant="primary" onClick={() => lockMut.mutate()} disabled={lockMut.isPending}>
            <Lock className="mr-1.5 h-3.5 w-3.5" />
            Lock Period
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
                    placeholder="Reopen reason (Owner only)"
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

        {feedback && <p className="text-xs text-muted-foreground">{feedback}</p>}
      </Card>
    </div>
  );
};
