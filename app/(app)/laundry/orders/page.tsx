"use client";

import Link from "next/link";
import { PhoneCall, Plus, ShoppingBag, X } from "lucide-react";
import { InvoicePrintPreviewModal } from "../../../../components/sales/InvoicePrintPreviewModal";
import { CreateLaundryOrderModal } from "../../../../features/laundry/CreateLaundryOrderModal";
import { EditLaundryOrderModal } from "../../../../features/laundry/EditLaundryOrderModal";
import { LaundryStageNav } from "../../../../features/laundry/LaundryStageNav";
import { LaundryTagPrintModal } from "../../../../features/laundry/LaundryTagPrinter";
import { LaundryOrderDetailPane } from "../../../../features/laundry/components/LaundryOrderDetailPane";
import { LaundryOrdersFilterBar } from "../../../../features/laundry/components/LaundryOrdersFilterBar";
import { LaundryOrdersList } from "../../../../features/laundry/components/LaundryOrdersList";
import { LaundryRecentCallsDrawer } from "../../../../features/laundry/components/LaundryRecentCallsDrawer";
import { useLaundryOrdersOrchestration } from "../../../../features/laundry/useLaundryOrdersOrchestration";

export default function LaundryOrdersPage() {
  const o = useLaundryOrdersOrchestration();

  return (
    <div className="p-4 sm:p-6 space-y-5 max-w-7xl mx-auto">
      <LaundryStageNav />

      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
            All Orders
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            Print tags, print bills, edit orders, and call customers from one place.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          {o.canReadSalesOrders && (
            <Link
              href="/sales/orders"
              className="min-h-[42px] inline-flex items-center gap-2 rounded-xl border bg-card px-4 py-2 text-sm font-semibold text-foreground hover:bg-muted transition-colors"
            >
              <ShoppingBag className="h-4 w-4" />
              View All Orders
            </Link>
          )}
          {o.hasAiCalling && (
            <button
              type="button"
              onClick={() => o.setShowRecentCallsDrawer((v) => !v)}
              className={`min-h-[42px] inline-flex items-center gap-2 rounded-xl border px-4 py-2 text-sm font-semibold transition-colors ${
                o.showRecentCallsDrawer
                  ? "bg-[#176B4D] text-white border-[#176B4D] shadow-sm"
                  : "bg-card text-foreground hover:bg-muted"
              }`}
            >
              <PhoneCall className="h-4 w-4" />
              Recent Calls ({o.aiCalls.length})
            </button>
          )}
          <button
            onClick={() => o.setShowCreate(true)}
            className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-[#176B4D] hover:bg-[#12563E] px-5 py-2.5 text-sm font-bold text-white shadow-sm transition-colors"
          >
            <Plus className="h-4 w-4" />
            New Order
          </button>
        </div>
      </div>

      {o.hasAiCalling && o.showRecentCallsDrawer && (
        <LaundryRecentCallsDrawer
          calls={o.aiCalls}
          onClose={() => o.setShowRecentCallsDrawer(false)}
          onFindOrders={(phoneSuffix) => {
            o.setSearch(phoneSuffix);
            o.setShowRecentCallsDrawer(false);
          }}
        />
      )}

      {/* Two-Pane Split */}
      <div className="flex flex-col lg:flex-row gap-6 items-start min-w-0">
        <section
          className={`w-full min-w-0 flex flex-col gap-4 transition-all ${
            o.showDetailPane ? "lg:w-[58%]" : "lg:w-full"
          }`}
        >
          <LaundryOrdersFilterBar
            search={o.search}
            onSearchChange={o.setSearch}
            searchInputRef={o.searchInputRef}
            urgentOnly={o.urgentOnly}
            onToggleUrgent={() => o.setUrgentOnly((v) => !v)}
            stageTab={o.stageTab}
            onTabChange={o.handleTabChange}
            dayFilter={o.dayFilter}
            onDayFilterChange={o.setDayFilter}
            pickedDate={o.pickedDate}
            onPickedDateChange={o.setPickedDate}
            isSearching={o.isSearching}
            isCreatedDayTab={o.isCreatedDayTab}
            totalOrders={o.totalOrders}
            counts={o.counts}
            phoneOrdersTotal={o.phoneOrdersTotal}
          />

          <LaundryOrdersList
            orders={o.filteredOrders}
            settings={o.settings}
            selectedOrderId={o.selectedOrderId}
            showDetailPane={o.showDetailPane}
            isLoading={o.isLoading}
            isPlaceholderData={o.isPlaceholderData}
            isSearching={o.isSearching}
            isCreatedDayTab={o.isCreatedDayTab}
            showDayGroups={o.showDayGroups}
            dayFilter={o.dayFilter}
            stageTab={o.stageTab}
            page={o.page}
            pageSize={o.pageSize}
            totalOrders={o.totalOrders}
            totalPages={o.totalPages}
            onSelectOrder={o.handleSelectOrder}
            onClearDayFilter={() => o.setDayFilter("ALL")}
            onOpenCreate={() => o.setShowCreate(true)}
            onPageChange={o.setPage}
            onPageSizeChange={o.setPageSize}
          />
        </section>

        {o.showDetailPane && o.detail && o.order && (
          <LaundryOrderDetailPane
            workspaceId={o.workspaceId}
            detailPanelRef={o.detailPanelRef}
            checkInCardRef={o.checkInCardRef}
            detail={o.detail}
            settings={o.settings}
            activeGarments={o.activeGarments}
            isFinished={o.isFinished}
            isOrderLate={o.isOrderLate}
            canPrintBillAction={o.canPrintBillAction}
            canCheckInHere={o.canCheckInHere}
            highlightCheckIn={o.highlightCheckIn}
            activeInvoice={o.activeInvoice}
            invoiceSettings={o.invoiceSettings}
            customerPerson={o.customerPerson}
            customerOrders={o.customerOrders}
            customerAiCalls={o.customerAiCalls}
            showCustomerDetails={o.showCustomerDetails}
            onToggleCustomerDetails={() => o.setShowCustomerDetails((v) => !v)}
            showWaBox={o.showWaBox}
            waDraftMsg={o.waDraftMsg}
            onWaDraftMsgChange={o.setWaDraftMsg}
            onOpenWaComposer={o.openWaComposer}
            onCloseWaBox={() => o.setShowWaBox(false)}
            onSendWa={() => o.waMutation.mutate()}
            isSendingWa={o.waMutation.isPending}
            onTogglePriority={(next) => o.priorityMutation.mutate(next)}
            isUpdatingPriority={o.priorityMutation.isPending}
            onSelectOrder={o.handleSelectOrder}
            collectPromise={o.collectPromise}
            onCollectPromiseChange={o.setCollectPromise}
            collectGroupInputs={o.collectGroupInputs}
            setCollectGroupInputs={o.setCollectGroupInputs}
            isReceiving={o.receiveAndMaybePrintMutation.isPending}
            onReceiveAndPrint={() => o.receiveAndMaybePrintMutation.mutate(true)}
            isCollecting={o.collectMutation.isPending}
            onConfirmCollect={() => o.collectMutation.mutate()}
            isStartingWashing={o.startWashingMutation.isPending}
            onStartWashing={() => o.startWashingMutation.mutate()}
            isPackingAndReady={o.packAndReadyMutation.isPending}
            onPackAndReady={() => o.packAndReadyMutation.mutate()}
            paymentMethod={o.paymentMethod}
            onPaymentMethodChange={o.setPaymentMethod}
            isPayingAndHandover={o.payAndHandoverMutation.isPending}
            onPayAndHandover={() => o.payAndHandoverMutation.mutate(true)}
            isPrintingTags={o.printTagsMutation.isPending}
            onQuickPrintTags={o.handleQuickPrintTags}
            onPrintGarmentTags={(ids) => o.printTagsMutation.mutate(ids)}
            isPrintingBill={o.printBillMutation.isPending}
            onOpenBillPrint={o.handleOpenBillPrint}
            onOpenEditModal={() => o.setShowEditModal(true)}
            showManageTags={o.showManageTags}
            onToggleManageTags={() => o.setShowManageTags((v) => !v)}
            selectedTagIds={o.selectedTagIds}
            onToggleTagId={(id) =>
              o.setSelectedTagIds((prev) =>
                prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
              )
            }
            adjustGroupId={o.adjustGroupId}
            onAdjustGroupIdChange={o.setAdjustGroupId}
            appendTagCount={o.appendTagCount}
            onAppendTagCountChange={o.setAppendTagCount}
            adjustReason={o.adjustReason}
            onAdjustReasonChange={o.setAdjustReason}
            isAdjustingTags={o.adjustTagsMutation.isPending}
            onAdjustTags={() => o.adjustTagsMutation.mutate()}
            showMoreOptions={o.showMoreOptions}
            onToggleMoreOptions={() => o.setShowMoreOptions((v) => !v)}
            selectedAddOns={o.selectedAddOns}
            setSelectedAddOns={o.setSelectedAddOns}
            isConfirmingPrice={o.confirmPriceMutation.isPending}
            onConfirmPrice={() => o.confirmPriceMutation.mutate()}
            cancelReason={o.cancelReason}
            onCancelReasonChange={(val) => {
              o.setCancelReason(val);
              if (o.confirmCancelStep) o.setConfirmCancelStep(false);
            }}
            confirmCancelStep={o.confirmCancelStep}
            onSetConfirmCancelStep={o.setConfirmCancelStep}
            isCancelling={o.cancelMutation.isPending}
            onConfirmCancel={() => o.cancelMutation.mutate()}
          />
        )}
      </div>

      {/* Floating Feedback Toast */}
      {o.feedback && (
        <div
          role="status"
          className={`fixed bottom-5 right-5 z-40 max-w-md rounded-2xl border px-4 py-3 text-sm font-semibold flex items-center justify-between gap-4 shadow-lg ${
            o.feedback.isError
              ? "bg-rose-50 dark:bg-rose-950 border-rose-300 text-rose-900 dark:text-rose-100"
              : "bg-[#176B4D] border-[#12563E] text-white"
          }`}
        >
          <span>{o.feedback.text}</span>
          <button
            type="button"
            onClick={() => o.setFeedback(null)}
            aria-label="Dismiss message"
            className="rounded-lg p-1 hover:bg-black/10 shrink-0"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {o.showCreate && (
        <CreateLaundryOrderModal
          workspaceId={o.workspaceId}
          settings={o.settings}
          onClose={() => o.setShowCreate(false)}
          onCreated={(created) => {
            o.setShowCreate(false);
            o.setSelectedOrderId(created._id);
            o.setFeedback({ text: `Order #${created.orderNumber} created!` });
            o.invalidate();
          }}
          onPrintInvoice={
            o.canWriteInvoices && o.canConfirmLaundryOrder
              ? (created) => {
                  o.setShowCreate(false);
                  o.setSelectedOrderId(created._id);
                  o.setFeedback({ text: `Order #${created.orderNumber} created!` });
                  o.invalidate();
                  o.printBillMutation.mutate(created);
                }
              : undefined
          }
        />
      )}

      {o.showEditModal && o.order && (
        <EditLaundryOrderModal
          order={o.order}
          settings={o.settings}
          onClose={() => o.setShowEditModal(false)}
          onSaved={(updated) => {
            o.setShowEditModal(false);
            o.setFeedback({ text: `Order #${updated.orderNumber} updated!` });
            o.invalidate();
          }}
        />
      )}

      <LaundryTagPrintModal job={o.tagPrintJob} onClose={() => o.setTagPrintJob(null)} />

      <InvoicePrintPreviewModal
        isOpen={Boolean(o.previewInvoice)}
        invoice={o.previewInvoice}
        onClose={() => o.setPreviewInvoice(null)}
        onInvoiceUpdated={(updated) => {
          o.setPreviewInvoice(updated);
          o.invalidate();
        }}
        businessInfo={o.docProps.businessInfo}
        paymentInstructions={o.docProps.paymentInstructions}
        design={o.docProps.design}
      />
    </div>
  );
}
