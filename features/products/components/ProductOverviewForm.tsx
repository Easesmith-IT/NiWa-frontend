"use client";

import type { Dispatch, FormEvent, SetStateAction } from "react";
import { Save } from "lucide-react";
import type { CrmFieldDefinition } from "lib/api/crm-fields-api";
import type { BrandItem, CategoryItem, UnitItem } from "lib/api/products-api";
import { formatProductCustomFieldDisplay } from "../product-detail.utils";

interface ProductEditFormProps {
  product: any;
  name: string;
  onNameChange: (val: string) => void;
  status: string;
  onStatusChange: (val: string) => void;
  brandId: string;
  onBrandIdChange: (val: string) => void;
  categoryId: string;
  onCategoryIdChange: (val: string) => void;
  defaultUnitId: string;
  onDefaultUnitIdChange: (val: string) => void;
  description: string;
  onDescriptionChange: (val: string) => void;
  customFields: Record<string, any>;
  setCustomFields: Dispatch<SetStateAction<Record<string, any>>>;
  brands: BrandItem[];
  categories: CategoryItem[];
  units: UnitItem[];
  fieldDefinitions: CrmFieldDefinition[];
  isSaving: boolean;
  onCancel: () => void;
  onSubmit: (e: FormEvent) => void;
}

export function ProductEditForm({
  product,
  name,
  onNameChange,
  status,
  onStatusChange,
  brandId,
  onBrandIdChange,
  categoryId,
  onCategoryIdChange,
  defaultUnitId,
  onDefaultUnitIdChange,
  description,
  onDescriptionChange,
  customFields,
  setCustomFields,
  brands,
  categories,
  units,
  fieldDefinitions,
  isSaving,
  onCancel,
  onSubmit,
}: ProductEditFormProps) {
  return (
    <form onSubmit={onSubmit} className="bg-white border border-gray-200 rounded-xl p-6 shadow-sm space-y-4">
      <h2 className="text-base font-semibold text-gray-900 border-b border-gray-100 pb-2 flex items-center justify-between">
        <span>Edit Product Details & Relationships</span>
        <span className="text-xs font-normal text-gray-500 font-mono">ID: {product.productId}</span>
      </h2>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-semibold text-gray-700 mb-1">
            Product Name <span className="text-red-500">*</span>
          </label>
          <input
            type="text"
            required
            value={name}
            onChange={(e) => onNameChange(e.target.value)}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-gray-700 mb-1">Status</label>
          <select
            value={status}
            onChange={(e) => onStatusChange(e.target.value)}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm bg-white focus:ring-2 focus:ring-indigo-500 focus:outline-none"
          >
            <option value="ACTIVE">Active</option>
            <option value="DRAFT">Draft</option>
            <option value="INACTIVE">Inactive</option>
            <option value="ARCHIVED">Archived</option>
          </select>
        </div>

        <div>
          <label className="block text-xs font-semibold text-gray-700 mb-1">Brand</label>
          <select
            value={brandId}
            onChange={(e) => onBrandIdChange(e.target.value)}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm bg-white focus:ring-2 focus:ring-indigo-500 focus:outline-none"
          >
            <option value="">No Brand (None)</option>
            {brands.map((b) => (
              <option key={b._id} value={b._id}>
                {b.name}
              </option>
            ))}
          </select>
          <p className="text-[11px] text-gray-400 mt-0.5">Selected from Brand Master registry.</p>
        </div>

        <div>
          <label className="block text-xs font-semibold text-gray-700 mb-1">Category</label>
          <select
            value={categoryId}
            onChange={(e) => onCategoryIdChange(e.target.value)}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm bg-white focus:ring-2 focus:ring-indigo-500 focus:outline-none"
          >
            <option value="">No Category (None)</option>
            {categories.map((c) => (
              <option key={c._id} value={c._id}>
                {c.name}
              </option>
            ))}
          </select>
          <p className="text-[11px] text-gray-400 mt-0.5">Selected from Category hierarchy.</p>
        </div>

        <div>
          <label className="block text-xs font-semibold text-gray-700 mb-1">Default Unit</label>
          <select
            value={defaultUnitId}
            onChange={(e) => onDefaultUnitIdChange(e.target.value)}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm bg-white focus:ring-2 focus:ring-indigo-500 focus:outline-none"
          >
            <option value="">Select Default Unit</option>
            {units.map((u) => (
              <option key={u._id} value={u._id}>
                {u.name} ({u.code})
              </option>
            ))}
          </select>
          <p className="text-[11px] text-gray-400 mt-0.5">Measurement unit for product variants.</p>
        </div>

        <div className="md:col-span-2">
          <label className="block text-xs font-semibold text-gray-700 mb-1">Description</label>
          <textarea
            rows={3}
            value={description}
            onChange={(e) => onDescriptionChange(e.target.value)}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none"
          />
        </div>

        {fieldDefinitions.length > 0 && (
          <div className="md:col-span-2 pt-3 border-t border-gray-100">
            <h3 className="text-xs font-semibold text-gray-800 uppercase tracking-wider mb-3">
              Custom Fields
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {fieldDefinitions.map((def) => {
                const val = customFields[def.key] ?? "";

                if (def.type === "BOOLEAN") {
                  return (
                    <div key={def.key} className="flex items-center gap-2 pt-2">
                      <input
                        type="checkbox"
                        id={`edit-custom-field-${def.key}`}
                        checked={!!customFields[def.key]}
                        onChange={(e) =>
                          setCustomFields((prev) => ({ ...prev, [def.key]: e.target.checked }))
                        }
                        className="w-4 h-4 rounded text-indigo-600 focus:ring-indigo-500 border-gray-300"
                      />
                      <label
                        htmlFor={`edit-custom-field-${def.key}`}
                        className="text-xs font-medium text-gray-700 cursor-pointer"
                      >
                        {def.label} {def.required && <span className="text-red-500">*</span>}
                      </label>
                    </div>
                  );
                }

                if (def.type === "LONG_TEXT") {
                  return (
                    <div key={def.key} className="md:col-span-2">
                      <label className="block text-xs font-semibold text-gray-700 mb-1">
                        {def.label} {def.required && <span className="text-red-500">*</span>}
                      </label>
                      <textarea
                        rows={2}
                        value={val}
                        onChange={(e) => setCustomFields((prev) => ({ ...prev, [def.key]: e.target.value }))}
                        placeholder={def.description || `Enter ${def.label}...`}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                      />
                    </div>
                  );
                }

                if (def.type === "OPTION" && def.options && def.options.length > 0) {
                  return (
                    <div key={def.key}>
                      <label className="block text-xs font-semibold text-gray-700 mb-1">
                        {def.label} {def.required && <span className="text-red-500">*</span>}
                      </label>
                      <select
                        value={val}
                        onChange={(e) => setCustomFields((prev) => ({ ...prev, [def.key]: e.target.value }))}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm bg-white focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                      >
                        <option value="">Select {def.label}...</option>
                        {def.options.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  );
                }

                return (
                  <div key={def.key}>
                    <label className="block text-xs font-semibold text-gray-700 mb-1">
                      {def.label} {def.required && <span className="text-red-500">*</span>}
                    </label>
                    <input
                      type={
                        def.type === "NUMBER" || def.type === "CURRENCY"
                          ? "number"
                          : def.type === "DATE"
                            ? "date"
                            : def.type === "DATE_TIME"
                              ? "datetime-local"
                              : "text"
                      }
                      value={val}
                      onChange={(e) =>
                        setCustomFields((prev) => ({
                          ...prev,
                          [def.key]:
                            def.type === "NUMBER" || def.type === "CURRENCY"
                              ? e.target.value === ""
                                ? ""
                                : Number(e.target.value)
                              : e.target.value,
                        }))
                      }
                      placeholder={def.description || `Enter ${def.label}...`}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                    />
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      <div className="flex justify-end gap-2 pt-3 border-t border-gray-100">
        <button
          type="button"
          onClick={onCancel}
          className="px-4 py-2 border border-gray-300 text-gray-700 font-medium text-sm rounded-lg hover:bg-gray-50"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={isSaving}
          className="inline-flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white font-medium text-sm rounded-lg hover:bg-indigo-700"
        >
          <Save className="w-4 h-4" />
          {isSaving ? "Saving..." : "Save Changes"}
        </button>
      </div>
    </form>
  );
}

export function ProductDetailsSummaryCard({
  product,
  fieldDefinitions,
}: {
  product: any;
  fieldDefinitions: CrmFieldDefinition[];
}) {
  return (
    <div className="bg-white border border-gray-200 rounded-xl p-6 shadow-sm space-y-4">
      <h2 className="text-base font-semibold text-gray-900 pb-2 border-b border-gray-100">Product Details</h2>
      <div className="grid grid-cols-2 gap-4 text-sm">
        <div>
          <span className="block text-xs text-gray-500">Type</span>
          <span className="font-medium text-gray-800">{product.productType}</span>
        </div>
        <div>
          <span className="block text-xs text-gray-500">Category</span>
          <span className="font-medium text-gray-800">{product.categoryId?.name || "None"}</span>
        </div>
        <div>
          <span className="block text-xs text-gray-500">Brand</span>
          <span className="font-medium text-gray-800">{product.brandId?.name || "None"}</span>
        </div>
        <div>
          <span className="block text-xs text-gray-500">Default Unit</span>
          <span className="font-medium text-gray-800">
            {product.defaultUnitId?.name || product.defaultUnitId?.code || "None"}
          </span>
        </div>
      </div>
      {product.description && (
        <div className="pt-3 border-t border-gray-100">
          <span className="block text-xs text-gray-500 mb-1">Description</span>
          <p className="text-sm text-gray-700 whitespace-pre-wrap">{product.description}</p>
        </div>
      )}

      {product.customFields && Object.keys(product.customFields).length > 0 && (
        <div className="pt-3 border-t border-gray-100">
          <span className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">
            Custom Fields
          </span>
          <div className="grid grid-cols-2 gap-3 text-sm">
            {Object.entries(product.customFields).map(([k, v]) => {
              const { label, displayValue } = formatProductCustomFieldDisplay(k, v, fieldDefinitions);
              return (
                <div key={k} className="bg-gray-50 p-2.5 rounded-lg border border-gray-100">
                  <span className="block text-[11px] text-gray-500">{label}</span>
                  <span className="font-semibold text-gray-800 text-xs truncate block mt-0.5">
                    {displayValue}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
