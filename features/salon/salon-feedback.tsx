"use client";

import { useEffect } from "react";
import { AlertTriangle, CheckCircle2, X, XCircle } from "lucide-react";
import type { SalonAppointmentStatus } from "./salon-api";

export interface SalonFeedback {
  text: string;
  tone?: "success" | "error" | "warning";
}

export const SALON_STATUS_META: Record<
  SalonAppointmentStatus,
  { label: string; badge: string; border: string; dot: string }
> = {
  WAITING: {
    label: "Waiting",
    badge: "bg-warning-soft text-warning border-warning-border",
    border: "border-l-4 border-l-amber-500",
    dot: "bg-amber-500",
  },
  CONFIRMED: {
    label: "Booked",
    badge: "bg-info-soft text-info border-info-border",
    border: "border-l-4 border-l-blue-500",
    dot: "bg-blue-500",
  },
  CHECKED_IN: {
    label: "In Chair",
    badge: "bg-violet-soft text-violet border-violet-border",
    border: "border-l-4 border-l-violet-500",
    dot: "bg-violet-500",
  },
  IN_SERVICE: {
    label: "Working",
    badge: "bg-success-soft text-success border-success-border",
    border: "border-l-4 border-l-emerald-500",
    dot: "bg-emerald-500",
  },
  COMPLETED: {
    label: "Done",
    badge: "bg-primary-soft text-primary border-primary-border",
    border: "border-l-4 border-l-primary",
    dot: "bg-primary",
  },
  CANCELLED: {
    label: "Cancelled",
    badge: "bg-danger-soft text-danger border-danger-border",
    border: "border-l-4 border-l-rose-500",
    dot: "bg-rose-500",
  },
  NO_SHOW: {
    label: "Did Not Come",
    badge: "bg-warning-soft text-warning border-warning-border",
    border: "border-l-4 border-l-orange-500",
    dot: "bg-orange-500",
  },
};

export function SalonToast({
  feedback,
  onClose,
}: {
  feedback: SalonFeedback | null;
  onClose: () => void;
}) {
  useEffect(() => {
    if (!feedback) return;
    const t = window.setTimeout(onClose, feedback.tone === "error" ? 6000 : 4000);
    return () => window.clearTimeout(t);
  }, [feedback, onClose]);

  if (!feedback) return null;
  const tone = feedback.tone ?? "success";
  const Icon = tone === "error" ? XCircle : tone === "warning" ? AlertTriangle : CheckCircle2;
  const cls =
    tone === "error"
      ? "border-rose-400 bg-rose-600 text-white"
      : tone === "warning"
        ? "border-amber-400 bg-amber-500 text-slate-950"
        : "border-emerald-500 bg-[#176B4D] text-white";

  return (
    <div
      role="status"
      aria-live="polite"
      className={`fixed bottom-5 right-5 z-[60] flex max-w-sm items-center gap-3 rounded-2xl border-2 px-4 py-3.5 text-sm font-semibold shadow-modal ${cls}`}
    >
      <Icon className="h-5 w-5 shrink-0" />
      <span className="flex-1 leading-snug">{feedback.text}</span>
      <button
        type="button"
        onClick={onClose}
        aria-label="Close message"
        className="rounded-lg p-1 hover:bg-black/15"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}
