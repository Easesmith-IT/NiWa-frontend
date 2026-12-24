"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useWorkspace } from "../../../lib/workspace/workspace-context";
import { useLaundrySettings } from "../../laundry/laundry.queries";
import { updateLaundrySettings } from "../../laundry/laundry-api";

const events = {
  HOME_PICKUP_SCHEDULED: "Home pickup scheduled",
  COLLECTION_CONFIRMED: "Clothes collected",
  ORDER_CONFIRMED: "Order confirmed with invoice PDF",
  ORDER_READY: "Order ready with invoice PDF",
  DISPATCHED: "Out for delivery",
  HANDED_OVER: "Clothes handed over",
};

export function WhatsAppNotifications() {
  const { activeWorkspaceId } = useWorkspace();
  return activeWorkspaceId ? <Preferences key={activeWorkspaceId} workspaceId={activeWorkspaceId} /> : null;
}

function Preferences({ workspaceId }: { workspaceId: string }) {
  const { data, isError, refetch } = useLaundrySettings();
  const cache = useQueryClient();
  const save = useMutation({
    mutationFn: (change: Record<string, boolean>) => updateLaundrySettings({
      expectedRevision: data?.revision, whatsappNotifications: change,
    }),
    onSettled: async () => {
      await cache.invalidateQueries({ queryKey: ["laundry", workspaceId] });
    },
  });
  if (isError) return <button onClick={() => refetch()}>Couldn’t load notifications. Try again</button>;
  if (!data) return <p role="status">Loading notifications…</p>;
  return (
    <section className="rounded-xl border bg-background p-5">
      <h2 className="text-lg font-semibold">WhatsApp notifications</h2>
      <p className="mt-1 text-sm text-muted-foreground">Choose when this business automatically messages laundry customers. Changes save immediately. You can still send messages manually.</p>
      <p role="status" className="my-3 min-h-5 text-sm">
        {save.isPending ? "Saving…" : save.isError ? "Couldn’t save. Check the current setting and try again." : save.isSuccess ? "Saved" : ""}
      </p>
      {Object.entries(events).map(([event, label]) => {
        const on = (save.isPending ? save.variables?.[event] : undefined) ?? data.whatsappNotifications?.[event] ?? true;
        return (
          <button key={event} type="button" role="switch" aria-label={label} aria-checked={on}
            disabled={save.isPending} onClick={() => save.mutate({ [event]: !on })}
            className="flex w-full items-center justify-between gap-3 border-t py-4 text-left text-sm font-medium disabled:opacity-70">
            {label}
            <span className="flex items-center gap-2">{on ? "On" : "Off"}
              <span className={`w-11 rounded-full p-1 ${on ? "bg-emerald-700" : "bg-slate-500"}`}>
                <span className={`block size-4 rounded-full bg-white ${on ? "translate-x-5" : ""}`} />
              </span>
            </span>
          </button>
        );
      })}
      <p className="mt-3 text-xs text-muted-foreground">Return date changes, overdue reminders and item differences are unavailable until their messages are approved.</p>
    </section>
  );
}
