import jsPDF from 'jspdf';
import { format } from 'date-fns';
import { it } from 'date-fns/locale';
import { supabase } from '@/integrations/supabase/client';

export interface InterventionReportData {
  // Company info
  companyName: string;
  companyAddress: string;
  companyCity: string;
  companyPostalCode: string;
  companyProvince: string;
  companyVat: string;
  companyFiscalCode?: string;
  companyPhone: string;
  companyEmail: string;
  companyWebsite: string;
  companyLogoUrl?: string;

  // Ticket info
  ticketId: string;
  ticketNumber: string;
  ticketSubject: string;
  ticketDescription: string;
  ticketType: string;
  ticketCategory?: string;
  ticketPriority: string;
  ticketStatus?: string;
  ticketChannel?: string;
  ticketCreatedAt: string;
  ticketOpenedAt?: string;
  ticketClosedAt: string;
  ticketResolvedAt?: string;

  // Client info
  clientName: string;
  clientAddress: string;
  clientLegalAddress?: string;
  clientVat?: string;
  clientFiscalCode?: string;
  clientPhone?: string;
  clientPhone2?: string;
  clientEmail?: string;
  clientContactName?: string;

  // Machine info
  machineBrand?: string;
  machineModel?: string;
  machineSerialNumber?: string;

  // Intervention info
  interventionLocation?: string;
  interventionType?: string;
  interventionNotes: string;
  kmTraveled?: number;
  travelTimeMinutes?: number;
  travelCost?: number;
  callFee?: number;
  laborHours?: number;
  laborCost?: number;
  partsCost?: number;
  totalCost?: number;
  kmCostApplied?: number;

  // Contract/billing info
  isBillable: boolean;
  contractNumber?: string;
  billingType: 'contratto' | 'pagamento';
  isForfait?: boolean;
  forfaitAmount?: number;

  // Sessions
  sessions: Array<{
    technicianName: string;
    startedAt: string;
    endedAt: string;
    notes: string;
    actualDistanceKm?: number;
    travelDurationMinutes?: number;
    status: string;
  }>;

  // Materials
  materials: Array<{
    name: string;
    code?: string;
    quantity: number;
    unitCost: number;
    totalCost: number;
  }>;

  // Signatures
  customerSignatureData?: string;
  customerSignerName?: string;
}

// Navy color matching other PDFs
const NAVY: [number, number, number] = [0, 51, 102];
const BLACK: [number, number, number] = [0, 0, 0];
const GRAY: [number, number, number] = [100, 100, 100];
const LIGHT_GRAY: [number, number, number] = [200, 200, 200];
const WHITE: [number, number, number] = [255, 255, 255];
const GREEN: [number, number, number] = [0, 128, 0];
const RED: [number, number, number] = [200, 50, 50];

function formatCurrency(val?: number): string {
  if (val == null) return '0,00';
  return val.toFixed(2).replace('.', ',');
}

function formatDuration(startStr: string, endStr: string): string {
  const ms = new Date(endStr).getTime() - new Date(startStr).getTime();
  const totalMin = Math.max(0, Math.round(ms / 60000));
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  return h > 0 ? `${h}h ${m.toString().padStart(2, '0')}min` : `${m} min`;
}

function formatHours(startStr: string, endStr: string): number {
  const ms = new Date(endStr).getTime() - new Date(startStr).getTime();
  return Math.max(0, ms / 3600000);
}

function loadImageDimensions(url: string): Promise<{ img: HTMLImageElement; ratio: number }> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve({ img, ratio: img.width / img.height });
    img.onerror = reject;
    img.src = url;
  });
}

function mapTicketType(type: string): string {
  const map: Record<string, string> = {
    assistenza: 'Assistenza',
    installazione: 'Installazione',
    manutenzione: 'Manutenzione',
    riparazione: 'Riparazione',
    consulenza: 'Consulenza',
    formazione: 'Formazione',
    sopralluogo: 'Sopralluogo',
    ritiro: 'Ritiro',
    consegna: 'Consegna',
    collaudo: 'Collaudo',
  };
  return map[type] || type;
}

