import jsPDF from 'jspdf';
import { supabase } from '@/integrations/supabase/client';
import defaultCompanyLogo from '@/assets/logo-cn-solution.png';

// ─── COLORS (CN Solution brand — refined) ───
const BLUE: [number, number, number] = [0, 74, 147];        // #004A93
const DARK_BLUE: [number, number, number] = [0, 51, 102];   // #003366
const LIGHT_BLUE: [number, number, number] = [20, 100, 170];
const BLACK: [number, number, number] = [30, 30, 30];
const WHITE: [number, number, number] = [255, 255, 255];
const SECTION_BG: [number, number, number] = [245, 247, 250]; // #F5F7FA
const ALT_ROW: [number, number, number] = [248, 250, 253];
const GRAY: [number, number, number] = [120, 120, 120];
const DARK_GRAY: [number, number, number] = [60, 60, 65];
const BORDER_GRAY: [number, number, number] = [200, 210, 220];
const GREEN_CHECK: [number, number, number] = [0, 150, 80];
const FOOTER_BG: [number, number, number] = [50, 55, 65];

const COMPANY = {
  name: 'CN SOLUTION S.R.L.',
  address: 'Viale della Resistenza 227',
  city: '80145 Napoli (NA)',
  vat: 'P.IVA 10553711218',
  phone: 'Tel. +39 366 715 7421',
  email: 'amministrazione@cnsolution.it',
  pec: 'cnsolution@pec.it',
};

const IVA_RATE = 0.22;

// ─── INTERFACES ────────────────────────────────────────────

export interface PreventivoLine {
  description: string;
  importo_rata: number;
  quantita: number;
  totale: number;
  sconto?: number;
  list_price?: number;
  garanzia?: string;
  notes?: string;
  model_id?: string;
  image_url?: string;
  model_description?: string;
  quote_specs_summary?: string;
  nr_rate?: number;
  frequenza_fatturazione?: string;
  importo_rata_periodo?: number;
  tipo?: string;
  copie_bw_incluse?: number;
  copie_colore_incluse?: number;
  eccedenza_bw?: number;
  eccedenza_colore?: number;
  eccedenza_scansioni?: number;
  soglia_bw?: number;
  soglia_colore?: number;
  conguaglio_copie_bw?: string;
  conguaglio_copie_colore?: string;
  conguaglio_eccedenze?: string;
  omaggi?: string;
  services?: PreventivoService[];
  product_category?: string;
}

export interface PreventivoService {
  name: string;
  icon_type: string;
  included: boolean;
}

export interface PreventivoData {
  mode: 'noleggio' | 'vendita';
  ragione_sociale: string;
  partita_iva?: string;
  codice_fiscale?: string;
  sede_legale?: string;
  telefono?: string;
  cellulare?: string;
  email?: string;
  pec?: string;
  codice_univoco?: string;
  referente?: string;
  iban?: string;
  sede_operativa?: string;
  lines: PreventivoLine[];
  canone_cumulativo?: boolean;
  contatore_unico?: boolean;
  copie_bw_incluse?: number;
  copie_colore_incluse?: number;
  eccedenza_bw?: number;
  eccedenza_colore?: number;
  eccedenza_scansioni?: number;
  duration_months?: number;
  sla?: string;
  assistance_included?: boolean;
  toner_included?: boolean;
  installation_included?: boolean;
  old_machine_pickup?: boolean;
  early_termination_penalty?: number;
  valid_days?: number;
  termini_pagamento?: string;
  validita_offerta?: string;
  acconto?: number;
  condizioni_consegna?: string;
  riferimento_ordine?: string;
  notes?: string;
  note_installazione?: string;
  documenti_necessari?: string;
  gdpr_consenso?: boolean | null;
  gdpr_codice_fiscale?: string;
  agent_name?: string;
  agent_email?: string;
  agent_phone?: string;
  signature_data?: string | null;
  signer_name?: string;
  signed_at?: string;
  luogo_firma?: string;
  device_info?: string;
  ip_address?: string;
  otp_verified?: boolean;
  quote_number?: string;
  status?: string;
  created_at?: string;
  services?: PreventivoService[];
  company_logo_url?: string | null;
}

interface ModelSpec {
  spec_group: string;
  spec_key: string;
  spec_value: string;
  sort_order: number;
}

interface ImageInfo {
  base64: string;
  width: number;
  height: number;
}

interface PdfCtx {
  doc: jsPDF;
  y: number;
  pw: number;
  ph: number;
  m: number;
  cw: number;
}

// ─── HELPERS ───────────────────────────────────────────────

function checkPage(ctx: PdfCtx, needed: number): void {
  if (ctx.y + needed > ctx.ph - 28) {
    ctx.doc.addPage();
    ctx.y = 12;
  }
}

function drawWrapped(ctx: PdfCtx, text: string, fontSize: number, lineH: number, indent = 0): void {
  const { doc, m, cw } = ctx;
  doc.setFontSize(fontSize);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(...BLACK);
  (doc as any).setCharSpace?.(0);
  const maxW = cw - indent - 4;
  const lines = doc.splitTextToSize(text, maxW);
  for (const line of lines) {
    checkPage(ctx, lineH + 2);
    doc.setFontSize(fontSize);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(...BLACK);
    (doc as any).setCharSpace?.(0);
    doc.text(line, m + indent + 1, ctx.y);
    ctx.y += lineH;
  }
}

function normalizePdfText(input?: string | null): string {
  if (!input) return '';

  const unicodeSpaces = /[\u00A0\u1680\u180E\u2000-\u200F\u2028-\u202F\u205F\u2060\u3000\uFEFF]/g;
  const spacedLetters = /\b(?:[A-Za-zÀ-ÖØ-öø-ÿ]\s){3,}[A-Za-zÀ-ÖØ-öø-ÿ]\b/g;

  return input
    .replace(/\r\n?/g, '\n')
    .replace(unicodeSpaces, ' ')
    .split('\n')
    .map((line) =>
      line
        .replace(spacedLetters, (chunk) => chunk.replace(/\s+/g, ''))
        .replace(/\s{2,}/g, ' ')
        .trim(),
    )
    .join('\n')
    .trim();
}

const FREQ_LABELS: Record<string, string> = { M: 'Mensile', T: 'Trimestrale', S: 'Semestrale', A: 'Annuale' };
const TERMINI_LABELS: Record<string, string> = {
  a_vista: 'A vista', '30gg': '30 giorni', '60gg': '60 giorni', '90gg': '90 giorni',
  '30_60gg': '30/60 giorni', '30_60_90gg': '30/60/90 giorni', personalizzato: 'Personalizzato',
};

// ─── FETCH DATA ───────────────────────────────────────────

async function fetchModelSpecs(modelId: string): Promise<ModelSpec[]> {
  const { data } = await supabase
    .from('model_specs')
    .select('spec_group, spec_key, spec_value, sort_order')
    .eq('model_id', modelId)
    .order('spec_group')
    .order('sort_order');
  return (data || []) as ModelSpec[];
}

async function fetchModelData(modelId: string): Promise<{ image_url?: string; quote_description?: string; quote_specs_summary?: string } | null> {
  const { data } = await supabase
    .from('machine_models')
    .select('image_url, quote_description, quote_specs_summary')
    .eq('id', modelId)
    .single();
  return data;
}

async function loadImageAsBase64(url: string): Promise<{ base64: string; width: number; height: number } | null> {
  try {
    const response = await fetch(url);
    const blob = await response.blob();
    return await new Promise<{ base64: string; width: number; height: number }>((resolve, reject) => {
      const img = new Image();
      const objectUrl = URL.createObjectURL(blob);
      img.onload = () => {
        URL.revokeObjectURL(objectUrl);
        const MAX_W = 800;
        const MAX_H = 800;
        let { width, height } = img;
        const origW = width;
        const origH = height;
        if (width > MAX_W || height > MAX_H) {
          const ratio = Math.min(MAX_W / width, MAX_H / height);
          width = Math.round(width * ratio);
          height = Math.round(height * ratio);
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) { reject(new Error('no ctx')); return; }
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, width, height);
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(img, 0, 0, width, height);
        resolve({ base64: canvas.toDataURL('image/png'), width: origW, height: origH });
      };
      img.onerror = () => { URL.revokeObjectURL(objectUrl); reject(new Error('load err')); };
      img.crossOrigin = 'anonymous';
      img.src = objectUrl;
    });
  } catch {
    return null;
  }
}

async function tryLoadLogo(companyLogoUrl?: string | null): Promise<{ base64: string; aspectRatio: number } | null> {
  const loadUrl = async (url: string): Promise<{ base64: string; aspectRatio: number } | null> => {
    try {
      const response = await fetch(url);
      const blob = await response.blob();
      return await new Promise((resolve, reject) => {
        const img = new Image();
        const objectUrl = URL.createObjectURL(blob);
        img.onload = () => {
          URL.revokeObjectURL(objectUrl);
          const canvas = document.createElement('canvas');
          canvas.width = img.width;
          canvas.height = img.height;
          const cx = canvas.getContext('2d');
          if (!cx) { reject(new Error('no ctx')); return; }
          cx.drawImage(img, 0, 0);
          resolve({ base64: canvas.toDataURL('image/png'), aspectRatio: img.width / img.height });
        };
        img.onerror = () => { URL.revokeObjectURL(objectUrl); reject(new Error('load err')); };
        img.crossOrigin = 'anonymous';
        img.src = objectUrl;
      });
    } catch {
      return null;
    }
  };

  // Try company logo first
  if (companyLogoUrl) {
    const result = await loadUrl(companyLogoUrl);
    if (result) return result;
  }

  // Fallback to default logo
  try {
    const response = await fetch(defaultCompanyLogo);
    const blob = await response.blob();
    return await new Promise((resolve, reject) => {
      const img = new Image();
      const objectUrl = URL.createObjectURL(blob);
      img.onload = () => {
        URL.revokeObjectURL(objectUrl);
        const canvas = document.createElement('canvas');
        canvas.width = img.width;
        canvas.height = img.height;
        const cx = canvas.getContext('2d');
        if (!cx) { reject(new Error('no ctx')); return; }
        cx.drawImage(img, 0, 0);
        resolve({ base64: canvas.toDataURL('image/png'), aspectRatio: img.width / img.height });
      };
      img.onerror = () => { URL.revokeObjectURL(objectUrl); reject(new Error('load err')); };
      img.crossOrigin = 'anonymous';
      img.src = objectUrl;
    });
  } catch {
    return null;
  }
}

// ─── SECTION HEADER (refined: thin blue left border + gray bg) ──

