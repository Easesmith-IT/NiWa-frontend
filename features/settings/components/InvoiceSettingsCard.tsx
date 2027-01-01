"use client";

import React, { useState, useEffect, useRef } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "../../../components/ui/button";
import { Card } from "../../../components/ui/card";
import { Input } from "../../../components/ui/input";
import { Textarea } from "../../../components/ui/textarea";
import { queryKeys } from "lib/api/query-keys";
import {
  getInvoiceSettings,
  updateInvoiceSettings,
  uploadInvoiceAsset,
  getCurrencies,
  DefaultInvoiceTaxConfig,
  InvoiceDesignConfig,
  InvoiceItem,
  WorkspaceInvoiceSettings,
} from "lib/api/sales-api";
import {
  Building2,
  CreditCard,
  FileText,
  CheckCircle2,
  AlertCircle,
  Palette,
  Upload,
  Trash2,
  Eye,
} from "lucide-react";
import { COMMON_CURRENCIES } from "lib/utils/format-currency";
import {
  DEFAULT_INVOICE_DESIGN,
  mapInvoiceSettingsToDocumentProps,
} from "lib/utils/invoice-settings-mapper";
import { useWorkspaceExperience } from "lib/workspace/use-workspace-experience";
import { InvoiceDocumentView } from "../../../components/sales/InvoiceDocumentView";

type SettingsTab = "business" | "payment" | "design";

const ACCENT_SWATCHES = [
  { label: "Emerald", hex: "#059669" },
  { label: "Ocean", hex: "#0284c7" },
  { label: "Indigo", hex: "#4f46e5" },
  { label: "Crimson", hex: "#dc2626" },
  { label: "Amber", hex: "#d97706" },
  { label: "Slate", hex: "#171717" },
];

const SAMPLE_PREVIEW_INVOICE: InvoiceItem = {
  _id: "sample-preview",
  invoiceId: "IVC-000108",
  salesOrderId: { _id: "ord-1", orderId: "ORD-000042" },
  customer: {
    customerType: "PERSON",
    customerId: "cust-1",
    displayName: "Aarav Sharma",
    phone: "+91 98765 43210",
    email: "aarav@example.com",
    billingAddress: "42 MG Road, Indiranagar, Bengaluru 560038",
  },
  lines: [
    {
      productId: "p1",
      productName: "Laundry Service",
      productVariantId: "v1",
      variantName: "Wash & Steam Iron (Kg)",
      sku: "SVC-WSI-KG",
      unitCode: "Kg",
      quantity: 5,
      unitPrice: 100,
      taxRatePercent: 18,
      subtotal: 500,
      netAmount: 500,
      taxAmount: 90,
      lineTotal: 590,
    },
  ],
  currency: "INR",
  subtotal: 500,
  discountAmount: 0,
  netAmount: 500,
  taxAmount: 90,
  taxBreakdown: [
    { taxType: "CGST", ratePercent: 9, amount: 45 },
    { taxType: "SGST", ratePercent: 9, amount: 45 },
  ],
  grandTotal: 590,
  paidAmount: 0,
  balanceDue: 590,
  status: "ISSUED",
  paymentStatus: "UNPAID",
  dueDate: new Date(Date.now() + 7 * 86400000).toISOString(),
  issuedAt: new Date().toISOString(),
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
};

async function compressRasterImage(
  file: File,
  kind: "logo" | "signature"
): Promise<File> {
  if (file.type === "image/svg+xml") return file;
  const maxWidth = kind === "logo" ? 480 : 320;
  const maxHeight = kind === "logo" ? 200 : 120;

  return new Promise((resolve) => {
    const img = new Image();
    const objectUrl = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      const scale = Math.min(1, maxWidth / img.width, maxHeight / img.height);
      const width = Math.max(1, Math.round(img.width * scale));
      const height = Math.max(1, Math.round(img.height * scale));
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        resolve(file);
        return;
      }
      ctx.drawImage(img, 0, 0, width, height);
      canvas.toBlob(
        (blob) => {
          if (!blob) {
            resolve(file);
            return;
          }
          resolve(new File([blob], `${kind}.webp`, { type: "image/webp" }));
        },
        "image/webp",
        0.84
      );
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(file);
    };
    img.src = objectUrl;
  });
}