function mapLocation(loc?: string): string {
  if (!loc) return '-';
  const map: Record<string, string> = {
    in_sede: 'In Sede Cliente',
    laboratorio: 'Laboratorio',
    remoto: 'Remoto',
  };
  return map[loc] || loc;
}

export async function generateInterventionReportPDF(data: InterventionReportData): Promise<Blob> {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pw = doc.internal.pageSize.getWidth(); // ~210
  const ph = doc.internal.pageSize.getHeight(); // ~297
  const ml = 12; // left margin
  const mr = 12; // right margin
  const cw = pw - ml - mr; // content width
  let y = 10;
  let pageNum = 1;

  // ── Helpers ──
  const setColor = (c: [number, number, number]) => doc.setTextColor(c[0], c[1], c[2]);
  const setDraw = (c: [number, number, number]) => doc.setDrawColor(c[0], c[1], c[2]);
  const setFill = (c: [number, number, number]) => doc.setFillColor(c[0], c[1], c[2]);

  const text = (t: string, x: number, yy: number, opts?: { size?: number; bold?: boolean; color?: [number, number, number]; align?: 'left' | 'center' | 'right'; maxWidth?: number }) => {
    const sz = opts?.size || 9;
    const style = opts?.bold ? 'bold' : 'normal';
    const col = opts?.color || BLACK;
    doc.setFontSize(sz);
    doc.setFont('helvetica', style);
    setColor(col);
    doc.text(t, x, yy, { align: opts?.align, maxWidth: opts?.maxWidth });
  };

  const hLine = (yy: number, x1 = ml, x2 = pw - mr) => {
    setDraw(NAVY);
    doc.setLineWidth(0.4);
    doc.line(x1, yy, x2, yy);
  };

  const sectionHeader = (title: string) => {
    checkPageBreak(12);
    setFill(NAVY);
    doc.rect(ml, y, cw, 6, 'F');
    text(title, ml + 2, y + 4.2, { size: 9, bold: true, color: WHITE });
    y += 8;
  };

  const labelValue = (label: string, value: string, x: number, yy: number, labelW = 28) => {
    text(label, x, yy, { size: 8, bold: true, color: NAVY });
    text(value || '-', x + labelW, yy, { size: 8 });
  };

  const checkPageBreak = (needed: number) => {
    if (y + needed > ph - 15) {
      addFooter();
      doc.addPage();
      pageNum++;
      y = 12;
    }
  };

  const addFooter = () => {
    hLine(ph - 12);
    text(`Rapporto v1.0`, ml, ph - 8, { size: 6, color: GRAY });
    text(`Pagina ${pageNum}`, pw - mr, ph - 8, { size: 6, color: GRAY, align: 'right' });
  };

  // ── Try load logo ──
  let logoImg: HTMLImageElement | null = null;
  let logoRatio = 3;
  if (data.companyLogoUrl) {
    try {
      const result = await loadImageDimensions(data.companyLogoUrl);
      logoImg = result.img;
      logoRatio = result.ratio;
    } catch { /* skip */ }
  }

  // ════════════════════════════════════════════
  // HEADER
  // ════════════════════════════════════════════
  setFill(NAVY);
  doc.rect(ml, y, cw, 10, 'F');
  text('RAPPORTO INTERVENTO TECNICO', pw / 2, y + 7, { size: 14, bold: true, color: WHITE, align: 'center' });
  y += 12;

  // N. ticket + data
  const reportDate = format(new Date(data.ticketClosedAt), 'dd/MM/yyyy', { locale: it });
  text(`N.: ${data.ticketNumber}  del: ${reportDate}`, pw / 2, y + 3, { size: 10, bold: true, color: NAVY, align: 'center' });
  y += 8;

  hLine(y);
  y += 2;

  // ════════════════════════════════════════════
  // COMPANY INFO + TICKET TYPE
  // ════════════════════════════════════════════
  const companyBoxY = y;

  // Logo
  if (logoImg) {
    const lh = 14;
    const lw = lh * logoRatio;
    try {
      doc.addImage(logoImg, 'PNG', ml, companyBoxY, Math.min(lw, 50), lh);
    } catch { /* skip */ }
    text(data.companyName, ml + Math.min(lw, 50) + 3, companyBoxY + 5, { size: 10, bold: true, color: NAVY });
  } else {
    text(data.companyName, ml, companyBoxY + 4, { size: 10, bold: true, color: NAVY });
  }

  const infoX = ml;
  let iy = companyBoxY + (logoImg ? 16 : 7);
  text(`${data.companyAddress}, ${data.companyPostalCode} ${data.companyCity} (${data.companyProvince})`, infoX, iy, { size: 7, color: GRAY });
  iy += 3.5;
  const vatLine = [data.companyVat ? `P.IVA: ${data.companyVat}` : '', data.companyFiscalCode ? `C.F.: ${data.companyFiscalCode}` : ''].filter(Boolean).join(' - ');
  if (vatLine) { text(vatLine, infoX, iy, { size: 7, color: GRAY }); iy += 3.5; }
  const contactLine = [data.companyPhone ? `Tel: ${data.companyPhone}` : '', data.companyEmail || ''].filter(Boolean).join(' - ');
  if (contactLine) { text(contactLine, infoX, iy, { size: 7, color: GRAY }); iy += 3.5; }
  if (data.companyWebsite) { text(data.companyWebsite, infoX, iy, { size: 7, color: GRAY }); iy += 3.5; }

  // Right side: ticket type + billing
  const rx = pw - mr;
  const billingLabel = data.billingType === 'contratto' ? 'In Contratto' : 'A Pagamento';
  const billingColor = data.billingType === 'contratto' ? GREEN : RED;
  text(`Tipo Log: ${mapTicketType(data.ticketType)}`, rx, companyBoxY + 4, { size: 8, bold: true, align: 'right' });
  text(`Categoria: ${(data.ticketCategory || '-').toUpperCase()}`, rx, companyBoxY + 8, { size: 8, align: 'right' });
  text(`Addebito: ${billingLabel}`, rx, companyBoxY + 12, { size: 8, bold: true, align: 'right', color: billingColor });
  if (data.contractNumber) {
    text(`Contratto: ${data.contractNumber}`, rx, companyBoxY + 16, { size: 8, align: 'right' });
  }
  const closedDateStr = data.ticketClosedAt ? format(new Date(data.ticketClosedAt), 'dd/MM/yyyy HH:mm', { locale: it }) : '-';
  text(`Data Chiusura: ${closedDateStr}`, rx, companyBoxY + 20, { size: 8, align: 'right' });

  y = Math.max(iy, companyBoxY + 24) + 3;
  hLine(y);
  y += 3;

  // ════════════════════════════════════════════
  // DATI CLIENTE
  // ════════════════════════════════════════════
  sectionHeader('DATI CLIENTE');
  const col1 = ml + 2;
  const col2 = ml + cw / 2 + 2;
  const lw1 = 25;

  labelValue('Cliente:', data.clientName, col1, y, lw1);
  labelValue('Telefono:', data.clientPhone || '-', col2, y, lw1);
  y += 4.5;
  labelValue('Sede:', data.clientAddress, col1, y, lw1);
  labelValue('Cell.:', data.clientPhone2 || '-', col2, y, lw1);
  y += 4.5;
  labelValue('P.IVA:', data.clientVat || '-', col1, y, lw1);
  labelValue('E-mail:', data.clientEmail || '-', col2, y, lw1);
  y += 4.5;
  labelValue('C.F.:', data.clientFiscalCode || '-', col1, y, lw1);
  labelValue('Contatto:', data.clientContactName || '-', col2, y, lw1);
  y += 4.5;
  if (data.clientLegalAddress && data.clientLegalAddress !== data.clientAddress) {
    labelValue('Sede Leg.:', data.clientLegalAddress, col1, y, lw1);
    y += 4.5;
  }
  y += 2;

  // ════════════════════════════════════════════
  // MACCHINA (se presente)
  // ════════════════════════════════════════════
  if (data.machineBrand || data.machineModel) {
    sectionHeader('MACCHINA');
    labelValue('Marca:', data.machineBrand || '-', col1, y, lw1);
    labelValue('Modello:', data.machineModel || '-', col2, y, lw1);
    y += 4.5;
    labelValue('Matricola:', data.machineSerialNumber || '-', col1, y, lw1);
    y += 6;
  }

  // ════════════════════════════════════════════
  // OGGETTO RICHIESTA
  // ════════════════════════════════════════════
  sectionHeader('OGGETTO RICHIESTA');
  const subjectLines = doc.splitTextToSize(data.ticketSubject, cw - 4);
  text(subjectLines.join('\n'), ml + 2, y, { size: 9, bold: true });
  y += subjectLines.length * 4 + 2;

  // ════════════════════════════════════════════
  // DETTAGLIO RICHIESTA
  // ════════════════════════════════════════════
  if (data.ticketDescription) {
    sectionHeader('DETTAGLIO RICHIESTA');
    const descLines = doc.splitTextToSize(data.ticketDescription, cw - 4);
    checkPageBreak(descLines.length * 3.5 + 4);
    text(descLines.join('\n'), ml + 2, y, { size: 8 });
    y += descLines.length * 3.5 + 3;
  }

  // ════════════════════════════════════════════
  // ATTIVITA (one block per session)
  // ════════════════════════════════════════════
  sectionHeader('ATTIVITÀ');

  let totalTravelMin = 0;
  let totalLaborHours = 0;
  let totalTravelKm = 0;

  data.sessions.forEach((sess, idx) => {
    checkPageBreak(40);

    // Session header row
    setFill([235, 240, 248]);
    doc.rect(ml, y - 1, cw, 5.5, 'F');
    text(`Sessione ${idx + 1}`, ml + 2, y + 3, { size: 8, bold: true, color: NAVY });
    text(`Stato: ${sess.status}`, pw - mr - 2, y + 3, { size: 7, align: 'right', color: GRAY });
    y += 7;

    const startTime = format(new Date(sess.startedAt), 'dd/MM/yyyy HH:mm', { locale: it });
    const endTime = format(new Date(sess.endedAt), 'dd/MM/yyyy HH:mm', { locale: it });
    const duration = formatDuration(sess.startedAt, sess.endedAt);
    const sessHours = formatHours(sess.startedAt, sess.endedAt);

    labelValue('Tecnico:', sess.technicianName, col1, y, 22);
    labelValue('Luogo:', mapLocation(data.interventionLocation), col2, y, 22);
    y += 4.5;
    labelValue('Ora Inizio:', startTime, col1, y, 22);
    labelValue('Ora Fine:', endTime, col2, y, 22);
    y += 4.5;
    labelValue('Durata:', duration, col1, y, 22);
    labelValue('Tipo Att.:', mapTicketType(data.interventionType || data.ticketType), col2, y, 22);
    y += 4.5;

    if (sess.travelDurationMinutes || sess.actualDistanceKm) {
      labelValue('Tempo Viaggio:', sess.travelDurationMinutes ? `${sess.travelDurationMinutes} min` : '-', col1, y, 28);
      labelValue('Km Percorsi:', sess.actualDistanceKm ? `${sess.actualDistanceKm.toFixed(1)} km` : '-', col2, y, 28);
      y += 4.5;
      totalTravelMin += sess.travelDurationMinutes || 0;
      totalTravelKm += sess.actualDistanceKm || 0;
    }

    totalLaborHours += sessHours;

    // Activity notes
    if (sess.notes) {
      y += 1;
      text('Attività Svolta:', ml + 2, y, { size: 8, bold: true, color: NAVY });
      y += 4;
      const noteLines = doc.splitTextToSize(sess.notes, cw - 6);
      checkPageBreak(noteLines.length * 3.5 + 4);
      text(noteLines.join('\n'), ml + 4, y, { size: 8 });
      y += noteLines.length * 3.5 + 2;
    }

    // Cost row for this session
    y += 1;
    setFill([248, 248, 248]);
    doc.rect(ml, y - 1, cw, 5, 'F');
    setDraw(LIGHT_GRAY);
    doc.rect(ml, y - 1, cw, 5, 'S');

    const costs = [
      `Dir.ch.: €${formatCurrency(data.callFee)}`,
      `Rimb.Km: €${formatCurrency(data.kmCostApplied)}`,
      `MP: €${formatCurrency(data.partsCost)}`,
      `Prest.: €${formatCurrency(data.laborCost)}`,
    ];
    text(costs.join('   |   '), ml + 2, y + 2.5, { size: 7, color: GRAY });
    y += 6;

    // Totale Attività
    const sessionTotal = (data.callFee || 0) + (data.kmCostApplied || data.travelCost || 0) + (data.partsCost || 0) + (data.laborCost || 0);
    setFill([235, 240, 248]);
    doc.rect(ml, y - 1, cw, 5, 'F');
    text(`Totale Attività: €${formatCurrency(sessionTotal)}`, pw - mr - 2, y + 2.5, { size: 8, bold: true, color: NAVY, align: 'right' });
    y += 8;
  });

  // Intervention notes from ticket (if different)
  if (data.interventionNotes && !data.sessions.some(s => s.notes === data.interventionNotes)) {
    checkPageBreak(15);
    text('Note Intervento (Ticket):', ml + 2, y, { size: 8, bold: true, color: NAVY });
    y += 4;
    const intNoteLines = doc.splitTextToSize(data.interventionNotes, cw - 6);
    checkPageBreak(intNoteLines.length * 3.5 + 4);
    text(intNoteLines.join('\n'), ml + 4, y, { size: 8 });
    y += intNoteLines.length * 3.5 + 4;
  }

  // ════════════════════════════════════════════
  // MATERIALI UTILIZZATI
  // ════════════════════════════════════════════
  if (data.materials.length > 0) {
    sectionHeader('MATERIALI UTILIZZATI');

    // Table header
    setFill([235, 240, 248]);
    doc.rect(ml, y - 1, cw, 5.5, 'F');
    const colWidths = [60, 30, 15, 25, 25];
    const colX = [ml + 2, ml + 62, ml + 92, ml + 110, ml + 135];
    const headers = ['Descrizione', 'Codice', 'Qtà', 'P.Unit.', 'Totale'];
    headers.forEach((h, i) => text(h, colX[i], y + 3, { size: 7, bold: true, color: NAVY }));
    y += 7;

    let totalMat = 0;
    data.materials.forEach(mat => {
      checkPageBreak(6);
      text(mat.name.substring(0, 40), colX[0], y, { size: 7 });
      text(mat.code || '-', colX[1], y, { size: 7 });
      text(String(mat.quantity), colX[2], y, { size: 7 });
      text(`€${formatCurrency(mat.unitCost)}`, colX[3], y, { size: 7 });
      text(`€${formatCurrency(mat.totalCost)}`, colX[4], y, { size: 7 });
      totalMat += mat.totalCost;
      y += 4.5;
    });

    hLine(y);
    y += 3;
    text('Totale Materiali:', ml + 100, y, { size: 8, bold: true });
    text(`€${formatCurrency(totalMat)}`, ml + 135, y, { size: 8, bold: true });
    y += 6;
  }

  // ════════════════════════════════════════════
  // RIEPILOGO "PER ACCETTAZIONE"
  // ════════════════════════════════════════════
  checkPageBreak(45);
  sectionHeader('RIEPILOGO');

  // Summary table
  const summaryData = [
    ['Tot. Ore Viaggio', `${(totalTravelMin / 60).toFixed(2).replace('.', ',')}h`],
    ['Tot. Ore Manodopera', `${(data.laborHours || totalLaborHours).toFixed(2).replace('.', ',')}h`],
    ['Tot. Km', `${(data.kmTraveled || totalTravelKm).toFixed(1).replace('.', ',')} km`],
    ['Diritto Chiamata', `€${formatCurrency(data.callFee)}`],
    ['Rimb. Km', `€${formatCurrency(data.kmCostApplied || data.travelCost)}`],
    ['Manodopera', `€${formatCurrency(data.laborCost)}`],
    ['Materiali/Ricambi', `€${formatCurrency(data.partsCost)}`],
  ];

  const sumCol1X = ml + 2;
  const sumCol1ValX = ml + 50;
  const sumCol2X = ml + cw / 2 + 2;
  const sumCol2ValX = ml + cw / 2 + 50;

  for (let i = 0; i < summaryData.length; i += 2) {
    checkPageBreak(6);
    setFill(i % 4 === 0 ? [248, 250, 252] : WHITE);
    doc.rect(ml, y - 1, cw, 5, 'F');

    text(summaryData[i][0] + ':', sumCol1X, y + 2.5, { size: 8, bold: true, color: NAVY });
    text(summaryData[i][1], sumCol1ValX, y + 2.5, { size: 8 });

    if (i + 1 < summaryData.length) {
      text(summaryData[i + 1][0] + ':', sumCol2X, y + 2.5, { size: 8, bold: true, color: NAVY });
      text(summaryData[i + 1][1], sumCol2ValX, y + 2.5, { size: 8 });
    }
    y += 5.5;
  }

  // Total Log
  y += 2;
  setFill(NAVY);
  doc.rect(ml, y - 1, cw, 8, 'F');
  const totalAmount = data.totalCost || ((data.callFee || 0) + (data.laborCost || 0) + (data.partsCost || 0) + (data.kmCostApplied || data.travelCost || 0));
  text(`Tot. Log: Euro ${formatCurrency(totalAmount)} + IVA`, pw / 2, y + 5, { size: 11, bold: true, color: WHITE, align: 'center' });
  y += 12;

  if (data.isForfait && data.forfaitAmount) {
    text(`(Forfait: €${formatCurrency(data.forfaitAmount)})`, pw / 2, y, { size: 8, color: GRAY, align: 'center' });
    y += 5;
  }

  // ════════════════════════════════════════════
  // FIRMA CLIENTE
  // ════════════════════════════════════════════
  checkPageBreak(55);
  y += 3;
  sectionHeader('PER ACCETTAZIONE');

  // Signature box
  setDraw(NAVY);
  doc.setLineWidth(0.5);
  doc.rect(ml, y, cw, 40, 'S');

  if (data.customerSignatureData) {
    try {
      doc.addImage(data.customerSignatureData, 'PNG', ml + 10, y + 3, cw - 20, 25);
    } catch { /* skip */ }
  }

  // Signature line
  hLine(y + 32, ml + 20, pw - mr - 20);
  text('Il Cliente (Timbro e Firma)', pw / 2, y + 37, { size: 8, color: GRAY, align: 'center' });

  if (data.customerSignerName) {
    text(data.customerSignerName, pw / 2, y + 29, { size: 9, bold: true, align: 'center' });
  }

  y += 44;

  // ════════════════════════════════════════════
  // FOOTER on all pages
  // ════════════════════════════════════════════
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    hLine(ph - 12);
    text(`Rapporto v1.0 - ${data.companyName}`, ml, ph - 8, { size: 6, color: GRAY });
    text(`Pagina ${p} di ${totalPages}`, pw - mr, ph - 8, { size: 6, color: GRAY, align: 'right' });
  }

  return doc.output('blob');
}

