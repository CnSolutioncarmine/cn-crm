import jsPDF from 'jspdf';
import { format } from 'date-fns';
import { it } from 'date-fns/locale';
import { supabase } from '@/integrations/supabase/client';
import { calculateActualDistance } from '@/hooks/useActualDistance';
import defaultCompanyLogo from '@/assets/logo-cn-solution.png';

export interface BlankRapportinoData {
  ticketNumber: string;
  ticketSubject: string;
  ticketDescription?: string;
  ticketType: string;
  ticketPriority: string;
  createdAt: string;
  clientName?: string;
  clientAddress?: string;
  clientCity?: string;
  clientPhone?: string;
  clientEmail?: string;
  clientVat?: string;
  machineBrand?: string;
  machineModel?: string;
  machineSerial?: string;
  assigneeName?: string;
  companyName?: string;
  companyLogoUrl?: string;
  interventionLocation?: string;
  interventionAddress?: string;
  isBillable?: boolean;
  contractNumber?: string;
  contractType?: string;
  contractStartDate?: string;
  contractEndDate?: string;
  contractStatus?: string;
  carnetHoursRemaining?: number;
  carnetHoursTotal?: number;
  travelDistanceKm?: number;
  travelDurationMinutes?: number;
  travelIsRealRoute?: boolean;
  // Vehicle cost data
  vehicleAciCostKm?: number;
  vehicleIsRental?: boolean;
  vehicleMonthlyRentalFee?: number;
  vehicleLicensePlate?: string;
  // Printer counters
  isPrinter?: boolean;
  hasColorCounter?: boolean;
  currentCounterBw?: number;
  currentCounterColor?: number;
  // MPS Monitor toner levels
  tonerBlack?: number | null;
  tonerCyan?: number | null;
  tonerMagenta?: number | null;
  tonerYellow?: number | null;
  wasteToner?: number | null;
  mpsLastUpdate?: string | null;
  monthlyMonoVolume?: number | null;
  monthlyColorVolume?: number | null;
  // MPS alerts with forecast & shipment data
  mpsAlertsData?: Array<{
    ColorType?: number | string;
    ForecastExhaustionExpectedDate?: string;
    IsShipped?: boolean;
    ShippedSupplyCreation?: string;
    ShippedSupplyDocumentNumber?: string;
    ActualResidualPercentage?: number;
    SupplyType?: string;
  }> | null;
  // Appointment
  appointmentDate?: string;
  appointmentTime?: string;
  // Referente
  requesterName?: string;
  requesterPhone?: string;
  requesterEmail?: string;
  // Warranty
  warrantyActive?: boolean;
  warrantyType?: string;
  warrantyEndDate?: string;
  // Accessories / Optionals
  accessories?: Array<{
    description: string | null;
    code: string | null;
    brand: string | null;
    serial_number: string | null;
    category: string;
  }>;
  // SLA
  slaResponseDueAt?: string;
  slaResolutionDueAt?: string;
  slaResponseBreached?: boolean;
  slaResolutionBreached?: boolean;
}

// ── Colors ──
const NAVY: [number, number, number] = [0, 51, 102];
const BLACK: [number, number, number] = [30, 30, 30];
const GRAY: [number, number, number] = [120, 120, 120];
const LGRAY: [number, number, number] = [200, 200, 200];
const WHITE: [number, number, number] = [255, 255, 255];
const GREEN: [number, number, number] = [34, 120, 60];
const RED: [number, number, number] = [180, 40, 40];
const BG: [number, number, number] = [246, 248, 251];
const ALT: [number, number, number] = [250, 251, 253];

const typeMap: Record<string, string> = {
  guasto: 'Guasto', manutenzione: 'Manutenzione', installazione: 'Installazione',
  ritiro: 'Ritiro', formazione: 'Formazione', altro: 'Altro',
  assistenza: 'Assistenza', riparazione: 'Riparazione', consulenza: 'Consulenza',
  sopralluogo: 'Sopralluogo', consegna: 'Consegna', collaudo: 'Collaudo',
};
const prioMap: Record<string, string> = {
  bassa: 'Bassa', normale: 'Normale', alta: 'Alta', fermo_macchina: 'Fermo Macchina',
};
const locMap: Record<string, string> = {
  in_sede: 'On-Site', 'on-site': 'On-Site', onsite: 'On-Site',
  laboratorio: 'Laboratorio', remoto: 'Remoto',
};
const ctMap: Record<string, string> = {
  full_service: 'Full Service', noleggio: 'Noleggio', assistenza: 'Assistenza',
  carnet_ore: 'Carnet Ore', noleggio_finanziato: 'Noleggio Fin.', manutenzione: 'Manutenzione',
};

function fetchAsDataUrl(url: string): Promise<string | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const c = document.createElement('canvas');
      c.width = img.width; c.height = img.height;
      c.getContext('2d')!.drawImage(img, 0, 0);
      resolve(c.toDataURL('image/png'));
    };
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

function getLogoAspectRatio(dataUrl: string): Promise<number> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img.width / img.height);
    img.onerror = () => resolve(3);
    img.src = dataUrl;
  });
}

