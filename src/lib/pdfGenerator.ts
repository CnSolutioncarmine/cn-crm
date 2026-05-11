import jsPDF from "jspdf";

interface QuoteItem {
  brand?: string;
  model: string;
  description?: string;
  image_url?: string;
  technical_specs?: string;
  product_category: string;
  quantity: number;
  monthly_fee?: number;
  list_price?: number;
  final_price?: number;
  machine_type?: string;
  machine_condition?: string;
  copy_cost_bw?: number;
  copy_cost_color?: number;
  included_copies_bw?: number;
  included_copies_color?: number;
  cpu?: string;
  ram?: string;
  storage?: string;
  os?: string;
  license_type?: string;
  license_duration_months?: number;
  users_included?: number;
  attach_brochure?: boolean;
  attach_datasheet?: boolean;
}

interface QuoteData {
  clientName: string;
  clientEmail?: string;
  clientPhone?: string;
  clientAddress?: string;
  brand: string;
  model: string;
  machineType: "mono" | "colore" | "mfp";
  condition: "nuovo" | "ricondizionato";
  machineValue: number;
  duration: number;
  monthlyFee: number;
  copyBW: number;
  copyColor: number;
  includedCopiesBW?: number;
  includedCopiesColor?: number;
  assistanceIncluded: boolean;
  assistanceType?: "full" | "partial";
  tonerIncluded: boolean;
  sla: "48h" | "24h" | "8h";
  installation: boolean;
  oldMachinePickup: boolean;
  earlyTerminationPenalty?: number;
  notes?: string;
  validDays: number;
  items?: QuoteItem[];
}

export type { QuoteData, QuoteItem };

// Palette colori premium
const COLORS = {
  primary: [15, 23, 42] as [number, number, number],      // Slate 900
  secondary: [30, 64, 175] as [number, number, number],   // Blue 700
  accent: [234, 179, 8] as [number, number, number],      // Yellow 500
  success: [22, 163, 74] as [number, number, number],     // Green 600
  text: [30, 41, 59] as [number, number, number],         // Slate 800
  muted: [100, 116, 139] as [number, number, number],     // Slate 500
  light: [241, 245, 249] as [number, number, number],     // Slate 100
  white: [255, 255, 255] as [number, number, number],
  border: [226, 232, 240] as [number, number, number],    // Slate 200
};

