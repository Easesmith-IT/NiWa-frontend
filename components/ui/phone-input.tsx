"use client";

import React from "react";
import { cn } from "../../lib/utils";
import { Input } from "./input";

export interface CountryDialOption {
  countryCode: string;
  dialCode: string;
  label: string;
}

export const COUNTRY_DIAL_OPTIONS: CountryDialOption[] = [
  { countryCode: "IN", dialCode: "+91", label: "India" },
  { countryCode: "US", dialCode: "+1", label: "United States" },
  { countryCode: "GB", dialCode: "+44", label: "United Kingdom" },
  { countryCode: "AE", dialCode: "+971", label: "UAE" },
  { countryCode: "SG", dialCode: "+65", label: "Singapore" },
  { countryCode: "AU", dialCode: "+61", label: "Australia" },
  { countryCode: "CA", dialCode: "+1", label: "Canada" },
  { countryCode: "SA", dialCode: "+966", label: "Saudi Arabia" },
  { countryCode: "DE", dialCode: "+49", label: "Germany" },
  { countryCode: "FR", dialCode: "+33", label: "France" },
  { countryCode: "JP", dialCode: "+81", label: "Japan" },
  { countryCode: "MY", dialCode: "+60", label: "Malaysia" },
  { countryCode: "ID", dialCode: "+62", label: "Indonesia" },
  { countryCode: "BD", dialCode: "+880", label: "Bangladesh" },
  { countryCode: "NP", dialCode: "+977", label: "Nepal" },
  { countryCode: "LK", dialCode: "+94", label: "Sri Lanka" },
];

export const DEFAULT_COUNTRY_CODE = "IN";
export const DEFAULT_DIAL_CODE = "+91";

export const getDialCodeForCountry = (countryCode?: string | null): string => {
  const code = countryCode?.trim().toUpperCase();
  const match = COUNTRY_DIAL_OPTIONS.find((opt) => opt.countryCode === code);
  return match?.dialCode ?? DEFAULT_DIAL_CODE;
};

export const splitPhoneWithCountry = (
  rawPhone?: string | null,
  preferredCountryCode?: string | null,
  preferredDialCode?: string | null,
): { countryCode: string; dialCode: string; nationalNumber: string } => {
  const countryCode = preferredCountryCode?.trim().toUpperCase() || DEFAULT_COUNTRY_CODE;
  const dialCode = preferredDialCode?.trim() || getDialCodeForCountry(countryCode);
  const trimmed = (rawPhone ?? "").trim();

  if (!trimmed) {
    return { countryCode, dialCode, nationalNumber: "" };
  }

  if (trimmed.startsWith("+")) {
    const digits = trimmed.replace(/\D/g, "");
    const sortedByDialLength = [...COUNTRY_DIAL_OPTIONS].sort(
      (a, b) => b.dialCode.length - a.dialCode.length,
    );
    const preferredMatch = sortedByDialLength.find(
      (opt) =>
        opt.countryCode === countryCode &&
        digits.startsWith(opt.dialCode.replace(/\D/g, "")),
    );
    const matched =
      preferredMatch ||
      sortedByDialLength.find((opt) => digits.startsWith(opt.dialCode.replace(/\D/g, "")));

    if (matched) {
      const dialDigits = matched.dialCode.replace(/\D/g, "");
      return {
        countryCode: matched.countryCode,
        dialCode: matched.dialCode,
        nationalNumber: digits.slice(dialDigits.length),
      };
    }
  }

  return {
    countryCode,
    dialCode,
    nationalNumber: trimmed,
  };
};

