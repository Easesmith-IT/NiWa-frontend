"use client";

import type { Dispatch, FormEvent, SetStateAction } from "react";
import Link from "next/link";
import { AlertCircle, Building2, Plus, Trash2, User } from "lucide-react";
import type { ContactRecord } from "features/contacts/contact.types";
import {
  COMMON_CURRENCIES,
  formatCurrency,
  getCurrencySymbol,
} from "features/sales/utils/currency-formatter";
import type { CrmFieldDefinition } from "lib/api/crm-fields-api";
import type { LocationItem } from "lib/api/inventory-api";
import type { ProductItem } from "lib/api/products-api";
import type {
  CrmCompanySummary,
  CrmPersonSummary,
  DraftOrderLine,
} from "../sales-orders-page.utils";

interface SalesOrderCreateModalProps {
  actionError: string | null;
  customerType: "PERSON" | "COMPANY";
  onCustomerTypeChange: (type: "PERSON" | "COMPANY") => void;
  selectedCustomerId: string;
  onSelectedCustomerIdChange: (id: string) => void;
  people: CrmPersonSummary[];
  companies: CrmCompanySummary[];
  unlinkedContacts: ContactRecord[];
  onOpenQuickAddPerson: () => void;
  onOpenQuickAddCompany: () => void;
  isInventoryEnabled: boolean;
  isProductsEnabled: boolean;
  locations: LocationItem[];
  orderLocationId: string;
  onOrderLocationIdChange: (id: string) => void;
  currenciesData?: Array<{ code: string; name: string }>;
  orderCurrency: string;
  onOrderCurrencyChange: (code: string) => void;
  products: ProductItem[];
  orderLines: DraftOrderLine[];
  serviceDesc: string;
  onServiceDescChange: (val: string) => void;
  serviceUnit: string;
  onServiceUnitChange: (val: string) => void;
  serviceQty: string;
  onServiceQtyChange: (val: string) => void;
  servicePrice: string;
  onServicePriceChange: (val: string) => void;
  onAddServiceLine: () => void;
  onAddCatalogLine: (variant: any, product: ProductItem) => void;
  onRemoveLine: (idx: number) => void;
  onUpdateLineQuantity: (idx: number, qty: number) => void;
  onUpdateLinePrice: (idx: number, price: number) => void;
  previewSubtotal: number;
  previewGrandTotal: number;
  orderNotes: string;
  onOrderNotesChange: (val: string) => void;
  salesOrderFieldDefs: CrmFieldDefinition[];
  orderCustomFields: Record<string, any>;
  setOrderCustomFields: Dispatch<SetStateAction<Record<string, any>>>;
  isSubmitting: boolean;
  onClose: () => void;
  onSubmit: (e: FormEvent) => void;
}

