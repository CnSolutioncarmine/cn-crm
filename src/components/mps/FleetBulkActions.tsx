import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  ChevronDown,
  ShoppingCart,
  FileText,
  Tag,
  Download,
  CheckSquare,
  X,
  AlertTriangle,
  Loader2,
} from "lucide-react";
import { FleetDevice } from "@/hooks/useMPSFleetStats";
import { useCreateTonerOrder } from "@/hooks/useTonerOrders";
import { toast } from "sonner";

interface FleetBulkActionsProps {
  selectedDevices: FleetDevice[];
  onClearSelection: () => void;
}

export function FleetBulkActions({
  selectedDevices,
  onClearSelection,
}: FleetBulkActionsProps) {
  const [confirmDialog, setConfirmDialog] = useState<{
    open: boolean;
    action: string;
    title: string;
    description: string;
  } | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);

  const createTonerOrder = useCreateTonerOrder();

  if (selectedDevices.length === 0) return null;

  const handleBulkTonerOrder = async () => {
    setIsProcessing(true);
    try {
      // Find devices with low toner
      const devicesWithLowToner = selectedDevices.filter(
        (d) =>
          (d.toner_black !== null && d.toner_black < 20) ||
          (d.toner_cyan !== null && d.toner_cyan < 20) ||
          (d.toner_magenta !== null && d.toner_magenta < 20) ||
          (d.toner_yellow !== null && d.toner_yellow < 20)
      );

      if (devicesWithLowToner.length === 0) {
        toast.info("Nessun dispositivo selezionato ha toner sotto il 20%");
        return;
      }

      let ordersCreated = 0;

      for (const device of devicesWithLowToner) {
        // Create orders for each low toner
        const tonerTypes = [
          { type: "toner_black", level: device.toner_black, name: "Toner Nero" },
          { type: "toner_cyan", level: device.toner_cyan, name: "Toner Ciano" },
          { type: "toner_magenta", level: device.toner_magenta, name: "Toner Magenta" },
          { type: "toner_yellow", level: device.toner_yellow, name: "Toner Giallo" },
        ];

        for (const toner of tonerTypes) {
          if (toner.level !== null && toner.level < 20) {
            await createTonerOrder.mutateAsync({
              machine_id: device.machine_id || undefined,
              client_id: device.client_id || undefined,
              supply_type: toner.type,
              supply_name: toner.name,
              priority: toner.level < 10 ? "critical" : "high",
              current_level: toner.level,
            });
            ordersCreated++;
          }
        }
      }

      toast.success(`${ordersCreated} ordini creati con successo`);
      onClearSelection();
    } catch (error) {
      toast.error("Errore nella creazione degli ordini");
    } finally {
      setIsProcessing(false);
      setConfirmDialog(null);
    }
  };

  const handleExportSelected = () => {
    // Export selected devices to CSV
    const headers = [
      "Seriale",
      "Modello",
      "Cliente",
      "Stato",
      "Toner Nero",
      "Toner Ciano",
      "Toner Magenta",
      "Toner Giallo",
      "Contatore Mono",
      "Contatore Colore",
    ];

    const rows = selectedDevices.map((d) => [
      d.serial_number,
      d.product_model || "",
      d.customer_description || d.client_name || "",
      d.is_offline ? "Offline" : "Online",
      d.toner_black ?? "",
      d.toner_cyan ?? "",
      d.toner_magenta ?? "",
      d.toner_yellow ?? "",
      d.counter_mono ?? "",
      d.counter_color ?? "",
    ]);

    const csvContent = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `dispositivi_selezionati_${new Date().toISOString().split("T")[0]}.csv`;
    link.click();

    toast.success("Export completato");
  };

  const handleGenerateReport = () => {
    // TODO: Implement PDF report generation for selected devices
    toast.info("Generazione report in sviluppo");
  };

  const lowTonerCount = selectedDevices.filter(
    (d) =>
      (d.toner_black !== null && d.toner_black < 20) ||
      (d.toner_cyan !== null && d.toner_cyan < 20) ||
      (d.toner_magenta !== null && d.toner_magenta < 20) ||
      (d.toner_yellow !== null && d.toner_yellow < 20)
  ).length;

  return (
    <>
      <div className="flex items-center gap-2 p-3 bg-primary/10 rounded-lg border border-primary/20">
        <CheckSquare className="h-4 w-4 text-primary" />
        <span className="text-sm font-medium">
          {selectedDevices.length} dispositivi selezionati
        </span>

        <div className="flex-1" />

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" size="sm">
              Azioni
              <ChevronDown className="h-4 w-4 ml-2" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem
              onClick={() =>
                setConfirmDialog({
                  open: true,
                  action: "toner",
                  title: "Crea ordini toner",
                  description: `Verranno creati ordini per i ${lowTonerCount} dispositivi con toner sotto il 20%. Continuare?`,
                })
              }
              disabled={lowTonerCount === 0}
            >
              <ShoppingCart className="h-4 w-4 mr-2" />
              Ordina toner ({lowTonerCount})
            </DropdownMenuItem>
            <DropdownMenuItem onClick={handleExportSelected}>
              <Download className="h-4 w-4 mr-2" />
              Esporta selezione (CSV)
            </DropdownMenuItem>
            <DropdownMenuItem onClick={handleGenerateReport}>
              <FileText className="h-4 w-4 mr-2" />
              Genera report
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={onClearSelection}>
              <X className="h-4 w-4 mr-2" />
              Annulla selezione
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {/* Confirmation Dialog */}
      <Dialog
        open={confirmDialog?.open ?? false}
        onOpenChange={(open) => !open && setConfirmDialog(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-amber-500" />
              {confirmDialog?.title}
            </DialogTitle>
            <DialogDescription>{confirmDialog?.description}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmDialog(null)}>
              Annulla
            </Button>
            <Button
              onClick={() => {
                if (confirmDialog?.action === "toner") {
                  handleBulkTonerOrder();
                }
              }}
              disabled={isProcessing}
            >
              {isProcessing && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Conferma
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
