import jsPDF from 'jspdf';
import type { SalesCommission, CommissionLine } from '@/hooks/useSalesCommissions';

const NAVY: [number, number, number] = [0, 51, 102];
const GRAY: [number, number, number] = [100, 100, 100];
const BLACK: [number, number, number] = [0, 0, 0];
const WHITE: [number, number, number] = [255, 255, 255];
const LIGHT_GRAY: [number, number, number] = [245, 245, 245];
const BORDER_GRAY: [number, number, number] = [200, 200, 200];

const COMPANY = {
  name: 'CN SOLUTION S.R.L.',
  address: 'Viale della Resistenza 227',
  city: '80145 Napoli (NA)',
  vat: 'P.IVA 10553711218',
  phone: 'Tel. +39 366 715 7421',
  email: 'amministrazione@cnsolution.it',
  pec: 'cnsolution@pec.it',
  website: 'www.cnsolution.it',
};

const TIPO_LABELS: Record<string, string> = {
  associazione: 'ASSOCIAZIONE',
  libero_professionista: 'LIBERO PROFESSIONISTA',
  societa: 'SOCIETÀ',
  ditta_individuale: 'DITTA INDIVIDUALE',
};

const FREQ_LABELS: Record<string, string> = {
  M: 'Mensile',
  T: 'Trimestrale',
  S: 'Semestrale',
  A: 'Annuale',
};

const IVA_RATE = 0.22;

interface PdfContext {
  doc: jsPDF;
  y: number;
  pw: number;
  ph: number;
  margin: number;
  contentWidth: number;
}

function checkPage(ctx: PdfContext, needed: number): void {
  if (ctx.y + needed > ctx.ph - 15) {
    ctx.doc.addPage();
    ctx.y = 15;
  }
}

function drawHeader(ctx: PdfContext, form: SalesCommission): void {
  const { doc, pw, margin } = ctx;

  doc.setFillColor(...NAVY);
  doc.rect(0, 0, pw, 28, 'F');

  doc.setTextColor(...WHITE);
  doc.setFontSize(16);
  doc.setFont('helvetica', 'bold');
  doc.text(COMPANY.name, margin, 11);

  doc.setFontSize(7);
  doc.setFont('helvetica', 'normal');
  doc.text(`${COMPANY.address} — ${COMPANY.city} — ${COMPANY.vat}`, margin, 17);
  doc.text(`${COMPANY.phone} — ${COMPANY.email} — PEC: ${COMPANY.pec}`, margin, 22);

  doc.setFontSize(14);
  doc.setFont('helvetica', 'bold');
  const headerLabel = form.commission_type === 'vendita' ? 'COMMISSIONE VENDITA' : 'COMMISSIONE';
  doc.text(headerLabel, pw - margin, 11, { align: 'right' });

  if (form.commission_number) {
    doc.setFontSize(9);
    doc.setFont('helvetica', 'normal');
    doc.text(form.commission_number, pw - margin, 18, { align: 'right' });
  }

  if (form.created_at) {
    doc.setFontSize(7);
    const dateStr = new Date(form.created_at).toLocaleDateString('it-IT');
    doc.text(`Data: ${dateStr}`, pw - margin, 23, { align: 'right' });
  }

  doc.setTextColor(...BLACK);
  ctx.y = 33;
}

function drawSectionTitle(ctx: PdfContext, title: string): void {
  checkPage(ctx, 10);
  const { doc, margin, contentWidth } = ctx;

  doc.setFillColor(...NAVY);
  doc.rect(margin, ctx.y, contentWidth, 7, 'F');
  doc.setTextColor(...WHITE);
  doc.setFontSize(9);
  doc.setFont('helvetica', 'bold');
  doc.text(title, margin + 3, ctx.y + 5);
  doc.setTextColor(...BLACK);
  ctx.y += 10;
}

function drawFieldRow(ctx: PdfContext, fields: { label: string; value: string; width?: number }[]): void {
  checkPage(ctx, 8);
  const { doc, margin, contentWidth } = ctx;
  const totalCustomWidth = fields.reduce((sum, f) => sum + (f.width || 0), 0);
  const autoFields = fields.filter(f => !f.width).length;
  const autoWidth = autoFields > 0 ? (contentWidth - totalCustomWidth) / autoFields : 0;

  let x = margin;
  for (const field of fields) {
    const w = field.width || autoWidth;
    doc.setFontSize(6);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(...GRAY);
    doc.text(field.label, x + 1, ctx.y + 3);
    doc.setFontSize(8);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...BLACK);
    const val = field.value || '—';
    const clipped = doc.splitTextToSize(val, w - 2);
    doc.text(clipped[0] || '—', x + 1, ctx.y + 7);
    doc.setDrawColor(...BORDER_GRAY);
    doc.line(x, ctx.y + 8.5, x + w, ctx.y + 8.5);
    x += w;
  }
  ctx.y += 11;
}

function drawClientSection(ctx: PdfContext, form: SalesCommission): void {
  drawSectionTitle(ctx, '1. DATI CLIENTE');

  if (form.tipo_soggetto) {
    const { doc, margin, contentWidth } = ctx;
    const rightEdge = margin + contentWidth;
    doc.setFontSize(7);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(...GRAY);
    doc.text('Tipo Soggetto:', margin + 1, ctx.y + 3);

    const options = Object.entries(TIPO_LABELS);
    let tx = margin + 30;
    for (const [key, label] of options) {
      const isSelected = key === form.tipo_soggetto;
      doc.setFontSize(6);
      doc.setFont('helvetica', isSelected ? 'bold' : 'normal');
      const labelWidth = doc.getTextWidth(label) + 7;
      // Wrap to next line if it would exceed right margin
      if (tx + labelWidth > rightEdge) {
        ctx.y += 5;
        tx = margin + 30;
      }
      doc.setTextColor(...(isSelected ? NAVY : GRAY));
      doc.setDrawColor(...BORDER_GRAY);
      doc.rect(tx, ctx.y - 0.5, 3, 3);
      if (isSelected) {
        doc.setFillColor(...NAVY);
        doc.rect(tx + 0.5, ctx.y, 2, 2, 'F');
      }
      doc.text(label, tx + 4.5, ctx.y + 2.5);
      tx += labelWidth + 3;
    }
    ctx.y += 6;
  }

  drawFieldRow(ctx, [{ label: 'Ragione Sociale', value: form.ragione_sociale || '' }]);
  drawFieldRow(ctx, [
    { label: 'P.IVA', value: form.partita_iva || '' },
    { label: 'Codice Fiscale', value: form.codice_fiscale || '' },
  ]);

  const sedeStr = [form.sede_legale_via, form.sede_legale_nr].filter(Boolean).join(' ');
  drawFieldRow(ctx, [
    { label: 'Sede Legale', value: sedeStr },
    { label: 'CAP', value: form.sede_legale_cap || '', width: 20 },
    { label: 'Città', value: form.sede_legale_citta || '', width: 40 },
    { label: 'Prov.', value: form.sede_legale_prov || '', width: 15 },
  ]);

  drawFieldRow(ctx, [
    { label: 'Telefono', value: form.telefono || '' },
    { label: 'Cellulare', value: form.cellulare || '' },
    { label: 'Email', value: form.email || '' },
  ]);

  drawFieldRow(ctx, [
    { label: 'PEC', value: form.pec || '' },
    { label: 'Codice Univoco (SDI)', value: form.codice_univoco || '' },
  ]);

  drawFieldRow(ctx, [
    { label: 'Referente', value: form.referente || '' },
    { label: 'IBAN', value: form.iban || '' },
  ]);

  const hasOpSede = form.sede_operativa_via || form.sede_operativa_citta;
  if (hasOpSede) {
    ctx.y += 2;
    const { doc, margin } = ctx;
    doc.setFontSize(7);
    doc.setFont('helvetica', 'italic');
    doc.setTextColor(...GRAY);
    doc.text('Sede Operativa (se diversa dalla sede legale)', margin + 1, ctx.y + 3);
    ctx.y += 5;

    const opSede = [form.sede_operativa_via, form.sede_operativa_nr].filter(Boolean).join(' ');
    drawFieldRow(ctx, [
      { label: 'Via', value: opSede },
      { label: 'CAP', value: form.sede_operativa_cap || '', width: 20 },
      { label: 'Città', value: form.sede_operativa_citta || '', width: 40 },
      { label: 'Prov.', value: form.sede_operativa_prov || '', width: 15 },
    ]);
  }

  if (form.presente_camerale) {
    const { doc, margin } = ctx;
    doc.setFontSize(7);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(...GRAY);
    doc.text('☑ Presente su Registro Camerale', margin + 1, ctx.y + 2);
    ctx.y += 5;
  }
}

