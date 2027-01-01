"use client";

/**
 * Commercial Invoice Document Presentation Component.
 * 
 * Provenance:
 * Adapted from `piratuks/invoice-builder` (`src/renderer/pages/invoices/Preview/`).
 * Commit: 6a7a3327343940038e96509cdf0e8b3a64af8fee
 * 
 * Reused & adapted presentation concepts:
 * - `HeaderInfo.tsx`: Document header with organization details, document title, and invoice metadata.
 * - `ClientInfo.tsx`: Structured customer billing & shipping snapshots.
 * - `ItemsInfo.tsx`: Itemized tabular line layout with line numbers, SKU, quantity, price, discounts, taxes, and totals.
 * - `FinancialInfo.tsx`: Clear totals rollup (Subtotal, Discount, Net, Tax, Grand Total, Paid, Balance Due).
 * - `PaymentInfo.tsx`: Bank instructions & UPI/electronic transfer details block.
 * - `WatermarkPaidInfo.tsx`: Diagonal translucent "PAID" stamp across the document body.
 * - `NotesInfo.tsx` & `SignatureInfo.tsx`: Formal notes, terms, and authorized signatory area.
 * 
 * Rewritten for NIWA:
 * Consumes NIWA's server-authoritative `InvoiceItem` DTO directly.
 * Built with Tailwind CSS and Next.js 15 client components with embedded `@media print` styles.
 * 
 * Attribution:
 * Portions adapted from `invoice-builder` under MIT License:
 * Copyright (c) 2025 Evaldas L.
 */

import React, { useEffect, useState } from "react";
import QRCode from "qrcode";
import {
  InvoiceDesignConfig,
  InvoiceItem,
  getInvoicePrimaryId,
  getInvoiceSecondaryId,
  getLaundryLineClothCount,
} from "lib/api/sales-api";
import { formatCurrency } from "lib/utils/format-currency";
import { Building2, User } from "lucide-react";

export interface BusinessInfo {
  name?: string;
  shortName?: string;
  address?: string;
  email?: string;
  phone?: string;
  taxId?: string;
  website?: string;
  logoUrl?: string;
  documentTitle?: string;
  taxLabel?: string;
  signatoryLabel?: string;
  signatureUrl?: string;
}

export interface PaymentInstructions {
  bankName?: string;
  accountHolder?: string;
  accountNumber?: string;
  routingOrIfsc?: string;
  swiftBic?: string;
  upiId?: string;
  notes?: string;
}

export interface InvoiceDocumentViewProps {
  invoice: InvoiceItem;
  businessInfo?: BusinessInfo;
  paymentInstructions?: PaymentInstructions;
  design?: InvoiceDesignConfig;
  showWatermark?: boolean;
  className?: string;
}

function numberToWords(num: number): string {
  if (!Number.isFinite(num) || num < 0) return "";
  const whole = Math.floor(num);
  if (whole === 0) return "Zero";

  const ones = [
    "", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine",
    "Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen",
    "Seventeen", "Eighteen", "Nineteen",
  ];
  const tens = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];

  const twoDigits = (n: number): string => {
    if (n < 20) return ones[n];
    return `${tens[Math.floor(n / 10)]}${n % 10 ? ` ${ones[n % 10]}` : ""}`;
  };

  const threeDigits = (n: number): string => {
    if (n < 100) return twoDigits(n);
    return `${ones[Math.floor(n / 100)]} Hundred${n % 100 ? ` ${twoDigits(n % 100)}` : ""}`;
  };

  const parts: string[] = [];
  let rem = whole;
  if (rem >= 10000000) {
    parts.push(`${threeDigits(Math.floor(rem / 10000000))} Crore`);
    rem %= 10000000;
  }
  if (rem >= 100000) {
    parts.push(`${twoDigits(Math.floor(rem / 100000))} Lakh`);
    rem %= 100000;
  }
  if (rem >= 1000) {
    parts.push(`${twoDigits(Math.floor(rem / 1000))} Thousand`);
    rem %= 1000;
  }
  if (rem > 0) {
    parts.push(threeDigits(rem));
  }
  return parts.join(" ");
}

