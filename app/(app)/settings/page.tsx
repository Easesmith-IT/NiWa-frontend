"use client";

import { Suspense } from "react";
import { SettingsHubShell } from "../../../features/settings";

export default function SettingsPage() {
  return (
    <Suspense
      fallback={
        <div className="rounded-lg border border-[#E4E4E7] bg-white p-6 text-xs text-muted-foreground dark:border-[#24272A] dark:bg-[#121416]">
          Loading settings...
        </div>
      }
    >
      <SettingsHubShell />
    </Suspense>
  );
}
