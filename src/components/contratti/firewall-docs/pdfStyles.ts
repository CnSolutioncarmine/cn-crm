import jsPDF from "jspdf";
import defaultCompanyLogo from "@/assets/logo-cn-solution.png";

// Same colors as rental/carnet PDFs
export const COLORS = {
  primary: { r: 0, g: 51, b: 102 },
  text: { r: 30, g: 30, b: 30 },
  muted: { r: 100, g: 100, b: 100 },
  white: { r: 255, g: 255, b: 255 },
  lightBg: { r: 248, g: 248, b: 248 },
  border: { r: 200, g: 200, b: 200 },
};

export const FONT_SIZE = {
  title: 14,
  sectionTitle: 10,
  body: 8,
  small: 7,
  tiny: 6,
};

// Legacy aliases
export const BLUE = "#003366";
export const DARK_BLUE = "#003366";
export const GRAY = "#646464";
export const LIGHT_GRAY = "#646464";
export const LIGHT_BG = "#F8F8F8";
export const BORDER = "#C8C8C8";
export const ACCENT = "#F8F8F8";

const MARGIN_LEFT = 15;
const MARGIN_RIGHT = 15;
const MARGIN_TOP = 15;
const MARGIN_BOTTOM = 50;

let _logoImage: string | null = null;
let _logoFormat: "PNG" | "JPEG" | null = null;
let _logoAspectRatio: number = 2;
let _contractNumber: string = "";

export function setupPage(doc: jsPDF) {
  doc.setFont("helvetica");
  doc.setCharSpace(0);
}

export function getContentWidth(doc: jsPDF): number {
  return doc.internal.pageSize.getWidth() - MARGIN_LEFT - MARGIN_RIGHT;
}

// ========== Logo loading (same as rental/carnet) ==========

async function fetchAsDataUrl(url: string): Promise<string> {
  const response = await fetch(url, { mode: "cors" });
  if (!response.ok) throw new Error(`Logo fetch failed: ${response.status}`);
  const blob = await response.blob();
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Logo FileReader failed"));
    reader.onloadend = () => resolve(reader.result as string);
    reader.readAsDataURL(blob);
  });
}

function inferLogoFormat(dataUrl: string | null): "PNG" | "JPEG" | null {
  if (!dataUrl) return null;
  if (dataUrl.startsWith("data:image/jpeg") || dataUrl.startsWith("data:image/jpg")) return "JPEG";
  return "PNG";
}

function loadImageDimensions(dataUrl: string): Promise<number> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img.width / img.height || 2);
    img.onerror = () => resolve(2);
    img.src = dataUrl;
  });
}

async function tryLoadLogo(url?: string | null): Promise<boolean> {
  if (!url) return false;
  try {
    _logoImage = await fetchAsDataUrl(url);
    _logoFormat = inferLogoFormat(_logoImage);
    if (_logoImage) _logoAspectRatio = await loadImageDimensions(_logoImage);
    return !!(_logoImage && _logoFormat);
  } catch {
    return false;
  }
}

/** Load logo: try company URL first, fall back to bundled default */
export async function loadLogo(companyLogoUrl?: string | null): Promise<{ base64: string; ratio: number } | null> {
  const loaded = await tryLoadLogo(companyLogoUrl);
  if (!loaded) await tryLoadLogo(defaultCompanyLogo);
  if (_logoImage) return { base64: _logoImage, ratio: _logoAspectRatio };
  return null;
}

// ========== Header (matches rental/carnet: logo top-left, contract # top-right) ==========

function addLogoToDoc(doc: jsPDF) {
  if (_logoImage && _logoFormat) {
    try {
      const logoMaxHeight = 18;
      const logoMaxWidth = 70;
      let logoWidth = logoMaxHeight * _logoAspectRatio;
      let logoHeight = logoMaxHeight;
      if (logoWidth > logoMaxWidth) { logoWidth = logoMaxWidth; logoHeight = logoMaxWidth / _logoAspectRatio; }
      doc.addImage(_logoImage, _logoFormat, MARGIN_LEFT, 10, logoWidth, logoHeight);
    } catch {
      addTextLogo(doc);
    }
  } else {
    addTextLogo(doc);
  }
}