function formatAmountInWords(amount: number, currency: string): string {
  const whole = Math.floor(Math.max(0, amount));
  const paise = Math.round((Math.max(0, amount) - whole) * 100);
  const currencyLabel = currency === "INR" ? "Rupees" : currency;
  const subLabel = currency === "INR" ? "Paise" : "Cents";
  const wholeWords = numberToWords(whole);
  if (!wholeWords) return "";
  if (paise > 0) {
    return `${currencyLabel} ${wholeWords} and ${numberToWords(paise)} ${subLabel} Only`;
  }
  return `${currencyLabel} ${wholeWords} Only`;
}

function formatInvoiceDate(dateStr?: string | null): string {
  if (!dateStr) return "Upon Receipt";
  return new Date(dateStr).toLocaleDateString("en-IN", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

export function getInvoiceWatermarkLabel(invoice: Pick<InvoiceItem, "status" | "paymentStatus">): "VOID" | "PAID" | "DRAFT" | "UNPAID" | null {
  if (invoice.status === "VOID") return "VOID";
  if (invoice.paymentStatus === "PAID") return "PAID";
  if (invoice.status === "DRAFT") return "DRAFT";
  if (invoice.paymentStatus === "UNPAID") return "UNPAID";
  return null;
}

export function InvoiceDocumentView({
  invoice,
  businessInfo,
  paymentInstructions,
  design,
  showWatermark = true,
  className = "",
}: InvoiceDocumentViewProps) {
  const isPaid = invoice.paymentStatus === "PAID";
  const isVoid = invoice.status === "VOID";
  const isDraft = invoice.status === "DRAFT";
  const primaryId = getInvoicePrimaryId(invoice);
  const secondaryInvoiceId = getInvoiceSecondaryId(invoice);

  const accentColor = /^#[0-9A-Fa-f]{6}$/.test(design?.accentColor || "")
    ? design!.accentColor!
    : "#059669";
  const paperSize = design?.paperSize === "LETTER" ? "letter" : "A4";
  const effectiveWatermark = (design?.showWatermark ?? true) && showWatermark;
  const watermarkLabel = effectiveWatermark ? getInvoiceWatermarkLabel(invoice) : null;
  const watermarkStyle =
    watermarkLabel === "VOID"
      ? "border-rose-600/30 text-rose-600/30 print:border-rose-700/40 print:text-rose-700/40"
      : watermarkLabel === "PAID"
      ? "border-emerald-600/30 text-emerald-600/30 print:border-emerald-700/40 print:text-emerald-700/40"
      : watermarkLabel === "UNPAID"
      ? "border-amber-600/30 text-amber-600/30 print:border-amber-700/40 print:text-amber-700/40"
      : "border-neutral-500/30 text-neutral-500/30 print:border-neutral-600/40 print:text-neutral-600/40";
  const showAmountInWords = design?.showAmountInWords ?? true;
  const showPaymentInstructions = design?.showPaymentInstructions ?? true;
  const showSignatory = design?.showSignatory ?? true;
  const showSku = design?.showSku ?? true;
  const showUpiQr = design?.showUpiQr ?? true;
  const showTaxBreakdown = design?.showTaxBreakdown ?? true;

  const hasPaymentDetails = Boolean(
    paymentInstructions?.bankName ||
      paymentInstructions?.accountHolder ||
      paymentInstructions?.accountNumber ||
      paymentInstructions?.routingOrIfsc ||
      paymentInstructions?.swiftBic ||
      paymentInstructions?.upiId ||
      paymentInstructions?.notes
  );

  const showPrevDue =
    Boolean(invoice.showPreviousDue) &&
    !isVoid &&
    typeof invoice.previousDueAmount === "number" &&
    invoice.previousDueAmount > 0;
  const prevDueAmount = showPrevDue ? Number(invoice.previousDueAmount!.toFixed(2)) : 0;
  const combinedPayable = showPrevDue
    ? Number((invoice.balanceDue + prevDueAmount).toFixed(2))
    : invoice.balanceDue;

  const [upiQrDataUrl, setUpiQrDataUrl] = useState<string | null>(null);
  const shouldRenderUpiQr =
    showUpiQr &&
    !isVoid &&
    combinedPayable > 0 &&
    Boolean(paymentInstructions?.upiId?.trim());

  useEffect(() => {
    if (!shouldRenderUpiQr || !paymentInstructions?.upiId) {
      setUpiQrDataUrl(null);
      return;
    }
    const params = new URLSearchParams({
      pa: paymentInstructions.upiId.trim(),
      pn: (businessInfo?.name || "Merchant").slice(0, 50),
      am: combinedPayable.toFixed(2),
      cu: invoice.currency || "INR",
      tn: `Invoice ${primaryId}`,
    });
    const upiUri = `upi://pay?${params.toString()}`;
    let active = true;
    QRCode.toDataURL(upiUri, { width: 120, margin: 1 })
      .then((url) => {
        if (active) setUpiQrDataUrl(url);
      })
      .catch(() => {
        if (active) setUpiQrDataUrl(null);
      });
    return () => {
      active = false;
    };
  }, [shouldRenderUpiQr, paymentInstructions?.upiId, businessInfo?.name, combinedPayable, invoice.currency, primaryId]);

  const documentTitle = isVoid
    ? "Void Invoice"
    : isDraft
    ? "Draft Invoice"
    : businessInfo?.documentTitle?.trim() || (businessInfo?.taxId ? "Tax Invoice" : "Invoice");

  const taxLabel = businessInfo?.taxLabel?.trim() || "GSTIN / Tax ID";
  const signatoryLabel = businessInfo?.signatoryLabel?.trim() || "Authorized Signatory";

  const amountInWords = formatAmountInWords(invoice.grandTotal, invoice.currency);
  const clothSummary =
    invoice.laundryClothSummary && invoice.laundryClothSummary.totalCloths > 0
      ? invoice.laundryClothSummary
      : null;

  return (
    <div
      id="invoice-printable-document"
      style={{ borderTopColor: accentColor }}
      className={`relative bg-white text-neutral-900 font-sans p-8 sm:p-12 max-w-4xl mx-auto shadow-lg border border-neutral-200 border-t-4 print:shadow-none print:border-x-0 print:border-b-0 print:border-t-4 print:p-0 print:m-0 print:max-w-none print:w-full print:bg-white print:text-black ${className}`}
    >
      {/* Dynamic Watermark Stamp (Adapted from WatermarkPaidInfo.tsx) */}
      {watermarkLabel && (
        <div
          aria-hidden="true"
          className="pointer-events-none select-none absolute inset-0 flex items-center justify-center overflow-hidden z-10 print:z-10"
        >
          <div
            className={`transform -rotate-12 border-8 font-black text-7xl sm:text-8xl tracking-widest px-12 py-4 rounded-3xl uppercase font-mono ${watermarkStyle}`}
          >
            {watermarkLabel}
          </div>
        </div>
      )}

      {/* Header Row: Business Details & Document Title */}
      <div className="flex flex-col sm:flex-row justify-between items-start gap-6 border-b border-neutral-200 pb-8">
        <div className="space-y-1.5 max-w-sm">
          {businessInfo?.logoUrl ? (
            <div className="flex flex-col items-start gap-1.5">
              <img
                src={businessInfo.logoUrl}
                alt={businessInfo.name || "Business logo"}
                crossOrigin="anonymous"
                className="h-16 max-w-[220px] sm:max-w-[240px] object-contain object-left"
              />
              {businessInfo?.name && (
                <h1 className="text-sm font-bold tracking-tight text-neutral-900">
                  {businessInfo.name}
                </h1>
              )}
            </div>
          ) : (
            <div className="flex items-center gap-2.5">
              <div
                style={{ backgroundColor: accentColor }}
                className="w-8 h-8 rounded-lg text-white font-bold flex items-center justify-center text-sm shadow-sm shrink-0"
              >
                {businessInfo?.shortName ||
                  (businessInfo?.name
                    ? businessInfo.name.substring(0, 2).toUpperCase()
                    : "NW")}
              </div>
              {businessInfo?.name && (
                <h1 className="text-xl font-bold tracking-tight text-neutral-900">
                  {businessInfo.name}
                </h1>
              )}
            </div>
          )}
          {businessInfo?.address && (
            <p className="text-xs text-neutral-500 leading-relaxed whitespace-pre-line">
              {businessInfo.address}
            </p>
          )}
          {(businessInfo?.email || businessInfo?.phone) && (
            <p className="text-xs text-neutral-500">
              {[businessInfo.email, businessInfo.phone].filter(Boolean).join(" • ")}
            </p>
          )}
          {businessInfo?.website && (
            <p className="text-xs text-neutral-500">{businessInfo.website}</p>
          )}
          {businessInfo?.taxId && (
            <p className="text-[11px] text-neutral-600 font-mono">
              {taxLabel}: {businessInfo.taxId}
            </p>
          )}
        </div>

        <div className="text-left sm:text-right space-y-1">
          <div className="text-2xl sm:text-3xl font-extrabold tracking-tight text-neutral-900 uppercase">
            {documentTitle}
          </div>
          <div style={{ color: accentColor }} className="font-mono text-base font-bold">
            {primaryId}
          </div>
          {secondaryInvoiceId && (
            <div className="font-mono text-[11px] text-neutral-500">
              Invoice No: {secondaryInvoiceId}
            </div>
          )}

          <div className="pt-2 flex flex-wrap sm:justify-end gap-1.5">
            {/* Status Badge */}
            <span
              className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-semibold uppercase tracking-wider ${
                invoice.status === "ISSUED"
                  ? "bg-emerald-100 text-emerald-800"
                  : invoice.status === "DRAFT"
                  ? "bg-neutral-100 text-neutral-700"
                  : "bg-rose-100 text-rose-800"
              }`}
            >
              {invoice.status}
            </span>

            {/* Payment Badge */}
            <span
              className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-semibold uppercase tracking-wider ${
                invoice.paymentStatus === "PAID"
                  ? "bg-emerald-100 text-emerald-800"
                  : invoice.paymentStatus === "PARTIAL"
                  ? "bg-amber-100 text-amber-800"
                  : "bg-neutral-100 text-neutral-700"
              }`}
            >
              {invoice.paymentStatus}
            </span>
          </div>
        </div>
      </div>

      {/* Document Dates & Customer Details Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-8 py-6 border-b border-neutral-200 text-xs">
        {/* Bill To / Customer Snapshot */}
        <div className="space-y-1.5">
          <span className="font-semibold uppercase tracking-wider text-neutral-400 text-[11px]">
            Bill To / Client
          </span>
          <div className="font-bold text-sm text-neutral-900 flex items-center gap-1.5">
            {invoice.customer.customerType === "PERSON" ? (
              <User className="w-3.5 h-3.5 text-neutral-400" />
            ) : (
              <Building2 className="w-3.5 h-3.5 text-neutral-400" />
            )}
            {invoice.customer.displayName}
          </div>
          {invoice.customer.email && (
            <p className="text-neutral-600">Email: {invoice.customer.email}</p>
          )}
          {invoice.customer.phone && (
            <p className="text-neutral-600">Phone: {invoice.customer.phone}</p>
          )}
          {invoice.customer.billingAddress && (
            <p className="text-neutral-600 whitespace-pre-line">
              Billing Address: {invoice.customer.billingAddress}
            </p>
          )}
          {invoice.customer.shippingAddress &&
            invoice.customer.shippingAddress !== invoice.customer.billingAddress && (
              <p className="text-neutral-500 whitespace-pre-line pt-1">
                Ship To: {invoice.customer.shippingAddress}
              </p>
            )}
        </div>

        {/* Dates & Reference Details */}
        <div className="sm:flex sm:justify-end">
          <dl className="grid grid-cols-2 gap-x-6 gap-y-2 text-xs sm:text-right min-w-[230px]">
            <dt className="font-semibold uppercase tracking-wider text-neutral-400 text-[11px]">
              Issue Date
            </dt>
            <dd className="font-medium text-neutral-800">
              {formatInvoiceDate(invoice.issuedAt || invoice.createdAt)}
            </dd>

            {invoice.promisedReturnAt && (
              <>
                <dt className="font-semibold uppercase tracking-wider text-neutral-400 text-[11px]">
                  Return Date
                </dt>
                <dd className="font-medium text-neutral-800">
                  {formatInvoiceDate(invoice.promisedReturnAt)}
                </dd>
              </>
            )}

            {(!invoice.promisedReturnAt || invoice.dueDate) && (
              <>
                <dt className="font-semibold uppercase tracking-wider text-neutral-400 text-[11px]">
                  Due Date
                </dt>
                <dd className="font-medium text-neutral-800">
                  {formatInvoiceDate(invoice.dueDate)}
                </dd>
              </>
            )}

            {invoice.salesOrderId && (
              <>
                <dt className="font-semibold uppercase tracking-wider text-neutral-400 text-[11px]">
                  Order Ref
                </dt>
                <dd className="font-mono text-neutral-700">
                  {typeof invoice.salesOrderId === "object" && invoice.salesOrderId !== null
                    ? (invoice.salesOrderId as any).orderId || "Order Reference"
                    : "Sales Order"}
                </dd>
              </>
            )}

            <dt className="font-semibold uppercase tracking-wider text-neutral-400 text-[11px]">
              Currency
            </dt>
            <dd className="font-mono font-bold text-neutral-800">{invoice.currency}</dd>
          </dl>
        </div>
      </div>

      {/* Itemized Table (Adapted from ItemsInfo.tsx) */}
      <div className="py-6">
        <table className="w-full text-left text-xs border-collapse">
          <thead>
            <tr
              style={{ borderBottomColor: accentColor }}
              className="bg-neutral-50 border-t border-neutral-300 border-b-2 text-neutral-600 uppercase tracking-wider text-[11px]"
            >
              <th className="py-2.5 px-2 w-8 text-center">#</th>
              <th className="py-2.5 px-3">Item Description</th>
              <th className="py-2.5 px-2 text-right w-16">Qty</th>
              {clothSummary && (
                <th className="py-2.5 px-2 text-right w-24">Clothes (Pcs)</th>
              )}
              <th className="py-2.5 px-3 text-right w-24">Unit Price</th>
              <th className="py-2.5 px-2 text-right w-20">Discount</th>
              <th className="py-2.5 px-2 text-right w-16">Tax</th>
              <th className="py-2.5 px-3 text-right w-28">Amount</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-200">
            {invoice.lines.map((line, index) => (
              <tr key={line._id || index} className="break-inside-avoid">
                <td className="py-3 px-2 text-center text-neutral-400">{index + 1}</td>
                <td className="py-3 px-3">
                  <div className="font-semibold text-neutral-900 text-xs">
                    {line.variantName || line.productName}
                  </div>
                  {line.variantName && line.productName && line.productName !== line.variantName && (
                    <div className="text-[11px] text-neutral-500">{line.productName}</div>
                  )}
                  {showSku && line.sku && (
                    <div className="text-[10px] font-mono text-neutral-400">SKU: {line.sku}</div>
                  )}
                </td>
                <td className="py-3 px-2 text-right font-medium text-neutral-800 tabular-nums">
                  {line.quantity} {line.unitCode || ""}
                </td>
                {clothSummary && (
                  <td className="py-3 px-2 text-right font-medium text-neutral-800 tabular-nums">
                    {(() => {
                      const count = getLaundryLineClothCount(line, clothSummary);
                      return count !== null ? `${count} pcs` : <span className="text-neutral-400">—</span>;
                    })()}
                  </td>
                )}
                <td className="py-3 px-3 text-right font-mono text-neutral-700 tabular-nums">
                  {formatCurrency(line.unitPrice, invoice.currency)}
                </td>
                <td className="py-3 px-2 text-right text-neutral-600 tabular-nums">
                  {line.discountAmount && line.discountAmount > 0
                    ? `-${formatCurrency(line.discountAmount, invoice.currency)}`
                    : line.discountValue
                    ? `${line.discountValue}%`
                    : "—"}
                </td>
                <td className="py-3 px-2 text-right text-neutral-600 tabular-nums">
                  {line.taxRatePercent ? (
                    <div>
                      <div>{line.taxRatePercent}%</div>
                      {line.taxAmount > 0 && (
                        <div className="text-[10px] font-mono text-neutral-400">
                          {formatCurrency(line.taxAmount, invoice.currency)}
                        </div>
                      )}
                    </div>
                  ) : line.taxAmount > 0 ? (
                    <span className="font-mono">{formatCurrency(line.taxAmount, invoice.currency)}</span>
                  ) : (
                    "—"
                  )}
                </td>
                <td className="py-3 px-3 text-right font-mono font-semibold text-neutral-900 tabular-nums">
                  {formatCurrency(line.lineTotal, invoice.currency)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {clothSummary && (
        <div className="mb-4 px-4 py-3 rounded-lg border border-neutral-200 bg-neutral-50 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs break-inside-avoid print:bg-white print:border-neutral-300">
          <div className="space-y-0.5">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-neutral-500">
              Clothes Summary
            </div>
            <div className="text-neutral-700 flex flex-wrap gap-x-4 gap-y-1">
              {clothSummary.byService.map((svc) => (
                <span key={svc.code}>
                  {svc.label}: <span className="font-semibold text-neutral-900">{svc.clothCount} pcs</span>
                </span>
              ))}
            </div>
          </div>
          <div className="text-sm font-bold text-neutral-900 whitespace-nowrap tabular-nums">
            Total Clothes: {clothSummary.totalCloths} pcs
          </div>
        </div>
      )}

      {/* Financial Breakdown & Summary (Adapted from FinancialInfo.tsx) */}
      <div className="border-t-2 border-neutral-200 pt-4 flex flex-col sm:flex-row justify-between items-start gap-6 break-inside-avoid">
        {/* Payment instructions & Bank Details (Left Column) */}
        {showPaymentInstructions ? (
        <div className="w-full sm:w-1/2 space-y-3 text-xs bg-neutral-50 p-4 rounded-xl border border-neutral-200/80 print:bg-white print:border-neutral-300">
          <div className="font-semibold uppercase tracking-wider text-neutral-500 text-[11px]">
            Payment Instructions
          </div>
          {hasPaymentDetails ? (
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1 text-neutral-700 flex-1">
                {paymentInstructions?.bankName && (
                  <div>
                    <span className="text-neutral-500">Bank:</span>{" "}
                    <span className="font-medium">{paymentInstructions.bankName}</span>
                  </div>
                )}
                {paymentInstructions?.accountHolder && (
                  <div>
                    <span className="text-neutral-500">Account Name:</span>{" "}
                    <span className="font-medium">{paymentInstructions.accountHolder}</span>
                  </div>
                )}
                {paymentInstructions?.accountNumber && (
                  <div>
                    <span className="text-neutral-500">Account #:</span>{" "}
                    <span className="font-mono font-medium">{paymentInstructions.accountNumber}</span>
                  </div>
                )}
                {paymentInstructions?.routingOrIfsc && (
                  <div>
                    <span className="text-neutral-500">IFSC / Routing:</span>{" "}
                    <span className="font-mono">{paymentInstructions.routingOrIfsc}</span>
                  </div>
                )}
                {paymentInstructions?.swiftBic && (
                  <div>
                    <span className="text-neutral-500">SWIFT / BIC:</span>{" "}
                    <span className="font-mono">{paymentInstructions.swiftBic}</span>
                  </div>
                )}
                {paymentInstructions?.upiId && (
                  <div>
                    <span className="text-neutral-500">UPI ID:</span>{" "}
                    <span style={{ color: accentColor }} className="font-mono font-medium">
                      {paymentInstructions.upiId}
                    </span>
                  </div>
                )}
                {paymentInstructions?.notes && (
                  <p className="text-[11px] text-neutral-500 italic pt-1 border-t border-neutral-200">
                    {paymentInstructions.notes}
                  </p>
                )}
              </div>
              {upiQrDataUrl && (
                <div className="shrink-0 text-center space-y-1">
                  <img
                    src={upiQrDataUrl}
                    alt="UPI Payment QR"
                    className="w-20 h-20 rounded border border-neutral-200 bg-white p-0.5"
                  />
                  <div className="text-[9px] font-semibold uppercase tracking-wider text-neutral-500">
                    Scan to Pay
                  </div>
                </div>
              )}
            </div>
          ) : isPaid ? (
            <div className="text-emerald-700 font-medium py-1 text-xs">
              Paid in full ({formatCurrency(invoice.paidAmount, invoice.currency)} received).
            </div>
          ) : (
            <div className="text-neutral-500 py-1 text-xs">
              Please reference <span className="font-mono font-semibold">{primaryId}</span> when making payment.
              {secondaryInvoiceId && (
                <span className="ml-1 text-neutral-400">(Invoice No: {secondaryInvoiceId})</span>
              )}
            </div>
          )}
        </div>
        ) : (
          <div className="hidden sm:block sm:w-1/2" />
        )}

        {/* Financial Rollup (Right Column) */}
        <div className="w-full sm:w-5/12 space-y-1.5 text-xs tabular-nums">
          <div className="flex justify-between py-1 text-neutral-600">
            <span>Subtotal:</span>
            <span className="font-mono font-medium">{formatCurrency(invoice.subtotal, invoice.currency)}</span>
          </div>

          {invoice.discountAmount > 0 && (
            <div className="py-1 text-emerald-600">
              <div className="flex justify-between">
                <span>
                  {invoice.discountType === "PERCENT" && (invoice.discountValue ?? 0) > 0
                    ? `Discount (${invoice.discountValue}%):`
                    : "Total Discount:"}
                </span>
                <span className="font-mono font-medium">-{formatCurrency(invoice.discountAmount, invoice.currency)}</span>
              </div>
              {invoice.discountReason && (
                <div className="text-[10px] text-neutral-500 text-right">{invoice.discountReason}</div>
              )}
            </div>
          )}

          <div className="flex justify-between py-1 text-neutral-600">
            <span>Net Taxable:</span>
            <span className="font-mono font-medium">{formatCurrency(invoice.netAmount, invoice.currency)}</span>
          </div>

          {showTaxBreakdown && invoice.taxBreakdown && invoice.taxBreakdown.length > 0 ? (
            invoice.taxBreakdown.map((tax, idx) => (
              <div key={`${tax.taxType}-${idx}`} className="flex justify-between py-0.5 text-neutral-600">
                <span>
                  {tax.taxType}
                  {tax.ratePercent > 0 ? ` (${tax.ratePercent}%)` : ""}:
                </span>
                <span className="font-mono font-medium">+{formatCurrency(tax.amount, invoice.currency)}</span>
              </div>
            ))
          ) : (
            invoice.taxAmount > 0 && (
              <div className="flex justify-between py-1 text-neutral-600">
                <span>Tax Total:</span>
                <span className="font-mono font-medium">+{formatCurrency(invoice.taxAmount, invoice.currency)}</span>
              </div>
            )
          )}

          <div className="flex justify-between py-2 border-t-2 border-neutral-300 text-sm font-bold text-neutral-900">
            <span>Grand Total:</span>
            <span className="font-mono text-base text-neutral-900">
              {formatCurrency(invoice.grandTotal, invoice.currency)}
            </span>
          </div>

          <div className="flex justify-between py-1 text-neutral-500 text-[11px]">
            <span>Amount Paid:</span>
            <span className="font-mono">{formatCurrency(invoice.paidAmount, invoice.currency)}</span>
          </div>

          <div
            className={`flex justify-between py-2 px-3 rounded-lg border font-bold text-sm ${
              invoice.balanceDue > 0
                ? "bg-amber-50 text-amber-900 border-amber-200 print:bg-white print:border-neutral-300 print:text-black"
                : "bg-emerald-50 text-emerald-900 border-emerald-200 print:bg-white print:border-neutral-300 print:text-black"
            }`}
          >
            <span>Balance Due:</span>
            <span className="font-mono text-base">{formatCurrency(invoice.balanceDue, invoice.currency)}</span>
          </div>

          {showPrevDue && (
            <div className="rounded-lg border border-amber-200 bg-amber-50/70 px-3 py-2 text-xs text-amber-900 space-y-1.5 print:bg-white print:border-neutral-300 print:text-black">
              <div className="flex justify-between">
                <span>
                  Old Due
                  {invoice.previousDueAsOf
                    ? ` (as of ${new Date(invoice.previousDueAsOf).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })})`
                    : ""}
                  :
                </span>
                <span className="font-mono font-medium">{formatCurrency(prevDueAmount, invoice.currency)}</span>
              </div>
              <div className="flex justify-between pt-1 border-t border-amber-200 font-bold text-sm text-amber-950 print:text-black">
                <span>Total to Pay:</span>
                <span className="font-mono text-base">{formatCurrency(combinedPayable, invoice.currency)}</span>
              </div>
            </div>
          )}

          {showAmountInWords && amountInWords && (
            <div className="pt-1.5 text-[11px] text-neutral-600 text-right">
              <span className="text-neutral-400 uppercase tracking-wider text-[10px]">Amount in Words: </span>
              <span className="font-medium italic">{amountInWords}</span>
            </div>
          )}
        </div>
      </div>

      {/* Commercial Terms & Authorized Signatory */}
      <div className="pt-8 border-t border-neutral-200 mt-6 grid grid-cols-1 sm:grid-cols-2 gap-8 text-xs break-inside-avoid">
        <div>
          {invoice.notes ? (
            <div className="space-y-1">
              <span className="font-semibold uppercase tracking-wider text-neutral-400 text-[11px]">
                Notes & Terms
              </span>
              <p className="text-neutral-600 whitespace-pre-line leading-relaxed">
                {invoice.notes}
              </p>
            </div>
          ) : (
            <div className="space-y-1 text-neutral-400 text-[11px]">
              <span className="font-semibold uppercase tracking-wider text-neutral-400">Terms</span>
              <p>Standard commercial invoice terms apply. Thank you for your business.</p>
            </div>
          )}
        </div>

        {showSignatory && (
          <div className="sm:text-right flex flex-col justify-end items-start sm:items-end">
            {businessInfo?.signatureUrl ? (
              <img
                src={businessInfo.signatureUrl}
                alt={signatoryLabel}
                crossOrigin="anonymous"
                className="h-10 max-w-[140px] object-contain mb-1"
              />
            ) : (
              <div
                style={{ borderBottomColor: accentColor }}
                className="w-48 border-b border-neutral-400 pb-1 mb-1 text-center"
              />
            )}
            <p className="font-semibold text-neutral-800 text-[11px]">{signatoryLabel}</p>
            <p className="text-neutral-400 text-[10px]">{businessInfo?.name || ""}</p>
          </div>
        )}
      </div>

      {/* Global CSS for Print Mode */}
      <style jsx global>{`
        @media print {
          html,
          body {
            background-color: white !important;
            color: black !important;
            margin: 0 !important;
            padding: 0 !important;
            overflow: visible !important;
          }
          body * {
            visibility: hidden !important;
          }
          #invoice-printable-document,
          #invoice-printable-document * {
            visibility: visible !important;
          }
          /* Document container styles for print */
          #invoice-printable-document {
            position: absolute !important;
            left: 0 !important;
            top: 0 !important;
            max-width: 100% !important;
            width: 100% !important;
            margin: 0 !important;
            padding: 12mm 14mm !important;
            box-shadow: none !important;
            background: white !important;
            color: black !important;
            print-color-adjust: exact !important;
            -webkit-print-color-adjust: exact !important;
          }
          @page {
            size: ${paperSize};
            margin: 0;
          }
        }
      `}</style>
    </div>
  );
}
