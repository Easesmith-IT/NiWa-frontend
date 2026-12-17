"use client";

import Link from "next/link";
import { AlertTriangle, ArrowRightLeft, Boxes, Minus, Plus, RefreshCw } from "lucide-react";
import type { InventoryLevelItem } from "lib/api/inventory-api";
import { formatCurrency } from "lib/utils/format-currency";
import {
  computeInventoryLevelMetrics,
  getUnrecordedProductVariants,
  type StockModalMode,
} from "../product-detail.utils";

interface ProductInventorySidebarProps {
  product: any;
  currency: string;
  inventoryLevels: InventoryLevelItem[];
  isInventoryLoading: boolean;
  isUpdatingTrackPolicy: boolean;
  onOpenStockModal: (
    mode: StockModalMode,
    level?: InventoryLevelItem,
    defaultVariantId?: string,
  ) => void;
  onToggleTrackQuantity: (id: string, nextTrackQuantity: boolean) => void;
}

export function ProductInventorySidebar({
  product,
  currency,
  inventoryLevels,
  isInventoryLoading,
  isUpdatingTrackPolicy,
  onOpenStockModal,
  onToggleTrackQuantity,
}: ProductInventorySidebarProps) {
  const unrecordedVariants = getUnrecordedProductVariants(product?.variants, inventoryLevels);

  return (
    <div className="space-y-6">
      <div className="bg-white border border-gray-200 rounded-xl p-6 shadow-sm space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-gray-100">
          <div>
            <h3 className="text-sm font-semibold text-gray-900 flex items-center gap-1.5">
              <Boxes className="w-4 h-4 text-indigo-600" />
              Stock & Availability
            </h3>
            <p className="text-[11px] text-gray-400 mt-0.5">Multi-location balance & live operations</p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onOpenStockModal("ADD")}
              className="px-2.5 py-1 text-xs font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg transition inline-flex items-center gap-1"
              title="Quick Add Stock to any variant"
            >
              <Plus className="w-3 h-3" /> Add Stock
            </button>
            <Link
              href={`/inventory?q=${encodeURIComponent(product.name)}`}
              className="text-xs text-gray-500 hover:text-indigo-600 font-medium"
              title="Open in full Inventory console"
            >
              Console →
            </Link>
          </div>
        </div>

        {isInventoryLoading ? (
          <div className="flex items-center justify-center py-6 text-xs text-gray-400 gap-2">
            <RefreshCw className="w-3.5 h-3.5 animate-spin text-indigo-500" />
            Loading stock levels...
          </div>
        ) : inventoryLevels.length === 0 ? (
          <div className="py-4 text-center text-xs text-gray-500 bg-gray-50 rounded-lg border border-dashed border-gray-200 p-4">
            <Boxes className="w-8 h-8 text-gray-300 mx-auto mb-1.5" />
            <p className="font-medium text-gray-700">No stock recorded yet</p>
            <p className="text-[11px] text-gray-400 mt-0.5">
              Establish opening inventory for this product directly.
            </p>
            <button
              type="button"
              onClick={() => onOpenStockModal("ADD")}
              className="mt-3 inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-indigo-600 bg-indigo-50 hover:bg-indigo-100 rounded-lg transition border border-indigo-200"
            >
              <Plus className="w-3.5 h-3.5" /> Record Initial Stock
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            {inventoryLevels.map((lvl) => {
              const { variant, unitCode, available, isOut, isLow } = computeInventoryLevelMetrics(lvl);
              const trackOn = lvl.inventoryItemId?.trackQuantity !== false;

              return (
                <div key={lvl._id} className="p-3 bg-gray-50 rounded-lg border border-gray-100 space-y-2">
                  <div className="flex items-start justify-between">
                    <div>
                      <div className="font-semibold text-xs text-gray-900 flex items-center gap-1.5">
                        <span>{lvl.locationId?.name || "Location"}</span>
                        {lvl.locationId?.code && (
                          <span className="text-[10px] text-gray-400 font-mono">
                            ({lvl.locationId.code})
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-gray-500 mt-0.5">
                        Variant: <span className="font-medium text-gray-700">{variant?.name || "Standard"}</span>
                        {variant?.sku && <span className="text-gray-400 font-mono ml-1">• {variant.sku}</span>}
                      </div>
                    </div>
                    <div>
                      {isOut ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-red-100 text-red-700">
                          Out of stock
                        </span>
                      ) : isLow ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-100 text-amber-700">
                          <AlertTriangle className="w-2.5 h-2.5" /> Low stock
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-100 text-emerald-700">
                          In stock
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2 pt-1 border-t border-gray-200/60 text-[11px]">
                    <div>
                      <span className="text-gray-400 block text-[10px]">On Hand</span>
                      <span className="font-bold text-gray-900">
                        {lvl.onHand} {unitCode}
                      </span>
                    </div>
                    <div>
                      <span className="text-gray-400 block text-[10px]">Reserved</span>
                      <span className="font-medium text-gray-600">
                        {lvl.reserved} {unitCode}
                      </span>
                    </div>
                    <div>
                      <span className="text-gray-400 block text-[10px]">Available</span>
                      <span className="font-bold text-indigo-600">
                        {available} {unitCode}
                      </span>
                    </div>
                  </div>

                  {lvl.reorderPoint > 0 && (
                    <div className="text-[10px] text-gray-500 bg-white px-2 py-1 rounded border border-gray-200/60 flex items-center justify-between">
                      <span>
                        Reorder Point: <strong className="text-gray-700">{lvl.reorderPoint}</strong>
                      </span>
                      <span>
                        Target Qty: <strong className="text-gray-700">{lvl.reorderQuantity || "—"}</strong>
                      </span>
                    </div>
                  )}

                  <div className="flex items-center justify-between gap-1.5 pt-1 border-t border-gray-200/40">
                    {lvl.inventoryItemId?._id ? (
                      <button
                        type="button"
                        disabled={isUpdatingTrackPolicy}
                        onClick={() => onToggleTrackQuantity(lvl.inventoryItemId!._id, !trackOn)}
                        className={`px-2 py-0.5 text-[11px] font-semibold rounded transition border ${
                          trackOn
                            ? "text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border-emerald-200"
                            : "text-gray-600 bg-gray-100 hover:bg-gray-200 border-gray-200"
                        }`}
                        title="Turn stock tracking on or off for this item"
                      >
                        Track Stock: {trackOn ? "ON" : "OFF"}
                      </button>
                    ) : (
                      <span />
                    )}
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onOpenStockModal("ADD", lvl)}
                        className="px-2 py-0.5 text-[11px] font-semibold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 rounded transition border border-emerald-200 inline-flex items-center gap-0.5"
                        title="Add stock (Receipt) for this variant & location"
                      >
                        <Plus className="w-2.5 h-2.5" /> Add
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenStockModal("REDUCE", lvl)}
                        className="px-2 py-0.5 text-[11px] font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 rounded transition border border-rose-200 inline-flex items-center gap-0.5"
                        title="Reduce stock (Sale/Damage/Wastage) for this variant & location"
                      >
                        <Minus className="w-2.5 h-2.5" /> Reduce
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenStockModal("TRANSFER", lvl)}
                        className="px-2 py-0.5 text-[11px] font-semibold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 rounded transition border border-indigo-200 inline-flex items-center gap-0.5"
                        title="Transfer stock to another location"
                      >
                        <ArrowRightLeft className="w-2.5 h-2.5" /> Transfer
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}

            {unrecordedVariants.map((unrecordedVariant: any) => (
              <div
                key={unrecordedVariant._id}
                className="p-2.5 bg-amber-50/50 rounded-lg border border-dashed border-amber-200 flex items-center justify-between text-xs"
              >
                <div>
                  <span className="font-medium text-gray-800">{unrecordedVariant.name}</span>
                  <span className="text-[10px] text-amber-700 block">No stock recorded</span>
                </div>
                <button
                  type="button"
                  onClick={() => onOpenStockModal("ADD", undefined, unrecordedVariant._id)}
                  className="px-2 py-1 text-[11px] font-semibold text-indigo-700 bg-white hover:bg-indigo-50 rounded border border-indigo-200 transition"
                >
                  + Init Stock
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="bg-white border border-gray-200 rounded-xl p-6 shadow-sm space-y-3">
        <h3 className="text-sm font-semibold text-gray-900 pb-2 border-b border-gray-100">Pricing Summary</h3>
        <div className="flex justify-between items-center text-sm">
          <span className="text-gray-500">Selling Price</span>
          <span className="font-bold text-gray-900 text-base">
            {formatCurrency(product.sellingPrice, currency)}
          </span>
        </div>
        {product.costPrice > 0 && (
          <div className="flex justify-between items-center text-sm">
            <span className="text-gray-500">Cost Price</span>
            <span className="font-medium text-gray-700">{formatCurrency(product.costPrice, currency)}</span>
          </div>
        )}
      </div>

      {product.customFields && Object.keys(product.customFields).length > 0 && (
        <div className="bg-white border border-gray-200 rounded-xl p-6 shadow-sm space-y-3">
          <h3 className="text-sm font-semibold text-gray-900 pb-2 border-b border-gray-100">Custom Fields</h3>
          {Object.entries(product.customFields).map(([k, v]) => (
            <div key={k} className="flex justify-between text-xs py-1 border-b border-gray-50">
              <span className="text-gray-500 capitalize">{k.replace("_", " ")}</span>
              <span className="font-medium text-gray-800">{String(v)}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
