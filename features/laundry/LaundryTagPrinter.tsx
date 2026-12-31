"use client";

import { useEffect, useRef } from "react";
import JsBarcode from "jsbarcode";
import { Printer, Tag, X } from "lucide-react";
import {
  buildQrSvgPath,
  formatShortTagDate,
  normalizeTagFields,
  resolveTagCodeType,
  truncateTagText,
  wrapTagText,
  type LaundryTagCodeType,
} from "./laundry-tag-config";

export interface LaundryTagPrintItem {
  garmentId: string;
  garmentNumber?: string | null;
  orderNumber: string;
  orderCreatedAt?: string | null;
  businessName?: string | null;
  businessAddress?: string | null;
  customerName: string;
  customerPhone?: string | null;
  customerAddress?: string | null;
  orderNotes?: string | null;
  serviceCode: string;
  sequenceLabel: string;
  description?: string | null;
  barcodeToken: string;
  showBarcode?: boolean;
  tagCodeType?: LaundryTagCodeType;
  tagFields?: string[];
  tagCustomLine?: string | null;
  promisedReturnAt?: string | null;
  timezone?: string;
  returnMethodLabel: string;
  isUrgent?: boolean;
  paperWidthMm: number;
  paperHeightMm: number;
}

interface TagLine {
  text: string;
  rightText?: string;
  bold?: boolean;
  hero?: boolean;
  weight?: number;
  maxFont: number;
}

function collectTagLines(
  t: LaundryTagPrintItem,
  options: {
    addressLines: number;
    addressChars: number;
    lineChars: number;
    combineOrderAndService?: boolean;
  },
): TagLine[] {
  const fields = normalizeTagFields(t.tagFields);
  const lines: TagLine[] = [];
  const returnInitial = t.returnMethodLabel === "Home" ? "H" : "C";
  const createdDate = formatShortTagDate(t.orderCreatedAt, t.timezone);
  const dueDate = formatShortTagDate(t.promisedReturnAt, t.timezone);
  const urgentSuffix = fields.has("URGENT") && t.isUrgent ? " · URGENT" : "";
  const tokenLabel = t.garmentNumber?.trim() || t.barcodeToken;

  if (fields.has("SHOP_NAME") && t.businessName?.trim()) {
    lines.push({
      text: truncateTagText(t.businessName, Math.min(28, options.lineChars)),
      bold: true,
      weight: 1,
      maxFont: 10,
    });
  }

  const hasHero = fields.has("ORDER_HERO");
  const hasService = fields.has("SERVICE_COUNT");
  const heroSuffix = fields.has("RETURN_METHOD") ? ` ${returnInitial}` : "";
  const orderText = `${t.orderNumber}${heroSuffix}`;

  if (hasHero && hasService && options.combineOrderAndService) {
    // Match the classic spacious 4-row layout so every line stays big and bold.
    lines.push({
      text: `${orderText} · ${t.sequenceLabel}`,
      bold: true,
      weight: 1.08,
      maxFont: 11,
    });
  } else {
    if (hasHero) {
      lines.push({
        text: orderText,
        bold: true,
        hero: true,
        weight: 1.35,
        maxFont: 16,
      });
    }

    if (hasService) {
      const parts = t.sequenceLabel.split(/\s+/);
      const service = parts[0] || t.serviceCode;
      const count = parts.slice(1).join(" ");
      lines.push({
        text: service,
        rightText: count || undefined,
        bold: true,
        weight: 1,
        maxFont: 10.5,
      });
    }
  }

  if (fields.has("CUSTOMER_NAME") && t.customerName?.trim()) {
    lines.push({
      text: truncateTagText(t.customerName, options.lineChars),
      bold: true,
      weight: 1.25,
      maxFont: 12.5,
    });
  }

  if (fields.has("CUSTOMER_PHONE") && t.customerPhone?.trim()) {
    lines.push({
      text: truncateTagText(t.customerPhone, options.lineChars),
      bold: true,
      weight: 0.95,
      maxFont: 9.5,
    });
  }

  if (fields.has("CUSTOMER_ADDRESS") && t.customerAddress?.trim()) {
    const wrapped = wrapTagText(t.customerAddress, options.addressChars, options.addressLines);
    for (const part of wrapped) {
      lines.push({ text: part, bold: true, weight: 0.95, maxFont: 9 });
    }
  }

  if (fields.has("ORDER_DATE") && createdDate) {
    lines.push({
      text: `${createdDate}${!fields.has("DUE_DATE") ? urgentSuffix : ""}`,
      bold: true,
      weight: 1,
      maxFont: 9.5,
    });
  }

  if (fields.has("GARMENT_DESC") && t.description?.trim()) {
    lines.push({
      text: truncateTagText(t.description, options.lineChars),
      bold: true,
      weight: 1,
      maxFont: 9.8,
    });
  }

  if (fields.has("DUE_DATE") && dueDate) {
    lines.push({
      text: `${dueDate}${urgentSuffix}`,
      bold: true,
      weight: 1.05,
      maxFont: 10.2,
    });
  } else if (urgentSuffix && !fields.has("ORDER_DATE")) {
    lines.push({
      text: "URGENT",
      bold: true,
      weight: 1,
      maxFont: 10,
    });
  }

  if (fields.has("ORDER_NOTES") && t.orderNotes?.trim()) {
    lines.push({
      text: truncateTagText(t.orderNotes, options.lineChars),
      bold: true,
      weight: 0.9,
      maxFont: 8.8,
    });
  }

  if (fields.has("SHOP_ADDRESS") && t.businessAddress?.trim()) {
    lines.push({
      text: truncateTagText(t.businessAddress, options.addressChars),
      bold: true,
      weight: 0.9,
      maxFont: 8.5,
    });
  }

  if (fields.has("CUSTOM_LINE") && t.tagCustomLine?.trim()) {
    lines.push({
      text: truncateTagText(t.tagCustomLine, options.addressChars),
      bold: true,
      weight: 0.9,
      maxFont: 8.8,
    });
  }

  // Ensure tag is never completely blank even if all fields are unchecked
  if (lines.length === 0) {
    lines.push({ text: tokenLabel, bold: true, weight: 1, maxFont: 11 });
  }

  return lines;
}

