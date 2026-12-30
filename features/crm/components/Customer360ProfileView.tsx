"use client";

import { useState, type FormEvent } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { AddPastDueModal, CollectMoneyModal } from "components/sales/PastDueActionsModal";
import {
  ArrowLeft,
  Building2,
  Calendar,
  CheckCircle2,
  ExternalLink,
  Loader2,
  Mail,
  MapPin,
  MessageSquare,
  Pencil,
  Phone,
  Plus,
} from "lucide-react";
import { Button } from "../../../components/ui/button";
import { Input } from "../../../components/ui/input";
import type { Customer360Data } from "../customer-360.utils";
import type { Customer360Tab } from "../useCustomer360Orchestration";

interface Customer360ProfileViewProps {
  recordTypeParam: "Person" | "Company";
  normalizedData: Customer360Data;
  displayName: string;
  primaryEmail?: string;
  primaryPhone?: string;
  companyName?: string;
  friendlySource: string;
  visibleActivities: any[];
  receiptCount: number;
  showDeliveryReceipts: boolean;
  onToggleDeliveryReceipts: () => void;
  activeTab: Customer360Tab;
  onTabChange: (tab: Customer360Tab) => void;
  noteText: string;
  onNoteTextChange: (val: string) => void;
  onAddNote: (e: FormEvent) => void;
  isAddingNote: boolean;
  onMarkVisitedToday: () => void;
  isMarkingVisited: boolean;
  onOpenEdit: () => void;
  onOpenDealModal: () => void;
  onOpenLeadModal: () => void;
  onOpenTaskModal: () => void;
  onNavigate: (path: string) => void;
}