function drawBeniSection(ctx: PdfContext, lines: CommissionLine[], isVendita: boolean = false): void {
  drawSectionTitle(ctx, isVendita ? '2. BENI IN VENDITA' : '2. BENI A NOLEGGIO / VENDITA');

  const { doc, margin, contentWidth } = ctx;

  const cols = isVendita ? [
    { label: 'N°', w: 8 },
    { label: 'Descrizione', w: 52 },
    { label: 'Prezzo Unit. €', w: 24 },
    { label: 'Qtà', w: 12 },
    { label: 'Sconto %', w: 16 },
    { label: 'Totale €', w: 24 },
    { label: 'IVA €', w: 20 },
    { label: 'Tot. + IVA €', w: contentWidth - 8 - 52 - 24 - 12 - 16 - 24 - 20 },
  ] : [
    { label: 'N°', w: 8 },
    { label: 'Descrizione', w: 50 },
    { label: 'Imp./Rata €', w: 22 },
    { label: 'Qtà', w: 10 },
    { label: 'Totale €', w: 22 },
    { label: 'IVA €', w: 18 },
    { label: 'Tot. + IVA €', w: 24 },
    { label: 'N° Rate', w: 14 },
    { label: 'Freq.', w: contentWidth - 8 - 50 - 22 - 10 - 22 - 18 - 24 - 14 },
  ];

  checkPage(ctx, 14);

  doc.setFillColor(...LIGHT_GRAY);
  doc.rect(margin, ctx.y, contentWidth, 6, 'F');
  doc.setFontSize(5.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(...NAVY);
  let hx = margin;
  for (const col of cols) {
    doc.text(col.label, hx + 1, ctx.y + 4);
    hx += col.w;
  }
  ctx.y += 7;

  doc.setTextColor(...BLACK);
  let totalImponibile = 0;

  for (let i = 0; i < Math.max(4, lines.length); i++) {
    checkPage(ctx, 8);
    const line = lines[i];
    let rx = margin;

    doc.setDrawColor(...BORDER_GRAY);
    doc.line(margin, ctx.y + 5.5, margin + contentWidth, ctx.y + 5.5);

    const lineTotal = line?.totale || 0;
    const lineIva = lineTotal * IVA_RATE;
    const lineTotalIva = lineTotal + lineIva;
    if (line) totalImponibile += lineTotal;

    for (let ci = 0; ci < cols.length; ci++) {
      const col = cols[ci];
      let val = '';
      if (line) {
        if (isVendita) {
          switch (ci) {
            case 0: val = String(i + 1); break;
            case 1: val = line.description || ''; break;
            case 2: val = line.importo_rata ? line.importo_rata.toFixed(2) : ''; break;
            case 3: val = line.quantita ? String(line.quantita) : ''; break;
            case 4: val = line.sconto ? String(line.sconto) : ''; break;
            case 5: val = lineTotal ? lineTotal.toFixed(2) : ''; break;
            case 6: val = lineIva ? lineIva.toFixed(2) : ''; break;
            case 7: val = lineTotalIva ? lineTotalIva.toFixed(2) : ''; break;
          }
        } else {
          switch (ci) {
            case 0: val = String(i + 1); break;
            case 1: val = line.description || ''; break;
            case 2: val = line.importo_rata ? line.importo_rata.toFixed(2) : ''; break;
            case 3: val = line.quantita ? String(line.quantita) : ''; break;
            case 4: val = lineTotal ? lineTotal.toFixed(2) : ''; break;
            case 5: val = lineIva ? lineIva.toFixed(2) : ''; break;
            case 6: val = lineTotalIva ? lineTotalIva.toFixed(2) : ''; break;
            case 7: val = line.nr_rate ? String(line.nr_rate) : ''; break;
            case 8: val = line.frequenza_fatturazione ? (FREQ_LABELS[line.frequenza_fatturazione] || line.frequenza_fatturazione) : ''; break;
          }
        }
      } else {
        if (ci === 0) val = String(i + 1);
      }

      doc.setFontSize(6.5);
      doc.setFont('helvetica', ci === 0 ? 'bold' : 'normal');
      const clippedVal = doc.splitTextToSize(val, col.w - 2);
      doc.text(clippedVal[0] || '', rx + 1, ctx.y + 4);
      rx += col.w;
    }
    ctx.y += 7;

    // Show notes per bene (all commission types)
    if (line?.notes) {
      const noteLines = doc.splitTextToSize(line.notes, contentWidth - 16);
      const noteBlockH = noteLines.length * 3.5 + 3;
      checkPage(ctx, noteBlockH + 1);

      // Light background strip for notes
      doc.setFillColor(248, 250, 253);
      doc.rect(margin + 8, ctx.y, contentWidth - 8, noteBlockH, 'F');

      // Left accent bar
      doc.setFillColor(0, 74, 147); // corporate blue
      doc.rect(margin + 8, ctx.y, 0.8, noteBlockH, 'F');

      doc.setFontSize(6);
      doc.setFont('helvetica', 'italic');
      doc.setTextColor(100, 100, 100);
      for (let ni = 0; ni < noteLines.length; ni++) {
        doc.text(noteLines[ni], margin + 12, ctx.y + 3 + ni * 3.5);
      }
      doc.setTextColor(...BLACK);
      ctx.y += noteBlockH + 1;
    }

  }

  // Totals row
  ctx.y += 2;
  checkPage(ctx, 12);
  const totalIva = totalImponibile * IVA_RATE;
  const totalLordo = totalImponibile + totalIva;

  doc.setFillColor(230, 240, 250);
  doc.rect(margin, ctx.y, contentWidth, 8, 'F');
  doc.setFontSize(7);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(...NAVY);
  const cW = contentWidth;
  doc.text('TOTALE', margin + 3, ctx.y + 5.5);
  doc.text(`Imponibile: € ${totalImponibile.toFixed(2)}`, margin + cW * 0.28, ctx.y + 5.5);
  doc.text(`IVA 22%: € ${totalIva.toFixed(2)}`, margin + cW * 0.55, ctx.y + 5.5);
  doc.text(`Totale: € ${totalLordo.toFixed(2)}`, margin + cW * 0.78, ctx.y + 5.5);
  doc.setTextColor(...BLACK);
  ctx.y += 12;
}

function drawCopieBlock(ctx: PdfContext, data: {
  copie_bw_incluse?: number | null; copie_colore_incluse?: number | null;
  eccedenza_bw?: number | null; eccedenza_colore?: number | null; eccedenza_scansioni?: number | null;
  soglia_bw?: number | null; soglia_colore?: number | null; omaggi?: string | null;
  notes?: string | null;
  conguaglio_copie_bw?: string | null; conguaglio_copie_colore?: string | null; conguaglio_eccedenze?: string | null;
}, showConguaglioInline?: boolean): void {
  checkPage(ctx, 38);
  const { doc, margin, contentWidth } = ctx;
  const col3W = contentWidth / 3;
  const ACCENT: [number, number, number] = [0, 74, 147]; // #004A93

  // ── Row 1: Copie Incluse (B/N | Colore) ──
  const rowH = 14;
  const halfW = contentWidth / 2;

  // B/N box
  doc.setFillColor(235, 242, 250);
  doc.roundedRect(margin, ctx.y, halfW - 1.5, rowH, 1.5, 1.5, 'F');
  doc.setFontSize(5.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(...ACCENT);
  doc.text('COPIE B/N INCLUSE / MESE', margin + 4, ctx.y + 4.5);
  doc.setFontSize(11);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(...BLACK);
  const bwVal = data.copie_bw_incluse ?? 0;
  doc.text(bwVal.toLocaleString('it-IT'), margin + 4, ctx.y + 11);

  // Colore box
  doc.setFillColor(235, 242, 250);
  doc.roundedRect(margin + halfW + 1.5, ctx.y, halfW - 1.5, rowH, 1.5, 1.5, 'F');
  doc.setFontSize(5.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(...ACCENT);
  doc.text('COPIE COLORE INCLUSE / MESE', margin + halfW + 5.5, ctx.y + 4.5);
  doc.setFontSize(11);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(...BLACK);
  const colVal = data.copie_colore_incluse ?? 0;
  doc.text(colVal.toLocaleString('it-IT'), margin + halfW + 5.5, ctx.y + 11);

  ctx.y += rowH + 2;

  // ── Row 2: Eccedenze (3 cols) ──
  const eccData = [
    { label: 'ECCEDENZA B/N', value: `€ ${(data.eccedenza_bw ?? 0).toFixed(4)}`, sub: '+ IVA / copia' },
    { label: 'ECCEDENZA COLORE', value: `€ ${(data.eccedenza_colore ?? 0).toFixed(4)}`, sub: '+ IVA / copia' },
    { label: 'ECCEDENZA SCANSIONI', value: `€ ${(data.eccedenza_scansioni ?? 0).toFixed(4)}`, sub: '+ IVA / scansione' },
  ];

  for (let i = 0; i < eccData.length; i++) {
    const x = margin + i * col3W + (i > 0 ? 1 : 0);
    const w = col3W - (i < 2 ? 1 : 0);
    doc.setFillColor(...LIGHT_GRAY);
    doc.roundedRect(x, ctx.y, w, 11, 1, 1, 'F');

    doc.setFontSize(5);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...GRAY);
    doc.text(eccData[i].label, x + 3, ctx.y + 3.5);

    doc.setFontSize(8);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...BLACK);
    doc.text(eccData[i].value, x + 3, ctx.y + 8);

    doc.setFontSize(4.5);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(...GRAY);
    doc.text(eccData[i].sub, x + 3 + doc.getTextWidth(eccData[i].value) + 1.5, ctx.y + 8);
  }
  ctx.y += 13;

  // ── Row 3: Soglie & Omaggi (3 cols) ──
  const sogliaData = [
    { label: 'SOGLIA B/N', value: (data.soglia_bw ?? 0).toLocaleString('it-IT') },
    { label: 'SOGLIA COLORE', value: (data.soglia_colore ?? 0).toLocaleString('it-IT') },
    { label: 'OMAGGI', value: data.omaggi || '—' },
  ];

  for (let i = 0; i < sogliaData.length; i++) {
    const x = margin + i * col3W + (i > 0 ? 1 : 0);
    const w = col3W - (i < 2 ? 1 : 0);

    doc.setDrawColor(...BORDER_GRAY);
    doc.line(x, ctx.y + 9, x + w, ctx.y + 9);

    doc.setFontSize(5);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...GRAY);
    doc.text(sogliaData[i].label, x + 3, ctx.y + 3.5);

    doc.setFontSize(8);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...BLACK);
    doc.text(String(sogliaData[i].value).substring(0, 18), x + 3, ctx.y + 8);
  }
  ctx.y += 12;

  // ── Inline Conguaglio (per-line mode) ──
  if (showConguaglioInline) {
    const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
    const congItems = [
      data.conguaglio_copie_bw ? `Cong. Copie B/N: ${capitalize(data.conguaglio_copie_bw)}` : null,
      data.conguaglio_copie_colore ? `Cong. Copie Colore: ${capitalize(data.conguaglio_copie_colore)}` : null,
      data.conguaglio_eccedenze ? `Cong. Eccedenze: ${capitalize(data.conguaglio_eccedenze)}` : null,
    ].filter(Boolean);

    if (congItems.length > 0) {
      doc.setFontSize(5.5);
      doc.setFont('helvetica', 'italic');
      doc.setTextColor(...GRAY);
      doc.text(congItems.join('   •   '), margin + 3, ctx.y + 2.5);
      ctx.y += 5;
    }
  }

  // ── Notes ──
  const notes = data.notes;
  if (notes && notes.trim()) {
    checkPage(ctx, 10);
    // Note accent bar
    doc.setFillColor(235, 242, 250);
    doc.rect(margin, ctx.y, 1.5, 8, 'F');
    doc.setFillColor(250, 250, 252);
    doc.rect(margin + 1.5, ctx.y, contentWidth - 1.5, 8, 'F');

    doc.setFontSize(6);
    doc.setFont('helvetica', 'italic');
    doc.setTextColor(...GRAY);
    const noteLines = doc.splitTextToSize(notes, contentWidth - 8);
    for (let ni = 0; ni < Math.min(noteLines.length, 3); ni++) {
      doc.text(noteLines[ni], margin + 4, ctx.y + 3.5 + ni * 2.8);
    }
    ctx.y += Math.min(noteLines.length, 3) * 2.8 + 3;
  }
}

