"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Minus, Plus, Search, Trash2, X } from "lucide-react";
import type { DcBillingUnit, LaundryItemRate, LaundryOrder, LaundryServiceCode, LaundrySettings } from "./laundry-api";
import { getServiceLabel } from "./laundry-labels";

export interface DcDraftItem {
  dcVariantId: string;
  dcPieces: string;
  dcTagCount?: string;
  customRate: string;
  overrideReason: string;
}

type DcRateEntry = LaundryItemRate;
type OrderDcItem = LaundryOrder["serviceGroups"][number]["dcItems"][number];

export function getItemRatesForService(
  settings: LaundrySettings | undefined,
  serviceCode: LaundryServiceCode = "DC"
): DcRateEntry[] {
  if (serviceCode === "SI") return settings?.siItemRates || [];
  if (serviceCode === "RI") return settings?.riItemRates || [];
  return settings?.dcItemRates || [];
}

export function getDcRateKey(rate: DcRateEntry, fallbackIdx = 0): string {
  return rate.itemId || rate.productVariantId || `dc-${fallbackIdx}`;
}

export function getDcUnitLabel(unit?: DcBillingUnit | null): string {
  if (unit === "SQ_FT") return "sq ft";
  if (unit === "SEAT") return "seat";
  return "pc";
}

export function getDcItemTagCount(item: DcDraftItem, rate?: DcRateEntry): number {
  if (rate?.tagMode === "EXPLICIT_COUNT") {
    const n = Number(item.dcTagCount || 1);
    return Number.isFinite(n) && n >= 1 ? Math.round(n) : 1;
  }
  const n = Number(item.dcPieces || 1);
  return Number.isFinite(n) && n >= 1 ? Math.round(n) : 1;
}

export function filterDcRates(
  rates: DcRateEntry[],
  query: string,
  options?: { category?: string; includeInactive?: boolean }
) {
  const normalized = query.trim().toLowerCase();
  const category = options?.category;
  const includeInactive = options?.includeInactive ?? false;
  return rates
    .map((rate, idx) => ({ rate, dcKey: getDcRateKey(rate, idx) }))
    .filter(({ rate }) => {
      if (!includeInactive && rate.isActive === false) return false;
      const cat = rate.category?.trim() || "";
      if (category === "__UNCATEGORIZED__") {
        if (cat) return false;
      } else if (category && category !== "__ALL__") {
        if (cat !== category) return false;
      }
      if (!normalized) return true;
      return rate.label.toLowerCase().includes(normalized) || cat.toLowerCase().includes(normalized);
    });
}

export function pickDcItem(
  items: DcDraftItem[],
  dcKey: string,
  settings?: LaundrySettings,
  serviceCode: LaundryServiceCode = "DC"
): DcDraftItem[] {
  const matchedRate = findDcRate(settings, dcKey, serviceCode);
  const existingIdx = items.findIndex((it) => it.dcVariantId === dcKey);
  if (existingIdx >= 0) {
    if (matchedRate?.tagMode === "EXPLICIT_COUNT") {
      const curTags = Math.max(1, Number(items[existingIdx].dcTagCount || 1));
      return items.map((row, i) =>
        i === existingIdx ? { ...row, dcTagCount: String(curTags + 1) } : row
      );
    }
    const currentPieces = Math.max(1, Number(items[existingIdx].dcPieces || 1));
    return items.map((row, i) =>
      i === existingIdx ? { ...row, dcPieces: String(currentPieces + 1) } : row
    );
  }
  const emptyIdx = items.findIndex((it) => !it.dcVariantId);
  const nextRow: DcDraftItem = {
    dcVariantId: dcKey,
    dcPieces: "1",
    dcTagCount: matchedRate?.tagMode === "EXPLICIT_COUNT" ? "1" : "",
    customRate: "",
    overrideReason: "",
  };
  if (emptyIdx >= 0) {
    return items.map((row, i) => (i === emptyIdx ? nextRow : row));
  }
  return [...items, nextRow];
}