function renderStackedLines(
  lines: TagLine[],
  opts: {
    x: number;
    yStart: number;
    width: number;
    height: number;
    align: "center" | "left";
    minFont?: number;
    scaleBoost?: number;
  },
) {
  const totalWeight = lines.reduce((sum, l) => sum + (l.weight ?? 1), 0) || 1;
  const minFont = opts.minFont ?? 5.8;
  const boost = opts.scaleBoost ?? 1;
  let cursor = opts.yStart;

  return lines.map((line, idx) => {
    const slotHeight = (opts.height * (line.weight ?? 1)) / totalWeight;
    const rawSize = Math.min(line.maxFont * boost, slotHeight * (line.hero ? 0.9 : 0.86));
    const displayText = line.rightText ? `${line.text} · ${line.rightText}` : line.text;
    const maxByWidth =
      line.hero || line.rightText
        ? opts.width / Math.max(1, displayText.length * 0.62)
        : Infinity;
    const fontSize = Math.min(slotHeight * 0.9, Math.max(minFont, Math.min(rawSize, maxByWidth)));
    const baseline = cursor + slotHeight * 0.5 + fontSize * 0.34;
    cursor += slotHeight;

    if (line.rightText) {
      const combined = `${line.text} · ${line.rightText}`;
      return (
        <text
          key={idx}
          x={opts.align === "center" ? opts.x + opts.width / 2 : opts.x}
          y={baseline}
          textAnchor={opts.align === "center" ? "middle" : "start"}
          fontSize={fontSize}
          fontWeight={line.bold ? "bold" : "normal"}
        >
          {combined}
        </text>
      );
    }

    return (
      <text
        key={idx}
        x={opts.align === "center" ? opts.x + opts.width / 2 : opts.x}
        y={baseline}
        textAnchor={opts.align === "center" ? "middle" : "start"}
        fontSize={fontSize}
        fontWeight={line.bold ? "bold" : "normal"}
      >
        {line.text}
      </text>
    );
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
        const codeType = resolveTagCodeType(t);
        const fields = normalizeTagFields(t.tagFields);
        const isPortrait = t.paperHeightMm > t.paperWidthMm;
        const tokenLabel = t.garmentNumber?.trim() || t.barcodeToken;
        const showTokenText = fields.has("TOKEN_TEXT");

        // QR + Portrait prints upright (matches heat-seal/polybag strip tags).
        // BARCODE / NONE keep exact existing 90-degree rotation on portrait paper.
        if (codeType === "QR" && isPortrait) {
          const qr = buildQrSvgPath(t.barcodeToken);
          const lines = collectTagLines(t, {
            addressLines: 2,
            addressChars: 22,
            lineChars: 20,
          });
          const textStartY = showTokenText ? 94 : 84;
          return (
            <svg
              key={t.garmentId}
              width={`${t.paperWidthMm}mm`}
              height={`${t.paperHeightMm}mm`}
              viewBox="0 0 110 200"
              preserveAspectRatio="xMidYMid meet"
              className="outline outline-1 outline-gray-300 bg-white rounded-sm"
              aria-label={t.barcodeToken}
            >
              <g fontFamily="Arial, sans-serif" fill="black">
                <svg x="18" y="6" width="74" height="74" viewBox={`0 0 ${qr.size} ${qr.size}`} shapeRendering="crispEdges">
                  <path d={qr.path} fill="black" />
                </svg>
                {showTokenText ? (
                  <text x="55" y="90" textAnchor="middle" fontSize="7.2" fontWeight="bold">
                    {truncateTagText(tokenLabel, 20)}
                  </text>
                ) : null}
                {renderStackedLines(lines, {
                  x: 4,
                  yStart: textStartY,
                  width: 102,
                  height: 196 - textStartY,
                  align: "center",
                  minFont: 6.2,
                  scaleBoost: 1.05,
                })}
              </g>
            </svg>
          );
        }

        if (codeType === "QR") {
          const qr = buildQrSvgPath(t.barcodeToken);
          const lines = collectTagLines(t, {
            addressLines: 2,
            addressChars: 26,
            lineChars: 24,
          });
          return (
            <svg
              key={t.garmentId}
              width={`${t.paperWidthMm}mm`}
              height={`${t.paperHeightMm}mm`}
              viewBox="0 0 200 110"
              preserveAspectRatio="xMidYMid meet"
              className="outline outline-1 outline-gray-300 bg-white rounded-sm"
              aria-label={t.barcodeToken}
            >
              <g fontFamily="Arial, sans-serif" fill="black">
                {renderStackedLines(lines, {
                  x: 6,
                  yStart: 5,
                  width: 118,
                  height: 100,
                  align: "left",
                  minFont: 6,
                  scaleBoost: 1,
                })}
                <svg
                  x="130"
                  y={showTokenText ? 16 : 22}
                  width="64"
                  height="64"
                  viewBox={`0 0 ${qr.size} ${qr.size}`}
                  shapeRendering="crispEdges"
                >
                  <path d={qr.path} fill="black" />
                </svg>
                {showTokenText ? (
                  <text x="162" y="91" textAnchor="middle" fontSize="7.5" fontWeight="bold">
                    {truncateTagText(tokenLabel, 16)}
                  </text>
                ) : null}
              </g>
            </svg>
          );
        }

        const showBarcode = codeType === "BARCODE";
        const lines = collectTagLines(t, {
          addressLines: 1,
          addressChars: 34,
          lineChars: 28,
          combineOrderAndService: true,
        });

        return (
          <svg
            key={t.garmentId}
            width={`${t.paperWidthMm}mm`}
            height={`${t.paperHeightMm}mm`}
            viewBox={isPortrait ? "0 0 110 200" : "0 0 200 110"}
            preserveAspectRatio="none"
            className="outline outline-1 outline-gray-300 bg-white rounded-sm"
            aria-label={t.barcodeToken}
          >
            <g
              transform={isPortrait ? "translate(110 0) rotate(90)" : undefined}
              fontFamily="Arial, sans-serif"
              fill="black"
            >
              {showBarcode ? (
                <>
                  {renderStackedLines(lines, {
                    x: 4,
                    yStart: 2,
                    width: 192,
                    height: 59,
                    align: "center",
                    minFont: 7.5,
                    scaleBoost: 1,
                  })}
                  <svg y="63" width="200" height={showTokenText ? 28 : 37} viewBox="0 0 200 28" shapeRendering="crispEdges">
                    <svg
                      ref={(node) => {
                        if (node && t.barcodeToken) {
                          JsBarcode(node, t.barcodeToken, {
                            format: "CODE128",
                            displayValue: false,
                            width: 1,
                            height: 28,
                            margin: 0,
                            marginLeft: 16,
                            marginRight: 16,
                          });
                          node.setAttribute("width", "100%");
                          node.setAttribute("height", "100%");
                          node.setAttribute("preserveAspectRatio", "none");
                        }
                      }}
                    />
                  </svg>
                  {showTokenText ? (
                    <text x="100" y="103" textAnchor="middle" fontSize="9.5" fontWeight="bold">
                      {truncateTagText(tokenLabel, 30)}
                    </text>
                  ) : null}
                </>
              ) : (
                renderStackedLines(lines, {
                  x: 6,
                  yStart: 5,
                  width: 188,
                  height: 100,
                  align: "center",
                  minFont: 8.5,
                  scaleBoost: 1.3,
                })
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
