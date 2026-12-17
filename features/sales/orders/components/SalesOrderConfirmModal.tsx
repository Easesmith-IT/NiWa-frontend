"use client";

import type { FormEvent } from "react";
import { AlertCircle, CheckCircle2 } from "lucide-react";
import type { LocationItem } from "lib/api/inventory-api";
import type { SalesOrderItem } from "lib/api/sales-api";
import { isServiceOnlyOrder } from "../sales-orders-page.utils";

interface SalesOrderConfirmModalProps {
  order: SalesOrderItem;
  confirmLocationId: string;
  onConfirmLocationIdChange: (id: string) => void;
  locations: LocationItem[];
  actionError: string | null;
  isSubmitting: boolean;
  onClose: () => void;
  onSubmit: (e: FormEvent) => void;
}

export function SalesOrderConfirmModal({
  order,
  confirmLocationId,
  onConfirmLocationIdChange,
  locations,
  actionError,
  isSubmitting,
  onClose,
  onSubmit,
}: SalesOrderConfirmModalProps) {
  const serviceOnly = isServiceOnlyOrder(order);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-xl w-full max-w-md p-6 border border-slate-200 dark:border-slate-800 space-y-4">
        <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
          <CheckCircle2 className="w-5 h-5 text-blue-600" />
          Confirm Sales Order: {order.orderId}
        </h3>
        <p className="text-xs text-slate-500 leading-relaxed">
          {serviceOnly
            ? "Confirming this service order locks the agreed items and prices. No warehouse or stock deduction is required."
            : "Confirming this order locks the commercial agreement and deducts stock from inventory for tracked product lines."}
        </p>

        {actionError && (
          <div className="p-3 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 rounded-lg text-xs text-rose-700 dark:text-rose-300 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{actionError}</span>
          </div>
        )}

        <form onSubmit={onSubmit} className="space-y-4 pt-2">
          {!serviceOnly && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Select Fulfillment Warehouse:
              </label>
              <select
                required
                value={confirmLocationId}
                onChange={(e) => onConfirmLocationIdChange(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
              >
                <option value="">Select location...</option>
                {locations.map((loc) => (
                  <option key={loc._id} value={loc._id}>
                    {loc.name} {loc.code ? `(${loc.code})` : ""}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="flex justify-end gap-3 pt-3 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting || (!serviceOnly && !confirmLocationId)}
              className="px-4 py-2 text-xs font-semibold rounded-lg text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-50"
            >
              {isSubmitting
                ? serviceOnly
                  ? "Confirming..."
                  : "Deducting Stock..."
                : serviceOnly
                  ? "Confirm Service Order"
                  : "Confirm & Deduct Stock"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