export async function generateBlankRapportinoPDF(data: BlankRapportinoData): Promise<void> {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pw = doc.internal.pageSize.getWidth();
  const ph = doc.internal.pageSize.getHeight();
  const ml = 12, mr = 12;
  const cw = pw - ml - mr;
  let y = 0;
  let pageNum = 1;

  // ── Load logo ──
  let logoDataUrl: string | null = null;
  let logoRatio = 3;
  const tryLogo = async (url?: string | null) => {
    if (!url) return false;
    try {
      logoDataUrl = await fetchAsDataUrl(url);
      if (logoDataUrl) { logoRatio = await getLogoAspectRatio(logoDataUrl); return true; }
    } catch { /* skip */ }
    return false;
  };
  if (!await tryLogo(data.companyLogoUrl)) await tryLogo(defaultCompanyLogo);

  // ── Helpers ──
  const setC = (c: [number, number, number]) => doc.setTextColor(c[0], c[1], c[2]);
  const setD = (c: [number, number, number]) => doc.setDrawColor(c[0], c[1], c[2]);
  const setF = (c: [number, number, number]) => doc.setFillColor(c[0], c[1], c[2]);

  const footerBarH = 4;

  const drawFooterBar = () => {
    const footerY = ph - footerBarH;
    setF(NAVY); doc.rect(0, footerY, pw, footerBarH, 'F');
    txt(`Rapportino ${data.ticketNumber} — ${format(new Date(), 'dd/MM/yyyy HH:mm', { locale: it })}`, ml, footerY - 1.5, { s: 5.5, c: GRAY });
    txt(`Pagina ${pageNum}`, pw - mr, footerY - 1.5, { s: 5.5, c: GRAY, a: 'right' });
  };

  const checkPageBreak = (needed: number) => {
    const maxY = ph - footerBarH - 5;
    if (y + needed > maxY) {
      drawFooterBar();
      doc.addPage();
      pageNum++;
      y = 10;
    }
  };

  const txt = (t: string, x: number, yy: number, opts?: {
    s?: number; b?: boolean; c?: [number, number, number];
    a?: 'left' | 'center' | 'right'; mw?: number;
  }) => {
    doc.setFontSize(opts?.s || 7.5);
    doc.setFont('helvetica', opts?.b ? 'bold' : 'normal');
    setC(opts?.c || BLACK);
    doc.text(t, x, yy, { align: opts?.a, maxWidth: opts?.mw });
  };

  const lv = (label: string, value: string, x: number, yy: number, lw = 22, maxW?: number) => {
    txt(label, x, yy, { s: 7, b: true, c: NAVY });
    const effectiveMaxW = maxW || (pw - mr - x - lw - 1);
    txt(value || '—', x + lw, yy, { s: 7.5, mw: effectiveMaxW });
  };

  const rh = 4.2; // row height (compact)

  const secH = (title: string) => {
    checkPageBreak(8);
    setF(NAVY);
    doc.rect(ml, y, cw, 4, 'F');
    txt(title, ml + 3, y + 2.8, { s: 7, b: true, c: WHITE });
    y += 8; // 4 (bar) + 4 (spacing between section header and content)
  };

  const blankLn = (label: string, x: number, yy: number, w = 50) => {
    txt(label, x, yy, { s: 7, b: true, c: NAVY });
    setD(LGRAY); doc.setLineWidth(0.2);
    doc.line(x + 22, yy + 0.5, x + 22 + w, yy + 0.5);
  };

  const badge = (label: string, x: number, yy: number, bg: [number, number, number], fg: [number, number, number]) => {
    doc.setFontSize(6.5); doc.setFont('helvetica', 'bold');
    const bw = doc.getTextWidth(label) + 4;
    setF(bg); doc.roundedRect(x, yy - 2.8, bw, 4.2, 1, 1, 'F');
    txt(label, x + 2, yy, { s: 6.5, b: true, c: fg });
    return bw;
  };

  const col1 = ml + 2;
  const col2 = ml + cw / 2 + 2;

  // ════════════════════════════════════════════════════════
  // HEADER: Navy top bar + logo + ticket info
  // ════════════════════════════════════════════════════════
  setF(NAVY); doc.rect(0, 0, pw, 2.5, 'F');
  y = 4;

  const logoH = 13;
  const logoW = Math.min(logoH * logoRatio, 50);
  if (logoDataUrl) {
    try { doc.addImage(logoDataUrl, 'PNG', ml, y, logoW, logoH); } catch {}
  }

  // Title right-aligned
  txt('RAPPORTINO INTERVENTO', pw - mr, y + 4, { s: 11, b: true, c: NAVY, a: 'right' });
  
  const dateStr = format(new Date(data.createdAt), 'dd/MM/yyyy', { locale: it });
  txt(`Data: ${dateStr}`, pw - mr, y + 9, { s: 7.5, c: GRAY, a: 'right' });
  txt(data.ticketNumber, pw - mr, y + 13, { s: 8.5, b: true, c: NAVY, a: 'right' });

  y += 15;

  // Type + Priority badges
  const typeTxt = typeMap[data.ticketType] || data.ticketType;
  const prioTxt = prioMap[data.ticketPriority] || data.ticketPriority;
  const isPrioHigh = data.ticketPriority === 'fermo_macchina' || data.ticketPriority === 'alta';
  const prioBg: [number, number, number] = data.ticketPriority === 'fermo_macchina' ? [255, 225, 225] : isPrioHigh ? [255, 238, 220] : [230, 238, 248];
  const prioFg: [number, number, number] = data.ticketPriority === 'fermo_macchina' ? RED : isPrioHigh ? [180, 100, 0] : NAVY;

  const bw1 = badge(typeTxt.toUpperCase(), ml, y, [230, 238, 248], NAVY);
  badge(prioTxt.toUpperCase(), ml + bw1 + 2, y, prioBg, prioFg);

  y += 2.5;
  setD(LGRAY); doc.setLineWidth(0.15); doc.line(ml, y, pw - mr, y);
  y += 1.5;

  // ════════════════════════════════════════════════════════
  // CLIENTE + MACCHINA (side by side)
  // ════════════════════════════════════════════════════════
  secH('CLIENTE & MACCHINA');

  lv('Cliente:', data.clientName || '—', col1, y); 
  lv('Marca:', data.machineBrand || '—', col2, y);
  y += rh;
  lv('Telefono:', data.clientPhone || '—', col1, y);
  lv('Modello:', data.machineModel || '—', col2, y);
  y += rh;
  lv('E-mail:', data.clientEmail || '—', col1, y);
  lv('Matricola:', data.machineSerial || '—', col2, y);
  y += rh;
  lv('P.IVA:', data.clientVat || '—', col1, y);
  y += rh;
  
  // Referente on its own full-width row
  if (data.requesterName) {
    const refParts = [data.requesterName];
    if (data.requesterPhone) refParts.push(`Tel: ${data.requesterPhone}`);
    if (data.requesterEmail) refParts.push(data.requesterEmail);
    lv('Referente:', refParts.join('  —  '), col1, y, 22);
    y += rh;
  }
  y += 0;

  // ════════════════════════════════════════════════════════
  // OPTIONAL / ACCESSORI INSTALLATI
  // ════════════════════════════════════════════════════════
  if (data.accessories && data.accessories.length > 0) {
    secH('OPTIONAL / ACCESSORI INSTALLATI');

    // Table header
    const accColW = [cw * 0.45, cw * 0.2, cw * 0.35];
    setF([235, 240, 248]); doc.rect(ml, y - 2.5, cw, rh + 0.5, 'F');
    txt('Descrizione', col1, y, { s: 6.5, b: true, c: NAVY });
    txt('Categoria', ml + accColW[0] + 2, y, { s: 6.5, b: true, c: NAVY });
    txt('Matricola', ml + accColW[0] + accColW[1] + 2, y, { s: 6.5, b: true, c: NAVY });
    y += rh;

    for (let i = 0; i < data.accessories.length; i++) {
      checkPageBreak(rh + 1);
      const acc = data.accessories[i];
      if (i % 2 === 0) {
        setF([250, 251, 253]); doc.rect(ml, y - 2.5, cw, rh + 0.5, 'F');
      }
      const accDesc = acc.description || acc.brand || acc.code || 'Optional';
      txt(accDesc, col1, y, { s: 7, mw: accColW[0] - 4 });
      txt((acc.category || '').replace(/_/g, ' '), ml + accColW[0] + 2, y, { s: 6.5, c: GRAY });
      txt(acc.serial_number || '—', ml + accColW[0] + accColW[1] + 2, y, { s: 7 });
      y += rh;
    }
    y += 1;
  }

  // ════════════════════════════════════════════════════════
  secH('SEDE INTERVENTO & COPERTURA');

  // Row 1: Sede (full width)
  const sedeAddr = data.interventionAddress || data.clientAddress || '';
  lv('Sede:', sedeAddr || '________________________________', col1, y, 14);
  y += rh;

  // Row 2: Modalità
  const normLoc = (data.interventionLocation || '').toLowerCase();
  const locLabel = locMap[normLoc] || data.interventionLocation || '';
  if (locLabel) {
    txt('Modalità:', col1, y, { s: 7, b: true, c: NAVY });
    const locBg: [number, number, number] = normLoc.includes('remote') || normLoc === 'remoto' ? [245, 240, 225]
      : normLoc === 'laboratorio' ? [225, 235, 250] : [220, 245, 225];
    const locFg: [number, number, number] = normLoc.includes('remote') || normLoc === 'remoto' ? [160, 120, 0]
      : normLoc === 'laboratorio' ? NAVY : GREEN;
    badge(locLabel.toUpperCase(), col1 + 22, y, locBg, locFg);
  } else {
    txt('Modalità:', col1, y, { s: 7, b: true, c: NAVY });
    const cbY = y - 2; const cbS = 3.2;
    setD(NAVY); doc.setLineWidth(0.25);
    doc.rect(col1 + 22, cbY, cbS, cbS, 'S'); txt('On-Site', col1 + 26.5, y, { s: 6.5 });
    doc.rect(col1 + 42, cbY, cbS, cbS, 'S'); txt('Lab', col1 + 46.5, y, { s: 6.5 });
    doc.rect(col1 + 56, cbY, cbS, cbS, 'S'); txt('Remoto', col1 + 60.5, y, { s: 6.5 });
  }
  y += rh;

  // ── Travel distance, time & cost (compact inline) ──
  if (data.travelDistanceKm != null && data.travelDurationMinutes != null) {
    const km = data.travelDistanceKm.toFixed(1);
    const mins = Math.round(data.travelDurationMinutes);
    const hours = Math.floor(mins / 60);
    const remMins = mins % 60;
    const durStr = hours > 0 ? `${hours}h ${remMins}min` : `${mins} min`;

    // Only show distance and travel time (no cost info on printed rapportino)
    const numCards = 2;
    const cardGap = 3;
    const cardW = (cw - (numCards - 1) * cardGap) / numCards;
    const travelH = 7;
    const tLabelY = y + 1;
    const tValueY = tLabelY + 4;

    // Card 1: Distance
    setF([235, 245, 255]); doc.roundedRect(ml, y - 1, cardW, travelH, 1, 1, 'F');
    setD([190, 210, 235]); doc.setLineWidth(0.15); doc.roundedRect(ml, y - 1, cardW, travelH, 1, 1, 'S');
    txt('DISTANZA', ml + 4, tLabelY, { s: 5.5, b: true, c: [130, 155, 185] });
    txt(`${km} km`, ml + 4, tValueY, { s: 9, b: true, c: NAVY });

    // Card 2: Travel time
    const card2X = ml + cardW + cardGap;
    setF([235, 245, 255]); doc.roundedRect(card2X, y - 1, cardW, travelH, 1, 1, 'F');
    setD([190, 210, 235]); doc.setLineWidth(0.15); doc.roundedRect(card2X, y - 1, cardW, travelH, 1, 1, 'S');
    txt('TEMPO VIAGGIO', card2X + 4, tLabelY, { s: 5.5, b: true, c: [130, 155, 185] });
    txt(durStr, card2X + 4, tValueY, { s: 9, b: true, c: NAVY });

    y += travelH + 1;
  }

  // ── Copertura / Contract status ──
  if (data.warrantyActive) {
    // WARRANTY COVERAGE
    const covH = 6.5;
    const covMidY1 = y - 1 + covH * 0.35 + 0.8;
    const covMidY2 = covMidY1 + 3;
    const BLUE: [number, number, number] = [30, 100, 180];
    setF([225, 240, 255]); doc.roundedRect(ml, y - 1, cw, covH, 1.2, 1.2, 'F');
    setD([150, 195, 240]); doc.setLineWidth(0.3); doc.roundedRect(ml, y - 1, cw, covH, 1.2, 1.2, 'S');
    setF(BLUE); doc.rect(ml + 0.5, y + 0.5, 1, covH - 3, 'F');
    txt('IN GARANZIA', ml + 5, covMidY1, { s: 7, b: true, c: BLUE });
    const wType = data.warrantyType || 'Garanzia';
    const wEnd = data.warrantyEndDate ? format(new Date(data.warrantyEndDate), 'dd/MM/yyyy', { locale: it }) : '';
    txt(`${wType}${wEnd ? ` — Scadenza: ${wEnd}` : ''}`, ml + 5, covMidY2, { s: 6.5, c: [40, 90, 150] });
    badge('ATTIVA', pw - mr - 18, covMidY1 - 1.5, [195, 225, 255], BLUE);
    y += covH + 0;
  } else if (data.isBillable === false && data.contractNumber) {
    const isCarnet = data.contractType === 'carnet_ore';
    const covH = isCarnet ? 9.5 : 6.5;
    const covMidY1 = y - 1 + (isCarnet ? 2.5 : covH * 0.35 + 0.8);
    const covMidY2 = covMidY1 + 3;
    setF([232, 250, 237]); doc.roundedRect(ml, y - 1, cw, covH, 1.2, 1.2, 'F');
    setD([160, 215, 175]); doc.setLineWidth(0.3); doc.roundedRect(ml, y - 1, cw, covH, 1.2, 1.2, 'S');
    setF(GREEN); doc.rect(ml + 0.5, y + 0.5, 1, covH - 3, 'F');
    
    txt('IN CONTRATTO', ml + 5, covMidY1, { s: 7, b: true, c: GREEN });
    const ctType = ctMap[data.contractType || ''] || data.contractType || '';
    txt(`${data.contractNumber} — ${ctType}`, ml + 5, covMidY2, { s: 6.5, c: [60, 120, 70] });
    
    if (data.contractStartDate || data.contractEndDate) {
      const s = data.contractStartDate ? format(new Date(data.contractStartDate), 'dd/MM/yyyy', { locale: it }) : '—';
      const e = data.contractEndDate ? format(new Date(data.contractEndDate), 'dd/MM/yyyy', { locale: it }) : '—';
      txt(`Dal ${s} al ${e}`, col2 + 10, covMidY1, { s: 6.5, c: [50, 100, 60] });
    }
    if (data.contractStatus) {
      const isActive = data.contractStatus === 'attivo';
      badge(isActive ? 'ATTIVO' : data.contractStatus.toUpperCase(),
        pw - mr - 18, covMidY1 - 1.5, isActive ? [195, 235, 205] : [255, 225, 225],
        isActive ? GREEN : RED);
    }

    // Carnet residuo
    if (isCarnet && data.carnetHoursRemaining != null) {
      const carnetY = covMidY2 + 3;
      txt('Residuo Carnet:', ml + 5, carnetY, { s: 6.5, b: true, c: NAVY });
      txt(`${data.carnetHoursRemaining}h / ${data.carnetHoursTotal ?? '?'}h`, ml + 35, carnetY, { s: 7, b: true, c: [34, 120, 60] });
    }

    y += covH + 0;
  } else if (data.isBillable === true) {
    const covH = 5;
    const payMidY = y - 1 + covH / 2 + 0.8;
    setF([255, 237, 237]); doc.roundedRect(ml, y - 1, cw, covH, 1.2, 1.2, 'F');
    setD([230, 170, 170]); doc.setLineWidth(0.3); doc.roundedRect(ml, y - 1, cw, covH, 1.2, 1.2, 'S');
    setF(RED); doc.rect(ml + 0.5, y + 0.2, 1, covH - 2.5, 'F');
    txt('A PAGAMENTO', ml + 5, payMidY, { s: 7.5, b: true, c: RED });
    y += covH + 0.5;
  } else {
    txt('Addebito:', col1, y, { s: 7, b: true, c: NAVY });
    const cbY = y - 2; const cbS = 3.2;
    setD(NAVY); doc.setLineWidth(0.25);
    doc.rect(col1 + 22, cbY, cbS, cbS, 'S'); txt('Contratto', col1 + 26.5, y, { s: 6.5 });
    doc.rect(col1 + 50, cbY, cbS, cbS, 'S'); txt('A pagamento', col1 + 54.5, y, { s: 6.5 });
    blankLn('Contratto N.:', col2, y, 40);
    y += rh + 0.5;
  }

  // Appointment row (compact inline)
  if (data.appointmentDate) {
    const apptDateStr = format(new Date(data.appointmentDate), 'dd/MM/yyyy', { locale: it });
    const apptTimeStr = data.appointmentTime || '';
    const apptH = 5;
    const apptMidY = y - 1 + apptH / 2 + 0.8;
    setF([255, 248, 230]); doc.roundedRect(ml, y - 1, cw, apptH, 1, 1, 'F');
    setD([220, 195, 130]); doc.setLineWidth(0.2); doc.roundedRect(ml, y - 1, cw, apptH, 1, 1, 'S');
    setF([200, 165, 50]); doc.rect(ml + 0.5, y + 0.2, 1, apptH - 2.5, 'F');
    txt('APPUNTAMENTO', ml + 4, apptMidY, { s: 5.5, b: true, c: [170, 135, 40] });
    txt(`${apptDateStr}${apptTimeStr ? `  ore ${apptTimeStr}` : ''}`, ml + 35, apptMidY, { s: 7.5, b: true, c: [120, 85, 0] });
    y += apptH + 0;
  }

  // ── SLA ──
  if (data.slaResponseDueAt || data.slaResolutionDueAt) {
    const slaH = 6;
    const slaMidY = y - 1 + slaH / 2 + 0.8;
    const slaBreached = data.slaResponseBreached || data.slaResolutionBreached;
    const slaBg: [number, number, number] = slaBreached ? [255, 237, 237] : [235, 245, 255];
    const slaBorder: [number, number, number] = slaBreached ? [230, 170, 170] : [190, 210, 235];
    const slaAccent: [number, number, number] = slaBreached ? RED : NAVY;
    setF(slaBg); doc.roundedRect(ml, y - 1, cw, slaH, 1, 1, 'F');
    setD(slaBorder); doc.setLineWidth(0.2); doc.roundedRect(ml, y - 1, cw, slaH, 1, 1, 'S');
    setF(slaAccent); doc.rect(ml + 0.5, y + 0.2, 1, slaH - 2.5, 'F');
    txt('SLA', ml + 4, slaMidY - 1, { s: 5.5, b: true, c: slaAccent });
    const slaParts: string[] = [];
    if (data.slaResponseDueAt) {
      const rLabel = data.slaResponseBreached ? '⚠ Risposta:' : 'Risposta entro:';
      slaParts.push(`${rLabel} ${format(new Date(data.slaResponseDueAt), 'dd/MM/yyyy HH:mm', { locale: it })}`);
    }
    if (data.slaResolutionDueAt) {
      const rLabel = data.slaResolutionBreached ? '⚠ Risoluzione:' : 'Risoluzione entro:';
      slaParts.push(`${rLabel} ${format(new Date(data.slaResolutionDueAt), 'dd/MM/yyyy HH:mm', { locale: it })}`);
    }
    txt(slaParts.join('    |    '), ml + 4, slaMidY + 1.5, { s: 6.5, b: slaBreached, c: slaAccent });
    y += slaH + 0;
  }

  // ════════════════════════════════════════════════════════
  // OGGETTO INTERVENTO
  // ════════════════════════════════════════════════════════
  secH('OGGETTO INTERVENTO');
  const subjLines = doc.splitTextToSize(data.ticketSubject || '', cw - 6);
  txt(subjLines.join('\n'), col1, y, { s: 8, b: true });
  y += subjLines.length * 3.5;

  if (data.ticketDescription) {
    const dLines = doc.splitTextToSize(data.ticketDescription, cw - 6);
    txt(dLines.join('\n'), col1, y, { s: 6.8, c: GRAY });
    y += dLines.length * 2.8;
  }
  y += 1;

  // ════════════════════════════════════════════════════════
  // DETTAGLIO INTERVENTO (da compilare)
  // ════════════════════════════════════════════════════════
  secH('DETTAGLIO INTERVENTO (da compilare)');

  blankLn('Data:', col1, y, 38);         blankLn('Ora Inizio:', col2, y, 38);
  y += rh;
  blankLn('Ora Fine:', col1, y, 38);     blankLn('Durata:', col2, y, 38);
  y += rh;
  txt('Tecnico:', col1, y, { s: 7, b: true, c: NAVY });
  if (data.assigneeName) {
    txt(data.assigneeName, col1 + 18, y, { s: 7.5 });
  } else {
    setD(LGRAY); doc.setLineWidth(0.2); doc.line(col1 + 18, y + 1, col1 + 56, y + 1);
  }
  
  // Referente on the right
  if (data.requesterName) {
    txt('Referente:', col2, y, { s: 7, b: true, c: NAVY });
    txt(data.requesterName, col2 + 22, y, { s: 7.5 });
  } else {
    blankLn('Referente:', col2, y, 38);
  }
  y += rh + 0;

  // ── LETTURE CONTATORI & SCATTI PROVA (only for printers/MFPs) ──
  if (data.isPrinter) {
    secH('LETTURE CONTATORI & SCATTI PROVA');

    const lcCol1 = ml + 2;
    const lcCol2 = ml + 46;
    const lcCol3 = ml + cw / 2 + 2;
    const lcCol4 = ml + cw / 2 + 46;

    txt('', lcCol1, y, { s: 6.5, c: GRAY });
    txt('Precedente', lcCol2 - 2, y, { s: 6, b: true, c: GRAY });
    txt('Attuale (compilare)', lcCol3, y, { s: 6, b: true, c: GRAY });
    txt('Scatti Prova', lcCol4 - 2, y, { s: 6, b: true, c: GRAY });
    y += rh - 1;

    setD(LGRAY); doc.setLineWidth(0.15); doc.line(ml, y - 1.5, pw - mr, y - 1.5);

    // B/N row
    setF([245, 248, 252]); doc.rect(ml, y - 2.5, cw, rh + 1, 'F');
    const prevBw = data.currentCounterBw != null ? data.currentCounterBw.toLocaleString('it-IT') : '—';
    txt('Contatore B/N:', lcCol1, y, { s: 7, b: true, c: NAVY });
    txt(prevBw, lcCol2, y, { s: 7.5, c: BLACK });
    setD(NAVY); doc.setLineWidth(0.3);
    doc.rect(lcCol3, y - 2, 36, rh, 'S');
    doc.rect(lcCol4, y - 2, 36, rh, 'S');
    y += rh + 1;

    // Color row (if applicable)
    if (data.hasColorCounter) {
      const prevCol = data.currentCounterColor != null ? data.currentCounterColor.toLocaleString('it-IT') : '—';
      txt('Contatore Colore:', lcCol1, y, { s: 7, b: true, c: NAVY });
      txt(prevCol, lcCol2, y, { s: 7.5, c: BLACK });
      setD(NAVY); doc.setLineWidth(0.3);
      doc.rect(lcCol3, y - 2, 36, rh, 'S');
      doc.rect(lcCol4, y - 2, 36, rh, 'S');
      y += rh + 1;
    }

    y += 0;
  }

  // ════════════════════════════════════════════════════════
  // MPS MONITOR — Livelli Consumabili (compact table)
  // ════════════════════════════════════════════════════════
  const hasMpsData = data.tonerBlack != null || data.tonerCyan != null || data.tonerMagenta != null || data.tonerYellow != null || data.wasteToner != null;
  if (data.isPrinter && hasMpsData) {
    secH('MPS MONITOR — LIVELLI CONSUMABILI');

    // Build alert lookup by ColorType: 2=Black, 3=Cyan, 4=Magenta, 5=Yellow
    const alertMap: Record<string, { forecast?: string; isShipped?: boolean; shippedDate?: string; shippedDdt?: string }> = {};
    if (data.mpsAlertsData && Array.isArray(data.mpsAlertsData)) {
      for (const alert of data.mpsAlertsData) {
        const ct = String(alert.ColorType || '');
        if (!alertMap[ct]) alertMap[ct] = {};
        if (alert.ForecastExhaustionExpectedDate) {
          alertMap[ct].forecast = alert.ForecastExhaustionExpectedDate;
        }
        if (alert.IsShipped) {
          alertMap[ct].isShipped = true;
          alertMap[ct].shippedDate = alert.ShippedSupplyCreation || undefined;
          alertMap[ct].shippedDdt = alert.ShippedSupplyDocumentNumber || undefined;
        }
      }
    }

    // Local forecast calculation when alerts_data doesn't provide one
    const calcLocalForecast = (level: number | null | undefined, isColor: boolean): string | undefined => {
      if (level == null || level <= 0) return undefined;
      const monthlyVol = isColor ? (data.monthlyColorVolume || 0) : (data.monthlyMonoVolume || 0);
      if (monthlyVol <= 0) return undefined;
      const tonerYield = 12000; // default yield
      const pagesRemaining = (level / 100) * tonerYield;
      const daysRemaining = Math.round((pagesRemaining / monthlyVol) * 30);
      if (daysRemaining <= 0) return undefined;
      const exhaustionDate = new Date();
      exhaustionDate.setDate(exhaustionDate.getDate() + daysRemaining);
      return exhaustionDate.toISOString();
    };

    // Fill in missing forecasts with local calculation
    // ColorType: 2=Black, 3=Cyan, 4=Magenta, 5=Yellow
    const tonerEntries: Array<{ ct: string; level: number | null | undefined; isColor: boolean }> = [
      { ct: '2', level: data.tonerBlack, isColor: false },
      { ct: '3', level: data.tonerCyan, isColor: true },
      { ct: '4', level: data.tonerMagenta, isColor: true },
      { ct: '5', level: data.tonerYellow, isColor: true },
    ];
    for (const { ct, level, isColor } of tonerEntries) {
      if (!alertMap[ct]) alertMap[ct] = {};
      if (!alertMap[ct].forecast) {
        const localFc = calcLocalForecast(level, isColor);
        if (localFc) alertMap[ct].forecast = localFc;
      }
    }

    // Table header
    const tblX = ml;
    const colW = [34, 50, 36, cw - 34 - 50 - 36]; // Label, Livello (bar), Prev. Scad., Scorta
    const hdrH = 4;
    setF(NAVY); doc.rect(tblX, y - 0.5, cw, hdrH, 'F');
    const hdrLabels = ['Consumabile', 'Livello', 'Prev. Scadenza', 'Scorta'];
    let hdrX = tblX + 2;
    hdrLabels.forEach((h, i) => {
      txt(h, hdrX, y + 2.2, { s: 5.5, b: true, c: WHITE });
      hdrX += colW[i];
    });
    y += hdrH + 0.5;

    const barH = 3.5;
    const rowH = barH + 1.5;

    const drawRow = (label: string, pct: number | null | undefined, color: [number, number, number], bgColor: [number, number, number], colorType: string) => {
      const val = pct != null ? Math.max(0, Math.min(100, pct)) : null;
      const rowX = tblX + 2;
      const alertInfo = alertMap[colorType] || {};

      // Label
      txt(label, rowX, y + 2.5, { s: 6.5, b: true, c: NAVY });

      // Progress bar
      const barX = rowX + colW[0] - 2;
      const barW = colW[1] - 12;
      setF(bgColor); doc.roundedRect(barX, y + 0.5, barW, barH, 1.2, 1.2, 'F');
      if (val != null) {
        const fillW = Math.max(1.5, barW * val / 100);
        setF(color); doc.roundedRect(barX, y + 0.5, fillW, barH, 1.2, 1.2, 'F');
        const pctColor: [number, number, number] = val < 15 ? RED : val < 30 ? [180, 130, 0] : [40, 100, 50];
        txt(`${val}%`, barX + barW + 1.5, y + 2.5, { s: 6.5, b: true, c: pctColor });
      } else {
        txt('N/D', barX + barW + 1.5, y + 2.5, { s: 6, c: GRAY });
      }

      // Forecast date
      const fcX = rowX + colW[0] + colW[1] - 2;
      if (alertInfo.forecast) {
        try {
          const fcDate = format(new Date(alertInfo.forecast), 'dd/MM/yyyy', { locale: it });
          const isUrgent = new Date(alertInfo.forecast) < new Date(Date.now() + 14 * 86400000);
          txt(fcDate, fcX, y + 2.5, { s: 6.5, b: isUrgent, c: isUrgent ? RED : BLACK });
        } catch {
          txt('—', fcX, y + 2.5, { s: 6, c: GRAY });
        }
      } else {
        txt('—', fcX, y + 2.5, { s: 6, c: GRAY });
      }

      // Shipment (scorta)
      const scX = rowX + colW[0] + colW[1] + colW[2] - 2;
      if (alertInfo.isShipped) {
        let scTxt = '✓ Spedita';
        if (alertInfo.shippedDate) {
          try {
            scTxt += ` ${format(new Date(alertInfo.shippedDate), 'dd/MM/yy', { locale: it })}`;
          } catch { /* skip */ }
        }
        txt(scTxt, scX, y + 2.5, { s: 6, b: true, c: GREEN });
        if (alertInfo.shippedDdt) {
          txt(alertInfo.shippedDdt, scX, y + 2.5 + 3, { s: 5, c: GRAY, mw: colW[3] - 4 });
        }
      } else {
        txt('—', scX, y + 2.5, { s: 6, c: GRAY });
      }

      // Row separator
      setD([230, 230, 230]); doc.setLineWidth(0.15);
      doc.line(tblX, y + rowH, tblX + cw, y + rowH);
      y += rowH;
    };

    drawRow('Toner Nero', data.tonerBlack, [50, 50, 50], [220, 220, 220], '2');
    if (data.hasColorCounter) {
      drawRow('Toner Ciano', data.tonerCyan, [0, 160, 220], [215, 240, 250], '3');
      drawRow('Toner Magenta', data.tonerMagenta, [200, 40, 120], [250, 220, 235], '4');
      drawRow('Toner Giallo', data.tonerYellow, [220, 180, 0], [255, 245, 210], '5');
    }
    if (data.wasteToner != null) {
      const wasteVal = Math.max(0, Math.min(100, data.wasteToner));
      const wasteColor: [number, number, number] = wasteVal > 85 ? RED : wasteVal > 60 ? [180, 130, 0] : [100, 100, 100];
      drawRow('Vaschetta Rec.', data.wasteToner, wasteColor, [235, 235, 235], '');
    }
    if (data.mpsLastUpdate) {
      y += 1;
      try {
        const updateStr = format(new Date(data.mpsLastUpdate), 'dd/MM/yyyy HH:mm', { locale: it });
        txt(`Ultimo aggiornamento MPS: ${updateStr}`, ml + 2, y + 1, { s: 5, c: GRAY });
      } catch { /* ignore */ }
      y += 2.5;
    }
    y += 0;
  }

  // Lavoro eseguito (compact 14mm)
  txt('Lavoro eseguito:', col1, y, { s: 7, b: true, c: NAVY });
  y += 2;
  setD(LGRAY); doc.setLineWidth(0.2);
  doc.rect(ml, y, cw, 14, 'S');
  for (let i = 1; i <= 3; i++) {
    const ly = y + i * 3.5;
    doc.line(ml + 1, ly, pw - mr - 1, ly);
  }
  y += 15;

  // ════════════════════════════════════════════════════════
  // MATERIALI + COSTI (side by side, compact)
  // ════════════════════════════════════════════════════════
  secH('MATERIALI & COSTI');

  const isContract = data.isBillable === false && !!data.contractNumber;
  const isWarranty = !!data.warrantyActive;
  const isCovered = isContract || isWarranty;
  const matW = cw * 0.6 - 2;
  const costX = ml + matW + 4;
  const costW = cw * 0.4 - 2;
  const tableTop = y;

  // Materials table header
  setF(NAVY); doc.rect(ml, y - 0.5, matW, 4.5, 'F');
  const mCols = [ml + 2, ml + 55, ml + 72, ml + 85, ml + 98];
  ['Descrizione', 'Codice', 'Qtà', 'P.Unit.', 'Tot.'].forEach((h, i) => {
    txt(h, mCols[i], y + 2.6, { s: 6, b: true, c: WHITE });
  });
  y += 5;

  // 4 blank rows
  if (isCovered) {
    const covLabel = isWarranty ? 'IN GARANZIA' : 'IN CONTRATTO';
    const covColor: [number, number, number] = isWarranty ? [225, 240, 255] : [228, 248, 232];
    const covTextColor: [number, number, number] = isWarranty ? [30, 100, 180] : GREEN;
    setF(covColor); doc.rect(ml, y - 0.5, matW, 4 * 4, 'F');
    txt(covLabel, ml + matW / 2, y + 6, { s: 9, b: true, c: covTextColor, a: 'center' });
    y += 4 * 4;
  } else {
    for (let i = 0; i < 4; i++) {
      if (i % 2 === 0) { setF(ALT); doc.rect(ml, y - 0.5, matW, 4, 'F'); }
      setD(LGRAY); doc.setLineWidth(0.1); doc.line(ml, y + 3.5, ml + matW, y + 3.5);
      y += 4;
    }
  }

  // Right: Costs summary
  let cy = tableTop;
  setF(BG); doc.rect(costX, cy - 0.5, costW, 4.5, 'F');
  setF(NAVY); doc.rect(costX, cy - 0.5, 1.5, 4.5, 'F');
  txt('RIEPILOGO COSTI', costX + 4, cy + 2.6, { s: 6.5, b: true, c: NAVY });
  cy += 5;

  const costRows = ['Dir. Chiamata:', 'Ore Manodop.:', 'Costo Manod.:', 'Km:', 'Materiali:', 'TOTALE:'];
  costRows.forEach((label, i) => {
    const isTotal = i === costRows.length - 1;
    if (isTotal) {
      setF(NAVY); doc.rect(costX, cy - 0.5, costW, 4.5, 'F');
      txt(label, costX + 3, cy + 2.6, { s: 7, b: true, c: WHITE });
      if (isCovered) {
        const covLabel = isWarranty ? 'IN GARANZIA' : 'IN CONTRATTO';
        const covTextColor: [number, number, number] = isWarranty ? [30, 100, 180] : WHITE;
        txt(covLabel, costX + costW - 2, cy + 2.6, { s: 7, b: true, c: covTextColor, a: 'right' });
      } else {
        setD(WHITE); doc.setLineWidth(0.2);
        doc.line(costX + 28, cy + 3, costX + costW - 2, cy + 3);
      }
    } else {
      if (i % 2 === 0) { setF(ALT); doc.rect(costX, cy - 0.5, costW, 4, 'F'); }
      txt(label, costX + 3, cy + 2.6, { s: 6.5, b: true, c: NAVY });
      if (isCovered) {
        const covLabel = isWarranty ? '(IN GARANZIA)' : '(IN CONTRATTO)';
        const covTextColor: [number, number, number] = isWarranty ? [30, 100, 180] : GREEN;
        txt(covLabel, costX + 28, cy + 2.6, { s: 6, c: covTextColor });
      } else {
        setD(LGRAY); doc.setLineWidth(0.1);
        doc.line(costX + 28, cy + 3, costX + costW - 2, cy + 3);
      }
    }
    cy += isTotal ? 4.8 : 4;
  });

  y = Math.max(y, cy) + 1;

  // ════════════════════════════════════════════════════════
  // NOTE (reduced from 7mm to 5mm)
  // ════════════════════════════════════════════════════════
  txt('Note:', ml + 2, y, { s: 7, b: true, c: NAVY });
  setD(LGRAY); doc.setLineWidth(0.2);
  doc.rect(ml, y + 1.5, cw, 5, 'S');
  doc.line(ml + 1, y + 4, pw - mr - 1, y + 4);
  y += 8;

  // ════════════════════════════════════════════════════════
  // CONDIZIONI DEL RAPPORTO TECNICO
  // ════════════════════════════════════════════════════════
  const conditionText = 'La sottoscrizione del presente rapporto tecnico conferma l\'esecuzione delle attività in esso indicate, salvo contestazione scritta da comunicarsi entro 3 giorni lavorativi. Le attività non comprese in contratti, noleggi, manutenzioni o specifici accordi scritti saranno fatturate secondo il listino tecnico CN Solution vigente. Salvo diverso accordo scritto, sono addebitabili diritto di chiamata, uscita, diagnosi, manodopera, tempo di viaggio, materiali, ricambi e consumabili. Qualora, per cause non imputabili a CN Solution, il tecnico non possa operare, anche a titolo esemplificativo per assenza del referente, mancato accesso ai locali o indisponibilità del bene, l\'intervento potrà essere comunque addebitato. Il cliente è tenuto a effettuare preventivamente il backup dei dati; CN Solution non risponde di perdita di dati, configurazioni, programmi o danni indiretti, salvo dolo o colpa grave. Le attività relative a software, rete, posta elettronica, scansione, driver, server, NAS, cartelle condivise e configurazioni sistemistiche sono escluse, salvo diverso accordo scritto, e saranno fatturate separatamente. I ricambi e i materiali forniti restano di proprietà di CN Solution fino all\'integrale pagamento della relativa fattura. La firma del cliente, o di un suo incaricato o referente, vale quale autorizzazione e conferma delle attività riportate nel presente rapporto. Per quanto non espressamente previsto, si applicano le Condizioni Generali di Assistenza e il listino CN Solution vigenti.';

  const clauseFS = 3.8;
  const clauseLineH = 2;
  const clauseMaxW = cw - 4;
  const wrapped = doc.setFontSize(clauseFS).setFont('helvetica', 'normal').splitTextToSize(conditionText, clauseMaxW) as string[];

  // ════════════════════════════════════════════════════════
  // SINGLE-PAGE FOOTER LAYOUT
  // Anchor signatures + GDPR clause to the bottom of the
  // current page (no extra page added unless content above
  // already overflowed the page).
  // ════════════════════════════════════════════════════════
  const conditionsH = wrapped.length * clauseLineH + 1;
  const sigBoxH = 11;
  const sigLabelH = 4;
  const sigTotalH = sigLabelH + sigBoxH + 2;
  const blockH = conditionsH + sigTotalH + 3;

  // Preferred bottom anchor (page1 = ph - footer - 2 - blockH).
  const anchorY = ph - footerBarH - 2 - blockH;

  // If content above didn't overflow, snap to the bottom anchor;
  // otherwise allow normal flow + page break.
  if (y <= anchorY) {
    y = anchorY;
  } else {
    checkPageBreak(blockH + footerBarH);
  }

  // GDPR / clause text first
  setC(GRAY);
  wrapped.forEach((line: string) => {
    txt(line, ml + 2, y, { s: clauseFS, c: GRAY });
    y += clauseLineH;
  });

  y += 2;

  // Signatures
  setD(NAVY); doc.setLineWidth(0.3); doc.line(ml, y, pw - mr, y);
  const sigW = cw / 2 - 5;
  txt('Firma Tecnico', col1, y + 3, { s: 6.5, b: true, c: NAVY });
  txt('Firma Cliente (per accettazione)', col2 + 3, y + 3, { s: 6.5, b: true, c: NAVY });
  setD(LGRAY); doc.setLineWidth(0.2);
  doc.rect(ml, y + sigLabelH, sigW, sigBoxH, 'S');
  doc.rect(ml + cw / 2 + 3, y + sigLabelH, sigW, sigBoxH, 'S');

  // Bottom bar — always at absolute bottom
  drawFooterBar();

  doc.save(`rapportino_${data.ticketNumber.replace(/\//g, '-')}.pdf`);
}

