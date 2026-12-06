"use client";

import { useEffect, useState } from "react";

import { AuthGuard } from "../components/auth-guard";
import { NiwaLandingPage } from "../components/landing/niwa-landing-page";
import { AppShell } from "../components/layout/app-shell";
import { getAccessToken } from "../lib/auth";
import TodayPage from "./(app)/today/page";

export default function HomePage() {
  const [hasSession, setHasSession] = useState(false);

  useEffect(() => {
    setHasSession(Boolean(getAccessToken()));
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