export function Customer360ProfileView({
  recordTypeParam,
  normalizedData,
  displayName,
  primaryEmail,
  primaryPhone,
  companyName,
  friendlySource,
  visibleActivities,
  receiptCount,
  showDeliveryReceipts,
  onToggleDeliveryReceipts,
  activeTab,
  onTabChange,
  noteText,
  onNoteTextChange,
  onAddNote,
  isAddingNote,
  onMarkVisitedToday,
  isMarkingVisited,
  onOpenEdit,
  onOpenDealModal,
  onOpenLeadModal,
  onOpenTaskModal,
  onNavigate,
}: Customer360ProfileViewProps) {
  const { record, deals, leads, tasks, communication, sales } = normalizedData;
  const queryClient = useQueryClient();
  const [showPastDueModal, setShowPastDueModal] = useState(false);
  const [showCollectModal, setShowCollectModal] = useState(false);
  const customerTypeUpper = recordTypeParam === "Company" ? "COMPANY" : "PERSON";
  const refreshCustomerData = () => {
    queryClient.invalidateQueries({ queryKey: ["customer-360"] });
    queryClient.invalidateQueries({ queryKey: ["invoices"] });
    queryClient.invalidateQueries({ queryKey: ["payments"] });
  };

  return (
    <div className="space-y-5">
      {/* Header Profile Bar */}
      <div className="rounded-xl border border-[#E4E4E7] bg-white p-4 sm:p-5 shadow-xs dark:border-[#282B2E] dark:bg-[#17191B]">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3.5">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => onNavigate("/crm/customer-360")}
              className="h-8 w-8 rounded-lg p-0 text-muted-foreground hover:bg-[#F4F4F5] dark:hover:bg-[#202326]"
              aria-label="Back to Customers"
            >
              <ArrowLeft className="h-4 w-4" />
            </Button>
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#EDF8F3] text-lg font-bold text-[#176B4D] dark:bg-[#15271F] dark:text-[#63B592]">
              {displayName.charAt(0).toUpperCase()}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-lg font-bold text-foreground">{displayName}</h1>
                {friendlySource && (
                  <span className="rounded-full bg-[#EDF8F3] px-2.5 py-0.5 text-[11px] font-semibold text-[#176B4D] dark:bg-[#15271F] dark:text-[#63B592]">
                    {friendlySource}
                  </span>
                )}
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                {primaryPhone && (
                  <a href={`tel:${primaryPhone}`} className="inline-flex items-center gap-1 hover:text-foreground">
                    <Phone className="h-3 w-3 text-[#176B4D] dark:text-[#63B592]" /> {primaryPhone}
                  </a>
                )}
                {primaryEmail && (
                  <span className="inline-flex items-center gap-1">
                    <Mail className="h-3 w-3" /> {primaryEmail}
                  </span>
                )}
                {companyName && (
                  <span className="inline-flex items-center gap-1">
                    <Building2 className="h-3 w-3" /> {companyName}
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {communication?.conversations?.[0]?._id && (
              <Button
                onClick={() =>
                  onNavigate(`/inbox?conversationId=${encodeURIComponent(communication.conversations[0]._id)}`)
                }
                size="sm"
                className="bg-[#176B4D] text-xs text-white hover:bg-[#12583F] dark:bg-[#208560] dark:hover:bg-[#176B4D]"
              >
                <MessageSquare className="mr-1.5 h-3.5 w-3.5" /> Open WhatsApp Chat
              </Button>
            )}
            <Button
              onClick={onOpenEdit}
              size="sm"
              variant="outline"
              className="border-[#176B4D]/40 text-xs font-semibold text-[#176B4D] hover:bg-[#EDF8F3] dark:border-[#63B592]/40 dark:text-[#63B592]"
            >
              <Pencil className="mr-1 h-3.5 w-3.5" /> Edit
            </Button>
            <Button onClick={onOpenDealModal} size="sm" variant="outline" className="text-xs">
              <Plus className="mr-1 h-3.5 w-3.5" /> Deal
            </Button>
            <Button onClick={onOpenTaskModal} size="sm" variant="outline" className="text-xs">
              <Plus className="mr-1 h-3.5 w-3.5" /> Task
            </Button>
          </div>
        </div>
      </div>

      {/* 2-Column Customer Workspace */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Left Column: Customer Snapshot */}
        <div className="space-y-4 lg:col-span-4">
          {recordTypeParam === "Person" && (
            <div className="rounded-xl border border-[#E4E4E7] bg-white p-4 space-y-3 dark:border-[#282B2E] dark:bg-[#17191B]">
              <h3 className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Recent Activity
              </h3>
              <div className="divide-y divide-[#F4F4F5] dark:divide-[#25282B]">
                <div className="flex items-center justify-between py-2.5 first:pt-0">
                  <div>
                    <p className="text-xs font-medium text-foreground">Last Visit</p>
                    <p className="text-[11px] text-muted-foreground">
                      {record?.lastVisitAt ? new Date(record.lastVisitAt).toLocaleDateString() : "Not visited yet"}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={isMarkingVisited}
                    onClick={onMarkVisitedToday}
                    className="rounded-md bg-[#EDF8F3] px-2.5 py-1 text-[11px] font-semibold text-[#176B4D] hover:bg-[#D7F0E5] dark:bg-[#15271F] dark:text-[#63B592]"
                  >
                    {isMarkingVisited ? "Saving..." : "Visited Today"}
                  </button>
                </div>
                <div className="flex items-center justify-between py-2.5">
                  <p className="text-xs font-medium text-foreground">Last Message / Call</p>
                  <span className="text-xs font-semibold text-foreground">
                    {record?.lastConnectedAt || communication?.lastContactedAt
                      ? new Date(record?.lastConnectedAt || communication?.lastContactedAt!).toLocaleDateString()
                      : "Not yet"}
                  </span>
                </div>
                <div className="flex items-center justify-between py-2.5 last:pb-0">
                  <p className="text-xs font-medium text-foreground">Last Order</p>
                  <span className="text-xs font-semibold text-foreground">
                    {record?.lastOrderAt || sales?.summary?.lastOrderAt
                      ? new Date(record?.lastOrderAt || sales?.summary?.lastOrderAt!).toLocaleDateString()
                      : "No orders yet"}
                  </span>
                </div>
              </div>
            </div>
          )}

          {recordTypeParam === "Person" && (
            <div className="rounded-xl border border-[#E4E4E7] bg-white p-4 space-y-2.5 dark:border-[#282B2E] dark:bg-[#17191B]">
              <div className="flex items-center justify-between">
                <h3 className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Saved Addresses
                </h3>
                <button
                  type="button"
                  onClick={onOpenEdit}
                  className="text-[11px] font-semibold text-[#176B4D] hover:underline dark:text-[#63B592]"
                >
                  + Add / Edit
                </button>
              </div>
              {Array.isArray(record?.addresses) && record.addresses.length > 0 ? (
                <div className="space-y-2">
                  {record.addresses.map((addr: any, idx: number) => (
                    <div
                      key={addr._id || idx}
                      className="rounded-lg border border-[#E4E4E7] bg-[#FAFAFA] p-2.5 text-xs dark:border-[#282B2E] dark:bg-[#121416]"
                    >
                      <div className="flex items-center gap-1.5 font-semibold text-foreground">
                        <MapPin className="h-3.5 w-3.5 text-[#176B4D] dark:text-[#63B592]" />
                        <span>{addr.label || "Address"}</span>
                        {addr.isDefault && (
                          <span className="rounded bg-[#EDF8F3] px-1.5 py-0.5 text-[10px] text-[#176B4D]">
                            Default
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-[11px] text-muted-foreground">
                        {addr.formattedAddress ||
                          [addr.line1, addr.line2, addr.city, addr.postalCode].filter(Boolean).join(", ")}
                      </p>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-muted-foreground">No address saved yet.</p>
              )}
            </div>
          )}

          <div className="rounded-xl border border-[#E4E4E7] bg-white p-4 space-y-2 dark:border-[#282B2E] dark:bg-[#17191B]">
            <div className="flex items-center justify-between">
              <h3 className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Notes</h3>
              <button
                type="button"
                onClick={onOpenEdit}
                className="text-[11px] font-semibold text-[#176B4D] hover:underline dark:text-[#63B592]"
              >
                Edit
              </button>
            </div>
            <p className="text-xs text-foreground whitespace-pre-wrap">
              {record?.notes?.trim() ? record.notes : <span className="text-muted-foreground">No notes added yet.</span>}
            </p>
          </div>
        </div>

        {/* Right Column: Stats, Quick Note & Clean Timeline */}
        <div className="space-y-4 lg:col-span-8">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-xl border border-[#E4E4E7] bg-white p-3.5 dark:border-[#282B2E] dark:bg-[#17191B]">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                Total Sales
              </span>
              <p className="mt-1 text-lg font-bold text-foreground">
                ₹{(sales?.summary?.totalInvoiced || 0).toLocaleString("en-IN")}
              </p>
              <p className="text-[11px] text-muted-foreground">
                ₹{(sales?.summary?.totalPaid || 0).toLocaleString("en-IN")} paid
              </p>
            </div>
            <div
              className={`rounded-xl border p-3.5 ${
                (sales?.summary?.balanceDue || 0) > 0
                  ? "border-amber-200 bg-amber-50/50 dark:border-amber-900/60 dark:bg-amber-950/20"
                  : "border-[#E4E4E7] bg-white dark:border-[#282B2E] dark:bg-[#17191B]"
              }`}
            >
              <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                Balance Due
              </span>
              <p
                className={`mt-1 text-lg font-bold ${
                  (sales?.summary?.balanceDue || 0) > 0
                    ? "text-amber-700 dark:text-amber-400"
                    : "text-foreground"
                }`}
              >
                ₹{(sales?.summary?.balanceDue || 0).toLocaleString("en-IN")}
              </p>
              <p className="text-[11px] text-muted-foreground">
                {sales?.invoices?.length || 0} {(sales?.invoices?.length || 0) === 1 ? "bill" : "bills"}
              </p>
            </div>
            <div className="rounded-xl border border-[#E4E4E7] bg-white p-3.5 dark:border-[#282B2E] dark:bg-[#17191B]">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                Orders
              </span>
              <p className="mt-1 text-lg font-bold text-foreground">{sales?.summary?.totalOrders || 0}</p>
              <p className="text-[11px] text-muted-foreground">{deals?.openCount || 0} open deals</p>
            </div>
            <div className="rounded-xl border border-[#E4E4E7] bg-white p-3.5 dark:border-[#282B2E] dark:bg-[#17191B]">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Chats</span>
              <p className="mt-1 text-lg font-bold text-foreground">{communication?.conversations?.length || 0}</p>
              <p className="text-[11px] text-muted-foreground truncate">
                {communication?.lastContactedAt
                  ? `Last ${new Date(communication.lastContactedAt).toLocaleDateString()}`
                  : "No chats"}
              </p>
            </div>
          </div>

          {/* Tabs */}
          <div className="border-b border-[#E4E4E7] dark:border-[#282B2E]">
            <nav className="flex flex-wrap gap-x-6 gap-y-1">
              {[
                { id: "overview" as const, label: `Activity (${visibleActivities.length})` },
                {
                  id: "sales" as const,
                  label: `Orders & Bills (${(sales?.orders?.length || 0) + (sales?.invoices?.length || 0)})`,
                },
                { id: "deals" as const, label: `Deals (${deals?.items?.length || 0})` },
                { id: "leads" as const, label: `Leads (${leads?.items?.length || 0})` },
                { id: "tasks" as const, label: `Tasks (${tasks?.items?.length || 0})` },
              ].map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => onTabChange(tab.id)}
                  className={`pb-3 text-xs font-semibold border-b-2 transition-colors ${
                    activeTab === tab.id
                      ? "border-[#176B4D] text-[#176B4D] dark:border-[#63B592] dark:text-[#63B592]"
                      : "border-transparent text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </nav>
          </div>

          {/* Tab Content */}
          <div className="space-y-4">
            {activeTab === "overview" && (
              <div className="rounded-xl border border-[#E4E4E7] bg-white p-4 sm:p-5 dark:border-[#282B2E] dark:bg-[#17191B] space-y-4">
                <form onSubmit={onAddNote} className="flex gap-2">
                  <Input
                    value={noteText}
                    onChange={(e) => onNoteTextChange(e.target.value)}
                    placeholder="Write a quick note about this customer (e.g. Called, asked for pickup tomorrow)..."
                    className="h-9 flex-1 text-xs"
                  />
                  <Button
                    type="submit"
                    size="sm"
                    disabled={!noteText.trim() || isAddingNote}
                    className="bg-[#176B4D] text-xs text-white hover:bg-[#12583F]"
                  >
                    {isAddingNote ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : "Add Note"}
                  </Button>
                </form>

                <div className="flex items-center justify-between pt-1">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Customer History
                  </h3>
                  {receiptCount > 0 && (
                    <button
                      type="button"
                      onClick={onToggleDeliveryReceipts}
                      className="text-[11px] font-medium text-muted-foreground hover:text-foreground"
                    >
                      {showDeliveryReceipts
                        ? `Hide delivery receipts (${receiptCount})`
                        : `Show delivery receipts (${receiptCount})`}
                    </button>
                  )}
                </div>

                <div className="space-y-3">
                  {visibleActivities.length === 0 ? (
                    <p className="py-6 text-center text-xs text-muted-foreground">
                      No customer updates yet. Add a note above or open WhatsApp chat to get started.
                    </p>
                  ) : (
                    visibleActivities.map((act: any) => (
                      <div
                        key={act._id || act.createdAt}
                        className="flex items-start gap-3 border-b border-border/50 pb-3 last:border-0"
                      >
                        <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#EDF8F3] text-[#176B4D] dark:bg-[#15271F] dark:text-[#63B592]">
                          <Calendar className="h-3.5 w-3.5" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-medium text-foreground">
                            {act.description || act.subject || act.type}
                          </p>
                          <span className="text-[10px] text-muted-foreground">
                            {new Date(act.createdAt).toLocaleString()}
                          </span>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}

            {activeTab === "sales" && (
              <div className="space-y-4">
                <div className="rounded-xl border border-[#E4E4E7] bg-white p-5 dark:border-[#282B2E] dark:bg-[#17191B]">
                  <div className="flex items-center justify-between pb-3">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      Orders ({sales?.orders?.length || 0})
                    </h3>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => onNavigate("/sales/orders")}
                      className="h-7 text-xs"
                    >
                      Open Orders <ExternalLink className="ml-1 h-3 w-3" />
                    </Button>
                  </div>
                  <div className="space-y-2">
                    {(sales?.orders || []).length === 0 ? (
                      <p className="py-5 text-center text-xs text-muted-foreground">
                        No orders placed by this customer yet.
                      </p>
                    ) : (
                      sales.orders.map((order) => (
                        <div
                          key={`${order.kind}-${order._id}`}
                          onClick={() =>
                            onNavigate(order.kind === "LAUNDRY" ? "/laundry/orders" : "/sales/orders")
                          }
                          className="cursor-pointer flex items-center justify-between rounded-lg border border-[#E4E4E7] p-3 hover:bg-[#FAFAFA] dark:border-[#282B2E] dark:hover:bg-[#1D2022]"
                        >
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-semibold text-foreground">{order.orderNumber}</span>
                              <span className="rounded bg-[#F4F4F5] px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground dark:bg-[#25282B]">
                                {order.kind === "LAUNDRY" ? "Laundry" : "Sales"}
                              </span>
                              <span className="rounded bg-[#EDF8F3] px-1.5 py-0.5 text-[10px] font-semibold text-[#176B4D] dark:bg-[#15271F] dark:text-[#63B592]">
                                {order.status}
                              </span>
                            </div>
                            <p className="mt-0.5 text-[11px] text-muted-foreground">
                              {new Date(order.createdAt).toLocaleDateString()}
                            </p>
                          </div>
                          <div className="text-right">
                            <p className="text-xs font-bold text-foreground">
                              {order.grandTotal !== null
                                ? `₹${Number(order.grandTotal).toLocaleString("en-IN")}`
                                : "Pending bill"}
                            </p>
                            {order.paymentStatus && (
                              <p className="text-[10px] text-muted-foreground">{order.paymentStatus}</p>
                            )}
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                <div className="rounded-xl border border-[#E4E4E7] bg-white p-5 dark:border-[#282B2E] dark:bg-[#17191B]">
                  <div className="flex items-center justify-between pb-3">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      Bills &amp; Invoices ({sales?.invoices?.length || 0})
                    </h3>
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setShowPastDueModal(true)}
                        className="h-7 text-xs"
                      >
                        + Add Past Due
                      </Button>
                      {(sales?.summary?.balanceDue || 0) > 0 && (
                        <Button
                          size="sm"
                          onClick={() => setShowCollectModal(true)}
                          className="h-7 text-xs bg-emerald-600 hover:bg-emerald-700 text-white"
                        >
                          Collect Money
                        </Button>
                      )}
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => onNavigate("/sales/invoices")}
                        className="h-7 text-xs"
                      >
                        Open Invoices <ExternalLink className="ml-1 h-3 w-3" />
                      </Button>
                    </div>
                  </div>
                  <div className="space-y-2">
                    {(sales?.invoices || []).length === 0 ? (
                      <p className="py-5 text-center text-xs text-muted-foreground">No bills or invoices yet.</p>
                    ) : (
                      sales.invoices.map((inv: any) => {
                        const due = Number(inv.balanceDue) || 0;
                        const isVoided = inv.status === "VOID" || inv.status === "CANCELLED";
                        return (
                          <div
                            key={inv._id}
                            onClick={() => onNavigate(`/sales/invoices?invoiceId=${inv._id}`)}
                            className={`cursor-pointer flex items-center justify-between rounded-lg border border-[#E4E4E7] p-3 hover:bg-[#FAFAFA] dark:border-[#282B2E] dark:hover:bg-[#1D2022] ${
                              isVoided ? "opacity-60" : ""
                            }`}
                          >
                            <div>
                              <div className="flex items-center gap-2">
                                <span className={`text-xs font-semibold text-foreground ${isVoided ? "line-through" : ""}`}>
                                  {inv.invoiceId}
                                </span>
                                {inv.invoiceKind === "OPENING_BALANCE" && (
                                  <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                                    Old Due
                                  </span>
                                )}
                                <span
                                  className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                                    isVoided
                                      ? "bg-neutral-100 text-neutral-600 dark:bg-neutral-800 dark:text-neutral-400"
                                      : due > 0
                                        ? "bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300"
                                        : "bg-[#EDF8F3] text-[#176B4D] dark:bg-[#15271F] dark:text-[#63B592]"
                                  }`}
                                >
                                  {isVoided
                                    ? inv.invoiceKind === "OPENING_BALANCE"
                                      ? "Removed"
                                      : "Void"
                                    : due > 0
                                      ? `₹${due.toLocaleString("en-IN")} Due`
                                      : "Paid"}
                                </span>
                              </div>
                              <p className="mt-0.5 text-[11px] text-muted-foreground">
                                {new Date(inv.createdAt).toLocaleDateString()}
                                {inv.dueDate ? ` • Due ${new Date(inv.dueDate).toLocaleDateString()}` : ""}
                              </p>
                            </div>
                            <p className="text-xs font-bold text-foreground">
                              ₹{(Number(inv.grandTotal) || 0).toLocaleString("en-IN")}
                            </p>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>

                {((sales?.quotes?.length || 0) > 0 || (sales?.payments?.length || 0) > 0) && (
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    {(sales?.quotes?.length || 0) > 0 && (
                      <div className="rounded-xl border border-[#E4E4E7] bg-white p-4 dark:border-[#282B2E] dark:bg-[#17191B]">
                        <h4 className="pb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                          Quotes ({sales.quotes.length})
                        </h4>
                        <div className="space-y-2">
                          {sales.quotes.map((q: any) => (
                            <div
                              key={q._id}
                              className="flex items-center justify-between text-xs border-b border-border/40 pb-1.5 last:border-0"
                            >
                              <div>
                                <span className="font-semibold text-foreground">{q.quoteId}</span>
                                <span className="ml-2 text-[10px] text-muted-foreground">{q.status}</span>
                              </div>
                              <span className="font-semibold">
                                ₹{(Number(q.grandTotal) || 0).toLocaleString("en-IN")}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                    {(sales?.payments?.length || 0) > 0 && (
                      <div className="rounded-xl border border-[#E4E4E7] bg-white p-4 dark:border-[#282B2E] dark:bg-[#17191B]">
                        <h4 className="pb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                          Payments ({sales.payments.length})
                        </h4>
                        <div className="space-y-2">
                          {sales.payments.map((p: any) => (
                            <div
                              key={p._id}
                              className="flex items-center justify-between text-xs border-b border-border/40 pb-1.5 last:border-0"
                            >
                              <div>
                                <span className="font-semibold text-foreground">{p.method || "Payment"}</span>
                                <span className="ml-2 text-[10px] text-muted-foreground">
                                  {new Date(p.createdAt).toLocaleDateString()}
                                </span>
                              </div>
                              <span className="font-semibold text-[#176B4D] dark:text-[#63B592]">
                                +₹{(Number(p.amount) || 0).toLocaleString("en-IN")}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {activeTab === "deals" && (
              <div className="rounded-xl border border-[#E4E4E7] bg-white p-5 dark:border-[#282B2E] dark:bg-[#17191B]">
                <div className="flex items-center justify-between pb-3">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Associated Deals
                  </h3>
                  <Button size="sm" onClick={onOpenDealModal} className="h-7 text-xs">
                    <Plus className="mr-1 h-3 w-3" /> Add Deal
                  </Button>
                </div>
                <div className="space-y-2">
                  {(deals?.items || []).length === 0 ? (
                    <p className="py-6 text-center text-xs text-muted-foreground">
                      No deals linked to this customer yet.
                    </p>
                  ) : (
                    (deals?.items || []).map((deal: any) => (
                      <div
                        key={deal._id}
                        className="flex items-center justify-between rounded-lg border border-[#E4E4E7] p-3 hover:bg-[#FAFAFA] dark:border-[#282B2E] dark:hover:bg-[#1D2022]"
                      >
                        <div>
                          <p className="text-xs font-semibold text-foreground">{deal.title}</p>
                          <p className="text-[11px] text-muted-foreground">Status: {deal.status}</p>
                        </div>
                        <div className="text-right">
                          <p className="text-xs font-bold text-foreground">${(deal.value || 0).toLocaleString()}</p>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => onNavigate(`/deals?dealId=${deal._id}`)}
                            className="h-6 px-1.5 text-[11px] text-primary"
                          >
                            View <ExternalLink className="ml-1 h-2.5 w-2.5" />
                          </Button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}

            {activeTab === "leads" && (
              <div className="rounded-xl border border-[#E4E4E7] bg-white p-5 dark:border-[#282B2E] dark:bg-[#17191B]">
                <div className="flex items-center justify-between pb-3">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Active Leads
                  </h3>
                  <Button size="sm" onClick={onOpenLeadModal} className="h-7 text-xs">
                    <Plus className="mr-1 h-3 w-3" /> Add Lead
                  </Button>
                </div>
                <div className="space-y-2">
                  {(leads?.items || []).length === 0 ? (
                    <p className="py-6 text-center text-xs text-muted-foreground">
                      No leads recorded for this customer.
                    </p>
                  ) : (
                    (leads?.items || []).map((lead: any) => (
                      <div
                        key={lead._id}
                        className="flex items-center justify-between rounded-lg border border-[#E4E4E7] p-3 hover:bg-[#FAFAFA] dark:border-[#282B2E] dark:hover:bg-[#1D2022]"
                      >
                        <div>
                          <p className="text-xs font-semibold text-foreground">{lead.title}</p>
                          <span className="text-[11px] text-muted-foreground">
                            Source: {lead.leadSource || "Direct"} • Status: {lead.status}
                          </span>
                        </div>
                        {lead.value ? (
                          <span className="text-xs font-bold text-foreground">${lead.value.toLocaleString()}</span>
                        ) : null}
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}

            {activeTab === "tasks" && (
              <div className="rounded-xl border border-[#E4E4E7] bg-white p-5 dark:border-[#282B2E] dark:bg-[#17191B]">
                <div className="flex items-center justify-between pb-3">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Customer Tasks
                  </h3>
                  <Button size="sm" onClick={onOpenTaskModal} className="h-7 text-xs">
                    <Plus className="mr-1 h-3 w-3" /> Add Task
                  </Button>
                </div>
                <div className="space-y-2">
                  {(tasks?.items || []).length === 0 ? (
                    <p className="py-6 text-center text-xs text-muted-foreground">
                      No tasks scheduled for this customer.
                    </p>
                  ) : (
                    (tasks?.items || []).map((t: any) => (
                      <div
                        key={t._id}
                        className="flex items-center justify-between rounded-lg border border-[#E4E4E7] p-3 hover:bg-[#FAFAFA] dark:border-[#282B2E] dark:hover:bg-[#1D2022]"
                      >
                        <div className="flex items-center gap-2.5">
                          <CheckCircle2 className="h-4 w-4 text-muted-foreground" />
                          <div>
                            <p className="text-xs font-semibold text-foreground">{t.title}</p>
                            <p className="text-[11px] text-muted-foreground">
                              Priority: {t.priority} {t.dueAt ? `• Due: ${new Date(t.dueAt).toLocaleDateString()}` : ""}
                            </p>
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {showPastDueModal && record?._id && (
        <AddPastDueModal
          open={showPastDueModal}
          onClose={() => setShowPastDueModal(false)}
          onSuccess={refreshCustomerData}
          customerType={customerTypeUpper}
          customerId={String(record._id)}
          customerName={displayName}
          currency={(sales?.summary as any)?.currency || "INR"}
        />
      )}

      {showCollectModal && record?._id && (
        <CollectMoneyModal
          open={showCollectModal}
          onClose={() => setShowCollectModal(false)}
          onSuccess={refreshCustomerData}
          customerType={customerTypeUpper}
          customerId={String(record._id)}
          customerName={displayName}
          totalPending={Number(sales?.summary?.balanceDue || 0)}
          currency={(sales?.summary as any)?.currency || "INR"}
        />
      )}
    </div>
  );
}
