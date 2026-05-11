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

interface MachineData {
  id: string;
  brand: string;
  model: string;
  serial_number: string;
  installation_address?: string | null;
  installation_city?: string | null;
  category?: string | null;
  notes?: string | null;
}

interface MifMachineRow {
  machine?: MachineData & { condition?: string | null };
  accessories?: Array<{
    code?: string | null;
    description?: string | null;
    category?: string | null;
    serial_number?: string | null;
  }>;
}

export interface InstallationReportData {
  contract: Omit<Contract, "client" | "machine"> & {
    client?: ClientData | null;
    machine?: MachineData | null;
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

const CORPORATE_BLUE: [number, number, number] = [0, 74, 147];
const GIFT_GREEN: [number, number, number] = [22, 163, 74];

const TYPE_LABELS: Record<string, string> = {
  noleggio: "Noleggio Diretto",
  noleggio_finanziato: "Noleggio Finanziato",
  costo_copia: "Costo Copia",
  carnet_ore: "Carnet Ore",
  noleggio_computer: "Noleggio Computer",
  assistenza_firewall: "Assistenza Firewall",
};

function contractTypeLabel(t?: string | null): string {
  if (!t) return "Contratto";
  return TYPE_LABELS[t] || t;
}

interface SedeGroup {
  key: string;
  address: string;
  machines: MifMachineRow[];
}

/**
 * Raggruppa le MIF per sede di installazione.
 * Chiave normalizzata su address + city (trim + lowercase).
 */
function groupMachinesByLocation(rows: MifMachineRow[]): SedeGroup[] {
  if (!rows.length) return [{ key: "", address: "", machines: [] }];
  const map = new Map<string, SedeGroup>();
  for (const r of rows) {
    const m = r.machine;
    const addr = (m?.installation_address || "").trim();
    const city = (m?.installation_city || "").trim();
    const key = `${addr.toLowerCase()}|${city.toLowerCase()}`;
    const display = [addr, city].filter(Boolean).join(", ") || "Sede non specificata";
    if (!map.has(key)) {
      map.set(key, { key, address: display, machines: [] });
    }
    map.get(key)!.machines.push(r);
  }
  return Array.from(map.values());
}

export async function generateInstallationReportPdf(
  data: InstallationReportData
): Promise<jsPDF> {
  const { contract, contractMachines = [], companyInfo = DEFAULT_COMPANY_INFO } = data;
  const doc = new jsPDF();
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 15;

  // Pre-load logo (una sola volta per tutto il documento)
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

  const sedi = groupMachinesByLocation(contractMachines);
  const isMultiSede = sedi.length > 1;

  // Helpers condivisi
  const drawCheckbox = (x: number, yPos: number, size = 4) => {
    doc.setDrawColor(0, 0, 0);
    doc.setLineWidth(0.3);
    doc.rect(x, yPos - 3, size, size);
  };

  const drawSectionHeader = (title: string, yPos: number): number => {
    const bannerW = 80;
    doc.setFillColor(...CORPORATE_BLUE);
    doc.rect(margin, yPos - 3.5, bannerW, 5.5, "F");
    doc.setTextColor(255, 255, 255);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8.5);
    doc.text(title, margin + 2, yPos + 0.5);
    doc.setDrawColor(...CORPORATE_BLUE);
    doc.setLineWidth(0.4);
    doc.line(margin + bannerW, yPos - 0.8, pageWidth - margin, yPos - 0.8);
    return yPos + 5;
  };

  // Stato pagine: registriamo i page-number da rinumerare alla fine per ogni sede
  type PageRef = { pageNum: number; sedeIdx: number; sedeLabel: string; sedeAddress: string };
  const pageRefs: PageRef[] = [];

  const drawHeader = async (sedeIdx: number, sedeAddress: string) => {
    if (logoImage) {
      try {
        const maxLogoHeight = 16;
        const maxLogoWidth = 50;
        const img = new Image();
        img.src = logoImage;
        await new Promise<void>((resolve) => {
          if (img.complete) {
            resolve();
            return;
          }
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
    doc.text("VERBALE DI INSTALLAZIONE", pageWidth / 2, 14, { align: "center" });
    doc.setFontSize(9);
    doc.text("MACCHINE MULTIFUNZIONE / STAMPANTI", pageWidth / 2, 19, { align: "center" });

    doc.setFontSize(9);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(0, 0, 0);
    doc.text(`Rif. Contratto: ${contract.contract_number}`, pageWidth - margin, 25, { align: "right" });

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

    // Banda sede (solo se multi-sede)
    if (isMultiSede) {
      const bandY = 30.5;
      doc.setFillColor(...CORPORATE_BLUE);
      doc.rect(margin, bandY, pageWidth - 2 * margin, 5.2, "F");
      doc.setFontSize(8);
      doc.setFont("helvetica", "bold");
      doc.setTextColor(255, 255, 255);
      const sedeLabel = `SEDE ${sedeIdx + 1} di ${sedi.length}: ${sedeAddress}`;
      doc.text(sedeLabel, margin + 2, bandY + 3.5);
    }
  };

  const startPage = (sedeIdx: number, sedeAddress: string, isFirstSedePage: boolean) => {
    if (!isFirstSedePage || sedeIdx > 0 || pageRefs.length > 0) {
      doc.addPage();
    }
    const pageNum = doc.getNumberOfPages();
    pageRefs.push({
      pageNum,
      sedeIdx,
      sedeLabel: isMultiSede ? `Sede ${sedeIdx + 1}/${sedi.length}` : "",
      sedeAddress,
    });
  };

  const labelVal = (lbl: string, val: string, x: number, ly: number, maxW: number) => {
    doc.setFont("helvetica", "bold");
    doc.text(`${lbl}:`, x, ly);
    doc.setFont("helvetica", "normal");
    const lblWidth = doc.getTextWidth(`${lbl}: `);
    const truncated = doc.splitTextToSize(val || "—", maxW - lblWidth)[0] || "—";
    doc.text(truncated, x + lblWidth, ly);
  };

  // Render una sede completa (3 pagine: dettaglio + PC + scansioni/checklist)
  const renderSede = async (sede: SedeGroup, sedeIdx: number) => {
    const { machines: sedeMachines, address: sedeAddress } = sede;
    const startDate = contract.start_date
      ? format(new Date(contract.start_date), "dd/MM/yyyy", { locale: it })
      : "—";

    // ============================
    // PAGINA 1 — Cliente + Macchine
    // ============================
    startPage(sedeIdx, sedeAddress, true);
    await drawHeader(sedeIdx, sedeAddress);
    let y = isMultiSede ? 40 : 36;

    doc.setDrawColor(...CORPORATE_BLUE);
    doc.setLineWidth(0.8);
    doc.line(margin, y, pageWidth - margin, y);
    y += 6;

    // BOX Cliente / Contratto
    const boxW = (pageWidth - 2 * margin - 4) / 2;
    const boxH = 28;
    const boxY = y;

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
    labelVal("Rag. soc.", client?.company_name || "", margin + 2, lineY, boxW - 4); lineY += lineH;
    labelVal("P.IVA", client?.vat_number || "", margin + 2, lineY, boxW - 4); lineY += lineH;
    labelVal("C.F.", client?.fiscal_code || "", margin + 2, lineY, boxW - 4); lineY += lineH;
    labelVal("Indirizzo", client?.legal_address || "", margin + 2, lineY, boxW - 4);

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
    labelVal("N°", contract.contract_number, box2X + 2, lineY, boxW - 4); lineY += lineH;
    labelVal("Tipo", contractTypeLabel(contract.contract_type as string), box2X + 2, lineY, boxW - 4); lineY += lineH;
    labelVal("Decorrenza", startDate, box2X + 2, lineY, boxW - 4); lineY += lineH;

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
      doc.text(
        `€ ${fee.toFixed(2).replace(".", ",")}${dur ? ` × ${dur} mesi` : ""}`,
        box2X + 2 + cwLbl,
        lineY
      );
    }

    y = boxY + boxH + 4;

    // Luogo installazione = sede corrente
    const installAddress = sedeAddress || client?.installation_address || client?.legal_address || "";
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

    // MACCHINE INSTALLATE (solo della sede)
    y = drawSectionHeader("MACCHINE INSTALLATE IN QUESTA SEDE", y);

    const mColWidths = [22, 28, 36, 32, 38, 14];
    const mTableWidth = mColWidths.reduce((a, b) => a + b, 0);
    const rowH = 6.5;

    doc.setFillColor(...CORPORATE_BLUE);
    doc.rect(margin, y, mTableWidth, 6.5, "F");
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(7);
    doc.setFont("helvetica", "bold");
    let xPos = margin;
    const mHeaders = ["Tipo", "Produttore", "Modello", "Matricola", "Accessori", "Test ON"];
    mHeaders.forEach((h, i) => {
      doc.text(h, xPos + mColWidths[i] / 2, y + 4.5, { align: "center" });
      xPos += mColWidths[i];
    });
    y += 6.5;

    const minMachineRows = 4;
    const totalMachineRows = Math.max(minMachineRows, sedeMachines.length);
    let installedCount = 0;

    doc.setTextColor(0, 0, 0);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7);

    for (let row = 0; row < totalMachineRows; row++) {
      const bgColor = row % 2 === 0 ? 248 : 255;
      doc.setFillColor(bgColor, bgColor, bgColor);
      doc.rect(margin, y, mTableWidth, rowH, "F");

      const cm = sedeMachines[row];
      const m = cm?.machine;
      if (m) installedCount++;
      const accessoriesText =
        (cm?.accessories || [])
          .map((a) =>
            [a.description, a.serial_number ? `(SN: ${a.serial_number})` : null]
              .filter(Boolean)
              .join(" ")
          )
          .filter(Boolean)
          .join(" • ") || (m?.notes || "");

      const cellValues = [
        m?.category || (m ? "MFP" : ""),
        m?.brand || "",
        m?.model || "",
        m?.serial_number || "",
        accessoriesText,
        "",
      ];

      xPos = margin;
      mColWidths.forEach((width, i) => {
        doc.setDrawColor(180, 180, 180);
        doc.setLineWidth(0.2);
        doc.rect(xPos, y, width, rowH);

        if (i === 5) {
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

    y += 1.2;
    doc.setFontSize(7);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(...CORPORATE_BLUE);
    doc.text(`Totale macchine installate in questa sede: ${installedCount}`, margin + mTableWidth - 2, y, { align: "right" });
    y += 4;

    // POSTAZIONI / PC COLLEGATI (14 righe) — stessa pagina
    y = drawSectionHeader("POSTAZIONI / PC COLLEGATI", y);

    const pcColWidths = [32, 30, 26, 28, 25, 29];
    const pcTableWidth = pcColWidths.reduce((a, b) => a + b, 0);

    doc.setFillColor(...CORPORATE_BLUE);
    doc.rect(margin, y, pcTableWidth, 6.5, "F");
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(7);
    doc.setFont("helvetica", "bold");
    let pcX = margin;
    const pcHeaders = ["Nome PC", "Utente / SO", "Indirizzo IP", "Driver", "Test Stampa", "Test Scan"];
    pcHeaders.forEach((h, i) => {
      doc.text(h, pcX + pcColWidths[i] / 2, y + 4.5, { align: "center" });
      pcX += pcColWidths[i];
    });
    y += 6.5;

    doc.setTextColor(0, 0, 0);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7);

    const PC_ROWS = 14;
    const compactRowH = 5.2;
    for (let row = 0; row < PC_ROWS; row++) {
      const bg = row % 2 === 0 ? 248 : 255;
      doc.setFillColor(bg, bg, bg);
      doc.rect(margin, y, pcTableWidth, compactRowH, "F");
      pcX = margin;
      pcColWidths.forEach((w, i) => {
        doc.setDrawColor(180, 180, 180);
        doc.setLineWidth(0.2);
        doc.rect(pcX, y, w, compactRowH);
        if (i === 4 || i === 5) drawCheckbox(pcX + w / 2 - 2, y + 4);
        pcX += w;
      });
      y += compactRowH;
    }

    y += 2;
    doc.setFontSize(6.5);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(0, 0, 0);
    doc.text(`N° PC configurati: ______`, margin, y);
    doc.text(`N° tablet/notebook: ______`, margin + 55, y);
    doc.text(`N° smartphone: ______`, margin + 115, y);

    // ============================
    // PAGINA 2 — Scansioni (14 righe) + MPS + Checklist + Firme
    // ============================
    startPage(sedeIdx, sedeAddress, false);
    await drawHeader(sedeIdx, sedeAddress);
    y = isMultiSede ? 40 : 36;

    doc.setDrawColor(...CORPORATE_BLUE);
    doc.setLineWidth(0.5);
    doc.line(margin, y, pageWidth - margin, y);
    y += 5;

    // CONFIGURAZIONE SCANSIONE (14 righe in un'unica tabella)
    y = drawSectionHeader("CONFIGURAZIONE SCANSIONE / CARTELLA CONDIVISA", y);
    const scanColWidths = [28, 22, 38, 50, 22, 20];
    const scanTableWidth = scanColWidths.reduce((a, b) => a + b, 0);

    doc.setFillColor(...CORPORATE_BLUE);
    doc.rect(margin, y, scanTableWidth, 6.5, "F");
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(7);
    doc.setFont("helvetica", "bold");
    let scanX = margin;
    const scanHeaders = ["Nome PC", "Protocollo", "Nome Cartella", "Percorso Cartella", "Test Scan", "Esito"];
    scanHeaders.forEach((h, i) => {
      doc.text(h, scanX + scanColWidths[i] / 2, y + 4.5, { align: "center" });
      scanX += scanColWidths[i];
    });
    y += 6.5;

    doc.setTextColor(0, 0, 0);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7);

    const SCAN_ROWS = 14;
    for (let row = 0; row < SCAN_ROWS; row++) {
      const bg = row % 2 === 0 ? 248 : 255;
      doc.setFillColor(bg, bg, bg);
      doc.rect(margin, y, scanTableWidth, compactRowH, "F");
      scanX = margin;
      scanColWidths.forEach((w, i) => {
        doc.setDrawColor(180, 180, 180);
        doc.setLineWidth(0.2);
        doc.rect(scanX, y, w, compactRowH);
        if (i === 4 || i === 5) drawCheckbox(scanX + w / 2 - 2, y + 4);
        scanX += w;
      });
      y += compactRowH;
    }
    y += 2;
    doc.setFontSize(5.8);
    doc.setFont("helvetica", "italic");
    doc.setTextColor(110, 110, 110);
    doc.text(
      "Protocollo: SMB / FTP / EMAIL — Specificare per ciascuna postazione.",
      margin,
      y
    );
    y += 4;

    // MPS MONITOR (compatto: 1 riga unica con 4 voci)
    y = drawSectionHeader("CONFIGURAZIONE MPS MONITOR / EPP ERS", y);
    doc.setFontSize(7);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(0, 0, 0);

    const mpsItems = [
      "Sistema di monitoraggio configurato",
      "Agente installato sul PC indicato",
      "Postazioni configurate e funzionanti",
      "Test invio letture / contatori OK",
    ];
    // 2x2 grid
    const mpsColW = (pageWidth - 2 * margin) / 2;
    mpsItems.forEach((lbl, idx) => {
      const col = idx % 2;
      const rowI = Math.floor(idx / 2);
      const cx = margin + col * mpsColW;
      const cy = y + rowI * 5;
      drawCheckbox(cx, cy);
      doc.setFontSize(7);
      doc.setTextColor(0, 0, 0);
      doc.text(lbl, cx + 5, cy);
    });
    y += 2 * 5 + 3;

    // CHECKLIST COLLAUDO (2 colonne)
    y = drawSectionHeader("CHECKLIST COLLAUDO", y);
    const checks = [
      "Macchine integre, prive di danni estetici",
      "Accensione e auto-test verificati",
      "Cassetti carta caricati e funzionanti",
      "Toner / cartucce installati correttamente",
      "Stampa di prova B/N e colore eseguita",
      "Scansione di prova eseguita",
      "Test fax (se presente) eseguito",
      "Configurazione di rete verificata",
      "Cartelle di scansione condivise raggiungibili",
      "MPS Monitor / EPP attivo e funzionante",
    ];
    const checkColW = (pageWidth - 2 * margin) / 2;
    const checksPerCol = Math.ceil(checks.length / 2);
    const checkStartY = y;
    doc.setFontSize(7);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(0, 0, 0);
    checks.forEach((item, idx) => {
      const col = Math.floor(idx / checksPerCol);
      const rowIdx = idx % checksPerCol;
      const cx = margin + col * checkColW;
      const cy = checkStartY + rowIdx * 4.5;
      drawCheckbox(cx, cy);
      const lines = doc.splitTextToSize(item, checkColW - 8);
      doc.text(lines[0], cx + 5, cy);
    });
    y = checkStartY + checksPerCol * 4.5 + 4;

    // NOTE TECNICHE (compatto)
    y = drawSectionHeader("NOTE TECNICHE / ANOMALIE", y);
    const noteH = 10;
    doc.setDrawColor(180, 180, 180);
    doc.setLineWidth(0.25);
    doc.rect(margin, y, pageWidth - 2 * margin, noteH);
    doc.setDrawColor(220, 220, 220);
    doc.line(margin + 2, y + noteH / 2, pageWidth - margin - 2, y + noteH / 2);
    y += noteH + 3;

    // DICHIARAZIONI (compatto: font ridotto + padding stretto)
    y = drawSectionHeader("DICHIARAZIONI E CLAUSOLE", y);
    const declarations = [
      "Macchine installate, configurate e funzionanti — collaudo verificato in contraddittorio.",
      "Eventuali vizi visibili da comunicare per iscritto entro 5 giorni lavorativi.",
      "Nuove installazioni / postazioni aggiuntive saranno soggette a intervento a pagamento.",
      "Formattazione PC, modifica cartelle scansione, cambio modem o IP: intervento a pagamento.",
      "Configurazioni valide e funzionanti al termine intervento; variazioni successive non dipendono dal tecnico.",
      "Sistema MPS / EPP: rimozione o sostituzione PC senza preavviso esonera dai ritardi consegna consumabili.",
    ];

    const decStartY = y - 1.5;
    doc.setFillColor(248, 250, 253);
    const decBoxH = declarations.length * 3.6 + 3;
    doc.rect(margin, decStartY, pageWidth - 2 * margin, decBoxH, "F");
    doc.setDrawColor(200, 210, 225);
    doc.setLineWidth(0.3);
    doc.rect(margin, decStartY, pageWidth - 2 * margin, decBoxH);

    doc.setFontSize(6.3);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(0, 0, 0);
    let decY = y + 1;
    declarations.forEach((item) => {
      drawCheckbox(margin + 2, decY, 3);
      const lines = doc.splitTextToSize(item, pageWidth - 2 * margin - 12);
      doc.text(lines[0], margin + 7, decY);
      decY += 3.6;
    });
    y = decStartY + decBoxH + 3;

    // DATA + LUOGO
    doc.setFontSize(7);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(0, 0, 0);
    doc.text("Luogo:", margin, y);
    doc.setFont("helvetica", "normal");
    doc.text("_".repeat(28), margin + 11, y);
    doc.setFont("helvetica", "bold");
    doc.text("Data:", margin + 90, y);
    doc.setFont("helvetica", "normal");
    doc.text(startDate, margin + 100, y);
    y += 5;

    // FIRME
    doc.setDrawColor(...CORPORATE_BLUE);
    doc.setLineWidth(0.4);
    doc.line(margin, y, pageWidth - margin, y);
    y += 3.5;

    const colW = (pageWidth - 2 * margin) / 3;
    const c1X = margin;
    const c2X = margin + colW;
    const c3X = margin + 2 * colW;

    doc.setFontSize(6.8);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(...CORPORATE_BLUE);
    doc.text("Tecnico installatore", c1X + colW / 2, y, { align: "center" });
    doc.text("Responsabile cliente", c2X + colW / 2, y, { align: "center" });
    doc.text("Timbro e Firma legale rappr.", c3X + colW / 2, y, { align: "center" });
    y += 3.5;

    doc.setFontSize(6);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(80, 80, 80);
    doc.text("Nome e Cognome:", c1X + colW / 2, y, { align: "center" });
    doc.text("Nome e Cognome:", c2X + colW / 2, y, { align: "center" });
    doc.text("Nome e Cognome:", c3X + colW / 2, y, { align: "center" });
    y += 3.5;
    const sigLineW = colW - 8;
    doc.setDrawColor(140, 140, 140);
    doc.setLineWidth(0.2);
    doc.line(c1X + 4, y, c1X + 4 + sigLineW, y);
    doc.line(c2X + 4, y, c2X + 4 + sigLineW, y);
    doc.line(c3X + 4, y, c3X + 4 + sigLineW, y);
    y += 7;
    doc.setFontSize(6);
    doc.setTextColor(80, 80, 80);
    doc.text("Firma:", c1X + colW / 2, y, { align: "center" });
    doc.text("Firma:", c2X + colW / 2, y, { align: "center" });
    doc.text("Firma:", c3X + colW / 2, y, { align: "center" });
    y += 4;
    doc.line(c1X + 4, y, c1X + 4 + sigLineW, y);
    doc.line(c2X + 4, y, c2X + 4 + sigLineW, y);
    doc.line(c3X + 4, y, c3X + 4 + sigLineW, y);
  };

  // Render tutte le sedi
  for (let i = 0; i < sedi.length; i++) {
    await renderSede(sedi[i], i);
  }

  // ============================
  // FOOTER finale: rinumerazione per sede
  // ============================
  // Raggruppiamo le pagine per sede per calcolare "Pag X di Y" per sede
  const pagesBySede = new Map<number, PageRef[]>();
  pageRefs.forEach((p) => {
    if (!pagesBySede.has(p.sedeIdx)) pagesBySede.set(p.sedeIdx, []);
    pagesBySede.get(p.sedeIdx)!.push(p);
  });

  pageRefs.forEach((p) => {
    doc.setPage(p.pageNum);
    const sedePages = pagesBySede.get(p.sedeIdx)!;
    const localIdx = sedePages.findIndex((sp) => sp.pageNum === p.pageNum) + 1;
    const localTot = sedePages.length;
    const footerY = pageHeight - 10;
    doc.setDrawColor(...CORPORATE_BLUE);
    doc.setLineWidth(0.4);
    doc.line(margin, footerY - 3, pageWidth - margin, footerY - 3);
    doc.setFontSize(7);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(...CORPORATE_BLUE);
    doc.text(`${companyInfo.address} - ${companyInfo.email}`, margin, footerY);
    const pagLabel = isMultiSede
      ? `${p.sedeLabel} — Pag ${localIdx} di ${localTot}`
      : `Pagina ${localIdx} di ${localTot}`;
    doc.text(pagLabel, pageWidth - margin, footerY, { align: "right" });
  });

  return doc;
}

export async function downloadInstallationReportPdf(
  data: InstallationReportData,
  filename?: string
): Promise<void> {
  const doc = await generateInstallationReportPdf(data);
  const contractCode = data.contract.contract_number.replace(/\//g, "_");
  const defaultFilename = `Verbale_Installazione_${contractCode}.pdf`;
  doc.save(filename || defaultFilename);
}

export async function printInstallationReportPdf(
  data: InstallationReportData
): Promise<void> {
  const doc = await generateInstallationReportPdf(data);
  const blob = doc.output("blob");
  const url = URL.createObjectURL(blob);
  const printWindow = window.open(url, "_blank");
  if (printWindow) {
    printWindow.onload = () => {
      printWindow.print();
    };
  }
}
