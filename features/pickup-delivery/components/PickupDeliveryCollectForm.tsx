"use client";

import type { Dispatch, SetStateAction } from "react";
import Link from "next/link";
import { Plus, Trash2 } from "lucide-react";
import {
  BillDiscountControl,
  computeBillDiscountPreview,
} from "../../../components/sales/BillDiscountControl";
import type { BillDiscountInput } from "../../../lib/api/sales-api";
import { DcItemsEditor, createDefaultDcItem, toDcItemPayloads } from "../../laundry/DcItemsEditor";
import type { LaundryServiceCode, LaundrySettings } from "../../laundry/laundry-api";
import {
  getAvailableServiceCodes,
  getServiceLabel,
  isItemizedService,
  sanitizeOneDecimal,
  trimTrailingDecimal,
} from "../../laundry/laundry-labels";
import {
  buildCollectGroupsForEstimate,
  computeOrderEstimate,
  formatRupees,
  type CollectDraftGroup,
} from "../pickup-delivery.utils";

interface PickupDeliveryCollectFormProps {
  customerDisplayName: string;
  settings?: LaundrySettings;
  taxRatePercent: number;
  allowDriverDiscount: boolean;
  collectGroups: CollectDraftGroup[];
  setCollectGroups: Dispatch<SetStateAction<CollectDraftGroup[]>>;
  collectReadyBy: string;
  onCollectReadyByChange: (val: string) => void;
  collectUrgent: boolean;
  onCollectUrgentChange: (val: boolean) => void;
  showCollectDiscount: boolean;
  onToggleCollectDiscount: () => void;
  collectDiscount: BillDiscountInput | null;
  onChangeCollectDiscount: (val: BillDiscountInput | null) => void;
  collectDiscountReason: string;
  onChangeCollectDiscountReason: (val: string) => void;
  isSubmitting: boolean;
  onCancel: () => void;
  onSubmit: () => void;
}

