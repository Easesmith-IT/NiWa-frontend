"use client";

import Link from "next/link";
import { useMemo, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, CalendarDays, CheckCircle2, Plus, Scissors, Wallet } from "lucide-react";
import {
  salonApi,
  type SalonAppointment,
  type SalonPaymentMethod,
  type SalonTipMethod,
} from "../../../features/salon/salon-api";
import { useWorkspace } from "../../../lib/workspace/workspace-context";

function todayIso(): string {
  return new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
}

function fmtTime(iso: string | null): string {
  if (!iso) return "Waiting";
  return new Date(iso).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: true, timeZone: "Asia/Kolkata" });
}

const STATUS_BADGE: Record<string, string> = {
  WAITING: "bg-amber-100 text-amber-800",
  CONFIRMED: "bg-blue-100 text-blue-800",
  CHECKED_IN: "bg-indigo-100 text-indigo-800",
  IN_SERVICE: "bg-emerald-100 text-emerald-800",
  COMPLETED: "bg-slate-100 text-slate-700",
  CANCELLED: "bg-rose-100 text-rose-700",
  NO_SHOW: "bg-orange-100 text-orange-800",
};

export default function SalonTodayPage() {
  const { activeWorkspaceId } = useWorkspace();
  const qc = useQueryClient();
  const [date, setDate] = useState(todayIso);
  const [showNew, setShowNew] = useState(false);
  const [mode, setMode] = useState<"later" | "walkin">("walkin");
  const [checkoutVisit, setCheckoutVisit] = useState<SalonAppointment | null>(null);
  const [errorMsg, setErrorMsg] = useState("");
  const [notice, setNotice] = useState("");

  // New visit form state
  const [phone, setPhone] = useState("");
  const [name, setName] = useState("");
  const [attendeeName, setAttendeeName] = useState("");
  const [selectedServices, setSelectedServices] = useState<Array<{ serviceId: string; variantKey?: string }>>([]);
  const [stylistId, setStylistId] = useState("");
  const [slotStart, setSlotStart] = useState("");
  const [notes, setNotes] = useState("");
  const [createKey, setCreateKey] = useState(() => crypto.randomUUID());

  // Checkout state
  const [payMethod, setPayMethod] = useState<SalonPaymentMethod>("UPI");
  const [payAmount, setPayAmount] = useState("");
  const [tipAmount, setTipAmount] = useState("");
  const [tipMethod, setTipMethod] = useState<SalonTipMethod>("CASH");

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

  const refreshAll = () => {
    qc.invalidateQueries({ queryKey: ["salon-appts", activeWorkspaceId] });
    qc.invalidateQueries({ queryKey: ["salon-slots", activeWorkspaceId] });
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
    onSuccess: () => {
      setShowNew(false);
      setPhone("");
      setName("");
      setAttendeeName("");
      setSelectedServices([]);
      setSlotStart("");
      setNotes("");
      setCreateKey(crypto.randomUUID());
      setNotice(mode === "walkin" ? "Customer added to waiting queue." : "Appointment confirmed.");
      setErrorMsg("");
      refreshAll();
    },
    onError: (e: any) => setErrorMsg(e?.response?.data?.message || "Could not save booking."),
  });

  const statusMut = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: Record<string, unknown> }) =>
      salonApi.transitionStatus(id, payload),
    onSuccess: () => {
      setErrorMsg("");
      refreshAll();
    },
    onError: (e: any) => setErrorMsg(e?.response?.data?.message || "Could not update status."),
  });

  const reorderMut = useMutation({
    mutationFn: salonApi.reorderQueue,
    onSuccess: refreshAll,
    onError: (e: any) => setErrorMsg(e?.response?.data?.message || "Could not reorder queue."),
  });

  const checkoutMut = useMutation({
    mutationFn: async () => {
      const visit = checkoutVisit!;
      const due = previewQ.data?.grandTotal ?? 0;
      const amt = payAmount !== "" ? Number(payAmount) : due;
      return salonApi.checkout(visit._id, {
        expectedRevision: visit.revision,
        payments: amt > 0 ? [{ amount: amt, paymentMethod: payMethod }] : [],
        tipAmount: Number(tipAmount || 0) > 0 ? Number(tipAmount) : undefined,
        tipMethod: Number(tipAmount || 0) > 0 ? tipMethod : undefined,
      });
    },
    onSuccess: () => {
      setCheckoutVisit(null);
      setPayAmount("");
      setTipAmount("");
      setNotice("Bill saved & payment recorded.");
      setErrorMsg("");
      refreshAll();
    },
    onError: (e: any) => setErrorMsg(e?.response?.data?.message || "Could not finish checkout."),
  });

  const items = apptsQ.data?.items ?? [];
  const waiting = useMemo(() => items.filter((a) => a.status === "WAITING"), [items]);
  const scheduled = useMemo(() => items.filter((a) => a.status !== "WAITING"), [items]);
  const chairsUsed = useMemo(
    () => items.filter((a) => a.status === "CHECKED_IN" || a.status === "IN_SERVICE").length,
    [items],
  );
  const chairTotal = settingsQ.data?.settings?.chairCount ?? 0;
  const activeServices = (servicesQ.data ?? []).filter((s) => s.isActive);
  const activeStaff = (staffQ.data ?? []).filter((s) => s.status === "ACTIVE");

  function moveQueue(idx: number, dir: -1 | 1) {
    const next = [...waiting];
    const swap = idx + dir;
    if (swap < 0 || swap >= next.length) return;
    [next[idx], next[swap]] = [next[swap], next[idx]];
    reorderMut.mutate(next.map((a) => a._id));
  }

  function handleCreateSubmit(e: FormEvent) {
    e.preventDefault();
    createMut.mutate();
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-4 md:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Today &amp; Calendar</h1>
          <p className="text-sm text-slate-600">
            {chairTotal > 0 ? `${chairsUsed} of ${chairTotal} chairs in use` : "Set up your salon first"} ·{" "}
            {waiting.length} waiting{waiting.length > 0 ? ` · ~${apptsQ.data?.estimatedWaitMinutes ?? 0} min` : ""}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="min-h-11 rounded-lg border px-3 text-sm"
          />
          <button
            type="button"
            onClick={() => { setShowNew(true); setMode("walkin"); setErrorMsg(""); }}
            className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-slate-900 px-4 text-sm font-medium text-white hover:bg-slate-800"
          >
            <Plus className="h-4 w-4" /> New visit
          </button>
        </div>
      </div>

      {settingsQ.data && !settingsQ.data.readiness.readyForCounter && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          <p className="font-medium">Finish quick setup before taking visits:</p>
          <ul className="mt-1 list-inside list-disc">
            {settingsQ.data.readiness.missingForCounter.map((m) => <li key={m}>{m}</li>)}
          </ul>
          <Link href="/salon/settings" className="mt-2 inline-block font-semibold underline">Open Salon Settings</Link>
        </div>
      )}

      {errorMsg && <div className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">{errorMsg}</div>}
      {notice && <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</div>}

      {/* Walk-in waiting queue */}
      <section className="space-y-3 rounded-xl border bg-white p-4">
        <div className="flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-base font-semibold">
            <Scissors className="h-4 w-4" /> Waiting Queue ({waiting.length})
          </h2>
          <span className="text-xs text-slate-500">Waiting customers do not block booked chairs</span>
        </div>
        {waiting.length === 0 ? (
          <p className="text-sm text-slate-500">No walk-ins waiting right now.</p>
        ) : (
          <div className="divide-y">
            {waiting.map((w, idx) => (
              <div key={w._id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div>
                  <p className="font-medium">
                    #{idx + 1} · {w.attendeeName || w.customerName}
                    <span className="ml-2 text-xs text-slate-500">{w.customerPhone}</span>
                  </p>
                  <p className="text-xs text-slate-600">{w.services.filter((s) => s.lineStatus !== "REMOVED").map((s) => s.name).join(", ")}</p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button type="button" onClick={() => moveQueue(idx, -1)} disabled={idx === 0} className="rounded border p-2 disabled:opacity-30" aria-label="Move up"><ArrowUp className="h-4 w-4" /></button>
                  <button type="button" onClick={() => moveQueue(idx, 1)} disabled={idx === waiting.length - 1} className="rounded border p-2 disabled:opacity-30" aria-label="Move down"><ArrowDown className="h-4 w-4" /></button>
                  <button
                    type="button"
                    onClick={() => {
                      const firstStylist = activeStaff[0]?._id;
                      if (!firstStylist) return setErrorMsg("Add an active stylist first.");
                      statusMut.mutate({ id: w._id, payload: { action: "check-in", expectedRevision: w.revision, assignedProfileId: firstStylist } });
                    }}
                    className="min-h-10 rounded-lg bg-emerald-700 px-3 text-xs font-medium text-white"
                  >
                    Seat now
                  </button>
                  <button
                    type="button"
                    onClick={() => statusMut.mutate({ id: w._id, payload: { action: "cancel", expectedRevision: w.revision, reason: "Left queue" } })}
                    className="min-h-10 rounded-lg border px-3 text-xs font-medium text-rose-700"
                  >
                    Left
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Appointments list */}
      <section className="space-y-3 rounded-xl border bg-white p-4">
        <h2 className="flex items-center gap-2 text-base font-semibold">
          <CalendarDays className="h-4 w-4" /> Appointments ({scheduled.length})
        </h2>
        {scheduled.length === 0 ? (
          <p className="text-sm text-slate-500">No appointments for this day yet.</p>
        ) : (
          <div className="divide-y">
            {scheduled.map((a) => (
              <div key={a._id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-slate-900">{fmtTime(a.startAt)}</span>
                    <span className="font-medium">{a.attendeeName || a.customerName}</span>
                    <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${STATUS_BADGE[a.status] || "bg-slate-100"}`}>{a.status.replace("_", " ")}</span>
                    {a.invoiceId && <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-xs text-emerald-700"><CheckCircle2 className="h-3 w-3" /> Billed</span>}
                  </div>
                  <p className="text-xs text-slate-600">
                    {a.assignedMemberName || "Unassigned"} · {a.services.filter((s) => s.lineStatus !== "REMOVED").map((s) => s.variantName ? `${s.name} (${s.variantName})` : s.name).join(", ")}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {a.status === "CONFIRMED" && (
                    <>
                      <button type="button" onClick={() => statusMut.mutate({ id: a._id, payload: { action: "check-in", expectedRevision: a.revision } })} className="min-h-10 rounded-lg bg-indigo-700 px-3 text-xs font-medium text-white">Arrived</button>
                      <button type="button" onClick={() => statusMut.mutate({ id: a._id, payload: { action: "no-show", expectedRevision: a.revision } })} className="min-h-10 rounded-lg border px-3 text-xs">No-show</button>
                      <button type="button" onClick={() => statusMut.mutate({ id: a._id, payload: { action: "cancel", expectedRevision: a.revision } })} className="min-h-10 rounded-lg border px-3 text-xs text-rose-700">Cancel</button>
                    </>
                  )}
                  {a.status === "CHECKED_IN" && (
                    <>
                      <button type="button" onClick={() => statusMut.mutate({ id: a._id, payload: { action: "start", expectedRevision: a.revision } })} className="min-h-10 rounded-lg bg-emerald-700 px-3 text-xs font-medium text-white">Start</button>
                      <button type="button" onClick={() => statusMut.mutate({ id: a._id, payload: { action: "undo-check-in", expectedRevision: a.revision } })} className="min-h-10 rounded-lg border px-3 text-xs">Undo</button>
                    </>
                  )}
                  {a.status === "IN_SERVICE" && (
                    <button type="button" onClick={() => statusMut.mutate({ id: a._id, payload: { action: "complete", expectedRevision: a.revision } })} className="min-h-10 rounded-lg bg-slate-900 px-3 text-xs font-medium text-white">Finish</button>
                  )}
                  {["CHECKED_IN", "IN_SERVICE", "COMPLETED"].includes(a.status) && !a.invoiceId && (
                    <button type="button" onClick={() => { setCheckoutVisit(a); setPayAmount(""); setTipAmount(""); setErrorMsg(""); }} className="inline-flex min-h-10 items-center gap-1 rounded-lg bg-emerald-800 px-3 text-xs font-medium text-white">
                      <Wallet className="h-3.5 w-3.5" /> Take Payment
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* New Visit Modal */}
      {showNew && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <form onSubmit={handleCreateSubmit} className="max-h-[90vh] w-full max-w-lg space-y-4 overflow-y-auto rounded-2xl bg-white p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold">New visit</h2>
              <button type="button" onClick={() => setShowNew(false)} className="text-sm text-slate-500">Close</button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button type="button" onClick={() => setMode("walkin")} className={`min-h-11 rounded-lg border text-sm font-medium ${mode === "walkin" ? "border-slate-900 bg-slate-900 text-white" : ""}`}>Here now (Walk-in)</button>
              <button type="button" onClick={() => setMode("later")} className={`min-h-11 rounded-lg border text-sm font-medium ${mode === "later" ? "border-slate-900 bg-slate-900 text-white" : ""}`}>Book for later</button>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <input required placeholder="Phone number" value={phone} onChange={(e) => setPhone(e.target.value)} className="min-h-11 rounded-lg border px-3 text-sm" />
              <input required placeholder="Customer name" value={name} onChange={(e) => setName(e.target.value)} className="min-h-11 rounded-lg border px-3 text-sm" />
            </div>
            <input placeholder="Who is visiting? (optional, for shared family phone)" value={attendeeName} onChange={(e) => setAttendeeName(e.target.value)} className="min-h-11 w-full rounded-lg border px-3 text-sm" />
            <div className="space-y-2">
              <p className="text-sm font-medium">Choose services</p>
              <div className="grid max-h-40 gap-2 overflow-y-auto">
                {activeServices.map((svc) => {
                  const activeVars = svc.variants.filter((v) => v.isActive);
                  if (activeVars.length > 0) {
                    return activeVars.map((v) => {
                      const picked = selectedServices.some((s) => s.serviceId === svc._id && s.variantKey === v.key);
                      return (
                        <button key={`${svc._id}:${v.key}`} type="button" onClick={() => setSelectedServices((prev) => picked ? prev.filter((x) => !(x.serviceId === svc._id && x.variantKey === v.key)) : [...prev, { serviceId: svc._id, variantKey: v.key }])} className={`flex justify-between rounded-lg border p-2.5 text-left text-sm ${picked ? "border-emerald-700 bg-emerald-50" : ""}`}>
                          <span>{svc.name} · {v.name} ({v.durationMinutes} min)</span>
                          <span className="font-medium">₹{v.price}</span>
                        </button>
                      );
                    });
                  }
                  const picked = selectedServices.some((s) => s.serviceId === svc._id);
                  return (
                    <button key={svc._id} type="button" onClick={() => setSelectedServices((prev) => picked ? prev.filter((x) => x.serviceId !== svc._id) : [...prev, { serviceId: svc._id }])} className={`flex justify-between rounded-lg border p-2.5 text-left text-sm ${picked ? "border-emerald-700 bg-emerald-50" : ""}`}>
                      <span>{svc.name} ({svc.durationMinutes} min)</span>
                      <span className="font-medium">₹{svc.price}</span>
                    </button>
                  );
                })}
              </div>
            </div>
            {mode === "later" && (
              <div className="space-y-2">
                <select value={stylistId} onChange={(e) => { setStylistId(e.target.value); setSlotStart(""); }} className="min-h-11 w-full rounded-lg border px-3 text-sm">
                  <option value="">Anyone available (fastest)</option>
                  {activeStaff.map((s) => <option key={s._id} value={s._id}>{s.displayName}</option>)}
                </select>
                <div className="grid max-h-36 grid-cols-3 gap-2 overflow-y-auto">
                  {(slotsQ.data ?? []).map((slot) => (
                    <button key={`${slot.startAt}-${slot.stylistProfileId}`} type="button" onClick={() => setSlotStart(slot.startAt)} className={`rounded-lg border p-2 text-xs ${slotStart === slot.startAt ? "border-slate-900 bg-slate-900 text-white" : ""}`}>
                      {fmtTime(slot.startAt)}<div className="opacity-70">{slot.stylistName}</div>
                    </button>
                  ))}
                </div>
              </div>
            )}
            <textarea placeholder="Notes (Do not store medical or allergy info)" value={notes} onChange={(e) => setNotes(e.target.value)} className="w-full rounded-lg border p-2.5 text-sm" rows={2} />
            <button type="submit" disabled={createMut.isPending || selectedServices.length === 0 || (mode === "later" && !slotStart)} className="min-h-12 w-full rounded-lg bg-slate-900 text-sm font-medium text-white disabled:opacity-50">
              {createMut.isPending ? "Saving…" : mode === "walkin" ? "Add to waiting queue" : "Confirm booking"}
            </button>
          </form>
        </div>
      )}

      {/* Checkout Modal */}
      {checkoutVisit && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md space-y-4 rounded-2xl bg-white p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold">{previewQ.data?.documentTitle || "Take Payment"}</h2>
              <button type="button" onClick={() => setCheckoutVisit(null)} className="text-sm text-slate-500">Close</button>
            </div>
            <div className="rounded-xl bg-slate-50 p-4 text-center">
              <p className="text-xs text-slate-500">Total to collect</p>
              <p className="text-3xl font-bold text-slate-900">₹{previewQ.data?.grandTotal ?? "…"}</p>
              {previewQ.data?.gstEnabled && <p className="text-xs text-slate-600">Includes {previewQ.data.gstRate}% GST (₹{previewQ.data.taxAmount})</p>}
            </div>
            <div className="grid grid-cols-3 gap-2">
              {(["UPI", "CASH", "CREDIT_CARD"] as SalonPaymentMethod[]).map((m) => (
                <button key={m} type="button" onClick={() => setPayMethod(m)} className={`min-h-11 rounded-lg border text-xs font-medium ${payMethod === m ? "border-emerald-700 bg-emerald-50 text-emerald-900" : ""}`}>
                  {m === "CREDIT_CARD" ? "Card" : m}
                </button>
              ))}
            </div>
            <input type="number" min={0} step="0.01" placeholder={`Amount (default ₹${previewQ.data?.grandTotal ?? 0})`} value={payAmount} onChange={(e) => setPayAmount(e.target.value)} className="min-h-11 w-full rounded-lg border px-3 text-sm" />
            <div className="grid grid-cols-2 gap-2">
              <input type="number" min={0} step="0.01" placeholder="Tip ₹ (optional)" value={tipAmount} onChange={(e) => setTipAmount(e.target.value)} className="min-h-11 rounded-lg border px-3 text-sm" />
              <select value={tipMethod} onChange={(e) => setTipMethod(e.target.value as SalonTipMethod)} className="min-h-11 rounded-lg border px-3 text-sm">
                <option value="CASH">Tip: Cash</option>
                <option value="UPI">Tip: UPI</option>
                <option value="CARD">Tip: Card</option>
              </select>
            </div>
            <button type="button" disabled={checkoutMut.isPending || previewQ.isLoading} onClick={() => checkoutMut.mutate()} className="min-h-12 w-full rounded-lg bg-emerald-800 text-sm font-medium text-white disabled:opacity-50">
              {checkoutMut.isPending ? "Saving bill…" : `Take ₹${payAmount !== "" ? payAmount : (previewQ.data?.grandTotal ?? 0)}`}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
