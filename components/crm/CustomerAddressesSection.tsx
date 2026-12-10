"use client";

import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ExternalLink, MapPin, Plus, Star, Trash2, Pencil, Check, X } from "lucide-react";
import type { CrmAddress, CrmAddressInput } from "../../lib/api/api-types";
import {
  buildGoogleMapsUrl,
  formatCustomerAddress,
  parseCoordinatesFromInput,
} from "../../lib/utils/google-maps-link";
import { Button } from "../ui/button";
import { Input } from "../ui/input";

const PRESET_LABELS = ["Home", "Office", "Warehouse", "Billing", "Shipping", "Other"];

interface CustomerAddressesSectionProps {
  addresses: CrmAddress[];
  onAdd: (payload: CrmAddressInput) => Promise<unknown>;
  onUpdate: (addressId: string, payload: Partial<CrmAddressInput>) => Promise<unknown>;
  onSetDefault: (addressId: string) => Promise<unknown>;
  onDelete: (addressId: string) => Promise<unknown>;
  invalidateKeys?: unknown[][];
  title?: string;
}

interface AddressFormState {
  label: string;
  line1: string;
  line2: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
  placeName: string;
  mapsInput: string;
  latitude: string;
  longitude: string;
  isDefault: boolean;
}

const emptyForm = (isFirst: boolean): AddressFormState => ({
  label: "Home",
  line1: "",
  line2: "",
  city: "",
  state: "",
  postalCode: "",
  country: "IN",
  placeName: "",
  mapsInput: "",
  latitude: "",
  longitude: "",
  isDefault: isFirst,
});

const formFromAddress = (addr: CrmAddress): AddressFormState => ({
  label: addr.label || "Home",
  line1: addr.line1 || "",
  line2: addr.line2 || "",
  city: addr.city || "",
  state: addr.state || "",
  postalCode: addr.postalCode || "",
  country: addr.country || "IN",
  placeName: addr.location?.placeName || "",
  mapsInput: "",
  latitude: addr.location?.latitude != null ? String(addr.location.latitude) : "",
  longitude: addr.location?.longitude != null ? String(addr.location.longitude) : "",
  isDefault: Boolean(addr.isDefault),
});

