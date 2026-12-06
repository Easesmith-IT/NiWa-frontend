"use client";

import React, { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "../../../components/ui/button";
import { Card } from "../../../components/ui/card";
import { Input } from "../../../components/ui/input";
import { attendanceApi } from "../attendance.api";

interface Props {
  shifts: any[];
  members: any[];
}

export const RosterOverrideView: React.FC<Props> = ({ shifts, members }) => {
  const qc = useQueryClient();
  const [userId, setUserId] = useState("");
  const [workDate, setWorkDate] = useState(new Date().toISOString().slice(0, 10));
  const [overrideType, setOverrideType] = useState<"SHIFT" | "NOT_EXPECTED" | "WEEKLY_OFF">("SHIFT");
  const [shiftId, setShiftId] = useState("");
  const [reason, setReason] = useState("");
  const [feedback, setFeedback] = useState<string | null>(null);

  const mut = useMutation({
    mutationFn: attendanceApi.upsertRosterOverride,
    onSuccess: () => {
      setFeedback("Roster override saved.");
      qc.invalidateQueries({ queryKey: ["attendance"] });
    },
    onError: (err: any) => setFeedback(err?.response?.data?.message || "Failed to save override"),
  });

  return (
    <Card className="p-4 space-y-3">
      <h2 className="text-sm font-semibold text-foreground">Date-Specific Roster Override</h2>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          setFeedback(null);
          mut.mutate({
            userId,
            workDate,
            overrideType,
            shiftId: overrideType === "SHIFT" ? shiftId : null,
            reason: reason || null,
          });
        }}
        className="grid gap-3 text-xs sm:grid-cols-5 items-end"
      >
        <div>
          <label className="mb-1 block font-medium">Member</label>
          <select
            className="w-full rounded-md border border-input bg-background px-2.5 py-2 text-xs"
            value={userId}
            onChange={(e) => setUserId(e.target.value)}
            required
          >
            <option value="">Select...</option>
            {members.map((m) => (
              <option key={m.userId} value={m.userId}>
                {m.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="mb-1 block font-medium">Date</label>
          <Input type="date" value={workDate} onChange={(e) => setWorkDate(e.target.value)} required />
        </div>
        <div>
          <label className="mb-1 block font-medium">Override Type</label>
          <select
            className="w-full rounded-md border border-input bg-background px-2.5 py-2 text-xs"
            value={overrideType}
            onChange={(e) => setOverrideType(e.target.value as any)}
          >
            <option value="SHIFT">Specific Shift</option>
            <option value="WEEKLY_OFF">Weekly Off</option>
            <option value="NOT_EXPECTED">Not Expected</option>
          </select>
        </div>
        {overrideType === "SHIFT" ? (
          <div>
            <label className="mb-1 block font-medium">Shift</label>
            <select
              className="w-full rounded-md border border-input bg-background px-2.5 py-2 text-xs"
              value={shiftId}
              onChange={(e) => setShiftId(e.target.value)}
              required
            >
              <option value="">Select...</option>
              {shifts.map((s) => (
                <option key={s._id} value={s._id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
        ) : (
          <div>
            <label className="mb-1 block font-medium">Reason</label>
            <Input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Optional note" />
          </div>
        )}
        <Button type="submit" size="sm" variant="primary" disabled={mut.isPending}>
          Save Override
        </Button>
      </form>
      {feedback && <p className="text-xs text-muted-foreground">{feedback}</p>}
    </Card>
  );
};
