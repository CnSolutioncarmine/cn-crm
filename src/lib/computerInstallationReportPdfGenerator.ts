import jsPDF from "jspdf";
import { format } from "date-fns";
import { it } from "date-fns/locale";
import type { Contract } from "@/hooks/useContracts";

interface ClientData {
  id: string;
  company_name: string;
  legal_address?: string | null;
  installation_address?: string | null;
  vat_number?: string | null;
  fiscal_code?: string | null;
}

interface MifMachineRow {
  machine?: {
    id: string;
    brand: string;
    model: string;
    serial_number: string;
    machine_type?: string | null;
    category?: string | null;
    notes?: string | null;
    installation_address?: string | null;
    installation_city?: string | null;
    condition?: string | null;
  };
  accessories?: Array<{ code?: string | null; description?: string | null; category?: string | null; serial_number?: string | null }>;
}

export interface ComputerInstallationReportData {
  contract: Omit<Contract, 'client' | 'machine'> & {
    client?: ClientData | null;
    machine?: any | null;
    start_date?: string | null;
    duration_months?: number | null;
    monthly_fee?: number | null;
    is_gift?: boolean | null;
    contract_type?: string | null;
  };
  contractMachines?: MifMachineRow[];
  companyInfo?: {
    name: string;
    address: string;
    phone: string;
    email: string;
    logo_url?: string | null;
  };
}

const DEFAULT_COMPANY_INFO = {
  name: "CN SOLUTION S.R.L.",
  address: "Viale della resistenza 227 - Napoli (NA)",
  phone: "Tel. 081.18 499 499",
  email: "amministrazione@cnsolution.it",
  logo_url: null as string | null,
};

const CORPORATE_BLUE: [number, number, number] = [0, 74, 147]; // #004A93
const GIFT_GREEN: [number, number, number] = [22, 163, 74];

const CATEGORY_LABELS: Record<string, string> = {
  computer: "PC",
  notebook: "Notebook",
  workstation: "Workstation",
  server: "Server",
  monitor: "Monitor",
  nas: "NAS",
  switch: "Switch",
  router: "Router",
  firewall: "Firewall",
  access_point: "Access Point",
  ups: "UPS",
  proiettore: "Proiettore",
  scanner: "Scanner",
  stampante: "Stampante",
  multifunzione: "Multifunzione",
  all_in_one: "All-in-One",
  accessorio: "Accessorio",
  software: "Software",
  altro: "Altro",
};

const CONDITION_LABELS: Record<string, string> = {
  new: "Nuovo",
  nuovo: "Nuovo",
  refurbished: "Ricondizionato",
  ricondizionato: "Ricondizionato",
  used: "Usato",
  usato: "Usato",
};

function categoryLabel(cat?: string | null): string {
  if (!cat) return "PC";
  return CATEGORY_LABELS[cat] || cat;
}

function conditionLabel(c?: string | null): string {
  if (!c) return "";
  return CONDITION_LABELS[c.toLowerCase()] || c;
}

