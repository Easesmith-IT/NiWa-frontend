"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Banknote, CheckCircle2, Flame, Gift, IndianRupee, Users, Wallet } from "lucide-react";
import { ConfirmDialog } from "../../../../components/shared/ConfirmDialog";
import { CustomerAvatar } from "../../../../components/ui/customer-avatar";
import { salonApi } from "../../../../features/salon/salon-api";
import { SalonToast, type SalonFeedback } from "../../../../features/salon/salon-feedback";
import { useWorkspace } from "../../../../lib/workspace/workspace-context";

type PayoutConfirm = {
  title: string;
  description: string;
  confirmLabel: string;
  onConfirm: () => void;
};

export default function SalonReportsPage() {
  const { activeWorkspaceId } = useWorkspace();
  const qc = useQueryClient();
  const [tab, setTab] = useState<"summary" | "stylists" | "top">("summary");
  const [feedback, setFeedback] = useState<SalonFeedback | null>(null);
  const [payoutConfirm, setPayoutConfirm] = useState<PayoutConfirm | null>(null);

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
      setFeedback({ text: `Paid ₹${d.netTotal} commission to stylist!`, tone: "success" });
      qc.invalidateQueries({ queryKey: ["salon-commissions", activeWorkspaceId] });
      qc.invalidateQueries({ queryKey: ["salon-report-stylists", activeWorkspaceId] });
    },
    onError: (e: any) =>
      setFeedback({ text: e?.response?.data?.message || "Could not mark paid.", tone: "error" }),
  });

  const payTipsMut = useMutation({
    mutationFn: (appointmentIds: string[]) => salonApi.markTipsPaid({ appointmentIds, payoutMethod: "CASH" }),
    onSuccess: (d) => {
      setFeedback({ text: `Paid ${d.paidCount} tip(s) to stylist!`, tone: "success" });
      qc.invalidateQueries({ queryKey: ["salon-tips-unpaid", activeWorkspaceId] });
      qc.invalidateQueries({ queryKey: ["salon-report-stylists", activeWorkspaceId] });
      qc.invalidateQueries({ queryKey: ["salon-report-summary", activeWorkspaceId] });
    },
    onError: (e: any) =>
      setFeedback({ text: e?.response?.data?.message || "Could not mark tips paid.", tone: "error" }),
  });

  const money = summaryQ.data?.money;
  const appts = summaryQ.data?.appointments;
  const topItems = topQ.data ?? [];
  const maxTopRevenue = topItems.reduce((m: number, x: any) => Math.max(m, x.revenue || 0), 1);

  return (
    <div className="mx-auto max-w-5xl space-y-5 p-4 md:p-6">
      <div className="rounded-2xl border border-success-border bg-gradient-to-r from-success-soft via-surface to-surface p-5">
        <h1 className="text-2xl font-bold text-foreground">Money &amp; Staff Pay</h1>
        <p className="mt-1 text-sm text-foreground-secondary">
          See how much money you earned, pay your staff, and see popular services.
        </p>
      </div>

      {/* Big Colorful Tabs */}
      <div className="grid grid-cols-3 gap-2">
        {(
          [
            { key: "summary", label: "Money Summary", Icon: IndianRupee },
            { key: "stylists", label: "Pay Staff", Icon: Users },
            { key: "top", label: "Most Popular", Icon: Flame },
          ] as const
        ).map(({ key, label, Icon }) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`flex min-h-14 flex-col items-center justify-center gap-1 rounded-2xl border-2 px-2 text-xs font-bold sm:flex-row sm:gap-2 sm:text-sm ${
              tab === key
                ? "border-primary bg-primary text-primary-foreground shadow-subtle"
                : "border-border bg-surface text-foreground hover:bg-surface-hover"
            }`}
          >
            <Icon className="h-5 w-5" />
            <span>{label}</span>
          </button>
        ))}
      </div>

      {tab === "summary" && summaryQ.data && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-success-border bg-success-soft p-5">
            <div className="flex items-center justify-between text-success">
              <span className="text-xs font-bold">Money Received</span>
              <Banknote className="h-5 w-5" />
            </div>
            <p className="mt-2 text-3xl font-extrabold text-foreground tabular-nums">₹{money.netPaid}</p>
            <p className="mt-1 text-xs text-foreground-secondary">Total ₹{money.grossPaid} · Refund ₹{money.refunds}</p>
          </div>
          <div className="rounded-2xl border border-warning-border bg-warning-soft p-5">
            <div className="flex items-center justify-between text-warning">
              <span className="text-xs font-bold">Still Pending</span>
              <Wallet className="h-5 w-5" />
            </div>
            <p className="mt-2 text-3xl font-extrabold text-foreground tabular-nums">₹{money.unpaidBalance}</p>
            <p className="mt-1 text-xs text-foreground-secondary">Bills waiting for money</p>
          </div>
          <div className="rounded-2xl border border-violet-border bg-violet-soft p-5">
            <div className="flex items-center justify-between text-violet">
              <span className="text-xs font-bold">Tips for Staff</span>
              <Gift className="h-5 w-5" />
            </div>
            <p className="mt-2 text-3xl font-extrabold text-foreground tabular-nums">₹{money.tipsCollected}</p>
            <p className="mt-1 text-xs text-foreground-secondary">Given to staff: ₹{money.tipsPaidOut}</p>
          </div>
          <div className="rounded-2xl border border-info-border bg-info-soft p-5">
            <div className="flex items-center justify-between text-info">
              <span className="text-xs font-bold">Visits Done</span>
              <CheckCircle2 className="h-5 w-5" />
            </div>
            <p className="mt-2 text-3xl font-extrabold text-foreground tabular-nums">{appts.completed}</p>
            <p className="mt-1 text-xs text-foreground-secondary">Completed customer visits</p>
          </div>
        </div>
      )}

      {tab === "stylists" && (
        <div className="grid gap-3">
          {(stylistsQ.data ?? []).map((r) => {
            const commIds = (commQ.data ?? []).filter((e) => e.memberProfileId === r.memberProfileId).map((e) => e._id);
            const tipIds = (tipsQ.data ?? []).filter((a) => a.assignedProfileId === r.memberProfileId).map((a) => a._id);
            return (
              <div key={r.memberProfileId} className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-border bg-surface p-5 text-foreground">
                <div className="flex items-center gap-3">
                  <CustomerAvatar name={r.name} />
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-base font-bold text-foreground">{r.name}</p>
                      <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${r.status === "ACTIVE" ? "bg-success-soft text-success" : "bg-surface-tertiary text-muted-foreground"}`}>
                        {r.status === "ACTIVE" ? "Working" : "Not Working"}
                      </span>
                    </div>
                    <p className="mt-1 text-sm text-foreground-secondary">
                      To pay: <strong className="text-foreground">₹{r.accrued}</strong> · Tips waiting: <strong className="text-foreground">₹{r.tipsUnpaid}</strong> · Already paid: ₹{r.paid}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={commIds.length === 0 || payCommMut.isPending}
                    onClick={() =>
                      setPayoutConfirm({
                        title: `Pay ₹${r.accrued} to ${r.name}?`,
                        description: "This marks their job commission as paid in cash.",
                        confirmLabel: `Yes, Pay ₹${r.accrued}`,
                        onConfirm: () => payCommMut.mutate(commIds),
                      })
                    }
                    className="min-h-11 rounded-xl bg-primary px-4 text-xs font-bold text-primary-foreground disabled:opacity-40"
                  >
                    Pay Staff ₹{r.accrued}
                  </button>
                  <button
                    type="button"
                    disabled={tipIds.length === 0 || payTipsMut.isPending}
                    onClick={() =>
                      setPayoutConfirm({
                        title: `Give ₹${r.tipsUnpaid} tips to ${r.name}?`,
                        description: "This marks these customer tips as handed over.",
                        confirmLabel: `Yes, Give ₹${r.tipsUnpaid}`,
                        onConfirm: () => payTipsMut.mutate(tipIds),
                      })
                    }
                    className="min-h-11 rounded-xl border border-info-border bg-info-soft px-4 text-xs font-bold text-info disabled:opacity-40"
                  >
                    Pay Tips ₹{r.tipsUnpaid}
                  </button>
                </div>
              </div>
            );
          })}
          {(stylistsQ.data ?? []).length === 0 && (
            <p className="rounded-2xl border border-dashed border-border bg-surface p-8 text-center text-sm text-muted-foreground">
              No stylists added yet.
            </p>
          )}
        </div>
      )}

      {tab === "top" && (
        <div className="space-y-3 rounded-2xl border border-border bg-surface p-5 text-foreground">
          {topItems.map((item: any, idx: number) => {
            const pct = Math.max(10, Math.round(((item.revenue || 0) / maxTopRevenue) * 100));
            return (
              <div key={item.serviceId} className="space-y-1.5">
                <div className="flex items-center justify-between gap-2 text-sm">
                  <span className="font-bold text-foreground">
                    #{idx + 1} · {item.name}
                    <span className="ml-2 text-xs font-normal text-muted-foreground">({item.count} visits)</span>
                  </span>
                  <span className="text-base font-extrabold text-foreground">₹{item.revenue}</span>
                </div>
                <div className="h-3.5 w-full overflow-hidden rounded-full bg-surface-tertiary">
                  <div
                    className={`h-full rounded-full ${idx === 0 ? "bg-emerald-500" : idx === 1 ? "bg-blue-500" : "bg-violet-500"}`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            );
          })}
          {topItems.length === 0 && (
            <p className="py-8 text-center text-sm text-muted-foreground">No finished services yet.</p>
          )}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(payoutConfirm)}
        onOpenChange={(open) => { if (!open) setPayoutConfirm(null); }}
        title={payoutConfirm?.title || ""}
        description={payoutConfirm?.description}
        confirmLabel={payoutConfirm?.confirmLabel || "Confirm"}
        cancelLabel="Cancel"
        onConfirm={() => {
          payoutConfirm?.onConfirm();
          setPayoutConfirm(null);
        }}
      />

      <SalonToast feedback={feedback} onClose={() => setFeedback(null)} />
    </div>
  );
}