export function findDcRate(
  settings: LaundrySettings | undefined,
  key: string,
  serviceCode: LaundryServiceCode = "DC"
): DcRateEntry | undefined {
  const rates = getItemRatesForService(settings, serviceCode);
  if (!key || !rates.length) return undefined;
  return rates.find((r, i) => getDcRateKey(r, i) === key);
}

export function createDefaultDcItem(
  settings: LaundrySettings | undefined,
  excludeKeys?: Set<string>,
  serviceCode: LaundryServiceCode = "DC"
): DcDraftItem {
  const rates = getItemRatesForService(settings, serviceCode);
  const activeCandidateIdx = rates.findIndex(
    (r, i) => r.isActive !== false && !excludeKeys?.has(getDcRateKey(r, i))
  );
  const fallbackActiveIdx = rates.findIndex((r) => r.isActive !== false);
  const idx = activeCandidateIdx >= 0 ? activeCandidateIdx : fallbackActiveIdx >= 0 ? fallbackActiveIdx : 0;
  const chosen = rates[idx];
  return {
    dcVariantId: chosen && chosen.isActive !== false ? getDcRateKey(chosen, idx) : "",
    dcPieces: "1",
    dcTagCount: chosen?.tagMode === "EXPLICIT_COUNT" ? "1" : "",
    customRate: "",
    overrideReason: "",
  };
}

export function createInitialDcItems(
  existingDcItems: OrderDcItem[] | undefined,
  settings: LaundrySettings | undefined,
  serviceCode: LaundryServiceCode = "DC"
): DcDraftItem[] {
  const rates = getItemRatesForService(settings, serviceCode);
  if (existingDcItems && existingDcItems.length > 0) {
    return existingDcItems.map((item) => {
      const key = item.itemId || item.productVariantId || "";
      const matchedRate = rates.find((r, i) => getDcRateKey(r, i) === key);
      const hasOverride =
        item.priceOverridden &&
        item.agreedRate != null &&
        matchedRate &&
        item.agreedRate !== matchedRate.ratePerPiece;
      const explicitTags = matchedRate?.tagMode === "EXPLICIT_COUNT" || item.tagCount != null;
      return {
        dcVariantId: key || (rates[0] ? getDcRateKey(rates[0], 0) : ""),
        dcPieces: String(item.pieces ?? 1),
        dcTagCount: explicitTags ? String(item.tagCount ?? 1) : "",
        customRate: hasOverride ? String(item.agreedRate) : "",
        overrideReason: item.priceOverrideReason || "",
      };
    });
  }
  return [createDefaultDcItem(settings, undefined, serviceCode)];
}

export function toDcItemPayloads(
  items: DcDraftItem[],
  settings: LaundrySettings | undefined,
  options?: { includePriceOverride?: boolean; serviceCode?: LaundryServiceCode }
) {
  const includePriceOverride = options?.includePriceOverride ?? false;
  const serviceCode = options?.serviceCode ?? "DC";
  const payloads: Array<Record<string, unknown>> = [];

  for (const item of items) {
    const selectedDc = findDcRate(settings, item.dcVariantId, serviceCode);
    if (!selectedDc) continue;

    const unit = selectedDc.billingUnit || "PC";
    const pieces = Number(item.dcPieces || (unit === "PC" ? 1 : 0));
    if (!Number.isFinite(pieces) || pieces <= 0) {
      throw new Error(`Enter a valid quantity for ${selectedDc.label}`);
    }
    if (unit === "PC" && !Number.isInteger(pieces)) {
      throw new Error(`${selectedDc.label} must be a whole piece count`);
    }

    const hasCustomRate = includePriceOverride && item.customRate.trim() !== "";
    const parsedCustomRate = hasCustomRate ? Number(item.customRate) : null;
    if (hasCustomRate && (!Number.isFinite(parsedCustomRate) || (parsedCustomRate as number) < 0)) {
      throw new Error("Enter a valid non-negative price");
    }

    const explicitTags = selectedDc.tagMode === "EXPLICIT_COUNT";
    const tagCount = explicitTags ? Math.max(1, Math.round(Number(item.dcTagCount || 1))) : null;

    payloads.push({
      ...(selectedDc.itemId
        ? { itemId: selectedDc.itemId }
        : { productVariantId: selectedDc.productVariantId }),
      pieces,
      ...(explicitTags ? { tagCount } : {}),
      ...(hasCustomRate ? { agreedRate: parsedCustomRate } : {}),
      ...(hasCustomRate && item.overrideReason.trim()
        ? { priceOverrideReason: item.overrideReason.trim() }
        : {}),
    });
  }

  return payloads;
}

