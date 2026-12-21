"use client";

import { useState } from "react";
import Link from "next/link";
import { Commissioner, Red_Hat_Display, Red_Hat_Mono } from "next/font/google";
import {
  ArrowRight,
  BadgeCheck,
  Banknote,
  BatteryFull,
  BellRing,
  BookOpen,
  Calendar,
  CalendarCheck,
  CheckCircle2,
  CircleDollarSign,
  Contact,
  Eye,
  FileSpreadsheet,
  Hand,
  Handshake,
  Headset,
  Home,
  ListChecks,
  Menu,
  MessageSquare,
  PartyPopper,
  Phone,
  PhoneCall,
  Quote,
  ReceiptText,
  ShoppingBag,
  Signal,
  Smartphone,
  Sparkles,
  ThumbsUp,
  Users,
  Wallet,
  X,
} from "lucide-react";

import "./landing.css";

const redHatDisplay = Red_Hat_Display({
  subsets: ["latin"],
  weight: ["700", "800", "900"],
  variable: "--font-niwa-display",
  display: "swap",
});

const commissioner = Commissioner({
  subsets: ["latin"],
  weight: ["400", "500", "700"],
  variable: "--font-niwa-body",
  display: "swap",
});

const redHatMono = Red_Hat_Mono({
  subsets: ["latin"],
  weight: ["500", "600"],
  variable: "--font-niwa-mono",
  display: "swap",
});

const PLAY_STORE_URL =
  "https://play.google.com/store/apps/details?id=com.easesmith.niwa.app&pcampaignid=web_share";

const NAV_LINKS = [
  { href: "#benefits", label: "Why NiWa" },
  { href: "#showcase", label: "See it in action" },
  { href: "#offerings", label: "What you get" },
  { href: "#ask-niwa", label: "Helpful AI" },
];

type StoryTabId = "1" | "2" | "3";
type AiPromptId = "calls" | "remind" | "bill";

const STORY_TABS: {
  id: StoryTabId;
  label: string;
  Icon: typeof Hand;
  heading: string;
  body: string;
  cardTag: string;
  cardTitle: string;
  badge: string;
  badgeClass: string;
  cardBody: string;
  statusIcon: typeof CheckCircle2;
  statusText: string;
  statusClass: string;
}[] = [
  {
    id: "1",
    label: "1. Follow up on time",
    Icon: Hand,
    heading: "Remember every promise",
    body: 'When a customer says "call me back on Friday," NiWa sets the reminder for you and puts their last conversation right in front of you.',
    cardTag: "CUSTOMER CARD",
    cardTitle: "Maya Patel · Sunnyvale Bakery",
    badge: "Due Today · 2:00 PM",
    badgeClass: "bg-[#B2F746] text-[#1A1B25]",
    cardBody:
      '"Hey Maya! Checking in on your Friday pastry box order—want to lock in the same 40 boxes as last week?"',
    statusIcon: CheckCircle2,
    statusText: "Reminder sent to Marcus automatically",
    statusClass: "text-[#0002D6]",
  },
  {
    id: "2",
    label: "2. Send the order",
    Icon: ShoppingBag,
    heading: 'Turn a "yes" into an order',
    body: "No re-typing numbers into another program. One click turns Maya's approved quote into a clean order and branded bill.",
    cardTag: "ORDER & BILL",
    cardTitle: "Friday Pastry Order (#842)",
    badge: "₹14,250.00",
    badgeClass: "bg-[#2B34F0] text-white",
    cardBody:
      "Sent straight to Maya's WhatsApp and Email with a one-tap pay button.",
    statusIcon: Eye,
    statusText: "Opened by Maya 1 hour ago",
    statusClass: "text-[#454556]",
  },
  {
    id: "3",
    label: "3. Get paid",
    Icon: CircleDollarSign,
    heading: "Get paid, stress-free",
    body: "See who has paid and who still owes at a single glance. Receipts go out automatically the moment money lands.",
    cardTag: "PAYMENT RECEIVED",
    cardTitle: "Paid in full by Sunnyvale Bakery",
    badge: "Paid",
    badgeClass: "bg-[#B2F746] text-[#1A1B25]",
    cardBody:
      "Receipt emailed to Maya and your books are updated—zero manual data entry.",
    statusIcon: BadgeCheck,
    statusText: "All caught up!",
    statusClass: "text-[#2C4600]",
  },
];

const AI_PROMPTS: Record<
  AiPromptId,
  {
    tabLabel: string;
    mobileTabLabel: string;
    title: string;
    intro: string;
    cards: { name: string; meta: string }[];
    footer: string;
    cta: string;
    ctaIsCall?: boolean;
  }
> = {
  calls: {
    tabLabel: "Who do I call today?",
    mobileTabLabel: "Who do I call?",
    title: "Who do I call today?",
    intro: "Here are the 2 people waiting to hear from you today:",
    cards: [
      {
        name: "Maya Patel · Sunnyvale Bakery",
        meta: "2:00 PM · Friday pastry order",
      },
      {
        name: "Rajesh Nair · Apex Supply",
        meta: "4:00 PM · Quick renewal chat",
      },
    ],
    footer: "Want me to dial Maya first or send a quick text?",
    cta: "Call Maya now",
    ctaIsCall: true,
  },
  remind: {
    tabLabel: "Remind unpaid customers",
    mobileTabLabel: "Remind unpaid",
    title: "Remind unpaid customers",
    intro:
      "2 customers have bills a few days past due—ready to send a polite nudge:",
    cards: [
      { name: "Apex Supply Co.", meta: "₹4,120 · Polite WhatsApp reminder" },
      { name: "Northstar Retail", meta: "₹2,890 · Friendly email nudge" },
    ],
    footer: "Includes a one-tap pay link so they can settle in seconds.",
    cta: "Send friendly nudges",
  },
  bill: {
    tabLabel: "Send Maya her bill",
    mobileTabLabel: "Send Maya's bill",
    title: "Send Maya her bill",
    intro: "Ready to send Invoice #842 for Friday’s 40 pastry boxes:",
    cards: [
      { name: "Sunnyvale Bakery", meta: "Total: ₹14,250.00" },
      { name: "Delivery", meta: "WhatsApp + Email with pay link" },
    ],
    footer: "We will send her a receipt automatically once she pays.",
    cta: "Send bill now",
  },
};

