"use client";

import { X } from "lucide-react";
import type { CrmPerson } from "../../../lib/api/api-types";
import { formatCustomerAddress } from "../../../lib/utils/google-maps-link";
import type { LaundryOrder } from "../../laundry/laundry-api";

interface PickupDeliveryScheduleModalProps {
  visitType: "PICKUP" | "DELIVERY";
  onVisitTypeChange: (val: "PICKUP" | "DELIVERY") => void;
  requestMode: "CUSTOMER" | "ORDER";
  onRequestModeChange: (val: "CUSTOMER" | "ORDER") => void;
  customerId: string;
  onCustomerIdChange: (id: string) => void;
  customerSearch: string;
  onCustomerSearchChange: (val: string) => void;
  showCustomerDropdown: boolean;
  onShowCustomerDropdownChange: (open: boolean) => void;
  peopleList: CrmPerson[];
  subjectId: string;
  onSubjectIdChange: (id: string) => void;
  orders: LaundryOrder[];
  ordersById: Map<string, LaundryOrder>;
  addressSnapshot: string;
  onAddressSnapshotChange: (val: string) => void;
  scheduledStart: string;
  onScheduledStartChange: (val: string) => void;
  isSaving: boolean;
  onClose: () => void;
  onSubmit: () => void;
}

export function PickupDeliveryScheduleModal({
  visitType,
  onVisitTypeChange,
  requestMode,
  onRequestModeChange,
  customerId,
  onCustomerIdChange,
  customerSearch,
  onCustomerSearchChange,
  showCustomerDropdown,
  onShowCustomerDropdownChange,
  peopleList,
  subjectId,
  onSubjectIdChange,
  orders,
  ordersById,
  addressSnapshot,
  onAddressSnapshotChange,
  scheduledStart,
  onScheduledStartChange,
  isSaving,
  onClose,
  onSubmit,
}: PickupDeliveryScheduleModalProps) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="w-full max-w-2xl rounded-2xl border bg-card p-5 shadow-xl space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-base font-semibold text-foreground">New pickup or delivery visit</div>
          <div className="flex items-center gap-2">
            {visitType === "PICKUP" && (
              <div className="inline-flex rounded-lg border bg-muted/40 p-0.5 text-xs font-medium">
                <button
                  type="button"
                  onClick={() => onRequestModeChange("CUSTOMER")}
                  className={`rounded-md px-2.5 py-1 ${
                    requestMode === "CUSTOMER"
                      ? "bg-background shadow-sm text-foreground"
                      : "text-muted-foreground"
                  }`}
                >
                  Customer Pickup Request
                </button>
                <button
                  type="button"
                  onClick={() => onRequestModeChange("ORDER")}
                  className={`rounded-md px-2.5 py-1 ${
                    requestMode === "ORDER"
                      ? "bg-background shadow-sm text-foreground"
                      : "text-muted-foreground"
                  }`}
                >
                  Existing Order
                </button>
              </div>
            )}
            <button
              type="button"
              aria-label="Close modal"
              onClick={onClose}
              className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
          <select
            value={visitType}
            onChange={(e) => {
              const next = e.target.value as "PICKUP" | "DELIVERY";
              onVisitTypeChange(next);
              if (next === "DELIVERY") onRequestModeChange("ORDER");
            }}
            className="h-11 rounded-lg border px-3 bg-background"
          >
            <option value="PICKUP">Home Pickup</option>
            <option value="DELIVERY">Home Delivery</option>
          </select>

          {visitType === "PICKUP" && requestMode === "CUSTOMER" ? (
            <div className="relative">
              <input
                value={customerSearch}
                onFocus={() => onShowCustomerDropdownChange(true)}
                onChange={(e) => {
                  onCustomerSearchChange(e.target.value);
                  onCustomerIdChange("");
                  onShowCustomerDropdownChange(true);
                }}
                placeholder="Search customer by name or phone..."
                className="h-11 w-full rounded-lg border px-3 bg-background text-sm"
              />
              {showCustomerDropdown && (
                <div className="absolute z-20 mt-1 max-h-52 w-full overflow-y-auto rounded-lg border bg-card shadow-lg text-xs">
                  {peopleList.length === 0 ? (
                    <div className="p-3 text-muted-foreground">No matching customers</div>
                  ) : (
                    peopleList.map((p) => (
                      <button
                        key={p._id}
                        type="button"
                        onClick={() => {
                          onCustomerIdChange(p._id);
                          onCustomerSearchChange(
                            `${p.displayName}${p.phones?.[0]?.phone ? ` (${p.phones[0].phone})` : ""}`,
                          );
                          onShowCustomerDropdownChange(false);
                          if (!addressSnapshot) {
                            const def = p.addresses?.find((a) => a.isDefault) || p.addresses?.[0];
                            const formatted = def ? formatCustomerAddress(def) : "";
                            if (formatted) onAddressSnapshotChange(formatted);
                          }
                        }}
                        className="w-full px-3 py-2 text-left hover:bg-muted flex items-center justify-between border-b last:border-b-0"
                      >
                        <span className="font-medium">{p.displayName}</span>
                        {p.phones?.[0]?.phone && (
                          <span className="text-muted-foreground">{p.phones[0].phone}</span>
                        )}
                      </button>
                    ))
                  )}
                </div>
              )}
            </div>
          ) : (
            <select
              value={subjectId}
              onChange={(e) => {
                const id = e.target.value;
                onSubjectIdChange(id);
                const ord = ordersById.get(id);
                if (ord && !addressSnapshot) {
                  const addr =
                    visitType === "PICKUP"
                      ? ord.pickupAddress || ord.returnAddress || ""
                      : ord.returnAddress || ord.pickupAddress || "";
                  if (addr) onAddressSnapshotChange(addr);
                }
              }}
              className="h-11 rounded-lg border px-3 bg-background"
            >
              <option value="">Choose laundry order...</option>
              {orders.map((o) => (
                <option key={o._id} value={o._id}>
                  {o.customer.displayName} ({o.orderNumber})
                </option>
              ))}
            </select>
          )}

          <input
            value={addressSnapshot}
            onChange={(e) => onAddressSnapshotChange(e.target.value)}
            placeholder="Customer address"
            className="h-11 rounded-lg border px-3 bg-background"
          />

          <div className="flex gap-2">
            <input
              type="datetime-local"
              value={scheduledStart}
              onChange={(e) => onScheduledStartChange(e.target.value)}
              className="h-11 flex-1 rounded-lg border px-2.5 text-xs bg-background"
            />
            <button
              onClick={onSubmit}
              disabled={
                isSaving ||
                (visitType === "PICKUP" && requestMode === "CUSTOMER" ? !customerId : !subjectId)
              }
              className="h-11 rounded-lg bg-[#006948] hover:bg-[#00855d] px-4 text-xs font-semibold text-white disabled:opacity-50"
            >
              {isSaving ? "Saving..." : "Save"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
