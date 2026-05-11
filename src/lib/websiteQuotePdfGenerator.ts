import jsPDF from "jspdf";
import type { WebsiteQuote } from "@/hooks/useWebsiteQuotes";
import type { WebsiteQuoteItem } from "@/hooks/useWebsiteQuoteItems";
import { CATEGORY_CONFIG, calculateItemTotal, calculateQuoteTotals } from "@/hooks/useWebsiteQuoteItems";
import { quoteTypeConfig } from "@/lib/quoteTypeConfig";

// CN SOLUTION Brand Colors - Primary: #0b457f = rgb(11, 69, 127)
const COLORS = {
  primary: [11, 69, 127] as [number, number, number],      // Brand primary blue
  secondary: [23, 92, 161] as [number, number, number],    // Lighter brand blue
  accent: [234, 179, 8] as [number, number, number],       // Gold accent
  success: [22, 163, 74] as [number, number, number],
  text: [30, 41, 59] as [number, number, number],
  muted: [100, 116, 139] as [number, number, number],
  light: [241, 245, 249] as [number, number, number],
  white: [255, 255, 255] as [number, number, number],
  border: [226, 232, 240] as [number, number, number],
  highlight: [239, 246, 255] as [number, number, number],  // Light blue highlight
};

/**
 * Sanitizza testo per PDF - converte caratteri Unicode non supportati
 */
const sanitizeForPdf = (text: string): string => {
  if (!text) return '';
  return text
    .replace(/→/g, ' - ')
    .replace(/€/g, 'Euro ')
    .replace(/⟳/g, '')
    .replace(/✓/g, '-')
    .replace(/•/g, '-')
    .replace(/à/g, "a'")
    .replace(/è/g, "e'")
    .replace(/é/g, "e'")
    .replace(/ì/g, "i'")
    .replace(/ò/g, "o'")
    .replace(/ù/g, "u'")
    .replace(/[^\x00-\x7F]/g, ''); // Rimuovi altri caratteri non-ASCII
};

