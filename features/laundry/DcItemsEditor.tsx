"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Minus, Plus, Search, Trash2, X } from "lucide-react";
import type { LaundryOrder, LaundrySettings } from "./laundry-api";

export interface DcDraftItem {
  dcVariantId: string;
  dcPieces: string;
  customRate: string;
  overrideReason: string;
}

type DcRateEntry = LaundrySettings["dcItemRates"][number];
type OrderDcItem = LaundryOrder["serviceGroups"][number]["dcItems"][number];

export function getDcRateKey(rate: DcRateEntry, fallbackIdx = 0): string {
  return rate.itemId || rate.productVariantId || `dc-${fallbackIdx}`;
}

export function filterDcRates(rates: DcRateEntry[], query: string) {
  const normalized = query.trim().toLowerCase();
  return rates
    .map((rate, idx) => ({ rate, dcKey: getDcRateKey(rate, idx) }))
    .filter(({ rate }) => !normalized || rate.label.toLowerCase().includes(normalized));
}

export function pickDcItem(items: DcDraftItem[], dcKey: string): DcDraftItem[] {
  const existingIdx = items.findIndex((it) => it.dcVariantId === dcKey);
  if (existingIdx >= 0) {
    const currentPieces = Math.max(1, Number(items[existingIdx].dcPieces || 1));
    return items.map((row, i) =>
      i === existingIdx ? { ...row, dcPieces: String(currentPieces + 1) } : row
    );
  }
  const emptyIdx = items.findIndex((it) => !it.dcVariantId);
  const nextRow: DcDraftItem = {
    dcVariantId: dcKey,
    dcPieces: "1",
    customRate: "",
    overrideReason: "",
  };
  if (emptyIdx >= 0) {
    return items.map((row, i) => (i === emptyIdx ? nextRow : row));
  }
  return [...items, nextRow];
}

export function findDcRate(settings: LaundrySettings | undefined, key: string): DcRateEntry | undefined {
  if (!key || !settings?.dcItemRates?.length) return undefined;
  return (
    settings.dcItemRates.find((r, i) => getDcRateKey(r, i) === key) ||
    settings.dcItemRates[0]
  );
}

export function createDefaultDcItem(
  settings: LaundrySettings | undefined,
  excludeKeys?: Set<string>
): DcDraftItem {
  const rates = settings?.dcItemRates || [];
  const candidateIdx = rates.findIndex((r, i) => !excludeKeys?.has(getDcRateKey(r, i)));
  const idx = candidateIdx >= 0 ? candidateIdx : 0;
  const chosen = rates[idx];
  return {
    dcVariantId: chosen ? getDcRateKey(chosen, idx) : "",
    dcPieces: "1",
    customRate: "",
    overrideReason: "",
  };
}

export function createInitialDcItems(
  existingDcItems: OrderDcItem[] | undefined,
  settings: LaundrySettings | undefined
): DcDraftItem[] {
  if (existingDcItems && existingDcItems.length > 0) {
    return existingDcItems.map((item) => {
      const key = item.itemId || item.productVariantId || "";
      const matchedRate = settings?.dcItemRates?.find((r, i) => getDcRateKey(r, i) === key);
      const hasOverride =
        item.priceOverridden &&
        item.agreedRate != null &&
        matchedRate &&
        item.agreedRate !== matchedRate.ratePerPiece;
      return {
        dcVariantId: key || (settings?.dcItemRates?.[0] ? getDcRateKey(settings.dcItemRates[0], 0) : ""),
        dcPieces: String(item.pieces || 1),
        customRate: hasOverride ? String(item.agreedRate) : "",
        overrideReason: item.priceOverrideReason || "",
      };
    });
  }
  return [createDefaultDcItem(settings)];
}