function drawSectionHeader(ctx: PdfCtx, title: string, compact = false): void {
  const { doc, m, cw } = ctx;
  const h = compact ? 5.5 : 7;
  const gap = compact ? 7 : 9;
  checkPage(ctx, gap + 2);
  doc.setFillColor(238, 243, 250);
  doc.roundedRect(m, ctx.y, cw, h, 1.5, 1.5, 'F');
  doc.setFillColor(...BLUE);
  doc.roundedRect(m, ctx.y, 2.5, h, 1, 1, 'F');
  doc.setDrawColor(200, 215, 235);
  doc.line(m, ctx.y + h, m + cw, ctx.y + h);
  doc.setTextColor(...DARK_BLUE);
  doc.setFontSize(compact ? 7.5 : 8.5);
  doc.setFont('helvetica', 'bold');
  (doc as any).setCharSpace?.(0);
  doc.text(title, m + 7, ctx.y + (compact ? 3.8 : 5));
  doc.setTextColor(...BLACK);
  ctx.y += gap;
}

// ─── FOOTER BAR (with signature area) ──

function drawPageFooter(ctx: PdfCtx): void {
  const { doc, pw, ph, m, cw } = ctx;
  
  // ── Signature strip above footer ──
  const stripH = 20;
  const stripY = ph - 10 - stripH;
  const colW = cw / 2 - 3;

  doc.setFillColor(248, 250, 253);
  doc.roundedRect(m, stripY, cw, stripH, 1.5, 1.5, 'F');
  doc.setDrawColor(210, 220, 235);
  doc.setLineWidth(0.25);
  doc.roundedRect(m, stripY, cw, stripH, 1.5, 1.5);

  const leftX = m + 5;
  doc.setFontSize(6);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(...DARK_BLUE);
  (doc as any).setCharSpace?.(0);
  doc.text('DATA', leftX, stripY + 5);
  doc.setDrawColor(...BLUE);
  doc.setLineWidth(0.4);
  doc.line(leftX, stripY + 14, leftX + colW - 6, stripY + 14);
  doc.setLineWidth(0.2);

  doc.setDrawColor(210, 220, 235);
  doc.setLineWidth(0.25);
  doc.line(m + cw / 2, stripY + 3, m + cw / 2, stripY + stripH - 3);

  const rightX = m + cw / 2 + 5;
  doc.setFontSize(6);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(...DARK_BLUE);
  (doc as any).setCharSpace?.(0);
  doc.text('FIRMA E TIMBRO CLIENTE', rightX, stripY + 5);
  doc.setDrawColor(...BLUE);
  doc.setLineWidth(0.4);
  doc.line(rightX, stripY + 14, rightX + colW - 6, stripY + 14);
  doc.setLineWidth(0.2);

  doc.setTextColor(...BLACK);
  doc.setDrawColor(...BORDER_GRAY);

  // ── Footer bar ──
  const footerY = ph - 9;
  doc.setFillColor(35, 40, 50);
  doc.rect(0, footerY, pw, 9, 'F');
  doc.setFillColor(45, 50, 60);
  doc.rect(0, footerY, pw, 1, 'F');
  doc.setTextColor(180, 190, 200);
  doc.setFontSize(5.5);
  doc.setFont('helvetica', 'normal');
  (doc as any).setCharSpace?.(0);
  doc.text(`${COMPANY.name} — ${COMPANY.address}, ${COMPANY.city} — ${COMPANY.vat} — ${COMPANY.phone}`, pw / 2, footerY + 5, { align: 'center' });
  doc.setTextColor(...BLACK);
}

// ─── ICON DRAWING HELPERS ──────────────────────────────────

function drawCheckIcon(doc: jsPDF, x: number, y: number, size: number): void {
  doc.setDrawColor(...GREEN_CHECK);
  doc.setLineWidth(0.6);
  doc.line(x, y + size * 0.5, x + size * 0.35, y + size * 0.8);
  doc.line(x + size * 0.35, y + size * 0.8, x + size, y + size * 0.1);
  doc.setLineWidth(0.2);
}

function drawServiceIcon(doc: jsPDF, x: number, y: number, type: string): void {
  const s = 6;
  doc.setDrawColor(...BLUE);
  doc.setFillColor(230, 240, 255);
  doc.circle(x + s / 2, y + s / 2, s / 2, 'F');
  doc.setFillColor(...BLUE);
  
  switch (type) {
    case 'wrench':
      doc.setLineWidth(0.5);
      doc.line(x + 1.5, y + 4.5, x + 4.5, y + 1.5);
      doc.circle(x + 4.5, y + 1.5, 0.8, 'F');
      break;
    case 'toner':
      doc.rect(x + 1.5, y + 1, 3, 4, 'F');
      doc.setFillColor(...WHITE);
      doc.rect(x + 2, y + 2, 2, 1.5, 'F');
      break;
    case 'parts':
      doc.circle(x + 3, y + 3, 1.5, 'F');
      doc.setFillColor(...WHITE);
      doc.circle(x + 3, y + 3, 0.6, 'F');
      break;
    case 'truck':
      doc.setFillColor(...BLUE);
      doc.rect(x + 0.5, y + 2.5, 3, 2, 'F');
      doc.rect(x + 3.5, y + 3, 2, 1.5, 'F');
      doc.setFillColor(...WHITE);
      doc.circle(x + 1.5, y + 4.8, 0.5, 'F');
      doc.circle(x + 4.5, y + 4.8, 0.5, 'F');
      break;
    case 'shield':
      doc.setLineWidth(0.5);
      doc.setDrawColor(...BLUE);
      doc.line(x + 3, y + 0.5, x + 5.5, y + 1.5);
      doc.line(x + 5.5, y + 1.5, x + 5.5, y + 3.5);
      doc.line(x + 5.5, y + 3.5, x + 3, y + 5.5);
      doc.line(x + 3, y + 5.5, x + 0.5, y + 3.5);
      doc.line(x + 0.5, y + 3.5, x + 0.5, y + 1.5);
      doc.line(x + 0.5, y + 1.5, x + 3, y + 0.5);
      break;
    case 'monitor':
      doc.rect(x + 0.8, y + 0.8, 4.4, 3, 'F');
      doc.setFillColor(...WHITE);
      doc.rect(x + 1.3, y + 1.2, 3.4, 2.2, 'F');
      doc.setFillColor(...BLUE);
      doc.rect(x + 2.2, y + 4, 1.6, 0.5, 'F');
      doc.rect(x + 1.5, y + 4.5, 3, 0.4, 'F');
      break;
    default:
      doc.circle(x + 3, y + 3, 1.5, 'F');
      break;
  }
  doc.setLineWidth(0.2);
}

// ─── SERVICES BLOCK (reusable) ─────────────────────────────

function drawServicesBlockWithTitle(ctx: PdfCtx, includedServices: PreventivoService[], title: string = 'SERVIZI INCLUSI'): void {
  const { doc, m, cw } = ctx;
  const nameW = cw - 20;
  const lineH = 3;
  const svcGap = 1;
  let totalBoxH = 3;
  const svcLinesCounts: number[] = [];
  for (const svc of includedServices) {
    doc.setFontSize(7);
    const serviceName = normalizePdfText(svc.name || '');
    const lines = doc.splitTextToSize(serviceName, nameW);
    const count = Math.min(lines.length, 2);
    svcLinesCounts.push(count);
    totalBoxH += count * lineH + svcGap;
  }

  checkPage(ctx, 10 + totalBoxH);
  drawSectionHeader(ctx, title, true);

  const boxStartY = ctx.y;
  doc.setFillColor(250, 252, 255);
  doc.roundedRect(m, boxStartY, cw, totalBoxH, 1.5, 1.5, 'F');
  doc.setDrawColor(210, 225, 245);
  doc.setLineWidth(0.3);
  doc.roundedRect(m, boxStartY, cw, totalBoxH, 1.5, 1.5);
  doc.setLineWidth(0.2);

  ctx.y += 1.5;

  for (let si = 0; si < includedServices.length; si++) {
    const svc = includedServices[si];
    const linesCount = svcLinesCounts[si];
    const itemH = linesCount * lineH + svcGap;

    doc.setFillColor(0, 150, 80);
    doc.circle(m + 5, ctx.y + 1.5, 1.2, 'F');
    doc.setFillColor(...WHITE);
    doc.setDrawColor(...WHITE);
    doc.setLineWidth(0.35);
    doc.line(m + 4.4, ctx.y + 1.5, m + 4.9, ctx.y + 2);
    doc.line(m + 4.9, ctx.y + 2, m + 5.7, ctx.y + 1);
    doc.setLineWidth(0.2);
    doc.setDrawColor(...BORDER_GRAY);

    doc.setFontSize(7);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(...BLACK);
    const serviceName = normalizePdfText(svc.name || '');
    const nameLines = doc.splitTextToSize(serviceName, nameW);
    const displayLines = nameLines.slice(0, 2);
    for (let li = 0; li < displayLines.length; li++) {
      doc.text(displayLines[li], m + 9, ctx.y + 2.5 + (li * lineH), { maxWidth: nameW });
    }

    doc.setFontSize(6);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(0, 140, 70);
    doc.text('Incluso', m + cw - 5, ctx.y + 2.5, { align: 'right' });

    ctx.y += itemH;
  }

  ctx.y += 1;
}

function drawServicesBlock(ctx: PdfCtx, includedServices: PreventivoService[]): void {
  drawServicesBlockWithTitle(ctx, includedServices);
}