export async function generateComputerInstallationReportPdf(
  data: ComputerInstallationReportData
): Promise<jsPDF> {
  const { contract, contractMachines = [], companyInfo = DEFAULT_COMPANY_INFO } = data;
  const doc = new jsPDF();
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 15;
  let y = margin;

  // Pre-load logo
  let logoImage: string | null = null;
  if (companyInfo.logo_url) {
    try {
      const response = await fetch(companyInfo.logo_url);
      const blob = await response.blob();
      logoImage = await new Promise<string>((resolve) => {
        const reader = new FileReader();
        reader.onloadend = () => resolve(reader.result as string);
        reader.readAsDataURL(blob);
      });
    } catch (error) {
      console.error("Error loading logo:", error);
    }
  }

  const drawCheckbox = (x: number, yPos: number, size = 4) => {
    doc.setDrawColor(0, 0, 0);
    doc.setLineWidth(0.3);
    doc.rect(x, yPos - 3, size, size);
  };

  const drawSectionHeader = (title: string, yPos: number): number => {
    const bannerW = 70;
    doc.setFillColor(...CORPORATE_BLUE);
    doc.rect(margin, yPos - 3.5, bannerW, 5.5, "F");
    doc.setTextColor(255, 255, 255);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8.5);
    doc.text(title, margin + 2, yPos + 0.5);
    // Linea sottile fino al margine destro
    doc.setDrawColor(...CORPORATE_BLUE);
    doc.setLineWidth(0.4);
    doc.line(margin + bannerW, yPos - 0.8, pageWidth - margin, yPos - 0.8);
    return yPos + 5;
  };

  const addFooter = (pageNum: number, totalPages: number) => {
    const footerY = pageHeight - 10;
    doc.setDrawColor(...CORPORATE_BLUE);
    doc.setLineWidth(0.4);
    doc.line(margin, footerY - 3, pageWidth - margin, footerY - 3);
    doc.setFontSize(7);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(...CORPORATE_BLUE);
    doc.text(`${companyInfo.address} - ${companyInfo.email}`, margin, footerY);
    doc.text(`Pagina ${pageNum} di ${totalPages}`, pageWidth - margin, footerY, { align: "right" });
  };

  const drawHeader = async () => {
    if (logoImage) {
      try {
        const maxLogoHeight = 16;
        const maxLogoWidth = 50;
        const img = new Image();
        img.src = logoImage;
        await new Promise<void>((resolve) => {
          if (img.complete) { resolve(); return; }
          img.onload = () => resolve();
          img.onerror = () => resolve();
        });
        const ratio = (img.naturalWidth || 1) / (img.naturalHeight || 1);
        let logoW = maxLogoHeight * ratio;
        let logoH = maxLogoHeight;
        if (logoW > maxLogoWidth) {
          logoW = maxLogoWidth;
          logoH = maxLogoWidth / ratio;
        }
        doc.addImage(logoImage, "PNG", margin, 10, logoW, logoH);
      } catch (e) {
        doc.setFontSize(16);
        doc.setFont("helvetica", "bold");
        doc.setTextColor(...CORPORATE_BLUE);
        doc.text("CN SOLUTION", margin, 22);
      }
    } else {
      doc.setFontSize(16);
      doc.setFont("helvetica", "bold");
      doc.setTextColor(...CORPORATE_BLUE);
      doc.text("CN SOLUTION", margin, 22);
    }

    doc.setFontSize(12);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(...CORPORATE_BLUE);
    doc.text("VERBALE DI CONSEGNA E INSTALLAZIONE", pageWidth / 2, 14, { align: "center" });
    doc.setFontSize(9);
    doc.text("APPARECCHIATURE INFORMATICHE", pageWidth / 2, 19, { align: "center" });

    doc.setFontSize(9);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(0, 0, 0);
    doc.text(`Rif. Contratto: ${contract.contract_number}`, pageWidth - margin, 25, { align: "right" });

    // Badge OMAGGIO
    if (contract.is_gift) {
      const badgeText = "OMAGGIO";
      doc.setFontSize(8);
      doc.setFont("helvetica", "bold");
      const badgeW = 24;
      const badgeX = pageWidth - margin - badgeW;
      const badgeY = 28;
      doc.setFillColor(...GIFT_GREEN);
      doc.roundedRect(badgeX, badgeY, badgeW, 5.5, 1.2, 1.2, "F");
      doc.setTextColor(255, 255, 255);
      doc.text(badgeText, badgeX + badgeW / 2, badgeY + 3.8, { align: "center" });
    }
  };

  // ============================
  // PAGE 1
  // ============================
  await drawHeader();
  y = 36;

  doc.setDrawColor(...CORPORATE_BLUE);
  doc.setLineWidth(0.8);
  doc.line(margin, y, pageWidth - margin, y);
  y += 6;

  // BOX DOPPIA COLONNA Cliente / Contratto
  const boxW = (pageWidth - 2 * margin - 4) / 2;
  const boxH = 28;
  const boxY = y;

  // Cliente
  doc.setDrawColor(...CORPORATE_BLUE);
  doc.setLineWidth(0.3);
  doc.rect(margin, boxY, boxW, boxH);
  doc.setFillColor(...CORPORATE_BLUE);
  doc.rect(margin, boxY, boxW, 5, "F");
  doc.setFontSize(8);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(255, 255, 255);
  doc.text("CLIENTE", margin + 2, boxY + 3.5);

  const client = contract.client;
  doc.setFontSize(8);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(0, 0, 0);
  let lineY = boxY + 9;
  const lineH = 4.2;
  const labelVal = (lbl: string, val: string, x: number, ly: number, maxW: number) => {
    doc.setFont("helvetica", "bold");
    doc.text(`${lbl}:`, x, ly);
    doc.setFont("helvetica", "normal");
    const lblWidth = doc.getTextWidth(`${lbl}: `);
    const truncated = doc.splitTextToSize(val || "—", maxW - lblWidth)[0] || "—";
    doc.text(truncated, x + lblWidth, ly);
  };
  labelVal("Rag. soc.", client?.company_name || "", margin + 2, lineY, boxW - 4); lineY += lineH;
  labelVal("P.IVA", client?.vat_number || "", margin + 2, lineY, boxW - 4); lineY += lineH;
  labelVal("C.F.", client?.fiscal_code || "", margin + 2, lineY, boxW - 4); lineY += lineH;
  labelVal("Indirizzo", client?.legal_address || "", margin + 2, lineY, boxW - 4);

  // Contratto
  const box2X = margin + boxW + 4;
  doc.setDrawColor(...CORPORATE_BLUE);
  doc.setLineWidth(0.3);
  doc.rect(box2X, boxY, boxW, boxH);
  doc.setFillColor(...CORPORATE_BLUE);
  doc.rect(box2X, boxY, boxW, 5, "F");
  doc.setFontSize(8);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(255, 255, 255);
  doc.text("CONTRATTO", box2X + 2, boxY + 3.5);

  doc.setFontSize(8);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(0, 0, 0);
  lineY = boxY + 9;
  const startDate = contract.start_date
    ? format(new Date(contract.start_date), "dd/MM/yyyy", { locale: it })
    : "—";
  labelVal("N°", contract.contract_number, box2X + 2, lineY, boxW - 4); lineY += lineH;
  labelVal("Tipo", "Noleggio Computer", box2X + 2, lineY, boxW - 4); lineY += lineH;
  labelVal("Decorrenza", startDate, box2X + 2, lineY, boxW - 4); lineY += lineH;
  // Canone con OMAGGIO
  doc.setFont("helvetica", "bold");
  doc.text("Canone:", box2X + 2, lineY);
  doc.setFont("helvetica", "normal");
  const cwLbl = doc.getTextWidth("Canone: ");
  if (contract.is_gift) {
    doc.setTextColor(...GIFT_GREEN);
    doc.setFont("helvetica", "bold");
    doc.text("OMAGGIO", box2X + 2 + cwLbl, lineY);
    doc.setTextColor(0, 0, 0);
  } else {
    const fee = contract.monthly_fee ?? 0;
    const dur = contract.duration_months ?? 0;
    doc.text(`€ ${fee.toFixed(2).replace(".", ",")}${dur ? ` × ${dur} mesi` : ""}`, box2X + 2 + cwLbl, lineY);
  }

  y = boxY + boxH + 4;

  // Persona di riferimento + luogo
  const firstMifMachine = contractMachines[0]?.machine;
  const machineAddress = [firstMifMachine?.installation_address, firstMifMachine?.installation_city]
    .filter(Boolean).join(", ");
  const installAddress = machineAddress || client?.installation_address || client?.legal_address || "";
  doc.setFontSize(8);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(0, 0, 0);
  doc.text("Luogo installazione:", margin, y);
  doc.setFont("helvetica", "normal");
  const lblW = doc.getTextWidth("Luogo installazione: ");
  doc.text(installAddress || "_".repeat(60), margin + lblW, y);
  y += 5;
  doc.setFont("helvetica", "bold");
  doc.text("Referente:", margin, y);
  doc.setFont("helvetica", "normal");
  doc.text("_".repeat(34), margin + 18, y);
  doc.setFont("helvetica", "bold");
  doc.text("Tel:", margin + 88, y);
  doc.setFont("helvetica", "normal");
  doc.text("_".repeat(20), margin + 96, y);
  doc.setFont("helvetica", "bold");
  doc.text("Email:", margin + 138, y);
  doc.setFont("helvetica", "normal");
  doc.text("_".repeat(15), margin + 148, y);
  y += 7;

  // APPARECCHIATURE CONSEGNATE
  y = drawSectionHeader("APPARECCHIATURE CONSEGNATE", y);

  const eqColWidths = [18, 24, 30, 28, 18, 38, 14]; // Tipo, Produttore, Modello, Matricola, Stato, Accessori, Test
  const eqTableWidth = eqColWidths.reduce((a, b) => a + b, 0);
  const eqTableX = margin;
  const rowH = 6.5;

  doc.setFillColor(...CORPORATE_BLUE);
  doc.rect(eqTableX, y, eqTableWidth, 6.5, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(7);
  doc.setFont("helvetica", "bold");

  let xPos = eqTableX;
  const eqHeaders = ["Tipo", "Produttore", "Modello", "Matricola", "Stato", "Accessori", "Test ON"];
  eqHeaders.forEach((h, i) => {
    doc.text(h, xPos + eqColWidths[i] / 2, y + 4.5, { align: "center" });
    xPos += eqColWidths[i];
  });
  y += 6.5;

  const minRows = 10;
  const totalRows = Math.max(minRows, contractMachines.length);
  let deliveredCount = 0;

  doc.setTextColor(0, 0, 0);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7);

  for (let row = 0; row < totalRows; row++) {
    const bgColor = row % 2 === 0 ? 248 : 255;
    doc.setFillColor(bgColor, bgColor, bgColor);
    doc.rect(eqTableX, y, eqTableWidth, rowH, "F");

    const cm = contractMachines[row];
    const m = cm?.machine;
    if (m) deliveredCount++;
    const accessoriesText = (cm?.accessories || [])
      .map(a => [a.description, a.serial_number ? `(SN: ${a.serial_number})` : null].filter(Boolean).join(" "))
      .filter(Boolean)
      .join(" • ") || (m?.notes || "");

    const cellValues = [
      m ? categoryLabel(m.category) : "",
      m?.brand || "",
      m?.model || "",
      m?.serial_number || "",
      conditionLabel(m?.condition),
      accessoriesText,
      "",
    ];

    xPos = eqTableX;
    eqColWidths.forEach((width, i) => {
      doc.setDrawColor(180, 180, 180);
      doc.setLineWidth(0.2);
      doc.rect(xPos, y, width, rowH);

      if (i === 6) {
        drawCheckbox(xPos + width / 2 - 2, y + 4.8);
      } else if (cellValues[i]) {
        const maxChars = Math.floor(width / 1.4);
        let txt = cellValues[i];
        if (txt.length > maxChars) txt = txt.substring(0, maxChars - 1) + "…";
        doc.text(txt, xPos + 1.5, y + 4.3);
      }
      xPos += width;
    });
    y += rowH;
  }

  // Totale
  y += 1.5;
  doc.setFontSize(7.5);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(...CORPORATE_BLUE);
  doc.text(`Totale apparecchiature consegnate: ${deliveredCount}`, eqTableX + eqTableWidth - 2, y, { align: "right" });
  doc.setFontSize(6);
  doc.setFont("helvetica", "italic");
  doc.setTextColor(110, 110, 110);
  doc.text("Dati pre-compilati dal contratto (MIF). Verificare e spuntare il test di accensione.", margin, y);
  y += 5;

  // DOTAZIONE SOFTWARE
  y = drawSectionHeader("DOTAZIONE SOFTWARE PREINSTALLATA", y);

  const swColWidths = [42, 28, 70, 30];
  const swTableWidth = swColWidths.reduce((a, b) => a + b, 0);

  doc.setFillColor(...CORPORATE_BLUE);
  doc.rect(margin, y, swTableWidth, 6.5, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(7);
  doc.setFont("helvetica", "bold");

  let swX = margin;
  const swHeaders = ["Sistema Operativo", "Versione", "Licenza / Codice", "Attivato"];
  swHeaders.forEach((h, i) => {
    doc.text(h, swX + swColWidths[i] / 2, y + 4.5, { align: "center" });
    swX += swColWidths[i];
  });
  y += 6.5;

  for (let r = 0; r < 3; r++) {
    const bg = r % 2 === 0 ? 248 : 255;
    doc.setFillColor(bg, bg, bg);
    doc.rect(margin, y, swTableWidth, rowH, "F");
    swX = margin;
    swColWidths.forEach((w, i) => {
      doc.setDrawColor(180, 180, 180);
      doc.setLineWidth(0.2);
      doc.rect(swX, y, w, rowH);
      if (i === 3) drawCheckbox(swX + w / 2 - 2, y + 4.8);
      swX += w;
    });
    y += rowH;
  }

  y += 4;

  // DOTAZIONE PERIFERICHE / ACCESSORI CONSEGNATI
  y = drawSectionHeader("PERIFERICHE E ACCESSORI CONSEGNATI", y);
  const perColWidths = [55, 30, 55, 30];
  const perTableWidth = perColWidths.reduce((a, b) => a + b, 0);
  doc.setFillColor(...CORPORATE_BLUE);
  doc.rect(margin, y, perTableWidth, 6.5, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(7);
  doc.setFont("helvetica", "bold");
  let perX = margin;
  const perHeaders = ["Descrizione", "Quantità", "Matricola / Note", "Consegnato"];
  perHeaders.forEach((h, i) => {
    doc.text(h, perX + perColWidths[i] / 2, y + 4.5, { align: "center" });
    perX += perColWidths[i];
  });
  y += 6.5;

  const peripheralPresets = [
    "Tastiera",
    "Mouse",
    "Monitor",
    "Cavi alimentazione",
    "Dock / Adattatori",
    "Altro: ____________________",
  ];
  peripheralPresets.forEach((label, r) => {
    const bg = r % 2 === 0 ? 248 : 255;
    doc.setFillColor(bg, bg, bg);
    doc.rect(margin, y, perTableWidth, rowH, "F");
    perX = margin;
    perColWidths.forEach((w, i) => {
      doc.setDrawColor(180, 180, 180);
      doc.setLineWidth(0.2);
      doc.rect(perX, y, w, rowH);
      if (i === 0) {
        doc.setFont("helvetica", "normal");
        doc.setFontSize(7);
        doc.setTextColor(0, 0, 0);
        doc.text(label, perX + 2, y + 4.3);
      } else if (i === 3) {
        drawCheckbox(perX + w / 2 - 2, y + 4.8);
      }
      perX += w;
    });
    y += rowH;
  });

  addFooter(1, 2);

  // ============================
  // PAGE 2
  // ============================
  doc.addPage();
  y = margin;

  doc.setFontSize(10);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(...CORPORATE_BLUE);
  doc.text("VERBALE DI CONSEGNA — APPARECCHIATURE INFORMATICHE", margin, y);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.text(`Rif. ${contract.contract_number}`, pageWidth - margin, y, { align: "right" });
  y += 3;
  doc.setDrawColor(...CORPORATE_BLUE);
  doc.setLineWidth(0.5);
  doc.line(margin, y, pageWidth - margin, y);
  y += 6;

  // CONFIGURAZIONE DI RETE (4 righe)
  y = drawSectionHeader("CONFIGURAZIONE DI RETE", y);
  const netColWidths = [45, 38, 42, 55];
  const netTableWidth = netColWidths.reduce((a, b) => a + b, 0);

  doc.setFillColor(...CORPORATE_BLUE);
  doc.rect(margin, y, netTableWidth, 6.5, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(7);
  doc.setFont("helvetica", "bold");
  let netX = margin;
  const netHeaders = ["Hostname", "Indirizzo IP", "MAC Address", "Dominio / Workgroup"];
  netHeaders.forEach((h, i) => {
    doc.text(h, netX + netColWidths[i] / 2, y + 4.5, { align: "center" });
    netX += netColWidths[i];
  });
  y += 6.5;

  for (let r = 0; r < 4; r++) {
    const bg = r % 2 === 0 ? 248 : 255;
    doc.setFillColor(bg, bg, bg);
    doc.rect(margin, y, netTableWidth, rowH, "F");
    netX = margin;
    netColWidths.forEach((w) => {
      doc.setDrawColor(180, 180, 180);
      doc.setLineWidth(0.2);
      doc.rect(netX, y, w, rowH);
      netX += w;
    });
    y += rowH;
  }
  y += 4;

  // CREDENZIALI E ACCESSI
  y = drawSectionHeader("CREDENZIALI E ACCESSI", y);
  doc.setFontSize(7.5);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(0, 0, 0);

  const credentials = [
    { lbl: "Account amministratore locale (utente)", check: "Password consegnata" },
    { lbl: "Password BIOS impostata", check: "Sì" },
    { lbl: "Account Microsoft / dominio", check: "Configurato" },
    { lbl: "Wi-Fi configurato (SSID)", check: "Sì" },
    { lbl: "Stampanti di rete configurate", check: "Sì" },
    { lbl: "Email configurata (client + account)", check: "Sì" },
  ];

  const credTableW = pageWidth - 2 * margin;
  const credLabelW = credTableW * 0.55;
  const credValueW = credTableW * 0.30;
  const credCheckW = credTableW * 0.15;

  credentials.forEach((c, idx) => {
    const bg = idx % 2 === 0 ? 248 : 255;
    doc.setFillColor(bg, bg, bg);
    doc.rect(margin, y, credTableW, 5.8, "F");
    doc.setDrawColor(200, 200, 200);
    doc.setLineWidth(0.15);
    doc.rect(margin, y, credLabelW, 5.8);
    doc.rect(margin + credLabelW, y, credValueW, 5.8);
    doc.rect(margin + credLabelW + credValueW, y, credCheckW, 5.8);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(0, 0, 0);
    doc.setFontSize(7.5);
    doc.text(c.lbl, margin + 1.5, y + 4);
    drawCheckbox(margin + credLabelW + credValueW + 2, y + 4.3);
    doc.setFontSize(6.5);
    doc.setTextColor(100, 100, 100);
    doc.text(c.check, margin + credLabelW + credValueW + 7, y + 4);
    y += 5.8;
  });
  y += 4;

  // CHECKLIST COLLAUDO (10 voci, 2 colonne)
  y = drawSectionHeader("CHECKLIST COLLAUDO", y);
  doc.setFontSize(7.5);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(0, 0, 0);

  const checks = [
    "Apparecchiatura integra, priva di danni estetici",
    "Accensione e POST verificati",
    "Periferiche (tastiera, mouse, monitor) funzionanti",
    "Batteria / UPS verificati",
    "Sistema operativo avviato correttamente",
    "Antivirus installato e aggiornato",
    "Aggiornamenti del SO applicati",
    "Backup configurato",
    "Connessione di rete cablata / Wi-Fi verificata",
    "Accesso a risorse condivise verificato",
  ];

  const checkColW = (pageWidth - 2 * margin) / 2;
  const checksPerCol = Math.ceil(checks.length / 2);
  const checkStartY = y;
  checks.forEach((item, idx) => {
    const col = Math.floor(idx / checksPerCol);
    const rowIdx = idx % checksPerCol;
    const cx = margin + col * checkColW;
    const cy = checkStartY + rowIdx * 4.8;
    drawCheckbox(cx, cy);
    const lines = doc.splitTextToSize(item, checkColW - 8);
    doc.text(lines[0], cx + 5, cy);
  });
  y = checkStartY + checksPerCol * 5 + 5;

  // NOTE TECNICHE / ANOMALIE
  y = drawSectionHeader("NOTE TECNICHE / ANOMALIE RISCONTRATE", y);
  const noteH = 18;
  doc.setDrawColor(180, 180, 180);
  doc.setLineWidth(0.25);
  doc.rect(margin, y, pageWidth - 2 * margin, noteH);
  // righe interne
  for (let i = 1; i < 4; i++) {
    doc.setDrawColor(220, 220, 220);
    doc.line(margin + 2, y + (noteH / 4) * i, pageWidth - margin - 2, y + (noteH / 4) * i);
  }
  y += noteH + 4;

  // DICHIARAZIONI DEL CLIENTE (box grigio)
  y = drawSectionHeader("DICHIARAZIONI DEL CLIENTE", y);
  const declarations = [
    "Apparecchiature consegnate integre, funzionanti e conformi al contratto (Art. 2).",
    "Eventuali vizi visibili da comunicare per iscritto entro 5 giorni lavorativi (Art. 2 c.4).",
    "Smaltimento imballaggi a carico del cliente (Art. 2 c.5).",
    "Assistenza software esclusa dal canone (Art. 4 / Art. 8).",
    "Cliente responsabile della propria infrastruttura IT — rete, backup, sicurezza (Art. 7).",
    "Ricevuta 1 (una) ora di carnet assistenza inclusa nel contratto (Art. 9).",
    "Le credenziali sono state ricevute in modalità sicura e custodite con riservatezza.",
  ];

  // box grigio attorno
  const decStartY = y - 2;
  doc.setFillColor(248, 250, 253);
  const decRows = declarations.length;
  const decBoxH = decRows * 4.5 + 4;
  doc.rect(margin, decStartY, pageWidth - 2 * margin, decBoxH, "F");
  doc.setDrawColor(200, 210, 225);
  doc.setLineWidth(0.3);
  doc.rect(margin, decStartY, pageWidth - 2 * margin, decBoxH);

  doc.setFontSize(7);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(0, 0, 0);
  let decY = y + 1;
  declarations.forEach((item) => {
    drawCheckbox(margin + 2, decY);
    const lines = doc.splitTextToSize(item, pageWidth - 2 * margin - 12);
    doc.text(lines[0], margin + 7, decY);
    decY += 4.5;
  });
  y = decStartY + decBoxH + 4;

  // DATA + LUOGO
  doc.setFontSize(7.5);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(0, 0, 0);
  doc.text("Luogo:", margin, y);
  doc.setFont("helvetica", "normal");
  doc.text("_".repeat(28), margin + 11, y);
  doc.setFont("helvetica", "bold");
  doc.text("Data:", margin + 90, y);
  doc.setFont("helvetica", "normal");
  doc.text(startDate, margin + 100, y);
  y += 6;

  // Firme — 3 colonne
  doc.setDrawColor(...CORPORATE_BLUE);
  doc.setLineWidth(0.4);
  doc.line(margin, y, pageWidth - margin, y);
  y += 4;

  const colW = (pageWidth - 2 * margin) / 3;
  const c1X = margin;
  const c2X = margin + colW;
  const c3X = margin + 2 * colW;

  doc.setFontSize(7);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(...CORPORATE_BLUE);
  doc.text("Tecnico installatore", c1X + colW / 2, y, { align: "center" });
  doc.text("Responsabile IT cliente", c2X + colW / 2, y, { align: "center" });
  doc.text("Timbro e Firma legale rappr.", c3X + colW / 2, y, { align: "center" });
  y += 4;

  doc.setFontSize(6.5);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(80, 80, 80);
  doc.text("Nome e Cognome (stampatello):", c1X + colW / 2, y, { align: "center" });
  doc.text("Nome e Cognome (stampatello):", c2X + colW / 2, y, { align: "center" });
  doc.text("Nome e Cognome (stampatello):", c3X + colW / 2, y, { align: "center" });
  y += 4;
  doc.setTextColor(0, 0, 0);
  const sigLineW = colW - 8;
  doc.setDrawColor(140, 140, 140);
  doc.setLineWidth(0.2);
  doc.line(c1X + 4, y, c1X + 4 + sigLineW, y);
  doc.line(c2X + 4, y, c2X + 4 + sigLineW, y);
  doc.line(c3X + 4, y, c3X + 4 + sigLineW, y);
  y += 9;
  doc.setFontSize(6.5);
  doc.setTextColor(80, 80, 80);
  doc.text("Firma:", c1X + colW / 2, y, { align: "center" });
  doc.text("Firma:", c2X + colW / 2, y, { align: "center" });
  doc.text("Firma:", c3X + colW / 2, y, { align: "center" });
  y += 5;
  doc.line(c1X + 4, y, c1X + 4 + sigLineW, y);
  doc.line(c2X + 4, y, c2X + 4 + sigLineW, y);
  doc.line(c3X + 4, y, c3X + 4 + sigLineW, y);

  addFooter(2, 2);

  return doc;
}

export async function downloadComputerInstallationReportPdf(
  data: ComputerInstallationReportData,
  filename?: string
): Promise<void> {
  const doc = await generateComputerInstallationReportPdf(data);
  const contractCode = data.contract.contract_number.replace(/\//g, "_");
  const defaultFilename = `Verbale_Consegna_Computer_${contractCode}.pdf`;
  doc.save(filename || defaultFilename);
}

export async function printComputerInstallationReportPdf(
  data: ComputerInstallationReportData
): Promise<void> {
  const doc = await generateComputerInstallationReportPdf(data);
  const blob = doc.output("blob");
  const url = URL.createObjectURL(blob);
  const printWindow = window.open(url);
  if (printWindow) {
    printWindow.onload = () => {
      printWindow.print();
    };
  }
}
