"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  CheckCircle2,
  Copy,
  ExternalLink,
  EyeOff,
  Globe,
  Minus,
  PauseCircle,
  PlayCircle,
  Plus,
  Store,
} from "lucide-react";
import { ConfirmDialog } from "../../../../components/shared/ConfirmDialog";
import { salonApi } from "../../../../features/salon/salon-api";
import { SalonToast, type SalonFeedback } from "../../../../features/salon/salon-feedback";
import { useWorkspace } from "../../../../lib/workspace/workspace-context";

const COLOR_PRESETS = ["#176B4D", "#2563EB", "#7C3AED", "#DB2777", "#D97706", "#0F172A"];

export default function SalonSettingsPage() {
  const { activeWorkspaceId } = useWorkspace();
  const qc = useQueryClient();
  const [openingTime, setOpeningTime] = useState("09:00");
  const [closingTime, setClosingTime] = useState("20:00");
  const [chairCount, setChairCount] = useState(2);
  const [confirmEnabled, setConfirmEnabled] = useState(false);
  const [cancelEnabled, setCancelEnabled] = useState(false);
  const [reminder2hEnabled, setReminder2hEnabled] = useState(false);
  const [shopName, setShopName] = useState("");
  const [shopLink, setShopLink] = useState("");
  const [headline, setHeadline] = useState("");
  const [primaryColor, setPrimaryColor] = useState("#176B4D");
  const [feedback, setFeedback] = useState<SalonFeedback | null>(null);
  const [confirmHide, setConfirmHide] = useState(false);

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
    setChairCount(s.chairCount);
    setConfirmEnabled(s.reminders.confirmationEnabled);
    setCancelEnabled(s.reminders.cancelEnabled);
    setReminder2hEnabled(s.reminders.reminder2hEnabled);
    setShopName(s.publicBooking.shopName || "");
    setShopLink(s.publicBooking.shopLink || "");
    setHeadline(s.publicBooking.branding?.headline || "");
    setPrimaryColor(s.publicBooking.branding?.primaryColor || "#176B4D");
  }, [q.data?.settings]);

  const saveMut = useMutation({
    mutationFn: () =>
      salonApi.saveSettings({
        openingTime,
        closingTime,
        chairCount: Math.max(1, chairCount),
        reminders: { confirmationEnabled: confirmEnabled, cancelEnabled, reminder2hEnabled },
      }),
    onSuccess: () => {
      setFeedback({ text: "Shop hours & chairs saved!", tone: "success" });
      qc.invalidateQueries({ queryKey: ["salon-settings", activeWorkspaceId] });
    },
    onError: (e: any) =>
      setFeedback({ text: e?.response?.data?.message || "Could not save shop settings.", tone: "error" }),
  });

  const savePubMut = useMutation({
    mutationFn: () =>
      salonApi.savePublicBooking({
        shopName: shopName.trim(),
        shopLink: shopLink.trim() || null,
        branding: { headline: headline.trim(), primaryColor },
      }),
    onSuccess: () => {
      setFeedback({ text: "Online booking page details saved!", tone: "success" });
      qc.invalidateQueries({ queryKey: ["salon-settings", activeWorkspaceId] });
    },
    onError: (e: any) =>
      setFeedback({ text: e?.response?.data?.message || "Could not save booking link.", tone: "error" }),
  });

  const pubActionMut = useMutation({
    mutationFn: (action: "publish" | "pause" | "unpublish") => salonApi.setPublicState(action),
    onSuccess: (_data, action) => {
      const text =
        action === "publish"
          ? "Your booking page is now LIVE!"
          : action === "pause"
            ? "Online bookings paused."
            : "Booking page is now hidden.";
      setFeedback({ text, tone: action === "publish" ? "success" : "warning" });
      qc.invalidateQueries({ queryKey: ["salon-settings", activeWorkspaceId] });
    },
    onError: (e: any) =>
      setFeedback({ text: e?.response?.data?.message || "Could not update status.", tone: "error" }),
  });

  const pub = q.data?.settings?.publicBooking;
  const readiness = q.data?.readiness;
  const fullUrl =
    typeof window !== "undefined" && pub?.shopLink ? `${window.location.origin}/book/${pub.shopLink}` : pub?.shopLink ? `/book/${pub.shopLink}` : "";

  const statusTone = pub?.published
    ? pub.bookingsPaused
      ? { label: "PAUSED — Taking a break", cls: "border-warning-border bg-warning-soft text-warning" }
      : { label: "LIVE — Customers can book online", cls: "border-success-border bg-success-soft text-success" }
    : { label: "HIDDEN — Only you can see this", cls: "border-border bg-surface-tertiary text-foreground-secondary" };

  return (
    <div className="mx-auto max-w-4xl space-y-5 p-4 md:p-6">
      <div className="rounded-2xl border border-primary-border bg-gradient-to-r from-primary-soft via-surface to-surface p-5">
        <h1 className="text-2xl font-bold text-foreground">Shop &amp; Online Link</h1>
        <p className="mt-1 text-sm text-foreground-secondary">Set your shop timing, number of chairs, and online booking link.</p>
      </div>

      {readiness && (
        <div className="grid gap-2 rounded-2xl border border-border bg-surface p-4 sm:grid-cols-3">
          <div className={`flex items-center gap-2 rounded-xl p-3 text-sm font-bold ${readiness.activeServices > 0 ? "bg-success-soft text-success" : "bg-warning-soft text-warning"}`}>
            <CheckCircle2 className="h-4 w-4" /> Services: {readiness.activeServices}
          </div>
          <div className={`flex items-center gap-2 rounded-xl p-3 text-sm font-bold ${readiness.activeStaff > 0 ? "bg-success-soft text-success" : "bg-warning-soft text-warning"}`}>
            <CheckCircle2 className="h-4 w-4" /> Stylists: {readiness.activeStaff}
          </div>
          <div className={`flex items-center gap-2 rounded-xl p-3 text-sm font-bold ${readiness.readyForCounter ? "bg-success-soft text-success" : "bg-warning-soft text-warning"}`}>
            <CheckCircle2 className="h-4 w-4" /> {readiness.readyForCounter ? "Ready for Customers" : "Setup Needed"}
          </div>
        </div>
      )}

      {/* Shop Hours & Chairs */}
      <form
        onSubmit={(e: FormEvent) => { e.preventDefault(); saveMut.mutate(); }}
        className="space-y-4 rounded-2xl border border-border bg-surface p-5 text-foreground"
      >
        <h2 className="flex items-center gap-2 text-lg font-bold text-foreground">
          <Store className="h-5 w-5 text-primary" /> 1. Shop Hours &amp; Chairs
        </h2>
        <div className="grid gap-4 sm:grid-cols-3">
          <label className="text-sm font-semibold text-foreground">
            Opens at
            <input type="time" value={openingTime} onChange={(e) => setOpeningTime(e.target.value)} className="mt-1 min-h-12 w-full rounded-xl border border-input bg-surface-secondary px-3 text-foreground" />
          </label>
          <label className="text-sm font-semibold text-foreground">
            Closes at
            <input type="time" value={closingTime} onChange={(e) => setClosingTime(e.target.value)} className="mt-1 min-h-12 w-full rounded-xl border border-input bg-surface-secondary px-3 text-foreground" />
          </label>
          <div className="text-sm font-semibold text-foreground">
            How many chairs?
            <div className="mt-1 flex items-center gap-2">
              <button type="button" onClick={() => setChairCount((c) => Math.max(1, c - 1))} aria-label="Decrease chairs" className="inline-flex min-h-12 min-w-12 items-center justify-center rounded-xl border border-border bg-surface-secondary text-foreground">
                <Minus className="h-4 w-4" />
              </button>
              <div className="flex min-h-12 flex-1 items-center justify-center rounded-xl border border-input bg-surface-secondary text-lg font-extrabold text-foreground">
                {chairCount}
              </div>
              <button type="button" onClick={() => setChairCount((c) => Math.min(200, c + 1))} aria-label="Increase chairs" className="inline-flex min-h-12 min-w-12 items-center justify-center rounded-xl border border-border bg-surface-secondary text-foreground">
                <Plus className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>

        <div className="space-y-2 rounded-xl border border-border bg-surface-secondary p-4">
          <p className="text-sm font-bold text-foreground">Auto WhatsApp Messages</p>
          <div className="grid gap-2 sm:grid-cols-3">
            <label className="flex min-h-11 items-center gap-2 rounded-lg border border-border bg-surface px-3 text-sm font-medium text-foreground">
              <input type="checkbox" checked={confirmEnabled} onChange={(e) => setConfirmEnabled(e.target.checked)} /> Booking confirmed
            </label>
            <label className="flex min-h-11 items-center gap-2 rounded-lg border border-border bg-surface px-3 text-sm font-medium text-foreground">
              <input type="checkbox" checked={cancelEnabled} onChange={(e) => setCancelEnabled(e.target.checked)} /> Booking cancelled
            </label>
            <label className="flex min-h-11 items-center gap-2 rounded-lg border border-border bg-surface px-3 text-sm font-medium text-foreground">
              <input type="checkbox" checked={reminder2hEnabled} onChange={(e) => setReminder2hEnabled(e.target.checked)} /> 2-hour reminder
            </label>
          </div>
        </div>

        <button type="submit" disabled={saveMut.isPending} className="min-h-12 w-full rounded-xl bg-primary text-base font-bold text-primary-foreground hover:bg-primary-hover">
          {saveMut.isPending ? "Saving…" : "Save Shop Settings"}
        </button>
      </form>

      {/* Online Booking Link */}
      <form
        onSubmit={(e: FormEvent) => { e.preventDefault(); savePubMut.mutate(); }}
        className="space-y-4 rounded-2xl border border-border bg-surface p-5 text-foreground"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-lg font-bold text-foreground">
            <Globe className="h-5 w-5 text-info" /> 2. Online Booking Link (Pay at Counter)
          </h2>
          <span className={`rounded-full border px-3 py-1 text-xs font-extrabold ${statusTone.cls}`}>{statusTone.label}</span>
        </div>

        {pub?.shopLink && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-info-border bg-info-soft p-3">
            <span className="truncate text-sm font-bold text-foreground">{fullUrl}</span>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(fullUrl);
                  setFeedback({ text: "Booking link copied!", tone: "success" });
                }}
                className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-border bg-surface px-3 text-xs font-bold text-foreground"
              >
                <Copy className="h-3.5 w-3.5" /> Copy
              </button>
              <a
                href={`https://wa.me/?text=${encodeURIComponent(`Book your appointment at ${pub.shopName || shopName || "our salon"}: ${fullUrl}`)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-[#25D366] px-3 text-xs font-bold text-slate-950"
              >
                WhatsApp
              </a>
              {pub.published && (
                <Link
                  href={`/book/${pub.shopLink}`}
                  target="_blank"
                  className="inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-primary px-3 text-xs font-bold text-primary-foreground"
                >
                  <ExternalLink className="h-3.5 w-3.5" /> Open
                </Link>
              )}
            </div>
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <label className="text-sm font-semibold text-foreground">
            Shop name shown online
            <input required value={shopName} onChange={(e) => setShopName(e.target.value)} className="mt-1 min-h-12 w-full rounded-xl border border-input bg-surface-secondary px-3 text-foreground" />
          </label>
          <label className="text-sm font-semibold text-foreground">
            Short link name
            <input placeholder="Example: glow-salon" value={shopLink} onChange={(e) => setShopLink(e.target.value.toLowerCase())} className="mt-1 min-h-12 w-full rounded-xl border border-input bg-surface-secondary px-3 text-foreground" />
          </label>
          <label className="text-sm font-semibold text-foreground">
            Welcome line
            <input placeholder="Example: Book your haircut online" value={headline} onChange={(e) => setHeadline(e.target.value)} className="mt-1 min-h-12 w-full rounded-xl border border-input bg-surface-secondary px-3 text-foreground" />
          </label>
          <div className="space-y-1.5 text-sm font-semibold text-foreground">
            Page color
            <div className="flex flex-wrap items-center gap-2 pt-1">
              {COLOR_PRESETS.map((c) => (
                <button
                  key={c}
                  type="button"
                  aria-label={`Pick color ${c}`}
                  onClick={() => setPrimaryColor(c)}
                  className={`h-9 w-9 rounded-full border-2 ${primaryColor === c ? "border-foreground scale-110" : "border-transparent"}`}
                  style={{ backgroundColor: c }}
                />
              ))}
              <input type="color" aria-label="Custom color" value={primaryColor} onChange={(e) => setPrimaryColor(e.target.value)} className="h-9 w-12 rounded-lg border border-input bg-surface-secondary p-0.5" />
            </div>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <button type="submit" disabled={savePubMut.isPending} className="min-h-12 rounded-xl bg-primary px-5 text-sm font-bold text-primary-foreground hover:bg-primary-hover">
            Save Details
          </button>
          <button type="button" onClick={() => pubActionMut.mutate("publish")} className="inline-flex min-h-12 items-center gap-1.5 rounded-xl bg-emerald-600 px-5 text-sm font-bold text-white hover:bg-emerald-500">
            <PlayCircle className="h-4 w-4" /> Go Live
          </button>
          <button type="button" onClick={() => pubActionMut.mutate("pause")} className="inline-flex min-h-12 items-center gap-1.5 rounded-xl border border-warning-border bg-warning-soft px-4 text-sm font-bold text-warning">
            <PauseCircle className="h-4 w-4" /> Pause
          </button>
          <button type="button" onClick={() => setConfirmHide(true)} className="inline-flex min-h-12 items-center gap-1.5 rounded-xl border border-danger-border bg-danger-soft px-4 text-sm font-bold text-danger">
            <EyeOff className="h-4 w-4" /> Hide Page
          </button>
        </div>
      </form>

      <ConfirmDialog
        open={confirmHide}
        onOpenChange={setConfirmHide}
        title="Hide your online booking page?"
        description="Customers will not be able to open your booking link until you tap Go Live again."
        confirmLabel="Yes, Hide Page"
        cancelLabel="Keep Live"
        variant="destructive"
        onConfirm={() => {
          pubActionMut.mutate("unpublish");
          setConfirmHide(false);
        }}
      />

      <SalonToast feedback={feedback} onClose={() => setFeedback(null)} />
    </div>
  );
}
