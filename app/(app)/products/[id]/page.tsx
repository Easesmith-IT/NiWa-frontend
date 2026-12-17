"use client";

import { use } from "react";
import { ProductHeaderCard } from "features/products/components/ProductHeaderCard";
import { ProductInventorySidebar } from "features/products/components/ProductInventorySection";
import {
  ProductDetailsSummaryCard,
  ProductEditForm,
} from "features/products/components/ProductOverviewForm";
import { ProductStockModal } from "features/products/components/ProductStockModal";
import { ProductVariantsSection } from "features/products/components/ProductVariantsSection";
import { useProductDetailOrchestration } from "features/products/useProductDetailOrchestration";

export default function ProductDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const resolvedParams = use(params);
  const p = useProductDetailOrchestration(resolvedParams.id);

  if (p.isLoading) {
    return <div className="p-8 text-center text-gray-500">Loading product details...</div>;
  }

  if (p.error || !p.product) {
    return <div className="p-8 text-center text-red-500">Product not found or access denied.</div>;
  }

  return (
    <div className="p-6 max-w-5xl mx-auto space-y-6">
      <ProductHeaderCard
        product={p.product}
        isEditing={p.isEditing}
        errorMsg={p.errorMsg}
        onDismissError={() => p.setErrorMsg("")}
        onStartEdit={p.startEdit}
        onCancelEdit={() => p.setIsEditing(false)}
        onArchive={() => {
          if (confirm("Are you sure you want to archive this product?")) {
            p.deleteMutation.mutate();
          }
        }}
      />

      {p.isEditing ? (
        <ProductEditForm
          product={p.product}
          name={p.name}
          onNameChange={p.setName}
          status={p.status}
          onStatusChange={p.setStatus}
          brandId={p.brandId}
          onBrandIdChange={p.setBrandId}
          categoryId={p.categoryId}
          onCategoryIdChange={p.setCategoryId}
          defaultUnitId={p.defaultUnitId}
          onDefaultUnitIdChange={p.setDefaultUnitId}
          description={p.description}
          onDescriptionChange={p.setDescription}
          customFields={p.customFields}
          setCustomFields={p.setCustomFields}
          brands={p.brands}
          categories={p.categories}
          units={p.units}
          fieldDefinitions={p.fieldDefinitions}
          isSaving={p.updateMutation.isPending}
          onCancel={() => p.setIsEditing(false)}
          onSubmit={p.handleSave}
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-6">
            <ProductDetailsSummaryCard product={p.product} fieldDefinitions={p.fieldDefinitions} />
            <ProductVariantsSection
              product={p.product}
              currency={p.currency}
              symbol={p.symbol}
              units={p.units}
              suppliers={p.suppliers}
              showAddVariant={p.showAddVariant}
              onToggleAddVariant={() => {
                p.setShowAddVariant(!p.showAddVariant);
                p.setEditingVariant(null);
                p.resetVariantForm();
              }}
              editingVariant={p.editingVariant}
              onCancelEditVariant={() => p.setEditingVariant(null)}
              variantName={p.variantName}
              onVariantNameChange={p.setVariantName}
              variantSellingPrice={p.variantSellingPrice}
              onVariantSellingPriceChange={p.setVariantSellingPrice}
              variantSku={p.variantSku}
              onVariantSkuChange={p.setVariantSku}
              variantBarcode={p.variantBarcode}
              onVariantBarcodeChange={p.setVariantBarcode}
              variantCostPrice={p.variantCostPrice}
              onVariantCostPriceChange={p.setVariantCostPrice}
              variantUnitId={p.variantUnitId}
              onVariantUnitIdChange={p.setVariantUnitId}
              isCreatingVariant={p.createVariantMutation.isPending}
              onCreateVariant={p.handleCreateVariant}
              isUpdatingVariant={p.updateVariantMutation.isPending}
              onUpdateVariant={p.handleUpdateVariant}
              onStartEditVariant={p.handleStartEditVariant}
              onSetDefaultVariant={(variantId) =>
                p.updateVariantMutation.mutate({ variantId, payload: { isDefault: true } })
              }
              onArchiveVariant={(variant) => {
                if (confirm(`Archive variant '${variant.name}'?`)) {
                  p.archiveVariantMutation.mutate(variant._id);
                }
              }}
              linkingVariantId={p.linkingVariantId}
              onToggleLinkSupplier={(variantId) => {
                p.setLinkingVariantId(variantId);
                p.resetSupplierLinkForm();
              }}
              supplierId={p.supplierId}
              onSupplierIdChange={p.setSupplierId}
              supplierSku={p.supplierSku}
              onSupplierSkuChange={p.setSupplierSku}
              purchasePrice={p.purchasePrice}
              onPurchasePriceChange={p.setPurchasePrice}
              minimumOrderQuantity={p.minimumOrderQuantity}
              onMinimumOrderQuantityChange={p.setMinimumOrderQuantity}
              preferred={p.preferred}
              onPreferredChange={p.setPreferred}
              isLinkingSupplier={p.linkSupplierMutation.isPending}
              onLinkSupplier={p.handleLinkSupplier}
              editingProductSupplierId={p.editingProductSupplierId}
              onStartEditProductSupplier={p.handleStartEditProductSupplier}
              onCancelEditProductSupplier={() => p.setEditingProductSupplierId(null)}
              editSupplierSku={p.editSupplierSku}
              onEditSupplierSkuChange={p.setEditSupplierSku}
              editPurchasePrice={p.editPurchasePrice}
              onEditPurchasePriceChange={p.setEditPurchasePrice}
              editMinimumOrderQuantity={p.editMinimumOrderQuantity}
              onEditMinimumOrderQuantityChange={p.setEditMinimumOrderQuantity}
              editPreferred={p.editPreferred}
              onEditPreferredChange={p.setEditPreferred}
              isSavingProductSupplier={p.updateProductSupplierMutation.isPending}
              onSaveProductSupplier={p.handleSaveProductSupplier}
              isUnlinkingSupplier={p.unlinkSupplierMutation.isPending}
              onUnlinkSupplier={(ps) => {
                if (
                  confirm(
                    `Remove supplier '${ps.supplierId?.name || "Supplier"}' from this variant?\n\n(The supplier master record will remain intact in the Supplier Directory)`,
                  )
                ) {
                  p.unlinkSupplierMutation.mutate(ps._id);
                }
              }}
            />
          </div>

          <ProductInventorySidebar
            product={p.product}
            currency={p.currency}
            inventoryLevels={p.inventoryLevels}
            isInventoryLoading={p.isInventoryLoading}
            isUpdatingTrackPolicy={p.trackQuantityMutation.isPending}
            onOpenStockModal={p.openStockModal}
            onToggleTrackQuantity={(id, trackQuantity) =>
              p.trackQuantityMutation.mutate({ id, trackQuantity })
            }
          />
        </div>
      )}

      {p.isStockModalOpen && (
        <ProductStockModal
          productName={p.product.name}
          variants={p.product.variants || []}
          locations={p.locations}
          stockDialogRef={p.stockDialogRef}
          mode={p.stockModalMode}
          variantId={p.stockModalVariantId}
          onVariantIdChange={p.setStockModalVariantId}
          locationId={p.stockModalLocationId}
          onLocationIdChange={p.setStockModalLocationId}
          destLocationId={p.stockModalDestLocationId}
          onDestLocationIdChange={p.setStockModalDestLocationId}
          reductionCategory={p.stockModalReductionCategory}
          onReductionCategoryChange={p.setStockModalReductionCategory}
          quantity={p.stockModalQuantity}
          onQuantityChange={p.setStockModalQuantity}
          reason={p.stockModalReason}
          onReasonChange={p.setStockModalReason}
          error={p.stockModalError}
          success={p.stockModalSuccess}
          isSubmitting={p.stockMutation.isPending}
          onClose={() => p.setIsStockModalOpen(false)}
          onSubmit={(e) => {
            e.preventDefault();
            p.stockMutation.mutate();
          }}
        />
      )}
    </div>
  );
}