function addTextLogo(doc: jsPDF) {
  doc.setFontSize(16);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(COLORS.primary.r, COLORS.primary.g, COLORS.primary.b);
  doc.text("CN", MARGIN_LEFT, 18);
  doc.setFontSize(10);
  doc.text("SOLUTION S.R.L.", MARGIN_LEFT + 12, 18);
  doc.setFontSize(FONT_SIZE.tiny);
  doc.setFont("helvetica", "italic");
  doc.setTextColor(COLORS.muted.r, COLORS.muted.g, COLORS.muted.b);
  doc.text("One Partner. Every Solution.", MARGIN_LEFT, 23);
}

function addHeaderToPage(doc: jsPDF) {
  addLogoToDoc(doc);
  if (_contractNumber) {
    const pw = doc.internal.pageSize.getWidth();
    doc.setFontSize(FONT_SIZE.body);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(COLORS.text.r, COLORS.text.g, COLORS.text.b);
    doc.text(`Contratto: ${_contractNumber}`, pw - MARGIN_RIGHT, 18, { align: "right" });
  }
}

export function drawHeader(
  doc: jsPDF,
  title: string,
  subtitle: string,
  logo?: { base64: string; ratio: number } | null
): number {
  // Store logo data for page breaks
  if (logo) {
    _logoImage = logo.base64;
    _logoFormat = "PNG";
    _logoAspectRatio = logo.ratio;
  }
  // Extract contract number from subtitle
  const cnMatch = subtitle.match(/(?:Contratto|Rif\.)\s+(.+)/);
  if (cnMatch) _contractNumber = cnMatch[1].trim();

  addHeaderToPage(doc);

  let y = 35;

  // Title (matches rental style)
  doc.setFontSize(FONT_SIZE.title);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(COLORS.text.r, COLORS.text.g, COLORS.text.b);
  const pw = doc.internal.pageSize.getWidth();
  const titleLines = doc.splitTextToSize(title, pw - MARGIN_LEFT - MARGIN_RIGHT);
  for (const line of titleLines) {
    doc.text(line, MARGIN_LEFT, y);
    y += 6;
  }

  // Subtitle
  doc.setFontSize(FONT_SIZE.small);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(COLORS.muted.r, COLORS.muted.g, COLORS.muted.b);
  doc.text(subtitle, MARGIN_LEFT, y);
  y += 6;

  // Blue separator line
  doc.setDrawColor(COLORS.primary.r, COLORS.primary.g, COLORS.primary.b);
  doc.setLineWidth(0.5);
  doc.line(MARGIN_LEFT, y, pw - MARGIN_RIGHT, y);
  y += 4;

  doc.setTextColor(0, 0, 0);
  return y;
}

// ========== Page breaks ==========

export function checkPage(doc: jsPDF, y: number, needed = 20): number {
  const ph = doc.internal.pageSize.getHeight();
  if (y + needed > ph - MARGIN_BOTTOM) {
    doc.addPage();
    addHeaderToPage(doc);
    return 35;
  }
  return y;
}

// ========== Section titles (matches rental) ==========

export function drawSectionTitle(doc: jsPDF, y: number, title: string): number {
  y = checkPage(doc, y, 12);
  doc.setFontSize(FONT_SIZE.small);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(COLORS.primary.r, COLORS.primary.g, COLORS.primary.b);
  doc.text(title, MARGIN_LEFT, y);
  y += 4;
  doc.setTextColor(0, 0, 0);
  doc.setFont("helvetica", "normal");
  return y;
}

// ========== Divider ==========

export function drawDivider(doc: jsPDF, y: number): number {
  const pw = doc.internal.pageSize.getWidth();
  doc.setDrawColor(COLORS.border.r, COLORS.border.g, COLORS.border.b);
  doc.setLineWidth(0.3);
  doc.line(MARGIN_LEFT, y, pw - MARGIN_RIGHT, y);
  return y + 3;
}

// ========== Key-Value fields ==========

export function val(value: string | number | null | undefined, fallbackWidth = 30): string {
  if (value === null || value === undefined || value === "") return "_".repeat(fallbackWidth);
  return String(value);
}