function drawServicesBlockAllWithTitle(ctx: PdfCtx, allServices: PreventivoService[], title: string = 'SERVIZI'): void {
  const { doc, m, cw } = ctx;
  const nameW = cw - 20;
  const lineH = 3;
  const svcGap = 1;
  let totalBoxH = 3;
  const svcLinesCounts: number[] = [];
  for (const svc of allServices) {
    doc.setFontSize(7);
    const serviceName = normalizePdfText(svc.name || '');
    const lines = doc.splitTextToSize(serviceName, nameW);
    const count = Math.min(lines.length, 2);
    svcLinesCounts.push(count);
    totalBoxH += count * lineH + svcGap;
  }

  checkPage(ctx, 10 + totalBoxH);
  drawSectionHeader(ctx, title, true);

  const boxStartY = ctx.y;
  doc.setFillColor(250, 252, 255);
  doc.roundedRect(m, boxStartY, cw, totalBoxH, 1.5, 1.5, 'F');
  doc.setDrawColor(210, 225, 245);
  doc.setLineWidth(0.3);
  doc.roundedRect(m, boxStartY, cw, totalBoxH, 1.5, 1.5);
  doc.setLineWidth(0.2);

  ctx.y += 1.5;

  for (let si = 0; si < allServices.length; si++) {
    const svc = allServices[si];
    const linesCount = svcLinesCounts[si];
    const itemH = linesCount * lineH + svcGap;

    if (svc.included) {
      // Green checkmark circle
      doc.setFillColor(0, 150, 80);
      doc.circle(m + 5, ctx.y + 1.5, 1.2, 'F');
      doc.setFillColor(...WHITE);
      doc.setDrawColor(...WHITE);
      doc.setLineWidth(0.35);
      doc.line(m + 4.4, ctx.y + 1.5, m + 4.9, ctx.y + 2);
      doc.line(m + 4.9, ctx.y + 2, m + 5.7, ctx.y + 1);
      doc.setLineWidth(0.2);
      doc.setDrawColor(...BORDER_GRAY);
    } else {
      // Red X circle
      doc.setFillColor(200, 60, 60);
      doc.circle(m + 5, ctx.y + 1.5, 1.2, 'F');
      doc.setFillColor(...WHITE);
      doc.setDrawColor(...WHITE);
      doc.setLineWidth(0.35);
      doc.line(m + 4.3, ctx.y + 0.8, m + 5.7, ctx.y + 2.2);
      doc.line(m + 5.7, ctx.y + 0.8, m + 4.3, ctx.y + 2.2);
      doc.setLineWidth(0.2);
      doc.setDrawColor(...BORDER_GRAY);
    }

    doc.setFontSize(7);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(svc.included ? BLACK[0] : GRAY[0], svc.included ? BLACK[1] : GRAY[1], svc.included ? BLACK[2] : GRAY[2]);
    const serviceName = normalizePdfText(svc.name || '');
    const nameLines = doc.splitTextToSize(serviceName, nameW);
    const displayLines = nameLines.slice(0, 2);
    for (let li = 0; li < displayLines.length; li++) {
      doc.text(displayLines[li], m + 9, ctx.y + 2.5 + (li * lineH), { maxWidth: nameW });
    }

    doc.setFontSize(6);
    doc.setFont('helvetica', 'bold');
    if (svc.included) {
      doc.setTextColor(0, 140, 70);
      doc.text('Incluso', m + cw - 5, ctx.y + 2.5, { align: 'right' });
    } else {
      doc.setTextColor(180, 60, 60);
      doc.text('Non incluso', m + cw - 5, ctx.y + 2.5, { align: 'right' });
    }

    ctx.y += itemH;
  }

  ctx.y += 1;
  doc.setTextColor(...BLACK);
}

// ─── PRODUCT PAGE (FLYER LAYOUT) ──────────────────────────

function drawProductPage(
  ctx: PdfCtx,
  line: PreventivoLine,
  index: number,
  data: PreventivoData,
  imageMap: Map<string, ImageInfo>,
  modelDataMap: Map<string, { quote_description?: string; quote_specs_summary?: string }>,
  logoData: { base64: string; aspectRatio: number } | null
): void {
  const { doc, pw, m, cw } = ctx;
  const isVendita = data.mode === 'vendita';

  // When both canone_cumulativo and contatore_unico are active, items are compact
  // so we can fit multiple on the same page instead of forcing a new page each time
  const compactMulti = !isVendita && !!data.canone_cumulativo && !!data.contatore_unico;

  if (compactMulti && index > 0) {
    // Estimate needed space: hero ~70 + services ~20 + margin
    checkPage(ctx, 80);
    // Draw a separator line between items on the same page
    doc.setDrawColor(200, 215, 235);
    doc.setLineWidth(0.3);
    doc.line(m + 10, ctx.y, m + cw - 10, ctx.y);
    doc.setLineWidth(0.2);
    ctx.y += 4;
  } else {
    if (index > 0) doc.addPage();
    ctx.y = 0;
  }

  // ══════ HEADER — COMPACT ══════
  // Only draw full header for first item or non-compact mode
  if (!compactMulti || index === 0) {
  const headerH = 22;
  doc.setFillColor(...BLUE);
  doc.rect(0, headerH - 1, pw, 1, 'F');
  
  let logoEndX = m;
  if (logoData) {
    try {
      const logoH = 13;
      const logoW = Math.min(logoH * logoData.aspectRatio, 42);
      const logoX = m + 1;
      const logoY = (headerH - logoH) / 2 - 0.5;
      doc.addImage(logoData.base64, 'PNG', logoX, logoY, logoW, logoH);
      logoEndX = logoX + logoW + 3;
    } catch { /* ignore */ }
  }

  (doc as any).setCharSpace?.(0);
  doc.setTextColor(...DARK_BLUE);
  doc.setFontSize(9);
  doc.setFont('helvetica', 'bold');
  doc.text(COMPANY.name, logoEndX, 7);
  doc.setFontSize(5);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(...GRAY);
  (doc as any).setCharSpace?.(0);
  doc.text(`${COMPANY.address} — ${COMPANY.city}`, logoEndX, 11);
  doc.text(`${COMPANY.phone} | ${COMPANY.email}`, logoEndX, 14.5);

  const docLabel = isVendita ? 'PREVENTIVO VENDITA' : 'PREVENTIVO NOLEGGIO';
  doc.setTextColor(...BLUE);
  doc.setFontSize(11);
  doc.setFont('helvetica', 'bold');
  (doc as any).setCharSpace?.(0);
  doc.text(docLabel, pw - m, 7, { align: 'right' });
  
  if (data.quote_number) {
    doc.setFontSize(7);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(...DARK_GRAY);
    (doc as any).setCharSpace?.(0);
    doc.text(data.quote_number, pw - m, 12, { align: 'right' });
  }
  if (data.created_at) {
    doc.setFontSize(6);
    doc.setTextColor(...GRAY);
    (doc as any).setCharSpace?.(0);
    doc.text(`Data: ${new Date(data.created_at).toLocaleDateString('it-IT')}`, pw - m, 16, { align: 'right' });
  }

  doc.setTextColor(...BLACK);
  ctx.y = headerH + 2;

  // Client info bar — compact
  doc.setFillColor(235, 240, 248);
  doc.roundedRect(m, ctx.y, cw, 7, 1, 1, 'F');
  doc.setDrawColor(200, 215, 235);
  doc.roundedRect(m, ctx.y, cw, 7, 1, 1);
  doc.setFontSize(7);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(...DARK_BLUE);
  (doc as any).setCharSpace?.(0);
  doc.text(`Spett.le ${data.ragione_sociale}`, m + 4, ctx.y + 4.5);
  if (data.email) {
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(...GRAY);
    (doc as any).setCharSpace?.(0);
    doc.text(data.email, pw - m - 4, ctx.y + 4.5, { align: 'right' });
  }
  doc.setTextColor(...BLACK);
  ctx.y += 7;
  } // end if !compactMulti || index === 0

  // ══════ PRODUCT HERO SECTION ══════
  const imgKey = line.model_id || line.image_url || '';
  const imgInfo = imageMap.get(imgKey) || (line.image_url ? imageMap.get(line.image_url) : null);
  const modelData = line.model_id ? modelDataMap.get(line.model_id) : null;
  const specsSummary = normalizePdfText(line.quote_specs_summary || modelData?.quote_specs_summary || '');
  const descText = normalizePdfText(line.model_description || modelData?.quote_description || '');

  // Pre-calculate text content height to size the hero box dynamically
  const imgAreaW = cw * 0.32;
  const textAreaX = m + imgAreaW + 4;
  const textAreaW = m + cw - textAreaX - 3;

  // Measure text height needed
  let textContentH = 6;
  const parts = (line.description || 'Prodotto').split(' ');
  const brand = parts[0] || '';
  const model = parts.slice(1).join(' ') || '';
  doc.setFontSize(12);
  const modelTextLines = doc.splitTextToSize(model || brand, textAreaW - 2);
  textContentH += 4; // brand
  textContentH += Math.min(modelTextLines.length, 2) * 5 + 1; // model

  if (descText) {
    doc.setFontSize(6.5);
    const descMaxW = textAreaW - 3;
    const descLines = doc.splitTextToSize(descText, descMaxW);
    textContentH += descLines.length * 2.8 + 2;
  }

  if (specsSummary) {
    const bullets = specsSummary.split('\n').filter(b => b.trim());
    const bulletMaxW = textAreaW - 7;
    doc.setFontSize(6.5);
    for (const bullet of bullets.slice(0, 8)) {
      const bText = normalizePdfText(bullet.replace(/^[-•*✓]\s*/, '').trim());
      if (!bText) continue;
      const bLines = doc.splitTextToSize(bText, bulletMaxW);
      textContentH += Math.min(bLines.length, 2) * 3;
    }
  }

  // Calculate image height respecting aspect ratio
  let imgDrawW = imgAreaW - 6;
  let imgDrawH = 40; // default
  if (imgInfo) {
    const ar = imgInfo.width / imgInfo.height;
    imgDrawH = imgDrawW / ar;
    if (imgDrawH > 55) { imgDrawH = 55; imgDrawW = imgDrawH * ar; }
    if (imgDrawH < 25) imgDrawH = 25;
  }
  const imgAreaH = Math.max(imgDrawH + 6, textContentH + 3);

  const heroStartY = ctx.y;

  // Hero card
  doc.setFillColor(252, 253, 255);
  doc.roundedRect(m, heroStartY, cw, imgAreaH + 2, 2, 2, 'F');
  doc.setDrawColor(190, 205, 225);
  doc.setLineWidth(0.3);
  doc.roundedRect(m, heroStartY, cw, imgAreaH + 2, 2, 2);
  doc.setFillColor(...BLUE);
  doc.rect(m, heroStartY, cw, 1.2, 'F');
  doc.setLineWidth(0.2);

  if (imgInfo) {
    try {
      doc.setFillColor(...WHITE);
      doc.roundedRect(m + 2, heroStartY + 2, imgAreaW - 4, imgAreaH - 2, 1, 1, 'F');
      const imgX = m + 2 + (imgAreaW - 4 - imgDrawW) / 2;
      const imgY = heroStartY + 2 + (imgAreaH - 2 - imgDrawH) / 2;
      doc.addImage(imgInfo.base64, 'PNG', imgX, imgY, imgDrawW, imgDrawH);
    } catch { /* ignore */ }
  } else {
    doc.setFillColor(...WHITE);
    doc.roundedRect(m + 2, heroStartY + 2, imgAreaW - 4, imgAreaH - 2, 1, 1, 'F');
    doc.setFontSize(7);
    doc.setTextColor(...GRAY);
    doc.text('Immagine prodotto', m + imgAreaW / 2, heroStartY + imgAreaH / 2, { align: 'center' });
    doc.setTextColor(...BLACK);
  }

  let textY = heroStartY + 6;

  (doc as any).setCharSpace?.(0);
  doc.setFontSize(8);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(...GRAY);
  doc.text(brand.toUpperCase(), textAreaX, textY);
  textY += 4;
  
  (doc as any).setCharSpace?.(0);
  doc.setFontSize(12);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(...BLACK);
  for (const ml of modelTextLines.slice(0, 2)) {
    (doc as any).setCharSpace?.(0);
    doc.text(ml, textAreaX, textY);
    textY += 5;
  }
  // Show quantity
  if (line.quantita >= 1) {
    doc.setFontSize(8);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...BLUE);
    (doc as any).setCharSpace?.(0);
    doc.text(`Quantità: ${line.quantita}`, textAreaX, textY);
    doc.setTextColor(...BLACK);
    textY += 4;
  }
  textY += 1;

  if (descText) {
    doc.setFontSize(6.5);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(60, 60, 60);
    const descMaxW = textAreaW - 3;
    const descLines = doc.splitTextToSize(descText, descMaxW);
    for (const dl of descLines) {
      doc.text(dl, textAreaX, textY, { maxWidth: descMaxW });
      textY += 2.8;
    }
    textY += 2;
  }

  if (specsSummary) {
    const bullets = specsSummary.split('\n').filter(b => b.trim());
    doc.setFontSize(6.5);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(...BLACK);
    const bulletMaxW = textAreaW - 7;
    for (const bullet of bullets.slice(0, 8)) {
      const bText = normalizePdfText(bullet.replace(/^[-•*✓]\s*/, '').trim());
      if (!bText) continue;
      drawCheckIcon(doc, textAreaX, textY - 2.2, 2.5);
      const bLines = doc.splitTextToSize(bText, bulletMaxW);
      for (const bl of bLines.slice(0, 2)) {
        doc.setFontSize(6.5);
        doc.setFont('helvetica', 'normal');
        doc.setTextColor(...BLACK);
        doc.text(bl, textAreaX + 4.5, textY, { maxWidth: bulletMaxW });
        textY += 3;
      }
    }
  }

  ctx.y = heroStartY + imgAreaH + 3;

  // ══════ CONDIZIONI ECONOMICHE TABLE ══════
  // Skip per-line when canone_cumulativo is active (will be drawn once after all product pages)
  if (!data.canone_cumulativo) {
    drawSectionHeader(ctx, 'CONDIZIONI ECONOMICHE', true);

    const tableRows: { label: string; value: string; highlight?: boolean }[] = [];

    if (isVendita) {
      if (line.list_price && line.list_price > 0) {
        tableRows.push({ label: 'Prezzo di Listino', value: `€ ${(line.list_price).toFixed(2)}` });
      }
      if (line.sconto && line.sconto > 0) {
        tableRows.push({ label: `Sconto (${line.sconto}%)`, value: `- € ${((line.list_price || line.importo_rata || 0) * line.sconto / 100).toFixed(2)}` });
      }
      tableRows.push({ label: 'Prezzo Unitario', value: `€ ${(line.importo_rata || 0).toFixed(2)}` });
      tableRows.push({ label: 'Quantità', value: String(line.quantita || 1) });
      if (line.garanzia) tableRows.push({ label: 'Garanzia', value: line.garanzia });
      tableRows.push({ label: 'Totale (+ IVA)', value: `€ ${(line.totale || 0).toFixed(2)}`, highlight: true });
    } else {
      tableRows.push({ label: 'Canone Mensile (+ IVA)', value: `€ ${(line.importo_rata || 0).toFixed(2)}`, highlight: true });
      if (line.frequenza_fatturazione) tableRows.push({ label: 'Frequenza Fatturazione', value: FREQ_LABELS[line.frequenza_fatturazione] || line.frequenza_fatturazione });
      if (line.nr_rate) tableRows.push({ label: 'N° Rate', value: String(line.nr_rate) });
      if (line.nr_rate && line.frequenza_fatturazione) {
        const freqMonths: Record<string, number> = { M: 1, T: 3, S: 6, A: 12 };
        const mPerRate = freqMonths[line.frequenza_fatturazione] || 1;
        const totalMonths = line.nr_rate * mPerRate;
        const ratePeriodo = line.importo_rata_periodo ?? (line.importo_rata || 0) * mPerRate;
        if (mPerRate > 1) {
          tableRows.push({ label: `Importo Rata ${FREQ_LABELS[line.frequenza_fatturazione] || ''} (+ IVA)`, value: `€ ${ratePeriodo.toFixed(2)}` });
        }
        tableRows.push({ label: 'Durata Contratto', value: `${totalMonths} mesi` });
      }
      tableRows.push({ label: 'Quantità', value: String(line.quantita || 1) });
    }

    const rowH = 5.5;
    doc.setDrawColor(200, 215, 235);
    doc.setLineWidth(0.3);
    doc.roundedRect(m, ctx.y - 0.5, cw, tableRows.length * rowH + 1, 1.5, 1.5);
    doc.setLineWidth(0.2);
    
    for (let r = 0; r < tableRows.length; r++) {
      const row = tableRows[r];
      const rowY = ctx.y;
      
      if (row.highlight) {
        doc.setFillColor(230, 240, 255);
        doc.rect(m + 0.5, rowY, cw - 1, rowH, 'F');
      } else if (r % 2 === 0) {
        doc.setFillColor(248, 250, 253);
        doc.rect(m + 0.5, rowY, cw - 1, rowH, 'F');
      }
      
      if (r < tableRows.length - 1) {
        doc.setDrawColor(220, 230, 245);
        doc.line(m + 4, rowY + rowH, m + cw - 4, rowY + rowH);
      }

      doc.setFontSize(7.5);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(...DARK_GRAY);
      (doc as any).setCharSpace?.(0);
      doc.text(row.label, m + 5, rowY + 3.8);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(row.highlight ? BLUE[0] : DARK_BLUE[0], row.highlight ? BLUE[1] : DARK_BLUE[1], row.highlight ? BLUE[2] : DARK_BLUE[2]);
      doc.setFontSize(row.highlight ? 8.5 : 7.5);
      (doc as any).setCharSpace?.(0);
      doc.text(row.value, m + cw - 5, rowY + 3.8, { align: 'right' });
      ctx.y += rowH;
    }
    ctx.y += 1;
  }

  // ══════ COPIE E CONGUAGLIO (right after condizioni economiche) ══════
  // Skip per-line when contatore_unico is active (will be drawn once after all product pages)
  if (!isVendita && !data.contatore_unico) {
    drawCopieSection(ctx, data, true);
  }

  // ══════ SERVIZI INCLUSI (per-line) ══════
  // Skip when compactMulti — services will be drawn once after all items
  if (!compactMulti) {
    const lineServices = line.services;
    const hasServices = lineServices && lineServices.length > 0;
    
    if (hasServices) {
      if (isVendita) {
        // For vendita: show ALL services with ✓/✗ marks
        drawServicesBlockAllWithTitle(ctx, lineServices);
      } else {
        const includedOnly = lineServices.filter(s => s.included);
        if (includedOnly.length > 0) {
          drawServicesBlock(ctx, includedOnly);
        }
      }
    }
  }

  // ══════ OMAGGI / NOTES ══════
  // Skip omaggi per-line in compactMulti — will be collected after
  if (!compactMulti) {
  const omaggi = line.omaggi;
  if (omaggi) {
    checkPage(ctx, 12);
    doc.setFillColor(255, 250, 235);
    doc.roundedRect(m, ctx.y, cw, 9, 1.5, 1.5, 'F');
    doc.setDrawColor(240, 215, 140);
    doc.roundedRect(m, ctx.y, cw, 9, 1.5, 1.5);
    doc.setFontSize(7.5);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(170, 120, 0);
    doc.text(`🎁 Omaggi: ${omaggi}`, m + 4, ctx.y + 6);
    doc.setTextColor(...BLACK);
    ctx.y += 10;
  }

  if (line.notes) {
    checkPage(ctx, 8);
    doc.setFontSize(7);
    doc.setFont('helvetica', 'italic');
    doc.setTextColor(...GRAY);
    const noteLines = doc.splitTextToSize(`Note: ${line.notes}`, cw - 6);
    for (const nl of noteLines.slice(0, 3)) {
      doc.text(nl, m + 3, ctx.y + 2);
      ctx.y += 3.5;
    }
    doc.setTextColor(...BLACK);
    ctx.y += 1;
  }
  } // end !compactMulti

  drawPageFooter(ctx);
}

