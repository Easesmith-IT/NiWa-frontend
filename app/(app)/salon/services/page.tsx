"use client";

import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { salonApi, type SalonService } from "../../../../features/salon/salon-api";
import { useWorkspace } from "../../../../lib/workspace/workspace-context";

export default function SalonServicesPage() {
  const { activeWorkspaceId } = useWorkspace();
  const qc = useQueryClient();
  const [name, setName] = useState("");
  const [category, setCategory] = useState("Hair");
  const [price, setPrice] = useState("");
  const [duration, setDuration] = useState("30");
  const [commType, setCommType] = useState<"NONE" | "PERCENT" | "FLAT">("NONE");
  const [commVal, setCommVal] = useState("");
  const [msg, setMsg] = useState("");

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
        commissionOverride: commType === "NONE" ? null : { type: commType, value: Number(commVal || 0) },
        showOnBookingPage: true,
      }),
    onSuccess: () => {
      setName("");
      setPrice("");
      setCommVal("");
      setMsg("Service saved.");
      qc.invalidateQueries({ queryKey: ["salon-services", activeWorkspaceId] });
    },
    onError: (e: any) => setMsg(e?.response?.data?.message || "Could not save service."),
  });

  const toggleMut = useMutation({
    mutationFn: (s: SalonService) => salonApi.updateService(s._id, { isActive: !s.isActive }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["salon-services", activeWorkspaceId] }),
  });

  return (
    <div className="mx-auto max-w-4xl space-y-6 p-4 md:p-6">
      <h1 className="text-2xl font-semibold">Services</h1>
      <form
        onSubmit={(e: FormEvent) => { e.preventDefault(); addMut.mutate(); }}
        className="grid gap-3 rounded-xl border bg-white p-4 sm:grid-cols-2"
      >
        <input required placeholder="Service name (e.g. Haircut)" value={name} onChange={(e) => setName(e.target.value)} className="min-h-11 rounded-lg border px-3 text-sm" />
        <input placeholder="Category" value={category} onChange={(e) => setCategory(e.target.value)} className="min-h-11 rounded-lg border px-3 text-sm" />
        <input required type="number" min={0} placeholder="Price (₹)" value={price} onChange={(e) => setPrice(e.target.value)} className="min-h-11 rounded-lg border px-3 text-sm" />
        <input required type="number" min={5} placeholder="Minutes (e.g. 30)" value={duration} onChange={(e) => setDuration(e.target.value)} className="min-h-11 rounded-lg border px-3 text-sm" />
        <select value={commType} onChange={(e) => setCommType(e.target.value as any)} className="min-h-11 rounded-lg border px-3 text-sm">
          <option value="NONE">Use stylist default commission</option>
          <option value="PERCENT">Fixed % commission</option>
          <option value="FLAT">Fixed ₹ commission</option>
        </select>
        {commType !== "NONE" && (
          <input required type="number" min={0} max={commType === "PERCENT" ? 100 : undefined} placeholder={commType === "PERCENT" ? "Percent (0–100)" : "Amount (₹)"} value={commVal} onChange={(e) => setCommVal(e.target.value)} className="min-h-11 rounded-lg border px-3 text-sm" />
        )}
        <button type="submit" disabled={addMut.isPending} className="min-h-11 rounded-lg bg-slate-900 px-4 text-sm font-medium text-white sm:col-span-2">
          {addMut.isPending ? "Saving…" : "Add Service"}
        </button>
        {msg && <p className="text-sm text-slate-700 sm:col-span-2">{msg}</p>}
      </form>

      <div className="divide-y rounded-xl border bg-white">
        {(listQ.data ?? []).map((s) => (
          <div key={s._id} className="flex flex-wrap items-center justify-between gap-2 p-4">
            <div>
              <p className="font-medium">{s.name} <span className="text-xs text-slate-500">· {s.category}</span></p>
              <p className="text-sm text-slate-600">₹{s.price} · {s.durationMinutes} min {s.commissionOverride ? `· Comm: ${s.commissionOverride.type === "PERCENT" ? `${s.commissionOverride.value}%` : `₹${s.commissionOverride.value}`}` : ""}</p>
            </div>
            <button type="button" onClick={() => toggleMut.mutate(s)} className="min-h-10 rounded-lg border px-3 text-xs font-medium">
              {s.isActive ? "Hide" : "Show"}
            </button>
          </div>
        ))}
        {(listQ.data ?? []).length === 0 && <p className="p-4 text-sm text-slate-500">No services added yet.</p>}
      </div>
    </div>
  );
}
