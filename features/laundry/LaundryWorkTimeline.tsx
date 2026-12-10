"use client";

import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { CheckCircle2, Clock, PackageCheck, Play, RotateCcw, Sparkles, Truck } from "lucide-react";
import { getLaundryOrderHistory, type LaundryOrder } from "./laundry-api";
import { formatHumanDate } from "./laundry-labels";

interface HistoryRow {
  _id: string;
  commandId: string;
  stage?: string | null;
  action: "START" | "COMPLETE" | "MARK_PROCESSING_COMPLETE" | "TRANSFER" | "CORRECTION" | "REWORK";
  recordedAt: string;
  occurredAt?: string | null;
  reason?: string | null;
}

interface TimelineEntry {
  id: string;
  title: string;
  subtitle?: string;
  timestamp: string;
  kind: "milestone" | "stage" | "rework" | "done";
}

const STAGE_NAMES: Record<string, string> = {
  WASHING: "Washing",
  DRYING: "Drying",
  IRONING: "Ironing",
  DRY_CLEANING: "Dry Cleaning",
  REWORK: "Re-wash",
};

function describeGroupAction(action: HistoryRow["action"], stage: string | null | undefined, count: number): {
  title: string;
  kind: TimelineEntry["kind"];
} {
  const stageName = stage ? STAGE_NAMES[stage] || stage : "";
  const clothesLabel = `${count} ${count === 1 ? "cloth" : "clothes"}`;

  switch (action) {
    case "START":
      return { title: `Started ${stageName} (${clothesLabel})`, kind: "stage" };
    case "COMPLETE":
      return { title: `Finished ${stageName} (${clothesLabel})`, kind: "stage" };
    case "MARK_PROCESSING_COMPLETE":
      return { title: `Marked Ready for Packing (${clothesLabel})`, kind: "done" };
    case "REWORK":
      return { title: `Sent for Re-wash (${clothesLabel})`, kind: "rework" };
    case "TRANSFER":
      return { title: `Moved to ${stageName || "next stage"} (${clothesLabel})`, kind: "stage" };
    default:
      return { title: `Updated ${stageName || "order"} (${clothesLabel})`, kind: "stage" };
  }
}

export function LaundryWorkTimeline({
  order,
  workspaceId,
}: {
  order: LaundryOrder;
  workspaceId: string | null;
}) {
  const { data: historyData, isLoading } = useQuery({
    queryKey: ["laundry", workspaceId, "history", order._id],
    queryFn: () => getLaundryOrderHistory(order._id),
    enabled: Boolean(workspaceId && order._id),
  });

  const entries = useMemo<TimelineEntry[]>(() => {
    const list: TimelineEntry[] = [];

    if (order.createdAt) {
      list.push({
        id: `created-${order._id}`,
        title: "Order Created",
        subtitle: order.arrivalMethod === "HOME_PICKUP" ? "Home Pickup" : "Counter Drop-off",
        timestamp: order.createdAt,
        kind: "milestone",
      });
    }

    const raw = (historyData?.items || []) as HistoryRow[];
    const grouped = new Map<string, { rows: HistoryRow[]; timestamp: string }>();
    for (const row of raw) {
      const key = `${row.commandId}:${row.action}:${row.stage || ""}`;
      const ts = row.occurredAt || row.recordedAt;
      const existing = grouped.get(key);
      if (existing) {
        existing.rows.push(row);
      } else {
        grouped.set(key, { rows: [row], timestamp: ts });
      }
    }

    for (const [key, group] of grouped.entries()) {
      const first = group.rows[0];
      const { title, kind } = describeGroupAction(first.action, first.stage, group.rows.length);
      list.push({
        id: `op-${key}`,
        title,
        subtitle: first.reason || undefined,
        timestamp: group.timestamp,
        kind,
      });
    }

    if (order.lifecycle === "COMPLETED" && order.updatedAt) {
      list.push({
        id: `completed-${order._id}`,
        title: "Order Completed & Handed Over",
        timestamp: order.updatedAt,
        kind: "done",
      });
    }

    return list.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
  }, [order, historyData?.items]);

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground flex items-center gap-1.5">
          <Clock className="h-3.5 w-3.5" />
          Work History &amp; Timestamps
        </span>
        {isLoading && <span className="text-[11px] text-muted-foreground">Loading...</span>}
      </div>

      {entries.length === 0 ? (
        <p className="text-xs text-muted-foreground italic">No activity recorded yet.</p>
      ) : (
        <div className="relative pl-4 space-y-2.5 before:absolute before:left-1.5 before:top-1.5 before:bottom-1.5 before:w-px before:bg-border">
          {entries.map((item) => {
            const Icon =
              item.kind === "done"
                ? CheckCircle2
                : item.kind === "rework"
                ? RotateCcw
                : item.kind === "stage"
                ? Play
                : item.title.includes("Pickup")
                ? Truck
                : item.title.includes("Ready")
                ? PackageCheck
                : Sparkles;
            const dotColor =
              item.kind === "done"
                ? "text-emerald-600"
                : item.kind === "rework"
                ? "text-rose-600"
                : item.kind === "stage"
                ? "text-amber-600"
                : "text-primary";

            return (
              <div key={item.id} className="relative flex items-start justify-between gap-3 text-xs">
                <span className={`-left-4 top-0.5 absolute bg-background p-0.5 rounded-full ${dotColor}`}>
                  <Icon className="h-3 w-3" />
                </span>
                <div>
                  <div className="font-medium text-foreground">{item.title}</div>
                  {item.subtitle && (
                    <div className="text-[11px] text-muted-foreground">{item.subtitle}</div>
                  )}
                </div>
                <span className="text-[11px] text-muted-foreground whitespace-nowrap shrink-0">
                  {formatHumanDate(item.timestamp)}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
