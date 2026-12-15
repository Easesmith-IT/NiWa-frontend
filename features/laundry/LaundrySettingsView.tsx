"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import JsBarcode from "jsbarcode";
import { Save, Loader2, Plus, Trash2, Printer, ShieldAlert, Search } from "lucide-react";
import { Card } from "../../components/ui/card";
import { useLaundrySettings } from "./laundry.queries";
import { LaundryStageNav } from "./LaundryStageNav";
import {
  updateLaundrySettings,
  type LaundryServiceMapping,
  type LaundrySettings,
} from "./laundry-api";
import { getServiceLabel } from "./laundry-labels";
import { useWorkspaceExperience } from "../../lib/workspace/use-workspace-experience";
import { useWorkspace } from "../../lib/workspace/workspace-context";

const TIMEZONE_OPTIONS = [
  { value: "Asia/Calcutta", label: "Asia/Calcutta (IST)" },
  { value: "Asia/Kolkata", label: "Asia/Kolkata (IST)" },
  { value: "Asia/Dubai", label: "Asia/Dubai (GST)" },
  { value: "Asia/Singapore", label: "Asia/Singapore (SGT)" },
  { value: "Europe/London", label: "Europe/London (GMT/BST)" },
  { value: "America/New_York", label: "America/New_York (EST/EDT)" },
  { value: "UTC", label: "UTC" },
];

export interface LaundrySettingsViewProps {
  showStageNav?: boolean;
}

