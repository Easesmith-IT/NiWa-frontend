"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Save, Loader2, Plus, Trash2, Printer, ShieldAlert, Search } from "lucide-react";
import { LaundryTagPreviewGrid, triggerLaundryTagIframePrint, type LaundryTagPrintItem } from "./LaundryTagPrinter";
import {
  DEFAULT_LAUNDRY_TAG_FIELDS,
  LAUNDRY_TAG_FIELD_OPTIONS,
  LAUNDRY_TAG_PRESETS,
  QUICK_TAG_SIZES,
  getActiveTagPresetId,
  type LaundryTagCodeType,
  type LaundryTagField,
} from "./laundry-tag-config";
import { Card } from "../../components/ui/card";
import { ConfirmDialog } from "../../components/shared/ConfirmDialog";
import { useLaundrySettings } from "./laundry.queries";
import { LaundryStageNav } from "./LaundryStageNav";
import {
  updateLaundrySettings,
  type LaundryItemRate,
  type LaundryServiceMapping,
  type LaundrySettings,
} from "./laundry-api";
import { getServiceLabel, isServiceOffered } from "./laundry-labels";
import { useWorkspaceExperience } from "../../lib/workspace/use-workspace-experience";
import { useWorkspace } from "../../lib/workspace/workspace-context";