// ─── COPIE E CONGUAGLIO SECTION ────────────────────────────

function drawCopieSection(ctx: PdfCtx, data: PreventivoData, compact = false): void {
  const { doc, m, cw } = ctx;

  const copieRows: { label: string; value: string }[] = [];

  const CONGUAGLIO_LABELS: Record<string, string> = {
    mensile: 'Mensile',
    bimestrale: 'Bimestrale',
    trimestrale: 'Trimestrale',
    quadrimestrale: 'Quadrimestrale',
    semestrale: 'Semestrale',
    annuale: 'Annuale',
  };

  const calcSogliaPeriodo = (copieIncluse: number, conguaglio: string): string => {
    const multipliers: Record<string, number> = {
      mensile: 1, bimestrale: 2, trimestrale: 3, quadrimestrale: 4, semestrale: 6, annuale: 12,
    };
    const mult = multipliers[conguaglio] || 1;
    const soglia = copieIncluse * mult;
    const label = CONGUAGLIO_LABELS[conguaglio] || conguaglio;
    return `${soglia.toLocaleString('it-IT')} copie/${label.toLowerCase()}`;
  };

  if (data.contatore_unico) {
    const congBw = data.lines[0]?.conguaglio_copie_bw || 'mensile';
    const congCol = data.lines[0]?.conguaglio_copie_colore || 'mensile';

    if (data.copie_bw_incluse && data.copie_bw_incluse > 0) {
      copieRows.push({ label: 'Copie B/N Incluse/mese', value: data.copie_bw_incluse.toLocaleString('it-IT') });
      copieRows.push({ label: 'Conguaglio B/N', value: CONGUAGLIO_LABELS[congBw] || congBw });
      copieRows.push({ label: 'Soglia periodo B/N', value: calcSogliaPeriodo(data.copie_bw_incluse, congBw) });
    }
    if (data.copie_colore_incluse && data.copie_colore_incluse > 0) {
      copieRows.push({ label: 'Copie Colore Incluse/mese', value: data.copie_colore_incluse.toLocaleString('it-IT') });
      copieRows.push({ label: 'Conguaglio Colore', value: CONGUAGLIO_LABELS[congCol] || congCol });
      copieRows.push({ label: 'Soglia periodo Colore', value: calcSogliaPeriodo(data.copie_colore_incluse, congCol) });
    }
    if (data.eccedenza_bw && data.eccedenza_bw > 0)
      copieRows.push({ label: 'Eccedenza B/N (+ IVA)', value: `€ ${data.eccedenza_bw.toFixed(4)}` });
    if (data.eccedenza_colore && data.eccedenza_colore > 0)
      copieRows.push({ label: 'Eccedenza Colore (+ IVA)', value: `€ ${data.eccedenza_colore.toFixed(4)}` });
    if (data.eccedenza_scansioni && data.eccedenza_scansioni > 0)
      copieRows.push({ label: 'Eccedenza Scansioni (+ IVA)', value: `€ ${data.eccedenza_scansioni.toFixed(4)}` });
  } else {
    for (const line of data.lines) {
      const bw = line.copie_bw_incluse;
      const col = line.copie_colore_incluse;
      const congBw = line.conguaglio_copie_bw || 'mensile';
      const congCol = line.conguaglio_copie_colore || 'mensile';
      if ((bw && bw > 0) || (col && col > 0)) {
        const prefix = data.lines.length > 1 ? `${(line.description || '').substring(0, 25)} — ` : '';
        if (bw && bw > 0) {
          copieRows.push({ label: `${prefix}Copie B/N Incluse/mese`, value: bw.toLocaleString('it-IT') });
          copieRows.push({ label: `${prefix}Conguaglio B/N`, value: CONGUAGLIO_LABELS[congBw] || congBw });
          copieRows.push({ label: `${prefix}Soglia periodo B/N`, value: calcSogliaPeriodo(bw, congBw) });
        }
        if (col && col > 0) {
          copieRows.push({ label: `${prefix}Copie Colore Incluse/mese`, value: col.toLocaleString('it-IT') });
          copieRows.push({ label: `${prefix}Conguaglio Colore`, value: CONGUAGLIO_LABELS[congCol] || congCol });
          copieRows.push({ label: `${prefix}Soglia periodo Colore`, value: calcSogliaPeriodo(col, congCol) });
        }
        if (line.eccedenza_bw && line.eccedenza_bw > 0) copieRows.push({ label: `${prefix}Eccedenza B/N (+ IVA)`, value: `€ ${line.eccedenza_bw.toFixed(4)}` });
        if (line.eccedenza_colore && line.eccedenza_colore > 0) copieRows.push({ label: `${prefix}Eccedenza Colore (+ IVA)`, value: `€ ${line.eccedenza_colore.toFixed(4)}` });
        if (line.eccedenza_scansioni && line.eccedenza_scansioni > 0) copieRows.push({ label: `${prefix}Eccedenza Scansioni (+ IVA)`, value: `€ ${line.eccedenza_scansioni.toFixed(4)}` });
      }
    }
  }

  if (copieRows.length === 0) return;

  ctx.y += 1;
  const rowH = compact ? 6.5 : 8;
  checkPage(ctx, 10 + copieRows.length * rowH);
  const sectionTitle = data.contatore_unico ? 'COPIE E CONGUAGLIO (CONTATORE UNICO)' : 'COPIE E CONGUAGLIO';
  drawSectionHeader(ctx, sectionTitle, compact);

  // Table border
  doc.setDrawColor(200, 215, 235);
  doc.setLineWidth(0.3);
  doc.roundedRect(m, ctx.y - 0.5, cw, copieRows.length * rowH + 1, 1.5, 1.5);
  doc.setLineWidth(0.2);
  
  for (let r = 0; r < copieRows.length; r++) {
    const row = copieRows[r];
    if (r % 2 === 0) {
      doc.setFillColor(248, 250, 253);
      doc.rect(m + 0.5, ctx.y, cw - 1, rowH, 'F');
    }
    if (r < copieRows.length - 1) {
      doc.setDrawColor(220, 230, 245);
      doc.line(m + 4, ctx.y + rowH, m + cw - 4, ctx.y + rowH);
    }

    const fontSize = compact ? 8 : 8.5;
    const textY = compact ? 4.5 : 5.5;
    doc.setFontSize(fontSize);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(...DARK_GRAY);
    (doc as any).setCharSpace?.(0);
    doc.text(row.label, m + 6, ctx.y + textY);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...DARK_BLUE);
    (doc as any).setCharSpace?.(0);
    doc.text(row.value, m + cw - 6, ctx.y + textY, { align: 'right' });
    ctx.y += rowH;
  }
  ctx.y += 1;
}

