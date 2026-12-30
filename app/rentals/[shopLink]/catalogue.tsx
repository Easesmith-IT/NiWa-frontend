"use client";

import { useEffect, useState } from "react";
import MyBookings from "./my-bookings";

type Shop = {
  shopName: string;
  whatsappNumber: string;
  terms: string;
  models: {
    name: string; photo: string; dailyRate: number; deposit: number;
    available?: boolean; rent?: number; total?: number;
  }[];
};

export default function Catalogue({ endpoint }: { endpoint: string }) {
  const [shop, setShop] = useState<Shop>();
  const [error, setError] = useState("");
  const [edited, setEdited] = useState(false);
  const [dates, setDates] = useState<{ start: string; end: string }>();
  useEffect(() => {
    const controller = new AbortController();
    const url = new URL(endpoint);
    if (dates) for (const [key, value] of Object.entries(dates)) url.searchParams.set(key, new Date(value).toISOString());
    setShop(undefined);
    setError("");
    fetch(url, { credentials: "omit", cache: "no-store", signal: controller.signal })
      .then(async response => {
        if (!response.ok) throw new Error();
        const { data } = await response.json();
        if (!controller.signal.aborted) setShop(data);
      }).catch(() => {
        if (!controller.signal.aborted) setError("This rental page is unavailable. Please try again later.");
      });
    const restore = (e: PageTransitionEvent) => { if (e.persisted) window.location.reload(); };
    window.addEventListener("pageshow", restore);
    return () => { controller.abort(); window.removeEventListener("pageshow", restore); };
  }, [endpoint, dates]);
  if (!shop) return <p className="p-8" role="status">{error || "Loading vehicles…"}</p>;
  return <main className="min-h-screen bg-stone-50 text-slate-900">
    <header className="bg-emerald-950 text-white">
      <div className="mx-auto max-w-5xl space-y-4 px-5 py-9">
        <h1 className="text-3xl font-bold">{shop.shopName}</h1>
        <p>Choose pickup and return times in your local time zone. The shop confirms your booking.</p>
        <form className="grid items-end gap-3 sm:grid-cols-3" onSubmit={e => {
          e.preventDefault();
          const form = new FormData(e.currentTarget);
          const start = String(form.get("start")), end = String(form.get("end"));
          if (new Date(start).getTime() <= Date.now()) return setError("Choose a future pickup.");
          if (new Date(start) >= new Date(end)) return setError("Choose a return time after pickup.");
          setEdited(false);
          setDates({ start, end });
        }} onChange={() => { setError(""); setEdited(true); }}>
          {(["start", "end"] as const).map(key => <label key={key}>
            {key === "start" ? "Pickup" : "Return"}
            <input name={key} type="datetime-local" required defaultValue={dates?.[key]}
              className="mt-1 block w-full rounded-lg bg-white p-3 text-slate-900" />
          </label>)}
          <button className="rounded-lg bg-emerald-200 p-3 font-semibold text-emerald-950">Check availability</button>
        </form>
        {error && <p role="alert">{error}</p>}
      </div>
    </header>
    <div className="mx-auto max-w-5xl space-y-6 px-5 py-7">
      <MyBookings endpoint={endpoint} />
      <div className="grid gap-5 sm:grid-cols-2">
        {shop.models.map((m, index) => <article key={index} className="overflow-hidden rounded-2xl border bg-white">
          <picture><img width={560} height={208} src={m.photo} alt={m.name} referrerPolicy="no-referrer" className="h-52 w-full object-contain" /></picture>
          <div className="space-y-2 p-5">
            <h2 className="text-xl font-semibold">{m.name}</h2>
            <p>₹{m.dailyRate} per started 24 hours · ₹{m.deposit} refundable deposit</p>
            {dates && !edited && (m.available ? <>
              <p>Rent ₹{m.rent} · Total with deposit ₹{m.total}</p>
              <p className="text-sm">Sending a message does not reserve a vehicle. Wait for the shop to confirm.</p>
              <a className="inline-block rounded-lg bg-emerald-800 px-4 py-3 font-medium text-white"
                href={"https://wa.me/" + shop.whatsappNumber + "?text=" + encodeURIComponent(
                  "I would like to rent " + m.name + " from " + new Date(dates.start).toISOString() + " to " + new Date(dates.end).toISOString() + ". Please confirm availability."
                )}>Request on WhatsApp</a>
            </> : <p>Unavailable for these dates. Try another time.</p>)}
          </div>
        </article>)}
      </div>
      {!shop.models.length && <p>No vehicles listed.</p>}
      <h2 className="font-semibold">Rental terms</h2><p className="whitespace-pre-line">{shop.terms}</p>
      <a className="underline" href={"tel:+" + shop.whatsappNumber}>Call +{shop.whatsappNumber}</a>
    </div>
  </main>;
}