export function CustomerAddressesSection({
  addresses,
  onAdd,
  onUpdate,
  onSetDefault,
  onDelete,
  invalidateKeys = [],
  title = "Saved Addresses & Locations",
}: CustomerAddressesSectionProps) {
  const queryClient = useQueryClient();
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<AddressFormState>(() => emptyForm(addresses.length === 0));
  const [error, setError] = useState<string | null>(null);

  const invalidate = async () => {
    await Promise.all(
      invalidateKeys.map((key) => queryClient.invalidateQueries({ queryKey: key })),
    );
  };

  const saveMutation = useMutation({
    mutationFn: async () => {
      const latStr = form.latitude.trim();
      const lngStr = form.longitude.trim();
      const hasLat = latStr !== "";
      const hasLng = lngStr !== "";

      if (hasLat !== hasLng) {
        throw new Error("Provide both latitude and longitude, or leave both blank.");
      }

      const lat = hasLat ? Number(latStr) : null;
      const lng = hasLng ? Number(lngStr) : null;
      if (hasLat && (!Number.isFinite(lat) || !Number.isFinite(lng) || lat! < -90 || lat! > 90 || lng! < -180 || lng! > 180)) {
        throw new Error("Enter valid latitude (-90..90) and longitude (-180..180).");
      }

      if (!form.line1.trim() && !form.placeName.trim() && !hasLat) {
        throw new Error("Enter a street address or GPS coordinates.");
      }

      const payload: CrmAddressInput = {
        label: form.label.trim() || "Home",
        line1: form.line1.trim(),
        line2: form.line2.trim(),
        city: form.city.trim(),
        state: form.state.trim(),
        postalCode: form.postalCode.trim(),
        country: form.country.trim() || "IN",
        location:
          hasLat || form.placeName.trim()
            ? {
                latitude: lat,
                longitude: lng,
                placeName: form.placeName.trim() || null,
              }
            : null,
        isDefault: form.isDefault,
      };

      if (editingId) {
        return onUpdate(editingId, payload);
      }
      return onAdd(payload);
    },
    onSuccess: async () => {
      setError(null);
      setShowForm(false);
      setEditingId(null);
      setForm(emptyForm(false));
      await invalidate();
    },
    onError: (err: any) => {
      setError(err?.response?.data?.message || err?.message || "Failed to save address");
    },
  });

  const setDefaultMutation = useMutation({
    mutationFn: (addressId: string) => onSetDefault(addressId),
    onSuccess: invalidate,
  });

  const deleteMutation = useMutation({
    mutationFn: (addressId: string) => onDelete(addressId),
    onSuccess: invalidate,
  });

  const handleMapsPaste = (value: string) => {
    setForm((prev) => {
      const parsed = parseCoordinatesFromInput(value);
      if (!parsed) return { ...prev, mapsInput: value };
      return {
        ...prev,
        mapsInput: value,
        latitude: String(parsed.latitude),
        longitude: String(parsed.longitude),
      };
    });
  };

  return (
    <div className="space-y-2 pt-3 border-t border-gray-100 dark:border-gray-800">
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium text-muted-foreground flex items-center gap-1.5">
          <MapPin className="h-3.5 w-3.5" />
          {title} ({addresses.length})
        </span>
        {!showForm && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-7 px-2 text-xs"
            onClick={() => {
              setEditingId(null);
              setForm(emptyForm(addresses.length === 0));
              setError(null);
              setShowForm(true);
            }}
          >
            <Plus className="h-3.5 w-3.5 mr-1" />
            Add Address
          </Button>
        )}
      </div>

      {addresses.length === 0 && !showForm && (
        <p className="text-xs text-muted-foreground italic">
          No saved addresses yet. Add a postal address or GPS location.
        </p>
      )}

      {addresses.length > 0 && (
        <div className="space-y-2">
          {addresses.map((addr) => {
            const addrId = addr._id || "";
            const hasCoords =
              typeof addr.location?.latitude === "number" &&
              typeof addr.location?.longitude === "number";
            const formatted = formatCustomerAddress(addr);

            return (
              <div
                key={addrId || formatted}
                className="rounded-lg border border-border bg-card/60 p-2.5 text-xs space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="font-semibold text-foreground">{addr.label || "Home"}</span>
                    {addr.isDefault && (
                      <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300">
                        <Star className="h-2.5 w-2.5 fill-current" />
                        Default
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-1">
                    {!addr.isDefault && addrId && (
                      <button
                        type="button"
                        onClick={() => setDefaultMutation.mutate(addrId)}
                        disabled={setDefaultMutation.isPending}
                        className="text-[11px] text-primary hover:underline px-1"
                        title="Set as default address"
                      >
                        Set default
                      </button>
                    )}
                    {addrId && (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingId(addrId);
                            setForm(formFromAddress(addr));
                            setError(null);
                            setShowForm(true);
                          }}
                          className="p-1 text-muted-foreground hover:text-foreground"
                          title="Edit address"
                        >
                          <Pencil className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteMutation.mutate(addrId)}
                          disabled={deleteMutation.isPending}
                          className="p-1 text-muted-foreground hover:text-destructive"
                          title="Delete address"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </>
                    )}
                  </div>
                </div>

                {formatted && <p className="text-muted-foreground leading-relaxed">{formatted}</p>}

                {hasCoords && (
                  <div className="flex items-center justify-between pt-0.5">
                    <span className="text-[11px] text-muted-foreground">
                      GPS: {addr.location!.latitude!.toFixed(5)}, {addr.location!.longitude!.toFixed(5)}
                    </span>
                    <a
                      href={buildGoogleMapsUrl(addr.location!.latitude!, addr.location!.longitude!)}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-[11px] text-primary hover:underline"
                    >
                      Open in Maps
                      <ExternalLink className="h-2.5 w-2.5" />
                    </a>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {showForm && (
        <div className="rounded-lg border border-border bg-muted/30 p-3 space-y-2.5 text-xs">
          <div className="flex items-center justify-between">
            <span className="font-semibold">{editingId ? "Edit Address" : "New Address"}</span>
            <button
              type="button"
              onClick={() => {
                setShowForm(false);
                setEditingId(null);
                setError(null);
              }}
              className="text-muted-foreground hover:text-foreground"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="flex flex-wrap gap-1">
            {PRESET_LABELS.map((lbl) => (
              <button
                key={lbl}
                type="button"
                onClick={() => setForm((p) => ({ ...p, label: lbl }))}
                className={`rounded-full px-2 py-0.5 text-[11px] border ${
                  form.label === lbl
                    ? "bg-primary text-primary-foreground border-primary"
                    : "bg-background text-muted-foreground border-border"
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>

          <Input
            placeholder="Label (e.g. Home, Office)"
            value={form.label}
            onChange={(e) => setForm((p) => ({ ...p, label: e.target.value }))}
            className="h-8 text-xs"
          />
          <Input
            placeholder="Address Line 1 (House / Flat / Street)"
            value={form.line1}
            onChange={(e) => setForm((p) => ({ ...p, line1: e.target.value }))}
            className="h-8 text-xs"
          />
          <Input
            placeholder="Address Line 2 / Landmark (optional)"
            value={form.line2}
            onChange={(e) => setForm((p) => ({ ...p, line2: e.target.value }))}
            className="h-8 text-xs"
          />
          <div className="grid grid-cols-3 gap-1.5">
            <Input
              placeholder="City"
              value={form.city}
              onChange={(e) => setForm((p) => ({ ...p, city: e.target.value }))}
              className="h-8 text-xs"
            />
            <Input
              placeholder="State"
              value={form.state}
              onChange={(e) => setForm((p) => ({ ...p, state: e.target.value }))}
              className="h-8 text-xs"
            />
            <Input
              placeholder="PIN / Zip"
              value={form.postalCode}
              onChange={(e) => setForm((p) => ({ ...p, postalCode: e.target.value }))}
              className="h-8 text-xs"
            />
          </div>

          <div className="pt-1 border-t border-border/60 space-y-1.5">
            <span className="text-[11px] font-medium text-muted-foreground block">
              Location Pin (optional)
            </span>
            <Input
              placeholder="Paste Google Maps URL or 'lat, lng' to auto-fill"
              value={form.mapsInput}
              onChange={(e) => handleMapsPaste(e.target.value)}
              className="h-8 text-xs"
            />
            <div className="grid grid-cols-2 gap-1.5">
              <Input
                placeholder="Latitude"
                value={form.latitude}
                onChange={(e) => setForm((p) => ({ ...p, latitude: e.target.value }))}
                className="h-8 text-xs"
              />
              <Input
                placeholder="Longitude"
                value={form.longitude}
                onChange={(e) => setForm((p) => ({ ...p, longitude: e.target.value }))}
                className="h-8 text-xs"
              />
            </div>
            <Input
              placeholder="Place / Building Name (optional)"
              value={form.placeName}
              onChange={(e) => setForm((p) => ({ ...p, placeName: e.target.value }))}
              className="h-8 text-xs"
            />
          </div>

          <label className="flex items-center gap-2 text-xs cursor-pointer select-none">
            <input
              type="checkbox"
              checked={form.isDefault}
              onChange={(e) => setForm((p) => ({ ...p, isDefault: e.target.checked }))}
            />
            <span>Set as default address</span>
          </label>

          {error && <p className="text-[11px] text-destructive">{error}</p>}

          <div className="flex justify-end gap-1.5">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-7 text-xs"
              onClick={() => {
                setShowForm(false);
                setEditingId(null);
              }}
            >
              Cancel
            </Button>
            <Button
              type="button"
              size="sm"
              className="h-7 text-xs"
              disabled={saveMutation.isPending}
              onClick={() => saveMutation.mutate()}
            >
              <Check className="h-3.5 w-3.5 mr-1" />
              {saveMutation.isPending ? "Saving..." : "Save Address"}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
