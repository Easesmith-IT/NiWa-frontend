"use client";

import type { FormEvent } from "react";
import { CheckCircle, Edit3, Plus, Star, Trash2, Truck, X } from "lucide-react";
import type { SupplierItem, UnitItem } from "lib/api/products-api";
import { formatCurrency } from "lib/utils/format-currency";

interface ProductVariantsSectionProps {
  product: any;
  currency: string;
  symbol: string;
  units: UnitItem[];
  suppliers: SupplierItem[];
  showAddVariant: boolean;
  onToggleAddVariant: () => void;
  editingVariant: any | null;
  onCancelEditVariant: () => void;
  variantName: string;
  onVariantNameChange: (val: string) => void;
  variantSellingPrice: number | "";
  onVariantSellingPriceChange: (val: number | "") => void;
  variantSku: string;
  onVariantSkuChange: (val: string) => void;
  variantBarcode: string;
  onVariantBarcodeChange: (val: string) => void;
  variantCostPrice: number | "";
  onVariantCostPriceChange: (val: number | "") => void;
  variantUnitId: string;
  onVariantUnitIdChange: (val: string) => void;
  isCreatingVariant: boolean;
  onCreateVariant: (e: FormEvent) => void;
  isUpdatingVariant: boolean;
  onUpdateVariant: (e: FormEvent) => void;
  onStartEditVariant: (variant: any) => void;
  onSetDefaultVariant: (variantId: string) => void;
  onArchiveVariant: (variant: any) => void;
  linkingVariantId: string | null;
  onToggleLinkSupplier: (variantId: string | null) => void;
  supplierId: string;
  onSupplierIdChange: (val: string) => void;
  supplierSku: string;
  onSupplierSkuChange: (val: string) => void;
  purchasePrice: number | "";
  onPurchasePriceChange: (val: number | "") => void;
  minimumOrderQuantity: number;
  onMinimumOrderQuantityChange: (val: number) => void;
  preferred: boolean;
  onPreferredChange: (val: boolean) => void;
  isLinkingSupplier: boolean;
  onLinkSupplier: (e: FormEvent) => void;
  editingProductSupplierId: string | null;
  onStartEditProductSupplier: (ps: any) => void;
  onCancelEditProductSupplier: () => void;
  editSupplierSku: string;
  onEditSupplierSkuChange: (val: string) => void;
  editPurchasePrice: number | "";
  onEditPurchasePriceChange: (val: number | "") => void;
  editMinimumOrderQuantity: number;
  onEditMinimumOrderQuantityChange: (val: number) => void;
  editPreferred: boolean;
  onEditPreferredChange: (val: boolean) => void;
  isSavingProductSupplier: boolean;
  onSaveProductSupplier: (e: FormEvent, psId: string) => void;
  isUnlinkingSupplier: boolean;
  onUnlinkSupplier: (ps: any) => void;
}

