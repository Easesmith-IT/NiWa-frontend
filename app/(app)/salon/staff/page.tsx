"use client";

import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { salonApi, type SalonStaffProfile } from "../../../../features/salon/salon-api";
import { useWorkspace } from "../../../../lib/workspace/workspace-context";

export default function SalonStaffPage() {
  const { activeWorkspaceId } = useWorkspace();
  const qc = useQueryClient();
  const [name, setName] = useState("");
  const [commType, setCommType] = useState<"PERCENT" | "FLAT">("PERCENT");
  const [commVal, setCommVal] = useState("10");
  const [msg, setMsg] = useState("");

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
    onSuccess: () => {
      setName("");
      setMsg("Stylist added (no login needed).");
      qc.invalidateQueries({ queryKey: ["salon-staff", activeWorkspaceId] });
    },
    onError: (e: any) => setMsg(e?.response?.data?.message || "Could not add stylist."),
  });

  const deactivateMut = useMutation({
    mutationFn: (s: SalonStaffProfile) => salonApi.deactivateStaff(s._id, { status: "INACTIVE", confirmOverlap: true, reason: "Marked inactive from Staff page" }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["salon-staff", activeWorkspaceId] }),
  });

  return (
    <div className="mx-auto max-w-4xl space-y-6 p-4 md:p-6">
      <div>
        <h1 className="text-2xl font-semibold">Stylists</h1>
        <p className="text-sm text-slate-600">Stylists do not need a login account. Reception books and manages visits for them.</p>
      </div>
      <form
        onSubmit={(e: FormEvent) => { e.preventDefault(); addMut.mutate(); }}
        className="grid gap-3 rounded-xl border bg-white p-4 sm:grid-cols-3"
      >
        <input required placeholder="Stylist name" value={name} onChange={(e) => setName(e.target.value)} className="min-h-11 rounded-lg border px-3 text-sm" />
        <select value={commType} onChange={(e) => setCommType(e.target.value as any)} className="min-h-11 rounded-lg border px-3 text-sm">
          <option value="PERCENT">Commission %</option>
          <option value="FLAT">Commission ₹ flat</option>
        </select>
        <input required type="number" min={0} max={commType === "PERCENT" ? 100 : undefined} value={commVal} onChange={(e) => setCommVal(e.target.value)} placeholder="Value" className="min-h-11 rounded-lg border px-3 text-sm" />
        <button type="submit" disabled={addMut.isPending} className="min-h-11 rounded-lg bg-slate-900 px-4 text-sm font-medium text-white sm:col-span-3">
          {addMut.isPending ? "Adding…" : "Add Stylist"}
        </button>
        {msg && <p className="text-sm text-slate-700 sm:col-span-3">{msg}</p>}
      </form>

      <div className="divide-y rounded-xl border bg-white">
        {(staffQ.data ?? []).map((s) => (
          <div key={s._id} className="flex flex-wrap items-center justify-between gap-2 p-4">
            <div>
              <p className="font-medium">{s.displayName} <span className="ml-1 text-xs text-slate-500">({s.status})</span></p>
              <p className="text-sm text-slate-600">
                Commission: {s.defaultCommissionRule.serviceType === "PERCENT" ? `${s.defaultCommissionRule.serviceValue}%` : `₹${s.defaultCommissionRule.serviceValue}`}
                {s.workingHours ? ` · ${s.workingHours.openingTime}–${s.workingHours.closingTime}` : " · Shop hours"}
              </p>
            </div>
            {s.status === "ACTIVE" && (
              <button type="button" onClick={() => deactivateMut.mutate(s)} className="min-h-10 rounded-lg border px-3 text-xs text-rose-700">
                Mark inactive
              </button>
            )}
          </div>
        ))}
        {(staffQ.data ?? []).length === 0 && <p className="p-4 text-sm text-slate-500">No stylists added yet.</p>}
      </div>
    </div>
  );
}
