"use client";

import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Clock, Pencil, Plus, RotateCcw, UserMinus, Users, X } from "lucide-react";
import { ConfirmDialog } from "../../../../components/shared/ConfirmDialog";
import { CustomerAvatar } from "../../../../components/ui/customer-avatar";
import { salonApi, type SalonStaffProfile } from "../../../../features/salon/salon-api";
import { SalonToast, type SalonFeedback } from "../../../../features/salon/salon-feedback";
import { useWorkspace } from "../../../../lib/workspace/workspace-context";

const DAY_LABELS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export default function SalonStaffPage() {
  const { activeWorkspaceId } = useWorkspace();
  const qc = useQueryClient();
  const [showAdd, setShowAdd] = useState(false);
  const [name, setName] = useState("");
  const [commType, setCommType] = useState<"PERCENT" | "FLAT">("PERCENT");
  const [commVal, setCommVal] = useState("10");
  const [feedback, setFeedback] = useState<SalonFeedback | null>(null);
  const [deactivateTarget, setDeactivateTarget] = useState<SalonStaffProfile | null>(null);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editCommType, setEditCommType] = useState<"PERCENT" | "FLAT">("PERCENT");
  const [editCommVal, setEditCommVal] = useState("10");
  const [useCustomHours, setUseCustomHours] = useState(false);
  const [editDays, setEditDays] = useState<number[]>([1, 2, 3, 4, 5, 6]);
  const [editOpen, setEditOpen] = useState("09:00");
  const [editClose, setEditClose] = useState("20:00");

  const staffQ = useQuery({
    queryKey: ["salon-staff", activeWorkspaceId],
    enabled: Boolean(activeWorkspaceId),
    queryFn: salonApi.listStaff,
  });

  const addMut = useMutation({
    mutationFn: () =>
      salonApi.createStaff({
        displayName: name.trim(),
        defaultCommissionRule: { serviceType: commType, serviceValue: Number(commVal || 0) },
        showOnBookingPage: true,
        acceptsWalkIns: true,
      }),
    onSuccess: (created) => {
      setName("");
      setShowAdd(false);
      setFeedback({ text: `Added ${created.displayName}!`, tone: "success" });
      qc.invalidateQueries({ queryKey: ["salon-staff", activeWorkspaceId] });
    },
    onError: (e: any) =>
      setFeedback({ text: e?.response?.data?.message || "Could not add stylist.", tone: "error" }),
  });

  const updateMut = useMutation({
    mutationFn: (id: string) =>
      salonApi.updateStaff(id, {
        displayName: editName.trim(),
        defaultCommissionRule: { serviceType: editCommType, serviceValue: Number(editCommVal || 0) },
        workingHours: useCustomHours
          ? { workingDays: editDays, openingTime: editOpen, closingTime: editClose }
          : null,
      }),
    onSuccess: (updated) => {
      setEditingId(null);
      setFeedback({ text: `Saved changes for ${updated.displayName}!`, tone: "success" });
      qc.invalidateQueries({ queryKey: ["salon-staff", activeWorkspaceId] });
    },
    onError: (e: any) =>
      setFeedback({ text: e?.response?.data?.message || "Could not save changes.", tone: "error" }),
  });

  const deactivateMut = useMutation({
    mutationFn: (s: SalonStaffProfile) =>
      salonApi.deactivateStaff(s._id, { status: "INACTIVE", confirmOverlap: true, reason: "Marked not working" }),
    onSuccess: (updated) => {
      setFeedback({ text: `${updated.displayName} marked Not Working.`, tone: "warning" });
      qc.invalidateQueries({ queryKey: ["salon-staff", activeWorkspaceId] });
    },
    onError: (e: any) =>
      setFeedback({ text: e?.response?.data?.message || "Could not update stylist.", tone: "error" }),
  });

  const reactivateMut = useMutation({
    mutationFn: (s: SalonStaffProfile) => salonApi.reactivateStaff(s._id),
    onSuccess: (updated) => {
      setFeedback({ text: `${updated.displayName} is Working again!`, tone: "success" });
      qc.invalidateQueries({ queryKey: ["salon-staff", activeWorkspaceId] });
    },
    onError: (e: any) =>
      setFeedback({ text: e?.response?.data?.message || "Could not bring stylist back.", tone: "error" }),
  });

  function startEdit(s: SalonStaffProfile) {
    setEditingId(s._id);
    setEditName(s.displayName);
    setEditCommType(s.defaultCommissionRule.serviceType);
    setEditCommVal(String(s.defaultCommissionRule.serviceValue));
    setUseCustomHours(Boolean(s.workingHours));
    setEditDays(s.workingHours?.workingDays ?? [1, 2, 3, 4, 5, 6]);
    setEditOpen(s.workingHours?.openingTime ?? "09:00");
    setEditClose(s.workingHours?.closingTime ?? "20:00");
  }

  const staffList = staffQ.data ?? [];

  return (
    <div className="mx-auto max-w-4xl space-y-5 p-4 md:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-violet-border bg-gradient-to-r from-violet-soft via-surface to-surface p-5">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Stylists</h1>
          <p className="mt-1 text-sm text-foreground-secondary">
            No phone login needed. Add your staff here and pick them when booking.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowAdd((v) => !v)}
          className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-primary px-5 text-sm font-bold text-primary-foreground hover:bg-primary-hover"
        >
          {showAdd ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
          {showAdd ? "Close Form" : "Add Stylist"}
        </button>
      </div>

      {showAdd && (
        <form
          onSubmit={(e: FormEvent) => { e.preventDefault(); addMut.mutate(); }}
          className="space-y-4 rounded-2xl border-2 border-primary-border bg-surface p-5 text-foreground"
        >
          <h2 className="text-lg font-bold text-foreground">New Stylist</h2>
          <label className="block text-sm font-semibold text-foreground">
            Name
            <input required placeholder="Example: Asha, Ravi" value={name} onChange={(e) => setName(e.target.value)} className="mt-1 min-h-12 w-full rounded-xl border border-input bg-surface-secondary px-3 text-sm text-foreground placeholder:text-muted-foreground" />
          </label>
          <div className="space-y-2">
            <p className="text-sm font-semibold text-foreground">How much do they earn per job?</p>
            <div className="grid grid-cols-2 gap-2">
              <button type="button" onClick={() => setCommType("PERCENT")} className={`min-h-12 rounded-xl border-2 text-sm font-bold ${commType === "PERCENT" ? "border-primary bg-primary-soft text-foreground" : "border-border bg-surface-secondary text-foreground-secondary"}`}>
                % of bill
              </button>
              <button type="button" onClick={() => setCommType("FLAT")} className={`min-h-12 rounded-xl border-2 text-sm font-bold ${commType === "FLAT" ? "border-primary bg-primary-soft text-foreground" : "border-border bg-surface-secondary text-foreground-secondary"}`}>
                Fixed ₹ per job
              </button>
            </div>
            <input required type="number" min={0} max={commType === "PERCENT" ? 100 : undefined} value={commVal} onChange={(e) => setCommVal(e.target.value)} placeholder={commType === "PERCENT" ? "Example: 10 (for 10%)" : "Example: 50 (for ₹50)"} className="min-h-12 w-full rounded-xl border border-input bg-surface-secondary px-3 text-sm text-foreground" />
          </div>
          <button type="submit" disabled={addMut.isPending} className="min-h-12 w-full rounded-xl bg-primary text-base font-bold text-primary-foreground hover:bg-primary-hover">
            {addMut.isPending ? "Saving…" : "Save Stylist"}
          </button>
        </form>
      )}

      <div className="grid gap-3">
        {staffList.map((s) => {
          const isActive = s.status === "ACTIVE";
          return (
            <div
              key={s._id}
              className={`rounded-2xl border border-border bg-surface p-4 text-foreground ${
                isActive ? "border-l-4 border-l-emerald-500" : "border-l-4 border-l-slate-400 opacity-85"
              }`}
            >
              {editingId === s._id ? (
                <form onSubmit={(e: FormEvent) => { e.preventDefault(); updateMut.mutate(s._id); }} className="space-y-3">
                  <div className="grid gap-3 sm:grid-cols-3">
                    <label className="text-xs font-semibold text-foreground">
                      Name
                      <input required value={editName} onChange={(e) => setEditName(e.target.value)} className="mt-1 min-h-11 w-full rounded-xl border border-input bg-surface-secondary px-3 text-sm text-foreground" />
                    </label>
                    <label className="text-xs font-semibold text-foreground">
                      Pay type
                      <select value={editCommType} onChange={(e) => setEditCommType(e.target.value as any)} className="mt-1 min-h-11 w-full rounded-xl border border-input bg-surface-secondary px-3 text-sm text-foreground">
                        <option value="PERCENT">% of bill</option>
                        <option value="FLAT">Fixed ₹ per job</option>
                      </select>
                    </label>
                    <label className="text-xs font-semibold text-foreground">
                      Amount
                      <input required type="number" min={0} max={editCommType === "PERCENT" ? 100 : undefined} value={editCommVal} onChange={(e) => setEditCommVal(e.target.value)} className="mt-1 min-h-11 w-full rounded-xl border border-input bg-surface-secondary px-3 text-sm text-foreground" />
                    </label>
                  </div>

                  <label className="flex items-center gap-2 text-sm font-semibold text-foreground">
                    <input type="checkbox" checked={useCustomHours} onChange={(e) => setUseCustomHours(e.target.checked)} />
                    Set different working hours for {editName || "this stylist"}
                  </label>
                  {useCustomHours && (
                    <div className="space-y-3 rounded-xl border border-border bg-surface-secondary p-3">
                      <div className="flex flex-wrap gap-1.5">
                        {DAY_LABELS.map((lbl, day) => {
                          const on = editDays.includes(day);
                          return (
                            <button
                              key={lbl}
                              type="button"
                              onClick={() => setEditDays((prev) => (on ? prev.filter((d) => d !== day) : [...prev, day].sort()))}
                              className={`min-h-10 rounded-lg border px-3 text-xs font-bold ${on ? "border-primary bg-primary text-primary-foreground" : "border-border bg-surface text-foreground"}`}
                            >
                              {lbl}
                            </button>
                          );
                        })}
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <label className="text-xs font-semibold text-foreground">
                          Starts at
                          <input type="time" value={editOpen} onChange={(e) => setEditOpen(e.target.value)} className="mt-1 min-h-10 w-full rounded-lg border border-input bg-surface px-3 text-sm text-foreground" />
                        </label>
                        <label className="text-xs font-semibold text-foreground">
                          Stops at
                          <input type="time" value={editClose} onChange={(e) => setEditClose(e.target.value)} className="mt-1 min-h-10 w-full rounded-lg border border-input bg-surface px-3 text-sm text-foreground" />
                        </label>
                      </div>
                    </div>
                  )}

                  <div className="flex gap-2">
                    <button type="submit" disabled={updateMut.isPending || (useCustomHours && editDays.length === 0)} className="min-h-11 rounded-xl bg-primary px-5 text-sm font-bold text-primary-foreground disabled:opacity-50">Save</button>
                    <button type="button" onClick={() => setEditingId(null)} className="min-h-11 rounded-xl border border-border bg-surface-secondary px-4 text-sm font-semibold text-foreground">Cancel</button>
                  </div>
                </form>
              ) : (
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <CustomerAvatar name={s.displayName} />
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-base font-bold text-foreground">{s.displayName}</p>
                        <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${isActive ? "bg-success-soft text-success" : "bg-surface-tertiary text-muted-foreground"}`}>
                          {isActive ? "Working" : "Not Working"}
                        </span>
                      </div>
                      <p className="mt-0.5 flex flex-wrap items-center gap-3 text-sm text-foreground-secondary">
                        <span>
                          Gets{" "}
                          <strong className="text-foreground">
                            {s.defaultCommissionRule.serviceType === "PERCENT"
                              ? `${s.defaultCommissionRule.serviceValue}%`
                              : `₹${s.defaultCommissionRule.serviceValue}`}
                          </strong>{" "}
                          per job
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3.5 w-3.5" />
                          {s.workingHours ? `${s.workingHours.openingTime}–${s.workingHours.closingTime}` : "Shop hours"}
                        </span>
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
                    {isActive ? (
                      <button
                        type="button"
                        onClick={() => setDeactivateTarget(s)}
                        className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-danger-border bg-danger-soft px-3.5 text-xs font-bold text-danger"
                      >
                        <UserMinus className="h-3.5 w-3.5" /> Not Working
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => reactivateMut.mutate(s)}
                        className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-emerald-600 bg-emerald-600 px-3.5 text-xs font-bold text-white hover:bg-emerald-500"
                      >
                        <RotateCcw className="h-3.5 w-3.5" /> Bring Back
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          );
        })}

        {staffList.length === 0 && !showAdd && (
          <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-border bg-surface p-10 text-center">
            <Users className="h-8 w-8 text-muted-foreground" />
            <p className="text-base font-bold text-foreground">No stylists added yet</p>
            <button
              type="button"
              onClick={() => setShowAdd(true)}
              className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-primary px-5 text-sm font-bold text-primary-foreground"
            >
              <Plus className="h-4 w-4" /> Add Your First Stylist
            </button>
          </div>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(deactivateTarget)}
        onOpenChange={(open) => { if (!open) setDeactivateTarget(null); }}
        title={`Mark ${deactivateTarget?.displayName} as Not Working?`}
        description="They will not show for new bookings. You can tap Bring Back anytime."
        confirmLabel="Yes, Mark Not Working"
        cancelLabel="Keep Working"
        variant="destructive"
        onConfirm={() => {
          if (deactivateTarget) deactivateMut.mutate(deactivateTarget);
          setDeactivateTarget(null);
        }}
      />

      <SalonToast feedback={feedback} onClose={() => setFeedback(null)} />
    </div>
  );
}
