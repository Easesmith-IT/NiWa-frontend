"use client";

import type { Dispatch, SetStateAction } from "react";
import {
  Banknote,
  CalendarClock,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  CreditCard,
  Landmark,
  MapPin,
  Package,
  Plus,
  Printer,
  Receipt,
  Smartphone,
  Truck,
  UserCheck,
  XCircle,
} from "lucide-react";
import { BillDiscountControl } from "../../../components/sales/BillDiscountControl";
import type { BillDiscountInput, PaymentMethod } from "../../../lib/api/sales-api";
import type { LaundryOrder, LaundrySettings, PickupDeliveryVisit } from "../../laundry/laundry-api";
import { formatHumanDate } from "../../laundry/laundry-labels";
import {
  VISIT_STATUS_LABELS,
  formatRupees,
  getVisitStatusBadgeClass,
  type CollectDraftGroup,
  type VisitStatusTab,
} from "../pickup-delivery.utils";
import { PickupDeliveryCollectForm } from "./PickupDeliveryCollectForm";

interface PickupDeliveryVisitListProps {
  statusTab: VisitStatusTab;
  canBookVisit: boolean;
  isLoading: boolean;
  visits: PickupDeliveryVisit[];
  unscheduledItems: Array<{ order: LaundryOrder; visitType: "PICKUP" | "DELIVERY"; address: string }>;
  unscheduledTotal: number;
  totalVisits: number;
  page: number;
  pageSize: number;
  onPageChange: Dispatch<SetStateAction<number>>;
  onPageSizeChange: (next: number) => void;
  ordersById: Map<string, LaundryOrder>;
  members: any[];
  settings?: LaundrySettings;
  taxRatePercent: number;
  allowUnpaidHandover: boolean;
  allowDriverDiscount: boolean;
  assigneeByVisit: Record<string, string>;
  onAssigneeChange: (visitId: string, memberId: string) => void;
  paymentMethodByVisit: Record<string, PaymentMethod>;
  onPaymentMethodChange: (visitId: string, method: PaymentMethod) => void;
  billingVisitId: string | null;
  isBillingMutating: boolean;
  discountVisitId: string | null;
  onToggleDiscountVisit: (visitId: string | null) => void;
  visitDiscount: BillDiscountInput | null;
  onVisitDiscountChange: (val: BillDiscountInput | null) => void;
  visitDiscountReason: string;
  onVisitDiscountReasonChange: (val: string) => void;
  onCreateAndIssueBill: (visitId: string) => void;
  onCollectPayment: (args: {
    visitId: string;
    expectedRevision: number;
    amount: number;
    method: PaymentMethod;
    completeDelivery: boolean;
  }) => void;
  onOpenVisitBillPdf: (visitId: string) => void;
  onQuickSchedule: (item: { orderId: string; visitType: "PICKUP" | "DELIVERY"; address: string }) => void;
  isQuickScheduling: boolean;
  onAssignVisit: (visitId: string, memberId: string, expectedRevision: number) => void;
  onDispatchVisit: (visitId: string, expectedRevision: number) => void;
  onCompleteAttempt: (visitId: string, expectedRevision: number) => void;
  isAttemptPending: boolean;
  onOpenCreateModal: () => void;
  onOpenCollectVisit: (visit: { id: string; revision: number }) => void;
  collectVisit: { id: string; revision: number } | null;
  onCancelCollectVisit: () => void;
  collectGroups: CollectDraftGroup[];
  setCollectGroups: Dispatch<SetStateAction<CollectDraftGroup[]>>;
  collectReadyBy: string;
  onCollectReadyByChange: (val: string) => void;
  collectUrgent: boolean;
  onCollectUrgentChange: (val: boolean) => void;
  showCollectDiscount: boolean;
  onToggleCollectDiscount: () => void;
  collectDiscount: BillDiscountInput | null;
  onChangeCollectDiscount: (val: BillDiscountInput | null) => void;
  collectDiscountReason: string;
  onChangeCollectDiscountReason: (val: string) => void;
  isCreatingOrderAtPickup: boolean;
  onCollectAndCreateOrder: () => void;
  activeActionVisit: { id: string; revision: number; mode: "FAIL" | "RESCHEDULE" } | null;
  onSetActiveActionVisit: (val: { id: string; revision: number; mode: "FAIL" | "RESCHEDULE" } | null) => void;
  failReason: string;
  onFailReasonChange: (val: string) => void;
  failCustody: "WITH_DRIVER" | "RETURNED_TO_LAUNDRY";
  onFailCustodyChange: (val: "WITH_DRIVER" | "RETURNED_TO_LAUNDRY") => void;
  rescheduleDate: string;
  onRescheduleDateChange: (val: string) => void;
  onConfirmFail: (visitId: string, expectedRevision: number) => void;
  onConfirmReschedule: (visitId: string, expectedRevision: number) => void;
}