// ─── FINAL PAGE: TOTALS + CONDITIONS + SIGNATURE + GDPR ───

function drawFinalPage(ctx: PdfCtx, data: PreventivoData): void {
  const { doc, pw, m, cw } = ctx;
  const isVendita = data.mode === 'vendita';

  // If not enough space for at least header + totals section, start new page
  const remainingSpace = ctx.ph - ctx.y - 20;
  if (remainingSpace < 50) {
    doc.addPage();
    ctx.y = 0;
  } else {
    ctx.y += 4;
  }

  // Header — white background + blue accent
  const headerY = ctx.y;
  const headerH = 14;
  doc.setFillColor(...BLUE);
  doc.rect(0, headerY + headerH - 1.5, pw, 1.5, 'F');
  doc.setTextColor(...DARK_BLUE);
  doc.setFontSize(11);
  doc.setFont('helvetica', 'bold');
  (doc as any).setCharSpace?.(0);
  doc.text('RIEPILOGO E CONDIZIONI', pw / 2, headerY + 9, { align: 'center' });
  doc.setTextColor(...BLACK);
  ctx.y = headerY + headerH + 3;

  // ── TOTALS ──
  drawSectionHeader(ctx, isVendita ? 'RIEPILOGO ECONOMICO' : 'RIEPILOGO CANONI');

  if (isVendita) {
    const totaleListino = data.lines.reduce((s, l) => s + ((l.list_price || l.importo_rata || 0) * (l.quantita || 1)), 0);
    const imponibile = data.lines.reduce((s, l) => s + (l.totale || 0), 0);
    const scontoTotale = totaleListino - imponibile;
    const iva = imponibile * IVA_RATE;
    const totale = imponibile + iva;

    const summaryRows: { label: string; value: string; bold?: boolean }[] = [];
    if (scontoTotale > 0.01) {
      summaryRows.push({ label: 'Totale Listino', value: `€ ${totaleListino.toFixed(2)}` });
      summaryRows.push({ label: 'Sconto Totale', value: `- € ${scontoTotale.toFixed(2)}` });
    }
    summaryRows.push({ label: 'Imponibile', value: `€ ${imponibile.toFixed(2)}` });
    summaryRows.push({ label: 'IVA 22%', value: `€ ${iva.toFixed(2)}` });
    summaryRows.push({ label: 'TOTALE', value: `€ ${totale.toFixed(2)}`, bold: true });
    for (const row of summaryRows) {
      doc.setFillColor(row.bold ? 230 : 255, row.bold ? 240 : 255, row.bold ? 255 : 255);
      doc.rect(m, ctx.y, cw, 8, 'F');
      doc.setDrawColor(...BORDER_GRAY);
      doc.line(m, ctx.y + 8, m + cw, ctx.y + 8);
      doc.setFontSize(row.bold ? 10 : 8.5);
      doc.setFont('helvetica', row.bold ? 'bold' : 'normal');
      doc.setTextColor(...BLACK);
      doc.text(row.label, m + 5, ctx.y + 5.5);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(row.bold ? BLUE[0] : BLACK[0], row.bold ? BLUE[1] : BLACK[1], row.bold ? BLUE[2] : BLACK[2]);
      doc.text(row.value, m + cw - 5, ctx.y + 5.5, { align: 'right' });
      ctx.y += 8;
    }
  } else {
    for (const line of data.lines) {
      doc.setFillColor(...ALT_ROW);
      doc.rect(m, ctx.y, cw, 7, 'F');
      doc.setDrawColor(...BORDER_GRAY);
      doc.line(m, ctx.y + 7, m + cw, ctx.y + 7);
      doc.setFontSize(8);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(...BLACK);
      doc.text(line.description || 'Prodotto', m + 5, ctx.y + 5);
      doc.setFont('helvetica', 'bold');
      doc.text(`€ ${((line.importo_rata || 0) * (line.quantita || 1)).toFixed(2)} + IVA /mese`, m + cw - 5, ctx.y + 5, { align: 'right' });
      ctx.y += 7;
    }
    const totalCanone = data.lines.reduce((s, l) => s + ((l.importo_rata || 0) * (l.quantita || 1)), 0);

    // Determine billing frequency (use first line's or default to M)
    const freq = data.lines[0]?.frequenza_fatturazione || 'M';
    const freqMultiplier: Record<string, number> = { M: 1, T: 3, S: 6, A: 12 };
    const mult = freqMultiplier[freq] || 1;
    const freqLabel = FREQ_LABELS[freq] || 'Mensile';
    const totalPeriodico = totalCanone * mult;

    // Row: Totale canone mensile
    doc.setFillColor(230, 240, 255);
    doc.rect(m, ctx.y, cw, 9, 'F');
    doc.setFontSize(10);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...BLUE);
    doc.text('TOTALE CANONE MENSILE', m + 5, ctx.y + 6.5);
    doc.text(`€ ${totalCanone.toFixed(2)} + IVA`, m + cw - 5, ctx.y + 6.5, { align: 'right' });
    ctx.y += 9;

    // Row: Fatturazione
    doc.setFillColor(...ALT_ROW);
    doc.rect(m, ctx.y, cw, 8, 'F');
    doc.setDrawColor(...BORDER_GRAY);
    doc.line(m, ctx.y + 8, m + cw, ctx.y + 8);
    doc.setFontSize(8.5);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(...BLACK);
    doc.text('FATTURAZIONE', m + 5, ctx.y + 5.5);
    doc.setFont('helvetica', 'bold');
    doc.text(freqLabel.toUpperCase(), m + cw - 5, ctx.y + 5.5, { align: 'right' });
    ctx.y += 8;

    // Row: Totale canone periodico (only if not monthly)
    if (mult > 1) {
      doc.setFillColor(230, 240, 255);
      doc.rect(m, ctx.y, cw, 9, 'F');
      doc.setFontSize(10);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(...BLUE);
      doc.text(`TOTALE CANONE ${freqLabel.toUpperCase()}`, m + 5, ctx.y + 6.5);
      doc.text(`€ ${totalPeriodico.toFixed(2)} + IVA`, m + cw - 5, ctx.y + 6.5, { align: 'right' });
      ctx.y += 9;
    }

    doc.setTextColor(...BLACK);
    ctx.y += 2;
  }

  ctx.y += 2;

  // ── CONDITIONS ──
  drawSectionHeader(ctx, 'CONDIZIONI');

  if (isVendita) {
    const items: { label: string; value: string }[] = [];
    if (data.termini_pagamento) items.push({ label: 'Termini Pagamento', value: TERMINI_LABELS[data.termini_pagamento] || data.termini_pagamento });
    if (data.validita_offerta) items.push({ label: 'Validità Offerta', value: new Date(data.validita_offerta).toLocaleDateString('it-IT') });
    if (data.acconto && data.acconto > 0) items.push({ label: 'Acconto', value: `€ ${data.acconto.toFixed(2)}` });
    if (data.riferimento_ordine) items.push({ label: 'Rif. Ordine', value: data.riferimento_ordine });
    for (const item of items) {
      doc.setFillColor(...ALT_ROW);
      doc.rect(m, ctx.y, cw, 7, 'F');
      doc.setFontSize(8);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(...BLACK);
      doc.text(item.label, m + 5, ctx.y + 5);
      doc.setFont('helvetica', 'bold');
      doc.text(item.value, m + cw - 5, ctx.y + 5, { align: 'right' });
      ctx.y += 7;
    }
    if (data.condizioni_consegna) {
      ctx.y += 2;
      drawWrapped(ctx, data.condizioni_consegna, 7, 3, 3);
    }
  } else {
    const items: { label: string; value: string }[] = [];
    if (data.duration_months) items.push({ label: 'Durata Contratto', value: `${data.duration_months} mesi` });
    if (data.sla) items.push({ label: 'SLA Intervento', value: data.sla });
    if (data.valid_days) items.push({ label: 'Validità Preventivo', value: `${data.valid_days} giorni` });
    if (data.early_termination_penalty) items.push({ label: 'Penale Rescissione', value: `€ ${data.early_termination_penalty.toFixed(2)}` });
    if (data.contatore_unico) items.push({ label: 'Contatore', value: 'Unico' });
    if (data.canone_cumulativo) items.push({ label: 'Canone', value: 'Cumulativo' });
    for (const item of items) {
      doc.setFillColor(...ALT_ROW);
      doc.rect(m, ctx.y, cw, 7, 'F');
      doc.setFontSize(8);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(...BLACK);
      doc.text(item.label, m + 5, ctx.y + 5);
      doc.setFont('helvetica', 'bold');
      doc.text(item.value, m + cw - 5, ctx.y + 5, { align: 'right' });
      ctx.y += 7;
    }
  }
  ctx.y += 2;

  // ── NOTE INSTALLAZIONE ──
  if (data.note_installazione) {
    checkPage(ctx, 15);
    drawSectionHeader(ctx, 'NOTE INSTALLAZIONE');
    drawWrapped(ctx, data.note_installazione, 7.5, 3.5, 2);
    ctx.y += 2;
  }

  // ── DOCUMENTI NECESSARI ──
  if (data.documenti_necessari) {
    checkPage(ctx, 20);
    drawSectionHeader(ctx, 'DOCUMENTI NECESSARI PER ISTRUIRE LA PRATICA');
    ctx.y += 1;
    drawWrapped(ctx, data.documenti_necessari, 7.5, 3.5, 2);
    ctx.y += 1;
  }


  if (data.notes) {
    checkPage(ctx, 15);
    doc.setFontSize(7.5);
    doc.setFont('helvetica', 'italic');
    doc.setTextColor(...GRAY);
    const noteLines = doc.splitTextToSize(`Note: ${data.notes}`, cw - 4);
    for (const nl of noteLines.slice(0, 5)) {
      checkPage(ctx, 4);
      doc.text(nl, m + 2, ctx.y);
      ctx.y += 3.5;
    }
    doc.setTextColor(...BLACK);
    ctx.y += 2;
  }

  // ── AGENT SECTION ──
  drawSignature(ctx, data);

  drawPageFooter(ctx);
}

