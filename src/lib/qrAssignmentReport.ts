import jsPDF from "jspdf";
import { format as formatDate } from "date-fns";
import { it as itLocale } from "date-fns/locale";
import type { QrAssignmentLogReport } from "@/hooks/usePrinterQrAssignment";

const ACTION_LABELS: Record<string, string> = {
  assign: "Associato",
  reassign: "Riassociato",
  replace_machine_qr: "QR sostituito",
  unassign: "Disassociato",
  deactivate: "Disattivato",
};
const SOURCE_LABELS: Record<string, string> = {
  app_tecnico: "App Tecnico",
  backoffice: "Backoffice",
  api: "API",
  public: "Pubblico",
};

export const labelAction = (a: string) => ACTION_LABELS[a] || a || "—";
export const labelSource = (s?: string | null) => (s ? SOURCE_LABELS[s] || s : "—");

const fmtDate = (iso?: string | null) =>
  iso ? formatDate(new Date(iso), "dd/MM/yyyy HH:mm", { locale: itLocale }) : "";

const csvCell = (v: unknown): string => {
  const s = v == null ? "" : String(v);
  if (/[",;\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
};

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }, 0);
}

export function exportQrAssignmentLogsCsv(
  rows: QrAssignmentLogReport[],
  filename = "cronologia-qr.csv"
) {
  const headers = [
    "Data",
    "Azione",
    "Origine",
    "Codice QR",
    "Stato QR",
    "QR Precedente",
    "Macchina (Brand)",
    "Modello",
    "Serial",
    "Cliente",
    "Sede",
    "Città",
    "Ticket #",
    "Oggetto Ticket",
    "Stato Ticket",
    "Data Ticket",
    "Operatore",
    "Note",
  ];
  const lines = [headers.map(csvCell).join(";")];
  for (const r of rows) {
    lines.push(
      [
        fmtDate(r.assigned_at),
        labelAction(r.action),
        labelSource(r.source),
        r.qr_short_code || "",
        r.qr_status || "",
        r.previous_qr_short_code || "",
        r.machine_brand || "",
        r.machine_model || "",
        r.machine_serial || "",
        r.client_name || "",
        r.location_name || "",
        r.location_city || "",
        r.ticket_number || "",
        r.ticket_subject || "",
        r.ticket_status || "",
        fmtDate(r.ticket_created_at),
        r.assigned_by_name || "",
        r.notes || "",
      ]
        .map(csvCell)
        .join(";")
    );
  }
  // BOM per compatibilità Excel
  const blob = new Blob(["\uFEFF" + lines.join("\r\n")], {
    type: "text/csv;charset=utf-8",
  });
  downloadBlob(blob, filename);
}

interface PdfMeta {
  title?: string;
  subtitle?: string;
}

