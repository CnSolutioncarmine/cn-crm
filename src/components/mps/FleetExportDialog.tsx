import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Separator } from "@/components/ui/separator";
import { Download, FileText, FileSpreadsheet, Loader2 } from "lucide-react";
import { FleetDevice } from "@/hooks/useMPSFleetStats";
import { format as formatDate } from "date-fns";
import { it } from "date-fns/locale";
import { toast } from "sonner";
import * as XLSX from "xlsx";
import jsPDF from "jspdf";

interface FleetExportDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  devices: FleetDevice[];
}

type ExportFormat = "pdf" | "excel";

interface ExportOptions {
  includeDeviceInfo: boolean;
  includeTonerLevels: boolean;
  includeCounters: boolean;
  includeStatus: boolean;
  includeLocation: boolean;
  includeSummary: boolean;
}

export function FleetExportDialog({ open, onOpenChange, devices }: FleetExportDialogProps) {
  const [exportFormat, setExportFormat] = useState<ExportFormat>("excel");
  const [isExporting, setIsExporting] = useState(false);
  const [options, setOptions] = useState<ExportOptions>({
    includeDeviceInfo: true,
    includeTonerLevels: true,
    includeCounters: true,
    includeStatus: true,
    includeLocation: true,
    includeSummary: true,
  });

  const handleExport = async () => {
    setIsExporting(true);

    try {
      if (exportFormat === "excel") {
        await exportToExcel();
      } else {
        await exportToPDF();
      }
      toast.success("Export completato con successo");
      onOpenChange(false);
    } catch (error) {
      toast.error("Errore durante l'export");
      console.error(error);
    } finally {
      setIsExporting(false);
    }
  };

  const exportToExcel = async () => {
    const data = devices.map((device) => {
      const row: Record<string, any> = {};

      if (options.includeDeviceInfo) {
        row["Seriale"] = device.serial_number || "";
        row["Marca"] = device.product_brand || "";
        row["Modello"] = device.product_model || "";
        row["IP"] = device.ip_address || "";
      }

      if (options.includeLocation) {
        row["Cliente"] = device.customer_description || device.client_name || "";
        row["Sede"] = device.office_description || "";
        row["Indirizzo"] = device.address || "";
      }

      if (options.includeStatus) {
        row["Stato"] = device.is_offline ? "Offline" : "Online";
        row["Ultimo Aggiornamento"] = device.last_update
          ? formatDate(new Date(device.last_update), "dd/MM/yyyy HH:mm", { locale: it })
          : "";
      }

      if (options.includeTonerLevels) {
        row["Toner Nero %"] = device.toner_black ?? "";
        row["Toner Ciano %"] = device.toner_cyan ?? "";
        row["Toner Magenta %"] = device.toner_magenta ?? "";
        row["Toner Giallo %"] = device.toner_yellow ?? "";
      }

      if (options.includeCounters) {
        row["Contatore B/N"] = device.counter_mono ?? "";
        row["Contatore Colore"] = device.counter_color ?? "";
        row["Totale Pagine"] = (device.counter_mono || 0) + (device.counter_color || 0);
      }

      return row;
    });

    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet(data);
    XLSX.utils.book_append_sheet(wb, ws, "Dispositivi");

    if (options.includeSummary) {
      const onlineCount = devices.filter((d) => !d.is_offline).length;
      const offlineCount = devices.filter((d) => d.is_offline).length;
      const criticalToner = devices.filter((d) => {
        const levels = [d.toner_black, d.toner_cyan, d.toner_magenta, d.toner_yellow].filter(
          (l) => l !== null
        ) as number[];
        return levels.some((l) => l < 10);
      }).length;

      const summaryData = [
        { Metrica: "Totale Dispositivi", Valore: devices.length },
        { Metrica: "Online", Valore: onlineCount },
        { Metrica: "Offline", Valore: offlineCount },
        { Metrica: "Toner Critico (<10%)", Valore: criticalToner },
        {
          Metrica: "Pagine Totali B/N",
          Valore: devices.reduce((acc, d) => acc + (d.counter_mono || 0), 0),
        },
        {
          Metrica: "Pagine Totali Colore",
          Valore: devices.reduce((acc, d) => acc + (d.counter_color || 0), 0),
        },
        { Metrica: "Data Export", Valore: formatDate(new Date(), "dd/MM/yyyy HH:mm", { locale: it }) },
      ];

      const summaryWs = XLSX.utils.json_to_sheet(summaryData);
      XLSX.utils.book_append_sheet(wb, summaryWs, "Riepilogo");
    }

    XLSX.writeFile(wb, `fleet-report-${formatDate(new Date(), "yyyy-MM-dd")}.xlsx`);
  };

  const exportToPDF = async () => {
    const doc = new jsPDF();
    const pageWidth = doc.internal.pageSize.getWidth();

    doc.setFontSize(18);
    doc.text("Report Flotta MPS", pageWidth / 2, 20, { align: "center" });

    doc.setFontSize(10);
    doc.text(`Generato il ${formatDate(new Date(), "dd/MM/yyyy HH:mm", { locale: it })}`, pageWidth / 2, 28, {
      align: "center",
    });

    let yPos = 40;

    if (options.includeSummary) {
      doc.setFontSize(14);
      doc.text("Riepilogo", 14, yPos);
      yPos += 8;

      doc.setFontSize(10);
      const onlineCount = devices.filter((d) => !d.is_offline).length;
      const offlineCount = devices.filter((d) => d.is_offline).length;

      doc.text(`Totale dispositivi: ${devices.length}`, 14, yPos);
      yPos += 6;
      doc.text(`Online: ${onlineCount} | Offline: ${offlineCount}`, 14, yPos);
      yPos += 6;
      doc.text(
        `Pagine totali: ${devices
          .reduce((acc, d) => acc + (d.counter_mono || 0) + (d.counter_color || 0), 0)
          .toLocaleString()}`,
        14,
        yPos
      );
      yPos += 12;
    }

    doc.setFontSize(14);
    doc.text("Dispositivi", 14, yPos);
    yPos += 8;

    doc.setFontSize(8);

    const headers = ["Seriale", "Modello", "Cliente", "Stato", "Toner Min", "Pagine"];
    const colWidths = [30, 35, 50, 20, 20, 25];
    let xPos = 14;

    doc.setFont("helvetica", "bold");
    headers.forEach((header, i) => {
      doc.text(header, xPos, yPos);
      xPos += colWidths[i];
    });
    yPos += 6;
    doc.setFont("helvetica", "normal");

    devices.slice(0, 30).forEach((device) => {
      if (yPos > 270) {
        doc.addPage();
        yPos = 20;
      }

      xPos = 14;
      const minToner = Math.min(
        ...[device.toner_black, device.toner_cyan, device.toner_magenta, device.toner_yellow].filter(
          (l) => l !== null
        ) as number[]
      );

      const row = [
        (device.serial_number || "-").substring(0, 12),
        (device.product_model || "-").substring(0, 15),
        (device.customer_description || "-").substring(0, 25),
        device.is_offline ? "Offline" : "Online",
        isFinite(minToner) ? `${minToner}%` : "-",
        ((device.counter_mono || 0) + (device.counter_color || 0)).toLocaleString(),
      ];

      row.forEach((cell, i) => {
        doc.text(cell, xPos, yPos);
        xPos += colWidths[i];
      });
      yPos += 5;
    });

    if (devices.length > 30) {
      yPos += 5;
      doc.text(`... e altri ${devices.length - 30} dispositivi`, 14, yPos);
    }

    doc.save(`fleet-report-${formatDate(new Date(), "yyyy-MM-dd")}.pdf`);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Download className="h-5 w-5" />
            Esporta Report Flotta
          </DialogTitle>
          <DialogDescription>
            Configura le opzioni di export per il report della flotta
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-6 py-4">
          <div className="space-y-3">
            <Label>Formato</Label>
            <RadioGroup
              value={exportFormat}
              onValueChange={(v) => setExportFormat(v as ExportFormat)}
              className="flex gap-4"
            >
              <div className="flex items-center space-x-2">
                <RadioGroupItem value="excel" id="excel" />
                <Label htmlFor="excel" className="flex items-center gap-2 cursor-pointer">
                  <FileSpreadsheet className="h-4 w-4 text-green-600" />
                  Excel
                </Label>
              </div>
              <div className="flex items-center space-x-2">
                <RadioGroupItem value="pdf" id="pdf" />
                <Label htmlFor="pdf" className="flex items-center gap-2 cursor-pointer">
                  <FileText className="h-4 w-4 text-red-600" />
                  PDF
                </Label>
              </div>
            </RadioGroup>
          </div>

          <Separator />

          <div className="space-y-3">
            <Label>Contenuto</Label>
            <div className="space-y-2">
              {[
                { key: "includeDeviceInfo", label: "Informazioni dispositivo" },
                { key: "includeLocation", label: "Posizione e cliente" },
                { key: "includeStatus", label: "Stato connessione" },
                { key: "includeTonerLevels", label: "Livelli toner" },
                { key: "includeCounters", label: "Contatori pagine" },
                { key: "includeSummary", label: "Riepilogo statistiche" },
              ].map((option) => (
                <div key={option.key} className="flex items-center space-x-2">
                  <Checkbox
                    id={option.key}
                    checked={options[option.key as keyof ExportOptions]}
                    onCheckedChange={(checked) =>
                      setOptions((prev) => ({ ...prev, [option.key]: checked }))
                    }
                  />
                  <Label htmlFor={option.key} className="cursor-pointer">
                    {option.label}
                  </Label>
                </div>
              ))}
            </div>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Annulla
          </Button>
          <Button onClick={handleExport} disabled={isExporting}>
            {isExporting ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                Esportazione...
              </>
            ) : (
              <>
                <Download className="h-4 w-4 mr-2" />
                Esporta
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
