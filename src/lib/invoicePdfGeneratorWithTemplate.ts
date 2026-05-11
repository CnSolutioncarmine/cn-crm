import jsPDF from "jspdf";
import { format } from "date-fns";
import { it } from "date-fns/locale";
import { Invoice, InvoiceLine } from "@/hooks/useInvoices";
import { InvoiceTemplate } from "@/hooks/useInvoiceTemplates";
import { fetchMachineDetailsForLine, MachineDetail, CopiesSummary } from "./invoiceMachineDetailsHelper";
import defaultCompanyLogo from "@/assets/logo-cn-solution.png";

interface Client {
  id: string;
  company_name: string;
  legal_address?: string | null;
  vat_number?: string | null;
  fiscal_code?: string | null;
  pec?: string | null;
  sdi?: string | null;
  email?: string | null;
  phone?: string | null;
}

interface Company {
  name: string;
  address?: string | null;
  city?: string | null;
  postal_code?: string | null;
  province?: string | null;
  vat_number?: string | null;
  fiscal_code?: string | null;
  pec?: string | null;
  email?: string | null;
  phone?: string | null;
  logo_url?: string | null;
  iban?: string | null;
}

function hexToRgb(hex: string): [number, number, number] {
  const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
  return result
    ? [parseInt(result[1], 16), parseInt(result[2], 16), parseInt(result[3], 16)]
    : [0, 0, 0];
}

const formatCurrencyIT = (value: number): string => {
  return new Intl.NumberFormat("it-IT", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value);
};

const formatNumberIT = (num: number): string => {
  return new Intl.NumberFormat("it-IT").format(num);
};

// ========== Logo loading utilities ==========
const inferLogoFormat = (dataUrl: string): string => {
  if (dataUrl.includes("image/png")) return "PNG";
  if (dataUrl.includes("image/jpeg") || dataUrl.includes("image/jpg")) return "JPEG";
  if (dataUrl.includes("image/webp")) return "WEBP";
  return "PNG";
};

const fetchAsDataUrl = async (url: string): Promise<string> => {
  const response = await fetch(url, { mode: "cors" });
  if (!response.ok) throw new Error(`Logo fetch failed: ${response.status}`);
  const blob = await response.blob();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(reader.result as string);
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
};

const loadImageDimensions = (dataUrl: string): Promise<number> => {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img.width / img.height);
    img.onerror = () => resolve(1);
    img.src = dataUrl;
  });
};

const DEFAULT_TEMPLATE: Partial<InvoiceTemplate> = {
  layout_style: "modern",
  header_bg_color: "#003366",
  header_text_color: "#ffffff",
  header_accent_color: "#eab308",
  primary_color: "#003366",
  secondary_color: "#505064",
  text_color: "#1e1e32",
  background_color: "#ffffff",
  table_header_color: "#003366",
  table_stripe_color: "#e6edf6",
  font_family: "helvetica",
  title_font_size: 14,
  body_font_size: 7,
  show_vat_number: true,
  show_fiscal_code: true,
  show_sdi: true,
  show_pec: true,
  show_payment_terms: true,
  show_due_date: true,
  show_period_reference: true,
  show_notes: true,
  show_footer: true,
  show_company_logo: true,
  logo_position: "left",
  logo_size: "medium",
};

/**
 * Resolves machine details for a line: uses metadata if present, otherwise fetches from DB.
 */
