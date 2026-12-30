import QRCode from "qrcode";

export type LaundryTagCodeType = "BARCODE" | "QR" | "NONE";

export const LAUNDRY_TAG_FIELDS = [
  "SHOP_NAME",
  "TOKEN_TEXT",
  "ORDER_HERO",
  "SERVICE_COUNT",
  "CUSTOMER_NAME",
  "CUSTOMER_PHONE",
  "CUSTOMER_ADDRESS",
  "ORDER_DATE",
  "DUE_DATE",
  "RETURN_METHOD",
  "GARMENT_DESC",
  "ORDER_NOTES",
  "URGENT",
  "SHOP_ADDRESS",
  "CUSTOM_LINE",
] as const;

export type LaundryTagField = (typeof LAUNDRY_TAG_FIELDS)[number];

export const DEFAULT_LAUNDRY_TAG_FIELDS: LaundryTagField[] = [
  "SHOP_NAME",
  "ORDER_HERO",
  "SERVICE_COUNT",
  "CUSTOMER_NAME",
  "ORDER_DATE",
  "URGENT",
  "TOKEN_TEXT",
];

export interface LaundryTagFieldOption {
  key: LaundryTagField;
  label: string;
}

export const LAUNDRY_TAG_FIELD_OPTIONS: LaundryTagFieldOption[] = [
  { key: "ORDER_HERO", label: "Big Order #" },
  { key: "SERVICE_COUNT", label: "Service & piece count (DC 5/10)" },
  { key: "CUSTOMER_NAME", label: "Customer name" },
  { key: "CUSTOMER_PHONE", label: "Customer phone" },
  { key: "CUSTOMER_ADDRESS", label: "Customer address" },
  { key: "GARMENT_DESC", label: "Cloth name (Coat, Saree)" },
  { key: "ORDER_DATE", label: "Order date" },
  { key: "DUE_DATE", label: "Due date (bold)" },
  { key: "RETURN_METHOD", label: "Home / Counter (H / C)" },
  { key: "ORDER_NOTES", label: "Order notes" },
  { key: "URGENT", label: "Urgent mark" },
  { key: "SHOP_NAME", label: "Shop name" },
  { key: "SHOP_ADDRESS", label: "Shop address" },
  { key: "TOKEN_TEXT", label: "Tag code text under barcode/QR" },
  { key: "CUSTOM_LINE", label: "Custom text line" },
];

export interface LaundryTagPreset {
  id: "CLASSIC_BARCODE" | "QR_POLYBAG" | "DELIVERY_ADDRESS" | "MINIMAL_FAST";
  label: string;
  codeType: LaundryTagCodeType;
  widthMm: number;
  heightMm: number;
  fields: LaundryTagField[];
}

export const LAUNDRY_TAG_PRESETS: LaundryTagPreset[] = [
  {
    id: "CLASSIC_BARCODE",
    label: "Classic Barcode",
    codeType: "BARCODE",
    widthMm: 50,
    heightMm: 30,
    fields: [...DEFAULT_LAUNDRY_TAG_FIELDS],
  },
  {
    id: "QR_POLYBAG",
    label: "QR Polybag",
    codeType: "QR",
    widthMm: 30,
    heightMm: 50,
    fields: [
      "TOKEN_TEXT",
      "ORDER_HERO",
      "RETURN_METHOD",
      "SERVICE_COUNT",
      "ORDER_DATE",
      "GARMENT_DESC",
      "DUE_DATE",
      "URGENT",
    ],
  },
  {
    id: "DELIVERY_ADDRESS",
    label: "Delivery + Address",
    codeType: "QR",
    widthMm: 50,
    heightMm: 35,
    fields: [
      "ORDER_HERO",
      "RETURN_METHOD",
      "SERVICE_COUNT",
      "CUSTOMER_NAME",
      "CUSTOMER_PHONE",
      "CUSTOMER_ADDRESS",
      "DUE_DATE",
      "URGENT",
      "TOKEN_TEXT",
    ],
  },
  {
    id: "MINIMAL_FAST",
    label: "Simple Minimal",
    codeType: "NONE",
    widthMm: 40,
    heightMm: 25,
    fields: ["ORDER_HERO", "SERVICE_COUNT", "CUSTOMER_NAME", "DUE_DATE", "URGENT"],
  },
];

export const QUICK_TAG_SIZES = [
  { widthMm: 50, heightMm: 30, label: "50×30" },
  { widthMm: 50, heightMm: 35, label: "50×35" },
  { widthMm: 30, heightMm: 50, label: "30×50" },
  { widthMm: 40, heightMm: 25, label: "40×25" },
];