function ItemRatesEditorCard({
  title,
  subtitle,
  searchPlaceholder,
  defaultPrice,
  items,
  onChange,
}: {
  title: string;
  subtitle: string;
  searchPlaceholder: string;
  defaultPrice: number;
  items: LaundryItemRate[];
  onChange: React.Dispatch<React.SetStateAction<LaundryItemRate[]>>;
}) {
  const [search, setSearch] = useState("");
  const [activeGroup, setActiveGroup] = useState<string>("__ALL__");
  const [newGroupName, setNewGroupName] = useState("");
  const [showNewGroupInput, setShowNewGroupInput] = useState(false);
  const [extraGroups, setExtraGroups] = useState<string[]>([]);
  const [pendingFocusIndex, setPendingFocusIndex] = useState<number | null>(null);
  const itemNameRefs = useRef<Record<number, HTMLInputElement | null>>({});

  useEffect(() => {
    if (pendingFocusIndex === null) return;
    const input = itemNameRefs.current[pendingFocusIndex];
    if (input) {
      input.scrollIntoView({ behavior: "smooth", block: "center" });
      input.focus();
      input.select();
    }
    setPendingFocusIndex(null);
  }, [pendingFocusIndex, items.length]);

  const groups = useMemo(() => {
    const seen = new Set<string>();
    for (const item of items) {
      const cat = item.category?.trim();
      if (cat) seen.add(cat);
    }
    for (const g of extraGroups) {
      const cat = g.trim();
      if (cat) seen.add(cat);
    }
    return Array.from(seen);
  }, [items, extraGroups]);

  const hasUncategorized = useMemo(
    () => items.some((item) => !item.category?.trim()),
    [items]
  );

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items
      .map((item, idx) => ({ item, idx }))
      .filter(({ item }) => {
        const cat = item.category?.trim() || "";
        if (activeGroup === "__UNCATEGORIZED__") {
          if (cat) return false;
        } else if (activeGroup !== "__ALL__") {
          if (cat !== activeGroup) return false;
        }
        if (q && !item.label.toLowerCase().includes(q) && !cat.toLowerCase().includes(q)) {
          return false;
        }
        return true;
      });
  }, [items, activeGroup, search]);

  const datalistId = `group-suggestions-${title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;

  return (
    <div className="rounded-xl border bg-card p-5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-semibold text-sm">{title}</h2>
          <p className="text-xs text-muted-foreground">{subtitle}</p>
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
            onClick={() => {
              const nextIdx = items.length;
              setSearch("");
              onChange((prev) => [
                ...prev,
                {
                  label: "Garment",
                  category:
                    activeGroup !== "__ALL__" && activeGroup !== "__UNCATEGORIZED__"
                      ? activeGroup
                      : null,
                  billingUnit: "PC",
                  tagMode: "PER_UNIT",
                  ratePerPiece: defaultPrice,
                  isActive: true,
                },
              ]);
              setPendingFocusIndex(nextIdx);
            }}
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
              setActiveGroup(name);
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
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={searchPlaceholder}
            className="w-full rounded-lg border bg-background pl-8 pr-3 py-1.5 text-xs"
          />
        </div>
      </div>

      {(groups.length > 0 || hasUncategorized) && (
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setActiveGroup("__ALL__")}
            className={`rounded-full border px-2.5 py-1 text-xs font-medium transition-colors ${
              activeGroup === "__ALL__"
                ? "border-primary bg-primary text-primary-foreground"
                : "bg-background text-muted-foreground hover:text-foreground"
            }`}
          >
            All ({items.length})
          </button>
          {groups.map((grp) => {
            const count = items.filter((r) => (r.category?.trim() || "") === grp).length;
            return (
              <button
                key={grp}
                type="button"
                onClick={() => setActiveGroup(grp)}
                className={`rounded-full border px-2.5 py-1 text-xs font-medium transition-colors ${
                  activeGroup === grp
                    ? "border-primary bg-primary text-primary-foreground"
                    : "bg-background text-muted-foreground hover:text-foreground"
                }`}
              >
                {grp} ({count})
              </button>
            );
          })}
          {hasUncategorized && groups.length > 0 && (
            <button
              type="button"
              onClick={() => setActiveGroup("__UNCATEGORIZED__")}
              className={`rounded-full border px-2.5 py-1 text-xs font-medium transition-colors ${
                activeGroup === "__UNCATEGORIZED__"
                  ? "border-primary bg-primary text-primary-foreground"
                  : "bg-background text-muted-foreground hover:text-foreground"
              }`}
            >
              Other ({items.filter((r) => !r.category?.trim()).length})
            </button>
          )}
        </div>
      )}

      <datalist id={datalistId}>
        {groups.map((grp) => (
          <option key={grp} value={grp} />
        ))}
      </datalist>

      {filteredRows.length === 0 ? (
        <div className="rounded-xl border border-dashed p-4 text-center text-xs text-muted-foreground">
          No items in this group yet. Click &ldquo;Add Item&rdquo; to add one.
        </div>
      ) : (
        <>
          <div className="hidden md:grid md:grid-cols-12 gap-2 px-3 text-[11px] font-medium text-muted-foreground">
            <span className="md:col-span-3">Item Name</span>
            <span className="md:col-span-2">Group</span>
            <span className="md:col-span-2">Price (₹)</span>
            <span className="md:col-span-2">Priced By</span>
            <span className="md:col-span-2">Tags Printed</span>
            <span className="md:col-span-1">Active</span>
          </div>
          {filteredRows.map(({ item, idx }) => (
            <div
              key={item.itemId || `new-${idx}`}
              className="grid grid-cols-1 md:grid-cols-12 gap-2 items-center border rounded-xl p-3 text-xs"
            >
              <input
                ref={(el) => {
                  itemNameRefs.current[idx] = el;
                }}
                value={item.label}
              onChange={(e) =>
                onChange((prev) => prev.map((r, i) => (i === idx ? { ...r, label: e.target.value } : r)))
              }
              placeholder="Item name (e.g. Shirt, Saree)"
              className="md:col-span-3 rounded-lg border px-2.5 py-1.5"
            />
            <input
              list={datalistId}
              value={item.category || ""}
              onChange={(e) =>
                onChange((prev) =>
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
                onChange((prev) =>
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
                onChange((prev) =>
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
                onChange((prev) =>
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
                    onChange((prev) =>
                      prev.map((r, i) => (i === idx ? { ...r, isActive: e.target.checked } : r))
                    )
                  }
                />
                <span className="md:hidden">Active</span>
              </label>
              <button
                type="button"
                onClick={() => onChange((prev) => prev.filter((_, i) => i !== idx))}
                title="Remove item"
                className="inline-flex items-center gap-1 text-rose-600 hover:underline"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        ))
        }
        </>
      )}
    </div>
  );
}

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
  const [dcItemRates, setDcItemRates] = useState<LaundryItemRate[]>([]);
  const [siItemRates, setSiItemRates] = useState<LaundryItemRate[]>([]);
  const [riItemRates, setRiItemRates] = useState<LaundryItemRate[]>([]);
  const [showUnoffered, setShowUnoffered] = useState(false);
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
  const [tagCodeType, setTagCodeType] = useState<LaundryTagCodeType>("BARCODE");
  const [tagFields, setTagFields] = useState<LaundryTagField[]>([...DEFAULT_LAUNDRY_TAG_FIELDS]);
  const [tagCustomLine, setTagCustomLine] = useState("");
  const [useOrderNumberAsPrimaryBillId, setUseOrderNumberAsPrimaryBillId] = useState(true);
  const [orderNumberPrefix, setOrderNumberPrefix] = useState("LAU");
  const [confirmPrefixOpen, setConfirmPrefixOpen] = useState(false);
  const [showTagTest, setShowTagTest] = useState(false);
  const testPrintFrame = useRef<HTMLIFrameElement>(null);
  const testTagPreview = useRef<HTMLDivElement>(null);
  const [savedNotice, setSavedNotice] = useState<{ text: string; isError?: boolean } | null>(null);

  useEffect(() => {
    if (!settings) return;
    setTimezone(settings.timezone || "Asia/Calcutta");
    setMappings(settings.serviceMappings || []);
    setDcItemRates(settings.dcItemRates || []);
    setSiItemRates(settings.siItemRates || []);
    setRiItemRates(settings.riItemRates || []);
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
    const nextCodeType: LaundryTagCodeType =
      settings.policies?.tagCodeType ??
      (settings.policies?.showBarcodeOnTag === false ? "NONE" : "BARCODE");
    setTagCodeType(nextCodeType);
    setTagFields(
      Array.isArray(settings.policies?.tagFields) && settings.policies.tagFields.length > 0
        ? (settings.policies.tagFields as LaundryTagField[])
        : [...DEFAULT_LAUNDRY_TAG_FIELDS]
    );
    setTagCustomLine(settings.policies?.tagCustomLine || "");
    setUseOrderNumberAsPrimaryBillId(settings.policies?.useOrderNumberAsPrimaryBillId !== false);
    setOrderNumberPrefix((settings.policies?.orderNumberPrefix || "LAU").toUpperCase());
  }, [settings]);

  const savedOrderPrefix = (settings?.policies?.orderNumberPrefix || "LAU").toUpperCase();
  const normalizedOrderPrefix = orderNumberPrefix.trim().toUpperCase();
  const isOrderPrefixValid = /^[A-Z]{2,5}$/.test(normalizedOrderPrefix);
  const previewOrderPrefix = isOrderPrefixValid ? normalizedOrderPrefix : savedOrderPrefix;

  const saveMutation = useMutation({
    mutationFn: () =>
      updateLaundrySettings({
        expectedRevision: settings?.revision,
        timezone,
        serviceMappings: mappings,
        dcItemRates,
        siItemRates,
        riItemRates,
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
          showBarcodeOnTag: tagCodeType !== "NONE",
          tagCodeType,
          tagFields,
          tagCustomLine: tagCustomLine.trim().slice(0, 60),
          useOrderNumberAsPrimaryBillId,
          orderNumberPrefix: normalizedOrderPrefix,
        },
      }),
    onSuccess: () => {
      setSavedNotice({ text: "Settings saved!" });
      qc.invalidateQueries({ queryKey: ["laundry", workspaceId] });
    },
    onError: (err: any) => {
      setSavedNotice({
        text: err?.response?.data?.message || err?.message || "Failed to save settings",
        isError: true,
      });
    },
  });

  const handleSaveClick = () => {
    if (!isOrderPrefixValid) {
      setTab("ADVANCED");
      setSavedNotice({
        text: "Enter 2 to 5 English letters for Order ID (e.g. LAU).",
        isError: true,
      });
      return;
    }
    if (normalizedOrderPrefix !== savedOrderPrefix) {
      setConfirmPrefixOpen(true);
      return;
    }
    saveMutation.mutate();
  };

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

  const sampleTags: LaundryTagPrintItem[] = [
    {
      garmentId: "sample",
      garmentNumber: "DC-5",
      orderNumber: `${previewOrderPrefix}-1042`,
      orderCreatedAt: new Date().toISOString(),
      promisedReturnAt: new Date(Date.now() + 2 * 86400_000).toISOString(),
      businessName: "FreshCare Laundry",
      businessAddress: "MG Road, Indiranagar",
      customerName: "Rahul Sharma",
      customerPhone: "98765 43210",
      customerAddress: "Flat 302, Green Park, Indiranagar",
      orderNotes: "Handle collar carefully",
      serviceCode: "DC",
      sequenceLabel: "DC 5/10",
      description: "Coat",
      barcodeToken: "LW-SAMPLE-001",
      showBarcode: tagCodeType !== "NONE",
      tagCodeType,
      tagFields,
      tagCustomLine: tagCustomLine.trim() || null,
      timezone,
      returnMethodLabel: "Home",
      isUrgent: true,
      paperWidthMm: Number(tagWidth || 50),
      paperHeightMm: Number(tagHeight || 30),
    },
  ];

  const handleTestTagPrint = () => {
    setShowTagTest(true);
    window.setTimeout(() => {
      triggerLaundryTagIframePrint(testPrintFrame.current, testTagPreview.current, sampleTags);
    }, 60);
  };

  return (
    <div className={showStageNav ? "p-6 max-w-5xl mx-auto space-y-6" : "space-y-6"}>
      {showStageNav ? <LaundryStageNav /> : null}
      <div className="sticky top-0 z-20 -mx-2 flex flex-wrap items-center justify-between gap-4 border-b bg-background/95 px-2 py-3 backdrop-blur">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Laundry Settings &amp; Prices</h1>
          <p className="text-sm text-muted-foreground">
            Set your per-Kg rates, Dry Clean item prices, and Express fees.
          </p>
        </div>
        <div className="flex items-center gap-3">
          {savedNotice && (
            <span
              className={`rounded-md border px-2.5 py-1 text-xs font-medium ${
                savedNotice.isError
                  ? "border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/40 dark:text-rose-300"
                  : "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-300"
              }`}
            >
              {savedNotice.text}
            </span>
          )}
          <button
            onClick={handleSaveClick}
            disabled={saveMutation.isPending}
            className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90 whitespace-nowrap"
          >
            <Save className="h-4 w-4" />
            {saveMutation.isPending ? "Saving..." : "Save Changes"}
          </button>
        </div>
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

      {tab === "PRICES" ? (
        <div className="space-y-6">
          {/* Basic Service Rates */}
          <div className="rounded-xl border bg-card p-5 space-y-4">
            <div>
              <h2 className="font-semibold text-sm">Services Your Shop Offers</h2>
              <p className="text-xs text-muted-foreground">
                Turn on the services you take orders for. Hide any service your shop does not do — saved prices stay safe if you add it back later.
              </p>
            </div>
            {(() => {
              const providedRows = mappings
                .map((m, idx) => ({ m, idx }))
                .filter(({ m }) => m.isProvided !== false);
              const unofferedRows = mappings
                .map((m, idx) => ({ m, idx }))
                .filter(({ m }) => m.isProvided === false);
              const activeCount = providedRows.filter(({ m }) => m.isActive).length;
              return (
                <div className="space-y-3">
                  {activeCount === 0 && (
                    <div className="rounded-xl border border-amber-200 bg-amber-50/70 px-3.5 py-2.5 text-xs text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">
                      No services are turned on yet. Turn on at least one service so staff can create orders.
                    </div>
                  )}
                  {providedRows.length === 0 ? (
                    <div className="rounded-xl border border-dashed p-4 text-center text-xs text-muted-foreground">
                      All services are hidden right now. Click &ldquo;Show unoffered services&rdquo; below to add one back.
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {providedRows.map(({ m, idx }) => (
                        <div
                          key={m.code}
                          className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center border rounded-xl p-3 text-sm"
                        >
                          <div className="md:col-span-4">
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
                              {m.code} · {m.billingMode === "PIECE" ? "Priced per piece below" : "Priced by weight (Kg)"}
                            </div>
                          </div>
                          <div className="md:col-span-2">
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
                          <div className="md:col-span-2">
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
                          <label className="md:col-span-2 flex items-center gap-2 text-xs pt-2 md:pt-0">
                            <input
                              type="checkbox"
                              checked={m.isActive}
                              onChange={(e) =>
                                setMappings((prev) =>
                                  prev.map((row, i) => (i === idx ? { ...row, isActive: e.target.checked } : row))
                                )
                              }
                            />
                            {m.isActive ? "Active" : "Paused"}
                          </label>
                          <div className="md:col-span-2 flex md:justify-end">
                            <button
                              type="button"
                              onClick={() =>
                                setMappings((prev) =>
                                  prev.map((row, i) => (i === idx ? { ...row, isProvided: false } : row))
                                )
                              }
                              className="rounded-lg border px-2.5 py-1.5 text-xs font-medium text-muted-foreground hover:bg-muted hover:text-foreground"
                            >
                              Not offered
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {unofferedRows.length > 0 && (
                    <div className="pt-1 space-y-2">
                      <button
                        type="button"
                        onClick={() => setShowUnoffered((v) => !v)}
                        className="text-xs font-medium text-primary hover:underline"
                      >
                        {showUnoffered
                          ? "Hide unoffered services"
                          : `Show unoffered services (${unofferedRows.length})`}
                      </button>
                      {showUnoffered && (
                        <div className="space-y-2 rounded-xl border border-dashed bg-muted/20 p-3">
                          {unofferedRows.map(({ m, idx }) => (
                            <div
                              key={m.code}
                              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-background px-3 py-2 text-xs"
                            >
                              <div>
                                <span className="font-semibold text-foreground">{m.label || getServiceLabel(m.code, settings)}</span>
                                <span className="ml-2 text-muted-foreground">
                                  {m.code} · {m.billingMode === "PIECE" ? "By piece" : "By weight (Kg)"}
                                </span>
                              </div>
                              <button
                                type="button"
                                onClick={() =>
                                  setMappings((prev) =>
                                    prev.map((row, i) => (i === idx ? { ...row, isProvided: true } : row))
                                  )
                                }
                                className="rounded-lg border border-primary/40 px-3 py-1 font-medium text-primary hover:bg-primary/5"
                              >
                                Add back
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })()}
          </div>

          {/* Piece-based Item Rates (shown only when service is provided & active) */}
          {isServiceOffered(mappings.find((m) => m.code === "DC")) && (
            <ItemRatesEditorCard
              title="Dry Clean Item Prices"
              subtitle="Organize items into groups (e.g. Women, Men, Household) and set unit prices."
              searchPlaceholder="Search dry clean items..."
              defaultPrice={70}
              items={dcItemRates}
              onChange={setDcItemRates}
            />
          )}
          {isServiceOffered(mappings.find((m) => m.code === "SI")) && (
            <ItemRatesEditorCard
              title="Steam Iron Item Prices"
              subtitle="Set per-piece Steam & Iron prices per garment type (e.g. Shirt, Pant, Saree)."
              searchPlaceholder="Search steam iron items..."
              defaultPrice={18}
              items={siItemRates}
              onChange={setSiItemRates}
            />
          )}
          {isServiceOffered(mappings.find((m) => m.code === "RI")) && (
            <ItemRatesEditorCard
              title="Regular Ironing Item Prices"
              subtitle="Set per-piece Regular Ironing prices per garment type (e.g. Shirt, Pant, Saree)."
              searchPlaceholder="Search regular ironing items..."
              defaultPrice={10}
              items={riItemRates}
              onChange={setRiItemRates}
            />
          )}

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
                type="button"
                onClick={() =>
                  setAddOnRates((prev) => {
                    const maxNum = prev.reduce((max, item) => {
                      const match = /^ADDON_(\d+)$/.exec(item.code || "");
                      return match ? Math.max(max, Number(match[1])) : max;
                    }, 0);
                    return [
                      ...prev,
                      {
                        code: `ADDON_${maxNum + 1}`,
                        label: "Starch",
                        billingMode: "PIECE",
                        rate: 20,
                        isActive: true,
                      },
                    ];
                  })
                }
                className="inline-flex items-center gap-1 rounded-lg border px-3 py-1.5 text-xs font-medium hover:bg-muted"
              >
                <Plus className="h-3.5 w-3.5" /> Add Extra
              </button>
            </div>
            {addOnRates.length > 0 && (
              <div className="hidden md:grid md:grid-cols-5 gap-2.5 px-3 text-[11px] font-medium text-muted-foreground">
                <span>Extra Name</span>
                <span>Priced By</span>
                <span>Price (₹)</span>
                <span>Active</span>
                <span className="justify-self-end">Action</span>
              </div>
            )}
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
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={useOrderNumberAsPrimaryBillId}
                  onChange={(e) => setUseOrderNumberAsPrimaryBillId(e.target.checked)}
                />
                Use Order # ({previewOrderPrefix}-...) as the main number on bills
              </label>
            </div>
            <div className="pt-4 border-t space-y-2">
              <label className="block text-sm font-medium" htmlFor="laundry-order-prefix">
                Order ID letters
              </label>
              <div className="flex flex-wrap items-center gap-3">
                <input
                  id="laundry-order-prefix"
                  type="text"
                  maxLength={5}
                  autoCapitalize="characters"
                  value={orderNumberPrefix}
                  onChange={(e) =>
                    setOrderNumberPrefix(e.target.value.replace(/[^a-zA-Z]/g, "").toUpperCase().slice(0, 5))
                  }
                  placeholder="LAU"
                  className={`w-32 rounded-lg border px-3 py-1.5 text-sm font-semibold uppercase tracking-wide ${
                    !isOrderPrefixValid ? "border-rose-500 focus:outline-rose-500" : ""
                  }`}
                />
                <span className="rounded-md border bg-muted/40 px-2.5 py-1 text-xs font-medium text-foreground">
                  Example: {previewOrderPrefix}-000001
                </span>
              </div>
              {!isOrderPrefixValid ? (
                <p className="text-xs text-rose-600 dark:text-rose-400">
                  Enter 2 to 5 English letters (A–Z only, e.g. LAU, LAX, LC).
                </p>
              ) : (
                <p className="text-xs text-muted-foreground">
                  2 to 5 English letters. Default is LAU. Applies to new orders only — old orders keep their number.
                </p>
              )}
            </div>
            <div className="pt-4 border-t space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-semibold text-sm">Clothes Tag Setup</h3>
                  <p className="text-xs text-muted-foreground">
                    Pick a ready style or choose what prints on each cloth tag.
                  </p>
                </div>
                <span className="text-[11px] rounded-full border bg-muted/40 px-2.5 py-0.5 text-muted-foreground">
                  {Number(tagHeight || 30) > Number(tagWidth || 50)
                    ? tagCodeType === "QR"
                      ? "Vertical tag: QR prints on top"
                      : "Vertical tag: rotated 90°"
                    : tagCodeType === "QR"
                      ? "Wide tag: QR prints on right"
                      : "Wide tag"}
                </span>
              </div>

              <div className="space-y-1.5">
                <div className="text-xs font-medium text-muted-foreground">1. Quick Style</div>
                <div className="flex flex-wrap gap-2">
                  {LAUNDRY_TAG_PRESETS.map((preset) => {
                    const active = getActiveTagPresetId(tagCodeType, tagFields) === preset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => {
                          setTagCodeType(preset.codeType);
                          setTagFields([...preset.fields]);
                          setShowTagTest(true);
                        }}
                        className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                          active
                            ? "border-primary bg-primary text-primary-foreground"
                            : "bg-background hover:bg-muted"
                        }`}
                      >
                        {preset.label}
                      </button>
                    );
                  })}
                </div>
                {(() => {
                  const activePreset = LAUNDRY_TAG_PRESETS.find(
                    (p) => p.id === getActiveTagPresetId(tagCodeType, tagFields)
                  );
                  if (
                    activePreset &&
                    (Number(tagWidth || 50) !== activePreset.widthMm ||
                      Number(tagHeight || 30) !== activePreset.heightMm)
                  ) {
                    return (
                      <button
                        type="button"
                        onClick={() => {
                          setTagWidth(String(activePreset.widthMm));
                          setTagHeight(String(activePreset.heightMm));
                        }}
                        className="text-[11px] text-primary hover:underline"
                      >
                        Use suggested paper size ({activePreset.widthMm}×{activePreset.heightMm} mm)
                      </button>
                    );
                  }
                  return null;
                })()}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <div className="text-xs font-medium text-muted-foreground">2. Scan Code</div>
                  <div className="inline-flex rounded-lg border bg-muted/40 p-1 text-xs font-medium">
                    {(
                      [
                        { value: "BARCODE", label: "Barcode" },
                        { value: "QR", label: "QR Code" },
                        { value: "NONE", label: "No code" },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => {
                          setTagCodeType(opt.value);
                        }}
                        className={`rounded-md px-3 py-1.5 ${
                          tagCodeType === opt.value
                            ? "bg-background shadow-sm text-foreground"
                            : "text-muted-foreground"
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="space-y-1.5">
                  <div className="text-xs font-medium text-muted-foreground">Quick Paper Sizes (mm)</div>
                  <div className="flex flex-wrap gap-1.5">
                    {QUICK_TAG_SIZES.map((s) => {
                      const active =
                        Number(tagWidth || 50) === s.widthMm &&
                        Number(tagHeight || 30) === s.heightMm;
                      return (
                        <button
                          key={s.label}
                          type="button"
                          onClick={() => {
                            setTagWidth(String(s.widthMm));
                            setTagHeight(String(s.heightMm));
                          }}
                          className={`rounded-md border px-2.5 py-1 text-xs ${
                            active
                              ? "border-primary bg-primary/10 text-primary font-semibold"
                              : "bg-background hover:bg-muted text-muted-foreground"
                          }`}
                        >
                          {s.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <div className="text-xs font-medium text-muted-foreground">3. What to show on the tag</div>
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2 text-xs">
                  {LAUNDRY_TAG_FIELD_OPTIONS.map((opt) => {
                    const checked = tagFields.includes(opt.key);
                    return (
                      <label
                        key={opt.key}
                        className="flex items-center gap-2 rounded-lg border px-2.5 py-2 cursor-pointer hover:bg-muted/40"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) => {
                            setTagFields((prev) =>
                              e.target.checked
                                ? prev.includes(opt.key)
                                  ? prev
                                  : [...prev, opt.key]
                                : prev.filter((k) => k !== opt.key)
                            );
                          }}
                        />
                        <span>{opt.label}</span>
                      </label>
                    );
                  })}
                </div>
                {tagCodeType === "BARCODE" &&
                Number(tagHeight || 30) < 35 &&
                tagFields.filter((f) => f !== "TOKEN_TEXT" && f !== "RETURN_METHOD" && f !== "URGENT").length > 6 ? (
                  <p className="text-[11px] text-amber-700 dark:text-amber-400">
                    Tip: Many lines on a small tag may look tiny. Try a taller paper size or switch to QR Code.
                  </p>
                ) : null}
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-medium text-muted-foreground">
                  Custom text line (optional, max 60 chars)
                </label>
                <input
                  value={tagCustomLine}
                  maxLength={60}
                  onChange={(e) => {
                    const val = e.target.value;
                    setTagCustomLine(val);
                    if (val.trim() && !tagFields.includes("CUSTOM_LINE")) {
                      setTagFields((prev) => [...prev, "CUSTOM_LINE"]);
                    }
                  }}
                  placeholder="e.g. Free pickup · 98765 43210"
                  className="w-full max-w-md rounded-lg border px-3 py-1.5 text-xs bg-background"
                />
              </div>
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
                <LaundryTagPreviewGrid previewRef={testTagPreview} tags={sampleTags} />
              </div>
            )}
          </div>
        </div>
      )}
      <ConfirmDialog
        open={confirmPrefixOpen}
        onOpenChange={setConfirmPrefixOpen}
        title="Change Order ID letters?"
        description={`New orders will start with ${normalizedOrderPrefix}- (for example, ${normalizedOrderPrefix}-000001). Old orders will keep their old number (${savedOrderPrefix}-...).`}
        confirmLabel="Yes, Change"
        onConfirm={() => saveMutation.mutate()}
      />
    </div>
  );
}