export function exportQrAssignmentLogsPdf(
  rows: QrAssignmentLogReport[],
  meta: PdfMeta = {},
  filename = "cronologia-qr.pdf"
) {
  const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 10;
  const brandColor: [number, number, number] = [0, 74, 147]; // #004A93

  // Header band
  doc.setFillColor(...brandColor);
  doc.rect(0, 0, pageWidth, 14, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(13);
  doc.text(meta.title || "Cronologia associazioni QR stampanti", marginX, 9);
  doc.setFontSize(8);
  doc.setFont("helvetica", "normal");
  doc.text(
    `Generato il ${formatDate(new Date(), "dd/MM/yyyy HH:mm", { locale: itLocale })}`,
    pageWidth - marginX,
    9,
    { align: "right" }
  );

  doc.setTextColor(0, 0, 0);
  let y = 20;
  if (meta.subtitle) {
    doc.setFontSize(9);
    doc.setFont("helvetica", "italic");
    doc.text(meta.subtitle, marginX, y);
    y += 5;
  }
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.text(`Totale movimenti: ${rows.length}`, marginX, y);
  y += 4;

  // Columns (sum widths must fit pageWidth - 2*marginX = 277mm)
  const cols: Array<{ label: string; w: number; key: (r: QrAssignmentLogReport) => string }> = [
    { label: "Data", w: 26, key: (r) => fmtDate(r.assigned_at) },
    { label: "Azione", w: 22, key: (r) => labelAction(r.action) },
    { label: "QR", w: 22, key: (r) => r.qr_short_code || "—" },
    {
      label: "Macchina",
      w: 50,
      key: (r) =>
        [r.machine_brand, r.machine_model].filter(Boolean).join(" ") +
        (r.machine_serial ? `\nS/N ${r.machine_serial}` : ""),
    },
    {
      label: "Cliente / Sede",
      w: 55,
      key: (r) =>
        [r.client_name, [r.location_name, r.location_city].filter(Boolean).join(" – ")]
          .filter(Boolean)
          .join("\n") || "—",
    },
    {
      label: "Ticket",
      w: 50,
      key: (r) =>
        r.ticket_number
          ? `${r.ticket_number}${r.ticket_subject ? `\n${r.ticket_subject}` : ""}${
              r.ticket_status ? ` (${r.ticket_status})` : ""
            }`
          : "—",
    },
    { label: "Origine", w: 22, key: (r) => labelSource(r.source) },
    { label: "Operatore", w: 30, key: (r) => r.assigned_by_name || "—" },
  ];

  const drawHeader = (yPos: number) => {
    doc.setFillColor(...brandColor);
    doc.setTextColor(255, 255, 255);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8);
    let x = marginX;
    doc.rect(marginX, yPos, cols.reduce((s, c) => s + c.w, 0), 6, "F");
    cols.forEach((c) => {
      doc.text(c.label, x + 1.5, yPos + 4);
      x += c.w;
    });
    doc.setTextColor(0, 0, 0);
    doc.setFont("helvetica", "normal");
  };

  y += 2;
  drawHeader(y);
  y += 6;

  const lineH = 3.4;
  const rowPadY = 1.2;

  rows.forEach((r, idx) => {
    // Pre-split each cell to lines
    const cellLines = cols.map((c) => {
      const text = c.key(r) || "";
      const lines: string[] = [];
      text.split("\n").forEach((segment) => {
        const wrapped = doc.splitTextToSize(segment, c.w - 3) as string[];
        lines.push(...wrapped);
      });
      return lines;
    });
    const rowLines = Math.max(1, ...cellLines.map((l) => l.length));
    const rowH = rowLines * lineH + rowPadY * 2;

    if (y + rowH > pageHeight - 10) {
      // page footer
      doc.setFontSize(7);
      doc.setTextColor(120, 120, 120);
      doc.text(`Pagina ${doc.getNumberOfPages()}`, pageWidth - marginX, pageHeight - 5, {
        align: "right",
      });
      doc.addPage();
      y = 12;
      drawHeader(y);
      y += 6;
      doc.setTextColor(0, 0, 0);
    }

    // zebra
    if (idx % 2 === 1) {
      doc.setFillColor(245, 247, 250);
      doc.rect(marginX, y, cols.reduce((s, c) => s + c.w, 0), rowH, "F");
    }

    let x = marginX;
    doc.setFontSize(7.5);
    cellLines.forEach((lines, i) => {
      const c = cols[i];
      lines.forEach((ln, li) => {
        doc.text(ln, x + 1.5, y + rowPadY + 2.6 + li * lineH);
      });
      x += c.w;
    });

    // bottom rule
    doc.setDrawColor(220, 226, 232);
    doc.line(marginX, y + rowH, marginX + cols.reduce((s, c) => s + c.w, 0), y + rowH);
    y += rowH;
  });

  // final footer
  doc.setFontSize(7);
  doc.setTextColor(120, 120, 120);
  doc.text(`Pagina ${doc.getNumberOfPages()}`, pageWidth - marginX, pageHeight - 5, {
    align: "right",
  });
  doc.text("Powered by CN Solution", marginX, pageHeight - 5);

  doc.save(filename);
}