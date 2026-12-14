"use client";

import React from "react";
import Link from "next/link";
import { Users, CalendarClock, CalendarOff, FileSpreadsheet } from "lucide-react";
import { Card } from "../../../components/ui/card";
import {
  useAttendancePermissions,
  useAttendanceSettingsQuery,
  useTeamOverviewQuery,
} from "../attendance.queries";
import { AttendanceSetupWizard } from "./AttendanceSetupWizard";
import { MyAttendanceView } from "./MyAttendanceView";

export const AttendanceDashboard: React.FC = () => {
  const perms = useAttendancePermissions();
  const { data: settingsData, isLoading: settingsLoading, isError, refetch } = useAttendanceSettingsQuery();
  const setupCompleted = settingsData?.settings?.setupCompleted ?? true;
  const { data: overview, isError: overviewError, refetch: reloadTeam } = useTeamOverviewQuery(
    undefined,
    perms.canViewTeamOperations && setupCompleted
  );

  if (settingsLoading) return <p role="status">Loading attendance…</p>;
  if (isError) return <button onClick={() => void refetch()}>Could not load attendance. Try again</button>;

  if (!setupCompleted) {
    if (perms.canConfigurePolicyAndGeofences) {
      return <AttendanceSetupWizard />;
    }
    return (
      <Card className="mx-auto max-w-xl p-6 text-xs text-muted-foreground">
        Ask your admin to finish setting up attendance before you check in.
      </Card>
    );
  }

  return (
    <div className="space-y-5">
      {perms.canViewTeamOperations && (
        <Card className="p-4 space-y-3">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-sm font-semibold text-foreground">
                Team attendance {overview?.workDate}
              </h2>
              <p className="text-xs text-muted-foreground">
                {overviewError ? <button onClick={() => void reloadTeam()}>Could not load totals. Try again</button>
                  : overview ? `${overview.totalExpected} people · ${overview.pendingLeaves} leave requests and ${overview.pendingCorrections} time changes waiting for review`
                  : "Loading team…"}
              </p>
            </div>
            <div className="flex flex-wrap gap-2 [&>a]:inline-flex [&>a]:min-h-11 [&>a]:items-center [&>a]:rounded-md [&>a]:border [&>a]:px-3 [&>a]:text-sm [&>a:hover]:bg-muted">
              <Link href="/attendance/register">
                <Users className="mr-1.5 h-3.5 w-3.5" />
                View everyone
              </Link>
              <Link href="/attendance/holidays"><CalendarOff className="mr-2 size-4" />Holidays</Link>
              <Link href="/attendance/shifts">
                <CalendarClock className="mr-1.5 h-3.5 w-3.5" />
                Shifts
              </Link>
              <Link href="/attendance/leave">
                <CalendarOff className="mr-1.5 h-3.5 w-3.5" />
                Leave
              </Link>
              <Link href="/attendance/reports">
                <FileSpreadsheet className="mr-1.5 h-3.5 w-3.5" />
                Reports
              </Link>
            </div>
          </div>
        </Card>
      )}

      <MyAttendanceView />
      {perms.canPunch && !perms.canViewTeamOperations && (
        <Link href="/attendance/holidays" className="inline-flex items-center gap-2 p-3"><CalendarOff size={18} />View holidays</Link>
      )}
    </div>
  );
};