const formatCurrency = (value: number, addVat: boolean = true): string => {
  const formatted = new Intl.NumberFormat("it-IT", {
    style: "currency",
    currency: "EUR",
  }).format(value);
  return addVat ? `${formatted} + IVA` : formatted;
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

// Helper per caricare immagini come base64
const loadImageAsBase64 = async (url: string): Promise<string | null> => {
  try {
    const response = await fetch(url);
    const blob = await response.blob();

    // jsPDF non supporta bene WEBP: convertiamo in PNG
    if (blob.type === "image/webp") {
      const bitmap = await createImageBitmap(blob);
      const canvas = document.createElement("canvas");
      canvas.width = bitmap.width;
      canvas.height = bitmap.height;
      const ctx = canvas.getContext("2d");
      if (!ctx) return null;
      ctx.drawImage(bitmap, 0, 0);
      return canvas.toDataURL("image/png");
    }

    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result as string);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
};

const getImageFormatFromDataUrl = (dataUrl: string): "PNG" | "JPEG" => {
  const mime = dataUrl.split(",")[0]?.toLowerCase() || "";
  if (mime.includes("image/png") || mime.includes("image/webp")) return "PNG";
  return "JPEG";
};

// Helper per aggiungere una nuova pagina se necessario
const checkPageBreak = (doc: jsPDF, yPos: number, neededHeight: number, margin: number): number => {
  const pageHeight = doc.internal.pageSize.getHeight();
  if (yPos + neededHeight > pageHeight - 35) {
    doc.addPage();
    return margin + 15;
  }
  return yPos;
};

// Disegna un rettangolo con bordi arrotondati e ombra
const drawCard = (
  doc: jsPDF,
  x: number,
  y: number,
  width: number,
  height: number,
  fillColor: [number, number, number] = COLORS.white,
  hasShadow: boolean = true
) => {
  if (hasShadow) {
    // Ombra
    doc.setFillColor(200, 200, 200);
    doc.roundedRect(x + 1, y + 1, width, height, 4, 4, "F");
  }
  // Card
  doc.setFillColor(...fillColor);
  doc.roundedRect(x, y, width, height, 4, 4, "F");
};

// Disegna intestazione sezione elegante
const drawSectionHeader = (
  doc: jsPDF,
  title: string,
  x: number,
  y: number,
  width: number
) => {
  // Linea accent a sinistra
  doc.setFillColor(...COLORS.accent);
  doc.rect(x, y, 4, 18, "F");
  
  // Sfondo
  doc.setFillColor(...COLORS.primary);
  doc.rect(x + 4, y, width - 4, 18, "F");
  
  // Testo
  doc.setTextColor(...COLORS.white);
  doc.setFontSize(11);
  doc.setFont("helvetica", "bold");
  doc.text(title, x + 12, y + 12);
  
  return y + 25;
};

// Disegna riga tabella elegante
const drawTableRow = (
  doc: jsPDF,
  label: string,
  value: string,
  x: number,
  y: number,
  width: number,
  isEven: boolean,
  valueColor?: [number, number, number]
) => {
  const rowHeight = 12;
  const labelWidth = width * 0.5;
  
  if (isEven) {
    doc.setFillColor(...COLORS.light);
    doc.rect(x, y - 3, width, rowHeight, "F");
  }
  
  // Label
  doc.setFontSize(9);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(...COLORS.muted);
  doc.text(label, x + 8, y + 4);
  
  // Value
  doc.setFont("helvetica", "bold");
  doc.setTextColor(...(valueColor || COLORS.text));
  doc.text(value, x + labelWidth, y + 4);
  
  return y + rowHeight;
};

// Disegna scheda tecnica prodotto in formato elegante
const drawProductSpecs = (
  doc: jsPDF,
  item: QuoteItem,
  startY: number,
  margin: number,
  contentWidth: number
): number => {
  let yPos = startY;
  const specs: [string, string][] = [];
  
  // Raccogli specifiche in base alla categoria
  if (item.product_category === "stampante") {
    if (item.machine_type) specs.push(["Tipologia", item.machine_type === "mono" ? "Monocromatica" : item.machine_type === "colore" ? "Colore" : "Multifunzione"]);
    if (item.machine_condition) specs.push(["Condizione", item.machine_condition === "nuovo" ? "Nuovo" : "Ricondizionato"]);
    if (item.copy_cost_bw) specs.push(["Costo Copia B/N", `€ ${item.copy_cost_bw.toFixed(4)} + IVA`]);
    if (item.copy_cost_color && item.machine_type !== "mono") specs.push(["Costo Copia Colore", `€ ${item.copy_cost_color.toFixed(4)} + IVA`]);
    if (item.included_copies_bw) specs.push(["Copie B/N Incluse", `${item.included_copies_bw.toLocaleString("it-IT")}/mese`]);
    if (item.included_copies_color && item.machine_type !== "mono") specs.push(["Copie Colore Incluse", `${item.included_copies_color.toLocaleString("it-IT")}/mese`]);
  } else if (item.product_category === "computer" || item.product_category === "server_networking") {
    if (item.cpu) specs.push(["Processore", item.cpu]);
    if (item.ram) specs.push(["RAM", item.ram]);
    if (item.storage) specs.push(["Storage", item.storage]);
    if (item.os) specs.push(["Sistema Operativo", item.os]);
  } else if (item.product_category === "software") {
    if (item.license_type) specs.push(["Tipo Licenza", item.license_type]);
    if (item.license_duration_months) specs.push(["Durata Licenza", `${item.license_duration_months} mesi`]);
    if (item.users_included) specs.push(["Utenti Inclusi", String(item.users_included)]);
  }
  
  // Aggiungi specifiche tecniche custom se presenti
  if (item.technical_specs) {
    const customSpecs = item.technical_specs.split("\n").filter(line => line.includes(":"));
    customSpecs.slice(0, 6).forEach(line => {
      const [key, ...valueParts] = line.split(":");
      if (key && valueParts.length) {
        specs.push([key.trim(), valueParts.join(":").trim()]);
      }
    });
  }
  
  if (specs.length === 0) return yPos;
  
  // Header scheda tecnica
  doc.setFillColor(...COLORS.secondary);
  doc.roundedRect(margin, yPos, contentWidth, 14, 2, 2, "F");
  doc.setTextColor(...COLORS.white);
  doc.setFontSize(9);
  doc.setFont("helvetica", "bold");
  doc.text("SCHEDA TECNICA", margin + 8, yPos + 9);
  yPos += 18;
  
  // Griglia specifiche a 2 colonne
  const colWidth = contentWidth / 2 - 4;
  let col = 0;
  let rowY = yPos;
  
  specs.forEach((spec, i) => {
    const [label, value] = spec;
    const xPos = margin + (col * (colWidth + 8));
    
    if (col === 0 && i % 2 === 0) {
      doc.setFillColor(...COLORS.light);
      doc.rect(margin, rowY - 2, contentWidth, 10, "F");
    }
    
    doc.setFontSize(8);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(...COLORS.muted);
    doc.text(label + ":", xPos + 4, rowY + 4);
    
    doc.setTextColor(...COLORS.text);
    doc.setFont("helvetica", "bold");
    const valueX = xPos + 4 + doc.getTextWidth(label + ": ");
    doc.text(value, valueX, rowY + 4);
    
    col++;
    if (col >= 2) {
      col = 0;
      rowY += 12;
    }
  });
  
  if (col !== 0) rowY += 12;
  
  return rowY + 5;
};

export const generateQuotePDF = async (data: QuoteData): Promise<void> => {
  const doc = new jsPDF();
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 15;
  const contentWidth = pageWidth - margin * 2;
  let yPos = 0;

  // Generate quote number
  const quoteNumber = `PRV-${new Date().getFullYear()}-${String(Math.floor(Math.random() * 1000)).padStart(3, "0")}`;
  const today = new Date();
  const validUntil = new Date(today);
  validUntil.setDate(validUntil.getDate() + data.validDays);

  // ========== HEADER PREMIUM ==========
  // Background gradient effect con forme geometriche
  doc.setFillColor(...COLORS.primary);
  doc.rect(0, 0, pageWidth, 55, "F");
  
  // Elemento decorativo
  doc.setFillColor(30, 41, 59);
  doc.triangle(pageWidth - 80, 0, pageWidth, 0, pageWidth, 55, "F");
  
  // Accent bar
  doc.setFillColor(...COLORS.accent);
  doc.rect(0, 55, pageWidth, 4, "F");

  // Logo/Company name
  doc.setTextColor(...COLORS.white);
  doc.setFontSize(32);
  doc.setFont("helvetica", "bold");
  doc.text("ZINCONE", margin + 2, 28);
  
  doc.setTextColor(...COLORS.accent);
  doc.text("OFFICE", margin + 68, 28);

  // Tagline
  doc.setFontSize(10);
  doc.setTextColor(180, 190, 210);
  doc.setFont("helvetica", "normal");
  doc.text("Soluzioni professionali per stampa e documento", margin + 2, 42);

  // Quote info box - posizionato a destra
  const infoBoxX = pageWidth - 75;
  doc.setFillColor(...COLORS.white);
  doc.roundedRect(infoBoxX - 5, 12, 68, 35, 3, 3, "F");
  
  doc.setFontSize(8);
  doc.setTextColor(...COLORS.muted);
  doc.text("PREVENTIVO N°", infoBoxX, 22);
  
  doc.setFontSize(14);
  doc.setTextColor(...COLORS.primary);
  doc.setFont("helvetica", "bold");
  doc.text(quoteNumber, infoBoxX, 32);
  
  doc.setFontSize(9);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(...COLORS.muted);
  doc.text(formatDateShort(today), infoBoxX, 42);

  yPos = 72;

  // ========== CLIENTE E INFO ==========
  // Card cliente
  drawCard(doc, margin, yPos, contentWidth * 0.58 - 5, 50, COLORS.white);
  
  doc.setFillColor(...COLORS.secondary);
  doc.rect(margin, yPos, 4, 50, "F");
  
  doc.setFontSize(8);
  doc.setTextColor(...COLORS.muted);
  doc.setFont("helvetica", "bold");
  doc.text("CLIENTE", margin + 12, yPos + 12);
  
  doc.setFontSize(14);
  doc.setTextColor(...COLORS.text);
  doc.text(data.clientName, margin + 12, yPos + 26);
  
  doc.setFontSize(9);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(...COLORS.muted);
  if (data.clientAddress) {
    doc.text(data.clientAddress, margin + 12, yPos + 36);
  }
  if (data.clientPhone || data.clientEmail) {
    const contact = [data.clientPhone, data.clientEmail].filter(Boolean).join(" • ");
    doc.text(contact, margin + 12, yPos + 45);
  }

  // Card riepilogo a destra
  const summaryX = margin + contentWidth * 0.58 + 5;
  const summaryWidth = contentWidth * 0.42 - 5;
  drawCard(doc, summaryX, yPos, summaryWidth, 50, COLORS.light);
  
  doc.setFillColor(...COLORS.accent);
  doc.rect(summaryX, yPos, 4, 50, "F");
  
  doc.setFontSize(8);
  doc.setTextColor(...COLORS.muted);
  doc.setFont("helvetica", "bold");
  doc.text("RIEPILOGO OFFERTA", summaryX + 12, yPos + 12);
  
  doc.setFontSize(11);
  doc.setTextColor(...COLORS.text);
  doc.setFont("helvetica", "normal");
  doc.text(`Durata: ${data.duration} mesi`, summaryX + 12, yPos + 26);
  
  doc.setFontSize(18);
  doc.setTextColor(...COLORS.secondary);
  doc.setFont("helvetica", "bold");
  doc.text(formatCurrency(data.monthlyFee), summaryX + 12, yPos + 42);
  doc.setFontSize(9);
  doc.setTextColor(...COLORS.muted);
  doc.text("/mese", summaryX + 12 + doc.getTextWidth(formatCurrency(data.monthlyFee)) + 2, yPos + 42);

  yPos += 62;

  // ========== PRODOTTI ==========
  if (data.items && data.items.length > 0) {
    yPos = drawSectionHeader(doc, "PRODOTTI IN OFFERTA", margin, yPos, contentWidth);

    for (let idx = 0; idx < data.items.length; idx++) {
      const item = data.items[idx];
      yPos = checkPageBreak(doc, yPos, 120, margin);
      
      // Card prodotto
      const cardHeight = item.attach_datasheet ? 130 : 80;
      drawCard(doc, margin, yPos, contentWidth, cardHeight, COLORS.white);
      
      // Numero prodotto badge
      doc.setFillColor(...COLORS.secondary);
      doc.circle(margin + 12, yPos + 12, 8, "F");
      doc.setTextColor(...COLORS.white);
      doc.setFontSize(10);
      doc.setFont("helvetica", "bold");
      doc.text(String(idx + 1), margin + 12, yPos + 15, { align: "center" });
      
      // Nome prodotto
      doc.setFontSize(13);
      doc.setTextColor(...COLORS.text);
      doc.text(`${item.brand || ""} ${item.model}`.trim(), margin + 26, yPos + 15);
      
      // Badge categoria
      const categoryLabels: Record<string, string> = {
        stampante: "STAMPANTE",
        computer: "COMPUTER",
        server_networking: "SERVER/NETWORK",
        cancelleria: "CANCELLERIA",
        software: "SOFTWARE"
      };
      doc.setFillColor(...COLORS.light);
      doc.roundedRect(pageWidth - margin - 60, yPos + 6, 50, 12, 2, 2, "F");
      doc.setFontSize(7);
      doc.setTextColor(...COLORS.muted);
      doc.text(categoryLabels[item.product_category] || item.product_category.toUpperCase(), pageWidth - margin - 35, yPos + 14, { align: "center" });
      
      // Prezzo e quantità
      const priceText = item.monthly_fee
        ? `${formatCurrency(item.monthly_fee)} /mese`
        : formatCurrency(item.final_price || item.list_price || 0);
      doc.setFontSize(12);
      doc.setTextColor(...COLORS.success);
      doc.setFont("helvetica", "bold");
      doc.text(priceText, pageWidth - margin - 8, yPos + 30, { align: "right" });
      doc.setFontSize(8);
      doc.setTextColor(...COLORS.muted);
      doc.setFont("helvetica", "normal");
      doc.text(`Quantità: ${item.quantity}`, pageWidth - margin - 8, yPos + 38, { align: "right" });
      
      // Layout immagine + descrizione
      const imgStartY = yPos + 25;
      const imageWidth = 45;
      const imageHeight = 45;
      
      // Immagine prodotto
      if (item.image_url) {
        try {
          const imageBase64 = await loadImageAsBase64(item.image_url);
          if (imageBase64) {
            doc.setDrawColor(...COLORS.border);
            doc.setLineWidth(0.5);
            doc.roundedRect(margin + 8, imgStartY, imageWidth, imageHeight, 3, 3, "S");

            const format = getImageFormatFromDataUrl(imageBase64);
            doc.addImage(
              imageBase64,
              format,
              margin + 9,
              imgStartY + 1,
              imageWidth - 2,
              imageHeight - 2
            );
          } else {
            // Placeholder
            doc.setFillColor(...COLORS.light);
            doc.roundedRect(margin + 8, imgStartY, imageWidth, imageHeight, 3, 3, "F");
            doc.setFontSize(8);
            doc.setTextColor(...COLORS.muted);
            doc.text("Immagine", margin + 30, imgStartY + 20, { align: "center" });
            doc.text("non disponibile", margin + 30, imgStartY + 28, { align: "center" });
          }
        } catch {
          doc.setFillColor(...COLORS.light);
          doc.roundedRect(margin + 8, imgStartY, imageWidth, imageHeight, 3, 3, "F");
        }
      } else {
        doc.setFillColor(...COLORS.light);
        doc.roundedRect(margin + 8, imgStartY, imageWidth, imageHeight, 3, 3, "F");
        doc.setFontSize(8);
        doc.setTextColor(...COLORS.muted);
        doc.text("Immagine", margin + 30, imgStartY + 20, { align: "center" });
        doc.text("non disponibile", margin + 30, imgStartY + 28, { align: "center" });
      }
      
      // Descrizione
      const descX = margin + imageWidth + 18;
      const descWidth = contentWidth - imageWidth - 28 - 70;
      if (item.description) {
        doc.setFontSize(9);
        doc.setFont("helvetica", "normal");
        doc.setTextColor(...COLORS.text);
        const splitDesc = doc.splitTextToSize(item.description, descWidth);
        const maxLines = 6;
        doc.text(splitDesc.slice(0, maxLines), descX, imgStartY + 6);
      }
      
      yPos = imgStartY + imageHeight + 8;
      
      // Scheda tecnica
      if (item.attach_datasheet) {
        yPos = drawProductSpecs(doc, item, yPos, margin + 8, contentWidth - 16);
      }
      
      yPos += 10;
    }
  }

  yPos = checkPageBreak(doc, yPos, 100, margin);

  // ========== CONDIZIONI DI NOLEGGIO ==========
  yPos = drawSectionHeader(doc, "CONDIZIONI DI NOLEGGIO", margin, yPos, contentWidth);
  
  drawCard(doc, margin, yPos, contentWidth, 70, COLORS.white);
  
  let rowY = yPos + 8;
  const rentalDetails: [string, string][] = [
    ["Durata Contratto", `${data.duration} mesi`],
    ["Canone Mensile", `${formatCurrency(data.monthlyFee)} /mese + IVA`],
    ["Costo Copia B/N", `€ ${data.copyBW.toFixed(4)} + IVA`],
  ];

  if (data.machineType !== "mono") {
    rentalDetails.push(["Costo Copia Colore", `€ ${data.copyColor.toFixed(4)} + IVA`]);
  }
  if (data.includedCopiesBW && data.includedCopiesBW > 0) {
    rentalDetails.push(["Copie B/N Incluse", `${data.includedCopiesBW.toLocaleString("it-IT")}/mese`]);
  }
  if (data.machineType !== "mono" && data.includedCopiesColor && data.includedCopiesColor > 0) {
    rentalDetails.push(["Copie Colore Incluse", `${data.includedCopiesColor.toLocaleString("it-IT")}/mese`]);
  }

  rentalDetails.forEach(([label, value], i) => {
    rowY = drawTableRow(doc, label, value, margin + 5, rowY, contentWidth - 10, i % 2 === 0);
  });
  
  yPos = rowY + 15;
  yPos = checkPageBreak(doc, yPos, 100, margin);

  // ========== SERVIZI INCLUSI ==========
  yPos = drawSectionHeader(doc, "SERVIZI INCLUSI", margin, yPos, contentWidth);
  
  drawCard(doc, margin, yPos, contentWidth, 85, COLORS.white);
  
  rowY = yPos + 8;
  const services: [string, string, boolean][] = [
    ["Assistenza Tecnica", data.assistanceIncluded ? `Inclusa (${data.assistanceType === "full" ? "Full Service" : "Partial"})` : "Non inclusa", data.assistanceIncluded],
    ["Toner e Consumabili", data.tonerIncluded ? "Incluso" : "Non incluso", data.tonerIncluded],
    ["SLA Intervento", data.sla === "8h" ? "8 ore (Priority)" : data.sla === "24h" ? "24 ore" : "48 ore", true],
    ["Installazione", data.installation ? "Inclusa" : "Non inclusa", data.installation],
    ["Ritiro Macchina Usata", data.oldMachinePickup ? "Incluso" : "Non incluso", data.oldMachinePickup],
  ];

  if (data.earlyTerminationPenalty && data.earlyTerminationPenalty > 0) {
    services.push(["Penale Recesso Anticipato", formatCurrency(data.earlyTerminationPenalty), false]);
  }

  services.forEach(([label, value, isIncluded], i) => {
    const valueColor = isIncluded ? COLORS.success : COLORS.muted;
    rowY = drawTableRow(doc, label, value, margin + 5, rowY, contentWidth - 10, i % 2 === 0, valueColor);
  });
  
  yPos = rowY + 15;

  // ========== BOX TOTALE ==========
  yPos = checkPageBreak(doc, yPos, 60, margin);
  
  // Card totale con sfondo accent
  doc.setFillColor(...COLORS.accent);
  doc.roundedRect(margin, yPos, contentWidth, 45, 5, 5, "F");
  
  // Overlay per effetto
  doc.setFillColor(255, 255, 255, 0.1);
  doc.roundedRect(margin + contentWidth/2, yPos, contentWidth/2, 45, 5, 5, "F");
  
  doc.setTextColor(...COLORS.primary);
  doc.setFontSize(11);
  doc.setFont("helvetica", "bold");
  doc.text("CANONE MENSILE TOTALE + IVA", margin + 15, yPos + 18);
  
  doc.setFontSize(28);
  doc.text(formatCurrency(data.monthlyFee), margin + 15, yPos + 38);
  
  // Info validità
  doc.setFontSize(10);
  doc.setTextColor(...COLORS.primary);
  doc.setFont("helvetica", "normal");
  doc.text(`Preventivo valido fino al ${formatDate(validUntil)}`, pageWidth - margin - 10, yPos + 28, { align: "right" });
  
  yPos += 55;

  // ========== NOTE ==========
  if (data.notes) {
    yPos = checkPageBreak(doc, yPos, 50, margin);
    
    doc.setFontSize(10);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(...COLORS.text);
    doc.text("Note e Condizioni Particolari", margin, yPos);
    
    yPos += 8;
    doc.setFontSize(9);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(...COLORS.muted);
    
    const splitNotes = doc.splitTextToSize(data.notes, contentWidth);
    doc.text(splitNotes, margin, yPos);
    yPos += splitNotes.length * 5 + 10;
  }

  // ========== FOOTER SU OGNI PAGINA ==========
  const totalPages = doc.getNumberOfPages();
  for (let page = 1; page <= totalPages; page++) {
    doc.setPage(page);
    const footerY = pageHeight - 18;
    
    // Linea separatore
    doc.setDrawColor(...COLORS.border);
    doc.setLineWidth(0.5);
    doc.line(margin, footerY - 8, pageWidth - margin, footerY - 8);
    
    // Info azienda
    doc.setFontSize(7);
    doc.setTextColor(...COLORS.muted);
    doc.setFont("helvetica", "normal");
    doc.text("ZinconeOffice S.r.l. • P.IVA 00000000000 • www.zinconeoffice.it • info@zinconeoffice.it", pageWidth / 2, footerY - 2, { align: "center" });
    doc.text("Tel. +39 0XX XXXXXXX • Via Example, 123 - 00000 Città (XX)", pageWidth / 2, footerY + 4, { align: "center" });
    
    // Numero pagina
    doc.setFont("helvetica", "bold");
    doc.setTextColor(...COLORS.primary);
    doc.text(`${page} / ${totalPages}`, pageWidth - margin, footerY + 1, { align: "right" });
  }

  // Save PDF
  doc.save(`${quoteNumber}_${data.clientName.replace(/\s+/g, "_")}.pdf`);
};
