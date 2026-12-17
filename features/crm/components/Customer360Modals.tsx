"use client";

import type { FormEvent } from "react";
import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Loader2, Plus, X } from "lucide-react";
import { CustomerAddressesSection } from "../../../components/crm/CustomerAddressesSection";
import { Button } from "../../../components/ui/button";
import { Input } from "../../../components/ui/input";
import {
  DEFAULT_COUNTRY_CODE,
  DEFAULT_DIAL_CODE,
  PhoneInput,
  splitPhoneWithCountry,
} from "../../../components/ui/phone-input";
import type { CrmAddressInput } from "../../../lib/api/api-types";
import { CUSTOMER_SOURCES, toDateInput } from "../customer-360.utils";

export function AddCustomerModal({
  onClose,
  onCreated,
  onCreateCustomer,
}: {
  onClose: () => void;
  onCreated: (personId: string) => void;
  onCreateCustomer: (input: {
    firstName: string;
    lastName: string;
    phone: string;
    phoneCountryCode: string;
    phoneDialCode: string;
    email: string;
    source: string;
    addressLine1: string;
    city: string;
  }) => Promise<string>;
}) {
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [phone, setPhone] = useState("");
  const [phoneCountryCode, setPhoneCountryCode] = useState(DEFAULT_COUNTRY_CODE);
  const [phoneDialCode, setPhoneDialCode] = useState(DEFAULT_DIAL_CODE);
  const [email, setEmail] = useState("");
  const [source, setSource] = useState("");
  const [addressLine1, setAddressLine1] = useState("");
  const [city, setCity] = useState("");
  const [error, setError] = useState("");

  const createMutation = useMutation({
    mutationFn: () =>
      onCreateCustomer({
        firstName,
        lastName,
        phone,
        phoneCountryCode,
        phoneDialCode,
        email,
        source,
        addressLine1,
        city,
      }),
    onSuccess: (personId) => onCreated(personId),
    onError: (err: any) =>
      setError(err?.response?.data?.message || err?.message || "Failed to add customer"),
  });

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setError("");
    if (!firstName.trim() && !lastName.trim()) {
      setError("Please enter the customer's name.");
      return;
    }
    createMutation.mutate();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
      <div className="w-full max-w-md rounded-2xl border border-[#E4E4E7] bg-white shadow-2xl dark:border-[#282B2E] dark:bg-[#17191B]">
        <div className="flex items-center justify-between border-b border-[#E4E4E7] p-4 dark:border-[#282B2E]">
          <div>
            <h3 className="text-sm font-semibold text-foreground">Add Customer</h3>
            <p className="text-[11px] text-muted-foreground">
              Creates customer profile &amp; WhatsApp contact in one step
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-muted-foreground hover:bg-[#F4F4F5] dark:hover:bg-[#25282B]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="space-y-3 p-4">
          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
              {error}
            </div>
          )}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-foreground">First Name *</label>
              <Input
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                placeholder="e.g. Riya"
                className="h-9 text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-foreground">Last Name</label>
              <Input
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                placeholder="e.g. Shah"
                className="h-9 text-xs"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-foreground">Phone / WhatsApp</label>
              <PhoneInput
                countryCode={phoneCountryCode}
                dialCode={phoneDialCode}
                inputClassName="h-9 text-xs"
                onChange={(next) => {
                  setPhone(next.phone);
                  setPhoneCountryCode(next.countryCode);
                  setPhoneDialCode(next.dialCode);
                }}
                placeholder="98765 43210"
                selectClassName="h-9 px-2 text-xs"
                value={phone}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-foreground">Email</label>
              <Input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="riya@example.com"
                className="h-9 text-xs"
              />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-foreground">
              How did they reach us? (Source)
            </label>
            <select
              value={(CUSTOMER_SOURCES as readonly string[]).includes(source) ? source : source ? "Other" : ""}
              onChange={(e) => setSource(e.target.value === "Other" ? "" : e.target.value)}
              className="h-9 w-full rounded-md border border-[#E4E4E7] bg-white px-2.5 text-xs text-foreground dark:border-[#303438] dark:bg-[#121416]"
            >
              <option value="">Select source...</option>
              {CUSTOMER_SOURCES.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-foreground">Address (Optional)</label>
              <Input
                value={addressLine1}
                onChange={(e) => setAddressLine1(e.target.value)}
                placeholder="Street / Area"
                className="h-9 text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-foreground">City</label>
              <Input
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="Mumbai"
                className="h-9 text-xs"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 border-t border-[#E4E4E7] pt-3 dark:border-[#282B2E]">
            <Button type="button" variant="outline" size="sm" onClick={onClose} className="text-xs">
              Cancel
            </Button>
            <Button
              type="submit"
              size="sm"
              disabled={createMutation.isPending}
              className="bg-[#176B4D] text-xs text-white hover:bg-[#12583F]"
            >
              {createMutation.isPending ? (
                <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
              ) : (
                <Plus className="mr-1.5 h-3.5 w-3.5" />
              )}
              Save Customer
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function EditCustomerModal({
  person,
  fallbackLastConnectedAt,
  onClose,
  onUpdated,
  onArchived,
  onSavePerson,
  onArchivePerson,
  onAddAddress,
  onUpdateAddress,
  onSetDefaultAddress,
  onDeleteAddress,
}: {
  person: any;
  fallbackLastConnectedAt?: string | null;
  onClose: () => void;
  onUpdated: () => void;
  onArchived?: () => void;
  onSavePerson: (input: {
    firstName: string;
    lastName: string;
    phone: string;
    phoneCountryCode: string;
    phoneDialCode: string;
    email: string;
    source: string;
    lastVisitAt: string;
    lastConnectedAt: string;
    notes: string;
  }) => Promise<unknown>;
  onArchivePerson: (personId: string) => Promise<unknown>;
  onAddAddress: (personId: string, addr: CrmAddressInput) => Promise<unknown>;
  onUpdateAddress: (personId: string, addressId: string, addr: Partial<CrmAddressInput>) => Promise<unknown>;
  onSetDefaultAddress: (personId: string, addressId: string) => Promise<unknown>;
  onDeleteAddress: (personId: string, addressId: string) => Promise<unknown>;
}) {
  const nameParts = (person.displayName || "").trim().split(/\s+/).filter(Boolean);
  const initialFirst = person.firstName?.trim() || nameParts[0] || "";
  const initialLast = person.lastName?.trim() || (nameParts.length > 1 ? nameParts.slice(1).join(" ") : "");
  const initialSource = person.source === "contact_conversion" ? "WhatsApp" : person.source || "";

  const [firstName, setFirstName] = useState(initialFirst);
  const [lastName, setLastName] = useState(initialLast);
  const initialSplit = splitPhoneWithCountry(
    person.phones?.[0]?.phone,
    person.phones?.[0]?.countryCode,
    person.phones?.[0]?.dialCode,
  );
  const [phone, setPhone] = useState(initialSplit.nationalNumber);
  const [phoneCountryCode, setPhoneCountryCode] = useState(initialSplit.countryCode);
  const [phoneDialCode, setPhoneDialCode] = useState(initialSplit.dialCode);
  const [email, setEmail] = useState(person.emails?.[0]?.email || "");
  const [source, setSource] = useState(initialSource);
  const [lastVisitAt, setLastVisitAt] = useState(toDateInput(person.lastVisitAt));
  const [lastConnectedAt, setLastConnectedAt] = useState(
    toDateInput(person.lastConnectedAt || fallbackLastConnectedAt),
  );
  const [notes, setNotes] = useState(person.notes || "");
  const [error, setError] = useState("");

  const todayStr = () => new Date().toISOString().slice(0, 10);
  const yesterdayStr = () => new Date(Date.now() - 86400000).toISOString().slice(0, 10);

  const isPresetSource = (CUSTOMER_SOURCES as readonly string[]).includes(source);
  const sourceSelectVal = !source ? "" : isPresetSource ? source : "Other";

  const updateMutation = useMutation({
    mutationFn: () =>
      onSavePerson({
        firstName,
        lastName,
        phone,
        phoneCountryCode,
        phoneDialCode,
        email,
        source,
        lastVisitAt,
        lastConnectedAt,
        notes,
      }),
    onSuccess: () => {
      onUpdated();
      onClose();
    },
    onError: (err: any) =>
      setError(err?.response?.data?.message || err?.message || "Failed to update customer"),
  });

  const archiveMutation = useMutation({
    mutationFn: () => onArchivePerson(person._id),
    onSuccess: () => {
      if (onArchived) onArchived();
      else {
        onUpdated();
        onClose();
      }
    },
    onError: (err: any) =>
      setError(err?.response?.data?.message || err?.message || "Failed to remove customer"),
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
      <div className="flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-[#E4E4E7] bg-white shadow-2xl dark:border-[#282B2E] dark:bg-[#17191B]">
        <div className="flex items-center justify-between border-b border-[#E4E4E7] p-4 dark:border-[#282B2E]">
          <div>
            <h3 className="text-sm font-semibold text-foreground">Edit Customer</h3>
            <p className="text-[11px] text-muted-foreground">
              Update name, phone, source, visit/connect dates, or address
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-muted-foreground hover:bg-[#F4F4F5] dark:hover:bg-[#25282B]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="flex-1 space-y-4 overflow-y-auto p-4">
          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
              {error}
            </div>
          )}
          <div className="rounded-xl border border-[#E4E4E7] bg-[#FAFAFA] p-3.5 space-y-3 dark:border-[#282B2E] dark:bg-[#121416]">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              1. Basic Details
            </p>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-foreground">First Name</label>
                <Input
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  placeholder="e.g. Kunal"
                  className="h-9 bg-white text-xs dark:bg-[#17191B]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-foreground">Last Name</label>
                <Input
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  placeholder="e.g. Singh"
                  className="h-9 bg-white text-xs dark:bg-[#17191B]"
                />
              </div>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-foreground">Phone / WhatsApp</label>
                <PhoneInput
                  countryCode={phoneCountryCode}
                  dialCode={phoneDialCode}
                  inputClassName="h-9 bg-white text-xs dark:bg-[#17191B]"
                  onChange={(next) => {
                    setPhone(next.phone);
                    setPhoneCountryCode(next.countryCode);
                    setPhoneDialCode(next.dialCode);
                  }}
                  placeholder="98765 43210"
                  selectClassName="h-9 bg-white px-2 text-xs dark:bg-[#17191B]"
                  value={phone}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-foreground">Email</label>
                <Input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@example.com"
                  className="h-9 bg-white text-xs dark:bg-[#17191B]"
                />
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-[#E4E4E7] bg-[#FAFAFA] p-3.5 space-y-3 dark:border-[#282B2E] dark:bg-[#121416]">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              2. Source &amp; Recent Activity
            </p>
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-foreground">How did they reach us?</label>
              <select
                value={sourceSelectVal}
                onChange={(e) => {
                  const next = e.target.value;
                  setSource(next === "Other" ? (isPresetSource ? "" : source) : next);
                }}
                className="h-9 w-full rounded-md border border-[#E4E4E7] bg-white px-2.5 text-xs text-foreground dark:border-[#303438] dark:bg-[#17191B]"
              >
                <option value="">Select source...</option>
                {CUSTOMER_SOURCES.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
              {(sourceSelectVal === "Other" || (source && !isPresetSource)) && (
                <Input
                  value={source}
                  onChange={(e) => setSource(e.target.value)}
                  placeholder="Type custom source..."
                  className="h-9 bg-white text-xs dark:bg-[#17191B]"
                />
              )}
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <div className="mb-1 flex items-center justify-between">
                  <label className="text-xs font-medium text-foreground">Last Visit</label>
                  <div className="flex items-center gap-1.5 text-[10px]">
                    <button
                      type="button"
                      onClick={() => setLastVisitAt(todayStr())}
                      className="rounded bg-[#EDF8F3] px-1.5 py-0.5 font-semibold text-[#176B4D]"
                    >
                      Today
                    </button>
                    <button
                      type="button"
                      onClick={() => setLastVisitAt(yesterdayStr())}
                      className="rounded bg-white px-1.5 py-0.5 font-medium text-muted-foreground border border-[#E4E4E7] dark:bg-[#17191B] dark:border-[#303438]"
                    >
                      Yesterday
                    </button>
                    {lastVisitAt && (
                      <button
                        type="button"
                        onClick={() => setLastVisitAt("")}
                        className="text-muted-foreground hover:text-foreground"
                      >
                        Clear
                      </button>
                    )}
                  </div>
                </div>
                <Input
                  type="date"
                  value={lastVisitAt}
                  onChange={(e) => setLastVisitAt(e.target.value)}
                  className="h-9 bg-white text-xs dark:bg-[#17191B]"
                />
              </div>
              <div>
                <div className="mb-1 flex items-center justify-between">
                  <label className="text-xs font-medium text-foreground">Last Message / Call</label>
                  <div className="flex items-center gap-1.5 text-[10px]">
                    <button
                      type="button"
                      onClick={() => setLastConnectedAt(todayStr())}
                      className="rounded bg-[#EDF8F3] px-1.5 py-0.5 font-semibold text-[#176B4D]"
                    >
                      Today
                    </button>
                    <button
                      type="button"
                      onClick={() => setLastConnectedAt(yesterdayStr())}
                      className="rounded bg-white px-1.5 py-0.5 font-medium text-muted-foreground border border-[#E4E4E7] dark:bg-[#17191B] dark:border-[#303438]"
                    >
                      Yesterday
                    </button>
                    {lastConnectedAt && (
                      <button
                        type="button"
                        onClick={() => setLastConnectedAt("")}
                        className="text-muted-foreground hover:text-foreground"
                      >
                        Clear
                      </button>
                    )}
                  </div>
                </div>
                <Input
                  type="date"
                  value={lastConnectedAt}
                  onChange={(e) => setLastConnectedAt(e.target.value)}
                  className="h-9 bg-white text-xs dark:bg-[#17191B]"
                />
              </div>
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-foreground">Notes</label>
            <Input
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Prefers evening pickup"
              className="h-9 text-xs"
            />
          </div>
          <div className="border-t border-[#E4E4E7] pt-3 dark:border-[#282B2E]">
            <CustomerAddressesSection
              addresses={person.addresses || []}
              onAdd={async (addr) => {
                await onAddAddress(person._id, addr);
                onUpdated();
              }}
              onUpdate={async (addressId, addr) => {
                await onUpdateAddress(person._id, addressId, addr);
                onUpdated();
              }}
              onSetDefault={async (addressId) => {
                await onSetDefaultAddress(person._id, addressId);
                onUpdated();
              }}
              onDelete={async (addressId) => {
                await onDeleteAddress(person._id, addressId);
                onUpdated();
              }}
            />
          </div>
        </div>
        <div className="flex items-center justify-between border-t border-[#E4E4E7] p-4 dark:border-[#282B2E]">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={archiveMutation.isPending}
            onClick={() => {
              if (window.confirm(`Remove ${person.displayName || "this customer"}?`)) {
                archiveMutation.mutate();
              }
            }}
            className="text-xs text-red-600 hover:bg-red-50 hover:text-red-700"
          >
            Remove Customer
          </Button>
          <div className="flex gap-2">
            <Button type="button" variant="outline" size="sm" onClick={onClose} className="text-xs">
              Cancel
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={updateMutation.isPending}
              onClick={() => updateMutation.mutate()}
              className="bg-[#176B4D] text-xs text-white hover:bg-[#12583F]"
            >
              {updateMutation.isPending && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />}
              Save Changes
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

export function EditCompanyModal({
  company,
  onClose,
  onUpdated,
  onArchived,
  onSaveCompany,
  onArchiveCompany,
}: {
  company: any;
  onClose: () => void;
  onUpdated: () => void;
  onArchived?: () => void;
  onSaveCompany: (
    companyId: string,
    payload: {
      name: string;
      primaryPhone: string | null;
      primaryEmail: string | null;
      industry: string;
      city: string | null;
      address: string | null;
      notes: string | null;
    },
  ) => Promise<unknown>;
  onArchiveCompany: (companyId: string) => Promise<unknown>;
}) {
  const [name, setName] = useState(company.name || "");
  const [phone, setPhone] = useState(company.primaryPhone || "");
  const [email, setEmail] = useState(company.primaryEmail || "");
  const [industry, setIndustry] = useState(company.industry || "");
  const [city, setCity] = useState(company.city || "");
  const [address, setAddress] = useState(company.address || "");
  const [notes, setNotes] = useState(company.notes || "");
  const [error, setError] = useState("");

  const updateMutation = useMutation({
    mutationFn: () =>
      onSaveCompany(company._id, {
        name: name.trim(),
        primaryPhone: phone.trim() || null,
        primaryEmail: email.trim() || null,
        industry: industry.trim(),
        city: city.trim() || null,
        address: address.trim() || null,
        notes: notes.trim() || null,
      }),
    onSuccess: () => {
      onUpdated();
      onClose();
    },
    onError: (err: any) =>
      setError(err?.response?.data?.message || err?.message || "Failed to update company"),
  });

  const archiveMutation = useMutation({
    mutationFn: () => onArchiveCompany(company._id),
    onSuccess: () => {
      if (onArchived) onArchived();
      else {
        onUpdated();
        onClose();
      }
    },
    onError: (err: any) =>
      setError(err?.response?.data?.message || err?.message || "Failed to remove company"),
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
      <div className="w-full max-w-md rounded-2xl border border-[#E4E4E7] bg-white shadow-2xl dark:border-[#282B2E] dark:bg-[#17191B]">
        <div className="flex items-center justify-between border-b border-[#E4E4E7] p-4 dark:border-[#282B2E]">
          <div>
            <h3 className="text-sm font-semibold text-foreground">Edit Company</h3>
            <p className="text-[11px] text-muted-foreground">
              Update business name, phone, email, and address
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-muted-foreground hover:bg-[#F4F4F5] dark:hover:bg-[#25282B]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="space-y-3 p-4">
          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
              {error}
            </div>
          )}
          <div>
            <label className="mb-1 block text-xs font-medium text-foreground">Company Name *</label>
            <Input value={name} onChange={(e) => setName(e.target.value)} className="h-9 text-xs" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-foreground">Phone</label>
              <Input value={phone} onChange={(e) => setPhone(e.target.value)} className="h-9 text-xs" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-foreground">Email</label>
              <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="h-9 text-xs" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-foreground">Business Type</label>
              <Input
                value={industry}
                onChange={(e) => setIndustry(e.target.value)}
                placeholder="e.g. Hotel, Retail"
                className="h-9 text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-foreground">City</label>
              <Input value={city} onChange={(e) => setCity(e.target.value)} className="h-9 text-xs" />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-foreground">Address</label>
            <Input value={address} onChange={(e) => setAddress(e.target.value)} className="h-9 text-xs" />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-foreground">Notes</label>
            <Input value={notes} onChange={(e) => setNotes(e.target.value)} className="h-9 text-xs" />
          </div>
        </div>
        <div className="flex items-center justify-between border-t border-[#E4E4E7] p-4 dark:border-[#282B2E]">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={archiveMutation.isPending}
            onClick={() => {
              if (window.confirm(`Remove ${company.name || "this company"}?`)) {
                archiveMutation.mutate();
              }
            }}
            className="text-xs text-red-600 hover:bg-red-50 hover:text-red-700"
          >
            Remove Company
          </Button>
          <div className="flex gap-2">
            <Button type="button" variant="outline" size="sm" onClick={onClose} className="text-xs">
              Cancel
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={updateMutation.isPending || !name.trim()}
              onClick={() => updateMutation.mutate()}
              className="bg-[#176B4D] text-xs text-white hover:bg-[#12583F]"
            >
              {updateMutation.isPending && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />}
              Save Changes
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
