"use client";

import React from "react";
import Link from "next/link";
import { Users, CalendarClock, CalendarOff, FileSpreadsheet } from "lucide-react";
import { Card } from "../../../components/ui/card";
import { Button } from "../../../components/ui/button";
import {
  useAttendancePermissions,
  useAttendanceSettingsQuery,
  useTeamOverviewQuery,
} from "../attendance.queries";
import { AttendanceSetupWizard } from "./AttendanceSetupWizard";
import { MyAttendanceView } from "./MyAttendanceView";

export const AttendanceDashboard: React.FC = () => {
  const perms = useAttendancePermissions();
  const { data: settingsData, isLoading: settingsLoading } = useAttendanceSettingsQuery();
  const setupCompleted = settingsData?.settings?.setupCompleted ?? true;
  const { data: overview } = useTeamOverviewQuery(
    undefined,
    perms.canViewTeamOperations && setupCompleted
  );

  if (!settingsLoading && !setupCompleted) {
    if (perms.canConfigurePolicyAndGeofences) {
      return <AttendanceSetupWizard />;
    }
    return (
      <Card className="mx-auto max-w-xl p-6 text-xs text-muted-foreground">
        Attendance has been enabled for this workspace, and a workspace Owner or Admin must complete the initial setup wizard before attendance tracking begins.
      </Card>
    );
  }

  return (
    <div className="space-y-5">
      {perms.canViewTeamOperations && overview && (
        <Card className="p-4 space-y-3">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-sm font-semibold text-foreground">
                Team Overview — {overview.workDate}
              </h2>
              <p className="text-xs text-muted-foreground">
                {overview.totalExpected} expected team members · {overview.pendingLeaves} pending leave(s) · {overview.pendingCorrections} pending correction(s)
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link href="/attendance/register">
                <Button size="sm" variant="secondary">
                  <Users className="mr-1.5 h-3.5 w-3.5" />
                  Team Register
                </Button>
              </Link>
              <Link href="/attendance/shifts">
                <Button size="sm" variant="secondary">
                  <CalendarClock className="mr-1.5 h-3.5 w-3.5" />
                  Shifts
                </Button>
              </Link>
              <Link href="/attendance/leave">
                <Button size="sm" variant="secondary">
                  <CalendarOff className="mr-1.5 h-3.5 w-3.5" />
                  Leave
                </Button>
              </Link>
              <Link href="/attendance/reports">
                <Button size="sm" variant="secondary">
                  <FileSpreadsheet className="mr-1.5 h-3.5 w-3.5" />
                  Reports
                </Button>
              </Link>
            </div>
          </div>
        </Card>
      )}

      <MyAttendanceView />
    </div>
  );
};
