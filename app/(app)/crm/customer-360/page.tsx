"use client";

import { Suspense } from "react";
import { ArrowLeft } from "lucide-react";
import { Button } from "../../../../components/ui/button";
import { Customer360Directory } from "../../../../features/crm/components/Customer360Directory";
import {
  AddCustomerModal,
  EditCompanyModal,
  EditCustomerModal,
} from "../../../../features/crm/components/Customer360Modals";
import { Customer360ProfileView } from "../../../../features/crm/components/Customer360ProfileView";
import { useCustomer360Orchestration } from "../../../../features/crm/useCustomer360Orchestration";
import { DealFormModal } from "../../../../features/deals/components/DealFormModal";
import { LeadFormModal } from "../../../../features/leads/components/LeadFormModal";
import { TaskFormModal } from "../../../../features/tasks/components/TaskFormModal";

function Customer360Content() {
  const c = useCustomer360Orchestration();

  if (!c.recordIdParam) {
    return (
      <>
        <Customer360Directory
          directoryType={c.directoryType}
          onDirectoryTypeChange={c.setDirectoryType}
          peopleTotal={c.peopleTotal}
          companiesTotal={c.companiesTotal}
          availableSources={c.availableSources}
          sourceFilter={c.sourceFilter}
          onSourceFilterChange={c.setSourceFilter}
          activityFilter={c.activityFilter}
          onActivityFilterChange={c.setActivityFilter}
          directorySearch={c.directorySearch}
          onDirectorySearchChange={c.setDirectorySearch}
          onSearchSubmit={c.handleSearchSubmit}
          moreMenuOpen={c.moreMenuOpen}
          onToggleMoreMenu={() => c.setMoreMenuOpen((prev) => !prev)}
          onCloseMoreMenu={() => c.setMoreMenuOpen(false)}
          onNavigate={(path) => c.router.push(path)}
          onOpenAddCustomer={() => c.setAddCustomerOpen(true)}
          isDirectoryLoading={c.isDirectoryLoading}
          items={c.filteredDirectoryItems}
          onOpenProfile={c.handleOpenProfile}
          onEditPerson={c.setEditingPerson}
          onEditCompany={c.setEditingCompany}
          pagination={c.activePagination}
          pageSize={c.pageSize}
          onPageSizeChange={c.setPageSize}
          onPageChange={c.setPage}
        />

        {c.addCustomerOpen && (
          <AddCustomerModal
            onClose={() => c.setAddCustomerOpen(false)}
            onCreateCustomer={c.createCustomerProfile}
            onCreated={(personId) => {
              c.queryClient.invalidateQueries({ queryKey: ["crm-people"] });
              c.queryClient.invalidateQueries({ queryKey: ["contacts"] });
              c.setAddCustomerOpen(false);
              c.handleOpenProfile("Person", personId);
            }}
          />
        )}

        {c.editingPerson && (
          <EditCustomerModal
            person={c.editingPerson}
            onClose={() => c.setEditingPerson(null)}
            onSavePerson={(input) =>
              c.updatePersonProfile(c.editingPerson._id, c.editingPerson.displayName, input)
            }
            onArchivePerson={c.archivePersonProfile}
            onAddAddress={c.addPersonAddress}
            onUpdateAddress={c.updatePersonAddress}
            onSetDefaultAddress={c.setDefaultPersonAddress}
            onDeleteAddress={c.deletePersonAddress}
            onUpdated={() => {
              c.queryClient.invalidateQueries({ queryKey: ["crm-people"] });
              c.queryClient.invalidateQueries({ queryKey: ["customer-360", "Person", c.editingPerson._id] });
            }}
          />
        )}

        {c.editingCompany && (
          <EditCompanyModal
            company={c.editingCompany}
            onClose={() => c.setEditingCompany(null)}
            onSaveCompany={c.updateCompanyProfile}
            onArchiveCompany={c.archiveCompanyProfile}
            onUpdated={() => {
              c.queryClient.invalidateQueries({ queryKey: ["crm-companies"] });
              c.queryClient.invalidateQueries({ queryKey: ["customer-360", "Company", c.editingCompany._id] });
            }}
          />
        )}
      </>
    );
  }

  if (c.isLoading) {
    return (
      <div className="flex h-64 items-center justify-center text-xs text-muted-foreground">
        Loading Customer 360 profile…
      </div>
    );
  }

  if (c.isError || !c.normalizedData || !c.profileSummary) {
    return (
      <div className="p-8 text-center">
        <p className="text-sm font-medium text-destructive">Failed to load customer profile.</p>
        <p className="mt-1 text-xs text-muted-foreground">
          {(c.error as Error)?.message || "Record not found or access denied."}
        </p>
        <Button onClick={() => c.router.push("/crm/customer-360")} variant="outline" size="sm" className="mt-4 text-xs">
          <ArrowLeft className="mr-1.5 h-3.5 w-3.5" /> Back to Customer 360 Directory
        </Button>
      </div>
    );
  }

  return (
    <>
      <Customer360ProfileView
        recordTypeParam={c.recordTypeParam}
        normalizedData={c.normalizedData}
        displayName={c.profileSummary.displayName}
        primaryEmail={c.profileSummary.primaryEmail}
        primaryPhone={c.profileSummary.primaryPhone}
        companyName={c.profileSummary.companyName}
        friendlySource={c.profileSummary.friendlySource}
        visibleActivities={c.visibleActivities}
        receiptCount={c.profileSummary.receiptCount}
        showDeliveryReceipts={c.showDeliveryReceipts}
        onToggleDeliveryReceipts={() => c.setShowDeliveryReceipts((prev) => !prev)}
        activeTab={c.activeTab}
        onTabChange={c.setActiveTab}
        noteText={c.noteText}
        onNoteTextChange={c.setNoteText}
        onAddNote={(e) => {
          e.preventDefault();
          if (!c.noteText.trim()) return;
          c.addNoteMutation.mutate();
        }}
        isAddingNote={c.addNoteMutation.isPending}
        onMarkVisitedToday={() => c.markVisitedTodayMutation.mutate()}
        isMarkingVisited={c.markVisitedTodayMutation.isPending}
        onOpenEdit={() => {
          if (c.recordTypeParam === "Person") c.setEditingPerson(c.normalizedData!.record);
          else c.setEditingCompany(c.normalizedData!.record);
        }}
        onOpenDealModal={() => c.setDealModalOpen(true)}
        onOpenLeadModal={() => c.setLeadModalOpen(true)}
        onOpenTaskModal={() => c.setTaskModalOpen(true)}
        onNavigate={(path) => c.router.push(path)}
      />

      {c.dealModalOpen && (
        <DealFormModal
          isOpen={c.dealModalOpen}
          onClose={() => c.setDealModalOpen(false)}
          defaultPrimaryPersonId={c.normalizedData.recordType === "Person" ? c.recordIdParam : null}
          defaultCompanyId={
            c.normalizedData.recordType === "Company"
              ? c.recordIdParam
              : c.normalizedData.record?.companyId || null
          }
          defaultTitle={`Deal for ${c.profileSummary.displayName}`}
        />
      )}

      {c.leadModalOpen && (
        <LeadFormModal
          isOpen={c.leadModalOpen}
          onClose={() => c.setLeadModalOpen(false)}
          defaultPrimaryPersonId={c.normalizedData.recordType === "Person" ? c.recordIdParam : null}
          defaultCompanyId={
            c.normalizedData.recordType === "Company"
              ? c.recordIdParam
              : c.normalizedData.record?.companyId || null
          }
          defaultTitle={`Lead for ${c.profileSummary.displayName}`}
        />
      )}

      {c.taskModalOpen && (
        <TaskFormModal
          isOpen={c.taskModalOpen}
          onClose={() => c.setTaskModalOpen(false)}
          defaultLinkedRecord={{
            recordId: c.recordIdParam,
            recordType: c.normalizedData.recordType === "Person" ? "Person" : "Company",
          }}
        />
      )}

      {c.editingPerson && (
        <EditCustomerModal
          person={c.editingPerson}
          fallbackLastConnectedAt={c.normalizedData.communication?.lastContactedAt}
          onClose={() => c.setEditingPerson(null)}
          onSavePerson={(input) =>
            c.updatePersonProfile(c.editingPerson._id, c.editingPerson.displayName, input)
          }
          onArchivePerson={c.archivePersonProfile}
          onAddAddress={c.addPersonAddress}
          onUpdateAddress={c.updatePersonAddress}
          onSetDefaultAddress={c.setDefaultPersonAddress}
          onDeleteAddress={c.deletePersonAddress}
          onUpdated={() => {
            c.queryClient.invalidateQueries({ queryKey: ["customer-360", "Person", c.recordIdParam] });
            c.queryClient.invalidateQueries({ queryKey: ["crm-people"] });
          }}
          onArchived={() => {
            c.queryClient.invalidateQueries({ queryKey: ["crm-people"] });
            c.setEditingPerson(null);
            c.router.push("/crm/customer-360");
          }}
        />
      )}

      {c.editingCompany && (
        <EditCompanyModal
          company={c.editingCompany}
          onClose={() => c.setEditingCompany(null)}
          onSaveCompany={c.updateCompanyProfile}
          onArchiveCompany={c.archiveCompanyProfile}
          onUpdated={() => {
            c.queryClient.invalidateQueries({ queryKey: ["customer-360", "Company", c.recordIdParam] });
            c.queryClient.invalidateQueries({ queryKey: ["crm-companies"] });
          }}
          onArchived={() => {
            c.queryClient.invalidateQueries({ queryKey: ["crm-companies"] });
            c.setEditingCompany(null);
            c.router.push("/crm/customer-360");
          }}
        />
      )}
    </>
  );
}

export default function Customer360Page() {
  return (
    <Suspense fallback={<div className="p-8 text-xs text-muted-foreground">Loading Customers…</div>}>
      <Customer360Content />
    </Suspense>
  );
}