export function toDcItemPayloads(
  items: DcDraftItem[],
  settings: LaundrySettings | undefined,
  options?: { includePriceOverride?: boolean }
) {
  const includePriceOverride = options?.includePriceOverride ?? false;
  const payloads: Array<Record<string, unknown>> = [];

  for (const item of items) {
    const selectedDc = findDcRate(settings, item.dcVariantId);
    if (!selectedDc) continue;

    const pieces = Number(item.dcPieces || 1);
    const hasCustomRate = includePriceOverride && item.customRate.trim() !== "";
    const parsedCustomRate = hasCustomRate ? Number(item.customRate) : null;
    if (hasCustomRate && (!Number.isFinite(parsedCustomRate) || (parsedCustomRate as number) < 0)) {
      throw new Error("Enter a valid non-negative price");
    }

    payloads.push({
      ...(selectedDc.itemId
        ? { itemId: selectedDc.itemId }
        : { productVariantId: selectedDc.productVariantId }),
      pieces,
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
  allowPriceOverride = false,
  compact = false,
}: {
  items: DcDraftItem[];
  settings?: LaundrySettings;
  onChange: (next: DcDraftItem[]) => void;
  allowPriceOverride?: boolean;
  compact?: boolean;
}) {
  const [searchQuery, setSearchQuery] = useState("");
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

  const rates = settings?.dcItemRates || [];
  if (rates.length === 0) {
    return (
      <div className="text-xs text-amber-700">
        No Dry Clean items set up yet.{" "}
        <Link href="/laundry/settings" className="underline font-medium">
          Add prices in Settings
        </Link>
      </div>
    );
  }

  const usedKeys = new Set(items.map((it) => it.dcVariantId).filter(Boolean));
  const canAddMore = rates.some((r, i) => !usedKeys.has(getDcRateKey(r, i)));

  const filteredRates = filterDcRates(rates, searchQuery);

  const showSearchResults = searchOpen || searchQuery.trim().length > 0 || items.length === 0;

  const updateRow = (rowIdx: number, patch: Partial<DcDraftItem>) => {
    onChange(items.map((row, i) => (i === rowIdx ? { ...row, ...patch } : row)));
  };

  const handlePickFromSearch = (dcKey: string) => {
    onChange(pickDcItem(items, dcKey));
    setSearchQuery("");
    setSearchOpen(false);
  };

  return (
    <div className="space-y-2.5">
      <div ref={searchBoxRef} className="space-y-1.5">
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
            placeholder="Search dry clean items (e.g. Shirt, Saree, Blazer)..."
            aria-label="Search dry clean items"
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
          <div className="max-h-52 overflow-y-auto rounded-xl border bg-background divide-y shadow-sm">
            {filteredRates.length === 0 ? (
              <div className="px-3 py-2.5 text-xs text-muted-foreground">
                No matching dry clean item found.
              </div>
            ) : (
              filteredRates.map(({ rate, dcKey }) => {
                const existing = items.find((it) => it.dcVariantId === dcKey);
                const existingPieces = existing ? Math.max(1, Number(existing.dcPieces || 1)) : null;
                return (
                  <button
                    key={dcKey}
                    type="button"
                    onClick={() => handlePickFromSearch(dcKey)}
                    className={`w-full flex items-center justify-between gap-2 px-3 text-left hover:bg-muted/60 transition-colors ${
                      compact ? "py-1.5 text-xs" : "py-2.5 text-sm"
                    }`}
                  >
                    <span className="font-medium text-foreground truncate">{rate.label}</span>
                    <span className="flex items-center gap-2 shrink-0">
                      <span className="text-xs font-semibold text-muted-foreground">
                        ₹{rate.ratePerPiece}/pc
                      </span>
                      {existingPieces != null ? (
                        <span className="rounded-md bg-violet-100 text-violet-800 dark:bg-violet-950/60 dark:text-violet-200 px-2 py-0.5 text-[11px] font-semibold">
                          Added ({existingPieces}) +1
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
        const piecesNum = Math.max(1, Number(item.dcPieces || 1));
        const matchedRate = findDcRate(settings, item.dcVariantId);
        const defaultRate = matchedRate?.ratePerPiece ?? null;
        const isModified =
          allowPriceOverride &&
          item.customRate.trim() !== "" &&
          defaultRate !== null &&
          Number(item.customRate) !== defaultRate;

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
                onChange={(e) =>
                  updateRow(rowIdx, {
                    dcVariantId: e.target.value,
                    customRate: "",
                    overrideReason: "",
                  })
                }
                className={`flex-1 min-w-[160px] rounded-lg border bg-background font-semibold ${
                  compact ? "px-2.5 py-1.5 text-xs" : "px-3 py-2 text-sm"
                }`}
              >
                <option value="">Choose Dry Clean item...</option>
                {rates.map((r, dcIdx) => {
                  const dcKey = getDcRateKey(r, dcIdx);
                  const usedElsewhere = usedKeys.has(dcKey) && item.dcVariantId !== dcKey;
                  return (
                    <option key={dcKey} value={dcKey} disabled={usedElsewhere}>
                      {r.label} — ₹{r.ratePerPiece}
                    </option>
                  );
                })}
              </select>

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
                    aria-label="Price per piece"
                    className="w-14 text-right text-xs font-semibold bg-transparent focus:outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                  />
                  <span className="text-[10px] text-muted-foreground">/pc</span>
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
          onClick={() => onChange([...items, createDefaultDcItem(settings, usedKeys)])}
          className="inline-flex items-center gap-1 rounded-lg border bg-background px-2.5 py-1.5 text-xs font-medium hover:bg-muted/50 disabled:opacity-50"
        >
          <Plus className="h-3.5 w-3.5" /> Add Item
        </button>
      )}
    </div>
  );
}