export function LaundrySettingsView({ showStageNav = true }: LaundrySettingsViewProps) {
  const { activeWorkspaceId: workspaceId, activeMembership } = useWorkspace();
  const { canManage } = useWorkspaceExperience();
  const canEditLaundry =
    canManage || activeMembership?.permissions?.["laundry.settings"] === "WRITE";

  const qc = useQueryClient();
  const { data: settings, isLoading } = useLaundrySettings();

  const [tab, setTab] = useState<"PRICES" | "ADVANCED">("PRICES");

  const [timezone, setTimezone] = useState("Asia/Calcutta");
  const [mappings, setMappings] = useState<LaundryServiceMapping[]>([]);
  const [dcItemRates, setDcItemRates] = useState<LaundrySettings["dcItemRates"]>([]);
  const [dcSearch, setDcSearch] = useState("");
  const [dcActiveGroup, setDcActiveGroup] = useState<string>("__ALL__");
  const [newGroupName, setNewGroupName] = useState("");
  const [showNewGroupInput, setShowNewGroupInput] = useState(false);
  const [extraGroups, setExtraGroups] = useState<string[]>([]);
  const [addOnRates, setAddOnRates] = useState<LaundrySettings["addOnRates"]>([]);
  const [urgentMode, setUrgentMode] = useState<"FLAT" | "PERCENT" | "PER_UNIT">("FLAT");
  const [urgentValue, setUrgentValue] = useState("0");
  const [allowPartialUrgency, setAllowPartialUrgency] = useState(true);
  const [allowPartialHandover, setAllowPartialHandover] = useState(true);
  const [allowUnpaidHandover, setAllowUnpaidHandover] = useState(false);
  const [allowOverrideMinimumWeight, setAllowOverrideMinimumWeight] = useState(false);
  const [printTemplateVersion, setPrintTemplateVersion] = useState("1");
  const [tagWidth, setTagWidth] = useState("50");
  const [tagHeight, setTagHeight] = useState("30");
  const [showTagTest, setShowTagTest] = useState(false);
  const testPrintFrame = useRef<HTMLIFrameElement>(null);
  const testTagPreview = useRef<HTMLDivElement>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!settings) return;
    setTimezone(settings.timezone || "Asia/Calcutta");
    setMappings(settings.serviceMappings || []);
    setDcItemRates(settings.dcItemRates || []);
    setAddOnRates(settings.addOnRates || []);
    setUrgentMode(settings.urgentFeePolicy?.mode || "FLAT");
    setUrgentValue(String(settings.urgentFeePolicy?.value ?? 0));
    setAllowPartialUrgency(Boolean(settings.urgentFeePolicy?.allowPartialUrgency ?? true));
    setAllowPartialHandover(Boolean(settings.policies?.allowPartialHandover));
    setAllowUnpaidHandover(Boolean(settings.policies?.allowUnpaidHandover));
    setAllowOverrideMinimumWeight(Boolean(settings.policies?.allowOverrideMinimumWeight));
    setPrintTemplateVersion(String(settings.policies?.printTemplateVersion ?? 1));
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
          productVariantId: settings?.urgentFeePolicy?.productVariantId || null,
          allowPartialUrgency,
        },
        policies: {
          ...settings?.policies,
          allowPartialHandover,
          allowUnpaidHandover,
          allowOverrideMinimumWeight,
          printTemplateVersion: Number(printTemplateVersion || 1),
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

  const dcGroups = useMemo(() => {
    const seen = new Set<string>();
    for (const item of dcItemRates) {
      const cat = item.category?.trim();
      if (cat) seen.add(cat);
    }
    for (const g of extraGroups) {
      const cat = g.trim();
      if (cat) seen.add(cat);
    }
    return Array.from(seen);
  }, [dcItemRates, extraGroups]);

  const hasUncategorizedDc = useMemo(
    () => dcItemRates.some((item) => !item.category?.trim()),
    [dcItemRates]
  );

  const filteredDcRows = useMemo(() => {
    const q = dcSearch.trim().toLowerCase();
    return dcItemRates
      .map((item, idx) => ({ item, idx }))
      .filter(({ item }) => {
        const cat = item.category?.trim() || "";
        if (dcActiveGroup === "__UNCATEGORIZED__") {
          if (cat) return false;
        } else if (dcActiveGroup !== "__ALL__") {
          if (cat !== dcActiveGroup) return false;
        }
        if (q && !item.label.toLowerCase().includes(q) && !cat.toLowerCase().includes(q)) {
          return false;
        }
        return true;
      });
  }, [dcItemRates, dcActiveGroup, dcSearch]);

  if (!canEditLaundry) {
    return (
      <Card className="mx-auto max-w-2xl p-6">
        <div className="flex items-start gap-3">
          <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
          <div>
            <h1 className="text-base font-semibold text-foreground">Admin access required</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Only workspace owners or admins can change laundry prices, printer settings, and shop rules.
            </p>
          </div>
        </div>
      </Card>
    );
  }

  if (isLoading) {
    return (
      <div className="p-8 flex items-center text-sm text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin mr-2" /> Loading Laundry Settings...
      </div>
    );
  }

  const handleTestTagPrint = () => {
    setShowTagTest(true);
    requestAnimationFrame(() => {
      const frame = testPrintFrame.current?.contentWindow;
      const container = testTagPreview.current;
      if (!frame || !container) return;
      const w = Number(tagWidth || 50);
      const h = Number(tagHeight || 30);
      const page = frame.document;
      const style = page.createElement("style");
      style.textContent = `@page { size: ${w}mm ${h}mm; margin: 0 }
        body { margin: 0 } body > svg { display: block; break-inside: avoid }`;
      page.head.replaceChildren(style);
      page.body.replaceChildren(...Array.from(container.children, (el) => el.cloneNode(true)));
      frame.print();
    });
  };

  return (
    <div className={showStageNav ? "p-6 max-w-5xl mx-auto space-y-6" : "space-y-6"}>
      {showStageNav ? <LaundryStageNav /> : null}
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
                    <label className="text-xs text-muted-foreground">Service Name</label>
                    <input
                      value={m.label}
                      onChange={(e) =>
                        setMappings((prev) =>
                          prev.map((row, i) => (i === idx ? { ...row, label: e.target.value } : row))
                        )
                      }
                      placeholder={getServiceLabel(m.code, settings)}
                      className="mt-1 w-full rounded-lg border px-2.5 py-1.5 text-sm font-medium"
                    />
                    <div className="text-[11px] text-muted-foreground mt-0.5">
                      {m.code} · {m.billingMode === "PIECE" ? "Priced per item below" : "Priced by weight (Kg)"}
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
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-semibold text-sm">Dry Clean Item Prices</h2>
                <p className="text-xs text-muted-foreground">
                  Organize items into groups (e.g. Women, Men, Household) and set unit prices.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowNewGroupInput((v) => !v)}
                  className="inline-flex items-center gap-1 rounded-lg border px-3 py-1.5 text-xs font-medium hover:bg-muted"
                >
                  <Plus className="h-3.5 w-3.5" /> New Group
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setDcItemRates((prev) => [
                      ...prev,
                      {
                        label: "Garment",
                        category:
                          dcActiveGroup !== "__ALL__" && dcActiveGroup !== "__UNCATEGORIZED__"
                            ? dcActiveGroup
                            : null,
                        billingUnit: "PC",
                        tagMode: "PER_UNIT",
                        ratePerPiece: 70,
                        isActive: true,
                      },
                    ])
                  }
                  className="inline-flex items-center gap-1 rounded-lg border px-3 py-1.5 text-xs font-medium hover:bg-muted"
                >
                  <Plus className="h-3.5 w-3.5" /> Add Item
                </button>
              </div>
            </div>

            {showNewGroupInput && (
              <div className="flex flex-wrap items-center gap-2 rounded-lg border bg-muted/30 p-2.5 text-xs">
                <input
                  value={newGroupName}
                  onChange={(e) => setNewGroupName(e.target.value)}
                  placeholder="Group name (e.g. Household)"
                  className="flex-1 min-w-[180px] rounded-lg border bg-background px-2.5 py-1.5"
                />
                <button
                  type="button"
                  onClick={() => {
                    const name = newGroupName.trim();
                    if (!name) return;
                    setExtraGroups((prev) => (prev.includes(name) ? prev : [...prev, name]));
                    setDcActiveGroup(name);
                    setNewGroupName("");
                    setShowNewGroupInput(false);
                  }}
                  className="rounded-lg bg-primary px-3 py-1.5 font-medium text-primary-foreground"
                >
                  Create Group
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowNewGroupInput(false);
                    setNewGroupName("");
                  }}
                  className="rounded-lg border px-2.5 py-1.5"
                >
                  Cancel
                </button>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative flex-1 min-w-[200px]">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                <input
                  value={dcSearch}
                  onChange={(e) => setDcSearch(e.target.value)}
                  placeholder="Search dry clean items..."
                  className="w-full rounded-lg border bg-background pl-8 pr-3 py-1.5 text-xs"
                />
              </div>
            </div>

            {(dcGroups.length > 0 || hasUncategorizedDc) && (
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => setDcActiveGroup("__ALL__")}
                  className={`rounded-full border px-2.5 py-1 text-xs font-medium transition-colors ${
                    dcActiveGroup === "__ALL__"
                      ? "border-primary bg-primary text-primary-foreground"
                      : "bg-background text-muted-foreground hover:text-foreground"
                  }`}
                >
                  All ({dcItemRates.length})
                </button>
                {dcGroups.map((grp) => {
                  const count = dcItemRates.filter((r) => (r.category?.trim() || "") === grp).length;
                  return (
                    <button
                      key={grp}
                      type="button"
                      onClick={() => setDcActiveGroup(grp)}
                      className={`rounded-full border px-2.5 py-1 text-xs font-medium transition-colors ${
                        dcActiveGroup === grp
                          ? "border-primary bg-primary text-primary-foreground"
                          : "bg-background text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      {grp} ({count})
                    </button>
                  );
                })}
                {hasUncategorizedDc && dcGroups.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setDcActiveGroup("__UNCATEGORIZED__")}
                    className={`rounded-full border px-2.5 py-1 text-xs font-medium transition-colors ${
                      dcActiveGroup === "__UNCATEGORIZED__"
                        ? "border-primary bg-primary text-primary-foreground"
                        : "bg-background text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    Other ({dcItemRates.filter((r) => !r.category?.trim()).length})
                  </button>
                )}
              </div>
            )}

            <datalist id="dc-group-suggestions">
              {dcGroups.map((grp) => (
                <option key={grp} value={grp} />
              ))}
            </datalist>

            {filteredDcRows.length === 0 ? (
              <div className="rounded-xl border border-dashed p-4 text-center text-xs text-muted-foreground">
                No items in this group yet. Click &ldquo;Add Item&rdquo; to add one.
              </div>
            ) : (
              filteredDcRows.map(({ item, idx }) => (
                <div
                  key={item.itemId || `new-${idx}`}
                  className="grid grid-cols-1 md:grid-cols-12 gap-2 items-center border rounded-xl p-3 text-xs"
                >
                  <input
                    value={item.label}
                    onChange={(e) =>
                      setDcItemRates((prev) => prev.map((r, i) => (i === idx ? { ...r, label: e.target.value } : r)))
                    }
                    placeholder="Item name (e.g. Suit 2 pcs)"
                    className="md:col-span-3 rounded-lg border px-2.5 py-1.5"
                  />
                  <input
                    list="dc-group-suggestions"
                    value={item.category || ""}
                    onChange={(e) =>
                      setDcItemRates((prev) =>
                        prev.map((r, i) => (i === idx ? { ...r, category: e.target.value || null } : r))
                      )
                    }
                    placeholder="Group (e.g. Household)"
                    className="md:col-span-2 rounded-lg border px-2.5 py-1.5"
                  />
                  <input
                    type="number"
                    value={item.ratePerPiece}
                    onChange={(e) =>
                      setDcItemRates((prev) =>
                        prev.map((r, i) => (i === idx ? { ...r, ratePerPiece: Number(e.target.value) } : r))
                      )
                    }
                    placeholder="Price ₹"
                    className="md:col-span-2 rounded-lg border px-2.5 py-1.5"
                  />
                  <select
                    value={item.billingUnit || "PC"}
                    onChange={(e) => {
                      const nextUnit = e.target.value as "PC" | "SQ_FT" | "SEAT";
                      setDcItemRates((prev) =>
                        prev.map((r, i) =>
                          i === idx
                            ? {
                                ...r,
                                billingUnit: nextUnit,
                                tagMode: nextUnit === "PC" ? "PER_UNIT" : "EXPLICIT_COUNT",
                              }
                            : r
                        )
                      );
                    }}
                    aria-label="Priced by"
                    className="md:col-span-2 rounded-lg border px-2 py-1.5 bg-background"
                  >
                    <option value="PC">Per Piece</option>
                    <option value="SQ_FT">Per Sq Ft</option>
                    <option value="SEAT">Per Seat</option>
                  </select>
                  <select
                    value={item.tagMode || "PER_UNIT"}
                    onChange={(e) =>
                      setDcItemRates((prev) =>
                        prev.map((r, i) =>
                          i === idx ? { ...r, tagMode: e.target.value as "PER_UNIT" | "EXPLICIT_COUNT" } : r
                        )
                      )
                    }
                    aria-label="Tags printed"
                    className="md:col-span-2 rounded-lg border px-2 py-1.5 bg-background"
                  >
                    <option value="PER_UNIT">1 tag each</option>
                    <option value="EXPLICIT_COUNT">Custom tags (1 default)</option>
                  </select>
                  <div className="md:col-span-1 flex items-center justify-between gap-2">
                    <label className="flex items-center gap-1" title="Active">
                      <input
                        type="checkbox"
                        checked={item.isActive !== false}
                        onChange={(e) =>
                          setDcItemRates((prev) =>
                            prev.map((r, i) => (i === idx ? { ...r, isActive: e.target.checked } : r))
                          )
                        }
                      />
                      <span className="md:hidden">Active</span>
                    </label>
                    <button
                      type="button"
                      onClick={() => setDcItemRates((prev) => prev.filter((_, i) => i !== idx))}
                      title="Remove item"
                      className="inline-flex items-center gap-1 text-rose-600 hover:underline"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))
            )}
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
              <div key={idx} className="grid grid-cols-1 md:grid-cols-5 gap-2.5 items-center border rounded-xl p-3 text-xs">
                <input
                  value={a.label}
                  onChange={(e) =>
                    setAddOnRates((prev) => prev.map((r, i) => (i === idx ? { ...r, label: e.target.value } : r)))
                  }
                  placeholder="Name (e.g. Starch)"
                  className="rounded-lg border px-2.5 py-1.5"
                />
                <select
                  value={a.billingMode || "PIECE"}
                  onChange={(e) =>
                    setAddOnRates((prev) =>
                      prev.map((r, i) =>
                        i === idx ? { ...r, billingMode: e.target.value as "KG" | "PIECE" | "FIXED" } : r
                      )
                    )
                  }
                  className="rounded-lg border px-2.5 py-1.5 bg-background"
                >
                  <option value="PIECE">Per Piece</option>
                  <option value="KG">Per Kg</option>
                  <option value="FIXED">Fixed Fee</option>
                </select>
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
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={a.isActive !== false}
                    onChange={(e) =>
                      setAddOnRates((prev) =>
                        prev.map((r, i) => (i === idx ? { ...r, isActive: e.target.checked } : r))
                      )
                    }
                  />
                  Active
                </label>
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
            <h2 className="font-semibold text-sm">Tag Printer &amp; Shop Policies</h2>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4 text-sm">
              <div>
                <label className="text-xs text-muted-foreground">Timezone</label>
                <select
                  value={timezone}
                  onChange={(e) => setTimezone(e.target.value)}
                  className="mt-1 w-full rounded-lg border px-3 py-1.5 text-sm bg-background"
                >
                  {!TIMEZONE_OPTIONS.some((tz) => tz.value === timezone) && timezone ? (
                    <option value={timezone}>{timezone}</option>
                  ) : null}
                  {TIMEZONE_OPTIONS.map((tz) => (
                    <option key={tz.value} value={tz.value}>
                      {tz.label}
                    </option>
                  ))}
                </select>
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
              <div>
                <label className="text-xs text-muted-foreground">Tag Layout Version</label>
                <input
                  type="number"
                  min={1}
                  value={printTemplateVersion}
                  onChange={(e) => setPrintTemplateVersion(e.target.value)}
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
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={allowOverrideMinimumWeight}
                  onChange={(e) => setAllowOverrideMinimumWeight(e.target.checked)}
                />
                Allow skipping minimum weight when needed
              </label>
            </div>
            <div className="pt-2 border-t flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs text-muted-foreground">
                Print a sample clothes tag to check your thermal printer paper size ({tagWidth || 50}mm × {tagHeight || 30}mm).
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowTagTest((v) => !v)}
                  className="rounded-lg border px-3 py-1.5 text-xs font-medium hover:bg-muted"
                >
                  {showTagTest ? "Hide Preview" : "Preview Sample Tag"}
                </button>
                <button
                  type="button"
                  onClick={handleTestTagPrint}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground hover:opacity-90"
                >
                  <Printer className="h-3.5 w-3.5" /> Test Tag Print
                </button>
              </div>
            </div>
            {showTagTest && (
              <div className="rounded-xl border bg-white text-black p-4 space-y-2">
                <iframe ref={testPrintFrame} title="Sample laundry tag printer" className="absolute h-0 w-0 border-0" />
                <div ref={testTagPreview}>
                  <svg
                    width={`${Number(tagWidth || 50)}mm`}
                    height={`${Number(tagHeight || 30)}mm`}
                    viewBox={Number(tagHeight || 30) > Number(tagWidth || 50) ? "0 0 110 200" : "0 0 200 110"}
                    preserveAspectRatio="none"
                    className="outline outline-1 outline-gray-300"
                    aria-label="LW-SAMPLE-001"
                  >
                    <g
                      transform={Number(tagHeight || 30) > Number(tagWidth || 50) ? "translate(110 0) rotate(90)" : undefined}
                      fontFamily="Arial, sans-serif"
                      fontSize="11"
                      fill="black"
                    >
                      <text x="6" y="14" fontWeight="bold">LAU-SAMPLE</text>
                      <text x="194" y="14" textAnchor="end" fontWeight="bold">WI 1/4</text>
                      <text x="6" y="29">Sample Customer</text>
                      <text x="6" y="43">Due: Tomorrow, 6:00 PM</text>
                      <text x="6" y="57" fontWeight="bold">Home   URGENT</text>
                      <svg y="61" width="200" height="31" viewBox="0 0 200 31">
                        <svg
                          ref={(node) => {
                            if (node) {
                              JsBarcode(node, "LW-SAMPLE-001", {
                                format: "CODE128",
                                displayValue: false,
                                width: 1,
                                height: 31,
                                margin: 0,
                                marginLeft: 10,
                                marginRight: 10,
                              });
                              node.setAttribute("width", "100%");
                              node.setAttribute("height", "100%");
                              node.setAttribute("preserveAspectRatio", "none");
                            }
                          }}
                        />
                      </svg>
                      <text x="100" y="104" textAnchor="middle">LW-SAMPLE-001</text>
                    </g>
                  </svg>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
