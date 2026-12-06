"use client";

import React, { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "../../../components/ui/button";
import { Input } from "../../../components/ui/input";
import { attendanceApi } from "../attendance.api";

interface Props {
  open: boolean;
  onClose: () => void;
  defaultWorkDate?: string;
  mode: "MEMBER_REQUEST" | "MANAGER_MANUAL";
  targetUserId?: string;
}

export const AttendanceCorrectionDialog: React.FC<Props> = ({
  open,
  onClose,
  defaultWorkDate,
  mode,
  targetUserId,
}) => {
  const qc = useQueryClient();
  const [workDate, setWorkDate] = useState(
    defaultWorkDate || new Date().toISOString().slice(0, 10)
  );
  const [requestType, setRequestType] = useState<
    "MISSED_PUNCH_IN" | "MISSED_PUNCH_OUT" | "TIME_ADJUSTMENT" | "MANUAL_DAY"
  >(mode === "MANAGER_MANUAL" ? "MANUAL_DAY" : "MISSED_PUNCH_OUT");
  const [checkInTime, setCheckInTime] = useState("09:00");
  const [checkOutTime, setCheckOutTime] = useState("18:00");
  const [status, setStatus] = useState("PRESENT");
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);

  const submitMutation = useMutation({
    mutationFn: async () => {
      const checkInIso = checkInTime
        ? new Date(`${workDate}T${checkInTime}:00`).toISOString()
        : undefined;
      const checkOutIso = checkOutTime
        ? new Date(`${workDate}T${checkOutTime}:00`).toISOString()
        : undefined;

      if (mode === "MANAGER_MANUAL" && targetUserId) {
        return attendanceApi.patchRecord("manual", {
          userId: targetUserId,
          workDate,
          status,
          checkInAt: checkInIso,
          checkOutAt: checkOutIso,
          reason,
        });
      }
      return attendanceApi.createCorrection({
        workDate,
        requestType,
        proposedCheckInAt: checkInIso,
        proposedCheckOutAt: checkOutIso,
        proposedStatus: status,
        reason,
      });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["attendance"] });
      onClose();
    },
    onError: (err: any) => {
      setError(err?.response?.data?.message || err?.message || "Submission failed");
    },
  });

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="w-full max-w-md space-y-4 rounded-lg border border-border bg-background p-5 shadow-lg text-xs">
        <div className="flex items-center justify-between border-b border-border pb-3">
          <h3 className="text-sm font-semibold text-foreground">
            {mode === "MANAGER_MANUAL"
              ? "Add Audited Manual Attendance Entry"
              : "Request Attendance Correction"}
          </h3>
          <button type="button" onClick={onClose} className="text-muted-foreground hover:text-foreground">
            ✕
          </button>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            setError(null);
            submitMutation.mutate();
          }}
          className="space-y-3"
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block font-medium">Work Date</label>
              <Input type="date" value={workDate} onChange={(e) => setWorkDate(e.target.value)} required />
            </div>
            {mode === "MEMBER_REQUEST" ? (
              <div>
                <label className="mb-1 block font-medium">Correction Type</label>
                <select
                  className="w-full rounded-md border border-input bg-background px-2.5 py-2 text-xs"
                  value={requestType}
                  onChange={(e) => setRequestType(e.target.value as any)}
                >
                  <option value="MISSED_PUNCH_IN">Missed Check-in</option>
                  <option value="MISSED_PUNCH_OUT">Missed Check-out</option>
                  <option value="TIME_ADJUSTMENT">Time Adjustment</option>
                  <option value="MANUAL_DAY">Manual Entry (Location Denied)</option>
                </select>
              </div>
            ) : (
              <div>
                <label className="mb-1 block font-medium">Status</label>
                <select
                  className="w-full rounded-md border border-input bg-background px-2.5 py-2 text-xs"
                  value={status}
                  onChange={(e) => setStatus(e.target.value)}
                >
                  <option value="PRESENT">Present</option>
                  <option value="LATE">Late</option>
                  <option value="HALF_DAY">Half-day</option>
                  <option value="ABSENT">Absent</option>
                </select>
              </div>
            )}
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block font-medium">Check-in Time</label>
              <Input type="time" value={checkInTime} onChange={(e) => setCheckInTime(e.target.value)} />
            </div>
            <div>
              <label className="mb-1 block font-medium">Check-out Time</label>
              <Input type="time" value={checkOutTime} onChange={(e) => setCheckOutTime(e.target.value)} />
            </div>
          </div>

          <div>
            <label className="mb-1 block font-medium">Mandatory Reason</label>
            <textarea
              className="w-full rounded-md border border-input bg-background px-3 py-2 text-xs"
              rows={3}
              placeholder="Explain why this manual entry or correction is needed..."
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              required
              minLength={3}
            />
          </div>

          {mode === "MANAGER_MANUAL" && (
            <p className="rounded bg-amber-50 px-2.5 py-1.5 text-[11px] text-amber-800 dark:bg-amber-950/30 dark:text-amber-300">
              Manual entries without employee GPS are marked <strong>MANUAL_LOCATION_UNAVAILABLE</strong> and logged in the immutable audit trail.
            </p>
          )}

          {error && (
            <div className="rounded border border-rose-200 bg-rose-50 p-2 text-rose-700">
              {error}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" size="sm" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" size="sm" disabled={submitMutation.isPending}>
              {submitMutation.isPending ? "Submitting..." : "Submit"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
};
