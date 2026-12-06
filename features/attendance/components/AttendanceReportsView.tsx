"use client";

import React, { useState } from "react";
import { Download, FileSpreadsheet, MapPin } from "lucide-react";
import { Button } from "../../../components/ui/button";
import { Card } from "../../../components/ui/card";
import { Input } from "../../../components/ui/input";
import {
  useAttendancePermissions,
  useLocationAuditQuery,
  useMonthlyReportQuery,
} from "../attendance.queries";
import { attendanceApi } from "../attendance.api";
import { formatMinutesToHours, getStatusBadgeClass } from "../attendance.mappers";

export const AttendanceReportsView: React.FC = () => {
  const perms = useAttendancePermissions();
  const [month, setMonth] = useState(new Date().toISOString().slice(0, 7));
  const [status, setStatus] = useState("");
  const [showLocationAudit, setShowLocationAudit] = useState(false);

  const { data: reportData, isLoading } = useMonthlyReportQuery({
    month,
    status: status || undefined,
  });
  const { data: locAuditData } = useLocationAuditQuery(
    { from: `${month}-01`, to: `${month}-31` },
    showLocationAudit && perms.canViewTeamOperations
  );

  if (!perms.canViewTeamOperations) {
    return (
      <Card className="p-6 text-xs text-muted-foreground">
        Team reports and location audits are restricted to Workspace Owners, Admins, and Attendance Managers.
      </Card>
    );
  }

  const downloadBlob = async (format: "csv" | "pdf") => {
    const res = await attendanceApi.exportReport({ month, format, status: status || undefined });
    const url = URL.createObjectURL(res.data);
    const a = document.createElement("a");
    a.href = url;
    a.download = `attendance-report-${month}.${format === "pdf" ? "html" : "csv"}`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const downloadLocationAuditCsv = async () => {
    const res = await attendanceApi.getLocationAudit({
      from: `${month}-01`,
      to: `${month}-31`,
      format: "csv",
    });
    const url = URL.createObjectURL(res.data);
    const a = document.createElement("a");
    a.href = url;
    a.download = `attendance-location-audit-${month}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const rows = reportData?.rows || [];

  return (
    <div className="space-y-5">
      <Card className="p-4 space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-base font-semibold text-foreground flex items-center gap-2">
              <FileSpreadsheet className="h-4 w-4 text-primary" />
              Attendance Reports ({month})
            </h1>
            <p className="text-xs text-muted-foreground">
              Standard CSV/PDF exports exclude GPS coordinates. Use Location Audit for restricted coordinate exports.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Input
              type="month"
              className="w-auto text-xs"
              value={month}
              onChange={(e) => setMonth(e.target.value)}
            />
            <select
              className="rounded-md border border-input bg-background px-2.5 py-2 text-xs"
              value={status}
              onChange={(e) => setStatus(e.target.value)}
            >
              <option value="">All Statuses</option>
              <option value="PRESENT">Present</option>
              <option value="LATE">Late</option>
              <option value="ABSENT">Absent</option>
              <option value="HALF_DAY">Half-day</option>
              <option value="MISSING_CHECK_OUT">Missing Check-out</option>
            </select>
            <Button size="sm" variant="secondary" onClick={() => void downloadBlob("csv")}>
              <Download className="mr-1.5 h-3.5 w-3.5" />
              CSV
            </Button>
            <Button size="sm" variant="secondary" onClick={() => void downloadBlob("pdf")}>
              <Download className="mr-1.5 h-3.5 w-3.5" />
              Printable HTML/PDF
            </Button>
          </div>
        </div>

        {isLoading ? (
          <div className="py-8 text-center text-xs text-muted-foreground">Loading report...</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-border text-muted-foreground">
                  <th className="pb-2 font-medium">Date</th>
                  <th className="pb-2 font-medium">Employee</th>
                  <th className="pb-2 font-medium">Shift</th>
                  <th className="pb-2 font-medium">Status</th>
                  <th className="pb-2 font-medium">Worked</th>
                  <th className="pb-2 font-medium">Late</th>
                  <th className="pb-2 font-medium">OT</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {rows.map((r: any, idx: number) => (
                  <tr key={`${r.workDate}-${r.userId}-${idx}`}>
                    <td className="py-2 pr-2 font-mono">{r.workDate}</td>
                    <td className="py-2 pr-2 font-medium">{r.employeeName}</td>
                    <td className="py-2 pr-2">{r.shiftName}</td>
                    <td className="py-2 pr-2">
                      <span className={`inline-flex rounded border px-1.5 py-0.5 text-[10px] ${getStatusBadgeClass(r.status)}`}>
                        {r.displayStatus}
                      </span>
                    </td>
                    <td className="py-2 pr-2">{formatMinutesToHours(r.workedMinutes)}</td>
                    <td className="py-2 pr-2">{r.lateMinutes ? `${r.lateMinutes}m` : "—"}</td>
                    <td className="py-2">{r.overtimeMinutes ? `${r.overtimeMinutes}m` : "—"}</td>
                  </tr>
                ))}
                {rows.length === 0 && (
                  <tr>
                    <td colSpan={7} className="py-6 text-center text-muted-foreground">
                      No attendance records for {month}.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Card className="p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-foreground flex items-center gap-1.5">
              <MapPin className="h-4 w-4 text-primary" />
              Restricted Location Audit
            </h2>
            <p className="text-xs text-muted-foreground">
              Every view or export of punch coordinates is recorded in the AttendanceLocationViewLog.
            </p>
          </div>
          <div className="flex gap-2">
            <Button size="sm" variant="secondary" onClick={() => setShowLocationAudit((v) => !v)}>
              {showLocationAudit ? "Hide Audit" : "View Location Audit"}
            </Button>
            <Button size="sm" variant="primary" onClick={() => void downloadLocationAuditCsv()}>
              <Download className="mr-1.5 h-3.5 w-3.5" />
              Export Location CSV
            </Button>
          </div>
        </div>

        {showLocationAudit && (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-border text-muted-foreground">
                  <th className="pb-2 font-medium">Date</th>
                  <th className="pb-2 font-medium">Punch</th>
                  <th className="pb-2 font-medium">Source</th>
                  <th className="pb-2 font-medium">Coordinates</th>
                  <th className="pb-2 font-medium">Geofence</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {(locAuditData?.punches || []).map((p: any) => (
                  <tr key={p._id}>
                    <td className="py-2 font-mono">{p.workDate}</td>
                    <td className="py-2">{p.punchType}</td>
                    <td className="py-2">{p.source}</td>
                    <td className="py-2 font-mono">
                      {p.manualLocationUnavailable
                        ? "MANUAL_LOCATION_UNAVAILABLE"
                        : `${p.latitude}, ${p.longitude}`}
                    </td>
                    <td className="py-2">{p.geofenceStatus}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
};