export const formatPhoneSubmission = (
  phoneInput: string,
  countryCode = DEFAULT_COUNTRY_CODE,
  dialCode = DEFAULT_DIAL_CODE,
) => {
  const trimmed = phoneInput.trim();
  const effectiveCountry = countryCode.trim().toUpperCase() || DEFAULT_COUNTRY_CODE;
  const rawDialDigits = dialCode.replace(/\D/g, "");
  const effectiveDial = rawDialDigits ? `+${rawDialDigits}` : DEFAULT_DIAL_CODE;

  if (!trimmed) {
    return {
      countryCode: effectiveCountry,
      dialCode: effectiveDial,
      e164: "",
      waId: "",
    };
  }

  const digits = trimmed.replace(/\D/g, "");
  if (trimmed.startsWith("+")) {
    return {
      countryCode: effectiveCountry,
      dialCode: effectiveDial,
      e164: digits ? `+${digits}` : trimmed,
      waId: digits,
    };
  }

  const localDigits = digits.replace(/^0+/, "");
  const dialDigits = effectiveDial.replace(/\D/g, "");
  const combinedDigits =
    localDigits.startsWith(dialDigits) && localDigits.length > dialDigits.length + 5
      ? localDigits
      : `${dialDigits}${localDigits}`;

  return {
    countryCode: effectiveCountry,
    dialCode: effectiveDial,
    e164: combinedDigits ? `+${combinedDigits}` : "",
    waId: combinedDigits,
  };
};

export interface PhoneInputProps {
  value: string;
  countryCode?: string;
  dialCode?: string;
  onChange: (next: {
    phone: string;
    countryCode: string;
    dialCode: string;
    e164: string;
  }) => void;
  placeholder?: string;
  disabled?: boolean;
  required?: boolean;
  id?: string;
  className?: string;
  selectClassName?: string;
  inputClassName?: string;
}

export const PhoneInput: React.FC<PhoneInputProps> = ({
  value,
  countryCode = DEFAULT_COUNTRY_CODE,
  dialCode,
  onChange,
  placeholder = "98765 43210",
  disabled = false,
  required = false,
  id,
  className,
  selectClassName,
  inputClassName,
}) => {
  const effectiveCountry = countryCode.trim().toUpperCase() || DEFAULT_COUNTRY_CODE;
  const effectiveDial = dialCode?.trim() || getDialCodeForCountry(effectiveCountry);

  const handleCountryChange = (nextCountry: string) => {
    const nextDial = getDialCodeForCountry(nextCountry);
    const formatted = formatPhoneSubmission(value, nextCountry, nextDial);
    onChange({
      phone: value,
      countryCode: nextCountry,
      dialCode: nextDial,
      e164: formatted.e164,
    });
  };

  const handleNumberChange = (rawNext: string) => {
    if (rawNext.trim().startsWith("+")) {
      const split = splitPhoneWithCountry(rawNext, effectiveCountry, effectiveDial);
      const formatted = formatPhoneSubmission(split.nationalNumber, split.countryCode, split.dialCode);
      onChange({
        phone: split.nationalNumber,
        countryCode: split.countryCode,
        dialCode: split.dialCode,
        e164: formatted.e164,
      });
      return;
    }

    const formatted = formatPhoneSubmission(rawNext, effectiveCountry, effectiveDial);
    onChange({
      phone: rawNext,
      countryCode: effectiveCountry,
      dialCode: effectiveDial,
      e164: formatted.e164,
    });
  };

  return (
    <div className={cn("flex items-center gap-2", className)}>
      <select
        aria-label="Country code"
        className={cn(
          "h-9.5 shrink-0 rounded-md border border-input bg-surface px-2.5 text-sm text-foreground outline-none transition-colors focus:border-focus focus:ring-2 focus:ring-focus/15 disabled:cursor-not-allowed disabled:bg-surface-secondary disabled:text-foreground-disabled",
          selectClassName,
        )}
        disabled={disabled}
        onChange={(e) => handleCountryChange(e.target.value)}
        value={effectiveCountry}
      >
        {COUNTRY_DIAL_OPTIONS.map((opt) => (
          <option key={opt.countryCode} value={opt.countryCode}>
            {opt.countryCode} {opt.dialCode}
          </option>
        ))}
      </select>
      <Input
        className={cn("flex-1 tabular-nums", inputClassName)}
        disabled={disabled}
        id={id}
        inputMode="tel"
        onChange={(e) => handleNumberChange(e.target.value)}
        placeholder={placeholder}
        required={required}
        type="tel"
        value={value}
      />
    </div>
  );
};
