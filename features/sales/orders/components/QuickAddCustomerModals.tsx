"use client";

import type { FormEvent } from "react";
import { AlertCircle, Building2, Loader2, User, X } from "lucide-react";
import { PhoneInput } from "components/ui/phone-input";
import type { ContactRecord } from "features/contacts/contact.types";

interface QuickAddCompanyModalProps {
  contactList: ContactRecord[];
  quickCompanyName: string;
  onQuickCompanyNameChange: (val: string) => void;
  quickCompanyIndustry: string;
  onQuickCompanyIndustryChange: (val: string) => void;
  quickCompanyDomain: string;
  onQuickCompanyDomainChange: (val: string) => void;
  quickCompanyWebsite: string;
  onQuickCompanyWebsiteChange: (val: string) => void;
  quickCompanyError: string;
  isCreatingCompany: boolean;
  onClose: () => void;
  onSubmit: (e: FormEvent) => void;
}

export function QuickAddCompanyModal({
  contactList,
  quickCompanyName,
  onQuickCompanyNameChange,
  quickCompanyIndustry,
  onQuickCompanyIndustryChange,
  quickCompanyDomain,
  onQuickCompanyDomainChange,
  quickCompanyWebsite,
  onQuickCompanyWebsiteChange,
  quickCompanyError,
  isCreatingCompany,
  onClose,
  onSubmit,
}: QuickAddCompanyModalProps) {
  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-in fade-in duration-150">
      <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-xl w-full max-w-md p-6 border border-slate-200 dark:border-slate-800 space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
          <h3 className="font-bold text-slate-900 dark:text-white flex items-center gap-2 text-base">
            <Building2 className="w-5 h-5 text-indigo-600" />
            Quick Add Company
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {quickCompanyError && (
          <div className="p-3 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 text-xs rounded-lg flex items-center gap-1.5">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{quickCompanyError}</span>
          </div>
        )}

        {contactList.some((c) => c.company && c.company.trim()) && (
          <div className="p-2.5 bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-100 dark:border-indigo-900/40 rounded-lg">
            <label className="block text-[11px] font-semibold text-indigo-900 dark:text-indigo-300 mb-1">
              Autofill from Contact&apos;s company name:
            </label>
            <select
              onChange={(e) => {
                if (e.target.value) onQuickCompanyNameChange(e.target.value);
              }}
              className="w-full text-xs px-2.5 py-1.5 rounded border border-indigo-200 dark:border-indigo-800 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200"
            >
              <option value="">Select a contact company...</option>
              {Array.from(
                new Set(contactList.map((c) => c.company?.trim()).filter(Boolean) as string[]),
              ).map((comp: string) => (
                <option key={comp} value={comp}>
                  {comp}
                </option>
              ))}
            </select>
          </div>
        )}

        <form onSubmit={onSubmit} className="space-y-3 pt-1">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Company Name <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              required
              placeholder="e.g., Acme Global Ltd."
              value={quickCompanyName}
              onChange={(e) => onQuickCompanyNameChange(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-lg text-sm bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-indigo-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Industry (Optional)
            </label>
            <input
              type="text"
              placeholder="e.g., Retail, Manufacturing"
              value={quickCompanyIndustry}
              onChange={(e) => onQuickCompanyIndustryChange(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-lg text-sm bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-indigo-500 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Domain
              </label>
              <input
                type="text"
                placeholder="acme.com"
                value={quickCompanyDomain}
                onChange={(e) => onQuickCompanyDomainChange(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-lg text-sm bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-indigo-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Website
              </label>
              <input
                type="text"
                placeholder="https://acme.com"
                value={quickCompanyWebsite}
                onChange={(e) => onQuickCompanyWebsiteChange(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-lg text-sm bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-indigo-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-1.5 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 text-xs font-medium rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isCreatingCompany}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 bg-indigo-600 text-white text-xs font-medium rounded-lg hover:bg-indigo-700 transition disabled:opacity-50"
            >
              {isCreatingCompany ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  Saving...
                </>
              ) : (
                "Save & Select"
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface QuickAddPersonModalProps {
  contactList: ContactRecord[];
  quickPersonFirstName: string;
  onQuickPersonFirstNameChange: (val: string) => void;
  quickPersonLastName: string;
  onQuickPersonLastNameChange: (val: string) => void;
  quickPersonEmail: string;
  onQuickPersonEmailChange: (val: string) => void;
  quickPersonPhone: string;
  quickPersonCountryCode: string;
  quickPersonDialCode: string;
  onQuickPersonPhoneChange: (next: { phone: string; countryCode: string; dialCode: string }) => void;
  quickPersonError: string;
  isCreatingPerson: boolean;
  onClose: () => void;
  onSubmit: (e: FormEvent) => void;
}

export function QuickAddPersonModal({
  contactList,
  quickPersonFirstName,
  onQuickPersonFirstNameChange,
  quickPersonLastName,
  onQuickPersonLastNameChange,
  quickPersonEmail,
  onQuickPersonEmailChange,
  quickPersonPhone,
  quickPersonCountryCode,
  quickPersonDialCode,
  onQuickPersonPhoneChange,
  quickPersonError,
  isCreatingPerson,
  onClose,
  onSubmit,
}: QuickAddPersonModalProps) {
  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-in fade-in duration-150">
      <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-xl w-full max-w-md p-6 border border-slate-200 dark:border-slate-800 space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
          <h3 className="font-bold text-slate-900 dark:text-white flex items-center gap-2 text-base">
            <User className="w-5 h-5 text-indigo-600" />
            Quick Add Person
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {quickPersonError && (
          <div className="p-3 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 text-xs rounded-lg flex items-center gap-1.5">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{quickPersonError}</span>
          </div>
        )}

        {contactList.length > 0 && (
          <div className="p-2.5 bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-100 dark:border-indigo-900/40 rounded-lg">
            <label className="block text-[11px] font-semibold text-indigo-900 dark:text-indigo-300 mb-1">
              Autofill from WhatsApp Contact (optional):
            </label>
            <select
              onChange={(e) => {
                const found = contactList.find((c) => c._id === e.target.value);
                if (found) {
                  const parts = (found.displayName || "").trim().split(" ");
                  onQuickPersonFirstNameChange(parts[0] || "");
                  onQuickPersonLastNameChange(parts.slice(1).join(" ") || "");
                  onQuickPersonPhoneChange({
                    phone: found.phoneNumberE164 || found.phoneNumber || "",
                    countryCode: quickPersonCountryCode,
                    dialCode: quickPersonDialCode,
                  });
                  onQuickPersonEmailChange(found.email || "");
                }
              }}
              className="w-full text-xs px-2.5 py-1.5 rounded border border-indigo-200 dark:border-indigo-800 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200"
            >
              <option value="">Select a contact...</option>
              {contactList.map((c) => (
                <option key={c._id} value={c._id}>
                  {c.displayName || c.phoneNumberE164} {c.company ? `(${c.company})` : ""}
                </option>
              ))}
            </select>
          </div>
        )}

        <form onSubmit={onSubmit} className="space-y-3 pt-1">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                First Name <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                required
                placeholder="e.g., Rahul"
                value={quickPersonFirstName}
                onChange={(e) => onQuickPersonFirstNameChange(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-lg text-sm bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-indigo-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Last Name
              </label>
              <input
                type="text"
                placeholder="e.g., Sharma"
                value={quickPersonLastName}
                onChange={(e) => onQuickPersonLastNameChange(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-lg text-sm bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-indigo-500 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Email
            </label>
            <input
              type="email"
              placeholder="name@company.com"
              value={quickPersonEmail}
              onChange={(e) => onQuickPersonEmailChange(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-lg text-sm bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-indigo-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Phone Number
            </label>
            <PhoneInput
              countryCode={quickPersonCountryCode}
              dialCode={quickPersonDialCode}
              inputClassName="h-auto px-3 py-2 border-slate-300 dark:border-slate-700 rounded-lg text-sm bg-white dark:bg-slate-800"
              onChange={onQuickPersonPhoneChange}
              placeholder="98765 43210"
              selectClassName="h-auto px-2 py-2 border-slate-300 dark:border-slate-700 rounded-lg text-sm bg-white dark:bg-slate-800"
              value={quickPersonPhone}
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-1.5 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 text-xs font-medium rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isCreatingPerson}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 bg-indigo-600 text-white text-xs font-medium rounded-lg hover:bg-indigo-700 transition disabled:opacity-50"
            >
              {isCreatingPerson ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  Saving...
                </>
              ) : (
                "Save & Select"
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