export function DcItemsEditor({
  items,
  settings,
  onChange,
  serviceCode = "DC",
  allowPriceOverride = false,
  compact = false,
}: {
  items: DcDraftItem[];
  settings?: LaundrySettings;
  onChange: (next: DcDraftItem[]) => void;
  serviceCode?: LaundryServiceCode;
  allowPriceOverride?: boolean;
  compact?: boolean;
}) {
  const serviceName = getServiceLabel(serviceCode, settings);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string>("__ALL__");
  const [searchOpen, setSearchOpen] = useState(false);
  const searchBoxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onMouseDown = (e: MouseEvent) => {
      if (searchBoxRef.current && !searchBoxRef.current.contains(e.target as Node)) {
        setSearchOpen(false);
      }
    };
    document.addEventListener("mousedown", onMouseDown);
    return () => document.removeEventListener("mousedown", onMouseDown);
  }, []);

  const rates = getItemRatesForService(settings, serviceCode);
  const activeRates = rates.filter((r) => r.isActive !== false);
  if (rates.length === 0) {
    return (
      <div className="text-xs text-amber-700">
        No {serviceName} items set up yet.{" "}
        <Link href="/laundry/settings" className="underline font-medium">
          Add prices in Settings
        </Link>
      </div>
    );
  }

  const categories: string[] = [];
  let hasUncategorized = false;
  for (const r of activeRates) {
    const cat = r.category?.trim();
    if (cat) {
      if (!categories.includes(cat)) categories.push(cat);
    } else {
      hasUncategorized = true;
    }
  }
  const showCategoryPills = categories.length >= 2 || (categories.length === 1 && hasUncategorized);

  const usedKeys = new Set(items.map((it) => it.dcVariantId).filter(Boolean));
  const canAddMore = activeRates.some((r, i) => !usedKeys.has(getDcRateKey(r, rates.indexOf(r) >= 0 ? rates.indexOf(r) : i)));

  const filteredRates = filterDcRates(rates, searchQuery, {
    category: showCategoryPills ? selectedCategory : "__ALL__",
  });

  const showSearchResults = searchOpen || searchQuery.trim().length > 0 || items.length === 0;

  const updateRow = (rowIdx: number, patch: Partial<DcDraftItem>) => {
    onChange(items.map((row, i) => (i === rowIdx ? { ...row, ...patch } : row)));
  };

  const handlePickFromSearch = (dcKey: string) => {
    onChange(pickDcItem(items, dcKey, settings, serviceCode));
    setSearchQuery("");
    setSearchOpen(false);
  };

  return (
    <div className="space-y-2.5">
      <div ref={searchBoxRef} className="space-y-1.5">
        {showCategoryPills && (
          <div className="flex flex-wrap gap-1.5 pb-0.5">
            <button
              type="button"
              onClick={() => {
                setSelectedCategory("__ALL__");
                setSearchOpen(true);
              }}
              className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                selectedCategory === "__ALL__"
                  ? "border-violet-600 bg-violet-600 text-white"
                  : "border-border bg-background text-muted-foreground hover:text-foreground"
              }`}
            >
              All
            </button>
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => {
                  setSelectedCategory(cat);
                  setSearchOpen(true);
                }}
                className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                  selectedCategory === cat
                    ? "border-violet-600 bg-violet-600 text-white"
                    : "border-border bg-background text-muted-foreground hover:text-foreground"
                }`}
              >
                {cat}
              </button>
            ))}
            {hasUncategorized && (
              <button
                type="button"
                onClick={() => {
                  setSelectedCategory("__UNCATEGORIZED__");
                  setSearchOpen(true);
                }}
                className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                  selectedCategory === "__UNCATEGORIZED__"
                    ? "border-violet-600 bg-violet-600 text-white"
                    : "border-border bg-background text-muted-foreground hover:text-foreground"
                }`}
              >
                Other
              </button>
            )}
          </div>
        )}

        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <input
            type="text"
            value={searchQuery}
            onFocus={() => setSearchOpen(true)}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setSearchOpen(true);
            }}
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                setSearchQuery("");
                setSearchOpen(false);
              }
            }}
            placeholder={`Search ${serviceName.toLowerCase()} items (e.g. Shirt, Saree${serviceCode === "DC" ? ", Carpet" : ""})...`}
            aria-label={`Search ${serviceName.toLowerCase()} items`}
            className={`w-full rounded-xl border bg-background pl-9 pr-8 ${
              compact ? "py-1.5 text-xs" : "py-2.5 text-sm"
            }`}
          />
          {(searchQuery || (searchOpen && items.length > 0)) && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery("");
                setSearchOpen(false);
              }}
              aria-label="Clear dry clean search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-muted-foreground hover:text-foreground"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        {showSearchResults && (
          <div className="max-h-56 overflow-y-auto rounded-xl border bg-background divide-y shadow-sm">
            {filteredRates.length === 0 ? (
              <div className="px-3 py-2.5 text-xs text-muted-foreground flex flex-wrap items-center justify-between gap-2">
                <span>No matching {serviceName.toLowerCase()} item found.</span>
                {selectedCategory !== "__ALL__" && (
                  <button
                    type="button"
                    onClick={() => setSelectedCategory("__ALL__")}
                    className="font-semibold text-violet-700 hover:underline dark:text-violet-300"
                  >
                    Search across all groups
                  </button>
                )}
              </div>
            ) : (
              filteredRates.map(({ rate, dcKey }) => {
                const existing = items.find((it) => it.dcVariantId === dcKey);
                const existingQty = existing ? existing.dcPieces : null;
                const unitLbl = getDcUnitLabel(rate.billingUnit);
                return (
                  <button
                    key={dcKey}
                    type="button"
                    onClick={() => handlePickFromSearch(dcKey)}
                    className={`w-full flex items-center justify-between gap-2 px-3 text-left hover:bg-muted/60 transition-colors ${
                      compact ? "py-1.5 text-xs" : "py-2.5 text-sm"
                    }`}
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <span className="font-medium text-foreground truncate">{rate.label}</span>
                      {selectedCategory === "__ALL__" && rate.category?.trim() && (
                        <span className="shrink-0 rounded-md bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
                          {rate.category.trim()}
                        </span>
                      )}
                    </span>
                    <span className="flex items-center gap-2 shrink-0">
                      <span className="text-xs font-semibold text-muted-foreground">
                        ₹{rate.ratePerPiece}/{unitLbl}
                      </span>
                      {existingQty != null ? (
                        <span className="rounded-md bg-violet-100 text-violet-800 dark:bg-violet-950/60 dark:text-violet-200 px-2 py-0.5 text-[11px] font-semibold">
                          Added ({existingQty} {unitLbl})
                        </span>
                      ) : (
                        <span className="rounded-md border bg-background px-2 py-0.5 text-[11px] font-medium text-foreground">
                          + Add
                        </span>
                      )}
                    </span>
                  </button>
                );
              })
            )}
          </div>
        )}
      </div>

      {items.map((item, rowIdx) => {
        const matchedRate = findDcRate(settings, item.dcVariantId, serviceCode);
        const unit = matchedRate?.billingUnit || "PC";
        const isMeasuredUnit = unit !== "PC";
        const unitLbl = getDcUnitLabel(unit);
        const explicitTags = matchedRate?.tagMode === "EXPLICIT_COUNT";
        const piecesNum = Math.max(1, Number(item.dcPieces || 1));
        const tagCountNum = Math.max(1, Math.round(Number(item.dcTagCount || 1)));
        const defaultRate = matchedRate?.ratePerPiece ?? null;
        const isModified =
          allowPriceOverride &&
          item.customRate.trim() !== "" &&
          defaultRate !== null &&
          Number(item.customRate) !== defaultRate;

        const groupedOptions = new Map<string, Array<{ rate: DcRateEntry; dcKey: string; dcIdx: number }>>();
        rates.forEach((r, dcIdx) => {
          const dcKey = getDcRateKey(r, dcIdx);
          if (r.isActive === false && item.dcVariantId !== dcKey) return;
          const grp = r.category?.trim() || "Other";
          const list = groupedOptions.get(grp) || [];
          list.push({ rate: r, dcKey, dcIdx });
          groupedOptions.set(grp, list);
        });

        return (
          <div
            key={rowIdx}
            className={`rounded-xl border-2 transition-colors ${
              isModified
                ? "border-amber-400 bg-amber-50/40 dark:bg-amber-950/20"
                : item.dcVariantId
                ? "border-violet-200/80 bg-background dark:border-violet-800/50"
                : "border-border bg-background"
            } ${compact ? "p-2 space-y-1.5" : "p-2.5 space-y-2"}`}
          >
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={item.dcVariantId}
                onChange={(e) => {
                  const nextRate = findDcRate(settings, e.target.value, serviceCode);
                  updateRow(rowIdx, {
                    dcVariantId: e.target.value,
                    dcTagCount: nextRate?.tagMode === "EXPLICIT_COUNT" ? "1" : "",
                    customRate: "",
                    overrideReason: "",
                  });
                }}
                className={`flex-1 min-w-[160px] rounded-lg border bg-background font-semibold ${
                  compact ? "px-2.5 py-1.5 text-xs" : "px-3 py-2 text-sm"
                }`}
              >
                <option value="">Choose {serviceName} item...</option>
                {showCategoryPills
                  ? Array.from(groupedOptions.entries()).map(([grp, entries]) => (
                      <optgroup key={grp} label={grp}>
                        {entries.map(({ rate: r, dcKey }) => {
                          const usedElsewhere = usedKeys.has(dcKey) && item.dcVariantId !== dcKey;
                          return (
                            <option key={dcKey} value={dcKey} disabled={usedElsewhere}>
                              {r.label} — ₹{r.ratePerPiece}/{getDcUnitLabel(r.billingUnit)}
                            </option>
                          );
                        })}
                      </optgroup>
                    ))
                  : Array.from(groupedOptions.values())
                      .flat()
                      .map(({ rate: r, dcKey }) => {
                        const usedElsewhere = usedKeys.has(dcKey) && item.dcVariantId !== dcKey;
                        return (
                          <option key={dcKey} value={dcKey} disabled={usedElsewhere}>
                            {r.label} — ₹{r.ratePerPiece}/{getDcUnitLabel(r.billingUnit)}
                          </option>
                        );
                      })}
              </select>

              {isMeasuredUnit ? (
                <div className="flex items-center gap-1 rounded-lg border border-violet-200/80 bg-violet-50/50 dark:border-violet-800/40 dark:bg-violet-950/20 px-2 py-1">
                  <input
                    type="number"
                    min={0.01}
                    step="0.1"
                    value={item.dcPieces}
                    onChange={(e) => updateRow(rowIdx, { dcPieces: e.target.value })}
                    aria-label={`Quantity (${unitLbl})`}
                    className="w-16 text-right text-xs font-bold bg-transparent focus:outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                  />
                  <span className="text-[11px] font-semibold text-muted-foreground">{unitLbl}</span>
                </div>
              ) : (
                <div className="flex items-center gap-1.5 rounded-lg border border-violet-200/80 bg-violet-50/50 dark:border-violet-800/40 dark:bg-violet-950/20 px-1.5 py-1">
                  <button
                    type="button"
                    onClick={() => updateRow(rowIdx, { dcPieces: String(Math.max(1, piecesNum - 1)) })}
                    aria-label="Decrease pieces"
                    className="flex h-7 w-7 items-center justify-center rounded-md border border-rose-200 bg-rose-50 text-rose-600 hover:bg-rose-100 hover:border-rose-300 dark:border-rose-800/60 dark:bg-rose-950/50 dark:text-rose-300 transition-colors"
                  >
                    <Minus className="h-3.5 w-3.5" />
                  </button>
                  <span className="w-6 text-center text-xs font-bold">{piecesNum}</span>
                  <button
                    type="button"
                    onClick={() => updateRow(rowIdx, { dcPieces: String(piecesNum + 1) })}
                    aria-label="Increase pieces"
                    className="flex h-7 w-7 items-center justify-center rounded-md border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 hover:border-emerald-300 dark:border-emerald-800/60 dark:bg-emerald-950/50 dark:text-emerald-300 transition-colors"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}

              {explicitTags && (
                <div className="flex items-center gap-1 rounded-lg border bg-muted/20 px-1.5 py-1">
                  <span className="text-[10px] font-semibold text-muted-foreground pl-0.5">Tags</span>
                  <button
                    type="button"
                    onClick={() => updateRow(rowIdx, { dcTagCount: String(Math.max(1, tagCountNum - 1)) })}
                    aria-label="Decrease tags"
                    className="flex h-6 w-6 items-center justify-center rounded border bg-background text-xs hover:bg-muted"
                  >
                    <Minus className="h-3 w-3" />
                  </button>
                  <span className="w-5 text-center text-xs font-bold">{tagCountNum}</span>
                  <button
                    type="button"
                    onClick={() => updateRow(rowIdx, { dcTagCount: String(tagCountNum + 1) })}
                    aria-label="Increase tags"
                    className="flex h-6 w-6 items-center justify-center rounded border bg-background text-xs hover:bg-muted"
                  >
                    <Plus className="h-3 w-3" />
                  </button>
                </div>
              )}

              {allowPriceOverride && (
                <div
                  className={`flex items-center gap-1 rounded-lg border px-2 py-1 transition-colors ${
                    isModified
                      ? "border-amber-400 bg-amber-50/70 dark:bg-amber-950/40"
                      : "bg-muted/20"
                  }`}
                >
                  <span className="text-[11px] font-medium text-muted-foreground">₹</span>
                  <input
                    type="number"
                    min={0}
                    step="1"
                    value={item.customRate}
                    onChange={(e) => updateRow(rowIdx, { customRate: e.target.value })}
                    placeholder={defaultRate !== null ? String(defaultRate) : "0"}
                    aria-label={`Price per ${unitLbl}`}
                    className="w-14 text-right text-xs font-semibold bg-transparent focus:outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                  />
                  <span className="text-[10px] text-muted-foreground">/{unitLbl}</span>
                </div>
              )}

              <button
                type="button"
                onClick={() => onChange(items.filter((_, i) => i !== rowIdx))}
                aria-label="Remove item"
                className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg shrink-0"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>

            {isModified && (
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={item.overrideReason}
                  onChange={(e) => updateRow(rowIdx, { overrideReason: e.target.value })}
                  placeholder="Reason for custom price (optional)"
                  className="flex-1 rounded-lg border px-2.5 py-1 text-xs bg-muted/20"
                />
                {defaultRate !== null && (
                  <button
                    type="button"
                    onClick={() => updateRow(rowIdx, { customRate: "", overrideReason: "" })}
                    className="text-[11px] text-primary hover:underline shrink-0"
                  >
                    Reset (₹{defaultRate})
                  </button>
                )}
              </div>
            )}
          </div>
        );
      })}

      {items.length > 0 && (
        <button
          type="button"
          disabled={!canAddMore}
          onClick={() => onChange([...items, createDefaultDcItem(settings, usedKeys, serviceCode)])}
          className="inline-flex items-center gap-1 rounded-lg border bg-background px-2.5 py-1.5 text-xs font-medium hover:bg-muted/50 disabled:opacity-50"
        >
          <Plus className="h-3.5 w-3.5" /> Add Item
        </button>
      )}
    </div>
  );
}