export function PickupDeliveryVisitList({
  statusTab,
  canBookVisit,
  isLoading,
  visits,
  unscheduledItems,
  unscheduledTotal,
  totalVisits,
  page,
  pageSize,
  onPageChange,
  onPageSizeChange,
  ordersById,
  members,
  settings,
  taxRatePercent,
  allowUnpaidHandover,
  allowDriverDiscount,
  assigneeByVisit,
  onAssigneeChange,
  paymentMethodByVisit,
  onPaymentMethodChange,
  billingVisitId,
  isBillingMutating,
  discountVisitId,
  onToggleDiscountVisit,
  visitDiscount,
  onVisitDiscountChange,
  visitDiscountReason,
  onVisitDiscountReasonChange,
  onCreateAndIssueBill,
  onCollectPayment,
  onOpenVisitBillPdf,
  onQuickSchedule,
  isQuickScheduling,
  onAssignVisit,
  onDispatchVisit,
  onCompleteAttempt,
  isAttemptPending,
  onOpenCreateModal,
  onOpenCollectVisit,
  collectVisit,
  onCancelCollectVisit,
  collectGroups,
  setCollectGroups,
  collectReadyBy,
  onCollectReadyByChange,
  collectUrgent,
  onCollectUrgentChange,
  showCollectDiscount,
  onToggleCollectDiscount,
  collectDiscount,
  onChangeCollectDiscount,
  collectDiscountReason,
  onChangeCollectDiscountReason,
  isCreatingOrderAtPickup,
  onCollectAndCreateOrder,
  activeActionVisit,
  onSetActiveActionVisit,
  failReason,
  onFailReasonChange,
  failCustody,
  onFailCustodyChange,
  rescheduleDate,
  onRescheduleDateChange,
  onConfirmFail,
  onConfirmReschedule,
}: PickupDeliveryVisitListProps) {
  const activeTotal = statusTab === "NEEDS_SCHEDULING" ? unscheduledTotal : totalVisits;
  const activePages = Math.max(1, Math.ceil(activeTotal / pageSize));

  return (
    <>
      {statusTab === "NEEDS_SCHEDULING" ? (
        <div className="rounded-xl border bg-card overflow-hidden divide-y">
          {unscheduledItems.length === 0 ? (
            <div className="p-12 text-center space-y-2">
              <div className="text-base font-semibold text-foreground">
                No orders waiting for pickup or delivery
              </div>
              <p className="text-sm text-muted-foreground">
                All orders that need home pickup or delivery already have an active visit scheduled.
              </p>
            </div>
          ) : (
            unscheduledItems.map(({ order: o, visitType: vt, address }) => (
              <div key={`${o._id}-${vt}`} className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold rounded-full px-2.5 py-0.5 bg-muted border">
                      {vt === "PICKUP" ? "Needs Pickup" : "Needs Delivery"}
                    </span>
                    <span className="font-semibold text-sm text-foreground">{o.customer.displayName}</span>
                    <span className="text-xs font-mono text-muted-foreground">{o.orderNumber}</span>
                  </div>
                  <div className="text-xs text-muted-foreground flex items-center gap-2">
                    <MapPin className="h-3.5 w-3.5 text-[#006948]" />
                    <span>{address || "No address on order"}</span>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={isQuickScheduling}
                  onClick={() => onQuickSchedule({ orderId: o._id, visitType: vt, address })}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#006948] hover:bg-[#00855d] px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Schedule {vt === "PICKUP" ? "Pickup" : "Delivery"}
                </button>
              </div>
            ))
          )}
        </div>
      ) : (
        <div className="rounded-xl border bg-card overflow-hidden divide-y">
          {isLoading ? (
            <div className="p-12 text-center text-sm text-muted-foreground">Loading visits...</div>
          ) : visits.length === 0 ? (
            <div className="p-12 text-center space-y-3">
              <div className="mx-auto h-12 w-12 rounded-full bg-[#eff4ff] dark:bg-muted flex items-center justify-center text-[#006948]">
                <Truck className="h-6 w-6" />
              </div>
              <div className="text-base font-semibold text-foreground">No pickups or deliveries scheduled</div>
              <p className="text-sm text-muted-foreground">
                Schedule a home pickup or delivery to assign a rider and track it here.
              </p>
              {canBookVisit && (
                <button
                  onClick={onOpenCreateModal}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#006948] hover:bg-[#00855d] px-5 py-2.5 text-sm font-semibold text-white"
                >
                  <Plus className="h-4 w-4" /> Schedule first visit
                </button>
              )}
            </div>
          ) : (
            visits.map((v) => {
              const linkedOrder = v.subjectId ? ordersById.get(v.subjectId) : undefined;
              const orderSummary = v.orderSummary;
              const billing = v.billingSummary;
              const billState = billing?.state || "UNBILLED";
              const grandTotal = Number(billing?.grandTotal ?? billing?.estimatedTotal ?? 0);
              const dueAmount = Number(billing?.balanceDue ?? billing?.estimatedTotal ?? 0);
              const orderPrice = grandTotal;
              const orderKg = orderSummary?.totalKg ?? 0;
              const isPaid = billState === "PAID";
              const canCompleteDelivery = allowUnpaidHandover || isPaid;
              const displayCustomerName =
                v.customer?.displayName || linkedOrder?.customer?.displayName || v.visitNumber;
              const displayCustomerPhone = v.customer?.phone || linkedOrder?.customer?.phone;
              const displayOrderNumber = orderSummary?.orderNumber || linkedOrder?.orderNumber;
              const selectedPayMethod: PaymentMethod = paymentMethodByVisit[v._id] || "CASH";
              const isBillingBusy = billingVisitId === v._id && isBillingMutating;

              return (
                <div key={v._id} className="p-4 sm:p-5 space-y-3 hover:bg-[#eff4ff]/30 dark:hover:bg-muted/20 transition-colors">
                  <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 text-sm">
                    <div className="space-y-1.5 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                            v.type === "PICKUP"
                              ? "bg-blue-50 text-blue-700 border border-blue-200"
                              : "bg-[#85f8c4]/40 text-[#005137] border border-[#006948]/20"
                          }`}
                        >
                          {v.type === "PICKUP" ? <Package className="h-3 w-3" /> : <Truck className="h-3 w-3" />}
                          {v.type === "PICKUP" ? "Pickup" : "Delivery"}
                        </span>
                        <span className="font-bold text-base text-foreground">{displayCustomerName}</span>
                        {displayCustomerPhone && (
                          <span className="text-xs text-muted-foreground">{displayCustomerPhone}</span>
                        )}
                        <span className="text-xs font-mono text-muted-foreground">
                          {displayOrderNumber ? `${displayOrderNumber} · ${v.visitNumber}` : v.visitNumber}
                        </span>
                        {!v.subjectId && v.type === "PICKUP" && v.status !== "COMPLETED" && (
                          <span className="text-[11px] rounded-full bg-amber-50 border border-amber-200 text-amber-800 px-2 py-0.5 font-semibold">
                            Order at Doorstep
                          </span>
                        )}
                        <span
                          className={`text-xs rounded-full border px-2.5 py-0.5 font-semibold ${getVisitStatusBadgeClass(v.status)}`}
                        >
                          {VISIT_STATUS_LABELS[v.status] || v.status}
                        </span>
                        {orderPrice > 0 && (
                          <span className="text-xs rounded-full bg-emerald-50 border border-emerald-200 text-[#005137] px-2.5 py-0.5 font-bold">
                            ₹{formatRupees(orderPrice)}
                            {orderKg > 0 ? ` · ${orderKg} Kg` : ""}
                          </span>
                        )}
                        {v.type === "DELIVERY" && v.subjectId && v.status !== "CANCELLED" && (
                          isPaid ? (
                            <span className="text-xs rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 px-2.5 py-0.5 font-semibold">
                              Paid (₹{formatRupees(grandTotal)})
                            </span>
                          ) : (billState === "DUE" || billState === "ISSUED" || billState === "PARTIAL") &&
                            dueAmount > 0 ? (
                            <span className="text-xs rounded-full bg-amber-50 border border-amber-200 text-amber-800 px-2.5 py-0.5 font-semibold">
                              Payment Due: ₹{formatRupees(dueAmount)}
                            </span>
                          ) : v.status !== "COMPLETED" ? (
                            <span className="text-xs rounded-full bg-amber-50 border border-amber-200 text-amber-800 px-2.5 py-0.5 font-semibold">
                              Not Billed Yet
                            </span>
                          ) : null
                        )}
                      </div>
                      <div className="text-xs text-muted-foreground flex items-center gap-3 flex-wrap">
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="h-3.5 w-3.5 text-[#006948]" />
                          {v.addressSnapshot || "No address provided"}
                        </span>
                        {v.scheduledStart && (
                          <span className="inline-flex items-center gap-1">
                            <Clock className="h-3.5 w-3.5 text-[#006948]" />
                            {formatHumanDate(v.scheduledStart)}
                          </span>
                        )}
                      </div>
                    </div>

                    {!["COMPLETED", "CANCELLED"].includes(v.status) && (
                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        {canBookVisit && (
                          <>
                            <select
                              value={assigneeByVisit[v._id] ?? v.assignedUserId ?? ""}
                              onChange={(e) => onAssigneeChange(v._id, e.target.value)}
                              className="rounded-lg border px-2.5 py-1.5 text-xs bg-background"
                            >
                              <option value="">Choose rider...</option>
                              {members.map((m: any) => (
                                <option key={m.userId} value={m.userId}>
                                  {m.name || m.email || m.userId}
                                </option>
                              ))}
                            </select>
                            <button
                              onClick={() => {
                                const memberId = assigneeByVisit[v._id] ?? v.assignedUserId;
                                if (memberId) onAssignVisit(v._id, memberId, v.revision);
                              }}
                              className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium hover:bg-muted"
                            >
                              <UserCheck className="h-3.5 w-3.5" /> Assign
                            </button>
                          </>
                        )}

                        {["SCHEDULED", "ASSIGNED", "RESCHEDULED"].includes(v.status) &&
                          !(
                            v.type === "DELIVERY" &&
                            (orderSummary?.lifecycle ?? linkedOrder?.lifecycle) === "COMPLETED"
                          ) && (
                            <button
                              onClick={() => onDispatchVisit(v._id, v.revision)}
                              className="rounded-lg bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground"
                            >
                              Start Trip
                            </button>
                          )}

                        {v.type === "PICKUP" && !v.subjectId && (
                          <button
                            type="button"
                            onClick={() => onOpenCollectVisit({ id: v._id, revision: v.revision })}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-[#006948] hover:bg-[#00855d] px-3.5 py-1.5 text-xs font-semibold text-white"
                          >
                            <Plus className="h-3.5 w-3.5" /> Collect &amp; Create Order
                          </button>
                        )}

                        {v.status === "DISPATCHED" && (
                          <>
                            {v.subjectId && (
                              <button
                                onClick={() => onCompleteAttempt(v._id, v.revision)}
                                disabled={
                                  isAttemptPending || (v.type === "DELIVERY" && !canCompleteDelivery)
                                }
                                title={
                                  v.type === "DELIVERY" && !canCompleteDelivery
                                    ? "Create bill & collect payment first"
                                    : undefined
                                }
                                className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white disabled:opacity-45"
                              >
                                <CheckCircle2 className="h-3.5 w-3.5" /> Mark Done
                              </button>
                            )}
                            <button
                              onClick={() =>
                                onSetActiveActionVisit({ id: v._id, revision: v.revision, mode: "FAIL" })
                              }
                              className="inline-flex items-center gap-1 rounded-lg border border-rose-300 px-2.5 py-1.5 text-xs font-medium text-rose-700"
                            >
                              <XCircle className="h-3.5 w-3.5" /> Could Not Complete
                            </button>
                          </>
                        )}

                        <button
                          onClick={() =>
                            onSetActiveActionVisit({ id: v._id, revision: v.revision, mode: "RESCHEDULE" })
                          }
                          className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs hover:bg-muted"
                        >
                          <CalendarClock className="h-3.5 w-3.5" /> Reschedule
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Delivery-time Billing & Payment */}
                  {v.type === "DELIVERY" && v.subjectId && v.status !== "CANCELLED" && (
                    <div className="rounded-xl border bg-muted/25 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-2 font-medium text-muted-foreground">
                        <Receipt className="h-3.5 w-3.5 text-[#006948]" />
                        <span>
                          {isPaid
                            ? `Bill ${billing?.invoiceNumber || displayOrderNumber || ""} paid`
                            : (billState === "DUE" || billState === "ISSUED" || billState === "PARTIAL") &&
                                dueAmount > 0
                              ? v.status === "DISPATCHED"
                                ? "Collect payment & complete delivery:"
                                : `Bill ${billing?.invoiceNumber || ""} ready — ₹${formatRupees(dueAmount)} due:`
                              : "Bill not finalized yet — finalize or collect payment at delivery:"}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {(billState === "UNBILLED" || billState === "DRAFT") && v.status !== "COMPLETED" && (
                          <>
                            {allowDriverDiscount && (
                              <button
                                type="button"
                                onClick={() => onToggleDiscountVisit(discountVisitId === v._id ? null : v._id)}
                                className="inline-flex items-center gap-1 rounded-lg border bg-background px-2.5 py-1.5 text-xs font-medium hover:bg-muted"
                              >
                                {discountVisitId === v._id && visitDiscount && visitDiscount.value > 0
                                  ? `Discount: ${visitDiscount.type === "PERCENT" ? `${visitDiscount.value}%` : `₹${visitDiscount.value}`}`
                                  : "+ Give Discount"}
                              </button>
                            )}
                            <button
                              type="button"
                              disabled={isBillingBusy}
                              onClick={() => onCreateAndIssueBill(v._id)}
                              className="inline-flex items-center gap-1.5 rounded-lg bg-[#006948] hover:bg-[#00855d] px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50"
                            >
                              <Receipt className="h-3.5 w-3.5" />
                              {isBillingBusy ? "Creating Bill..." : "Create & Send Bill"}
                            </button>
                          </>
                        )}

                        {dueAmount > 0 && v.status !== "COMPLETED" && (
                          <>
                            <div className="flex flex-wrap items-center gap-1">
                              {(
                                [
                                  { value: "CASH", label: "Cash", icon: Banknote },
                                  { value: "UPI", label: "UPI", icon: Smartphone },
                                  { value: "CREDIT_CARD", label: "Credit", icon: CreditCard },
                                  { value: "DEBIT_CARD", label: "Debit", icon: CreditCard },
                                  { value: "BANK_TRANSFER", label: "Bank", icon: Landmark },
                                ] as const
                              ).map((opt) => {
                                const Icon = opt.icon;
                                const active = selectedPayMethod === opt.value;
                                return (
                                  <button
                                    key={opt.value}
                                    type="button"
                                    onClick={() => onPaymentMethodChange(v._id, opt.value)}
                                    className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors ${
                                      active
                                        ? "bg-foreground text-background border-foreground"
                                        : "bg-background text-muted-foreground hover:text-foreground hover:bg-muted"
                                    }`}
                                  >
                                    <Icon className="h-3 w-3" />
                                    {opt.label}
                                  </button>
                                );
                              })}
                            </div>
                            <button
                              type="button"
                              disabled={isBillingBusy}
                              onClick={() =>
                                onCollectPayment({
                                  visitId: v._id,
                                  expectedRevision: v.revision,
                                  amount: dueAmount,
                                  method: selectedPayMethod,
                                  completeDelivery: v.status === "DISPATCHED",
                                })
                              }
                              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              {isBillingBusy
                                ? "Saving..."
                                : v.status === "DISPATCHED"
                                  ? `Collect ₹${formatRupees(dueAmount)} & Deliver`
                                  : `Collect ₹${formatRupees(dueAmount)}`}
                            </button>
                          </>
                        )}

                        {billState !== "UNBILLED" && (
                          <button
                            type="button"
                            disabled={isBillingBusy}
                            onClick={() => onOpenVisitBillPdf(v._id)}
                            className="inline-flex items-center gap-1 rounded-lg border bg-background px-2.5 py-1.5 text-xs font-semibold hover:bg-muted disabled:opacity-50"
                          >
                            <Printer className="h-3.5 w-3.5" />
                            Print Bill
                          </button>
                        )}
                      </div>
                    </div>
                  )}

                  {v.type === "DELIVERY" &&
                    v.subjectId &&
                    v.status !== "COMPLETED" &&
                    v.status !== "CANCELLED" &&
                    discountVisitId === v._id &&
                    (billState === "UNBILLED" || billState === "DRAFT") && (
                      <BillDiscountControl
                        compact
                        baseAmount={grandTotal}
                        discount={visitDiscount}
                        reason={visitDiscountReason}
                        onChangeDiscount={onVisitDiscountChange}
                        onChangeReason={onVisitDiscountReasonChange}
                        onCancel={() => onToggleDiscountVisit(null)}
                      />
                    )}

                  {collectVisit?.id === v._id && (
                    <PickupDeliveryCollectForm
                      customerDisplayName={v.customer?.displayName || v.visitNumber}
                      settings={settings}
                      taxRatePercent={taxRatePercent}
                      allowDriverDiscount={allowDriverDiscount}
                      collectGroups={collectGroups}
                      setCollectGroups={setCollectGroups}
                      collectReadyBy={collectReadyBy}
                      onCollectReadyByChange={onCollectReadyByChange}
                      collectUrgent={collectUrgent}
                      onCollectUrgentChange={onCollectUrgentChange}
                      showCollectDiscount={showCollectDiscount}
                      onToggleCollectDiscount={onToggleCollectDiscount}
                      collectDiscount={collectDiscount}
                      onChangeCollectDiscount={onChangeCollectDiscount}
                      collectDiscountReason={collectDiscountReason}
                      onChangeCollectDiscountReason={onChangeCollectDiscountReason}
                      isSubmitting={isCreatingOrderAtPickup}
                      onCancel={onCancelCollectVisit}
                      onSubmit={onCollectAndCreateOrder}
                    />
                  )}

                  {activeActionVisit?.id === v._id && (
                    <div className="rounded-lg border bg-muted/30 p-3 flex flex-wrap items-center gap-2 text-xs">
                      <input
                        value={failReason}
                        onChange={(e) => onFailReasonChange(e.target.value)}
                        placeholder="Reason (e.g. customer not home)"
                        className="flex-1 min-w-[180px] rounded-lg border px-2.5 py-1.5 bg-background"
                      />
                      {activeActionVisit.mode === "FAIL" ? (
                        <>
                          <select
                            value={failCustody}
                            onChange={(e) => onFailCustodyChange(e.target.value as any)}
                            className="rounded-lg border px-2.5 py-1.5 bg-background"
                          >
                            <option value="WITH_DRIVER">Clothes are with rider</option>
                            <option value="RETURNED_TO_LAUNDRY">Brought back to shop</option>
                          </select>
                          <button
                            onClick={() => onConfirmFail(v._id, v.revision)}
                            className="rounded-lg bg-rose-600 px-3 py-1.5 font-medium text-white"
                          >
                            Confirm
                          </button>
                        </>
                      ) : (
                        <>
                          <input
                            type="datetime-local"
                            value={rescheduleDate}
                            onChange={(e) => onRescheduleDateChange(e.target.value)}
                            className="rounded-lg border px-2.5 py-1.5 bg-background"
                          />
                          <button
                            onClick={() => onConfirmReschedule(v._id, v.revision)}
                            className="rounded-lg bg-primary px-3 py-1.5 font-medium text-primary-foreground"
                          >
                            Save New Time
                          </button>
                        </>
                      )}
                      <button
                        onClick={() => onSetActiveActionVisit(null)}
                        className="rounded-lg border px-2.5 py-1.5"
                      >
                        Cancel
                      </button>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}

      {activeTotal > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-card px-4 py-3 text-xs">
          <div className="flex items-center gap-3">
            <span className="text-muted-foreground">
              Showing {(page - 1) * pageSize + 1}–{Math.min(page * pageSize, activeTotal)} of {activeTotal}
            </span>
            <select
              aria-label="Items per page"
              value={pageSize}
              onChange={(e) => {
                onPageSizeChange(Number(e.target.value));
                onPageChange(1);
              }}
              className="h-8 rounded-lg border bg-background px-2 text-xs"
            >
              <option value={10}>10 / page</option>
              <option value={25}>25 / page</option>
              <option value={50}>50 / page</option>
            </select>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => onPageChange((p) => Math.max(1, p - 1))}
              className="inline-flex items-center gap-1 rounded-lg border px-3 py-1.5 font-medium hover:bg-muted disabled:opacity-40"
            >
              <ChevronLeft className="h-3.5 w-3.5" /> Previous
            </button>
            <span className="font-medium text-foreground">
              Page {page} of {activePages}
            </span>
            <button
              type="button"
              disabled={page >= activePages}
              onClick={() => onPageChange((p) => Math.min(activePages, p + 1))}
              className="inline-flex items-center gap-1 rounded-lg border px-3 py-1.5 font-medium hover:bg-muted disabled:opacity-40"
            >
              Next <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}
    </>
  );
}
