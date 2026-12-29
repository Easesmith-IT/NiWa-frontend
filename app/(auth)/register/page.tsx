"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { AxiosError } from "axios";
import { Instrument_Sans, Red_Hat_Text } from "next/font/google";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { z } from "zod";
import { Eye, EyeOff, Landmark, Network, Users } from "lucide-react";

import { register as registerAccount, type LoginResponse } from "../../../features/auth";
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

const registerSchema = z
  .object({
    name: z.string().trim().min(2, "Enter your full name (at least 2 characters).").max(100),
    email: z.string().trim().max(254).email("Please enter a valid email address."),
    password: z
      .string()
      .min(8, "Password must be at least 8 characters.")
      .refine((value) => new TextEncoder().encode(value).length <= 72, "Password is too long."),
    confirmPassword: z.string().min(8, "Please confirm your password."),
  })
  .refine((values) => values.password === values.confirmPassword, {
    message: "Passwords do not match.",
    path: ["confirmPassword"],
  });

type RegisterValues = z.infer<typeof registerSchema>;

const extractErrorMessage = (error: unknown, fallback: string): string => {
  if (error instanceof AxiosError) {
    if (error.response?.data?.message) {
      return error.response.data.message;
    }
    if (!error.response || error.code === "ERR_NETWORK" || error.code === "ECONNREFUSED") {
      return "Could not connect to NiWa. Please try again.";
    }
    if (error.message) {
      return error.message;
    }
  }
  return fallback;
};