// ─── GDPR SECTION ──────────────────────────────────────────

function drawGdpr(ctx: PdfCtx, d: PreventivoData): void {
  checkPage(ctx, 30);
  const { doc, m, cw } = ctx;

  drawSectionHeader(ctx, 'INFORMATIVA PRIVACY (GDPR)');

  const gdprText = `INFORMATIVA RIGUARDO AL TRATTAMENTO DEI DATI PERSONALI (ART. 13 REG. UE 2016/679) - Titolare del trattamento: CN Solution S.R.L., Viale della Resistenza 227, 80145 Napoli, P.IVA 10553711218. I dati personali forniti sono necessari per la gestione delle attività contrattuali. Il trattamento è svolto nel rispetto del G.D.P.R. 2016/679. Diritti dell'interessato: Accesso, Rettifica, Cancellazione, Limitazione, Portabilità, Opposizione, Revoca del consenso. Per esercitare i diritti: cnsolution@pec.it.`;

  doc.setFontSize(6);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(...BLACK);
  (doc as any).setCharSpace?.(0);
  const gdprLines = doc.splitTextToSize(gdprText, cw - 8);
  for (const line of gdprLines) {
    checkPage(ctx, 2.8);
    doc.setFontSize(6);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(...BLACK);
    (doc as any).setCharSpace?.(0);
    doc.text(line, m + 3, ctx.y);
    ctx.y += 2.5;
  }
  ctx.y += 2;

  checkPage(ctx, 10);
  doc.setDrawColor(...BORDER_GRAY);
  doc.rect(m + 5, ctx.y, 3, 3);
  if (d.gdpr_consenso === true) {
    doc.setFillColor(...BLUE);
    doc.rect(m + 5.5, ctx.y + 0.5, 2, 2, 'F');
  }
  doc.setFontSize(7.5);
  doc.setFont('helvetica', d.gdpr_consenso === true ? 'bold' : 'normal');
  doc.setTextColor(...BLACK);
  doc.text('ACCONSENTE', m + 10, ctx.y + 2.5);

  doc.rect(m + 50, ctx.y, 3, 3);
  if (d.gdpr_consenso === false) {
    doc.setFillColor(...BLUE);
    doc.rect(m + 50.5, ctx.y + 0.5, 2, 2, 'F');
  }
  doc.setFont('helvetica', d.gdpr_consenso === false ? 'bold' : 'normal');
  doc.text('NON ACCONSENTE', m + 55, ctx.y + 2.5);
  ctx.y += 5;
}

// ─── SIGNATURE SECTION ─────────────────────────────────────

function drawAgentSection(ctx: PdfCtx, d: PreventivoData): void {
  if (!d.agent_name) return;
  checkPage(ctx, 22);
  const { doc, m, cw } = ctx;

  drawSectionHeader(ctx, 'COMMERCIALE DI RIFERIMENTO');

  // Card sfondo
  const boxH = 16;
  doc.setFillColor(248, 250, 253);
  doc.roundedRect(m, ctx.y, cw, boxH, 1.5, 1.5, 'F');
  doc.setDrawColor(210, 220, 235);
  doc.setLineWidth(0.25);
  doc.roundedRect(m, ctx.y, cw, boxH, 1.5, 1.5);
  doc.setLineWidth(0.2);

  const padX = m + 5;
  const colW = cw / 2;

  // Nome e Cognome (prominente)
  doc.setFontSize(6.5);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(...GRAY);
  doc.text('NOME E COGNOME', padX, ctx.y + 4);

  doc.setFontSize(10);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(...DARK_BLUE);
  doc.text(d.agent_name, padX, ctx.y + 9);

  // Email (colonna destra alta)
  if (d.agent_email) {
    doc.setFontSize(6.5);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(...GRAY);
    doc.text('EMAIL', padX + colW, ctx.y + 4);
    doc.setFontSize(8.5);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(...BLACK);
    doc.text(d.agent_email, padX + colW, ctx.y + 9);
  }

  // Cellulare (riga sotto)
  if (d.agent_phone) {
    doc.setFontSize(6.5);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(...GRAY);
    doc.text('CELLULARE', padX + colW, ctx.y + 12.5);
    doc.setFontSize(8.5);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...BLACK);
    doc.text(d.agent_phone, padX + colW + 16, ctx.y + 12.5);
  }

  doc.setTextColor(...BLACK);
  ctx.y += boxH + 2;
}

function drawSignature(ctx: PdfCtx, d: PreventivoData): void {
  drawAgentSection(ctx, d);

  // Only draw inline signature if actual signature data exists (digital signature captured)
  if (d.signature_data) {
    const needed = 55;
    checkPage(ctx, needed + 5);
    const { doc, m, cw } = ctx;

    drawSectionHeader(ctx, 'FIRMA DEL CLIENTE');

    const halfW = cw / 2;
    doc.setFontSize(7);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(...GRAY);
    doc.text('Luogo e Data', m + 3, ctx.y);
    doc.text('Firma di', m + halfW + 3, ctx.y);
    ctx.y += 4;
    doc.setFontSize(9);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...BLACK);
    doc.text(d.luogo_firma || '____________________', m + 3, ctx.y);
    doc.text(d.signer_name || d.referente || d.ragione_sociale || '____________________', m + halfW + 3, ctx.y);
    ctx.y += 6;

    checkPage(ctx, 35);
    doc.setDrawColor(...BORDER_GRAY);
    doc.setFillColor(...WHITE);
    doc.roundedRect(m + 10, ctx.y, cw - 20, 28, 1, 1, 'FD');
    try {
      doc.addImage(d.signature_data, 'PNG', m + 15, ctx.y + 2, cw - 30, 24);
    } catch { /* ignore */ }
    ctx.y += 31;

    doc.setFontSize(5.5);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(...GRAY);
    const meta = [];
    if (d.signer_name) meta.push(`Firmato da: ${d.signer_name}`);
    if (d.signed_at) meta.push(`Data/Ora: ${new Date(d.signed_at).toLocaleString('it-IT')}`);
    if (d.ip_address) meta.push(`IP: ${d.ip_address}`);
    for (const ml of meta) {
      doc.text(ml, m + 1, ctx.y);
      ctx.y += 2.5;
    }
  }
  // No signature data → footer already has DATA + FIRMA E TIMBRO CLIENTE strip
}

// ─── SPECS APPENDIX ────────────────────────────────────────

