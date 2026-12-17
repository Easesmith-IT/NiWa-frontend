"use client";

import { Plus, ShoppingBag } from "lucide-react";
import { CreateLaundryOrderModal } from "features/laundry/CreateLaundryOrderModal";
import {
  QuickAddCompanyModal,
  QuickAddPersonModal,
} from "features/sales/orders/components/QuickAddCustomerModals";
import { SalesOrderConfirmModal } from "features/sales/orders/components/SalesOrderConfirmModal";
import { SalesOrderCreateModal } from "features/sales/orders/components/SalesOrderCreateModal";
import { SalesOrdersTable } from "features/sales/orders/components/SalesOrdersTable";
import { SalesOrdersToolbar } from "features/sales/orders/components/SalesOrdersToolbar";
import { useSalesOrdersOrchestration } from "features/sales/orders/useSalesOrdersOrchestration";
import { queryKeys } from "lib/api/query-keys";

export default function SalesOrdersPage() {
  const s = useSalesOrdersOrchestration();

  return (
    <div className="space-y-6 pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-slate-200 dark:border-slate-800 pb-5">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white flex items-center gap-2">
            <ShoppingBag className="w-6 h-6 text-primary" />
            {s.verticalConfig.title}
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">{s.verticalConfig.subtitle}</p>
        </div>
        <button
          onClick={() => {
            s.resetCreateForm();
            s.setIsCreateModalOpen(true);
          }}
          className="inline-flex items-center justify-center px-4 py-2 text-sm font-medium rounded-lg shadow-sm text-white bg-primary hover:bg-primary/90 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary transition-colors"
        >
          <Plus className="w-4 h-4 mr-2" />
          {s.verticalConfig.createButtonLabel}
        </button>
      </div>

      <SalesOrdersToolbar
        search={s.search}
        onSearchChange={(val) => {
          s.setSearch(val);
          s.setPage(1);
        }}
        searchPlaceholder={s.verticalConfig.searchPlaceholder}
        showDateRangeFilter={s.verticalConfig.showDateRangeFilter}
        fromDate={s.fromDate}
        onFromDateChange={s.setFromDate}
        toDate={s.toDate}
        onToDateChange={s.setToDate}
        statusFilter={s.statusFilter}
        onStatusFilterChange={(id) => {
          s.setStatusFilter(id);
          s.setPage(1);
        }}
        onResetFilters={() => {
          s.setSearch("");
          s.setFromDate("");
          s.setToDate("");
          s.setStatusFilter("ALL");
          s.setPage(1);
        }}
        filterTabs={s.verticalConfig.filterTabs}
        counts={s.ordersData?.counts as Record<string, number> | undefined}
      />

      <SalesOrdersTable
        orders={s.orders}
        isLoading={s.isLoadingOrders}
        isLaundryVertical={s.isLaundryVertical}
        hasActiveFilter={Boolean(s.search || s.fromDate || s.toDate || s.statusFilter !== "ALL")}
        emptyTitle={s.verticalConfig.emptyTitle}
        emptySubtitle={s.verticalConfig.emptySubtitle}
        isFulfilling={s.fulfillOrderMutation.isPending}
        pagination={s.pagination}
        page={s.page}
        pageSize={s.pageSize}
        onPageChange={s.setPage}
        onPageSizeChange={s.setPageSize}
        onOpenOrder={(orderId) => s.router.push(`/sales/orders/${encodeURIComponent(orderId)}`)}
        onOpenConfirmDialog={s.handleOpenConfirmDialog}
        onFulfillOrder={(orderId) => s.fulfillOrderMutation.mutate(orderId)}
      />

      {s.isCreateModalOpen && s.isLaundryVertical && (
        <CreateLaundryOrderModal
          workspaceId={s.activeWorkspaceId}
          settings={s.laundrySettings}
          onClose={s.handleCloseCreateModal}
          onCreated={() => {
            s.queryClient.invalidateQueries({ queryKey: queryKeys.salesOrders });
            s.queryClient.invalidateQueries({ queryKey: ["laundry"] });
            s.handleCloseCreateModal();
          }}
        />
      )}

      {s.isCreateModalOpen && !s.isLaundryVertical && (
        <SalesOrderCreateModal
          actionError={s.actionError}
          customerType={s.customerType}
          onCustomerTypeChange={s.setCustomerType}
          selectedCustomerId={s.selectedCustomerId}
          onSelectedCustomerIdChange={s.setSelectedCustomerId}
          people={s.people}
          companies={s.companies}
          unlinkedContacts={s.unlinkedContacts}
          onOpenQuickAddPerson={s.openQuickAddPersonModal}
          onOpenQuickAddCompany={s.openQuickAddCompanyModal}
          isInventoryEnabled={s.isInventoryEnabled}
          isProductsEnabled={s.isProductsEnabled}
          locations={s.locations}
          orderLocationId={s.orderLocationId}
          onOrderLocationIdChange={s.setOrderLocationId}
          currenciesData={s.currenciesData}
          orderCurrency={s.orderCurrency}
          onOrderCurrencyChange={s.setOrderCurrency}
          products={s.products}
          orderLines={s.orderLines}
          serviceDesc={s.serviceDesc}
          onServiceDescChange={s.setServiceDesc}
          serviceUnit={s.serviceUnit}
          onServiceUnitChange={s.setServiceUnit}
          serviceQty={s.serviceQty}
          onServiceQtyChange={s.setServiceQty}
          servicePrice={s.servicePrice}
          onServicePriceChange={s.setServicePrice}
          onAddServiceLine={s.handleAddServiceLine}
          onAddCatalogLine={s.handleAddLine}
          onRemoveLine={s.handleRemoveLine}
          onUpdateLineQuantity={s.handleUpdateLineQuantity}
          onUpdateLinePrice={s.handleUpdateLinePrice}
          previewSubtotal={s.previewSubtotal}
          previewGrandTotal={s.previewGrandTotal}
          orderNotes={s.orderNotes}
          onOrderNotesChange={s.setOrderNotes}
          salesOrderFieldDefs={s.salesOrderFieldDefs}
          orderCustomFields={s.orderCustomFields}
          setOrderCustomFields={s.setOrderCustomFields}
          isSubmitting={s.createOrderMutation.isPending}
          onClose={s.handleCloseCreateModal}
          onSubmit={s.handleCreateSubmit}
        />
      )}

      {s.isConfirmModalOpen && s.confirmOrderTarget && (
        <SalesOrderConfirmModal
          order={s.confirmOrderTarget}
          confirmLocationId={s.confirmLocationId}
          onConfirmLocationIdChange={s.setConfirmLocationId}
          locations={s.locations}
          actionError={s.actionError}
          isSubmitting={s.confirmOrderMutation.isPending}
          onClose={() => s.setIsConfirmModalOpen(false)}
          onSubmit={s.handleConfirmSubmit}
        />
      )}

      {s.showQuickAddCompany && (
        <QuickAddCompanyModal
          contactList={s.contactList}
          quickCompanyName={s.quickCompanyName}
          onQuickCompanyNameChange={s.setQuickCompanyName}
          quickCompanyIndustry={s.quickCompanyIndustry}
          onQuickCompanyIndustryChange={s.setQuickCompanyIndustry}
          quickCompanyDomain={s.quickCompanyDomain}
          onQuickCompanyDomainChange={s.setQuickCompanyDomain}
          quickCompanyWebsite={s.quickCompanyWebsite}
          onQuickCompanyWebsiteChange={s.setQuickCompanyWebsite}
          quickCompanyError={s.quickCompanyError}
          isCreatingCompany={s.isCreatingCompany}
          onClose={() => s.setShowQuickAddCompany(false)}
          onSubmit={s.handleCreateQuickCompany}
        />
      )}

      {s.showQuickAddPerson && (
        <QuickAddPersonModal
          contactList={s.contactList}
          quickPersonFirstName={s.quickPersonFirstName}
          onQuickPersonFirstNameChange={s.setQuickPersonFirstName}
          quickPersonLastName={s.quickPersonLastName}
          onQuickPersonLastNameChange={s.setQuickPersonLastName}
          quickPersonEmail={s.quickPersonEmail}
          onQuickPersonEmailChange={s.setQuickPersonEmail}
          quickPersonPhone={s.quickPersonPhone}
          quickPersonCountryCode={s.quickPersonCountryCode}
          quickPersonDialCode={s.quickPersonDialCode}
          onQuickPersonPhoneChange={(next) => {
            s.setQuickPersonPhone(next.phone);
            s.setQuickPersonCountryCode(next.countryCode);
            s.setQuickPersonDialCode(next.dialCode);
          }}
          quickPersonError={s.quickPersonError}
          isCreatingPerson={s.isCreatingPerson}
          onClose={() => s.setShowQuickAddPerson(false)}
          onSubmit={s.handleCreateQuickPerson}
        />
      )}
    </div>
  );
}
