import jsPDF from "jspdf";
import { format } from "date-fns";
import { it } from "date-fns/locale";

export interface SignedContractData {
  contract: {
    contract_number: string;
    contract_type: string;
    monthly_fee?: number;
    duration_months?: number;
    start_date?: string;
    end_date?: string;
    client?: {
      company_name: string;
      legal_address?: string;
      vat_number?: string;
      fiscal_code?: string;
    };
    machine?: {
      brand?: string;
      model?: string;
      serial_number?: string;
    };
  };
  signature: {
    signer_name: string;
    signer_email: string;
    signer_phone?: string;
    signed_at: string;
    ip_address: string;
    user_agent: string;
    otp_channel: string;
  };
  auditTrail: {
    document_hash: string;
    device_fingerprint: string;
    consent_text: string;
    eidas_clause_text: string;
    consent_accepted_at: string;
  };
  identityDocumentBase64?: string;
  identityDocumentType?: string;
}

const CONTRACT_TYPE_LABELS: Record<string, string> = {
  noleggio: "Noleggio",
  noleggio_diretto: "Noleggio Diretto",
  noleggio_finanziato: "Noleggio Finanziato",
  full_service: "Full Service",
  costo_copia: "Costo Copia",
  manutenzione: "Manutenzione",
  carnet_ore: "Carnet Ore",
};

