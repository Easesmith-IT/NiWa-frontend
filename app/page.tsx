"use client";

import { useEffect, useState } from "react";

import { AuthGuard } from "../components/auth-guard";
import { NiwaLandingPage } from "../components/landing/niwa-landing-page";
import { AppShell } from "../components/layout/app-shell";
import { ensureAccessToken, getAccessToken } from "../lib/auth";
import TodayPage from "./(app)/today/page";

export default function HomePage() {
  const [hasSession, setHasSession] = useState(() => Boolean(getAccessToken()));

  useEffect(() => {
    let active = true;
    if (getAccessToken()) {
      setHasSession(true);
      return;
    }
    ensureAccessToken().then((token) => {
      if (active) {
        setHasSession(Boolean(token));
      }
    });
    return () => {
      active = false;
    };
  }, []);

  if (hasSession) {
    return (
      <AuthGuard>
        <AppShell>
          <TodayPage />
        </AppShell>
      </AuthGuard>
    );
  }

  return <NiwaLandingPage />;
}
