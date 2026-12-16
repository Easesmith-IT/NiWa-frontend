"use client";

import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { ChevronDown, ChevronUp, Loader2, MapPin, UserPlus, X } from "lucide-react";
import { createPerson } from "./people.api";
import type { CrmAddressInput, CrmPerson } from "../../lib/api/api-types";
import {
  DEFAULT_COUNTRY_CODE,
  DEFAULT_DIAL_CODE,
  PhoneInput,
  formatPhoneSubmission,
} from "../../components/ui/phone-input";
import { parseCoordinatesFromInput } from "../../lib/utils/google-maps-link";

const SOURCE_PRESETS = [
  "Walk-in",
  "WhatsApp",
  "Phone",
  "Referral",
  "Instagram",
  "Facebook",
  "Website",
  "Ads",
  "Other",
] as const;

const ADDRESS_LABELS = ["Home", "Work", "Other"] as const;

export interface AddCustomerModalProps {
  initialName?: string;
  initialPhone?: string;
  defaultSource?: string;
  onClose: () => void;
  onCreated: (person: CrmPerson) => void;
}

export function AddCustomerModal({
  initialName = "",
  initialPhone = "",
  defaultSource = "Walk-in",
  onClose,
  onCreated,
}: AddCustomerModalProps) {
  const [name, setName] = useState(initialName);
  const [phone, setPhone] = useState(initialPhone);
  const [countryCode, setCountryCode] = useState(DEFAULT_COUNTRY_CODE);
  const [dialCode, setDialCode] = useState(DEFAULT_DIAL_CODE);
  const [source, setSource] = useState(defaultSource);

  // Address (matches backend addressInputSchema)
  const [addrLabel, setAddrLabel] = useState<string>("Home");
  const [line1, setLine1] = useState("");
  const [line2, setLine2] = useState("");
  const [city, setCity] = useState("");
  const [state, setState] = useState("");
  const [postalCode, setPostalCode] = useState("");
  const [mapsInput, setMapsInput] = useState("");

  // Collapsible More Details
  const [showMore, setShowMore] = useState(false);
  const [email, setEmail] = useState("");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState<string | null>(null);

  const isPresetSource = (SOURCE_PRESETS as readonly string[]).includes(source);
  const selectSourceVal = !source ? "" : isPresetSource ? source : "Other";

  const createMut = useMutation({
    mutationFn: async () => {
      const trimmedName = name.trim();
      const trimmedPhone = phone.trim();
      if (!trimmedName) throw new Error("Customer name is required");
      if (!trimmedPhone) throw new Error("Phone number is required");

      const parts = trimmedName.split(/\s+/);
      const firstName = parts[0] || "";
      const lastName = parts.slice(1).join(" ") || "";
      const formatted = formatPhoneSubmission(trimmedPhone, countryCode, dialCode);
      if (!formatted.e164) throw new Error("Enter a valid phone number");

      const coords = parseCoordinatesFromInput(mapsInput);
      const hasAddressData =
        line1.trim() ||
        line2.trim() ||
        city.trim() ||
        state.trim() ||
        postalCode.trim() ||
        coords;

      const addresses: CrmAddressInput[] | undefined = hasAddressData
        ? [
            {
              label: addrLabel.trim() || "Home",
              line1: line1.trim() || undefined,
              line2: line2.trim() || undefined,
              city: city.trim() || undefined,
              state: state.trim() || undefined,
              postalCode: postalCode.trim() || undefined,
              country: "IN",
              location: coords
                ? { latitude: coords.latitude, longitude: coords.longitude }
                : null,
              isDefault: true,
            },
          ]
        : undefined;

      const trimmedEmail = email.trim();
      return createPerson({
        firstName,
        lastName,
        displayName: trimmedName,
        phones: [
          {
            phone: formatted.e164,
            countryCode: formatted.countryCode,
            dialCode: formatted.dialCode,
            label: "mobile",
            primary: true,
          },
        ],
        emails: trimmedEmail
          ? [{ email: trimmedEmail, label: "personal", primary: true }]
          : undefined,
        addresses: addresses as CrmPerson["addresses"],
        source: source.trim() || undefined,
        notes: notes.trim() || undefined,
        status: "ACTIVE",
      });
    },
    onSuccess: (person) => {
      setError(null);
      onCreated(person);
    },
    onError: (err: unknown) => {
      const msg =
        (err as { response?: { data?: { message?: string } }; message?: string })?.response?.data
          ?.message ||
        (err as { message?: string })?.message ||
        "Failed to create customer";
      setError(msg);
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    createMut.mutate();
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/75 backdrop-blur-sm p-3 sm:p-6 dark:bg-black/80">
      <div className="w-full max-w-lg max-h-[90vh] flex flex-col rounded-2xl bg-card border shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <UserPlus className="h-4 w-4" />
            </span>
            <div>
              <h3 className="text-base font-bold tracking-tight">Add Customer</h3>
              <p className="text-xs text-muted-foreground">Save customer details &amp; address</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="rounded-xl p-2 text-muted-foreground hover:bg-muted"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-5 space-y-4">
          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300">
              {error}
            </div>
          )}

          {/* Primary Info */}
          <div className="space-y-3">
            <div>
              <label className="block text-xs font-semibold text-foreground mb-1">
                Customer Name <span className="text-rose-500">*</span>
              </label>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Rahul Sharma"
                autoFocus
                className="w-full rounded-xl border px-3.5 py-2.5 text-sm bg-background font-medium"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-foreground mb-1">
                  Phone Number <span className="text-rose-500">*</span>
                </label>
                <PhoneInput
                  countryCode={countryCode}
                  dialCode={dialCode}
                  value={phone}
                  onChange={(next) => {
                    setPhone(next.phone);
                    setCountryCode(next.countryCode);
                    setDialCode(next.dialCode);
                  }}
                  placeholder="98765 43210"
                  inputClassName="h-auto rounded-xl border px-3 py-2.5 text-sm bg-background font-medium"
                  selectClassName="h-auto rounded-xl border px-2 py-2.5 text-sm bg-background font-medium"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-foreground mb-1">
                  Source (How they reached us)
                </label>
                <select
                  value={selectSourceVal}
                  onChange={(e) => {
                    const next = e.target.value;
                    setSource(next === "Other" ? (isPresetSource ? "" : source) : next);
                  }}
                  className="w-full rounded-xl border px-3 py-2.5 text-sm bg-background"
                >
                  <option value="">Select source...</option>
                  {SOURCE_PRESETS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {(selectSourceVal === "Other" || (source && !isPresetSource)) && (
              <input
                type="text"
                value={source}
                onChange={(e) => setSource(e.target.value)}
                placeholder="Specify custom source..."
                className="w-full rounded-xl border px-3.5 py-2 text-sm bg-background"
              />
            )}
          </div>

          {/* Address Section (Always Expanded) */}
          <div className="rounded-xl border bg-muted/20 p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-foreground">
                <MapPin className="h-3.5 w-3.5 text-primary" />
                Address (Optional)
              </div>
              <div className="inline-flex rounded-lg border bg-background p-0.5 text-[11px]">
                {ADDRESS_LABELS.map((lbl) => (
                  <button
                    key={lbl}
                    type="button"
                    onClick={() => setAddrLabel(lbl)}
                    className={`rounded-md px-2 py-0.5 font-semibold transition-colors ${
                      addrLabel === lbl
                        ? "bg-primary text-primary-foreground"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2.5">
              <input
                value={line1}
                onChange={(e) => setLine1(e.target.value)}
                placeholder="House / Flat No., Building, Street (Line 1)"
                className="w-full rounded-xl border px-3 py-2 text-sm bg-background"
              />
              <input
                value={line2}
                onChange={(e) => setLine2(e.target.value)}
                placeholder="Area, Colony, Landmark (Line 2)"
                className="w-full rounded-xl border px-3 py-2 text-sm bg-background"
              />
              <div className="grid grid-cols-3 gap-2">
                <input
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="City"
                  className="rounded-xl border px-3 py-2 text-sm bg-background"
                />
                <input
                  value={state}
                  onChange={(e) => setState(e.target.value)}
                  placeholder="State"
                  className="rounded-xl border px-3 py-2 text-sm bg-background"
                />
                <input
                  value={postalCode}
                  onChange={(e) => setPostalCode(e.target.value)}
                  placeholder="Pincode"
                  className="rounded-xl border px-3 py-2 text-sm bg-background"
                />
              </div>
              <input
                value={mapsInput}
                onChange={(e) => setMapsInput(e.target.value)}
                placeholder="Google Maps Link or Coordinates (e.g. 28.6139, 77.2090)"
                className="w-full rounded-xl border px-3 py-2 text-sm bg-background"
              />
            </div>
          </div>

          {/* Collapsible More Details */}
          <div className="rounded-xl border bg-background">
            <button
              type="button"
              onClick={() => setShowMore((v) => !v)}
              className="w-full flex items-center justify-between px-4 py-2.5 text-xs font-semibold text-muted-foreground hover:text-foreground"
            >
              <span>More Details (Email, Notes)</span>
              {showMore ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
            </button>
            {showMore && (
              <div className="px-4 pb-4 pt-1 space-y-2.5 border-t">
                <div>
                  <label className="block text-xs font-medium text-muted-foreground mb-1">
                    Email
                  </label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="customer@example.com"
                    className="w-full rounded-xl border px-3 py-2 text-sm bg-background"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-muted-foreground mb-1">
                    Notes
                  </label>
                  <textarea
                    rows={2}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Preferences, delivery instructions, etc."
                    className="w-full rounded-xl border px-3 py-2 text-sm bg-background resize-none"
                  />
                </div>
              </div>
            )}
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2 border-t">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border px-4 py-2.5 text-xs font-semibold hover:bg-muted"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!name.trim() || !phone.trim() || createMut.isPending}
              className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-5 py-2.5 text-xs font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-50"
            >
              {createMut.isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              {createMut.isPending ? "Saving..." : "Save & Select Customer"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