function drawCopieSection(ctx: PdfContext, form: SalesCommission, lines: CommissionLine[], lineDeviceTypes?: Record<number, string | null>): void {
  // Helper to check if a line is a printing device
  const isPrintingLine = (line: CommissionLine, idx: number): boolean => {
    // First check lineDeviceTypes map (from form context)
    if (lineDeviceTypes && lineDeviceTypes[idx] === 'printing') return true;
    // Fallback: check manual_device_type on the line itself
    if (line.manual_device_type === 'printing') return true;
    // If no device type info at all, assume printing for backward compat
    if (!lineDeviceTypes && !line.manual_device_type) return true;
    return false;
  };

  const isUnified = form.contatore_unico !== false;

  // In unified mode, only show if there's at least one printing line
  const noleggioLines = lines.filter(l => (l.tipo || 'noleggio') === 'noleggio');
  const printingNoleggioLines = noleggioLines.filter((l, _i) => {
    const originalIdx = lines.indexOf(l);
    return isPrintingLine(l, originalIdx);
  });

  // If no printing lines at all, skip the entire copie section
  if (printingNoleggioLines.length === 0) return;

  drawSectionTitle(ctx, '3. COPIE E CONGUAGLIO');

  if (isUnified) {
    const hasCopyData = (form.copie_bw_incluse != null && form.copie_bw_incluse > 0) ||
                        (form.copie_colore_incluse != null && form.copie_colore_incluse > 0) ||
                        (form.eccedenza_bw != null && form.eccedenza_bw > 0) ||
                        (form.eccedenza_colore != null && form.eccedenza_colore > 0);
    
    if (hasCopyData) {
      drawCopieBlock(ctx, form);
    } else {
      const firstLine = printingNoleggioLines[0];
      if (firstLine && ((firstLine as any).copie_bw_incluse || (firstLine as any).copie_colore_incluse)) {
        drawCopieBlock(ctx, firstLine as any);
      } else {
        drawCopieBlock(ctx, form);
      }
    }
  } else {
    // Per-device mode — only show printing lines
    const renderedLines = printingNoleggioLines.filter(l => l.description);
    
    if (renderedLines.length > 0) {
      for (const line of renderedLines) {
        checkPage(ctx, 10);
        const { doc, margin, contentWidth } = ctx;
        doc.setFillColor(0, 74, 147);
        doc.roundedRect(margin, ctx.y, contentWidth, 7, 1, 1, 'F');
        doc.setFontSize(7);
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(...WHITE);
        doc.text(`▸  ${line.description}`, margin + 3, ctx.y + 4.8);
        ctx.y += 9;
        drawCopieBlock(ctx, line as any, true);
      }
    } else if (printingNoleggioLines.length > 0) {
      for (let i = 0; i < printingNoleggioLines.length; i++) {
        checkPage(ctx, 10);
        const { doc, margin, contentWidth } = ctx;
        doc.setFillColor(0, 74, 147);
        doc.roundedRect(margin, ctx.y, contentWidth, 7, 1, 1, 'F');
        doc.setFontSize(7);
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(...WHITE);
        doc.text(`▸  Dispositivo ${i + 1}`, margin + 3, ctx.y + 4.8);
        ctx.y += 9;
        drawCopieBlock(ctx, printingNoleggioLines[i] as any, true);
      }
    }
  }

  // ── Conguaglio summary (for unified mode) ──
  if (isUnified) {
    checkPage(ctx, 12);
    const { doc, margin, contentWidth } = ctx;
    const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
    const congEcc = form.frequenza_conguaglio_eccedenze || 'mensile';
    const congSoglia = form.frequenza_conguaglio_soglia || 'annuale';

    doc.setFillColor(250, 250, 252);
    doc.roundedRect(margin, ctx.y, contentWidth, 9, 1.5, 1.5, 'F');
    doc.setDrawColor(...BORDER_GRAY);
    doc.roundedRect(margin, ctx.y, contentWidth, 9, 1.5, 1.5, 'S');

    doc.setFontSize(6);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(0, 74, 147);
    doc.text('CONGUAGLIO', margin + 3, ctx.y + 3.5);

    doc.setFontSize(6);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(...GRAY);
    doc.text(`Eccedenze: ${capitalize(congEcc)}`, margin + 30, ctx.y + 3.5);
    doc.text(`Soglia assoluta: ${capitalize(congSoglia)}`, margin + 30, ctx.y + 7);

    ctx.y += 12;
  } else {
    ctx.y += 2;
  }
}

