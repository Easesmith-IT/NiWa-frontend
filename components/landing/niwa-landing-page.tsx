"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Check,
  Menu,
  X,
} from "lucide-react";

import { HeroWorkflowDiagram } from "./workflow-diagram";

const NAV_LINKS = [
  { href: "#problem", label: "The Problem" },
  { href: "#flow", label: "Connected Flow" },
  { href: "#outcomes", label: "Outcomes" },
  { href: "#use-cases", label: "Use Cases" },
];

const SCATTERED_BREAKDOWNS = [
  {
    area: "Enquiries",
    reality: "Inbound messages arrive on WhatsApp, Meta Lead forms, and phone calls with no shared queue.",
  },
  {
    area: "Follow-ups",
    reality: "Promises to call back or send a quote live in notebooks, sticky notes, or the owner's memory.",
  },
  {
    area: "Calls",
    reality: "Staff answer or miss calls without knowing what was promised in chat or what order is open.",
  },
  {
    area: "Orders",
    reality: "Confirmed requests are re-typed into separate billing sheets, creating delays and stock mismatches.",
  },
  {
    area: "Invoices & Payments",
    reality: "Bills go out late and owners spend evenings chasing who paid, who owes, and what was delivered.",
  },
];

const BEFORE_STEPS = [
  "Customer enquires on WhatsApp; owner screenshots it to a colleague.",
  "Follow-up is remembered two days later—or missed during a busy afternoon.",
  "Phone call happens with no transcript, summary, or link to the chat.",
  "Order details are copied manually into a spreadsheet or billing tool.",
  "Invoice is sent separately; payment status is checked in bank statements.",
  "Owner asks staff every evening: 'What is pending today?'",
];

const AFTER_STEPS = [
  { stage: "Enquiry", detail: "WhatsApp and Meta Leads land in one shared Inbox with contact history." },
  { stage: "Follow-up", detail: "Tasks, CRM pipeline stages, and scheduled messages keep the next step assigned." },
  { stage: "Call", detail: "AI Calling and voice logs attach transcripts, recordings, and dispositions to the thread." },
  { stage: "Order", detail: "Quotes convert to sales orders linked directly to products and inventory." },
  { stage: "Invoice", detail: "Invoices generate from the order with clear receivable balances." },
  { stage: "Payment", detail: "Payments reconcile against open invoices inside Sales & Finance." },
  { stage: "Insight", detail: "Today's attention queue and Voice Control surface what needs action now." },
];

const OUTCOME_STORIES = [
  {
    index: "01",
    outcome: "Keep customer work moving",
    summary:
      "Stop letting enquiries cool down between channels. NiWa brings WhatsApp conversations, Meta Leads, CRM contacts, deals, and follow-up tasks into one operational queue—so nothing waits on someone remembering to check another app.",
    capabilities: [
      "Shared Inbox with Meta WhatsApp Business Cloud API and Meta Leads ingestion",
      "Contacts, Companies, Deals, Pipelines, Notes, and due-date Tasks",
      "AI Agents for routine replies with instant human takeover (AI Paused / Human Only)",
      "Campaigns, Quick Replies, and approved Templates when outreach is needed",
    ],
    diagramSteps: [
      { node: "WhatsApp / Meta Lead", note: "Enquiry captured" },
      { node: "AI Agent or Staff", note: "Qualified & replied" },
      { node: "CRM & Task", note: "Follow-up assigned" },
    ],
  },
  {
    index: "02",
    outcome: "Turn routine work into repeatable operations",
    summary:
      "When an enquiry turns into a commitment, the rest of the business shouldn't have to re-type it. NiWa connects quotes, sales orders, inventory, purchasing, invoices, and payments into a single structured chain.",
    capabilities: [
      "Quotes, Sales Orders, Invoices, Returns, and Payment tracking in one ledger",
      "Product catalog with Categories, Brands, Units, Stock Locations, and Movements",
      "Purchasing Orders & Suppliers so stock replenishment stays tied to demand",
      "Rule-based Automations and Scheduled Messages for consistent execution",
    ],
    diagramSteps: [
      { node: "Quote -> Order", note: "Stock checked" },
      { node: "Invoice Issued", note: "Receivable tracked" },
      { node: "Payment Recorded", note: "Finance reconciled" },
    ],
  },
  {
    index: "03",
    outcome: "Ask, act, and understand faster",
    summary:
      "AI in NiWa is not a decorative chatbot—it is a practical way to handle calls and query live operations. Use AI Calling for structured inbound and outbound calls, and Voice Control to check orders, messages, and summaries hands-free.",
    capabilities: [
      "AI Calling with inbound/outbound call logs, recordings, transcripts, and dispositions",
      "Voice Control fast-path lookups for customer follow-ups, orders, and message queries",
      "Spoken daily summaries and instant WhatsApp reply drafting",
      "Today attention view showing awaiting replies, overdue tasks, and pending orders",
    ],
    diagramSteps: [
      { node: "Voice / AI Call", note: "Ask or qualify" },
      { node: "Transcript & Lookup", note: "Verified against records" },
      { node: "Next Action", note: "Draft, task, or summary" },
    ],
  },
];

