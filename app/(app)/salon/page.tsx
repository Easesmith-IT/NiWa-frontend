"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Armchair,
  ArrowDown,
  ArrowUp,
  Banknote,
  CalendarDays,
  Check,
  CheckCircle2,
  Clock,
  CreditCard,
  Play,
  Plus,
  Receipt,
  RotateCcw,
  Scissors,
  Share2,
  Smartphone,
  UserCheck,
  UserPlus,
  Wallet,
  X,
  XCircle,
  Download,
} from "lucide-react";
import { ConfirmDialog } from "../../../components/shared/ConfirmDialog";
import { CustomerAvatar } from "../../../components/ui/customer-avatar";
import { apiClient } from "../../../lib/api/api-client";
import {
  salonApi,
  type SalonAppointment,
  type SalonPaymentMethod,
  type SalonTipMethod,
} from "../../../features/salon/salon-api";
import {
  SALON_STATUS_META,
  SalonToast,
  type SalonFeedback,
} from "../../../features/salon/salon-feedback";
import { useWorkspace } from "../../../lib/workspace/workspace-context";

function todayIso(): string {
  return new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
}

function fmtTime(iso: string | null): string {
  if (!iso) return "Walk-in";
  return new Date(iso).toLocaleTimeString("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
    timeZone: "Asia/Kolkata",
  });
}

type PendingConfirm = {
  title: string;
  description: string;
  confirmLabel: string;
  variant?: "normal" | "destructive";
  action: () => void;
};

