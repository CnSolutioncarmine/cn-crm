import * as XLSX from "xlsx";
import { format } from "date-fns";
import { buildLabelUrl } from "./printerLabelPdf";

export interface PrinterQrExcelRow {
  short_code: string;
  created_at?: string | null;
}

/**
 * Esporta in Excel l'elenco delle etichette QR stampanti.
 * Colonne: "Contenuto QR Code" (URL) | "Codice QR" (short_code) | "Generato il" [| "Copia"].
 * Se copies > 1 ogni etichetta viene duplicata in righe consecutive.
 */
export function exportPrinterQrLabelsToExcel(
  labels: PrinterQrExcelRow[],
  filename?: string,
  copies: number = 1,
) {
  const safeCopies = Math.max(1, Math.min(4, Math.floor(copies) || 1));
  const rows: Record<string, string | number>[] = [];
  for (const l of labels) {
    const url = buildLabelUrl(l.short_code);
    const generato = l.created_at
      ? format(new Date(l.created_at), "dd/MM/yyyy HH:mm")
      : "";
    for (let i = 1; i <= safeCopies; i++) {
      const row: Record<string, string | number> = {
        "Contenuto QR Code": url,
        "Codice QR": l.short_code,
        "Generato il": generato,
      };
      if (safeCopies > 1) row["Copia"] = `${i}/${safeCopies}`;
      rows.push(row);
    }
  }

  const ws = XLSX.utils.json_to_sheet(rows);
  ws["!cols"] =
    safeCopies > 1
      ? [{ wch: 55 }, { wch: 16 }, { wch: 18 }, { wch: 8 }]
      : [{ wch: 55 }, { wch: 16 }, { wch: 18 }];

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Etichette QR");

  const finalName =
    filename ||
    `qr-batch-${labels.length}${safeCopies > 1 ? `x${safeCopies}` : ""}-${format(new Date(), "yyyyMMdd-HHmm")}.xlsx`;
  XLSX.writeFile(wb, finalName);
}
