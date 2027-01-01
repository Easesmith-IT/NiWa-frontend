"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { salonApi } from "../../../../features/salon/salon-api";
import { useWorkspace } from "../../../../lib/workspace/workspace-context";

export default function SalonReportsPage() {
  const { activeWorkspaceId } = useWorkspace();
  const qc = useQueryClient();
  const [tab, setTab] = useState<"summary" | "stylists" | "top">("summary");
  const [msg, setMsg] = useState("");

  const summaryQ = useQuery({
    queryKey: ["salon-report-summary", activeWorkspaceId],
    enabled: Boolean(activeWorkspaceId),
    queryFn: () => salonApi.getSummaryReport(),
  });
  const stylistsQ = useQuery({
    queryKey: ["salon-report-stylists", activeWorkspaceId],
    enabled: Boolean(activeWorkspaceId) && tab === "stylists",
    queryFn: salonApi.getStylistsReport,
  });
  const commQ = useQuery({
    queryKey: ["salon-commissions", activeWorkspaceId],
    enabled: Boolean(activeWorkspaceId) && tab === "stylists",
    queryFn: () => salonApi.listCommissions({ status: "ACCRUED" }),
  });
  const tipsQ = useQuery({
    queryKey: ["salon-tips-unpaid", activeWorkspaceId],
    enabled: Boolean(activeWorkspaceId) && tab === "stylists",
    queryFn: () => salonApi.listTips(true),
  });
  const topQ = useQuery({
    queryKey: ["salon-report-top", activeWorkspaceId],
    enabled: Boolean(activeWorkspaceId) && tab === "top",
    queryFn: salonApi.getTopItemsReport,
  });

  const payCommMut = useMutation({
    mutationFn: (entryIds: string[]) => salonApi.markCommissionsPaid({ entryIds, payoutMethod: "CASH" }),
    onSuccess: (d) => {
      setMsg(`Marked ${d.paidCount} commission entries paid (₹${d.netTotal}).`);
      qc.invalidateQueries({ queryKey: ["salon-commissions", activeWorkspaceId] });
      qc.invalidateQueries({ queryKey: ["salon-report-stylists", activeWorkspaceId] });
    },
    onError: (e: any) => setMsg(e?.response?.data?.message || "Could not mark paid."),
  });

  const payTipsMut = useMutation({
    mutationFn: (appointmentIds: string[]) => salonApi.markTipsPaid({ appointmentIds, payoutMethod: "CASH" }),
    onSuccess: (d) => {
      setMsg(`Marked ${d.paidCount} tips paid.`);
      qc.invalidateQueries({ queryKey: ["salon-tips-unpaid", activeWorkspaceId] });
      qc.invalidateQueries({ queryKey: ["salon-report-stylists", activeWorkspaceId] });
    },
    onError: (e: any) => setMsg(e?.response?.data?.message || "Could not mark tips paid."),
  });

  const money = summaryQ.data?.money;
  const appts = summaryQ.data?.appointments;

  return (
    <div className="mx-auto max-w-5xl space-y-6 p-4 md:p-6">
      <h1 className="text-2xl font-semibold">Payouts &amp; Reports</h1>
      <div className="flex flex-wrap gap-2">
        {(["summary", "stylists", "top"] as const).map((t) => (
          <button key={t} type="button" onClick={() => setTab(t)} className={`min-h-10 rounded-lg border px-4 text-sm font-medium ${tab === t ? "border-slate-900 bg-slate-900 text-white" : "bg-white"}`}>
            {t === "summary" ? "Summary" : t === "stylists" ? "Stylists & Commissions" : "Top Services"}
          </button>
        ))}
      </div>
      {msg && <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">{msg}</div>}

      {tab === "summary" && summaryQ.data && (
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="rounded-xl border bg-white p-4"><p className="text-xs text-slate-500">Money received (net)</p><p className="text-2xl font-bold">₹{money.netPaid}</p><p className="text-xs text-slate-500">Gross ₹{money.grossPaid} · Refunds ₹{money.refunds}</p></div>
          <div className="rounded-xl border bg-white p-4"><p className="text-xs text-slate-500">Unpaid bills</p><p className="text-2xl font-bold">₹{money.unpaidBalance}</p><p className="text-xs text-slate-500">Completed visits: {appts.completed}</p></div>
          <div className="rounded-xl border bg-white p-4"><p className="text-xs text-slate-500">Tips collected (separate)</p><p className="text-2xl font-bold">₹{money.tipsCollected}</p><p className="text-xs text-slate-500">Marked paid out: ₹{money.tipsPaidOut}</p></div>
        </div>
      )}

      {tab === "stylists" && (
        <div className="space-y-4">
          <div className="divide-y rounded-xl border bg-white">
            {(stylistsQ.data ?? []).map((r) => (
              <div key={r.memberProfileId} className="flex flex-wrap items-center justify-between gap-2 p-4">
                <div>
                  <p className="font-medium">{r.name} <span className="text-xs text-slate-500">({r.status})</span></p>
                  <p className="text-xs text-slate-600">Earned (not paid yet): ₹{r.accrued} · Paid: ₹{r.paid} · Unpaid tips: ₹{r.tipsUnpaid}</p>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const ids = (commQ.data ?? []).filter((e) => e.memberProfileId === r.memberProfileId).map((e) => e._id);
                      if (ids.length) payCommMut.mutate(ids);
                    }}
                    disabled={!(commQ.data ?? []).some((e) => e.memberProfileId === r.memberProfileId)}
                    className="min-h-10 rounded-lg bg-emerald-800 px-3 text-xs font-medium text-white disabled:opacity-40"
                  >
                    Mark Commission Paid
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const ids = (tipsQ.data ?? []).filter((a) => a.assignedProfileId === r.memberProfileId).map((a) => a._id);
                      if (ids.length) payTipsMut.mutate(ids);
                    }}
                    disabled={!(tipsQ.data ?? []).some((a) => a.assignedProfileId === r.memberProfileId)}
                    className="min-h-10 rounded-lg border px-3 text-xs font-medium disabled:opacity-40"
                  >
                    Mark Tips Paid
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === "top" && (
        <div className="divide-y rounded-xl border bg-white">
          {(topQ.data ?? []).map((item) => (
            <div key={item.serviceId} className="flex items-center justify-between p-4">
              <p className="font-medium">{item.name} <span className="text-xs text-slate-500">· {item.count} visits</span></p>
              <p className="font-semibold">₹{item.revenue}</p>
            </div>
          ))}
          {(topQ.data ?? []).length === 0 && <p className="p-4 text-sm text-slate-500">No completed services yet.</p>}
        </div>
      )}
    </div>
  );
}
