import type { Metadata } from "next";

import { NiwaLandingPage } from "../../components/landing/niwa-landing-page";

export const metadata: Metadata = {
  title: "NiWa | Run Your Day Without the Chaos | Easesmith",
  description:
    "Keep track of customers, follow-ups, phone calls, orders, and getting paid—without juggling five different apps or messy spreadsheets.",
};

export default function LandingRoutePage() {
  return <NiwaLandingPage />;
}
