"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Camera, Calendar, Check, ChevronDown, ChevronUp, FileText, Minus, Plus, Printer, Search, Store, Tag, Trash2, Truck, UserPlus, X, Zap } from "lucide-react";
import {
  createLaundryOrder,
  receiveLaundryOrder,
  type LaundryOrder,
  type LaundryServiceCode,
  type LaundrySettings,
} from "./laundry-api";
import {
  defaultReadyByInput,
  formatHumanDate,
  getAvailableServiceCodes,
  getServiceLabel,
  isItemizedService,
  sanitizeOneDecimal,
  trimTrailingDecimal,
} from "./laundry-labels";
import {
  DcItemsEditor,
  findDcRate,
  getDcItemTagCount,
  getDcUnitLabel,
  toDcItemPayloads,
  type DcDraftItem,
} from "./DcItemsEditor";
import { addPersonAddress } from "../people/people.api";
import { AddCustomerModal } from "../people/AddCustomerModal";
import { uploadMedia } from "../media/media.api";
import { apiClient } from "../../lib/api/api-client";
import { getInvoiceSettings, type BillDiscountInput } from "../../lib/api/sales-api";
import { BillDiscountControl, computeBillDiscountPreview } from "../../components/sales/BillDiscountControl";
import { queryKeys } from "../../lib/api/query-keys";
import type { CrmAddress } from "../../lib/api/api-types";
import { formatCustomerAddress, parseCoordinatesFromInput } from "../../lib/utils/google-maps-link";

const QUICK_WEIGHTS = ["1", "2", "3", "5"];

const QUICK_CLOTHES = ["Shirt", "Pant", "Saree", "Bedsheet", "Jacket"];

const NO_SPINNER_CLASS =
  "[appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none";