export const InvoiceSettingsCard: React.FC = () => {
  const { canManage } = useWorkspaceExperience();
  const queryClient = useQueryClient();
  const logoInputRef = useRef<HTMLInputElement>(null);
  const signatureInputRef = useRef<HTMLInputElement>(null);

  const { data: settings, isLoading } = useQuery({
    queryKey: queryKeys.invoiceSettings,
    queryFn: getInvoiceSettings,
  });

  const { data: currenciesData } = useQuery({
    queryKey: queryKeys.currencies,
    queryFn: getCurrencies,
  });

  const [activeTab, setActiveTab] = useState<SettingsTab>("business");
  const [formData, setFormData] = useState<Partial<WorkspaceInvoiceSettings>>({
    defaultCurrency: "INR",
    design: { ...DEFAULT_INVOICE_DESIGN },
    defaultTax: { enabled: false, mode: "CGST_SGST", ratePercent: 18 },
  });
  const [uploadingKind, setUploadingKind] = useState<"logo" | "signature" | null>(null);
  const [saveSuccess, setSaveSuccess] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  useEffect(() => {
    if (settings) {
      setFormData({
        defaultCurrency: settings.defaultCurrency || "INR",
        businessName: settings.businessName || "",
        whatsappAutoSend: settings.whatsappAutoSend || false,
        shortName: settings.shortName || "",
        address: settings.address || "",
        email: settings.email || "",
        phone: settings.phone || "",
        taxId: settings.taxId || "",
        website: settings.website || "",
        logoUrl: settings.logoUrl || null,
        documentTitle: settings.documentTitle || "",
        taxLabel: settings.taxLabel || "",
        signatoryLabel: settings.signatoryLabel || "",
        signatureUrl: settings.signatureUrl || null,
        design: { ...DEFAULT_INVOICE_DESIGN, ...(settings.design || {}) },
        defaultTax: {
          enabled: settings.defaultTax?.enabled ?? false,
          mode: settings.defaultTax?.mode || "CGST_SGST",
          ratePercent: settings.defaultTax?.ratePercent ?? 18,
        },
        bankName: settings.bankName || "",
        accountHolderName: settings.accountHolderName || "",
        accountNumber: settings.accountNumber || "",
        ifscOrRoutingCode: settings.ifscOrRoutingCode || "",
        swiftCode: settings.swiftCode || "",
        upiId: settings.upiId || "",
        paymentTerms: settings.paymentTerms || "",
        paymentNotes: settings.paymentNotes || "",
      });
    }
  }, [settings]);

  const mutation = useMutation({
    mutationFn: (payload: Partial<WorkspaceInvoiceSettings>) => updateInvoiceSettings(payload),
    onSuccess: (updated) => {
      setSaveSuccess("Invoice & design settings saved.");
      setSaveError(null);
      queryClient.setQueryData(queryKeys.invoiceSettings, updated);
      queryClient.invalidateQueries({ queryKey: queryKeys.invoiceSettings });
      setTimeout(() => setSaveSuccess(null), 4000);
    },
    onError: (err: any) => {
      setSaveError(err.response?.data?.error?.message || err.message || "Failed to save settings");
      setSaveSuccess(null);
    },
  });

  const handleAssetUpload = async (file: File, kind: "logo" | "signature") => {
    if (!["image/png", "image/jpeg", "image/webp", "image/svg+xml"].includes(file.type)) {
      setSaveError("Unsupported image format. Please upload PNG, JPG, WEBP, or SVG.");
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setSaveError("Image size must be 2 MB or less.");
      return;
    }

    setSaveError(null);
    setUploadingKind(kind);
    try {
      const compressed = await compressRasterImage(file, kind);
      const { url } = await uploadInvoiceAsset(compressed, kind);
      setFormData((prev) => ({
        ...prev,
        [kind === "logo" ? "logoUrl" : "signatureUrl"]: url,
      }));
    } catch (err: any) {
      setSaveError(err.response?.data?.error?.message || err.message || "Failed to upload image");
    } finally {
      setUploadingKind(null);
    }
  };

  const updateDesign = <K extends keyof InvoiceDesignConfig>(
    key: K,
    value: InvoiceDesignConfig[K]
  ) => {
    if (key === "accentColor" && typeof value === "string" && /^#[0-9A-Fa-f]{6}$/.test(value)) {
      setSaveError((prev) => (prev === "Enter a valid color like #059669" ? null : prev));
    }
    setFormData((prev) => ({
      ...prev,
      design: { ...DEFAULT_INVOICE_DESIGN, ...(prev.design || {}), [key]: value },
    }));
  };

  const updateDefaultTax = <K extends keyof DefaultInvoiceTaxConfig>(
    key: K,
    value: DefaultInvoiceTaxConfig[K]
  ) => {
    setFormData((prev) => ({
      ...prev,
      defaultTax: {
        enabled: prev.defaultTax?.enabled ?? false,
        mode: prev.defaultTax?.mode || "CGST_SGST",
        ratePercent: prev.defaultTax?.ratePercent ?? 18,
        [key]: value,
      },
    }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSaveSuccess(null);
    setSaveError(null);
    const rawAccent = formData.design?.accentColor ?? DEFAULT_INVOICE_DESIGN.accentColor;
    if (!/^#[0-9A-Fa-f]{6}$/.test(rawAccent)) {
      setActiveTab("design");
      setSaveError("Enter a valid color like #059669");
      return;
    }
    mutation.mutate(formData);
  };

  if (!canManage) {
    return (
      <Card className="p-6 text-xs text-muted-foreground">
        Only workspace owners or admins can view and change bill, currency, and GST settings.
      </Card>
    );
  }

  if (isLoading) {
    return (
      <Card className="p-6">
        <p className="text-xs text-muted-foreground animate-pulse">Loading invoice settings...</p>
      </Card>
    );
  }

  const previewProps = mapInvoiceSettingsToDocumentProps(formData);
  const taxCfg = formData.defaultTax;
  const previewRate = taxCfg?.enabled ? Math.max(0, Number(taxCfg.ratePercent || 0)) : 0;
  const previewTaxAmt = Number(((500 * previewRate) / 100).toFixed(2));
  const previewHalfRate = Number((previewRate / 2).toFixed(2));
  const previewCgst = Number((previewTaxAmt / 2).toFixed(2));
  const previewSgst = Number((previewTaxAmt - previewCgst).toFixed(2));
  const previewBreakdown: InvoiceItem["taxBreakdown"] =
    previewTaxAmt <= 0
      ? undefined
      : taxCfg?.mode === "IGST"
      ? [{ taxType: "IGST", ratePercent: previewRate, amount: previewTaxAmt }]
      : [
          { taxType: "CGST", ratePercent: previewHalfRate, amount: previewCgst },
          { taxType: "SGST", ratePercent: previewHalfRate, amount: previewSgst },
        ];
  const previewInvoice: InvoiceItem = {
    ...SAMPLE_PREVIEW_INVOICE,
    currency: formData.defaultCurrency || "INR",
    lines: [
      {
        ...SAMPLE_PREVIEW_INVOICE.lines[0],
        taxRatePercent: previewRate,
        taxAmount: previewTaxAmt,
        lineTotal: 500 + previewTaxAmt,
      },
    ],
    taxAmount: previewTaxAmt,
    taxBreakdown: previewBreakdown,
    grandTotal: 500 + previewTaxAmt,
    balanceDue: 500 + previewTaxAmt,
  };
  const designState = previewProps.design;

  return (
    <Card className="space-y-6 p-6">
      <div className="border-b border-[#F0F0F2] pb-3 dark:border-[#202326]">
        <div className="flex items-center gap-2">
          <FileText className="w-5 h-5 text-neutral-600 dark:text-neutral-400" />
          <h2 className="text-sm font-semibold text-foreground">
            Bills, Receipts &amp; Tax
          </h2>
        </div>
        <p className="mt-1 text-xs text-muted-foreground">
          Set your business logo, GST rate, default billing currency, UPI / bank details, and PDF bill layout.
        </p>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left: Form Editor */}
        <form onSubmit={handleSubmit} className="xl:col-span-7 space-y-5">
          {/* Sub-tabs */}
          <div className="flex flex-wrap gap-1.5 border-b border-neutral-200 dark:border-neutral-800 pb-3">
            {[
              { id: "business" as const, label: "Business & Logo", icon: Building2 },
              { id: "payment" as const, label: "Payment & Terms", icon: CreditCard },
              { id: "design" as const, label: "Design & Layout", icon: Palette },
            ].map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 transition cursor-pointer ${
                    active
                      ? "bg-neutral-900 text-white dark:bg-neutral-100 dark:text-neutral-900"
                      : "bg-neutral-100 text-neutral-600 hover:bg-neutral-200 dark:bg-neutral-800 dark:text-neutral-300"
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          {/* Tab 1: Business & Logo */}
          {activeTab === "business" && (
            <div className="space-y-4">
              {/* Logo Upload */}
              <div className="p-4 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50/50 dark:bg-neutral-900/50 flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  {formData.logoUrl ? (
                    <img
                      src={formData.logoUrl}
                      alt="Business Logo"
                      className="h-12 max-w-[140px] object-contain rounded border border-neutral-200 bg-white p-1"
                    />
                  ) : (
                    <div
                      style={{ backgroundColor: designState.accentColor }}
                      className="w-12 h-12 rounded-lg text-white font-bold flex items-center justify-center text-sm"
                    >
                      {formData.shortName ||
                        (formData.businessName
                          ? formData.businessName.substring(0, 2).toUpperCase()
                          : "NW")}
                    </div>
                  )}
                  <div>
                    <div className="text-xs font-semibold text-foreground">Business Logo</div>
                    <p className="text-[11px] text-muted-foreground">
                      PNG, JPG, WEBP, or SVG up to 2 MB.
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    ref={logoInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/svg+xml"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) handleAssetUpload(file, "logo");
                      e.target.value = "";
                    }}
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={uploadingKind === "logo"}
                    onClick={() => logoInputRef.current?.click()}
                    className="cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5 mr-1.5" />
                    {uploadingKind === "logo"
                      ? "Uploading..."
                      : formData.logoUrl
                      ? "Replace Logo"
                      : "Upload Logo"}
                  </Button>
                  {formData.logoUrl && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => setFormData((prev) => ({ ...prev, logoUrl: null }))}
                      className="text-rose-600 hover:text-rose-700 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </Button>
                  )}
                </div>
              </div>

              <label className="flex items-start gap-3 text-sm">
                <input type="checkbox" checked={Boolean(formData.whatsappAutoSend)} onChange={(event) => setFormData((prev) => ({ ...prev, whatsappAutoSend: event.target.checked }))} />
                <span>Automatically send invoice PDFs on WhatsApp after full payment. Customer consent and WhatsApp balance are required. NiWa's number is used if you have not connected your own.</span>
              </label>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-foreground">
                    Business / Legal Entity Name
                  </label>
                  <Input
                    placeholder="e.g. Acme Laundry Pvt Ltd"
                    value={formData.businessName || ""}
                    onChange={(e) =>
                      setFormData((prev) => ({ ...prev, businessName: e.target.value }))
                    }
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-foreground">
                    Monogram Fallback (2–4 chars)
                  </label>
                  <Input
                    maxLength={4}
                    placeholder="e.g. AL"
                    value={formData.shortName || ""}
                    onChange={(e) =>
                      setFormData((prev) => ({ ...prev, shortName: e.target.value }))
                    }
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-foreground">
                    Document Title
                  </label>
                  <Input
                    placeholder="e.g. Tax Invoice or Invoice"
                    value={formData.documentTitle || ""}
                    onChange={(e) =>
                      setFormData((prev) => ({ ...prev, documentTitle: e.target.value }))
                    }
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-foreground">
                    Tax Label
                  </label>
                  <Input
                    placeholder="e.g. GSTIN, VAT, Tax ID"
                    value={formData.taxLabel || ""}
                    onChange={(e) =>
                      setFormData((prev) => ({ ...prev, taxLabel: e.target.value }))
                    }
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-foreground">
                    GSTIN / Tax ID Number
                  </label>
                  <Input
                    placeholder="e.g. 29AAAAA0000A1Z5"
                    value={formData.taxId || ""}
                    onChange={(e) => setFormData((prev) => ({ ...prev, taxId: e.target.value }))}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-foreground">
                    Official Billing Email
                  </label>
                  <Input
                    type="email"
                    placeholder="billing@acme.com"
                    value={formData.email || ""}
                    onChange={(e) => setFormData((prev) => ({ ...prev, email: e.target.value }))}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-foreground">
                    Phone Number
                  </label>
                  <Input
                    placeholder="+91 98765 43210"
                    value={formData.phone || ""}
                    onChange={(e) => setFormData((prev) => ({ ...prev, phone: e.target.value }))}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-foreground">Website</label>
                  <Input
                    placeholder="https://www.acme.com"
                    value={formData.website || ""}
                    onChange={(e) => setFormData((prev) => ({ ...prev, website: e.target.value }))}
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-medium text-foreground">
                    Registered Business Address
                  </label>
                  <Textarea
                    rows={2}
                    placeholder="123 Market Street, Bengaluru, Karnataka 560038"
                    value={formData.address || ""}
                    onChange={(e) => setFormData((prev) => ({ ...prev, address: e.target.value }))}
                  />
                </div>
              </div>

              {/* Default GST / Tax Configuration */}
              <div className="p-4 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50/50 dark:bg-neutral-900/50 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-semibold text-foreground">Default GST / Tax Rate</div>
                    <p className="text-[11px] text-muted-foreground">
                      Automatically applied to new Laundry & Sales invoices when no custom tax is set.
                    </p>
                  </div>
                  <label className="flex items-center gap-2 text-xs font-medium text-foreground cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(formData.defaultTax?.enabled)}
                      onChange={(e) => updateDefaultTax("enabled", e.target.checked)}
                      className="rounded border-neutral-300 text-emerald-600 focus:ring-emerald-500"
                    />
                    <span>Enable GST</span>
                  </label>
                </div>

                {formData.defaultTax?.enabled && (
                  <div className="grid gap-3 sm:grid-cols-2 pt-2 border-t border-neutral-200 dark:border-neutral-800">
                    <div>
                      <label className="mb-1.5 block text-xs font-medium text-foreground">
                        GST Split Mode
                      </label>
                      <div className="flex gap-2">
                        {[
                          { value: "CGST_SGST" as const, label: "CGST + SGST" },
                          { value: "IGST" as const, label: "IGST" },
                        ].map((m) => (
                          <button
                            key={m.value}
                            type="button"
                            onClick={() => updateDefaultTax("mode", m.value)}
                            className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition cursor-pointer ${
                              (formData.defaultTax?.mode || "CGST_SGST") === m.value
                                ? "bg-neutral-900 text-white border-neutral-900 dark:bg-neutral-100 dark:text-neutral-900"
                                : "border-neutral-200 dark:border-neutral-700 text-neutral-600 dark:text-neutral-300"
                            }`}
                          >
                            {m.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <label className="mb-1.5 block text-xs font-medium text-foreground">
                        GST Rate (%)
                      </label>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {[5, 12, 18, 28].map((rate) => (
                          <button
                            key={rate}
                            type="button"
                            onClick={() => updateDefaultTax("ratePercent", rate)}
                            className={`px-2.5 py-1 rounded-md text-xs font-mono border transition cursor-pointer ${
                              Number(formData.defaultTax?.ratePercent ?? 0) === rate
                                ? "bg-emerald-600 text-white border-emerald-600"
                                : "border-neutral-200 dark:border-neutral-700 text-neutral-600 dark:text-neutral-300"
                            }`}
                          >
                            {rate}%
                          </button>
                        ))}
                        <Input
                          type="number"
                          min={0}
                          max={100}
                          step="0.5"
                          aria-label="Custom GST Rate Percent"
                          value={formData.defaultTax?.ratePercent ?? 0}
                          onChange={(e) =>
                            updateDefaultTax(
                              "ratePercent",
                              Math.max(0, Math.min(100, parseFloat(e.target.value) || 0))
                            )
                          }
                          className="w-20 h-8 text-xs font-mono"
                        />
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Tab 2: Payment & Terms */}
          {activeTab === "payment" && (
            <div className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-foreground">
                    Default Commercial Currency
                  </label>
                  {(() => {
                    const list =
                      currenciesData && currenciesData.length > 0
                        ? currenciesData.map((c) => ({
                            code: c.code,
                            name: `${c.code} — ${c.name}`,
                          }))
                        : COMMON_CURRENCIES.map((c) => ({ code: c.code, name: c.name }));
                    const current = formData.defaultCurrency || "INR";
                    const options = list.some((c) => c.code === current)
                      ? list
                      : [{ code: current, name: current }, ...list];
                    return (
                      <select
                        aria-label="Default Commercial Currency"
                        value={current}
                        onChange={(e) =>
                          setFormData((prev) => ({ ...prev, defaultCurrency: e.target.value }))
                        }
                        className="w-full text-xs h-9 px-3 rounded-md border border-input bg-background font-mono text-foreground focus:outline-hidden focus:ring-2 focus:ring-ring"
                      >
                        {options.map((c) => (
                          <option key={c.code} value={c.code}>
                            {c.name}
                          </option>
                        ))}
                      </select>
                    );
                  })()}
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-foreground">
                    UPI ID / VPA (for QR on unpaid invoices)
                  </label>
                  <Input
                    placeholder="business@okhdfcbank"
                    value={formData.upiId || ""}
                    onChange={(e) => setFormData((prev) => ({ ...prev, upiId: e.target.value }))}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-foreground">Bank Name</label>
                  <Input
                    placeholder="e.g. HDFC Bank"
                    value={formData.bankName || ""}
                    onChange={(e) => setFormData((prev) => ({ ...prev, bankName: e.target.value }))}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-foreground">
                    Account Holder / Payee
                  </label>
                  <Input
                    placeholder="Acme Laundry Pvt Ltd"
                    value={formData.accountHolderName || ""}
                    onChange={(e) =>
                      setFormData((prev) => ({ ...prev, accountHolderName: e.target.value }))
                    }
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-foreground">
                    Account Number / IBAN
                  </label>
                  <Input
                    placeholder="Account number"
                    value={formData.accountNumber || ""}
                    onChange={(e) =>
                      setFormData((prev) => ({ ...prev, accountNumber: e.target.value }))
                    }
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-foreground">
                    IFSC / Routing Code
                  </label>
                  <Input
                    placeholder="IFSC or Routing Number"
                    value={formData.ifscOrRoutingCode || ""}
                    onChange={(e) =>
                      setFormData((prev) => ({ ...prev, ifscOrRoutingCode: e.target.value }))
                    }
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-foreground">SWIFT / BIC</label>
                  <Input
                    placeholder="SWIFT code"
                    value={formData.swiftCode || ""}
                    onChange={(e) =>
                      setFormData((prev) => ({ ...prev, swiftCode: e.target.value }))
                    }
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-foreground">
                    Signatory Label
                  </label>
                  <Input
                    placeholder="Authorized Signatory"
                    value={formData.signatoryLabel || ""}
                    onChange={(e) =>
                      setFormData((prev) => ({ ...prev, signatoryLabel: e.target.value }))
                    }
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-foreground">
                    Payment Terms
                  </label>
                  <Input
                    placeholder="e.g. Due upon receipt"
                    value={formData.paymentTerms || ""}
                    onChange={(e) =>
                      setFormData((prev) => ({ ...prev, paymentTerms: e.target.value }))
                    }
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-foreground">
                    Signature / Stamp Image
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      ref={signatureInputRef}
                      type="file"
                      accept="image/png,image/jpeg,image/webp,image/svg+xml"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) handleAssetUpload(file, "signature");
                        e.target.value = "";
                      }}
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={uploadingKind === "signature"}
                      onClick={() => signatureInputRef.current?.click()}
                      className="cursor-pointer"
                    >
                      <Upload className="w-3.5 h-3.5 mr-1.5" />
                      {uploadingKind === "signature"
                        ? "Uploading..."
                        : formData.signatureUrl
                        ? "Replace Signature"
                        : "Upload Signature"}
                    </Button>
                    {formData.signatureUrl && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => setFormData((prev) => ({ ...prev, signatureUrl: null }))}
                        className="text-rose-600 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                    )}
                  </div>
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-medium text-foreground">
                    Customer / Payment Notes
                  </label>
                  <Textarea
                    rows={2}
                    placeholder="Please include invoice number in payment reference."
                    value={formData.paymentNotes || ""}
                    onChange={(e) =>
                      setFormData((prev) => ({ ...prev, paymentNotes: e.target.value }))
                    }
                  />
                </div>
              </div>
            </div>
          )}

          {/* Tab 3: Design & Layout */}
          {activeTab === "design" && (
            <div className="space-y-5">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
                    <label className="block text-xs font-medium text-foreground whitespace-nowrap">
                      Brand Accent Color
                    </label>
                    <button
                      type="button"
                      onClick={() => updateDesign("accentColor", DEFAULT_INVOICE_DESIGN.accentColor)}
                      className="text-[11px] font-medium text-muted-foreground hover:text-foreground underline cursor-pointer whitespace-nowrap"
                    >
                      Reset to default
                    </button>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {ACCENT_SWATCHES.map((swatch) => (
                      <button
                        key={swatch.hex}
                        type="button"
                        title={swatch.label}
                        onClick={() => updateDesign("accentColor", swatch.hex)}
                        style={{ backgroundColor: swatch.hex }}
                        className={`w-7 h-7 rounded-full border-2 transition cursor-pointer ${
                          designState.accentColor.toLowerCase() === swatch.hex.toLowerCase()
                            ? "border-neutral-900 dark:border-white scale-110"
                            : "border-transparent"
                        }`}
                      />
                    ))}
                    <input
                      type="color"
                      aria-label="Pick brand accent color"
                      title="Pick custom color"
                      value={
                        /^#[0-9A-Fa-f]{6}$/.test(designState.accentColor)
                          ? designState.accentColor
                          : DEFAULT_INVOICE_DESIGN.accentColor
                      }
                      onChange={(e) => updateDesign("accentColor", e.target.value)}
                      className="w-8 h-8 rounded border border-neutral-200 dark:border-neutral-700 bg-transparent p-0.5 cursor-pointer"
                    />
                    <Input
                      aria-label="Custom Hex Color"
                      maxLength={7}
                      value={designState.accentColor}
                      onChange={(e) => updateDesign("accentColor", e.target.value)}
                      className="w-24 h-8 text-xs font-mono"
                    />
                  </div>
                  {!/^#[0-9A-Fa-f]{6}$/.test(designState.accentColor) && (
                    <p className="mt-1 text-[11px] text-red-600 dark:text-red-400">
                      Enter a valid color like #059669
                    </p>
                  )}
                </div>

                <div>
                  <label className="mb-2 block text-xs font-medium text-foreground">
                    Paper Size (Print & PDF)
                  </label>
                  <div className="flex gap-2">
                    {(["A4", "LETTER"] as const).map((size) => (
                      <button
                        key={size}
                        type="button"
                        onClick={() => updateDesign("paperSize", size)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition cursor-pointer ${
                          designState.paperSize === size
                            ? "bg-neutral-900 text-white border-neutral-900 dark:bg-neutral-100 dark:text-neutral-900"
                            : "border-neutral-200 dark:border-neutral-700 text-neutral-600 dark:text-neutral-300"
                        }`}
                      >
                        {size}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="space-y-2.5 pt-2 border-t border-neutral-200 dark:border-neutral-800">
                <div className="text-xs font-medium text-foreground">Document Sections</div>
                <div className="grid gap-2 sm:grid-cols-2">
                  {[
                    { key: "showTaxBreakdown" as const, label: "Show GST / Tax Split (CGST, SGST, IGST)" },
                    { key: "showUpiQr" as const, label: "Show Scannable UPI QR on Unpaid Invoices" },
                    { key: "showPaymentInstructions" as const, label: "Show Bank / Payment Instructions" },
                    { key: "showAmountInWords" as const, label: "Show Amount in Words" },
                    { key: "showWatermark" as const, label: "Show Paid / Unpaid / Draft / Void Watermark" },
                    { key: "showSignatory" as const, label: "Show Authorized Signatory" },
                    { key: "showSku" as const, label: "Show Item SKU" },
                  ].map((toggle) => (
                    <label
                      key={toggle.key}
                      className="flex items-center gap-2.5 p-2.5 rounded-lg border border-neutral-200 dark:border-neutral-800 text-xs cursor-pointer hover:bg-neutral-50 dark:hover:bg-neutral-900/50"
                    >
                      <input
                        type="checkbox"
                        checked={Boolean(designState[toggle.key])}
                        onChange={(e) => updateDesign(toggle.key, e.target.checked)}
                        className="rounded border-neutral-300 text-emerald-600 focus:ring-emerald-500"
                      />
                      <span className="text-foreground">{toggle.label}</span>
                    </label>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Save Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#F0F0F2] dark:border-[#202326]">
            <div>
              {saveSuccess && (
                <div className="flex items-center gap-1.5 text-xs text-emerald-600 dark:text-emerald-400 font-medium">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{saveSuccess}</span>
                </div>
              )}
              {saveError && (
                <div className="flex items-center gap-1.5 text-xs text-red-600 dark:text-red-400 font-medium">
                  <AlertCircle className="w-4 h-4" />
                  <span>{saveError}</span>
                </div>
              )}
            </div>
            <Button
              type="submit"
              variant="primary"
              disabled={mutation.isPending}
              className="cursor-pointer"
            >
              {mutation.isPending ? "Saving..." : "Save Invoice Settings"}
            </Button>
          </div>
        </form>

        {/* Right: Sticky Live Preview */}
        <div className="xl:col-span-5 space-y-2 xl:sticky xl:top-4">
          <div className="flex items-center justify-between text-xs text-muted-foreground px-1">
            <span className="flex items-center gap-1.5 font-medium text-foreground">
              <Eye className="w-3.5 h-3.5" />
              Live Invoice Preview
            </span>
            <span className="font-mono text-[11px]">{designState.paperSize}</span>
          </div>
          <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-100/70 dark:bg-neutral-950/60 p-3 overflow-hidden">
            <div className="origin-top-left scale-[0.54] sm:scale-[0.62] xl:scale-[0.42] w-[185%] sm:w-[161%] xl:w-[238%] -mb-[44%] sm:-mb-[36%] xl:-mb-[58%] pointer-events-none select-none">
              <InvoiceDocumentView
                invoice={previewInvoice}
                businessInfo={previewProps.businessInfo}
                paymentInstructions={previewProps.paymentInstructions}
                design={previewProps.design}
              />
            </div>
          </div>
        </div>
      </div>
    </Card>
  );
};
