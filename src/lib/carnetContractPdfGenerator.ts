import jsPDF from "jspdf";
import { format } from "date-fns";
import { it } from "date-fns/locale";
import type { ContractPdfData } from "@/lib/rentalContractPdfGenerator";
import type { ContractClausesData, SavedClauseState } from "@/lib/contractClausesConfig";
import { supabase } from "@/integrations/supabase/client";
import defaultCompanyLogo from "@/assets/logo-cn-solution.png";

// Same typography and colors as rentalContractPdfGenerator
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

const DEFAULT_COMPANY_INFO = {
  name: "CN SOLUTION S.R.L.",
  address: "Viale della resistenza 227 - Napoli (NA)",
  phone: "Tel. 081.18 499 499",
  email: "info@cnsolution.it",
  capitaleSociale: "Euro 4.500 interamente versato",
  logo_url: null as string | null,
};

async function generateCarnetContractPdf(data: ContractPdfData): Promise<jsPDF> {
  const { contract, companyInfo = DEFAULT_COMPANY_INFO } = data;

  const doc = new jsPDF();
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginLeft = 15;
  const marginRight = 15;
  const contentWidth = pageWidth - marginLeft - marginRight;
  const marginTop = 15;
  const marginBottom = 50;
  const marginBottomFirstPage = 50;
  let y = marginTop;
  let isFirstPage = true;

  // Pre-load logo (same logic as rental)
  let logoImage: string | null = null;
  let logoImageFormat: "PNG" | "JPEG" | null = null;
  let logoAspectRatio: number = 2;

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

  const loadedCompanyLogo = await tryLoadLogo(companyInfo.logo_url);
  if (!loadedCompanyLogo) {
    await tryLoadLogo(defaultCompanyLogo);
  }

  // Helper to sanitize text for PDF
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
      .replace(/•/g, "-")
      .replace(/[\u2018\u2019]/g, "'")
      .replace(/[\u201C\u201D]/g, '"')
      .replace(/\u2013/g, "-")
      .replace(/\u2014/g, "--")
      .replace(/\u2026/g, "...");
  };

  const setTextColor = (color: { r: number; g: number; b: number }) => {
    doc.setTextColor(color.r, color.g, color.b);
  };

  // Same addHeader as rental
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

  // Same addFooter as rental - with signature box on all pages
  const addFooter = (pageNum: number, totalPages: number, showSignatureLine: boolean = false) => {
    const footerY = pageHeight - 8;
    doc.setFontSize(FONT_SIZE.tiny);
    doc.setFont("helvetica", "normal");
    setTextColor(COLORS.muted);
    doc.text(`${companyInfo.address} - ${companyInfo.email}`, marginLeft, footerY);
    doc.text(`Pag. ${pageNum}/${totalPages}`, pageWidth - marginRight, footerY, { align: "right" });

    if (showSignatureLine) {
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
    const currentMarginBottom = isFirstPage ? marginBottomFirstPage : marginBottom;
    if (y + neededSpace > pageHeight - currentMarginBottom) {
      doc.addPage();
      isFirstPage = false;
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

  const addParagraph = (text: string, indent: number = 0, compact: boolean = false) => {
    const paraSpacing = compact ? 0.0 : 0.3;
    
    doc.setFontSize(FONT_SIZE.small);
    doc.setFont("helvetica", "normal");
    setTextColor(COLORS.text);

    const sanitizedText = sanitizeForPdf(text);
    const paragraphs = sanitizedText.split('\n').filter((p) => p.trim().length > 0);
    const maxWidth = contentWidth - indent - 2;

    paragraphs.forEach((para: string) => {
      const lines = doc.splitTextToSize(para.trim(), maxWidth);
      lines.forEach((line: string) => {
        if (checkPageBreak(4)) {
          doc.setFontSize(FONT_SIZE.small);
          doc.setFont("helvetica", "normal");
          setTextColor(COLORS.text);
        }
        doc.text(line, marginLeft + indent, y);
        y += 2.6;
      });
      y += paraSpacing;
    });
  };

  const parseSavedClauses = (contractClauses: unknown): ContractClausesData => {
    if (!contractClauses) return { clauses: [] };

    if (Array.isArray(contractClauses)) {
      return {
        clauses: (contractClauses as SavedClauseState[]).map((c) => ({
          id: c.id,
          enabled: c.enabled,
        })),
      };
    }

    if (
      typeof contractClauses === "object" &&
      contractClauses !== null &&
      "clauses" in contractClauses
    ) {
      return contractClauses as ContractClausesData;
    }

    return { clauses: [] };
  };

  const parseArticleText = (text: string): { title: string; body: string } => {
    const clean = text.replace(/\*\*/g, "").trim();

    const newlineIdx = clean.indexOf("\n");
    if (newlineIdx > 0) {
      const firstLine = clean.substring(0, newlineIdx).trim();
      const rest = clean.substring(newlineIdx + 1).trim();
      if (/^Art\.\s*\d+/i.test(firstLine)) {
        const colonIdx = firstLine.indexOf(":");
        if (colonIdx > 10) {
          const inlineBody = firstLine.substring(colonIdx + 1).trim();
          const body = [inlineBody, rest].filter(Boolean).join("\n");
          return { title: firstLine.substring(0, colonIdx).trim(), body };
        }
        return { title: firstLine, body: rest };
      }
    }

    const inlineMatch = clean.match(/^(Art\.\s*\d+[\s\-–]+[^:]+):\s*([\s\S]*)/);
    if (inlineMatch && inlineMatch[2].trim()) {
      return { title: inlineMatch[1].trim(), body: inlineMatch[2].trim() };
    }

    const titleOnly = clean.match(/^(Art\.\s*\d+[\s\-–]+.+)/);
    if (titleOnly) {
      return { title: titleOnly[1].trim(), body: "" };
    }

    return { title: "", body: clean };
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
  doc.text("CONTRATTO CARNET ORE", marginLeft, y);
  y += 5;
  doc.setFontSize(FONT_SIZE.small);
  doc.setFont("helvetica", "normal");
  setTextColor(COLORS.muted);
  doc.text("(Allegato A - Condizioni Tecniche ed Economiche)", marginLeft, y);
  y += 10;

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
  y += 3;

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

  const carnetHours = contract.carnet_hours || 0;
  const carnetRate = contract.carnet_hourly_rate || 0;
  const isOmaggio = carnetRate === 0;

  // Fetch real preset price for gift contracts
  let carnetValue = carnetHours * carnetRate;
  let realRate = carnetRate;
  if (isOmaggio && contract.company_id) {
    const { data: presets } = await supabase
      .from("carnet_presets")
      .select("hours, price")
      .eq("company_id", contract.company_id)
      .eq("is_active", true);
    if (presets) {
      const matchedPreset = presets.find(p => p.hours === carnetHours);
      if (matchedPreset) {
        carnetValue = matchedPreset.price;
        realRate = matchedPreset.price / carnetHours;
      }
    }
  }

  // Contract Summary Box (compact)
  const boxHeight = 20;

  doc.setDrawColor(COLORS.border.r, COLORS.border.g, COLORS.border.b);
  doc.setFillColor(COLORS.lightBg.r, COLORS.lightBg.g, COLORS.lightBg.b);
  doc.roundedRect(marginLeft, y, contentWidth, boxHeight, 2, 2, "FD");

  const boxY = y + 3.5;
  doc.setFontSize(FONT_SIZE.small);
  doc.setFont("helvetica", "normal");
  setTextColor(COLORS.text);

  const col1X = marginLeft + 4;
  const col2X = marginLeft + contentWidth / 2;

  doc.text(`Ore Totali: ${carnetHours} ore`, col1X, boxY);
  doc.text(`Tariffa Oraria: Euro ${realRate.toFixed(2)} + IVA${isOmaggio ? ' (OMAGGIO)' : ''}`, col2X, boxY);
  doc.text(`Valore Contratto: Euro ${carnetValue.toFixed(2)} + IVA${isOmaggio ? ' (OMAGGIO)' : ''}`, col1X, boxY + 4.5);
  doc.text(`Durata: ${contract.duration_months} mesi`, col2X, boxY + 4.5);
  doc.text(`Decorrenza: ${format(new Date(contract.start_date), "dd/MM/yyyy", { locale: it })}`, col1X, boxY + 9);
  doc.text(`Scadenza: ${format(new Date(contract.end_date), "dd/MM/yyyy", { locale: it })}`, col2X, boxY + 9);
  
  // Extra row for diritto di chiamata
  doc.setFontSize(FONT_SIZE.tiny);
  setTextColor(COLORS.muted);
  doc.text("Diritto di Chiamata: Esente Napoli e prov. / 1 min/km (A + 1/2 R) fuori prov.", col1X, boxY + 13.5);

  y += boxHeight + 4;

  // === NOTES ===
  if (contract.notes) {
    checkPageBreak(15);
    addSectionTitle("NOTE");
    doc.setFont("helvetica", "normal");
    doc.setFontSize(FONT_SIZE.small);
    setTextColor(COLORS.text);
    const noteLines = doc.splitTextToSize(sanitizeForPdf(contract.notes), contentWidth - 8);
    noteLines.forEach((line: string) => {
      checkPageBreak(3);
      doc.text(line, marginLeft + 2, y);
      y += 3;
    });
    y += 3;
  }

  // ============================
  // FIRMA E TIMBRO - Prima Pagina (same as rental)
  // ============================
  const signatureBoxY = pageHeight - 35;

  doc.setDrawColor(COLORS.border.r, COLORS.border.g, COLORS.border.b);
  doc.setFillColor(COLORS.lightBg.r, COLORS.lightBg.g, COLORS.lightBg.b);
  doc.roundedRect(marginLeft, signatureBoxY, contentWidth, 22, 2, 2, "FD");

  doc.setFontSize(FONT_SIZE.body);
  doc.setFont("helvetica", "bold");
  setTextColor(COLORS.text);
  doc.text("FIRMA E TIMBRO DEL CLIENTE", marginLeft + 4, signatureBoxY + 5);

  doc.setFontSize(FONT_SIZE.small);
  doc.setFont("helvetica", "normal");
  setTextColor(COLORS.muted);
  doc.text("Per accettazione delle condizioni tecniche ed economiche di cui alla presente pagina", marginLeft + 4, signatureBoxY + 10);

  // Signature line
  doc.setDrawColor(COLORS.text.r, COLORS.text.g, COLORS.text.b);
  doc.setLineWidth(0.5);
  doc.line(marginLeft + 4, signatureBoxY + 16, marginLeft + contentWidth / 2 - 10, signatureBoxY + 16);

  doc.setFontSize(FONT_SIZE.tiny);
  setTextColor(COLORS.muted);
  doc.text("Firma", marginLeft + 4, signatureBoxY + 20);

  // Date line
  doc.line(marginLeft + contentWidth / 2 + 10, signatureBoxY + 16, marginLeft + contentWidth - 4, signatureBoxY + 16);
  doc.text("Data", marginLeft + contentWidth / 2 + 10, signatureBoxY + 20);

  // ============================
  // Articoli Carnet (da clausole DB)
  // ============================
  y += 3;

  const { data: defaultArticlesData } = await supabase
    .from("contract_default_clauses")
    .select("id, text, default_enabled, sort_order, contract_types")
    .eq("company_id", contract.company_id)
    .eq("category", "article")
    .eq("is_active", true)
    .order("sort_order", { ascending: true });

  const filteredDefaultArticles = (defaultArticlesData || []).filter((clause) => {
    const types = clause.contract_types as string[] | null;
    return !types || types.length === 0 || types.includes(contract.contract_type);
  });

  const savedClauses = parseSavedClauses(contract.contract_clauses);

  const enabledArticles: { text: string; sort_order: number }[] = [];

  for (const defaultClause of filteredDefaultArticles) {
    const override = savedClauses.clauses.find(
      (c) => c.id === defaultClause.id && !("is_custom" in c)
    ) as { enabled: boolean; text_override?: string | null } | undefined;

    const enabled = override?.enabled ?? defaultClause.default_enabled ?? true;
    if (!enabled) continue;

    enabledArticles.push({
      text: override?.text_override || defaultClause.text,
      sort_order: defaultClause.sort_order ?? 0,
    });
  }

  const customArticles = savedClauses.clauses.filter(
    (c) => "is_custom" in c && c.is_custom && c.enabled && c.category === "article"
  ) as Array<{ text: string }>;

  customArticles.forEach((article, idx) => {
    enabledArticles.push({ text: article.text, sort_order: 1000 + idx });
  });

  enabledArticles
    .sort((a, b) => a.sort_order - b.sort_order)
    .forEach((article) => {
      const { title, body } = parseArticleText(article.text);

      // Detect privacy/GDPR articles for compact rendering
      const privacyKeywords = ["privacy", "trattamento dei dati", "riservatezza", "art. 18", "art. 19", "gdpr", "d.lgs. 196"];
      const titleLower = (title || article.text).toLowerCase();
      const isPrivacy = privacyKeywords.some(kw => titleLower.includes(kw));

      // Estimate how many lines the first paragraph takes to keep title+start together
      const bodyPreview = body ? body.split('\n')[0] || '' : '';
      const previewLines = body ? doc.splitTextToSize(sanitizeForPdf(bodyPreview), contentWidth - 2).length : 0;
      const neededForTitleAndStart = 4 + Math.min(previewLines, 4) * 2.8 + 2;
      checkPageBreak(Math.max(12, neededForTitleAndStart));

      if (title) {
        if (isPrivacy) {
          doc.setFontSize(FONT_SIZE.small);
          doc.setFont("helvetica", "bold");
          setTextColor(COLORS.primary);
          doc.text(sanitizeForPdf(title), marginLeft, y);
          y += 3.5;
        } else {
          addSectionTitle(title);
        }
      }
      if (body) {
        addParagraph(body, 0, isPrivacy);
      } else if (!title) {
        addParagraph(article.text.replace(/\*\*/g, ""), 0, isPrivacy);
      }

      y += isPrivacy ? 0.5 : 1;
    });

  // Add footers with signature box to ALL pages
  const totalPages = doc.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    addFooter(i, totalPages, true);
  }

  return doc;
}

export async function downloadCarnetContractPdf(data: ContractPdfData) {
  const doc = await generateCarnetContractPdf(data);
  doc.save(`Carnet_${data.contract.contract_number.replace(/\//g, "_")}.pdf`);
}

export async function printCarnetContractPdf(data: ContractPdfData) {
  const doc = await generateCarnetContractPdf(data);
  const blob = doc.output("blob");
  const url = URL.createObjectURL(blob);
  const printWindow = window.open(url, "_blank");
  if (printWindow) {
    printWindow.onload = () => {
      printWindow.print();
    };
  }
}