const USE_CASES = [
  {
    sector: "Clinics & Patient Operations",
    problem: "Appointment enquiries, missed callbacks, and follow-up instructions get lost between reception desks.",
    workflow: "Enquiries arrive in Inbox, AI Calling confirms bookings, tasks track follow-ups, and billing stays linked to the patient record.",
  },
  {
    sector: "Distribution, Wholesale & Retail",
    problem: "Order confirmations happen in chat while stock counts, purchase orders, and overdue invoices live elsewhere.",
    workflow: "Orders pull directly from the product catalog and stock locations, generate invoices, and track payments in Finance.",
  },
  {
    sector: "Service & Field Businesses",
    problem: "Owners spend evenings calling back leads, checking quote status, and asking staff which jobs were paid.",
    workflow: "Meta Leads feed into CRM pipelines, Voice Control answers order and message queries, and Today surfaces overdue work.",
  },
];

const INTEGRATIONS = [
  { name: "Meta WhatsApp Business Cloud API", role: "Verified messaging channel, templates, media, and delivery receipts" },
  { name: "Meta Leads", role: "Direct lead capture into CRM contacts and follow-up queues" },
  { name: "AI Calling & Telephony", role: "Inbound and outbound calls with transcripts, recordings, and summaries" },
  { name: "Voice Assistant", role: "Fast-path voice queries for orders, messages, summaries, and drafts" },
  { name: "Webhooks & API Logs", role: "Auditable event delivery and developer visibility across workflows" },
  { name: "Modular Workspace & Roles", role: "Enable only the modules your business uses with role-based permissions" },
];

