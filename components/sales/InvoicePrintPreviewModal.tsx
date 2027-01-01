"use client";

/**
 * Invoice Print & Preview Modal Component.
 * 
 * Provenance:
 * Adapted from `piratuks/invoice-builder` (`src/renderer/pages/invoices/Preview/PreviewCore.tsx` & `useExportPdf.tsx`).
 * Commit: 6a7a3327343940038e96509cdf0e8b3a64af8fee
 * 
 * Features:
 * - Full-screen interactive invoice document modal.
 * - Browser-native high-fidelity print triggering (`window.print()`).
 * - Contextual lifecycle action buttons (Issue Invoice for DRAFT, Record Payment for unpaid ISSUED).
 * - Automatic stripping of interactive modal UI during print mode (`.no-print` classes and `@media print` rules).
 * 
 * Attribution:
 * Portions adapted from `invoice-builder` under MIT License:
 * Copyright (c) 2025 Evaldas L.
 */

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  BillDiscountInput,
  InvoiceDesignConfig,
  InvoiceItem,
  getInvoicePrimaryId,
  reviseInvoiceDiscount,
  updateInvoice,
} from "lib/api/sales-api";
import type { BusinessInfo, PaymentInstructions } from "./InvoiceDocumentView";
import { BillDiscountControl } from "./BillDiscountControl";
import { Printer, X, CreditCard, CheckCircle2, Download, Tag, ExternalLink, RefreshCw } from "lucide-react";
import { apiClient } from "lib/api/api-client";

export interface InvoicePrintPreviewModalProps {
  invoice: InvoiceItem | null;
  isOpen: boolean;
  onClose: () => void;
  onIssueInvoice?: (invoiceId: string) => void;
  onRecordPayment?: (invoice: InvoiceItem) => void;
  onInvoiceUpdated?: (updated: InvoiceItem) => void;
  isIssuing?: boolean;
  businessInfo?: BusinessInfo;
  paymentInstructions?: PaymentInstructions;
  design?: InvoiceDesignConfig;
}