export async function saveReportAsTicketAttachment(
  ticketId: string,
  reportBlob: Blob,
  ticketNumber: string
): Promise<string | null> {
  try {
    const fileName = `rapporto_intervento_${ticketNumber}_${Date.now()}.pdf`;

    const { data: uploadData, error: uploadError } = await supabase
      .storage
      .from('ticket-attachments')
      .upload(`tickets/${ticketId}/${fileName}`, reportBlob, {
        contentType: 'application/pdf',
        upsert: false,
      });

    if (uploadError) {
      console.error('Error uploading report:', uploadError);
      if (uploadError.message.includes('not found')) {
        console.log('Bucket may not exist, skipping attachment save');
        return null;
      }
      throw uploadError;
    }

    const { data: urlData } = supabase
      .storage
      .from('ticket-attachments')
      .getPublicUrl(uploadData.path);

    const { error: dbError } = await supabase
      .from('ticket_attachments')
      .insert({
        ticket_id: ticketId,
        file_name: fileName,
        file_url: urlData.publicUrl,
        file_type: 'application/pdf',
        file_size: reportBlob.size,
      });

    if (dbError) {
      console.error('Error saving attachment record:', dbError);
      throw dbError;
    }

    return urlData.publicUrl;
  } catch (error) {
    console.error('Error saving report:', error);
    return null;
  }
}
