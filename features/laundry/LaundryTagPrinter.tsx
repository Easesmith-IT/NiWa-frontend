"use client";

import { useEffect, useRef } from "react";
import JsBarcode from "jsbarcode";
import { Printer, Tag, X } from "lucide-react";

export interface LaundryTagPrintItem {
  garmentId: string;
  orderNumber: string;
  orderCreatedAt?: string | null;
  businessName?: string | null;
  customerName: string;
  serviceCode: string;
  sequenceLabel: string;
  description?: string | null;
  barcodeToken: string;
  showBarcode?: boolean;
  promisedReturnAt?: string | null;
  timezone?: string;
  returnMethodLabel: string;
  isUrgent?: boolean;
  paperWidthMm: number;
  paperHeightMm: number;
}

function formatFullTagDate(value?: string | null, timezone?: string) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString("en-GB", {
    timeZone: timezone || undefined,
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

export interface LaundryTagPrintJob {
  printJobId: string;
  orderNumber: string;
  tags: LaundryTagPrintItem[];
}

export function triggerLaundryTagIframePrint(
  frameEl: HTMLIFrameElement | null,
  previewEl: HTMLDivElement | null,
  tags: LaundryTagPrintItem[],
) {
  if (!frameEl?.contentWindow || !previewEl || tags.length === 0) return;
  const frame = frameEl.contentWindow;
  const page = frame.document;
  const { paperWidthMm, paperHeightMm } = tags[0];
  const style = page.createElement("style");
  style.textContent = `@page { size: ${paperWidthMm}mm ${paperHeightMm}mm; margin: 0 }
    body { margin: 0 } body > svg { display: block; break-inside: avoid }
    body > svg + svg { break-before: page }`;
  page.head.replaceChildren(style);
  page.body.replaceChildren(
    ...Array.from(previewEl.children, (tag) => tag.cloneNode(true)),
  );
  frame.print();
}

export function LaundryTagPreviewGrid({
  tags,
  previewRef,
}: {
  tags: LaundryTagPrintItem[];
  previewRef: React.RefObject<HTMLDivElement | null>;
}) {
  return (
    <div ref={previewRef} className="flex flex-wrap gap-3">
      {tags.map((t) => {
        const showBarcode = t.showBarcode !== false;
        const createdDate = formatFullTagDate(t.orderCreatedAt, t.timezone);
        return (
          <svg
            key={t.garmentId}
            width={`${t.paperWidthMm}mm`}
            height={`${t.paperHeightMm}mm`}
            viewBox={t.paperHeightMm > t.paperWidthMm ? "0 0 110 200" : "0 0 200 110"}
            preserveAspectRatio="none"
            className="outline outline-1 outline-gray-300 bg-white rounded-sm"
            aria-label={t.barcodeToken}
          >
            <g
              transform={t.paperHeightMm > t.paperWidthMm ? "translate(110 0) rotate(90)" : undefined}
              fontFamily="Arial, sans-serif"
              fill="black"
            >
              {showBarcode ? (
                <>
                  {t.businessName ? (
                    <text x="100" y="12" textAnchor="middle" fontSize="9.5" fontWeight="bold">
                      {t.businessName}
                    </text>
                  ) : null}
                  <text x="6" y="26" fontSize="10" fontWeight="bold">
                    ID: {t.orderNumber}
                  </text>
                  <text x="194" y="26" textAnchor="end" fontSize="10" fontWeight="bold">
                    {t.sequenceLabel}
                  </text>
                  <text x="6" y="40" fontSize="10">
                    {t.customerName}
                  </text>
                  <text x="6" y="53" fontSize="9.5">
                    {createdDate}
                  </text>
                  {t.isUrgent ? (
                    <text x="194" y="53" textAnchor="end" fontSize="9.5" fontWeight="bold">
                      URGENT
                    </text>
                  ) : null}
                  <svg y="59" width="200" height="31" viewBox="0 0 200 31">
                    <svg
                      ref={(node) => {
                        if (node) {
                          JsBarcode(node, t.barcodeToken, {
                            format: "CODE128",
                            displayValue: false,
                            width: 1,
                            height: 31,
                            margin: 0,
                            marginLeft: 10,
                            marginRight: 10,
                          });
                          node.setAttribute("width", "100%");
                          node.setAttribute("height", "100%");
                          node.setAttribute("preserveAspectRatio", "none");
                        }
                      }}
                    />
                  </svg>
                  <text x="100" y="103" textAnchor="middle" fontSize="9">
                    {t.barcodeToken}
                  </text>
                </>
              ) : (
                <>
                  {t.businessName ? (
                    <text x="100" y="19" textAnchor="middle" fontSize="11" fontWeight="bold">
                      {t.businessName}
                    </text>
                  ) : null}
                  <text x="6" y="41" fontSize="12.5" fontWeight="bold">
                    ID: {t.orderNumber}
                  </text>
                  <text x="194" y="41" textAnchor="end" fontSize="12.5" fontWeight="bold">
                    {t.sequenceLabel}
                  </text>
                  <text x="6" y="64" fontSize="12.5" fontWeight="bold">
                    {t.customerName}
                  </text>
                  <text x="6" y="86" fontSize="11.5">
                    {createdDate}
                  </text>
                  {t.isUrgent ? (
                    <text x="194" y="86" textAnchor="end" fontSize="11.5" fontWeight="bold">
                      URGENT
                    </text>
                  ) : null}
                </>
              )}
            </g>
          </svg>
        );
      })}
    </div>
  );
}

export function LaundryTagPrintModal({
  job,
  onClose,
}: {
  job: LaundryTagPrintJob | null;
  onClose: () => void;
}) {
  const frameRef = useRef<HTMLIFrameElement>(null);
  const previewRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!job?.tags?.length) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKeyDown);
    const timer = window.setTimeout(() => {
      triggerLaundryTagIframePrint(frameRef.current, previewRef.current, job.tags);
    }, 80);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      window.clearTimeout(timer);
    };
  }, [job, onClose]);

  if (!job) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
      <div className="w-full max-w-2xl rounded-2xl border bg-card shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        <div className="flex items-center justify-between gap-3 px-5 py-4 bg-[#176B4D] text-white">
          <div className="flex items-center gap-2.5">
            <Tag className="h-5 w-5" />
            <div>
              <h3 className="text-base font-bold">
                Clothes Tags Ready ({job.tags.length})
              </h3>
              <p className="text-xs text-emerald-100">
                Order #{job.orderNumber} — attach one tag to each cloth
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-2 hover:bg-white/20 transition-colors"
            aria-label="Close tag preview"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto bg-[#F7F8FA] dark:bg-muted/20 space-y-3">
          <p className="text-xs text-muted-foreground">
            If the print dialog did not open automatically, tap <strong>Print Tags</strong> below.
          </p>
          <iframe
            ref={frameRef}
            title="Laundry tag printer"
            className="absolute h-0 w-0 border-0"
          />
          <LaundryTagPreviewGrid tags={job.tags} previewRef={previewRef} />
        </div>

        <div className="flex items-center justify-end gap-2.5 px-5 py-3.5 border-t bg-card">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] rounded-xl border px-4 py-2 text-sm font-semibold hover:bg-muted"
          >
            Done
          </button>
          <button
            type="button"
            onClick={() =>
              triggerLaundryTagIframePrint(frameRef.current, previewRef.current, job.tags)
            }
            className="min-h-[40px] inline-flex items-center gap-2 rounded-xl bg-[#176B4D] hover:bg-[#12563E] px-5 py-2 text-sm font-semibold text-white shadow-sm"
          >
            <Printer className="h-4 w-4" />
            Print {job.tags.length} {job.tags.length === 1 ? "Tag" : "Tags"}
          </button>
        </div>
      </div>
    </div>
  );
}
