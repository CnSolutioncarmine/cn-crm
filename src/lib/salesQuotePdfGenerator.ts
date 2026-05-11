import jsPDF from "jspdf";
import type { SalesQuote } from "@/hooks/useSalesQuotes";

// Palette colori premium
const COLORS = {
  primary: [15, 23, 42] as [number, number, number],
  secondary: [30, 64, 175] as [number, number, number],
  accent: [234, 179, 8] as [number, number, number],
  success: [22, 163, 74] as [number, number, number],
  text: [30, 41, 59] as [number, number, number],
  muted: [100, 116, 139] as [number, number, number],
  light: [241, 245, 249] as [number, number, number],
  white: [255, 255, 255] as [number, number, number],
  border: [226, 232, 240] as [number, number, number],
};

const formatCurrency = (value: number): string => {
  return new Intl.NumberFormat("it-IT", {
    style: "currency",
    currency: "EUR",
  }).format(value);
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

export const generateSalesQuotePDF = async (quote: SalesQuote): Promise<void> => {
  const doc = new jsPDF();
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 15;
  const contentWidth = pageWidth - margin * 2;
  let yPos = 0;

  const today = new Date();
  const validUntil = new Date(today);
  validUntil.setDate(validUntil.getDate() + (quote.valid_days || 30));

  // ========== HEADER PREMIUM ==========
  doc.setFillColor(...COLORS.primary);
  doc.rect(0, 0, pageWidth, 55, "F");

  doc.setFillColor(30, 41, 59);
  doc.triangle(pageWidth - 80, 0, pageWidth, 0, pageWidth, 55, "F");

  doc.setFillColor(...COLORS.accent);
  doc.rect(0, 55, pageWidth, 4, "F");

  // Logo/Company name
  doc.setTextColor(...COLORS.white);
  doc.setFontSize(32);
  doc.setFont("helvetica", "bold");
  doc.text("PREVENTIVO", margin + 2, 28);

  doc.setTextColor(...COLORS.accent);
  doc.text("VENDITA", margin + 90, 28);

  // Tagline
  doc.setFontSize(10);
  doc.setTextColor(180, 190, 210);
  doc.setFont("helvetica", "normal");
  doc.text("Offerta commerciale per acquisto", margin + 2, 42);

  // Quote info box
  const infoBoxX = pageWidth - 75;
  doc.setFillColor(...COLORS.white);
  doc.roundedRect(infoBoxX - 5, 12, 68, 35, 3, 3, "F");

  doc.setFontSize(8);
  doc.setTextColor(...COLORS.muted);
  doc.text("PREVENTIVO N°", infoBoxX, 22);

  doc.setFontSize(14);
  doc.setTextColor(...COLORS.primary);
  doc.setFont("helvetica", "bold");
  doc.text(quote.quote_number, infoBoxX, 32);

  doc.setFontSize(9);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(...COLORS.muted);
  doc.text(formatDateShort(new Date(quote.created_at)), infoBoxX, 42);

  yPos = 72;

  // ========== CLIENTE E INFO ==========
  drawCard(doc, margin, yPos, contentWidth * 0.58 - 5, 50, COLORS.white);

  doc.setFillColor(...COLORS.secondary);
  doc.rect(margin, yPos, 4, 50, "F");

  doc.setFontSize(8);
  doc.setTextColor(...COLORS.muted);
  doc.setFont("helvetica", "bold");
  doc.text("CLIENTE", margin + 12, yPos + 12);

  doc.setFontSize(14);
  doc.setTextColor(...COLORS.text);
  doc.text(quote.client_name, margin + 12, yPos + 26);

  doc.setFontSize(9);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(...COLORS.muted);
  if (quote.client_address) {
    doc.text(quote.client_address, margin + 12, yPos + 36);
  }
  if (quote.client_phone || quote.client_email) {
    const contact = [quote.client_phone, quote.client_email].filter(Boolean).join(" • ");
    doc.text(contact, margin + 12, yPos + 45);
  }

  // Summary card
  const summaryX = margin + contentWidth * 0.58 + 5;
  drawCard(doc, summaryX, yPos, contentWidth * 0.42, 50, COLORS.light);

  doc.setFontSize(8);
  doc.setTextColor(...COLORS.muted);
  doc.setFont("helvetica", "bold");
  doc.text("VALIDITA'", summaryX + 8, yPos + 12);

  doc.setFontSize(11);
  doc.setTextColor(...COLORS.text);
  doc.setFont("helvetica", "normal");
  doc.text(`${quote.valid_days || 30} giorni`, summaryX + 8, yPos + 24);

  doc.setFontSize(8);
  doc.setTextColor(...COLORS.muted);
  doc.setFont("helvetica", "bold");
  doc.text("SCADE IL", summaryX + 8, yPos + 36);

  doc.setFontSize(11);
  doc.setTextColor(...COLORS.text);
  doc.setFont("helvetica", "normal");
  doc.text(formatDate(validUntil), summaryX + 8, yPos + 48);

  yPos += 60;

  // ========== DETTAGLI MACCHINA ==========
  doc.setFillColor(...COLORS.primary);
  doc.roundedRect(margin, yPos, contentWidth, 8, 2, 2, "F");
  doc.setTextColor(...COLORS.white);
  doc.setFontSize(10);
  doc.setFont("helvetica", "bold");
  doc.text("DETTAGLI PRODOTTO", margin + 8, yPos + 5.5);

  yPos += 12;

  drawCard(doc, margin, yPos, contentWidth, 45, COLORS.white);

  const machineType = quote.machine_type === "colore" ? "Colore" : quote.machine_type === "mono" ? "Monocromatica" : "MFP";
  const machineCondition = quote.machine_condition === "nuovo" ? "Nuovo" : "Ricondizionato";

  doc.setFontSize(16);
  doc.setTextColor(...COLORS.text);
  doc.setFont("helvetica", "bold");
  doc.text(`${quote.brand} ${quote.model}`, margin + 10, yPos + 15);

  doc.setFontSize(10);
  doc.setTextColor(...COLORS.muted);
  doc.setFont("helvetica", "normal");
  doc.text(`Tipo: ${machineType} | Condizione: ${machineCondition}`, margin + 10, yPos + 26);

  doc.text(`Garanzia: ${quote.warranty_months || 12} mesi`, margin + 10, yPos + 36);

  yPos += 52;

  // ========== PREZZO E SCONTI ==========
  doc.setFillColor(...COLORS.primary);
  doc.roundedRect(margin, yPos, contentWidth, 8, 2, 2, "F");
  doc.setTextColor(...COLORS.white);
  doc.setFontSize(10);
  doc.setFont("helvetica", "bold");
  doc.text("RIEPILOGO ECONOMICO", margin + 8, yPos + 5.5);

  yPos += 12;

  drawCard(doc, margin, yPos, contentWidth, 65, COLORS.white);

  let priceY = yPos + 12;

  // Prezzo di listino
  doc.setFontSize(10);
  doc.setTextColor(...COLORS.muted);
  doc.text("Prezzo di listino + IVA:", margin + 10, priceY);
  doc.setTextColor(...COLORS.text);
  doc.text(formatCurrency(Number(quote.list_price)), margin + contentWidth - 60, priceY);
  priceY += 10;

  // Sconto
  if (Number(quote.discount_percentage) > 0 || Number(quote.discount_amount) > 0) {
    doc.setTextColor(...COLORS.muted);
    doc.text(`Sconto (${quote.discount_percentage}%):`, margin + 10, priceY);
    doc.setTextColor(220, 38, 38);
    doc.text(`-${formatCurrency(Number(quote.discount_amount))}`, margin + contentWidth - 60, priceY);
    priceY += 10;
  }

  // Ritiro usato
  if (quote.old_machine_pickup && Number(quote.old_machine_value) > 0) {
    doc.setTextColor(...COLORS.muted);
    doc.text(`Ritiro usato (${quote.old_machine_brand} ${quote.old_machine_model}):`, margin + 10, priceY);
    doc.setTextColor(220, 38, 38);
    doc.text(`-${formatCurrency(Number(quote.old_machine_value))}`, margin + contentWidth - 60, priceY);
    priceY += 10;
  }

  // Linea separatrice
  priceY += 2;
  doc.setDrawColor(...COLORS.border);
  doc.line(margin + 10, priceY, margin + contentWidth - 10, priceY);
  priceY += 8;

  // Prezzo finale
  doc.setFontSize(14);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(...COLORS.primary);
  doc.text("TOTALE:", margin + 10, priceY);
  doc.setTextColor(...COLORS.success);
  doc.text(`${formatCurrency(Number(quote.final_price))} + IVA`, margin + contentWidth - 70, priceY);

  yPos += 75;

  // ========== SERVIZI INCLUSI ==========
  doc.setFillColor(...COLORS.primary);
  doc.roundedRect(margin, yPos, contentWidth, 8, 2, 2, "F");
  doc.setTextColor(...COLORS.white);
  doc.setFontSize(10);
  doc.setFont("helvetica", "bold");
  doc.text("SERVIZI INCLUSI", margin + 8, yPos + 5.5);

  yPos += 12;

  const services = [];
  if (quote.installation_included) services.push("✓ Installazione inclusa");
  if (quote.training_included) services.push("✓ Formazione inclusa");
  if (quote.old_machine_pickup) services.push("✓ Ritiro macchina usata");
  services.push(`✓ Garanzia ${quote.warranty_months || 12} mesi`);

  drawCard(doc, margin, yPos, contentWidth, services.length * 10 + 12, COLORS.white);

  doc.setFontSize(10);
  doc.setTextColor(...COLORS.text);
  doc.setFont("helvetica", "normal");

  services.forEach((service, idx) => {
    doc.text(service, margin + 10, yPos + 10 + idx * 10);
  });

  yPos += services.length * 10 + 20;

  // ========== NOTE ==========
  if (quote.notes) {
    doc.setFillColor(...COLORS.primary);
    doc.roundedRect(margin, yPos, contentWidth, 8, 2, 2, "F");
    doc.setTextColor(...COLORS.white);
    doc.setFontSize(10);
    doc.setFont("helvetica", "bold");
    doc.text("NOTE", margin + 8, yPos + 5.5);

    yPos += 12;

    const noteLines = doc.splitTextToSize(quote.notes, contentWidth - 20);
    drawCard(doc, margin, yPos, contentWidth, noteLines.length * 6 + 12, COLORS.light);

    doc.setFontSize(9);
    doc.setTextColor(...COLORS.text);
    doc.setFont("helvetica", "normal");
    doc.text(noteLines, margin + 10, yPos + 10);
  }

  // ========== FOOTER ==========
  const footerY = doc.internal.pageSize.getHeight() - 20;
  doc.setFontSize(8);
  doc.setTextColor(...COLORS.muted);
  doc.text(
    "Documento generato automaticamente. Tutti i prezzi sono IVA esclusa salvo dove diversamente indicato.",
    pageWidth / 2,
    footerY,
    { align: "center" }
  );

  // Save
  doc.save(`Preventivo_Vendita_${quote.quote_number}.pdf`);
};
