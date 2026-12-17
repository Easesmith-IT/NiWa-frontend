"use client";

import type { FormEvent, RefObject } from "react";
import { ArrowRightLeft, CheckCircle, Minus, Plus, RefreshCw, X } from "lucide-react";
import type { LocationItem } from "lib/api/inventory-api";
import type { StockModalMode, StockReductionCategory } from "../product-detail.utils";

interface ProductStockModalProps {
  productName: string;
  variants: any[];
  locations: LocationItem[];
  stockDialogRef: RefObject<HTMLDivElement | null>;
  mode: StockModalMode;
  variantId: string;
  onVariantIdChange: (val: string) => void;
  locationId: string;
  onLocationIdChange: (val: string) => void;
  destLocationId: string;
  onDestLocationIdChange: (val: string) => void;
  reductionCategory: StockReductionCategory;
  onReductionCategoryChange: (val: StockReductionCategory) => void;
  quantity: string;
  onQuantityChange: (val: string) => void;
  reason: string;
  onReasonChange: (val: string) => void;
  error: string;
  success: string;
  isSubmitting: boolean;
  onClose: () => void;
  onSubmit: (e: FormEvent) => void;
}

export function ProductStockModal({
  productName,
  variants,
  locations,
  stockDialogRef,
  mode,
  variantId,
  onVariantIdChange,
  locationId,
  onLocationIdChange,
  destLocationId,
  onDestLocationIdChange,
  reductionCategory,
  onReductionCategoryChange,
  quantity,
  onQuantityChange,
  reason,
  onReasonChange,
  error,
  success,
  isSubmitting,
  onClose,
  onSubmit,
}: ProductStockModalProps) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4 animate-in fade-in duration-200"
      role="dialog"
      aria-modal="true"
      aria-labelledby="stock-action-modal-title"
      aria-describedby="stock-action-modal-desc"
    >
      <div
        ref={stockDialogRef}
        tabIndex={-1}
        className="bg-white rounded-2xl shadow-2xl max-w-md w-full overflow-hidden border border-gray-100 animate-in zoom-in-95 duration-200 focus:outline-none"
      >
        <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
          <div>
            <h3 id="stock-action-modal-title" className="font-bold text-gray-900 text-base flex items-center gap-2">
              {mode === "ADD" && (
                <>
                  <Plus className="w-5 h-5 text-emerald-600" />
                  Add Stock (Receipt)
                </>
              )}
              {mode === "REDUCE" && (
                <>
                  <Minus className="w-5 h-5 text-rose-600" />
                  Reduce Stock
                </>
              )}
              {mode === "TRANSFER" && (
                <>
                  <ArrowRightLeft className="w-5 h-5 text-indigo-600" />
                  Transfer Stock
                </>
              )}
            </h3>
            <p id="stock-action-modal-desc" className="text-xs text-gray-400 mt-0.5">
              {productName} • Context-preserving stock mutation
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 p-1.5 rounded-lg hover:bg-gray-100 transition"
            aria-label="Close dialog"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={onSubmit} className="p-6 space-y-4">
          {error && (
            <div
              role="alert"
              id="stock-modal-error-msg"
              className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700 font-medium"
            >
              {error}
            </div>
          )}

          {success && (
            <div
              role="status"
              className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-700 font-medium flex items-center gap-1.5"
            >
              <CheckCircle className="w-4 h-4" />
              {success}
            </div>
          )}

          <div>
            <label htmlFor="stock-modal-variant-id" className="block text-xs font-semibold text-gray-700 mb-1">
              Product Variant <span className="text-red-500">*</span>
            </label>
            <select
              id="stock-modal-variant-id"
              value={variantId}
              onChange={(e) => onVariantIdChange(e.target.value)}
              required
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm bg-white text-gray-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              {variants.length > 0 ? (
                variants.map((v: any) => (
                  <option key={v._id} value={v._id}>
                    {v.name} {v.sku ? `(${v.sku})` : ""}
                  </option>
                ))
              ) : (
                <option value="">No variants configured</option>
              )}
            </select>
          </div>

          <div>
            <label htmlFor="stock-modal-location-id" className="block text-xs font-semibold text-gray-700 mb-1">
              {mode === "TRANSFER" ? "Source Location" : "Location"} <span className="text-red-500">*</span>
            </label>
            <select
              id="stock-modal-location-id"
              value={locationId}
              onChange={(e) => onLocationIdChange(e.target.value)}
              required
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm bg-white text-gray-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              {locations.map((loc) => (
                <option key={loc._id} value={loc._id}>
                  {loc.name} {loc.code ? `(${loc.code})` : ""}
                </option>
              ))}
            </select>
          </div>

          {mode === "TRANSFER" && (
            <div>
              <label
                htmlFor="stock-modal-dest-location-id"
                className="block text-xs font-semibold text-gray-700 mb-1"
              >
                Destination Location <span className="text-red-500">*</span>
              </label>
              <select
                id="stock-modal-dest-location-id"
                value={destLocationId}
                onChange={(e) => onDestLocationIdChange(e.target.value)}
                required
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm bg-white text-gray-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                <option value="">-- Select Destination Location --</option>
                {locations
                  .filter((loc) => loc._id !== locationId)
                  .map((loc) => (
                    <option key={loc._id} value={loc._id}>
                      {loc.name} {loc.code ? `(${loc.code})` : ""}
                    </option>
                  ))}
              </select>
            </div>
          )}

          {mode === "REDUCE" && (
            <div>
              <label
                htmlFor="stock-modal-reduction-category"
                className="block text-xs font-semibold text-gray-700 mb-1"
              >
                Reduction Reason / Classification <span className="text-red-500">*</span>
              </label>
              <select
                id="stock-modal-reduction-category"
                value={reductionCategory}
                onChange={(e) => onReductionCategoryChange(e.target.value as StockReductionCategory)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm bg-white text-gray-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                <option value="SALE">Offline Sale</option>
                <option value="DAMAGE">Damaged Goods</option>
                <option value="WASTAGE">Wastage / Spoilage</option>
                <option value="ADJUSTMENT">Inventory Correction</option>
              </select>
            </div>
          )}

          <div>
            <label htmlFor="stock-modal-quantity" className="block text-xs font-semibold text-gray-700 mb-1">
              Quantity <span className="text-red-500">*</span>
            </label>
            <input
              id="stock-modal-quantity"
              type="number"
              min="1"
              step="any"
              value={quantity}
              onChange={(e) => onQuantityChange(e.target.value)}
              placeholder="e.g., 25"
              aria-invalid={!!error}
              aria-describedby={error ? "stock-modal-error-msg" : undefined}
              required
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div>
            <label htmlFor="stock-modal-reason" className="block text-xs font-semibold text-gray-700 mb-1">
              Reference Note / Memo (Optional)
            </label>
            <input
              id="stock-modal-reason"
              type="text"
              value={reason}
              onChange={(e) => onReasonChange(e.target.value)}
              placeholder="e.g., Supplier PO-2026, Counter sale, Cycle count memo"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-gray-100">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="px-4 py-2 text-xs font-medium text-gray-600 hover:text-gray-800 bg-gray-100 hover:bg-gray-200 rounded-lg transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className={`px-4 py-2 text-xs font-semibold text-white rounded-lg transition flex items-center gap-1.5 shadow-sm ${
                mode === "ADD"
                  ? "bg-emerald-600 hover:bg-emerald-700 disabled:bg-emerald-400"
                  : mode === "REDUCE"
                    ? "bg-rose-600 hover:bg-rose-700 disabled:bg-rose-400"
                    : "bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-400"
              }`}
            >
              {isSubmitting ? (
                <>
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  Applying...
                </>
              ) : mode === "ADD" ? (
                "Confirm Add Stock"
              ) : mode === "REDUCE" ? (
                "Confirm Stock Reduction"
              ) : (
                "Confirm Transfer"
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
