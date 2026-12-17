"use client";

import Link from "next/link";
import { ArrowLeft, Edit3, Layers, Scale, Tag, Trash2, X } from "lucide-react";
import { PRODUCT_STATUS_BADGE_CLASS } from "../product-detail.utils";

interface ProductHeaderCardProps {
  product: any;
  isEditing: boolean;
  errorMsg: string;
  onDismissError: () => void;
  onStartEdit: () => void;
  onCancelEdit: () => void;
  onArchive: () => void;
}

export function ProductHeaderCard({
  product,
  isEditing,
  errorMsg,
  onDismissError,
  onStartEdit,
  onCancelEdit,
  onArchive,
}: ProductHeaderCardProps) {
  const statusClass = PRODUCT_STATUS_BADGE_CLASS[product.status] || "bg-gray-100 text-gray-800";

  return (
    <>
      <div className="bg-white border border-gray-200 rounded-xl p-6 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="flex items-start gap-4">
            <Link
              href="/products"
              className="p-2 border border-gray-200 rounded-lg hover:bg-gray-50 text-gray-600 transition shrink-0"
              title="Back to Products"
            >
              <ArrowLeft className="w-5 h-5" />
            </Link>
            <div>
              <div className="flex items-center gap-3 flex-wrap">
                <h1 className="text-2xl font-bold text-gray-900">{product.name}</h1>
                <span className={`px-2.5 py-0.5 text-xs font-semibold rounded-full ${statusClass}`}>
                  {product.status}
                </span>
              </div>
              <p className="text-xs font-mono text-gray-500 mt-0.5">Business ID: {product.productId}</p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {!isEditing ? (
              <>
                <button
                  onClick={onStartEdit}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-gray-300 rounded-lg text-xs font-medium text-gray-700 hover:bg-gray-50 transition"
                >
                  <Edit3 className="w-4 h-4" />
                  Edit Product
                </button>
                <button
                  onClick={onArchive}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-red-200 text-red-600 rounded-lg text-xs font-medium hover:bg-red-50 transition"
                >
                  <Trash2 className="w-4 h-4" />
                  Archive
                </button>
              </>
            ) : (
              <button
                onClick={onCancelEdit}
                className="px-3 py-1.5 border border-gray-300 rounded-lg text-xs font-medium text-gray-700 hover:bg-gray-50"
              >
                Cancel Edit
              </button>
            )}
          </div>
        </div>

        {/* Relationship Metadata Bar */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-3 border-t border-gray-100 text-xs">
          <div className="flex items-center gap-2.5 p-2.5 bg-gray-50 rounded-lg border border-gray-100">
            <Tag className="w-4 h-4 text-indigo-600 shrink-0" />
            <div className="flex-1 min-w-0">
              <span className="text-gray-500 font-medium block text-[11px]">Brand</span>
              {product.brandId ? (
                <span className="font-semibold text-gray-900 truncate block">
                  {product.brandId.name || product.brandId}
                </span>
              ) : (
                <div className="flex items-center gap-1.5 text-gray-400">
                  <span>No brand assigned</span>
                  <button
                    type="button"
                    onClick={onStartEdit}
                    className="text-indigo-600 hover:text-indigo-800 font-semibold underline text-[11px]"
                  >
                    [Assign Brand]
                  </button>
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2.5 p-2.5 bg-gray-50 rounded-lg border border-gray-100">
            <Layers className="w-4 h-4 text-emerald-600 shrink-0" />
            <div className="flex-1 min-w-0">
              <span className="text-gray-500 font-medium block text-[11px]">Category</span>
              <span className="font-semibold text-gray-900 truncate block">
                {product.categoryId?.name || "None"}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5 p-2.5 bg-gray-50 rounded-lg border border-gray-100">
            <Scale className="w-4 h-4 text-amber-600 shrink-0" />
            <div className="flex-1 min-w-0">
              <span className="text-gray-500 font-medium block text-[11px]">Unit</span>
              <span className="font-semibold text-gray-900 truncate block">
                {product.defaultUnitId?.name
                  ? `${product.defaultUnitId.name} (${product.defaultUnitId.code})`
                  : product.defaultUnitId?.code || "None"}
              </span>
            </div>
          </div>
        </div>
      </div>

      {errorMsg && (
        <div className="p-4 bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg flex items-center justify-between">
          <span>{errorMsg}</span>
          <button onClick={onDismissError} className="text-red-500 hover:text-red-700">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}
    </>
  );
}