export default function SalonAppointmentsPage() {
  const { activeWorkspaceId } = useWorkspace();
  const qc = useQueryClient();
  const [date, setDate] = useState(todayIso);
  const [showNew, setShowNew] = useState(false);
  const [mode, setMode] = useState<"later" | "walkin">("walkin");
  const [showMoreNote, setShowMoreNote] = useState(false);
  const [checkoutVisit, setCheckoutVisit] = useState<SalonAppointment | null>(null);
  const [rescheduleVisit, setRescheduleVisit] = useState<SalonAppointment | null>(null);
  const [reschedDate, setReschedDate] = useState(todayIso);
  const [reschedSlot, setReschedSlot] = useState("");
  const [showTipBox, setShowTipBox] = useState(false);
  const [splitPay, setSplitPay] = useState(false);
  const [secondMethod, setSecondMethod] = useState<SalonPaymentMethod>("CASH");
  const [secondAmount, setSecondAmount] = useState("");
  const [paidSuccess, setPaidSuccess] = useState<{
    name: string;
    phone: string;
    servicesText: string;
    paid: number;
    tip: number;
    invoiceId: string | null;
    apptNumber: string;
  } | null>(null);
  const [feedback, setFeedback] = useState<SalonFeedback | null>(null);
  const [confirmState, setConfirmState] = useState<PendingConfirm | null>(null);

  // New visit form
  const [phone, setPhone] = useState("");
  const [name, setName] = useState("");
  const [attendeeName, setAttendeeName] = useState("");
  const [selectedServices, setSelectedServices] = useState<Array<{ serviceId: string; variantKey?: string }>>([]);
  const [stylistId, setStylistId] = useState("");
  const [slotStart, setSlotStart] = useState("");
  const [notes, setNotes] = useState("");
  const [createKey, setCreateKey] = useState(() => crypto.randomUUID());

  // Checkout form
  const [payMethod, setPayMethod] = useState<SalonPaymentMethod>("UPI");
  const [payAmount, setPayAmount] = useState("");
  const [tipAmount, setTipAmount] = useState("");
  const [tipMethod, setTipMethod] = useState<SalonTipMethod>("CASH");

  useEffect(() => {
    if (typeof window !== "undefined" && new URLSearchParams(window.location.search).get("action") === "create") {
      setShowNew(true);
      setMode("walkin");
    }
  }, []);

  const settingsQ = useQuery({
    queryKey: ["salon-settings", activeWorkspaceId],
    enabled: Boolean(activeWorkspaceId),
    queryFn: salonApi.getSettings,
  });
  const servicesQ = useQuery({
    queryKey: ["salon-services", activeWorkspaceId],
    enabled: Boolean(activeWorkspaceId),
    queryFn: salonApi.listServices,
  });
  const staffQ = useQuery({
    queryKey: ["salon-staff", activeWorkspaceId],
    enabled: Boolean(activeWorkspaceId),
    queryFn: salonApi.listStaff,
  });
  const apptsQ = useQuery({
    queryKey: ["salon-appts", activeWorkspaceId, date],
    enabled: Boolean(activeWorkspaceId),
    queryFn: () => salonApi.listAppointments({ date, limit: 100 }),
  });

  const serviceParam = selectedServices.map((s) => (s.variantKey ? `${s.serviceId}:${s.variantKey}` : s.serviceId)).join(",");
  const slotsQ = useQuery({
    queryKey: ["salon-slots", activeWorkspaceId, date, serviceParam, stylistId],
    enabled: showNew && mode === "later" && selectedServices.length > 0,
    queryFn: () => salonApi.getAvailability(date, serviceParam, stylistId || undefined),
  });

  const previewQ = useQuery({
    queryKey: ["salon-checkout-preview", activeWorkspaceId, checkoutVisit?._id, checkoutVisit?.revision],
    enabled: Boolean(checkoutVisit),
    queryFn: () => salonApi.checkout(checkoutVisit!._id, { preview: true }),
  });

  const reschedSvcParam = rescheduleVisit
    ? rescheduleVisit.services
        .filter((s) => s.lineStatus !== "REMOVED")
        .map((s) => (s.variantKey ? `${s.serviceId}:${s.variantKey}` : s.serviceId))
        .join(",")
    : "";
  const reschedSlotsQ = useQuery({
    queryKey: ["salon-resched-slots", activeWorkspaceId, reschedDate, reschedSvcParam, rescheduleVisit?.assignedProfileId],
    enabled: Boolean(rescheduleVisit && reschedSvcParam),
    queryFn: () => salonApi.getAvailability(reschedDate, reschedSvcParam, rescheduleVisit?.assignedProfileId || undefined),
  });
  const reschedFutureSlots = useMemo(
    () => (reschedSlotsQ.data ?? []).filter((slot) => new Date(slot.startAt).getTime() >= Date.now()),
    [reschedSlotsQ.data],
  );

  const shopName = settingsQ.data?.settings?.publicBooking?.shopName || "our salon";

  async function downloadBillPdf(invoiceId: string, label: string) {
    try {
      const { data } = await apiClient.get(`/invoices/${invoiceId}/pdf`, { responseType: "blob" });
      const url = window.URL.createObjectURL(new Blob([data], { type: "application/pdf" }));
      const a = document.createElement("a");
      a.href = url;
      a.download = `${label.replace(/[^a-zA-Z0-9_-]/g, "_")}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
      setFeedback({ text: "Bill PDF downloaded!", tone: "success" });
    } catch {
      setFeedback({ text: "Could not download PDF. Try opening See Bill.", tone: "error" });
    }
  }

  function buildWhatsAppBillUrl(phoneStr: string, custName: string, servicesText: string, amount: number, tip = 0, ref = "") {
    const digits = phoneStr.replace(/\D/g, "");
    const lines = [
      `Hello ${custName}, thank you for visiting ${shopName}!`,
      ref ? `Visit: #${ref}` : "",
      servicesText ? `Service: ${servicesText}` : "",
      `Amount Paid: ₹${amount}${tip > 0 ? ` (+ ₹${tip} tip)` : ""}`,
      "See you again soon!",
    ].filter(Boolean);
    return `https://wa.me/${digits}?text=${encodeURIComponent(lines.join("\n"))}`;
  }

  const refreshAll = () => {
    qc.invalidateQueries({ queryKey: ["salon-appts", activeWorkspaceId] });
    qc.invalidateQueries({ queryKey: ["salon-slots", activeWorkspaceId] });
  };

  const openNewModal = (nextMode: "walkin" | "later") => {
    setMode(nextMode);
    setShowNew(true);
    setShowMoreNote(false);
    setSlotStart("");
  };

  const createMut = useMutation({
    mutationFn: () =>
      salonApi.createAppointment(
        {
          phone: phone.trim(),
          name: name.trim(),
          attendeeName: attendeeName.trim() || undefined,
          services: selectedServices,
          assignedProfileId: mode === "later" && stylistId ? stylistId : undefined,
          startAt: mode === "later" ? slotStart : undefined,
          source: mode === "walkin" ? "WALK_IN" : "STAFF",
          asWaitingWalkIn: mode === "walkin",
          notes: notes.trim() || undefined,
        },
        createKey,
      ),
    onSuccess: (created) => {
      setShowNew(false);
      setPhone("");
      setName("");
      setAttendeeName("");
      setSelectedServices([]);
      setSlotStart("");
      setNotes("");
      setShowMoreNote(false);
      setCreateKey(crypto.randomUUID());
      setFeedback({
        text:
          mode === "walkin"
            ? `${created.customerName} added to Waiting Line!`
            : `Booked ${created.customerName} for ${fmtTime(created.startAt)}!`,
        tone: "success",
      });
      refreshAll();
    },
    onError: (e: any) =>
      setFeedback({
        text: e?.response?.data?.message || "Could not save. Please check details and try again.",
        tone: "error",
      }),
  });

  const statusMut = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: Record<string, unknown>; okMsg: string }) =>
      salonApi.transitionStatus(id, payload),
    onSuccess: (_data, vars) => {
      setFeedback({ text: vars.okMsg, tone: "success" });
      refreshAll();
    },
    onError: (e: any) =>
      setFeedback({
        text: e?.response?.data?.message || "Could not update. Please try again.",
        tone: "error",
      }),
  });

  const reorderMut = useMutation({
    mutationFn: salonApi.reorderQueue,
    onSuccess: () => {
      setFeedback({ text: "Waiting line updated!", tone: "success" });
      refreshAll();
    },
    onError: (e: any) =>
      setFeedback({ text: e?.response?.data?.message || "Could not move customer.", tone: "error" }),
  });

  const checkoutMut = useMutation({
    mutationFn: async () => {
      const visit = checkoutVisit!;
      const due = previewQ.data?.grandTotal ?? 0;
      const tip = Number(tipAmount || 0);
      const amt2 = splitPay ? Number(secondAmount || 0) : 0;
      const amt1 = payAmount !== "" ? Number(payAmount) : Math.max(0, due - amt2);
      const payments = [
        ...(amt1 > 0 ? [{ amount: amt1, paymentMethod: payMethod }] : []),
        ...(splitPay && amt2 > 0 ? [{ amount: amt2, paymentMethod: secondMethod }] : []),
      ];
      return salonApi.checkout(visit._id, {
        expectedRevision: visit.revision,
        payments,
        tipAmount: tip > 0 ? tip : undefined,
        tipMethod: tip > 0 ? tipMethod : undefined,
      });
    },
    onSuccess: (res) => {
      const visit = checkoutVisit!;
      const due = previewQ.data?.grandTotal ?? 0;
      const amt2 = splitPay ? Number(secondAmount || 0) : 0;
      const amt1 = payAmount !== "" ? Number(payAmount) : Math.max(0, due - amt2);
      const tip = Number(tipAmount || 0);
      setCheckoutVisit(null);
      setPayAmount("");
      setSecondAmount("");
      setSplitPay(false);
      setTipAmount("");
      setShowTipBox(false);
      setPaidSuccess({
        name: visit.attendeeName || visit.customerName,
        phone: visit.customerPhone,
        servicesText: visit.services.filter((s) => s.lineStatus !== "REMOVED").map((s) => s.name).join(", "),
        paid: amt1 + amt2,
        tip,
        invoiceId: res?.invoice?._id || res?.appointment?.invoiceId || null,
        apptNumber: visit.appointmentNumber,
      });
      refreshAll();
    },
    onError: (e: any) =>
      setFeedback({
        text: e?.response?.data?.message || "Payment did not save. Please check the amount.",
        tone: "error",
      }),
  });

  const items = apptsQ.data?.items ?? [];
  const waiting = useMemo(() => items.filter((a) => a.status === "WAITING"), [items]);
  const scheduled = useMemo(() => items.filter((a) => a.status !== "WAITING"), [items]);
  const chairsUsed = useMemo(
    () => items.filter((a) => a.status === "CHECKED_IN" || a.status === "IN_SERVICE").length,
    [items],
  );
  const bookedCount = useMemo(() => items.filter((a) => a.status === "CONFIRMED").length, [items]);
  const doneCount = useMemo(() => items.filter((a) => a.status === "COMPLETED").length, [items]);
  const chairTotal = settingsQ.data?.settings?.chairCount ?? 0;
  const activeServices = (servicesQ.data ?? []).filter((s) => s.isActive);
  const activeStaff = (staffQ.data ?? []).filter((s) => s.status === "ACTIVE");
  const futureSlots = useMemo(
    () => (slotsQ.data ?? []).filter((slot) => new Date(slot.startAt).getTime() >= Date.now()),
    [slotsQ.data],
  );

  function moveQueue(idx: number, dir: -1 | 1) {
    const next = [...waiting];
    const swap = idx + dir;
    if (swap < 0 || swap >= next.length) return;
    [next[idx], next[swap]] = [next[swap], next[idx]];
    reorderMut.mutate(next.map((a) => a._id));
  }

  function handleCreateSubmit(e: FormEvent) {
    e.preventDefault();
    if (selectedServices.length === 0) {
      setFeedback({ text: "Please tap at least 1 service first.", tone: "warning" });
      return;
    }
    if (mode === "later" && !slotStart) {
      setFeedback({ text: "Please tap a free time slot.", tone: "warning" });
      return;
    }
    createMut.mutate();
  }

  return (
    <div className="mx-auto max-w-6xl space-y-5 p-4 md:p-6">
      {/* Friendly Colorful Header */}
      <div className="flex flex-col gap-4 rounded-2xl border border-violet-border bg-gradient-to-r from-violet-soft via-surface to-surface p-5 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Appointments &amp; Queue</h1>
          <p className="mt-1 text-sm text-foreground-secondary">
            Manage walk-ins, bookings, chairs, and customer payments in one place.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input
            aria-label="Pick date"
            type="date"
            value={date}
            onChange={(e) => { setDate(e.target.value); setSlotStart(""); }}
            className="min-h-12 rounded-xl border border-input bg-surface px-3 text-sm font-medium text-foreground"
          />
          <button
            type="button"
            onClick={() => openNewModal("walkin")}
            className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-amber-500 px-4 text-sm font-bold text-slate-950 shadow-subtle transition hover:bg-amber-400"
          >
            <UserPlus className="h-4 w-4" /> Add Walk-in
          </button>
          <button
            type="button"
            onClick={() => openNewModal("later")}
            className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-primary px-4 text-sm font-bold text-primary-foreground shadow-subtle transition hover:bg-primary-hover"
          >
            <Plus className="h-4 w-4" /> Book a Time
          </button>
        </div>
      </div>

      {/* Setup Guide Banner */}
      {settingsQ.data && !settingsQ.data.readiness.readyForCounter && (
        <div className="flex flex-col gap-3 rounded-2xl border-2 border-warning-border bg-warning-soft p-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-bold text-warning">Finish quick shop setup first:</p>
            <ul className="mt-1 list-inside list-disc text-sm text-foreground">
              {settingsQ.data.readiness.missingForCounter.map((m) => <li key={m}>{m}</li>)}
            </ul>
          </div>
          <Link
            href="/salon/settings"
            className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-xl bg-amber-500 px-4 text-sm font-bold text-slate-950 hover:bg-amber-400"
          >
            Open Setup
          </Link>
        </div>
      )}

      {/* 4 Big Colorful Live Counters */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-2xl border border-violet-border bg-violet-soft p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-violet">Chairs Used</span>
            <Armchair className="h-5 w-5 text-violet" />
          </div>
          <p className="mt-2 text-2xl font-bold text-foreground tabular-nums">
            {chairTotal > 0 ? `${chairsUsed} / ${chairTotal}` : chairsUsed}
          </p>
        </div>
        <div className="rounded-2xl border border-warning-border bg-warning-soft p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-warning">Waiting Now</span>
            <Clock className="h-5 w-5 text-warning" />
          </div>
          <p className="mt-2 text-2xl font-bold text-foreground tabular-nums">
            {waiting.length}
            {waiting.length > 0 && (
              <span className="ml-1.5 text-xs font-normal text-foreground-secondary">
                (~{apptsQ.data?.estimatedWaitMinutes ?? 0}m wait)
              </span>
            )}
          </p>
        </div>
        <div className="rounded-2xl border border-info-border bg-info-soft p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-info">Booked Today</span>
            <CalendarDays className="h-5 w-5 text-info" />
          </div>
          <p className="mt-2 text-2xl font-bold text-foreground tabular-nums">{bookedCount}</p>
        </div>
        <div className="rounded-2xl border border-success-border bg-success-soft p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-success">Done Today</span>
            <CheckCircle2 className="h-5 w-5 text-success" />
          </div>
          <p className="mt-2 text-2xl font-bold text-foreground tabular-nums">{doneCount}</p>
        </div>
      </div>

      {/* Waiting Line */}
      <section className="space-y-3 rounded-2xl border border-warning-border bg-surface p-4 md:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-lg font-bold text-foreground">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-warning-soft text-warning">
              <Scissors className="h-4 w-4" />
            </span>
            Waiting Line ({waiting.length})
          </h2>
          <span className="text-xs font-medium text-muted-foreground">Walk-ins waiting for a free chair</span>
        </div>

        {waiting.length === 0 ? (
          <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-border bg-surface-secondary py-7 text-center">
            <p className="text-sm font-medium text-foreground">Nobody waiting right now</p>
            <button
              type="button"
              onClick={() => openNewModal("walkin")}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-amber-500 px-4 text-xs font-bold text-slate-950"
            >
              <UserPlus className="h-4 w-4" /> Add Walk-in Customer
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            {waiting.map((w, idx) => (
              <div
                key={w._id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border border-l-4 border-l-amber-500 bg-surface-secondary p-4"
              >
                <div className="flex items-center gap-3">
                  <span className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-amber-500 text-sm font-bold text-slate-950">
                    #{idx + 1}
                  </span>
                  <div>
                    <p className="text-base font-bold text-foreground">
                      {w.attendeeName || w.customerName}
                      <span className="ml-2 text-xs font-normal text-muted-foreground">{w.customerPhone}</span>
                    </p>
                    <p className="text-xs text-foreground-secondary">
                      {w.services.filter((s) => s.lineStatus !== "REMOVED").map((s) => s.name).join(", ")}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => moveQueue(idx, -1)}
                    disabled={idx === 0}
                    className="inline-flex min-h-11 items-center rounded-xl border border-border bg-surface px-2.5 text-foreground disabled:opacity-30"
                    aria-label="Move up"
                  >
                    <ArrowUp className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => moveQueue(idx, 1)}
                    disabled={idx === waiting.length - 1}
                    className="inline-flex min-h-11 items-center rounded-xl border border-border bg-surface px-2.5 text-foreground disabled:opacity-30"
                    aria-label="Move down"
                  >
                    <ArrowDown className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const firstStylist = activeStaff[0]?._id;
                      if (!firstStylist) {
                        setFeedback({ text: "Please add a working stylist first.", tone: "warning" });
                        return;
                      }
                      statusMut.mutate({
                        id: w._id,
                        payload: { action: "check-in", expectedRevision: w.revision, assignedProfileId: firstStylist },
                        okMsg: `${w.customerName} is now in a chair!`,
                      });
                    }}
                    className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-primary px-4 text-sm font-bold text-primary-foreground hover:bg-primary-hover"
                  >
                    <Armchair className="h-4 w-4" /> Seat Now
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setConfirmState({
                        title: `Did ${w.customerName} leave?`,
                        description: "This will remove them from the waiting line.",
                        confirmLabel: "Yes, Customer Left",
                        variant: "destructive",
                        action: () =>
                          statusMut.mutate({
                            id: w._id,
                            payload: { action: "cancel", expectedRevision: w.revision, reason: "Left queue" },
                            okMsg: `Removed ${w.customerName} from waiting line.`,
                          }),
                      })
                    }
                    className="inline-flex min-h-11 items-center gap-1 rounded-xl border border-danger-border bg-danger-soft px-3 text-xs font-bold text-danger"
                  >
                    <XCircle className="h-4 w-4" /> Left
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Booked & Active Visits */}
      <section className="space-y-3 rounded-2xl border border-border bg-surface p-4 md:p-5">
        <h2 className="flex items-center gap-2 text-lg font-bold text-foreground">
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-info-soft text-info">
            <CalendarDays className="h-4 w-4" />
          </span>
          Visits ({scheduled.length})
        </h2>

        {scheduled.length === 0 ? (
          <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-border bg-surface-secondary py-8 text-center">
            <p className="text-sm font-medium text-foreground">No booked visits for this day yet</p>
            <button
              type="button"
              onClick={() => openNewModal("later")}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-primary px-4 text-xs font-bold text-primary-foreground"
            >
              <Plus className="h-4 w-4" /> Book First Time
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            {scheduled.map((a) => {
              const meta = SALON_STATUS_META[a.status];
              const activeLines = a.services.filter((s) => s.lineStatus !== "REMOVED");
              const billTotal = activeLines.reduce((sum, l) => sum + (l.unitPrice || 0), 0);
              return (
                <div
                  key={a._id}
                  className={`flex flex-wrap items-center justify-between gap-4 rounded-xl border border-border bg-surface-secondary p-4 ${meta.border}`}
                >
                  <div className="flex items-start gap-3">
                    <CustomerAvatar name={a.attendeeName || a.customerName} />
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-lg bg-surface px-2 py-0.5 text-sm font-bold text-foreground tabular-nums">
                          {fmtTime(a.startAt)}
                        </span>
                        <span className="text-base font-bold text-foreground">{a.attendeeName || a.customerName}</span>
                        <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-bold ${meta.badge}`}>
                          <span className={`h-2 w-2 rounded-full ${meta.dot}`} />
                          {meta.label}
                        </span>
                        {a.invoiceId && (
                          <div className="flex flex-wrap items-center gap-1.5">
                            <Link
                              href={`/sales/invoices?invoiceId=${a.invoiceId}`}
                              className="inline-flex items-center gap-1 rounded-full border border-success-border bg-success-soft px-2.5 py-0.5 text-xs font-bold text-success underline"
                            >
                              <Receipt className="h-3.5 w-3.5" /> View Bill
                            </Link>
                            <button
                              type="button"
                              onClick={() => void downloadBillPdf(a.invoiceId!, a.appointmentNumber)}
                              className="inline-flex items-center gap-1 rounded-full border border-border bg-surface px-2.5 py-0.5 text-xs font-bold text-foreground hover:bg-surface-hover"
                            >
                              <Download className="h-3 w-3" /> PDF
                            </button>
                            <a
                              href={buildWhatsAppBillUrl(
                                a.customerPhone,
                                a.attendeeName || a.customerName,
                                activeLines.map((s) => s.name).join(", "),
                                billTotal,
                                a.tipReversedAt ? 0 : a.tipAmount || 0,
                                a.appointmentNumber,
                              )}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 rounded-full bg-[#25D366] px-2.5 py-0.5 text-xs font-bold text-slate-950"
                            >
                              <Share2 className="h-3 w-3" /> WhatsApp
                            </a>
                          </div>
                        )}
                      </div>
                      <p className="text-sm text-foreground-secondary">
                        <strong>{a.assignedMemberName || "Any stylist"}</strong> ·{" "}
                        {activeLines.map((s) => (s.variantName ? `${s.name} (${s.variantName})` : s.name)).join(", ")}
                        {billTotal > 0 && <span className="ml-2 font-semibold text-foreground">· ₹{billTotal}</span>}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {(a.status === "CONFIRMED" || a.status === "CHECKED_IN") && activeStaff.length > 1 && (
                      <select
                        aria-label="Change stylist"
                        value={a.assignedProfileId || ""}
                        onChange={(e) => {
                          if (e.target.value && e.target.value !== a.assignedProfileId) {
                            const nextName = activeStaff.find((s) => s._id === e.target.value)?.displayName || "stylist";
                            statusMut.mutate({
                              id: a._id,
                              payload: { action: "assign-staff", expectedRevision: a.revision, assignedProfileId: e.target.value },
                              okMsg: `Changed stylist to ${nextName}!`,
                            });
                          }
                        }}
                        className="min-h-11 rounded-xl border border-input bg-surface px-3 text-xs font-semibold text-foreground"
                      >
                        {activeStaff.map((s) => (
                          <option key={s._id} value={s._id}>Stylist: {s.displayName}</option>
                        ))}
                      </select>
                    )}

                    {(a.status === "CONFIRMED" || a.status === "CHECKED_IN") && (
                      <button
                        type="button"
                        onClick={() => {
                          setRescheduleVisit(a);
                          setReschedDate(date);
                          setReschedSlot("");
                        }}
                        className="inline-flex min-h-11 items-center gap-1 rounded-xl border border-info-border bg-info-soft px-3 text-xs font-bold text-info"
                      >
                        <CalendarDays className="h-3.5 w-3.5" /> Move Time
                      </button>
                    )}

                    {a.status === "CONFIRMED" && (
                      <>
                        <button
                          type="button"
                          onClick={() =>
                            statusMut.mutate({
                              id: a._id,
                              payload: { action: "check-in", expectedRevision: a.revision },
                              okMsg: `${a.customerName} is now in a chair!`,
                            })
                          }
                          className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-info px-4 text-sm font-bold text-white"
                        >
                          <UserCheck className="h-4 w-4" /> Customer Came
                        </button>
                        {(!a.startAt || new Date(a.startAt).getTime() <= Date.now()) && (
                          <button
                            type="button"
                            onClick={() =>
                              setConfirmState({
                                title: `Mark ${a.customerName} as did not come?`,
                                description: "Their time slot will become free again.",
                                confirmLabel: "Yes, Did Not Come",
                                variant: "destructive",
                                action: () =>
                                  statusMut.mutate({
                                    id: a._id,
                                    payload: { action: "no-show", expectedRevision: a.revision },
                                    okMsg: `Marked ${a.customerName} as did not come.`,
                                  }),
                              })
                            }
                            className="min-h-11 rounded-xl border border-warning-border bg-warning-soft px-3 text-xs font-bold text-warning"
                          >
                            Didn&apos;t Come
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            setConfirmState({
                              title: `Cancel booking for ${a.customerName}?`,
                              description: "This time slot will open up for other customers.",
                              confirmLabel: "Yes, Cancel",
                              variant: "destructive",
                              action: () =>
                                statusMut.mutate({
                                  id: a._id,
                                  payload: { action: "cancel", expectedRevision: a.revision },
                                  okMsg: `Cancelled booking for ${a.customerName}.`,
                                }),
                            })
                          }
                          className="min-h-11 rounded-xl border border-danger-border bg-danger-soft px-3 text-xs font-bold text-danger"
                        >
                          Cancel
                        </button>
                      </>
                    )}

                    {a.status === "CHECKED_IN" && (
                      <>
                        <button
                          type="button"
                          onClick={() =>
                            statusMut.mutate({
                              id: a._id,
                              payload: { action: "start", expectedRevision: a.revision },
                              okMsg: `Work started for ${a.customerName}!`,
                            })
                          }
                          className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-primary px-4 text-sm font-bold text-primary-foreground hover:bg-primary-hover"
                        >
                          <Play className="h-4 w-4" /> Start Work
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setConfirmState({
                              title: "Move customer back?",
                              description: `Undo seating for ${a.customerName}?`,
                              confirmLabel: "Yes, Move Back",
                              action: () =>
                                statusMut.mutate({
                                  id: a._id,
                                  payload: { action: "undo-check-in", expectedRevision: a.revision },
                                  okMsg: `Moved ${a.customerName} back.`,
                                }),
                            })
                          }
                          className="inline-flex min-h-11 items-center gap-1 rounded-xl border border-border bg-surface px-3 text-xs font-semibold text-foreground"
                        >
                          <RotateCcw className="h-3.5 w-3.5" /> Undo
                        </button>
                      </>
                    )}

                    {a.status === "IN_SERVICE" && (
                      <button
                        type="button"
                        onClick={() =>
                          statusMut.mutate({
                            id: a._id,
                            payload: { action: "complete", expectedRevision: a.revision },
                            okMsg: `Done with ${a.customerName}! Now take payment.`,
                          })
                        }
                        className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-primary px-4 text-sm font-bold text-primary-foreground hover:bg-primary-hover"
                      >
                        <CheckCircle2 className="h-4 w-4" /> Work Done
                      </button>
                    )}

                    {["CHECKED_IN", "IN_SERVICE", "COMPLETED"].includes(a.status) && !a.invoiceId && (
                      <button
                        type="button"
                        onClick={() => {
                          setCheckoutVisit(a);
                          setPayAmount("");
                          setTipAmount("");
                          setShowTipBox(false);
                        }}
                        className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-emerald-600 px-4 text-sm font-bold text-white shadow-subtle hover:bg-emerald-500"
                      >
                        <Wallet className="h-4 w-4" /> Take Payment {billTotal > 0 ? `₹${billTotal}` : ""}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Simple Step-by-Step New Visit Popup */}
      {showNew && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4">
          <form
            onSubmit={handleCreateSubmit}
            className="max-h-[92vh] w-full max-w-lg space-y-4 overflow-y-auto rounded-2xl border border-border bg-surface p-5 text-foreground shadow-modal"
          >
            <div className="flex items-center justify-between border-b border-border pb-3">
              <h2 className="text-xl font-bold text-foreground">
                {mode === "walkin" ? "Add Walk-in Customer" : "Book a Time"}
              </h2>
              <button
                type="button"
                onClick={() => setShowNew(false)}
                aria-label="Close popup"
                className="rounded-xl border border-border bg-surface-secondary p-2 text-foreground"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setMode("walkin")}
                className={`flex min-h-12 items-center justify-center gap-2 rounded-xl border-2 text-sm font-bold ${
                  mode === "walkin"
                    ? "border-amber-500 bg-warning-soft text-warning"
                    : "border-border bg-surface-secondary text-foreground-secondary"
                }`}
              >
                <UserPlus className="h-4 w-4" /> Here Now
              </button>
              <button
                type="button"
                onClick={() => setMode("later")}
                className={`flex min-h-12 items-center justify-center gap-2 rounded-xl border-2 text-sm font-bold ${
                  mode === "later"
                    ? "border-primary bg-primary-soft text-primary"
                    : "border-border bg-surface-secondary text-foreground-secondary"
                }`}
              >
                <CalendarDays className="h-4 w-4" /> Book Later
              </button>
            </div>

            <div className="space-y-2">
              <p className="text-sm font-bold text-foreground">1. Tap what the customer wants</p>
              <div className="grid max-h-44 gap-2 overflow-y-auto pr-1">
                {activeServices.length === 0 && (
                  <p className="rounded-xl border border-warning-border bg-warning-soft p-3 text-sm text-warning">
                    No services added yet. Go to Services &amp; Prices first.
                  </p>
                )}
                {activeServices.map((svc) => {
                  const activeVars = svc.variants.filter((v) => v.isActive);
                  if (activeVars.length > 0) {
                    return activeVars.map((v) => {
                      const picked = selectedServices.some((s) => s.serviceId === svc._id && s.variantKey === v.key);
                      return (
                        <button
                          key={`${svc._id}:${v.key}`}
                          type="button"
                          onClick={() =>
                            setSelectedServices((prev) =>
                              picked
                                ? prev.filter((x) => !(x.serviceId === svc._id && x.variantKey === v.key))
                                : [...prev, { serviceId: svc._id, variantKey: v.key }],
                            )
                          }
                          className={`flex min-h-12 items-center justify-between rounded-xl border-2 px-3.5 text-left text-sm font-semibold ${
                            picked
                              ? "border-primary bg-primary-soft text-foreground"
                              : "border-border bg-surface-secondary text-foreground hover:bg-surface-hover"
                          }`}
                        >
                          <span className="flex items-center gap-2">
                            {picked && <Check className="h-4 w-4 text-primary" />}
                            {svc.name} · {v.name}
                            <span className="text-xs font-normal text-muted-foreground">({v.durationMinutes}m)</span>
                          </span>
                          <span className="font-bold">₹{v.price}</span>
                        </button>
                      );
                    });
                  }
                  const picked = selectedServices.some((s) => s.serviceId === svc._id);
                  return (
                    <button
                      key={svc._id}
                      type="button"
                      onClick={() =>
                        setSelectedServices((prev) =>
                          picked ? prev.filter((x) => x.serviceId !== svc._id) : [...prev, { serviceId: svc._id }],
                        )
                      }
                      className={`flex min-h-12 items-center justify-between rounded-xl border-2 px-3.5 text-left text-sm font-semibold ${
                        picked
                          ? "border-primary bg-primary-soft text-foreground"
                          : "border-border bg-surface-secondary text-foreground hover:bg-surface-hover"
                      }`}
                    >
                      <span className="flex items-center gap-2">
                        {picked && <Check className="h-4 w-4 text-primary" />}
                        {svc.name}
                        <span className="text-xs font-normal text-muted-foreground">({svc.durationMinutes}m)</span>
                      </span>
                      <span className="font-bold">₹{svc.price}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {mode === "later" && (
              <div className="space-y-2">
                <p className="text-sm font-bold text-foreground">2. Pick stylist &amp; free time</p>
                <select
                  value={stylistId}
                  onChange={(e) => { setStylistId(e.target.value); setSlotStart(""); }}
                  className="min-h-12 w-full rounded-xl border border-input bg-surface-secondary px-3 text-sm font-medium text-foreground"
                >
                  <option value="">Any free stylist (fastest)</option>
                  {activeStaff.map((s) => (
                    <option key={s._id} value={s._id}>{s.displayName}</option>
                  ))}
                </select>
                <div className="grid max-h-40 grid-cols-3 gap-2 overflow-y-auto">
                  {futureSlots.map((slot) => (
                    <button
                      key={`${slot.startAt}-${slot.stylistProfileId}`}
                      type="button"
                      onClick={() => setSlotStart(slot.startAt)}
                      className={`min-h-12 rounded-xl border-2 p-2 text-xs font-bold ${
                        slotStart === slot.startAt
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-border bg-surface-secondary text-foreground hover:bg-surface-hover"
                      }`}
                    >
                      {fmtTime(slot.startAt)}
                      <div className="font-normal opacity-80">{slot.stylistName}</div>
                    </button>
                  ))}
                </div>
                {selectedServices.length > 0 && !slotsQ.isLoading && futureSlots.length === 0 && (
                  <p className="rounded-xl bg-warning-soft p-2.5 text-xs font-semibold text-warning">
                    No free times left on this day. Change the date at the top to see tomorrow.
                  </p>
                )}
              </div>
            )}

            <div className="space-y-2">
              <p className="text-sm font-bold text-foreground">
                {mode === "later" ? "3." : "2."} Customer name &amp; phone
              </p>
              <div className="grid gap-2.5 sm:grid-cols-2">
                <input
                  required
                  placeholder="Name (e.g. Rahul)"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="min-h-12 rounded-xl border border-input bg-surface-secondary px-3 text-sm text-foreground placeholder:text-muted-foreground"
                />
                <input
                  required
                  placeholder="Phone (e.g. 9876543210)"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="min-h-12 rounded-xl border border-input bg-surface-secondary px-3 text-sm text-foreground placeholder:text-muted-foreground"
                />
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowMoreNote((v) => !v)}
              className="text-xs font-bold text-primary underline"
            >
              {showMoreNote ? "Hide extra note" : "+ Add note or family member name (optional)"}
            </button>
            {showMoreNote && (
              <div className="space-y-2 rounded-xl border border-border bg-surface-secondary p-3">
                <input
                  placeholder="Who is coming? (if booking for family member)"
                  value={attendeeName}
                  onChange={(e) => setAttendeeName(e.target.value)}
                  className="min-h-11 w-full rounded-lg border border-input bg-surface px-3 text-sm text-foreground placeholder:text-muted-foreground"
                />
                <textarea
                  placeholder="Short note (like hair style preference)"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full rounded-lg border border-input bg-surface p-2.5 text-sm text-foreground placeholder:text-muted-foreground"
                  rows={2}
                />
              </div>
            )}

            <button
              type="submit"
              disabled={createMut.isPending}
              className={`min-h-12 w-full rounded-xl text-base font-bold shadow-subtle disabled:opacity-50 ${
                mode === "walkin"
                  ? "bg-amber-500 text-slate-950 hover:bg-amber-400"
                  : "bg-primary text-primary-foreground hover:bg-primary-hover"
              }`}
            >
              {createMut.isPending
                ? "Saving…"
                : mode === "walkin"
                  ? "Put Customer in Waiting Line"
                  : "Save Booking"}
            </button>
          </form>
        </div>
      )}

      {/* Take Payment Popup */}
      {checkoutVisit && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4">
          <div className="w-full max-w-md space-y-4 rounded-2xl border border-border bg-surface p-5 text-foreground shadow-modal">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <div>
                <h2 className="text-xl font-bold text-foreground">Take Payment</h2>
                <p className="text-xs text-muted-foreground">{checkoutVisit.attendeeName || checkoutVisit.customerName}</p>
              </div>
              <button
                type="button"
                onClick={() => setCheckoutVisit(null)}
                aria-label="Close payment"
                className="rounded-xl border border-border bg-surface-secondary p-2 text-foreground"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {(previewQ.data?.lines?.length ?? 0) > 0 && (
              <div className="space-y-1.5 rounded-xl border border-border bg-surface-secondary p-3 text-sm">
                {previewQ.data.lines.map((l: any) => (
                  <div key={l.lineRef} className="flex justify-between font-medium text-foreground">
                    <span>{l.name}</span>
                    <span>₹{l.netAmount}</span>
                  </div>
                ))}
                {previewQ.data.gstEnabled && (
                  <div className="flex justify-between border-t border-border pt-1.5 text-xs text-muted-foreground">
                    <span>Tax ({previewQ.data.gstRate}%)</span>
                    <span>₹{previewQ.data.taxAmount}</span>
                  </div>
                )}
              </div>
            )}

            <div className="rounded-2xl border-2 border-success-border bg-success-soft p-4 text-center">
              <p className="text-xs font-bold uppercase tracking-wide text-success">Amount to take</p>
              <p className="text-4xl font-extrabold text-foreground tabular-nums">
                ₹{previewQ.data?.grandTotal ?? "…"}
              </p>
            </div>

            <div className="space-y-1.5">
              <p className="text-xs font-bold text-foreground">How did the customer pay?</p>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { key: "UPI", label: "UPI / PhonePe", Icon: Smartphone },
                    { key: "CASH", label: "Cash", Icon: Banknote },
                    { key: "CREDIT_CARD", label: "Card", Icon: CreditCard },
                  ] as const
                ).map(({ key, label, Icon }) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setPayMethod(key)}
                    className={`flex min-h-14 flex-col items-center justify-center gap-1 rounded-xl border-2 text-xs font-bold ${
                      payMethod === key
                        ? "border-primary bg-primary-soft text-foreground"
                        : "border-border bg-surface-secondary text-foreground-secondary hover:bg-surface-hover"
                    }`}
                  >
                    <Icon className="h-5 w-5" />
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap gap-4">
              <button
                type="button"
                onClick={() => {
                  setSplitPay((v) => {
                    if (!v && previewQ.data?.grandTotal) {
                      const half = Math.floor(previewQ.data.grandTotal / 2);
                      setPayAmount(String(previewQ.data.grandTotal - half));
                      setSecondAmount(String(half));
                    } else {
                      setPayAmount("");
                      setSecondAmount("");
                    }
                    return !v;
                  });
                }}
                className="text-xs font-bold text-primary underline"
              >
                {splitPay ? "Single payment only" : "+ Split payment (Cash + UPI)"}
              </button>
              <button
                type="button"
                onClick={() => setShowTipBox((v) => !v)}
                className="text-xs font-bold text-primary underline"
              >
                {showTipBox ? "Hide tip box" : "+ Customer gave a tip?"}
              </button>
            </div>
            {splitPay && (
              <div className="grid grid-cols-2 gap-2 rounded-xl border border-border bg-surface-secondary p-3">
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  placeholder={`${payMethod} ₹`}
                  value={payAmount}
                  onChange={(e) => setPayAmount(e.target.value)}
                  className="min-h-11 rounded-lg border border-input bg-surface px-3 text-sm text-foreground"
                />
                <select
                  value={secondMethod}
                  onChange={(e) => setSecondMethod(e.target.value as SalonPaymentMethod)}
                  className="min-h-11 rounded-lg border border-input bg-surface px-3 text-sm text-foreground"
                >
                  <option value="CASH">2nd: Cash</option>
                  <option value="UPI">2nd: UPI</option>
                  <option value="CREDIT_CARD">2nd: Card</option>
                </select>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  placeholder="2nd amount ₹"
                  value={secondAmount}
                  onChange={(e) => setSecondAmount(e.target.value)}
                  className="col-span-2 min-h-11 rounded-lg border border-input bg-surface px-3 text-sm text-foreground"
                />
              </div>
            )}
            {showTipBox && (
              <div className="grid grid-cols-2 gap-2 rounded-xl border border-border bg-surface-secondary p-3">
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  placeholder="Tip ₹ (e.g. 50)"
                  value={tipAmount}
                  onChange={(e) => setTipAmount(e.target.value)}
                  className="min-h-11 rounded-lg border border-input bg-surface px-3 text-sm text-foreground placeholder:text-muted-foreground"
                />
                <select
                  value={tipMethod}
                  onChange={(e) => setTipMethod(e.target.value as SalonTipMethod)}
                  className="min-h-11 rounded-lg border border-input bg-surface px-3 text-sm text-foreground"
                >
                  <option value="CASH">Tip in Cash</option>
                  <option value="UPI">Tip in UPI</option>
                  <option value="CARD">Tip in Card</option>
                </select>
              </div>
            )}

            <button
              type="button"
              disabled={checkoutMut.isPending || previewQ.isLoading}
              onClick={() => checkoutMut.mutate()}
              className="inline-flex min-h-14 w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 text-base font-bold text-white shadow-subtle hover:bg-emerald-500 disabled:opacity-50"
            >
              <CheckCircle2 className="h-5 w-5" />
              {checkoutMut.isPending
                ? "Saving…"
                : `Done! Collect ₹${splitPay ? (Number(payAmount || 0) + Number(secondAmount || 0)) : (payAmount !== "" ? payAmount : (previewQ.data?.grandTotal ?? 0))}`}
            </button>
          </div>
        </div>
      )}

      {/* Big Friendly Payment Done Popup */}
      {paidSuccess && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4">
          <div className="w-full max-w-sm space-y-4 rounded-2xl border-2 border-success-border bg-surface p-6 text-center text-foreground shadow-modal">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-success-soft text-success">
              <CheckCircle2 className="h-10 w-10" />
            </div>
            <div>
              <h2 className="text-2xl font-extrabold text-success">Payment Saved!</h2>
              <p className="mt-1 text-sm text-foreground-secondary">{paidSuccess.name}</p>
            </div>
            <div className="rounded-xl bg-success-soft p-3">
              <p className="text-3xl font-extrabold text-foreground">₹{paidSuccess.paid}</p>
              {paidSuccess.tip > 0 && (
                <p className="text-xs font-bold text-success">+ ₹{paidSuccess.tip} tip for stylist</p>
              )}
            </div>
            <div className="flex flex-col gap-2">
              {paidSuccess.invoiceId && (
                <>
                  <button
                    type="button"
                    onClick={() => void downloadBillPdf(paidSuccess.invoiceId!, paidSuccess.apptNumber)}
                    className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-border bg-surface-secondary text-sm font-bold text-foreground hover:bg-surface-hover"
                  >
                    <Download className="h-4 w-4" /> Download Bill PDF
                  </button>
                  <a
                    href={buildWhatsAppBillUrl(
                      paidSuccess.phone,
                      paidSuccess.name,
                      paidSuccess.servicesText,
                      paidSuccess.paid,
                      paidSuccess.tip,
                      paidSuccess.apptNumber,
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-[#25D366] text-sm font-bold text-slate-950"
                  >
                    <Share2 className="h-4 w-4" /> Send Bill on WhatsApp
                  </a>
                  <Link
                    href={`/sales/invoices?invoiceId=${paidSuccess.invoiceId}`}
                    className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-primary-border bg-primary-soft text-sm font-bold text-primary"
                  >
                    <Receipt className="h-4 w-4" /> See Full Bill
                  </Link>
                </>
              )}
              <button
                type="button"
                onClick={() => setPaidSuccess(null)}
                className="min-h-12 rounded-xl bg-primary text-sm font-bold text-primary-foreground"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Reschedule / Move Time Popup */}
      {rescheduleVisit && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4">
          <div className="w-full max-w-md space-y-4 rounded-2xl border border-border bg-surface p-5 text-foreground shadow-modal">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <div>
                <h2 className="text-lg font-bold text-foreground">Move Booking Time</h2>
                <p className="text-xs text-muted-foreground">{rescheduleVisit.attendeeName || rescheduleVisit.customerName}</p>
              </div>
              <button
                type="button"
                onClick={() => setRescheduleVisit(null)}
                aria-label="Close move time"
                className="rounded-xl border border-border bg-surface-secondary p-2 text-foreground"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <label className="block text-sm font-semibold text-foreground">
              New date
              <input
                type="date"
                value={reschedDate}
                onChange={(e) => { setReschedDate(e.target.value); setReschedSlot(""); }}
                className="mt-1 min-h-12 w-full rounded-xl border border-input bg-surface-secondary px-3 text-foreground"
              />
            </label>
            <div className="grid max-h-48 grid-cols-3 gap-2 overflow-y-auto">
              {reschedFutureSlots.map((slot) => (
                <button
                  key={`${slot.startAt}-${slot.stylistProfileId}`}
                  type="button"
                  onClick={() => setReschedSlot(slot.startAt)}
                  className={`min-h-12 rounded-xl border-2 p-2 text-xs font-bold ${
                    reschedSlot === slot.startAt
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border bg-surface-secondary text-foreground hover:bg-surface-hover"
                  }`}
                >
                  {fmtTime(slot.startAt)}
                </button>
              ))}
            </div>
            {!reschedSlotsQ.isLoading && reschedFutureSlots.length === 0 && (
              <p className="rounded-xl bg-warning-soft p-2.5 text-xs font-semibold text-warning">
                No free times on this day. Pick another date.
              </p>
            )}
            <button
              type="button"
              disabled={!reschedSlot || statusMut.isPending}
              onClick={() => {
                statusMut.mutate({
                  id: rescheduleVisit._id,
                  payload: {
                    action: "reschedule",
                    expectedRevision: rescheduleVisit.revision,
                    startAt: reschedSlot,
                  },
                  okMsg: `Moved ${rescheduleVisit.customerName} to ${fmtTime(reschedSlot)}!`,
                });
                setRescheduleVisit(null);
              }}
              className="min-h-12 w-full rounded-xl bg-primary text-sm font-bold text-primary-foreground disabled:opacity-50"
            >
              Save New Time
            </button>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(confirmState)}
        onOpenChange={(open) => { if (!open) setConfirmState(null); }}
        title={confirmState?.title || ""}
        description={confirmState?.description}
        confirmLabel={confirmState?.confirmLabel || "Yes"}
        cancelLabel="No, Go Back"
        variant={confirmState?.variant}
        onConfirm={() => {
          confirmState?.action();
          setConfirmState(null);
        }}
      />

      <SalonToast feedback={feedback} onClose={() => setFeedback(null)} />
    </div>
  );
}
