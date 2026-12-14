"use client";

import { ArrowRight, MessageCircle, RefreshCw } from "lucide-react";
import Link from "next/link";
import { Button } from "../../../components/ui/button";
import { InboxShell, useInboxOrchestration } from "../../../features/inbox";
import { useWhatsAppConnections } from "../../../features/whatsapp-connections/whatsapp-connections.queries";
import { useWorkspace } from "../../../lib/workspace/workspace-context";

export default function InboxPage() {
  const { activeMembership, activeWorkspaceId } = useWorkspace();
  const { data, isPending, isError, refetch } = useWhatsAppConnections();

  if (isPending) return <p role="status" className="p-8 text-center text-sm text-muted-foreground">Checking WhatsApp connection…</p>;
  if (isError || !activeWorkspaceId || data.workspaceId !== activeWorkspaceId) {
    return (
      <div role="alert" className="flex min-h-[50vh] flex-col items-center justify-center gap-4">
        <p>We couldn’t check this workspace’s WhatsApp connection.</p>
        <Button variant="outline" onClick={() => refetch()}><RefreshCw size={16} />Try again</Button>
      </div>
    );
  }
  if (data.connections.some(c => !c.shared && c.connectionStatus === "CONNECTED")) {
    return <ConnectedInbox key={activeWorkspaceId} />;
  }

  const canConnect = activeMembership?.workspaceId === activeWorkspaceId &&
    (activeMembership.role === "owner" || activeMembership.role === "admin");
  return (
    <section className="flex min-h-[65vh] flex-col items-center justify-center rounded-xl border bg-background px-6 py-12 text-center">
      <div className="mb-5 rounded-full bg-emerald-50 p-5 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
        <MessageCircle size={36} aria-hidden="true" />
      </div>
      <h1 className="text-2xl font-semibold tracking-tight">Connect WhatsApp to start chatting</h1>
      <p className="mt-3 max-w-md text-sm leading-6 text-muted-foreground">
        This workspace needs its own WhatsApp Business number to receive customer messages and reply here.
      </p>
      {canConnect ? (
        <Link href="/settings?tab=whatsapp" className="mt-6 inline-flex items-center gap-2 rounded-lg bg-emerald-700 px-5 py-3 text-sm font-semibold text-white hover:bg-emerald-800">
          Connect WhatsApp <ArrowRight size={16} aria-hidden="true" />
        </Link>
      ) : (
        <p className="mt-5 text-sm font-medium">Ask your workspace owner or admin to connect WhatsApp.</p>
      )}
      {data.connections.some(c => c.shared) && (
        <p className="mt-6 max-w-sm text-xs leading-5 text-muted-foreground">
          You can still send invoices and approved messages using NiWa’s number. Replies to that number won’t appear here.
        </p>
      )}
    </section>
  );
}

function ConnectedInbox() {
  const orchestration = useInboxOrchestration();
  return <InboxShell orchestration={orchestration} />;
}
