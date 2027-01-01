"use client";

import { useParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { salonPublicApi } from "../../../features/salon/salon-api";

function todayIso(): string {
  return new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
}

export default function PublicSalonBookingPage() {
  const params = useParams<{ shopLink: string }>();
  const shopLink = String(params?.shopLink || "").toLowerCase();

  const [selected, setSelected] = useState<Array<{ serviceId: string; variantKey?: string }>>([]);
  const [stylistId, setStylistId] = useState("");
  const [date, setDate] = useState(todayIso);
  const [slotStart, setSlotStart] = useState("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [idempotencyKey] = useState(() => (typeof crypto !== "undefined" ? crypto.randomUUID() : `bk-${Date.now()}-${Math.random().toString(36).slice(2)}`));
  const [confirmed, setConfirmed] = useState<any>(null);
  const [error, setError] = useState("");

  const pageQ = useQuery({
    queryKey: ["salon-public-page", shopLink],
    enabled: Boolean(shopLink),
    queryFn: () => salonPublicApi.getPage(shopLink),
  });

  const svcParam = selected.map((s) => (s.variantKey ? `${s.serviceId}:${s.variantKey}` : s.serviceId)).join(",");
  const slotsQ = useQuery({
    queryKey: ["salon-public-slots", shopLink, date, svcParam, stylistId],
    enabled: Boolean(shopLink) && selected.length > 0 && !pageQ.data?.paused,
    queryFn: () => salonPublicApi.getAvailability(shopLink, date, svcParam, stylistId || undefined),
  });

  const bookMut = useMutation({
    mutationFn: () =>
      salonPublicApi.book(shopLink, {
        phone: phone.trim(),
        name: name.trim(),
        services: selected,
        assignedProfileId: stylistId || undefined,
        startAt: slotStart,
        idempotencyKey,
        website: "",
      }),
    onSuccess: (d) => { setConfirmed(d); setError(""); },
    onError: (e: any) => setError(e?.response?.data?.message || "Could not confirm booking. Please pick another time."),
  });

  if (pageQ.isLoading) return <main className="p-8 text-center text-sm">Loading booking page…</main>;
  if (pageQ.isError || !pageQ.data) return <main className="p-8 text-center text-sm">This booking page is unavailable.</main>;

  const shop = pageQ.data;
  const accent = shop.branding?.primaryColor || "#0f172a";

  if (confirmed) {
    return (
      <main className="mx-auto max-w-md space-y-4 p-6 text-center">
        <div className="rounded-2xl border bg-white p-6 space-y-3">
          <h1 className="text-2xl font-bold text-emerald-700">Booking Confirmed</h1>
          <p className="text-sm text-slate-600">{shop.shopName} · #{confirmed.appointmentNumber}</p>
          <p className="font-medium">
            {new Date(confirmed.startAt).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: shop.timezone })}
          </p>
          {confirmed.assignedMemberName && <p className="text-sm text-slate-600">With {confirmed.assignedMemberName}</p>}
          <p className="text-xs text-slate-500">Pay at the salon counter. Call or message the salon to change or cancel.</p>
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-lg space-y-5 p-4 md:p-6">
      <header className="rounded-2xl p-5 text-white" style={{ backgroundColor: accent }}>
        <h1 className="text-2xl font-bold">{shop.shopName}</h1>
        <p className="text-sm opacity-90">{shop.branding?.headline || "Book your appointment online. Pay at the salon."}</p>
      </header>

      {shop.paused ? (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          Online bookings are paused right now. Please call the salon.
        </div>
      ) : (
        <form onSubmit={(e: FormEvent) => { e.preventDefault(); bookMut.mutate(); }} className="space-y-4 rounded-2xl border bg-white p-5">
          <section className="space-y-2">
            <h2 className="text-sm font-semibold">1. Pick services</h2>
            <div className="grid gap-2">
              {shop.services.map((svc: any) => {
                const vars = (svc.variants || []).filter((v: any) => v.isActive);
                if (vars.length > 0) {
                  return vars.map((v: any) => {
                    const picked = selected.some((s) => s.serviceId === svc._id && s.variantKey === v.key);
                    return (
                      <button key={`${svc._id}:${v.key}`} type="button" onClick={() => { setSelected((p) => picked ? p.filter((x) => !(x.serviceId === svc._id && x.variantKey === v.key)) : [...p, { serviceId: svc._id, variantKey: v.key }]); setSlotStart(""); }} className={`flex min-h-12 items-center justify-between rounded-xl border px-3 text-left text-sm ${picked ? "border-slate-900 bg-slate-50 font-medium" : ""}`}>
                        <span>{svc.name} · {v.name} ({v.durationMinutes} min)</span><span>₹{v.price}</span>
                      </button>
                    );
                  });
                }
                const picked = selected.some((s) => s.serviceId === svc._id);
                return (
                  <button key={svc._id} type="button" onClick={() => { setSelected((p) => picked ? p.filter((x) => x.serviceId !== svc._id) : [...p, { serviceId: svc._id }]); setSlotStart(""); }} className={`flex min-h-12 items-center justify-between rounded-xl border px-3 text-left text-sm ${picked ? "border-slate-900 bg-slate-50 font-medium" : ""}`}>
                    <span>{svc.name} ({svc.durationMinutes} min)</span><span>₹{svc.price}</span>
                  </button>
                );
              })}
            </div>
          </section>

          <section className="grid gap-3 sm:grid-cols-2">
            <label className="text-sm">2. Date<input type="date" value={date} onChange={(e) => { setDate(e.target.value); setSlotStart(""); }} className="mt-1 min-h-11 w-full rounded-lg border px-3" /></label>
            <label className="text-sm">Stylist<select value={stylistId} onChange={(e) => { setStylistId(e.target.value); setSlotStart(""); }} className="mt-1 min-h-11 w-full rounded-lg border px-3"><option value="">Anyone available</option>{shop.stylists.map((st: any) => <option key={st._id} value={st._id}>{st.displayName}</option>)}</select></label>
          </section>

          {selected.length > 0 && (
            <section className="space-y-2">
              <h2 className="text-sm font-semibold">3. Choose a free time</h2>
              <div className="grid grid-cols-3 gap-2">
                {(slotsQ.data ?? []).map((slot) => (
                  <button key={`${slot.startAt}-${slot.stylistProfileId}`} type="button" onClick={() => setSlotStart(slot.startAt)} className={`min-h-12 rounded-lg border p-2 text-xs ${slotStart === slot.startAt ? "border-slate-900 bg-slate-900 text-white" : ""}`}>
                    {new Date(slot.startAt).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: true, timeZone: shop.timezone })}
                    <div className="opacity-70">{slot.stylistName}</div>
                  </button>
                ))}
              </div>
              {slotsQ.data?.length === 0 && <p className="text-xs text-slate-500">No free times on this day. Try another date.</p>}
            </section>
          )}

          <section className="space-y-2">
            <h2 className="text-sm font-semibold">4. Your details</h2>
            <input required placeholder="Your name" value={name} onChange={(e) => setName(e.target.value)} className="min-h-11 w-full rounded-lg border px-3 text-sm" />
            <input required placeholder="Mobile number" value={phone} onChange={(e) => setPhone(e.target.value)} className="min-h-11 w-full rounded-lg border px-3 text-sm" />
          </section>

          {error && <p className="rounded-lg bg-rose-50 p-2.5 text-sm text-rose-700">{error}</p>}

          <button type="submit" disabled={bookMut.isPending || !slotStart || selected.length === 0} className="min-h-12 w-full rounded-xl text-sm font-semibold text-white disabled:opacity-50" style={{ backgroundColor: accent }}>
            {bookMut.isPending ? "Confirming…" : "Confirm Booking (Pay at Salon)"}
          </button>
          <p className="text-center text-xs text-slate-500">
            By booking, you agree that {shop.shopName} may use your name and phone number to confirm and remind you about this appointment. {shop.cancellationPolicyText}
          </p>
        </form>
      )}
    </main>
  );
}
