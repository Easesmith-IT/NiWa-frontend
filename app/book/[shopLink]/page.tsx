"use client";

import { useParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { CalendarDays, Check, CheckCircle2, Clock, Scissors, User } from "lucide-react";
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
  const [idempotencyKey, setIdempotencyKey] = useState(() =>
    typeof crypto !== "undefined" ? crypto.randomUUID() : `bk-${Date.now()}-${Math.random().toString(36).slice(2)}`,
  );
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
    onError: (e: any) => setError(e?.response?.data?.message || "Could not book this time. Please pick another time."),
  });

  if (pageQ.isLoading) return <main className="p-10 text-center text-sm font-medium text-muted-foreground">Loading booking page…</main>;
  if (pageQ.isError || !pageQ.data) return <main className="p-10 text-center text-sm font-medium text-muted-foreground">This booking page is not available right now.</main>;

  const shop = pageQ.data;
  const accent = shop.branding?.primaryColor || "#176B4D";

  if (confirmed) {
    return (
      <main className="mx-auto max-w-md space-y-4 p-6 text-center">
        <div className="space-y-4 rounded-3xl border-2 border-success-border bg-surface p-7 text-foreground shadow-modal">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-success-soft text-success">
            <CheckCircle2 className="h-10 w-10" />
          </div>
          <h1 className="text-2xl font-extrabold text-success">Booked!</h1>
          <p className="text-sm font-medium text-foreground-secondary">{shop.shopName} · #{confirmed.appointmentNumber}</p>
          <div className="rounded-2xl bg-surface-secondary p-4">
            <p className="text-lg font-bold text-foreground">
              {new Date(confirmed.startAt).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: shop.timezone })}
            </p>
            {confirmed.assignedMemberName && <p className="mt-1 text-sm text-foreground-secondary">With {confirmed.assignedMemberName}</p>}
          </div>
          <p className="text-xs text-muted-foreground">Pay when you visit the shop. Call us to change or cancel.</p>
          <button
            type="button"
            onClick={() => {
              setConfirmed(null);
              setSelected([]);
              setSlotStart("");
              setIdempotencyKey(typeof crypto !== "undefined" ? crypto.randomUUID() : `bk-${Date.now()}-${Math.random().toString(36).slice(2)}`);
            }}
            className="min-h-12 w-full rounded-xl border border-border bg-surface-secondary text-sm font-bold text-foreground"
          >
            Book Another Time
          </button>
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-lg space-y-5 p-4 md:p-6">
      <header className="rounded-3xl p-6 text-white shadow-subtle" style={{ backgroundColor: accent }}>
        <h1 className="text-2xl font-extrabold">{shop.shopName}</h1>
        <p className="mt-1 text-sm opacity-95">{shop.branding?.headline || "Book your time online. Pay at the shop."}</p>
      </header>

      {shop.paused ? (
        <div className="rounded-2xl border-2 border-warning-border bg-warning-soft p-5 text-center text-sm font-bold text-warning">
          Online bookings are paused right now. Please call the salon.
        </div>
      ) : (
        <form onSubmit={(e: FormEvent) => { e.preventDefault(); bookMut.mutate(); }} className="space-y-5 rounded-3xl border border-border bg-surface p-5 text-foreground shadow-subtle">
          <section className="space-y-2.5">
            <h2 className="flex items-center gap-2 text-base font-bold text-foreground">
              <span className="inline-flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold text-white" style={{ backgroundColor: accent }}>1</span>
              <Scissors className="h-4 w-4" /> Choose service
            </h2>
            <div className="grid gap-2">
              {shop.services.map((svc: any) => {
                const vars = (svc.variants || []).filter((v: any) => v.isActive);
                if (vars.length > 0) {
                  return vars.map((v: any) => {
                    const picked = selected.some((s) => s.serviceId === svc._id && s.variantKey === v.key);
                    return (
                      <button
                        key={`${svc._id}:${v.key}`}
                        type="button"
                        onClick={() => {
                          setSelected((p) => picked ? p.filter((x) => !(x.serviceId === svc._id && x.variantKey === v.key)) : [...p, { serviceId: svc._id, variantKey: v.key }]);
                          setSlotStart("");
                        }}
                        className={`flex min-h-14 items-center justify-between rounded-2xl border-2 px-4 text-left text-sm font-semibold ${picked ? "border-primary bg-primary-soft text-foreground" : "border-border bg-surface-secondary text-foreground hover:bg-surface-hover"}`}
                      >
                        <span className="flex items-center gap-2">
                          {picked && <Check className="h-4 w-4 text-primary" />}
                          {svc.name} · {v.name} <span className="text-xs font-normal text-muted-foreground">({v.durationMinutes}m)</span>
                        </span>
                        <span className="text-base font-extrabold">₹{v.price}</span>
                      </button>
                    );
                  });
                }
                const picked = selected.some((s) => s.serviceId === svc._id);
                return (
                  <button
                    key={svc._id}
                    type="button"
                    onClick={() => {
                      setSelected((p) => picked ? p.filter((x) => x.serviceId !== svc._id) : [...p, { serviceId: svc._id }]);
                      setSlotStart("");
                    }}
                    className={`flex min-h-14 items-center justify-between rounded-2xl border-2 px-4 text-left text-sm font-semibold ${picked ? "border-primary bg-primary-soft text-foreground" : "border-border bg-surface-secondary text-foreground hover:bg-surface-hover"}`}
                  >
                    <span className="flex items-center gap-2">
                      {picked && <Check className="h-4 w-4 text-primary" />}
                      {svc.name} <span className="text-xs font-normal text-muted-foreground">({svc.durationMinutes}m)</span>
                    </span>
                    <span className="text-base font-extrabold">₹{svc.price}</span>
                  </button>
                );
              })}
            </div>
          </section>

          <section className="space-y-2.5">
            <h2 className="flex items-center gap-2 text-base font-bold text-foreground">
              <span className="inline-flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold text-white" style={{ backgroundColor: accent }}>2</span>
              <CalendarDays className="h-4 w-4" /> Pick day &amp; stylist
            </h2>
            <div className="grid gap-3 sm:grid-cols-2">
              <input type="date" aria-label="Pick date" value={date} onChange={(e) => { setDate(e.target.value); setSlotStart(""); }} className="min-h-12 w-full rounded-xl border border-input bg-surface-secondary px-3 text-sm font-semibold text-foreground" />
              <select aria-label="Pick stylist" value={stylistId} onChange={(e) => { setStylistId(e.target.value); setSlotStart(""); }} className="min-h-12 w-full rounded-xl border border-input bg-surface-secondary px-3 text-sm font-semibold text-foreground">
                <option value="">Any stylist (fastest)</option>
                {shop.stylists.map((st: any) => <option key={st._id} value={st._id}>{st.displayName}</option>)}
              </select>
            </div>
          </section>

          {selected.length > 0 && (
            <section className="space-y-2.5">
              <h2 className="flex items-center gap-2 text-base font-bold text-foreground">
                <span className="inline-flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold text-white" style={{ backgroundColor: accent }}>3</span>
                <Clock className="h-4 w-4" /> Tap a free time
              </h2>
              <div className="grid grid-cols-3 gap-2">
                {(slotsQ.data ?? []).map((slot) => (
                  <button
                    key={`${slot.startAt}-${slot.stylistProfileId}`}
                    type="button"
                    onClick={() => setSlotStart(slot.startAt)}
                    className={`min-h-14 rounded-xl border-2 p-2 text-xs font-bold ${slotStart === slot.startAt ? "border-transparent text-white" : "border-border bg-surface-secondary text-foreground hover:bg-surface-hover"}`}
                    style={slotStart === slot.startAt ? { backgroundColor: accent } : undefined}
                  >
                    {new Date(slot.startAt).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: true, timeZone: shop.timezone })}
                    <div className="font-normal opacity-80">{slot.stylistName}</div>
                  </button>
                ))}
              </div>
              {slotsQ.data?.length === 0 && (
                <p className="rounded-xl bg-warning-soft p-3 text-xs font-semibold text-warning">No free times on this day. Try another date.</p>
              )}
            </section>
          )}

          <section className="space-y-2.5">
            <h2 className="flex items-center gap-2 text-base font-bold text-foreground">
              <span className="inline-flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold text-white" style={{ backgroundColor: accent }}>4</span>
              <User className="h-4 w-4" /> Your name &amp; mobile
            </h2>
            <input required placeholder="Your name" value={name} onChange={(e) => setName(e.target.value)} className="min-h-12 w-full rounded-xl border border-input bg-surface-secondary px-3 text-sm text-foreground placeholder:text-muted-foreground" />
            <input required placeholder="10-digit mobile (like 9876543210)" value={phone} onChange={(e) => setPhone(e.target.value)} className="min-h-12 w-full rounded-xl border border-input bg-surface-secondary px-3 text-sm text-foreground placeholder:text-muted-foreground" />
          </section>

          {error && <p className="rounded-xl border border-danger-border bg-danger-soft p-3 text-sm font-bold text-danger">{error}</p>}

          <button type="submit" disabled={bookMut.isPending || !slotStart || selected.length === 0} className="min-h-14 w-full rounded-2xl text-base font-extrabold text-white shadow-subtle disabled:opacity-50" style={{ backgroundColor: accent }}>
            {bookMut.isPending ? "Booking…" : "Confirm Booking (Pay at Shop)"}
          </button>
          <p className="text-center text-xs text-muted-foreground">
            {shop.shopName} will use your name and phone number to confirm your visit. {shop.cancellationPolicyText}
          </p>
        </form>
      )}
    </main>
  );
}
