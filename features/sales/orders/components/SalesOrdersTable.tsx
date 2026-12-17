"use client";

import { Building2, CheckCircle2, Clock, Eye, ShoppingBag, Truck, User, XCircle } from "lucide-react";
import type { OrderStatus, SalesOrderItem } from "lib/api/sales-api";
import { formatCurrency } from "features/sales/utils/currency-formatter";
import { LaundrySalesOrdersTable } from "../LaundrySalesOrdersTable";

function OrderStatusBadge({ status }: { status: OrderStatus }) {
  switch (status) {
    case "DRAFT":
      return (
        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-300">
          <Clock className="w-3 h-3 mr-1 text-slate-500" />
          DRAFT
        </span>
      );
    case "CONFIRMED":
      return (
        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300">
          <CheckCircle2 className="w-3 h-3 mr-1 text-blue-600" />
          CONFIRMED
        </span>
      );
    case "FULFILLED":
      return (
        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
          <Truck className="w-3 h-3 mr-1 text-emerald-600" />
          FULFILLED
        </span>
      );
    case "CANCELLED":
      return (
        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300">
          <XCircle className="w-3 h-3 mr-1 text-rose-600" />
          CANCELLED
        </span>
      );
  }
}

function FulfilmentBadge({ status }: { status: OrderStatus }) {
  switch (status) {
    case "CONFIRMED":
      return (
        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-amber-50 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 border border-amber-200/60 dark:border-amber-800/40">
          <Clock className="w-3 h-3 mr-1 text-amber-600 dark:text-amber-400" />
          Not fulfilled
        </span>
      );
    case "FULFILLED":
      return (
        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-emerald-50 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-200/60 dark:border-emerald-800/40">
          <Truck className="w-3 h-3 mr-1 text-emerald-600 dark:text-emerald-400" />
          Fulfilled
        </span>
      );
    case "DRAFT":
    case "CANCELLED":
    default:
      return <span className="text-xs text-slate-400 dark:text-slate-500">Not applicable</span>;
  }
}

interface SalesOrdersTableProps {
  orders: SalesOrderItem[];
  isLoading: boolean;
  isLaundryVertical: boolean;
  hasActiveFilter: boolean;
  emptyTitle: string;
  emptySubtitle: string;
  isFulfilling: boolean;
  pagination?: { page: number; limit: number; total: number; pages: number };
  page: number;
  pageSize: number;
  onPageChange: (next: number) => void;
  onPageSizeChange: (next: number) => void;
  onOpenOrder: (orderId: string) => void;
  onOpenConfirmDialog: (order: SalesOrderItem) => void;
  onFulfillOrder: (orderId: string) => void;
}

