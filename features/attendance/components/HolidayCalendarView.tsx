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
import { attendanceApi } from "../attendance.api";

export const HolidayCalendarView: React.FC = () => {
  const perms = useAttendancePermissions();
  const qc = useQueryClient();
  const [year, setYear] = useState(new Date().getFullYear());
  const [stateCode, setStateCode] = useState("");
  const [showRecommended, setShowRecommended] = useState(false);

  const [date, setDate] = useState(`${year}-01-26`);
  const [name, setName] = useState("");
  const [type, setType] = useState<"MANDATORY" | "OPTIONAL">("MANDATORY");
  const [recurrence, setRecurrence] = useState<"NONE" | "ANNUAL_FIXED">("NONE");

  const { data: holidaysData } = useHolidaysQuery(year);
  const { data: recData } = useRecommendedHolidaysQuery(year, stateCode || undefined, showRecommended);

  const createMut = useMutation({
    mutationFn: attendanceApi.createHoliday,
    onSuccess: () => {
      setName("");
      qc.invalidateQueries({ queryKey: ["attendance", "holidays"] });
    },
  });

  const deleteMut = useMutation({
    mutationFn: attendanceApi.deleteHoliday,
    onSuccess: () => qc.invalidateQueries({ queryKey: ["attendance", "holidays"] }),
  });

  const selectOptionalMut = useMutation({
    mutationFn: attendanceApi.selectOptionalHoliday,
    onSuccess: () => qc.invalidateQueries({ queryKey: ["attendance", "holidays"] }),
  });

  const holidays = holidaysData?.holidays || [];
  const recommended = recData?.holidays || [];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-base font-semibold text-foreground flex items-center gap-2">
            <CalendarDays className="h-4 w-4 text-primary" />
            Holiday Calendar ({year})
          </h1>
          <p className="text-xs text-muted-foreground">
            Mandatory workspace holidays and employee-selected optional holidays.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Input
            type="number"
            className="w-24 text-xs"
            value={year}
            onChange={(e) => setYear(Number(e.target.value))}
          />
          {perms.canConfigurePolicyAndGeofences && (
            <Button
              size="sm"
              variant="secondary"
              onClick={() => setShowRecommended((v) => !v)}
            >
              <Sparkles className="mr-1.5 h-3.5 w-3.5" />
              Recommended Holidays
            </Button>
          )}
        </div>
      </div>

      {showRecommended && perms.canConfigurePolicyAndGeofences && (
        <Card className="p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-foreground">
              India-Wide &amp; State Recommended Holidays ({year})
            </h2>
            <select
              className="rounded-md border border-input bg-background px-2.5 py-1.5 text-xs"
              value={stateCode}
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
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3 text-xs">
            {recommended.map((h: any) => (
              <div key={`${h.date}-${h.name}`} className="flex items-center justify-between rounded border border-border p-2.5">
                <div>
                  <div className="font-medium text-foreground">{h.name}</div>
                  <div className="text-[11px] text-muted-foreground">
                    {h.date} · {h.recurrence === "ANNUAL_FIXED" ? "Fixed Annual" : "Year-verified"}
                  </div>
                </div>
                <div className="flex gap-1">
                  <Button
                    size="sm"
                    variant="secondary"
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
                    + Mandatory
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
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
                </div>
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
            className="grid gap-3 text-xs sm:grid-cols-5 items-end"
          >
            <div>
              <label className="mb-1 block font-medium">Date</label>
              <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
            </div>
            <div>
              <label className="mb-1 block font-medium">Holiday Name</label>
              <Input value={name} onChange={(e) => setName(e.target.value)} required placeholder="Holiday name" />
            </div>
            <div>
              <label className="mb-1 block font-medium">Type</label>
              <select
                className="w-full rounded-md border border-input bg-background px-2.5 py-2 text-xs"
                value={type}
                onChange={(e) => setType(e.target.value as any)}
              >
                <option value="MANDATORY">Mandatory</option>
                <option value="OPTIONAL">Optional</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block font-medium">Recurrence</label>
              <select
                className="w-full rounded-md border border-input bg-background px-2.5 py-2 text-xs"
                value={recurrence}
                onChange={(e) => setRecurrence(e.target.value as any)}
              >
                <option value="NONE">One-off / Year-specific</option>
                <option value="ANNUAL_FIXED">Annual Fixed</option>
              </select>
            </div>
            <Button type="submit" size="sm" variant="primary" disabled={createMut.isPending}>
              <Plus className="mr-1 h-3.5 w-3.5" />
              Add Holiday
            </Button>
          </form>
        </Card>
      )}

      <Card className="p-4 space-y-3">
        <h2 className="text-sm font-semibold text-foreground">Configured Holidays</h2>
        <div className="space-y-2 text-xs">
          {holidays.map((h: any) => (
            <div key={h._id} className="flex items-center justify-between rounded border border-border px-3 py-2">
              <div>
                <span className="font-mono text-muted-foreground mr-2">{h.date}</span>
                <span className="font-medium text-foreground">{h.name}</span>
                <span className="ml-2 rounded bg-muted px-1.5 py-0.5 text-[10px]">{h.type}</span>
              </div>
              <div className="flex items-center gap-2">
                {h.type === "OPTIONAL" && (
                  <Button size="sm" variant="secondary" onClick={() => selectOptionalMut.mutate(h._id)}>
                    Select Optional
                  </Button>
                )}
                {perms.canConfigurePolicyAndGeofences && (
                  <Button size="sm" variant="ghost" className="text-rose-600" onClick={() => deleteMut.mutate(h._id)}>
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                )}
              </div>
            </div>
          ))}
          {holidays.length === 0 && <p className="text-muted-foreground">No holidays configured for {year}.</p>}
        </div>
      </Card>
    </div>
  );
};