function drawSpecsAppendix(
  ctx: PdfCtx,
  d: PreventivoData,
  specsMap: Map<string, ModelSpec[]>,
  imageMap: Map<string, ImageInfo>,
  modelDataMap: Map<string, { quote_description?: string; quote_specs_summary?: string; image_url?: string }>
): void {
  const drawnModels = new Set<string>();
  const modelsWithSpecs: { modelId: string; description: string }[] = [];

  for (const line of d.lines) {
    if (line.model_id && !drawnModels.has(line.model_id) && specsMap.has(line.model_id)) {
      const specs = specsMap.get(line.model_id)!;
      if (specs.length > 0) {
        drawnModels.add(line.model_id);
        modelsWithSpecs.push({ modelId: line.model_id, description: line.description });
      }
    }
  }

  if (modelsWithSpecs.length === 0) return;

  const { doc, pw, m, cw } = ctx;

  for (const { modelId, description } of modelsWithSpecs) {
    doc.addPage();
    ctx.y = 0;

    // Header — white background + blue accent
    const specHeaderH = 14;
    doc.setFillColor(...BLUE);
    doc.rect(0, specHeaderH - 1.5, pw, 1.5, 'F');
    doc.setTextColor(...DARK_BLUE);
    doc.setFontSize(10);
    doc.setFont('helvetica', 'bold');
    (doc as any).setCharSpace?.(0);
    const titleText = `SCHEDA TECNICA — ${description}`;
    const titleLines = doc.splitTextToSize(titleText, cw - 4);
    doc.text(titleLines[0] || titleText, m, 10);
    doc.setTextColor(...BLACK);
    ctx.y = 20;

    const imgData = imageMap.get(modelId);
    const modelData = modelDataMap.get(modelId);

    if (imgData) {
      checkPage(ctx, 55);
      const imgW = 50;
      const ar = imgData.width / imgData.height;
      const imgH = Math.min(imgW / ar, 45);
      try {
        doc.setFillColor(...WHITE);
        doc.roundedRect(m + 1, ctx.y, imgW, imgH + 2, 1, 1, 'F');
        doc.addImage(imgData.base64, 'PNG', m + 2, ctx.y + 1, imgW - 2, imgH);
      } catch { /* ignore */ }

      const textX = m + imgW + 5;
      const textW = Math.min(cw - imgW - 7, m + cw - textX - 2);
      let textY = ctx.y + 2;

      const descText = modelData?.quote_description || '';
      if (descText) {
        doc.setFontSize(7.5);
        doc.setFont('helvetica', 'normal');
        doc.setTextColor(...BLACK);
        const descLines = doc.splitTextToSize(descText, textW - 4);
        for (const dl of descLines.slice(0, 10)) {
          doc.text(dl, textX, textY + 3);
          textY += 3.2;
        }
        textY += 2;
      }

      const specsSummary = modelData?.quote_specs_summary || '';
      if (specsSummary) {
        doc.setFontSize(7);
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(...BLUE);
        doc.text('Caratteristiche principali:', textX, textY + 3);
        textY += 4.5;
        doc.setFont('helvetica', 'normal');
        doc.setTextColor(...BLACK);
        const bullets = specsSummary.split('\n').filter(b => b.trim());
        const bulletMaxW = textW - 10;
        for (const bullet of bullets.slice(0, 10)) {
          const bText = bullet.replace(/^[-•*]\s*/, '').trim();
          if (!bText) continue;
          drawCheckIcon(doc, textX, textY + 0.5, 2.5);
          const bLines = doc.splitTextToSize(bText, bulletMaxW);
          for (const bl of bLines.slice(0, 2)) {
            doc.setFontSize(7);
            doc.setFont('helvetica', 'normal');
            doc.setTextColor(...BLACK);
            doc.text(bl, textX + 5, textY + 2.5);
            textY += 3.5;
          }
        }
      }

      ctx.y = Math.max(ctx.y + imgH + 2, textY + 3);
    } else {
      const descText = modelData?.quote_description || '';
      if (descText) {
        doc.setFontSize(7.5);
        doc.setFont('helvetica', 'normal');
        doc.setTextColor(...BLACK);
        const descLines = doc.splitTextToSize(descText, cw - 6);
        for (const dl of descLines.slice(0, 8)) {
          checkPage(ctx, 3.5);
          doc.text(dl, m + 2, ctx.y + 3);
          ctx.y += 3.2;
        }
        ctx.y += 2;
      }
    }

    // Full specs table
    const specs = specsMap.get(modelId)!;
    const groups: Record<string, ModelSpec[]> = {};
    specs.forEach(s => {
      if (!groups[s.spec_group]) groups[s.spec_group] = [];
      groups[s.spec_group].push(s);
    });

    ctx.y += 2;

    for (const [group, items] of Object.entries(groups)) {
      checkPage(ctx, 8);
      // Group header with refined style
      doc.setFillColor(...SECTION_BG);
      doc.rect(m, ctx.y, cw, 6, 'F');
      doc.setFillColor(...BLUE);
      doc.rect(m, ctx.y, 1.5, 6, 'F');
      doc.setTextColor(...DARK_BLUE);
      doc.setFontSize(7.5);
      doc.setFont('helvetica', 'bold');
      doc.text(group.toUpperCase(), m + 4, ctx.y + 4.2);
      doc.setTextColor(...BLACK);
      ctx.y += 8;

      const colW = (cw - 4) / 2;
      let col = 0;
      for (const spec of items) {
        if (col === 0) checkPage(ctx, 4.5);
        const xOff = m + 2 + col * colW;

        if (col === 0) {
          doc.setFillColor(ctx.y % 2 === 0 ? 248 : 252, 250, 255);
          doc.rect(m, ctx.y - 0.5, cw, 4.5, 'F');
        }

        doc.setFontSize(6.5);
        doc.setFont('helvetica', 'normal');
        doc.setTextColor(...GRAY);
        doc.text(spec.spec_key + ':', xOff, ctx.y + 3);

        doc.setFont('helvetica', 'bold');
        doc.setTextColor(...BLACK);
        const keyWidth = doc.getTextWidth(spec.spec_key + ':  ');
        const maxValW = colW - keyWidth - 2;
        const clipped = doc.splitTextToSize(spec.spec_value || '—', maxValW);
        doc.text(clipped[0] || '—', xOff + keyWidth, ctx.y + 3);

        col++;
        if (col >= 2) {
          col = 0;
          ctx.y += 4.5;
        }
      }
      if (col > 0) ctx.y += 4.5;
      ctx.y += 2;
    }

    drawPageFooter(ctx);
  }
}

// ─── PAGE NUMBERS ──────────────────────────────────────────

function drawPageNumbers(ctx: PdfCtx): void {
  const { doc, pw, ph } = ctx;
  const pages = doc.getNumberOfPages();
  for (let i = 1; i <= pages; i++) {
    doc.setPage(i);
    doc.setFontSize(5.5);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(200, 200, 200);
    (doc as any).setCharSpace?.(0);
    doc.text(`Pag. ${i} di ${pages}`, pw - 15, ph - 2.5, { align: 'right' });
  }
}

// ─── PRE-FETCH HELPER ──────────────────────────────────────

async function prefetchModelAssets(data: PreventivoData) {
  const specsMap = new Map<string, ModelSpec[]>();
  const imageMap = new Map<string, ImageInfo>();
  const modelDataMap = new Map<string, { quote_description?: string; quote_specs_summary?: string; image_url?: string }>();

  const modelIds = [...new Set(data.lines.filter(l => l.model_id).map(l => l.model_id!))];

  await Promise.all(modelIds.map(async (id) => {
    const [specs, modelData] = await Promise.all([fetchModelSpecs(id), fetchModelData(id)]);
    specsMap.set(id, specs);
    if (modelData) {
      modelDataMap.set(id, {
        quote_description: modelData.quote_description || undefined,
        quote_specs_summary: modelData.quote_specs_summary || undefined,
        image_url: modelData.image_url || undefined,
      });
    }
  }));

  const imageUrls: { key: string; url: string }[] = [];
  const seenUrls = new Set<string>();
  for (const line of data.lines) {
    const url = line.image_url || (line.model_id ? modelDataMap.get(line.model_id)?.image_url : undefined);
    if (url && !seenUrls.has(url)) {
      seenUrls.add(url);
      const key = line.model_id || url;
      imageUrls.push({ key, url });
    }
  }

  await Promise.all(imageUrls.map(async ({ key, url }) => {
    const result = await loadImageAsBase64(url);
    if (result) imageMap.set(key, result);
  }));

  return { specsMap, imageMap, modelDataMap };
}

// ─── UNIFIED CONDIZIONI ECONOMICHE PAGE (canone_cumulativo) ───

