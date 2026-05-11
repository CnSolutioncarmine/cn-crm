import jsPDF from "jspdf";
import QRCode from "qrcode";
import JSZip from "jszip";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";

export interface LabelTemplate {
  name: string;
  width_mm: number;
  height_mm: number;
  bleed_mm: number;
  logo_url?: string | null;
  brand_color: string;
  title_text: string;
  subtitle_text: string;
  phone_text?: string | null;
  qr_size_pct: number;
  show_short_code: boolean;
}

export interface LabelInput {
  short_code: string;
  url: string; // full URL to encode in QR
}

const PUBLIC_BASE = "https://crm.cnsolution.it/p";

// Template PDF ufficiale CN Solution 110x60mm con riquadro QR vuoto a destra
const TEMPLATE_PDF_URL = "/labels/etichetta-cn-solution-110x60.pdf";

// Layout interno al riquadro bianco "SCANSIONA IL QR CODE",
// misurato pixel-precise dal PDF originale 110x60mm:
//   riquadro bianco: x=[71.58, 108.98]mm  y=[12.27, 46.88]mm
//   centro X = 90.28mm  larghezza utile = 37.4mm  altezza utile = 34.6mm
const TEMPLATE = {
  widthMm: 110,
  heightMm: 60,
  qrSizeMm: 24,            // QR 24x24mm (lascia spazio per codice sotto)
  qrCenterXMm: 90.28,      // centro orizzontale del riquadro bianco
  qrTopYMm: 14.0,          // top del QR (1.7mm dal bordo superiore del riquadro)
  codeBaselineYMm: 43.5,   // baseline del codice short_code, sotto al QR
  codeFontSizePt: 11,
};

const MM_TO_PT = 72 / 25.4;

export function buildLabelUrl(short_code: string): string {
  return `${PUBLIC_BASE}/${short_code}`;
}

let cachedTemplateBytes: ArrayBuffer | null = null;
async function loadTemplateBytes(): Promise<ArrayBuffer> {
  if (cachedTemplateBytes) return cachedTemplateBytes;
  const res = await fetch(TEMPLATE_PDF_URL);
  if (!res.ok) throw new Error("Impossibile caricare il template etichetta");
  cachedTemplateBytes = await res.arrayBuffer();
  return cachedTemplateBytes;
}