export function SalesOrderCreateModal({
  actionError,
  customerType,
  onCustomerTypeChange,
  selectedCustomerId,
  onSelectedCustomerIdChange,
  people,
  companies,
  unlinkedContacts,
  onOpenQuickAddPerson,
  onOpenQuickAddCompany,
  isInventoryEnabled,
  isProductsEnabled,
  locations,
  orderLocationId,
  onOrderLocationIdChange,
  currenciesData,
  orderCurrency,
  onOrderCurrencyChange,
  products,
  orderLines,
  serviceDesc,
  onServiceDescChange,
  serviceUnit,
  onServiceUnitChange,
  serviceQty,
  onServiceQtyChange,
  servicePrice,
  onServicePriceChange,
  onAddServiceLine,
  onAddCatalogLine,
  onRemoveLine,
  onUpdateLineQuantity,
  onUpdateLinePrice,
  previewSubtotal,
  previewGrandTotal,
  orderNotes,
  onOrderNotesChange,
  salesOrderFieldDefs,
  orderCustomFields,
  setOrderCustomFields,
  isSubmitting,
  onClose,
  onSubmit,
}: SalesOrderCreateModalProps) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-in fade-in duration-200"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-xl w-full max-w-3xl max-h-[90vh] flex flex-col border border-slate-200 dark:border-slate-800">
        <div className="p-5 border-b border-slate-200 dark:border-slate-800 flex justify-between items-center">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">Create Sales Order</h2>
            <p className="text-xs text-slate-500">
              Draft a new commercial order with real CRM customer and product lines.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
          >
            ✕
          </button>
        </div>

        <form onSubmit={onSubmit} className="flex-1 overflow-y-auto p-6 space-y-6">
          {actionError && (
            <div className="p-3 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 rounded-lg text-xs text-rose-700 dark:text-rose-300 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{actionError}</span>
            </div>
          )}

          {/* Customer Selector */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400">
                1. Customer Information
              </label>
              {customerType === "PERSON" ? (
                <button
                  type="button"
                  onClick={onOpenQuickAddPerson}
                  className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:text-indigo-800 flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Quick Add Person
                </button>
              ) : (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={onOpenQuickAddCompany}
                    className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:text-indigo-800 flex items-center gap-1"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Quick Add Company
                  </button>
                  <span className="text-gray-300">|</span>
                  <Link href="/companies" target="_blank" className="text-xs text-slate-500 hover:text-slate-700">
                    Directory
                  </Link>
                </div>
              )}
            </div>

            <div className="flex gap-4">
              <button
                type="button"
                onClick={() => {
                  onCustomerTypeChange("PERSON");
                  onSelectedCustomerIdChange("");
                }}
                className={`flex-1 py-2 px-3 text-xs font-semibold rounded-lg border flex items-center justify-center gap-2 transition-all ${
                  customerType === "PERSON"
                    ? "border-primary bg-primary/5 text-primary"
                    : "border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400"
                }`}
              >
                <User className="w-3.5 h-3.5" /> Person
              </button>
              <button
                type="button"
                onClick={() => {
                  onCustomerTypeChange("COMPANY");
                  onSelectedCustomerIdChange("");
                }}
                className={`flex-1 py-2 px-3 text-xs font-semibold rounded-lg border flex items-center justify-center gap-2 transition-all ${
                  customerType === "COMPANY"
                    ? "border-primary bg-primary/5 text-primary"
                    : "border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400"
                }`}
              >
                <Building2 className="w-3.5 h-3.5" /> Company
              </button>
            </div>

            {customerType === "PERSON" ? (
              <div>
                <select
                  value={selectedCustomerId}
                  onChange={(e) => onSelectedCustomerIdChange(e.target.value)}
                  required
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                >
                  <option value="">Select a Customer or WhatsApp Contact...</option>
                  {people.length > 0 && (
                    <optgroup label="CRM Customers (People)">
                      {people.map((p) => (
                        <option key={p._id} value={p._id}>
                          {p.displayName} {p.emails?.[0]?.email ? `(${p.emails[0].email})` : ""}
                        </option>
                      ))}
                    </optgroup>
                  )}
                  {unlinkedContacts.length > 0 && (
                    <optgroup label="WhatsApp Contacts (Auto-creates CRM Profile)">
                      {unlinkedContacts.map((c) => (
                        <option key={`contact:${c._id}`} value={`contact:${c._id}`}>
                          {c.displayName} ({c.phoneNumber}) — WhatsApp Contact
                        </option>
                      ))}
                    </optgroup>
                  )}
                </select>
                {people.length === 0 && unlinkedContacts.length === 0 && (
                  <div className="mt-2 p-2.5 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/50 rounded-lg flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <p className="text-xs text-amber-800 dark:text-amber-300">
                      No CRM persons found in this workspace yet.
                    </p>
                    <button
                      type="button"
                      onClick={onOpenQuickAddPerson}
                      className="inline-flex items-center justify-center gap-1 px-2.5 py-1 text-xs font-semibold text-amber-900 bg-amber-200 hover:bg-amber-300 rounded-md transition"
                    >
                      <Plus className="w-3 h-3" />
                      Add Person / From Contact
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div>
                <select
                  value={selectedCustomerId}
                  onChange={(e) => onSelectedCustomerIdChange(e.target.value)}
                  required
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                >
                  <option value="">Select a Company...</option>
                  {companies.map((c) => (
                    <option key={c._id} value={c._id}>
                      {c.name}
                    </option>
                  ))}
                </select>
                {companies.length === 0 && (
                  <div className="mt-2 p-2.5 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/50 rounded-lg flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <p className="text-xs text-amber-800 dark:text-amber-300">
                      No CRM companies found in this workspace yet.
                    </p>
                    <button
                      type="button"
                      onClick={onOpenQuickAddCompany}
                      className="inline-flex items-center justify-center gap-1 px-2.5 py-1 text-xs font-semibold text-amber-900 bg-amber-200 hover:bg-amber-300 rounded-md transition"
                    >
                      <Plus className="w-3 h-3" />
                      Add Company / From Contact
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Location & Currency Selectors */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {isInventoryEnabled &&
            (orderLines.length === 0 || orderLines.some((l) => l.lineType !== "SERVICE")) ? (
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400">
                  2. Fulfillment Location
                </label>
                <select
                  value={orderLocationId}
                  onChange={(e) => onOrderLocationIdChange(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                >
                  <option value="">Select warehouse location (optional for services)...</option>
                  {locations.map((loc) => (
                    <option key={loc._id} value={loc._id}>
                      {loc.name} {loc.code ? `(${loc.code})` : ""}
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400">
                  2. Fulfillment
                </label>
                <div className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/40 text-slate-500">
                  {isInventoryEnabled
                    ? "No warehouse needed for service-only orders."
                    : "Service order — no warehouse stock tracking needed."}
                </div>
              </div>
            )}

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400">
                Currency
              </label>
              <select
                value={orderCurrency}
                onChange={(e) => onOrderCurrencyChange(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 font-medium"
              >
                {(currenciesData && currenciesData.length > 0
                  ? currenciesData.map((c) => ({ code: c.code, label: `${c.code} — ${c.name}` }))
                  : COMMON_CURRENCIES.map((c) => ({
                      code: c.code,
                      label: `${c.code} (${c.symbol}) — ${c.label}`,
                    }))
                ).map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.label}
                  </option>
                ))}
                {!(currenciesData && currenciesData.length > 0
                  ? currenciesData.some((c) => c.code === orderCurrency)
                  : COMMON_CURRENCIES.some((c) => c.code === orderCurrency)) && (
                  <option value={orderCurrency}>{orderCurrency}</option>
                )}
              </select>
            </div>
          </div>

          {/* Line Items Picker */}
          <div className="space-y-3">
            <div className="flex justify-between items-center">
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400">
                3. Order Line Items
              </label>
            </div>

            <div className="p-3 bg-slate-50 dark:bg-slate-800/40 rounded-lg border border-slate-200 dark:border-slate-800 space-y-2">
              <div className="text-xs font-medium text-slate-600 dark:text-slate-300">
                Add Service / Custom Item
              </div>
              <div className="grid grid-cols-12 gap-2">
                <input
                  type="text"
                  placeholder="Service description (e.g. Tailoring, Cleaning)"
                  value={serviceDesc}
                  onChange={(e) => onServiceDescChange(e.target.value)}
                  className="col-span-5 px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                />
                <input
                  type="text"
                  placeholder="Unit"
                  value={serviceUnit}
                  onChange={(e) => onServiceUnitChange(e.target.value)}
                  className="col-span-2 px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                />
                <input
                  type="number"
                  min={0.01}
                  step="any"
                  placeholder="Qty"
                  value={serviceQty}
                  onChange={(e) => onServiceQtyChange(e.target.value)}
                  className="col-span-2 px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                />
                <input
                  type="number"
                  min={0}
                  step={0.01}
                  placeholder="Price"
                  value={servicePrice}
                  onChange={(e) => onServicePriceChange(e.target.value)}
                  className="col-span-3 px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                />
              </div>
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={onAddServiceLine}
                  className="px-2.5 py-1 rounded bg-primary/10 hover:bg-primary/20 text-primary text-xs font-medium"
                >
                  + Add Service
                </button>
              </div>
            </div>

            {isProductsEnabled && (
              <div className="p-3 bg-slate-50 dark:bg-slate-800/40 rounded-lg border border-slate-200 dark:border-slate-800">
                <div className="text-xs font-medium text-slate-500 mb-2">Available Catalog Products:</div>
                <div className="max-h-32 overflow-y-auto space-y-1.5">
                  {products.flatMap((p) =>
                    (p.variants || []).map((v) => (
                      <div
                        key={v._id}
                        className="flex justify-between items-center text-xs py-1 px-2 hover:bg-white dark:hover:bg-slate-800 rounded transition-colors"
                      >
                        <div>
                          <span className="font-semibold text-slate-800 dark:text-slate-200">{p.name}</span>{" "}
                          <span className="text-slate-500">— {v.name}</span>{" "}
                          <span className="text-primary font-mono">
                            {formatCurrency(v.sellingPrice, orderCurrency)}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => onAddCatalogLine(v, p)}
                          className="px-2 py-0.5 rounded bg-primary/10 hover:bg-primary/20 text-primary font-medium"
                        >
                          + Add
                        </button>
                      </div>
                    )),
                  )}
                </div>
              </div>
            )}

            {orderLines.length === 0 ? (
              <div className="text-xs text-center py-4 text-slate-400 border border-dashed border-slate-200 dark:border-slate-800 rounded-lg">
                {isProductsEnabled
                  ? 'No items added yet. Add a service above or click "+ Add" to select products.'
                  : "No items added yet. Add a service or item above."}
              </div>
            ) : (
              <div className="border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 dark:bg-slate-800 text-slate-500 uppercase">
                    <tr>
                      <th className="p-2.5">Item</th>
                      <th className="p-2.5 w-20">Qty</th>
                      <th className="p-2.5 w-24">Price ({getCurrencySymbol(orderCurrency)})</th>
                      <th className="p-2.5 w-24">Total</th>
                      <th className="p-2.5 w-8"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {orderLines.map((line, idx) => (
                      <tr key={idx}>
                        <td className="p-2.5 font-medium">{line.variantName}</td>
                        <td className="p-2.5">
                          <input
                            type="number"
                            min={1}
                            value={line.quantity}
                            onChange={(e) => onUpdateLineQuantity(idx, parseInt(e.target.value, 10) || 1)}
                            className="w-16 px-1.5 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                          />
                        </td>
                        <td className="p-2.5 font-mono">
                          <input
                            type="number"
                            min={0}
                            step={0.01}
                            value={line.unitPrice}
                            onChange={(e) => onUpdateLinePrice(idx, parseFloat(e.target.value) || 0)}
                            className="w-20 px-1.5 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                          />
                        </td>
                        <td className="p-2.5 font-mono font-semibold">
                          {formatCurrency(line.quantity * line.unitPrice, orderCurrency)}
                        </td>
                        <td className="p-2.5 text-right">
                          <button
                            type="button"
                            onClick={() => onRemoveLine(idx)}
                            className="text-slate-400 hover:text-rose-500"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="bg-slate-50 dark:bg-slate-800/40 p-4 rounded-xl space-y-1.5 text-sm">
            <div className="flex justify-between text-slate-500 text-xs">
              <span>Subtotal:</span>
              <span className="font-mono">{formatCurrency(previewSubtotal, orderCurrency)}</span>
            </div>
            <div className="flex justify-between font-bold text-slate-900 dark:text-white pt-2 border-t border-slate-200 dark:border-slate-700">
              <span>Estimated Total:</span>
              <span className="font-mono text-primary text-base">
                {formatCurrency(previewGrandTotal, orderCurrency)}
              </span>
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400">
              4. Notes / Instructions
            </label>
            <textarea
              rows={2}
              value={orderNotes}
              onChange={(e) => onOrderNotesChange(e.target.value)}
              placeholder="Optional delivery notes or customer reference..."
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
            />
          </div>

          {salesOrderFieldDefs.length > 0 && (
            <div className="space-y-3 pt-3 border-t border-slate-200 dark:border-slate-800">
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400">
                5. Operational & Shipping Custom Fields
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {salesOrderFieldDefs.map((def) => {
                  const val = orderCustomFields[def.key] ?? "";

                  if (def.type === "BOOLEAN") {
                    return (
                      <div key={def.key} className="flex items-center gap-2 pt-2 sm:col-span-2">
                        <input
                          type="checkbox"
                          id={`create-field-${def.key}`}
                          checked={!!orderCustomFields[def.key]}
                          onChange={(e) =>
                            setOrderCustomFields((prev) => ({
                              ...prev,
                              [def.key]: e.target.checked,
                            }))
                          }
                          className="w-4 h-4 rounded text-primary focus:ring-primary border-slate-300"
                        />
                        <label
                          htmlFor={`create-field-${def.key}`}
                          className="text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer"
                        >
                          {def.label} {def.required && <span className="text-rose-500">*</span>}
                        </label>
                      </div>
                    );
                  }

                  if (def.type === "OPTION" && def.options && def.options.length > 0) {
                    return (
                      <div key={def.key}>
                        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                          {def.label} {def.required && <span className="text-rose-500">*</span>}
                        </label>
                        <select
                          value={val}
                          onChange={(e) =>
                            setOrderCustomFields((prev) => ({ ...prev, [def.key]: e.target.value }))
                          }
                          className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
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
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        {def.label} {def.required && <span className="text-rose-500">*</span>}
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
                        placeholder={def.description || `Enter ${def.label}...`}
                        onChange={(e) =>
                          setOrderCustomFields((prev) => ({
                            ...prev,
                            [def.key]:
                              def.type === "NUMBER" || def.type === "CURRENCY"
                                ? e.target.value === ""
                                  ? ""
                                  : Number(e.target.value)
                                : e.target.value,
                          }))
                        }
                        className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                      />
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting || orderLines.length === 0}
              className="px-5 py-2 text-sm font-medium rounded-lg text-white bg-primary hover:bg-primary/90 disabled:opacity-50 transition-colors"
            >
              {isSubmitting ? "Creating..." : "Save Draft Order"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