function drawWrappedText(ctx: PdfContext, text: string, fontSize: number, lineHeight: number): void {
  const { doc, margin, contentWidth } = ctx;
  doc.setFontSize(fontSize);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(...BLACK);

  const splitLines = doc.splitTextToSize(text, contentWidth - 2);
  for (const line of splitLines) {
    checkPage(ctx, lineHeight + 2);
    // Re-apply font after potential page break
    doc.setFontSize(fontSize);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(...BLACK);
    doc.text(line, margin + 1, ctx.y);
    ctx.y += lineHeight;
  }
}

function isNoteHeader(line: string): boolean {
  // Numbered sections like "1. Assistenza..." or "2. Assistenza..."
  if (/^\d+\.\s/.test(line)) return true;
  // Known sub-section titles
  const headerKeywords = [
    'servizi inclusi',
    'servizi esclusi',
    'ricambistica',
    'reinstallazioni',
    'esclusione di responsabilità',
    'noleggio di mfp',
    'noleggio di pc',
    'pacchetti di assistenza',
    'assistenza software',
    'assistenza hardware',
    'condizioni generali',
    'note importanti',
  ];
  const lower = line.toLowerCase();
  return headerKeywords.some(kw => lower.includes(kw));
}

function isNoteBullet(line: string): boolean {
  const trimmed = line.trim();
  // Lines ending with ; are list items
  if (trimmed.endsWith(';')) return true;
  // Lines starting with - or • or *
  if (/^[-•*]\s/.test(trimmed)) return true;
  // Carnet price lines like "1 ora: €70,00"
  if (/^\d+\s*or[ae].*€/i.test(trimmed)) return true;
  // Short items (less than 60 chars, single concept)
  if (trimmed.length < 60 && !trimmed.endsWith('.') && !trimmed.endsWith(':') && trimmed.includes(';')) return true;
  return false;
}

function drawNoteSection(ctx: PdfContext, form: SalesCommission): void {
  drawSectionTitle(ctx, '4. NOTE INSTALLAZIONE');
  if (!form.note_installazione) {
    ctx.y += 3;
    return;
  }

  const { doc, margin, contentWidth } = ctx;
  const lines = form.note_installazione.split('\n');

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) {
      ctx.y += 1.5; // blank line spacing
      continue;
    }

    if (isNoteHeader(line)) {
      // Header: bold, navy, slightly larger
      ctx.y += 2; // extra space before header
      checkPage(ctx, 5);
      doc.setFontSize(7);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(...NAVY);
      const wrapped = doc.splitTextToSize(line, contentWidth);
      for (const wl of wrapped) {
        checkPage(ctx, 3.2);
        doc.setFontSize(7);
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(...NAVY);
        doc.text(wl, margin, ctx.y);
        ctx.y += 3.2;
      }
    } else if (isNoteBullet(line)) {
      // Bullet: indented with •
      checkPage(ctx, 3);
      doc.setFontSize(6.5);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(...BLACK);
      // Strip leading - or • or * if present
      const cleanLine = line.replace(/^[-•*]\s*/, '');
      const bulletText = `•  ${cleanLine}`;
      const wrapped = doc.splitTextToSize(bulletText, contentWidth - 6);
      for (const wl of wrapped) {
        checkPage(ctx, 2.8);
        doc.setFontSize(6.5);
        doc.setFont('helvetica', 'normal');
        doc.setTextColor(...BLACK);
        doc.text(wl, margin + 3, ctx.y);
        ctx.y += 2.8;
      }
    } else {
      // Normal paragraph text
      checkPage(ctx, 3);
      doc.setFontSize(6.5);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(...BLACK);
      const wrapped = doc.splitTextToSize(line, contentWidth);
      for (const wl of wrapped) {
        checkPage(ctx, 2.8);
        doc.setFontSize(6.5);
        doc.setFont('helvetica', 'normal');
        doc.setTextColor(...BLACK);
        doc.text(wl, margin, ctx.y);
        ctx.y += 2.8;
      }
    }
  }
  ctx.y += 3;
}

