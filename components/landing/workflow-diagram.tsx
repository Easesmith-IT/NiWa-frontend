"use client";

import { useState } from "react";
import { Bot, FileText, Phone, ReceiptText, UserRound } from "lucide-react";

interface FlowStage {
  id: string;
  step: string;
  label: string;
  ownerAction: string;
  systemRecord: string;
  handoff: string;
  tone: string;
  icon: "customer" | "followup" | "call" | "order" | "invoice" | "payment" | "insight";
}

const FLOW_STAGES: FlowStage[] = [
  {
    id: "enquiry",
    step: "01",
    label: "Enquiry",
    ownerAction: "Customer messages on WhatsApp or submits a Meta Lead form.",
    systemRecord: "Captured in Inbox with contact history, source, and workspace context.",
    handoff: "Routed to a team member or AI Agent with human takeover ready.",
    tone: "bg-[#E7F2FF] text-[#1D5B9A] border-[#BEDAF6]",
    icon: "customer",
  },
  {
    id: "follow-up",
    step: "02",
    label: "Follow-up",
    ownerAction: "Next step is scheduled instead of kept in someone's head.",
    systemRecord: "CRM deal stage, task due date, and scheduled message stay attached.",
    handoff: "Visible in Today's attention queue until resolved.",
    tone: "bg-[#FFF0D7] text-[#9B5C00] border-[#F0D29B]",
    icon: "followup",
  },
  {
    id: "call",
    step: "03",
    label: "Call",
    ownerAction: "Inbound or outbound AI Calling handles routine qualification or confirmation.",
    systemRecord: "Call recording, transcript, summary, and disposition saved to the contact.",
    handoff: "Complex cases escalate directly to staff with full context.",
    tone: "bg-[#F3E9FF] text-[#7445A1] border-[#DCC5F2]",
    icon: "call",
  },
  {
    id: "order",
    step: "04",
    label: "Order",
    ownerAction: "Approved quote or chat request becomes a structured sales order.",
    systemRecord: "Line items, pricing, and product stock availability are linked.",
    handoff: "Inventory and fulfilment status update in one place.",
    tone: "bg-[#E7F7EE] text-[#13764A] border-[#B9E6CD]",
    icon: "order",
  },
  {
    id: "invoice",
    step: "05",
    label: "Invoice",
    ownerAction: "Invoice is issued from the order without re-entering customer details.",
    systemRecord: "Receivable balance and due status tracked in Sales & Finance.",
    handoff: "Payment reminders and status stay tied to the original thread.",
    tone: "bg-[#FFECEE] text-[#A94655] border-[#F4C8CE]",
    icon: "invoice",
  },
  {
    id: "payment",
    step: "06",
    label: "Payment",
    ownerAction: "Collected payment is recorded against the open invoice.",
    systemRecord: "Ledger, customer balance, and order status reconcile automatically.",
    handoff: "No manual cross-checking across bank notes and spreadsheets.",
    tone: "bg-[#E4F7F5] text-[#08736E] border-[#B7E4DF]",
    icon: "payment",
  },
  {
    id: "insight",
    step: "07",
    label: "Insight",
    ownerAction: "Ask by voice or check the daily queue for what needs attention.",
    systemRecord: "Voice Control queries orders, messages, follow-ups, and daily summaries.",
    handoff: "Decisions are based on live operational records, not guesswork.",
    tone: "bg-[#EEF0F8] text-[#465270] border-[#D3D8E7]",
    icon: "insight",
  },
];

export function HeroWorkflowDiagram() {
  const [activeId, setActiveId] = useState<string>("enquiry");
  const activeStage = FLOW_STAGES.find((s) => s.id === activeId) ?? FLOW_STAGES[0];

  const iconFor = (stage: FlowStage) => {
    const props = { className: "h-5 w-5", strokeWidth: 1.8 };
    if (stage.icon === "call") return <Phone {...props} />;
    if (stage.icon === "invoice" || stage.icon === "payment") return <ReceiptText {...props} />;
    if (stage.icon === "insight") return <Bot {...props} />;
    if (stage.icon === "customer") return <UserRound {...props} />;
    return <FileText {...props} />;
  };

  return (
    <div
      aria-label="Connected NiWa operational flow diagram"
      className="rounded-[8px] border border-[#DEDCD4] bg-white"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E8E6DF] px-5 py-3.5 sm:px-6">
        <div>
          <span className="text-sm font-semibold text-[#141413]">Your business, in one connected workspace</span>
          <p className="mt-0.5 text-xs text-[#6E6C65]">Each app shares the same customer and operational record.</p>
        </div>
        <span className="rounded-full bg-[#E4F7F5] px-3 py-1 text-xs font-medium text-[#08736E]">
          One system
        </span>
      </div>

      {/* Stage selector strip */}
      <div className="border-b border-[#E8E6DF] bg-[#FAF9F6] px-4 py-4 sm:px-5">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
          {FLOW_STAGES.map((stage) => {
            const isActive = stage.id === activeStage.id;
            return (
              <div className="relative" key={stage.id}>
                <button
                  aria-pressed={isActive}
                  className={`h-full w-full rounded-xl border p-3 text-left transition-all hover:-translate-y-0.5 hover:shadow-sm ${
                    isActive
                      ? `${stage.tone} ring-1 ring-[#141413]/10`
                      : "border-[#DEDCD4] bg-white text-[#141413] hover:border-[#B8B5AA]"
                  }`}
                  onClick={() => setActiveId(stage.id)}
                  type="button"
                >
                  <span className={`flex h-9 w-9 items-center justify-center rounded-lg ${isActive ? "bg-white/70" : stage.tone}`}>
                    {iconFor(stage)}
                  </span>
                  <span className="mt-3 block text-sm font-semibold">
                    {stage.label}
                  </span>
                  <span className="mt-1 block font-mono text-[10px] opacity-65">APP {stage.step}</span>
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* Active stage breakdown */}
      <div className="grid grid-cols-1 divide-y divide-[#E8E6DF] md:grid-cols-3 md:divide-x md:divide-y-0">
        <div className="p-5">
          <p className="font-mono text-[11px] uppercase tracking-[0.1em] text-[#6E6C65]">
            Trigger &amp; Context
          </p>
          <p className="mt-2 text-sm leading-relaxed text-[#141413]">
            {activeStage.ownerAction}
          </p>
        </div>
        <div className="p-5">
          <p className="font-mono text-[11px] uppercase tracking-[0.1em] text-[#6E6C65]">
            Operational Record
          </p>
          <p className="mt-2 text-sm leading-relaxed text-[#141413]">
            {activeStage.systemRecord}
          </p>
        </div>
        <div className="p-5">
          <p className="font-mono text-[11px] uppercase tracking-[0.1em] text-[#0F5257]">
            Connected Handoff
          </p>
          <p className="mt-2 text-sm leading-relaxed text-[#141413]">
            {activeStage.handoff}
          </p>
        </div>
      </div>
    </div>
  );
}
