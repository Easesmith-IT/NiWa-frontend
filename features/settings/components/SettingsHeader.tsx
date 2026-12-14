import React from "react";

export const SettingsHeader: React.FC<{ businessName?: string }> = ({ businessName }) => {
  return (
    <section className="rounded-lg border border-[#E4E4E7] bg-white p-5 shadow-subtle dark:border-[#292C2F] dark:bg-[#121416]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-foreground">Settings</h1>
          <p className="mt-1 max-w-2xl text-xs text-muted-foreground">
            Manage your profile, business setup, WhatsApp connection, team permissions, and module rules in one place.
          </p>
        </div>
        {businessName ? (
          <span className="rounded-full border border-[#E4E4E7] bg-[#FAFAFA] px-3 py-1 text-xs font-medium text-foreground dark:border-[#292C2F] dark:bg-[#17191B]">
            {businessName}
          </span>
        ) : null}
      </div>
    </section>
  );
};
