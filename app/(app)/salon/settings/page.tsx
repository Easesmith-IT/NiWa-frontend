"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { salonApi } from "../../../../features/salon/salon-api";
import { useWorkspace } from "../../../../lib/workspace/workspace-context";

export default function SalonSettingsPage() {
  const { activeWorkspaceId } = useWorkspace();
  const qc = useQueryClient();
  const [openingTime, setOpeningTime] = useState("09:00");
  const [closingTime, setClosingTime] = useState("20:00");
  const [chairCount, setChairCount] = useState("2");
  const [confirmEnabled, setConfirmEnabled] = useState(false);
  const [cancelEnabled, setCancelEnabled] = useState(false);
  const [reminder2hEnabled, setReminder2hEnabled] = useState(false);
  const [shopName, setShopName] = useState("");
  const [shopLink, setShopLink] = useState("");
  const [headline, setHeadline] = useState("");
  const [primaryColor, setPrimaryColor] = useState("#0f172a");
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  const q = useQuery({
    queryKey: ["salon-settings", activeWorkspaceId],
    enabled: Boolean(activeWorkspaceId),
    queryFn: salonApi.getSettings,
  });

  useEffect(() => {
    const s = q.data?.settings;
    if (!s) return;
    setOpeningTime(s.openingTime);
    setClosingTime(s.closingTime);
    setChairCount(String(s.chairCount));
    setConfirmEnabled(s.reminders.confirmationEnabled);
    setCancelEnabled(s.reminders.cancelEnabled);
    setReminder2hEnabled(s.reminders.reminder2hEnabled);
    setShopName(s.publicBooking.shopName || "");
    setShopLink(s.publicBooking.shopLink || "");
    setHeadline(s.publicBooking.branding?.headline || "");
    setPrimaryColor(s.publicBooking.branding?.primaryColor || "#0f172a");
  }, [q.data?.settings]);

  const saveMut = useMutation({
    mutationFn: () =>
      salonApi.saveSettings({
        openingTime,
        closingTime,
        chairCount: Number(chairCount),
        reminders: { confirmationEnabled: confirmEnabled, cancelEnabled, reminder2hEnabled },
      }),
    onSuccess: () => { setMsg("Shop settings saved."); setErr(""); qc.invalidateQueries({ queryKey: ["salon-settings", activeWorkspaceId] }); },
    onError: (e: any) => setErr(e?.response?.data?.message || "Could not save settings."),
  });

  const savePubMut = useMutation({
    mutationFn: () =>
      salonApi.savePublicBooking({
        shopName: shopName.trim(),
        shopLink: shopLink.trim() || null,
        branding: { headline: headline.trim(), primaryColor },
      }),
    onSuccess: () => { setMsg("Online booking link saved."); setErr(""); qc.invalidateQueries({ queryKey: ["salon-settings", activeWorkspaceId] }); },
    onError: (e: any) => setErr(e?.response?.data?.message || "Could not save booking page."),
  });

  const pubActionMut = useMutation({
    mutationFn: (action: "publish" | "pause" | "unpublish") => salonApi.setPublicState(action),
    onSuccess: () => { setMsg("Online booking status updated."); setErr(""); qc.invalidateQueries({ queryKey: ["salon-settings", activeWorkspaceId] }); },
    onError: (e: any) => setErr(e?.response?.data?.message || "Could not update status."),
  });

  const pub = q.data?.settings?.publicBooking;

  return (
    <div className="mx-auto max-w-4xl space-y-6 p-4 md:p-6">
      <h1 className="text-2xl font-semibold">Salon Settings &amp; Online Booking</h1>
      {err && <div className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">{err}</div>}
      {msg && <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">{msg}</div>}

      <form onSubmit={(e: FormEvent) => { e.preventDefault(); saveMut.mutate(); }} className="grid gap-4 rounded-xl border bg-white p-5 sm:grid-cols-3">
        <h2 className="text-base font-semibold sm:col-span-3">Shop Hours &amp; Chairs</h2>
        <label className="text-sm">Opening time<input type="time" value={openingTime} onChange={(e) => setOpeningTime(e.target.value)} className="mt-1 min-h-11 w-full rounded-lg border px-3" /></label>
        <label className="text-sm">Closing time<input type="time" value={closingTime} onChange={(e) => setClosingTime(e.target.value)} className="mt-1 min-h-11 w-full rounded-lg border px-3" /></label>
        <label className="text-sm">Usable chairs<input type="number" min={1} value={chairCount} onChange={(e) => setChairCount(e.target.value)} className="mt-1 min-h-11 w-full rounded-lg border px-3" /></label>
        <div className="flex flex-wrap gap-4 sm:col-span-3 text-sm">
          <label className="flex items-center gap-2"><input type="checkbox" checked={confirmEnabled} onChange={(e) => setConfirmEnabled(e.target.checked)} /> WhatsApp confirmation</label>
          <label className="flex items-center gap-2"><input type="checkbox" checked={cancelEnabled} onChange={(e) => setCancelEnabled(e.target.checked)} /> WhatsApp cancellation</label>
          <label className="flex items-center gap-2"><input type="checkbox" checked={reminder2hEnabled} onChange={(e) => setReminder2hEnabled(e.target.checked)} /> 2-hour reminder</label>
        </div>
        <button type="submit" disabled={saveMut.isPending} className="min-h-11 rounded-lg bg-slate-900 px-4 text-sm font-medium text-white sm:col-span-3">Save Shop Settings</button>
      </form>

      <form onSubmit={(e: FormEvent) => { e.preventDefault(); savePubMut.mutate(); }} className="grid gap-4 rounded-xl border bg-white p-5 sm:grid-cols-2">
        <div className="flex flex-wrap items-center justify-between gap-2 sm:col-span-2">
          <h2 className="text-base font-semibold">Online Booking Page (Pay at counter)</h2>
          <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium">{pub?.published ? (pub.bookingsPaused ? "Paused" : "Live") : "Hidden"}</span>
        </div>
        <label className="text-sm">Salon name<input required value={shopName} onChange={(e) => setShopName(e.target.value)} className="mt-1 min-h-11 w-full rounded-lg border px-3" /></label>
        <label className="text-sm">Booking link slug<input placeholder="e.g. glow-salon" value={shopLink} onChange={(e) => setShopLink(e.target.value.toLowerCase())} className="mt-1 min-h-11 w-full rounded-lg border px-3" /><span className="text-xs text-slate-500">Changing your booking link stops old shared links from working.</span></label>
        <label className="text-sm">Short headline<input value={headline} onChange={(e) => setHeadline(e.target.value)} className="mt-1 min-h-11 w-full rounded-lg border px-3" /></label>
        <label className="text-sm">Button color<input type="color" value={primaryColor} onChange={(e) => setPrimaryColor(e.target.value)} className="mt-1 min-h-11 w-full rounded-lg border p-1" /></label>
        <div className="flex flex-wrap gap-2 sm:col-span-2">
          <button type="submit" disabled={savePubMut.isPending} className="min-h-11 rounded-lg bg-slate-900 px-4 text-sm font-medium text-white">Save Link</button>
          <button type="button" onClick={() => pubActionMut.mutate("publish")} className="min-h-11 rounded-lg bg-emerald-700 px-4 text-sm font-medium text-white">Publish</button>
          <button type="button" onClick={() => pubActionMut.mutate("pause")} className="min-h-11 rounded-lg border px-4 text-sm font-medium">Pause</button>
          <button type="button" onClick={() => pubActionMut.mutate("unpublish")} className="min-h-11 rounded-lg border px-4 text-sm font-medium text-rose-700">Hide</button>
          {pub?.shopLink && pub.published && (
            <Link href={`/book/${pub.shopLink}`} target="_blank" className="inline-flex min-h-11 items-center rounded-lg border px-4 text-sm font-medium underline">Open /book/{pub.shopLink}</Link>
          )}
        </div>
      </form>
    </div>
  );
}