const GDPR_FULL_TEXT = `INFORMATIVA RIGUARDO AL TRATTAMENTO DEI DATI PERSONALI (ART. 13 REG. UE 2016/679)

Gentile Cliente, ai fini previsti dal Regolamento UE 2016/679 sopra richiamato (di seguito "G.D.P.R. 2016/679"), recante le nuove disposizioni a tutela della "privacy" e relativo alla protezione e al trattamento dei dati personali, si informa che il trattamento dei dati personali da Lei già forniti ed acquisiti e che da Lei saranno forniti in futuro in qualità di "interessato", saranno oggetto di trattamento nel rispetto della normativa prevista dal citato Regolamento e degli obblighi di riservatezza, correttezza, liceità e trasparenza.

a) Titolare del trattamento - Il titolare del trattamento è CN Solution S.R.L. con sede in Viale della Resistenza 227 – 80145 Napoli – P.IVA: 10553711218.

b) Finalità del trattamento - I dati personali forniti sono necessari ai fini: gestione attività inerenti all'evento oggetto del presente modulo; amministrazione dei contratti, ordini, spedizioni, fatture e caricamento pratiche di Noleggio Operativo su portali bancari; gestione del contenzioso; indagini statistiche e ricerche di mercato.

c) Modalità di trattamento e conservazione - Il trattamento dei dati è svolto sia in forma automatizzata sia in forma manuale nel rispetto di quanto previsto dall'art. 32 del G.D.P.R. 2016/679, ad opera di soggetti appositamente incaricati. I dati personali saranno conservati per il periodo di tempo necessario per il conseguimento delle finalità per le quali sono raccolti e trattati e comunque non oltre i termini stabiliti dalle normative fiscali, del lavoro e previdenziali, dal codice civile e per ulteriori dieci anni.

d) Ambito di comunicazione e diffusione - I dati raccolti non saranno mai diffusi e non saranno oggetto di comunicazione senza il Suo esplicito consenso, salvo le comunicazioni necessarie che possono comportare il trasferimento di dati ad enti pubblici, a consulenti o ad altri soggetti per l'adempimento degli obblighi di legge.

e) Categorie particolari di dati personali - Ai sensi degli articoli 9 e 10 del G.D.P.R. 2016/679, Lei potrebbe conferire alla nostra organizzazione dati qualificabili come "categorie particolari di dati personali". Tali categorie di dati potranno essere trattate solo previo ed esplicito consenso.

f) Diritti dell'interessato - In relazione ai dati oggetto del trattamento, all'interessato è riconosciuto il diritto di: Accesso (art. 15); Rettifica (art. 16); Cancellazione (art. 17); Limitazione (art. 18); Portabilità (art. 20); Opposizione al trattamento (art. 21); Revoca del consenso (art. 7, par. 3); Proporre reclamo all'Autorità Garante (art. 51).

g) Esercizio dei diritti - L'esercizio dei diritti può essere esercitato mediante comunicazione scritta da inviare a mezzo PEC all'indirizzo cnsolution@pec.it o lettera raccomandata a/r all'indirizzo Viale della Resistenza 227 - 80145 Napoli (NA).`;

function drawGdprSection(ctx: PdfContext, form: SalesCommission): void {
  drawSectionTitle(ctx, '5. INFORMATIVA PRIVACY E CONSENSO GDPR');

  const { doc, margin, contentWidth } = ctx;

  // Join GDPR text into a single flowing paragraph
  const fullGdprText = GDPR_FULL_TEXT.replace(/\n\n/g, ' ').replace(/\n/g, ' ');

  doc.setFontSize(4);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(...BLACK);

  const gdprLines = doc.splitTextToSize(fullGdprText, contentWidth - 2);
  for (const line of gdprLines) {
    checkPage(ctx, 2);
    doc.setFontSize(4);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(...BLACK);
    doc.text(line, margin + 1, ctx.y);
    ctx.y += 1.8;
  }
  ctx.y += 4;

  // Consent
  checkPage(ctx, 15);
  doc.setFontSize(7.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(...BLACK);
  const consentText = 'Il/La sottoscritto/a esprime il proprio consenso al trattamento dei dati personali:';
  const consentLines = doc.splitTextToSize(consentText, contentWidth - 2);
  for (const cl of consentLines) {
    doc.text(cl, margin + 1, ctx.y);
    ctx.y += 3.5;
  }
  ctx.y += 1.5;

  doc.setDrawColor(...BORDER_GRAY);
  doc.rect(margin + 5, ctx.y - 2.5, 3, 3);
  if (form.gdpr_consenso === true) {
    doc.setFillColor(...NAVY);
    doc.rect(margin + 5.5, ctx.y - 2, 2, 2, 'F');
  }
  doc.setFontSize(7);
  doc.setFont('helvetica', form.gdpr_consenso === true ? 'bold' : 'normal');
  doc.text('ACCONSENTE', margin + 10, ctx.y);

  doc.rect(margin + 45, ctx.y - 2.5, 3, 3);
  if (form.gdpr_consenso === false) {
    doc.setFillColor(...NAVY);
    doc.rect(margin + 45.5, ctx.y - 2, 2, 2, 'F');
  }
  doc.setFont('helvetica', form.gdpr_consenso === false ? 'bold' : 'normal');
  doc.text('NON ACCONSENTE', margin + 50, ctx.y);
  ctx.y += 6;

  if (form.gdpr_codice_fiscale) {
    drawFieldRow(ctx, [
      { label: 'Codice Fiscale (GDPR)', value: form.gdpr_codice_fiscale, width: 90 },
    ]);
  }
}

function drawSignatureSection(ctx: PdfContext, form: SalesCommission): void {
  const neededHeight = form.signature_data ? 55 : (form.otp_verified ? 40 : 30);
  checkPage(ctx, neededHeight + 10);
  drawSectionTitle(ctx, '6. FIRMA DEL CLIENTE');

  const { doc, margin, contentWidth } = ctx;

  drawFieldRow(ctx, [
    { label: 'Luogo e Data', value: form.luogo_firma || '' },
    { label: 'Firma del/della dichiarante', value: form.signer_name || form.referente || form.ragione_sociale || '' },
  ]);

  ctx.y += 3;

  if (form.otp_verified) {
    // OTP Digital Signature block
    checkPage(ctx, 45);

    doc.setFillColor(235, 245, 235);
    doc.setDrawColor(0, 128, 0);
    doc.rect(margin, ctx.y, contentWidth, 40, 'FD');

    doc.setFontSize(10);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(0, 100, 0);
    doc.text('✓ DOCUMENTO FIRMATO DIGITALMENTE CON OTP', margin + contentWidth / 2, ctx.y + 8, { align: 'center' });

    doc.setFontSize(6.5);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(...BLACK);

    const signMeta = [
      `Firmato da: ${form.signer_name || '—'}`,
      `Email OTP: ${form.otp_email || '—'}`,
      `Data/Ora firma: ${form.signed_at ? new Date(form.signed_at).toLocaleString('it-IT', { timeZone: 'Europe/Rome', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' }) : '—'}`,
      `Hash documento (SHA-256): ${form.document_hash || '—'}`,
      `Dispositivo: ${form.device_info ? form.device_info.substring(0, 90) : '—'}`,
      `Indirizzo IP: ${form.ip_address || '—'}`,
      `Metodo: OTP via Email — Reg. UE 910/2014 (eIDAS) e D.Lgs. 82/2005 (CAD)`,
    ];

    const maxTextWidth = contentWidth - 10;
    let metaY = ctx.y + 13;
    for (const ml of signMeta) {
      const wrapped = doc.splitTextToSize(ml, maxTextWidth);
      for (const wl of wrapped) {
        doc.text(wl, margin + 5, metaY);
        metaY += 3;
      }
    }

    ctx.y += 43;
  } else if (form.signature_data) {
    checkPage(ctx, 40);

    doc.setDrawColor(...BORDER_GRAY);
    doc.setFillColor(...WHITE);
    doc.rect(margin + 10, ctx.y, contentWidth - 20, 30, 'FD');

    try {
      doc.addImage(form.signature_data, 'PNG', margin + 15, ctx.y + 2, contentWidth - 30, 26);
    } catch {
      doc.setFontSize(8);
      doc.setTextColor(...GRAY);
      doc.text('[Firma grafometrica]', margin + contentWidth / 2, ctx.y + 15, { align: 'center' });
    }

    ctx.y += 33;

    doc.setFontSize(5.5);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(...GRAY);

    const metaLines: string[] = [];
    if (form.signer_name) metaLines.push(`Firmato da: ${form.signer_name}`);
    if (form.signed_at) metaLines.push(`Data/Ora: ${new Date(form.signed_at).toLocaleString('it-IT')}`);
    if (form.device_info) metaLines.push(`Dispositivo: ${form.device_info.substring(0, 80)}`);
    if (form.ip_address) metaLines.push(`IP: ${form.ip_address}`);
    if (form.document_hash) metaLines.push(`Hash (SHA-256): ${form.document_hash}`);

    const maxMetaW = contentWidth - 2;
    for (const ml of metaLines) {
      const wrapped = doc.splitTextToSize(ml, maxMetaW);
      for (const wl of wrapped) {
        doc.text(wl, margin + 1, ctx.y);
        ctx.y += 2.5;
      }
    }
  } else {
    doc.setDrawColor(...BORDER_GRAY);
    doc.setLineDashPattern([1, 1], 0);
    doc.rect(margin + 10, ctx.y, contentWidth - 20, 20);
    doc.setLineDashPattern([], 0);

    doc.setFontSize(7);
    doc.setTextColor(...GRAY);
    doc.text('Firma', margin + contentWidth / 2, ctx.y + 12, { align: 'center' });
    ctx.y += 23;
  }
}

function drawFooter(ctx: PdfContext): void {
  const { doc, pw, ph } = ctx;
  const totalPages = doc.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setFontSize(6);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(...GRAY);
    doc.text(
      `${COMPANY.name} — ${COMPANY.address}, ${COMPANY.city} — ${COMPANY.vat}`,
      pw / 2, ph - 6,
      { align: 'center' }
    );
    doc.text(`Pag. ${i} di ${totalPages}`, pw - 15, ph - 6, { align: 'right' });
  }
}

