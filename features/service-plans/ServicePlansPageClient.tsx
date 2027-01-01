"use client";

import React, { useEffect, useState } from "react";
import { apiClient } from "../../lib/api/api-client";
import {
  CustomerServicePlan,
  ServicePlanEntitlement,
  ServicePlanTemplate,
  servicePlansApi,
} from "./service-plans-api";

const STATUS_LABEL: Record<string, { text: string; cls: string }> = {
  PENDING_PAYMENT: { text: "Waiting for Payment", cls: "bg-amber-100 text-amber-800" },
  ACTIVE: { text: "Active", cls: "bg-emerald-100 text-emerald-800" },
  ACTIVE_EXTENDED: { text: "Extended (still has balance)", cls: "bg-blue-100 text-blue-800" },
  EXHAUSTED_AWAITING_RENEWAL: { text: "Finished — Ask to renew", cls: "bg-orange-100 text-orange-800" },
  PAUSED: { text: "Paused", cls: "bg-slate-100 text-slate-700" },
  EXPIRED: { text: "Expired", cls: "bg-rose-100 text-rose-700" },
  ENDED: { text: "Stopped", cls: "bg-slate-100 text-slate-600" },
  CANCELLED: { text: "Cancelled", cls: "bg-rose-100 text-rose-700" },
};

