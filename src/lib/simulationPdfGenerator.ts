import jsPDF from "jspdf";
import { SimulationData } from "@/hooks/useCalculatorSimulations";
import { format } from "date-fns";
import { it } from "date-fns/locale";

interface PdfGeneratorOptions {
  simulation: SimulationData;
  scenarios?: any[];
  companyName?: string;
}

export function generateSimulationPDF(options: PdfGeneratorOptions): void {
  const { simulation, scenarios = [], companyName = "CN Solution" } = options;
  const doc = new jsPDF();
  
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 20;
  let yPos = 20;

  // Helper function to add section header
  const addSectionHeader = (title: string) => {
    yPos += 10;
    doc.setFillColor(59, 130, 246);
    doc.rect(margin, yPos, pageWidth - margin * 2, 8, "F");
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(11);
    doc.setFont("helvetica", "bold");
    doc.text(title, margin + 4, yPos + 5.5);
    doc.setTextColor(0, 0, 0);
    yPos += 12;
  };

  // Helper function to add key-value row
  const addRow = (label: string, value: string, isBold = false) => {
    doc.setFontSize(10);
    doc.setFont("helvetica", isBold ? "bold" : "normal");
    doc.text(label, margin, yPos);
    doc.text(value, pageWidth - margin - doc.getTextWidth(value), yPos);
    yPos += 6;
  };

  // Header
  doc.setFillColor(30, 41, 59);
  doc.rect(0, 0, pageWidth, 35, "F");
  
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(22);
  doc.setFont("helvetica", "bold");
  doc.text("Simulazione Noleggio", margin, 18);
  
  doc.setFontSize(10);
  doc.setFont("helvetica", "normal");
  doc.text(companyName, margin, 26);
  
  const dateStr = format(new Date(), "dd MMMM yyyy, HH:mm", { locale: it });
  doc.text(dateStr, pageWidth - margin - doc.getTextWidth(dateStr), 26);

  doc.setTextColor(0, 0, 0);
  yPos = 50;

  // Client & Printer Info
  addSectionHeader("Informazioni Cliente e Stampante");
  addRow("Cliente:", simulation.client_name || "Non specificato");
  addRow("Modello:", simulation.printer_model);
  if (simulation.printer_brand) {
    addRow("Marca:", simulation.printer_brand.toUpperCase());
  }
  addRow("Tipo Contratto:", simulation.contract_type);

  // Contract Details
  addSectionHeader("Dettagli Contratto");
  addRow("Durata:", `${simulation.duration_months} mesi`);
  addRow("Fatturazione:", simulation.billing_type === "mensile" ? "Mensile" : "Trimestrale");
  addRow("Termini Pagamento:", formatPaymentTerms(simulation.payment_terms));
  addRow("Canone + IVA:", formatCurrency(simulation.fee) + (simulation.billing_type === "mensile" ? "/mese" : "/trimestre"));

  // Volumes
  addSectionHeader("Volumi Mensili");
  addRow("Copie B/N:", simulation.monthly_mono.toLocaleString("it-IT"));
  addRow("Copie Colore:", simulation.monthly_color.toLocaleString("it-IT"));

  // Costs
  addSectionHeader("Analisi Costi");
  addRow("Costo Stampante:", formatCurrency(simulation.printer_cost));
  if (simulation.accessory_cost > 0) {
    addRow("Costo Accessori:", formatCurrency(simulation.accessory_cost));
  }
  addRow("Costo Servizio Totale:", formatCurrency(simulation.total_service_cost));

  // Financial Summary
  addSectionHeader("Riepilogo Finanziario");
  addRow("Capitale Netto DLL:", formatCurrency(simulation.capitale_netto));
  doc.setFont("helvetica", "bold");
  const marginColor = simulation.margin >= 0 ? [34, 197, 94] : [239, 68, 68];
  doc.setTextColor(marginColor[0], marginColor[1], marginColor[2]);
  addRow("MARGINE:", formatCurrency(simulation.margin) + ` (${simulation.margin_percent.toFixed(1)}%)`, true);
  doc.setTextColor(0, 0, 0);

  // Scenarios comparison (if provided)
  if (scenarios.length > 0) {
    yPos += 5;
    addSectionHeader("Confronto Scenari");
    
    doc.setFontSize(9);
    scenarios.forEach((scenario, idx) => {
      const isRecommended = scenario.recommended;
      if (isRecommended) {
        doc.setFont("helvetica", "bold");
      } else {
        doc.setFont("helvetica", "normal");
      }
      
      const scenarioLine = `${idx + 1}. ${scenario.name}`;
      const marginStr = formatCurrency(scenario.margin);
      const costStr = `Costo: ${formatCurrency(scenario.cost)}`;
      
      doc.text(scenarioLine, margin, yPos);
      doc.text(costStr, margin + 80, yPos);
      
      const mColor = scenario.margin >= 0 ? [34, 197, 94] : [239, 68, 68];
      doc.setTextColor(mColor[0], mColor[1], mColor[2]);
      doc.text(`Margine: ${marginStr}`, margin + 140, yPos);
      doc.setTextColor(0, 0, 0);
      
      if (isRecommended) {
        doc.text("★ CONSIGLIATO", pageWidth - margin - 30, yPos);
      }
      
      yPos += 6;
    });
  }

  // Accessories (if any)
  if (simulation.accessories && simulation.accessories.length > 0) {
    yPos += 5;
    addSectionHeader("Accessori Inclusi");
    doc.setFontSize(9);
    simulation.accessories.forEach((acc: any) => {
      const accLine = `• ${acc.accessory?.name || acc.name} x${acc.quantity}`;
      const accPrice = formatCurrency((acc.accessory?.purchasePrice || acc.purchasePrice || 0) * acc.quantity);
      doc.text(accLine, margin, yPos);
      doc.text(accPrice, pageWidth - margin - doc.getTextWidth(accPrice), yPos);
      yPos += 5;
    });
  }

  // Notes
  if (simulation.notes) {
    yPos += 5;
    addSectionHeader("Note");
    doc.setFontSize(9);
    doc.setFont("helvetica", "normal");
    const splitNotes = doc.splitTextToSize(simulation.notes, pageWidth - margin * 2);
    doc.text(splitNotes, margin, yPos);
  }

  // Footer
  const footerY = doc.internal.pageSize.getHeight() - 15;
  doc.setFillColor(241, 245, 249);
  doc.rect(0, footerY - 5, pageWidth, 20, "F");
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text(
    `Documento generato automaticamente - ${companyName} - ${dateStr}`,
    pageWidth / 2,
    footerY,
    { align: "center" }
  );

  // Save the PDF
  const fileName = `Simulazione_${simulation.client_name || "Cliente"}_${simulation.printer_model}_${format(new Date(), "yyyyMMdd_HHmm")}.pdf`;
  doc.save(fileName);
}

function formatCurrency(value: number): string {
  return new Intl.NumberFormat("it-IT", {
    style: "currency",
    currency: "EUR",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(value);
}

function formatPaymentTerms(terms: string): string {
  switch (terms) {
    case "aVista": return "A Vista";
    case "30gg": return "30 giorni";
    case "60gg": return "60 giorni";
    case "90gg": return "90 giorni";
    default: return terms;
  }
}