const TERMINI_LABELS: Record<string, string> = {
  a_vista: 'A vista',
  '30gg': '30 giorni',
  '60gg': '60 giorni',
  '90gg': '90 giorni',
  '30_60gg': '30/60 giorni',
  '30_60_90gg': '30/60/90 giorni',
  personalizzato: 'Personalizzato',
};

function drawTerminiPagamento(ctx: PdfContext, form: SalesCommission): void {
  const hasData = form.termini_pagamento || form.acconto || form.condizioni_consegna;
  if (!hasData) return;

  checkPage(ctx, 30);
  const { doc, margin, contentWidth } = ctx;

  // Termini di pagamento
  if (form.termini_pagamento) {
    doc.setFillColor(...LIGHT_GRAY);
    doc.rect(margin, ctx.y, contentWidth, 8, 'F');
    doc.setFontSize(7);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...NAVY);
    doc.text('TERMINI DI PAGAMENTO', margin + 3, ctx.y + 5.5);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(...BLACK);
    doc.text(TERMINI_LABELS[form.termini_pagamento] || form.termini_pagamento, margin + 55, ctx.y + 5.5);
    ctx.y += 10;
  }

  // Additional vendita details in a compact row
  const details: { label: string; value: string }[] = [];
  if (form.acconto && form.acconto > 0) {
    details.push({ label: 'Acconto/Caparra', value: `€ ${Number(form.acconto).toFixed(2)}` });
  }

  if (details.length > 0) {
    drawFieldRow(ctx, details.map(d => ({ label: d.label, value: d.value })));
  }

  // Condizioni consegna
  if (form.condizioni_consegna) {
    checkPage(ctx, 10);
    doc.setFontSize(6.5);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...NAVY);
    doc.text('CONDIZIONI DI CONSEGNA', margin + 1, ctx.y + 3);
    ctx.y += 5;
    drawWrappedText(ctx, form.condizioni_consegna, 6.5, 2.8);
    ctx.y += 3;
  }
}

// ========== CONDIZIONI DI VENDITA ==========
const CONDIZIONI_VENDITA = [
  "CONDIZIONI DI VENDITA PER PRODOTTI ORDINATI SU SPECIFICA COMMESSA DEL CLIENTE",
  "",
  "1. Oggetto\nLe presenti condizioni disciplinano la vendita da parte di CN Solution S.r.l. di prodotti hardware, informatici, elettronici, arredi, stampanti, server, NAS, computer, accessori e/o altri beni ordinati su specifica richiesta del Cliente e non facenti parte della normale disponibilità immediata di magazzino.",
  "",
  "2. Formazione dell'ordine\nL'ordine si intende perfezionato ed efficace solo a seguito di accettazione scritta da parte di CN Solution S.r.l..",
  "",
  "3. Ordini su commessa / merce dedicata\nI prodotti ordinati su specifica richiesta del Cliente, approvvigionati da CN Solution S.r.l. presso fornitori o distributori appositamente per l'esecuzione della commessa, si considerano beni acquistati su ordinazione dedicata.\nTali ordini, una volta confermati per iscritto da CN Solution S.r.l. o una volta effettuato l'ordine al fornitore, non possono essere annullati, revocati o modificati unilateralmente dal Cliente, salvo diverso accordo scritto.",
  "",
  "4. Prezzi\nTutti i prezzi si intendono al netto di IVA, trasporto, facchinaggio, montaggio, installazione, configurazione software, avviamento, formazione, smaltimento usato, consumabili, canoni, licenze, servizi accessori e qualsiasi altra attività non espressamente inclusa nell'offerta scritta.",
  "",
  "5. Termini di consegna\nI termini di consegna eventualmente indicati da CN Solution S.r.l. hanno natura meramente indicativa e non essenziale, salvo diverso accordo scritto.\nEventuali ritardi dovuti a indisponibilità del produttore, del distributore, del vettore, a difficoltà logistiche, ritardi di approvvigionamento, cause di forza maggiore o fatti non imputabili a CN Solution S.r.l. non daranno diritto al Cliente ad annullare l'ordine, rifiutare la merce o pretendere risarcimenti, salvo dolo o colpa grave.",
  "",
  "6. Consegna, verifica e contestazioni\nAl momento della consegna il Cliente è tenuto a verificare immediatamente:\na) l'integrità degli imballi;\nb) la corrispondenza quantitativa dei colli;\nc) l'eventuale presenza di danni visibili o anomalie manifeste.\nEventuali contestazioni dovranno essere annotate sul documento di trasporto con riserva specifica e comunicate per iscritto a CN Solution S.r.l. senza ritardo.",
  "",
  "7. Installazione e configurazione\nSalvo espresso accordo scritto, la vendita del bene non comprende attività di installazione, configurazione, migrazione dati, collegamento a reti o server, montaggio, formazione del personale, configurazione software, recupero dati o altri servizi tecnici accessori, che saranno oggetto di separata quotazione.",
  "",
  "8. Responsabilità sulle specifiche richieste dal Cliente\nCN Solution S.r.l. non risponde di incompatibilità, inidoneità o limitazioni funzionali derivanti da specifiche tecniche, scelte di configurazione, richieste di marca/modello, compatibilità ambientali o indicazioni fornite dal Cliente, ove il bene consegnato corrisponda a quanto richiesto o approvato dal medesimo.",
  "",
  "9. Pagamenti\nI pagamenti dovranno essere effettuati nei termini indicati in offerta, fattura o conferma d'ordine.\nIn caso di ritardato pagamento decorreranno gli interessi di mora nella misura prevista dalla normativa vigente, oltre alle eventuali spese di recupero.",
  "",
  "10. Riserva della proprietà\nFino all'integrale pagamento del prezzo, il bene resterà di proprietà di CN Solution S.r.l., anche se già consegnato o installato, fatti salvi i rischi a carico del Cliente dal momento della consegna.",
  "",
  "11. Garanzia\nPer le vendite tra professionisti si applicano le garanzie previste dalla legge, con obbligo del Cliente di denunciare eventuali vizi nei termini di legge, salvo diverso accordo scritto.\nResta ferma, ove applicabile, la garanzia legale di conformità prevista dalla normativa inderogabile a tutela del consumatore.",
  "",
  "12. Resi e restituzioni\nSalvo difetti coperti da garanzia o diverso accordo scritto, non sono accettati resi di beni ordinati su specifica commessa, beni fuori catalogo, beni approvvigionati su richiesta, beni configurati su misura o prodotti personalizzati.",
  "",
  "13. Foro competente\nPer ogni controversia sarà competente in via esclusiva il Foro di Napoli, salvo i casi di competenza inderogabile previsti dalla legge.",
  "",
  "14. Approvazione espressa\nIl Cliente dichiara di aver letto, compreso e approvato specificamente, ai sensi degli artt. 1341 e 1342 c.c., le clausole di cui ai nn. 3, 5, 6, 8, 9, 10, 12 e 13.",
];

