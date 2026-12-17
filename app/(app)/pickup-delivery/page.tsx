"use client";

import { AlertTriangle } from "lucide-react";
import { LaundryStageNav } from "../../../features/laundry/LaundryStageNav";
import { PickupDeliveryHeaderFilters } from "../../../features/pickup-delivery/components/PickupDeliveryHeaderFilters";
import { PickupDeliveryScheduleModal } from "../../../features/pickup-delivery/components/PickupDeliveryScheduleModal";
import { PickupDeliveryVisitList } from "../../../features/pickup-delivery/components/PickupDeliveryVisitList";
import { usePickupDeliveryOrchestration } from "../../../features/pickup-delivery/usePickupDeliveryOrchestration";

export default function PickupDeliveryPage() {
  const pd = usePickupDeliveryOrchestration();

  return (
    <div className="p-6 space-y-6 max-w-7xl mx-auto">
      <LaundryStageNav />

      <PickupDeliveryHeaderFilters
        canBookVisit={pd.canBookVisit}
        onToggleCreate={() => pd.setShowCreate((v) => !v)}
        statusTab={pd.statusTab}
        onStatusTabChange={(tab) => {
          pd.setStatusTab(tab);
          pd.setPage(1);
        }}
        unscheduledTotal={pd.unscheduledTotal}
        typeFilter={pd.typeFilter}
        onTypeFilterChange={(t) => {
          pd.setTypeFilter(t);
          pd.setPage(1);
        }}
        search={pd.search}
        onSearchChange={(val) => {
          pd.setSearch(val);
          pd.setPage(1);
        }}
        showFilters={pd.showFilters}
        onToggleFilters={() => pd.setShowFilters((v) => !v)}
        dayFilter={pd.dayFilter}
        onDayFilterChange={(d) => {
          pd.setDayFilter(d);
          pd.setPage(1);
        }}
        pickedDate={pd.pickedDate}
        onPickedDateChange={pd.setPickedDate}
        riderFilter={pd.riderFilter}
        onRiderFilterChange={(r) => {
          pd.setRiderFilter(r);
          pd.setPage(1);
        }}
        members={pd.membersData}
      />

      {pd.showCreate && (
        <PickupDeliveryScheduleModal
          visitType={pd.visitType}
          onVisitTypeChange={pd.setVisitType}
          requestMode={pd.requestMode}
          onRequestModeChange={pd.setRequestMode}
          customerId={pd.customerId}
          onCustomerIdChange={pd.setCustomerId}
          customerSearch={pd.customerSearch}
          onCustomerSearchChange={pd.setCustomerSearch}
          showCustomerDropdown={pd.showCustomerDropdown}
          onShowCustomerDropdownChange={pd.setShowCustomerDropdown}
          peopleList={pd.peopleList}
          subjectId={pd.subjectId}
          onSubjectIdChange={pd.setSubjectId}
          orders={pd.ordersData?.items || []}
          ordersById={pd.ordersById}
          addressSnapshot={pd.addressSnapshot}
          onAddressSnapshotChange={pd.setAddressSnapshot}
          scheduledStart={pd.scheduledStart}
          onScheduledStartChange={pd.setScheduledStart}
          isSaving={pd.createMutation.isPending}
          onClose={() => pd.setShowCreate(false)}
          onSubmit={() => pd.createMutation.mutate()}
        />
      )}

      {pd.warnings.length > 0 && (
        <div className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900 flex items-start gap-2">
          <AlertTriangle className="h-4 w-4 mt-0.5 shrink-0" />
          <div>{pd.warnings.join(" • ")}</div>
        </div>
      )}

      {pd.errorMsg && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">{pd.errorMsg}</div>
      )}

      <PickupDeliveryVisitList
        statusTab={pd.statusTab}
        canBookVisit={pd.canBookVisit}
        isLoading={pd.isLoading}
        visits={pd.visits}
        unscheduledItems={pd.unscheduledItems}
        unscheduledTotal={pd.unscheduledTotal}
        totalVisits={pd.totalVisits}
        page={pd.page}
        pageSize={pd.pageSize}
        onPageChange={pd.setPage}
        onPageSizeChange={pd.setPageSize}
        ordersById={pd.ordersById}
        members={pd.membersData}
        settings={pd.settings}
        taxRatePercent={pd.taxRatePercent}
        allowUnpaidHandover={pd.allowUnpaidHandover}
        allowDriverDiscount={pd.allowDriverDiscount}
        assigneeByVisit={pd.assigneeByVisit}
        onAssigneeChange={(visitId, memberId) =>
          pd.setAssigneeByVisit((prev) => ({ ...prev, [visitId]: memberId }))
        }
        paymentMethodByVisit={pd.paymentMethodByVisit}
        onPaymentMethodChange={(visitId, method) =>
          pd.setPaymentMethodByVisit((prev) => ({ ...prev, [visitId]: method }))
        }
        billingVisitId={pd.billingVisitId}
        isBillingMutating={
          pd.createAndIssueBillMutation.isPending || pd.collectPaymentMutation.isPending
        }
        discountVisitId={pd.discountVisitId}
        onToggleDiscountVisit={(visitId) => {
          pd.setDiscountVisitId(visitId);
          pd.setVisitDiscount(null);
          pd.setVisitDiscountReason("");
        }}
        visitDiscount={pd.visitDiscount}
        onVisitDiscountChange={pd.setVisitDiscount}
        visitDiscountReason={pd.visitDiscountReason}
        onVisitDiscountReasonChange={pd.setVisitDiscountReason}
        onCreateAndIssueBill={(visitId) => pd.createAndIssueBillMutation.mutate({ visitId })}
        onCollectPayment={(args) => pd.collectPaymentMutation.mutate(args)}
        onOpenVisitBillPdf={pd.openVisitBillPdf}
        onQuickSchedule={(item) => pd.quickScheduleMutation.mutate(item)}
        isQuickScheduling={pd.quickScheduleMutation.isPending}
        onAssignVisit={(visitId, memberId, expectedRevision) =>
          pd.assignMutation.mutate({ visitId, memberId, expectedRevision })
        }
        onDispatchVisit={(visitId, expectedRevision) =>
          pd.dispatchMutation.mutate({ visitId, expectedRevision })
        }
        onCompleteAttempt={(visitId, expectedRevision) =>
          pd.attemptMutation.mutate({ visitId, expectedRevision, outcome: "COMPLETED" })
        }
        isAttemptPending={pd.attemptMutation.isPending}
        onOpenCreateModal={() => pd.setShowCreate(true)}
        onOpenCollectVisit={(visit) => {
          pd.setCollectCommandId(crypto.randomUUID());
          pd.setCollectVisit(visit);
        }}
        collectVisit={pd.collectVisit}
        onCancelCollectVisit={() => {
          pd.setCollectVisit(null);
          pd.setCollectCommandId(null);
        }}
        collectGroups={pd.collectGroups}
        setCollectGroups={pd.setCollectGroups}
        collectReadyBy={pd.collectReadyBy}
        onCollectReadyByChange={pd.setCollectReadyBy}
        collectUrgent={pd.collectUrgent}
        onCollectUrgentChange={pd.setCollectUrgent}
        showCollectDiscount={pd.showCollectDiscount}
        onToggleCollectDiscount={() => pd.setShowCollectDiscount((v) => !v)}
        collectDiscount={pd.collectDiscount}
        onChangeCollectDiscount={pd.setCollectDiscount}
        collectDiscountReason={pd.collectDiscountReason}
        onChangeCollectDiscountReason={pd.setCollectDiscountReason}
        isCreatingOrderAtPickup={pd.collectAndCreateMutation.isPending}
        onCollectAndCreateOrder={() => pd.collectAndCreateMutation.mutate()}
        activeActionVisit={pd.activeActionVisit}
        onSetActiveActionVisit={pd.setActiveActionVisit}
        failReason={pd.failReason}
        onFailReasonChange={pd.setFailReason}
        failCustody={pd.failCustody}
        onFailCustodyChange={pd.setFailCustody}
        rescheduleDate={pd.rescheduleDate}
        onRescheduleDateChange={pd.setRescheduleDate}
        onConfirmFail={(visitId, expectedRevision) =>
          pd.attemptMutation.mutate({ visitId, expectedRevision, outcome: "FAILED" })
        }
        onConfirmReschedule={(visitId, expectedRevision) =>
          pd.rescheduleMutation.mutate({ visitId, expectedRevision })
        }
      />
    </div>
  );
}
