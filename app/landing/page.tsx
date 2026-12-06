import type { Metadata } from "next";

import { NiwaLandingPage } from "../../components/landing/niwa-landing-page";

export const metadata: Metadata = {
  title: "NiWa — Run the work. Not after the work.",
  description:
    "Connect enquiries, follow-ups, calls, orders, invoices, payments, and operational insight in one workspace.",
};

export default function LandingRoutePage() {
  return <NiwaLandingPage />;
}
