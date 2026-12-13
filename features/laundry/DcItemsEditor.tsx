"use client";

import Link from "next/link";
import { Minus, Plus, Trash2 } from "lucide-react";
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

export function findDcRate(settings: LaundrySettings | undefined, key: string): DcRateEntry | undefined {
  if (!settings?.dcItemRates?.length) return undefined;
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

  const updateRow = (rowIdx: number, patch: Partial<DcDraftItem>) => {
    onChange(items.map((row, i) => (i === rowIdx ? { ...row, ...patch } : row)));
  };

  return (
    <div className="space-y-2">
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
            className={`rounded-xl border bg-background ${compact ? "p-2 space-y-1.5" : "p-2.5 space-y-2"}`}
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

              <div className="flex items-center gap-1.5 rounded-lg border bg-muted/20 px-1.5 py-1">
                <button
                  type="button"
                  onClick={() => updateRow(rowIdx, { dcPieces: String(Math.max(1, piecesNum - 1)) })}
                  aria-label="Decrease pieces"
                  className="flex h-7 w-7 items-center justify-center rounded-md border bg-background hover:bg-muted"
                >
                  <Minus className="h-3.5 w-3.5" />
                </button>
                <span className="w-6 text-center text-xs font-bold">{piecesNum}</span>
                <button
                  type="button"
                  onClick={() => updateRow(rowIdx, { dcPieces: String(piecesNum + 1) })}
                  aria-label="Increase pieces"
                  className="flex h-7 w-7 items-center justify-center rounded-md border bg-background hover:bg-muted"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </div>

              {allowPriceOverride && (
                <div className="flex items-center gap-1 rounded-lg border bg-muted/20 px-2 py-1">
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

              {items.length > 1 && (
                <button
                  type="button"
                  onClick={() => onChange(items.filter((_, i) => i !== rowIdx))}
                  aria-label="Remove item"
                  className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg shrink-0"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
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

      <button
        type="button"
        disabled={!canAddMore}
        onClick={() => onChange([...items, createDefaultDcItem(settings, usedKeys)])}
        className="inline-flex items-center gap-1 rounded-lg border bg-background px-2.5 py-1.5 text-xs font-medium hover:bg-muted/50 disabled:opacity-50"
      >
        <Plus className="h-3.5 w-3.5" /> Add Item
      </button>
    </div>
  );
}
