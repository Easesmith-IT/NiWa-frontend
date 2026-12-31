"use client";

import { useEffect, useState } from "react";
import { CalendarDays, Phone, Bike } from "lucide-react";
import MyBookings from "./my-bookings";

type Shop = {
  shopName: string;
  logo?: string; banner?: string; headline?: string; color?: string; paused?: boolean;
  whatsappNumber: string;
  terms: string;
  models: {
    modelKey: string; category?: string; description?: string; photos?: string[];
    name: string; photo: string; dailyRate: number; deposit: number;
    available?: boolean; rent?: number; total?: number;
  }[];
};

export default function Catalogue({ endpoint }: { endpoint: string }) {
  const [shop, setShop] = useState<Shop>();
  const [error, setError] = useState("");
  const [category, setCategory] = useState("");
  const [detail, setDetail] = useState("");
  const [photo, setPhoto] = useState("");
  const [choice, setChoice] = useState<Shop["models"][number]>();
  useEffect(() => {
    const follow = () => {
      setDetail(window.location.hash.startsWith("#vehicle-") ? window.location.hash.slice(9) : "");
      setPhoto("");
    };
    follow();
    window.addEventListener("hashchange", follow);
    return () => window.removeEventListener("hashchange", follow);
  }, []);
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
  const categories = Array.from(new Set(shop.models.map(m => m.category || "Other")));
  const selected = shop.models.find(m => m.modelKey === detail);
  const accent = shop.color || "#065f46";
  const [r, g, b] = accent.slice(1).match(/../g)!.map(x => parseInt(x, 16) / 255)
    .map(x => x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4);
  const brand = { backgroundColor: accent, color: r * .2126 + g * .7152 + b * .0722 > .179 ? "#000" : "#fff" };
  return <main className="min-h-screen bg-stone-50 pb-8 text-slate-950">
    <nav className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-4">
      <div className="flex min-w-0 items-center gap-3 text-lg font-bold tracking-tight">
        {shop.logo ? <picture><img className="h-12 w-12 object-contain" referrerPolicy="no-referrer" src={shop.logo} alt="" /></picture>
          : <Bike aria-hidden className="shrink-0" color={accent} size={32} />}
        <span className="break-words">{shop.shopName}</span>
      </div>
      <a href={"tel:+" + shop.whatsappNumber} className="flex shrink-0 items-center gap-2 rounded-full border border-slate-300 bg-white px-4 py-3 font-semibold">
        <Phone aria-hidden size={17} /> Call shop
      </a>
    </nav>
    <header className="relative isolate overflow-hidden bg-emerald-950 text-white">
      {shop.banner && <picture><img className="absolute inset-0 -z-20 h-full w-full object-cover" src={shop.banner} alt="" referrerPolicy="no-referrer" /></picture>}
      <div className="absolute inset-0 -z-10 bg-gradient-to-r from-black/80 via-black/50 to-black/20" />
      <div className="mx-auto max-w-6xl space-y-4 px-5 pb-20 pt-12 sm:py-24">
        <h1 className="max-w-2xl text-4xl font-bold leading-tight tracking-tight sm:text-6xl">{shop.headline || "Find your ride"}</h1>
        <p>Choose your dates to see available vehicles and prices.</p>
      </div>
    </header>
    <div className="relative mx-auto -mt-8 max-w-6xl space-y-6 px-5">
        <form id="dates" className="grid items-end gap-4 rounded-2xl border bg-white p-5 shadow-sm md:grid-cols-3" onSubmit={e => {
          e.preventDefault();
          const form = new FormData(e.currentTarget);
          const start = String(form.get("start")), end = String(form.get("end"));
          if (new Date(start).getTime() <= Date.now()) return setError("Choose a future pickup.");
          if (new Date(start) >= new Date(end)) return setError("Choose a return time after pickup.");
          setEdited(false);
          setDates({ start, end });
        }} onChange={() => { setError(""); setEdited(true); setChoice(undefined); }}>
          {(["start", "end"] as const).map(key => <label key={key} className="min-w-0 text-sm font-semibold">
            {key === "start" ? "Pickup" : "Return"}
            <input name={key} type="datetime-local" required defaultValue={dates?.[key]}
              className="mt-2 block w-full min-w-0 rounded-lg border bg-stone-50 p-3 text-base font-normal text-slate-900" />
          </label>)}
          <button style={brand} className="flex min-h-12 items-center justify-center gap-2 rounded-lg bg-emerald-800 p-3 font-semibold text-white"><CalendarDays aria-hidden size={20} />Check availability</button>
        </form>
        {error && <p role="alert">{error}</p>}
      <MyBookings endpoint={endpoint} choice={choice && dates && !edited ? { ...choice, ...dates } : undefined} clear={() => setChoice(undefined)} />
      {shop.paused && <p role="status">New bookings are paused. You can still manage existing bookings.</p>}
      <div id="vehicles" className="flex flex-wrap items-center justify-between gap-3">
        {selected ? <a href="#vehicles" className="py-3 font-semibold underline">← All vehicles</a>
          : <h2 className="text-2xl font-bold tracking-tight">Choose a vehicle</h2>}
        {!selected && categories.length > 1 && <div className="flex flex-wrap gap-2">
          {["", ...categories].map(c => <button key={c} aria-pressed={category === c}
            onClick={() => setCategory(c)} style={category === c ? brand : undefined}
            className="rounded-full border bg-white px-5 py-3 text-sm font-semibold">{c || "All vehicles"}</button>)}
        </div>}
      </div>
      <div className={selected ? "" : "grid gap-5 sm:grid-cols-2"}>
        {(selected ? [selected] : shop.models.filter(m => !category || (m.category || "Other") === category)).map(m =>
          <article id={"vehicle-" + m.modelKey} key={m.modelKey} className={"scroll-mt-20 overflow-hidden rounded-2xl border bg-white " + (selected ? "md:grid md:grid-cols-2" : "")}>
          <div>
            <a href={"#vehicle-" + m.modelKey}>
              <picture><img width={560} height={208} src={selected && photo || m.photo} alt={m.name} referrerPolicy="no-referrer" className={"w-full object-contain p-3 " + (selected ? "h-72" : "h-52")} /></picture>
            </a>
            {selected && !!m.photos?.length && <div className="flex gap-2 overflow-auto p-3">
              {[m.photo, ...m.photos].map((src, i) => <button key={i} onClick={() => setPhoto(src)}
                className="shrink-0 rounded-lg border-2 p-1" style={{ borderColor: src === (photo || m.photo) ? accent : undefined }}>
                <picture><img width={82} height={60} className="h-16 object-contain" src={src} referrerPolicy="no-referrer" alt={"Photo " + (i + 1)} /></picture>
              </button>)}
            </div>}
          </div>
          <div className="space-y-2 p-5">
            {m.category && <p className="text-xs font-semibold uppercase tracking-widest text-slate-600">{m.category}</p>}
            <h3 className="text-xl font-bold">{m.name}</h3>
            {selected ? <p className="whitespace-pre-line">{m.description}</p>
              : <a className="inline-block py-2 underline" href={"#vehicle-" + m.modelKey}>View details &amp; photos</a>}
            {selected && (!dates || edited) && <a href="#dates" className="block py-3 font-semibold underline">Choose pickup and return</a>}
            <p><strong className="text-xl">₹{m.dailyRate}</strong> per 24 hours · ₹{m.deposit} refundable deposit</p>
            {dates && !edited && !shop.paused && (m.available ? <>
              <p>Rent ₹{m.rent} · Total with deposit ₹{m.total}</p>
              <p className="text-sm">The shop must confirm your request. No vehicle is held yet.</p>
              <button onClick={() => { setChoice(m); window.location.hash = "account"; }}
                style={brand} className="mr-3 rounded-lg px-4 py-3 font-semibold">Request booking</button>
              <a className="inline-block py-3 font-semibold underline"
                href={"https://wa.me/" + shop.whatsappNumber + "?text=" + encodeURIComponent(
                  "I would like to rent " + m.name + " from " + dates.start.replace("T", " ") + " to " + dates.end.replace("T", " ") + " (" + Intl.DateTimeFormat().resolvedOptions().timeZone + ")" + ". Please confirm availability."
                )}>Request on WhatsApp</a>
            </> : <p>Unavailable for these dates. Try another time.</p>)}
          </div>
        </article>)}
      </div>
      {!shop.models.length && <p>No vehicles listed.</p>}
      <h2 className="font-semibold">Rental terms</h2><p>Each started 24-hour period counts as one day. Times are shown in your local time zone.</p><p className="whitespace-pre-line">{shop.terms}</p>
      <a className="underline" href={"tel:+" + shop.whatsappNumber}>Call +{shop.whatsappNumber}</a>
    </div>
  </main>;
}
