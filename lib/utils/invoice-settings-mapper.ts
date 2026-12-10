import type { InvoiceDesignConfig, WorkspaceInvoiceSettings } from "lib/api/sales-api";
import type { BusinessInfo, PaymentInstructions } from "components/sales/InvoiceDocumentView";

export const DEFAULT_INVOICE_DESIGN: Required<InvoiceDesignConfig> = {
  accentColor: "#059669",
  paperSize: "A4",
  showWatermark: true,
  showAmountInWords: true,
  showPaymentInstructions: true,
  showSignatory: true,
  showSku: true,
  showUpiQr: true,
  showTaxBreakdown: true,
};

export function mapInvoiceSettingsToDocumentProps(
  settings?: WorkspaceInvoiceSettings | null
): {
  businessInfo: BusinessInfo | undefined;
  paymentInstructions: PaymentInstructions | undefined;
  design: Required<InvoiceDesignConfig>;
} {
  const businessInfo: BusinessInfo | undefined = settings
    ? {
        name: settings.businessName ?? undefined,
        shortName: settings.shortName ?? undefined,
        address: settings.address ?? undefined,
        email: settings.email ?? undefined,
        phone: settings.phone ?? undefined,
        taxId: settings.taxId ?? undefined,
        website: settings.website ?? undefined,
        logoUrl: settings.logoUrl ?? undefined,
        documentTitle: settings.documentTitle ?? undefined,
        taxLabel: settings.taxLabel ?? undefined,
        signatoryLabel: settings.signatoryLabel ?? undefined,
        signatureUrl: settings.signatureUrl ?? undefined,
      }
    : undefined;

  const paymentInstructions: PaymentInstructions | undefined = settings
    ? {
        bankName: settings.bankName ?? undefined,
        accountHolder: settings.accountHolderName ?? undefined,
        accountNumber: settings.accountNumber ?? undefined,
        routingOrIfsc: settings.ifscOrRoutingCode ?? undefined,
        swiftBic: settings.swiftCode ?? undefined,
        upiId: settings.upiId ?? undefined,
        notes: settings.paymentNotes ?? settings.paymentTerms ?? undefined,
      }
    : undefined;

  const design: Required<InvoiceDesignConfig> = {
    ...DEFAULT_INVOICE_DESIGN,
    ...(settings?.design || {}),
  };

  return { businessInfo, paymentInstructions, design };
}
