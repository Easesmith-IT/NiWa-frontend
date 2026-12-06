"use client";

import React, { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Check, Plus, X } from "lucide-react";
import { Button } from "../../../components/ui/button";
import { Card } from "../../../components/ui/card";
import { Input } from "../../../components/ui/input";
import {
  useAttendancePermissions,
  useLeaveBalancesQuery,
  useLeaveRequestsQuery,
  useLeaveTypesQuery,
} from "../attendance.queries";
import { attendanceApi } from "../attendance.api";
import { useWorkspace } from "../../../lib/workspace/workspace-context";

export const LeaveManagementView: React.FC = () => {
  const perms = useAttendancePermissions();
  const { user } = useWorkspace();
  const qc = useQueryClient();

  const { data: typesData } = useLeaveTypesQuery();
  const { data: balancesData } = useLeaveBalancesQuery();
  const { data: requestsData } = useLeaveRequestsQuery();

  const [leaveTypeId, setLeaveTypeId] = useState("");
  const [startDate, setStartDate] = useState(new Date().toISOString().slice(0, 10));
  const [endDate, setEndDate] = useState(new Date().toISOString().slice(0, 10));
  const [durationType, setDurationType] = useState<"FULL_DAY" | "HALF_DAY">("FULL_DAY");
  const [reason, setReason] = useState("");
  const [ltCode, setLtCode] = useState("");
  const [ltName, setLtName] = useState("");
  const [ltDays, setLtDays] = useState(12);
  const [error, setError] = useState<string | null>(null);

  const createTypeMut = useMutation({
    mutationFn: attendanceApi.createLeaveType,
    onSuccess: () => {
      setLtCode("");
      setLtName("");
      qc.invalidateQueries({ queryKey: ["attendance"] });
    },
  });

  const applyLeaveMut = useMutation({
    mutationFn: attendanceApi.createLeaveRequest,
    onSuccess: () => {
      setReason("");
      qc.invalidateQueries({ queryKey: ["attendance"] });
    },
    onError: (err: any) => setError(err?.response?.data?.message || "Failed to apply leave"),
  });

  const decideMut = useMutation({
    mutationFn: ({
      id,
      decision,
    }: {
      id: string;
      decision: "APPROVED" | "REJECTED" | "CANCELLED";
    }) => attendanceApi.decideLeaveRequest(id, { decision, decisionReason: decision }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["attendance"] }),
    onError: (err: any) => setError(err?.response?.data?.message || "Action failed"),
  });

  const leaveTypes = typesData?.leaveTypes || [];
  const balances = balancesData?.balances || [];
  const requests = requestsData?.requests || [];

  return (
    <div className="space-y-5">
      {perms.canConfigurePolicyAndGeofences && (
        <Card className="p-4 space-y-3">
          <h2 className="text-sm font-semibold text-foreground">Create Leave Type (Owner / Admin)</h2>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              createTypeMut.mutate({
                code: ltCode,
                name: ltName,
                annualEntitlementDays: ltDays,
                isPaid: true,
                allowUnpaidFallback: true,
              });
            }}
            className="grid gap-3 text-xs sm:grid-cols-4 items-end"
          >
            <div>
              <label className="mb-1 block font-medium">Code</label>
              <Input value={ltCode} onChange={(e) => setLtCode(e.target.value)} placeholder="CL / SL" required />
            </div>
            <div>
              <label className="mb-1 block font-medium">Name</label>
              <Input value={ltName} onChange={(e) => setLtName(e.target.value)} placeholder="Casual Leave" required />
            </div>
            <div>
              <label className="mb-1 block font-medium">Annual Days</label>
              <Input type="number" min={0} value={ltDays} onChange={(e) => setLtDays(Number(e.target.value))} />
            </div>
            <Button type="submit" size="sm" variant="secondary" disabled={createTypeMut.isPending}>
              <Plus className="mr-1 h-3.5 w-3.5" />
              Add Leave Type
            </Button>
          </form>
        </Card>
      )}

      <div className="grid gap-5 lg:grid-cols-2">
        <Card className="p-4 space-y-3">
          <h2 className="text-sm font-semibold text-foreground">Apply for Leave</h2>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setError(null);
              applyLeaveMut.mutate({
                leaveTypeId,
                startDate,
                endDate: durationType === "HALF_DAY" ? startDate : endDate,
                durationType,
                reason,
              });
            }}
            className="space-y-3 text-xs"
          >
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block font-medium">Leave Type</label>
                <select
                  className="w-full rounded-md border border-input bg-background px-2.5 py-2 text-xs"
                  value={leaveTypeId}
                  onChange={(e) => setLeaveTypeId(e.target.value)}
                  required
                >
                  <option value="">Select type...</option>
                  {leaveTypes.map((lt: any) => (
                    <option key={lt._id} value={lt._id}>
                      {lt.name} ({lt.code})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block font-medium">Duration</label>
                <select
                  className="w-full rounded-md border border-input bg-background px-2.5 py-2 text-xs"
                  value={durationType}
                  onChange={(e) => setDurationType(e.target.value as any)}
                >
                  <option value="FULL_DAY">Full Day(s)</option>
                  <option value="HALF_DAY">Half Day</option>
                </select>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block font-medium">Start Date</label>
                <Input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} required />
              </div>
              {durationType === "FULL_DAY" && (
                <div>
                  <label className="mb-1 block font-medium">End Date</label>
                  <Input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} required />
                </div>
              )}
            </div>

            <div>
              <label className="mb-1 block font-medium">Reason</label>
              <Input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Reason for leave..." required />
            </div>

            {error && <div className="rounded bg-rose-50 p-2 text-rose-700">{error}</div>}
            <Button type="submit" size="sm" variant="primary" disabled={applyLeaveMut.isPending}>
              Submit Leave Request
            </Button>
          </form>
        </Card>

        <Card className="p-4 space-y-3">
          <h2 className="text-sm font-semibold text-foreground">Leave Balances ({balancesData?.leaveYear})</h2>
          <div className="space-y-2 text-xs">
            {leaveTypes.map((lt: any) => {
              const bal = balances.find((b: any) => b.leaveTypeId === lt._id && b.userId === user?.id);
              return (
                <div key={lt._id} className="flex items-center justify-between rounded border border-border px-3 py-2">
                  <div>
                    <span className="font-medium text-foreground">{lt.name}</span>{" "}
                    <span className="text-muted-foreground">({lt.code})</span>
                  </div>
                  <div className="font-mono">
                    Remaining: <strong>{bal ? bal.remainingDays : lt.annualEntitlementDays}</strong> d
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      </div>

      <Card className="p-4 space-y-3">
        <h2 className="text-sm font-semibold text-foreground">Leave Requests</h2>
        <div className="space-y-2 text-xs">
          {requests.map((r: any) => {
            const isSelf = r.userId === user?.id;
            return (
              <div key={r._id} className="flex flex-col gap-2 rounded border border-border p-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <div className="font-medium text-foreground">
                    {r.startDate} → {r.endDate} ({r.consumedDays}d · {r.status})
                  </div>
                  <div className="text-muted-foreground">{r.reason}</div>
                </div>
                <div className="flex items-center gap-2">
                  {r.status === "PENDING" && perms.canApproveLeaveAndCorrections && !isSelf && (
                    <>
                      <Button size="sm" variant="primary" onClick={() => decideMut.mutate({ id: r._id, decision: "APPROVED" })}>
                        <Check className="mr-1 h-3 w-3" />
                        Approve
                      </Button>
                      <Button size="sm" variant="destructive" onClick={() => decideMut.mutate({ id: r._id, decision: "REJECTED" })}>
                        <X className="mr-1 h-3 w-3" />
                        Reject
                      </Button>
                    </>
                  )}
                  {(r.status === "PENDING" || r.status === "APPROVED") && isSelf && (
                    <Button size="sm" variant="secondary" onClick={() => decideMut.mutate({ id: r._id, decision: "CANCELLED" })}>
                      Cancel
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
          {requests.length === 0 && <p className="text-muted-foreground">No leave requests found.</p>}
        </div>
      </Card>
    </div>
  );
};