export function InvoicePrintPreviewModal({
  invoice,
  isOpen,
  onClose,
  onIssueInvoice,
  onRecordPayment,
  onInvoiceUpdated,
  isIssuing = false,
}: InvoicePrintPreviewModalProps) {
  const [isDownloadingPdf, setIsDownloadingPdf] = useState(false);
  const [pdfBlobUrl, setPdfBlobUrl] = useState<string | null>(null);
  const [isLoadingPdf, setIsLoadingPdf] = useState(false);
  const [pdfError, setPdfError] = useState("");
  const pdfIframeRef = useRef<HTMLIFrameElement>(null);
  const activeBlobUrlRef = useRef<string | null>(null);
  const [whatsappFeedback, setWhatsappFeedback] = useState("");
  const [isSendingWhatsApp, setIsSendingWhatsApp] = useState(false);
  const [localInvoice, setLocalInvoice] = useState<InvoiceItem | null>(invoice);
  const [showDiscountEditor, setShowDiscountEditor] = useState(false);
  const [discountInput, setDiscountInput] = useState<BillDiscountInput | null>(null);
  const [discountReason, setDiscountReason] = useState("");
  const [isSavingDiscount, setIsSavingDiscount] = useState(false);
  const [discountError, setDiscountError] = useState("");

  useEffect(() => {
    setLocalInvoice(invoice);
    setShowDiscountEditor(false);
    setDiscountError("");
    if (invoice) {
      setDiscountInput(
        invoice.discountType && (invoice.discountValue ?? 0) > 0
          ? { type: invoice.discountType, value: invoice.discountValue ?? 0 }
          : null
      );
      setDiscountReason(invoice.discountReason || "");
    }
  }, [invoice]);
  useEffect(() => {
    setWhatsappFeedback("");
    if (!isOpen || localInvoice?.status !== "ISSUED") return;
    let cancelled = false;
    const refresh = async () => {
      try {
        const { data } = await apiClient.get(`/invoices/${localInvoice._id}/whatsapp`);
        if (cancelled || !data.delivery) return;
        setWhatsappFeedback(data.delivery.lastError || (data.delivery.status === "sent" ? "PDF sent to WhatsApp. Check sent messages for delivery status." : ["cancelled", "paused", "failed"].includes(data.delivery.status) ? `Invoice sending is ${data.delivery.status}.` : "Invoice PDF is waiting to be sent."));
      } catch { /* Keep the last known delivery status if a refresh fails. */ }
    };
    void refresh();
    const timer = window.setInterval(refresh, 5000);
    return () => { cancelled = true; window.clearInterval(timer); };
  }, [isOpen, localInvoice?._id, localInvoice?.status]);
  const loadPdfPreview = useCallback(async (invoiceId: string, signal?: AbortSignal) => {
    setIsLoadingPdf(true);
    setPdfError("");
    try {
      const { data } = await apiClient.get(`/invoices/${invoiceId}/pdf`, {
        responseType: "blob",
        signal,
      });
      if (signal?.aborted) return;
      const nextUrl = window.URL.createObjectURL(new Blob([data], { type: "application/pdf" }));
      if (activeBlobUrlRef.current) window.URL.revokeObjectURL(activeBlobUrlRef.current);
      activeBlobUrlRef.current = nextUrl;
      setPdfBlobUrl(nextUrl);
    } catch (err: any) {
      if (signal?.aborted || err?.code === "ERR_CANCELED") return;
      setPdfError("Could not load this bill PDF. Please try again.");
    } finally {
      if (!signal?.aborted) setIsLoadingPdf(false);
    }
  }, []);

  useEffect(() => {
    if (!isOpen || !localInvoice?._id) {
      if (activeBlobUrlRef.current) {
        window.URL.revokeObjectURL(activeBlobUrlRef.current);
        activeBlobUrlRef.current = null;
      }
      setPdfBlobUrl(null);
      setPdfError("");
      setIsLoadingPdf(false);
      return;
    }
    const controller = new AbortController();
    void loadPdfPreview(localInvoice._id, controller.signal);
    return () => controller.abort();
  }, [
    isOpen,
    localInvoice?._id,
    localInvoice?.updatedAt,
    localInvoice?.status,
    localInvoice?.paymentStatus,
    localInvoice?.grandTotal,
    localInvoice?.balanceDue,
    localInvoice?.showPreviousDue,
    loadPdfPreview,
  ]);

  useEffect(() => {
    return () => {
      if (activeBlobUrlRef.current) {
        window.URL.revokeObjectURL(activeBlobUrlRef.current);
        activeBlobUrlRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };

    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen || !localInvoice) return null;

  const activeInv = localInvoice;
  const canEditDiscount =
    activeInv.status === "DRAFT" ||
    (activeInv.status === "ISSUED" && activeInv.paidAmount === 0 && activeInv.paymentStatus === "UNPAID");

  const lineDiscountSum = (activeInv.lines || []).reduce((acc, l) => acc + (l.discountAmount || 0), 0);
  const discountBase = Math.max(0, activeInv.subtotal - lineDiscountSum);

  const handleSaveDiscount = async () => {
    if (isSavingDiscount) return;
    setIsSavingDiscount(true);
    setDiscountError("");
    try {
      const payload = {
        discount: discountInput && discountInput.value > 0 ? discountInput : null,
        discountReason: discountReason.trim() || null,
      };
      const updated =
        activeInv.status === "DRAFT"
          ? await updateInvoice(activeInv._id, payload)
          : await reviseInvoiceDiscount(activeInv._id, payload);
      setLocalInvoice(updated);
      setShowDiscountEditor(false);
      onInvoiceUpdated?.(updated);
    } catch (err: any) {
      setDiscountError(err?.response?.data?.message || err?.message || "Could not apply discount.");
    } finally {
      setIsSavingDiscount(false);
    }
  };

  const handlePrint = () => {
    if (typeof window === "undefined") return;
    if (!pdfBlobUrl) return;
    try {
      const frameWindow = pdfIframeRef.current?.contentWindow;
      if (frameWindow) {
        frameWindow.focus();
        frameWindow.print();
        return;
      }
    } catch {
      // Fallback below for browsers that restrict printing embedded PDFs.
    }
    window.open(pdfBlobUrl, "_blank", "noopener,noreferrer");
  };

  const sendInvoice = async () => {
    setIsSendingWhatsApp(true);
    try {
      const { data } = await apiClient.post(`/invoices/${activeInv._id}/whatsapp`);
      setWhatsappFeedback(data.delivery?.lastError || (data.delivery?.status === "sent" ? "Invoice was already sent. Check sent messages for delivery status." : "Invoice queued. It will be sent as a PDF using your WhatsApp balance."));
    } catch (error: any) {
      setWhatsappFeedback(error.response?.data?.message || "Could not queue this invoice. Please try again.");
    } finally { setIsSendingWhatsApp(false); }
  };

  const triggerPdfDownload = (url: string, filename: string) => {
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
  };

  const handleDownloadPdf = async () => {
    if (!activeInv || isDownloadingPdf) return;
    const filename = `${getInvoicePrimaryId(activeInv)}.pdf`;
    if (pdfBlobUrl) {
      triggerPdfDownload(pdfBlobUrl, filename);
      return;
    }
    setIsDownloadingPdf(true);
    try {
      const { data } = await apiClient.get(`/invoices/${activeInv._id}/pdf`, {
        responseType: "blob",
      });
      const blobUrl = window.URL.createObjectURL(new Blob([data], { type: "application/pdf" }));
      triggerPdfDownload(blobUrl, filename);
      window.URL.revokeObjectURL(blobUrl);
    } finally {
      setIsDownloadingPdf(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Invoice Preview ${getInvoicePrimaryId(activeInv)}`}
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
      className="fixed inset-0 z-50 overflow-y-auto bg-black/60 backdrop-blur-xs flex items-center justify-center p-2 sm:p-6 print:p-0 print:bg-white print:static print:overflow-visible cursor-pointer"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white dark:bg-neutral-900 rounded-2xl w-full max-w-5xl shadow-2xl border border-neutral-200 dark:border-neutral-800 flex flex-col max-h-[95vh] print:max-h-none print:shadow-none print:border-none print:w-full print:rounded-none cursor-default"
      >
        {/* Modal Toolbar (Stripped during print) */}
        <div className="no-print flex justify-between items-center px-6 py-4 border-b border-neutral-200 dark:border-neutral-800 bg-neutral-50/80 dark:bg-neutral-800/50 rounded-t-2xl">
          <div className="flex items-center gap-3">
            <h2 className="text-base font-bold text-neutral-900 dark:text-neutral-100 flex items-center gap-2">
              <span>Invoice Preview</span>
              <span className="font-mono text-emerald-600 dark:text-emerald-400 text-sm font-semibold">
                {activeInv.invoiceId}
              </span>
            </h2>
            <span
              className={`text-[10px] font-semibold uppercase px-2 py-0.5 rounded-full ${
                activeInv.status === "ISSUED"
                  ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
                  : activeInv.status === "DRAFT"
                  ? "bg-neutral-100 text-neutral-700 dark:bg-neutral-800 dark:text-neutral-300"
                  : "bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300"
              }`}
            >
              {activeInv.status}
            </span>
          </div>

          <div className="flex items-center gap-2">
            {/* Contextual Action: Give / Change Discount */}
            {canEditDiscount && (
              <button
                type="button"
                onClick={() => setShowDiscountEditor((v) => !v)}
                className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 hover:bg-neutral-100 dark:hover:bg-neutral-700 text-neutral-800 dark:text-neutral-200 transition flex items-center gap-1.5 cursor-pointer"
              >
                <Tag className="w-3.5 h-3.5" />
                {activeInv.documentDiscountAmount && activeInv.documentDiscountAmount > 0 ? "Edit Discount" : "Give Discount"}
              </button>
            )}

            {/* Contextual Action: Issue Draft Invoice */}
            {activeInv.status === "DRAFT" && onIssueInvoice && (
              <button
                type="button"
                onClick={() => onIssueInvoice(activeInv._id)}
                disabled={isIssuing}
                className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm transition disabled:opacity-50 flex items-center gap-1.5 cursor-pointer"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                {isIssuing ? "Issuing..." : "Issue Invoice"}
              </button>
            )}

            {/* Contextual Action: Record Payment */}
            {activeInv.status === "ISSUED" && activeInv.paymentStatus !== "PAID" && onRecordPayment && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onRecordPayment(activeInv);
                }}
                className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm transition flex items-center gap-1.5 cursor-pointer"
              >
                <CreditCard className="w-3.5 h-3.5" />
                Record Payment
              </button>
            )}

            {/* Download PDF Action */}
            {activeInv.status === "ISSUED" && activeInv.paymentStatus === "PAID" && (
              <button type="button" onClick={sendInvoice} disabled={isSendingWhatsApp} className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-emerald-600 text-white disabled:opacity-50">
                {isSendingWhatsApp ? "Queuing..." : "Send PDF on WhatsApp"}
              </button>
            )}
            <button
              type="button"
              onClick={handleDownloadPdf}
              disabled={isDownloadingPdf}
              className="px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm transition disabled:opacity-50 flex items-center gap-1.5 cursor-pointer"
              title="Download invoice directly as PDF"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{isDownloadingPdf ? "Generating..." : "Download PDF"}</span>
            </button>

            {/* Print Action */}
            <button
              type="button"
              onClick={handlePrint}
              disabled={!pdfBlobUrl || isLoadingPdf}
              className="px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-neutral-900 hover:bg-neutral-800 text-white dark:bg-neutral-100 dark:hover:bg-neutral-200 dark:text-neutral-900 shadow-sm transition disabled:opacity-50 flex items-center gap-1.5 cursor-pointer"
              title="Print this PDF bill"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print</span>
            </button>

            {/* Close Button */}
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-neutral-400 hover:text-neutral-600 hover:bg-neutral-200/60 dark:hover:bg-neutral-700/60 transition cursor-pointer"
              title="Close preview"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Modal Scrollable Body */}
        {showDiscountEditor && canEditDiscount && (
          <div className="no-print px-6 py-3 border-b border-neutral-200 dark:border-neutral-800 bg-neutral-50/60 dark:bg-neutral-900 space-y-2">
            <BillDiscountControl
              baseAmount={discountBase}
              discount={discountInput}
              reason={discountReason}
              onChangeDiscount={setDiscountInput}
              onChangeReason={setDiscountReason}
              onApply={handleSaveDiscount}
              onCancel={() => setShowDiscountEditor(false)}
              isApplying={isSavingDiscount}
              applyLabel={activeInv.status === "ISSUED" ? "Save & Update Bill" : "Apply Discount"}
            />
            {discountError && <p className="text-xs text-rose-600">{discountError}</p>}
          </div>
        )}
        {whatsappFeedback && (
          <div role="status" className="no-print flex flex-wrap items-center justify-between gap-2 border-b border-neutral-200 dark:border-neutral-800 px-4 py-2 text-sm text-neutral-800 dark:text-neutral-200">
            <span>{whatsappFeedback}</span>
            {activeInv.customer?.phone && whatsappFeedback.toLowerCase().includes("salon") && (
              <a
                href={`https://wa.me/${activeInv.customer.phone.replace(/\D/g, "")}?text=${encodeURIComponent(`Hello ${activeInv.customer.displayName || ""}, here is your bill ${getInvoicePrimaryId(activeInv)} for ${activeInv.currency || "INR"} ${activeInv.grandTotal}. Thank you for visiting!`)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#25D366] px-3 py-1 text-xs font-bold text-slate-950"
              >
                Share on WhatsApp
              </a>
            )}
          </div>
        )}
        <div className="relative overflow-hidden p-3 sm:p-4 bg-neutral-100/60 dark:bg-neutral-950/50 flex-1 flex flex-col min-h-[60vh]">
          {isLoadingPdf && !pdfBlobUrl ? (
            <div className="flex-1 flex items-center justify-center text-sm text-neutral-600 dark:text-neutral-300">
              Loading bill PDF...
            </div>
          ) : pdfError ? (
            <div className="flex-1 flex flex-col items-center justify-center gap-3 text-center px-4">
              <p className="text-sm text-neutral-700 dark:text-neutral-300">{pdfError}</p>
              <button
                type="button"
                onClick={() => void loadPdfPreview(activeInv._id)}
                className="px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-neutral-900 text-white dark:bg-neutral-100 dark:text-neutral-900 flex items-center gap-1.5 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Try Again
              </button>
            </div>
          ) : pdfBlobUrl ? (
            <>
              {isLoadingPdf && (
                <div className="absolute top-5 right-6 z-10 px-2.5 py-1 rounded-md bg-neutral-900/80 text-white text-[11px] font-medium">
                  Updating PDF...
                </div>
              )}
              <iframe
                ref={pdfIframeRef}
                src={pdfBlobUrl}
                title={`Invoice PDF ${getInvoicePrimaryId(activeInv)}`}
                className="w-full flex-1 min-h-[65vh] rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white"
              />
              <div className="pt-2 flex justify-end sm:hidden">
                <a
                  href={pdfBlobUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  Open PDF
                </a>
              </div>
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
}
