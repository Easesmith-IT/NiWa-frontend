"use client";

import React, { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { CalendarDays, Plus, Sparkles, Trash2 } from "lucide-react";
import { Button } from "../../../components/ui/button";
import { Card } from "../../../components/ui/card";
import { Input } from "../../../components/ui/input";
import {
  useAttendancePermissions,
  useHolidaysQuery,
  useRecommendedHolidaysQuery,
} from "../attendance.queries";
import { holidayDate } from "../attendance.mappers";
import type { AttendanceHoliday } from "../attendance.types";
import { useWorkspace } from "../../../lib/workspace/workspace-context";
import { attendanceApi } from "../attendance.api";

export const HolidayCalendarView: React.FC = () => {
  const perms = useAttendancePermissions();
  const { user } = useWorkspace();
  const qc = useQueryClient();
  const [year, setYear] = useState(new Date().getFullYear());
  const [stateCode, setStateCode] = useState("");
  const [showRecommended, setShowRecommended] = useState(false);

  const [date, setDate] = useState("");
  const [name, setName] = useState("");
  const [type, setType] = useState<"MANDATORY" | "OPTIONAL">("MANDATORY");
  const [recurrence, setRecurrence] = useState<"NONE" | "ANNUAL_FIXED">("NONE");

  const { data: holidaysData, isLoading, isError, refetch } = useHolidaysQuery(year);
  const { data: recData, isLoading: loadingSuggestions, isError: suggestionsFailed, refetch: retrySuggestions } = useRecommendedHolidaysQuery(year, stateCode || undefined, showRecommended);

  const createMut = useMutation({
    mutationFn: attendanceApi.createHoliday,
    onSuccess: (_, input) => {
      if (input.date === date) { setName(""); setDate(""); }
      qc.invalidateQueries({ queryKey: ["attendance"] });
    },
  });

  const deleteMut = useMutation({
    mutationFn: attendanceApi.deleteHoliday,
    onSuccess: () => qc.invalidateQueries({ queryKey: ["attendance"] }),
  });

  const selectOptionalMut = useMutation({
    mutationFn: attendanceApi.selectOptionalHoliday,
    onSuccess: () => qc.invalidateQueries({ queryKey: ["attendance"] }),
  });

  const busy = createMut.isPending || deleteMut.isPending || selectOptionalMut.isPending;
  const holidays = (holidaysData?.holidays || []).filter((h: AttendanceHoliday) =>
    !h.date.endsWith("-02-29") || new Date(year, 1, 29).getMonth() === 1
  ) as AttendanceHoliday[];
  holidays.sort((a, b) => holidayDate(a, year).localeCompare(holidayDate(b, year)));
  const savedDates = new Set(holidays.map(h => holidayDate(h, year)));
  const recommended = recData?.holidays || [];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-base font-semibold text-foreground flex items-center gap-2">
            <CalendarDays className="h-4 w-4 text-primary" />
            Holiday Calendar ({year})
          </h1>
          <p className="text-sm text-muted-foreground">
            Everyone gets a day off on a team holiday. Choose an optional holiday to take that day off.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <select aria-label="Holiday year" className="h-11 rounded-md border bg-background px-3"
            value={year} onChange={(e) => { setYear(Number(e.target.value)); setDate(""); }}>
            {[year - 1, year, year + 1].map(y => <option key={y}>{y}</option>)}
          </select>
          {perms.canConfigurePolicyAndGeofences && (
            <Button
              size="lg"
              variant="secondary"
              onClick={() => setShowRecommended((v) => !v)}
            >
              <Sparkles className="mr-1.5 h-3.5 w-3.5" />
              Recommended Holidays
            </Button>
          )}
        </div>
      </div>

      {(createMut.isError || deleteMut.isError || selectOptionalMut.isError) && (
        <p role="alert">Could not save the holiday change. Check the calendar and try again.</p>
      )}
      {showRecommended && perms.canConfigurePolicyAndGeofences && (
        <Card className="p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-foreground">
              India-Wide &amp; State Recommended Holidays ({year})
            </h2>
            <select
              className="rounded-md border border-input bg-background px-2.5 py-1.5 text-sm"
              aria-label="State" value={stateCode}
              onChange={(e) => setStateCode(e.target.value)}
            >
              <option value="">All India Only</option>
              {(recData?.states || []).map((st: any) => (
                <option key={st.code} value={st.code}>
                  {st.name} ({st.code})
                </option>
              ))}
            </select>
          </div>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3 text-sm">
            {loadingSuggestions && <p role="status">Loading holidays…</p>}
            {suggestionsFailed && <Button onClick={() => void retrySuggestions()}>Try loading holidays again</Button>}
            {recommended.map((h: any) => (
              <div key={`${h.date}-${h.name}`} className="flex flex-wrap gap-2 items-center justify-between rounded border border-border p-2.5">
                <div>
                  <div className="font-medium text-foreground">{h.name}</div>
                  <div className="text-[11px] text-muted-foreground">
                    {h.date} · {h.recurrence === "ANNUAL_FIXED" ? "Every year" : "This year"}
                  </div>
                </div>
                {savedDates.has(h.date) ? <span>✓ Already added</span> : <div className="flex flex-wrap gap-1">
                  <Button
                    size="lg"
                    variant="secondary"
                    disabled={busy}
                    onClick={() =>
                      createMut.mutate({
                        date: h.date,
                        name: h.name,
                        type: "MANDATORY",
                        recurrence: h.recurrence,
                        stateCode: h.stateCode || null,
                        isFestivalVerified: h.isFestivalVerified,
                      })
                    }
                  >
                    + Everyone
                  </Button>
                  <Button
                    size="lg"
                    variant="ghost"
                    disabled={busy}
                    onClick={() =>
                      createMut.mutate({
                        date: h.date,
                        name: h.name,
                        type: "OPTIONAL",
                        recurrence: h.recurrence,
                        stateCode: h.stateCode || null,
                        isFestivalVerified: h.isFestivalVerified,
                      })
                    }
                  >
                    + Optional
                  </Button>
                </div>}
              </div>
            ))}
          </div>
        </Card>
      )}

      {perms.canConfigurePolicyAndGeofences && (
        <Card className="p-4 space-y-3">
          <h2 className="text-sm font-semibold text-foreground">Add Custom Holiday</h2>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              createMut.mutate({ date, name, type, recurrence });
            }}
            className="grid gap-3 text-sm sm:grid-cols-2 xl:grid-cols-5 items-end"
          >
            <div>
              <label htmlFor="holiday-date" className="mb-1 block font-medium">Date</label>
              <Input type="date" min={`${year}-01-01`} max={`${year}-12-31`} id="holiday-date" value={date} onChange={(e) => setDate(e.target.value)} required />
            </div>
            <div>
              <label htmlFor="holiday-name" className="mb-1 block font-medium">Holiday Name</label>
              <Input maxLength={120} pattern=".*\S.*" id="holiday-name" value={name} onChange={(e) => setName(e.target.value)} required placeholder="Holiday name" />
            </div>
            <div>
              <label htmlFor="holiday-type" className="mb-1 block font-medium">Who gets the day off?</label>
              <select
                className="w-full rounded-md border border-input bg-background px-2.5 py-2 text-sm"
                id="holiday-type" value={type}
                onChange={(e) => setType(e.target.value as any)}
              >
                <option value="MANDATORY">Everyone</option>
                <option value="OPTIONAL">People who choose it</option>
              </select>
            </div>
            <div>
              <label htmlFor="holiday-recurrence" className="mb-1 block font-medium">Repeat?</label>
              <select
                className="w-full rounded-md border border-input bg-background px-2.5 py-2 text-sm"
                id="holiday-recurrence" value={recurrence}
                onChange={(e) => setRecurrence(e.target.value as any)}
              >
                <option value="NONE">Just this once</option>
                <option value="ANNUAL_FIXED">Every year</option>
              </select>
            </div>
            <Button type="submit" size="lg" variant="primary" disabled={busy || savedDates.has(date)}>
              <Plus className="mr-1 h-3.5 w-3.5" />
              {savedDates.has(date) ? "Already added" : "Add Holiday"}
            </Button>
          </form>
        </Card>
      )}

      <Card className="p-4 space-y-3">
        <h2 className="text-sm font-semibold text-foreground">Your holiday calendar</h2>
        <div className="space-y-2 text-sm">
          {holidays.map((h) => (
            <div key={h._id} className="flex flex-wrap gap-2 items-center justify-between rounded border border-border px-3 py-2">
              <div>
                <span className="font-mono text-muted-foreground mr-2">{holidayDate(h, year)}{h.recurrence === "ANNUAL_FIXED" && " · Every year"}</span>
                <span className="font-medium text-foreground">{h.name}</span>
                <span className="ml-2 rounded bg-muted px-1.5 py-0.5 text-[10px]">{h.type === "MANDATORY" ? "Everyone" : "Optional"}</span>
              </div>
              <div className="flex items-center gap-2">
                {h.type === "OPTIONAL" && perms.canPunch && (user && h.selectedByUserIds?.includes(user.id) ? <span>✓ Chosen</span> :
                  <Button size="lg" variant="secondary" disabled={busy} onClick={() => selectOptionalMut.mutate(h._id)}>
                    Take this day off
                  </Button>
                )}
                {perms.canConfigurePolicyAndGeofences && (
                  <Button size="lg" variant="ghost" className="text-rose-600" disabled={busy} onClick={() => { if (window.confirm(`Delete ${h.name} from the team calendar${h.recurrence === "ANNUAL_FIXED" ? " for all years" : ""}? You cannot undo this.`)) deleteMut.mutate(h._id); }}>
                    <Trash2 className="size-4" /> Delete
                  </Button>
                )}
              </div>
            </div>
          ))}
          {isLoading ? <p role="status">Loading calendar…</p> : isError ? <Button onClick={() => void refetch()}>Try loading calendar again</Button> : holidays.length === 0 && <p className="text-muted-foreground">No holidays added for {year}.</p>}
        </div>
      </Card>
    </div>
  );
};
