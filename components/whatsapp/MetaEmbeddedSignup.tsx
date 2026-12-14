"use client";

import React, { useEffect, useRef, useState } from "react";
import { CheckCircle2, AlertCircle, Loader2, ArrowRight, RefreshCw, ShieldCheck } from "lucide-react";
import { AxiosError } from "axios";
import { Input } from "../ui/input";
import { Button } from "../ui/button";
import { completeEmbeddedSignup } from "../../features/whatsapp-connections";
import { getActiveWorkspaceId } from "../../lib/workspace/workspace-state";
import { useWorkspace } from "../../lib/workspace/workspace-context";
import type { WhatsAppConnectionRecord } from "../../lib/api/types";

const META_APP_ID = process.env.NEXT_PUBLIC_META_APP_ID;
const META_CONFIG_ID = process.env.NEXT_PUBLIC_META_CONFIG_ID || "981824644880745";

declare global {
  interface Window {
    fbAsyncInit?: () => void;
    FB?: {
      init: (options: Record<string, unknown>) => void;
      login: (
        callback: (response: { authResponse?: { code?: string }; status?: string }) => void,
        options: Record<string, unknown>,
      ) => void;
    };
  }
}

interface MetaEmbeddedSignupProps {
  onSuccess?: (connection: WhatsAppConnectionRecord) => void;
  onCancel?: () => void;
  onError?: (errorMsg: string) => void;
}

type SignupStep = "idle" | "launching" | "authenticating" | "validating" | "pin_required" | "completed" | "failed";

