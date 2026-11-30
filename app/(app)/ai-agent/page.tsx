"use client";

import { useState } from "react";
import Link from "next/link";
import { ShieldAlert } from "lucide-react";
import { Button } from "../../../components/ui/button";
import { Card } from "../../../components/ui/card";
import { AIAgentShell, useAIAgentOrchestration } from "../../../features/ai-agent";
import { SimpleAISetupCard } from "../../../features/ai-agent/components/SimpleAISetupCard";
import { useWorkspaceExperience } from "../../../lib/workspace/use-workspace-experience";

export default function AIAgentPage() {
  const { canManage, onboardingLoading } = useWorkspaceExperience();
  const orchestration = useAIAgentOrchestration();
  const [showAdvanced, setShowAdvanced] = useState(false);

  if (!onboardingLoading && !canManage) {
    return (
      <Card className="mx-auto max-w-2xl p-6">
        <div className="flex items-start gap-3">
          <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
          <div>
            <h1 className="text-base font-semibold text-foreground">Admin access required</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Only workspace owners or admins can configure AI assistant settings. Staff can still take over or return individual chats in Inbox.
            </p>
            <Link href="/inbox">
              <Button className="mt-4" size="sm" type="button" variant="primary">
                Open Chats
              </Button>
            </Link>
          </div>
        </div>
      </Card>
    );
  }

  return (
    <div className="space-y-5">
      <SimpleAISetupCard
        onToggleAdvanced={() => setShowAdvanced((v) => !v)}
        orchestration={orchestration}
        showAdvanced={showAdvanced}
      />
      {showAdvanced ? <AIAgentShell orchestration={orchestration} /> : null}
    </div>
  );
}
