import type { AttendanceHoliday, AttendanceStatus } from "./attendance.types";

export function holidayDate(holiday: Pick<AttendanceHoliday, "date" | "recurrence">, year: number) {
  return holiday.recurrence === "ANNUAL_FIXED" ? `${year}${holiday.date.slice(4)}` : holiday.date;
}

export function formatMinutesToHours(minutes: number | undefined | null): string {
  const safe = Math.max(0, Math.round(minutes || 0));
  const h = Math.floor(safe / 60);
  const m = safe % 60;
  return `${h}h ${m.toString().padStart(2, "0")}m`;
}

export function getStatusBadgeClass(status: AttendanceStatus | string): string {
  switch (status) {
    case "PRESENT":
    case "WORKED_ON_HOLIDAY":
    case "WORKED_ON_WEEKLY_OFF":
      return "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300";
    case "LATE":
    case "HALF_DAY":
    case "MIXED_SPLIT":
      return "bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300";
    case "ABSENT":
    case "MISSING_CHECK_OUT":
      return "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300";
    case "ON_LEAVE":
    case "HOLIDAY":
      return "bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/40 dark:text-blue-300";
    case "ON_BREAK":
      return "bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-950/40 dark:text-purple-300";
    default:
      return "bg-zinc-100 text-zinc-700 border-zinc-200 dark:bg-zinc-800 dark:text-zinc-300";
  }
}

export const DAY_OF_WEEK_LABELS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;
