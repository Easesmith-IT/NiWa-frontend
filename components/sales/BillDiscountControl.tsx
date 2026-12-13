"use client";

import React from "react";
import { Tag, X } from "lucide-react";
import type { BillDiscountInput } from "lib/api/sales-api";

export interface BillDiscountControlProps {
  /** Base amount before bill-level discount (subtotal minus any line discounts). */
  baseAmount: number;
  currencySymbol?: string;
  discount: BillDiscountInput | null;
  reason: string;
  onChangeDiscount: (next: BillDiscountInput | null) => void;
  onChangeReason: (next: string) => void;
  /** Optional compact mode for tight toolbars (e.g. delivery bar). */
  compact?: boolean;
  /** Optional action button when applying/saving directly (e.g. revise-discount). */
  onApply?: () => void;
  onCancel?: () => void;
  isApplying?: boolean;
  applyLabel?: string;
}

export function computeBillDiscountPreview(
  baseAmount: number,
  discount: BillDiscountInput | null
): { discountAmount: number; finalAmount: number } {
  const safeBase = Math.max(0, Number(baseAmount) || 0);
  if (!discount || !Number.isFinite(discount.value) || discount.value <= 0 || safeBase <= 0) {
    return { discountAmount: 0, finalAmount: safeBase };
  }
  const raw =
    discount.type === "PERCENT"
      ? (safeBase * Math.min(100, Math.max(0, discount.value))) / 100
      : Math.max(0, discount.value);
  const clamped = Math.min(safeBase, Math.round(raw * 100) / 100);
  return {
    discountAmount: clamped,
    finalAmount: Math.max(0, Math.round((safeBase - clamped) * 100) / 100),
  };
}

export function BillDiscountControl({
  baseAmount,
  currencySymbol = "₹",
  discount,
  reason,
  onChangeDiscount,
  onChangeReason,
  compact = false,
  onApply,
  onCancel,
  isApplying = false,
  applyLabel = "Apply Discount",
}: BillDiscountControlProps) {
  const activeType: "PERCENT" | "FIXED" = discount?.type ?? "PERCENT";
  const valueStr = discount && discount.value > 0 ? String(discount.value) : "";
  const { discountAmount, finalAmount } = computeBillDiscountPreview(baseAmount, discount);

  const handleTypeChange = (nextType: "PERCENT" | "FIXED") => {
    const curVal = discount?.value ?? 0;
    const clamped =
      nextType === "PERCENT" ? Math.min(100, Math.max(0, curVal)) : Math.min(baseAmount, Math.max(0, curVal));
    onChangeDiscount(clamped > 0 ? { type: nextType, value: clamped } : { type: nextType, value: 0 });
  };

  const handleValueChange = (raw: string) => {
    if (raw === "") {
      onChangeDiscount(null);
      return;
    }
    const parsed = Number(raw);
    if (!Number.isFinite(parsed) || parsed < 0) return;
    const clamped =
      activeType === "PERCENT"
        ? Math.min(100, parsed)
        : baseAmount > 0
        ? Math.min(baseAmount, parsed)
        : parsed;
    onChangeDiscount({ type: activeType, value: clamped });
  };

  return (
    <div
      className={`rounded-xl border bg-background ${
        compact ? "p-2.5 space-y-2" : "p-3 space-y-2.5"
      } text-xs`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex items-center gap-1.5 font-semibold text-foreground">
          <Tag className="h-3.5 w-3.5 text-primary" />
          <span>Give Discount</span>
        </div>

        <div className="flex items-center gap-1.5">
          <div className="inline-flex rounded-lg border bg-muted/40 p-0.5">
            <button
              type="button"
              onClick={() => handleTypeChange("PERCENT")}
              className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                activeType === "PERCENT"
                  ? "bg-foreground text-background shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              % Off
            </button>
            <button
              type="button"
              onClick={() => handleTypeChange("FIXED")}
              className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                activeType === "FIXED"
                  ? "bg-foreground text-background shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {currencySymbol} Off
            </button>
          </div>

          {onCancel && (
            <button
              type="button"
              onClick={onCancel}
              className="rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
              title="Close"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative w-32">
          <input
            type="number"
            min={0}
            max={activeType === "PERCENT" ? 100 : baseAmount > 0 ? baseAmount : undefined}
            step="0.01"
            value={valueStr}
            onChange={(e) => handleValueChange(e.target.value)}
            placeholder={activeType === "PERCENT" ? "e.g. 10" : "e.g. 50"}
            className="w-full rounded-lg border bg-background px-2.5 py-1.5 pr-7 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-primary/30"
          />
          <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[11px] font-semibold text-muted-foreground">
            {activeType === "PERCENT" ? "%" : currencySymbol}
          </span>
        </div>

        <input
          type="text"
          value={reason}
          onChange={(e) => onChangeReason(e.target.value)}
          placeholder="Reason (optional, e.g. Regular customer)"
          className="min-w-[180px] flex-1 rounded-lg border bg-background px-2.5 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-primary/30"
        />

        {onApply && (
          <button
            type="button"
            disabled={isApplying}
            onClick={onApply}
            className="inline-flex items-center rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-50"
          >
            {isApplying ? "Saving..." : applyLabel}
          </button>
        )}
      </div>

      {baseAmount > 0 && discountAmount > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-emerald-50/80 border border-emerald-200 px-2.5 py-1.5 text-[11px] text-emerald-900">
          <span>
            Bill: {currencySymbol}
            {baseAmount.toFixed(2)} − Discount: {currencySymbol}
            {discountAmount.toFixed(2)}
          </span>
          <span className="font-bold">
            After Discount: {currencySymbol}
            {finalAmount.toFixed(2)}
          </span>
        </div>
      )}
    </div>
  );
}