function GooglePlayBadge({
  compact = false,
  size = "md",
}: {
  compact?: boolean;
  size?: "sm" | "md" | "lg";
}) {
  const iconClass =
    size === "lg"
      ? "h-8 w-8 shrink-0"
      : size === "sm"
        ? "h-5 w-5 shrink-0"
        : compact
          ? "h-6 w-6 shrink-0"
          : "h-7 w-7 shrink-0";
  const padClass =
    size === "lg"
      ? "px-8 py-3 gap-2"
      : size === "sm"
        ? "px-3 py-2.5 gap-2"
        : compact
          ? "px-4 py-2 gap-2"
          : "px-6 py-2.5 gap-2";
  const titleClass =
    size === "lg"
      ? "text-[20px] leading-[26px] font-bold"
      : size === "sm"
        ? "text-[14px] leading-[20px] font-bold"
        : "text-[16px] leading-[22px] font-bold";

  return (
    <a
      href={PLAY_STORE_URL}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Get it on Google Play"
      className={`inline-flex items-center justify-center rounded-[12px] border-2 border-[#1A1B25] bg-[#1A1B25] text-white transition-transform duration-150 hover:-translate-y-0.5 active:translate-y-0.5 ${
        size === "sm" || compact ? "neo-shadow-sm" : "neo-shadow"
      } ${padClass}`}
    >
      <svg className={iconClass} viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path
          d="M3.6 2.3C3.2 2.7 3 3.3 3 4.1V19.9C3 20.7 3.2 21.3 3.6 21.7L3.7 21.8L12.6 12.9V12.7V12.5L3.7 3.6L3.6 2.3Z"
          fill="#B2F746"
        />
        <path
          d="M15.6 15.9L12.6 12.9V12.7V12.5L15.6 9.5L15.7 9.6L19.2 11.6C20.2 12.2 20.2 13.1 19.2 13.7L15.7 15.7L15.6 15.9Z"
          fill="#FD5835"
        />
        <path
          d="M15.7 15.7L12.6 12.7L3.6 21.7C3.9 22 4.5 22.1 5.2 21.7L15.7 15.7Z"
          fill="#2B34F0"
        />
        <path
          d="M15.7 9.6L5.2 3.6C4.5 3.2 3.9 3.3 3.6 3.6L12.6 12.6L15.7 9.6Z"
          fill="#BEC2FF"
        />
      </svg>
      <span className="flex flex-col text-left leading-tight">
        <span className="font-nw-mono text-[11px] font-semibold uppercase tracking-[0.4px] text-[#B2F746] sm:text-[12px]">
          GET IT ON
        </span>
        <span className={`font-nw-display text-white ${titleClass}`}>
          Google Play
        </span>
      </span>
    </a>
  );
}

