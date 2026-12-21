"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Building2,
  Eye,
  ExternalLink,
  MessageSquare,
  PhoneCall,
  Store,
  Truck,
  User,
  Zap,
} from "lucide-react";
import type { SalesOrderItem } from "../../../lib/api/sales-api";
import { formatCurrency } from "../utils/currency-formatter";
import { LIFECYCLE_UI, formatHumanDate, getOrderFlowLabel } from "../../laundry/laundry-labels";

const SOURCE_UI: Record<
  "PHONE" | "WHATSAPP" | "COUNTER",
  { label: string; className: string; icon: typeof Store }
> = {
  COUNTER: {
    label: "Walk-in",
    className: "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300",
    icon: Store,
  },
  WHATSAPP: {
    label: "WhatsApp",
    className: "bg-emerald-50 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300",
    icon: MessageSquare,
  },
  PHONE: {
    label: "Called",
    className: "bg-indigo-50 text-indigo-800 dark:bg-indigo-950/50 dark:text-indigo-300",
    icon: PhoneCall,
  },
};

export function LaundrySalesOrdersTable({ orders }: { orders: SalesOrderItem[] }) {
  const router = useRouter();

  const navigateToRow = (order: SalesOrderItem) => {
    const vc = order.verticalContext;
    if (order.orderId) {
      router.push(`/sales/orders/${encodeURIComponent(order.orderId)}`);
      return;
    }
    if (vc?.laundryOrderId) {
      router.push(`/laundry/orders?orderId=${encodeURIComponent(vc.laundryOrderId)}`);
    }
  };

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-sm">
        <thead className="bg-slate-50 dark:bg-slate-800/50 border-b border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-500 uppercase tracking-wider">
          <tr>
            <th className="py-3.5 px-4">Order IDs</th>
            <th className="py-3.5 px-4">Customer</th>
            <th className="py-3.5 px-4">Source</th>
            <th className="py-3.5 px-4">Order / Due Date</th>
            <th className="py-3.5 px-4">Clothes</th>
            <th className="py-3.5 px-4">Status</th>
            <th className="py-3.5 px-4">Rider</th>
            <th className="py-3.5 px-4 text-right">Paid</th>
            <th className="py-3.5 px-4 text-right">Adjust</th>
            <th className="py-3.5 px-4 text-right">Balance</th>
            <th className="py-3.5 px-4 text-right">Actions</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-slate-700 dark:text-slate-300">
          {orders.map((order) => {
            const vc = order.verticalContext;
            const inv = order.invoiceSummary;
            const lifecycleUi = vc ? LIFECYCLE_UI[vc.lifecycle] : null;
            const sourceUi = vc ? SOURCE_UI[vc.source] : null;
            const SourceIcon = sourceUi?.icon;

            const isClosed = vc ? vc.lifecycle === "COMPLETED" || vc.lifecycle === "CANCELLED" : false;
            const isOverdue = Boolean(
              vc?.promisedReturnAt && !isClosed && new Date(vc.promisedReturnAt).getTime() < Date.now(),
            );

            const paidAmount = inv ? inv.paidAmount : 0;
            const adjustAmount = order.discountAmount || 0;
            const balanceDue = inv ? inv.balanceDue : order.orderId ? order.grandTotal : null;

            return (
              <tr
                key={`${order._id}-${vc?.laundryOrderId ?? "so"}`}
                onClick={() => navigateToRow(order)}
                className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 cursor-pointer transition-colors"
              >
                <td className="py-3.5 px-4 align-top">
                  <div className="flex flex-col gap-1">
                    {vc ? (
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono font-bold text-[#176B4D] dark:text-emerald-400">
                          {vc.laundryOrderNumber}
                        </span>
                        {vc.priority === "URGENT" && (
                          <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[10px] font-bold bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300">
                            <Zap className="w-2.5 h-2.5" /> Urgent
                          </span>
                        )}
                      </div>
                    ) : null}

                    {order.orderId ? (
                      !(vc?.laundryOrderNumber && vc?.useOrderNumberAsPrimaryBillId !== false) && (
                        <span className="font-mono text-xs font-semibold text-primary">
                          {order.orderId}
                        </span>
                      )
                    ) : (
                      <span className="text-[11px] font-medium text-amber-700 dark:text-amber-400">
                        Pending bill
                      </span>
                    )}

                    {vc && (
                      <span className="text-[11px] text-slate-400">
                        {getOrderFlowLabel({
                          arrivalMethod: vc.arrivalMethod,
                          returnMethod: vc.returnMethod,
                        })}
                      </span>
                    )}
                  </div>
                </td>

                <td className="py-3.5 px-4 align-top">
                  <div className="font-medium text-slate-900 dark:text-white flex items-center gap-1.5">
                    {order.customer.customerType === "COMPANY" ? (
                      <Building2 className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    ) : (
                      <User className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    )}
                    <span>{order.customer.displayName}</span>
                  </div>
                  <div className="text-xs text-slate-400 mt-0.5">
                    {order.customer.phone || order.customer.email || "No direct contact"}
                  </div>
                </td>

                <td className="py-3.5 px-4 align-top">
                  {sourceUi && SourceIcon ? (
                    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium ${sourceUi.className}`}>
                      <SourceIcon className="w-3 h-3" />
                      {sourceUi.label}
                    </span>
                  ) : (
                    <span className="text-xs text-slate-400">Direct</span>
                  )}
                </td>

                <td className="py-3.5 px-4 align-top text-xs">
                  <div className="text-slate-700 dark:text-slate-300 font-medium">
                    {new Date(order.createdAt).toLocaleDateString()}
                  </div>
                  {vc?.promisedReturnAt ? (
                    <div
                      className={`mt-0.5 ${
                        isOverdue
                          ? "text-rose-600 dark:text-rose-400 font-semibold"
                          : "text-slate-400"
                      }`}
                    >
                      Due: {formatHumanDate(vc.promisedReturnAt)}
                    </div>
                  ) : (
                    <div className="mt-0.5 text-slate-400">Due: Not set</div>
                  )}
                </td>

                <td className="py-3.5 px-4 align-top text-xs">
                  {vc ? (
                    <div className="space-y-0.5 font-medium text-slate-700 dark:text-slate-300">
                      <div>{vc.totalPieces} {vc.totalPieces === 1 ? "pc" : "pcs"}</div>
                      {vc.totalWeightKg > 0 && (
                        <div className="text-[11px] text-slate-400">{vc.totalWeightKg} kg</div>
                      )}
                    </div>
                  ) : (
                    <span className="text-xs text-slate-500">
                      {order.lines.length} {order.lines.length === 1 ? "item" : "items"}
                    </span>
                  )}
                </td>

                <td className="py-3.5 px-4 align-top">
                  {lifecycleUi ? (
                    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${lifecycleUi.badgeClass}`}>
                      {lifecycleUi.label}
                    </span>
                  ) : (
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                      {order.status}
                    </span>
                  )}
                </td>

                <td className="py-3.5 px-4 align-top text-xs">
                  {vc?.riderName ? (
                    <span className="inline-flex items-center gap-1 font-medium text-slate-700 dark:text-slate-200">
                      <Truck className="w-3.5 h-3.5 text-[#176B4D]" />
                      {vc.riderName}
                    </span>
                  ) : (
                    <span className="text-slate-400">—</span>
                  )}
                </td>

                <td className="py-3.5 px-4 align-top text-right font-mono text-xs font-medium text-emerald-700 dark:text-emerald-400">
                  {order.orderId ? formatCurrency(paidAmount, order.currency) : "—"}
                </td>

                <td className="py-3.5 px-4 align-top text-right font-mono text-xs text-slate-500">
                  {order.orderId ? formatCurrency(adjustAmount, order.currency) : "—"}
                </td>

                <td className="py-3.5 px-4 align-top text-right font-mono text-xs font-semibold text-slate-900 dark:text-white">
                  {balanceDue !== null ? formatCurrency(balanceDue, order.currency) : "—"}
                </td>

                <td className="py-3.5 px-4 align-top text-right" onClick={(e) => e.stopPropagation()}>
                  <div className="flex items-center justify-end gap-1.5">
                    <button
                      type="button"
                      onClick={() => navigateToRow(order)}
                      className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                      title={order.orderId ? "View Order Details" : "Open in Laundry"}
                    >
                      <Eye className="w-4 h-4" />
                    </button>
                    {vc?.laundryOrderId && (
                      <Link
                        href={`/laundry/orders?orderId=${encodeURIComponent(vc.laundryOrderId)}`}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded-md bg-[#EDF8F3] text-[#176B4D] hover:bg-[#d8efe4] dark:bg-emerald-950/60 dark:text-emerald-300 transition-colors"
                        title="Open in Laundry Operations"
                      >
                        Laundry
                        <ExternalLink className="w-3 h-3" />
                      </Link>
                    )}
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
