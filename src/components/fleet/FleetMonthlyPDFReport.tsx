import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { FileText, Download } from "lucide-react";
import { format, subMonths, startOfMonth, endOfMonth } from "date-fns";
import { it } from "date-fns/locale";
import jsPDF from "jspdf";
import { useVehicles } from "@/hooks/useVehicles";
import { useFleetDailyStats } from "@/hooks/useFleetDailyStats";
import { useCompanyContext } from "@/contexts/CompanyContext";
import { toast } from "sonner";

export function FleetMonthlyPDFReport() {
  const [selectedMonth, setSelectedMonth] = useState(format(subMonths(new Date(), 1), "yyyy-MM"));
  const [generating, setGenerating] = useState(false);
  const { currentCompany } = useCompanyContext();
  const { data: vehicles } = useVehicles();

  const monthStart = startOfMonth(new Date(selectedMonth + "-01"));
  const monthEnd = endOfMonth(monthStart);
  const fromDate = format(monthStart, "yyyy-MM-dd");
  const toDate = format(monthEnd, "yyyy-MM-dd");
  const { data: dailyStats } = useFleetDailyStats(fromDate, toDate);

  const months = Array.from({ length: 12 }, (_, i) => {
    const d = subMonths(new Date(), i);
    return { value: format(d, "yyyy-MM"), label: format(d, "MMMM yyyy", { locale: it }) };
  });

  const generatePDF = () => {
    if (!vehicles || !dailyStats) return;
    setGenerating(true);

    try {
      const doc = new jsPDF();
      const pageW = doc.internal.pageSize.getWidth();
      let y = 20;

      // Header
      doc.setFontSize(18);
      doc.setFont("helvetica", "bold");
      doc.text("Report Mensile Flotta", 14, y);
      y += 8;
      doc.setFontSize(11);
      doc.setFont("helvetica", "normal");
      doc.text(`${currentCompany?.name || "Azienda"} — ${format(monthStart, "MMMM yyyy", { locale: it })}`, 14, y);
      y += 4;
      doc.text(`Generato il ${format(new Date(), "dd/MM/yyyy HH:mm")}`, 14, y);
      y += 12;

      // Summary
      const totalKm = dailyStats.reduce((s, d) => s + Number(d.daily_distance_km || 0), 0);
      const totalFuel = dailyStats.reduce((s, d) => s + Number(d.estimated_fuel_cost || 0), 0);
      const totalEngine = dailyStats.reduce((s, d) => s + (d.engine_minutes || 0), 0);
      const totalIdle = dailyStats.reduce((s, d) => s + (d.idle_minutes || 0), 0);

      doc.setFontSize(13);
      doc.setFont("helvetica", "bold");
      doc.text("Riepilogo", 14, y);
      y += 7;
      doc.setFontSize(10);
      doc.setFont("helvetica", "normal");
      const summaryLines = [
        `Km totali percorsi: ${totalKm.toFixed(0)} km`,
        `Costo carburante stimato: €${totalFuel.toFixed(2)}`,
        `Ore motore totali: ${(totalEngine / 60).toFixed(1)} h`,
        `Ore sosta (motore acceso): ${(totalIdle / 60).toFixed(1)} h`,
        `Veicoli monitorati: ${vehicles.length}`,
      ];
      summaryLines.forEach(line => {
        doc.text(line, 14, y);
        y += 5;
      });
      y += 8;

      // Per-vehicle table
      doc.setFontSize(13);
      doc.setFont("helvetica", "bold");
      doc.text("Dettaglio per Veicolo", 14, y);
      y += 8;

      // Table header
      doc.setFontSize(8);
      doc.setFont("helvetica", "bold");
      const cols = [14, 45, 75, 105, 135, 165];
      const headers = ["Targa", "Veicolo", "Km", "Costo €", "Ore Motore", "Ore Sosta"];
      headers.forEach((h, i) => doc.text(h, cols[i], y));
      y += 2;
      doc.setDrawColor(200);
      doc.line(14, y, pageW - 14, y);
      y += 4;

      doc.setFont("helvetica", "normal");
      for (const vehicle of vehicles) {
        if (y > 270) {
          doc.addPage();
          y = 20;
        }
        const vStats = dailyStats.filter(s => s.vehicle_id === vehicle.id);
        const vKm = vStats.reduce((s, d) => s + Number(d.daily_distance_km || 0), 0);
        const vFuel = vStats.reduce((s, d) => s + Number(d.estimated_fuel_cost || 0), 0);
        const vEngine = vStats.reduce((s, d) => s + (d.engine_minutes || 0), 0);
        const vIdle = vStats.reduce((s, d) => s + (d.idle_minutes || 0), 0);

        doc.text(vehicle.license_plate, cols[0], y);
        doc.text(`${vehicle.brand} ${vehicle.model}`.substring(0, 18), cols[1], y);
        doc.text(vKm.toFixed(0), cols[2], y);
        doc.text(`€${vFuel.toFixed(2)}`, cols[3], y);
        doc.text(`${(vEngine / 60).toFixed(1)}h`, cols[4], y);
        doc.text(`${(vIdle / 60).toFixed(1)}h`, cols[5], y);
        y += 5;
      }

      doc.save(`report-flotta-${selectedMonth}.pdf`);
      toast.success("PDF generato con successo");
    } catch (e: any) {
      toast.error("Errore generazione PDF: " + e.message);
    } finally {
      setGenerating(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base flex items-center gap-2">
          <FileText className="h-4 w-4" />
          Report PDF Mensile
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="flex items-center gap-3">
          <Select value={selectedMonth} onValueChange={setSelectedMonth}>
            <SelectTrigger className="w-[200px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {months.map(m => (
                <SelectItem key={m.value} value={m.value}>{m.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button onClick={generatePDF} disabled={generating || !dailyStats} className="gap-2">
            <Download className="h-4 w-4" />
            {generating ? "Generando..." : "Genera PDF"}
          </Button>
        </div>
        <p className="text-xs text-muted-foreground mt-2">
          Include km, costi carburante, ore motore per ogni veicolo nel periodo selezionato.
        </p>
      </CardContent>
    </Card>
  );
}
