import jsPDF from "jspdf";
import { format } from "date-fns";
import { it } from "date-fns/locale";
import type { RentalDDT, RentalDDTLine } from "@/hooks/useRentalDDTs";

const CORPORATE_BLUE: [number, number, number] = [0, 74, 147];

const DEFAULT_COMPANY_INFO = {
  name: "CN SOLUTION S.R.L.",
  address: "Viale della resistenza 227 - 80147 Napoli (NA)",
  phone: "Tel. 081.18 499 499",
  email: "amministrazione@cnsolution.it",
  vat: "P.IVA 09033831213",
  logo_url: null as string | null,
};

interface CompanyInfo {
  name: string;
  address: string;
  phone?: string;
  email?: string;
  vat?: string;
  logo_url?: string | null;
}

export async function generateRentalDDTPdf(
  ddt: RentalDDT,
  lines: RentalDDTLine[],
  companyInfo: CompanyInfo = DEFAULT_COMPANY_INFO,
): Promise<jsPDF> {
  const doc = new jsPDF();
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 15;
  let y = margin;

  // Logo
  if (companyInfo.logo_url) {
    try {
      const r = await fetch(companyInfo.logo_url);
      const blob = await r.blob();
      const dataUrl = await new Promise<string>((res) => {
        const reader = new FileReader();
        reader.onloadend = () => res(reader.result as string);
        reader.readAsDataURL(blob);
      });
      doc.addImage(dataUrl, "PNG", margin, y, 32, 14);
    } catch {/* ignore */}
  }

  // Header company info
  doc.setFontSize(9);
  doc.setTextColor(50, 50, 50);
  doc.setFont("helvetica", "bold");
  doc.text(companyInfo.name, pageWidth - margin, y + 4, { align: "right" });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.5);
  doc.text(companyInfo.address, pageWidth - margin, y + 8.5, { align: "right" });
  if (companyInfo.phone) doc.text(companyInfo.phone, pageWidth - margin, y + 12, { align: "right" });
  if (companyInfo.email) doc.text(companyInfo.email, pageWidth - margin, y + 15.5, { align: "right" });
  if (companyInfo.vat) doc.text(companyInfo.vat, pageWidth - margin, y + 19, { align: "right" });

  y += 26;
  doc.setDrawColor(...CORPORATE_BLUE);
  doc.setLineWidth(0.6);
  doc.line(margin, y, pageWidth - margin, y);
  y += 6;

  // Title
  doc.setFillColor(...CORPORATE_BLUE);
  doc.rect(margin, y, pageWidth - margin * 2, 9, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(13);
  doc.text(`DOCUMENTO DI TRASPORTO N° ${ddt.ddt_number}`, pageWidth / 2, y + 6, { align: "center" });
  y += 14;

  doc.setTextColor(0, 0, 0);
  doc.setFontSize(9);
  doc.setFont("helvetica", "normal");
  doc.text(
    `Data documento: ${format(new Date(ddt.ddt_date), "dd/MM/yyyy", { locale: it })}`,
    margin,
    y,
  );
  doc.text(`Causale: ${ddt.causale}`, pageWidth - margin, y, { align: "right" });
  y += 8;

  // Mittente / Destinatario boxes
  const boxW = (pageWidth - margin * 2 - 4) / 2;
  const boxH = 36;
  const drawBox = (
    x: number,
    title: string,
    body: string[],
  ) => {
    doc.setDrawColor(...CORPORATE_BLUE);
    doc.setLineWidth(0.3);
    doc.setFillColor(248, 250, 253);
    doc.rect(x, y, boxW, boxH, "FD");
    doc.setFillColor(...CORPORATE_BLUE);
    doc.rect(x, y, boxW, 5, "F");
    doc.setTextColor(255, 255, 255);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8);
    doc.text(title, x + 2, y + 3.5);
    doc.setTextColor(0, 0, 0);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    let ty = y + 9.5;
    for (const line of body) {
      const wrapped = doc.splitTextToSize(line, boxW - 4);
      for (const w of wrapped) {
        if (ty < y + boxH - 1) {
          doc.text(w, x + 2, ty);
          ty += 4;
        }
      }
    }
  };

  drawBox(margin, "MITTENTE", [
    companyInfo.name,
    companyInfo.address,
    companyInfo.vat || "",
  ].filter(Boolean));

  const dest: any = ddt.client;
  const loc: any = ddt.client_location;
  const destLines: string[] = [];
  if (dest?.company_name) destLines.push(dest.company_name);
  if (loc) {
    const addr = [loc.address, [loc.postal_code, loc.city, loc.province ? `(${loc.province})` : ""].filter(Boolean).join(" ")].filter(Boolean).join(" — ");
    if (addr) destLines.push(addr);
  } else if (dest) {
    const addr = [dest.address, [dest.postal_code, dest.city, dest.province ? `(${dest.province})` : ""].filter(Boolean).join(" ")].filter(Boolean).join(" — ");
    if (addr) destLines.push(addr);
  }
  if (dest?.vat_number) destLines.push(`P.IVA ${dest.vat_number}`);
  drawBox(margin + boxW + 4, "DESTINATARIO", destLines.length ? destLines : ["—"]);
  y += boxH + 6;

  // Contract / Machine reference
  if (ddt.contract || ddt.machine) {
    doc.setFillColor(240, 246, 255);
    doc.setDrawColor(...CORPORATE_BLUE);
    doc.setLineWidth(0.2);
    doc.rect(margin, y, pageWidth - margin * 2, 10, "FD");
    doc.setTextColor(0, 0, 0);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8);
    doc.text("RIFERIMENTO CONTRATTO", margin + 2, y + 4);
    doc.setFont("helvetica", "normal");
    const ref: string[] = [];
    if (ddt.contract) ref.push(`N° ${(ddt.contract as any).contract_number}`);
    if (ddt.machine) {
      const m = ddt.machine as any;
      ref.push(`Macchina: ${[m.brand, m.model].filter(Boolean).join(" ")} ${m.serial_number ? "S/N " + m.serial_number : ""}`.trim());
    }
    doc.text(ref.join("   •   "), margin + 2, y + 8);
    y += 14;
  }

  if (ddt.transport_reason) {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8);
    doc.text("Motivo del trasporto:", margin, y);
    doc.setFont("helvetica", "normal");
    const wrapped = doc.splitTextToSize(ddt.transport_reason, pageWidth - margin * 2 - 35);
    doc.text(wrapped, margin + 35, y);
    y += 4 * wrapped.length + 2;
  }

  // Items table (manual)
  const tableW = pageWidth - margin * 2;
  const colW = [10, tableW - 10 - 18 - 30 - 30, 18, 30, 30];
  const headerH = 7;
  // Header
  doc.setFillColor(...CORPORATE_BLUE);
  doc.rect(margin, y, tableW, headerH, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  let cx = margin;
  const headers = ["#", "Descrizione", "Qtà", "Costo Unit. (€)", "Totale (€)"];
  const aligns: Array<"left" | "center" | "right"> = ["center", "left", "right", "right", "right"];
  headers.forEach((h, i) => {
    const tx = aligns[i] === "right" ? cx + colW[i] - 2 : aligns[i] === "center" ? cx + colW[i] / 2 : cx + 2;
    doc.text(h, tx, y + 4.7, { align: aligns[i] });
    cx += colW[i];
  });
  y += headerH;
  doc.setTextColor(0, 0, 0);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setDrawColor(210, 210, 210);
  doc.setLineWidth(0.15);
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i];
    const desc = doc.splitTextToSize(l.description || "—", colW[1] - 4);
    const rowH = Math.max(6, 4.2 * desc.length + 2);
    if (y + rowH > pageHeight - 50) {
      doc.addPage();
      y = margin;
    }
    if (i % 2 === 0) {
      doc.setFillColor(248, 250, 253);
      doc.rect(margin, y, tableW, rowH, "F");
    }
    doc.rect(margin, y, tableW, rowH);
    cx = margin;
    const cells = [
      String(i + 1),
      desc,
      Number(l.quantity).toLocaleString("it-IT"),
      Number(l.unit_cost).toLocaleString("it-IT", { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
      Number(l.line_total).toLocaleString("it-IT", { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
    ];
    cells.forEach((c, idx) => {
      const tx =
        aligns[idx] === "right" ? cx + colW[idx] - 2 : aligns[idx] === "center" ? cx + colW[idx] / 2 : cx + 2;
      doc.text(c as any, tx, y + 4.5, { align: aligns[idx] });
      cx += colW[idx];
    });
    y += rowH;
  }
  y += 4;

  // Total
  doc.setDrawColor(...CORPORATE_BLUE);
  doc.setLineWidth(0.4);
  doc.line(pageWidth - margin - 70, y, pageWidth - margin, y);
  y += 5;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.text("TOTALE DOCUMENTO:", pageWidth - margin - 70, y);
  doc.text(
    `€ ${Number(ddt.total_amount).toLocaleString("it-IT", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
    pageWidth - margin,
    y,
    { align: "right" },
  );
  y += 8;

  if (ddt.transport_notes || ddt.notes) {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8);
    doc.text("Note", margin, y);
    y += 4;
    doc.setFont("helvetica", "normal");
    const txt = [ddt.transport_notes, ddt.notes].filter(Boolean).join("\n");
    const wrapped = doc.splitTextToSize(txt, pageWidth - margin * 2);
    doc.text(wrapped, margin, y);
    y += 4 * wrapped.length;
  }

  // Signatures
  const sigY = pageHeight - 35;
  doc.setDrawColor(120, 120, 120);
  doc.setLineWidth(0.2);
  doc.line(margin, sigY, margin + 70, sigY);
  doc.line(pageWidth - margin - 70, sigY, pageWidth - margin, sigY);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.text("Firma del vettore / consegnante", margin, sigY + 4);
  doc.text("Firma del destinatario", pageWidth - margin - 70, sigY + 4);

  // Footer
  doc.setDrawColor(...CORPORATE_BLUE);
  doc.setLineWidth(0.3);
  doc.line(margin, pageHeight - 12, pageWidth - margin, pageHeight - 12);
  doc.setFontSize(7);
  doc.setTextColor(120, 120, 120);
  doc.text(
    `${companyInfo.name} — ${companyInfo.address}${companyInfo.vat ? " — " + companyInfo.vat : ""}`,
    pageWidth / 2,
    pageHeight - 8,
    { align: "center" },
  );

  return doc;
}