export function ProductVariantsSection({
  product,
  currency,
  symbol,
  units,
  suppliers,
  showAddVariant,
  onToggleAddVariant,
  editingVariant,
  onCancelEditVariant,
  variantName,
  onVariantNameChange,
  variantSellingPrice,
  onVariantSellingPriceChange,
  variantSku,
  onVariantSkuChange,
  variantBarcode,
  onVariantBarcodeChange,
  variantCostPrice,
  onVariantCostPriceChange,
  variantUnitId,
  onVariantUnitIdChange,
  isCreatingVariant,
  onCreateVariant,
  isUpdatingVariant,
  onUpdateVariant,
  onStartEditVariant,
  onSetDefaultVariant,
  onArchiveVariant,
  linkingVariantId,
  onToggleLinkSupplier,
  supplierId,
  onSupplierIdChange,
  supplierSku,
  onSupplierSkuChange,
  purchasePrice,
  onPurchasePriceChange,
  minimumOrderQuantity,
  onMinimumOrderQuantityChange,
  preferred,
  onPreferredChange,
  isLinkingSupplier,
  onLinkSupplier,
  editingProductSupplierId,
  onStartEditProductSupplier,
  onCancelEditProductSupplier,
  editSupplierSku,
  onEditSupplierSkuChange,
  editPurchasePrice,
  onEditPurchasePriceChange,
  editMinimumOrderQuantity,
  onEditMinimumOrderQuantityChange,
  editPreferred,
  onEditPreferredChange,
  isSavingProductSupplier,
  onSaveProductSupplier,
  isUnlinkingSupplier,
  onUnlinkSupplier,
}: ProductVariantsSectionProps) {
  return (
    <div className="bg-white border border-gray-200 rounded-xl p-6 shadow-sm space-y-4">
      <div className="flex items-center justify-between pb-2 border-b border-gray-100">
        <h2 className="text-base font-semibold text-gray-900">
          Product Variants ({product.variants?.length || 0})
        </h2>
        <button
          onClick={onToggleAddVariant}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-indigo-50 text-indigo-700 font-semibold text-xs rounded-lg hover:bg-indigo-100 transition"
        >
          <Plus className="w-3.5 h-3.5" />
          {showAddVariant ? "Cancel" : "Add Variant"}
        </button>
      </div>

      {/* Add Variant Form */}
      {showAddVariant && (
        <form onSubmit={onCreateVariant} className="p-4 bg-indigo-50/50 border border-indigo-100 rounded-lg space-y-3">
          <h3 className="text-xs font-bold text-indigo-900 uppercase">Create New Variant</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-gray-700 mb-0.5">Variant Name *</label>
              <input
                type="text"
                required
                placeholder="e.g. Red / Large"
                value={variantName}
                onChange={(e) => onVariantNameChange(e.target.value)}
                className="w-full px-2.5 py-1.5 border border-gray-300 rounded text-xs bg-white"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-gray-700 mb-0.5">
                Selling Price ({symbol}) *
              </label>
              <input
                type="number"
                min="0"
                step="any"
                required
                placeholder="350"
                value={variantSellingPrice}
                onChange={(e) =>
                  onVariantSellingPriceChange(e.target.value === "" ? "" : Number(e.target.value))
                }
                className="w-full px-2.5 py-1.5 border border-gray-300 rounded text-xs bg-white"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-gray-700 mb-0.5">SKU</label>
              <input
                type="text"
                placeholder="SKU-001"
                value={variantSku}
                onChange={(e) => onVariantSkuChange(e.target.value)}
                className="w-full px-2.5 py-1.5 border border-gray-300 rounded text-xs bg-white"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-gray-700 mb-0.5">Barcode</label>
              <input
                type="text"
                placeholder="890123..."
                value={variantBarcode}
                onChange={(e) => onVariantBarcodeChange(e.target.value)}
                className="w-full px-2.5 py-1.5 border border-gray-300 rounded text-xs bg-white"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-gray-700 mb-0.5">
                Cost Price ({symbol})
              </label>
              <input
                type="number"
                min="0"
                step="any"
                placeholder="280"
                value={variantCostPrice}
                onChange={(e) =>
                  onVariantCostPriceChange(e.target.value === "" ? "" : Number(e.target.value))
                }
                className="w-full px-2.5 py-1.5 border border-gray-300 rounded text-xs bg-white"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-gray-700 mb-0.5">Unit</label>
              <select
                value={variantUnitId}
                onChange={(e) => onVariantUnitIdChange(e.target.value)}
                className="w-full px-2.5 py-1.5 border border-gray-300 rounded text-xs bg-white"
              >
                <option value="">Default Unit</option>
                {units.map((u) => (
                  <option key={u._id} value={u._id}>
                    {u.name} ({u.code})
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="submit"
              disabled={isCreatingVariant}
              className="px-3 py-1.5 bg-indigo-600 text-white text-xs font-semibold rounded hover:bg-indigo-700"
            >
              {isCreatingVariant ? "Creating..." : "Save Variant"}
            </button>
          </div>
        </form>
      )}

      {/* Edit Variant Form */}
      {editingVariant && (
        <form onSubmit={onUpdateVariant} className="p-4 bg-amber-50/50 border border-amber-200 rounded-lg space-y-3">
          <h3 className="text-xs font-bold text-amber-900 uppercase">Edit Variant: {editingVariant.name}</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-gray-700 mb-0.5">Variant Name</label>
              <input
                type="text"
                value={variantName}
                onChange={(e) => onVariantNameChange(e.target.value)}
                className="w-full px-2.5 py-1.5 border border-gray-300 rounded text-xs bg-white"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-gray-700 mb-0.5">
                Selling Price ({symbol})
              </label>
              <input
                type="number"
                min="0"
                step="any"
                value={variantSellingPrice}
                onChange={(e) =>
                  onVariantSellingPriceChange(e.target.value === "" ? "" : Number(e.target.value))
                }
                className="w-full px-2.5 py-1.5 border border-gray-300 rounded text-xs bg-white"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-gray-700 mb-0.5">SKU</label>
              <input
                type="text"
                value={variantSku}
                onChange={(e) => onVariantSkuChange(e.target.value)}
                className="w-full px-2.5 py-1.5 border border-gray-300 rounded text-xs bg-white"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-gray-700 mb-0.5">Barcode</label>
              <input
                type="text"
                value={variantBarcode}
                onChange={(e) => onVariantBarcodeChange(e.target.value)}
                className="w-full px-2.5 py-1.5 border border-gray-300 rounded text-xs bg-white"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-gray-700 mb-0.5">
                Cost Price ({symbol})
              </label>
              <input
                type="number"
                min="0"
                step="any"
                value={variantCostPrice}
                onChange={(e) =>
                  onVariantCostPriceChange(e.target.value === "" ? "" : Number(e.target.value))
                }
                className="w-full px-2.5 py-1.5 border border-gray-300 rounded text-xs bg-white"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onCancelEditVariant}
              className="px-3 py-1.5 border border-gray-300 text-gray-700 text-xs rounded hover:bg-gray-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isUpdatingVariant}
              className="px-3 py-1.5 bg-indigo-600 text-white text-xs font-semibold rounded hover:bg-indigo-700"
            >
              {isUpdatingVariant ? "Updating..." : "Update Variant"}
            </button>
          </div>
        </form>
      )}

      {/* Variant List */}
      <div className="divide-y divide-gray-100">
        {product.variants?.map((variant: any) => (
          <div key={variant._id} className="py-3.5 space-y-2">
            <div className="flex items-center justify-between text-sm">
              <div>
                <div className="font-medium text-gray-900 flex items-center gap-2">
                  {variant.name}
                  {variant.isDefault && (
                    <span className="px-2 py-0.5 text-[10px] bg-indigo-50 text-indigo-700 font-semibold rounded flex items-center gap-1">
                      <CheckCircle className="w-3 h-3 text-indigo-600" /> Default
                    </span>
                  )}
                </div>
                <div className="text-xs text-gray-500 font-mono mt-0.5">
                  ID: {variant.variantId} {variant.sku ? `| SKU: ${variant.sku}` : ""}{" "}
                  {variant.barcode ? `| Barcode: ${variant.barcode}` : ""}
                </div>
              </div>

              <div className="flex items-center gap-4">
                <div className="text-right">
                  <div className="font-bold text-gray-900">{formatCurrency(variant.sellingPrice, currency)}</div>
                  {variant.costPrice > 0 && (
                    <div className="text-xs text-gray-400">
                      Cost: {formatCurrency(variant.costPrice, currency)}
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-1">
                  {!variant.isDefault && (
                    <button
                      onClick={() => onSetDefaultVariant(variant._id)}
                      className="p-1.5 text-gray-400 hover:text-amber-600 rounded hover:bg-gray-100"
                      title="Set as Default Variant"
                    >
                      <Star className="w-4 h-4" />
                    </button>
                  )}
                  <button
                    onClick={() => onStartEditVariant(variant)}
                    className="p-1.5 text-gray-400 hover:text-indigo-600 rounded hover:bg-gray-100"
                    title="Edit Variant"
                  >
                    <Edit3 className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() =>
                      onToggleLinkSupplier(linkingVariantId === variant._id ? null : variant._id)
                    }
                    className="p-1.5 text-gray-400 hover:text-emerald-600 rounded hover:bg-gray-100"
                    title="Link Supplier"
                  >
                    <Truck className="w-4 h-4" />
                  </button>
                  {!variant.isDefault && (
                    <button
                      onClick={() => onArchiveVariant(variant)}
                      className="p-1.5 text-gray-400 hover:text-red-600 rounded hover:bg-gray-100"
                      title="Archive Variant"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Inline Link Supplier Form */}
            {linkingVariantId === variant._id && (
              <form onSubmit={onLinkSupplier} className="p-3 bg-emerald-50/50 border border-emerald-200 rounded-lg space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold text-emerald-900 uppercase flex items-center gap-1.5">
                    <Truck className="w-3.5 h-3.5 text-emerald-600" />
                    Link Supplier to &apos;{variant.name}&apos;
                  </h4>
                  <button
                    type="button"
                    onClick={() => onToggleLinkSupplier(null)}
                    className="text-gray-400 hover:text-gray-600"
                    aria-label="Close supplier linking form"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                  <div>
                    <label className="block font-semibold text-gray-700 mb-0.5">Supplier *</label>
                    <select
                      required
                      value={supplierId}
                      onChange={(e) => onSupplierIdChange(e.target.value)}
                      className="w-full px-2 py-1.5 border border-gray-300 rounded bg-white"
                    >
                      <option value="">Select Supplier</option>
                      {suppliers.map((s) => (
                        <option key={s._id} value={s._id}>
                          {s.name} ({s.supplierId})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold text-gray-700 mb-0.5">Supplier SKU</label>
                    <input
                      type="text"
                      placeholder="e.g. SUP-SKU-99"
                      value={supplierSku}
                      onChange={(e) => onSupplierSkuChange(e.target.value)}
                      className="w-full px-2 py-1.5 border border-gray-300 rounded bg-white"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-gray-700 mb-0.5">
                      Purchase Price ({symbol})
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="any"
                      placeholder="250"
                      value={purchasePrice}
                      onChange={(e) =>
                        onPurchasePriceChange(e.target.value === "" ? "" : Number(e.target.value))
                      }
                      className="w-full px-2 py-1.5 border border-gray-300 rounded bg-white"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-gray-700 mb-0.5">Min Order Qty</label>
                    <input
                      type="number"
                      min="1"
                      value={minimumOrderQuantity}
                      onChange={(e) => onMinimumOrderQuantityChange(Number(e.target.value))}
                      className="w-full px-2 py-1.5 border border-gray-300 rounded bg-white"
                    />
                  </div>
                  <div className="md:col-span-2 flex items-center gap-2 pt-1">
                    <input
                      type="checkbox"
                      id={`preferred-${variant._id}`}
                      checked={preferred}
                      onChange={(e) => onPreferredChange(e.target.checked)}
                      className="rounded border-gray-300 text-emerald-600 focus:ring-emerald-500"
                    />
                    <label htmlFor={`preferred-${variant._id}`} className="font-medium text-gray-700">
                      Set as Preferred Supplier for this Variant
                    </label>
                  </div>
                </div>
                <div className="flex justify-end gap-2 pt-1">
                  <button
                    type="submit"
                    disabled={isLinkingSupplier}
                    className="px-3 py-1.5 bg-emerald-600 text-white text-xs font-semibold rounded hover:bg-emerald-700"
                  >
                    {isLinkingSupplier ? "Linking..." : "Link Supplier"}
                  </button>
                </div>
              </form>
            )}

            {/* Variant Suppliers Relationship Section */}
            <div className="mt-3 pt-3 border-t border-gray-100 space-y-2">
              <div className="flex items-center justify-between">
                <div className="text-xs font-bold text-gray-700 uppercase tracking-wide flex items-center gap-1.5">
                  <Truck className="w-3.5 h-3.5 text-emerald-600" />
                  Suppliers ({variant.suppliers?.length || 0})
                </div>
                {linkingVariantId !== variant._id && (
                  <button
                    type="button"
                    onClick={() => onToggleLinkSupplier(variant._id)}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 hover:text-emerald-900 transition"
                  >
                    <Plus className="w-3 h-3" /> Add Supplier
                  </button>
                )}
              </div>

              {(!variant.suppliers || variant.suppliers.length === 0) && linkingVariantId !== variant._id && (
                <div className="p-3 bg-gray-50 rounded-lg border border-dashed border-gray-200 text-center text-xs text-gray-500">
                  <p className="font-medium text-gray-700">No suppliers linked to this variant.</p>
                  <p className="text-[11px] text-gray-400 mt-0.5">
                    Connect vendors or distributors supplying this product variant.
                  </p>
                  <button
                    type="button"
                    onClick={() => onToggleLinkSupplier(variant._id)}
                    className="mt-2 inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 rounded border border-emerald-200 transition"
                  >
                    <Plus className="w-3.5 h-3.5" /> Add Supplier
                  </button>
                </div>
              )}

              {variant.suppliers && variant.suppliers.length > 0 && (
                <div className="space-y-1.5">
                  {variant.suppliers.map((ps: any) => {
                    if (editingProductSupplierId === ps._id) {
                      return (
                        <form
                          key={ps._id}
                          onSubmit={(e) => onSaveProductSupplier(e, ps._id)}
                          className="p-3 bg-emerald-50/70 border border-emerald-300 rounded-lg space-y-2.5 text-xs"
                        >
                          <div className="flex items-center justify-between border-b border-emerald-200 pb-1.5">
                            <span className="font-bold text-emerald-900">
                              Edit Supplier: {ps.supplierId?.name || "Supplier"}
                            </span>
                            <button
                              type="button"
                              onClick={onCancelEditProductSupplier}
                              className="text-gray-400 hover:text-gray-600"
                              aria-label="Cancel editing supplier"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                            <div>
                              <label className="block text-[10px] font-semibold text-gray-600 mb-0.5">
                                Supplier SKU
                              </label>
                              <input
                                type="text"
                                placeholder="e.g. SUP-SKU"
                                value={editSupplierSku}
                                onChange={(e) => onEditSupplierSkuChange(e.target.value)}
                                className="w-full px-2 py-1 border border-gray-300 rounded bg-white text-xs"
                              />
                            </div>
                            <div>
                              <label className="block text-[10px] font-semibold text-gray-600 mb-0.5">
                                Purchase Price ({symbol})
                              </label>
                              <input
                                type="number"
                                min="0"
                                step="any"
                                placeholder="e.g. 250"
                                value={editPurchasePrice}
                                onChange={(e) =>
                                  onEditPurchasePriceChange(
                                    e.target.value === "" ? "" : Number(e.target.value),
                                  )
                                }
                                className="w-full px-2 py-1 border border-gray-300 rounded bg-white text-xs"
                              />
                            </div>
                            <div>
                              <label className="block text-[10px] font-semibold text-gray-600 mb-0.5">
                                Min Order Qty (MOQ)
                              </label>
                              <input
                                type="number"
                                min="1"
                                value={editMinimumOrderQuantity}
                                onChange={(e) => onEditMinimumOrderQuantityChange(Number(e.target.value))}
                                className="w-full px-2 py-1 border border-gray-300 rounded bg-white text-xs"
                              />
                            </div>
                          </div>

                          <div className="flex items-center justify-between pt-1">
                            <label className="flex items-center gap-1.5 text-xs text-gray-700 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={editPreferred}
                                onChange={(e) => onEditPreferredChange(e.target.checked)}
                                className="rounded border-gray-300 text-emerald-600 focus:ring-emerald-500"
                              />
                              <span>Set as Preferred Supplier</span>
                            </label>

                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={onCancelEditProductSupplier}
                                className="px-2.5 py-1 text-xs border border-gray-300 text-gray-700 rounded hover:bg-gray-50 bg-white"
                              >
                                Cancel
                              </button>
                              <button
                                type="submit"
                                disabled={isSavingProductSupplier}
                                className="px-2.5 py-1 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded transition"
                              >
                                {isSavingProductSupplier ? "Saving..." : "Save"}
                              </button>
                            </div>
                          </div>
                        </form>
                      );
                    }

                    return (
                      <div
                        key={ps._id}
                        className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-2.5 bg-gray-50 rounded-lg border border-gray-200 text-xs"
                      >
                        <div className="space-y-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-semibold text-gray-900">
                              {ps.supplierId?.name || "Supplier"}
                            </span>
                            {ps.preferred && (
                              <span className="text-[10px] bg-emerald-100 text-emerald-800 font-bold px-1.5 py-0.5 rounded flex items-center gap-1">
                                <CheckCircle className="w-2.5 h-2.5 text-emerald-600" /> Preferred
                              </span>
                            )}
                          </div>

                          <div className="flex items-center gap-3 text-[11px] text-gray-500 flex-wrap">
                            {ps.supplierSku ? (
                              <span className="font-mono">
                                Supplier SKU: <strong className="text-gray-700">{ps.supplierSku}</strong>
                              </span>
                            ) : (
                              <span className="text-gray-400">No Supplier SKU</span>
                            )}

                            {ps.purchasePrice != null && (
                              <span>
                                Purchase Price:{" "}
                                <strong className="text-emerald-700">
                                  {formatCurrency(ps.purchasePrice, currency)}
                                </strong>
                              </span>
                            )}

                            <span>
                              MOQ: <strong className="text-gray-700">{ps.minimumOrderQuantity || 1}</strong>
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 self-end sm:self-center shrink-0">
                          <button
                            type="button"
                            onClick={() => onStartEditProductSupplier(ps)}
                            className="px-2 py-1 text-indigo-600 hover:text-indigo-800 hover:bg-indigo-50 rounded font-medium text-xs inline-flex items-center gap-1 transition"
                            title="Edit supplier relationship"
                          >
                            <Edit3 className="w-3 h-3" />
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => onUnlinkSupplier(ps)}
                            disabled={isUnlinkingSupplier}
                            className="px-2 py-1 text-red-600 hover:text-red-800 hover:bg-red-50 rounded font-medium text-xs inline-flex items-center gap-1 transition"
                            title="Unlink Supplier"
                            aria-label="Unlink Supplier"
                          >
                            <Trash2 className="w-3 h-3" />
                            Remove
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