// ── Data fetcher ──
export async function downloadBlankRapportino(ticketId: string): Promise<void> {
  const { data: ticket, error } = await supabase
    .from('tickets')
    .select(`
      id, ticket_number, subject, description, ticket_type, priority, created_at, opened_at,
      intervention_location, billable, contract_id, client_location_id, company_id, assigned_to,
      machine_id, scheduled_date, scheduled_time,
      requester_name, requester_phone, requester_email,
      sla_response_due_at, sla_due_at, sla_response_breached, sla_breached,
      client:clients(company_name, installation_address, legal_address, city, province, phone, phone2, email, vat_number, tech_contact_name, tech_contact_phone, tech_contact_email),
      machine:machines(brand, model, serial_number, category, has_color_counter, current_counter_bw, current_counter_color, client_location_id, warranty_id, warranty_type, warranty_start_date, warranty_end_date),
      assignee:employees!tickets_assigned_to_fkey(first_name, last_name),
      company:companies(name, logo_url)
    `)
    .eq('id', ticketId)
    .single();

  if (error || !ticket) throw new Error('Impossibile caricare i dati del ticket');

  const client = ticket.client as any;
  const machine = ticket.machine as any;
  const assignee = ticket.assignee as any;
  const company = ticket.company as any;

  let contractData: any = null;
  let resolvedContractId = ticket.contract_id;

  // If no direct contract_id, look up via contract_machines junction
  if (!resolvedContractId) {
    const { data: ticketMachineRef } = await supabase
      .from('tickets')
      .select('machine_id, client_id')
      .eq('id', ticketId)
      .single();

    if (ticketMachineRef?.machine_id) {
      const { data: cmData } = await supabase
        .from('contract_machines')
        .select('contracts!inner(id, status)')
        .eq('machine_id', ticketMachineRef.machine_id)
        .is('end_date', null)
        .limit(1);

      if (cmData && cmData.length > 0) {
        const c = (cmData[0] as any).contracts;
        if (c && ['attivo', 'bozza'].includes(c.status)) {
          resolvedContractId = c.id;
        }
      }

      // Legacy fallback
      if (!resolvedContractId) {
        const { data: legacyContract } = await supabase
          .from('contracts')
          .select('id')
          .eq('machine_id', ticketMachineRef.machine_id)
          .in('status', ['attivo', 'bozza'])
          .limit(1)
          .maybeSingle();
        if (legacyContract) resolvedContractId = legacyContract.id;
      }
    }
  }

  if (resolvedContractId) {
    const { data: contract } = await supabase
      .from('contracts')
      .select('contract_number, contract_type, start_date, end_date, status, carnet_hours, carnet_hours_remaining')
      .eq('id', resolvedContractId)
      .single();
    contractData = contract;
  }

  // Fetch specific location if assigned (include lat/lon)
  // Fallback: ticket.client_location_id → machine.client_location_id
  let clientLocationData: any = null;
  const locationId = ticket.client_location_id || (machine as any)?.client_location_id;
  if (locationId) {
    const { data: location } = await supabase
      .from('client_locations')
      .select('location_name, address, city, postal_code, province, latitude, longitude')
      .eq('id', locationId)
      .single();
    clientLocationData = location;
  }

  // Fetch company HQ coords for travel calculation
  const { data: companyGeo } = await supabase
    .from('companies')
    .select('sede_logistica_lat, sede_logistica_lon')
    .eq('id', (ticket as any).company_id || company?.id)
    .single();

  // Fetch MPS Monitor data for the machine
  let mpsData: any = null;
  if (machine && ticket.machine) {
    const machineRow = ticket.machine as any;
    const machineId = (machineRow as any)?.id;
    const { data: ticketMachineId } = await supabase
      .from('tickets')
      .select('machine_id')
      .eq('id', ticketId)
      .single();
    if (ticketMachineId?.machine_id) {
      const { data: mps } = await supabase
        .from('mps_device_cache')
        .select('toner_black, toner_cyan, toner_magenta, toner_yellow, waste_toner, last_update, alerts_data, monthly_mono_volume, monthly_color_volume')
        .eq('machine_id', ticketMachineId.machine_id)
        .maybeSingle();
      mpsData = mps;
    }
  }

  // Fetch vehicle assigned to technician for cost calculation
  let vehicleData: { km_cost: number; is_rental: boolean; monthly_rental_fee: number; license_plate: string } | null = null;
  if ((ticket as any).assigned_to) {
    const { data: vehicle } = await supabase
      .from('company_vehicles')
      .select('km_cost, is_rental, monthly_rental_fee, license_plate')
      .eq('assigned_employee_id', (ticket as any).assigned_to)
      .maybeSingle();
    if (vehicle) {
      vehicleData = vehicle as any;
    }
  }

  let travelData: { distanceKm: number; durationMinutes: number; isRealRoute: boolean } | null = null;
  let destLat = clientLocationData?.latitude;
  let destLon = clientLocationData?.longitude;

  // If location has no coords, try geocoding on-the-fly
  if ((!destLat || !destLon) && clientLocationData) {
    const addrParts = [clientLocationData.address, clientLocationData.postal_code, clientLocationData.city, clientLocationData.province, 'Italy'].filter(Boolean).join(', ');
    if (addrParts.length > 5) {
      try {
        const { data: mapboxSetting } = await supabase.from('app_settings').select('value').eq('key', 'mapbox_token').maybeSingle();
        const mbToken = mapboxSetting?.value;
        if (mbToken) {
          const geoRes = await fetch(`https://api.mapbox.com/geocoding/v5/mapbox.places/${encodeURIComponent(addrParts)}.json?access_token=${mbToken}&country=IT&limit=1`);
          if (geoRes.ok) {
            const geoData = await geoRes.json();
            if (geoData.features?.[0]?.center) {
              const [lon, lat] = geoData.features[0].center;
              destLat = lat; destLon = lon;
              if (ticket.client_location_id) {
                supabase.from('client_locations').update({ latitude: lat, longitude: lon }).eq('id', ticket.client_location_id).then(() => {});
              }
            }
          }
        }
      } catch (e) { console.warn('On-the-fly geocoding failed:', e); }
    }
  }

  if (companyGeo?.sede_logistica_lat && companyGeo?.sede_logistica_lon && destLat && destLon) {
    try {
      travelData = await calculateActualDistance(
        companyGeo.sede_logistica_lat,
        companyGeo.sede_logistica_lon,
        destLat,
        destLon
      );
    } catch (e) {
      console.warn('Travel distance calculation failed:', e);
    }
  }

  const join = (...parts: Array<string | null | undefined>) =>
    parts.map(p => (p || '').trim()).filter(Boolean).join(', ');

  const locationAddr = clientLocationData
    ? join(clientLocationData.address, clientLocationData.postal_code, clientLocationData.city, clientLocationData.province)
    : '';
  const locationLabel = clientLocationData?.location_name;

  const clientAddr = join(client?.installation_address || client?.legal_address, client?.city, client?.province) || '';
  const sedeDisplay = locationAddr
    ? (locationLabel ? `${locationLabel} — ${locationAddr}` : locationAddr)
    : clientAddr;

  const machineCategory = (machine?.category || '').toLowerCase();
  const printerCategories = ['stampante', 'multifunzione', 'plotter'];
  const isPrinterDevice = printerCategories.includes(machineCategory);

  // Fetch accessories for the machine
  let accessoriesData: Array<{ description: string | null; code: string | null; brand: string | null; serial_number: string | null; category: string }> = [];
  const mId = (ticket as any).machine_id;
  if (mId) {
    const { data: accData } = await supabase
      .from('machine_accessories')
      .select('description, code, brand, serial_number, category')
      .eq('machine_id', mId)
      .neq('status', 'rimosso');
    accessoriesData = (accData || []) as any;
  }

  await generateBlankRapportinoPDF({
    ticketNumber: ticket.ticket_number,
    ticketSubject: ticket.subject,
    ticketDescription: ticket.description || undefined,
    ticketType: ticket.ticket_type,
    ticketPriority: ticket.priority,
    createdAt: ticket.opened_at || ticket.created_at,
    clientName: client?.company_name,
    clientAddress: clientAddr,
    clientCity: clientLocationData?.city || client?.city || client?.province,
    clientPhone: client?.phone || client?.phone2 || client?.tech_contact_phone || '',
    clientEmail: client?.email || client?.tech_contact_email || '',
    clientVat: client?.vat_number,
    machineBrand: machine?.brand,
    machineModel: machine?.model,
    machineSerial: machine?.serial_number,
    assigneeName: assignee ? `${assignee.first_name} ${assignee.last_name}` : undefined,
    companyName: company?.name,
    companyLogoUrl: company?.logo_url || undefined,
    interventionLocation: ticket.intervention_location || undefined,
    interventionAddress: sedeDisplay,
    isBillable: ticket.billable ?? undefined,
    contractNumber: contractData?.contract_number,
    contractType: contractData?.contract_type,
    contractStartDate: contractData?.start_date,
    contractEndDate: contractData?.end_date,
    contractStatus: contractData?.status,
    carnetHoursRemaining: contractData?.contract_type === 'carnet_ore' ? contractData?.carnet_hours_remaining ?? undefined : undefined,
    carnetHoursTotal: contractData?.contract_type === 'carnet_ore' ? contractData?.carnet_hours ?? undefined : undefined,
    travelDistanceKm: travelData?.distanceKm,
    travelDurationMinutes: travelData?.durationMinutes,
    travelIsRealRoute: travelData?.isRealRoute,
    vehicleAciCostKm: vehicleData?.km_cost || undefined,
    vehicleIsRental: vehicleData?.is_rental || undefined,
    vehicleMonthlyRentalFee: vehicleData?.monthly_rental_fee || undefined,
    vehicleLicensePlate: vehicleData?.license_plate || undefined,
    isPrinter: isPrinterDevice,
    hasColorCounter: machine?.has_color_counter ?? false,
    currentCounterBw: machine?.current_counter_bw ?? undefined,
    currentCounterColor: machine?.current_counter_color ?? undefined,
    appointmentDate: (ticket as any).scheduled_date || undefined,
    appointmentTime: (ticket as any).scheduled_time || undefined,
    tonerBlack: mpsData?.toner_black ?? undefined,
    tonerCyan: mpsData?.toner_cyan ?? undefined,
    tonerMagenta: mpsData?.toner_magenta ?? undefined,
    tonerYellow: mpsData?.toner_yellow ?? undefined,
    wasteToner: mpsData?.waste_toner ?? undefined,
    mpsLastUpdate: mpsData?.last_update ?? undefined,
    mpsAlertsData: mpsData?.alerts_data ?? undefined,
    monthlyMonoVolume: mpsData?.monthly_mono_volume ?? undefined,
    monthlyColorVolume: mpsData?.monthly_color_volume ?? undefined,
    requesterName: (ticket as any).requester_name || undefined,
    requesterPhone: (ticket as any).requester_phone || undefined,
    requesterEmail: (ticket as any).requester_email || undefined,
    // Warranty
    warrantyActive: !!(machine?.warranty_id && machine?.warranty_end_date && new Date(machine.warranty_end_date) >= new Date()),
    warrantyType: machine?.warranty_type || undefined,
    warrantyEndDate: machine?.warranty_end_date || undefined,
    accessories: accessoriesData.length > 0 ? accessoriesData : undefined,
    // SLA
    slaResponseDueAt: (ticket as any).sla_response_due_at || undefined,
    slaResolutionDueAt: (ticket as any).sla_due_at || undefined,
    slaResponseBreached: (ticket as any).sla_response_breached || false,
    slaResolutionBreached: (ticket as any).sla_breached || false,
  });
}
