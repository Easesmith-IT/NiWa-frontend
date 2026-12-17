"use client";

import type { Dispatch, RefObject, SetStateAction } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  Ban,
  Banknote,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  CreditCard,
  ExternalLink,
  HandHeart,
  Loader2,
  MapPin,
  MessageSquare,
  Package,
  Pencil,
  Phone,
  Printer,
  SlidersHorizontal,
  Smartphone,
  Sparkles,
  Tag,
  Truck,
  User,
  X,
  Zap,
} from "lucide-react";
import type { AICallItem } from "../../../lib/api/ai-calling-api";
import type { CrmPerson } from "../../../lib/api/api-types";
import type { InvoiceItem, PaymentMethod } from "../../../lib/api/sales-api";
import { buildGoogleMapsUrl, formatCustomerAddress } from "../../../lib/utils/google-maps-link";
import { getDcUnitLabel } from "../DcItemsEditor";
import { LaundryWorkTimeline } from "../LaundryWorkTimeline";
import type {
  LaundryGarment,
  LaundryOrder,
  LaundrySettings,
} from "../laundry-api";
import {
  LIFECYCLE_UI,
  formatHumanDate,
  getNextProcessingStartStage,
  getOrderFlowLabel,
  getServiceLabel,
  isItemizedOrderGroup,
} from "../laundry-labels";
import {
  SOURCE_BADGE,
  STAGE_STEPS,
  computeOrderBillDisplay,
  computeOrderServiceTotals,
  type CollectGroupInput,
  type LaundryOrderDetailData,
} from "../laundry-orders-view.utils";
import { LaundryOrderCheckInCard } from "./LaundryOrderCheckInCard";

interface LaundryOrderDetailPaneProps {
  workspaceId: string | null;
  detailPanelRef: RefObject<HTMLElement | null>;
  checkInCardRef: RefObject<HTMLDivElement | null>;
  detail: LaundryOrderDetailData;
  settings?: LaundrySettings;
  activeGarments: LaundryGarment[];
  isFinished: boolean;
  isOrderLate: boolean;
  canPrintBillAction: boolean;
  canCheckInHere: boolean;
  highlightCheckIn: boolean;
  activeInvoice: InvoiceItem | null;
  invoiceSettings?: { defaultTax?: { enabled?: boolean; ratePercent?: number } } | null;
  customerPerson?: CrmPerson;
  customerOrders?: LaundryOrder[];
  customerAiCalls: AICallItem[];
  showCustomerDetails: boolean;
  onToggleCustomerDetails: () => void;
  showWaBox: boolean;
  waDraftMsg: string;
  onWaDraftMsgChange: (msg: string) => void;
  onOpenWaComposer: () => void;
  onCloseWaBox: () => void;
  onSendWa: () => void;
  isSendingWa: boolean;
  onTogglePriority: (next: "NORMAL" | "URGENT") => void;
  isUpdatingPriority: boolean;
  onSelectOrder: (orderId: string | null) => void;
  collectPromise: string;
  onCollectPromiseChange: (val: string) => void;
  collectGroupInputs: Record<string, CollectGroupInput>;
  setCollectGroupInputs: Dispatch<SetStateAction<Record<string, CollectGroupInput>>>;
  isReceiving: boolean;
  onReceiveAndPrint: () => void;
  isCollecting: boolean;
  onConfirmCollect: () => void;
  isStartingWashing: boolean;
  onStartWashing: () => void;
  isPackingAndReady: boolean;
  onPackAndReady: () => void;
  paymentMethod: PaymentMethod;
  onPaymentMethodChange: (method: PaymentMethod) => void;
  isPayingAndHandover: boolean;
  onPayAndHandover: () => void;
  isPrintingTags: boolean;
  onQuickPrintTags: () => void;
  onPrintGarmentTags: (garmentIds: string[]) => void;
  isPrintingBill: boolean;
  onOpenBillPrint: (order: LaundryOrder) => void;
  onOpenEditModal: () => void;
  showManageTags: boolean;
  onToggleManageTags: () => void;
  selectedTagIds: string[];
  onToggleTagId: (id: string) => void;
  adjustGroupId: string;
  onAdjustGroupIdChange: (id: string) => void;
  appendTagCount: string;
  onAppendTagCountChange: (val: string) => void;
  adjustReason: string;
  onAdjustReasonChange: (val: string) => void;
  isAdjustingTags: boolean;
  onAdjustTags: () => void;
  showMoreOptions: boolean;
  onToggleMoreOptions: () => void;
  selectedAddOns: Array<{ code: string; quantity: number }>;
  setSelectedAddOns: Dispatch<SetStateAction<Array<{ code: string; quantity: number }>>>;
  isConfirmingPrice: boolean;
  onConfirmPrice: () => void;
  cancelReason: string;
  onCancelReasonChange: (val: string) => void;
  confirmCancelStep: boolean;
  onSetConfirmCancelStep: (val: boolean) => void;
  isCancelling: boolean;
  onConfirmCancel: () => void;
}