export function formatShortTagDate(value?: string | null, timezone?: string): string {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const format = (tz?: string) => {
    const day = date.toLocaleDateString("en-GB", { timeZone: tz, day: "numeric" });
    const month = date.toLocaleDateString("en-GB", { timeZone: tz, month: "short" });
    const year = date.toLocaleDateString("en-GB", { timeZone: tz, year: "2-digit" });
    const weekday = date.toLocaleDateString("en-GB", { timeZone: tz, weekday: "short" });
    return `${day} ${month} ${year} ${weekday}`;
  };
  try {
    return format(timezone || undefined);
  } catch {
    return format(undefined);
  }
}

export function truncateTagText(value: string | null | undefined, maxChars: number): string {
  const clean = (value || "").replace(/\s+/g, " ").trim();
  if (!clean) return "";
  if (clean.length <= maxChars) return clean;
  return `${clean.slice(0, Math.max(1, maxChars - 1)).trimEnd()}…`;
}

export function wrapTagText(
  value: string | null | undefined,
  maxCharsPerLine: number,
  maxLines: number,
): string[] {
  const clean = (value || "").replace(/\s+/g, " ").trim();
  if (!clean || maxLines <= 0) return [];
  const words = clean.split(" ");
  const lines: string[] = [];
  let current = "";
  for (let i = 0; i < words.length; i += 1) {
    const word = words[i];
    const candidate = current ? `${current} ${word}` : word;
    if (candidate.length <= maxCharsPerLine) {
      current = candidate;
    } else {
      if (current) {
        lines.push(current);
        if (lines.length === maxLines - 1) {
          const rest = words.slice(i).join(" ");
          lines.push(truncateTagText(rest, maxCharsPerLine));
          return lines;
        }
        current = truncateTagText(word, maxCharsPerLine);
      } else {
        lines.push(truncateTagText(word, maxCharsPerLine));
        if (lines.length === maxLines) return lines;
        current = "";
      }
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  return lines;
}

/**
 * Generates a synchronous SVG path for a QR code so iframe auto-print
 * (80ms / requestAnimationFrame) never captures an unrendered async QR.
 */
export function buildQrSvgPath(data: string): { path: string; size: number } {
  const qr = QRCode.create(data || " ", { errorCorrectionLevel: "M" });
  const count = qr.modules.size;
  const cells = qr.modules.data;
  // ISO/IEC 18004 4-module quiet zone so thermal dot bleed never breaks scanning.
  const quiet = 4;
  let path = "";
  for (let row = 0; row < count; row += 1) {
    let runStart = -1;
    for (let col = 0; col < count; col += 1) {
      const dark = cells[row * count + col] === 1;
      if (dark && runStart === -1) {
        runStart = col;
      } else if (!dark && runStart !== -1) {
        path += `M${runStart + quiet},${row + quiet}h${col - runStart}v1h-${col - runStart}z`;
        runStart = -1;
      }
    }
    if (runStart !== -1) {
      path += `M${runStart + quiet},${row + quiet}h${count - runStart}v1h-${count - runStart}z`;
    }
  }
  return { path, size: count + quiet * 2 };
}

export function normalizeTagFields(
  fields?: readonly string[] | null,
): Set<LaundryTagField> {
  if (!Array.isArray(fields) || fields.length === 0) {
    return new Set(DEFAULT_LAUNDRY_TAG_FIELDS);
  }
  const allowed = new Set<string>(LAUNDRY_TAG_FIELDS);
  const result = new Set<LaundryTagField>();
  for (const f of fields) {
    const upper = String(f || "").toUpperCase();
    if (allowed.has(upper)) {
      result.add(upper as LaundryTagField);
    }
  }
  return result.size > 0 ? result : new Set(DEFAULT_LAUNDRY_TAG_FIELDS);
}

export function resolveTagCodeType(tag: {
  tagCodeType?: LaundryTagCodeType;
  showBarcode?: boolean;
}): LaundryTagCodeType {
  if (tag.tagCodeType === "BARCODE" || tag.tagCodeType === "QR" || tag.tagCodeType === "NONE") {
    return tag.tagCodeType;
  }
  return tag.showBarcode === false ? "NONE" : "BARCODE";
}

export function getActiveTagPresetId(
  codeType: LaundryTagCodeType,
  fields: readonly string[],
): LaundryTagPreset["id"] | "CUSTOM" {
  const fieldSet = new Set(fields);
  for (const preset of LAUNDRY_TAG_PRESETS) {
    if (
      preset.codeType === codeType &&
      preset.fields.length === fieldSet.size &&
      preset.fields.every((f) => fieldSet.has(f))
    ) {
      return preset.id;
    }
  }
  return "CUSTOM";
}