async function resolveMachineDetails(
  line: InvoiceLine,
  invoice: Invoice
): Promise<{ machineDetails: MachineDetail[]; copiesSummary: CopiesSummary | null }> {
  const meta = line.metadata as { machineDetails?: MachineDetail[]; copiesSummary?: CopiesSummary } | null;

  if (meta?.machineDetails && meta.machineDetails.length > 0) {
    return { machineDetails: meta.machineDetails, copiesSummary: meta.copiesSummary || null };
  }

  if (
    (line.line_type === "copie_bw" || line.line_type === "copie_color") &&
    line.contract_id &&
    invoice.period_start &&
    invoice.period_end
  ) {
    const counterType = line.line_type === "copie_bw" ? "bw" : "color";
    const details = await fetchMachineDetailsForLine(
      line.contract_id,
      invoice.period_start,
      invoice.period_end,
      counterType
    );

    if (details.length > 0) {
      const totalProduced = details.reduce((sum, d) => sum + d.copiesProduced, 0);
      let includedCopies = line.included_copies ?? null;
      let excessCopies = line.excess_copies ?? null;
      let proRataNote: string | undefined;

      const { data: billingRows } = await (await import("@/integrations/supabase/client")).supabase
        .from("copy_billing_rows")
        .select("notes, copies_included, copies_excess")
        .eq("contract_id", line.contract_id)
        .eq("counter_type", counterType)
        .gte("period_from", invoice.period_start)
        .lte("period_to", invoice.period_end)
        .limit(1);

      if (billingRows && billingRows.length > 0) {
        const br = billingRows[0];
        if (includedCopies === null && br.copies_included != null) {
          includedCopies = br.copies_included;
        }
        if (excessCopies === null && br.copies_excess != null) {
          excessCopies = br.copies_excess;
        }
        if (br.notes) {
          proRataNote = br.notes;
        }
      }

      if (includedCopies === null) includedCopies = 0;
      if (excessCopies === null) excessCopies = Math.max(0, totalProduced - includedCopies);

      return {
        machineDetails: details,
        copiesSummary: {
          totalProduced,
          included: includedCopies,
          excess: excessCopies,
          proRataNote,
        },
      };
    }
  }

  return { machineDetails: [], copiesSummary: null };
}

const CONDIZIONI_GENERALI = [
  "1. Non si accettano reclami trascorsi 8 giorni da ricevimento di quanto fornito;",
  "2. La merce viaggia a rischio e pericolo del Cliente, anche se convenuta franco a destino;",
  "3. Salvo patto espresso, tutti i prezzi si intendono franco sede della Ditta fornitrice;",
  "4. In caso di ritardo nel pagamento decorreranno gli interessi commerciali ex D. Lgs. 231/2002 e successive modifiche;",
  "5. Per qualsiasi controversia e' competente l'autorita' giudiziaria del foro di Napoli;",
  "6. I pagamenti a rimessa diretta si devono intendere nel termine massimo di 30 gg. dalla data della fattura;",
  "7. Non si accettano sconti ed arrotondamenti non autorizzati;",
  "8. Con la firma del presente documento si intendono approvate tutte le Condizioni di Vendita sopra riportate.",
];