export function NiwaLandingPage() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activeStoryTab, setActiveStoryTab] = useState<StoryTabId>("1");
  const [activeAiPrompt, setActiveAiPrompt] = useState<AiPromptId>("calls");

  const currentAi = AI_PROMPTS[activeAiPrompt];

  return (
    <div
      className={`niwa-landing ${redHatDisplay.variable} ${commissioner.variable} ${redHatMono.variable} flex min-h-screen flex-col antialiased`}
    >
      {/* Top Navigation */}
      <header className="sticky top-0 z-40 border-b-2 border-[#1A1B25] bg-[#FBF8FF]">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:gap-6 lg:py-4">
          <Link
            href="/"
            className="flex items-center gap-2 rounded-[6px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2B34F0]"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/niwa-logo.png"
              alt="NiWa"
              className="h-7 w-auto object-contain sm:h-8"
            />
            <span className="hidden border-l border-[#C6C5D9] pl-2 font-nw-mono text-[12px] font-semibold tracking-[0.4px] text-[#454556] sm:inline">
              by Easesmith
            </span>
          </Link>

          <nav aria-label="Primary" className="hidden items-center gap-6 lg:flex">
            {NAV_LINKS.map((item) => (
              <a
                key={item.href}
                href={item.href}
                className="text-[14px] font-bold leading-[20px] tracking-[0.2px] text-[#1A1B25] transition-colors duration-150 hover:text-[#0002D6]"
              >
                {item.label}
              </a>
            ))}
          </nav>

          <div className="flex items-center gap-2">
            <Link
              href="/login"
              className="neo-shadow-sm hidden items-center justify-center rounded-full border-2 border-[#1A1B25] bg-white px-4 py-2.5 text-[14px] font-bold leading-[20px] tracking-[0.2px] text-[#1A1B25] transition-colors duration-150 hover:bg-[#B2F746] sm:inline-flex"
            >
              Sign in
            </Link>
            <Link
              href="/register"
              className="neo-shadow-sm sm:neo-shadow inline-flex items-center justify-center gap-1 rounded-full border-2 border-[#1A1B25] bg-[#0002D6] px-3.5 py-2 text-[14px] font-bold leading-[20px] tracking-[0.2px] text-white transition-transform duration-150 hover:-translate-y-0.5 active:translate-y-0.5 sm:px-6 sm:py-2.5"
            >
              <span className="sm:hidden">Book demo</span>
              <span className="hidden sm:inline">Book a friendly demo</span>
              <ArrowRight className="hidden h-4 w-4 sm:inline" aria-hidden="true" />
            </Link>
            <button
              type="button"
              aria-expanded={mobileMenuOpen}
              aria-controls="mobile-nav"
              aria-label={
                mobileMenuOpen ? "Close navigation menu" : "Open navigation menu"
              }
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              className="neo-shadow-sm inline-flex h-10 w-10 items-center justify-center rounded-full border-2 border-[#1A1B25] bg-white text-[#1A1B25] lg:hidden"
            >
              {mobileMenuOpen ? (
                <X className="h-5 w-5" aria-hidden="true" />
              ) : (
                <Menu className="h-5 w-5" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        {/* Expandable Mobile Nav */}
        {mobileMenuOpen && (
          <nav
            id="mobile-nav"
            aria-label="Mobile"
            className="flex flex-col gap-1 border-t border-[#C6C5D9] bg-[#F5F2FF] px-4 pb-4 pt-2 lg:hidden"
          >
            {NAV_LINKS.map((item) => (
              <a
                key={item.href}
                href={item.href}
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-[12px] px-3 py-2 text-[14px] font-bold text-[#1A1B25] hover:bg-[#B2F746]"
              >
                {item.label}
              </a>
            ))}
            <a
              href={PLAY_STORE_URL}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => setMobileMenuOpen(false)}
              className="rounded-[12px] px-3 py-2 text-[14px] font-bold text-[#1A1B25] hover:bg-[#B2F746]"
            >
              Get Android App
            </a>
            <Link
              href="/login"
              onClick={() => setMobileMenuOpen(false)}
              className="rounded-[12px] px-3 py-2 text-[14px] font-bold text-[#0002D6] hover:bg-[#B2F746] sm:hidden"
            >
              Sign in
            </Link>
          </nav>
        )}
      </header>

      <main className="flex-1">
        {/* Section 1: Hero */}
        <section className="mx-auto max-w-7xl px-4 pb-12 pt-8 sm:px-6 md:pb-16 md:pt-12 lg:pb-20 lg:pt-16">
          <div className="grid grid-cols-1 items-center gap-6 lg:grid-cols-12 lg:gap-8">
            {/* Left Sales Copy */}
            <div className="flex flex-col items-start gap-5 lg:col-span-7 lg:gap-6">
              <Link
                href="/register"
                className="neo-shadow-sm inline-flex items-center gap-2 rounded-full border-2 border-[#1A1B25] bg-white px-3 py-2 transition-transform duration-150 hover:-translate-y-0.5 sm:px-4"
              >
                <span
                  role="status"
                  aria-label="Live weekly walkthrough"
                  className="inline-block h-2.5 w-2.5 shrink-0 rounded-full border border-[#1A1B25] bg-[#FD5835] sm:h-3 sm:w-3"
                />
                <span className="font-nw-mono text-[12px] font-semibold tracking-[0.4px] text-[#1A1B25] sm:hidden">
                  Live Thursday · Save 6+ hrs/wk
                </span>
                <span className="hidden font-nw-mono text-[12px] font-semibold tracking-[0.4px] text-[#1A1B25] sm:inline">
                  Live walkthrough every Thursday · Save 6+ hrs a week
                </span>
                <span className="hidden items-center gap-1 text-[14px] font-bold text-[#0002D6] sm:inline-flex">
                  Save my seat
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </span>
              </Link>

              <h1 className="font-nw-display text-balance text-[32px] font-black leading-[36px] tracking-[-0.75px] text-[#1A1B25] md:text-[64px] md:leading-[68px] md:tracking-[-1.5px]">
                Your whole business, finally in{" "}
                <span className="neo-shadow-sm mt-1 inline-block rounded-[6px] border-2 border-[#1A1B25] bg-[#B2F746] px-2.5 py-0.5 md:mt-0 md:px-3">
                  one happy place.
                </span>
              </h1>

              <p className="max-w-prose text-pretty text-[15px] leading-[24px] text-[#454556] md:text-[18px] md:leading-[28px]">
                Keep track of customers, follow-ups, phone calls, orders, and
                getting paid—without juggling five different apps or messy
                spreadsheets.
              </p>

              {/* Desktop Hero CTAs */}
              <div className="hidden flex-wrap items-center gap-4 pt-2 sm:flex">
                <GooglePlayBadge size="md" />
                <Link
                  href="/register"
                  className="neo-shadow inline-flex items-center justify-center gap-2 rounded-full border-2 border-[#1A1B25] bg-[#0002D6] px-8 py-3.5 text-[14px] font-bold leading-[20px] tracking-[0.2px] text-white transition-transform duration-150 hover:-translate-y-0.5 active:translate-y-0.5"
                >
                  <Calendar className="h-5 w-5" aria-hidden="true" />
                  <span>Get a 15-min walkthrough</span>
                </Link>
                <a
                  href="#showcase"
                  className="neo-shadow-sm inline-flex items-center justify-center gap-2 rounded-full border-2 border-[#1A1B25] bg-white px-8 py-3.5 text-[14px] font-bold leading-[20px] tracking-[0.2px] text-[#1A1B25] transition-colors duration-150 hover:bg-[#B2F746]"
                >
                  See how it works
                </a>
              </div>

              {/* Mobile Hero CTAs */}
              <div className="flex w-full flex-col gap-2 sm:hidden">
                <Link
                  href="/register"
                  className="neo-shadow inline-flex w-full items-center justify-center gap-2 rounded-full border-2 border-[#1A1B25] bg-[#0002D6] px-6 py-3.5 text-[14px] font-bold leading-[20px] text-white"
                >
                  <Calendar className="h-5 w-5" aria-hidden="true" />
                  <span>Get a 15-min walkthrough</span>
                </Link>
                <div className="grid grid-cols-2 gap-2">
                  <GooglePlayBadge size="sm" />
                  <a
                    href="#showcase"
                    className="neo-shadow-sm inline-flex items-center justify-center rounded-full border-2 border-[#1A1B25] bg-white px-3 py-2.5 text-[14px] font-bold leading-[20px] text-[#1A1B25]"
                  >
                    See how it works
                  </a>
                </div>
              </div>

              <p className="font-nw-mono text-[12px] font-semibold tracking-[0.4px] text-[#454556]">
                Free Android app included · No messy setup · Built for real
                teams, not IT
              </p>
            </div>

            {/* Right Showcase Card */}
            <div className="lg:col-span-5">
              <div className="neo-shadow lg:neo-shadow-lg rounded-[28px] border-2 border-[#1A1B25] bg-white p-3 sm:p-4">
                <div className="relative overflow-hidden rounded-[20px] border-2 border-[#1A1B25] bg-[#F5F2FF]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/landing/hero-illustration.jpg"
                    alt="Colorful 3D illustration of NiWa connecting customers, calls, and payments"
                    className="h-52 w-full object-cover sm:h-80"
                  />
                  <div className="neo-shadow-sm absolute left-2.5 top-2.5 inline-flex items-center gap-1 rounded-full border-2 border-[#1A1B25] bg-[#B2F746] px-2.5 py-1 text-[#1A1B25] sm:left-3 sm:top-3 sm:gap-1.5 sm:px-3">
                    <ThumbsUp className="h-3.5 w-3.5" aria-hidden="true" />
                    <span className="font-nw-mono text-[12px] font-semibold tracking-[0.4px]">
                      ZERO STICKY NOTES
                    </span>
                  </div>
                </div>

                <div className="mt-3 flex items-center justify-between gap-2 rounded-[16px] border-2 border-[#1A1B25] bg-[#F5F2FF] p-3 sm:mt-4 sm:gap-4 sm:p-4">
                  <div className="flex items-center gap-2">
                    <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-2 border-[#1A1B25] bg-[#FD5835] text-[#1A1B25] sm:h-10 sm:w-10">
                      <PartyPopper className="h-4 w-4 sm:h-5 sm:w-5" aria-hidden="true" />
                    </span>
                    <div>
                      <p className="font-nw-display text-[16px] font-bold leading-[22px] text-[#1A1B25]">
                        Today&apos;s team wins
                      </p>
                      <p className="text-[12px] leading-[16px] text-[#454556] sm:text-[15px] sm:leading-[24px]">
                        12 follow-ups sent · 4 bills paid
                      </p>
                    </div>
                  </div>
                  <span className="shrink-0 rounded-full border border-[#1A1B25] bg-[#B2F746] px-2.5 py-1 font-nw-mono text-[12px] font-semibold tabular-nums tracking-[0.4px] text-[#1A1B25] sm:px-3">
                    +₹14,250
                  </span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Section 2: 3 Everyday Benefits */}
        <section
          id="benefits"
          className="border-y-2 border-[#1A1B25] bg-[#B2F746] py-12 lg:py-20"
        >
          <div className="mx-auto max-w-7xl px-4 sm:px-6">
            <div className="mb-6 flex max-w-2xl flex-col gap-2 lg:mb-8">
              <span className="inline-flex w-fit items-center rounded-full border-2 border-[#1A1B25] bg-white px-3 py-1 font-nw-mono text-[12px] font-semibold tracking-[0.4px] text-[#1A1B25]">
                WHY TEAMS LOVE NIWA
              </span>
              <h2 className="font-nw-display text-balance text-[30px] font-extrabold leading-[36px] tracking-[-0.5px] text-[#1A1B25] md:text-[48px] md:leading-[54px] md:tracking-[-1px]">
                Less busywork. More happy customers.
              </h2>
              <p className="text-pretty text-[15px] leading-[24px] text-[#1A1B25] md:text-[18px] md:leading-[28px]">
                You shouldn&apos;t have to dig through three inboxes just to
                answer one customer question. Here is what changes on day one.
              </p>
            </div>

            <div className="grid grid-cols-1 items-stretch gap-4 md:grid-cols-3 lg:gap-6">
              <article className="neo-shadow flex flex-col justify-between gap-3 rounded-[28px] border-2 border-[#1A1B25] bg-white p-6 lg:gap-4 lg:p-8">
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-[12px] border-2 border-[#1A1B25] bg-[#FD5835] text-[#1A1B25] lg:h-12 lg:w-12">
                  <BellRing className="h-5 w-5 lg:h-6 lg:w-6" aria-hidden="true" />
                </span>
                <div>
                  <h3 className="font-nw-display mb-2 text-[20px] font-bold leading-[26px] text-[#1A1B25] lg:text-[24px] lg:leading-[30px]">
                    Never forget a callback
                  </h3>
                  <p className="text-pretty text-[15px] leading-[24px] text-[#454556]">
                    Every promise, reminder, and quick note sits right next to
                    your customer&apos;s name—so warm leads never go cold.
                  </p>
                </div>
              </article>

              <article className="neo-shadow flex flex-col justify-between gap-3 rounded-[28px] border-2 border-[#1A1B25] bg-white p-6 lg:gap-4 lg:p-8">
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-[12px] border-2 border-[#1A1B25] bg-[#2B34F0] text-white lg:h-12 lg:w-12">
                  <Banknote className="h-5 w-5 lg:h-6 lg:w-6" aria-hidden="true" />
                </span>
                <div>
                  <h3 className="font-nw-display mb-2 text-[20px] font-bold leading-[26px] text-[#1A1B25] lg:text-[24px] lg:leading-[30px]">
                    Get paid without awkward chasing
                  </h3>
                  <p className="text-pretty text-[15px] leading-[24px] text-[#454556]">
                    Send clean bills in two clicks and let polite, automatic
                    reminders nudge late payers for you.
                  </p>
                </div>
              </article>

              <article className="neo-shadow flex flex-col justify-between gap-3 rounded-[28px] border-2 border-[#1A1B25] bg-white p-6 lg:gap-4 lg:p-8">
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-[12px] border-2 border-[#1A1B25] bg-[#B2F746] text-[#1A1B25] lg:h-12 lg:w-12">
                  <Users className="h-5 w-5 lg:h-6 lg:w-6" aria-hidden="true" />
                </span>
                <div>
                  <h3 className="font-nw-display mb-2 text-[20px] font-bold leading-[26px] text-[#1A1B25] lg:text-[24px] lg:leading-[30px]">
                    Everyone stays on the same page
                  </h3>
                  <p className="text-pretty text-[15px] leading-[24px] text-[#454556]">
                    No more &quot;did anyone reply to them?&quot; messages. Your
                    whole team sees the same simple story in seconds.
                  </p>
                </div>
              </article>
            </div>
          </div>
        </section>

        {/* Section 3: Clear, Simple Product Showcase */}
        <section
          id="showcase"
          className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:py-20"
        >
          <div className="mb-6 flex max-w-2xl flex-col gap-2 lg:mb-8">
            <span className="inline-flex w-fit items-center rounded-full border-2 border-[#1A1B25] bg-[#FD5835] px-3 py-1 font-nw-mono text-[12px] font-semibold tracking-[0.4px] text-[#1A1B25]">
              SEE IT IN ACTION
            </span>
            <h2 className="font-nw-display text-balance text-[30px] font-extrabold leading-[36px] tracking-[-0.5px] text-[#1A1B25] md:text-[48px] md:leading-[54px] md:tracking-[-1px]">
              How a normal day flows with NiWa.
            </h2>
            <p className="text-pretty text-[15px] leading-[24px] text-[#454556] md:text-[18px] md:leading-[28px]">
              Click through the three steps below to see how one customer goes
              from a quick hello to a paid order.
            </p>
          </div>

          <div className="neo-shadow-lg rounded-[28px] border-2 border-[#1A1B25] bg-[#F5F2FF] p-5 sm:p-6 lg:p-8">
            <div
              role="tablist"
              aria-label="How NiWa works"
              className="flex flex-wrap items-center gap-2 border-b-2 border-[#1A1B25] pb-4 lg:pb-6"
            >
              {STORY_TABS.map((tab) => {
                const isActive = activeStoryTab === tab.id;
                const Icon = tab.Icon;
                return (
                  <button
                    key={tab.id}
                    role="tab"
                    type="button"
                    id={`story-tab-${tab.id}`}
                    aria-selected={isActive}
                    aria-controls={`story-panel-${tab.id}`}
                    tabIndex={isActive ? 0 : -1}
                    onClick={() => setActiveStoryTab(tab.id)}
                    className={`inline-flex items-center gap-1.5 rounded-full border-2 border-[#1A1B25] px-4 py-2 text-[14px] font-bold leading-[20px] tracking-[0.2px] transition-colors duration-150 sm:px-6 sm:py-2.5 ${
                      isActive
                        ? "bg-[#1A1B25] text-white"
                        : "bg-white text-[#1A1B25] hover:bg-[#B2F746]"
                    }`}
                  >
                    <Icon className="h-4 w-4" aria-hidden="true" />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>

            {STORY_TABS.map((tab) => {
              const StatusIcon = tab.statusIcon;
              const isActive = activeStoryTab === tab.id;
              return (
                <div
                  key={tab.id}
                  role="tabpanel"
                  id={`story-panel-${tab.id}`}
                  aria-labelledby={`story-tab-${tab.id}`}
                  hidden={!isActive}
                  className="grid grid-cols-1 items-center gap-5 pt-5 lg:grid-cols-12 lg:gap-6 lg:pt-6"
                >
                  <div className="flex flex-col gap-2 lg:col-span-5">
                    <h3 className="font-nw-display text-[22px] font-bold leading-[28px] tracking-[-0.25px] text-[#1A1B25] lg:text-[24px] lg:leading-[30px]">
                      {tab.heading}
                    </h3>
                    <p className="text-pretty text-[15px] leading-[24px] text-[#454556]">
                      {tab.body}
                    </p>
                  </div>

                  <div className="neo-shadow flex flex-col gap-4 rounded-[20px] border-2 border-[#1A1B25] bg-white p-5 lg:col-span-7 lg:p-6">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <span className="font-nw-mono text-[12px] font-semibold tracking-[0.4px] text-[#454556]">
                          {tab.cardTag}
                        </span>
                        <h4 className="font-nw-display text-[18px] font-bold leading-[24px] text-[#1A1B25] sm:text-[20px] sm:leading-[26px]">
                          {tab.cardTitle}
                        </h4>
                      </div>
                      <span
                        className={`rounded-full border border-[#1A1B25] px-3 py-1 font-nw-mono text-[12px] font-semibold tabular-nums tracking-[0.4px] ${tab.badgeClass}`}
                      >
                        {tab.badge}
                      </span>
                    </div>
                    <p className="text-[15px] leading-[24px] text-[#454556]">
                      {tab.cardBody}
                    </p>
                    <div
                      className={`flex items-center gap-2 border-t border-[#C6C5D9] pt-2 text-[14px] font-bold ${tab.statusClass}`}
                    >
                      <StatusIcon className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>{tab.statusText}</span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Section 4: Core Offerings */}
        <section
          id="offerings"
          className="border-y-2 border-[#1A1B25] bg-[#F5F2FF] py-12 lg:py-20"
        >
          <div className="mx-auto max-w-7xl px-4 sm:px-6">
            <div className="mb-6 flex max-w-2xl flex-col gap-2 lg:mb-8">
              <span className="inline-flex w-fit items-center rounded-full border-2 border-[#1A1B25] bg-white px-3 py-1 font-nw-mono text-[12px] font-semibold tracking-[0.4px] text-[#1A1B25]">
                CORE OFFERINGS
              </span>
              <h2 className="font-nw-display text-balance text-[30px] font-extrabold leading-[36px] tracking-[-0.5px] text-[#1A1B25] md:text-[48px] md:leading-[54px] md:tracking-[-1px]">
                Four simple tools. One calm workspace.
              </h2>
              <p className="text-pretty text-[15px] leading-[24px] text-[#454556] md:text-[18px] md:leading-[28px]">
                Everything you need to look after customers and bring money
                in—without paying for ten separate subscriptions.
              </p>
            </div>

            <div className="grid grid-cols-1 items-stretch gap-4 md:grid-cols-2 lg:gap-6">
              <article className="neo-shadow flex flex-col justify-between gap-4 rounded-[28px] border-2 border-[#1A1B25] bg-[#2B34F0] p-6 text-white lg:p-8">
                <div className="flex items-center justify-between">
                  <span className="inline-flex h-12 w-12 items-center justify-center rounded-[12px] border-2 border-[#1A1B25] bg-[#B2F746] text-[#1A1B25]">
                    <Contact className="h-6 w-6" aria-hidden="true" />
                  </span>
                  <span className="rounded-full border border-[#1A1B25] bg-white px-3 py-1 font-nw-mono text-[12px] font-semibold tracking-[0.4px] text-[#1A1B25]">
                    Customers
                  </span>
                </div>
                <div>
                  <h3 className="font-nw-display mb-2 text-[22px] font-bold leading-[28px] text-white lg:text-[24px] lg:leading-[30px]">
                    Happy Customers
                  </h3>
                  <p className="text-pretty text-[15px] leading-[24px] text-[#C4C7FF] lg:text-[18px] lg:leading-[28px]">
                    Keep every phone number, note, and past order in one tidy
                    place anyone on your team can search in seconds.
                  </p>
                </div>
              </article>

              <article className="neo-shadow flex flex-col justify-between gap-4 rounded-[28px] border-2 border-[#1A1B25] bg-white p-6 lg:p-8">
                <div className="flex items-center justify-between">
                  <span className="inline-flex h-12 w-12 items-center justify-center rounded-[12px] border-2 border-[#1A1B25] bg-[#FD5835] text-[#1A1B25]">
                    <CalendarCheck className="h-6 w-6" aria-hidden="true" />
                  </span>
                  <span className="rounded-full border border-[#1A1B25] bg-[#EEECFB] px-3 py-1 font-nw-mono text-[12px] font-semibold tracking-[0.4px] text-[#1A1B25]">
                    Follow-ups
                  </span>
                </div>
                <div>
                  <h3 className="font-nw-display mb-2 text-[22px] font-bold leading-[28px] text-[#1A1B25] lg:text-[24px] lg:leading-[30px]">
                    Friendly Follow-ups
                  </h3>
                  <p className="text-pretty text-[15px] leading-[24px] text-[#454556] lg:text-[18px] lg:leading-[28px]">
                    Get a simple morning list of who to call or text today, so
                    great opportunities never slip through the cracks.
                  </p>
                </div>
              </article>

              <article className="neo-shadow flex flex-col justify-between gap-4 rounded-[28px] border-2 border-[#1A1B25] bg-white p-6 lg:p-8">
                <div className="flex items-center justify-between">
                  <span className="inline-flex h-12 w-12 items-center justify-center rounded-[12px] border-2 border-[#1A1B25] bg-[#B2F746] text-[#1A1B25]">
                    <PhoneCall className="h-6 w-6" aria-hidden="true" />
                  </span>
                  <span className="rounded-full border border-[#1A1B25] bg-[#EEECFB] px-3 py-1 font-nw-mono text-[12px] font-semibold tracking-[0.4px] text-[#1A1B25]">
                    Phone Helper
                  </span>
                </div>
                <div>
                  <h3 className="font-nw-display mb-2 text-[22px] font-bold leading-[28px] text-[#1A1B25] lg:text-[24px] lg:leading-[30px]">
                    Smart Phone Helper
                  </h3>
                  <p className="text-pretty text-[15px] leading-[24px] text-[#454556] lg:text-[18px] lg:leading-[28px]">
                    Let NiWa handle routine check-in calls, order confirmations,
                    and polite payment reminders—and save the notes for you.
                  </p>
                </div>
              </article>

              <article className="neo-shadow flex flex-col justify-between gap-4 rounded-[28px] border-2 border-[#1A1B25] bg-white p-6 lg:p-8">
                <div className="flex items-center justify-between">
                  <span className="inline-flex h-12 w-12 items-center justify-center rounded-[12px] border-2 border-[#1A1B25] bg-[#EEECFB] text-[#1A1B25]">
                    <ReceiptText className="h-6 w-6" aria-hidden="true" />
                  </span>
                  <span className="rounded-full border border-[#1A1B25] bg-[#EEECFB] px-3 py-1 font-nw-mono text-[12px] font-semibold tracking-[0.4px] text-[#1A1B25]">
                    Orders &amp; Bills
                  </span>
                </div>
                <div>
                  <h3 className="font-nw-display mb-2 text-[22px] font-bold leading-[28px] text-[#1A1B25] lg:text-[24px] lg:leading-[30px]">
                    Easy Orders &amp; Bills
                  </h3>
                  <p className="text-pretty text-[15px] leading-[24px] text-[#454556] lg:text-[18px] lg:leading-[28px]">
                    Send crisp, branded bills by text or email and see at a
                    glance what&apos;s paid, pending, or due this week.
                  </p>
                </div>
              </article>
            </div>
          </div>
        </section>

        {/* Section 5: User Outcomes */}
        <section
          id="outcomes"
          className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:py-20"
        >
          <div className="mb-6 flex max-w-2xl flex-col gap-2 lg:mb-8">
            <span className="inline-flex w-fit items-center rounded-full border-2 border-[#1A1B25] bg-[#B2F746] px-3 py-1 font-nw-mono text-[12px] font-semibold tracking-[0.4px] text-[#1A1B25]">
              REAL RESULTS
            </span>
            <h2 className="font-nw-display text-balance text-[30px] font-extrabold leading-[36px] tracking-[-0.5px] text-[#1A1B25] md:text-[48px] md:leading-[54px] md:tracking-[-1px]">
              Results you can feel by Friday.
            </h2>
            <p className="text-pretty text-[15px] leading-[24px] text-[#454556] md:text-[18px] md:leading-[28px]">
              Here is what everyday business owners tell us changes in their
              very first week with NiWa.
            </p>
          </div>

          <div className="mb-6 grid grid-cols-1 items-stretch gap-4 md:grid-cols-3 lg:mb-8 lg:gap-6">
            <article className="neo-shadow flex flex-col justify-between gap-4 rounded-[28px] border-2 border-[#1A1B25] bg-white p-6 lg:p-8">
              <span className="font-nw-display text-[40px] font-extrabold tabular-nums leading-[46px] tracking-[-1px] text-[#2B34F0] lg:text-[48px] lg:leading-[54px]">
                6+ hrs
              </span>
              <div>
                <h3 className="font-nw-display mb-1.5 text-[20px] font-bold leading-[26px] text-[#1A1B25]">
                  Saved every single week
                </h3>
                <p className="text-pretty text-[15px] leading-[24px] text-[#454556]">
                  Stop copying phone numbers, order notes, and bill totals
                  between WhatsApp, spreadsheets, and email.
                </p>
              </div>
            </article>

            <article className="neo-shadow flex flex-col justify-between gap-4 rounded-[28px] border-2 border-[#1A1B25] bg-white p-6 lg:p-8">
              <span className="font-nw-display text-[40px] font-extrabold tabular-nums leading-[46px] tracking-[-1px] text-[#FD5835] lg:text-[48px] lg:leading-[54px]">
                2x faster
              </span>
              <div>
                <h3 className="font-nw-display mb-1.5 text-[20px] font-bold leading-[26px] text-[#1A1B25]">
                  Replies to every customer
                </h3>
                <p className="text-pretty text-[15px] leading-[24px] text-[#454556]">
                  Every past order and promise sits in one spot, so anyone on
                  your team can jump in and answer right away.
                </p>
              </div>
            </article>

            <article className="neo-shadow flex flex-col justify-between gap-4 rounded-[28px] border-2 border-[#1A1B25] bg-white p-6 lg:p-8">
              <span className="font-nw-display text-[40px] font-extrabold tabular-nums leading-[46px] tracking-[-1px] text-[#2C4600] lg:text-[48px] lg:leading-[54px]">
                9 days
              </span>
              <div>
                <h3 className="font-nw-display mb-1.5 text-[20px] font-bold leading-[26px] text-[#1A1B25]">
                  Faster payments on average
                </h3>
                <p className="text-pretty text-[15px] leading-[24px] text-[#454556]">
                  Friendly automatic reminders nudge customers on time, so you
                  get paid without making awkward phone calls.
                </p>
              </div>
            </article>
          </div>

          <div className="neo-shadow flex flex-col items-start justify-between gap-4 rounded-[28px] border-2 border-[#1A1B25] bg-[#F5F2FF] p-6 md:flex-row md:items-center lg:gap-6 lg:p-8">
            <div className="flex items-start gap-4">
              <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-2 border-[#1A1B25] bg-[#B2F746] text-[#1A1B25] lg:h-12 lg:w-12">
                <Quote className="h-5 w-5 lg:h-6 lg:w-6" aria-hidden="true" />
              </span>
              <div>
                <p className="font-nw-display text-pretty text-[18px] font-bold leading-[24px] text-[#1A1B25] lg:text-[20px] lg:leading-[26px]">
                  &quot;We used to lose track of three orders a week in group
                  chats. Now our whole morning check-in takes five
                  minutes.&quot;
                </p>
                <p className="mt-2 font-nw-mono text-[12px] font-semibold tracking-[0.4px] text-[#454556]">
                  Priya Sharma · Owner, FreshBake Distributors
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Section 6: Conversational AI Helper */}
        <section
          id="ask-niwa"
          className="mx-auto max-w-7xl px-4 pb-12 sm:px-6 lg:py-20"
        >
          <div className="grid grid-cols-1 items-center gap-6 lg:grid-cols-12 lg:gap-8">
            <div className="flex flex-col gap-4 lg:col-span-5">
              <span className="inline-flex w-fit items-center gap-1.5 rounded-full border-2 border-[#1A1B25] bg-[#2B34F0] px-3 py-1 font-nw-mono text-[12px] font-semibold tracking-[0.4px] text-white">
                <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
                ASK IN PLAIN ENGLISH
              </span>
              <h2 className="font-nw-display text-balance text-[30px] font-extrabold leading-[36px] tracking-[-0.5px] text-[#1A1B25] md:text-[48px] md:leading-[54px] md:tracking-[-1px]">
                Like having a super-organized assistant.
              </h2>
              <p className="text-pretty text-[15px] leading-[24px] text-[#454556] md:text-[18px] md:leading-[28px]">
                No complicated menus to learn. Just click or type what you need,
                and NiWa gets it ready for you.
              </p>

              <div
                className="flex flex-wrap gap-2 pt-1"
                role="tablist"
                aria-label="Everyday assistant examples"
              >
                {(Object.keys(AI_PROMPTS) as AiPromptId[]).map((id) => {
                  const isSelected = activeAiPrompt === id;
                  const item = AI_PROMPTS[id];
                  return (
                    <button
                      key={id}
                      type="button"
                      role="tab"
                      aria-selected={isSelected}
                      onClick={() => setActiveAiPrompt(id)}
                      className={`rounded-full border-2 border-[#1A1B25] px-3 py-1.5 text-[14px] font-bold leading-[20px] tracking-[0.2px] transition-colors duration-150 sm:px-4 sm:py-2 ${
                        isSelected
                          ? "neo-shadow-sm bg-[#B2F746] text-[#1A1B25]"
                          : "bg-white text-[#1A1B25] hover:bg-[#EEECFB]"
                      }`}
                    >
                      <span className="sm:hidden">{item.mobileTabLabel}</span>
                      <span className="hidden sm:inline">{item.tabLabel}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="lg:col-span-7">
              <div className="neo-shadow-lg rounded-[28px] border-2 border-[#1A1B25] bg-[#2F2F3A] p-5 text-[#F1EFFE] sm:p-6 lg:p-8">
                <div className="flex items-center justify-between gap-4 border-b border-[#454556] pb-4">
                  <div className="flex items-center gap-2">
                    <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#B2F746] text-[#1A1B25]">
                      <Sparkles className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <span className="font-nw-mono text-[13px] font-medium text-[#B2F746] sm:text-[14px]">
                      {currentAi.title}
                    </span>
                  </div>
                  <span className="rounded-full bg-[#2B34F0] px-2.5 py-0.5 font-nw-mono text-[12px] font-semibold tracking-[0.4px] text-white">
                    Ready
                  </span>
                </div>

                <div className="mt-5 flex flex-col gap-4 lg:mt-6">
                  <p className="text-[15px] leading-[24px] text-[#F1EFFE]">
                    {currentAi.intro}
                  </p>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4">
                    {currentAi.cards.map((card) => (
                      <div
                        key={card.name}
                        className="rounded-[20px] border border-[#454556] bg-[#292934] p-4"
                      >
                        <p className="font-nw-display text-[16px] font-bold leading-[22px] text-[#F1EFFE]">
                          {card.name}
                        </p>
                        <p className="mt-1 font-nw-mono text-[12px] font-semibold tracking-[0.4px] text-[#B2F746]">
                          {card.meta}
                        </p>
                      </div>
                    ))}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                    <span className="font-nw-mono text-[12px] font-semibold tracking-[0.4px] text-[#C6C5D9]">
                      {currentAi.footer}
                    </span>
                    <Link
                      href="/register"
                      className="inline-flex items-center gap-1.5 rounded-full border border-[#1A1B25] bg-[#B2F746] px-4 py-2 text-[14px] font-bold leading-[20px] text-[#1A1B25] transition-transform duration-150 hover:-translate-y-0.5"
                    >
                      {currentAi.ctaIsCall ? (
                        <Phone className="h-4 w-4" aria-hidden="true" />
                      ) : (
                        <Sparkles className="h-4 w-4" aria-hidden="true" />
                      )}
                      <span>{currentAi.cta}</span>
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Section 7: Everything Included */}
        <section
          id="all-features"
          className="border-y-2 border-[#1A1B25] bg-[#F5F2FF] py-12 lg:py-20"
        >
          <div className="mx-auto max-w-7xl px-4 sm:px-6">
            <div className="mb-6 flex max-w-2xl flex-col gap-2 lg:mb-8">
              <span className="inline-flex w-fit items-center rounded-full border-2 border-[#1A1B25] bg-[#FD5835] px-3 py-1 font-nw-mono text-[12px] font-semibold tracking-[0.4px] text-[#1A1B25]">
                EVERYTHING INCLUDED
              </span>
              <h2 className="font-nw-display text-balance text-[30px] font-extrabold leading-[36px] tracking-[-0.5px] text-[#1A1B25] md:text-[48px] md:leading-[54px] md:tracking-[-1px]">
                Everything inside NiWa, explained simply.
              </h2>
              <p className="text-pretty text-[15px] leading-[24px] text-[#454556] md:text-[18px] md:leading-[28px]">
                No confusing add-ons or tech speak. Just the everyday tools that
                keep your customers happy and your cash flowing.
              </p>
            </div>

            <div className="grid grid-cols-1 items-stretch gap-4 md:grid-cols-2 lg:grid-cols-3 lg:gap-6">
              {[
                {
                  title: "Shared Customer Notebook",
                  body: "See who called, what they ordered, and what they prefer—all on one clean page your whole team can read.",
                  Icon: BookOpen,
                  iconBg: "bg-[#2B34F0] text-white",
                },
                {
                  title: "Morning To-Do List",
                  body: "Start your day with a clear list of who to call or text back, with gentle reminders so nothing is forgotten.",
                  Icon: ListChecks,
                  iconBg: "bg-[#B2F746] text-[#1A1B25]",
                },
                {
                  title: "Polite Phone Helper",
                  body: "Let NiWa handle routine check-in calls and payment nudges, then save a short, readable note of what was said.",
                  Icon: Headset,
                  iconBg: "bg-[#FD5835] text-[#1A1B25]",
                },
                {
                  title: "One-Tap Orders & Bills",
                  body: "Turn a customer's \"yes\" into a neat order and send a crisp, branded bill by WhatsApp or email in seconds.",
                  Icon: FileSpreadsheet,
                  iconBg: "bg-[#EEECFB] text-[#1A1B25]",
                },
                {
                  title: "Easy Payment Tracking",
                  body: "See who has paid and who still owes at a glance, and send automatic thank-you receipts when money lands.",
                  Icon: Wallet,
                  iconBg: "bg-[#B2F746] text-[#1A1B25]",
                },
                {
                  title: "Simple Team Handoffs",
                  body: "Pass a customer to a teammate with one click—they get the full story right away with zero long explanations.",
                  Icon: Handshake,
                  iconBg: "bg-[#2B34F0] text-white",
                },
              ].map(({ title, body, Icon, iconBg }) => (
                <article
                  key={title}
                  className="neo-shadow flex flex-col gap-4 rounded-[28px] border-2 border-[#1A1B25] bg-white p-6"
                >
                  <div className="flex items-center gap-2.5">
                    <span
                      className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] border-2 border-[#1A1B25] ${iconBg}`}
                    >
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <h3 className="font-nw-display text-[20px] font-bold leading-[26px] text-[#1A1B25]">
                      {title}
                    </h3>
                  </div>
                  <p className="text-pretty text-[15px] leading-[24px] text-[#454556]">
                    {body}
                  </p>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* Section 8: Quick Answers FAQ */}
        <section
          id="faq"
          className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:py-20"
        >
          <div className="mb-6 flex max-w-2xl flex-col gap-2 lg:mb-8">
            <span className="inline-flex w-fit items-center rounded-full border-2 border-[#1A1B25] bg-[#EEECFB] px-3 py-1 font-nw-mono text-[12px] font-semibold tracking-[0.4px] text-[#1A1B25]">
              QUICK ANSWERS
            </span>
            <h2 className="font-nw-display text-balance text-[30px] font-extrabold leading-[36px] tracking-[-0.5px] text-[#1A1B25] md:text-[48px] md:leading-[54px] md:tracking-[-1px]">
              Common questions, answered plainly.
            </h2>
          </div>

          <div className="grid grid-cols-1 items-stretch gap-4 md:grid-cols-3 lg:gap-6">
            <article className="neo-shadow flex flex-col gap-2 rounded-[28px] border-2 border-[#1A1B25] bg-white p-6 lg:p-8">
              <h3 className="font-nw-display text-[20px] font-bold leading-[26px] text-[#1A1B25]">
                Do I have to ditch my spreadsheets?
              </h3>
              <p className="text-pretty text-[15px] leading-[24px] text-[#454556]">
                Nope! Keep using Excel, WhatsApp, and your accounting app—NiWa
                connects right to them so you don&apos;t have to start over.
              </p>
            </article>

            <article className="neo-shadow flex flex-col gap-2 rounded-[28px] border-2 border-[#1A1B25] bg-white p-6 lg:p-8">
              <h3 className="font-nw-display text-[20px] font-bold leading-[26px] text-[#1A1B25]">
                How long does setup take?
              </h3>
              <p className="text-pretty text-[15px] leading-[24px] text-[#454556]">
                Most teams are up and running in one afternoon. We&apos;ll even
                help bring your existing customer list over for free.
              </p>
            </article>

            <article className="neo-shadow flex flex-col gap-2 rounded-[28px] border-2 border-[#1A1B25] bg-white p-6 lg:p-8">
              <h3 className="font-nw-display text-[20px] font-bold leading-[26px] text-[#1A1B25]">
                Is it hard for my team to learn?
              </h3>
              <p className="text-pretty text-[15px] leading-[24px] text-[#454556]">
                If your team can send a text message, they already know how to
                use NiWa. Everything is written in plain everyday English.
              </p>
            </article>
          </div>
        </section>

        {/* Section 9: Warm Sales CTA */}
        <section
          id="book-chat"
          className="mx-auto max-w-7xl px-4 pb-12 sm:px-6 lg:pb-20"
        >
          <div className="neo-shadow-lg flex flex-col items-start justify-between gap-6 rounded-[28px] border-2 border-[#1A1B25] bg-[#2B34F0] p-6 text-white sm:p-8 lg:flex-row lg:items-center lg:gap-8 lg:p-14">
            <div className="flex max-w-2xl flex-col gap-2">
              <span className="inline-flex w-fit items-center rounded-full border border-[#1A1B25] bg-[#B2F746] px-3 py-1 font-nw-mono text-[12px] font-semibold tracking-[0.4px] text-[#1A1B25]">
                WORKS WITH WHATSAPP, EMAIL &amp; EXCEL
              </span>
              <h2 className="font-nw-display text-balance text-[30px] font-extrabold leading-[36px] tracking-[-0.5px] text-white md:text-[48px] md:leading-[54px] md:tracking-[-1px]">
                Ready to ditch the sticky notes?
              </h2>
              <p className="text-pretty text-[15px] leading-[24px] text-[#C4C7FF] md:text-[18px] md:leading-[28px]">
                Let&apos;s spend 15 minutes looking at how NiWa fits your
                team&apos;s daily routine—friendly, simple, and zero pushy sales
                talk.
              </p>
            </div>
            <div className="flex shrink-0 flex-col items-start gap-2 sm:flex-row sm:items-center lg:flex-col lg:items-end">
              <Link
                href="/register"
                className="neo-shadow inline-flex items-center justify-center gap-2 rounded-full border-2 border-[#1A1B25] bg-[#B2F746] px-8 py-4 text-[14px] font-bold leading-[20px] tracking-[0.2px] text-[#1A1B25] transition-transform duration-150 hover:-translate-y-0.5 active:translate-y-0.5"
              >
                <span>Book a friendly 15-min chat</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <a
                href="mailto:info@easesmith.com"
                className="font-nw-mono text-[12px] font-semibold tracking-[0.4px] text-[#C4C7FF] hover:text-white"
              >
                Or email info@easesmith.com
              </a>
            </div>
          </div>
        </section>

        {/* Section 10: Mobile App Download + Phone Mockup */}
        <section
          id="download-app"
          className="border-t-2 border-[#1A1B25] bg-[#B2F746] py-12 lg:py-20"
        >
          <div className="mx-auto grid max-w-7xl grid-cols-1 items-center gap-8 px-4 sm:px-6 lg:grid-cols-12">
            {/* Left Download Copy */}
            <div className="flex flex-col items-start gap-5 lg:col-span-6 lg:gap-6">
              <span className="inline-flex w-fit items-center gap-1.5 rounded-full border-2 border-[#1A1B25] bg-white px-3 py-1 font-nw-mono text-[12px] font-semibold tracking-[0.4px] text-[#1A1B25]">
                <Smartphone className="h-3.5 w-3.5" aria-hidden="true" />
                NIWA ON ANDROID
              </span>
              <h2 className="font-nw-display text-balance text-[30px] font-extrabold leading-[36px] tracking-[-0.5px] text-[#1A1B25] md:text-[48px] md:leading-[54px] md:tracking-[-1px]">
                Run your day from your pocket.
              </h2>
              <p className="max-w-prose text-pretty text-[15px] leading-[24px] text-[#1A1B25] md:text-[18px] md:leading-[28px]">
                Reply to customers, check who paid, and send clean bills in
                seconds—whether you&apos;re at your desk, in the warehouse, or
                on the road.
              </p>

              <div className="flex flex-wrap items-center gap-4">
                <GooglePlayBadge size="lg" />
                <span className="rounded-full border-2 border-[#1A1B25] bg-white px-4 py-2 font-nw-mono text-[12px] font-semibold tabular-nums tracking-[0.4px] text-[#1A1B25]">
                  4.9 ★ · Free with NiWa
                </span>
              </div>
            </div>

            {/* Right Phone Interface Mockup */}
            <div className="flex justify-center lg:col-span-6">
              <div className="neo-shadow-lg w-full max-w-sm overflow-hidden rounded-[28px] border-4 border-[#1A1B25] bg-white">
                {/* Status Bar */}
                <div className="flex items-center justify-between bg-[#1A1B25] px-6 py-2.5 text-white">
                  <span className="font-nw-mono text-[12px] font-semibold tabular-nums">
                    9:41
                  </span>
                  <div className="h-3 w-20 rounded-full bg-[#292934]" />
                  <div className="flex items-center gap-1.5">
                    <Signal className="h-3.5 w-3.5" aria-hidden="true" />
                    <BatteryFull className="h-4 w-4" aria-hidden="true" />
                  </div>
                </div>

                {/* App Header */}
                <div className="flex items-center justify-between border-b-2 border-[#1A1B25] bg-[#F5F2FF] p-5 sm:p-6">
                  <div>
                    <span className="font-nw-mono text-[12px] font-semibold tracking-[0.4px] text-[#454556]">
                      MORNING CHECK-IN
                    </span>
                    <p className="font-nw-display text-[20px] font-bold leading-[26px] text-[#1A1B25]">
                      Good morning, Elena!
                    </p>
                  </div>
                  <span className="rounded-full border border-[#1A1B25] bg-[#FD5835] px-2.5 py-1 font-nw-mono text-[12px] font-semibold text-[#1A1B25]">
                    3 due
                  </span>
                </div>

                {/* App Body */}
                <div className="flex flex-col gap-4 bg-[#FBF8FF] p-5 sm:p-6">
                  <div className="grid grid-cols-2 gap-2">
                    <div className="rounded-[20px] border-2 border-[#1A1B25] bg-[#B2F746] p-4">
                      <span className="font-nw-mono text-[12px] font-semibold text-[#1A1B25]">
                        PAID TODAY
                      </span>
                      <p className="font-nw-display mt-0.5 text-[20px] font-bold tabular-nums leading-[26px] text-[#1A1B25]">
                        ₹14,250
                      </p>
                    </div>
                    <div className="rounded-[20px] border-2 border-[#1A1B25] bg-[#2B34F0] p-4 text-white">
                      <span className="font-nw-mono text-[12px] font-semibold text-[#C4C7FF]">
                        AI CALLS
                      </span>
                      <p className="font-nw-display mt-0.5 text-[20px] font-bold tabular-nums leading-[26px] text-white">
                        4 done
                      </p>
                    </div>
                  </div>

                  <div className="neo-shadow-sm flex flex-col gap-2 rounded-[20px] border-2 border-[#1A1B25] bg-white p-4">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-nw-mono text-[12px] font-semibold text-[#0002D6]">
                        NEXT CALL · 2:00 PM
                      </span>
                      <span className="rounded-full border border-[#1A1B25] bg-[#EEECFB] px-2 py-0.5 font-nw-mono text-[12px] font-semibold text-[#1A1B25]">
                        Order #842
                      </span>
                    </div>
                    <div>
                      <p className="font-nw-display text-[16px] font-bold leading-[22px] text-[#1A1B25]">
                        Maya Patel · Sunnyvale Bakery
                      </p>
                      <p className="text-[15px] leading-[24px] text-[#454556]">
                        Confirm Friday&apos;s 40 pastry boxes
                      </p>
                    </div>
                    <div className="flex items-center gap-2 pt-1">
                      <span className="inline-flex items-center gap-1 rounded-full border border-[#1A1B25] bg-[#0002D6] px-3 py-1.5 text-[14px] font-bold text-white">
                        <Phone className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Call Maya</span>
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-full border border-[#1A1B25] bg-[#EEECFB] px-3 py-1.5 text-[14px] font-bold text-[#1A1B25]">
                        Send bill
                      </span>
                    </div>
                  </div>
                </div>

                {/* App Bottom Nav */}
                <div className="grid grid-cols-4 gap-1 border-t-2 border-[#1A1B25] bg-white px-6 py-3 text-center">
                  <div className="flex flex-col items-center text-[#0002D6]">
                    <Home className="h-4 w-4" aria-hidden="true" />
                    <span className="mt-0.5 font-nw-mono text-[12px] font-semibold">
                      Today
                    </span>
                  </div>
                  <div className="flex flex-col items-center text-[#454556]">
                    <Users className="h-4 w-4" aria-hidden="true" />
                    <span className="mt-0.5 font-nw-mono text-[12px] font-semibold">
                      People
                    </span>
                  </div>
                  <div className="flex flex-col items-center text-[#454556]">
                    <ReceiptText className="h-4 w-4" aria-hidden="true" />
                    <span className="mt-0.5 font-nw-mono text-[12px] font-semibold">
                      Bills
                    </span>
                  </div>
                  <div className="flex flex-col items-center text-[#454556]">
                    <Phone className="h-4 w-4" aria-hidden="true" />
                    <span className="mt-0.5 font-nw-mono text-[12px] font-semibold">
                      Calls
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t-2 border-[#1A1B25] bg-white py-8 lg:py-12">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-6 px-4 sm:px-6 lg:flex-row lg:items-center lg:gap-8">
          <div className="flex flex-col items-start gap-1">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/niwa-logo.png"
              alt="NiWa"
              className="mb-1 h-7 w-auto object-contain"
            />
            <p className="text-[15px] leading-[24px] text-[#454556]">
              All-in-one business operations system by Easesmith.
            </p>
            <p className="mt-1 font-nw-mono text-[12px] font-semibold tracking-[0.4px] text-[#454556]">
              info@easesmith.com · +91 89256 87688
            </p>
          </div>

          <div className="flex flex-col items-start gap-5 sm:flex-row sm:items-center lg:gap-6">
            <GooglePlayBadge compact />

            <div className="flex flex-wrap items-center gap-5 text-[14px] font-bold text-[#454556] lg:gap-6">
              <span>© 2026 NiWa Inc. All rights reserved.</span>
              <Link href="/data-deletion" className="hover:text-[#1A1B25]">
                Privacy
              </Link>
              <Link
                href="/data-deletion-instructions"
                className="hover:text-[#1A1B25]"
              >
                Terms
              </Link>
              <a
                href="mailto:info@easesmith.com"
                className="hover:text-[#1A1B25]"
              >
                Contact
              </a>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
