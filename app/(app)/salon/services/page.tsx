"use client";

import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Clock, Eye, EyeOff, IndianRupee, Pencil, Plus, Scissors, X } from "lucide-react";
import { ConfirmDialog } from "../../../../components/shared/ConfirmDialog";
import { salonApi, type SalonService, type SalonServiceVariant } from "../../../../features/salon/salon-api";
import { SalonToast, type SalonFeedback } from "../../../../features/salon/salon-feedback";
import { useWorkspace } from "../../../../lib/workspace/workspace-context";

const QUICK_TIMES = ["15", "30", "45", "60"];

export default function SalonServicesPage() {
  const { activeWorkspaceId } = useWorkspace();
  const qc = useQueryClient();
  const [showAdd, setShowAdd] = useState(false);
  const [showMore, setShowMore] = useState(false);
  const [name, setName] = useState("");
  const [category, setCategory] = useState("Hair");
  const [price, setPrice] = useState("");
  const [duration, setDuration] = useState("30");
  const [buffer, setBuffer] = useState("");
  const [commType, setCommType] = useState<"NONE" | "PERCENT" | "FLAT">("NONE");
  const [commVal, setCommVal] = useState("");
  const [feedback, setFeedback] = useState<SalonFeedback | null>(null);
  const [hideTarget, setHideTarget] = useState<SalonService | null>(null);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editMore, setEditMore] = useState(false);
  const [editName, setEditName] = useState("");
  const [editCategory, setEditCategory] = useState("");
  const [editPrice, setEditPrice] = useState("");
  const [editDuration, setEditDuration] = useState("30");
  const [editBuffer, setEditBuffer] = useState("");
  const [editCommType, setEditCommType] = useState<"NONE" | "PERCENT" | "FLAT">("NONE");
  const [editCommVal, setEditCommVal] = useState("");
  const [editVariants, setEditVariants] = useState<SalonServiceVariant[]>([]);

  const listQ = useQuery({
    queryKey: ["salon-services", activeWorkspaceId],
    enabled: Boolean(activeWorkspaceId),
    queryFn: salonApi.listServices,
  });

  const addMut = useMutation({
    mutationFn: () =>
      salonApi.createService({
        name: name.trim(),
        category: category.trim() || "General",
        price: Number(price),
        durationMinutes: Number(duration),
        bufferMinutes: buffer !== "" ? Number(buffer) : null,
        commissionOverride: commType === "NONE" ? null : { type: commType, value: Number(commVal || 0) },
        showOnBookingPage: true,
      }),
    onSuccess: (created) => {
      setName("");
      setPrice("");
      setBuffer("");
      setCommVal("");
      setShowAdd(false);
      setShowMore(false);
      setFeedback({ text: `Added "${created.name}" for ₹${created.price}!`, tone: "success" });
      qc.invalidateQueries({ queryKey: ["salon-services", activeWorkspaceId] });
    },
    onError: (e: any) =>
      setFeedback({ text: e?.response?.data?.message || "Could not add service. Check name and price.", tone: "error" }),
  });

  const updateMut = useMutation({
    mutationFn: (id: string) =>
      salonApi.updateService(id, {
        name: editName.trim(),
        category: editCategory.trim() || "General",
        price: Number(editPrice),
        durationMinutes: Number(editDuration),
        bufferMinutes: editBuffer !== "" ? Number(editBuffer) : null,
        commissionOverride: editCommType === "NONE" ? null : { type: editCommType, value: Number(editCommVal || 0) },
        variants: editVariants
          .filter((v) => v.name.trim())
          .map((v, i) => ({
            key: v.key || `opt-${i + 1}-${v.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`,
            name: v.name.trim(),
            price: Number(v.price || 0),
            durationMinutes: Number(v.durationMinutes || 5),
            isActive: v.isActive,
          })),
      }),
    onSuccess: (updated) => {
      setEditingId(null);
      setEditMore(false);
      setFeedback({ text: `Saved changes to "${updated.name}"!`, tone: "success" });
      qc.invalidateQueries({ queryKey: ["salon-services", activeWorkspaceId] });
    },
    onError: (e: any) =>
      setFeedback({ text: e?.response?.data?.message || "Could not save changes.", tone: "error" }),
  });

  const toggleMut = useMutation({
    mutationFn: (s: SalonService) => salonApi.updateService(s._id, { isActive: !s.isActive }),
    onSuccess: (updated) => {
      setFeedback({
        text: updated.isActive ? `"${updated.name}" is now showing!` : `"${updated.name}" is hidden.`,
        tone: "success",
      });
      qc.invalidateQueries({ queryKey: ["salon-services", activeWorkspaceId] });
    },
    onError: (e: any) =>
      setFeedback({ text: e?.response?.data?.message || "Could not update service.", tone: "error" }),
  });

  function startEdit(s: SalonService) {
    setEditingId(s._id);
    setEditMore(Boolean(s.bufferMinutes != null || s.commissionOverride || (s.variants?.length ?? 0) > 0));
    setEditName(s.name);
    setEditCategory(s.category);
    setEditPrice(String(s.price));
    setEditDuration(String(s.durationMinutes));
    setEditBuffer(s.bufferMinutes != null ? String(s.bufferMinutes) : "");
    setEditCommType(s.commissionOverride?.type ?? "NONE");
    setEditCommVal(s.commissionOverride ? String(s.commissionOverride.value) : "");
    setEditVariants((s.variants ?? []).map((v) => ({ ...v })));
  }

  const services = listQ.data ?? [];

  return (
    <div className="mx-auto max-w-4xl space-y-5 p-4 md:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-info-border bg-gradient-to-r from-info-soft via-surface to-surface p-5">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Services &amp; Prices</h1>
          <p className="mt-1 text-sm text-foreground-secondary">Your rate card. Tap any service to change price or hide it.</p>
        </div>
        <button
          type="button"
          onClick={() => setShowAdd((v) => !v)}
          className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-primary px-5 text-sm font-bold text-primary-foreground hover:bg-primary-hover"
        >
          {showAdd ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
          {showAdd ? "Close Form" : "Add New Service"}
        </button>
      </div>

      {showAdd && (
        <form
          onSubmit={(e: FormEvent) => { e.preventDefault(); addMut.mutate(); }}
          className="space-y-4 rounded-2xl border-2 border-primary-border bg-surface p-5 text-foreground"
        >
          <h2 className="text-lg font-bold text-foreground">New Service</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-sm font-semibold text-foreground sm:col-span-2">
              Service name
              <input required placeholder="Example: Haircut, Shave, Facial" value={name} onChange={(e) => setName(e.target.value)} className="mt-1 min-h-12 w-full rounded-xl border border-input bg-surface-secondary px-3 text-sm text-foreground placeholder:text-muted-foreground" />
            </label>
            <label className="text-sm font-semibold text-foreground">
              Price (₹)
              <input required type="number" min={0} placeholder="Example: 300" value={price} onChange={(e) => setPrice(e.target.value)} className="mt-1 min-h-12 w-full rounded-xl border border-input bg-surface-secondary px-3 text-sm text-foreground placeholder:text-muted-foreground" />
            </label>
            <label className="text-sm font-semibold text-foreground">
              How many minutes?
              <input required type="number" min={5} value={duration} onChange={(e) => setDuration(e.target.value)} className="mt-1 min-h-12 w-full rounded-xl border border-input bg-surface-secondary px-3 text-sm text-foreground" />
              <div className="mt-2 flex flex-wrap gap-1.5">
                {QUICK_TIMES.map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setDuration(m)}
                    className={`rounded-lg border px-2.5 py-1 text-xs font-bold ${duration === m ? "border-primary bg-primary text-primary-foreground" : "border-border bg-surface-secondary text-foreground"}`}
                  >
                    {m} min
                  </button>
                ))}
              </div>
            </label>
          </div>

          <button type="button" onClick={() => setShowMore((v) => !v)} className="text-xs font-bold text-primary underline">
            {showMore ? "Hide More Options" : "+ More Options (Group, Cleanup gap, Special staff pay)"}
          </button>

          {showMore && (
            <div className="grid gap-3 rounded-xl border border-border bg-surface-secondary p-4 sm:grid-cols-2">
              <label className="text-xs font-semibold text-foreground">
                Group name
                <input placeholder="Hair / Skin / Nails" value={category} onChange={(e) => setCategory(e.target.value)} className="mt-1 min-h-11 w-full rounded-lg border border-input bg-surface px-3 text-sm text-foreground" />
              </label>
              <label className="text-xs font-semibold text-foreground">
                Cleanup break after job (minutes)
                <input type="number" min={0} max={120} placeholder="Optional (e.g. 5)" value={buffer} onChange={(e) => setBuffer(e.target.value)} className="mt-1 min-h-11 w-full rounded-lg border border-input bg-surface px-3 text-sm text-foreground" />
              </label>
              <label className="text-xs font-semibold text-foreground">
                Staff pay for this service
                <select value={commType} onChange={(e) => setCommType(e.target.value as any)} className="mt-1 min-h-11 w-full rounded-lg border border-input bg-surface px-3 text-sm text-foreground">
                  <option value="NONE">Use stylist&apos;s normal pay</option>
                  <option value="PERCENT">Fixed % of price</option>
                  <option value="FLAT">Fixed ₹ amount</option>
                </select>
              </label>
              {commType !== "NONE" && (
                <label className="text-xs font-semibold text-foreground">
                  {commType === "PERCENT" ? "Percent (0–100)" : "Amount (₹)"}
                  <input required type="number" min={0} max={commType === "PERCENT" ? 100 : undefined} value={commVal} onChange={(e) => setCommVal(e.target.value)} className="mt-1 min-h-11 w-full rounded-lg border border-input bg-surface px-3 text-sm text-foreground" />
                </label>
              )}
            </div>
          )}

          <button type="submit" disabled={addMut.isPending} className="min-h-12 w-full rounded-xl bg-primary text-base font-bold text-primary-foreground hover:bg-primary-hover">
            {addMut.isPending ? "Saving…" : "Save Service"}
          </button>
        </form>
      )}

      {/* Services Cards */}
      <div className="grid gap-3">
        {services.map((s) => (
          <div
            key={s._id}
            className={`rounded-2xl border border-border bg-surface p-4 text-foreground ${
              s.isActive ? "border-l-4 border-l-emerald-500" : "border-l-4 border-l-slate-400 opacity-80"
            }`}
          >
            {editingId === s._id ? (
              <form onSubmit={(e: FormEvent) => { e.preventDefault(); updateMut.mutate(s._id); }} className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-3">
                  <label className="text-xs font-semibold text-foreground sm:col-span-3">
                    Service name
                    <input required value={editName} onChange={(e) => setEditName(e.target.value)} className="mt-1 min-h-11 w-full rounded-xl border border-input bg-surface-secondary px-3 text-sm text-foreground" />
                  </label>
                  <label className="text-xs font-semibold text-foreground">
                    Price (₹)
                    <input required type="number" min={0} value={editPrice} onChange={(e) => setEditPrice(e.target.value)} className="mt-1 min-h-11 w-full rounded-xl border border-input bg-surface-secondary px-3 text-sm text-foreground" />
                  </label>
                  <label className="text-xs font-semibold text-foreground">
                    Minutes
                    <input required type="number" min={5} value={editDuration} onChange={(e) => setEditDuration(e.target.value)} className="mt-1 min-h-11 w-full rounded-xl border border-input bg-surface-secondary px-3 text-sm text-foreground" />
                  </label>
                  <label className="text-xs font-semibold text-foreground">
                    Group
                    <input value={editCategory} onChange={(e) => setEditCategory(e.target.value)} className="mt-1 min-h-11 w-full rounded-xl border border-input bg-surface-secondary px-3 text-sm text-foreground" />
                  </label>
                </div>

                <button type="button" onClick={() => setEditMore((v) => !v)} className="text-xs font-bold text-primary underline">
                  {editMore ? "Hide More Options" : "+ More Options (Cleanup gap, Special pay, Sizes)"}
                </button>

                {editMore && (
                  <div className="space-y-3 rounded-xl border border-border bg-surface-secondary p-3">
                    <div className="grid gap-3 sm:grid-cols-2">
                      <label className="text-xs font-semibold text-foreground">
                        Cleanup break (min)
                        <input type="number" min={0} max={120} value={editBuffer} onChange={(e) => setEditBuffer(e.target.value)} className="mt-1 min-h-10 w-full rounded-lg border border-input bg-surface px-3 text-sm text-foreground" />
                      </label>
                      <label className="text-xs font-semibold text-foreground">
                        Staff pay override
                        <select value={editCommType} onChange={(e) => setEditCommType(e.target.value as any)} className="mt-1 min-h-10 w-full rounded-lg border border-input bg-surface px-3 text-sm text-foreground">
                          <option value="NONE">Use stylist normal pay</option>
                          <option value="PERCENT">Fixed %</option>
                          <option value="FLAT">Fixed ₹</option>
                        </select>
                      </label>
                      {editCommType !== "NONE" && (
                        <input required type="number" min={0} max={editCommType === "PERCENT" ? 100 : undefined} value={editCommVal} onChange={(e) => setEditCommVal(e.target.value)} placeholder="Pay value" className="min-h-10 rounded-lg border border-input bg-surface px-3 text-sm text-foreground sm:col-span-2" />
                      )}
                    </div>

                    <div className="space-y-2 border-t border-border pt-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-foreground">Extra sizes / options (e.g. Short / Long)</span>
                        <button
                          type="button"
                          onClick={() => setEditVariants((p) => [...p, { key: "", name: "", price: Number(editPrice || 0), durationMinutes: Number(editDuration || 30), isActive: true }])}
                          className="text-xs font-bold text-primary underline"
                        >
                          + Add Size
                        </button>
                      </div>
                      {editVariants.map((v, idx) => (
                        <div key={idx} className="grid grid-cols-12 gap-2">
                          <input value={v.name} onChange={(e) => setEditVariants((p) => p.map((x, i) => i === idx ? { ...x, name: e.target.value } : x))} placeholder="Name" className="col-span-5 min-h-10 rounded-lg border border-input bg-surface px-2 text-xs text-foreground" />
                          <input type="number" min={0} value={v.price} onChange={(e) => setEditVariants((p) => p.map((x, i) => i === idx ? { ...x, price: Number(e.target.value) } : x))} placeholder="₹" className="col-span-3 min-h-10 rounded-lg border border-input bg-surface px-2 text-xs text-foreground" />
                          <input type="number" min={5} value={v.durationMinutes} onChange={(e) => setEditVariants((p) => p.map((x, i) => i === idx ? { ...x, durationMinutes: Number(e.target.value) } : x))} placeholder="Min" className="col-span-2 min-h-10 rounded-lg border border-input bg-surface px-2 text-xs text-foreground" />
                          <button type="button" onClick={() => setEditVariants((p) => p.filter((_, i) => i !== idx))} className="col-span-2 rounded-lg border border-danger-border bg-danger-soft text-xs font-bold text-danger">Delete</button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="flex gap-2">
                  <button type="submit" disabled={updateMut.isPending} className="min-h-11 rounded-xl bg-primary px-5 text-sm font-bold text-primary-foreground">Save Changes</button>
                  <button type="button" onClick={() => setEditingId(null)} className="min-h-11 rounded-xl border border-border bg-surface-secondary px-4 text-sm font-semibold text-foreground">Cancel</button>
                </div>
              </form>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className={`inline-flex h-11 w-11 items-center justify-center rounded-xl ${s.isActive ? "bg-success-soft text-success" : "bg-surface-tertiary text-muted-foreground"}`}>
                    <Scissors className="h-5 w-5" />
                  </span>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-base font-bold text-foreground">{s.name}</p>
                      <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${s.isActive ? "bg-success-soft text-success" : "bg-surface-tertiary text-muted-foreground"}`}>
                        {s.isActive ? "Showing" : "Hidden"}
                      </span>
                    </div>
                    <p className="mt-0.5 flex flex-wrap items-center gap-3 text-sm text-foreground-secondary">
                      <span className="inline-flex items-center font-bold text-foreground"><IndianRupee className="h-3.5 w-3.5" />{s.price}</span>
                      <span className="inline-flex items-center gap-1"><Clock className="h-3.5 w-3.5" />{s.durationMinutes} min</span>
                      <span>{s.category}</span>
                      {s.bufferMinutes != null && <span>+{s.bufferMinutes}m cleanup</span>}
                      {s.variants?.length > 0 && <span>{s.variants.length} sizes</span>}
                    </p>
                  </div>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => startEdit(s)}
                    className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-border bg-surface-secondary px-3.5 text-xs font-bold text-foreground hover:bg-surface-hover"
                  >
                    <Pencil className="h-3.5 w-3.5" /> Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => (s.isActive ? setHideTarget(s) : toggleMut.mutate(s))}
                    className={`inline-flex min-h-11 items-center gap-1.5 rounded-xl border px-3.5 text-xs font-bold ${
                      s.isActive
                        ? "border-warning-border bg-warning-soft text-warning"
                        : "border-emerald-600 bg-emerald-600 text-white hover:bg-emerald-500"
                    }`}
                  >
                    {s.isActive ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                    {s.isActive ? "Hide" : "Show Again"}
                  </button>
                </div>
              </div>
            )}
          </div>
        ))}

        {services.length === 0 && !showAdd && (
          <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-border bg-surface p-10 text-center">
            <Scissors className="h-8 w-8 text-muted-foreground" />
            <p className="text-base font-bold text-foreground">No services added yet</p>
            <button
              type="button"
              onClick={() => setShowAdd(true)}
              className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-primary px-5 text-sm font-bold text-primary-foreground"
            >
              <Plus className="h-4 w-4" /> Add Your First Service
            </button>
          </div>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(hideTarget)}
        onOpenChange={(open) => { if (!open) setHideTarget(null); }}
        title={`Hide "${hideTarget?.name}"?`}
        description="Customers will not see this service until you tap Show Again."
        confirmLabel="Yes, Hide It"
        cancelLabel="Keep Showing"
        onConfirm={() => {
          if (hideTarget) toggleMut.mutate(hideTarget);
          setHideTarget(null);
        }}
      />

      <SalonToast feedback={feedback} onClose={() => setFeedback(null)} />
    </div>
  );
}
