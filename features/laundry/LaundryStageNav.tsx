"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ClipboardCheck, Layers, Package, ShoppingBag, Truck } from "lucide-react";

const STAGES = [
  { href: "/laundry/orders", label: "All Orders", icon: ShoppingBag },
  { href: "/laundry/receiving", label: "1. Check-In", icon: ClipboardCheck },
  { href: "/laundry/processing", label: "2. Washing", icon: Layers },
  { href: "/laundry/packing", label: "3. Ready & Bill", icon: Package },
  { href: "/pickup-delivery", label: "4. Delivery", icon: Truck },
];

export function LaundryStageNav() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Laundry workflow steps"
      className="flex items-center gap-2 overflow-x-auto pb-2 border-b"
    >
      {STAGES.map((stage) => {
        const Icon = stage.icon;
        const active = pathname === stage.href;
        return (
          <Link
            key={stage.href}
            href={stage.href}
            className={`inline-flex items-center gap-2 whitespace-nowrap rounded-[14px] px-4 py-2.5 text-sm font-semibold border transition-colors ${
              active
                ? "bg-[#006948] text-white border-[#006948] shadow-sm"
                : "bg-card text-muted-foreground border-border hover:bg-muted hover:text-foreground"
            }`}
          >
            <Icon className="h-4 w-4 shrink-0" />
            {stage.label}
          </Link>
        );
      })}
    </nav>
  );
}
