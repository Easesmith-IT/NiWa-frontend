"use client";

import React, { useState } from "react";
import { CheckCircle2, Clock, ShieldCheck } from "lucide-react";
import { Button } from "../../../components/ui/button";
import { Card } from "../../../components/ui/card";
import { Input } from "../../../components/ui/input";
import { useUpdateAttendanceSettingsMutation } from "../attendance.queries";
import { DAY_OF_WEEK_LABELS } from "../attendance.mappers";

interface Props {
  onCompleted?: () => void;
}

export const AttendanceSetupWizard: React.FC<Props> = ({ onCompleted }) => {
  const updateSettings = useUpdateAttendanceSettingsMutation();
  const [timezone, setTimezone] = useState("Asia/Kolkata");
  const [shiftName, setShiftName] = useState("General Day Shift");
  const [shiftType, setShiftType] = useState<"FIXED" | "FLEXIBLE" | "OVERNIGHT">("FIXED");
  const [startTime, setStartTime] = useState("09:00");
  const [endTime, setEndTime] = useState("18:00");
  const [weeklyOffDays, setWeeklyOffDays] = useState<number[]>([0]);
  const [lateGraceMinutes, setLateGraceMinutes] = useState(15);
  const [halfDayThresholdMinutes, setHalfDayThresholdMinutes] = useState(240);
  const [geofenceEnabled, setGeofenceEnabled] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const toggleOffDay = (day: number) => {
    setWeeklyOffDays((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const workingDays = [0, 1, 2, 3, 4, 5, 6].filter((d) => !weeklyOffDays.includes(d));
    if (workingDays.length === 0) {
      setError("All days are marked off. Tap a day to make it a workday.");
      return;
    }

    try {
      await updateSettings.mutateAsync({
        setupCompleted: true,
        timezone,
        weeklyOffDays,
        defaultLateGraceMinutes: lateGraceMinutes,
        defaultHalfDayThresholdMinutes: halfDayThresholdMinutes,
        geofenceEnabled,
        defaultShift: {
          name: shiftName.trim() || "General Day Shift",
          type: shiftType,
          startTime,
          endTime,
          flexibleWindowStart: shiftType === "FLEXIBLE" ? startTime : null,
          flexibleWindowEnd: shiftType === "FLEXIBLE" ? endTime : null,
          targetWorkMinutes: 480,
          workingDays,
          geofenceMode: "NO_GEOFENCE_REQUIRED",
        },
      });
      onCompleted?.();
    } catch (err: any) {
      setError(err?.response?.data?.message || err?.message || "Failed to save Attendance setup.");
    }
  };

  return (
    <Card className="mx-auto max-w-2xl space-y-5 p-6">
      <div className="flex items-start gap-3 border-b border-border pb-4">
        <div className="rounded-lg bg-emerald-50 p-2 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300">
          <Clock className="h-5 w-5" />
        </div>
        <div>
          <h2 className="text-base font-semibold text-foreground">
            Set up attendance
          </h2>
          <p className="text-sm text-muted-foreground">
            Choose your usual work hours and tap the days your team has off. You can add holidays after saving.
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4 text-sm">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block font-medium text-foreground">Time zone</label>
            <select
              className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
              value={timezone}
              onChange={(e) => setTimezone(e.target.value)}
            >
              <option value="Asia/Kolkata">Asia/Kolkata (IST)</option>
              <option value="Asia/Dubai">Asia/Dubai (GST)</option>
              <option value="Asia/Singapore">Asia/Singapore (SGT)</option>
              <option value="Europe/London">Europe/London (GMT/BST)</option>
              <option value="America/New_York">America/New_York (EST/EDT)</option>
              <option value="UTC">UTC</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block font-medium text-foreground">Shift name</label>
            <Input value={shiftName} onChange={(e) => setShiftName(e.target.value)} required />
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label className="mb-1 block font-medium text-foreground">Shift Type</label>
            <select
              className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
              value={shiftType}
              onChange={(e) => setShiftType(e.target.value as any)}
            >
              <option value="FIXED">Fixed</option>
              <option value="FLEXIBLE">Flexible</option>
              <option value="OVERNIGHT">Overnight</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block font-medium text-foreground">
              {shiftType === "FLEXIBLE" ? "Window Start" : "Start Time"}
            </label>
            <Input type="time" value={startTime} onChange={(e) => setStartTime(e.target.value)} required />
          </div>
          <div>
            <label className="mb-1 block font-medium text-foreground">
              {shiftType === "FLEXIBLE" ? "Latest Check-in" : "End Time"}
            </label>
            <Input type="time" value={endTime} onChange={(e) => setEndTime(e.target.value)} required />
          </div>
        </div>

        <div>
          <label className="mb-1.5 block font-medium text-foreground">Tap your days off each week</label>
          <div className="flex flex-wrap gap-2">
            {DAY_OF_WEEK_LABELS.map((label, idx) => {
              const active = weeklyOffDays.includes(idx);
              return (
                <button
                  key={label}
                  aria-pressed={active}
                  type="button"
                  onClick={() => toggleOffDay(idx)}
                  className={`rounded-md border min-h-11 px-3 py-1.5 text-sm font-medium transition ${
                    active
                      ? "border-primary bg-primary/10 text-primary"
                      : "border-border bg-background text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {active && "✓ "}{label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block font-medium text-foreground">Minutes allowed before someone is late</label>
            <Input
              type="number"
              min={0}
              max={180}
              value={lateGraceMinutes}
              onChange={(e) => setLateGraceMinutes(Number(e.target.value))}
            />
          </div>
          <div>
            <label className="mb-1 block font-medium text-foreground">Minutes needed for a full day</label>
            <Input
              type="number"
              min={60}
              max={600}
              value={halfDayThresholdMinutes}
              onChange={(e) => setHalfDayThresholdMinutes(Number(e.target.value))}
            />
          </div>
        </div>

        <label className="flex items-start gap-2 rounded-md border border-border bg-muted/30 p-3 cursor-pointer">
          <input
            type="checkbox"
            checked={geofenceEnabled}
            onChange={(e) => setGeofenceEnabled(e.target.checked)}
            className="mt-0.5"
          />
          <div>
            <div className="font-medium text-foreground flex items-center gap-1.5">
              <ShieldCheck className="h-3.5 w-3.5 text-primary" />
              Check assigned work locations
            </div>
            <p className="text-sm text-muted-foreground">
              Only people or shifts with assigned work areas are restricted. This new shift has no area assigned.
            </p>
          </div>
        </label>

        {error && (
          <div className="rounded border border-rose-200 bg-rose-50 p-2.5 text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/30 dark:text-rose-300">
            {error}
          </div>
        )}

        <div className="flex justify-end pt-2">
          <Button type="submit" variant="primary" size="lg" disabled={updateSettings.isPending}>
            <CheckCircle2 className="mr-1.5 h-3.5 w-3.5" />
            {updateSettings.isPending ? "Saving Setup..." : "Save and start attendance"}
          </Button>
        </div>
      </form>
    </Card>
  );
};