const formatCurrency = (value: number): string => {
  return new Intl.NumberFormat("it-IT", {
    style: "currency",
    currency: "EUR",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(value).replace('€', 'Euro ');
};

const formatDate = (date: Date): string => {
  return new Intl.DateTimeFormat("it-IT", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  }).format(date);
};

const formatDateShort = (date: Date): string => {
  return new Intl.DateTimeFormat("it-IT", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(date);
};

const drawCard = (
  doc: jsPDF,
  x: number,
  y: number,
  width: number,
  height: number,
  fillColor: [number, number, number]
) => {
  doc.setFillColor(...fillColor);
  doc.roundedRect(x, y, width, height, 3, 3, "F");
};

const packageLabels: Record<string, string> = {
  base: "Base",
  advanced: "Advanced",
  premium: "Premium",
};

export const generateWebsiteQuotePDF = async (
  quote: WebsiteQuote,
  items: WebsiteQuoteItem[] = []
): Promise<void> => {
  const doc = new jsPDF();
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 15;
  const contentWidth = pageWidth - margin * 2;
  let yPos = 0;

  const today = new Date();
  const validUntil = quote.valid_until ? new Date(quote.valid_until) : new Date(today.getTime() + 30 * 24 * 60 * 60 * 1000);

  const typeConfig = quoteTypeConfig[quote.website_type] || { label: quote.website_type, emoji: "📄" };

  // Calcola totali dalle voci
  const totals = calculateQuoteTotals(items);
  const hasRecurring = totals.monthlyRecurring > 0 || totals.annualRecurring > 0;
  const hasOneTime = totals.oneTimeTotal > 0;
  const firstMonthTotal = totals.oneTimeTotal + totals.monthlyRecurring;

  const checkPageBreak = (neededSpace: number) => {
    if (yPos + neededSpace > pageHeight - 30) {
      doc.addPage();
      yPos = 20;
      return true;
    }
    return false;
  };

  // ========== HEADER PREMIUM - Brand CN SOLUTION ==========
  doc.setFillColor(...COLORS.primary);
  doc.rect(0, 0, pageWidth, 55, "F");

  // Sfumatura decorativa
  doc.setFillColor(...COLORS.secondary);
  doc.triangle(pageWidth - 80, 0, pageWidth, 0, pageWidth, 55, "F");

  doc.setFillColor(...COLORS.accent);
  doc.rect(0, 55, pageWidth, 4, "F");

  // Titolo
  doc.setTextColor(...COLORS.white);
  doc.setFontSize(22);
  doc.setFont("helvetica", "bold");
  doc.text("PROPOSTA COMMERCIALE", margin + 2, 28);

  doc.setTextColor(...COLORS.accent);
  doc.setFontSize(18);
  doc.text(typeConfig.label.toUpperCase(), margin + 2, 45);

  // Quote info box
  const infoBoxX = pageWidth - 75;
  doc.setFillColor(...COLORS.white);
  doc.roundedRect(infoBoxX - 5, 12, 68, 35, 3, 3, "F");

  doc.setFontSize(8);
  doc.setTextColor(...COLORS.muted);
  doc.text("RIFERIMENTO", infoBoxX, 22);

  doc.setFontSize(14);
  doc.setTextColor(...COLORS.primary);
  doc.setFont("helvetica", "bold");
  doc.text(quote.quote_number, infoBoxX, 32);

  doc.setFontSize(9);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(...COLORS.muted);
  doc.text(formatDateShort(new Date(quote.created_at)), infoBoxX, 42);

  yPos = 72;

  // ========== CLIENTE & VALIDITÀ ==========
  drawCard(doc, margin, yPos, contentWidth * 0.58 - 5, 40, COLORS.white);

  doc.setFillColor(...COLORS.primary);
  doc.rect(margin, yPos, 4, 40, "F");

  doc.setFontSize(8);
  doc.setTextColor(...COLORS.muted);
  doc.setFont("helvetica", "bold");
  doc.text("SPETT.LE", margin + 12, yPos + 12);

  doc.setFontSize(14);
  doc.setTextColor(...COLORS.text);
  const clientName = quote.clients?.company_name || "Cliente";
  doc.text(clientName, margin + 12, yPos + 28);

  // Summary card
  const summaryX = margin + contentWidth * 0.58 + 5;
  drawCard(doc, summaryX, yPos, contentWidth * 0.42, 40, COLORS.highlight);

  doc.setFontSize(8);
  doc.setTextColor(...COLORS.muted);
  doc.setFont("helvetica", "bold");
  doc.text("CONFIGURAZIONE", summaryX + 8, yPos + 12);

  doc.setFontSize(12);
  doc.setTextColor(...COLORS.primary);
  doc.setFont("helvetica", "bold");
  doc.text(packageLabels[quote.package] || quote.package || "Standard", summaryX + 8, yPos + 24);

  doc.setFontSize(8);
  doc.setTextColor(...COLORS.muted);
  doc.setFont("helvetica", "normal");
  doc.text(`Offerta valida fino al ${formatDate(validUntil)}`, summaryX + 8, yPos + 35);

  yPos += 50;

  // ========== VOCI PREVENTIVO CON DESCRIZIONE ==========
  if (items.length > 0) {
    checkPageBreak(50);

    doc.setFillColor(...COLORS.primary);
    doc.roundedRect(margin, yPos, contentWidth, 8, 2, 2, "F");
    doc.setTextColor(...COLORS.white);
    doc.setFontSize(10);
    doc.setFont("helvetica", "bold");
    doc.text("SERVIZI INCLUSI NELLA PROPOSTA", margin + 8, yPos + 5.5);

    yPos += 14;

    // Raggruppa per categoria
    const groupedItems = items.reduce((acc, item) => {
      if (!acc[item.category]) acc[item.category] = [];
      acc[item.category].push(item);
      return acc;
    }, {} as Record<string, WebsiteQuoteItem[]>);

    // Voci per categoria
    Object.entries(groupedItems).forEach(([category, catItems]) => {
      checkPageBreak(25);

      const config = CATEGORY_CONFIG[category as keyof typeof CATEGORY_CONFIG];
      
      // Intestazione categoria
      doc.setFillColor(...COLORS.highlight);
      doc.rect(margin, yPos, contentWidth, 7, "F");
      doc.setFontSize(9);
      doc.setTextColor(...COLORS.primary);
      doc.setFont("helvetica", "bold");
      doc.text((config?.label || category).toUpperCase(), margin + 4, yPos + 5);
      
      yPos += 9;

      catItems.forEach((item) => {
        checkPageBreak(25);

        const itemTotal = calculateItemTotal(item);
        
        // Nome servizio (sanitizzato)
        doc.setFontSize(10);
        doc.setTextColor(...COLORS.text);
        doc.setFont("helvetica", "bold");
        
        const itemName = sanitizeForPdf(item.name);
        const recurringLabel = item.is_recurring 
          ? (item.recurring_period === 'mensile' ? ' (ricorrente)' : ' (annuale)') 
          : '';
        
        doc.text(itemName + recurringLabel, margin + 4, yPos + 5);
        
        // Prezzo a destra
        const priceText = item.is_recurring 
          ? `${formatCurrency(itemTotal)}/${item.recurring_period === 'mensile' ? 'mese' : 'anno'}`
          : formatCurrency(itemTotal);
        
        doc.setTextColor(...COLORS.primary);
        doc.text(priceText, margin + contentWidth - 4, yPos + 5, { align: "right" });

        yPos += 7;

        // Descrizione del servizio - COMPLETA (no limite righe)
        if (item.description && item.description.trim()) {
          doc.setFontSize(8);
          doc.setTextColor(...COLORS.muted);
          doc.setFont("helvetica", "italic");
          
          const sanitizedDesc = sanitizeForPdf(item.description);
          const descLines = doc.splitTextToSize(sanitizedDesc, contentWidth - 10);
          // Mostra tutte le righe con controllo page break
          descLines.forEach((line: string) => {
            checkPageBreak(6);
            doc.text(line, margin + 4, yPos + 2);
            yPos += 4;
          });
          yPos += 1;
        }

        // Quantità e sconto se rilevanti
        if (item.quantity > 1 || item.discount_percent > 0) {
          doc.setFontSize(7);
          doc.setTextColor(...COLORS.muted);
          doc.setFont("helvetica", "normal");
          let detailText = "";
          if (item.quantity > 1) detailText += `Qta: ${item.quantity}`;
          if (item.discount_percent > 0) {
            if (detailText) detailText += " - ";
            detailText += `Sconto: ${item.discount_percent}%`;
          }
          doc.text(detailText, margin + 4, yPos + 2);
          yPos += 5;
        }

        yPos += 3;

        // Linea separatore leggera
        doc.setDrawColor(...COLORS.border);
        doc.setLineWidth(0.1);
        doc.line(margin + 4, yPos - 2, margin + contentWidth - 4, yPos - 2);
      });

      yPos += 4;
    });

    yPos += 6;
  }

  // ========== RIEPILOGO ECONOMICO CHIARO ==========
  checkPageBreak(85);

  doc.setFillColor(...COLORS.primary);
  doc.roundedRect(margin, yPos, contentWidth, 8, 2, 2, "F");
  doc.setTextColor(...COLORS.white);
  doc.setFontSize(10);
  doc.setFont("helvetica", "bold");
  doc.text("RIEPILOGO ECONOMICO", margin + 8, yPos + 5.5);

  yPos += 14;

  // Box riepilogo principale
  const hasMonthly = totals.monthlyRecurring > 0;
  const hasAnnual = totals.annualRecurring > 0;
  
  // Calcola altezza dinamica
  let boxHeight = 20;
  if (hasOneTime) boxHeight += 18;
  if (hasMonthly) boxHeight += 18;
  if (hasAnnual) boxHeight += 18;
  if (hasOneTime && hasRecurring) boxHeight += 35; // Spazio per "Cosa pagherai"

  drawCard(doc, margin, yPos, contentWidth, boxHeight, COLORS.white);
  
  // Bordo sinistro colorato
  doc.setFillColor(...COLORS.primary);
  doc.rect(margin, yPos, 4, boxHeight, "F");

  let priceY = yPos + 15;

  // Importo una tantum
  if (hasOneTime) {
    doc.setFontSize(10);
    doc.setTextColor(...COLORS.muted);
    doc.setFont("helvetica", "normal");
    doc.text("Importo una tantum:", margin + 12, priceY);
    
    doc.setFontSize(14);
    doc.setTextColor(...COLORS.primary);
    doc.setFont("helvetica", "bold");
    doc.text(`${formatCurrency(totals.oneTimeTotal)} + IVA`, margin + contentWidth - 12, priceY, { align: "right" });
    priceY += 18;
  }

  // Canone mensile
  if (hasMonthly) {
    doc.setDrawColor(...COLORS.border);
    doc.line(margin + 12, priceY - 6, margin + contentWidth - 12, priceY - 6);

    doc.setFontSize(10);
    doc.setTextColor(...COLORS.muted);
    doc.setFont("helvetica", "normal");
    doc.text("Canone mensile:", margin + 12, priceY);
    
    doc.setFontSize(14);
    doc.setTextColor(...COLORS.primary);
    doc.setFont("helvetica", "bold");
    doc.text(`${formatCurrency(totals.monthlyRecurring)}/mese + IVA`, margin + contentWidth - 12, priceY, { align: "right" });
    priceY += 18;
  }

  // Canone annuale
  if (hasAnnual) {
    doc.setDrawColor(...COLORS.border);
    doc.line(margin + 12, priceY - 6, margin + contentWidth - 12, priceY - 6);

    doc.setFontSize(10);
    doc.setTextColor(...COLORS.muted);
    doc.setFont("helvetica", "normal");
    doc.text("Canone annuale:", margin + 12, priceY);
    
    doc.setFontSize(14);
    doc.setTextColor(...COLORS.primary);
    doc.setFont("helvetica", "bold");
    doc.text(`${formatCurrency(totals.annualRecurring)}/anno + IVA`, margin + contentWidth - 12, priceY, { align: "right" });
    priceY += 18;
  }

  // ========== COSA PAGHERAI - Solo se ci sono entrambi ==========
  if (hasOneTime && hasRecurring) {
    doc.setDrawColor(...COLORS.primary);
    doc.setLineWidth(0.5);
    doc.line(margin + 12, priceY - 4, margin + contentWidth - 12, priceY - 4);

    priceY += 6;

    // Box "Cosa pagherai"
    doc.setFillColor(...COLORS.highlight);
    doc.roundedRect(margin + 8, priceY - 2, contentWidth - 16, 28, 2, 2, "F");

    doc.setFontSize(9);
    doc.setTextColor(...COLORS.primary);
    doc.setFont("helvetica", "bold");
    doc.text("DETTAGLIO PAGAMENTI:", margin + 14, priceY + 6);

    doc.setFontSize(9);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(...COLORS.text);
    
    // Prima fattura
    doc.text(`• Primo mese: ${formatCurrency(firstMonthTotal)} + IVA`, margin + 14, priceY + 15);
    doc.setTextColor(...COLORS.muted);
    doc.setFontSize(7);
    doc.text(`(${formatCurrency(totals.oneTimeTotal)} attivazione + ${formatCurrency(totals.monthlyRecurring)} canone)`, margin + 58, priceY + 15);
    
    // Mesi successivi
    doc.setFontSize(9);
    doc.setTextColor(...COLORS.text);
    doc.text(`• Dal secondo mese: ${formatCurrency(totals.monthlyRecurring)}/mese + IVA`, margin + 14, priceY + 23);
  }

  yPos += boxHeight + 12;

  // ========== NOTE TECNICHE ==========
  if (quote.technical_notes) {
    checkPageBreak(40);

    doc.setFillColor(...COLORS.primary);
    doc.roundedRect(margin, yPos, contentWidth, 8, 2, 2, "F");
    doc.setTextColor(...COLORS.white);
    doc.setFontSize(10);
    doc.setFont("helvetica", "bold");
    doc.text("NOTE E CONDIZIONI", margin + 8, yPos + 5.5);

    yPos += 12;

    const noteLines = doc.splitTextToSize(quote.technical_notes, contentWidth - 20);
    const notesHeight = Math.min(noteLines.length * 5 + 12, 60);
    drawCard(doc, margin, yPos, contentWidth, notesHeight, COLORS.light);

    doc.setFontSize(9);
    doc.setTextColor(...COLORS.text);
    doc.setFont("helvetica", "normal");
    doc.text(noteLines.slice(0, 10), margin + 10, yPos + 10);

    yPos += notesHeight + 8;
  }

  // ========== CARATTERISTICHE INCLUSE ==========
  const details: string[] = [];
  
  if (quote.pages_included) {
    details.push(`${quote.pages_included} pagine web incluse`);
  }
  
  const features = quote.features || {};
  if (features.blog) details.push("Blog integrato");
  if (features.ecommerce) details.push("Funzionalità e-commerce");
  if (features.area_riservata) details.push("Area clienti riservata");
  if (features.multilingua) details.push("Supporto multilingua");
  if (features.seo_base) details.push("Ottimizzazione SEO inclusa");
  if (features.gdpr_cookie) details.push("Conformità GDPR");

  if (quote.estimated_days) {
    details.push(`Consegna stimata: ${quote.estimated_days} giorni lavorativi`);
  }

  if (details.length > 0) {
    checkPageBreak(40);

    doc.setFillColor(...COLORS.primary);
    doc.roundedRect(margin, yPos, contentWidth, 8, 2, 2, "F");
    doc.setTextColor(...COLORS.white);
    doc.setFontSize(10);
    doc.setFont("helvetica", "bold");
    doc.text("COSA INCLUDE QUESTA PROPOSTA", margin + 8, yPos + 5.5);

    yPos += 12;

    const detailsHeight = Math.max(Math.ceil(details.length / 2) * 10 + 12, 30);
    drawCard(doc, margin, yPos, contentWidth, detailsHeight, COLORS.white);

    doc.setFontSize(9);
    doc.setTextColor(...COLORS.text);
    doc.setFont("helvetica", "normal");

    details.forEach((detail, idx) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const x = margin + 10 + col * (contentWidth / 2 - 5);
      const y = yPos + 12 + row * 10;
      doc.setTextColor(...COLORS.success);
      doc.text("✓", x, y);
      doc.setTextColor(...COLORS.text);
      doc.text(detail, x + 6, y);
    });

    yPos += detailsHeight + 8;
  }

  // ========== FOOTER PROFESSIONALE ==========
  const footerY = pageHeight - 18;
  
  // Linea decorativa
  doc.setDrawColor(...COLORS.primary);
  doc.setLineWidth(0.5);
  doc.line(margin, footerY - 8, margin + contentWidth, footerY - 8);

  // Box IVA
  doc.setFillColor(...COLORS.highlight);
  doc.roundedRect(margin, footerY - 4, contentWidth, 14, 2, 2, "F");
  
  doc.setFontSize(8);
  doc.setTextColor(...COLORS.muted);
  doc.setFont("helvetica", "normal");
  doc.text(
    "Tutti gli importi indicati sono al netto dell'IVA (22%). Offerta soggetta a conferma scritta.",
    pageWidth / 2,
    footerY + 4,
    { align: "center" }
  );

  // Save
  doc.save(`Proposta_${quote.quote_number}.pdf`);
};
