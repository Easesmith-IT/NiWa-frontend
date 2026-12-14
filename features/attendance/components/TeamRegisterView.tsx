"use client";

import React, { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Check, Edit2, X } from "lucide-react";
import { Button } from "../../../components/ui/button";
import { Card } from "../../../components/ui/card";
import { Input } from "../../../components/ui/input";
import {
  useAttendanceCorrectionsQuery,
  useAttendancePermissions,
  useTeamRegisterQuery,
} from "../attendance.queries";
import { useWorkspaceMembers } from "../../workspace-members/workspace-members.queries";
import { attendanceApi } from "../attendance.api";
import { formatMinutesToHours, getStatusBadgeClass } from "../attendance.mappers";
import { AttendanceCorrectionDialog } from "./AttendanceCorrectionDialog";

export const TeamRegisterView: React.FC = () => {
  const perms = useAttendancePermissions();
  const { data: team } = useWorkspaceMembers();
  const qc = useQueryClient();
  const [workDate, setWorkDate] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [manualUserId, setManualUserId] = useState<string | null>(null);

  const { data: registerData, isLoading, isError, refetch, isFetching } = useTeamRegisterQuery(
    { workDate: workDate || undefined, status: statusFilter || undefined },
    perms.canViewTeamOperations
  );
  const { data: correctionsData } = useAttendanceCorrectionsQuery();

  const decideCorrection = useMutation({
    mutationFn: ({
      id,
      decision,
      reason,
    }: {
      id: string;
      decision: "APPROVED" | "REJECTED";
      reason: string;
    }) => attendanceApi.decideCorrection(id, { decision, decisionReason: reason }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["attendance"] }),
  });

  if (!perms.canViewTeamOperations) {
    return (
      <Card className="p-6 text-sm text-muted-foreground">
        Access restricted to Workspace Owners, Admins, and Attendance Managers.
      </Card>
    );
  }

  const time = new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" });
  const rows = registerData?.rows || [];
  const names = new Map(team?.members.map(m => [m.userId, m.user?.name || m.user?.email]));
  const pendingCorrections = (correctionsData?.corrections || []).filter(
    (c: any) => c.status === "PENDING"
  );

  return (
    <div className="space-y-5">
      <Card className="p-4 space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-base font-semibold text-foreground">Team attendance</h1>
            <p className="text-sm text-muted-foreground">
              {registerData && `${rows.length} people · Times shown in ${Intl.DateTimeFormat().resolvedOptions().timeZone}`}
              {registerData?.locked && " · Changes are closed for this date."}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Input
              type="date"
              className="w-auto text-sm"
              aria-label="Attendance date"
              value={workDate || registerData?.workDate || ""}
              onChange={(e) => setWorkDate(e.target.value)}
            />
            <select
              className="rounded-md border border-input bg-background px-2.5 py-2 text-sm"
              aria-label="Show by attendance status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="">All Statuses</option>
              <option value="PRESENT">Present</option>
              <option value="LATE">Late</option>
              <option value="ABSENT">Absent</option>
              <option value="HALF_DAY">Half-day</option>
              <option value="ON_LEAVE">On Leave</option>
              <option value="MISSING_CHECK_OUT">Missing Check-out</option>
              <option value="HOLIDAY">Holiday</option>
              <option value="WEEKLY_OFF">Weekly day off</option>
              <option value="ON_BREAK">On break</option>
            </select>
            <Button variant="secondary" disabled={isFetching} onClick={() => void refetch()}>Refresh</Button>
          </div>
        </div>

        {isError ? <p role="alert">Could not load attendance. Tap Refresh to try again.</p> : isLoading ? (
          <div className="py-8 text-center text-sm text-muted-foreground">Loading register...</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm max-md:[&_thead]:sr-only max-md:[&_tr]:grid max-md:[&_tr]:grid-cols-3 max-md:[&_td:first-child]:col-span-3 max-md:[&_td:first-child]:break-all max-md:[&_td:nth-child(3)]:col-span-2 max-md:[&_td:last-child]:col-span-3">
              <thead>
                <tr className="border-b border-border text-muted-foreground">
                  <th className="pb-2 font-medium">Employee</th>
                  <th className="pb-2 font-medium">Shift</th>
                  <th className="pb-2 font-medium">Status</th>
                  <th className="pb-2 font-medium">Worked</th>
                  <th className="pb-2 font-medium">Late</th>
                  <th className="pb-2 font-medium">Overtime</th>
                  <th className="pb-2 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {rows.map((r: any) => (
                  <tr key={r.userId}>
                    <td className="py-2.5 pr-2 font-medium text-foreground">
                      <div>{r.name}</div>
                      <div className="text-[11px] text-muted-foreground">{r.email}</div>
                    </td>
                    <td className="py-2.5 pr-2">{r.shiftName}</td>
                    <td className="py-2.5 pr-2">
                      <span
                        className={`inline-flex rounded border px-2 py-0.5 text-xs font-medium ${getStatusBadgeClass(
                          r.status
                        )}`}
                      >
                        {r.displayStatus}
                      </span>
                      <div className="mt-1 whitespace-nowrap text-sm">
                        In {r.firstCheckInAt ? time.format(new Date(r.firstCheckInAt)) : "—"} · Out {r.lastCheckOutAt ? time.format(new Date(r.lastCheckOutAt)) : "—"}
                      </div>
                      {r.isManualEntry && (
                        <span className="ml-1 text-xs text-amber-700 dark:text-amber-300">
                          (Manual)
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 pr-2"><span className="block md:hidden">Worked</span>{formatMinutesToHours(r.totalWorkedMinutes)}</td>
                    <td className="py-2.5 pr-2"><span className="block md:hidden">Late</span>{r.lateMinutes ? `${r.lateMinutes}m` : "—"}</td>
                    <td className="py-2.5 pr-2"><span className="block md:hidden">Overtime</span>{r.overtimeMinutes ? `${r.overtimeMinutes}m` : "—"}</td>
                    <td className="py-2.5 text-right">
                      <Button
                        size="sm"
                        variant="ghost"
                        disabled={registerData?.locked}
                        onClick={() => setManualUserId(r.userId)}
                      >
                        <Edit2 className="mr-1 h-3 w-3" />
                        Manual Entry
                      </Button>
                    </td>
                  </tr>
                ))}
                {rows.length === 0 && (
                  <tr>
                    <td colSpan={7} className="py-6 text-center text-muted-foreground">
                      No matching team records for {workDate}.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {pendingCorrections.length > 0 && (
        <Card className="p-4 space-y-3">
          <h2 className="text-sm font-semibold text-foreground">Time changes to review</h2>
          {decideCorrection.isError && <p role="alert">Could not save your decision. Refresh and try again.</p>}
          <div className="space-y-2">
            {pendingCorrections.map((c: any) => (
              <div
                key={c._id}
                className="flex flex-col gap-2 rounded-md border border-border p-3 text-sm sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <div className="font-medium text-foreground">
                    {names.get(c.userId) || rows.find((r: any) => r.userId === c.userId)?.name || "Team member"} · {c.workDate} · {c.requestType.replaceAll("_", " ").toLowerCase()}
                    {c.proposedCheckInAt && ` · In ${time.format(new Date(c.proposedCheckInAt))}`}
                    {c.proposedCheckOutAt && ` · Out ${time.format(new Date(c.proposedCheckOutAt))}`}
                    {c.proposedStatus && ` · ${c.proposedStatus.replaceAll("_", " ").toLowerCase()}`}
                  </div>
                  <div className="text-muted-foreground">Reason: {c.reason}</div>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    variant="primary"
                    disabled={decideCorrection.isPending}
                    onClick={() =>
                      decideCorrection.mutate({
                        id: c._id,
                        decision: "APPROVED",
                        reason: "Approved by manager",
                      })
                    }
                  >
                    <Check className="mr-1 h-3 w-3" />
                    Approve
                  </Button>
                  <Button
                    size="sm"
                    variant="destructive"
                    disabled={decideCorrection.isPending}
                    onClick={() =>
                      decideCorrection.mutate({
                        id: c._id,
                        decision: "REJECTED",
                        reason: "Rejected by manager",
                      })
                    }
                  >
                    <X className="mr-1 h-3 w-3" />
                    Reject
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      {manualUserId && registerData && (
        <AttendanceCorrectionDialog
          open={true}
          onClose={() => setManualUserId(null)}
          defaultWorkDate={registerData.workDate}
          mode="MANAGER_MANUAL"
          targetUserId={manualUserId}
        />
      )}
    </div>
  );
};
