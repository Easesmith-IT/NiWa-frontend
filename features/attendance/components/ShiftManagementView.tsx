"use client";

import React, { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "../../../components/ui/button";
import { Card } from "../../../components/ui/card";
import { Input } from "../../../components/ui/input";
import {
  useAttendancePermissions,
  useAttendanceShiftsQuery,
  useMemberPoliciesQuery,
} from "../attendance.queries";
import { attendanceApi } from "../attendance.api";
import { RosterOverrideView } from "./RosterOverrideView";

export const ShiftManagementView: React.FC = () => {
  const perms = useAttendancePermissions();
  const qc = useQueryClient();
  const { data: shiftsData } = useAttendanceShiftsQuery();
  const { data: policiesData } = useMemberPoliciesQuery(perms.canViewTeamOperations);

  const [name, setName] = useState("");
  const [type, setType] = useState<"FIXED" | "FLEXIBLE" | "OVERNIGHT" | "SPLIT">("FIXED");
  const [startTime, setStartTime] = useState("09:00");
  const [endTime, setEndTime] = useState("18:00");
  const [amStart, setAmStart] = useState("08:00");
  const [amEnd, setAmEnd] = useState("12:00");
  const [pmStart, setPmStart] = useState("16:00");
  const [pmEnd, setPmEnd] = useState("20:00");
  const [assignUserId, setAssignUserId] = useState("");
  const [assignShiftId, setAssignShiftId] = useState("");
  const [effectiveFrom, setEffectiveFrom] = useState(new Date().toISOString().slice(0, 10));
  const [error, setError] = useState<string | null>(null);

  const createShiftMut = useMutation({
    mutationFn: attendanceApi.createShift,
    onSuccess: () => {
      setName("");
      qc.invalidateQueries({ queryKey: ["attendance", "shifts"] });
    },
    onError: (err: any) => setError(err?.response?.data?.message || "Failed to create shift"),
  });

  const deleteShiftMut = useMutation({
    mutationFn: attendanceApi.deleteShift,
    onSuccess: () => qc.invalidateQueries({ queryKey: ["attendance", "shifts"] }),
  });

  const assignShiftMut = useMutation({
    mutationFn: attendanceApi.upsertShiftAssignment,
    onSuccess: () => qc.invalidateQueries({ queryKey: ["attendance", "shifts"] }),
    onError: (err: any) => setError(err?.response?.data?.message || "Assignment failed"),
  });

  if (!perms.canManageOperationalShifts) {
    return (
      <Card className="p-6 text-xs text-muted-foreground">
        Only Workspace Owners, Admins, and Attendance Managers can manage shifts and rosters.
      </Card>
    );
  }

  const shifts = shiftsData?.shifts || [];
  const members = policiesData?.policies || [];

  return (
    <div className="space-y-5">
      <div className="grid gap-5 lg:grid-cols-2">
        <Card className="p-4 space-y-4">
          <h2 className="text-sm font-semibold text-foreground">Create Operational Shift</h2>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setError(null);
              const payload: Record<string, unknown> = {
                name,
                type,
                targetWorkMinutes: 480,
                workingDays: [1, 2, 3, 4, 5, 6],
                geofenceMode: "NO_GEOFENCE_REQUIRED",
              };
              if (type === "SPLIT") {
                payload.segments = [
                  { key: "AM", label: "AM", startTime: amStart, endTime: amEnd },
                  { key: "PM", label: "PM", startTime: pmStart, endTime: pmEnd },
                ];
              } else if (type === "FLEXIBLE") {
                payload.flexibleWindowStart = startTime;
                payload.flexibleWindowEnd = endTime;
              } else {
                payload.startTime = startTime;
                payload.endTime = endTime;
              }
              createShiftMut.mutate(payload);
            }}
            className="space-y-3 text-xs"
          >
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block font-medium">Shift Name</label>
                <Input value={name} onChange={(e) => setName(e.target.value)} required placeholder="Morning / Night" />
              </div>
              <div>
                <label className="mb-1 block font-medium">Shift Type</label>
                <select
                  className="w-full rounded-md border border-input bg-background px-2.5 py-2 text-xs"
                  value={type}
                  onChange={(e) => setType(e.target.value as any)}
                >
                  <option value="FIXED">Fixed</option>
                  <option value="FLEXIBLE">Flexible</option>
                  <option value="OVERNIGHT">Overnight</option>
                  <option value="SPLIT">Split</option>
                </select>
              </div>
            </div>

            {type === "SPLIT" ? (
              <div className="grid gap-2 sm:grid-cols-4">
                <div>
                  <label className="mb-1 block font-medium">AM Start</label>
                  <Input type="time" value={amStart} onChange={(e) => setAmStart(e.target.value)} />
                </div>
                <div>
                  <label className="mb-1 block font-medium">AM End</label>
                  <Input type="time" value={amEnd} onChange={(e) => setAmEnd(e.target.value)} />
                </div>
                <div>
                  <label className="mb-1 block font-medium">PM Start</label>
                  <Input type="time" value={pmStart} onChange={(e) => setPmStart(e.target.value)} />
                </div>
                <div>
                  <label className="mb-1 block font-medium">PM End</label>
                  <Input type="time" value={pmEnd} onChange={(e) => setPmEnd(e.target.value)} />
                </div>
              </div>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-medium">
                    {type === "FLEXIBLE" ? "Window Start" : "Start Time"}
                  </label>
                  <Input type="time" value={startTime} onChange={(e) => setStartTime(e.target.value)} />
                </div>
                <div>
                  <label className="mb-1 block font-medium">
                    {type === "FLEXIBLE" ? "Latest Check-in" : "End Time"}
                  </label>
                  <Input type="time" value={endTime} onChange={(e) => setEndTime(e.target.value)} />
                </div>
              </div>
            )}

            {error && <div className="rounded bg-rose-50 p-2 text-rose-700">{error}</div>}
            <Button type="submit" size="sm" variant="primary" disabled={createShiftMut.isPending}>
              <Plus className="mr-1.5 h-3.5 w-3.5" />
              Create Shift
            </Button>
          </form>
        </Card>

        <Card className="p-4 space-y-4">
          <h2 className="text-sm font-semibold text-foreground">Assign Shift to Member</h2>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setError(null);
              assignShiftMut.mutate({
                userId: assignUserId,
                shiftId: assignShiftId,
                effectiveFrom,
              });
            }}
            className="space-y-3 text-xs"
          >
            <div>
              <label className="mb-1 block font-medium">Team Member</label>
              <select
                className="w-full rounded-md border border-input bg-background px-2.5 py-2 text-xs"
                value={assignUserId}
                onChange={(e) => setAssignUserId(e.target.value)}
                required
              >
                <option value="">Select member...</option>
                {members.map((m: any) => (
                  <option key={m.userId} value={m.userId}>
                    {m.name} ({m.email})
                  </option>
                ))}
              </select>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block font-medium">Shift</label>
                <select
                  className="w-full rounded-md border border-input bg-background px-2.5 py-2 text-xs"
                  value={assignShiftId}
                  onChange={(e) => setAssignShiftId(e.target.value)}
                  required
                >
                  <option value="">Select shift...</option>
                  {shifts.map((s: any) => (
                    <option key={s._id} value={s._id}>
                      {s.name} ({s.type})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block font-medium">Effective From</label>
                <Input
                  type="date"
                  value={effectiveFrom}
                  onChange={(e) => setEffectiveFrom(e.target.value)}
                  required
                />
              </div>
            </div>
            <Button type="submit" size="sm" variant="secondary" disabled={assignShiftMut.isPending}>
              Assign Shift
            </Button>
          </form>
        </Card>
      </div>

      <Card className="p-4 space-y-3">
        <h2 className="text-sm font-semibold text-foreground">Active Shifts</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {shifts.map((s: any) => (
            <div key={s._id} className="flex items-start justify-between rounded-md border border-border p-3 text-xs">
              <div>
                <div className="font-semibold text-foreground">
                  {s.name} {s.isDefault && <span className="text-primary">(Default)</span>}
                </div>
                <div className="text-muted-foreground">
                  {s.type} ·{" "}
                  {s.type === "SPLIT"
                    ? s.segments?.map((seg: any) => `${seg.label} ${seg.startTime}-${seg.endTime}`).join(" / ")
                    : `${s.startTime || s.flexibleWindowStart} – ${s.endTime || s.flexibleWindowEnd}`}
                </div>
              </div>
              {!s.isDefault && (
                <Button
                  size="sm"
                  variant="ghost"
                  className="text-rose-600"
                  onClick={() => deleteShiftMut.mutate(s._id)}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              )}
            </div>
          ))}
        </div>
      </Card>

      <RosterOverrideView shifts={shifts} members={members} />
    </div>
  );
};
