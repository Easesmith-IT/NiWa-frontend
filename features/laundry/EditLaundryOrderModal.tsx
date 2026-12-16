"use client";

import { useEffect, useMemo, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Calendar, Check, FileText, MapPin, Plus, Store, Trash2, Truck, X, Zap } from "lucide-react";
import {
  updateLaundryDraft,
  type LaundryOrder,
  type LaundryServiceCode,
  type LaundrySettings,
} from "./laundry-api";
import { getServiceLabel, isItemizedOrderGroup, isItemizedService, sanitizeOneDecimal, trimTrailingDecimal } from "./laundry-labels";
import {
  DcItemsEditor,
  createDefaultDcItem,
  createInitialDcItems,
  toDcItemPayloads,
  type DcDraftItem,
} from "./DcItemsEditor";
import { BillDiscountControl } from "../../components/sales/BillDiscountControl";
import type { BillDiscountInput } from "../../lib/api/sales-api";

const SERVICE_CODES: LaundryServiceCode[] = ["WI", "WF", "SI", "PL", "DC"];

function toDateTimeLocal(iso?: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function presetReadyBy(daysAhead: number, hour = 18): string {
  const d = new Date();
  d.setDate(d.getDate() + daysAhead);
  d.setHours(hour, 0, 0, 0);
  if (daysAhead === 0 && d.getTime() < Date.now() + 2 * 3600000) {
    const soon = new Date(Date.now() + 2 * 3600000);
    soon.setMinutes(0, 0, 0);
    d.setTime(soon.getTime());
  }
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:00`;
}

interface EditServiceRow {
  groupId?: string;
  code: LaundryServiceCode;
  weight: string;
  garmentCount: string;
  garmentCountNote: string;
  dcItems: DcDraftItem[];
}

export function EditLaundryOrderModal({
  order,
  settings,
  onClose,
  onSaved,
}: {
  order: LaundryOrder;
  settings?: LaundrySettings;
  onClose: () => void;
  onSaved: (updated: LaundryOrder) => void;
}) {
  const canEditServices =
    ["REQUESTED", "COLLECTED"].includes(order.lifecycle) && !order.salesOrderId;
  const canEditArrival = order.lifecycle === "REQUESTED";
  const canEditDiscount = !order.salesOrderId;

  const [priority, setPriority] = useState<"NORMAL" | "URGENT">(order.priority);
  const [source, setSource] = useState<"COUNTER" | "PHONE" | "WHATSAPP">(order.source || "COUNTER");
  const [arrivalMethod, setArrivalMethod] = useState<"HOME_PICKUP" | "COUNTER_DROP_OFF">(
    order.arrivalMethod,
  );
  const [returnMethod, setReturnMethod] = useState<"HOME_DELIVERY" | "COUNTER_COLLECTION">(
    order.returnMethod,
  );
  const [pickupAddress, setPickupAddress] = useState(order.pickupAddress || "");
  const [returnAddress, setReturnAddress] = useState(order.returnAddress || "");
  const [promisedReturnAt, setPromisedReturnAt] = useState(() =>
    toDateTimeLocal(order.promisedReturnAt),
  );
  const [notes, setNotes] = useState(order.notes || "");
  const [discount, setDiscount] = useState<BillDiscountInput | null>(() =>
    order.discountType && (order.discountValue ?? 0) > 0
      ? { type: order.discountType, value: order.discountValue ?? 0 }
      : null,
  );
  const [discountReason, setDiscountReason] = useState(order.discountReason || "");

  const [rows, setRows] = useState<EditServiceRow[]>(() =>
    (order.serviceGroups || []).map((g) => ({
      groupId: g.groupId,
      code: g.code,
      weight:
        g.collectedQuantity != null
          ? String(g.collectedQuantity)
          : g.receivedQuantity != null
            ? String(g.receivedQuantity)
            : "",
      garmentCount: g.garmentCount != null ? String(g.garmentCount) : "",
      garmentCountNote: g.garmentCountNote || "",
      dcItems:
        isItemizedOrderGroup(g)
          ? createInitialDcItems(g.dcItems, settings, g.code)
          : [createDefaultDcItem(settings, undefined, g.code)],
    })),
  );

  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const availableCodes = useMemo(() => {
    const active = settings?.serviceMappings?.filter((m) => m.isActive).map((m) => m.code);
    return active?.length ? active : SERVICE_CODES;
  }, [settings]);

  const estimatedBase = useMemo(() => {
    if (!settings) return Number(order.billTotal || 0);
    let total = 0;
    for (const r of rows) {
      if (isItemizedOrderGroup(r)) {
        const rates = r.code === "SI" ? settings.siItemRates : settings.dcItemRates;
        for (const item of r.dcItems) {
          const cfg = rates?.find(
            (d) => (d.itemId || d.productVariantId) === item.dcVariantId,
          );
          if (cfg) {
            const qty =
              (cfg.billingUnit || "PC") === "PC"
                ? Math.max(1, Number(item.dcPieces || 1))
                : Math.max(0, Number(item.dcPieces || 0));
            const hasCustom =
              item.customRate.trim() !== "" &&
              Number.isFinite(Number(item.customRate)) &&
              Number(item.customRate) >= 0;
            const rate = hasCustom ? Number(item.customRate) : cfg.ratePerPiece;
            total += qty * rate;
          }
        }
      } else {
        const cfg = settings.serviceMappings?.find((m) => m.code === r.code);
        const kg = Number(r.weight || 0);
        if (cfg?.ratePerUnit != null && kg > 0) {
          const billKg =
            cfg.minimumBillingWeightKg && kg < cfg.minimumBillingWeightKg
              ? cfg.minimumBillingWeightKg
              : kg;
          total += billKg * cfg.ratePerUnit;
        }
      }
    }
    return total;
  }, [rows, settings, order.billTotal]);

  const saveMutation = useMutation({
    mutationFn: async () => {
      const payload: Record<string, unknown> = {
        commandId: crypto.randomUUID(),
        expectedRevision: order.revision,
        priority,
        source,
        returnMethod,
        pickupAddress: pickupAddress.trim() || null,
        returnAddress: returnAddress.trim() || null,
        promisedReturnAt: promisedReturnAt ? new Date(promisedReturnAt).toISOString() : null,
        notes: notes.trim() || null,
      };
      if (canEditArrival) {
        payload.arrivalMethod = arrivalMethod;
      }
      if (canEditDiscount) {
        payload.discount = discount && discount.value > 0 ? discount : null;
        payload.discountReason = discountReason.trim() || null;
      }
      if (canEditServices) {
        if (rows.length === 0) throw new Error("Add at least one service");
        payload.serviceGroups = rows.map((r) => {
          if (isItemizedService(r.code, settings)) {
            const dcItems = toDcItemPayloads(r.dcItems, settings, { includePriceOverride: true, serviceCode: r.code });
            if (dcItems.length === 0) throw new Error(`Add at least one ${getServiceLabel(r.code, settings)} item`);
            return {
              ...(r.groupId ? { groupId: r.groupId } : {}),
              code: r.code,
              priority,
              dcItems,
            };
          }
          const wt = r.weight.trim() ? Number(r.weight) : null;
          const cnt = r.garmentCount.trim() ? Number(r.garmentCount) : null;
          if (order.lifecycle === "COLLECTED" && (!wt || wt <= 0)) {
            throw new Error(`Enter weight for ${getServiceLabel(r.code, settings)}`);
          }
          return {
            ...(r.groupId ? { groupId: r.groupId } : {}),
            code: r.code,
            priority,
            collectedQuantity: wt,
            garmentCount: cnt,
            garmentCountNote: r.garmentCountNote.trim() || null,
          };
        });
      }
      return updateLaundryDraft(order._id, payload) as Promise<LaundryOrder>;
    },
    onSuccess: (updated) => {
      onSaved(updated);
    },
    onError: (err: any) => {
      setErrorMsg(err?.response?.data?.message || err?.message || "Could not save changes");
    },
  });

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
      <div className="w-full max-w-2xl rounded-2xl border bg-card shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-6 py-4 bg-[#176B4D] text-white shrink-0">
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-emerald-100">
              Edit Order #{order.orderNumber}
            </div>
            <h2 className="text-xl font-bold">{order.customer.displayName}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-2 hover:bg-white/20 transition-colors"
            aria-label="Close edit order"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-6 space-y-5 overflow-y-auto bg-[#F7F8FA] dark:bg-background">
          {errorMsg && (
            <div className="rounded-xl border border-rose-300 bg-rose-50 dark:bg-rose-950/30 px-4 py-3 text-sm text-rose-800 dark:text-rose-200 font-medium">
              {errorMsg}
            </div>
          )}

          {/* Priority & Order Source */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="rounded-xl border bg-card p-3.5 space-y-2">
              <div className="text-xs font-bold text-muted-foreground uppercase">Speed</div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setPriority("NORMAL")}
                  className={`min-h-[40px] rounded-xl border px-3 py-2 text-xs font-semibold transition-all ${
                    priority === "NORMAL"
                      ? "bg-[#176B4D] text-white border-[#176B4D] shadow-sm"
                      : "bg-background hover:bg-muted"
                  }`}
                >
                  Normal
                </button>
                <button
                  type="button"
                  onClick={() => setPriority("URGENT")}
                  className={`min-h-[40px] inline-flex items-center justify-center gap-1 rounded-xl border px-3 py-2 text-xs font-semibold transition-all ${
                    priority === "URGENT"
                      ? "bg-rose-600 text-white border-rose-600 shadow-sm"
                      : "bg-background text-rose-700 border-rose-200 hover:bg-rose-50"
                  }`}
                >
                  <Zap className="h-3.5 w-3.5" /> Urgent
                </button>
              </div>
            </div>

            <div className="rounded-xl border bg-card p-3.5 space-y-2">
              <div className="text-xs font-bold text-muted-foreground uppercase">Order Came From</div>
              <div className="grid grid-cols-3 gap-1.5">
                {[
                  { id: "COUNTER" as const, label: "Walk-in" },
                  { id: "PHONE" as const, label: "Phone" },
                  { id: "WHATSAPP" as const, label: "WhatsApp" },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setSource(opt.id)}
                    className={`min-h-[40px] rounded-xl border px-2 py-2 text-xs font-semibold transition-all ${
                      source === opt.id
                        ? "bg-[#176B4D] text-white border-[#176B4D]"
                        : "bg-background hover:bg-muted"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Ready By */}
          <div className="rounded-xl border bg-card p-4 space-y-2.5">
            <div className="flex items-center gap-2 text-xs font-bold text-muted-foreground uppercase">
              <Calendar className="h-3.5 w-3.5 text-[#176B4D]" />
              Ready By Date &amp; Time
            </div>
            <div className="flex flex-wrap gap-2">
              {[
                { label: "Today Evening", val: presetReadyBy(0, 18) },
                { label: "Tomorrow Evening", val: presetReadyBy(1, 18) },
                { label: "In 2 Days", val: presetReadyBy(2, 18) },
              ].map((p) => (
                <button
                  key={p.label}
                  type="button"
                  onClick={() => setPromisedReturnAt(p.val)}
                  className="min-h-[36px] rounded-lg border bg-[#EDF8F3] dark:bg-muted px-3 py-1.5 text-xs font-semibold text-[#176B4D] dark:text-foreground hover:bg-[#D8F0E5]"
                >
                  {p.label}
                </button>
              ))}
            </div>
            <input
              type="datetime-local"
              value={promisedReturnAt}
              onChange={(e) => setPromisedReturnAt(e.target.value)}
              className="w-full min-h-[42px] rounded-xl border bg-background px-3 py-2 text-sm"
            />
          </div>

          {/* Pickup & Delivery */}
          <div className="rounded-xl border bg-card p-4 space-y-3">
            <div className="flex items-center gap-2 text-xs font-bold text-muted-foreground uppercase">
              <Truck className="h-3.5 w-3.5 text-[#176B4D]" />
              Pickup &amp; Delivery
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              {canEditArrival && (
                <div className="space-y-1.5">
                  <div className="font-semibold text-muted-foreground">How clothes arrive</div>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => setArrivalMethod("COUNTER_DROP_OFF")}
                      className={`min-h-[40px] inline-flex items-center justify-center gap-1 rounded-xl border px-2 py-2 font-semibold ${
                        arrivalMethod === "COUNTER_DROP_OFF"
                          ? "bg-[#176B4D] text-white border-[#176B4D]"
                          : "bg-background hover:bg-muted"
                      }`}
                    >
                      <Store className="h-3.5 w-3.5 shrink-0" /> Brings to shop
                    </button>
                    <button
                      type="button"
                      onClick={() => setArrivalMethod("HOME_PICKUP")}
                      className={`min-h-[40px] inline-flex items-center justify-center gap-1 rounded-xl border px-2 py-2 font-semibold ${
                        arrivalMethod === "HOME_PICKUP"
                          ? "bg-[#176B4D] text-white border-[#176B4D]"
                          : "bg-background hover:bg-muted"
                      }`}
                    >
                      <Truck className="h-3.5 w-3.5 shrink-0" /> We pick up
                    </button>
                  </div>
                </div>
              )}

              <div className="space-y-1.5">
                <div className="font-semibold text-muted-foreground">How clothes return</div>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => setReturnMethod("COUNTER_COLLECTION")}
                    className={`min-h-[40px] inline-flex items-center justify-center gap-1 rounded-xl border px-2 py-2 font-semibold ${
                      returnMethod === "COUNTER_COLLECTION"
                        ? "bg-[#176B4D] text-white border-[#176B4D]"
                        : "bg-background hover:bg-muted"
                    }`}
                  >
                    <Store className="h-3.5 w-3.5 shrink-0" /> Customer collects
                  </button>
                  <button
                    type="button"
                    onClick={() => setReturnMethod("HOME_DELIVERY")}
                    className={`min-h-[40px] inline-flex items-center justify-center gap-1 rounded-xl border px-2 py-2 font-semibold ${
                      returnMethod === "HOME_DELIVERY"
                        ? "bg-[#176B4D] text-white border-[#176B4D]"
                        : "bg-background hover:bg-muted"
                    }`}
                  >
                    <Truck className="h-3.5 w-3.5 shrink-0" /> We deliver
                  </button>
                </div>
              </div>
            </div>

            {arrivalMethod === "HOME_PICKUP" && (
              <label className="block text-xs space-y-1">
                <span className="font-semibold text-muted-foreground inline-flex items-center gap-1">
                  <MapPin className="h-3 w-3" /> Pickup Address
                </span>
                <input
                  value={pickupAddress}
                  onChange={(e) => setPickupAddress(e.target.value)}
                  placeholder="Enter pickup address"
                  className="w-full rounded-xl border bg-background px-3 py-2 text-sm"
                />
              </label>
            )}
            {returnMethod === "HOME_DELIVERY" && (
              <label className="block text-xs space-y-1">
                <span className="font-semibold text-muted-foreground inline-flex items-center gap-1">
                  <MapPin className="h-3 w-3" /> Delivery Address
                </span>
                <input
                  value={returnAddress}
                  onChange={(e) => setReturnAddress(e.target.value)}
                  placeholder="Enter delivery address"
                  className="w-full rounded-xl border bg-background px-3 py-2 text-sm"
                />
              </label>
            )}
          </div>

          {/* Services & Clothes */}
          {canEditServices ? (
            <div className="rounded-xl border bg-card p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-bold text-muted-foreground uppercase">
                  Services, Weight &amp; Clothes
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {availableCodes.map((code) => {
                    const alreadyHas = rows.some((r) => r.code === code);
                    if (alreadyHas) return null;
                    return (
                      <button
                        key={code}
                        type="button"
                        onClick={() =>
                          setRows((prev) => [
                            ...prev,
                            {
                              code,
                              weight: "",
                              garmentCount: "",
                              garmentCountNote: "",
                              dcItems: isItemizedService(code, settings)
                                ? [createDefaultDcItem(settings, undefined, code)]
                                : [],
                            },
                          ])
                        }
                        className="inline-flex items-center gap-1 rounded-lg border bg-[#EDF8F3] dark:bg-muted px-2.5 py-1.5 text-xs font-semibold text-[#176B4D] dark:text-foreground hover:bg-[#D8F0E5]"
                      >
                        <Plus className="h-3 w-3" /> {getServiceLabel(code, settings)}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-3">
                {rows.map((row, idx) => (
                  <div
                    key={`${row.code}-${idx}`}
                    className="rounded-xl border bg-[#F7F8FA] dark:bg-muted/20 p-3.5 space-y-2.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="rounded-md bg-[#EDF8F3] dark:bg-muted border border-[#C4E8DA] dark:border-border px-2.5 py-1 text-xs font-bold text-[#176B4D] dark:text-foreground">
                        {getServiceLabel(row.code, settings)}
                      </span>
                      {rows.length > 1 && (
                        <button
                          type="button"
                          onClick={() => setRows((prev) => prev.filter((_, i) => i !== idx))}
                          className="rounded-lg p-1.5 hover:bg-rose-50 text-rose-700"
                          title="Remove service"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>

                    {isItemizedService(row.code, settings) ? (
                      <DcItemsEditor
                        compact
                        items={row.dcItems}
                        settings={settings}
                        serviceCode={row.code}
                        allowPriceOverride
                        onChange={(nextDc) =>
                          setRows((prev) =>
                            prev.map((r, i) => (i === idx ? { ...r, dcItems: nextDc } : r)),
                          )
                        }
                      />
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                        <label className="space-y-1">
                          <span className="font-semibold">Weight (Kg)</span>
                          <input
                            type="text"
                            inputMode="decimal"
                            value={row.weight}
                            onChange={(e) => {
                              const next = sanitizeOneDecimal(e.target.value);
                              setRows((prev) =>
                                prev.map((r, i) => (i === idx ? { ...r, weight: next } : r)),
                              );
                            }}
                            onBlur={() =>
                              setRows((prev) =>
                                prev.map((r, i) =>
                                  i === idx ? { ...r, weight: trimTrailingDecimal(r.weight) } : r,
                                ),
                              )
                            }
                            placeholder="e.g. 5"
                            className="w-full rounded-lg border bg-white dark:bg-background px-2.5 py-2 text-sm text-foreground"
                          />
                        </label>
                        <label className="space-y-1">
                          <span className="font-semibold">Clothes Count</span>
                          <input
                            type="number"
                            min={0}
                            value={row.garmentCount}
                            onChange={(e) =>
                              setRows((prev) =>
                                prev.map((r, i) =>
                                  i === idx ? { ...r, garmentCount: e.target.value } : r,
                                ),
                              )
                            }
                            placeholder="e.g. 12"
                            className="w-full rounded-lg border bg-white dark:bg-background px-2.5 py-2 text-sm text-foreground"
                          />
                        </label>
                        <label className="space-y-1">
                          <span className="font-semibold">Clothes Note</span>
                          <input
                            value={row.garmentCountNote}
                            onChange={(e) =>
                              setRows((prev) =>
                                prev.map((r, i) =>
                                  i === idx ? { ...r, garmentCountNote: e.target.value } : r,
                                ),
                              )
                            }
                            placeholder="e.g. 4 shirts, 2 pants"
                            className="w-full rounded-lg border bg-white dark:bg-background px-2.5 py-2 text-sm text-foreground"
                          />
                        </label>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="rounded-xl border border-amber-200 bg-amber-50/70 dark:bg-amber-950/30 p-3.5 text-xs text-amber-900 dark:text-amber-200">
              Clothes are already checked in with tags. You can still update speed, ready-by time, delivery address, or notes below — or use <strong>Manage Tags</strong> on the order panel to add/remove clothes tags.
            </div>
          )}

          {/* Discount (when not billed yet) */}
          {canEditDiscount && (
            <BillDiscountControl
              compact
              baseAmount={estimatedBase}
              discount={discount}
              reason={discountReason}
              onChangeDiscount={setDiscount}
              onChangeReason={setDiscountReason}
            />
          )}

          {/* Notes */}
          <label className="block space-y-1.5 text-xs">
            <span className="font-bold text-muted-foreground uppercase inline-flex items-center gap-1.5">
              <FileText className="h-3.5 w-3.5" /> Special Notes
            </span>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Light starch, handle gently, call before delivery"
              className="w-full rounded-xl border bg-background px-3 py-2 text-sm"
            />
          </label>
        </div>

        <div className="flex items-center justify-end gap-2.5 px-6 py-4 border-t bg-card shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[42px] rounded-xl border px-4 py-2 text-sm font-semibold hover:bg-muted"
          >
            Keep Current
          </button>
          <button
            type="button"
            onClick={() => saveMutation.mutate()}
            disabled={saveMutation.isPending}
            className="min-h-[42px] inline-flex items-center gap-2 rounded-xl bg-[#176B4D] hover:bg-[#12563E] px-6 py-2 text-sm font-bold text-white shadow-sm disabled:opacity-50"
          >
            <Check className="h-4 w-4" />
            {saveMutation.isPending ? "Saving..." : "Save Changes"}
          </button>
        </div>
      </div>
    </div>
  );
}
