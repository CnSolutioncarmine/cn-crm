import jsPDF from "jspdf";
import { format } from "date-fns";
import { it } from "date-fns/locale";
import type { Contract } from "@/hooks/useContracts";
import { getEnabledClausesByCategory, type SavedClauseState, type ContractClausesData } from "@/lib/contractClausesConfig";
import { getClausesForPdf, type DefaultClause } from "@/hooks/useContractClauses";
import { supabase } from "@/integrations/supabase/client";
import defaultCompanyLogo from "@/assets/logo-cn-solution.png";

interface ExtendedClientData {
  id: string;
  company_name: string;
  legal_address?: string | null;
  installation_address?: string | null;
  vat_number?: string | null;
  fiscal_code?: string | null;
}

interface ExtendedMachineData {
  id: string;
  brand: string;
  model: string;
  serial_number: string;
  installation_address?: string | null;
  machine_type?: "mono" | "color" | "multifunzione" | string;
}

export interface PriceTierForPdf {
  from_copies: number;
  to_copies: number | null;
  price_per_copy: number;
}

export interface CounterGroupForPdf {
  id: string;
  name: string;
  counter_type: "bw" | "color";
  billing_frequency: string;
  processing_frequency: string;
  priceTiers?: PriceTierForPdf[];
  machine_id?: string | null;
  machine_label?: string; // e.g. "EPSON WF-C869R"
  page_format?: "a4" | "a5";
}

export interface InstallationReadingForPdf {
  counter_bw: number;
  counter_color: number;
  reading_date: string;
}

export interface MachineAccessoryForPdf {
  code: string | null;
  description: string | null;
  category: string;
  serial_number: string | null;
}

export interface ContractMachineForPdf {
  id: string;
  machine_id: string;
  is_primary: boolean;
  location_address?: string | null;
  machine?: {
    id: string;
    brand: string;
    model: string;
    serial_number: string;
    machine_type?: "mono" | "color" | "multifunzione" | string;
    installation_address?: string | null;
    installation_city?: string | null;
  };
  // Installation reading for this specific machine
  installationReading?: {
    counter_bw: number;
    counter_color: number;
    reading_date: string;
  } | null;
  // Accessories installed on this machine
  accessories?: MachineAccessoryForPdf[];
}

export interface ContractPdfData {
  contract: Omit<Contract, "client" | "machine"> & {
    client?: ExtendedClientData | null;
    machine?: ExtendedMachineData | null;
  };
  companyInfo?: {
    name: string;
    address: string;
    phone: string;
    email: string;
    capitaleSociale: string;
    logo_url?: string | null;
  };
  counterGroups?: CounterGroupForPdf[];
  installationReading?: InstallationReadingForPdf | null;
  contractMachines?: ContractMachineForPdf[];
  portalCredentials?: {
    customerCode: string;
    vatNumber: string;
    portalUrl: string;
  };
}

const DEFAULT_COMPANY_INFO = {
  name: "CN SOLUTION S.R.L.",
  address: "Viale della resistenza 227 - Napoli (NA)",
  phone: "Tel. 081.18 499 499",
  email: "info@cnsolution.it",
  capitaleSociale: "Euro 4.500 interamente versato",
  logo_url: null as string | null,
};

const BILLING_FREQUENCY_LABELS: Record<string, string> = {
  mensile: "Mensile",
  trimestrale: "Trimestrale",
  semestrale: "Semestrale",
  annuale: "Annuale",
  biennale: "Biennale",
  quinquennale: "Quinquennale",
};

// Typography constants for consistent styling
const FONT_SIZE = {
  title: 14,
  sectionTitle: 10,
  body: 8,
  small: 7,
  tiny: 6,
};

const COLORS = {
  primary: { r: 0, g: 51, b: 102 },
  text: { r: 30, g: 30, b: 30 },
  muted: { r: 100, g: 100, b: 100 },
  white: { r: 255, g: 255, b: 255 },
  lightBg: { r: 248, g: 248, b: 248 },
  border: { r: 200, g: 200, b: 200 },
};

