"use client";

import { useState } from "react";
import Link from "next/link";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Camera, Plus, Trash2, UserPlus, X } from "lucide-react";
import {
  createLaundryOrder,
  receiveLaundryOrder,
  type LaundryOrder,
  type LaundryServiceCode,
  type LaundrySettings,
} from "./laundry-api";
import { createPerson } from "../people/people.api";
import { uploadMedia } from "../media/media.api";
import { apiClient } from "../../lib/api/api-client";

const SERVICE_CODES: LaundryServiceCode[] = ["WI", "PL", "WF", "SI", "DC"];

interface DraftGroupRow {
  code: LaundryServiceCode;
  weight: string;
  garmentCount: string;
  garmentNote: string;
  dcVariantId: string;
  dcPieces: string;
  isUrgent: boolean;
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
}: {
  workspaceId: string | null;
  settings?: LaundrySettings;
  onClose: () => void;
  onCreated: (order: LaundryOrder) => void;
}) {
  const [customerType, setCustomerType] = useState<"PERSON" | "COMPANY">("PERSON");
  const [customerSearch, setCustomerSearch] = useState("");
  const [selectedCustomer, setSelectedCustomer] = useState<{
    id: string;
    label: string;
    phone?: string;
  } | null>(null);
  const [showDropdown, setShowDropdown] = useState(false);

  // Quick add person
  const [showQuickAdd, setShowQuickAdd] = useState(false);
  const [quickName, setQuickName] = useState("");
  const [quickPhone, setQuickPhone] = useState("");

  // Order metadata
  const [source, setSource] = useState<"PHONE" | "WHATSAPP" | "COUNTER">("PHONE");
  const [arrivalMethod, setArrivalMethod] = useState<"HOME_PICKUP" | "COUNTER_DROP_OFF">("HOME_PICKUP");
  const [returnMethod, setReturnMethod] = useState<"HOME_DELIVERY" | "COUNTER_COLLECTION">("HOME_DELIVERY");
  const [pickupAddress, setPickupAddress] = useState("");
  const [returnAddress, setReturnAddress] = useState("");
  const [sameAsPickup, setSameAsPickup] = useState(true);
  const [orderPriority, setOrderPriority] = useState<"NORMAL" | "URGENT">("NORMAL");

  // Counter single-step receiving
  const [receiveImmediately, setReceiveImmediately] = useState(true);
  const [promisedReturnAt, setPromisedReturnAt] = useState("");

  // Service groups
  const [draftGroups, setDraftGroups] = useState<DraftGroupRow[]>([
    {
      code: "WI",
      weight: "",
      garmentCount: "",
      garmentNote: "",
      dcVariantId: "",
      dcPieces: "1",
      isUrgent: false,
    },
  ]);

  const [photos, setPhotos] = useState<AttachedPhoto[]>([]);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [notes, setNotes] = useState("");
  const [formError, setFormError] = useState<string | null>(null);

  const { data: customersData = [], isLoading: loadingCustomers } = useQuery({
    queryKey: ["customer-picker", workspaceId, customerType, customerSearch],
    queryFn: async () => {
      const url = customerType === "PERSON" ? "/crm/people" : "/crm/companies";
      const res = await apiClient.get(url, { params: { search: customerSearch, limit: 15 } });
      return res.data?.data?.items || res.data?.data || [];
    },
    enabled: Boolean(workspaceId),
  });

  const quickAddMutation = useMutation({
    mutationFn: async () => {
      const parts = quickName.trim().split(/\s+/);
      const firstName = parts[0] || "Customer";
      const lastName = parts.slice(1).join(" ") || "";
      return createPerson({
        firstName,
        lastName,
        phones: quickPhone.trim()
          ? [{ phone: quickPhone.trim(), label: "mobile", primary: true } as any]
          : [],
      });
    },
    onSuccess: (person: any) => {
      const label = person.displayName || `${person.firstName || ""} ${person.lastName || ""}`.trim();
      setSelectedCustomer({ id: person._id, label, phone: quickPhone.trim() });
      setCustomerSearch(label);
      setShowQuickAdd(false);
      setQuickName("");
      setQuickPhone("");
      setFormError(null);
    },
    onError: (err: any) => {
      setFormError(err?.response?.data?.message || err?.message || "Failed to add customer");
    },
  });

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

  const effectiveReturnAddress =
    arrivalMethod === "HOME_PICKUP" && returnMethod === "HOME_DELIVERY" && sameAsPickup
      ? pickupAddress
      : returnAddress;

  const missingRequirements: string[] = [];
  if (!selectedCustomer) missingRequirements.push("Select or quick-add a customer");
  if (arrivalMethod === "HOME_PICKUP" && !pickupAddress.trim()) {
    missingRequirements.push("Enter pickup address");
  }
  if (returnMethod === "HOME_DELIVERY" && !effectiveReturnAddress.trim()) {
    missingRequirements.push("Enter return delivery address");
  }
  if (arrivalMethod === "COUNTER_DROP_OFF" && receiveImmediately && !promisedReturnAt) {
    missingRequirements.push("Set promised return date/time for immediate counter receiving");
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
        if (g.code === "DC") {
          const variantId = g.dcVariantId || settings?.dcItemRates?.[0]?.productVariantId;
          if (variantId) {
            row.dcItems = [{ productVariantId: variantId, pieces: Number(g.dcPieces || 1) }];
          }
        } else {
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
        photoMediaIds: photos.map((p) => p.id),
        notes: notes.trim() || undefined,
      });

      if (arrivalMethod === "COUNTER_DROP_OFF" && receiveImmediately) {
        const recvGroups = created.serviceGroups.map((cg, idx) => {
          const src = draftGroups[idx];
          if (cg.code === "DC") {
            return {
              groupId: cg.groupId,
              code: "DC",
              dcItems: cg.dcItems,
            };
          }
          return {
            groupId: cg.groupId,
            code: cg.code,
            receivedQuantity: Number(src?.weight || 3),
            garmentCount: Number(src?.garmentCount || 1),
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
      onCreated(order);
    },
    onError: (err: any) => {
      setFormError(err?.response?.data?.message || err?.message || "Failed to create order");
    },
  });

  const usedCodes = new Set(draftGroups.map((g) => g.code));
  const nextUnusedCode = SERVICE_CODES.find((c) => !usedCodes.has(c));

  const priceEstimate = (() => {
    let baseSubtotal = 0;
    let totalUnits = 0;
    const lines: Array<{ label: string; amount: number }> = [];

    for (const g of draftGroups) {
      if (g.code === "DC") {
        const variantId = g.dcVariantId || settings?.dcItemRates?.[0]?.productVariantId;
        const dcItem = settings?.dcItemRates?.find((r) => r.productVariantId === variantId);
        const pieces = Math.max(1, Number(g.dcPieces || 1));
        if (dcItem) {
          const amt = pieces * dcItem.ratePerPiece;
          baseSubtotal += amt;
          totalUnits += pieces;
          lines.push({ label: `${dcItem.label} (${pieces} × ₹${dcItem.ratePerPiece})`, amount: amt });
        }
      } else {
        const mapping = settings?.serviceMappings?.find((m) => m.code === g.code);
        const rawWeight = Number(g.weight || 0);
        const minKg = mapping?.minimumBillingWeightKg || 0;
        const rate = mapping?.ratePerUnit ?? 0;
        if (rawWeight > 0 && rate > 0) {
          const billableKg = minKg > 0 ? Math.max(rawWeight, minKg) : rawWeight;
          const amt = billableKg * rate;
          baseSubtotal += amt;
          totalUnits += billableKg;
          const minNote = minKg > 0 && rawWeight < minKg ? ` (min ${minKg} kg)` : "";
          lines.push({ label: `${g.code} (${billableKg} kg${minNote} × ₹${rate})`, amount: amt });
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
    const gst = Number((subtotal * 0.18).toFixed(2));
    const total = Number((subtotal + gst).toFixed(2));
    return { lines, urgentSurcharge: Number(urgentSurcharge.toFixed(2)), subtotal, gst, total };
  })();

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 overflow-y-auto">
      <div className="w-full max-w-xl rounded-xl bg-card border p-6 space-y-4 my-8">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold">New Laundry Order</h2>
          <button type="button" onClick={onClose}>
            <X className="h-4 w-4" />
          </button>
        </div>

        {formError && (
          <div className="rounded bg-red-50 border border-red-200 p-2.5 text-xs text-red-700">
            {formError}
          </div>
        )}

        <div className="space-y-3 text-sm">
          {/* Unified searchable customer picker + Quick Add */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-medium">Customer</label>
              {customerType === "PERSON" && (
                <button
                  type="button"
                  onClick={() => setShowQuickAdd((v) => !v)}
                  className="inline-flex items-center gap-1 text-xs text-primary hover:underline"
                >
                  <UserPlus className="h-3.5 w-3.5" />
                  {showQuickAdd ? "Cancel Quick Add" : "Quick Add Person"}
                </button>
              )}
            </div>

            {showQuickAdd ? (
              <div className="rounded border p-2.5 bg-muted/30 grid grid-cols-1 sm:grid-cols-3 gap-2">
                <input
                  value={quickName}
                  onChange={(e) => setQuickName(e.target.value)}
                  placeholder="Full name *"
                  className="rounded border px-2 py-1.5 text-xs bg-background"
                />
                <input
                  value={quickPhone}
                  onChange={(e) => setQuickPhone(e.target.value)}
                  placeholder="Mobile phone"
                  className="rounded border px-2 py-1.5 text-xs bg-background"
                />
                <button
                  type="button"
                  onClick={() => quickAddMutation.mutate()}
                  disabled={!quickName.trim() || quickAddMutation.isPending}
                  className="rounded bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground disabled:opacity-50"
                >
                  {quickAddMutation.isPending ? "Adding..." : "Save & Select"}
                </button>
              </div>
            ) : (
              <div className="relative">
                <div className="grid grid-cols-3 gap-2">
                  <select
                    value={customerType}
                    onChange={(e) => {
                      setCustomerType(e.target.value as any);
                      setSelectedCustomer(null);
                      setCustomerSearch("");
                    }}
                    className="rounded border px-2 py-2 text-xs bg-background"
                  >
                    <option value="PERSON">Person</option>
                    <option value="COMPANY">Company</option>
                  </select>
                  <input
                    value={customerSearch}
                    onFocus={() => setShowDropdown(true)}
                    onChange={(e) => {
                      setCustomerSearch(e.target.value);
                      setSelectedCustomer(null);
                      setShowDropdown(true);
                    }}
                    placeholder="Type name or phone to select..."
                    className="col-span-2 rounded border px-3 py-2 text-sm bg-background"
                  />
                </div>
                {showDropdown && !selectedCustomer && (
                  <div className="absolute z-20 mt-1 w-full max-h-44 overflow-y-auto rounded-lg border bg-card shadow-md divide-y text-xs">
                    {loadingCustomers ? (
                      <div className="p-2.5 text-muted-foreground">Searching...</div>
                    ) : customersData.length === 0 ? (
                      <div className="p-2.5 text-muted-foreground">No matching customers found.</div>
                    ) : (
                      customersData.map((c: any) => {
                        const label = c.displayName || c.name || `${c.firstName || ""} ${c.lastName || ""}`.trim();
                        const phone = c.phones?.[0]?.phone || c.phone || "";
                        return (
                          <button
                            key={c._id}
                            type="button"
                            onClick={() => {
                              setSelectedCustomer({ id: c._id, label, phone });
                              setCustomerSearch(phone ? `${label} (${phone})` : label);
                              setShowDropdown(false);
                              if (!pickupAddress && c.address) setPickupAddress(c.address);
                            }}
                            className="w-full text-left px-3 py-2 hover:bg-muted flex justify-between"
                          >
                            <span className="font-medium">{label}</span>
                            <span className="text-muted-foreground">{phone}</span>
                          </button>
                        );
                      })
                    )}
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-medium">Source</label>
              <select
                value={source}
                onChange={(e) => setSource(e.target.value as any)}
                className="w-full rounded border px-2 py-2 text-sm bg-background"
              >
                <option value="PHONE">Phone</option>
                <option value="WHATSAPP">WhatsApp</option>
                <option value="COUNTER">Counter</option>
              </select>
            </div>
            <div>
              <label className="text-xs font-medium">Order Priority</label>
              <select
                value={orderPriority}
                onChange={(e) => setOrderPriority(e.target.value as any)}
                className="w-full rounded border px-2 py-2 text-sm bg-background"
              >
                <option value="NORMAL">Normal</option>
                <option value="URGENT">Urgent (Extra Fee)</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-medium">Arrival</label>
              <select
                value={arrivalMethod}
                onChange={(e) => {
                  const val = e.target.value as any;
                  setArrivalMethod(val);
                  if (val === "COUNTER_DROP_OFF") setSource("COUNTER");
                }}
                className="w-full rounded border px-2 py-2 text-sm bg-background"
              >
                <option value="HOME_PICKUP">Home Pickup</option>
                <option value="COUNTER_DROP_OFF">Counter Drop-off</option>
              </select>
            </div>
            <div>
              <label className="text-xs font-medium">Return</label>
              <select
                value={returnMethod}
                onChange={(e) => setReturnMethod(e.target.value as any)}
                className="w-full rounded border px-2 py-2 text-sm bg-background"
              >
                <option value="HOME_DELIVERY">Home Delivery</option>
                <option value="COUNTER_COLLECTION">Counter Collection</option>
              </select>
            </div>
          </div>

          {arrivalMethod === "HOME_PICKUP" && (
            <input
              value={pickupAddress}
              onChange={(e) => setPickupAddress(e.target.value)}
              placeholder="Pickup address *"
              className="w-full rounded border px-3 py-2 text-sm"
            />
          )}

          {returnMethod === "HOME_DELIVERY" && (
            <div className="space-y-1.5">
              {arrivalMethod === "HOME_PICKUP" && (
                <label className="inline-flex items-center gap-2 text-xs">
                  <input
                    type="checkbox"
                    checked={sameAsPickup}
                    onChange={(e) => setSameAsPickup(e.target.checked)}
                  />
                  Return address same as pickup address
                </label>
              )}
              {(!sameAsPickup || arrivalMethod !== "HOME_PICKUP") && (
                <input
                  value={returnAddress}
                  onChange={(e) => setReturnAddress(e.target.value)}
                  placeholder="Return delivery address *"
                  className="w-full rounded border px-3 py-2 text-sm"
                />
              )}
            </div>
          )}

          {arrivalMethod === "COUNTER_DROP_OFF" && (
            <div className="rounded border p-2.5 bg-muted/20 space-y-2">
              <label className="inline-flex items-center gap-2 text-xs font-medium">
                <input
                  type="checkbox"
                  checked={receiveImmediately}
                  onChange={(e) => setReceiveImmediately(e.target.checked)}
                />
                Receive & allocate garment tags immediately (single-step counter intake)
              </label>
              <div>
                <label className="text-xs text-muted-foreground">Promised Return Date & Time</label>
                <input
                  type="datetime-local"
                  value={promisedReturnAt}
                  onChange={(e) => setPromisedReturnAt(e.target.value)}
                  className="w-full rounded border px-2 py-1.5 text-xs bg-background"
                />
              </div>
            </div>
          )}

          {/* Service Categories */}
          <div className="space-y-2 border-t pt-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold">Service Categories (Mix Kg + DC)</label>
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
                      dcVariantId: "",
                      dcPieces: "1",
                      isUrgent: false,
                    },
                  ])
                }
                className="inline-flex items-center gap-1 rounded border px-2 py-0.5 text-xs hover:bg-muted disabled:opacity-50"
              >
                <Plus className="h-3 w-3" /> Add Group
              </button>
            </div>

            {draftGroups.map((g, idx) => {
              const mapping = settings?.serviceMappings.find((m) => m.code === g.code);
              return (
                <div key={idx} className="rounded border p-2.5 space-y-2 bg-muted/20">
                  <div className="flex gap-2 items-center">
                    <select
                      value={g.code}
                      onChange={(e) =>
                        setDraftGroups((prev) =>
                          prev.map((row, i) =>
                            i === idx ? { ...row, code: e.target.value as LaundryServiceCode } : row
                          )
                        )
                      }
                      className="flex-1 rounded border px-2 py-1 text-xs bg-background"
                    >
                      {SERVICE_CODES.map((code) => {
                        const m = settings?.serviceMappings.find((x) => x.code === code);
                        const labelMap: Record<LaundryServiceCode, string> = {
                          WI: "Wash & Iron",
                          PL: "Premium Laundry",
                          WF: "Wash & Fold",
                          SI: "Steam Iron",
                          DC: "Dry Clean",
                        };
                        const suffix =
                          code === "DC"
                            ? "(Pieces)"
                            : m?.ratePerUnit != null
                            ? `(₹${m.ratePerUnit}/kg)`
                            : "(Kg)";
                        return (
                          <option key={code} value={code}>
                            {code} — {labelMap[code]} {suffix}
                          </option>
                        );
                      })}
                    </select>
                    {mapping?.ratePerUnit != null && g.code !== "DC" && (
                      <span className="text-[11px] text-muted-foreground">₹{mapping.ratePerUnit}/kg</span>
                    )}
                    {orderPriority !== "URGENT" && (
                      <label className="inline-flex items-center gap-1 text-[11px]">
                        <input
                          type="checkbox"
                          checked={g.isUrgent}
                          onChange={(e) =>
                            setDraftGroups((prev) =>
                              prev.map((row, i) => (i === idx ? { ...row, isUrgent: e.target.checked } : row))
                            )
                          }
                        />
                        Urgent
                      </label>
                    )}
                    {draftGroups.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setDraftGroups((prev) => prev.filter((_, i) => i !== idx))}
                        className="text-red-600 p-1"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>

                  {g.code === "DC" ? (
                    (settings?.dcItemRates?.length || 0) === 0 ? (
                      <div className="text-[11px] text-amber-700">
                        No DC items configured yet.{" "}
                        <Link href="/laundry/settings" className="underline">
                          Configure in Laundry Settings
                        </Link>
                      </div>
                    ) : (
                      <div className="grid grid-cols-3 gap-2">
                        <select
                          value={g.dcVariantId}
                          onChange={(e) =>
                            setDraftGroups((prev) =>
                              prev.map((row, i) => (i === idx ? { ...row, dcVariantId: e.target.value } : row))
                            )
                          }
                          className="col-span-2 rounded border px-2 py-1 text-xs bg-background"
                        >
                          <option value="">Select DC garment item...</option>
                          {settings?.dcItemRates.map((r) => (
                            <option key={r.productVariantId} value={r.productVariantId}>
                              {r.label} (₹{r.ratePerPiece})
                            </option>
                          ))}
                        </select>
                        <input
                          type="number"
                          min={1}
                          value={g.dcPieces}
                          onChange={(e) =>
                            setDraftGroups((prev) =>
                              prev.map((row, i) => (i === idx ? { ...row, dcPieces: e.target.value } : row))
                            )
                          }
                          placeholder="Pieces"
                          className="rounded border px-2 py-1 text-xs"
                        />
                      </div>
                    )
                  ) : (
                    <div className="grid grid-cols-3 gap-2">
                      <input
                        type="number"
                        step="0.1"
                        min={0}
                        value={g.weight}
                        onChange={(e) =>
                          setDraftGroups((prev) =>
                            prev.map((row, i) => (i === idx ? { ...row, weight: e.target.value } : row))
                          )
                        }
                        placeholder={receiveImmediately && arrivalMethod === "COUNTER_DROP_OFF" ? "Weight (kg) *" : "Est. kg (opt)"}
                        className="rounded border px-2 py-1 text-xs bg-background"
                      />
                      <input
                        type="number"
                        min={1}
                        value={g.garmentCount}
                        onChange={(e) =>
                          setDraftGroups((prev) =>
                            prev.map((row, i) => (i === idx ? { ...row, garmentCount: e.target.value } : row))
                          )
                        }
                        placeholder={receiveImmediately && arrivalMethod === "COUNTER_DROP_OFF" ? "Tags count *" : "Tag count (opt)"}
                        className="rounded border px-2 py-1 text-xs bg-background"
                      />
                      <input
                        value={g.garmentNote}
                        onChange={(e) =>
                          setDraftGroups((prev) =>
                            prev.map((row, i) => (i === idx ? { ...row, garmentNote: e.target.value } : row))
                          )
                        }
                        placeholder="e.g. 4 shirts, 2 pants"
                        className="rounded border px-2 py-1 text-xs bg-background"
                      />
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Condition photos */}
          <div className="space-y-1.5 border-t pt-2 text-xs">
            <div className="flex items-center justify-between">
              <label className="inline-flex items-center gap-1.5 cursor-pointer rounded border px-2.5 py-1 hover:bg-muted">
                <Camera className="h-3.5 w-3.5" />
                {uploadingPhoto ? "Uploading..." : "Attach Condition Photo"}
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => handlePhotoSelect(e.target.files?.[0])}
                />
              </label>
              <span className="text-muted-foreground">{photos.length} photo(s) attached</span>
            </div>
            {photos.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {photos.map((p) => (
                  <span key={p.id} className="inline-flex items-center gap-1 rounded border px-2 py-0.5 bg-muted/40">
                    {p.name}
                    <button
                      type="button"
                      onClick={() => setPhotos((prev) => prev.filter((x) => x.id !== p.id))}
                      className="text-muted-foreground hover:text-foreground"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>

          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Instructions or garment notes"
            className="w-full rounded border px-3 py-2 text-sm"
            rows={2}
          />

          <div className="rounded-lg border bg-muted/30 p-3 space-y-1 text-xs">
            <div className="font-medium text-foreground">Estimated Price (incl. 18% GST)</div>
            {priceEstimate.lines.length === 0 ? (
              <div className="text-muted-foreground">
                Enter estimated kg or select a DC item to preview price &amp; 18% GST.
              </div>
            ) : (
              <>
                {priceEstimate.lines.map((line, i) => (
                  <div key={i} className="flex justify-between text-muted-foreground">
                    <span>{line.label}</span>
                    <span>₹{line.amount.toFixed(2)}</span>
                  </div>
                ))}
                {priceEstimate.urgentSurcharge > 0 && (
                  <div className="flex justify-between text-amber-700">
                    <span>Urgent Surcharge</span>
                    <span>₹{priceEstimate.urgentSurcharge.toFixed(2)}</span>
                  </div>
                )}
                <div className="flex justify-between border-t pt-1 text-muted-foreground">
                  <span>Subtotal</span>
                  <span>₹{priceEstimate.subtotal.toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-muted-foreground">
                  <span>GST (18%)</span>
                  <span>₹{priceEstimate.gst.toFixed(2)}</span>
                </div>
                <div className="flex justify-between border-t pt-1 font-semibold text-foreground text-sm">
                  <span>Estimated Total</span>
                  <span>₹{priceEstimate.total.toFixed(2)}</span>
                </div>
              </>
            )}
          </div>
        </div>

        <div className="flex items-center justify-between gap-2 pt-2">
          <div className="text-xs text-muted-foreground">
            {missingRequirements.length > 0 ? missingRequirements[0] : "Ready to create"}
          </div>
          <div className="flex gap-2">
            <button type="button" onClick={onClose} className="rounded border px-4 py-2 text-sm">
              Cancel
            </button>
            <button
              type="button"
              onClick={() => createMutation.mutate()}
              disabled={missingRequirements.length > 0 || createMutation.isPending || uploadingPhoto}
              className="rounded bg-primary px-4 py-2 text-sm font-medium text-primary-foreground disabled:opacity-50"
            >
              {createMutation.isPending ? "Creating..." : "Create Order"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