export async function generateSignedContractPdf(data: SignedContractData): Promise<Blob> {
  const doc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4",
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 20;
  const contentWidth = pageWidth - 2 * margin;
  let y = margin;

  // Colors
  const primaryColor: [number, number, number] = [41, 98, 255];
  const textColor: [number, number, number] = [30, 30, 30];
  const mutedColor: [number, number, number] = [100, 100, 100];
  const successColor: [number, number, number] = [34, 197, 94];

  // Helper functions
  const addText = (text: string, x: number, yPos: number, options?: { 
    fontSize?: number; 
    fontStyle?: "normal" | "bold" | "italic"; 
    color?: [number, number, number];
    maxWidth?: number;
  }) => {
    doc.setFontSize(options?.fontSize || 10);
    doc.setFont("helvetica", options?.fontStyle || "normal");
    doc.setTextColor(...(options?.color || textColor));
    if (options?.maxWidth) {
      doc.text(text, x, yPos, { maxWidth: options.maxWidth });
    } else {
      doc.text(text, x, yPos);
    }
  };

  const addSection = (title: string, yPos: number): number => {
    doc.setFillColor(245, 245, 245);
    doc.rect(margin, yPos, contentWidth, 8, "F");
    addText(title, margin + 3, yPos + 5.5, { fontSize: 11, fontStyle: "bold", color: primaryColor });
    return yPos + 12;
  };

  const addLine = (label: string, value: string, yPos: number): number => {
    addText(label + ":", margin + 3, yPos, { fontSize: 9, fontStyle: "bold" });
    addText(value || "N/D", margin + 50, yPos, { fontSize: 9, maxWidth: contentWidth - 55 });
    return yPos + 5;
  };

  // ============ HEADER ============
  addText("CN SOLUTION", margin, y, { fontSize: 20, fontStyle: "bold", color: primaryColor });
  y += 8;
  addText("CONTRATTO FIRMATO DIGITALMENTE", margin, y, { fontSize: 14, fontStyle: "bold" });
  y += 6;
  addText(`Documento generato il ${format(new Date(), "dd MMMM yyyy 'alle' HH:mm:ss", { locale: it })}`, margin, y, { fontSize: 9, color: mutedColor });
  y += 12;

  // ============ BADGE FIRMA VALIDA ============
  doc.setFillColor(...successColor);
  doc.roundedRect(margin, y, contentWidth, 12, 2, 2, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(12);
  doc.setFont("helvetica", "bold");
  doc.text("✓ FIRMA ELETTRONICA VALIDA - OTP VERIFICATO", pageWidth / 2, y + 8, { align: "center" });
  y += 18;

  // ============ DETTAGLI CONTRATTO ============
  y = addSection("DETTAGLI CONTRATTO", y);
  y = addLine("Numero Contratto", data.contract.contract_number, y);
  y = addLine("Tipo Contratto", CONTRACT_TYPE_LABELS[data.contract.contract_type] || data.contract.contract_type, y);
  if (data.contract.client) {
    y = addLine("Cliente", data.contract.client.company_name, y);
    if (data.contract.client.legal_address) {
      y = addLine("Indirizzo", data.contract.client.legal_address, y);
    }
    if (data.contract.client.vat_number) {
      y = addLine("P.IVA", data.contract.client.vat_number, y);
    }
    if (data.contract.client.fiscal_code) {
      y = addLine("Codice Fiscale", data.contract.client.fiscal_code, y);
    }
  }
  if (data.contract.machine) {
    const machineInfo = [data.contract.machine.brand, data.contract.machine.model, data.contract.machine.serial_number]
      .filter(Boolean)
      .join(" - ");
    if (machineInfo) {
      y = addLine("Macchina", machineInfo, y);
    }
  }
  if (data.contract.monthly_fee) {
    y = addLine("Canone Mensile + IVA", `€ ${data.contract.monthly_fee.toFixed(2)}`, y);
  }
  if (data.contract.duration_months) {
    y = addLine("Durata", `${data.contract.duration_months} mesi`, y);
  }
  if (data.contract.start_date) {
    y = addLine("Data Inizio", format(new Date(data.contract.start_date), "dd/MM/yyyy"), y);
  }
  if (data.contract.end_date) {
    y = addLine("Data Fine", format(new Date(data.contract.end_date), "dd/MM/yyyy"), y);
  }
  y += 5;

  // ============ FIRMA ELETTRONICA ============
  y = addSection("FIRMA ELETTRONICA OTP", y);
  y = addLine("Firmatario", data.signature.signer_name, y);
  y = addLine("Email", data.signature.signer_email, y);
  if (data.signature.signer_phone) {
    y = addLine("Telefono", data.signature.signer_phone, y);
  }
  y = addLine("Data/Ora Firma", format(new Date(data.signature.signed_at), "dd/MM/yyyy HH:mm:ss"), y);
  y = addLine("Metodo", data.signature.otp_channel === "otp_email" ? "OTP via Email" : "OTP via WhatsApp", y);
  y += 5;

  // ============ AUDIT TRAIL ============
  y = addSection("AUDIT TRAIL (Prova Legale)", y);
  
  // Hash in box evidenziato
  doc.setFillColor(255, 250, 230);
  doc.rect(margin, y, contentWidth, 12, "F");
  doc.setDrawColor(255, 200, 100);
  doc.rect(margin, y, contentWidth, 12, "S");
  addText("HASH SHA-256:", margin + 3, y + 4, { fontSize: 8, fontStyle: "bold" });
  addText(data.auditTrail.document_hash, margin + 3, y + 9, { fontSize: 7, color: mutedColor });
  y += 16;

  y = addLine("Timestamp ISO", new Date(data.signature.signed_at).toISOString(), y);
  y = addLine("Indirizzo IP", data.signature.ip_address, y);
  y = addLine("Device Fingerprint", data.auditTrail.device_fingerprint, y);
  
  // User Agent (può essere lungo)
  addText("User Agent:", margin + 3, y, { fontSize: 9, fontStyle: "bold" });
  y += 4;
  const userAgentLines = doc.splitTextToSize(data.signature.user_agent, contentWidth - 6);
  addText(userAgentLines.join("\n"), margin + 3, y, { fontSize: 7, color: mutedColor });
  y += userAgentLines.length * 3 + 2;
  
  y = addLine("Canale OTP", data.signature.otp_channel, y);
  y = addLine("Consenso Accettato", format(new Date(data.auditTrail.consent_accepted_at), "dd/MM/yyyy HH:mm:ss"), y);
  y += 5;

  // Check if we need a new page
  if (y > pageHeight - 80) {
    doc.addPage();
    y = margin;
  }

  // ============ CLAUSOLA LEGALE eIDAS ============
  y = addSection("CLAUSOLA DI VALIDITÀ LEGALE", y);
  
  doc.setFillColor(240, 245, 255);
  doc.rect(margin, y, contentWidth, 25, "F");
  
  const eidasText = data.auditTrail.eidas_clause_text;
  const eidasLines = doc.splitTextToSize(eidasText, contentWidth - 6);
  doc.setFontSize(8);
  doc.setFont("helvetica", "italic");
  doc.setTextColor(...mutedColor);
  doc.text(eidasLines, margin + 3, y + 5);
  y += 30;

  // ============ TESTO CONSENSO ============
  addText("Testo di consenso accettato dal firmatario:", margin, y, { fontSize: 8, fontStyle: "bold" });
  y += 4;
  const consentLines = doc.splitTextToSize(data.auditTrail.consent_text, contentWidth);
  doc.setFontSize(7);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(...mutedColor);
  doc.text(consentLines, margin, y);
  y += consentLines.length * 3 + 5;

  // ============ DOCUMENTO IDENTITÀ ============
  if (data.identityDocumentBase64 && data.identityDocumentType?.startsWith("image/")) {
    doc.addPage();
    y = margin;
    
    y = addSection("DOCUMENTO DI IDENTITÀ ALLEGATO", y);
    addText("Il firmatario ha allegato il seguente documento di identità a conferma della propria identità:", margin, y, { fontSize: 9, color: mutedColor });
    y += 8;

    try {
      const imgFormat = data.identityDocumentType.includes("png") ? "PNG" : "JPEG";
      const maxImgWidth = contentWidth;
      const maxImgHeight = pageHeight - y - margin - 20;
      
      doc.addImage(
        data.identityDocumentBase64,
        imgFormat,
        margin,
        y,
        maxImgWidth,
        maxImgHeight,
        undefined,
        "MEDIUM"
      );
    } catch (error) {
      console.error("Errore aggiunta immagine documento:", error);
      addText("[Documento identità allegato - formato non supportato per anteprima]", margin, y, { fontSize: 9, color: mutedColor });
    }
  }

  // ============ FOOTER SU OGNI PAGINA ============
  const totalPages = doc.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setFontSize(8);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(...mutedColor);
    doc.text(
      `Documento firmato digitalmente - Contratto ${data.contract.contract_number} - Pagina ${i} di ${totalPages}`,
      pageWidth / 2,
      pageHeight - 10,
      { align: "center" }
    );
    doc.text(
      `Hash: ${data.auditTrail.document_hash.substring(0, 32)}...`,
      pageWidth / 2,
      pageHeight - 6,
      { align: "center" }
    );
  }

  return doc.output("blob");
}

export function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = (error) => reject(error);
  });
}

export async function calculateSHA256(data: string): Promise<string> {
  const encoder = new TextEncoder();
  const dataBuffer = encoder.encode(data);
  const hashBuffer = await crypto.subtle.digest("SHA-256", dataBuffer);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, "0")).join("");
}