export function drawKeyValue(doc: jsPDF, y: number, label: string, value: string | null | undefined, x = MARGIN_LEFT): number {
  y = checkPage(doc, y, 6);
  doc.setFontSize(FONT_SIZE.body);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(COLORS.primary.r, COLORS.primary.g, COLORS.primary.b);
  doc.text(label + ":", x, y);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(COLORS.text.r, COLORS.text.g, COLORS.text.b);
  const displayVal = val(value);
  const labelW = doc.getTextWidth(label + ": ") + 1;
  const pw = doc.internal.pageSize.getWidth();
  const maxValW = pw - x - labelW - MARGIN_RIGHT;
  const valLines = doc.splitTextToSize(displayVal, maxValW);
  doc.text(valLines[0], x + labelW, y);
  doc.setTextColor(0, 0, 0);
  return y + 5;
}

export function drawKeyValueRow(doc: jsPDF, y: number, label1: string, value1: string | null | undefined, label2: string, value2: string | null | undefined): number {
  const pw = doc.internal.pageSize.getWidth();
  const midX = pw / 2 + 2;
  y = drawKeyValue(doc, y, label1, value1, MARGIN_LEFT);
  const prevY = y - 5;
  doc.setFontSize(FONT_SIZE.body);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(COLORS.primary.r, COLORS.primary.g, COLORS.primary.b);
  doc.text(label2 + ":", midX, prevY);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(COLORS.text.r, COLORS.text.g, COLORS.text.b);
  const labelW = doc.getTextWidth(label2 + ": ") + 1;
  const maxValW = pw - midX - labelW - MARGIN_RIGHT;
  const valText = val(value2);
  const valLines = doc.splitTextToSize(valText, maxValW);
  doc.text(valLines[0], midX + labelW, prevY);
  doc.setTextColor(0, 0, 0);
  return y;
}

// ========== Tables (refined with rounded corners and softer colors) ==========