export function PickupDeliveryCollectForm({
  customerDisplayName,
  settings,
  taxRatePercent,
  allowDriverDiscount,
  collectGroups,
  setCollectGroups,
  collectReadyBy,
  onCollectReadyByChange,
  collectUrgent,
  onCollectUrgentChange,
  showCollectDiscount,
  onToggleCollectDiscount,
  collectDiscount,
  onChangeCollectDiscount,
  collectDiscountReason,
  onChangeCollectDiscountReason,
  isSubmitting,
  onCancel,
  onSubmit,
}: PickupDeliveryCollectFormProps) {
  const availableCodes = getAvailableServiceCodes(settings);
  const est = computeOrderEstimate(
    buildCollectGroupsForEstimate(collectGroups, settings),
    settings,
    collectUrgent,
    taxRatePercent,
  );
  const { discountAmount, finalAmount } = computeBillDiscountPreview(est.subtotal, collectDiscount);
  const discountedTax =
    taxRatePercent > 0 ? Number(((finalAmount * taxRatePercent) / 100).toFixed(2)) : 0;
  const finalTotal = Number((finalAmount + discountedTax).toFixed(2));
  const details: string[] = [];
  if (est.urgentFee > 0) details.push(`incl. ₹${formatRupees(est.urgentFee)} urgent`);
  if (discountAmount > 0) details.push(`-₹${formatRupees(discountAmount)} discount`);
  if (discountedTax > 0) details.push(`+₹${formatRupees(discountedTax)} tax ${taxRatePercent}%`);

  const discountBaseAmount = computeOrderEstimate(
    collectGroups.map((cg) =>
      isItemizedService(cg.service, settings)
        ? {
            code: cg.service,
            billingMode: "PIECE" as const,
            dcItems: toDcItemPayloads(cg.dcItems, settings, {
              includePriceOverride: true,
              serviceCode: cg.service,
            }) as any,
          }
        : { code: cg.service, collectedQuantity: Math.max(0, Number(cg.weight || 0)) },
    ),
    settings,
    collectUrgent,
    0,
  ).subtotal;

  return (
    <div className="rounded-xl border border-[#006948]/30 bg-[#85f8c4]/15 p-4 space-y-3 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="font-semibold text-sm text-[#005137]">
          Create Order at Customer Location ({customerDisplayName})
        </div>
        <button
          type="button"
          disabled={collectGroups.length >= availableCodes.length || availableCodes.length === 0}
          onClick={() => {
            const used = new Set(collectGroups.map((g) => g.service));
            const nextCode = availableCodes.find((c) => !used.has(c));
            if (!nextCode) return;
            setCollectGroups((prev) => [
              ...prev,
              {
                service: nextCode,
                weight: "",
                clothes: "",
                dcItems: isItemizedService(nextCode, settings)
                  ? [createDefaultDcItem(settings, undefined, nextCode)]
                  : [],
              },
            ]);
          }}
          className="inline-flex items-center gap-1 rounded-lg border bg-background px-2.5 py-1 text-[11px] font-medium hover:bg-muted disabled:opacity-50"
        >
          <Plus className="h-3 w-3" /> Add Another Service
        </button>
      </div>

      {settings && availableCodes.length === 0 ? (
        <div className="rounded-xl border border-amber-200 bg-amber-50/80 p-3 text-xs text-amber-900">
          No services are turned on yet.{" "}
          <Link href="/laundry/settings" className="font-semibold underline">
            Open Laundry Settings
          </Link>{" "}
          to turn on the services you offer.
        </div>
      ) : (
      <div className="space-y-2">
        {collectGroups.map((cg, idx) => {
          const usedCodes = new Set(collectGroups.map((g) => g.service));
          const rowCodes = availableCodes.includes(cg.service)
            ? availableCodes
            : [cg.service, ...availableCodes];
          return (
            <div key={idx} className="grid grid-cols-1 md:grid-cols-4 gap-2 items-start">
              <select
                value={cg.service}
                onChange={(e) => {
                  const nextService = e.target.value as LaundryServiceCode;
                  setCollectGroups((prev) =>
                    prev.map((row, i) =>
                      i === idx
                        ? {
                            ...row,
                            service: nextService,
                            dcItems: isItemizedService(nextService, settings)
                              ? row.service === nextService && row.dcItems.length > 0
                                ? row.dcItems
                                : [createDefaultDcItem(settings, undefined, nextService)]
                              : [],
                          }
                        : row,
                    ),
                  );
                }}
                className="h-10 rounded-lg border px-2.5 bg-background"
              >
                {rowCodes.map((code) => {
                  const mapping = settings?.serviceMappings?.find((m) => m.code === code);
                  const rateHint =
                    !isItemizedService(code, settings) && mapping?.ratePerUnit != null
                      ? ` (₹${mapping.ratePerUnit}/kg)`
                      : "";
                  const usedElsewhere = usedCodes.has(code) && cg.service !== code;
                  return (
                    <option key={code} value={code} disabled={usedElsewhere}>
                      {getServiceLabel(code, settings)}
                      {rateHint}
                    </option>
                  );
                })}
              </select>
              {isItemizedService(cg.service, settings) ? (
                <div className="md:col-span-2">
                  <DcItemsEditor
                    compact
                    items={cg.dcItems}
                    settings={settings}
                    serviceCode={cg.service}
                    allowPriceOverride
                    onChange={(nextDcItems) =>
                      setCollectGroups((prev) =>
                        prev.map((row, i) => (i === idx ? { ...row, dcItems: nextDcItems } : row)),
                      )
                    }
                  />
                </div>
              ) : (
                <>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={cg.weight}
                    onChange={(e) => {
                      const next = sanitizeOneDecimal(e.target.value);
                      setCollectGroups((prev) =>
                        prev.map((row, i) => (i === idx ? { ...row, weight: next } : row)),
                      );
                    }}
                    onBlur={() =>
                      setCollectGroups((prev) =>
                        prev.map((row, i) =>
                          i === idx ? { ...row, weight: trimTrailingDecimal(row.weight) } : row,
                        ),
                      )
                    }
                    placeholder="Weight (Kg) *"
                    className="h-10 rounded-lg border px-2.5 bg-background"
                  />
                  <input
                    type="number"
                    min={1}
                    value={cg.clothes}
                    onChange={(e) =>
                      setCollectGroups((prev) =>
                        prev.map((row, i) => (i === idx ? { ...row, clothes: e.target.value } : row)),
                      )
                    }
                    placeholder="No. of clothes"
                    className="h-10 rounded-lg border px-2.5 bg-background"
                  />
                </>
              )}
              <div className="flex items-center gap-1.5">
                {idx === 0 ? (
                  <input
                    type="datetime-local"
                    value={collectReadyBy}
                    onChange={(e) => onCollectReadyByChange(e.target.value)}
                    className="h-10 flex-1 rounded-lg border px-2.5 bg-background"
                  />
                ) : (
                  <span className="flex-1 text-[11px] text-muted-foreground">Same ready-by time</span>
                )}
                {collectGroups.length > 1 && (
                  <button
                    type="button"
                    onClick={() => setCollectGroups((prev) => prev.filter((_, i) => i !== idx))}
                    className="p-2 text-rose-600 hover:bg-rose-50 rounded-lg"
                    aria-label="Remove service"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        <div className="flex flex-wrap items-center gap-3">
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={collectUrgent}
              onChange={(e) => onCollectUrgentChange(e.target.checked)}
            />
            <span className="font-medium">Express / Urgent</span>
          </label>
          {est.total > 0 && (
            <span className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-50 border border-emerald-200 px-2.5 py-1 text-xs font-bold text-[#005137]">
              Estimated Price: ₹{formatRupees(finalTotal)}
              {details.length > 0 ? ` (${details.join(", ")})` : ""}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          {allowDriverDiscount && (
            <button
              type="button"
              onClick={onToggleCollectDiscount}
              className="rounded-lg border px-2.5 py-1.5 bg-background text-xs font-medium hover:bg-muted"
            >
              {collectDiscount && collectDiscount.value > 0
                ? `Discount: ${collectDiscount.type === "PERCENT" ? `${collectDiscount.value}%` : `₹${collectDiscount.value}`}`
                : "+ Give Discount"}
            </button>
          )}
          <button type="button" onClick={onCancel} className="rounded-lg border px-3 py-1.5 bg-background">
            Cancel
          </button>
          <button
            type="button"
            disabled={
              isSubmitting ||
              availableCodes.length === 0 ||
              collectGroups.some(
                (cg) => !isItemizedService(cg.service, settings) && (!cg.weight || Number(cg.weight) <= 0),
              )
            }
            onClick={onSubmit}
            className="rounded-lg bg-[#006948] hover:bg-[#00855d] px-4 py-1.5 font-semibold text-white disabled:opacity-50"
          >
            {isSubmitting ? "Creating..." : "Create Order & Complete Pickup"}
          </button>
        </div>
      </div>

      {showCollectDiscount && (
        <BillDiscountControl
          compact
          baseAmount={discountBaseAmount}
          discount={collectDiscount}
          reason={collectDiscountReason}
          onChangeDiscount={onChangeCollectDiscount}
          onChangeReason={onChangeCollectDiscountReason}
          onCancel={onToggleCollectDiscount}
        />
      )}
    </div>
  );
}
