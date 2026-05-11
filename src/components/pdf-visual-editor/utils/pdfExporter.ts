import jsPDF from "jspdf";
import { Canvas } from "fabric";

export interface ExportOptions {
  format: "a4" | "a3" | "letter";
  orientation: "portrait" | "landscape";
  quality?: number;
}

export async function exportCanvasesToPdf(
  pages: { canvas: Canvas; width: number; height: number }[],
  options: ExportOptions
): Promise<Blob> {
  const doc = new jsPDF({
    orientation: options.orientation === "landscape" ? "l" : "p",
    unit: "mm",
    format: options.format,
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();

  for (let i = 0; i < pages.length; i++) {
    if (i > 0) doc.addPage();

    const { canvas } = pages[i];
    
    // Temporarily hide grid objects for export
    const gridObjects = canvas.getObjects().filter((o: any) => o.__isGrid);
    gridObjects.forEach(o => o.set("visible", false));
    canvas.renderAll();

    const dataUrl = canvas.toDataURL({
      format: "png",
      quality: options.quality ?? 1,
      multiplier: 2,
    });

    // Restore grid
    gridObjects.forEach(o => o.set("visible", true));
    canvas.renderAll();

    doc.addImage(dataUrl, "PNG", 0, 0, pageWidth, pageHeight);
  }

  return doc.output("blob");
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