export function drawTable(doc: jsPDF, y: number, headers: string[], rows: string[][], colWidths: number[]): number {
  const startX = MARGIN_LEFT;
  const rowH = 6;
  const headerH = 7;
  const pw = doc.internal.pageSize.getWidth();
  const availW = pw - MARGIN_LEFT - MARGIN_RIGHT;
  const totalW = colWidths.reduce((a, b) => a + b, 0);
  const scale = availW / totalW;
  const scaledWidths = colWidths.map(w => w * scale);
  const scaledTotal = scaledWidths.reduce((a, b) => a + b, 0);

  y = checkPage(doc, y, 20);

  // Header background (matches rental primary color)
  doc.setFillColor(COLORS.primary.r, COLORS.primary.g, COLORS.primary.b);
  doc.roundedRect(startX, y, scaledTotal, headerH, 1, 1, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(FONT_SIZE.small);
  doc.setFont("helvetica", "bold");
  let cx = startX;
  headers.forEach((h, i) => {
    const maxChars = Math.floor((scaledWidths[i] - 4) / 2);
    const txt = h.length > maxChars ? h.substring(0, maxChars) + "..." : h;
    doc.text(txt, cx + 3, y + 5);
    cx += scaledWidths[i];
  });
  doc.setTextColor(0, 0, 0);
  doc.setFont("helvetica", "normal");
  y += headerH;

  rows.forEach((row, ri) => {
    y = checkPage(doc, y, rowH + 3);
    if (ri % 2 === 0) {
      doc.setFillColor(COLORS.lightBg.r, COLORS.lightBg.g, COLORS.lightBg.b);
      doc.rect(startX, y, scaledTotal, rowH, "F");
    }
    doc.setDrawColor(COLORS.border.r, COLORS.border.g, COLORS.border.b);
    doc.setLineWidth(0.15);
    doc.line(startX, y + rowH, startX + scaledTotal, y + rowH);
    cx = startX;
    doc.setFontSize(FONT_SIZE.small);
    doc.setTextColor(COLORS.text.r, COLORS.text.g, COLORS.text.b);
    row.forEach((cell, ci) => {
      const maxChars = Math.floor((scaledWidths[ci] - 4) / 1.8);
      const txt = (cell || "").length > maxChars ? cell.substring(0, maxChars) + "..." : (cell || "");
      doc.text(txt, cx + 3, y + 4.2);
      cx += scaledWidths[ci];
    });
    doc.setTextColor(0, 0, 0);
    y += rowH;
  });
  return y + 3;
}

// ========== Signature block (matches rental style) ==========

export function drawSignatureBlock(doc: jsPDF, y: number): number {
  const pw = doc.internal.pageSize.getWidth();
  const contentWidth = pw - MARGIN_LEFT - MARGIN_RIGHT;
  const blockH = 35;

  if (y > doc.internal.pageSize.getHeight() - blockH - 20) {
    doc.addPage();
    addHeaderToPage(doc);
    y = 35;
  }

  // Signature box (rental style - rounded rect with light bg)
  doc.setDrawColor(COLORS.border.r, COLORS.border.g, COLORS.border.b);
  doc.setFillColor(COLORS.lightBg.r, COLORS.lightBg.g, COLORS.lightBg.b);
  doc.roundedRect(MARGIN_LEFT, y, contentWidth, blockH, 2, 2, "FD");

  const leftX = MARGIN_LEFT + 5;
  const rightX = pw / 2 + 8;
  const halfW = contentWidth / 2 - 10;

  // Left: CN Solution — Digital Signature
  doc.setFontSize(FONT_SIZE.body);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(COLORS.text.r, COLORS.text.g, COLORS.text.b);
  doc.text("CN SOLUTION S.R.L.", leftX, y + 6);
  doc.setFontSize(FONT_SIZE.small);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(COLORS.muted.r, COLORS.muted.g, COLORS.muted.b);
  doc.text("Amm. Unico: Carmine Zincone", leftX, y + 11);
  doc.text(`Data: ${new Date().toLocaleDateString("it-IT")}`, leftX, y + 16);
  // Digital signature
  doc.setFontSize(12);
  doc.setFont("helvetica", "bolditalic");
  doc.setTextColor(COLORS.primary.r, COLORS.primary.g, COLORS.primary.b);
  doc.text("Carmine Zincone", leftX, y + 25);
  doc.setFontSize(5);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(COLORS.muted.r, COLORS.muted.g, COLORS.muted.b);
  doc.text("Firmato digitalmente — D.Lgs. 82/2005", leftX, y + 29);

  // Right: Client signature
  doc.setFontSize(FONT_SIZE.body);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(COLORS.text.r, COLORS.text.g, COLORS.text.b);
  doc.text("FIRMA E TIMBRO DEL CLIENTE", rightX, y + 6);
  doc.setFontSize(FONT_SIZE.small);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(COLORS.muted.r, COLORS.muted.g, COLORS.muted.b);
  doc.text("Per accettazione", rightX, y + 11);
  // Signature line
  doc.setDrawColor(COLORS.text.r, COLORS.text.g, COLORS.text.b);
  doc.setLineWidth(0.5);
  doc.line(rightX, y + 25, rightX + halfW, y + 25);
  doc.setFontSize(FONT_SIZE.tiny);
  doc.text("Firma", rightX, y + 29);
  doc.line(rightX, y + 32, rightX + halfW / 2, y + 32);
  doc.text("Data", rightX, y + 35);

  doc.setTextColor(0, 0, 0);
  return y + blockH + 3;
}

// ========== Footer (matches rental style) ==========

export function addFooter(doc: jsPDF, docRef: string) {
  const totalPages = doc.getNumberOfPages();
  const pw = doc.internal.pageSize.getWidth();
  const ph = doc.internal.pageSize.getHeight();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setFontSize(FONT_SIZE.tiny);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(COLORS.muted.r, COLORS.muted.g, COLORS.muted.b);
    doc.text(`CN SOLUTION S.R.L. — ${docRef}`, MARGIN_LEFT, ph - 8);
    doc.text(`Pag. ${i}/${totalPages}`, pw - MARGIN_RIGHT, ph - 8, { align: "right" });
  }
  doc.setTextColor(0, 0, 0);
}

// ========== Paragraphs ==========

export function drawParagraph(doc: jsPDF, y: number, text: string, fontSize = FONT_SIZE.small, indent = 0): number {
  doc.setFontSize(fontSize);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(COLORS.text.r, COLORS.text.g, COLORS.text.b);
  doc.setCharSpace(0);
  const pw = doc.internal.pageSize.getWidth();
  const startX = MARGIN_LEFT + indent;
  const maxW = pw - startX - MARGIN_RIGHT;
  const lines = doc.splitTextToSize(text, maxW);
  const lineH = fontSize * 0.42;
  for (const line of lines) {
    y = checkPage(doc, y, lineH + 2);
    doc.text(line, startX, y);
    y += lineH;
  }
  doc.setTextColor(0, 0, 0);
  return y + 1.5;
}

