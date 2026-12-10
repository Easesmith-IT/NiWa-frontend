"use client";

import { useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { AxiosError } from "axios";
import { Instrument_Sans, Red_Hat_Text, Source_Code_Pro } from "next/font/google";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { z } from "zod";
import { Eye, EyeOff, Landmark, Mail, Network, Phone, Smartphone, Users } from "lucide-react";

import { login, requestLoginOtp, verifyLoginOtp, type LoginResponse } from "../../../features/auth";
import { setAccessToken } from "../../../lib/auth";
import { isValidWorkspaceId, setActiveWorkspaceId } from "../../../lib/workspace/workspace-state";

const redHatText = Red_Hat_Text({
  subsets: ["latin"],
  variable: "--font-stitch-display",
});

const instrumentSans = Instrument_Sans({
  subsets: ["latin"],
  variable: "--font-stitch-body",
});

const sourceCodePro = Source_Code_Pro({
  subsets: ["latin"],
  variable: "--font-stitch-mono",
});

const loginSchema = z.object({
  email: z.string().email("Please enter a valid email address."),
  password: z.string().min(8, "Password must be at least 8 characters."),
});

const INDIAN_PHONE_INPUT_REGEX = /^(?:\+?91)?[6-9]\d{9}$/;
const OTP_LENGTH = 6;

const extractErrorMessage = (error: unknown, fallback: string): string => {
  if (error instanceof AxiosError) {
    if (error.response?.data?.message) {
      return error.response.data.message;
    }
    if (!error.response || error.code === "ERR_NETWORK" || error.code === "ECONNREFUSED") {
      return "Cannot connect to the NiWa backend service. Please ensure the backend is running on port 4000.";
    }
    if (error.message) {
      return error.message;
    }
  }
  return fallback;
};

const formatMaskedPhone = (countryCode: string, rawPhone: string): string => {
  const digits = rawPhone.replace(/\D/g, "");
  const lastFour = digits.slice(-4);
  if (!lastFour) return `${countryCode} •••-••••`;
  return `${countryCode} (•••) •••-${lastFour}`;
};

type LoginValues = z.infer<typeof loginSchema>;
type AuthMode = "password" | "otp";

export default function LoginPage() {
  const router = useRouter();
  const [authMode, setAuthMode] = useState<AuthMode>("password");
  const [showPassword, setShowPassword] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [countryCode, setCountryCode] = useState("+91");
  const [phoneInput, setPhoneInput] = useState("");
  const [otpDigits, setOtpDigits] = useState<string[]>(Array(OTP_LENGTH).fill(""));
  const [otpSent, setOtpSent] = useState(false);
  const [otpLoading, setOtpLoading] = useState(false);
  const [resendSeconds, setResendSeconds] = useState(0);
  const otpInputRefs = useRef<Array<HTMLInputElement | null>>([]);

  useEffect(() => {
    if (resendSeconds <= 0) return;
    const timer = setInterval(() => {
      setResendSeconds((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [resendSeconds]);

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: "admin@niwa.local",
      password: "ChangeMe123!",
    },
  });

  const handleFillDemo = () => {
    setValue("email", "admin@niwa.local", { shouldValidate: true });
    setValue("password", "ChangeMe123!", { shouldValidate: true });
    setSubmitError(null);
  };

  const completeSession = (data: LoginResponse) => {
    const token = data.accessToken ?? data.token ?? "";
    setAccessToken(token);

    const serverWorkspaceId = data.activeWorkspaceId || data.activeMembership?.workspaceId;
    if (serverWorkspaceId && isValidWorkspaceId(serverWorkspaceId)) {
      setActiveWorkspaceId(serverWorkspaceId);
    }

    const nextParam = new URLSearchParams(window.location.search).get("next");
    const role = data.user?.platformRole;
    if (role === "SUPER_ADMIN" || role === "SUB_ADMIN") {
      router.push(nextParam || "/admin");
    } else {
      router.push(nextParam || "/");
    }
  };

  const onSubmit = async (values: LoginValues) => {
    try {
      setSubmitError(null);
      const data = await login(values);
      completeSession(data);
    } catch (error) {
      setSubmitError(extractErrorMessage(error, "Login failed. Check your credentials."));
    }
  };

  const resolveCleanedPhone = (): string => {
    const digits = phoneInput.replace(/[\s()-]/g, "");
    if (digits.startsWith("+") || (digits.startsWith("91") && digits.length === 12)) {
      return digits;
    }
    return `${countryCode.replace("+", "")}${digits}`;
  };

  const handleRequestOtp = async () => {
    const cleaned = resolveCleanedPhone();
    if (!INDIAN_PHONE_INPUT_REGEX.test(cleaned)) {
      setSubmitError("Enter a valid 10-digit Indian mobile number (or 12 digits starting with 91).");
      return;
    }

    try {
      setSubmitError(null);
      setOtpLoading(true);
      await requestLoginOtp({ phone: cleaned });
      setOtpDigits(Array(OTP_LENGTH).fill(""));
      setOtpSent(true);
      setResendSeconds(30);
    } catch (error) {
      setSubmitError(extractErrorMessage(error, "Failed to send OTP. Please try again."));
    } finally {
      setOtpLoading(false);
    }
  };

  const handleOtpDigitChange = (index: number, rawValue: string) => {
    const digitsOnly = rawValue.replace(/\D/g, "");
    if (digitsOnly.length > 1) {
      const next = Array(OTP_LENGTH).fill("");
      digitsOnly.slice(0, OTP_LENGTH).split("").forEach((d, i) => {
        next[i] = d;
      });
      setOtpDigits(next);
      const focusIdx = Math.min(digitsOnly.length, OTP_LENGTH - 1);
      otpInputRefs.current[focusIdx]?.focus();
      return;
    }

    const next = [...otpDigits];
    next[index] = digitsOnly;
    setOtpDigits(next);
    if (digitsOnly && index < OTP_LENGTH - 1) {
      otpInputRefs.current[index + 1]?.focus();
    }
  };

  const handleOtpKeyDown = (index: number, event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Backspace" && !otpDigits[index] && index > 0) {
      otpInputRefs.current[index - 1]?.focus();
    }
  };

  const handleVerifyOtp = async (event: React.FormEvent) => {
    event.preventDefault();
    const cleanedPhone = resolveCleanedPhone();
    const trimmedOtp = otpDigits.join("").trim();

    if (!/^\d{6}$/.test(trimmedOtp)) {
      setSubmitError("Please enter the 6-digit OTP sent to your phone.");
      return;
    }

    try {
      setSubmitError(null);
      setOtpLoading(true);
      const data = await verifyLoginOtp({ phone: cleanedPhone, otp: trimmedOtp });
      completeSession(data);
    } catch (error) {
      setSubmitError(extractErrorMessage(error, "Invalid or expired OTP."));
    } finally {
      setOtpLoading(false);
    }
  };

  const inputClassName =
    "w-full bg-[#FFFFFF] dark:bg-[#0E0E0C] text-[#1B1C1A] dark:text-[#E4E2DE] placeholder:text-[#747686] dark:placeholder:text-[#8E90A0] border border-[#C4C5D7] dark:border-[#434655] rounded-[8px] px-3.5 py-3 text-[14px] leading-[20px] focus:border-[#1D4ED8] dark:focus:border-[#B7C4FF] focus:ring-2 focus:ring-[#1D4ED8]/20 dark:focus:ring-[#B7C4FF]/20 focus:outline-none transition-colors duration-[120ms] ease-out";

  const primaryButtonClassName =
    "w-full inline-flex items-center justify-center gap-2 bg-[#1D4ED8] dark:bg-[#B7C4FF] text-[#FFFFFF] dark:text-[#002682] hover:bg-[#0037B0] dark:hover:bg-[#A4B2F1] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8] active:opacity-95 disabled:opacity-60 disabled:cursor-not-allowed px-6 py-3 rounded-[8px] text-[14px] leading-[20px] font-semibold shadow-sm transition-colors duration-[120ms] ease-out";

  return (
    <main
      className={`${redHatText.variable} ${instrumentSans.variable} ${sourceCodePro.variable} grid grid-cols-1 lg:grid-cols-2 min-h-screen w-full bg-[#FBF9F5] dark:bg-[#131412] text-[#1B1C1A] dark:text-[#E4E2DE] font-[family-name:var(--font-stitch-body)] antialiased`}
    >
      {/* Left Column: Centered, Cardless SaaS Auth Stack */}
      <section className="flex flex-col items-center justify-center p-8 lg:p-16">
        <div className="w-full max-w-sm flex flex-col items-center gap-8">
          {/* Centered NiWa Logo & Heading */}
          <div className="flex flex-col items-center gap-4 text-center w-full">
            <Image
              alt="NiWa"
              className="h-9 w-auto object-contain"
              height={36}
              priority
              src="/niwa-logo.png"
              unoptimized
              width={156}
            />
            <h1 className="font-[family-name:var(--font-stitch-display)] text-[28px] leading-[34px] tracking-[-0.25px] lg:text-[36px] lg:leading-[42px] lg:tracking-[-0.5px] font-bold text-[#1B1C1A] dark:text-[#E4E2DE] text-balance">
              Sign in to NiWa
            </h1>

            {authMode === "otp" && otpSent ? (
              <div className="flex flex-wrap items-center justify-center gap-2">
                <p className="text-[14px] leading-[20px] text-[#434655] dark:text-[#C4C5D7] tabular-nums">
                  Code sent to {formatMaskedPhone(countryCode, phoneInput)}
                </p>
                <button
                  className="text-[12px] leading-[16px] tracking-[0.2px] font-semibold text-[#1D4ED8] dark:text-[#B7C4FF] hover:text-[#0037B0] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8] rounded-[4px] transition-colors duration-[120ms] ease-out"
                  onClick={() => {
                    setOtpSent(false);
                    setOtpDigits(Array(OTP_LENGTH).fill(""));
                    setSubmitError(null);
                  }}
                  type="button"
                >
                  Edit number
                </button>
              </div>
            ) : null}
          </div>

          {/* Equally Visible Email / Phone Tabs */}
          {!(authMode === "otp" && otpSent) ? (
            <div
              aria-label="Sign in method"
              className="w-full grid grid-cols-2 gap-1 p-1 bg-[#EFEEEA] dark:bg-[#1F201E] rounded-[12px] border border-[#C4C5D7]/60 dark:border-[#434655]"
              role="tablist"
            >
              <button
                aria-selected={authMode === "password"}
                className={`w-full inline-flex items-center justify-center gap-2 py-2 px-3 rounded-[8px] text-[14px] leading-[20px] font-semibold transition-colors duration-[120ms] ease-out ${
                  authMode === "password"
                    ? "bg-[#FFFFFF] dark:bg-[#0E0E0C] text-[#1B1C1A] dark:text-[#E4E2DE] border border-[#C4C5D7]/50 dark:border-[#434655] shadow-sm"
                    : "text-[#434655] dark:text-[#C4C5D7] hover:text-[#1B1C1A] dark:hover:text-[#E4E2DE]"
                }`}
                onClick={() => {
                  setAuthMode("password");
                  setSubmitError(null);
                }}
                role="tab"
                type="button"
              >
                <Mail
                  aria-hidden="true"
                  className={`h-[17px] w-[17px] ${
                    authMode === "password" ? "text-[#1D4ED8] dark:text-[#B7C4FF]" : ""
                  }`}
                />
                <span>Email</span>
              </button>
              <button
                aria-selected={authMode === "otp"}
                className={`w-full inline-flex items-center justify-center gap-2 py-2 px-3 rounded-[8px] text-[14px] leading-[20px] font-semibold transition-colors duration-[120ms] ease-out ${
                  authMode === "otp"
                    ? "bg-[#FFFFFF] dark:bg-[#0E0E0C] text-[#1B1C1A] dark:text-[#E4E2DE] border border-[#C4C5D7]/50 dark:border-[#434655] shadow-sm"
                    : "text-[#434655] dark:text-[#C4C5D7] hover:text-[#1B1C1A] dark:hover:text-[#E4E2DE]"
                }`}
                onClick={() => {
                  setAuthMode("otp");
                  setSubmitError(null);
                }}
                role="tab"
                type="button"
              >
                <Smartphone
                  aria-hidden="true"
                  className={`h-[17px] w-[17px] ${
                    authMode === "otp" ? "text-[#1D4ED8] dark:text-[#B7C4FF]" : ""
                  }`}
                />
                <span>Phone</span>
              </button>
            </div>
          ) : null}

          {submitError ? (
            <div
              className="w-full rounded-[8px] border border-[#BA1A1A]/30 bg-[#FFDAD6] dark:bg-[#93000A] p-3 text-[13px] leading-[18px] font-medium text-[#93000A] dark:text-[#FFDAD6]"
              role="alert"
            >
              {submitError}
            </div>
          ) : null}

          {authMode === "password" ? (
            <div className="w-full flex flex-col gap-5">
              <form className="w-full flex flex-col gap-6" onSubmit={handleSubmit(onSubmit)}>
                {/* Work Email */}
                <label className="flex flex-col gap-2 w-full" htmlFor="work-email">
                  <span className="text-[12px] leading-[16px] tracking-[0.2px] font-semibold text-[#1B1C1A] dark:text-[#E4E2DE]">
                    Work email
                  </span>
                  <input
                    autoComplete="email"
                    className={inputClassName}
                    id="work-email"
                    inputMode="email"
                    placeholder="name@company.com"
                    type="email"
                    {...register("email")}
                  />
                  {errors.email ? (
                    <span className="text-[12px] text-[#BA1A1A] dark:text-[#FFB4AB]">
                      {errors.email.message}
                    </span>
                  ) : null}
                </label>

                {/* Password with Reveal Control */}
                <div className="flex flex-col gap-2 w-full">
                  <label
                    className="text-[12px] leading-[16px] tracking-[0.2px] font-semibold text-[#1B1C1A] dark:text-[#E4E2DE]"
                    htmlFor="password"
                  >
                    Password
                  </label>
                  <div className="relative flex items-center">
                    <input
                      autoComplete="current-password"
                      className={`${inputClassName} pr-11`}
                      id="password"
                      placeholder="Enter your password"
                      type={showPassword ? "text" : "password"}
                      {...register("password")}
                    />
                    <button
                      aria-label={showPassword ? "Hide password" : "Show password"}
                      aria-pressed={showPassword}
                      className="absolute right-2 inline-flex items-center justify-center w-8 h-8 rounded-[4px] text-[#434655] dark:text-[#C4C5D7] hover:text-[#1B1C1A] dark:hover:text-[#E4E2DE] hover:bg-[#EFEEEA] dark:hover:bg-[#1F201E] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#1D4ED8] transition-colors duration-[120ms] ease-out"
                      onClick={() => setShowPassword((prev) => !prev)}
                      type="button"
                    >
                      {showPassword ? (
                        <EyeOff className="h-[18px] w-[18px]" />
                      ) : (
                        <Eye className="h-[18px] w-[18px]" />
                      )}
                    </button>
                  </div>
                  {errors.password ? (
                    <span className="text-[12px] text-[#BA1A1A] dark:text-[#FFB4AB]">
                      {errors.password.message}
                    </span>
                  ) : null}
                </div>

                {/* Primary Cobalt Action */}
                <button className={primaryButtonClassName} disabled={isSubmitting} type="submit">
                  {isSubmitting ? "Signing in..." : "Sign in"}
                </button>
              </form>

              <div className="text-center">
                <button
                  className="text-[12px] leading-[16px] tracking-[0.2px] font-semibold text-[#1D4ED8] dark:text-[#B7C4FF] hover:underline"
                  onClick={handleFillDemo}
                  type="button"
                >
                  Fill default operator demo credentials
                </button>
              </div>
            </div>
          ) : !otpSent ? (
            <form
              className="w-full flex flex-col gap-6"
              onSubmit={(event) => {
                event.preventDefault();
                void handleRequestOtp();
              }}
            >
              {/* Country Calling Code & Phone Number */}
              <div className="flex flex-col gap-2 w-full">
                <span className="text-[12px] leading-[16px] tracking-[0.2px] font-semibold text-[#1B1C1A] dark:text-[#E4E2DE]">
                  Phone number
                </span>
                <div className="grid grid-cols-[112px_1fr] gap-2 items-stretch">
                  <label className="sr-only" htmlFor="country-code">
                    Country calling code
                  </label>
                  <select
                    aria-label="Country calling code"
                    className="w-full bg-[#FFFFFF] dark:bg-[#0E0E0C] text-[#1B1C1A] dark:text-[#E4E2DE] border border-[#C4C5D7] dark:border-[#434655] rounded-[8px] px-3 py-3 text-[14px] leading-[20px] tabular-nums focus:border-[#1D4ED8] dark:focus:border-[#B7C4FF] focus:ring-2 focus:ring-[#1D4ED8]/20 focus:outline-none transition-colors duration-[120ms] ease-out"
                    id="country-code"
                    name="countryCode"
                    onChange={(e) => setCountryCode(e.target.value)}
                    value={countryCode}
                  >
                    <option value="+91">IN +91</option>
                    <option value="+1">US +1</option>
                    <option value="+44">UK +44</option>
                    <option value="+61">AU +61</option>
                    <option value="+49">DE +49</option>
                    <option value="+33">FR +33</option>
                    <option value="+81">JP +81</option>
                  </select>

                  <label className="sr-only" htmlFor="phone-number">
                    Phone number
                  </label>
                  <input
                    autoComplete="tel-national"
                    className={`${inputClassName} tabular-nums`}
                    disabled={otpLoading}
                    id="phone-number"
                    inputMode="tel"
                    maxLength={14}
                    name="phone"
                    onChange={(e) => setPhoneInput(e.target.value)}
                    placeholder="9876543210"
                    required
                    type="tel"
                    value={phoneInput}
                  />
                </div>
              </div>

              {/* Primary Cobalt Action */}
              <button className={primaryButtonClassName} disabled={otpLoading} type="submit">
                {otpLoading ? "Sending code..." : "Send code"}
              </button>
            </form>
          ) : (
            <form className="w-full flex flex-col gap-6" onSubmit={handleVerifyOtp}>
              {/* Segmented 6-Digit One-time Code Input */}
              <fieldset className="flex flex-col gap-2 w-full">
                <legend className="text-[12px] leading-[16px] tracking-[0.2px] font-semibold text-[#1B1C1A] dark:text-[#E4E2DE] mb-2">
                  One-time code
                </legend>
                <div className="grid grid-cols-6 gap-2" id="otp-group">
                  {otpDigits.map((digit, index) => (
                    <input
                      aria-label={`Digit ${index + 1}`}
                      autoComplete={index === 0 ? "one-time-code" : "off"}
                      autoFocus={index === 0}
                      className="w-full h-12 text-center bg-[#FFFFFF] dark:bg-[#0E0E0C] text-[#1B1C1A] dark:text-[#E4E2DE] placeholder:text-[#747686] dark:placeholder:text-[#8E90A0] border border-[#C4C5D7] dark:border-[#434655] rounded-[8px] font-[family-name:var(--font-stitch-mono)] text-[20px] leading-[26px] font-semibold tabular-nums focus:border-[#1D4ED8] dark:focus:border-[#B7C4FF] focus:ring-2 focus:ring-[#1D4ED8]/20 focus:outline-none transition-colors duration-[120ms] ease-out"
                      inputMode="numeric"
                      key={index}
                      maxLength={index === 0 ? OTP_LENGTH : 1}
                      onChange={(e) => handleOtpDigitChange(index, e.target.value)}
                      onKeyDown={(e) => handleOtpKeyDown(index, e)}
                      placeholder="•"
                      ref={(el) => {
                        otpInputRefs.current[index] = el;
                      }}
                      type="text"
                      value={digit}
                    />
                  ))}
                </div>
              </fieldset>

              {/* Primary Cobalt Action */}
              <button className={primaryButtonClassName} disabled={otpLoading} type="submit">
                {otpLoading ? "Verifying..." : "Verify and sign in"}
              </button>

              {/* Resend Code */}
              <div className="flex justify-center">
                <button
                  className="text-[12px] leading-[16px] tracking-[0.2px] font-semibold text-[#1D4ED8] dark:text-[#B7C4FF] hover:text-[#0037B0] disabled:text-[#747686] disabled:cursor-not-allowed focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8] rounded-[4px] py-1 px-2 transition-colors duration-[120ms] ease-out"
                  disabled={resendSeconds > 0 || otpLoading}
                  onClick={handleRequestOtp}
                  type="button"
                >
                  {resendSeconds > 0 ? `Resend code in ${resendSeconds}s` : "Resend code"}
                </button>
              </div>
            </form>
          )}

          {/* Support & Contact */}
          <div className="w-full pt-4 border-t border-[#C4C5D7]/60 dark:border-[#434655]/60 flex flex-col items-center gap-1.5 text-center">
            <p className="text-[11px] leading-[14px] tracking-[0.3px] font-medium text-[#434655] dark:text-[#C4C5D7]">
              Need help signing in?
            </p>
            <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-[13px] leading-[18px]">
              <a
                className="inline-flex items-center gap-1.5 text-[#1D4ED8] dark:text-[#B7C4FF] hover:text-[#0037B0] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8] rounded-[4px] transition-colors duration-[120ms] ease-out"
                href="mailto:contact@easesmith.com"
              >
                <Mail aria-hidden="true" className="h-3.5 w-3.5" />
                <span>contact@easesmith.com</span>
              </a>
              <span aria-hidden="true" className="text-[#C4C5D7] dark:text-[#434655]">
                •
              </span>
              <a
                className="inline-flex items-center gap-1.5 text-[#1D4ED8] dark:text-[#B7C4FF] hover:text-[#0037B0] tabular-nums focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8] rounded-[4px] transition-colors duration-[120ms] ease-out"
                href="tel:+918925687688"
              >
                <Phone aria-hidden="true" className="h-3.5 w-3.5" />
                <span>+91 89256 87688</span>
              </a>
            </div>
            <p className="pt-1 text-[11px] text-[#747686] dark:text-[#8E90A0]">
              Data deletion instructions at{" "}
              <Link
                className="font-medium text-[#1D4ED8] dark:text-[#B7C4FF] underline-offset-4 hover:underline"
                href="/data-deletion-instructions"
              >
                /data-deletion-instructions
              </Link>
            </p>
          </div>
        </div>
      </section>

      {/* Right Column: Cobalt Business OS Panel */}
      <aside className="p-4 lg:p-6 flex flex-col">
        <div className="flex-1 bg-[#1D4ED8] text-[#FFFFFF] rounded-[24px] relative overflow-hidden shadow-md flex flex-col justify-between p-8 lg:p-12 min-h-[560px]">
          {/* Seamless Full-Bleed Sculpture Visual */}
          <Image
            alt="Editorial translucent isometric sculpture of interconnected layers representing customers, operations, and finance"
            className="object-cover object-center"
            fill
            priority
            src="/niwa-login-hero.webp"
            unoptimized
          />
          {/* Subtle Top Scrim for Headline Legibility */}
          <div
            aria-hidden="true"
            className="absolute inset-x-0 top-0 h-48 bg-gradient-to-b from-[#0037B0]/70 to-transparent pointer-events-none"
          />

          <div className="relative z-10 flex flex-col gap-4">
            <h2 className="font-[family-name:var(--font-stitch-display)] text-[26px] leading-[32px] tracking-[-0.25px] lg:text-[32px] lg:leading-[38px] lg:tracking-[-0.5px] font-semibold text-[#FFFFFF] text-balance max-w-md">
              Your business operating system
            </h2>
          </div>

          {/* Interconnected Layers Legend */}
          <div className="relative z-10 flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#FFFFFF]/15 border border-[#FFFFFF]/25 text-[11px] leading-[14px] tracking-[0.3px] font-medium text-[#FFFFFF]">
              <Users aria-hidden="true" className="h-3.5 w-3.5" />
              <span>Customers</span>
            </span>
            <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#FFFFFF]/15 border border-[#FFFFFF]/25 text-[11px] leading-[14px] tracking-[0.3px] font-medium text-[#FFFFFF]">
              <Network aria-hidden="true" className="h-3.5 w-3.5" />
              <span>Operations</span>
            </span>
            <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#FFFFFF]/15 border border-[#FFFFFF]/25 text-[11px] leading-[14px] tracking-[0.3px] font-medium text-[#FFFFFF]">
              <Landmark aria-hidden="true" className="h-3.5 w-3.5" />
              <span>Finance</span>
            </span>
          </div>
        </div>
      </aside>
    </main>
  );
}