export function NiwaLandingPage() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [demoName, setDemoName] = useState("");
  const [demoEmail, setDemoEmail] = useState("");
  const [demoFocus, setDemoFocus] = useState("Enquiry to payment workflow");
  const [demoSubmitted, setDemoSubmitted] = useState(false);

  const handleDemoSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!demoName.trim() || !demoEmail.trim()) {
      return;
    }
    setDemoSubmitted(true);
  };

  return (
    <div className="min-h-screen bg-[#F6F5F1] text-[#141413] antialiased selection:bg-[#0F5257] selection:text-white">
      {/* Top Navigation */}
      <header className="sticky top-0 z-30 border-b border-[#DEDCD4] bg-[#F6F5F1]">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-4 sm:px-8">
          <Link className="flex items-center gap-2.5" href="/">
            <span className="flex h-7 w-7 items-center justify-center rounded-[4px] border border-[#141413] bg-[#141413] font-mono text-xs font-semibold tracking-tight text-white">
              N
            </span>
            <span className="text-base font-semibold tracking-tight text-[#141413]">
              NiWa
            </span>
          </Link>

          <nav aria-label="Primary" className="hidden items-center gap-7 md:flex">
            {NAV_LINKS.map((item) => (
              <a
                className="text-sm text-[#4B4A45] transition-colors hover:text-[#141413]"
                href={item.href}
                key={item.href}
              >
                {item.label}
              </a>
            ))}
          </nav>

          <div className="hidden items-center gap-3 md:flex">
            <Link
              className="rounded-[6px] border border-[#DEDCD4] bg-white px-3.5 py-2 text-sm font-medium text-[#141413] transition-colors hover:border-[#B8B5AA]"
              href="/login"
            >
              Sign in
            </Link>
            <Link
              className="rounded-[6px] bg-[#0F5257] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#0B3E42]"
              href="/register"
            >
              Get started
            </Link>
          </div>

          <button
            aria-expanded={mobileMenuOpen}
            aria-label={mobileMenuOpen ? "Close navigation menu" : "Open navigation menu"}
            className="rounded-[6px] border border-[#DEDCD4] bg-white p-2 text-[#141413] md:hidden"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            type="button"
          >
            {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>

        {mobileMenuOpen ? (
          <div className="border-t border-[#DEDCD4] bg-[#F6F5F1] px-5 py-4 md:hidden">
            <nav aria-label="Mobile" className="flex flex-col gap-3">
              {NAV_LINKS.map((item) => (
                <a
                  className="py-1 text-sm font-medium text-[#141413]"
                  href={item.href}
                  key={item.href}
                  onClick={() => setMobileMenuOpen(false)}
                >
                  {item.label}
                </a>
              ))}
              <div className="mt-2 flex flex-col gap-2 border-t border-[#DEDCD4] pt-3">
                <Link
                  className="rounded-[6px] border border-[#DEDCD4] bg-white px-4 py-2.5 text-center text-sm font-medium text-[#141413]"
                  href="/login"
                  onClick={() => setMobileMenuOpen(false)}
                >
                  Sign in
                </Link>
                <Link
                  className="rounded-[6px] bg-[#0F5257] px-4 py-2.5 text-center text-sm font-medium text-white"
                  href="/register"
                  onClick={() => setMobileMenuOpen(false)}
                >
                  Get started
                </Link>
              </div>
            </nav>
          </div>
        ) : null}
      </header>

      <main>
        {/* 1) Restrained Hero with Single Workflow Visual */}
        <section className="border-b border-[#DEDCD4] py-14 sm:py-20">
          <div className="mx-auto max-w-6xl px-5 sm:px-8">
            <div className="max-w-3xl">
              <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#0F5257]">
                Business Operations System
              </p>
              <h1 className="mt-4 text-4xl font-semibold tracking-[-0.03em] text-[#141413] sm:text-5xl lg:text-[56px] lg:leading-[1.06]">
                Run the work.
                <br />
                Not after the work.
              </h1>
              <p className="mt-5 max-w-2xl text-base leading-relaxed text-[#4B4A45] sm:text-lg">
                Scattered enquiries, forgotten follow-ups, unlogged calls, manual orders, late
                invoices, and uncollected payments turn business owners into the reminder system.
                NiWa connects the entire operational chain in one workspace.
              </p>
              <div className="mt-8 flex flex-wrap items-center gap-3">
                <Link
                  className="inline-flex items-center gap-2 rounded-[6px] bg-[#0F5257] px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#0B3E42]"
                  href="/register"
                >
                  Create free workspace
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  className="inline-flex items-center rounded-[6px] border border-[#DEDCD4] bg-white px-5 py-2.5 text-sm font-medium text-[#141413] transition-colors hover:border-[#B8B5AA]"
                  href="/login"
                >
                  Sign in to workspace
                </Link>
              </div>
            </div>

            <div className="mt-12">
              <HeroWorkflowDiagram />
            </div>
          </div>
        </section>

        {/* 2) Editorial Problem Section */}
        <section className="border-b border-[#DEDCD4] bg-white py-16 sm:py-24" id="problem">
          <div className="mx-auto max-w-6xl px-5 sm:px-8">
            <div className="grid grid-cols-1 gap-12 lg:grid-cols-12">
              <div className="lg:col-span-5">
                <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#6E6C65]">
                  01 / The Operational Problem
                </p>
                <h2 className="mt-3 text-2xl font-semibold tracking-[-0.02em] text-[#141413] sm:text-3xl">
                  When tools don&apos;t connect, the owner becomes the glue.
                </h2>
                <p className="mt-4 text-sm leading-relaxed text-[#4B4A45] sm:text-base">
                  Most growing teams already have chat apps, spreadsheets, call logs, and billing
                  software. The breakdown happens in the spaces between them—where every handoff
                  depends on someone remembering to follow through.
                </p>
              </div>

              <div className="lg:col-span-7">
                <div className="divide-y divide-[#E8E6DF] rounded-[8px] border border-[#DEDCD4] bg-[#FAF9F6]">
                  {SCATTERED_BREAKDOWNS.map((item) => (
                    <div
                      className="grid grid-cols-1 gap-2 px-5 py-4 sm:grid-cols-12 sm:gap-4"
                      key={item.area}
                    >
                      <div className="sm:col-span-4">
                        <span className="text-sm font-semibold text-[#141413]">
                          {item.area}
                        </span>
                      </div>
                      <div className="sm:col-span-8">
                        <p className="text-sm leading-relaxed text-[#4B4A45]">
                          {item.reality}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 3) Before / After Connected Work Flow */}
        <section className="border-b border-[#DEDCD4] py-16 sm:py-24" id="flow">
          <div className="mx-auto max-w-6xl px-5 sm:px-8">
            <div className="max-w-2xl">
              <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#6E6C65]">
                02 / Before &amp; After
              </p>
              <h2 className="mt-3 text-2xl font-semibold tracking-[-0.02em] text-[#141413] sm:text-3xl">
                From manual chasing to one connected operational flow.
              </h2>
            </div>

            <div className="mt-10 grid grid-cols-1 gap-6 lg:grid-cols-2">
              {/* Before */}
              <div className="rounded-[8px] border border-[#DEDCD4] bg-white p-6 sm:p-8">
                <div className="flex items-center justify-between border-b border-[#E8E6DF] pb-4">
                  <span className="font-mono text-xs uppercase tracking-[0.1em] text-[#6E6C65]">
                    Before NiWa
                  </span>
                  <span className="rounded-[4px] border border-[#DEDCD4] bg-[#FAF9F6] px-2.5 py-1 font-mono text-[11px] text-[#4B4A45]">
                    Owner-driven reminders
                  </span>
                </div>
                <ol className="mt-6 space-y-4">
                  {BEFORE_STEPS.map((step, idx) => (
                    <li className="flex items-start gap-3" key={step}>
                      <span className="mt-0.5 font-mono text-xs text-[#6E6C65]">
                        0{idx + 1}
                      </span>
                      <span className="text-sm leading-relaxed text-[#4B4A45]">{step}</span>
                    </li>
                  ))}
                </ol>
              </div>

              {/* After */}
              <div className="rounded-[8px] border border-[#0F5257] bg-white p-6 sm:p-8">
                <div className="flex items-center justify-between border-b border-[#E8E6DF] pb-4">
                  <span className="font-mono text-xs uppercase tracking-[0.1em] text-[#0F5257]">
                    With NiWa
                  </span>
                  <span className="rounded-[4px] border border-[#C6DCDD] bg-[#EDF4F4] px-2.5 py-1 font-mono text-[11px] text-[#0F5257]">
                    Enquiry to insight
                  </span>
                </div>
                <ol className="mt-6 space-y-3.5">
                  {AFTER_STEPS.map((item, idx) => (
                    <li className="flex items-start gap-3" key={item.stage}>
                      <span className="mt-0.5 font-mono text-xs font-medium text-[#0F5257]">
                        0{idx + 1}
                      </span>
                      <div className="text-sm leading-relaxed">
                        <span className="font-semibold text-[#141413]">{item.stage}: </span>
                        <span className="text-[#4B4A45]">{item.detail}</span>
                      </div>
                    </li>
                  ))}
                </ol>
              </div>
            </div>
          </div>
        </section>

        {/* 4) Three Large Outcome-Led Stories */}
        <section className="border-b border-[#DEDCD4] bg-white py-16 sm:py-24" id="outcomes">
          <div className="mx-auto max-w-6xl px-5 sm:px-8">
            <div className="max-w-2xl">
              <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#6E6C65]">
                03 / Core Outcomes
              </p>
              <h2 className="mt-3 text-2xl font-semibold tracking-[-0.02em] text-[#141413] sm:text-3xl">
                Built around the work that keeps a business running.
              </h2>
            </div>

            <div className="mt-12 space-y-8">
              {OUTCOME_STORIES.map((story) => (
                <article
                  className="rounded-[8px] border border-[#DEDCD4] bg-[#FAF9F6] p-6 sm:p-8 lg:p-10"
                  key={story.index}
                >
                  <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
                    <div className="lg:col-span-7">
                      <span className="font-mono text-xs text-[#0F5257]">
                        OUTCOME {story.index}
                      </span>
                      <h3 className="mt-2 text-2xl font-semibold tracking-[-0.02em] text-[#141413]">
                        {story.outcome}
                      </h3>
                      <p className="mt-3 text-sm leading-relaxed text-[#4B4A45] sm:text-base">
                        {story.summary}
                      </p>

                      <ul className="mt-6 space-y-2.5">
                        {story.capabilities.map((cap) => (
                          <li className="flex items-start gap-2.5 text-sm text-[#141413]" key={cap}>
                            <Check
                              aria-hidden="true"
                              className="mt-0.5 h-4 w-4 shrink-0 text-[#0F5257]"
                            />
                            <span>{cap}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    {/* Conceptual workflow schematic */}
                    <div className="flex flex-col justify-center lg:col-span-5">
                      <div className="rounded-[8px] border border-[#DEDCD4] bg-white p-5">
                        <p className="font-mono text-[11px] uppercase tracking-[0.1em] text-[#6E6C65]">
                          Operational Sequence
                        </p>
                        <div className="mt-4 space-y-3">
                          {story.diagramSteps.map((step, stepIdx) => (
                            <div key={step.node}>
                              <div className="flex items-center justify-between rounded-[6px] border border-[#E8E6DF] bg-[#FAF9F6] px-4 py-3">
                                <span className="text-sm font-medium text-[#141413]">
                                  {step.node}
                                </span>
                                <span className="font-mono text-[11px] text-[#0F5257]">
                                  {step.note}
                                </span>
                              </div>
                              {stepIdx < story.diagramSteps.length - 1 ? (
                                <div className="flex justify-center py-1">
                                  <span className="h-3 w-px bg-[#DEDCD4]" />
                                </div>
                              ) : null}
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* 5) Industry / Use-Case & Integration Proof */}
        <section className="border-b border-[#DEDCD4] py-16 sm:py-24" id="use-cases">
          <div className="mx-auto max-w-6xl px-5 sm:px-8">
            <div className="max-w-2xl">
              <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#6E6C65]">
                04 / Use Cases &amp; Integrations
              </p>
              <h2 className="mt-3 text-2xl font-semibold tracking-[-0.02em] text-[#141413] sm:text-3xl">
                Modular operations adapted to how your team works.
              </h2>
            </div>

            <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-3">
              {USE_CASES.map((item) => (
                <div
                  className="flex flex-col justify-between rounded-[8px] border border-[#DEDCD4] bg-white p-6"
                  key={item.sector}
                >
                  <div>
                    <h3 className="text-base font-semibold text-[#141413]">{item.sector}</h3>
                    <p className="mt-3 text-sm leading-relaxed text-[#6E6C65]">
                      {item.problem}
                    </p>
                  </div>
                  <div className="mt-5 border-t border-[#E8E6DF] pt-4">
                    <p className="font-mono text-[10px] uppercase tracking-[0.1em] text-[#0F5257]">
                      In NiWa
                    </p>
                    <p className="mt-1.5 text-sm leading-relaxed text-[#141413]">
                      {item.workflow}
                    </p>
                  </div>
                </div>
              ))}
            </div>

            {/* Integration proof */}
            <div className="mt-12 rounded-[8px] border border-[#DEDCD4] bg-white">
              <div className="border-b border-[#E8E6DF] px-6 py-4">
                <span className="font-mono text-xs uppercase tracking-[0.1em] text-[#6E6C65]">
                  Verified Platform Capabilities &amp; Channels
                </span>
              </div>
              <div className="grid grid-cols-1 divide-y divide-[#E8E6DF] sm:grid-cols-2 sm:divide-x sm:divide-y-0 lg:grid-cols-3">
                {INTEGRATIONS.map((integration, idx) => (
                  <div
                    className={`p-5 ${idx >= 3 ? "sm:border-t sm:border-[#E8E6DF]" : ""}`}
                    key={integration.name}
                  >
                    <p className="text-sm font-semibold text-[#141413]">{integration.name}</p>
                    <p className="mt-1.5 text-sm leading-relaxed text-[#4B4A45]">
                      {integration.role}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* 6) Focused Demo CTA */}
        <section className="py-16 sm:py-24" id="demo">
          <div className="mx-auto max-w-4xl px-5 sm:px-8">
            <div className="rounded-[8px] border border-[#DEDCD4] bg-white p-6 sm:p-10">
              <div className="grid grid-cols-1 gap-8 md:grid-cols-12">
                <div className="md:col-span-6">
                  <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#0F5257]">
                    Walkthrough
                  </p>
                  <h2 className="mt-3 text-2xl font-semibold tracking-[-0.02em] text-[#141413] sm:text-3xl">
                    See your own workflow inside NiWa.
                  </h2>
                  <p className="mt-3 text-sm leading-relaxed text-[#4B4A45]">
                    Share where enquiries and follow-ups currently slip. We&apos;ll walk through
                    how Inbox, CRM, AI Calling, Sales, and Voice Control fit your actual operation.
                  </p>
                  <div className="mt-6 border-t border-[#E8E6DF] pt-5">
                    <p className="text-xs text-[#6E6C65]">Already have an account?</p>
                    <Link
                      className="mt-1.5 inline-flex items-center gap-1.5 text-sm font-medium text-[#0F5257] hover:underline"
                      href="/login"
                    >
                      Sign in to your NiWa workspace
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </div>

                <div className="md:col-span-6">
                  {demoSubmitted ? (
                    <div className="flex h-full flex-col justify-center rounded-[8px] border border-[#C6DCDD] bg-[#EDF4F4] p-6">
                      <p className="font-mono text-xs uppercase tracking-[0.1em] text-[#0F5257]">
                        Request noted
                      </p>
                      <h3 className="mt-2 text-lg font-semibold text-[#141413]">
                        Thank you, {demoName}.
                      </h3>
                      <p className="mt-2 text-sm leading-relaxed text-[#4B4A45]">
                        We&apos;ve recorded your walkthrough interest for{" "}
                        <span className="font-medium text-[#141413]">{demoFocus}</span> ({demoEmail}).
                      </p>
                      <button
                        className="mt-5 self-start rounded-[6px] border border-[#DEDCD4] bg-white px-4 py-2 text-xs font-medium text-[#141413] hover:border-[#B8B5AA]"
                        onClick={() => {
                          setDemoSubmitted(false);
                          setDemoName("");
                          setDemoEmail("");
                        }}
                        type="button"
                      >
                        Submit another request
                      </button>
                    </div>
                  ) : (
                    <form className="space-y-4" onSubmit={handleDemoSubmit}>
                      <div>
                        <label
                          className="block text-xs font-medium text-[#141413]"
                          htmlFor="demo-name"
                        >
                          Your name
                        </label>
                        <input
                          className="mt-1.5 w-full rounded-[6px] border border-[#DEDCD4] bg-[#FAF9F6] px-3.5 py-2 text-sm text-[#141413] placeholder:text-[#8A877E] focus:border-[#0F5257] focus:outline-none"
                          id="demo-name"
                          onChange={(e) => setDemoName(e.target.value)}
                          placeholder="Aarav Mehta"
                          required
                          type="text"
                          value={demoName}
                        />
                      </div>

                      <div>
                        <label
                          className="block text-xs font-medium text-[#141413]"
                          htmlFor="demo-email"
                        >
                          Work email
                        </label>
                        <input
                          className="mt-1.5 w-full rounded-[6px] border border-[#DEDCD4] bg-[#FAF9F6] px-3.5 py-2 text-sm text-[#141413] placeholder:text-[#8A877E] focus:border-[#0F5257] focus:outline-none"
                          id="demo-email"
                          onChange={(e) => setDemoEmail(e.target.value)}
                          placeholder="name@company.com"
                          required
                          type="email"
                          value={demoEmail}
                        />
                      </div>

                      <div>
                        <label
                          className="block text-xs font-medium text-[#141413]"
                          htmlFor="demo-focus"
                        >
                          Primary workflow focus
                        </label>
                        <select
                          className="mt-1.5 w-full rounded-[6px] border border-[#DEDCD4] bg-[#FAF9F6] px-3.5 py-2 text-sm text-[#141413] focus:border-[#0F5257] focus:outline-none"
                          id="demo-focus"
                          onChange={(e) => setDemoFocus(e.target.value)}
                          value={demoFocus}
                        >
                          <option value="Enquiry to payment workflow">
                            Enquiry to payment workflow
                          </option>
                          <option value="Inbox, WhatsApp & AI Agents">
                            Inbox, WhatsApp &amp; AI Agents
                          </option>
                          <option value="AI Calling & Voice Control">
                            AI Calling &amp; Voice Control
                          </option>
                          <option value="Orders, Inventory & Finance">
                            Orders, Inventory &amp; Finance
                          </option>
                        </select>
                      </div>

                      <button
                        className="w-full rounded-[6px] bg-[#0F5257] px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#0B3E42]"
                        type="submit"
                      >
                        Request walkthrough
                      </button>
                    </form>
                  )}
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Restrained Footer */}
      <footer className="border-t border-[#DEDCD4] bg-white py-10">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-6 px-5 sm:flex-row sm:items-center sm:px-8">
          <div>
            <div className="flex items-center gap-2">
              <span className="flex h-6 w-6 items-center justify-center rounded-[4px] border border-[#141413] bg-[#141413] font-mono text-[11px] font-semibold text-white">
                N
              </span>
              <span className="text-sm font-semibold text-[#141413]">NiWa</span>
            </div>
            <p className="mt-1.5 text-xs text-[#6E6C65]">
              Run the work. Not after the work.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-5 text-xs text-[#4B4A45]">
            <Link className="hover:text-[#141413]" href="/login">
              Sign in
            </Link>
            <Link className="hover:text-[#141413]" href="/data-deletion">
              Data Deletion
            </Link>
            <Link className="hover:text-[#141413]" href="/data-deletion-instructions">
              Deletion Instructions
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