function presetReadyByInput(daysAhead: number, hour = 18): string {
  const d = new Date();
  d.setDate(d.getDate() + daysAhead);
  d.setHours(hour, 0, 0, 0);
  if (daysAhead === 0 && d.getTime() < Date.now() + 2 * 3600000) {
    // If 6 PM is already passed or < 2h away, default to 2h from now
    const soon = new Date(Date.now() + 2 * 3600000);
    soon.setMinutes(0, 0, 0);
    d.setTime(soon.getTime());
  }
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:00`;
}

function appendClothToNote(currentNote: string, itemLabel: string): string {
  const parts = currentNote
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  const regex = new RegExp(`^(\\d+)\\s+${itemLabel}s?$`, "i");
  let found = false;
  const next = parts.map((part) => {
    const m = part.match(regex);
    if (m) {
      found = true;
      const count = Number(m[1]) + 1;
      return `${count} ${itemLabel}${count > 1 ? "s" : ""}`;
    }
    if (part.toLowerCase() === itemLabel.toLowerCase()) {
      found = true;
      return `2 ${itemLabel}s`;
    }
    return part;
  });
  if (!found) next.push(`1 ${itemLabel}`);
  return next.join(", ");
}

function getClothNoteCount(existing: string, itemLabel: string): number {
  const esc = itemLabel.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const regex = new RegExp(`^(\\d+)\\s+${esc}s?$`, "i");
  for (const part of existing.split(",").map((s) => s.trim()).filter(Boolean)) {
    const m = part.match(regex);
    if (m) return Number(m[1]);
    if (part.toLowerCase() === itemLabel.toLowerCase()) return 1;
  }
  return 0;
}

interface DraftGroupRow {
  code: LaundryServiceCode;
  weight: string;
  garmentCount: string;
  garmentNote: string;
  dcItems: DcDraftItem[];
  isUrgent: boolean;
  customRate: string;
  overrideReason: string;
}

interface AttachedPhoto {
  id: string;
  name: string;
}

export function CreateLaundryOrderModal({
  workspaceId,
  settings,
  onClose,
  onCreated,
  onPrintInvoice,
}: {
  workspaceId: string | null;
  settings?: LaundrySettings;
  onClose: () => void;
  onCreated: (order: LaundryOrder) => void;
  onPrintInvoice?: (order: LaundryOrder) => void;
}) {
  const queryClient = useQueryClient();
  const [customerType, setCustomerType] = useState<"PERSON" | "COMPANY">("PERSON");
  const [customerSearch, setCustomerSearch] = useState("");
  const [selectedCustomer, setSelectedCustomer] = useState<{
    id: string;
    label: string;
    phone?: string;
    addresses?: CrmAddress[];
  } | null>(null);
  const [showDropdown, setShowDropdown] = useState(false);

  // Add customer modal
  const [showAddCustomer, setShowAddCustomer] = useState(false);
  const [addCustInitName, setAddCustInitName] = useState("");
  const [addCustInitPhone, setAddCustInitPhone] = useState("");

  // Default to Walk-in at Counter (simplest & fastest for counter staff)
  const [source, setSource] = useState<"PHONE" | "WHATSAPP" | "COUNTER">("COUNTER");
  const [arrivalMethod, setArrivalMethod] = useState<"HOME_PICKUP" | "COUNTER_DROP_OFF">("COUNTER_DROP_OFF");
  const [returnMethod, setReturnMethod] = useState<"HOME_DELIVERY" | "COUNTER_COLLECTION">("COUNTER_COLLECTION");
  const [pickupAddress, setPickupAddress] = useState("");
  const [returnAddress, setReturnAddress] = useState("");
  const [sameAsPickup, setSameAsPickup] = useState(true);
  const [orderPriority, setOrderPriority] = useState<"NORMAL" | "URGENT">("NORMAL");

  // Quick add address
  const [showAddAddress, setShowAddAddress] = useState(false);
  const [newAddrLabel, setNewAddrLabel] = useState("Home");
  const [newAddrLine1, setNewAddrLine1] = useState("");
  const [newAddrCity, setNewAddrCity] = useState("");
  const [newAddrPin, setNewAddrPin] = useState("");
  const [newAddrMaps, setNewAddrMaps] = useState("");
  const [newAddrError, setNewAddrError] = useState<string | null>(null);

  const saveNewAddressMut = useMutation({
    mutationFn: async () => {
      if (!selectedCustomer) throw new Error("Select a customer first");
      const coords = parseCoordinatesFromInput(newAddrMaps);
      if (!newAddrLine1.trim() && !coords) {
        throw new Error("Enter street address or a Google Maps URL / coordinates");
      }
      return addPersonAddress(selectedCustomer.id, {
        label: newAddrLabel.trim() || "Home",
        line1: newAddrLine1.trim(),
        city: newAddrCity.trim(),
        postalCode: newAddrPin.trim(),
        country: "IN",
        location: coords
          ? { latitude: coords.latitude, longitude: coords.longitude }
          : null,
        isDefault: (selectedCustomer.addresses?.length ?? 0) === 0,
      });
    },
    onSuccess: (updatedPerson) => {
      const nextAddrs = updatedPerson.addresses ?? [];
      setSelectedCustomer((prev) => (prev ? { ...prev, addresses: nextAddrs } : prev));
      const latest = nextAddrs[nextAddrs.length - 1];
      const text = latest ? formatCustomerAddress(latest) : newAddrLine1.trim();
      if (text) setPickupAddress(text);
      setShowAddAddress(false);
      setNewAddrLine1("");
      setNewAddrCity("");
      setNewAddrPin("");
      setNewAddrMaps("");
      setNewAddrError(null);
    },
    onError: (err: any) => {
      setNewAddrError(err?.response?.data?.message || err?.message || "Failed to save address");
    },
  });

  // Counter single-step receiving (pre-filled Ready By so user doesn't have to fiddle with dates)
  const [receiveImmediately, setReceiveImmediately] = useState(true);
  const [promisedReturnAt, setPromisedReturnAt] = useState(() => presetReadyByInput(1, 18));
  const [readyPreset, setReadyPreset] = useState<"TODAY" | "TOMORROW" | "2DAYS" | "CUSTOM">("TOMORROW");
  const [showCustomDate, setShowCustomDate] = useState(false);
  const [showDiscountBox, setShowDiscountBox] = useState(false);
  const [orderDiscount, setOrderDiscount] = useState<BillDiscountInput | null>(null);
  const [orderDiscountReason, setOrderDiscountReason] = useState("");

  const availableServiceCodes = getAvailableServiceCodes(settings);

  // Service groups
  const [draftGroups, setDraftGroups] = useState<DraftGroupRow[]>(() => [
    {
      code: "WI",
      weight: "",
      garmentCount: "",
      garmentNote: "",
      dcItems: [],
      isUrgent: false,
      customRate: "",
      overrideReason: "",
    },
  ]);

  useEffect(() => {
    if (!settings) return;
    if (availableServiceCodes.length === 0) {
      setDraftGroups((prev) => (prev.length === 0 ? prev : []));
      return;
    }
    setDraftGroups((prev) => {
      if (prev.length === 0) {
        return [
          {
            code: availableServiceCodes[0],
            weight: "",
            garmentCount: "",
            garmentNote: "",
            dcItems: [],
            isUrgent: false,
            customRate: "",
            overrideReason: "",
          },
        ];
      }
      if (
        prev.length === 1 &&
        !availableServiceCodes.includes(prev[0].code) &&
        !prev[0].weight &&
        !prev[0].garmentCount &&
        prev[0].dcItems.length === 0
      ) {
        return [{ ...prev[0], code: availableServiceCodes[0] }];
      }
      return prev;
    });
  }, [settings, availableServiceCodes.join(",")]);

  const [showOptionalExtras, setShowOptionalExtras] = useState(false);
  const [showAdvancedSource, setShowAdvancedSource] = useState(false);
  const [photos, setPhotos] = useState<AttachedPhoto[]>([]);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [notes, setNotes] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [createdOrder, setCreatedOrder] = useState<LaundryOrder | null>(null);

  const { data: customersData = [], isLoading: loadingCustomers } = useQuery({
    queryKey: ["customer-picker", workspaceId, customerType, customerSearch],
    queryFn: async () => {
      const url = customerType === "PERSON" ? "/crm/people" : "/crm/companies";
      const res = await apiClient.get(url, { params: { search: customerSearch, limit: 15 } });
      return res.data?.data?.items || res.data?.data || [];
    },
    enabled: Boolean(workspaceId),
  });

  const defaultCustomerSource =
    source === "WHATSAPP" ? "WhatsApp" : source === "PHONE" ? "Phone" : "Walk-in";

  const handlePhotoSelect = async (file: File | undefined) => {
    if (!file) return;
    setUploadingPhoto(true);
    try {
      const res = await uploadMedia({ file, customName: `laundry-${Date.now()}-${file.name}` });
      if (res?.media?._id) {
        setPhotos((prev) => [...prev, { id: res.media._id, name: file.name }]);
      }
    } catch (err: any) {
      setFormError(err?.message || "Photo upload failed");
    } finally {
      setUploadingPhoto(false);
    }
  };

  const selectOrderMode = (mode: "WALKIN" | "PICKUP") => {
    if (mode === "WALKIN") {
      setArrivalMethod("COUNTER_DROP_OFF");
      setReturnMethod("COUNTER_COLLECTION");
      setSource("COUNTER");
      setReceiveImmediately(true);
    } else {
      setArrivalMethod("HOME_PICKUP");
      setReturnMethod("HOME_DELIVERY");
      setSource("PHONE");
      setReceiveImmediately(false);
    }
  };

  const effectiveReturnAddress =
    arrivalMethod === "HOME_PICKUP" && returnMethod === "HOME_DELIVERY" && sameAsPickup
      ? pickupAddress
      : returnAddress;

  const missingRequirements: string[] = [];
  if (!selectedCustomer) missingRequirements.push("First, pick or add a customer at the top");
  if (settings && availableServiceCodes.length === 0) {
    missingRequirements.push("Turn on at least one service in Laundry Settings");
  }
  if (draftGroups.length === 0 && availableServiceCodes.length > 0) {
    missingRequirements.push("Add at least one service");
  }
  if (arrivalMethod === "HOME_PICKUP" && !pickupAddress.trim()) {
    missingRequirements.push("Enter pickup address");
  }
  if (returnMethod === "HOME_DELIVERY" && !effectiveReturnAddress.trim()) {
    missingRequirements.push("Enter delivery address");
  }
  const { data: invoiceSettings } = useQuery({
    queryKey: queryKeys.invoiceSettings,
    queryFn: getInvoiceSettings,
  });
  const taxRatePercent =
    invoiceSettings?.defaultTax?.enabled && (invoiceSettings.defaultTax.ratePercent ?? 0) > 0
      ? Number(invoiceSettings.defaultTax.ratePercent)
      : 0;

  if (arrivalMethod === "COUNTER_DROP_OFF" && receiveImmediately && !promisedReturnAt) {
    missingRequirements.push("Pick when clothes will be ready");
  }
  if (arrivalMethod === "COUNTER_DROP_OFF" && receiveImmediately) {
    const hasMissingMeasure = draftGroups.some(
      (g) => !isItemizedService(g.code, settings) && (!(Number(g.weight) > 0) || !(Number(g.garmentCount) >= 1))
    );
    if (hasMissingMeasure) {
      missingRequirements.push("Enter weight and number of clothes to print tags now");
    }
    const invalidItemGroup = draftGroups.find(
      (g) =>
        isItemizedService(g.code, settings) &&
        (g.dcItems.length === 0 ||
          g.dcItems.some((item) => {
            if (!item.dcVariantId) return true;
            const rate = findDcRate(settings, item.dcVariantId, g.code);
            const qty = Number(item.dcPieces);
            if (!Number.isFinite(qty) || qty <= 0) return true;
            if ((rate?.billingUnit || "PC") === "PC" && (!Number.isInteger(qty) || qty < 1)) {
              return true;
            }
            return false;
          }))
    );
    if (invalidItemGroup) {
      missingRequirements.push(`Pick at least one ${getServiceLabel(invalidItemGroup.code, settings)} item and piece count`);
    }
  }

  const createMutation = useMutation({
    mutationFn: async () => {
      if (missingRequirements.length > 0) {
        throw new Error(missingRequirements[0]);
      }

      const serviceGroups = draftGroups.map((g) => {
        const row: Record<string, unknown> = {
          code: g.code,
          priority: orderPriority === "URGENT" || g.isUrgent ? "URGENT" : "NORMAL",
        };
        if (isItemizedService(g.code, settings)) {
          row.dcItems = toDcItemPayloads(g.dcItems, settings, { includePriceOverride: true, serviceCode: g.code });
        } else {
          const hasCustomRate = g.customRate.trim() !== "";
          const parsedCustomRate = hasCustomRate ? Number(g.customRate) : null;
          if (hasCustomRate && (!Number.isFinite(parsedCustomRate) || (parsedCustomRate as number) < 0)) {
            throw new Error("Enter a valid non-negative price");
          }
          if (g.weight && Number(g.weight) > 0) {
            row.collectedQuantity = Number(g.weight);
            row.receivedQuantity = Number(g.weight);
          }
          if (g.garmentCount && Number(g.garmentCount) > 0) {
            row.garmentCount = Number(g.garmentCount);
          }
          if (g.garmentNote.trim()) {
            row.garmentCountNote = g.garmentNote.trim();
          }
          if (hasCustomRate) {
            row.agreedRatePerUnit = parsedCustomRate;
            if (g.overrideReason.trim()) {
              row.priceOverrideReason = g.overrideReason.trim();
            }
          }
        }
        return row;
      });

      const created = await createLaundryOrder({
        commandId: crypto.randomUUID(),
        customerType,
        customerId: selectedCustomer!.id,
        source,
        arrivalMethod,
        returnMethod,
        pickupAddress: arrivalMethod === "HOME_PICKUP" ? pickupAddress.trim() : undefined,
        returnAddress: returnMethod === "HOME_DELIVERY" ? effectiveReturnAddress.trim() : undefined,
        promisedReturnAt: promisedReturnAt ? new Date(promisedReturnAt).toISOString() : undefined,
        priority: orderPriority,
        serviceGroups,
        discount: orderDiscount && orderDiscount.value > 0 ? orderDiscount : undefined,
        discountReason: orderDiscountReason.trim() || undefined,
        photoMediaIds: photos.map((p) => p.id),
        notes: notes.trim() || undefined,
      });

      if (arrivalMethod === "COUNTER_DROP_OFF" && receiveImmediately) {
        const recvGroups = created.serviceGroups.map((cg, idx) => {
          const src = draftGroups[idx];
          if (isItemizedService(cg.code, settings)) {
            return {
              groupId: cg.groupId,
              code: cg.code,
              dcItems: cg.dcItems,
            };
          }
          return {
            groupId: cg.groupId,
            code: cg.code,
            receivedQuantity: Number(src!.weight),
            garmentCount: Number(src!.garmentCount),
          };
        });

        const received = await receiveLaundryOrder(created._id, {
          commandId: crypto.randomUUID(),
          expectedRevision: created.revision,
          promisedReturnAt: new Date(promisedReturnAt).toISOString(),
          serviceGroups: recvGroups,
        });
        return received.order as LaundryOrder;
      }

      return created;
    },
    onSuccess: (order) => {
      setFormError(null);
      if (
        onPrintInvoice &&
        ["RECEIVED", "PROCESSING", "READY", "PARTIALLY_HANDED_OVER", "COMPLETED"].includes(order.lifecycle)
      ) {
        setCreatedOrder(order);
        return;
      }
      onCreated(order);
    },
    onError: (err: any) => {
      setFormError(err?.response?.data?.message || err?.message || "Failed to create order");
    },
  });

  const usedCodes = new Set(draftGroups.map((g) => g.code));
  const nextUnusedCode = availableServiceCodes.find((c) => !usedCodes.has(c));

  const priceEstimate = (() => {
    let baseSubtotal = 0;
    let totalUnits = 0;
    const lines: Array<{ label: string; amount: number }> = [];

    for (const g of draftGroups) {
      if (isItemizedService(g.code, settings)) {
        for (const item of g.dcItems) {
          const dcItem = findDcRate(settings, item.dcVariantId, g.code);
          if (dcItem) {
            const unit = dcItem.billingUnit || "PC";
            const qty = unit === "PC" ? Math.max(1, Number(item.dcPieces || 1)) : Math.max(0, Number(item.dcPieces || 0));
            const hasCustom =
              item.customRate.trim() !== "" &&
              Number.isFinite(Number(item.customRate)) &&
              Number(item.customRate) >= 0;
            const rate = hasCustom ? Number(item.customRate) : dcItem.ratePerPiece;
            const amt = qty * rate;
            baseSubtotal += amt;
            totalUnits += getDcItemTagCount(item, dcItem);
            const unitLbl = getDcUnitLabel(unit);
            lines.push({ label: `${dcItem.label} (${qty} ${unitLbl} × ₹${rate})`, amount: amt });
          }
        }
      } else {
        const mapping = settings?.serviceMappings?.find((m) => m.code === g.code);
        const rawWeight = Number(g.weight || 0);
        const minKg = mapping?.minimumBillingWeightKg || 0;
        const hasCustom = g.customRate.trim() !== "" && Number.isFinite(Number(g.customRate)) && Number(g.customRate) >= 0;
        const rate = hasCustom ? Number(g.customRate) : (mapping?.ratePerUnit ?? 0);
        if (rawWeight > 0 && rate >= 0) {
          const billableKg = minKg > 0 ? Math.max(rawWeight, minKg) : rawWeight;
          const amt = billableKg * rate;
          baseSubtotal += amt;
          totalUnits += billableKg;
          const minNote = minKg > 0 && rawWeight < minKg ? ` (min ${minKg} kg)` : "";
          lines.push({
            label: `${getServiceLabel(g.code, settings)} (${billableKg} kg${minNote} × ₹${rate})`,
            amount: amt,
          });
        }
      }
    }

    let urgentSurcharge = 0;
    const hasUrgency = orderPriority === "URGENT" || draftGroups.some((g) => g.isUrgent);
    const policy = settings?.urgentFeePolicy;
    if (hasUrgency && policy && policy.value > 0 && baseSubtotal > 0) {
      if (policy.mode === "FLAT") urgentSurcharge = policy.value;
      else if (policy.mode === "PERCENT") urgentSurcharge = (baseSubtotal * policy.value) / 100;
      else if (policy.mode === "PER_UNIT") urgentSurcharge = totalUnits * policy.value;
    }

    const subtotal = Number((baseSubtotal + urgentSurcharge).toFixed(2));
    const { discountAmount, finalAmount: netSubtotal } = computeBillDiscountPreview(subtotal, orderDiscount);
    const gst = Number(((netSubtotal * taxRatePercent) / 100).toFixed(2));
    const total = Number((netSubtotal + gst).toFixed(2));
    return {
      lines,
      urgentSurcharge: Number(urgentSurcharge.toFixed(2)),
      subtotal,
      discountAmount,
      netSubtotal,
      gst,
      total,
    };
  })();

  const isWalkIn = arrivalMethod === "COUNTER_DROP_OFF" && returnMethod === "COUNTER_COLLECTION";
  const step1Done = Boolean(selectedCustomer);
  const step2Done = Boolean(promisedReturnAt) && (isWalkIn || Boolean(pickupAddress.trim()));
  const step3Done =
    draftGroups.length > 0 &&
    draftGroups.every((g) =>
      isItemizedService(g.code, settings)
        ? g.dcItems.some((it) => it.dcVariantId && Number(it.dcPieces) > 0)
        : Number(g.weight) > 0 && Number(g.garmentCount) > 0
    );

  if (createdOrder) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-sm p-3 sm:p-6 dark:bg-black/80">
        <div className="w-full max-w-md rounded-2xl bg-card border shadow-xl overflow-hidden">
          <div className="flex items-center justify-between px-6 py-4 border-b">
            <h2 className="text-lg font-bold tracking-tight">Order Created</h2>
            <button
              type="button"
              onClick={() => onCreated(createdOrder)}
              aria-label="Close"
              className="rounded-xl p-2 hover:bg-muted text-muted-foreground"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
          <div className="p-6 space-y-4">
            <div className="flex items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50/70 p-4">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-white">
                <Check className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <div className="font-bold text-foreground">#{createdOrder.orderNumber}</div>
                <div className="text-sm text-muted-foreground truncate">
                  {createdOrder.customer?.displayName}
                  {createdOrder.promisedReturnAt
                    ? ` · Ready ${formatHumanDate(createdOrder.promisedReturnAt)}`
                    : ""}
                </div>
              </div>
            </div>
            <p className="text-sm text-muted-foreground">
              Want to print an invoice for this order now?
            </p>
          </div>
          <div className="flex items-center justify-end gap-2.5 px-6 py-4 border-t bg-card">
            <button
              type="button"
              onClick={() => onCreated(createdOrder)}
              className="rounded-lg border px-4 py-2.5 text-sm font-medium hover:bg-muted/50"
            >
              Done
            </button>
            <button
              type="button"
              onClick={() => onPrintInvoice?.(createdOrder)}
              className="inline-flex items-center gap-2 rounded-lg bg-[#006948] hover:bg-[#00855d] px-5 py-2.5 text-sm font-semibold text-white"
            >
              <Printer className="h-4 w-4" />
              Print Invoice
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-sm p-2 sm:p-4 dark:bg-black/80">
      <div className="w-[96vw] sm:w-[90vw] max-w-[1680px] h-[94dvh] sm:h-[90dvh] flex flex-col rounded-2xl bg-card border border-border/80 shadow-modal ring-1 ring-black/10 dark:ring-white/10 overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 sm:px-8 sm:py-5 border-b shrink-0 bg-card">
          <div>
            <h2 className="text-xl font-bold tracking-tight">New Laundry Order</h2>
            <p className="text-xs text-muted-foreground mt-0.5">Tap each step below, then tap Save Order.</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="rounded-xl p-2 hover:bg-muted text-muted-foreground"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto niwa-scrollbar p-5 sm:p-7 space-y-6">
          {formError && (
            <div className="rounded-xl bg-rose-50 border border-rose-200 p-3.5 text-sm font-medium text-rose-700">
              {formError}
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 text-sm items-start">
            <div className="lg:col-span-5 space-y-5">
          {/* STEP 1: Customer */}
          <div className="rounded-2xl border bg-muted/20 p-4 sm:p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span
                  className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold transition-colors ${
                    step1Done
                      ? "bg-emerald-600 text-white"
                      : "bg-primary text-primary-foreground ring-4 ring-primary/15"
                  }`}
                >
                  {step1Done ? <Check className="h-3.5 w-3.5" /> : "1"}
                </span>
                <span className="text-xs font-bold uppercase tracking-wider text-foreground whitespace-nowrap">
                  Customer
                </span>
                {step1Done && (
                  <span className="rounded-full bg-emerald-100 text-emerald-800 px-2 py-0.5 text-[10px] font-bold dark:bg-emerald-950/60 dark:text-emerald-200">
                    Done
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2">
                <div className="inline-flex rounded-lg border bg-background p-0.5 text-xs">
                  {(["PERSON", "COMPANY"] as const).map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => {
                        setCustomerType(t);
                        setSelectedCustomer(null);
                        setCustomerSearch("");
                        setShowAddCustomer(false);
                      }}
                      className={`rounded-md px-2.5 py-1 font-semibold whitespace-nowrap transition-colors ${
                        customerType === t
                          ? "bg-primary text-primary-foreground shadow-sm"
                          : "text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      {t === "PERSON" ? "Person" : "Business"}
                    </button>
                  ))}
                </div>
                {customerType === "PERSON" && (
                  <button
                    type="button"
                    onClick={() => {
                      setAddCustInitName("");
                      setAddCustInitPhone("");
                      setShowAddCustomer(true);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-primary/40 px-2.5 py-1.5 text-xs font-medium text-primary whitespace-nowrap transition-colors hover:bg-primary/5"
                  >
                    <UserPlus className="h-3.5 w-3.5" />
                    New
                  </button>
                )}
              </div>
            </div>

            {selectedCustomer ? (
              <div className="flex items-center justify-between gap-3 rounded-2xl border-2 border-emerald-500/40 bg-emerald-50/60 px-4 py-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-white">
                    <Check className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <div className="font-semibold text-base text-foreground truncate">
                      {selectedCustomer.label}
                    </div>
                    {selectedCustomer.phone && (
                      <div className="text-xs text-muted-foreground">{selectedCustomer.phone}</div>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedCustomer(null);
                    setCustomerSearch("");
                    setShowDropdown(true);
                  }}
                  className="shrink-0 rounded-xl border bg-background px-3 py-2 text-xs font-semibold hover:bg-muted"
                >
                  Change
                </button>
              </div>
            ) : (
              <div className="relative">
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <input
                    value={customerSearch}
                    onFocus={() => setShowDropdown(true)}
                    onChange={(e) => {
                      setCustomerSearch(e.target.value);
                      setSelectedCustomer(null);
                      setShowDropdown(true);
                    }}
                    placeholder="Search name or phone number..."
                    className="w-full rounded-xl border pl-10 pr-4 py-3 text-sm bg-background"
                  />
                </div>
                {showDropdown && (
                  <div className="mt-2 max-h-60 overflow-y-auto rounded-2xl border bg-card shadow-md divide-y">
                    {loadingCustomers ? (
                      <div className="p-3.5 text-sm text-muted-foreground">Searching...</div>
                    ) : customersData.length === 0 ? (
                      <div className="p-3.5 text-sm text-muted-foreground flex items-center justify-between gap-2">
                        <span>No customer found.</span>
                        {customerType === "PERSON" && (
                          <button
                            type="button"
                            onClick={() => {
                              const digits = customerSearch.replace(/\D/g, "");
                              setAddCustInitName(digits.length >= 6 ? "" : customerSearch.trim());
                              setAddCustInitPhone(digits.length >= 6 ? customerSearch.trim() : "");
                              setShowAddCustomer(true);
                            }}
                            className="rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground"
                          >
                            + Add "{customerSearch.trim() || "New"}"
                          </button>
                        )}
                      </div>
                    ) : (
                      customersData.map((c: any) => {
                        const label = c.displayName || c.name || `${c.firstName || ""} ${c.lastName || ""}`.trim();
                        const phone = c.phones?.[0]?.phone || c.phone || "";
                        return (
                          <button
                            key={c._id}
                            type="button"
                            onClick={() => {
                              const savedAddresses: CrmAddress[] = Array.isArray(c.addresses) ? c.addresses : [];
                              const defaultAddr =
                                savedAddresses.find((a) => a.isDefault) || savedAddresses[0];
                              const defaultText = defaultAddr ? formatCustomerAddress(defaultAddr) : "";
                              setSelectedCustomer({ id: c._id, label, phone, addresses: savedAddresses });
                              setCustomerSearch(phone ? `${label} (${phone})` : label);
                              setShowDropdown(false);
                              if (!pickupAddress && (defaultText || c.address)) {
                                setPickupAddress(defaultText || c.address);
                              }
                            }}
                            className="w-full text-left px-4 py-3 hover:bg-muted flex items-center justify-between gap-2"
                          >
                            <span className="font-semibold text-sm">{label}</span>
                            <span className="text-xs text-muted-foreground">{phone}</span>
                          </button>
                        );
                      })
                    )}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* STEP 2: At Shop or Home Pickup */}
          <div className="rounded-2xl border bg-muted/20 p-4 sm:p-5 space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span
                  className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold transition-colors ${
                    step2Done
                      ? "bg-emerald-600 text-white"
                      : step1Done
                      ? "bg-primary text-primary-foreground ring-4 ring-primary/15"
                      : "bg-muted text-muted-foreground"
                  }`}
                >
                  {step2Done ? <Check className="h-3.5 w-3.5" /> : "2"}
                </span>
                <span className="text-xs font-bold uppercase tracking-wider text-foreground whitespace-nowrap">
                  Shop or Pickup
                </span>
              </div>
              <button
                type="button"
                onClick={() => setOrderPriority((p) => (p === "URGENT" ? "NORMAL" : "URGENT"))}
                className={`inline-flex items-center gap-1.5 rounded-lg border-2 px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition-all ${
                  orderPriority === "URGENT"
                    ? "bg-amber-100 border-amber-500 text-amber-900 shadow-sm dark:bg-amber-950/50 dark:text-amber-200"
                    : "border-border bg-background text-muted-foreground hover:text-foreground hover:border-amber-300"
                }`}
              >
                <Zap className={`h-3.5 w-3.5 ${orderPriority === "URGENT" ? "fill-amber-500 text-amber-600" : ""}`} />
                {orderPriority === "URGENT" ? "Urgent On" : "Urgent"}
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => selectOrderMode("WALKIN")}
                className={`rounded-xl border-2 p-3.5 text-left transition-all ${
                  isWalkIn
                    ? "border-emerald-600 bg-emerald-50 text-emerald-950 shadow-sm dark:bg-emerald-950/40 dark:text-emerald-100"
                    : "border-border bg-background hover:border-slate-300"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 font-semibold text-sm">
                    <span
                      className={`flex h-7 w-7 items-center justify-center rounded-lg ${
                        isWalkIn ? "bg-emerald-600 text-white" : "bg-muted text-muted-foreground"
                      }`}
                    >
                      <Store className="h-4 w-4" />
                    </span>
                    At Shop
                  </div>
                  {isWalkIn && (
                    <span className="flex h-5 w-5 items-center justify-center rounded-full bg-emerald-600 text-white">
                      <Check className="h-3 w-3" />
                    </span>
                  )}
                </div>
                <div className={`text-xs mt-1.5 ${isWalkIn ? "text-emerald-800/80 dark:text-emerald-200/80" : "text-muted-foreground"}`}>
                  Customer dropped off
                </div>
              </button>
              <button
                type="button"
                onClick={() => selectOrderMode("PICKUP")}
                className={`rounded-xl border-2 p-3.5 text-left transition-all ${
                  !isWalkIn
                    ? "border-sky-600 bg-sky-50 text-sky-950 shadow-sm dark:bg-sky-950/40 dark:text-sky-100"
                    : "border-border bg-background hover:border-slate-300"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 font-semibold text-sm">
                    <span
                      className={`flex h-7 w-7 items-center justify-center rounded-lg ${
                        !isWalkIn ? "bg-sky-600 text-white" : "bg-muted text-muted-foreground"
                      }`}
                    >
                      <Truck className="h-4 w-4" />
                    </span>
                    Home Pickup
                  </div>
                  {!isWalkIn && (
                    <span className="flex h-5 w-5 items-center justify-center rounded-full bg-sky-600 text-white">
                      <Check className="h-3 w-3" />
                    </span>
                  )}
                </div>
                <div className={`text-xs mt-1.5 ${!isWalkIn ? "text-sky-800/80 dark:text-sky-200/80" : "text-muted-foreground"}`}>
                  Rider picks up
                </div>
              </button>
            </div>

            {!isWalkIn && (
              <div className="space-y-2 pt-1">
                {selectedCustomer && customerType === "PERSON" && (
                  <div className="space-y-1.5 rounded-lg border bg-muted/20 p-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-medium text-muted-foreground">
                        Customer Addresses ({selectedCustomer.addresses?.length ?? 0})
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setNewAddrError(null);
                          setShowAddAddress((v) => !v);
                        }}
                        className="text-[11px] font-medium text-primary hover:underline"
                      >
                        {showAddAddress ? "Cancel" : "+ Add & Save Address"}
                      </button>
                    </div>

                    {selectedCustomer.addresses && selectedCustomer.addresses.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1.5">
                        {selectedCustomer.addresses.map((addr, idx) => {
                          const text = formatCustomerAddress(addr);
                          if (!text) return null;
                          return (
                            <button
                              key={addr._id || idx}
                              type="button"
                              onClick={() => setPickupAddress(text)}
                              className={`rounded-full border px-2.5 py-0.5 text-[11px] transition-colors ${
                                pickupAddress === text
                                  ? "border-primary bg-primary/10 text-primary font-medium"
                                  : "border-border bg-background text-muted-foreground hover:text-foreground"
                              }`}
                            >
                              {addr.label || "Address"}
                              {addr.isDefault ? " (Default)" : ""}
                            </button>
                          );
                        })}
                      </div>
                    )}

                    {showAddAddress && (
                      <div className="space-y-1.5 pt-1 border-t">
                        <div className="grid grid-cols-3 gap-1.5">
                          <input
                            value={newAddrLabel}
                            onChange={(e) => setNewAddrLabel(e.target.value)}
                            placeholder="Label (Home)"
                            className="rounded border px-2 py-1 text-xs bg-background"
                          />
                          <input
                            value={newAddrCity}
                            onChange={(e) => setNewAddrCity(e.target.value)}
                            placeholder="City"
                            className="rounded border px-2 py-1 text-xs bg-background"
                          />
                          <input
                            value={newAddrPin}
                            onChange={(e) => setNewAddrPin(e.target.value)}
                            placeholder="PIN"
                            className="rounded border px-2 py-1 text-xs bg-background"
                          />
                        </div>
                        <input
                          value={newAddrLine1}
                          onChange={(e) => setNewAddrLine1(e.target.value)}
                          placeholder="Street / House / Flat *"
                          className="w-full rounded border px-2 py-1 text-xs bg-background"
                        />
                        <input
                          value={newAddrMaps}
                          onChange={(e) => setNewAddrMaps(e.target.value)}
                          placeholder="Optional Google Maps URL or 'lat, lng'"
                          className="w-full rounded border px-2 py-1 text-xs bg-background"
                        />
                        {newAddrError && (
                          <p className="text-[11px] text-destructive">{newAddrError}</p>
                        )}
                        <div className="flex justify-end">
                          <button
                            type="button"
                            disabled={saveNewAddressMut.isPending}
                            onClick={() => saveNewAddressMut.mutate()}
                            className="rounded bg-primary px-2.5 py-1 text-xs font-medium text-primary-foreground hover:opacity-90"
                          >
                            {saveNewAddressMut.isPending ? "Saving..." : "Save & Use Address"}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}
                {arrivalMethod === "HOME_PICKUP" && (
                  <input
                    value={pickupAddress}
                    onChange={(e) => setPickupAddress(e.target.value)}
                    placeholder="Pickup address *"
                    className="w-full rounded-lg border px-3 py-2 text-sm bg-background"
                  />
                )}
                {returnMethod === "HOME_DELIVERY" && (
                  <div className="space-y-1.5">
                    {arrivalMethod === "HOME_PICKUP" && (
                      <label className="inline-flex items-center gap-2 text-xs text-muted-foreground">
                        <input
                          type="checkbox"
                          checked={sameAsPickup}
                          onChange={(e) => setSameAsPickup(e.target.checked)}
                        />
                        Deliver back to the same address
                      </label>
                    )}
                    {(!sameAsPickup || arrivalMethod !== "HOME_PICKUP") && (
                      <input
                        value={returnAddress}
                        onChange={(e) => setReturnAddress(e.target.value)}
                        placeholder="Delivery address *"
                        className="w-full rounded-lg border px-3 py-2 text-sm bg-background"
                      />
                    )}
                  </div>
                )}
              </div>
            )}

            <div className="space-y-2.5 pt-1">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-muted-foreground">
                  When will clothes be ready?
                </span>
                <span className="rounded-full bg-emerald-100 text-emerald-800 px-2.5 py-0.5 text-xs font-semibold dark:bg-emerald-950/60 dark:text-emerald-200">
                  {promisedReturnAt ? formatHumanDate(new Date(promisedReturnAt).toISOString()) : "Not set"}
                </span>
              </div>
              <div className="grid grid-cols-4 gap-1.5">
                {(
                  [
                    { key: "TODAY", label: "Today", days: 0 },
                    { key: "TOMORROW", label: "Tomorrow", days: 1 },
                    { key: "2DAYS", label: "2 Days", days: 2 },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => {
                      setReadyPreset(opt.key);
                      setPromisedReturnAt(presetReadyByInput(opt.days, 18));
                      setShowCustomDate(false);
                    }}
                    className={`rounded-xl border-2 px-2 py-2.5 text-xs font-semibold whitespace-nowrap transition-all ${
                      readyPreset === opt.key
                        ? "border-primary bg-primary text-primary-foreground shadow-sm"
                        : "border-border bg-background hover:border-primary/40"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => {
                    setReadyPreset("CUSTOM");
                    setShowCustomDate((v) => !v);
                  }}
                  className={`inline-flex items-center justify-center gap-1 rounded-xl border-2 px-2 py-2.5 text-xs font-semibold whitespace-nowrap transition-all ${
                    readyPreset === "CUSTOM"
                      ? "border-primary bg-primary text-primary-foreground shadow-sm"
                      : "border-border bg-background hover:border-primary/40"
                  }`}
                >
                  <Calendar className="h-3.5 w-3.5" /> Date
                </button>
              </div>
              {showCustomDate && (
                <input
                  type="datetime-local"
                  value={promisedReturnAt}
                  onChange={(e) => {
                    setReadyPreset("CUSTOM");
                    setPromisedReturnAt(e.target.value);
                  }}
                  className="w-full rounded-xl border px-3 py-2.5 text-sm text-foreground bg-background"
                />
              )}
              {arrivalMethod === "COUNTER_DROP_OFF" && (
                <label
                  className={`flex items-center gap-2.5 rounded-xl border-2 px-3 py-2.5 text-xs cursor-pointer transition-all ${
                    receiveImmediately
                      ? "border-emerald-500/60 bg-emerald-50/80 text-emerald-900 font-semibold dark:bg-emerald-950/40 dark:text-emerald-100"
                      : "border-border bg-background text-muted-foreground"
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={receiveImmediately}
                    onChange={(e) => setReceiveImmediately(e.target.checked)}
                    className="h-4 w-4 rounded accent-emerald-600"
                  />
                  <Tag className="h-3.5 w-3.5" />
                  <span>Print cloth tags right now</span>
                </label>
              )}
            </div>
          </div>

          {/* STEP 3: What Clothes? */}
            </div>
            <div className="lg:col-span-7 space-y-5">
          <div className="space-y-3 border-t pt-5 lg:border-t-0 lg:pt-0">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span
                  className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold transition-colors ${
                    step3Done
                      ? "bg-emerald-600 text-white"
                      : step1Done
                      ? "bg-primary text-primary-foreground ring-4 ring-primary/15"
                      : "bg-muted text-muted-foreground"
                  }`}
                >
                  {step3Done ? <Check className="h-3.5 w-3.5" /> : "3"}
                </span>
                <span className="text-xs font-bold uppercase tracking-wider text-foreground whitespace-nowrap">
                  Clothes &amp; Service
                </span>
                {step3Done && (
                  <span className="rounded-full bg-emerald-100 text-emerald-800 px-2 py-0.5 text-[10px] font-bold dark:bg-emerald-950/60 dark:text-emerald-200">
                    Done
                  </span>
                )}
              </div>
              <button
                type="button"
                disabled={!nextUnusedCode}
                onClick={() =>
                  nextUnusedCode &&
                  setDraftGroups((prev) => [
                    ...prev,
                    {
                      code: nextUnusedCode,
                      weight: "",
                      garmentCount: "",
                      garmentNote: "",
                      dcItems: [],
                      isUrgent: false,
                      customRate: "",
                      overrideReason: "",
                    },
                  ])
                }
                className="inline-flex items-center gap-1 rounded-xl border-2 border-primary/30 bg-primary-soft px-3 py-1.5 text-xs font-semibold text-primary whitespace-nowrap hover:border-primary disabled:opacity-50"
              >
                <Plus className="h-3.5 w-3.5" /> Add Service
              </button>
            </div>

            {settings && availableServiceCodes.length === 0 && (
              <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4 text-sm text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">
                No services are turned on for this shop yet.{" "}
                <Link href="/laundry/settings" className="font-semibold underline">
                  Open Laundry Settings
                </Link>{" "}
                to turn on the services you offer.
              </div>
            )}

            {draftGroups.map((g, idx) => {
              const weightNum = Number(g.weight || 0);
              const clothCountNum = Number(g.garmentCount || 0);

              return (
                <div key={idx} className="rounded-2xl border bg-muted/20 p-4 sm:p-5 space-y-4">
                  {/* Service Picker */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 flex-1">
                      {availableServiceCodes.map((code) => {
                        const m = settings?.serviceMappings.find((x) => x.code === code);
                        const isItemized = isItemizedService(code, settings);
                        const priceHint = isItemized
                          ? "By piece"
                          : m?.ratePerUnit != null
                          ? `₹${m.ratePerUnit}/kg`
                          : "By kg";
                        const selected = g.code === code;
                        const usedElsewhere = usedCodes.has(code) && !selected;
                        const isDc = isItemized;
                        return (
                          <button
                            key={code}
                            type="button"
                            disabled={usedElsewhere}
                            onClick={() =>
                              setDraftGroups((prev) =>
                                prev.map((row, i) =>
                                  i === idx
                                    ? {
                                        ...row,
                                        code,
                                        dcItems: row.code === code ? row.dcItems : [],
                                        customRate: "",
                                        overrideReason: "",
                                      }
                                    : row
                                )
                              )
                            }
                            className={`relative rounded-xl border-2 px-3 py-2.5 text-left transition-all ${
                              selected
                                ? isDc
                                  ? "border-violet-600 bg-violet-50 text-violet-950 shadow-sm ring-2 ring-violet-500/15 dark:bg-violet-950/40 dark:text-violet-100"
                                  : "border-primary bg-primary-soft text-foreground shadow-sm ring-2 ring-primary/15"
                                : usedElsewhere
                                ? "border-border bg-muted/30 opacity-45 cursor-not-allowed"
                                : "border-border bg-background hover:border-primary/40"
                            }`}
                          >
                            <div className="flex items-center justify-between gap-1.5">
                              <span className="text-xs font-bold leading-tight">
                                {getServiceLabel(code, settings)}
                              </span>
                              {selected && (
                                <span
                                  className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-white ${
                                    isDc ? "bg-violet-600" : "bg-primary"
                                  }`}
                                >
                                  <Check className="h-2.5 w-2.5" />
                                </span>
                              )}
                            </div>
                            <div
                              className={`text-[11px] mt-0.5 font-medium ${
                                selected
                                  ? isDc
                                    ? "text-violet-700 dark:text-violet-300"
                                    : "text-primary"
                                  : "text-muted-foreground"
                              }`}
                            >
                              {priceHint}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                    {settings?.urgentFeePolicy?.allowPartialUrgency !== false && orderPriority !== "URGENT" && (
                      <button
                        type="button"
                        onClick={() =>
                          setDraftGroups((prev) =>
                            prev.map((row, i) => (i === idx ? { ...row, isUrgent: !row.isUrgent } : row))
                          )
                        }
                        className={`inline-flex items-center gap-1 rounded-xl border-2 px-2.5 py-2 text-xs font-semibold shrink-0 transition-all ${
                          g.isUrgent
                            ? "border-amber-500 bg-amber-100 text-amber-900 shadow-sm dark:bg-amber-950/50 dark:text-amber-200"
                            : "border-border bg-background text-muted-foreground hover:border-amber-300"
                        }`}
                      >
                        <Zap className={`h-3.5 w-3.5 ${g.isUrgent ? "fill-amber-500 text-amber-600" : ""}`} />
                        Urgent
                      </button>
                    )}
                    {draftGroups.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setDraftGroups((prev) => prev.filter((_, i) => i !== idx))}
                        aria-label="Remove service"
                        className="text-rose-600 p-2 hover:bg-rose-50 rounded-xl shrink-0"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>

                  {isItemizedService(g.code, settings) ? (
                    <DcItemsEditor
                      items={g.dcItems}
                      settings={settings}
                      serviceCode={g.code}
                      allowPriceOverride
                      onChange={(nextDcItems) =>
                        setDraftGroups((prev) =>
                          prev.map((row, i) => (i === idx ? { ...row, dcItems: nextDcItems } : row))
                        )
                      }
                    />
                  ) : (
                    <div className="space-y-3.5">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
                        {/* Weight quick chips + stepper */}
                        <div className="space-y-1.5">
                          <span className="text-xs font-semibold text-foreground">Weight (Kg)</span>
                          <div className="flex flex-wrap items-center gap-1.5">
                            {QUICK_WEIGHTS.map((w) => (
                              <button
                                key={w}
                                type="button"
                                onClick={() =>
                                  setDraftGroups((prev) =>
                                    prev.map((row, i) => (i === idx ? { ...row, weight: w } : row))
                                  )
                                }
                                className={`rounded-xl border-2 px-3 py-2 text-xs font-bold transition-all ${
                                  g.weight === w
                                    ? "border-primary bg-primary text-primary-foreground shadow-sm"
                                    : "border-border bg-background hover:border-primary/40"
                                }`}
                              >
                                {w} kg
                              </button>
                            ))}
                            <div
                              className={`flex items-center gap-1 ml-auto rounded-xl border-2 p-1 transition-colors ${
                                weightNum > 0
                                  ? "border-emerald-500/60 bg-emerald-50/40 dark:bg-emerald-950/20"
                                  : "border-border bg-background"
                              }`}
                            >
                              <button
                                type="button"
                                onClick={() =>
                                  setDraftGroups((prev) =>
                                    prev.map((row, i) =>
                                      i === idx
                                        ? { ...row, weight: String(Math.max(0, Number((weightNum - 1).toFixed(1)))) }
                                        : row
                                    )
                                  )
                                }
                                className="flex h-8 w-8 items-center justify-center rounded-lg border border-rose-200 bg-rose-50 text-rose-600 hover:bg-rose-100 hover:border-rose-300 dark:border-rose-800/60 dark:bg-rose-950/50 dark:text-rose-300 transition-colors"
                              >
                                <Minus className="h-3.5 w-3.5" />
                              </button>
                              <input
                                type="text"
                                inputMode="decimal"
                                value={g.weight}
                                onChange={(e) => {
                                  const next = sanitizeOneDecimal(e.target.value);
                                  setDraftGroups((prev) =>
                                    prev.map((row, i) => (i === idx ? { ...row, weight: next } : row))
                                  );
                                }}
                                onBlur={() =>
                                  setDraftGroups((prev) =>
                                    prev.map((row, i) =>
                                      i === idx ? { ...row, weight: trimTrailingDecimal(row.weight) } : row
                                    )
                                  )
                                }
                                placeholder="0"
                                className={`w-14 text-center text-sm font-bold bg-transparent focus:outline-none ${NO_SPINNER_CLASS}`}
                              />
                              <button
                                type="button"
                                onClick={() =>
                                  setDraftGroups((prev) =>
                                    prev.map((row, i) =>
                                      i === idx
                                        ? { ...row, weight: String(Number((weightNum + 1).toFixed(1))) }
                                        : row
                                    )
                                  )
                                }
                                className="flex h-8 w-8 items-center justify-center rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 hover:border-emerald-300 dark:border-emerald-800/60 dark:bg-emerald-950/50 dark:text-emerald-300 transition-colors"
                              >
                                <Plus className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>
                        </div>

                        {/* Number of clothes stepper */}
                        <div className="space-y-1.5">
                          <span className="text-xs font-semibold text-foreground">How many clothes?</span>
                          <div
                            className={`flex items-center justify-between rounded-xl border-2 px-3 py-1.5 transition-colors ${
                              clothCountNum > 0
                                ? "border-emerald-500/60 bg-emerald-50/40 dark:bg-emerald-950/20"
                                : "border-border bg-background"
                            }`}
                          >
                            <span className="text-xs font-medium text-muted-foreground">Count</span>
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() =>
                                  setDraftGroups((prev) =>
                                    prev.map((row, i) =>
                                      i === idx
                                        ? { ...row, garmentCount: clothCountNum > 1 ? String(clothCountNum - 1) : "" }
                                        : row
                                    )
                                  )
                                }
                                className="flex h-8 w-8 items-center justify-center rounded-lg border border-rose-200 bg-rose-50 text-rose-600 hover:bg-rose-100 hover:border-rose-300 dark:border-rose-800/60 dark:bg-rose-950/50 dark:text-rose-300 transition-colors"
                              >
                                <Minus className="h-3.5 w-3.5" />
                              </button>
                              <input
                                type="number"
                                min={0}
                                value={g.garmentCount}
                                onChange={(e) =>
                                  setDraftGroups((prev) =>
                                    prev.map((row, i) => (i === idx ? { ...row, garmentCount: e.target.value } : row))
                                  )
                                }
                                placeholder="0"
                                className={`w-11 text-center text-sm font-bold bg-transparent focus:outline-none ${NO_SPINNER_CLASS}`}
                              />
                              <button
                                type="button"
                                onClick={() =>
                                  setDraftGroups((prev) =>
                                    prev.map((row, i) =>
                                      i === idx ? { ...row, garmentCount: String(clothCountNum + 1) } : row
                                    )
                                  )
                                }
                                className="flex h-8 w-8 items-center justify-center rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 hover:border-emerald-300 dark:border-emerald-800/60 dark:bg-emerald-950/50 dark:text-emerald-300 transition-colors"
                              >
                                <Plus className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Quick-add clothes */}
                      <div className="space-y-1.5">
                        <span className="text-xs font-medium text-muted-foreground">
                          Quick add clothes (optional)
                        </span>
                        <div className="flex flex-wrap gap-1.5">
                          {QUICK_CLOTHES.map((label) => {
                            const clothCount = getClothNoteCount(g.garmentNote, label);
                            return (
                              <button
                                key={label}
                                type="button"
                                onClick={() =>
                                  setDraftGroups((prev) =>
                                    prev.map((row, i) =>
                                      i === idx
                                        ? {
                                            ...row,
                                            garmentNote: appendClothToNote(row.garmentNote, label),
                                            garmentCount: String(Number(row.garmentCount || 0) + 1),
                                          }
                                        : row
                                    )
                                  )
                                }
                                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs transition-all ${
                                  clothCount > 0
                                    ? "border-sky-500 bg-sky-50 text-sky-900 font-semibold shadow-sm dark:bg-sky-950/40 dark:text-sky-100"
                                    : "border-border bg-background font-medium hover:border-sky-300 hover:bg-sky-50/40"
                                }`}
                              >
                                <span>+ {label}</span>
                                {clothCount > 0 && (
                                  <span className="rounded-full bg-sky-600 text-white px-1.5 py-0.2 text-[10px] font-bold">
                                    {clothCount}
                                  </span>
                                )}
                              </button>
                            );
                          })}
                        </div>
                        {g.garmentNote && (
                          <div className="flex items-center gap-2">
                            <input
                              value={g.garmentNote}
                              onChange={(e) =>
                                setDraftGroups((prev) =>
                                  prev.map((row, i) => (i === idx ? { ...row, garmentNote: e.target.value } : row))
                                )
                              }
                              placeholder="Clothes list"
                              className="flex-1 rounded-xl border px-3 py-2 text-xs bg-background"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                setDraftGroups((prev) =>
                                  prev.map((row, i) => (i === idx ? { ...row, garmentNote: "" } : row))
                                )
                              }
                              className="text-xs text-muted-foreground hover:text-foreground px-2"
                            >
                              Clear
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Per-order price override (KG services; itemized services use per-item pricing above) */}
                  {!isItemizedService(g.code, settings) && (() => {
                    const defaultRate =
                      settings?.serviceMappings?.find((m) => m.code === g.code)?.ratePerUnit ?? null;
                    const unitLabel = "kg";
                    const isModified =
                      g.customRate.trim() !== "" &&
                      defaultRate !== null &&
                      Number(g.customRate) !== defaultRate;

                    return (
                      <div
                        className={`rounded-xl border-2 px-3 py-2 space-y-2 transition-colors ${
                          isModified
                            ? "border-amber-400 bg-amber-50/60 dark:bg-amber-950/30"
                            : "border-border bg-background"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-semibold text-muted-foreground">
                              Price per {unitLabel} (₹)
                            </span>
                            {isModified && (
                              <span className="rounded-full bg-amber-200/80 text-amber-900 px-2 py-0.5 text-[10px] font-bold">
                                Custom Price
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-2">
                            {isModified && defaultRate !== null && (
                              <button
                                type="button"
                                onClick={() =>
                                  setDraftGroups((prev) =>
                                    prev.map((row, i) =>
                                      i === idx ? { ...row, customRate: "", overrideReason: "" } : row
                                    )
                                  )
                                }
                                className="text-[11px] text-primary hover:underline"
                              >
                                Reset (₹{defaultRate})
                              </button>
                            )}
                            <input
                              type="number"
                              min={0}
                              step="any"
                              value={g.customRate}
                              onChange={(e) =>
                                setDraftGroups((prev) =>
                                  prev.map((row, i) =>
                                    i === idx ? { ...row, customRate: e.target.value } : row
                                  )
                                )
                              }
                              placeholder={defaultRate !== null ? String(defaultRate) : "0"}
                              className={`w-20 rounded-lg border px-2 py-1 text-right text-sm font-semibold bg-background ${NO_SPINNER_CLASS}`}
                            />
                          </div>
                        </div>
                        {isModified && (
                          <input
                            type="text"
                            value={g.overrideReason}
                            onChange={(e) =>
                              setDraftGroups((prev) =>
                                prev.map((row, i) =>
                                  i === idx ? { ...row, overrideReason: e.target.value } : row
                                )
                              )
                            }
                            placeholder="Reason for custom price (optional)"
                            className="w-full rounded-lg border px-2.5 py-1.5 text-xs bg-muted/30"
                          />
                        )}
                      </div>
                    );
                  })()}
                </div>
              );
            })}
          </div>

          {/* Optional Photos & Notes */}
          <div className="border-t pt-3 space-y-2.5">
            <div className="flex flex-wrap gap-2">
              <label
                className={`inline-flex items-center gap-2 cursor-pointer rounded-xl border-2 px-3.5 py-2.5 text-xs font-semibold transition-all ${
                  photos.length > 0
                    ? "border-sky-500 bg-sky-50 text-sky-900 dark:bg-sky-950/40 dark:text-sky-100"
                    : "border-border bg-background hover:border-sky-300"
                }`}
              >
                <Camera className={`h-4 w-4 ${photos.length > 0 ? "text-sky-600" : "text-primary"}`} />
                {uploadingPhoto ? "Uploading..." : photos.length > 0 ? `Photos (${photos.length})` : "Add Photo"}
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => handlePhotoSelect(e.target.files?.[0])}
                />
              </label>
              <button
                type="button"
                onClick={() => setShowDiscountBox((v) => !v)}
                className={`inline-flex items-center gap-2 rounded-xl border-2 px-3.5 py-2.5 text-xs font-semibold transition-all ${
                  showDiscountBox || (orderDiscount && orderDiscount.value > 0)
                    ? "border-emerald-600 bg-emerald-50 text-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-100"
                    : "border-border bg-background hover:border-emerald-300"
                }`}
              >
                <Tag className="h-4 w-4" />
                {orderDiscount && orderDiscount.value > 0
                  ? `Discount: ${orderDiscount.type === "PERCENT" ? `${orderDiscount.value}%` : `₹${orderDiscount.value}`}`
                  : "+ Give Discount"}
              </button>
              <button
                type="button"
                onClick={() => setShowOptionalExtras((v) => !v)}
                className={`inline-flex items-center gap-2 rounded-xl border-2 px-3.5 py-2.5 text-xs font-semibold transition-all ${
                  showOptionalExtras || notes
                    ? "border-amber-500 bg-amber-50 text-amber-900 dark:bg-amber-950/40 dark:text-amber-100"
                    : "border-border bg-background hover:border-amber-300"
                }`}
              >
                <FileText className="h-4 w-4" />
                {notes ? "Edit Note" : "Add Note"}
                {showOptionalExtras ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
              </button>
            </div>

            {photos.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {photos.map((p) => (
                  <span key={p.id} className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs bg-muted/40">
                    {p.name}
                    <button
                      type="button"
                      onClick={() => setPhotos((prev) => prev.filter((x) => x.id !== p.id))}
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </span>
                ))}
              </div>
            )}

            {showOptionalExtras && (
              <div className="space-y-2.5 text-xs pt-1">
                <textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Write any special instruction (e.g. handle gently, light starch)"
                  className="w-full rounded-xl border px-3 py-2.5 text-sm bg-background"
                  rows={2}
                />
                <div>
                  <button
                    type="button"
                    onClick={() => setShowAdvancedSource((v) => !v)}
                    className="text-[11px] text-muted-foreground hover:text-foreground underline"
                  >
                    {showAdvancedSource ? "Hide order source" : "Change how order came in (Phone / WhatsApp)"}
                  </button>
                  {showAdvancedSource && (
                    <div className="grid grid-cols-3 gap-2 mt-2">
                      <select
                        value={source}
                        onChange={(e) => setSource(e.target.value as any)}
                        className="rounded-xl border px-2.5 py-2 bg-background"
                      >
                        <option value="COUNTER">At Shop</option>
                        <option value="PHONE">Phone Call</option>
                        <option value="WHATSAPP">WhatsApp</option>
                      </select>
                      <select
                        value={arrivalMethod}
                        onChange={(e) => setArrivalMethod(e.target.value as any)}
                        className="rounded-xl border px-2.5 py-2 bg-background"
                      >
                        <option value="COUNTER_DROP_OFF">Customer Drops Off</option>
                        <option value="HOME_PICKUP">Rider Picks Up</option>
                      </select>
                      <select
                        value={returnMethod}
                        onChange={(e) => setReturnMethod(e.target.value as any)}
                        className="rounded-xl border px-2.5 py-2 bg-background"
                      >
                        <option value="COUNTER_COLLECTION">Customer Collects</option>
                        <option value="HOME_DELIVERY">Rider Delivers</option>
                      </select>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          {showDiscountBox && (
            <BillDiscountControl
              compact
              baseAmount={priceEstimate.subtotal}
              discount={orderDiscount}
              reason={orderDiscountReason}
              onChangeDiscount={setOrderDiscount}
              onChangeReason={setOrderDiscountReason}
              onCancel={() => setShowDiscountBox(false)}
            />
          )}

          {/* Live Price Preview */}
          {priceEstimate.lines.length > 0 && (
            <div className="rounded-2xl border-2 border-emerald-500/30 bg-emerald-50/40 p-3.5 space-y-1.5 text-xs">
              {priceEstimate.lines.map((line, i) => (
                <div key={i} className="flex justify-between text-muted-foreground">
                  <span>{line.label}</span>
                  <span>₹{line.amount.toFixed(2)}</span>
                </div>
              ))}
              {priceEstimate.urgentSurcharge > 0 && (
                <div className="flex justify-between text-amber-700 font-medium">
                  <span>Urgent / Fast Fee</span>
                  <span>₹{priceEstimate.urgentSurcharge.toFixed(2)}</span>
                </div>
              )}
              {priceEstimate.discountAmount > 0 && (
                <div className="flex justify-between text-emerald-700 font-medium">
                  <span>
                    Discount
                    {orderDiscount?.type === "PERCENT" ? ` (${orderDiscount.value}%)` : ""}
                  </span>
                  <span>-₹{priceEstimate.discountAmount.toFixed(2)}</span>
                </div>
              )}
              <div className="flex justify-between border-t pt-2 font-bold text-foreground text-base">
                <span>{taxRatePercent > 0 ? `Estimated Total (incl. ${taxRatePercent}% tax)` : "Estimated Total"}</span>
                <span>₹{priceEstimate.total.toFixed(2)}</span>
              </div>
            </div>
          )}
          </div>
        </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-6 py-4 sm:px-8 border-t bg-card shrink-0">
          <div>
            {missingRequirements.length > 0 ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 border border-amber-200 px-3 py-1 text-xs font-medium text-amber-800 dark:bg-amber-950/40 dark:border-amber-800 dark:text-amber-200">
                {missingRequirements[0]}
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 border border-emerald-200 px-3 py-1 text-xs font-semibold text-emerald-800 dark:bg-emerald-950/40 dark:border-emerald-800 dark:text-emerald-200">
                <Check className="h-3.5 w-3.5" />
                Ready to save
              </span>
            )}
          </div>
          <div className="flex gap-2.5">
            <button type="button" onClick={onClose} className="rounded-xl border px-4 py-2.5 text-sm font-medium hover:bg-muted/50">
              Cancel
            </button>
            <button
              type="button"
              onClick={() => createMutation.mutate()}
              disabled={missingRequirements.length > 0 || createMutation.isPending || uploadingPhoto}
              className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 rounded-xl bg-primary hover:bg-primary-hover px-6 py-2.5 text-sm font-semibold text-primary-foreground shadow-md disabled:bg-muted disabled:text-muted-foreground disabled:shadow-none disabled:cursor-not-allowed"
            >
              <Check className="h-4 w-4" />
              {createMutation.isPending
                ? "Saving..."
                : priceEstimate.total > 0
                ? `Save Order · ₹${priceEstimate.total.toFixed(0)}`
                : "Save Order"}
            </button>
          </div>
        </div>
      </div>

      {showAddCustomer && (
        <AddCustomerModal
          initialName={addCustInitName}
          initialPhone={addCustInitPhone}
          defaultSource={defaultCustomerSource}
          onClose={() => setShowAddCustomer(false)}
          onCreated={(person) => {
            const savedAddresses = Array.isArray(person.addresses) ? person.addresses : [];
            const defaultAddr =
              savedAddresses.find((a) => a.isDefault) || savedAddresses[0];
            const addrText = defaultAddr ? formatCustomerAddress(defaultAddr) : "";
            const phone = person.phones?.[0]?.phone || "";
            const label =
              person.displayName ||
              `${person.firstName || ""} ${person.lastName || ""}`.trim();
            setSelectedCustomer({
              id: person._id,
              label,
              phone,
              addresses: savedAddresses,
            });
            setCustomerSearch(phone ? `${label} (${phone})` : label);
            setShowDropdown(false);
            if (addrText) {
              setPickupAddress(addrText);
              if (!sameAsPickup) setReturnAddress(addrText);
            }
            queryClient.invalidateQueries({ queryKey: ["customer-picker", workspaceId] });
            setShowAddCustomer(false);
            setFormError(null);
          }}
        />
      )}
    </div>
  );
}
