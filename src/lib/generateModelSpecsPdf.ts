import jsPDF from "jspdf";
import type { ModelSpec } from "@/hooks/useModelSpecs";

interface PdfOptions {
  brand: string;
  model: string;
  fullName?: string | null;
  category?: string | null;
  specs: ModelSpec[];
  companyName?: string;
}

export function generateModelSpecsPdf({ brand, model, fullName, category, specs, companyName }: PdfOptions) {
  const doc = new jsPDF();
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 15;
  let y = margin;

  // Header background
  doc.setFillColor(37, 99, 235); // blue-600
  doc.rect(0, 0, pageWidth, 40, "F");

  // Company name
  if (companyName) {
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(10);
    doc.text(companyName, margin, 14);
  }

  // Model name
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(20);
  doc.setFont("helvetica", "bold");
  doc.text(`${brand} ${model}`, margin, 28);

  if (fullName) {
    doc.setFontSize(10);
    doc.setFont("helvetica", "normal");
    doc.text(fullName, margin, 35);
  }

  y = 50;

  // Category badge
  if (category) {
    doc.setTextColor(100, 100, 100);
    doc.setFontSize(9);
    doc.text(`Categoria: ${category}`, margin, y);
    y += 8;
  }

  // Date
  doc.setTextColor(150, 150, 150);
  doc.setFontSize(8);
  doc.text(`Generato il ${new Date().toLocaleDateString("it-IT")}`, margin, y);
  y += 12;

  // Group specs
  const grouped = new Map<string, ModelSpec[]>();
  specs.forEach(s => {
    const list = grouped.get(s.spec_group) || [];
    list.push(s);
    grouped.set(s.spec_group, list);
  });

  const colKeyWidth = 70;
  const colValWidth = pageWidth - margin * 2 - colKeyWidth;

  grouped.forEach((groupSpecs, group) => {
    // Check if we need a new page
    if (y > doc.internal.pageSize.getHeight() - 30) {
      doc.addPage();
      y = margin;
    }

    // Group header
    doc.setFillColor(243, 244, 246); // gray-100
    doc.rect(margin, y - 4, pageWidth - margin * 2, 8, "F");
    doc.setTextColor(55, 65, 81);
    doc.setFontSize(10);
    doc.setFont("helvetica", "bold");
    doc.text(group, margin + 3, y + 1);
    y += 10;

    // Specs rows
    groupSpecs.forEach((spec, idx) => {
      if (y > doc.internal.pageSize.getHeight() - 15) {
        doc.addPage();
        y = margin;
      }

      // Alternate row bg
      if (idx % 2 === 0) {
        doc.setFillColor(249, 250, 251);
        doc.rect(margin, y - 4, pageWidth - margin * 2, 7, "F");
      }

      doc.setTextColor(107, 114, 128);
      doc.setFontSize(9);
      doc.setFont("helvetica", "normal");
      doc.text(spec.spec_key, margin + 3, y);

      doc.setTextColor(17, 24, 39);
      doc.setFont("helvetica", "bold");
      const val = spec.spec_value || "—";
      // Truncate long values
      const maxChars = Math.floor(colValWidth / 2);
      doc.text(val.substring(0, maxChars), margin + colKeyWidth, y);

      y += 7;
    });

    y += 5;
  });

  // Footer
  const pageCount = doc.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setTextColor(180, 180, 180);
    doc.setFontSize(7);
    doc.text(`Pagina ${i} di ${pageCount}`, pageWidth / 2, doc.internal.pageSize.getHeight() - 8, { align: "center" });
  }

  doc.save(`Scheda_Tecnica_${brand}_${model}.pdf`);
}