export function ServicePlansPageClient() {
  const [tab, setTab] = useState<"customers" | "models">("customers");
  const [subs, setSubs] = useState<CustomerServicePlan[]>([]);
  const [templates, setTemplates] = useState<ServicePlanTemplate[]>([]);
  const [starters, setStarters] = useState<ServicePlanTemplate[]>([]);
  const [laundryOptions, setLaundryOptions] = useState<
    Array<{
      entitlementKey: string;
      label: string;
      allowedUnits: Array<"PCS" | "KG" | "COUNT" | "AMOUNT" | "UNLIMITED">;
      defaultUnit: "PCS" | "KG" | "COUNT" | "AMOUNT" | "UNLIMITED";
    }>
  >([]);
  const [needsRenewalOnly, setNeedsRenewalOnly] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [showAssign, setShowAssign] = useState(false);
  const [people, setPeople] = useState<Array<{ _id: string; displayName: string }>>([]);
  const [assignForm, setAssignForm] = useState({
    customerId: "",
    planId: "",
    activateImmediately: false,
    overridePrice: "",
  });

  // Simple create plan form state
  const [showCreateModel, setShowCreateModel] = useState(false);
  const [form, setForm] = useState<ServicePlanTemplate>({
    code: "",
    name: "",
    price: 999,
    taxRatePercent: 0,
    hsnSacCode: "",
    billingCycle: "MONTHLY",
    durationDays: 30,
    expiryPolicy: "FIXED_PERIOD",
    exhaustionMode: "BY_QUANTITY",
    maxExtensionDays: null,
    onExhaustedAction: "ASK_RENEWAL",
    entitlements: [{ entitlementKey: "laundry:ANY_CLOTHES", label: "Clothes", unit: "PCS", includedQuantity: 30 }],
  });

  async function loadAll() {
    setLoading(true);
    setError(null);
    try {
      const [subRes, tplRes, starterRes] = await Promise.all([
        servicePlansApi.listSubscriptions(needsRenewalOnly ? { needsRenewal: true } : undefined),
        servicePlansApi.listTemplates(true),
        servicePlansApi.getStarterTemplates(),
      ]);
      setSubs(subRes.data);
      setTemplates(tplRes);
      setStarters(starterRes);
      try {
        const peopleRes = await apiClient.get("/crm/people", { params: { limit: 100 } });
        const list = peopleRes.data?.data ?? peopleRes.data ?? [];
        setPeople(Array.isArray(list) ? list : []);
      } catch {
        setPeople([]);
      }
      try {
        const lndRes = await apiClient.get("/laundry/settings", { params: { intake: "true" } });
        const lnd = lndRes.data?.data;
        if (lnd && Array.isArray(lnd.serviceMappings)) {
          const opts: Array<{
            entitlementKey: string;
            label: string;
            allowedUnits: Array<"PCS" | "KG" | "COUNT" | "AMOUNT" | "UNLIMITED">;
            defaultUnit: "PCS" | "KG" | "COUNT" | "AMOUNT" | "UNLIMITED";
          }> = lnd.serviceMappings
            .filter((m: any) => m.isProvided !== false && m.isActive !== false)
            .map((m: any) => ({
              entitlementKey: `laundry:${m.code}`,
              label: m.label,
              // KG services offer BOTH KG and PCS; PIECE services offer PCS
              allowedUnits:
                m.billingMode === "KG"
                  ? ["KG", "PCS", "AMOUNT", "UNLIMITED"]
                  : ["PCS", "AMOUNT", "UNLIMITED"],
              defaultUnit: m.billingMode === "KG" ? "KG" : "PCS",
            }));
          for (const a of lnd.addOnRates || []) {
            if (a.isActive === false) continue;
            const u = a.billingMode === "KG" ? "KG" : a.billingMode === "PIECE" ? "PCS" : "COUNT";
            opts.push({
              entitlementKey: `laundry:ADDON:${a.code}`,
              label: `Add-on: ${a.label}`,
              allowedUnits: [u, "AMOUNT", "UNLIMITED"],
              defaultUnit: u,
            });
          }
          opts.push(
            { entitlementKey: "laundry:ANY_CLOTHES", label: "Any Laundry / Press Clothes", allowedUnits: ["PCS", "UNLIMITED"], defaultUnit: "PCS" },
            { entitlementKey: "laundry:URGENT", label: "Urgent Express Pickups", allowedUnits: ["COUNT", "UNLIMITED"], defaultUnit: "COUNT" },
            { entitlementKey: "general:CREDIT", label: "Total Credit Value", allowedUnits: ["AMOUNT"], defaultUnit: "AMOUNT" }
          );
          setLaundryOptions(opts);
        }
      } catch {
        setLaundryOptions([]);
      }
    } catch (e: any) {
      setError(e?.response?.data?.message || e?.message || "Could not load plans. Make sure Monthly Plans is turned on.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadAll();
  }, [needsRenewalOnly]);

  async function handleAction(id: string, fn: () => Promise<unknown>) {
    setBusyId(id);
    setError(null);
    try {
      await fn();
      await loadAll();
    } catch (e: any) {
      setError(e?.response?.data?.message || e?.message || "Action failed");
    } finally {
      setBusyId(null);
    }
  }

  async function handleCreateTemplate(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      await servicePlansApi.createTemplate({
        ...form,
        code: form.code.trim().toUpperCase() || `PLAN_${Date.now()}`,
      });
      setShowCreateModel(false);
      await loadAll();
    } catch (err: any) {
      setError(err?.response?.data?.message || err?.message || "Could not save plan");
    }
  }

  async function handleAssignPlan(e: React.FormEvent) {
    e.preventDefault();
    if (!assignForm.customerId || !assignForm.planId) return;
    setError(null);
    try {
      await servicePlansApi.enrollSubscription({
        customerType: "PERSON",
        customerId: assignForm.customerId,
        planId: assignForm.planId,
        activateImmediately: assignForm.activateImmediately,
        ...(assignForm.overridePrice.trim() !== ""
          ? { overrides: { price: Number(assignForm.overridePrice) } }
          : {}),
      });
      setShowAssign(false);
      setAssignForm({ customerId: "", planId: "", activateImmediately: false, overridePrice: "" });
      await loadAll();
    } catch (err: any) {
      setError(err?.response?.data?.message || err?.message || "Could not assign plan");
    }
  }

  function applyStarter(tpl: ServicePlanTemplate) {
    setForm({
      ...tpl,
      code: `${tpl.code}_${Math.floor(Math.random() * 90 + 10)}`,
      entitlements: tpl.entitlements.map((e) => ({ ...e })),
    });
    setShowCreateModel(true);
  }

  function updateEntitlement(idx: number, patch: Partial<ServicePlanEntitlement>) {
    setForm((prev) => ({
      ...prev,
      entitlements: prev.entitlements.map((item, i) => (i === idx ? { ...item, ...patch } : item)),
    }));
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Monthly Plans</h1>
          <p className="text-sm text-slate-500">
            Create reusable plans for any service, assign them to customers, and track what is left.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setTab("customers")}
            className={`rounded-lg px-4 py-2 text-sm font-medium ${
              tab === "customers" ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-700"
            }`}
          >
            Customer Plans ({subs.length})
          </button>
          <button
            onClick={() => setTab("models")}
            className={`rounded-lg px-4 py-2 text-sm font-medium ${
              tab === "models" ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-700"
            }`}
          >
            Plan Models ({templates.length})
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {tab === "customers" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <label className="flex items-center gap-2 text-sm text-slate-700">
              <input
                type="checkbox"
                checked={needsRenewalOnly}
                onChange={(e) => setNeedsRenewalOnly(e.target.checked)}
              />
              Show only plans finished &amp; waiting to renew
            </label>
            <button
              onClick={() => setShowAssign((v) => !v)}
              className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white"
            >
              {showAssign ? "Close Assign" : "+ Assign Plan"}
            </button>
          </div>

          {showAssign && (
            <form onSubmit={handleAssignPlan} className="grid gap-3 rounded-xl border border-slate-200 bg-white p-4 md:grid-cols-5">
              <select
                required
                value={assignForm.customerId}
                onChange={(e) => setAssignForm({ ...assignForm, customerId: e.target.value })}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="">Choose customer…</option>
                {people.map((p) => (
                  <option key={p._id} value={p._id}>
                    {p.displayName}
                  </option>
                ))}
              </select>
              <select
                required
                value={assignForm.planId}
                onChange={(e) => setAssignForm({ ...assignForm, planId: e.target.value })}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="">Choose plan model…</option>
                {templates
                  .filter((t) => t.isActive !== false && t._id)
                  .map((t) => (
                    <option key={t._id} value={t._id}>
                      {t.name} (₹{t.price})
                    </option>
                  ))}
              </select>
              <input
                type="number"
                min={0}
                placeholder="Custom price (Owner/Admin)"
                value={assignForm.overridePrice}
                onChange={(e) => setAssignForm({ ...assignForm, overridePrice: e.target.value })}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <label className="flex items-center gap-2 text-xs text-slate-700">
                <input
                  type="checkbox"
                  checked={assignForm.activateImmediately}
                  onChange={(e) => setAssignForm({ ...assignForm, activateImmediately: e.target.checked })}
                />
                Activate now (cash/trusted)
              </label>
              <button type="submit" className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white">
                Assign Plan
              </button>
            </form>
          )}

          {loading ? (
            <p className="text-sm text-slate-500">Loading customer plans…</p>
          ) : subs.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500">
              No customer plans yet. Create a plan model first, then assign it to a customer.
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {subs.map((sub) => {
                const st = STATUS_LABEL[sub.effectiveStatus || sub.status] || {
                  text: sub.status,
                  cls: "bg-slate-100 text-slate-700",
                };
                return (
                  <div key={sub._id} className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-base font-semibold text-slate-900">{sub.customer.displayName}</p>
                        <p className="text-xs text-slate-500">
                          {sub.planName} · {sub.subscriptionNumber} · {sub.currency} {sub.price}
                        </p>
                      </div>
                      <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${st.cls}`}>{st.text}</span>
                    </div>

                    {sub.paymentAttentionRequired && (
                      <div className="rounded-md bg-amber-50 px-3 py-1.5 text-xs font-medium text-amber-800">
                        Payment reversed — follow up with customer
                      </div>
                    )}

                    <div className="space-y-2">
                      {sub.balances.map((b) => {
                        const pct =
                          b.allocated && b.allocated > 0
                            ? Math.min(100, Math.round((b.used / b.allocated) * 100))
                            : 0;
                        return (
                          <div key={b.entitlementKey} className="space-y-1">
                            <div className="flex items-center justify-between text-xs text-slate-700">
                              <span>
                                {b.label} {b.isPerk ? "(Bonus)" : ""}
                              </span>
                              <span className="font-medium">
                                {b.unit === "UNLIMITED"
                                  ? "Unlimited"
                                  : `${b.used} used · ${b.remaining ?? 0} ${b.unit} left`}
                              </span>
                            </div>
                            {b.unit !== "UNLIMITED" && (
                              <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                                <div className="h-full bg-emerald-500" style={{ width: `${pct}%` }} />
                              </div>
                            )}
                            {sub.canRedeem && (
                              <button
                                disabled={busyId === sub._id}
                                onClick={() =>
                                  handleAction(sub._id, () =>
                                    servicePlansApi.deductUsage(sub._id, {
                                      entitlementKey: b.entitlementKey,
                                      quantity: 1,
                                      note: "Used manually",
                                    })
                                  )
                                }
                                className="rounded border border-slate-300 px-2 py-0.5 text-xs text-slate-700 hover:bg-slate-50"
                              >
                                -1 Use Credit
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>

                    <div className="flex flex-wrap gap-2 border-t border-slate-100 pt-3">
                      {sub.status === "PENDING_PAYMENT" && (
                        <button
                          disabled={busyId === sub._id}
                          onClick={() => handleAction(sub._id, () => servicePlansApi.activateSubscription(sub._id))}
                          className="rounded-md bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white"
                        >
                          Activate Now
                        </button>
                      )}
                      {(sub.status === "ACTIVE" || sub.status === "ACTIVE_EXTENDED") && (
                        <button
                          disabled={busyId === sub._id}
                          onClick={() => handleAction(sub._id, () => servicePlansApi.pauseSubscription(sub._id))}
                          className="rounded-md bg-slate-100 px-3 py-1.5 text-xs font-medium text-slate-700"
                        >
                          Pause
                        </button>
                      )}
                      {sub.status === "PAUSED" && (
                        <button
                          disabled={busyId === sub._id}
                          onClick={() => handleAction(sub._id, () => servicePlansApi.resumeSubscription(sub._id))}
                          className="rounded-md bg-blue-600 px-3 py-1.5 text-xs font-medium text-white"
                        >
                          Resume
                        </button>
                      )}
                      {(sub.effectiveStatus === "EXHAUSTED_AWAITING_RENEWAL" ||
                        sub.status === "EXPIRED" ||
                        sub.status === "ENDED") && (
                        <button
                          disabled={busyId === sub._id}
                          onClick={() => handleAction(sub._id, () => servicePlansApi.renewSubscription(sub._id))}
                          className="rounded-md bg-slate-900 px-3 py-1.5 text-xs font-medium text-white"
                        >
                          Renew Plan
                        </button>
                      )}
                      {sub.status !== "ENDED" && sub.status !== "CANCELLED" && (
                        <button
                          disabled={busyId === sub._id}
                          onClick={() =>
                            handleAction(sub._id, () =>
                              servicePlansApi.stopSubscription(sub._id, "Stopped by staff", "STOP")
                            )
                          }
                          className="rounded-md border border-rose-200 px-3 py-1.5 text-xs font-medium text-rose-700"
                        >
                          Stop Billing
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {tab === "models" && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-medium text-slate-900">Your Plan Models</h2>
            <button
              onClick={() => setShowCreateModel((v) => !v)}
              className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white"
            >
              {showCreateModel ? "Close Form" : "+ New Plan Model"}
            </button>
          </div>

          {!showCreateModel && starters.length > 0 && (
            <div className="space-y-2">
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Quick Starter Templates</p>
              <div className="flex flex-wrap gap-2">
                {starters.map((st) => (
                  <button
                    key={st.code}
                    onClick={() => applyStarter(st)}
                    className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-left text-xs hover:bg-slate-50"
                  >
                    <div className="font-semibold text-slate-800">{st.name}</div>
                    <div className="text-slate-500">₹{st.price} · {st.durationDays} days</div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {showCreateModel && (
            <form onSubmit={handleCreateTemplate} className="space-y-4 rounded-xl border border-slate-200 bg-white p-5">
              <div className="grid gap-3 md:grid-cols-3">
                <input
                  required
                  placeholder="Plan Name (e.g., 90 Clothes Mix)"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
                <input
                  required
                  placeholder="Code (e.g., MIX_90)"
                  value={form.code}
                  onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
                <input
                  type="number"
                  min={0}
                  required
                  placeholder="Price"
                  value={form.price}
                  onChange={(e) => setForm({ ...form, price: Number(e.target.value) })}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div className="grid gap-3 md:grid-cols-4">
                <input
                  type="number"
                  min={1}
                  placeholder="Days (30 = monthly)"
                  value={form.durationDays}
                  onChange={(e) => setForm({ ...form, durationDays: Number(e.target.value) })}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
                <input
                  type="number"
                  min={0}
                  max={100}
                  placeholder="GST % (optional)"
                  value={form.taxRatePercent ?? 0}
                  onChange={(e) => setForm({ ...form, taxRatePercent: Number(e.target.value) })}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
                <input
                  placeholder="HSN / SAC (optional)"
                  value={form.hsnSacCode ?? ""}
                  onChange={(e) => setForm({ ...form, hsnSacCode: e.target.value.toUpperCase() })}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
                <select
                  value={form.onExhaustedAction}
                  onChange={(e) =>
                    setForm({ ...form, onExhaustedAction: e.target.value as "ASK_RENEWAL" | "STOP_BILLING" })
                  }
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                >
                  <option value="ASK_RENEWAL">When finished: Ask to renew</option>
                  <option value="STOP_BILLING">When finished: Stop billing</option>
                </select>
              </div>

              <div className="flex flex-wrap items-center gap-4 rounded-lg bg-slate-50 p-3 text-sm">
                <label className="flex items-center gap-2 font-medium text-slate-800">
                  <input
                    type="checkbox"
                    checked={form.expiryPolicy === "EXTEND_UNTIL_EXHAUSTED"}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        expiryPolicy: e.target.checked ? "EXTEND_UNTIL_EXHAUSTED" : "FIXED_PERIOD",
                      })
                    }
                  />
                  Extend plan if not fully used (no new bill until finished)
                </label>
                {form.expiryPolicy === "EXTEND_UNTIL_EXHAUSTED" && (
                  <input
                    type="number"
                    min={1}
                    placeholder="Max extra days (optional)"
                    value={form.maxExtensionDays ?? ""}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        maxExtensionDays: e.target.value ? Number(e.target.value) : null,
                      })
                    }
                    className="w-48 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
                  />
                )}
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-medium text-slate-800">Included Services &amp; Limits</p>
                  <button
                    type="button"
                    onClick={() =>
                      setForm((prev) => ({
                        ...prev,
                        entitlements: [
                          ...prev.entitlements,
                          { entitlementKey: "laundry:SI", label: "Steam Iron", unit: "PCS", includedQuantity: 10 },
                        ],
                      }))
                    }
                    className="text-xs font-medium text-blue-600"
                  >
                    + Add another service
                  </button>
                </div>
                {form.entitlements.map((ent, idx) => {
                  const matchedOpt = laundryOptions.find(
                    (o) => o.entitlementKey.toUpperCase() === ent.entitlementKey.toUpperCase()
                  );
                  const allowedUnits = matchedOpt?.allowedUnits ?? ["PCS", "KG", "COUNT", "AMOUNT", "UNLIMITED"];
                  return (
                  <div key={idx} className="grid gap-2 md:grid-cols-5">
                    {laundryOptions.length > 0 ? (
                      <select
                        value={matchedOpt ? matchedOpt.entitlementKey : "__CUSTOM__"}
                        onChange={(e) => {
                          const picked = laundryOptions.find((o) => o.entitlementKey === e.target.value);
                          if (picked) {
                            updateEntitlement(idx, {
                              entitlementKey: picked.entitlementKey,
                              label: picked.label,
                              unit: picked.defaultUnit,
                              includedQuantity: picked.defaultUnit === "UNLIMITED" ? null : ent.includedQuantity ?? 10,
                            });
                          }
                        }}
                        className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                      >
                        {laundryOptions.map((o) => (
                          <option key={o.entitlementKey} value={o.entitlementKey}>
                            {o.label} ({o.defaultUnit === "KG" ? "KG / PCS" : o.defaultUnit})
                          </option>
                        ))}
                        {!matchedOpt && <option value="__CUSTOM__">Custom: {ent.entitlementKey}</option>}
                      </select>
                    ) : (
                      <input
                        placeholder="Key (e.g., laundry:SI)"
                        value={ent.entitlementKey}
                        onChange={(e) => updateEntitlement(idx, { entitlementKey: e.target.value })}
                        className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                      />
                    )}
                    <input
                      placeholder="Label"
                      value={ent.label}
                      onChange={(e) => updateEntitlement(idx, { label: e.target.value })}
                      className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                    />
                    <select
                      value={ent.unit}
                      onChange={(e) => updateEntitlement(idx, { unit: e.target.value as any })}
                      className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                    >
                      {allowedUnits.includes("PCS") && <option value="PCS">Clothes / Pieces (PCS)</option>}
                      {allowedUnits.includes("KG") && <option value="KG">Weight (KG)</option>}
                      {allowedUnits.includes("COUNT") && <option value="COUNT">Visits / Uses (COUNT)</option>}
                      {allowedUnits.includes("AMOUNT") && <option value="AMOUNT">Credit Value (AMOUNT)</option>}
                      {allowedUnits.includes("UNLIMITED") && <option value="UNLIMITED">Unlimited</option>}
                    </select>
                    <input
                      type="number"
                      min={0}
                      disabled={ent.unit === "UNLIMITED"}
                      placeholder="Limit"
                      value={ent.includedQuantity ?? ""}
                      onChange={(e) => updateEntitlement(idx, { includedQuantity: Number(e.target.value) })}
                      className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                    />
                    <div className="flex items-center justify-between gap-2">
                      <label className="flex items-center gap-1.5 text-xs text-slate-600">
                        <input
                          type="checkbox"
                          checked={Boolean(ent.isPerk)}
                          onChange={(e) => updateEntitlement(idx, { isPerk: e.target.checked })}
                        />
                        Bonus perk
                      </label>
                      {form.entitlements.length > 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            setForm((prev) => ({
                              ...prev,
                              entitlements: prev.entitlements.filter((_, i) => i !== idx),
                            }))
                          }
                          className="text-xs font-medium text-rose-600 hover:underline"
                        >
                          Remove
                        </button>
                      )}
                    </div>
                  </div>
                  );
                })}
              </div>

              <button type="submit" className="rounded-lg bg-emerald-600 px-5 py-2 text-sm font-medium text-white">
                Save Plan Model
              </button>
            </form>
          )}

          <div className="grid gap-4 md:grid-cols-2">
            {templates.map((tpl) => (
              <div key={tpl._id || tpl.code} className="space-y-2 rounded-xl border border-slate-200 bg-white p-4">
                <div className="flex items-center justify-between">
                  <p className="font-semibold text-slate-900">{tpl.name}</p>
                  <span className="text-sm font-semibold text-slate-800">₹{tpl.price}</span>
                </div>
                <p className="text-xs text-slate-500">
                  {tpl.durationDays} days ·{" "}
                  {tpl.expiryPolicy === "EXTEND_UNTIL_EXHAUSTED"
                    ? "Extends until fully used"
                    : "Fixed period"}
                </p>
                <ul className="space-y-1 text-xs text-slate-700">
                  {tpl.entitlements.map((e, i) => (
                    <li key={i}>
                      • {e.label}:{" "}
                      {e.unit === "UNLIMITED" ? "Unlimited" : `${e.includedQuantity} ${e.unit}`}
                      {e.isPerk ? " (bonus)" : ""}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