function drawServiziInclusiSection(ctx: PdfContext, lines: CommissionLine[], lineServices?: Record<number, string[]>, serviceDefs?: { id: string; name: string }[], resolvedServiceNames?: Record<number, string[]>): void {
  if (!lineServices) return;

  // Check if there are any services at all
  const hasAnyService = Object.values(lineServices).some(sids => sids.length > 0);
  if (!hasAnyService) return;

  drawSectionTitle(ctx, 'SERVIZI INCLUSI');
  const { doc, margin, contentWidth } = ctx;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (!line) continue;
    const svcIds = lineServices[i];
    if (!svcIds || svcIds.length === 0) continue;

    // Use pre-resolved names first, fallback to lookup
    let svcNames: string[];
    if (resolvedServiceNames && resolvedServiceNames[i] && resolvedServiceNames[i].length > 0) {
      svcNames = resolvedServiceNames[i];
    } else {
      svcNames = svcIds
        .map(sid => serviceDefs?.find(s => s.id === sid)?.name)
        .filter(Boolean) as string[];
    }
    if (svcNames.length === 0) continue;

    checkPage(ctx, 12);

    // Product header with light background
    doc.setFillColor(240, 245, 255);
    doc.rect(margin, ctx.y, contentWidth, 6, 'F');
    doc.setFontSize(7.5);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...NAVY);
    doc.text(line.description || `Bene ${i + 1}`, margin + 3, ctx.y + 4.2);
    ctx.y += 8;

    // Services with green checkmark
    for (const name of svcNames) {
      checkPage(ctx, 5);
      doc.setFontSize(7);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(34, 139, 34); // green
      doc.text('✓', margin + 4, ctx.y + 3);

      const isGift = name.includes('(OMAGGIO)');
      const displayName = isGift ? name.replace(' (OMAGGIO)', '') : name;
      const wrappedName = doc.splitTextToSize(displayName, contentWidth - (isGift ? 30 : 14));
      for (let wi = 0; wi < wrappedName.length; wi++) {
        if (wi > 0) {
          checkPage(ctx, 3.5);
        }
        doc.setFontSize(7);
        doc.setFont('helvetica', 'normal');
        doc.setTextColor(...BLACK);
        doc.text(wrappedName[wi], margin + 10, ctx.y + 3);
        // Add OMAGGIO badge on the first line
        if (wi === 0 && isGift) {
          const textW = doc.getTextWidth(wrappedName[0]);
          const badgeX = margin + 10 + textW + 2;
          doc.setFillColor(34, 139, 34);
          doc.roundedRect(badgeX, ctx.y + 0.2, 14, 3.8, 1, 1, 'F');
          doc.setFontSize(5.5);
          doc.setFont('helvetica', 'bold');
          doc.setTextColor(255, 255, 255);
          doc.text('OMAGGIO', badgeX + 1, ctx.y + 3);
        }
        if (wi < wrappedName.length - 1) ctx.y += 3.5;
      }
      ctx.y += 4.5;
    }
    ctx.y += 2;
  }
  ctx.y += 3;
}

function drawGaranziaSection(ctx: PdfContext, lines: CommissionLine[], warrantyDescriptions?: Record<string, string>): void {
  const garanziaLines = lines.filter(l => l.garanzia && l.garanzia.trim());
  if (garanziaLines.length === 0) return;

  drawSectionTitle(ctx, 'COPERTURA IN GARANZIA');
  const { doc, margin, contentWidth } = ctx;

  for (const line of garanziaLines) {
    // Extract warranty name to look up description
    const warrantyName = (line.garanzia || '').split(' (')[0].trim();
    const description = warrantyDescriptions?.[warrantyName] || '';
    const hasDesc = description.length > 0;
    // Temporarily set font to 4pt to correctly calculate text wrapping
    doc.setFontSize(4);
    doc.setFont('helvetica', 'italic');
    const descLines = hasDesc ? doc.splitTextToSize(description, contentWidth - 14) : [];
    const cardHeight = 16 + (hasDesc ? descLines.length * 2.5 + 2 : 0);

    checkPage(ctx, cardHeight + 3);

    // Warranty card with rounded-style border
    doc.setFillColor(240, 248, 255);
    doc.setDrawColor(0, 74, 147);
    doc.setLineWidth(0.4);
    doc.rect(margin, ctx.y, contentWidth, cardHeight, 'FD');

    // Shield icon area
    doc.setFillColor(0, 74, 147);
    doc.rect(margin, ctx.y, 5, cardHeight, 'F');

    // Product name
    doc.setFontSize(8);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(0, 74, 147);
    doc.text(line.description || 'Bene', margin + 8, ctx.y + 5.5);

    // Warranty details
    doc.setFontSize(7);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(...BLACK);
    doc.text(`Tipo di garanzia: ${line.garanzia}`, margin + 8, ctx.y + 10.5);

    // Description
    if (hasDesc) {
      doc.setFontSize(4);
      doc.setFont('helvetica', 'italic');
      doc.setTextColor(80, 80, 80);
      for (let di = 0; di < descLines.length; di++) {
        doc.text(descLines[di], margin + 8, ctx.y + 15 + di * 2.5);
      }
    }

    // Status badge
    doc.setFillColor(34, 139, 34);
    doc.rect(margin + contentWidth - 28, ctx.y + 3, 24, 5, 'F');
    doc.setFontSize(5.5);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...WHITE);
    doc.text('COPERTO', margin + contentWidth - 28 + 12, ctx.y + 6.5, { align: 'center' });

    doc.setLineWidth(0.2);
    ctx.y += cardHeight + 3;
  }
  ctx.y += 3;
}