export default function RegisterPage() {
  const router = useRouter();
  const [rental, setRental] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      name: "",
      email: "",
      password: "",
      confirmPassword: "",
    },
  });

  const completeSession = (data: LoginResponse) => {
    const token = data.accessToken ?? data.token ?? "";
    setAccessToken(token);

    const serverWorkspaceId = data.activeWorkspaceId || data.activeMembership?.workspaceId;
    if (serverWorkspaceId && isValidWorkspaceId(serverWorkspaceId)) {
      setActiveWorkspaceId(serverWorkspaceId);
    }

    router.push(rental ? "/vehicle-rentals" : "/onboarding");
  };

  const onSubmit = async (values: RegisterValues) => {
    try {
      setSubmitError(null);
      const data = await registerAccount({
        name: values.name.trim(),
        email: values.email.trim().toLowerCase(),
        password: values.password,
        businessTypeId: rental ? "vehicle_rentals" : undefined,
      });
      completeSession(data);
    } catch (error) {
      setSubmitError(extractErrorMessage(error, "Could not create your account. Please try again."));
    }
  };

  const inputClassName =
    "w-full bg-[#FFFFFF] dark:bg-[#0E0E0C] text-[#1B1C1A] dark:text-[#E4E2DE] placeholder:text-[#747686] dark:placeholder:text-[#8E90A0] border border-[#C4C5D7] dark:border-[#434655] rounded-[8px] px-3.5 py-3 text-[14px] leading-[20px] focus:border-[#1D4ED8] dark:focus:border-[#B7C4FF] focus:ring-2 focus:ring-[#1D4ED8]/20 dark:focus:ring-[#B7C4FF]/20 focus:outline-none transition-colors duration-[120ms] ease-out";

  const primaryButtonClassName =
    "w-full inline-flex items-center justify-center gap-2 bg-[#1D4ED8] dark:bg-[#B7C4FF] text-[#FFFFFF] dark:text-[#002682] hover:bg-[#0037B0] dark:hover:bg-[#A4B2F1] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8] active:opacity-95 disabled:opacity-60 disabled:cursor-not-allowed px-6 py-3 rounded-[8px] text-[14px] leading-[20px] font-semibold shadow-sm transition-colors duration-[120ms] ease-out";

  return (
    <main
      className={`${redHatText.variable} ${instrumentSans.variable} grid grid-cols-1 lg:grid-cols-2 min-h-screen w-full bg-[#FBF9F5] dark:bg-[#131412] text-[#1B1C1A] dark:text-[#E4E2DE] font-[family-name:var(--font-stitch-body)] antialiased`}
    >
      <section className="flex flex-col items-center justify-center p-8 lg:p-16">
        <div className="w-full max-w-sm flex flex-col items-center gap-7">
          <div className="flex flex-col items-center gap-3 text-center w-full">
            <Image
              alt="NiWa"
              className="h-9 w-auto object-contain"
              height={36}
              priority
              src="/niwa-logo.png"
              unoptimized
              width={156}
            />
            <h1 className="font-[family-name:var(--font-stitch-display)] text-[28px] leading-[34px] tracking-[-0.25px] lg:text-[34px] lg:leading-[40px] lg:tracking-[-0.5px] font-bold text-[#1B1C1A] dark:text-[#E4E2DE]">
              Create your NiWa account
            </h1>
            <p className="text-[13px] text-[#434655] dark:text-[#C4C5D7]">
              Set up your business workspace and connect WhatsApp from the web.
            </p>
          </div>

          {submitError ? (
            <div
              className="w-full rounded-[8px] border border-[#BA1A1A]/30 bg-[#FFDAD6] dark:bg-[#93000A] p-3 text-[13px] leading-[18px] font-medium text-[#93000A] dark:text-[#FFDAD6]"
              role="alert"
            >
              {submitError}
            </div>
          ) : null}

          <form className="w-full flex flex-col gap-4" onSubmit={handleSubmit(onSubmit)}>
            <label className="flex flex-col gap-1.5 w-full" htmlFor="register-name">
              <span className="text-[12px] leading-[16px] tracking-[0.2px] font-semibold text-[#1B1C1A] dark:text-[#E4E2DE]">
                Your name
              </span>
              <input
                autoComplete="name"
                className={inputClassName}
                id="register-name"
                placeholder="Meera Sharma"
                type="text"
                {...register("name")}
              />
              {errors.name ? (
                <span className="text-[12px] text-[#BA1A1A] dark:text-[#FFB4AB]">
                  {errors.name.message}
                </span>
              ) : null}
            </label>

            <label className="flex flex-col gap-1.5 w-full" htmlFor="register-email">
              <span className="text-[12px] leading-[16px] tracking-[0.2px] font-semibold text-[#1B1C1A] dark:text-[#E4E2DE]">
                Work email
              </span>
              <input
                autoComplete="email"
                className={inputClassName}
                id="register-email"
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

            <div className="flex flex-col gap-1.5 w-full">
              <label
                className="text-[12px] leading-[16px] tracking-[0.2px] font-semibold text-[#1B1C1A] dark:text-[#E4E2DE]"
                htmlFor="register-password"
              >
                Password
              </label>
              <div className="relative flex items-center">
                <input
                  autoComplete="new-password"
                  className={`${inputClassName} pr-11`}
                  id="register-password"
                  placeholder="At least 8 characters"
                  type={showPassword ? "text" : "password"}
                  {...register("password")}
                />
                <button
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  aria-pressed={showPassword}
                  className="absolute right-2 inline-flex items-center justify-center w-8 h-8 rounded-[4px] text-[#434655] dark:text-[#C4C5D7] hover:text-[#1B1C1A] dark:hover:text-[#E4E2DE]"
                  onClick={() => setShowPassword((prev) => !prev)}
                  type="button"
                >
                  {showPassword ? <EyeOff className="h-[18px] w-[18px]" /> : <Eye className="h-[18px] w-[18px]" />}
                </button>
              </div>
              {errors.password ? (
                <span className="text-[12px] text-[#BA1A1A] dark:text-[#FFB4AB]">
                  {errors.password.message}
                </span>
              ) : null}
            </div>

            <label className="flex flex-col gap-1.5 w-full" htmlFor="register-confirm-password">
              <span className="text-[12px] leading-[16px] tracking-[0.2px] font-semibold text-[#1B1C1A] dark:text-[#E4E2DE]">
                Confirm password
              </span>
              <input
                autoComplete="new-password"
                className={inputClassName}
                id="register-confirm-password"
                placeholder="Repeat your password"
                type={showPassword ? "text" : "password"}
                {...register("confirmPassword")}
              />
              {errors.confirmPassword ? (
                <span className="text-[12px] text-[#BA1A1A] dark:text-[#FFB4AB]">
                  {errors.confirmPassword.message}
                </span>
              ) : null}
            </label>

            <label className="flex items-start gap-2 text-sm">
              <input type="checkbox" className="mt-1" checked={rental} onChange={(event) => setRental(event.target.checked)} />
              Vehicle Rentals (cannot be changed later)
            </label>
            <button className={primaryButtonClassName} disabled={isSubmitting} type="submit">
              {isSubmitting ? "Creating account..." : "Create account"}
            </button>
          </form>

          <p className="text-[13px] text-[#434655] dark:text-[#C4C5D7]">
            Already have an account?{" "}
            <Link
              className="font-semibold text-[#1D4ED8] dark:text-[#B7C4FF] hover:underline"
              href="/login"
            >
              Sign in
            </Link>
          </p>
        </div>
      </section>

      <aside className="p-4 lg:p-6 flex flex-col">
        <div className="flex-1 bg-[#1D4ED8] text-[#FFFFFF] rounded-[24px] relative overflow-hidden shadow-md flex flex-col justify-between p-8 lg:p-12 min-h-[560px]">
          <Image
            alt="Editorial translucent isometric sculpture of interconnected layers representing customers, operations, and finance"
            className="object-cover object-center"
            fill
            priority
            src="/niwa-login-hero.webp"
            unoptimized
          />
          <div
            aria-hidden="true"
            className="absolute inset-x-0 top-0 h-48 bg-gradient-to-b from-[#0037B0]/70 to-transparent pointer-events-none"
          />
          <div className="relative z-10 flex flex-col gap-4">
            <h2 className="font-[family-name:var(--font-stitch-display)] text-[26px] leading-[32px] tracking-[-0.25px] lg:text-[32px] lg:leading-[38px] lg:tracking-[-0.5px] font-semibold text-[#FFFFFF] text-balance max-w-md">
              Start your business workspace in minutes
            </h2>
          </div>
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