function drawUnifiedCondizioniPage(
  ctx: PdfCtx,
  data: PreventivoData,
  _logoData: { base64: string; aspectRatio: number } | null
): void {
  const { doc, pw, m, cw } = ctx;
  const isVendita = data.mode === 'vendita';

  // Estimate space needed: header (20) + lines (~25 each) + totale (18)
  const estimatedHeight = 20 + data.lines.length * 25 + 18;
  const remainingSpace = ctx.ph - ctx.y - 20; // 20 for footer

  // If not enough space for at least the header + 1 line, start new page
  if (remainingSpace < 60) {
    doc.addPage();
    ctx.y = 0;
  } else {
    ctx.y += 8; // spacing from previous content
  }

  const headerY = ctx.y;
  const headerH = 16;
  doc.setFillColor(...BLUE);
  doc.rect(0, headerY + headerH - 1.5, pw, 1.5, 'F');
  doc.setTextColor(...DARK_BLUE);
  doc.setFontSize(12);
  doc.setFont('helvetica', 'bold');
  (doc as any).setCharSpace?.(0);
  doc.text('CONDIZIONI ECONOMICHE', pw / 2, headerY + 10.5, { align: 'center' });
  doc.setTextColor(...BLACK);
  ctx.y = headerY + headerH + 6;

  for (const line of data.lines) {
    checkPage(ctx, 40);

    doc.setFillColor(235, 240, 248);
    doc.roundedRect(m, ctx.y, cw, 7, 1, 1, 'F');
    doc.setDrawColor(200, 215, 235);
    doc.roundedRect(m, ctx.y, cw, 7, 1, 1);
    doc.setFontSize(8);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...DARK_BLUE);
    (doc as any).setCharSpace?.(0);
    doc.text(line.description || 'Prodotto', m + 4, ctx.y + 4.5);
    if (line.quantita > 1) {
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(...GRAY);
      doc.text(`x${line.quantita}`, m + cw - 5, ctx.y + 4.5, { align: 'right' });
    }
    doc.setTextColor(...BLACK);
    ctx.y += 9;

    const tableRows: { label: string; value: string; highlight?: boolean }[] = [];
    if (isVendita) {
      if (line.list_price && line.list_price > 0) {
        tableRows.push({ label: 'Prezzo di Listino', value: `€ ${(line.list_price).toFixed(2)}` });
      }
      if (line.sconto && line.sconto > 0) {
        tableRows.push({ label: `Sconto (${line.sconto}%)`, value: `- € ${((line.list_price || line.importo_rata || 0) * line.sconto / 100).toFixed(2)}` });
      }
      tableRows.push({ label: 'Prezzo Unitario', value: `€ ${(line.importo_rata || 0).toFixed(2)}` });
      tableRows.push({ label: 'Quantità', value: String(line.quantita || 1) });
      if (line.garanzia) tableRows.push({ label: 'Garanzia', value: line.garanzia });
      tableRows.push({ label: 'Totale (+ IVA)', value: `€ ${(line.totale || 0).toFixed(2)}`, highlight: true });
    } else {
      tableRows.push({ label: 'Canone Mensile (+ IVA)', value: `€ ${(line.importo_rata || 0).toFixed(2)}`, highlight: true });
      if (line.frequenza_fatturazione) tableRows.push({ label: 'Frequenza Fatturazione', value: FREQ_LABELS[line.frequenza_fatturazione] || line.frequenza_fatturazione });
      if (line.nr_rate) tableRows.push({ label: 'N° Rate', value: String(line.nr_rate) });
      if (line.nr_rate && line.frequenza_fatturazione) {
        const freqMonths: Record<string, number> = { M: 1, T: 3, S: 6, A: 12 };
        const mPerRate = freqMonths[line.frequenza_fatturazione] || 1;
        const totalMonths = line.nr_rate * mPerRate;
        const ratePeriodo = line.importo_rata_periodo ?? (line.importo_rata || 0) * mPerRate;
        if (mPerRate > 1) {
          tableRows.push({ label: `Importo Rata ${FREQ_LABELS[line.frequenza_fatturazione] || ''} (+ IVA)`, value: `€ ${ratePeriodo.toFixed(2)}` });
        }
        tableRows.push({ label: 'Durata Contratto', value: `${totalMonths} mesi` });
      }
      tableRows.push({ label: 'Quantità', value: String(line.quantita || 1) });
    }

    const rowH = 5.5;
    doc.setDrawColor(200, 215, 235);
    doc.setLineWidth(0.3);
    doc.roundedRect(m, ctx.y - 0.5, cw, tableRows.length * rowH + 1, 1.5, 1.5);
    doc.setLineWidth(0.2);

    for (let r = 0; r < tableRows.length; r++) {
      const row = tableRows[r];
      const rowY = ctx.y;
      if (row.highlight) {
        doc.setFillColor(230, 240, 255);
        doc.rect(m + 0.5, rowY, cw - 1, rowH, 'F');
      } else if (r % 2 === 0) {
        doc.setFillColor(248, 250, 253);
        doc.rect(m + 0.5, rowY, cw - 1, rowH, 'F');
      }
      if (r < tableRows.length - 1) {
        doc.setDrawColor(220, 230, 245);
        doc.line(m + 4, rowY + rowH, m + cw - 4, rowY + rowH);
      }
      doc.setFontSize(7.5);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(...DARK_GRAY);
      (doc as any).setCharSpace?.(0);
      doc.text(row.label, m + 5, rowY + 3.8);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(row.highlight ? BLUE[0] : DARK_BLUE[0], row.highlight ? BLUE[1] : DARK_BLUE[1], row.highlight ? BLUE[2] : DARK_BLUE[2]);
      doc.setFontSize(row.highlight ? 8.5 : 7.5);
      (doc as any).setCharSpace?.(0);
      doc.text(row.value, m + cw - 5, rowY + 3.8, { align: 'right' });
      ctx.y += rowH;
    }
    ctx.y += 5;
  }

  if (!isVendita) {
    const totalCanone = data.lines.reduce((s, l) => s + ((l.importo_rata || 0) * (l.quantita || 1)), 0);
    checkPage(ctx, 14);
    doc.setFillColor(230, 240, 255);
    doc.roundedRect(m, ctx.y, cw, 10, 1.5, 1.5, 'F');
    doc.setDrawColor(...BLUE);
    doc.setLineWidth(0.4);
    doc.roundedRect(m, ctx.y, cw, 10, 1.5, 1.5);
    doc.setLineWidth(0.2);
    doc.setFontSize(10);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...BLUE);
    (doc as any).setCharSpace?.(0);
    doc.text('CANONE TOTALE MENSILE', m + 5, ctx.y + 6.5);
    doc.text(`€ ${totalCanone.toFixed(2)} + IVA`, m + cw - 5, ctx.y + 6.5, { align: 'right' });
    doc.setTextColor(...BLACK);
    ctx.y += 14;
  }

  drawPageFooter(ctx);
}

// ─── MAIN BUILD FUNCTION ──────────────────────────────────

async function buildPdf(data: PreventivoData): Promise<jsPDF> {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });

  // ─── FIX BUG GLIFI SOVRAPPOSTI (Helvetica Bold) ───────────
  // jsPDF in alcune coppie di caratteri (TI, ZI, MI, GI, à:, C8, ecc.)
  // emette il testo senza resettare l'operatore Tc (character spacing),
  // causando una sovrapposizione visiva del glifo successivo.
  // Forziamo `charSpace: 0` come opzione di default su OGNI doc.text(...)
  // affinché jsPDF emetta sempre `0 Tc` prima del Tj.
  const __origText = doc.text.bind(doc);
  (doc as any).text = function patchedText(
    text: any,
    x: number,
    y: number,
    options?: any,
    transform?: any,
  ) {
    const opts = { charSpace: 0, ...(options || {}) };
    return __origText(text, x, y, opts, transform);
  };

  const pw = doc.internal.pageSize.getWidth();
  const ph = doc.internal.pageSize.getHeight();
  const m = 12;
  const cw = pw - m * 2;
  const ctx: PdfCtx = { doc, y: 0, pw, ph, m, cw };

  const [{ specsMap, imageMap, modelDataMap }, logoData] = await Promise.all([
    prefetchModelAssets(data),
    tryLoadLogo(data.company_logo_url),
  ]);

  for (let i = 0; i < data.lines.length; i++) {
    drawProductPage(ctx, data.lines[i], i, data, imageMap, modelDataMap, logoData);
  }

  const compactMulti = data.mode !== 'vendita' && !!data.canone_cumulativo && !!data.contatore_unico;

  // ── Unified SERVIZI INCLUSI grouped by category (when compactMulti) ──
  if (compactMulti && data.lines.length > 0) {
    const CATEGORY_LABELS: Record<string, string> = {
      stampante: 'Stampanti', computer: 'Informatica', server_networking: 'Server / Networking',
      cancelleria: 'Cancelleria', software: 'Software',
    };

    // Group lines by product_category
    const categoryGroups = new Map<string, PreventivoLine[]>();
    for (const line of data.lines) {
      const cat = line.product_category || 'altro';
      if (!categoryGroups.has(cat)) categoryGroups.set(cat, []);
      categoryGroups.get(cat)!.push(line);
    }

    // Check if all lines share the same category — if so, no need for category headers
    const uniqueCategories = [...categoryGroups.keys()];
    const multiCategory = uniqueCategories.length > 1;

    for (const [cat, catLines] of categoryGroups) {
      // Collect unique included services for this category group
      const svcMap = new Map<string, PreventivoService>();
      for (const line of catLines) {
        if (line.services) {
          for (const svc of line.services) {
            if (svc.included && !svcMap.has(svc.name)) {
              svcMap.set(svc.name, svc);
            }
          }
        }
      }
      const includedSvcs = Array.from(svcMap.values());
      if (includedSvcs.length > 0) {
        const catLabel = CATEGORY_LABELS[cat] || cat;
        const title = multiCategory ? `SERVIZI INCLUSI — ${catLabel.toUpperCase()}` : 'SERVIZI INCLUSI';
        // Use drawServicesBlock with custom title
        drawServicesBlockWithTitle(ctx, includedSvcs, title);
      }
    }

    // Draw collected omaggi
    const allOmaggi = data.lines.map(l => l.omaggi).filter(Boolean);
    if (allOmaggi.length > 0) {
      const omaggiText = allOmaggi.join(', ');
      checkPage(ctx, 12);
      const { doc, m, cw } = ctx;
      doc.setFillColor(255, 250, 235);
      doc.roundedRect(m, ctx.y, cw, 9, 1.5, 1.5, 'F');
      doc.setDrawColor(240, 215, 140);
      doc.roundedRect(m, ctx.y, cw, 9, 1.5, 1.5);
      doc.setFontSize(7.5);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(170, 120, 0);
      doc.text(`🎁 Omaggi: ${omaggiText}`, m + 4, ctx.y + 6);
      doc.setTextColor(...BLACK);
      ctx.y += 12;
    }

    // Draw collected notes
    const allNotes = data.lines.map(l => l.notes).filter(Boolean);
    if (allNotes.length > 0) {
      checkPage(ctx, 8);
      const { doc, m, cw } = ctx;
      doc.setFontSize(7);
      doc.setFont('helvetica', 'italic');
      doc.setTextColor(...GRAY);
      const noteLines = doc.splitTextToSize(`Note: ${allNotes.join(' | ')}`, cw - 6);
      for (const nl of noteLines.slice(0, 4)) {
        doc.text(nl, m + 3, ctx.y + 2);
        ctx.y += 3.5;
      }
      doc.setTextColor(...BLACK);
      ctx.y += 2;
    }
  }

  // ── Unified CONDIZIONI ECONOMICHE page (when canone_cumulativo) ──
  if (data.canone_cumulativo && data.lines.length > 0) {
    drawUnifiedCondizioniPage(ctx, data, logoData);
  }

  // ── Unified COPIE E CONGUAGLIO page (when contatore_unico) ──
  if (data.contatore_unico && data.mode !== 'vendita') {
    // Draw on current page or new page depending on space
    checkPage(ctx, 60);
    drawCopieSection(ctx, data, false);
  }

  drawFinalPage(ctx, data);
  // Scheda tecnica appendice rimossa su richiesta
  // drawSpecsAppendix(ctx, data, specsMap, imageMap, modelDataMap);
  drawPageNumbers(ctx);

  return doc;
}

// ─── MAIN EXPORT ───────────────────────────────────────────

export interface PreventivoPdfOptions {
  returnBase64?: boolean;
}

export async function generatePreventivoPdf(
  data: PreventivoData,
  options?: PreventivoPdfOptions
): Promise<string | void> {
  const doc = await buildPdf(data);

  if (options?.returnBase64) {
    return doc.output('datauristring').split(',')[1];
  }

  const prefix = data.mode === 'vendita' ? 'Preventivo_Vendita' : 'Preventivo_Noleggio';
  const filename = `${prefix}_${data.quote_number || 'bozza'}_${data.ragione_sociale || 'cliente'}.pdf`
    .replace(/[^a-zA-Z0-9_.\-]/g, '_');
  doc.save(filename);
}

// ─── BROWSER PRINT ─────────────────────────────────────────

export async function printPreventivoPdf(data: PreventivoData): Promise<void> {
  const doc = await buildPdf(data);
  const blob = doc.output('blob');
  const url = URL.createObjectURL(blob);
  const printWindow = window.open(url);
  if (printWindow) {
    printWindow.onload = () => {
      printWindow.print();
    };
  }
}