function drawRiscattoFinaleSection(ctx: PdfContext, lines: CommissionLine[]): void {
  const riscattoLines = lines.filter(l => l.riscatto_finale && (l.importo_riscatto || 0) > 0);
  if (riscattoLines.length === 0) return;

  drawSectionTitle(ctx, 'RISCATTO FINALE');
  const { doc, margin, contentWidth } = ctx;

  for (const line of riscattoLines) {
    const importo = line.importo_riscatto || 0;
    const iva = importo * IVA_RATE;
    const totale = importo + iva;
    const cardHeight = 16;

    checkPage(ctx, cardHeight + 3);

    // Card background
    doc.setFillColor(255, 250, 240);
    doc.setDrawColor(200, 150, 50);
    doc.setLineWidth(0.4);
    doc.rect(margin, ctx.y, contentWidth, cardHeight, 'FD');

    // Left accent bar (gold)
    doc.setFillColor(200, 150, 50);
    doc.rect(margin, ctx.y, 5, cardHeight, 'F');

    // Product name
    doc.setFontSize(8);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(120, 80, 0);
    doc.text(line.description || 'Bene', margin + 8, ctx.y + 5.5);

    // Riscatto details
    doc.setFontSize(7);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(...BLACK);
    doc.text(`Importo riscatto: € ${importo.toFixed(2)} + IVA (€ ${iva.toFixed(2)}) = € ${totale.toFixed(2)}`, margin + 8, ctx.y + 10.5);

    // Badge
    doc.setFillColor(200, 150, 50);
    doc.rect(margin + contentWidth - 28, ctx.y + 3, 24, 5, 'F');
    doc.setFontSize(5.5);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...WHITE);
    doc.text('RISCATTO', margin + contentWidth - 28 + 12, ctx.y + 6.5, { align: 'center' });

    doc.setLineWidth(0.2);
    ctx.y += cardHeight + 3;
  }
  ctx.y += 3;
}

function drawCondizioniVendita(ctx: PdfContext): void {
  checkPage(ctx, 20);
  const { doc, margin, contentWidth } = ctx;

  // Title
  doc.setFillColor(...LIGHT_GRAY);
  doc.rect(margin, ctx.y, contentWidth, 7, 'F');
  doc.setFontSize(6.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(...NAVY);
  doc.setCharSpace(0);
  doc.text(CONDIZIONI_VENDITA[0], margin + 3, ctx.y + 5);
  ctx.y += 10;

  // Join all clauses into a single flowing paragraph
  const fullText = CONDIZIONI_VENDITA.slice(2)
    .filter(c => c !== '')
    .map(c => c.replace(/\n/g, ' '))
    .join(' ');

  doc.setFontSize(4);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(...GRAY);
  doc.setCharSpace(0);

  const wrappedLines = doc.splitTextToSize(fullText, contentWidth - 2);
  for (const line of wrappedLines) {
    checkPage(ctx, 2);
    doc.setFontSize(4);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(...GRAY);
    doc.text(line, margin + 1, ctx.y + 1.8);
    ctx.y += 1.8;
  }
  ctx.y += 3;
}

export interface CommissionPdfOptions {
  returnBase64?: boolean;
  previewMode?: boolean;
  lineServices?: Record<number, string[]>;
  serviceDefs?: { id: string; name: string }[];
  resolvedServiceNames?: Record<number, string[]>;
  warrantyDescriptions?: Record<string, string>;
  lineDeviceTypes?: Record<number, string | null>;
}

export function generateCommissionPdf(form: SalesCommission, lines: CommissionLine[], options?: CommissionPdfOptions): string | void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pw = doc.internal.pageSize.getWidth();
  const ph = doc.internal.pageSize.getHeight();
  const margin = 12;
  const contentWidth = pw - margin * 2;
  const isVendita = form.commission_type === 'vendita';

  const ctx: PdfContext = { doc, y: 0, pw, ph, margin, contentWidth };

  drawHeader(ctx, form);
  drawClientSection(ctx, form);
  drawBeniSection(ctx, lines, isVendita);
  
  if (!isVendita) {
    drawCopieSection(ctx, form, lines, options?.lineDeviceTypes);
  }

  // Termini pagamento right after pricing
  if (isVendita) {
    drawTerminiPagamento(ctx, form);
  }
  
  // Servizi inclusi section (dedicated)
  if (options?.lineServices) {
    drawServiziInclusiSection(ctx, lines, options.lineServices, options.serviceDefs, options.resolvedServiceNames);
  }

  // Garanzia section for all commission types
  drawGaranziaSection(ctx, lines, options?.warrantyDescriptions);

  // Riscatto Finale section for noleggio
  if (!isVendita) {
    drawRiscattoFinaleSection(ctx, lines);
  }

  if (isVendita) {
    drawCondizioniVendita(ctx);
  }
  
  // Note installazione removed from PDF as per request
  drawGdprSection(ctx, form);
  
  if (options?.previewMode) {
    drawPreviewSignaturePlaceholder(ctx);
  } else {
    drawSignatureSection(ctx, form);
  }
  
  drawFooter(ctx);

  if (options?.returnBase64) {
    return doc.output('datauristring').split(',')[1];
  }

  const prefix = options?.previewMode ? 'Anteprima_Commissione' : 'Commissione';
  const typeLabel = isVendita ? '_Vendita' : '';
  const filename = `${prefix}${typeLabel}_${form.commission_number || 'bozza'}_${form.ragione_sociale || 'cliente'}.pdf`
    .replace(/[^a-zA-Z0-9_.\-]/g, '_');
  doc.save(filename);
}

/**
 * Draws a placeholder for preview PDFs (before signature)
 */
function drawPreviewSignaturePlaceholder(ctx: PdfContext): void {
  checkPage(ctx, 35);
  drawSectionTitle(ctx, '6. FIRMA DEL CLIENTE');

  const { doc, margin, contentWidth } = ctx;

  // Draw placeholder box
  doc.setFillColor(255, 250, 230);
  doc.setDrawColor(255, 152, 0);
  doc.rect(margin, ctx.y, contentWidth, 25, 'FD');

  doc.setFontSize(10);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(230, 126, 0);
  doc.text('ANTEPRIMA — DOCUMENTO NON ANCORA FIRMATO', margin + contentWidth / 2, ctx.y + 10, { align: 'center' });

  doc.setFontSize(8);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(100, 100, 100);
  doc.text('Questo è un documento di anteprima. La firma verrà apposta dopo la verifica OTP.', margin + contentWidth / 2, ctx.y + 18, { align: 'center' });

  ctx.y += 28;
}

/**
 * Generate a preview PDF (without signature block) for client review.
 * Returns base64 string.
 */
export function generateCommissionPreviewPdf(form: SalesCommission, lines: CommissionLine[]): string {
  return generateCommissionPdf(form, lines, { returnBase64: true, previewMode: true }) as string;
}

/**
 * Generate a SHA-256 hash of the commission data for legal proof.
 */
export async function generateDocumentHash(form: SalesCommission, lines: CommissionLine[]): Promise<string> {
  const payload = JSON.stringify({
    ragione_sociale: form.ragione_sociale,
    partita_iva: form.partita_iva,
    codice_fiscale: form.codice_fiscale,
    commission_number: form.commission_number,
    lines: lines.map(l => ({
      description: l.description,
      importo_rata: l.importo_rata,
      quantita: l.quantita,
      totale: l.totale,
      nr_rate: l.nr_rate,
    })),
    gdpr_consenso: form.gdpr_consenso,
    note_installazione: form.note_installazione,
    copie_bw_incluse: form.copie_bw_incluse,
    copie_colore_incluse: form.copie_colore_incluse,
  });

  const encoder = new TextEncoder();
  const data = encoder.encode(payload);
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
}