export const MetaEmbeddedSignup: React.FC<MetaEmbeddedSignupProps> = ({
  onSuccess,
  onCancel,
  onError,
}) => {
  const [step, setStep] = useState<SignupStep>("idle");
  const [statusMessage, setStatusMessage] = useState<string>("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const { activeMembership, activeWorkspaceId } = useWorkspace();
  const canConnect = activeWorkspaceId && activeMembership?.workspaceId === activeWorkspaceId &&
    (activeMembership.role === "owner" || activeMembership.role === "admin");
  const [sdk, setSdk] = useState<"loading" | "ready" | "failed">("loading");
  const [keepApp, setKeepApp] = useState(false);
  const pin = useRef("");
  const pendingSignupTokenRef = useRef<string | null>(null);
  const attempt = useRef<symbol | null>(null);

  const sessionRef = useRef<{
    wabaId?: string;
    phoneNumberId?: string;
    businessId?: string;
    isCoexistence?: boolean;
  }>({});
  const codeRef = useRef<string | null>(null);
  const isCompletingRef = useRef<boolean>(false);
  const ttlTimerRef = useRef<NodeJS.Timeout | null>(null);

  const clearTtlTimer = () => {
    if (ttlTimerRef.current) {
      clearTimeout(ttlTimerRef.current);
      ttlTimerRef.current = null;
    }
  };

  useEffect(() => {
    setStep("idle");
    setKeepApp(false);
    setErrorMessage(null);
    pin.current = "";
    pendingSignupTokenRef.current = null;
    return () => {
      attempt.current = null;
      clearTtlTimer();
    };
  }, [activeWorkspaceId]);

  useEffect(() => {
    if (step !== "authenticating" && step !== "launching" && step !== "pin_required") pin.current = "";
  }, [step]);

  useEffect(() => {
    if (step !== "authenticating") return;
    const timeout = window.setTimeout(() => {
      attempt.current = null;
      clearTtlTimer();
      setErrorMessage("Sign-in timed out. Allow pop-ups and try again.");
      setStep("failed");
    }, 300000);
    return () => window.clearTimeout(timeout);
  }, [step]);

  // Initialize Facebook SDK
  useEffect(() => {
    if (!canConnect || !META_APP_ID || sdk !== "loading") return;
    if (window.FB) {
      setSdk("ready");
      return;
    }

    window.fbAsyncInit = function () {
      window.FB?.init({
        appId: META_APP_ID,
        cookie: true,
        xfbml: true,
        version: "v27.0",
      });
      setSdk("ready");
    };

    const script = document.createElement("script");
    script.id = "facebook-jssdk";
    script.src = "https://connect.facebook.net/en_US/sdk.js";
    script.async = true;
    script.defer = true;
    script.onerror = () => setSdk("failed");
    const timeout = window.setTimeout(() => setSdk("failed"), 15000);
    document.body.appendChild(script);
    return () => {
      window.clearTimeout(timeout);
      script.onerror = null;
      if (!window.FB) script.remove();
    };
  }, [canConnect, sdk]);

  const checkAndTriggerCompletion = () => {
    if (isCompletingRef.current) return;
    const code = codeRef.current;
    const { wabaId, phoneNumberId, businessId, isCoexistence } = sessionRef.current;

    if (wabaId && phoneNumberId && code) {
      attempt.current = null;
      isCompletingRef.current = true;
      clearTtlTimer();
      triggerBackendCompletion({
        wabaId,
        phoneNumberId,
        businessId,
        code,
        isCoexistence,
      });
    } else if (!ttlTimerRef.current) {
      // 30-second watchdog once partial authorization data arrives (code or session info)
      ttlTimerRef.current = setTimeout(() => {
        if (!isCompletingRef.current) {
          attempt.current = null;
          setStep("failed");
          setErrorMessage("We did not receive your number. Please sign in again and select a number.");
          if (onError) onError("Meta authorization timed out.");
        }
      }, 30000);
    }
  };

  // Listen for Meta Embedded Signup postMessage events
  useEffect(() => {
    const handleMessage = async (event: MessageEvent) => {
      if (!attempt.current || !["https://www.facebook.com", "https://web.facebook.com"].includes(event.origin)) return;

      let payload: {
        type?: string;
        event?: string;
        data?: {
          phone_number_id?: string;
          waba_id?: string;
          business_id?: string;
          error_message?: string;
          is_on_biz_app?: boolean;
          messaging_account_ids?: string[];
        };
      } | null = null;
      try {
        payload = typeof event.data === "string" ? JSON.parse(event.data) : event.data;
      } catch {
        return;
      }

      if (payload && payload.type === "WA_EMBEDDED_SIGNUP") {
        if (
          payload.event === "FINISH" ||
          payload.event === "FINISH_WHATSAPP_BUSINESS_APP_ONBOARDING" ||
          payload.event === "FINISH_ONLY_WABA"
        ) {
          const waba_id =
            payload.data?.waba_id ||
            (Array.isArray(payload.data?.messaging_account_ids)
              ? payload.data?.messaging_account_ids[0]
              : undefined);
          const phone_number_id = payload.data?.phone_number_id;
          if (!phone_number_id || !waba_id) {
            clearTtlTimer();
            attempt.current = null;
            setErrorMessage("Choose a WhatsApp account and add or select a phone number in Facebook.");
            setStep("failed");
            return;
          }
          const business_id = payload.data?.business_id;
          const isCoexistence = Boolean(
            payload.data?.is_on_biz_app ||
            payload.event === "FINISH_WHATSAPP_BUSINESS_APP_ONBOARDING"
          );

          sessionRef.current = {
            wabaId: waba_id,
            phoneNumberId: phone_number_id,
            businessId: business_id,
            isCoexistence,
          };

          checkAndTriggerCompletion();
        } else if (payload.event === "CANCEL") {
          clearTtlTimer();
          isCompletingRef.current = false;
          setStep("idle");
          setStatusMessage("");
          attempt.current = null;
          if (onCancel) onCancel();
        } else if (payload.event === "ERROR") {
          clearTtlTimer();
          isCompletingRef.current = false;
          const errMsg = payload.data?.error_message || "Could not connect WhatsApp. Please try again.";
          attempt.current = null;
          setStep("failed");
          setErrorMessage(errMsg);
          if (onError) onError(errMsg);
        }
      }
    };

    window.addEventListener("message", handleMessage);
    return () => window.removeEventListener("message", handleMessage);
  }, [onCancel, onError, activeWorkspaceId, onSuccess]);

  const triggerBackendCompletion = async (data: {
    wabaId?: string;
    phoneNumberId?: string;
    businessId?: string;
    code?: string;
    pendingSignupToken?: string;
    pin?: string;
    isCoexistence?: boolean;
  }) => {
    if (activeWorkspaceId !== getActiveWorkspaceId()) {
      setStep("failed");
      setErrorMessage("Your workspace changed. Refresh the page and try again.");
      return;
    }
    setStep("validating");
    setErrorMessage(null);
    setStatusMessage("Connecting your WhatsApp number...");

    try {
      const responseData = await completeEmbeddedSignup({
        ...(data.code ? { code: data.code } : {}),
        ...(data.pendingSignupToken ? { pendingSignupToken: data.pendingSignupToken } : {}),
        pin: data.pin ?? pin.current,
        wabaId: data.wabaId ?? sessionRef.current.wabaId ?? "",
        phoneNumberId: data.phoneNumberId ?? sessionRef.current.phoneNumberId ?? "",
        businessId: data.businessId ?? sessionRef.current.businessId,
        isCoexistence: data.isCoexistence ?? sessionRef.current.isCoexistence,
      });

      pendingSignupTokenRef.current = null;
      setStep("completed");
      setStatusMessage("WhatsApp Account connected successfully!");

      if (onSuccess && responseData.connection) {
        onSuccess(responseData.connection);
      }
    } catch (err) {
      if (err instanceof AxiosError && err.response?.data?.code === "PIN_REQUIRED_FOR_CLOUD_API") {
        const pendingToken =
          err.response.data.details?.pendingSignupToken ??
          err.response.data.pendingSignupToken;
        const fallbackMsg = err.response.data.message || "Enter a six-digit WhatsApp PIN to finish setup.";
        isCompletingRef.current = false;
        setKeepApp(false);
        if (typeof pendingToken === "string" && pendingToken) {
          pendingSignupTokenRef.current = pendingToken;
          setErrorMessage(fallbackMsg);
          setStep("pin_required");
        } else {
          pendingSignupTokenRef.current = null;
          setErrorMessage(fallbackMsg);
          setStep("idle");
        }
        return;
      }

      isCompletingRef.current = false;
      pendingSignupTokenRef.current = null;
      setStep("failed");
      const msg =
        err instanceof AxiosError
          ? err.response?.data?.message ?? "Could not connect WhatsApp. Please try again."
          : "Could not connect WhatsApp. Please try again.";
      setErrorMessage(msg);
      if (onError) onError(msg);
    }
  };

  const launchEmbeddedSignup = () => {
    setStep("launching");
    setErrorMessage(null);
    setStatusMessage("Opening Meta Embedded Signup...");

    isCompletingRef.current = false;
    sessionRef.current = {};
    codeRef.current = null;
    pendingSignupTokenRef.current = null;
    clearTtlTimer();

    if (window.FB) {
      const current = Symbol();
      attempt.current = current;
      setStep("authenticating");
      setStatusMessage("Sign in and select your number in the Facebook window.");

      try {
        window.FB.login(
          (response) => {
            if (attempt.current !== current) return;
            const authCode = response?.authResponse?.code;
            if (authCode) {
              codeRef.current = authCode;
              checkAndTriggerCompletion();
            } else {
              attempt.current = null;
              clearTtlTimer();
              isCompletingRef.current = false;
              setStep("idle");
            }
          },
          {
            config_id: META_CONFIG_ID,
            response_type: "code",
            override_default_response_type: true,
            extras: {
              version: "v4",
              ...(keepApp ? { featureType: "whatsapp_business_app_onboarding" } : {}),
              sessionInfoVersion: "3",
              setup: {},
            },
          },
        );
      } catch {
        attempt.current = null;
        setStep("failed");
        setErrorMessage("Allow pop-ups for this site and try again.");
      }
    } else {
      clearTtlTimer();
      setStep("failed");
      setErrorMessage("Facebook could not load. Check your connection and refresh this page.");
    }
  };

  if (!canConnect) return <p>Ask a workspace owner or admin to connect WhatsApp.</p>;
  if (!META_APP_ID) return <p>WhatsApp setup is unavailable. Please contact support.</p>;

  if (sdk === "failed") return (
    <div role="alert" className="space-y-2">
      <p>Facebook could not load. Check your connection and allow Facebook on this site.</p>
      <Button type="button" onClick={() => setSdk("loading")}>Retry loading Facebook</Button>
    </div>
  );

  if (step === "idle") {
    return (
      <form key={activeWorkspaceId} className="max-w-sm space-y-3 text-left" onSubmit={event => {
        event.preventDefault();
        const fields = new FormData(event.currentTarget);
        if (fields.get("pin") !== fields.get("confirmPin")) {
          setErrorMessage("The PINs don't match. Enter the same six digits twice.");
          return;
        }
        pin.current = String(fields.get("pin") ?? "");
        launchEmbeddedSignup();
      }}>
        <label className="flex gap-2 text-sm font-medium">
          <input type="checkbox" checked={keepApp} onChange={event => {
            setKeepApp(event.target.checked);
            setErrorMessage(null);
          }} />
          Keep using my WhatsApp Business app on this number
        </label>
        {keepApp ? (
          <p className="text-sm text-muted-foreground">If eligible, follow Facebook's instructions on your phone. NiWa will request the contacts and chat history you agree to share.</p>
        ) : <>
        <p className="text-sm leading-6">
          <strong>New number?</strong> Choose a six-digit PIN to protect your WhatsApp number.
          Save it somewhere safe. NiWa won't save it.
        </p>
        <p className="text-sm text-muted-foreground">
          Already set up two-step verification? Use your existing WhatsApp PIN.
          The code sent by text or call is separate. Enter that only in the Facebook window.
        </p>
        {["pin", "confirmPin"].map(name => (
          <label key={name} className="block text-sm font-medium">
            {name === "pin" ? "WhatsApp PIN" : "Confirm PIN"}
            <Input name={name} type="password" inputMode="numeric" autoComplete="off" required
              pattern="[0-9]{6}" maxLength={6} placeholder="6 digits" className="mt-1" />
          </label>
        ))}
        </>}
        {errorMessage && <p role="alert" className="text-sm text-red-600">{errorMessage}</p>}
        <Button
          type="submit" disabled={sdk !== "ready"}
          className="bg-emerald-600 hover:bg-emerald-700 text-white font-medium px-5 py-2.5 rounded-lg shadow-sm transition-all flex items-center gap-2"
        >
          <ShieldCheck className="w-4 h-4" />
          {sdk === "ready" ? "Connect WhatsApp" : "Loading Facebook..."}
          <ArrowRight className="w-4 h-4 ml-1" />
        </Button>
      </form>
    );
  }

  if (step === "pin_required") {
    return (
      <form
        className="max-w-sm space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-5 text-left dark:border-slate-800 dark:bg-slate-900"
        onSubmit={(event) => {
          event.preventDefault();
          const fields = new FormData(event.currentTarget);
          const nextPin = String(fields.get("pin") ?? "");
          if (nextPin !== String(fields.get("confirmPin") ?? "")) {
            setErrorMessage("The PINs don't match. Enter the same six digits twice.");
            return;
          }
          pin.current = nextPin;
          isCompletingRef.current = true;
          void triggerBackendCompletion({
            pendingSignupToken: pendingSignupTokenRef.current ?? undefined,
            pin: nextPin,
          });
        }}
      >
        <div className="space-y-1">
          <h4 className="text-sm font-semibold text-foreground">Enter your WhatsApp PIN</h4>
          <p className="text-xs text-muted-foreground">
            This number uses Cloud API mode. Choose a six-digit PIN (or enter your existing two-step PIN) to protect your WhatsApp number.
          </p>
        </div>
        {errorMessage && <p role="alert" className="text-xs font-medium text-red-600">{errorMessage}</p>}
        {["pin", "confirmPin"].map((name) => (
          <label key={name} className="block text-sm font-medium">
            {name === "pin" ? "WhatsApp PIN" : "Confirm PIN"}
            <Input
              name={name}
              type="password"
              inputMode="numeric"
              autoComplete="off"
              required
              pattern="[0-9]{6}"
              maxLength={6}
              placeholder="6 digits"
              className="mt-1"
            />
          </label>
        ))}
        <div className="flex gap-2 pt-1">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              pendingSignupTokenRef.current = null;
              setErrorMessage(null);
              setStep("idle");
            }}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            size="sm"
            className="bg-emerald-600 hover:bg-emerald-700 text-white gap-1.5"
          >
            <ShieldCheck className="w-4 h-4" />
            Finish Setup
          </Button>
        </div>
      </form>
    );
  }

  if (step === "failed") {
    return (
      <div className="p-4 bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800/50 rounded-xl space-y-3">
        <div className="flex items-start gap-3">
          <AlertCircle className="w-5 h-5 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <h4 className="text-sm font-semibold text-red-900 dark:text-red-200">
              Connection Failed
            </h4>
            <p className="text-xs text-red-700 dark:text-red-300">
              {errorMessage || "We couldn't finish connecting your WhatsApp account."}
            </p>
          </div>
        </div>
        <div className="flex gap-2 justify-end pt-1">
          <Button
            size="sm"
            onClick={() => { setErrorMessage(null); setStep("idle"); }}
            className="bg-red-600 hover:bg-red-700 text-white text-xs gap-1.5"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Retry Connection
          </Button>
        </div>
      </div>
    );
  }

  const stepsList = [
    { key: "authenticating", label: "Sign in with Facebook" },
    { key: "validating", label: "Connect your WhatsApp number" },
  ];

  const getStepStatus = (itemKey: string) => {
    const order = ["idle", "launching", "authenticating", "validating", "completed"];
    const currentIndex = order.indexOf(step);
    const itemIndex = order.indexOf(itemKey);

    if (currentIndex > itemIndex) return "done";
    if (currentIndex === itemIndex) return "current";
    return "upcoming";
  };

  return (
    <div className="p-6 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl space-y-5">
      {step === "authenticating" && (
        <Button variant="outline" size="sm" onClick={() => {
          attempt.current = null;
          clearTtlTimer();
          setStep("idle");
          onCancel?.();
        }}>Cancel sign-in</Button>
      )}
      <div className="flex items-center gap-3">
        {step === "completed" ? (
          <CheckCircle2 className="w-6 h-6 text-emerald-600 dark:text-emerald-400" />
        ) : (
          <Loader2 className="w-6 h-6 text-emerald-600 dark:text-emerald-400 animate-spin" />
        )}
        <div>
          <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            {step === "completed" ? "WhatsApp Connection Ready" : "Setting up WhatsApp Connection..."}
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">{statusMessage}</p>
        </div>
      </div>

      <div className="space-y-2.5 pt-2 border-t border-slate-200 dark:border-slate-800">
        {stepsList.map((st) => {
          const stStatus = getStepStatus(st.key);
          return (
            <div key={st.key} className="flex items-center gap-3 text-xs">
              {stStatus === "done" ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              ) : stStatus === "current" ? (
                <Loader2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 animate-spin shrink-0" />
              ) : (
                <div className="w-4 h-4 rounded-full border border-slate-300 dark:border-slate-700 shrink-0" />
              )}
              <span
                className={
                  stStatus === "done"
                    ? "text-slate-700 dark:text-slate-300 font-medium"
                    : stStatus === "current"
                      ? "text-emerald-600 dark:text-emerald-400 font-semibold"
                      : "text-slate-400 dark:text-slate-600"
                }
              >
                {st.label}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
};