export function SalesOrdersTable({
  orders,
  isLoading,
  isLaundryVertical,
  hasActiveFilter,
  emptyTitle,
  emptySubtitle,
  isFulfilling,
  pagination,
  page,
  pageSize,
  onPageChange,
  onPageSizeChange,
  onOpenOrder,
  onOpenConfirmDialog,
  onFulfillOrder,
}: SalesOrdersTableProps) {
  return (
    <>
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden shadow-sm">
        {isLoading ? (
          <div className="p-12 text-center text-sm text-slate-500">Loading orders...</div>
        ) : orders.length === 0 ? (
          <div className="p-12 text-center">
            <ShoppingBag className="w-10 h-10 text-slate-300 dark:text-slate-600 mx-auto mb-3" />
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">{emptyTitle}</h3>
            <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
              {hasActiveFilter
                ? "Try clearing your search query, date range, or status filter."
                : emptySubtitle}
            </p>
          </div>
        ) : isLaundryVertical ? (
          <LaundrySalesOrdersTable orders={orders} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 dark:bg-slate-800/50 border-b border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-500 uppercase tracking-wider">
                <tr>
                  <th className="py-3.5 px-4">Order ID</th>
                  <th className="py-3.5 px-4">Customer</th>
                  <th className="py-3.5 px-4">Lines</th>
                  <th className="py-3.5 px-4">Total</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4">Fulfilment</th>
                  <th className="py-3.5 px-4">Date</th>
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-slate-700 dark:text-slate-300">
                {orders.map((order) => (
                  <tr
                    key={order._id}
                    onClick={() => order.orderId && onOpenOrder(order.orderId)}
                    className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 cursor-pointer transition-colors"
                  >
                    <td className="py-3.5 px-4 font-mono font-semibold text-primary">
                      {order.orderId || order.orderNumber}
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="font-medium text-slate-900 dark:text-white flex items-center gap-1.5">
                        {order.customer.customerType === "COMPANY" ? (
                          <Building2 className="w-3.5 h-3.5 text-slate-400" />
                        ) : (
                          <User className="w-3.5 h-3.5 text-slate-400" />
                        )}
                        {order.customer.displayName}
                      </div>
                      <div className="text-xs text-slate-400 mt-0.5">
                        {order.customer.email || order.customer.phone || "No direct contact"}
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
                        {order.lines.length} {order.lines.length === 1 ? "item" : "items"}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 font-semibold text-slate-900 dark:text-white">
                      {formatCurrency(order.grandTotal, order.currency)}
                    </td>
                    <td className="py-3.5 px-4">
                      <OrderStatusBadge status={order.status} />
                    </td>
                    <td className="py-3.5 px-4">
                      <FulfilmentBadge status={order.status} />
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-400">
                      {new Date(order.createdAt).toLocaleDateString()}
                    </td>
                    <td className="py-3.5 px-4 text-right" onClick={(e) => e.stopPropagation()}>
                      <div className="flex items-center justify-end gap-2">
                        <button
                          onClick={() => order.orderId && onOpenOrder(order.orderId)}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                          title="View Details"
                        >
                          <Eye className="w-4 h-4" />
                        </button>

                        {order.status === "DRAFT" && order.orderId && (
                          <button
                            onClick={() => onOpenConfirmDialog(order)}
                            className="px-2.5 py-1 text-xs font-semibold rounded-md bg-blue-50 text-blue-700 hover:bg-blue-100 dark:bg-blue-950/60 dark:text-blue-300 transition-colors"
                          >
                            Confirm
                          </button>
                        )}

                        {order.status === "CONFIRMED" && order.orderId && !order.verticalContext && (
                          <button
                            onClick={() => onFulfillOrder(order.orderId!)}
                            disabled={isFulfilling}
                            className="px-2.5 py-1 text-xs font-semibold rounded-md bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:bg-emerald-950/60 dark:text-emerald-300 transition-colors"
                          >
                            Fulfill
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {pagination && pagination.total > 0 && (
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-3 text-xs text-slate-500">
          <div className="flex flex-wrap items-center gap-3">
            <span>
              Showing{" "}
              <strong className="text-slate-900 dark:text-white">
                {(pagination.page - 1) * pagination.limit + 1}
              </strong>
              –
              <strong className="text-slate-900 dark:text-white">
                {Math.min(pagination.page * pagination.limit, pagination.total)}
              </strong>{" "}
              of <strong className="text-slate-900 dark:text-white">{pagination.total}</strong> orders
            </span>
            <select
              value={pageSize}
              onChange={(e) => onPageSizeChange(Number(e.target.value))}
              aria-label="Orders per page"
              className="h-8 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2 text-xs text-slate-900 dark:text-white"
            >
              <option value={20}>20 per page</option>
              <option value={50}>50 per page</option>
              <option value={100}>100 per page</option>
            </select>
          </div>
          <div className="flex items-center gap-2">
            <button
              disabled={page <= 1}
              onClick={() => onPageChange(Math.max(1, page - 1))}
              className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40"
            >
              Previous
            </button>
            <span className="px-2 font-medium text-slate-700 dark:text-slate-300">
              Page {pagination.page} of {pagination.pages}
            </span>
            <button
              disabled={page >= pagination.pages}
              onClick={() => onPageChange(Math.min(pagination.pages, page + 1))}
              className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      )}
    </>
  );
}
