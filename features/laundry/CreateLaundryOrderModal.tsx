"use client";

import { useState } from "react";
import Link from "next/link";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Camera, ChevronDown, ChevronUp, Plus, Store, Trash2, Truck, UserPlus, X, Zap } from "lucide-react";
import {
  createLaundryOrder,
  receiveLaundryOrder,
  type LaundryOrder,
  type LaundryServiceCode,
  type LaundrySettings,
} from "./laundry-api";
import { defaultReadyByInput, getServiceLabel } from "./laundry-labels";
import { addPersonAddress, createPerson } from "../people/people.api";
import { uploadMedia } from "../media/media.api";
import { apiClient } from "../../lib/api/api-client";
import type { CrmAddress } from "../../lib/api/api-types";
import { formatCustomerAddress, parseCoordinatesFromInput } from "../../lib/utils/google-maps-link";

const SERVICE_CODES: LaundryServiceCode[] = ["WI", "WF", "SI", "PL", "DC"];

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
    addresses?: CrmAddress[];
  } | null>(null);
  const [showDropdown, setShowDropdown] = useState(false);

  // Quick add person
  const [showQuickAdd, setShowQuickAdd] = useState(false);
  const [quickName, setQuickName] = useState("");
  const [quickPhone, setQuickPhone] = useState("");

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
  const [promisedReturnAt, setPromisedReturnAt] = useState(() => defaultReadyByInput(24));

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

  const [showOptionalExtras, setShowOptionalExtras] = useState(false);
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
  if (!selectedCustomer) missingRequirements.push("1. Select or add a customer");
  if (arrivalMethod === "HOME_PICKUP" && !pickupAddress.trim()) {
    missingRequirements.push("2. Enter pickup address");
  }
  if (returnMethod === "HOME_DELIVERY" && !effectiveReturnAddress.trim()) {
    missingRequirements.push("2. Enter delivery address");
  }
  if (arrivalMethod === "COUNTER_DROP_OFF" && receiveImmediately && !promisedReturnAt) {
    missingRequirements.push("2. Choose Ready By date & time");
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
    const gst = Number((subtotal * 0.18).toFixed(2));
    const total = Number((subtotal + gst).toFixed(2));
    return { lines, urgentSurcharge: Number(urgentSurcharge.toFixed(2)), subtotal, gst, total };
  })();

  const isWalkIn = arrivalMethod === "COUNTER_DROP_OFF" && returnMethod === "COUNTER_COLLECTION";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 overflow-y-auto">
      <div className="w-full max-w-xl rounded-2xl bg-card border p-6 space-y-5 my-8 shadow-xl">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold">New Laundry Order</h2>
            <p className="text-xs text-muted-foreground">Fill in 3 quick steps to start an order.</p>
          </div>
          <button type="button" onClick={onClose} className="rounded-lg p-1.5 hover:bg-muted">
            <X className="h-4 w-4" />
          </button>
        </div>

        {formError && (
          <div className="rounded-lg bg-rose-50 border border-rose-200 p-3 text-xs text-rose-700">
            {formError}
          </div>
        )}

        <div className="space-y-5 text-sm">
          {/* STEP 1: Customer */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                1. Who is the customer?
              </span>
              {customerType === "PERSON" && (
                <button
                  type="button"
                  onClick={() => setShowQuickAdd((v) => !v)}
                  className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                >
                  <UserPlus className="h-3.5 w-3.5" />
                  {showQuickAdd ? "Back to Search" : "+ New Customer"}
                </button>
              )}
            </div>

            {showQuickAdd ? (
              <div className="rounded-xl border p-3 bg-muted/30 grid grid-cols-1 sm:grid-cols-3 gap-2">
                <input
                  value={quickName}
                  onChange={(e) => setQuickName(e.target.value)}
                  placeholder="Customer name *"
                  className="rounded-lg border px-2.5 py-2 text-xs bg-background"
                />
                <input
                  value={quickPhone}
                  onChange={(e) => setQuickPhone(e.target.value)}
                  placeholder="Phone number"
                  className="rounded-lg border px-2.5 py-2 text-xs bg-background"
                />
                <button
                  type="button"
                  onClick={() => quickAddMutation.mutate()}
                  disabled={!quickName.trim() || quickAddMutation.isPending}
                  className="rounded-lg bg-primary px-3 py-2 text-xs font-medium text-primary-foreground disabled:opacity-50"
                >
                  {quickAddMutation.isPending ? "Saving..." : "Save & Select"}
                </button>
              </div>
            ) : (
              <div className="relative">
                <div className="flex gap-2">
                  <input
                    value={customerSearch}
                    onFocus={() => setShowDropdown(true)}
                    onChange={(e) => {
                      setCustomerSearch(e.target.value);
                      setSelectedCustomer(null);
                      setShowDropdown(true);
                    }}
                    placeholder="Type customer name or phone number..."
                    className="flex-1 rounded-lg border px-3 py-2 text-sm bg-background"
                  />
                  <select
                    value={customerType}
                    onChange={(e) => {
                      setCustomerType(e.target.value as any);
                      setSelectedCustomer(null);
                      setCustomerSearch("");
                    }}
                    className="rounded-lg border px-2.5 py-2 text-xs bg-background text-muted-foreground"
                  >
                    <option value="PERSON">Person</option>
                    <option value="COMPANY">Business</option>
                  </select>
                </div>
                {showDropdown && !selectedCustomer && (
                  <div className="absolute z-20 mt-1 w-full max-h-44 overflow-y-auto rounded-xl border bg-card shadow-lg divide-y text-xs">
                    {loadingCustomers ? (
                      <div className="p-3 text-muted-foreground">Searching...</div>
                    ) : customersData.length === 0 ? (
                      <div className="p-3 text-muted-foreground">
                        No match found. Click <strong>+ New Customer</strong> above to add them.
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
                            className="w-full text-left px-3 py-2.5 hover:bg-muted flex justify-between"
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

          {/* STEP 2: Walk-in vs Home Pickup */}
          <div className="space-y-2.5 border-t pt-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                2. Walk-in or Home Pickup?
              </span>
              <button
                type="button"
                onClick={() => setOrderPriority((p) => (p === "URGENT" ? "NORMAL" : "URGENT"))}
                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-medium ${
                  orderPriority === "URGENT"
                    ? "bg-amber-100 border-amber-300 text-amber-900"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <Zap className="h-3 w-3" />
                {orderPriority === "URGENT" ? "Express / Urgent ON" : "Express / Urgent?"}
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => selectOrderMode("WALKIN")}
                className={`rounded-xl border p-3 text-left transition-colors ${
                  isWalkIn
                    ? "border-primary bg-primary/5 ring-1 ring-primary"
                    : "hover:bg-muted/40"
                }`}
              >
                <div className="flex items-center gap-2 font-medium text-sm">
                  <Store className="h-4 w-4 text-primary" /> Walk-in at Shop
                </div>
                <div className="text-[11px] text-muted-foreground mt-0.5">
                  Customer dropped clothes here
                </div>
              </button>
              <button
                type="button"
                onClick={() => selectOrderMode("PICKUP")}
                className={`rounded-xl border p-3 text-left transition-colors ${
                  !isWalkIn
                    ? "border-primary bg-primary/5 ring-1 ring-primary"
                    : "hover:bg-muted/40"
                }`}
              >
                <div className="flex items-center gap-2 font-medium text-sm">
                  <Truck className="h-4 w-4 text-primary" /> Home Pickup & Delivery
                </div>
                <div className="text-[11px] text-muted-foreground mt-0.5">
                  Rider will pick up or deliver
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

            <div className="grid grid-cols-2 gap-3 pt-1">
              <label className="block text-xs text-muted-foreground">
                Ready By
                <input
                  type="datetime-local"
                  value={promisedReturnAt}
                  onChange={(e) => setPromisedReturnAt(e.target.value)}
                  className="mt-1 w-full rounded-lg border px-2.5 py-1.5 text-xs text-foreground bg-background"
                />
              </label>
              {arrivalMethod === "COUNTER_DROP_OFF" && (
                <label className="flex items-center gap-2 text-xs pt-4 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={receiveImmediately}
                    onChange={(e) => setReceiveImmediately(e.target.checked)}
                  />
                  <span>Check in & create tags right now</span>
                </label>
              )}
            </div>
          </div>

          {/* STEP 3: What Clothes? */}
          <div className="space-y-2.5 border-t pt-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                3. What clothes?
              </span>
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
                className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-medium hover:bg-muted disabled:opacity-50"
              >
                <Plus className="h-3 w-3" /> Add Another Service
              </button>
            </div>

            {draftGroups.map((g, idx) => {
              const mapping = settings?.serviceMappings.find((m) => m.code === g.code);
              return (
                <div key={idx} className="rounded-xl border p-3 space-y-2.5 bg-muted/20">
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
                      className="flex-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium bg-background"
                    >
                      {SERVICE_CODES.map((code) => {
                        const m = settings?.serviceMappings.find((x) => x.code === code);
                        const suffix =
                          code === "DC"
                            ? "(By piece)"
                            : m?.ratePerUnit != null
                            ? `(₹${m.ratePerUnit}/kg)`
                            : "(By kg)";
                        return (
                          <option key={code} value={code}>
                            {getServiceLabel(code, settings)} {suffix}
                          </option>
                        );
                      })}
                    </select>
                    {mapping?.ratePerUnit != null && g.code !== "DC" && (
                      <span className="text-[11px] text-muted-foreground">₹{mapping.ratePerUnit}/kg</span>
                    )}
                    {draftGroups.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setDraftGroups((prev) => prev.filter((_, i) => i !== idx))}
                        className="text-rose-600 p-1 hover:bg-rose-50 rounded"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>

                  {g.code === "DC" ? (
                    (settings?.dcItemRates?.length || 0) === 0 ? (
                      <div className="text-xs text-amber-700">
                        No Dry Clean items set up yet.{" "}
                        <Link href="/laundry/settings" className="underline font-medium">
                          Add prices in Settings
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
                          className="col-span-2 rounded-lg border px-2.5 py-1.5 text-xs bg-background"
                        >
                          <option value="">Choose item (e.g. Suit, Saree)...</option>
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
                          placeholder="Qty"
                          className="rounded-lg border px-2.5 py-1.5 text-xs bg-background"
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
                        placeholder="Weight (Kg)"
                        className="rounded-lg border px-2.5 py-1.5 text-xs bg-background"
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
                        placeholder="No. of clothes"
                        className="rounded-lg border px-2.5 py-1.5 text-xs bg-background"
                      />
                      <input
                        value={g.garmentNote}
                        onChange={(e) =>
                          setDraftGroups((prev) =>
                            prev.map((row, i) => (i === idx ? { ...row, garmentNote: e.target.value } : row))
                          )
                        }
                        placeholder="e.g. 4 shirts"
                        className="rounded-lg border px-2.5 py-1.5 text-xs bg-background"
                      />
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Optional Photos, Notes & Source */}
          <div className="border-t pt-2">
            <button
              type="button"
              onClick={() => setShowOptionalExtras((v) => !v)}
              className="w-full flex items-center justify-between text-xs text-muted-foreground hover:text-foreground py-1"
            >
              <span>Add photo, special note, or order source (optional)</span>
              {showOptionalExtras ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
            </button>

            {showOptionalExtras && (
              <div className="mt-2.5 space-y-3 text-xs">
                <div className="grid grid-cols-3 gap-2">
                  <select
                    value={source}
                    onChange={(e) => setSource(e.target.value as any)}
                    className="rounded-lg border px-2 py-1.5 bg-background"
                  >
                    <option value="COUNTER">Walk-in / Counter</option>
                    <option value="PHONE">Phone Call</option>
                    <option value="WHATSAPP">WhatsApp</option>
                  </select>
                  <select
                    value={arrivalMethod}
                    onChange={(e) => setArrivalMethod(e.target.value as any)}
                    className="rounded-lg border px-2 py-1.5 bg-background"
                  >
                    <option value="COUNTER_DROP_OFF">Customer Drops Off</option>
                    <option value="HOME_PICKUP">Rider Picks Up</option>
                  </select>
                  <select
                    value={returnMethod}
                    onChange={(e) => setReturnMethod(e.target.value as any)}
                    className="rounded-lg border px-2 py-1.5 bg-background"
                  >
                    <option value="COUNTER_COLLECTION">Customer Collects</option>
                    <option value="HOME_DELIVERY">Rider Delivers</option>
                  </select>
                </div>

                <div className="flex items-center justify-between">
                  <label className="inline-flex items-center gap-1.5 cursor-pointer rounded-lg border px-2.5 py-1.5 hover:bg-muted">
                    <Camera className="h-3.5 w-3.5" />
                    {uploadingPhoto ? "Uploading..." : "Attach Photo"}
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => handlePhotoSelect(e.target.files?.[0])}
                    />
                  </label>
                  <span className="text-muted-foreground">{photos.length} photo(s)</span>
                </div>

                {photos.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {photos.map((p) => (
                      <span key={p.id} className="inline-flex items-center gap-1 rounded border px-2 py-0.5 bg-muted/40">
                        {p.name}
                        <button
                          type="button"
                          onClick={() => setPhotos((prev) => prev.filter((x) => x.id !== p.id))}
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}

                <textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Special instructions (e.g. light starch, delicate fabric)"
                  className="w-full rounded-lg border px-3 py-2 text-xs bg-background"
                  rows={2}
                />
              </div>
            )}
          </div>

          {/* Live Price Preview */}
          {priceEstimate.lines.length > 0 && (
            <div className="rounded-xl border bg-muted/30 p-3 space-y-1 text-xs">
              {priceEstimate.lines.map((line, i) => (
                <div key={i} className="flex justify-between text-muted-foreground">
                  <span>{line.label}</span>
                  <span>₹{line.amount.toFixed(2)}</span>
                </div>
              ))}
              {priceEstimate.urgentSurcharge > 0 && (
                <div className="flex justify-between text-amber-700">
                  <span>Express / Urgent Fee</span>
                  <span>₹{priceEstimate.urgentSurcharge.toFixed(2)}</span>
                </div>
              )}
              <div className="flex justify-between border-t pt-1 font-semibold text-foreground text-sm">
                <span>Estimated Total (incl. 18% GST)</span>
                <span>₹{priceEstimate.total.toFixed(2)}</span>
              </div>
            </div>
          )}
        </div>

        <div className="flex items-center justify-between gap-2 pt-2 border-t">
          <div className="text-xs text-muted-foreground">
            {missingRequirements.length > 0 ? missingRequirements[0] : "Everything looks good"}
          </div>
          <div className="flex gap-2">
            <button type="button" onClick={onClose} className="rounded-lg border px-4 py-2 text-sm">
              Cancel
            </button>
            <button
              type="button"
              onClick={() => createMutation.mutate()}
              disabled={missingRequirements.length > 0 || createMutation.isPending || uploadingPhoto}
              className="rounded-lg bg-primary px-5 py-2 text-sm font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50"
            >
              {createMutation.isPending ? "Creating..." : "Create Order"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
