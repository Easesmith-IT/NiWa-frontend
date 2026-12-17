"use client";

import Link from "next/link";
import { PhoneCall, X } from "lucide-react";
import type { AICallItem } from "../../../lib/api/ai-calling-api";
import { formatHumanDate } from "../laundry-labels";

interface LaundryRecentCallsDrawerProps {
  calls: AICallItem[];
  onClose: () => void;
  onFindOrders: (phoneSuffix: string) => void;
}

export function LaundryRecentCallsDrawer({
  calls,
  onClose,
  onFindOrders,
}: LaundryRecentCallsDrawerProps) {
  return (
    <div className="rounded-2xl border bg-card p-4 space-y-3 shadow-xs">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 font-bold text-sm text-foreground">
          <PhoneCall className="h-4 w-4 text-[#176B4D]" />
          Recent Phone Calls
        </div>
        <div className="flex items-center gap-3">
          <Link href="/ai-calling" className="text-xs font-semibold text-[#176B4D] underline">
            See all calls
          </Link>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 hover:bg-muted"
            aria-label="Close recent calls"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>
      {calls.length === 0 ? (
        <p className="text-xs text-muted-foreground">No recent phone calls found yet.</p>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {calls.slice(0, 6).map((c) => {
            const callerNumber = c.direction === "inbound" ? c.fromNumber : c.toNumber;
            return (
              <div
                key={c._id}
                className="rounded-xl border bg-[#F7F8FA] dark:bg-muted/20 p-3 text-xs space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-foreground">{callerNumber}</span>
                  <span className="rounded-full bg-card border px-2 py-0.5 text-[10px] font-semibold capitalize">
                    {c.direction} · {c.status.replace("_", " ")}
                  </span>
                </div>
                {c.summary && <p className="text-muted-foreground line-clamp-2">{c.summary}</p>}
                <div className="flex items-center justify-between pt-1">
                  <span className="text-[11px] text-muted-foreground">
                    {formatHumanDate(c.startedAt || c.createdAt)}
                  </span>
                  <div className="flex items-center gap-2.5">
                    <a
                      href={`tel:${callerNumber}`}
                      className="font-semibold text-[#176B4D] hover:underline"
                    >
                      Call
                    </a>
                    <button
                      type="button"
                      onClick={() => onFindOrders(callerNumber.slice(-10))}
                      className="font-semibold text-foreground hover:underline"
                    >
                      Find Orders
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