async function renderQrPngBytes(text: string, sizePx = 800): Promise<Uint8Array> {
  const dataUrl = await QRCode.toDataURL(text, {
    width: sizePx,
    margin: 0,
    errorCorrectionLevel: "H",
    color: { dark: "#000000", light: "#FFFFFF" },
  });
  const base64 = dataUrl.split(",")[1];
  const bin = atob(base64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

/**
 * Genera una singola etichetta CN Solution 110x60mm sovrapponendo il QR univoco
 * sopra il template grafico ufficiale.
 */
export async function generateBrandedLabelPdf(label: LabelInput): Promise<Blob> {
  const templateBytes = await loadTemplateBytes();
  const pdfDoc = await PDFDocument.load(templateBytes);
  const page = pdfDoc.getPages()[0];
  if (!page) throw new Error("Template PDF senza pagine");

  const qrBytes = await renderQrPngBytes(label.url, 800);
  const qrImage = await pdfDoc.embedPng(qrBytes);

  const sizePt = TEMPLATE.qrSizeMm * MM_TO_PT;
  const centerXPt = TEMPLATE.qrCenterXMm * MM_TO_PT;
  const pageHeightPt = page.getHeight(); // pdf-lib: origine basso-sinistra

  // QR centrato orizzontalmente, ancorato al top del riquadro
  const qrTopPt = pageHeightPt - TEMPLATE.qrTopYMm * MM_TO_PT;
  page.drawImage(qrImage, {
    x: centerXPt - sizePt / 2,
    y: qrTopPt - sizePt,
    width: sizePt,
    height: sizePt,
  });

  // Codice short_code stampato sotto al QR, centrato orizzontalmente
  const font = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const fontSize = TEMPLATE.codeFontSizePt;
  const textWidth = font.widthOfTextAtSize(label.short_code, fontSize);
  const baselineY = pageHeightPt - TEMPLATE.codeBaselineYMm * MM_TO_PT;
  page.drawText(label.short_code, {
    x: centerXPt - textWidth / 2,
    y: baselineY,
    size: fontSize,
    font,
    color: rgb(0, 74 / 255, 147 / 255), // corporate blue #004A93
  });

  const out = await pdfDoc.save();
  return new Blob([out as BlobPart], { type: "application/pdf" });
}

/** Multi-etichetta: ogni etichetta = una pagina PDF distinta col proprio QR */
export async function generateBrandedLabelsMultiPdf(labels: LabelInput[]): Promise<Blob> {
  const merged = await PDFDocument.create();
  for (const label of labels) {
    const single = await generateBrandedLabelPdf(label);
    const buf = await single.arrayBuffer();
    const src = await PDFDocument.load(buf);
    const [copied] = await merged.copyPages(src, [0]);
    merged.addPage(copied);
  }
  const out = await merged.save();
  return new Blob([out as BlobPart], { type: "application/pdf" });
}

/** ZIP di etichette brandizzate, una per file */
export async function generateBrandedLabelsZip(labels: LabelInput[]): Promise<Blob> {
  const zip = new JSZip();
  for (const l of labels) {
    const blob = await generateBrandedLabelPdf(l);
    const buf = await blob.arrayBuffer();
    zip.file(`etichetta-${l.short_code}.pdf`, buf);
  }
  return await zip.generateAsync({ type: "blob" });
}

async function renderQrDataUrl(text: string, sizePx = 600, color = "#000000"): Promise<string> {
  return await QRCode.toDataURL(text, {
    width: sizePx,
    margin: 1,
    errorCorrectionLevel: "H",
    color: { dark: color, light: "#FFFFFF" },
  });
}

async function loadImageAsDataUrl(url: string): Promise<string | null> {
  try {
    const res = await fetch(url);
    const blob = await res.blob();
    return await new Promise((resolve) => {
      const r = new FileReader();
      r.onload = () => resolve(r.result as string);
      r.onerror = () => resolve(null);
      r.readAsDataURL(blob);
    });
  } catch { return null; }
}

async function drawLabel(
  pdf: jsPDF,
  template: LabelTemplate,
  label: LabelInput,
  offsetX: number,
  offsetY: number,
  cachedLogo?: string | null,
) {
  const w = template.width_mm;
  const h = template.height_mm;

  // Background
  pdf.setFillColor(255, 255, 255);
  pdf.rect(offsetX, offsetY, w, h, "F");

  // Brand color top bar
  const c = hexToRgb(template.brand_color);
  pdf.setFillColor(c.r, c.g, c.b);
  pdf.rect(offsetX, offsetY, w, 6, "F");

  // Logo
  let cursorY = offsetY + 8;
  if (cachedLogo) {
    try {
      const logoH = 7;
      pdf.addImage(cachedLogo, "PNG", offsetX + (w - 20) / 2, cursorY, 20, logoH, undefined, "FAST");
      cursorY += logoH + 2;
    } catch { /* ignore */ }
  } else {
    pdf.setTextColor(c.r, c.g, c.b);
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(10);
    pdf.text("CN Solution", offsetX + w / 2, cursorY + 3, { align: "center" });
    cursorY += 6;
  }

  // Title
  pdf.setTextColor(20, 20, 20);
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(Math.min(10, w / 6));
  const titleLines = pdf.splitTextToSize(template.title_text, w - 6);
  pdf.text(titleLines, offsetX + w / 2, cursorY + 3, { align: "center" });
  cursorY += titleLines.length * 4 + 2;

  // QR
  const qrPx = 800;
  const qrSizeMm = (w * template.qr_size_pct) / 100;
  const qrDataUrl = await renderQrDataUrl(label.url, qrPx, template.brand_color);
  const qrX = offsetX + (w - qrSizeMm) / 2;
  pdf.addImage(qrDataUrl, "PNG", qrX, cursorY, qrSizeMm, qrSizeMm, undefined, "FAST");
  cursorY += qrSizeMm + 2;

  // Short code
  if (template.show_short_code) {
    pdf.setFont("courier", "bold");
    pdf.setFontSize(Math.min(14, w / 4.5));
    pdf.setTextColor(c.r, c.g, c.b);
    pdf.text(label.short_code, offsetX + w / 2, cursorY + 4, { align: "center" });
    cursorY += 6;
  }

  // Subtitle
  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(7);
  pdf.setTextColor(80, 80, 80);
  const subLines = pdf.splitTextToSize(template.subtitle_text, w - 6);
  pdf.text(subLines, offsetX + w / 2, cursorY + 2, { align: "center" });
  cursorY += subLines.length * 3 + 1;

  // Phone
  if (template.phone_text) {
    pdf.setFontSize(6);
    pdf.setTextColor(120, 120, 120);
    pdf.text(`☎ ${template.phone_text}`, offsetX + w / 2, offsetY + h - 2, { align: "center" });
  }

  // Border
  pdf.setDrawColor(220, 220, 220);
  pdf.setLineWidth(0.1);
  pdf.rect(offsetX, offsetY, w, h);
}

function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const m = hex.replace("#", "").match(/^([\da-f]{2})([\da-f]{2})([\da-f]{2})$/i);
  if (!m) return { r: 0, g: 74, b: 147 };
  return { r: parseInt(m[1], 16), g: parseInt(m[2], 16), b: parseInt(m[3], 16) };
}

/** Single label: PDF sized exactly to label */
export async function generateSingleLabelPdf(template: LabelTemplate, label: LabelInput): Promise<Blob> {
  const pdf = new jsPDF({
    unit: "mm",
    format: [template.width_mm, template.height_mm],
    orientation: template.width_mm > template.height_mm ? "landscape" : "portrait",
  });
  const logo = template.logo_url ? await loadImageAsDataUrl(template.logo_url) : null;
  await drawLabel(pdf, template, label, 0, 0, logo);
  return pdf.output("blob");
}

/** One label per A4 page */
export async function generateLabelsOnePerPagePdf(template: LabelTemplate, labels: LabelInput[]): Promise<Blob> {
  const pdf = new jsPDF({ unit: "mm", format: "a4", orientation: "portrait" });
  const pageW = 210, pageH = 297;
  const logo = template.logo_url ? await loadImageAsDataUrl(template.logo_url) : null;
  for (let i = 0; i < labels.length; i++) {
    if (i > 0) pdf.addPage();
    const x = (pageW - template.width_mm) / 2;
    const y = (pageH - template.height_mm) / 2;
    await drawLabel(pdf, template, labels[i], x, y, logo);
  }
  return pdf.output("blob");
}

/** Grid layout on A4 */
export async function generateLabelsGridPdf(template: LabelTemplate, labels: LabelInput[]): Promise<Blob> {
  const pdf = new jsPDF({ unit: "mm", format: "a4", orientation: "portrait" });
  const pageW = 210, pageH = 297;
  const margin = 10;
  const gap = 4;
  const cols = Math.max(1, Math.floor((pageW - margin * 2 + gap) / (template.width_mm + gap)));
  const rows = Math.max(1, Math.floor((pageH - margin * 2 + gap) / (template.height_mm + gap)));
  const perPage = cols * rows;
  const startX = margin + (pageW - margin * 2 - (cols * template.width_mm + (cols - 1) * gap)) / 2;
  const startY = margin;
  const logo = template.logo_url ? await loadImageAsDataUrl(template.logo_url) : null;

  for (let i = 0; i < labels.length; i++) {
    const idxOnPage = i % perPage;
    if (i > 0 && idxOnPage === 0) pdf.addPage();
    const col = idxOnPage % cols;
    const row = Math.floor(idxOnPage / cols);
    const x = startX + col * (template.width_mm + gap);
    const y = startY + row * (template.height_mm + gap);
    await drawLabel(pdf, template, labels[i], x, y, logo);
  }
  return pdf.output("blob");
}

/** ZIP of single PDFs */
export async function generateLabelsZip(template: LabelTemplate, labels: LabelInput[]): Promise<Blob> {
  const zip = new JSZip();
  for (const l of labels) {
    const blob = await generateSingleLabelPdf(template, l);
    const buf = await blob.arrayBuffer();
    zip.file(`etichetta-${l.short_code}.pdf`, buf);
  }
  return await zip.generateAsync({ type: "blob" });
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(url); a.remove(); }, 0);
}