export const generateInvoicePDFWithTemplate = async (
  invoice: Invoice,
  lines: InvoiceLine[],
  client: Client,
  company?: Company | null,
  template?: InvoiceTemplate | null,
  options?: { previewMode?: boolean }
): Promise<void | Blob> => {
  const t = { ...DEFAULT_TEMPLATE, ...template };
  const doc = new jsPDF();
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginLeft = 12;
  const marginRight = 12;
  const contentWidth = pageWidth - marginLeft - marginRight;
  let yPos = 10;

  const textColor = hexToRgb(t.text_color || "#1e1e32");
  const secondary = hexToRgb(t.secondary_color || "#505064");
  const tableHeader = hexToRgb(t.table_header_color || "#003366");
  const tableStripe = hexToRgb(t.table_stripe_color || "#e6edf6");
  const primary = hexToRgb(t.primary_color || "#003366");
  const headerBg = hexToRgb(t.header_bg_color || "#003366");
  const headerText = hexToRgb(t.header_text_color || "#ffffff");
  const white: [number, number, number] = [255, 255, 255];
  const black: [number, number, number] = [0, 0, 0];

  const fontFamily = t.font_family || "helvetica";
  const bodySize = t.body_font_size || 7;

  const drawHLine = (y: number, x1?: number, x2?: number) => {
    doc.setDrawColor(...primary);
    doc.setLineWidth(0.3);
    doc.line(x1 ?? marginLeft, y, x2 ?? (pageWidth - marginRight), y);
  };

  const checkPageBreak = (needed: number) => {
    if (yPos + needed > pageHeight - 40) {
      doc.addPage();
      yPos = 15;
    }
  };

  // ========== LOAD LOGO ==========
  let logoImage: string | null = null;
  let logoImageFormat = "PNG";
  let logoAspectRatio = 1;

  const tryLoadLogo = async (url?: string | null) => {
    if (!url) return false;
    try {
      logoImage = await fetchAsDataUrl(url);
      logoImageFormat = inferLogoFormat(logoImage);
      if (logoImage) {
        logoAspectRatio = await loadImageDimensions(logoImage);
      }
      return !!(logoImage && logoImageFormat);
    } catch {
      return false;
    }
  };

  if (t.show_company_logo) {
    const loadedCompanyLogo = await tryLoadLogo(company?.logo_url);
    if (!loadedCompanyLogo) {
      await tryLoadLogo(defaultCompanyLogo);
    }
  }

  // ========== HEADER ==========
  const logoMaxH = 18;

  if (logoImage && t.show_company_logo) {
    const logoW = logoMaxH * logoAspectRatio;
    doc.addImage(logoImage, logoImageFormat, marginLeft, yPos, logoW, logoMaxH);
  }

  const companyName = company?.name || "CN SOLUTION S.R.L.";
  const companyIban = (company as any)?.bank_iban || (company as any)?.iban || null;
  const companyBankName = (company as any)?.bank_name || null;

  // Company details below logo
  let companyY = yPos + logoMaxH + 3;
  doc.setCharSpace(0);
  doc.setFontSize(8);
  doc.setFont(fontFamily, "bold");
  doc.setTextColor(...primary);
  doc.text(companyName, marginLeft, companyY);
  companyY += 3.5;

  doc.setFontSize(bodySize);
  doc.setFont(fontFamily, "normal");
  doc.setTextColor(...secondary);

  const companyAddress = [company?.address, company?.postal_code, company?.city, company?.province].filter(Boolean).join(" ");
  if (companyAddress) {
    doc.setCharSpace(0);
    doc.text(companyAddress, marginLeft, companyY);
    companyY += 3;
  }
  if (company?.vat_number && t.show_vat_number) {
    doc.setCharSpace(0);
    doc.text("P.IVA: " + company.vat_number + (company?.fiscal_code && t.show_fiscal_code ? "  |  C.F.: " + company.fiscal_code : ""), marginLeft, companyY);
    companyY += 3;
  }
  if (company?.email) {
    doc.setCharSpace(0);
    doc.text("Email: " + company.email + (company?.phone ? "  |  Tel: " + company.phone : ""), marginLeft, companyY);
    companyY += 3;
  }
  if (company?.pec && t.show_pec) {
    doc.setCharSpace(0);
    doc.text("PEC: " + company.pec, marginLeft, companyY);
    companyY += 3;
  }
  if (companyIban) {
    doc.setCharSpace(0);
    doc.text("IBAN: " + companyIban, marginLeft, companyY);
    companyY += 3;
  }

  // ========== Destinatario box - dynamic height ==========
  const destBoxX = pageWidth / 2 + 10;
  const destBoxW = pageWidth - marginRight - destBoxX;

  let tempDestY = yPos + 17;
  if (client.legal_address) {
    const addrLines = doc.splitTextToSize(String(client.legal_address), destBoxW - 6);
    tempDestY += addrLines.length * 3.5;
  }
  if (client.vat_number && t.show_vat_number) tempDestY += 3.5;
  if (client.fiscal_code && t.show_fiscal_code) tempDestY += 3.5;
  if (client.pec && t.show_pec) tempDestY += 3.5;
  if (client.sdi && t.show_sdi) tempDestY += 3.5;
  if ((client as any).email) tempDestY += 3.5;
  if ((client as any).phone) tempDestY += 3.5;
  const destBoxH = Math.max(35, tempDestY - yPos + 4);

  doc.setDrawColor(...primary);
  doc.setLineWidth(0.5);
  doc.rect(destBoxX, yPos, destBoxW, destBoxH);

  doc.setFontSize(bodySize);
  doc.setFont(fontFamily, "bold");
  doc.setTextColor(...primary);
  doc.setCharSpace(0);
  doc.text("Destinatario", destBoxX + 3, yPos + 5);

  doc.setFontSize(10);
  doc.setFont(fontFamily, "bold");
  doc.setTextColor(...textColor);
  doc.setCharSpace(0);
  doc.text(client.company_name, destBoxX + 3, yPos + 12);

  doc.setFontSize(bodySize);
  doc.setFont(fontFamily, "normal");
  let destY = yPos + 17;
  if (client.legal_address) {
    doc.setCharSpace(0);
    const addrLines = doc.splitTextToSize(String(client.legal_address), destBoxW - 6);
    doc.text(addrLines, destBoxX + 3, destY);
    destY += addrLines.length * 3.5;
  }
  if (client.vat_number && t.show_vat_number) {
    doc.setCharSpace(0);
    doc.text("P.IVA: " + client.vat_number, destBoxX + 3, destY);
    destY += 3.5;
  }
  if (client.fiscal_code && t.show_fiscal_code) {
    doc.setCharSpace(0);
    doc.text("C.F.: " + client.fiscal_code, destBoxX + 3, destY);
    destY += 3.5;
  }
  if (client.pec && t.show_pec) {
    doc.setCharSpace(0);
    doc.text("PEC: " + client.pec, destBoxX + 3, destY);
    destY += 3.5;
  }
  if (client.sdi && t.show_sdi) {
    doc.setCharSpace(0);
    doc.text("SDI: " + client.sdi, destBoxX + 3, destY);
    destY += 3.5;
  }
  if ((client as any).email) {
    doc.setCharSpace(0);
    doc.text("Email: " + (client as any).email, destBoxX + 3, destY);
    destY += 3.5;
  }
  if ((client as any).phone) {
    doc.setCharSpace(0);
    doc.text("Tel: " + (client as any).phone, destBoxX + 3, destY);
    destY += 3.5;
  }

  yPos = Math.max(companyY, yPos + destBoxH + 3) + 4;
  drawHLine(yPos);
  yPos += 2;

  // ========== INVOICE TITLE ==========
  doc.setFillColor(...headerBg);
  doc.rect(marginLeft, yPos, contentWidth, 8, "F");
  doc.setFontSize(9);
  doc.setFont(fontFamily, "bold");
  doc.setTextColor(...headerText);
  doc.setCharSpace(0);
  doc.text("Fattura Immediata n. " + invoice.invoice_number + " del " + format(new Date(invoice.invoice_date), "dd/MM/yyyy"), marginLeft + 3, yPos + 5.5);
  doc.text("Pagina: 1", pageWidth - marginRight - 20, yPos + 5.5);
  yPos += 12;

  // ========== TABLE HEADER ==========
  const colDef = {
    codArt: { x: marginLeft, w: 28 },
    desc: { x: marginLeft + 28, w: contentWidth - 28 - 15 - 18 - 22 - 18 - 28 },
    ump: { x: 0, w: 15 },
    qta: { x: 0, w: 18 },
    prezzo: { x: 0, w: 22 },
    sconti: { x: 0, w: 18 },
    importo: { x: 0, w: 28 },
  };
  colDef.desc.x = colDef.codArt.x + colDef.codArt.w;
  colDef.ump.x = colDef.desc.x + colDef.desc.w;
  colDef.qta.x = colDef.ump.x + colDef.ump.w;
  colDef.prezzo.x = colDef.qta.x + colDef.qta.w;
  colDef.sconti.x = colDef.prezzo.x + colDef.prezzo.w;
  colDef.importo.x = colDef.sconti.x + colDef.sconti.w;

  doc.setFillColor(...tableHeader);
  doc.rect(marginLeft, yPos, contentWidth, 7, "F");
  doc.setFontSize(bodySize);
  doc.setFont(fontFamily, "bold");
  doc.setTextColor(...white);
  doc.setCharSpace(0);

  doc.text("Cod.Articolo", colDef.codArt.x + 2, yPos + 5);
  doc.text("Descrizione", colDef.desc.x + 2, yPos + 5);
  doc.text("UMP", colDef.ump.x + 2, yPos + 5);
  doc.text("Qta", colDef.qta.x + colDef.qta.w - 2, yPos + 5, { align: "right" });
  doc.text("Prezzo", colDef.prezzo.x + colDef.prezzo.w - 2, yPos + 5, { align: "right" });
  doc.text("Sconti", colDef.sconti.x + colDef.sconti.w - 2, yPos + 5, { align: "right" });
  doc.text("Importo", colDef.importo.x + colDef.importo.w - 2, yPos + 5, { align: "right" });

  yPos += 9;

  // ========== TABLE ROWS ==========
  const lineTypeCodes: Record<string, string> = {
    canone: "NOLEGGIO",
    copie_bw: "COPIE_BN",
    copie_color: "COPIE_COL",
    intervento: "INTERV",
    materiale: "MATER",
    prodotto: "PRODOTTO",
    altro: "ALTRO",
  };

  const resolvedDetails = await Promise.all(
    lines.map((line) => resolveMachineDetails(line, invoice))
  );

  lines.forEach((line, index) => {
    const descText = String(line.description || "");
    const descLines = doc.splitTextToSize(descText, colDef.desc.w - 4);
    const rowHeight = Math.max(7, descLines.length * 3.5 + 3);
    checkPageBreak(rowHeight + 30);

    if (index % 2 === 0) {
      doc.setFillColor(...tableStripe);
      doc.rect(marginLeft, yPos, contentWidth, rowHeight, "F");
    }

    doc.setFontSize(bodySize);
    doc.setFont(fontFamily, "normal");
    doc.setTextColor(...textColor);
    doc.setCharSpace(0);

    doc.setFont(fontFamily, "bold");
    doc.setTextColor(...primary);
    doc.text(lineTypeCodes[line.line_type] || "ALTRO", colDef.codArt.x + 2, yPos + 4.5);

    doc.setFont(fontFamily, "normal");
    doc.setTextColor(...textColor);
    let textY = yPos + 4.5;
    descLines.forEach((dl: string) => {
      doc.setCharSpace(0);
      doc.text(String(dl), colDef.desc.x + 2, textY);
      textY += 3.5;
    });

    const ump = line.line_type === "canone" ? "CP" : line.line_type.startsWith("copie") ? "CP" : "NR";
    doc.setCharSpace(0);
    doc.text(ump, colDef.ump.x + 2, yPos + 4.5);
    doc.text(formatNumberIT(line.quantity), colDef.qta.x + colDef.qta.w - 2, yPos + 4.5, { align: "right" });
    doc.text(formatCurrencyIT(line.unit_price), colDef.prezzo.x + colDef.prezzo.w - 2, yPos + 4.5, { align: "right" });
    if (line.discount_percent > 0) {
      doc.text(line.discount_percent + "%", colDef.sconti.x + colDef.sconti.w - 2, yPos + 4.5, { align: "right" });
    }
    doc.setFont(fontFamily, "bold");
    doc.setTextColor(...primary);
    doc.text(formatCurrencyIT(line.line_total), colDef.importo.x + colDef.importo.w - 2, yPos + 4.5, { align: "right" });

    yPos += rowHeight;

    // ========== Machine Details ==========
    const { machineDetails, copiesSummary } = resolvedDetails[index];
    if (machineDetails.length > 0) {
      checkPageBreak(machineDetails.length * 4 + 12);

      doc.setFontSize(6.5);
      doc.setFont(fontFamily, "bold");
      doc.setTextColor(...primary);
      doc.setCharSpace(0);
      doc.text("Dettaglio macchine:", marginLeft + 4, yPos + 3.5);
      yPos += 4;

      doc.setFont(fontFamily, "normal");
      doc.setTextColor(...textColor);
      doc.setCharSpace(0);
      for (const md of machineDetails) {
        const brand = String(md.brand || "");
        const model = String(md.model || "");
        const serial = String(md.serialNumber || "");
        let mdText = brand + " " + model + " - Matr. " + serial + ": ";
        if (md.startReading != null && md.endReading != null) {
          mdText += "Inizio " + formatNumberIT(md.startReading) + " -> Fine " + formatNumberIT(md.endReading) + " = " + formatNumberIT(md.copiesProduced) + " copie";
        } else {
          mdText += formatNumberIT(md.copiesProduced) + " copie";
        }
        doc.setCharSpace(0);
        const mdLines = doc.splitTextToSize(String(mdText), contentWidth - 14);
        doc.text(mdLines, marginLeft + 6, yPos + 3.5);
        yPos += mdLines.length * 3.5 + 0.5;
      }

      if (copiesSummary) {
        doc.setFont(fontFamily, "bold");
        doc.setTextColor(...primary);
        doc.setCharSpace(0);
        const isProRata = !!copiesSummary.proRataNote;
        const includeLabel = isProRata ? "Incluse (pro-rata)" : "Incluse";
        const summaryText = "Totale prodotte: " + formatNumberIT(copiesSummary.totalProduced) + " | " + includeLabel + ": " + formatNumberIT(copiesSummary.included) + " | Eccedenti: " + formatNumberIT(copiesSummary.excess);
        const summaryLines = doc.splitTextToSize(String(summaryText), contentWidth - 14);
        doc.text(summaryLines, marginLeft + 6, yPos + 3.5);
        yPos += summaryLines.length * 3.5 + 0.5;

        if (copiesSummary.proRataNote) {
          doc.setFont(fontFamily, "italic");
          doc.setFontSize(6);
          doc.setTextColor(...secondary);
          doc.setCharSpace(0);
          const noteLines = doc.splitTextToSize(String(copiesSummary.proRataNote), contentWidth - 12);
          doc.text(noteLines, marginLeft + 6, yPos + 3);
          yPos += noteLines.length * 3 + 1;
        }
      }
      yPos += 2;
    }

    drawHLine(yPos);
  });

  yPos += 6;
  checkPageBreak(60);

  // ========== TOTALS ==========
  const totalsX = pageWidth - marginRight - 70;

  drawHLine(yPos, totalsX, pageWidth - marginRight);
  yPos += 2;

  doc.setFontSize(8);
  doc.setFont(fontFamily, "normal");
  doc.setTextColor(...textColor);
  doc.setCharSpace(0);

  doc.text("Totale imponibile:", totalsX, yPos + 4);
  doc.text("EUR " + formatCurrencyIT(invoice.subtotal), pageWidth - marginRight - 2, yPos + 4, { align: "right" });
  yPos += 6;

  doc.text("IVA " + invoice.vat_rate + "%:", totalsX, yPos + 4);
  doc.text("EUR " + formatCurrencyIT(invoice.vat_amount), pageWidth - marginRight - 2, yPos + 4, { align: "right" });
  yPos += 6;

  drawHLine(yPos, totalsX, pageWidth - marginRight);
  yPos += 2;

  doc.setFontSize(10);
  doc.setFont(fontFamily, "bold");
  doc.setTextColor(...primary);
  doc.setCharSpace(0);
  doc.text("TOTALE DOCUMENTO:", totalsX, yPos + 5);
  doc.text("EUR " + formatCurrencyIT(invoice.total_amount), pageWidth - marginRight - 2, yPos + 5, { align: "right" });
  yPos += 10;

  // ========== VAT SUMMARY TABLE ==========
  checkPageBreak(20);
  doc.setFillColor(...tableHeader);
  doc.rect(marginLeft, yPos, contentWidth, 6, "F");
  doc.setFontSize(6.5);
  doc.setFont(fontFamily, "bold");
  doc.setTextColor(...white);
  doc.setCharSpace(0);

  const vatColW = contentWidth / 5;
  doc.text("C.IVA", marginLeft + 2, yPos + 4.2);
  doc.text("Imponibile", marginLeft + vatColW + 2, yPos + 4.2);
  doc.text("Al.IVA", marginLeft + vatColW * 2 + 2, yPos + 4.2);
  doc.text("Imposta", marginLeft + vatColW * 3 + 2, yPos + 4.2);
  doc.text("Totale documento", marginLeft + vatColW * 4 + 2, yPos + 4.2);
  yPos += 6;

  doc.setFillColor(...tableStripe);
  doc.rect(marginLeft, yPos, contentWidth, 6, "F");
  doc.setFontSize(6.5);
  doc.setFont(fontFamily, "normal");
  doc.setTextColor(...textColor);
  doc.setCharSpace(0);

  doc.text(invoice.vat_rate + "%", marginLeft + 2, yPos + 4.2);
  doc.text("EUR " + formatCurrencyIT(invoice.subtotal), marginLeft + vatColW + 2, yPos + 4.2);
  doc.text(invoice.vat_rate + "%", marginLeft + vatColW * 2 + 2, yPos + 4.2);
  doc.text("EUR " + formatCurrencyIT(invoice.vat_amount), marginLeft + vatColW * 3 + 2, yPos + 4.2);
  doc.text("EUR " + formatCurrencyIT(invoice.total_amount), marginLeft + vatColW * 4 + 2, yPos + 4.2);
  yPos += 8;

  // ========== SCADENZE + PAGAMENTO ==========
  drawHLine(yPos);
  yPos += 3;
  doc.setFontSize(bodySize);
  doc.setFont(fontFamily, "bold");
  doc.setTextColor(...primary);
  doc.setCharSpace(0);
  doc.text("Scadenze:", marginLeft, yPos + 3);
  doc.setFont(fontFamily, "normal");
  doc.setTextColor(...textColor);
  doc.text(
    format(new Date(invoice.due_date), "dd/MM/yyyy") + " - EUR " + formatCurrencyIT(invoice.total_amount),
    marginLeft + 25,
    yPos + 3
  );
  yPos += 6;

  // Payment method
  doc.setFont(fontFamily, "bold");
  doc.setTextColor(...primary);
  doc.setCharSpace(0);
  const paymentMethod = (invoice as any).payment_method || "BONIFICO BANCARIO";
  doc.text("Pagamento:", marginLeft, yPos + 3);
  doc.setFont(fontFamily, "normal");
  doc.setTextColor(...textColor);
  doc.text(paymentMethod, marginLeft + 25, yPos + 3);
  yPos += 5;

  if (companyBankName || companyIban) {
    doc.setCharSpace(0);
    let bankText = "";
    if (companyBankName) bankText += "Banca: " + companyBankName;
    if (companyIban) bankText += (bankText ? "  |  " : "") + "IBAN: " + companyIban;
    doc.text(bankText, marginLeft + 25, yPos + 3);
    yPos += 5;
  }
  yPos += 3;

  // ========== CUSTOM CONTENT ==========
  if (t.payment_instructions) {
    checkPageBreak(15);
    doc.setFontSize(bodySize);
    doc.setFont(fontFamily, "bold");
    doc.setTextColor(...primary);
    doc.setCharSpace(0);
    doc.text("MODALITA' DI PAGAMENTO:", marginLeft, yPos + 3);
    doc.setFont(fontFamily, "normal");
    doc.setTextColor(...textColor);
    const instrLines = doc.splitTextToSize(String(t.payment_instructions), contentWidth - 10);
    doc.text(instrLines, marginLeft, yPos + 7);
    yPos += 8 + instrLines.length * 3;
  }

  if (t.show_notes && invoice.notes) {
    checkPageBreak(15);
    doc.setFontSize(bodySize);
    doc.setFont(fontFamily, "bold");
    doc.setTextColor(...primary);
    doc.setCharSpace(0);
    doc.text("NOTE:", marginLeft, yPos + 3);
    doc.setFont(fontFamily, "normal");
    doc.setTextColor(...textColor);
    doc.setCharSpace(0);
    const noteLines = doc.splitTextToSize(String(invoice.notes), contentWidth - 10);
    doc.text(noteLines, marginLeft, yPos + 7);
    yPos += 8 + noteLines.length * 3;
  }

  // ========== CONDIZIONI GENERALI DI VENDITA ==========
  checkPageBreak(40);
  drawHLine(yPos);
  yPos += 3;
  doc.setFontSize(7);
  doc.setFont(fontFamily, "bold");
  doc.setTextColor(...primary);
  doc.setCharSpace(0);
  doc.text("CONDIZIONI GENERALI DI VENDITA", marginLeft, yPos + 3);
  yPos += 5;

  doc.setFontSize(6);
  doc.setFont(fontFamily, "normal");
  doc.setTextColor(...secondary);
  for (const clause of CONDIZIONI_GENERALI) {
    doc.setCharSpace(0);
    const clauseLines = doc.splitTextToSize(String(clause), contentWidth - 4);
    checkPageBreak(clauseLines.length * 2.8 + 1);
    doc.text(clauseLines, marginLeft + 2, yPos + 2.5);
    yPos += clauseLines.length * 2.8 + 0.5;
  }
  yPos += 4;

  // ========== FIRMA PER ACCETTAZIONE ==========
  checkPageBreak(18);
  drawHLine(yPos);
  yPos += 4;
  doc.setFontSize(7);
  doc.setFont(fontFamily, "normal");
  doc.setTextColor(...textColor);
  doc.setCharSpace(0);
  doc.text("Data trasporto/ritiro: " + format(new Date(invoice.invoice_date), "dd/MM/yyyy"), marginLeft, yPos + 3);
  doc.text("Firma destinatario per accettazione: ___________________________________", pageWidth / 2 - 10, yPos + 3);
  yPos += 12;

  if (t.terms_and_conditions) {
    checkPageBreak(15);
    drawHLine(yPos);
    yPos += 3;
    doc.setFontSize(6);
    doc.setFont(fontFamily, "normal");
    doc.setTextColor(...secondary);
    doc.setCharSpace(0);
    const termsLines = doc.splitTextToSize(String(t.terms_and_conditions), contentWidth);
    doc.text(termsLines, marginLeft, yPos + 3);
    yPos += termsLines.length * 3 + 4;
  }

  // Payment status
  if (invoice.status === "pagata" && invoice.payment_date) {
    checkPageBreak(12);
    doc.setFillColor(220, 252, 231);
    doc.rect(marginLeft, yPos, contentWidth, 10, "F");
    doc.setFontSize(9);
    doc.setFont(fontFamily, "bold");
    doc.setTextColor(22, 163, 74);
    doc.setCharSpace(0);
    doc.text("PAGATO", marginLeft + 4, yPos + 7);
    doc.setFontSize(bodySize);
    doc.setFont(fontFamily, "normal");
    doc.setTextColor(...textColor);
    doc.text("Data: " + format(new Date(invoice.payment_date), "dd/MM/yyyy"), marginLeft + 30, yPos + 7);
    yPos += 14;
  }

  // ========== FOOTER ==========
  if (t.show_footer) {
    const footerY = pageHeight - 12;
    drawHLine(footerY - 4);
    doc.setFontSize(6);
    doc.setTextColor(...secondary);
    doc.setFont(fontFamily, "normal");
    doc.setCharSpace(0);
    const footerContent = t.footer_text || [company?.email, company?.phone, company?.pec].filter(Boolean).join(" - ");
    doc.text(String(footerContent), pageWidth / 2, footerY, { align: "center" });
    doc.text("Pagina 1 di " + doc.getNumberOfPages(), pageWidth - marginRight, footerY, { align: "right" });
  }

  if (options?.previewMode) {
    return doc.output("blob");
  }
  doc.save("Fattura_" + invoice.invoice_number.replace(/\//g, "-") + ".pdf");
};

export default generateInvoicePDFWithTemplate;