export function LaundryOrderDetailPane({
  workspaceId,
  detailPanelRef,
  checkInCardRef,
  detail,
  settings,
  activeGarments,
  isFinished,
  isOrderLate,
  canPrintBillAction,
  canCheckInHere,
  highlightCheckIn,
  activeInvoice,
  invoiceSettings,
  customerPerson,
  customerOrders,
  customerAiCalls,
  showCustomerDetails,
  onToggleCustomerDetails,
  showWaBox,
  waDraftMsg,
  onWaDraftMsgChange,
  onOpenWaComposer,
  onCloseWaBox,
  onSendWa,
  isSendingWa,
  onTogglePriority,
  isUpdatingPriority,
  onSelectOrder,
  collectPromise,
  onCollectPromiseChange,
  collectGroupInputs,
  setCollectGroupInputs,
  isReceiving,
  onReceiveAndPrint,
  isCollecting,
  onConfirmCollect,
  isStartingWashing,
  onStartWashing,
  isPackingAndReady,
  onPackAndReady,
  paymentMethod,
  onPaymentMethodChange,
  isPayingAndHandover,
  onPayAndHandover,
  isPrintingTags,
  onQuickPrintTags,
  onPrintGarmentTags,
  isPrintingBill,
  onOpenBillPrint,
  onOpenEditModal,
  showManageTags,
  onToggleManageTags,
  selectedTagIds,
  onToggleTagId,
  adjustGroupId,
  onAdjustGroupIdChange,
  appendTagCount,
  onAppendTagCountChange,
  adjustReason,
  onAdjustReasonChange,
  isAdjustingTags,
  onAdjustTags,
  showMoreOptions,
  onToggleMoreOptions,
  selectedAddOns,
  setSelectedAddOns,
  isConfirmingPrice,
  onConfirmPrice,
  cancelReason,
  onCancelReasonChange,
  confirmCancelStep,
  onSetConfirmCancelStep,
  isCancelling,
  onConfirmCancel,
}: LaundryOrderDetailPaneProps) {
  const order = detail.order;
  const lifecycleMeta = LIFECYCLE_UI[order.lifecycle];
  const src = SOURCE_BADGE[order.source || "COUNTER"];
  const SrcIcon = src.icon;
  const { totalKg: detailKg, totalClothes: detailClothes } = computeOrderServiceTotals(
    order.serviceGroups,
    { preferBillableWeight: false },
  );
  const billDisplay = computeOrderBillDisplay(detail.salesOrder, activeInvoice, invoiceSettings);

  return (
    <aside
      ref={detailPanelRef}
      className="w-full lg:w-[42%] min-w-0 bg-card border rounded-2xl overflow-hidden shadow-sm lg:sticky lg:top-6"
    >
      <div className="flex flex-col">
        {/* Top Customer & Call Header (Warm Mint Surface) */}
        <div className="p-5 bg-[#EDF8F3] dark:bg-emerald-950/25 border-b border-[#C4E8DA] dark:border-border space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="rounded-lg bg-white dark:bg-card border border-[#C4E8DA] dark:border-border px-2.5 py-1 text-xs font-bold text-[#176B4D] dark:text-emerald-300">
                #{order.orderNumber}
              </span>
              <span className={`rounded-full border px-2.5 py-0.5 text-xs font-bold ${lifecycleMeta.badgeClass}`}>
                {lifecycleMeta.label}
              </span>
              <span
                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${src.className}`}
              >
                <SrcIcon className="h-3 w-3" />
                {src.label}
              </span>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {!isFinished && (
                <button
                  type="button"
                  onClick={() => onTogglePriority(order.priority === "URGENT" ? "NORMAL" : "URGENT")}
                  disabled={isUpdatingPriority}
                  className={`min-h-[36px] inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-bold border transition-colors ${
                    order.priority === "URGENT"
                      ? "bg-rose-600 text-white border-rose-600"
                      : "bg-white dark:bg-card text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800 hover:bg-rose-50"
                  }`}
                >
                  <Zap className="h-3 w-3" />
                  {order.priority === "URGENT" ? "Urgent" : "Make Urgent"}
                </button>
              )}

              <button
                type="button"
                onClick={() => onSelectOrder(null)}
                aria-label="Clear selected order"
                title="Close order details (Esc)"
                className="min-h-[36px] inline-flex items-center gap-1 rounded-full border bg-white dark:bg-card px-3 py-1 text-xs font-semibold text-foreground hover:bg-muted"
              >
                <ArrowLeft className="h-3.5 w-3.5 lg:hidden" />
                <span className="lg:hidden">Back</span>
                <X className="h-3.5 w-3.5 hidden lg:inline" />
                <span className="hidden lg:inline">Close</span>
              </button>
            </div>
          </div>

          <div>
            <h2 className="text-2xl font-bold text-foreground truncate">{order.customer.displayName}</h2>
            {order.customer.phone && (
              <div className="text-sm font-semibold text-muted-foreground mt-0.5">{order.customer.phone}</div>
            )}
          </div>

          {/* Call + WhatsApp + Customer Info */}
          <div className="flex flex-wrap items-center gap-2">
            {order.customer.phone && (
              <a
                href={`tel:${order.customer.phone}`}
                className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl bg-[#176B4D] hover:bg-[#12563E] px-3.5 py-2 text-xs font-bold text-white shadow-xs transition-colors"
              >
                <Phone className="h-3.5 w-3.5" />
                Call Customer
              </a>
            )}
            {order.customer.phone && (
              <button
                type="button"
                onClick={onOpenWaComposer}
                className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 px-3.5 py-2 text-xs font-bold text-white shadow-xs transition-colors"
              >
                <MessageSquare className="h-3.5 w-3.5" />
                WhatsApp
              </button>
            )}
            <button
              type="button"
              onClick={onToggleCustomerDetails}
              className={`min-h-[40px] inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors ${
                showCustomerDetails
                  ? "bg-foreground text-background border-foreground"
                  : "bg-white dark:bg-card text-foreground border-border hover:bg-muted"
              }`}
            >
              <User className="h-3.5 w-3.5" />
              Customer Info
              {showCustomerDetails ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
            </button>
          </div>

          {/* Inline WhatsApp Quick Composer */}
          {showWaBox && order.customer.phone && (
            <div className="rounded-xl border bg-card p-3 space-y-2 text-xs">
              <div className="flex flex-wrap gap-1.5">
                {[
                  {
                    label: "Ready for pickup",
                    msg: `Hi ${order.customer.displayName}, your laundry order #${order.orderNumber} is ready!`,
                  },
                  {
                    label: "Clothes picked up",
                    msg: `Hi ${order.customer.displayName}, we received your clothes for order #${order.orderNumber}.`,
                  },
                ].map((tpl) => (
                  <button
                    key={tpl.label}
                    type="button"
                    onClick={() => onWaDraftMsgChange(tpl.msg)}
                    className="rounded-lg border bg-[#EDF8F3] dark:bg-muted px-2.5 py-1.5 font-semibold text-[#176B4D] dark:text-foreground hover:bg-[#D8F0E5]"
                  >
                    {tpl.label}
                  </button>
                ))}
              </div>
              <textarea
                rows={2}
                value={waDraftMsg}
                onChange={(e) => onWaDraftMsgChange(e.target.value)}
                className="w-full rounded-lg border px-2.5 py-1.5 text-xs bg-background"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={onCloseWaBox}
                  className="min-h-[36px] rounded-lg border px-3 py-1.5 font-semibold hover:bg-muted"
                >
                  Close
                </button>
                <button
                  type="button"
                  onClick={onSendWa}
                  disabled={!waDraftMsg.trim() || isSendingWa}
                  className="min-h-[36px] rounded-lg bg-[#176B4D] hover:bg-[#12563E] px-3.5 py-1.5 font-bold text-white disabled:opacity-50"
                >
                  {isSendingWa ? "Sending..." : "Send WhatsApp"}
                </button>
              </div>
            </div>
          )}

          {/* Expandable Customer Info */}
          {showCustomerDetails && (
            <div className="rounded-xl border bg-card p-3.5 space-y-2.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-foreground">Customer Details</span>
                <Link
                  href={`/crm/customer-360?recordType=${
                    order.customer.customerType === "COMPANY" ? "Company" : "Person"
                  }&recordId=${encodeURIComponent(order.customer.customerId)}`}
                  className="inline-flex items-center gap-1 text-[#176B4D] font-bold hover:underline"
                >
                  Full Profile <ExternalLink className="h-3 w-3" />
                </Link>
              </div>
              {(order.pickupAddress || order.returnAddress) && (
                <div className="text-muted-foreground flex items-start gap-1.5">
                  <MapPin className="h-3.5 w-3.5 text-[#176B4D] shrink-0 mt-0.5" />
                  <div>
                    {order.pickupAddress && (
                      <div>
                        Pickup: <span className="text-foreground font-medium">{order.pickupAddress}</span>
                      </div>
                    )}
                    {order.returnAddress && order.returnAddress !== order.pickupAddress && (
                      <div>
                        Delivery: <span className="text-foreground font-medium">{order.returnAddress}</span>
                      </div>
                    )}
                  </div>
                </div>
              )}
              {customerPerson?.emails?.[0]?.email && (
                <div className="text-muted-foreground">
                  Email: <span className="font-medium text-foreground">{customerPerson.emails[0].email}</span>
                </div>
              )}
              {(customerPerson?.addresses?.length ?? 0) > 0 && (
                <div className="space-y-1 pt-1.5 border-t">
                  <div className="font-bold text-muted-foreground">Saved Addresses</div>
                  {customerPerson!.addresses!.map((addr, idx) => {
                    const text = formatCustomerAddress(addr);
                    const hasCoords =
                      typeof addr.location?.latitude === "number" &&
                      typeof addr.location?.longitude === "number";
                    return (
                      <div key={addr._id || idx} className="flex items-start justify-between gap-2">
                        <span className="text-foreground">
                          <strong>{addr.label || "Home"}</strong>
                          {addr.isDefault ? " (Default)" : ""}: {text}
                        </span>
                        {hasCoords && (
                          <a
                            href={buildGoogleMapsUrl(addr.location!.latitude!, addr.location!.longitude!)}
                            target="_blank"
                            rel="noreferrer"
                            className="text-[#176B4D] font-semibold hover:underline shrink-0"
                          >
                            Map
                          </a>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
              {(customerOrders?.length ?? 0) > 1 && (
                <div className="space-y-1.5 pt-1.5 border-t">
                  <div className="font-bold text-muted-foreground">Other Orders from {order.customer.displayName}</div>
                  <div className="flex flex-wrap gap-1.5">
                    {customerOrders!
                      .filter((co) => co._id !== order._id)
                      .slice(0, 4)
                      .map((co) => (
                        <button
                          key={co._id}
                          type="button"
                          onClick={() => onSelectOrder(co._id)}
                          className="rounded-lg border bg-[#F7F8FA] dark:bg-muted hover:bg-muted px-2.5 py-1.5 text-[11px] font-semibold text-foreground"
                        >
                          #{co.orderNumber} · {LIFECYCLE_UI[co.lifecycle]?.label}
                        </button>
                      ))}
                  </div>
                </div>
              )}
              {customerAiCalls.length > 0 && (
                <div className="space-y-1 pt-1.5 border-t">
                  <div className="font-bold text-foreground">Recent Phone Calls</div>
                  {customerAiCalls.slice(0, 2).map((call) => (
                    <div key={call._id} className="rounded-lg bg-[#F7F8FA] dark:bg-muted border p-2 text-[11px]">
                      <div className="font-semibold text-foreground capitalize">
                        {call.direction} · {call.status.replace("_", " ")} · {formatHumanDate(call.startedAt || call.createdAt)}
                      </div>
                      {call.summary && <div className="text-muted-foreground mt-0.5">{call.summary}</div>}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Ready By Banner */}
          <div
            className={`flex items-center gap-2 px-3.5 py-2.5 rounded-xl border text-xs font-bold ${
              isOrderLate
                ? "bg-rose-50 dark:bg-rose-950/40 border-rose-300 dark:border-rose-800 text-rose-800 dark:text-rose-200"
                : isFinished
                  ? "bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200"
                  : "bg-white dark:bg-card border-[#C4E8DA] dark:border-border text-foreground"
            }`}
          >
            <Clock className={`h-4 w-4 shrink-0 ${isOrderLate ? "text-rose-600" : "text-[#176B4D]"}`} />
            <span>
              {isOrderLate ? "Late — Was due: " : "Ready by: "}
              {formatHumanDate(order.promisedReturnAt)}
            </span>
          </div>
        </div>

        <div className="p-5 space-y-5">
          {/* ONE CLEAR PRIMARY NEXT STEP FIRST */}
          <LaundryOrderCheckInCard
            order={order}
            settings={settings}
            canCheckInHere={canCheckInHere}
            highlightCheckIn={highlightCheckIn}
            checkInCardRef={checkInCardRef}
            collectPromise={collectPromise}
            onCollectPromiseChange={onCollectPromiseChange}
            collectGroupInputs={collectGroupInputs}
            setCollectGroupInputs={setCollectGroupInputs}
            isReceiving={isReceiving}
            onReceiveAndPrint={onReceiveAndPrint}
            isCollecting={isCollecting}
            onConfirmCollect={onConfirmCollect}
          />

          {order.lifecycle === "RECEIVED" && (() => {
            const pending = (detail.garments || []).filter((g) => g.processingStatus === "RECEIVED");
            const nextStage = getNextProcessingStartStage(pending);
            const btnLabel =
              nextStage === "DRY_CLEANING"
                ? "Start Dry Cleaning Now"
                : nextStage === "IRONING"
                  ? "Start Ironing Now"
                  : "Start Washing Now";
            return (
              <button
                type="button"
                onClick={onStartWashing}
                disabled={isStartingWashing}
                className="w-full min-h-[46px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#176B4D] hover:bg-[#12563E] py-3 text-sm font-bold text-white shadow-sm disabled:opacity-50"
              >
                <Sparkles className="h-4 w-4" />
                {isStartingWashing ? "Starting..." : btnLabel}
              </button>
            );
          })()}

          {order.lifecycle === "PROCESSING" && (
            <button
              type="button"
              onClick={onPackAndReady}
              disabled={isPackingAndReady}
              className="w-full min-h-[46px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#176B4D] hover:bg-[#12563E] py-3 text-sm font-bold text-white shadow-sm disabled:opacity-50"
            >
              <Package className="h-4 w-4" />
              {isPackingAndReady ? "Saving..." : "Pack & Mark Ready"}
            </button>
          )}

          {(order.lifecycle === "READY" || order.lifecycle === "PARTIALLY_HANDED_OVER") && (
            <div className="rounded-2xl border-2 border-emerald-200 dark:border-emerald-800 bg-[#EDF8F3] dark:bg-emerald-950/25 p-4 space-y-3">
              {order.returnMethod === "HOME_DELIVERY" ? (
                <div className="space-y-2">
                  <div className="text-xs font-bold text-[#176B4D] dark:text-emerald-200">
                    Ready for Home Delivery
                  </div>
                  <Link
                    href="/pickup-delivery"
                    className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#176B4D] hover:bg-[#12563E] py-3 text-sm font-bold text-white"
                  >
                    <Truck className="h-4 w-4" />
                    Assign Delivery Rider <ArrowRight className="h-4 w-4" />
                  </Link>
                </div>
              ) : (
                <div className="space-y-2.5">
                  <div className="text-xs font-bold text-[#176B4D] dark:text-emerald-200">
                    Ready for Customer Collection
                  </div>
                  {(!activeInvoice || activeInvoice.balanceDue > 0) && (
                    <div className="flex flex-wrap gap-1.5">
                      {(
                        [
                          { value: "CASH", label: "Cash", icon: Banknote },
                          { value: "UPI", label: "UPI", icon: Smartphone },
                          { value: "CREDIT_CARD", label: "Card", icon: CreditCard },
                        ] as const
                      ).map((opt) => {
                        const Icon = opt.icon;
                        const active = paymentMethod === opt.value;
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            onClick={() => onPaymentMethodChange(opt.value)}
                            className={`min-h-[38px] inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold ${
                              active
                                ? "bg-[#176B4D] text-white border-[#176B4D]"
                                : "bg-card text-foreground hover:bg-muted"
                            }`}
                          >
                            <Icon className="h-3.5 w-3.5" />
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={onPayAndHandover}
                    disabled={isPayingAndHandover}
                    className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#176B4D] hover:bg-[#12563E] py-3 text-sm font-bold text-white shadow-sm disabled:opacity-50"
                  >
                    <HandHeart className="h-4 w-4" />
                    {isPayingAndHandover
                      ? "Completing..."
                      : activeInvoice && activeInvoice.balanceDue <= 0
                        ? "Hand Over & Complete"
                        : "Collect Bill & Hand Over"}
                  </button>
                </div>
              )}
            </div>
          )}

          {order.lifecycle === "COMPLETED" && (
            <div className="rounded-xl bg-[#EDF8F3] dark:bg-emerald-950/30 border border-[#C4E8DA] dark:border-emerald-800 p-3.5 text-sm text-[#176B4D] dark:text-emerald-200 flex items-center justify-between">
              <span className="inline-flex items-center gap-2 font-bold">
                <CheckCircle2 className="h-4 w-4" />
                Completed &amp; Handed Over
              </span>
              <button
                type="button"
                onClick={() => onOpenBillPrint(order)}
                className="text-xs font-bold underline"
              >
                Print Bill
              </button>
            </div>
          )}

          {order.lifecycle === "CANCELLED" && (
            <div className="rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 p-3 text-sm font-semibold text-rose-800 dark:text-rose-200">
              This order was cancelled.
            </div>
          )}

          {/* 3-Button Secondary Actions Row: Print Tags | Print Bill | Edit Order */}
          <div className="grid grid-cols-3 gap-2.5">
            <button
              type="button"
              disabled={isPrintingTags || order.lifecycle === "CANCELLED"}
              onClick={onQuickPrintTags}
              className="min-h-[54px] flex flex-col items-center justify-center gap-1 rounded-xl border bg-[#F7F8FA] dark:bg-muted/30 hover:bg-muted text-foreground py-2.5 px-2 text-xs font-bold transition-colors disabled:opacity-40"
            >
              {isPrintingTags ? (
                <Loader2 className="h-4 w-4 animate-spin text-[#176B4D]" />
              ) : (
                <Tag className="h-4 w-4 text-[#176B4D]" />
              )}
              <span>Print Tags</span>
            </button>

            <button
              type="button"
              disabled={!canPrintBillAction || isPrintingBill}
              onClick={() => onOpenBillPrint(order)}
              className="min-h-[54px] flex flex-col items-center justify-center gap-1 rounded-xl border bg-[#F7F8FA] dark:bg-muted/30 hover:bg-muted text-foreground py-2.5 px-2 text-xs font-bold transition-colors disabled:opacity-40"
            >
              {isPrintingBill ? (
                <Loader2 className="h-4 w-4 animate-spin text-[#176B4D]" />
              ) : (
                <Printer className="h-4 w-4 text-[#176B4D]" />
              )}
              <span>Print Bill</span>
            </button>

            <button
              type="button"
              disabled={isFinished}
              onClick={onOpenEditModal}
              className="min-h-[54px] flex flex-col items-center justify-center gap-1 rounded-xl border bg-[#F7F8FA] dark:bg-muted/30 hover:bg-muted text-foreground py-2.5 px-2 text-xs font-bold transition-colors disabled:opacity-40"
            >
              <Pencil className="h-4 w-4 text-[#176B4D]" />
              <span>Edit Order</span>
            </button>
          </div>

          {/* 4-Step Visual Progress Bar */}
          {lifecycleMeta.step > 0 && (
            <div className="grid grid-cols-4 gap-2 pt-1">
              {STAGE_STEPS.map((stepLabel, idx) => {
                const stepNum = idx + 1;
                const done = lifecycleMeta.step > stepNum;
                const current = lifecycleMeta.step === stepNum;
                return (
                  <div key={stepLabel} className="flex flex-col items-center gap-1 text-center">
                    <div
                      className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold transition-all ${
                        done || current
                          ? `bg-[#176B4D] text-white ${current ? "ring-4 ring-[#C4E8DA] dark:ring-emerald-900" : ""}`
                          : "bg-muted border text-muted-foreground"
                      }`}
                    >
                      {done ? "✓" : stepNum}
                    </div>
                    <span
                      className={`text-xs ${
                        current
                          ? "font-bold text-[#176B4D] dark:text-emerald-300"
                          : done
                            ? "font-semibold text-foreground"
                            : "text-muted-foreground"
                      }`}
                    >
                      {stepLabel}
                    </span>
                  </div>
                );
              })}
            </div>
          )}

          {/* Clothes & Bill Summary Card */}
          <div className="bg-[#F7F8FA] dark:bg-muted/40 border rounded-2xl p-4 space-y-2.5 text-sm">
            <div className="flex items-center justify-between gap-2">
              <span className="text-muted-foreground">Delivery</span>
              <span className="font-semibold text-foreground">{getOrderFlowLabel(order)}</span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-muted-foreground">Services</span>
              <span className="font-semibold text-foreground text-right">
                {order.serviceGroups.map((g) => getServiceLabel(g.code, settings)).join(", ")}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-muted-foreground">Weight &amp; Clothes</span>
              <span className="font-semibold text-foreground">
                {[detailKg > 0 ? `${detailKg} kg` : null, `${detailClothes} clothes`].filter(Boolean).join(" · ")}
              </span>
            </div>

            {order.notes && (
              <div className="rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 px-3 py-2 text-xs text-amber-900 dark:text-amber-200">
                <strong>Note:</strong> {order.notes}
              </div>
            )}

            {order.serviceGroups.some(
              (g) => g.agreedRatePerUnit != null || g.dcItems?.some((d) => d.agreedRate != null),
            ) && (
              <div className="pt-2 border-t space-y-1 text-xs">
                {order.serviceGroups.map((g) => {
                  if (isItemizedOrderGroup(g)) {
                    return g.dcItems.map((d, di) => (
                      <div key={`${g.groupId}-${di}`} className="flex items-center justify-between gap-2">
                        <span className="text-muted-foreground">
                          {d.label} ({d.pieces} {getDcUnitLabel(d.billingUnit)} × ₹{d.agreedRate ?? "—"})
                        </span>
                        <span className="font-semibold text-foreground">
                          {d.lineTotal != null ? `₹${d.lineTotal}` : "—"}
                        </span>
                      </div>
                    ));
                  }
                  const qty = g.billableQuantity ?? g.receivedQuantity ?? g.collectedQuantity;
                  return (
                    <div key={g.groupId} className="flex items-center justify-between gap-2">
                      <span className="text-muted-foreground">
                        {getServiceLabel(g.code, settings)} ({qty != null ? `${qty} kg × ` : ""}₹
                        {g.agreedRatePerUnit ?? "—"}/kg)
                      </span>
                      <span className="font-semibold text-foreground">
                        {g.lineTotal != null ? `₹${g.lineTotal}` : "—"}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}

            {!billDisplay ? (
              <div className="pt-2.5 border-t flex items-center justify-between gap-2">
                <span className="font-bold text-foreground">Bill Total</span>
                <span className="font-bold text-base text-amber-700 dark:text-amber-300">Not billed yet</span>
              </div>
            ) : (
              <>
                {billDisplay.billTaxAmount > 0 && (
                  <div className="pt-2 border-t flex items-center justify-between gap-2 text-xs">
                    <span className="text-muted-foreground">{billDisplay.billTaxLabel}</span>
                    <span className="font-medium text-foreground">₹{billDisplay.billTaxAmount}</span>
                  </div>
                )}
                <div className="pt-2.5 border-t flex items-center justify-between gap-2">
                  <span className="font-bold text-foreground">
                    {billDisplay.billTaxAmount > 0 ? "Total (incl. tax)" : "Total"}
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-lg text-[#176B4D] dark:text-emerald-300">
                      ₹{billDisplay.billGrandTotal}
                    </span>
                    {billDisplay.isPaid ? (
                      <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[11px] font-bold text-emerald-800">
                        Paid
                      </span>
                    ) : (
                      <span className="rounded-full bg-amber-50 border border-amber-200 px-2 py-0.5 text-[11px] font-bold text-amber-800">
                        Unpaid
                      </span>
                    )}
                  </div>
                </div>
              </>
            )}
          </div>

          {/* Manage Tags Expandable */}
          {detail.garments.length > 0 && (
            <div className="rounded-xl border bg-card p-3.5 space-y-2.5 text-xs">
              <button
                type="button"
                onClick={onToggleManageTags}
                className="w-full flex items-center justify-between gap-2 font-bold text-foreground"
              >
                <span className="inline-flex items-center gap-1.5">
                  <Tag className="h-4 w-4 text-[#176B4D]" />
                  Manage Tags ({activeGarments.length} clothes)
                </span>
                {showManageTags ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
              </button>

              {showManageTags && (
                <div className="space-y-3 pt-2 border-t">
                  {selectedTagIds.length > 0 && (
                    <button
                      type="button"
                      onClick={() => onPrintGarmentTags(selectedTagIds)}
                      className="w-full min-h-[38px] rounded-lg bg-[#176B4D] text-white font-bold py-1.5"
                    >
                      Print Selected ({selectedTagIds.length})
                    </button>
                  )}
                  <div className="grid grid-cols-1 gap-1.5 max-h-52 overflow-y-auto">
                    {detail.garments.map((g) => {
                      const isRetired = g.processingStatus === "RETIRED";
                      const checked = selectedTagIds.includes(g._id);
                      return (
                        <div
                          key={g._id}
                          className={`rounded-lg border bg-[#F7F8FA] dark:bg-muted/20 px-2.5 py-2 flex items-center justify-between ${
                            isRetired ? "opacity-50" : ""
                          }`}
                        >
                          <label className="flex items-center gap-2.5 cursor-pointer py-0.5">
                            {!isRetired && (
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => onToggleTagId(g._id)}
                                className="h-4 w-4"
                              />
                            )}
                            <div>
                              <div className="font-bold text-foreground">
                                {getServiceLabel(g.serviceCode, settings)} #{g.sequenceNumber} of {g.categoryTotal}
                                {isRetired ? " (Removed)" : ""}
                              </div>
                              <div className="text-[11px] text-muted-foreground">
                                Tag {g.garmentNumber}
                                {g.description ? ` · ${g.description}` : ""}
                              </div>
                            </div>
                          </label>
                          {!isRetired && (
                            <button
                              type="button"
                              onClick={() => onPrintGarmentTags([g._id])}
                              className="min-h-[32px] rounded-lg border bg-card px-2.5 py-1 text-[11px] font-semibold hover:bg-muted"
                            >
                              Print 1
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  {!isFinished && (
                    <div className="rounded-xl border bg-[#F7F8FA] dark:bg-muted/20 p-2.5 space-y-2">
                      <div className="font-bold inline-flex items-center gap-1">
                        <SlidersHorizontal className="h-3.5 w-3.5" /> Add or Remove Clothes
                      </div>
                      <div className="grid grid-cols-3 gap-1.5">
                        <select
                          value={adjustGroupId || order.serviceGroups[0]?.groupId || ""}
                          onChange={(e) => onAdjustGroupIdChange(e.target.value)}
                          className="min-h-[36px] rounded-lg border px-2 py-1.5 bg-background"
                        >
                          {order.serviceGroups.map((g) => (
                            <option key={g.groupId} value={g.groupId}>
                              {getServiceLabel(g.code, settings)}
                            </option>
                          ))}
                        </select>
                        <input
                          type="number"
                          min={0}
                          value={appendTagCount}
                          onChange={(e) => onAppendTagCountChange(e.target.value)}
                          placeholder="+ Extra clothes"
                          className="min-h-[36px] rounded-lg border px-2 py-1.5 bg-background"
                        />
                        <input
                          value={adjustReason}
                          onChange={(e) => onAdjustReasonChange(e.target.value)}
                          placeholder="Reason (optional)"
                          className="min-h-[36px] rounded-lg border px-2 py-1.5 bg-background"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={onAdjustTags}
                        disabled={
                          (selectedTagIds.length === 0 && Number(appendTagCount || 0) <= 0) || isAdjustingTags
                        }
                        className="w-full min-h-[36px] rounded-lg bg-[#176B4D] hover:bg-[#12563E] py-1.5 font-bold text-white disabled:opacity-50"
                      >
                        Save Tag Changes ({selectedTagIds.length} remove, +{appendTagCount})
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Collapsible More Options */}
          {!isFinished && (
            <div className="pt-1">
              <button
                type="button"
                onClick={onToggleMoreOptions}
                className="w-full min-h-[40px] px-4 rounded-xl border bg-background hover:bg-muted text-xs font-semibold text-muted-foreground flex items-center justify-center gap-2"
              >
                <span>More options (Add-ons, History, Cancel Order)</span>
                {showMoreOptions ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
              </button>

              {showMoreOptions && (
                <div className="mt-3 space-y-4 pt-3 border-t text-xs">
                  {order.pricingStatus === "PENDING" &&
                    ["COLLECTED", "RECEIVED", "PROCESSING", "READY"].includes(order.lifecycle) && (
                      <div className="space-y-2">
                        <div className="font-bold">Confirm Bill Price &amp; Extras</div>
                        {(settings?.addOnRates?.filter((a) => a.isActive !== false).length || 0) > 0 && (
                          <div className="space-y-1.5">
                            {settings?.addOnRates
                              .filter((a) => a.isActive !== false)
                              .map((a) => {
                                const existing = selectedAddOns.find((x) => x.code === a.code);
                                return (
                                  <div key={a.code} className="flex items-center justify-between gap-2">
                                    <label className="flex items-center gap-1.5 cursor-pointer">
                                      <input
                                        type="checkbox"
                                        checked={Boolean(existing)}
                                        onChange={(e) =>
                                          setSelectedAddOns((prev) =>
                                            e.target.checked
                                              ? [...prev, { code: a.code, quantity: 1 }]
                                              : prev.filter((x) => x.code !== a.code),
                                          )
                                        }
                                      />
                                      <span>
                                        {a.label} (₹{a.rate})
                                      </span>
                                    </label>
                                    {existing && (
                                      <input
                                        type="number"
                                        min={1}
                                        value={existing.quantity}
                                        onChange={(e) =>
                                          setSelectedAddOns((prev) =>
                                            prev.map((x) =>
                                              x.code === a.code
                                                ? { ...x, quantity: Math.max(1, Number(e.target.value || 1)) }
                                                : x,
                                            ),
                                          )
                                        }
                                        className="w-14 rounded border px-2 py-0.5"
                                      />
                                    )}
                                  </div>
                                );
                              })}
                          </div>
                        )}
                        <button
                          type="button"
                          onClick={onConfirmPrice}
                          disabled={isConfirmingPrice}
                          className="w-full min-h-[38px] rounded-xl bg-[#176B4D] py-2 font-bold text-white hover:bg-[#12563E] disabled:opacity-50"
                        >
                          {isConfirmingPrice ? "Confirming..." : "Confirm Price & Create Bill"}
                        </button>
                      </div>
                    )}

                  <div className="space-y-2">
                    <div className="font-bold text-rose-700 dark:text-rose-300">Cancel Order</div>
                    <input
                      value={cancelReason}
                      onChange={(e) => onCancelReasonChange(e.target.value)}
                      placeholder="Why is this order cancelled?"
                      className="w-full min-h-[38px] rounded-lg border px-2.5 py-1.5 bg-background"
                    />
                    {!confirmCancelStep ? (
                      <button
                        type="button"
                        onClick={() => onSetConfirmCancelStep(true)}
                        disabled={!cancelReason.trim()}
                        className="min-h-[38px] inline-flex items-center gap-1.5 rounded-lg border border-rose-300 px-3 py-1.5 font-bold text-rose-700 hover:bg-rose-50 disabled:opacity-40"
                      >
                        <Ban className="h-3.5 w-3.5" /> Cancel Order
                      </button>
                    ) : (
                      <div className="rounded-xl border border-rose-300 bg-rose-50 dark:bg-rose-950/30 p-3 space-y-2">
                        <p className="font-semibold text-rose-900 dark:text-rose-200">
                          Cancel order #{order.orderNumber}? You cannot undo this.
                        </p>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => onSetConfirmCancelStep(false)}
                            className="min-h-[36px] rounded-lg border bg-card px-3 py-1.5 font-semibold text-foreground"
                          >
                            Keep Order
                          </button>
                          <button
                            type="button"
                            onClick={onConfirmCancel}
                            disabled={isCancelling}
                            className="min-h-[36px] rounded-lg bg-rose-600 hover:bg-rose-700 px-3 py-1.5 font-bold text-white disabled:opacity-50"
                          >
                            {isCancelling ? "Cancelling..." : "Yes, Cancel Order"}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="pt-2 border-t">
                    <LaundryWorkTimeline order={order} workspaceId={workspaceId} />
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </aside>
  );
}