export async function generateRentalContractPdf(data: ContractPdfData): Promise<jsPDF> {
  const { contract, companyInfo = DEFAULT_COMPANY_INFO, counterGroups = [] } = data;

  const bwCounterGroup = counterGroups.find((g) => g.counter_type === "bw");
  const colorCounterGroup = counterGroups.find((g) => g.counter_type === "color");
  const copiesBillingFrequencyMono =
    bwCounterGroup?.billing_frequency || contract.copies_billing_frequency_mono || "mensile";
  const copiesBillingFrequencyColor =
    colorCounterGroup?.billing_frequency || contract.copies_billing_frequency_color || "mensile";

  // Billing frequency multipliers (monthly base to period)
  const BILLING_FREQUENCY_MULTIPLIER: Record<string, number> = {
    mensile: 1,
    trimestrale: 3,
    semestrale: 6,
    annuale: 12,
    biennale: 24,
    quinquennale: 60,
  };

  const getIncludedCopiesAndCosts = (
    group: CounterGroupForPdf | undefined,
    fallbackIncluded: number,
    fallbackCost: number,
    billingFrequency: string
  ) => {
    if (group?.priceTiers && group.priceTiers.length > 0) {
      const includedTier = group.priceTiers.find((t) => t.price_per_copy === 0);
      const includedCopies = includedTier?.to_copies || 0;
      const extraTier = group.priceTiers.find((t) => t.price_per_copy > 0);
      const extraCost = extraTier?.price_per_copy || fallbackCost;
      return { includedCopies, extraCost };
    }
    // Scale monthly fallback by billing frequency multiplier
    const multiplier = BILLING_FREQUENCY_MULTIPLIER[billingFrequency] || 1;
    const scaledIncluded = fallbackIncluded * multiplier;
    return { includedCopies: scaledIncluded, extraCost: fallbackCost };
  };

  const bwData = getIncludedCopiesAndCosts(
    bwCounterGroup,
    contract.included_copies_bw || 0,
    contract.extra_copy_cost_bw || 0.01,
    copiesBillingFrequencyMono
  );
  const colorData = getIncludedCopiesAndCosts(
    colorCounterGroup,
    contract.included_copies_color || 0,
    contract.extra_copy_cost_color || 0.08,
    copiesBillingFrequencyColor
  );

  const doc = new jsPDF();
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginLeft = 15;
  const marginRight = 15;
  const contentWidth = pageWidth - marginLeft - marginRight;
  const marginTop = 15;
  const marginBottom = 50; // Extra space for signature box on all pages
  const marginBottomFirstPage = 50; // Same margin for first page
  let y = marginTop;
  let isFirstPage = true; // Track if we're on first page

  // Pre-load logo (robust fallback to bundled default logo)
  let logoImage: string | null = null;
  let logoImageFormat: "PNG" | "JPEG" | null = null;
  let logoAspectRatio: number = 2; // Default fallback

  const inferLogoFormat = (dataUrl: string | null): "PNG" | "JPEG" | null => {
    if (!dataUrl) return null;
    if (dataUrl.startsWith("data:image/jpeg") || dataUrl.startsWith("data:image/jpg")) return "JPEG";
    if (dataUrl.startsWith("data:image/png")) return "PNG";
    return "PNG";
  };

  const fetchAsDataUrl = async (url: string): Promise<string> => {
    const response = await fetch(url, { mode: "cors" });
    if (!response.ok) throw new Error(`Logo fetch failed: ${response.status}`);
    const blob = await response.blob();
    return await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error("Logo FileReader failed"));
      reader.onloadend = () => resolve(reader.result as string);
      reader.readAsDataURL(blob);
    });
  };

  const loadImageDimensions = (dataUrl: string): Promise<number> => {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => resolve(img.width / img.height || 2);
      img.onerror = () => resolve(2);
      img.src = dataUrl;
    });
  };

  const tryLoadLogo = async (url?: string | null) => {
    if (!url) return false;
    try {
      logoImage = await fetchAsDataUrl(url);
      logoImageFormat = inferLogoFormat(logoImage);
      if (logoImage) {
        logoAspectRatio = await loadImageDimensions(logoImage);
      }
      return !!(logoImage && logoImageFormat);
    } catch (error) {
      console.warn("[PDF] Logo load failed, fallback will be used", { url, error });
      return false;
    }
  };

  // 1) Try company-provided logo_url
  const loadedCompanyLogo = await tryLoadLogo(companyInfo.logo_url);
  // 2) Fallback to bundled default logo (so the PDF always has a logo)
  if (!loadedCompanyLogo) {
    await tryLoadLogo(defaultCompanyLogo);
  }

  // Helper to sanitize text for PDF (replace problematic unicode chars)
  const sanitizeForPdf = (text: string): string => {
    return text
      .replace(/→/g, " - ")
      .replace(/←/g, " - ")
      .replace(/€/g, "Euro ")
      .replace(/ª/g, "a")
      .replace(/º/g, "o")
      .replace(/è/g, "e'")
      .replace(/é/g, "e'")
      .replace(/à/g, "a'")
      .replace(/ò/g, "o'")
      .replace(/ù/g, "u'")
      .replace(/ì/g, "i'")
      .replace(/È/g, "E'")
      .replace(/À/g, "A'")
      .replace(/•/g, "-");
  };

  // Helper functions
  const setTextColor = (color: { r: number; g: number; b: number }) => {
    doc.setTextColor(color.r, color.g, color.b);
  };

  const addHeader = () => {
    if (logoImage && logoImageFormat) {
      try {
        const logoMaxHeight = 18;
        const logoMaxWidth = 70;
        
        let logoWidth = logoMaxHeight * logoAspectRatio;
        let logoHeight = logoMaxHeight;
        
        if (logoWidth > logoMaxWidth) {
          logoWidth = logoMaxWidth;
          logoHeight = logoMaxWidth / logoAspectRatio;
        }
        
        doc.addImage(logoImage, logoImageFormat, marginLeft, 10, logoWidth, logoHeight);
      } catch {
        addTextLogo();
      }
    } else {
      addTextLogo();
    }

    doc.setFontSize(FONT_SIZE.body);
    doc.setFont("helvetica", "bold");
    setTextColor(COLORS.text);
    doc.text(`Contratto: ${contract.contract_number}`, pageWidth - marginRight, 18, { align: "right" });
  };
  
  const addTextLogo = () => {
    doc.setFontSize(16);
    doc.setFont("helvetica", "bold");
    setTextColor(COLORS.primary);
    doc.text("CN", marginLeft, 18);
    doc.setFontSize(10);
    doc.text("SOLUTION S.R.L.", marginLeft + 12, 18);
    doc.setFontSize(FONT_SIZE.tiny);
    doc.setFont("helvetica", "italic");
    setTextColor(COLORS.muted);
    doc.text("One Partner. Every Solution.", marginLeft, 23);
  };

  const addFooter = (pageNum: number, totalPages: number, showSignatureLine: boolean = false) => {
    const footerY = pageHeight - 8;
    doc.setFontSize(FONT_SIZE.tiny);
    doc.setFont("helvetica", "normal");
    setTextColor(COLORS.muted);
    doc.text(`${companyInfo.address} - ${companyInfo.email}`, marginLeft, footerY);
    doc.text(`Pag. ${pageNum}/${totalPages}`, pageWidth - marginRight, footerY, { align: "right" });
    
    if (showSignatureLine) {
      // Draw full signature box like first page
      const signatureBoxY = pageHeight - 45;
      
      doc.setDrawColor(COLORS.border.r, COLORS.border.g, COLORS.border.b);
      doc.setFillColor(COLORS.lightBg.r, COLORS.lightBg.g, COLORS.lightBg.b);
      doc.roundedRect(marginLeft, signatureBoxY, contentWidth, 30, 2, 2, "FD");
      
      doc.setFontSize(FONT_SIZE.body);
      doc.setFont("helvetica", "bold");
      setTextColor(COLORS.text);
      doc.text("FIRMA E TIMBRO DEL CLIENTE", marginLeft + 4, signatureBoxY + 5);
      
      doc.setFontSize(FONT_SIZE.small);
      doc.setFont("helvetica", "normal");
      setTextColor(COLORS.muted);
      doc.text("Per accettazione delle condizioni di cui alla presente pagina", marginLeft + 4, signatureBoxY + 10);
      
      // Signature line
      doc.setDrawColor(COLORS.text.r, COLORS.text.g, COLORS.text.b);
      doc.setLineWidth(0.5);
      doc.line(marginLeft + 4, signatureBoxY + 24, marginLeft + contentWidth / 2 - 10, signatureBoxY + 24);
      
      doc.setFontSize(FONT_SIZE.tiny);
      setTextColor(COLORS.muted);
      doc.text("Firma", marginLeft + 4, signatureBoxY + 28);
      
      // Date line
      doc.line(marginLeft + contentWidth / 2 + 10, signatureBoxY + 24, marginLeft + contentWidth - 4, signatureBoxY + 24);
      doc.text("Data", marginLeft + contentWidth / 2 + 10, signatureBoxY + 28);
    }
  };

  const checkPageBreak = (neededSpace: number = 20): boolean => {
    // Use larger margin on first page to reserve space for signature box
    const currentMarginBottom = isFirstPage ? marginBottomFirstPage : marginBottom;
    if (y + neededSpace > pageHeight - currentMarginBottom) {
      doc.addPage();
      isFirstPage = false; // No longer on first page
      y = marginTop;
      addHeader();
      y = 35;
      return true;
    }
    return false;
  };

  const addSectionTitle = (title: string) => {
    checkPageBreak(10);
    doc.setFontSize(FONT_SIZE.small);
    doc.setFont("helvetica", "bold");
    setTextColor(COLORS.primary);
    doc.text(sanitizeForPdf(title), marginLeft, y);
    y += 4;
  };

  const addParagraph = (text: string, indent: number = 0) => {
    doc.setFontSize(FONT_SIZE.small); // 7pt for readable article body
    doc.setFont("helvetica", "normal");
    setTextColor(COLORS.text);
    
    const sanitizedText = sanitizeForPdf(text);
    const maxWidth = contentWidth - indent;
    const lines = doc.splitTextToSize(sanitizedText, maxWidth);
    
    lines.forEach((line: string) => {
      if (checkPageBreak(4)) {
        // Restore font state after header insertion on new page
        doc.setFontSize(FONT_SIZE.small);
        doc.setFont("helvetica", "normal");
        setTextColor(COLORS.text);
      }
      doc.text(line, marginLeft + indent, y);
      y += 2.6;
    });
    y += 0.3;
  };

  // Robust parser for article text: handles markdown, multiline, and inline formats
  const parseArticleText = (text: string): { title: string; body: string } => {
    const clean = text.replace(/\*\*/g, '');
    
    // Case 1: Multiline - title on first line, body below
    const newlineIdx = clean.indexOf('\n');
    if (newlineIdx > 0) {
      const firstLine = clean.substring(0, newlineIdx).trim();
      const rest = clean.substring(newlineIdx + 1).trim();
      // Check if first line looks like an article title
      if (/^Art\.\s*\d+/i.test(firstLine)) {
        // If first line has "Title: body" split on colon too
        const colonIdx = firstLine.indexOf(':');
        if (colonIdx > 10) {
          return { title: firstLine.substring(0, colonIdx).trim(), body: firstLine.substring(colonIdx + 1).trim() + '\n' + rest };
        }
        return { title: firstLine, body: rest };
      }
    }
    
    // Case 2: Inline "Art. X - Title: body..." (most common in DB)
    const inlineMatch = clean.match(/^(Art\.\s*\d+[\s\-–]+[^:]+):\s*([\s\S]*)/);
    if (inlineMatch && inlineMatch[2].trim()) {
      return { title: inlineMatch[1].trim(), body: inlineMatch[2].trim() };
    }
    
    // Case 3: Just a title with no body
    const titleOnly = clean.match(/^(Art\.\s*\d+[\s\-–]+.+)/);
    if (titleOnly) {
      return { title: titleOnly[1].trim(), body: '' };
    }
    
    // Fallback: no article pattern, treat everything as body
    return { title: '', body: clean };
  };

  const addBulletPoint = (text: string, indent: number = 3) => {
    doc.setFontSize(FONT_SIZE.body);
    doc.setFont("helvetica", "normal");
    setTextColor(COLORS.text);
    
    const bulletIndent = indent;
    const textIndent = indent + 4;
    const maxWidth = contentWidth - textIndent;
    
    const sanitizedText = sanitizeForPdf(text);
    doc.text("-", marginLeft + bulletIndent, y);
    const lines = doc.splitTextToSize(sanitizedText, maxWidth);
    
    lines.forEach((line: string, idx: number) => {
      if (idx > 0) checkPageBreak(4);
      doc.text(line, marginLeft + textIndent, y);
      y += 3.5;
    });
  };

  // ============================
  // PAGE 1 - Contract Data
  // ============================
  addHeader();
  y = 35;

  // Title
  doc.setFontSize(FONT_SIZE.title);
  doc.setFont("helvetica", "bold");
  setTextColor(COLORS.text);
  doc.text("CONTRATTO DI NOLEGGIO E ASSISTENZA", marginLeft, y);
  y += 5;
  doc.setFontSize(FONT_SIZE.small);
  doc.setFont("helvetica", "normal");
  setTextColor(COLORS.muted);
  doc.text("(Allegato A - Condizioni Tecniche ed Economiche)", marginLeft, y);
  y += 6;

  // Client Data Section
  addSectionTitle("DATI CLIENTE");
  
  const client = contract.client;
  if (client) {
    doc.setFontSize(FONT_SIZE.body + 1);
    doc.setFont("helvetica", "bold");
    setTextColor(COLORS.text);
    doc.text(client.company_name, marginLeft, y);
    y += 4;
    
    doc.setFont("helvetica", "normal");
    doc.setFontSize(FONT_SIZE.body);
    
    if (client.legal_address) {
      doc.text(`Sede: ${client.legal_address}`, marginLeft, y);
      y += 3.5;
    }
    if (client.vat_number) {
      doc.text(`P.IVA: ${client.vat_number}`, marginLeft, y);
      if (client.fiscal_code) {
        doc.text(`C.F.: ${client.fiscal_code}`, marginLeft + 60, y);
      }
      y += 3.5;
    }
  }
  y += 2;

  // Portal Credentials Section with QR Code
  if (data.portalCredentials) {
    const { drawPortalCredentialsSection } = await import("@/lib/portalQrCodeGenerator");
    y = await drawPortalCredentialsSection(
      doc,
      y,
      marginLeft,
      contentWidth,
      data.portalCredentials.customerCode,
      data.portalCredentials.vatNumber,
      data.portalCredentials.portalUrl,
      COLORS
    );
  }

  // Contract Summary Box - adjust height if we have financing data
  const isFinanziato = contract.contract_type === "noleggio_finanziato";
  // +6mm per la riga "Fine fatturazione"
  const boxHeight = isFinanziato ? 40 : 34;
  
  doc.setDrawColor(COLORS.border.r, COLORS.border.g, COLORS.border.b);
  doc.setFillColor(COLORS.lightBg.r, COLORS.lightBg.g, COLORS.lightBg.b);
  doc.roundedRect(marginLeft, y, contentWidth, boxHeight, 2, 2, "FD");
  
  const boxY = y + 5;
  doc.setFontSize(FONT_SIZE.body);
  doc.setFont("helvetica", "normal");
  setTextColor(COLORS.text);
  
  const col1X = marginLeft + 4;
  const col2X = marginLeft + contentWidth / 2;
  
  if ((contract as any).is_gift) {
    doc.setFont("helvetica", "bold");
    doc.setTextColor(15, 122, 63); // green corporate
    doc.text(`Canone mensile: OMAGGIO (Euro 0,00 + IVA)`, col1X, boxY);
    doc.setFont("helvetica", "normal");
    setTextColor(COLORS.text);
  } else {
    doc.text(`Canone mensile: Euro ${contract.monthly_fee.toFixed(2)} + IVA`, col1X, boxY);
  }
  doc.text(`Durata: ${contract.duration_months} mesi`, col2X, boxY);
  doc.text(`Fatturazione canone: ${BILLING_FREQUENCY_LABELS[contract.fee_billing_frequency] || "Mensile"}`, col1X, boxY + 6);
  doc.text(`Decorrenza: ${format(new Date(contract.start_date), "dd/MM/yyyy", { locale: it })}`, col2X, boxY + 6);
  doc.text(`Tipo contratto: ${contract.contract_type?.replace(/_/g, " ") || "Noleggio"}`, col1X, boxY + 12);
  doc.text(`Stato: ${contract.status}`, col2X, boxY + 12);
  // Fine fatturazione: end_date allineata alla fine del periodo di fatturazione calendariale
  // (può differire dall'anniversaria pura start_date + duration_months)
  if (contract.end_date) {
    doc.text(
      `Fine fatturazione: ${format(new Date(contract.end_date), "dd/MM/yyyy", { locale: it })}`,
      col1X,
      boxY + 18
    );
  }

  // Add financing info if noleggio_finanziato
  if (isFinanziato) {
    doc.setFont("helvetica", "bold");
    setTextColor(COLORS.primary);
    doc.text(`Numero Pratica Banca: ${contract.bank_practice_number || "Non specificato"}`, col2X, boxY + 18);
    doc.setFont("helvetica", "normal");
    setTextColor(COLORS.text);
  }
  
  y += boxHeight + 4;

  // Gift contract notice
  if ((contract as any).is_gift) {
    doc.setFillColor(232, 247, 237);
    doc.setDrawColor(15, 122, 63);
    doc.roundedRect(marginLeft, y, contentWidth, 10, 2, 2, "FD");
    doc.setFont("helvetica", "bold");
    doc.setTextColor(15, 122, 63);
    doc.setFontSize(FONT_SIZE.small);
    doc.text("CONTRATTO IN OMAGGIO", marginLeft + 3, y + 4);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(FONT_SIZE.small - 0.5);
    doc.text("Il presente contratto e' concesso a titolo gratuito. Nessun importo verra' addebitato al Cliente per il canone di noleggio/assistenza.", marginLeft + 3, y + 8);
    setTextColor(COLORS.text);
    y += 13;
  }

  // Helper to determine if machine is monochromatic (used in copies section and later)
  const isMonoMachine = (machineType?: string | null) => {
    const t = (machineType || "").toLowerCase().trim();
    return t === "mono" || t === "bw" || t === "b/n" || t.includes("mono") || t.includes("b/n") || t.includes("bw");
  };

  // Copies Section — now supports multiple counter groups per machine
  // Skip entire section for "Noleggio Computer" contracts (not relevant for IT equipment)
  if (contract.contract_type !== "noleggio_computer") {
  addSectionTitle("DETTAGLIO COPIE E SCANSIONI");

  // A5 conversion notice (when any group or contract default uses A5)
  const contractA5 = (contract as any).default_page_format === 'a5';
  const hasAnyA5Group = counterGroups.some(g => g.page_format === 'a5');
  const bwIsA5Outer = contractA5 || (bwCounterGroup as any)?.page_format === 'a5';
  const colorIsA5Outer = contractA5 || (colorCounterGroup as any)?.page_format === 'a5';
  if (contractA5 || hasAnyA5Group) {
    doc.setFillColor(230, 240, 252);
    doc.setDrawColor(0, 74, 147);
    doc.roundedRect(marginLeft, y, contentWidth, 10, 2, 2, "FD");
    doc.setFont("helvetica", "bold");
    doc.setTextColor(0, 74, 147);
    doc.setFontSize(FONT_SIZE.small);
    doc.text("CONTEGGIO IN FORMATO A5", marginLeft + 3, y + 4);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(FONT_SIZE.small - 0.5);
    doc.text("Le copie incluse, le soglie e le eccedenze sono espresse in pagine A5. Conversione automatica: 1 pagina A4 stampata dalla multifunzione = 2 pagine A5.", marginLeft + 3, y + 8);
    setTextColor(COLORS.text);
    y += 13;
  }

  // Check if we have machine-specific counter groups
  const hasPerMachineGroups = counterGroups.some(g => g.machine_id);

  if (hasPerMachineGroups && counterGroups.length > 0) {
    // NEW: Per-machine counter groups rendering
    // Group counter groups by machine
    const machineGroupMap = new Map<string, CounterGroupForPdf[]>();
    const globalGroups: CounterGroupForPdf[] = [];

    for (const group of counterGroups) {
      if (group.machine_id) {
        const key = group.machine_id;
        if (!machineGroupMap.has(key)) machineGroupMap.set(key, []);
        machineGroupMap.get(key)!.push(group);
      } else {
        globalGroups.push(group);
      }
    }

    const colWidths = [55, 30, 25, 25, 35];
    const tableWidth = colWidths.reduce((a, b) => a + b, 0);
    const tableX = marginLeft;

    // Render each machine's groups
    const machineEntries = [...machineGroupMap.entries()];
    if (globalGroups.length > 0) {
      machineEntries.push(["__global__", globalGroups]);
    }

    for (const [machineKey, groups] of machineEntries) {
      checkPageBreak(20);

      // Machine label header
      const machineLabel = machineKey === "__global__"
        ? "Tutte le macchine"
        : groups[0]?.machine_label || "Macchina";

      doc.setFillColor(COLORS.lightBg.r, COLORS.lightBg.g, COLORS.lightBg.b);
      doc.rect(tableX, y, tableWidth, 5.5, "F");
      doc.setFont("helvetica", "bold");
      doc.setFontSize(FONT_SIZE.small);
      setTextColor(COLORS.primary);
      doc.text(machineLabel.toUpperCase(), tableX + 2, y + 4);
      y += 5.5;

      // Table header
      doc.setFillColor(COLORS.primary.r, COLORS.primary.g, COLORS.primary.b);
      doc.rect(tableX, y, tableWidth, 6, "F");
      setTextColor(COLORS.white);
      doc.setFontSize(FONT_SIZE.small);
      doc.setFont("helvetica", "bold");

      let xPos = tableX + 2;
      const headers = ["Tipo", "Fatturazione", "Da copie", "A copie", "Costo"];
      headers.forEach((header, i) => {
        doc.text(header, xPos, y + 4);
        xPos += colWidths[i];
      });
      y += 6;

      // Build rows for this machine's groups
      const rows: string[][] = [];
      for (const group of groups) {
        const freq = BILLING_FREQUENCY_LABELS[group.billing_frequency] || "Mensile";
        const typeLabel = group.counter_type === "bw" ? "B/N" : "Colore";
        const grpA5 = group.page_format === 'a5';
        const fmtSfx = grpA5 ? ' (A5)' : '';
        const tiers = group.priceTiers || [];

        if (tiers.length === 0) {
          rows.push([`Copie ${typeLabel}${fmtSfx}`, freq, "0", "illimitate", "—"]);
          continue;
        }

        // Check if group has included copies (tier with price = 0)
        const includedTier = tiers.find(t => t.price_per_copy === 0 && t.to_copies && t.to_copies > 0);

        if (includedTier) {
          // Threshold-based: included + excess
          rows.push([
            `Copie ${typeLabel} incluse${fmtSfx}`,
            freq,
            "0",
            includedTier.to_copies!.toLocaleString("it-IT"),
            "Incluse",
          ]);
          const excessTier = tiers.find(t => t.price_per_copy > 0);
          if (excessTier) {
            rows.push([
              `Copie ${typeLabel} extra${fmtSfx}`,
              freq,
              (includedTier.to_copies! + 1).toLocaleString("it-IT"),
              "illimitate",
              `€ ${excessTier.price_per_copy.toFixed(4)}`,
            ]);
          }
        } else {
          // Pay-per-copy (no threshold)
          for (const tier of tiers) {
            const fromLabel = tier.from_copies.toLocaleString("it-IT");
            const toLabel = tier.to_copies ? tier.to_copies.toLocaleString("it-IT") : "illimitate";
            rows.push([
              `Copie ${typeLabel}${fmtSfx}`,
              freq,
              fromLabel,
              toLabel,
              `€ ${tier.price_per_copy.toFixed(4)}`,
            ]);
          }
        }
      }

      // Render rows
      setTextColor(COLORS.text);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(FONT_SIZE.small);

      const tableBodyStart = y;
      rows.forEach((row, rowIndex) => {
        checkPageBreak(6);
        const bgColor = rowIndex % 2 === 0 ? 255 : 248;
        doc.setFillColor(bgColor, bgColor, bgColor);
        doc.rect(tableX, y, tableWidth, 5, "F");

        xPos = tableX + 2;
        row.forEach((cell, i) => {
          doc.text(cell, xPos, y + 3.5);
          xPos += colWidths[i];
        });
        y += 5;
      });

      doc.setDrawColor(COLORS.border.r, COLORS.border.g, COLORS.border.b);
      doc.rect(tableX, tableBodyStart - 6, tableWidth, y - (tableBodyStart - 6));

      y += 4;
    }
  } else {
    // LEGACY: single table for contracts without per-machine groups
    const tableStartY = y;
    const colWidths = [40, 35, 30, 30, 35];
    const tableWidth = colWidths.reduce((a, b) => a + b, 0);
    const tableX = marginLeft;

    doc.setFillColor(COLORS.primary.r, COLORS.primary.g, COLORS.primary.b);
    doc.rect(tableX, y, tableWidth, 6, "F");
    setTextColor(COLORS.white);
    doc.setFontSize(FONT_SIZE.small);
    doc.setFont("helvetica", "bold");

    let xPos = tableX + 2;
    const headers = ["Tipo", "Fatturazione", "Da copie", "A copie", "Costo"];
    headers.forEach((header, i) => {
      doc.text(header, xPos, y + 4);
      xPos += colWidths[i];
    });
    y += 6;

    setTextColor(COLORS.text);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(FONT_SIZE.small);

    const copiesBNFreq = BILLING_FREQUENCY_LABELS[copiesBillingFrequencyMono] || "Mensile";
    const copiesColorFreq = BILLING_FREQUENCY_LABELS[copiesBillingFrequencyColor] || "Mensile";


    const contractMachinesForCheck = data.contractMachines || [];
    const hasAnyColorMachine = contractMachinesForCheck.some(cm => {
      const machineType = cm.machine?.machine_type || "";
      return !isMonoMachine(machineType);
    });

    const isMono = isMonoMachine(contract.machine?.machine_type);
    const hasColorData = colorData.includedCopies > 0 || colorData.extraCost > 0;
    const showColorRows = hasAnyColorMachine || hasColorData || !isMono;

    const isAbsoluteThresholdMono = (contract as any).threshold_type_mono === 'absolute' || 
      ((contract as any).threshold_type === 'absolute' && !(contract as any).threshold_type_mono);
    const isAbsoluteThresholdColor = (contract as any).threshold_type_color === 'absolute' || 
      ((contract as any).threshold_type === 'absolute' && !(contract as any).threshold_type_color);
    const absoluteThresholdMono = (contract as any).absolute_threshold_mono || 0;
    const absoluteThresholdColor = (contract as any).absolute_threshold_color || 0;
    const bwFmtLabel = bwIsA5Outer ? ' (A5)' : '';
    const colorFmtLabel = colorIsA5Outer ? ' (A5)' : '';

    const rows: string[][] = [];

    // B/N rows - check mono threshold independently
    if (isAbsoluteThresholdMono && absoluteThresholdMono > 0) {
      rows.push(
        [`Soglia Assoluta B/N${bwFmtLabel}`, "Contrattuale", "0", absoluteThresholdMono.toLocaleString(), "Incluse"],
        [`Copie B/N extra${bwFmtLabel}`, copiesBNFreq, (absoluteThresholdMono + 1).toString(), "illimitate", `€ ${bwData.extraCost.toFixed(4)}`],
      );
    } else {
      rows.push(
        [`Copie B/N incluse${bwFmtLabel}`, copiesBNFreq, "0", bwData.includedCopies.toString(), "Incluse"],
        [`Copie B/N extra${bwFmtLabel}`, copiesBNFreq, (bwData.includedCopies + 1).toString(), "illimitate", `€ ${bwData.extraCost.toFixed(4)}`],
      );
    }

    // Color rows - check color threshold independently
    if (showColorRows) {
      if (isAbsoluteThresholdColor && absoluteThresholdColor > 0) {
        rows.push(
          [`Soglia Assoluta Colore${colorFmtLabel}`, "Contrattuale", "0", absoluteThresholdColor.toLocaleString(), "Incluse"],
          [`Copie Colore extra${colorFmtLabel}`, copiesColorFreq, (absoluteThresholdColor + 1).toString(), "illimitate", `€ ${colorData.extraCost.toFixed(4)}`]
        );
      } else {
        rows.push(
          [`Copie Colore incluse${colorFmtLabel}`, copiesColorFreq, "0", colorData.includedCopies.toString(), "Incluse"],
          [`Copie Colore extra${colorFmtLabel}`, copiesColorFreq, (colorData.includedCopies + 1).toString(), "illimitate", `€ ${colorData.extraCost.toFixed(4)}`]
        );
      }
    }

    rows.forEach((row, rowIndex) => {
      const bgColor = rowIndex % 2 === 0 ? 255 : 248;
      doc.setFillColor(bgColor, bgColor, bgColor);
      doc.rect(tableX, y, tableWidth, 5, "F");

      xPos = tableX + 2;
      row.forEach((cell, i) => {
        doc.text(cell, xPos, y + 3.5);
        xPos += colWidths[i];
      });
      y += 5;
    });

    doc.setDrawColor(COLORS.border.r, COLORS.border.g, COLORS.border.b);
    doc.rect(tableX, tableStartY, tableWidth, y - tableStartY);
  }

  y += 3;
  doc.setFontSize(FONT_SIZE.tiny);
  setTextColor(COLORS.muted);
  doc.text("* Copertura standard 5% foglio A4 80gr.", marginLeft, y);
  if (bwIsA5Outer || colorIsA5Outer) {
    y += 3;
    doc.text("* Le copie incluse indicate sono espresse in pagine A5 (1 A4 = 2 A5).", marginLeft, y);
  }
  y += 6;
  } // end skip for noleggio_computer

  // Machine Section - now supports multiple machines (MIF) with installation readings
  addSectionTitle("APPARECCHIATURE");
  
  // Use contractMachines if available, otherwise fallback to single contract.machine
  const contractMachines = data.contractMachines || [];
  const activeMachines = contractMachines.filter(cm => cm.machine);
  const hasMultipleMachines = activeMachines.length > 0;
  
  // Helper to check if any machine is color capable
  const hasAtLeastOneColorMachine = (machines: ContractMachineForPdf[]) => {
    return machines.some(cm => {
      const type = (cm.machine?.machine_type || "").toLowerCase().trim();
      return type === "color" || type === "colore" || type.includes("color");
    });
  };
  
  // Helper to format installation reading for a machine
  const formatInstallationReading = (cm: ContractMachineForPdf) => {
    if (!cm.installationReading) return "N/D";
    
    const isMachineColor = !isMonoMachine(cm.machine?.machine_type);
    let text = `B/N: ${cm.installationReading.counter_bw.toLocaleString("it-IT")}`;
    if (isMachineColor) {
      text += ` | Col: ${(cm.installationReading.counter_color || 0).toLocaleString("it-IT")}`;
    }
    return text;
  };
  
  const machineTableY = y;
  
  // Table header with 3 columns: Machine, Address, Counters
  const machineColWidths = [70, 55, 55];
  doc.setFillColor(COLORS.primary.r, COLORS.primary.g, COLORS.primary.b);
  doc.rect(marginLeft, y, contentWidth, 6, "F");
  setTextColor(COLORS.white);
  doc.setFontSize(FONT_SIZE.small);
  doc.setFont("helvetica", "bold");
  doc.text("Marca - Modello - Matricola", marginLeft + 2, y + 4);
  doc.text("Indirizzo", marginLeft + machineColWidths[0] + 2, y + 4);
  doc.text("Contatori Iniziali", marginLeft + machineColWidths[0] + machineColWidths[1] + 2, y + 4);
  y += 6;
  
  setTextColor(COLORS.text);
  doc.setFont("helvetica", "normal");
  
  if (hasMultipleMachines) {
    // Show all machines from contract_machines with their installation readings
    activeMachines.forEach((cm, idx) => {
      checkPageBreak(6);
      const bgColor = idx % 2 === 0 ? 255 : 248;
      doc.setFillColor(bgColor, bgColor, bgColor);
      doc.rect(marginLeft, y, contentWidth, 5, "F");
      
      const m = cm.machine!;
      let machineText = `${m.brand || ""} ${m.model || ""} - ${m.serial_number || ""}`;
      // Add primary indicator inline
      if (cm.is_primary) {
        machineText += " (P)";
      }
      const installAddress = cm.location_address 
        || [cm.machine?.installation_address, cm.machine?.installation_city].filter(Boolean).join(", ")
        || client?.installation_address || client?.legal_address || "-";
      const counterText = formatInstallationReading(cm);
      
      // Column 1: Machine info
      doc.text(machineText.substring(0, 40), marginLeft + 2, y + 3.5);
      // Column 2: Address
      doc.text(installAddress.substring(0, 30), marginLeft + machineColWidths[0] + 2, y + 3.5);
      // Column 3: Installation counters
      doc.setFontSize(FONT_SIZE.tiny);
      doc.text(counterText.substring(0, 30), marginLeft + machineColWidths[0] + machineColWidths[1] + 2, y + 3.5);
      doc.setFontSize(FONT_SIZE.small);
      
      y += 5;
    });
  } else if (contract.machine) {
    // Fallback to single machine with legacy installationReading
    doc.setFillColor(255, 255, 255);
    doc.rect(marginLeft, y, contentWidth, 5, "F");
    const machine = contract.machine;
    const machineText = `${machine.brand || ""} ${machine.model || ""} - ${machine.serial_number || ""}`;
    const installAddress = client?.installation_address || client?.legal_address || "-";
    
    // Format legacy installation reading
    let counterText = "N/D";
    if (data.installationReading) {
      const isMachineColor = !isMonoMachine(machine.machine_type);
      counterText = `B/N: ${data.installationReading.counter_bw.toLocaleString("it-IT")}`;
      if (isMachineColor) {
        counterText += ` | Col: ${(data.installationReading.counter_color || 0).toLocaleString("it-IT")}`;
      }
    }
    
    doc.text(machineText.substring(0, 40), marginLeft + 2, y + 3.5);
    doc.text(installAddress.substring(0, 30), marginLeft + machineColWidths[0] + 2, y + 3.5);
    doc.setFontSize(FONT_SIZE.tiny);
    doc.text(counterText.substring(0, 30), marginLeft + machineColWidths[0] + machineColWidths[1] + 2, y + 3.5);
    doc.setFontSize(FONT_SIZE.small);
    y += 5;
  } else {
    doc.setFillColor(255, 255, 255);
    doc.rect(marginLeft, y, contentWidth, 5, "F");
    doc.text("Nessuna macchina associata", marginLeft + 2, y + 3.5);
    doc.text("-", marginLeft + machineColWidths[0] + 2, y + 3.5);
    doc.text("-", marginLeft + machineColWidths[0] + machineColWidths[1] + 2, y + 3.5);
    y += 5;
  }
  
  doc.setDrawColor(COLORS.border.r, COLORS.border.g, COLORS.border.b);
  doc.rect(marginLeft, machineTableY, contentWidth, y - machineTableY);

  // ============================
  // OPTIONAL INSTALLATI
  // ============================
  const allAccessories = (data.contractMachines || []).filter(
    cm => cm.accessories && cm.accessories.length > 0
  );
  
  if (allAccessories.length > 0) {
    y += 4;
    addSectionTitle("OPTIONAL INSTALLATI");
    
    allAccessories.forEach(cm => {
      const m = cm.machine;
      if (!m || !cm.accessories || cm.accessories.length === 0) return;
      
      // Sub-header with machine name
      checkPageBreak(12);
      doc.setFontSize(FONT_SIZE.small);
      doc.setFont("helvetica", "bold");
      setTextColor(COLORS.text);
      doc.text(`${m.brand} ${m.model} - ${m.serial_number}`, marginLeft, y);
      y += 4;
      
      // Table header
      const accColWidths = [30, 70, 35, 35];
      const accTableX = marginLeft;
      const accTableStartY = y;
      
      doc.setFillColor(COLORS.primary.r, COLORS.primary.g, COLORS.primary.b);
      doc.rect(accTableX, y, contentWidth, 5, "F");
      setTextColor(COLORS.white);
      doc.setFontSize(FONT_SIZE.tiny);
      doc.setFont("helvetica", "bold");
      
      let accXPos = accTableX + 2;
      ["Codice", "Descrizione", "Categoria", "S/N"].forEach((h, i) => {
        doc.text(h, accXPos, y + 3.5);
        accXPos += accColWidths[i];
      });
      y += 5;
      
      // Rows
      setTextColor(COLORS.text);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(FONT_SIZE.tiny);
      
      cm.accessories!.forEach((acc, idx) => {
        checkPageBreak(5);
        const bgColor = idx % 2 === 0 ? 255 : 248;
        doc.setFillColor(bgColor, bgColor, bgColor);
        doc.rect(accTableX, y, contentWidth, 4.5, "F");
        
        accXPos = accTableX + 2;
        const cells = [
          (acc.code || "-").substring(0, 15),
          (acc.description || "-").substring(0, 40),
          (acc.category || "-").substring(0, 18),
          (acc.serial_number || "-").substring(0, 18),
        ];
        cells.forEach((cell, i) => {
          doc.text(cell, accXPos, y + 3.2);
          accXPos += accColWidths[i];
        });
        y += 4.5;
      });
      
      doc.setDrawColor(COLORS.border.r, COLORS.border.g, COLORS.border.b);
      doc.rect(accTableX, accTableStartY, contentWidth, y - accTableStartY);
      y += 3;
    });
  }

  // ============================
  // SERVIZI E CONDIZIONI PARTICOLARI (Clausole)
  // ============================
  const savedClauses = (contract as any).contract_clauses as SavedClauseState[] | ContractClausesData | null;
  
  // Fetch DB default clauses for accurate enabled/disabled state
  let enabledIncluded: { text: string }[] = [];
  let enabledPaid: { text: string }[] = [];
  let enabledArticles: { text: string }[] = [];
  
  if (contract.company_id) {
    const { data: dbClauses } = await supabase
      .from("contract_default_clauses")
      .select("id, text, category, default_enabled, sort_order, contract_types")
      .eq("company_id", contract.company_id)
      .eq("is_active", true)
      .order("sort_order", { ascending: true });
    
    if (dbClauses && dbClauses.length > 0) {
      // Filter by contract type
      const filtered = dbClauses.filter((clause) => {
        const types = clause.contract_types as string[] | null;
        return !types || types.length === 0 || types.includes(contract.contract_type);
      });
      
      const defaultClauses: DefaultClause[] = filtered.map((c) => ({
        id: c.id,
        text: c.text,
        category: c.category as "included" | "paid" | "article",
        default_enabled: c.default_enabled ?? true,
        sort_order: c.sort_order ?? 0,
      }));
      
      const result = getClausesForPdf(defaultClauses, savedClauses);
      enabledIncluded = result.included;
      enabledPaid = result.paid;
      enabledArticles = result.article;
    } else {
      // Fallback to legacy hardcoded defaults
      const result = getEnabledClausesByCategory(savedClauses);
      enabledIncluded = result.included;
      enabledPaid = result.paid;
    }
  } else {
    const result = getEnabledClausesByCategory(savedClauses);
    enabledIncluded = result.included;
    enabledPaid = result.paid;
  }
  
  const hasAnyClauses = enabledIncluded.length > 0 || enabledPaid.length > 0;
  
  if (hasAnyClauses) {
    y += 4;
    // Smaller section title for clauses
    doc.setFontSize(FONT_SIZE.body);
    doc.setFont("helvetica", "bold");
    setTextColor(COLORS.primary);
    doc.text("SERVIZI E CONDIZIONI PARTICOLARI", marginLeft, y);
    y += 4;
    
    // Helper for compact clause bullet points
    const addClauseBullet = (text: string) => {
      doc.setFontSize(FONT_SIZE.tiny); // 6pt for compact clauses
      doc.setFont("helvetica", "normal");
      setTextColor(COLORS.text);
      
      const sanitizedText = sanitizeForPdf(text);
      const maxWidth = contentWidth - 6;
      doc.text("-", marginLeft + 2, y);
      const lines = doc.splitTextToSize(sanitizedText, maxWidth);
      
      lines.forEach((line: string, idx: number) => {
        if (idx > 0) checkPageBreak(3);
        doc.text(line, marginLeft + 5, y);
        y += 2.5;
      });
    };
    
    // Servizi Inclusi
    if (enabledIncluded.length > 0) {
      doc.setFontSize(FONT_SIZE.small);
      doc.setFont("helvetica", "bold");
      setTextColor(COLORS.primary);
      doc.text("Servizi Inclusi:", marginLeft, y);
      y += 3;
      
      enabledIncluded.forEach((clause) => {
        checkPageBreak(5);
        addClauseBullet(clause.text);
      });
      
      y += 2;
    }
    
    // Servizi a Pagamento
    if (enabledPaid.length > 0) {
      checkPageBreak(8);
      doc.setFontSize(FONT_SIZE.small);
      doc.setFont("helvetica", "bold");
      setTextColor(COLORS.primary);
      doc.text("Servizi a Pagamento:", marginLeft, y);
      y += 3;
      
      enabledPaid.forEach((clause) => {
        checkPageBreak(5);
        addClauseBullet(clause.text);
      });
      
      y += 1;
    }
  }

  // NOTE: Signature box is added to ALL pages via addFooter at the end,
  // so we don't need a separate fixed signature box here.

  // ============================
  // PAGES 2+ - Contract Articles
  // ============================
  if (enabledArticles.length > 0) {
    doc.addPage();
    addHeader();
    y = 35;

    const articlePagesStart = doc.getNumberOfPages();
    
    enabledArticles.forEach((article) => {
      checkPageBreak(15);
      const { title, body } = parseArticleText(article.text);
      
      if (title) {
        addSectionTitle(title);
      }
      if (body) {
        addParagraph(body);
      } else if (!title) {
        // Fallback: print raw text as paragraph
        addParagraph(article.text.replace(/\*\*/g, ''));
      }
      y += 3; // Spacing between articles
    });
    
    const articlePagesEnd = doc.getNumberOfPages();
  }

  // ============================
  // ALLEGATO B - MPS Monitor Refusal
  // ============================
  // Skip per contratti Noleggio Computer (non utilizzano MPS Monitor)
  if (contract.contract_type !== "noleggio_computer") {
  doc.addPage();
  addHeader();
  y = 35;

  doc.setFontSize(FONT_SIZE.title);
  doc.setFont("helvetica", "bold");
  setTextColor(COLORS.text);
  doc.text("RIFIUTO INSTALLAZIONE MPS MONITOR", marginLeft, y);
  y += 5;
  doc.setFontSize(FONT_SIZE.small);
  doc.setFont("helvetica", "normal");
  setTextColor(COLORS.muted);
  doc.text("(Allegato B)", marginLeft, y);
  y += 10;

  addParagraph("Con la presente a comunicarvi che data l'oggettiva impossibilita' o mancata adesione da parte vostra dell'installazione del software MPS Monitor, si rende noto che dalla data odierna entreranno in vigore le seguenti condizioni:");
  y += 2;

  addBulletPoint("Comunicare tempestivamente la necessita' di ricevere un toner di scorta alla CN Solution srl alla mail assistenza@cnsolution.it al verificarsi sul display dei macchinari della dicitura \"toner in esaurimento\" o \"inchiostro in esaurimento\" con il relativo colore; sara' inoltre necessario comunicare anche la lettura del numero di copie dei contatori.");
  addBulletPoint("Comunicare il numero di copie prodotte dai vostri macchinari a ridosso della data di fatturazione delle copie con tempistiche e modalita' indicate nel contratto di noleggio.");
  
  y += 3;
  addParagraph("La Scrivente declina ogni responsabilita' di disservizio dovuto alla mancanza del toner causato da un vostro ritardo nella comunicazione e alla difformita' del numero di copie fatturate in caso di mancata comunicazione. Le copie verranno fatturate tenendo conto di una lettura presunta. Eventuali urgenze saranno gestite con addebito di Euro 15,00 + IVA per servizio urgente espresso.");

  y += 5;
  addSectionTitle("Macchine interessate:");
  
  doc.setFontSize(FONT_SIZE.body);
  doc.setFont("helvetica", "normal");
  setTextColor(COLORS.text);
  doc.rect(marginLeft, y - 1, 3, 3);
  doc.text("Tutte", marginLeft + 5, y + 1.5);
  y += 6;
  doc.rect(marginLeft, y - 1, 3, 3);
  doc.text("Alcune, matricole: _______________________________________________________", marginLeft + 5, y + 1.5);
  
  // Note: Signature box will be added via footer
  }

  // Add footers with signature box to ALL pages
  const totalPages = doc.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    addFooter(i, totalPages, true); // All pages get signature box
  }

  return doc;
}

export async function downloadRentalContractPdf(data: ContractPdfData, filename?: string): Promise<void> {
  const doc = await generateRentalContractPdf(data);
  const defaultFilename = `Contratto_${data.contract.contract_number.replace(/\//g, "_")}.pdf`;
  doc.save(filename || defaultFilename);
}

export async function printRentalContractPdf(data: ContractPdfData): Promise<void> {
  const doc = await generateRentalContractPdf(data);
  const blob = doc.output("blob");
  const url = URL.createObjectURL(blob);
  const printWindow = window.open(url, "_blank");
  if (printWindow) {
    printWindow.onload = () => {
      printWindow.print();
    };
  }
}
