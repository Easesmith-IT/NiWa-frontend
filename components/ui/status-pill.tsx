import { cn } from "../../lib/utils";

export type StatusTone = "info" | "warning" | "success" | "danger" | "neutral" | "violet";

export const STATUS_PILL_CLASSES: Record<StatusTone, string> = {
  info: "bg-info-soft text-blue-700 border-info-border dark:text-blue-300",
  warning: "bg-warning-soft text-amber-800 border-warning-border dark:text-amber-300",
  success: "bg-success-soft text-emerald-800 border-success-border dark:text-emerald-300",
  danger: "bg-danger-soft text-rose-800 border-danger-border dark:text-rose-300",
  violet: "bg-violet-soft text-violet-800 border-violet-border dark:text-violet-300",
  neutral: "bg-muted text-foreground-secondary border-border",
};

const STATUS_DOT_CLASSES: Record<StatusTone, string> = {
  info: "bg-blue-500 dark:bg-blue-400",
  warning: "bg-amber-500 dark:bg-amber-400",
  success: "bg-emerald-500 dark:bg-emerald-400",
  danger: "bg-rose-500 dark:bg-rose-400",
  violet: "bg-violet-500 dark:bg-violet-400",
  neutral: "bg-zinc-400 dark:bg-zinc-500",
};

interface StatusPillProps {
  label: string;
  tone?: StatusTone;
  dot?: boolean;
  pulse?: boolean;
  className?: string;
}

/**
 * Color-coded status pill with optional live/status dot for instant visual scanning.
 */
export function StatusPill({
  label,
  tone = "neutral",
  dot = true,
  pulse = false,
  className,
}: StatusPillProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium tabular-nums",
        STATUS_PILL_CLASSES[tone],
        className,
      )}
    >
      {dot ? (
        <span
          className={cn(
            "h-1.5 w-1.5 shrink-0 rounded-full",
            STATUS_DOT_CLASSES[tone],
            pulse && "animate-pulse",
          )}
        />
      ) : null}
      <span>{label}</span>
    </span>
  );
}