// ========== Article titles ==========

export function drawArticleTitle(doc: jsPDF, y: number, title: string): number {
  y = checkPage(doc, y, 8);
  doc.setFontSize(FONT_SIZE.body);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(COLORS.primary.r, COLORS.primary.g, COLORS.primary.b);
  doc.setCharSpace(0);
  const pw = doc.internal.pageSize.getWidth();
  const lines = doc.splitTextToSize(title, pw - MARGIN_LEFT - MARGIN_RIGHT);
  for (const line of lines) {
    doc.text(line, MARGIN_LEFT, y);
    y += 4;
  }
  doc.setFont("helvetica", "normal");
  doc.setTextColor(0, 0, 0);
  return y + 0.5;
}

// ========== Bullet lists ==========

export function drawBulletList(doc: jsPDF, y: number, items: string[], options: { checked?: boolean; indent?: number; fontSize?: number } = {}): number {
  const { indent = MARGIN_LEFT + 4, fontSize = FONT_SIZE.small } = options;
  const pw = doc.internal.pageSize.getWidth();
  const maxW = pw - indent - MARGIN_RIGHT;
  doc.setFontSize(fontSize);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(COLORS.text.r, COLORS.text.g, COLORS.text.b);
  doc.setCharSpace(0);
  for (const item of items) {
    y = checkPage(doc, y, 5);
    const bullet = options.checked !== undefined ? (options.checked ? "[X]" : "[ ]") : "-";
    const wrappedLines = doc.splitTextToSize(`${bullet}  ${item}`, maxW);
    for (let li = 0; li < wrappedLines.length; li++) {
      doc.text(wrappedLines[li], li === 0 ? indent : indent + 4, y);
      y += fontSize * 0.42;
    }
    y += 0.5;
  }
  doc.setTextColor(0, 0, 0);
  return y + 1;
}

// ========== Info boxes ==========

export function drawInfoBox(doc: jsPDF, y: number, text: string, width?: number): number {
  const pw = doc.internal.pageSize.getWidth();
  const boxW = width || pw - MARGIN_LEFT - MARGIN_RIGHT;
  doc.setFontSize(FONT_SIZE.small);
  const lines = doc.splitTextToSize(text, boxW - 8);
  const boxH = Math.max(lines.length * 3.5 + 5, 10);
  y = checkPage(doc, y, boxH + 3);
  doc.setFillColor(COLORS.lightBg.r, COLORS.lightBg.g, COLORS.lightBg.b);
  doc.roundedRect(MARGIN_LEFT, y, boxW, boxH, 2, 2, "F");
  doc.setDrawColor(COLORS.primary.r, COLORS.primary.g, COLORS.primary.b);
  doc.setLineWidth(0.3);
  doc.roundedRect(MARGIN_LEFT, y, boxW, boxH, 2, 2, "S");
  doc.setFont("helvetica", "italic");
  doc.setTextColor(COLORS.primary.r, COLORS.primary.g, COLORS.primary.b);
  let ty = y + 4;
  for (const line of lines) {
    doc.text(line, MARGIN_LEFT + 4, ty);
    ty += 3.5;
  }
  doc.setFont("helvetica", "normal");
  doc.setTextColor(0, 0, 0);
  return y + boxH + 3;
}

// ========== Text areas ==========

export function drawTextArea(doc: jsPDF, y: number, height = 18): number {
  const pw = doc.internal.pageSize.getWidth();
  const boxW = pw - MARGIN_LEFT - MARGIN_RIGHT;
  y = checkPage(doc, y, height + 3);
  doc.setFillColor(255, 255, 255);
  doc.roundedRect(MARGIN_LEFT, y, boxW, height, 1.5, 1.5, "F");
  doc.setDrawColor(COLORS.border.r, COLORS.border.g, COLORS.border.b);
  doc.setLineWidth(0.3);
  doc.roundedRect(MARGIN_LEFT, y, boxW, height, 1.5, 1.5, "S");
  doc.setDrawColor(230, 230, 230);
  doc.setLineWidth(0.1);
  for (let ly = y + 6; ly < y + height - 1; ly += 5) {
    doc.line(MARGIN_LEFT + 3, ly, MARGIN_LEFT + boxW - 3, ly);
  }
  return y + height + 3;
}
