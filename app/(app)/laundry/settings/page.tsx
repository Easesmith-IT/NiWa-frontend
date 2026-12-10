"use client";

import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Save, Loader2, Plus, Trash2 } from "lucide-react";
import { useLaundrySettings } from "../../../../features/laundry/laundry.queries";
import {
  updateLaundrySettings,
  type LaundryServiceMapping,
  type LaundrySettings,
} from "../../../../features/laundry/laundry-api";
import { getServiceLabel } from "../../../../features/laundry/laundry-labels";
import { useWorkspace } from "../../../../lib/workspace/workspace-context";
import { apiClient } from "../../../../lib/api/api-client";

export default function LaundrySettingsPage() {
  const { activeWorkspaceId: workspaceId } = useWorkspace();
  const qc = useQueryClient();
  const { data: settings, isLoading } = useLaundrySettings();

  const [tab, setTab] = useState<"PRICES" | "ADVANCED">("PRICES");

  const { data: serviceProducts } = useQuery({
    queryKey: ["laundry-service-variants", workspaceId],
    queryFn: async () => {
      const res = await apiClient.get("/products", { params: { productType: "SERVICE", limit: 100 } });
      const products = res.data?.data || [];
      const variants: Array<{ id: string; label: string }> = [];
      for (const p of products) {
        if (p.defaultVariant?._id) {
          variants.push({ id: p.defaultVariant._id, label: `${p.name} — ${p.defaultVariant.name}` });
        }
        for (const v of p.variants || []) {
          if (!variants.some((x) => x.id === v._id)) {
            variants.push({ id: v._id, label: `${p.name} — ${v.name}` });
          }
        }
      }
      return variants;
    },
    enabled: Boolean(workspaceId),
  });

  const [timezone, setTimezone] = useState("Asia/Calcutta");
  const [mappings, setMappings] = useState<LaundryServiceMapping[]>([]);
  const [dcItemRates, setDcItemRates] = useState<LaundrySettings["dcItemRates"]>([]);
  const [addOnRates, setAddOnRates] = useState<LaundrySettings["addOnRates"]>([]);
  const [urgentMode, setUrgentMode] = useState<"FLAT" | "PERCENT" | "PER_UNIT">("FLAT");
  const [urgentValue, setUrgentValue] = useState("0");
  const [urgentVariantId, setUrgentVariantId] = useState("");
  const [allowPartialUrgency, setAllowPartialUrgency] = useState(true);
  const [allowPartialHandover, setAllowPartialHandover] = useState(true);
  const [allowUnpaidHandover, setAllowUnpaidHandover] = useState(false);
  const [tagWidth, setTagWidth] = useState("50");
  const [tagHeight, setTagHeight] = useState("30");
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!settings) return;
    setTimezone(settings.timezone || "Asia/Calcutta");
    setMappings(settings.serviceMappings || []);
    setDcItemRates(settings.dcItemRates || []);
    setAddOnRates(settings.addOnRates || []);
    setUrgentMode(settings.urgentFeePolicy?.mode || "FLAT");
    setUrgentValue(String(settings.urgentFeePolicy?.value ?? 0));
    setUrgentVariantId(settings.urgentFeePolicy?.productVariantId || "");
    setAllowPartialUrgency(Boolean(settings.urgentFeePolicy?.allowPartialUrgency ?? true));
    setAllowPartialHandover(Boolean(settings.policies?.allowPartialHandover));
    setAllowUnpaidHandover(Boolean(settings.policies?.allowUnpaidHandover));
    setTagWidth(String(settings.policies?.tagPaperWidthMm ?? 50));
    setTagHeight(String(settings.policies?.tagPaperHeightMm ?? 30));
  }, [settings]);

  const saveMutation = useMutation({
    mutationFn: () =>
      updateLaundrySettings({
        expectedRevision: settings?.revision,
        timezone,
        serviceMappings: mappings,
        dcItemRates,
        addOnRates,
        urgentFeePolicy: {
          mode: urgentMode,
          value: Number(urgentValue || 0),
          productVariantId: urgentVariantId || null,
          allowPartialUrgency,
        },
        policies: {
          ...settings?.policies,
          allowPartialHandover,
          allowUnpaidHandover,
          tagPaperWidthMm: Number(tagWidth || 50),
          tagPaperHeightMm: Number(tagHeight || 30),
        },
      }),
    onSuccess: () => {
      setSavedNotice("Settings saved!");
      qc.invalidateQueries({ queryKey: ["laundry", workspaceId] });
    },
    onError: (err: any) => {
      setSavedNotice(err?.response?.data?.message || err?.message || "Failed to save settings");
    },
  });

  if (isLoading) {
    return (
      <div className="p-8 flex items-center text-sm text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin mr-2" /> Loading Laundry Settings...
      </div>
    );
  }

  return (
    <div className="p-6 max-w-5xl mx-auto space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Laundry Settings &amp; Prices</h1>
          <p className="text-sm text-muted-foreground">
            Set your per-Kg rates, Dry Clean item prices, and Express fees.
          </p>
        </div>
        <button
          onClick={() => saveMutation.mutate()}
          disabled={saveMutation.isPending}
          className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90"
        >
          <Save className="h-4 w-4" />
          {saveMutation.isPending ? "Saving..." : "Save Changes"}
        </button>
      </div>

      {/* Simple 2-Tab Split */}
      <div className="inline-flex rounded-lg border bg-muted/40 p-1 text-xs font-medium">
        <button
          type="button"
          onClick={() => setTab("PRICES")}
          className={`rounded-md px-4 py-1.5 ${
            tab === "PRICES" ? "bg-background shadow-sm text-foreground" : "text-muted-foreground"
          }`}
        >
          Prices &amp; Services
        </button>
        <button
          type="button"
          onClick={() => setTab("ADVANCED")}
          className={`rounded-md px-4 py-1.5 ${
            tab === "ADVANCED" ? "bg-background shadow-sm text-foreground" : "text-muted-foreground"
          }`}
        >
          Advanced &amp; Hardware
        </button>
      </div>

      {savedNotice && <div className="rounded-lg border bg-muted/50 p-3 text-sm">{savedNotice}</div>}

      {tab === "PRICES" ? (
        <div className="space-y-6">
          {/* Basic Service Rates */}
          <div className="rounded-xl border bg-card p-5 space-y-4">
            <h2 className="font-semibold text-sm">Service Prices (Per Kg)</h2>
            <div className="space-y-2.5">
              {mappings.map((m, idx) => (
                <div
                  key={m.code}
                  className="grid grid-cols-1 md:grid-cols-4 gap-3 items-center border rounded-xl p-3 text-sm"
                >
                  <div>
                    <div className="font-semibold">{getServiceLabel(m.code, settings)}</div>
                    <div className="text-xs text-muted-foreground">
                      {m.billingMode === "PIECE" ? "Priced per item below" : "Priced by weight (Kg)"}
                    </div>
                  </div>
                  <div>
                    <label className="text-xs text-muted-foreground">Price (₹ / Kg)</label>
                    <input
                      type="number"
                      disabled={m.billingMode === "PIECE"}
                      value={m.ratePerUnit ?? ""}
                      onChange={(e) => {
                        const val = e.target.value === "" ? null : Number(e.target.value);
                        setMappings((prev) =>
                          prev.map((row, i) => (i === idx ? { ...row, ratePerUnit: val } : row))
                        );
                      }}
                      className="mt-1 w-full rounded-lg border px-2.5 py-1.5 text-sm disabled:opacity-50"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-muted-foreground">Minimum Weight (Kg)</label>
                    <input
                      type="number"
                      disabled={m.billingMode !== "KG"}
                      value={m.minimumBillingWeightKg ?? ""}
                      onChange={(e) => {
                        const val = e.target.value === "" ? null : Number(e.target.value);
                        setMappings((prev) =>
                          prev.map((row, i) => (i === idx ? { ...row, minimumBillingWeightKg: val } : row))
                        );
                      }}
                      className="mt-1 w-full rounded-lg border px-2.5 py-1.5 text-sm disabled:opacity-50"
                    />
                  </div>
                  <label className="flex items-center gap-2 text-xs pt-4 md:pt-0">
                    <input
                      type="checkbox"
                      checked={m.isActive}
                      onChange={(e) =>
                        setMappings((prev) =>
                          prev.map((row, i) => (i === idx ? { ...row, isActive: e.target.checked } : row))
                        )
                      }
                    />
                    Offer this service
                  </label>
                </div>
              ))}
            </div>
          </div>

          {/* Dry Clean Piece Rates */}
          <div className="rounded-xl border bg-card p-5 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-semibold text-sm">Dry Clean Item Prices</h2>
                <p className="text-xs text-muted-foreground">Items priced per piece (e.g. Suit, Saree, Blanket).</p>
              </div>
              <button
                onClick={() =>
                  setDcItemRates((prev) => [
                    ...prev,
                    { productVariantId: serviceProducts?.[0]?.id || "", label: "Garment", ratePerPiece: 70, isActive: true },
                  ])
                }
                className="inline-flex items-center gap-1 rounded-lg border px-3 py-1.5 text-xs font-medium hover:bg-muted"
              >
                <Plus className="h-3.5 w-3.5" /> Add Item
              </button>
            </div>
            {dcItemRates.map((item, idx) => (
              <div key={idx} className="grid grid-cols-1 md:grid-cols-3 gap-2.5 items-center border rounded-xl p-3 text-xs">
                <input
                  value={item.label}
                  onChange={(e) =>
                    setDcItemRates((prev) => prev.map((r, i) => (i === idx ? { ...r, label: e.target.value } : r)))
                  }
                  placeholder="Item name (e.g. Suit 2 pcs)"
                  className="rounded-lg border px-2.5 py-1.5"
                />
                <input
                  type="number"
                  value={item.ratePerPiece}
                  onChange={(e) =>
                    setDcItemRates((prev) =>
                      prev.map((r, i) => (i === idx ? { ...r, ratePerPiece: Number(e.target.value) } : r))
                    )
                  }
                  placeholder="Price ₹ per piece"
                  className="rounded-lg border px-2.5 py-1.5"
                />
                <button
                  onClick={() => setDcItemRates((prev) => prev.filter((_, i) => i !== idx))}
                  className="inline-flex items-center gap-1 text-rose-600 hover:underline justify-self-end"
                >
                  <Trash2 className="h-3.5 w-3.5" /> Remove
                </button>
              </div>
            ))}
          </div>

          {/* Express / Urgent Fee */}
          <div className="rounded-xl border bg-card p-5 space-y-3">
            <h2 className="font-semibold text-sm">Express / Urgent Fee</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
              <div>
                <label className="text-xs text-muted-foreground">How to charge extra for Urgent</label>
                <select
                  value={urgentMode}
                  onChange={(e) => setUrgentMode(e.target.value as any)}
                  className="mt-1 w-full rounded-lg border px-3 py-2 text-sm bg-background"
                >
                  <option value="FLAT">Fixed Extra Amount (₹)</option>
                  <option value="PERCENT">Percentage Extra (%)</option>
                  <option value="PER_UNIT">Extra Per Kg / Piece (₹)</option>
                </select>
              </div>
              <div>
                <label className="text-xs text-muted-foreground">Amount</label>
                <input
                  type="number"
                  value={urgentValue}
                  onChange={(e) => setUrgentValue(e.target.value)}
                  className="mt-1 w-full rounded-lg border px-3 py-2 text-sm"
                />
              </div>
            </div>
          </div>

          {/* Add-on Charges */}
          <div className="rounded-xl border bg-card p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-semibold text-sm">Extra Add-Ons (Starch, Stain Removal, etc.)</h2>
              <button
                onClick={() =>
                  setAddOnRates((prev) => [
                    ...prev,
                    {
                      code: `ADDON_${prev.length + 1}`,
                      label: "Starch",
                      billingMode: "PIECE",
                      productVariantId: serviceProducts?.[0]?.id || null,
                      rate: 20,
                      isActive: true,
                    },
                  ])
                }
                className="inline-flex items-center gap-1 rounded-lg border px-3 py-1.5 text-xs font-medium hover:bg-muted"
              >
                <Plus className="h-3.5 w-3.5" /> Add Extra
              </button>
            </div>
            {addOnRates.map((a, idx) => (
              <div key={idx} className="grid grid-cols-1 md:grid-cols-3 gap-2.5 items-center border rounded-xl p-3 text-xs">
                <input
                  value={a.label}
                  onChange={(e) =>
                    setAddOnRates((prev) => prev.map((r, i) => (i === idx ? { ...r, label: e.target.value } : r)))
                  }
                  placeholder="Name (e.g. Starch)"
                  className="rounded-lg border px-2.5 py-1.5"
                />
                <input
                  type="number"
                  value={a.rate}
                  onChange={(e) =>
                    setAddOnRates((prev) =>
                      prev.map((r, i) => (i === idx ? { ...r, rate: Number(e.target.value) } : r))
                    )
                  }
                  placeholder="Price ₹"
                  className="rounded-lg border px-2.5 py-1.5"
                />
                <button
                  onClick={() => setAddOnRates((prev) => prev.filter((_, i) => i !== idx))}
                  className="inline-flex items-center gap-1 text-rose-600 hover:underline justify-self-end"
                >
                  <Trash2 className="h-3.5 w-3.5" /> Remove
                </button>
              </div>
            ))}
          </div>
        </div>
      ) : (
        /* ADVANCED & HARDWARE TAB */
        <div className="space-y-6">
          <div className="rounded-xl border bg-card p-5 space-y-4">
            <div>
              <h2 className="font-semibold text-sm">Catalog / Billing Product Links</h2>
              <p className="text-xs text-muted-foreground">
                Link each laundry service to a SERVICE item in your catalog for invoicing.
              </p>
            </div>
            <div className="space-y-2">
              {mappings.map((m, idx) => (
                <div key={m.code} className="grid grid-cols-1 md:grid-cols-2 gap-3 items-center border rounded-lg p-3 text-xs">
                  <div className="font-semibold">
                    {m.code} — {m.label} ({m.billingMode})
                  </div>
                  <select
                    value={m.productVariantId || ""}
                    disabled={m.billingMode === "PIECE"}
                    onChange={(e) =>
                      setMappings((prev) =>
                        prev.map((row, i) =>
                          i === idx ? { ...row, productVariantId: e.target.value || null } : row
                        )
                      )
                    }
                    className="w-full rounded-lg border px-2.5 py-1.5 bg-background disabled:opacity-50"
                  >
                    <option value="">{m.billingMode === "PIECE" ? "Linked per Dry Clean item" : "Select SERVICE product..."}</option>
                    {(serviceProducts || []).map((v) => (
                      <option key={v.id} value={v.id}>{v.label}</option>
                    ))}
                  </select>
                </div>
              ))}

              {dcItemRates.map((item, idx) => (
                <div key={`dc-${idx}`} className="grid grid-cols-1 md:grid-cols-2 gap-3 items-center border rounded-lg p-3 text-xs">
                  <div className="font-semibold">Dry Clean: {item.label}</div>
                  <select
                    value={item.productVariantId}
                    onChange={(e) =>
                      setDcItemRates((prev) =>
                        prev.map((r, i) => (i === idx ? { ...r, productVariantId: e.target.value } : r))
                      )
                    }
                    className="w-full rounded-lg border px-2.5 py-1.5 bg-background"
                  >
                    <option value="">Select SERVICE product...</option>
                    {(serviceProducts || []).map((v) => (
                      <option key={v.id} value={v.id}>{v.label}</option>
                    ))}
                  </select>
                </div>
              ))}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 items-center border rounded-lg p-3 text-xs">
                <div className="font-semibold">Urgent Fee Billing Item</div>
                <select
                  value={urgentVariantId}
                  onChange={(e) => setUrgentVariantId(e.target.value)}
                  className="w-full rounded-lg border px-2.5 py-1.5 bg-background"
                >
                  <option value="">Select SERVICE product...</option>
                  {(serviceProducts || []).map((v) => (
                    <option key={v.id} value={v.id}>{v.label}</option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          <div className="rounded-xl border bg-card p-5 space-y-4">
            <h2 className="font-semibold text-sm">Tag Printer &amp; Shop Policies</h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
              <div>
                <label className="text-xs text-muted-foreground">Timezone</label>
                <input
                  value={timezone}
                  onChange={(e) => setTimezone(e.target.value)}
                  className="mt-1 w-full rounded-lg border px-3 py-1.5 text-sm"
                />
              </div>
              <div>
                <label className="text-xs text-muted-foreground">Tag Width (mm)</label>
                <input
                  type="number"
                  value={tagWidth}
                  onChange={(e) => setTagWidth(e.target.value)}
                  className="mt-1 w-full rounded-lg border px-3 py-1.5 text-sm"
                />
              </div>
              <div>
                <label className="text-xs text-muted-foreground">Tag Height (mm)</label>
                <input
                  type="number"
                  value={tagHeight}
                  onChange={(e) => setTagHeight(e.target.value)}
                  className="mt-1 w-full rounded-lg border px-3 py-1.5 text-sm"
                />
              </div>
            </div>
            <div className="flex flex-wrap gap-6 pt-2 text-sm">
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={allowUnpaidHandover}
                  onChange={(e) => setAllowUnpaidHandover(e.target.checked)}
                />
                Allow handing over clothes before payment (credit)
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={allowPartialHandover}
                  onChange={(e) => setAllowPartialHandover(e.target.checked)}
                />
                Allow giving partial bags
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={allowPartialUrgency}
                  onChange={(e) => setAllowPartialUrgency(e.target.checked)}
                />
                Allow urgent fee on individual services
              </label>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
