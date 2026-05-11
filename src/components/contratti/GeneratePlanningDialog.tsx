import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ContractService } from "@/hooks/useContractServices";
import { useGenerateServicePlanning } from "@/hooks/useContractServicePlanning";
import { addMonths, parseISO } from "date-fns";

interface GeneratePlanningDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  contractId: string;
  services: ContractService[];
  contractStartDate?: string;
  contractEndDate?: string;
}

export function GeneratePlanningDialog({
  open,
  onOpenChange,
  contractId,
  services,
  contractStartDate,
  contractEndDate,
}: GeneratePlanningDialogProps) {
  const generatePlanning = useGenerateServicePlanning();

  const defaultStartDate = contractStartDate || new Date().toISOString().split("T")[0];
  const defaultEndDate = contractEndDate || addMonths(new Date(), 12).toISOString().split("T")[0];

  const [selectedServiceId, setSelectedServiceId] = useState<string>("");
  const [startDate, setStartDate] = useState(defaultStartDate);
  const [endDate, setEndDate] = useState(defaultEndDate);

  const selectedService = services.find((s) => s.id === selectedServiceId);

  const handleGenerate = async () => {
    if (!selectedServiceId || !selectedService) return;

    await generatePlanning.mutateAsync({
      serviceId: selectedServiceId,
      contractId,
      startDate: parseISO(startDate),
      endDate: parseISO(endDate),
      recurrence: selectedService.recurrence,
      unitPrice: selectedService.unit_price,
    });

    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Genera Pianificazione Servizi</DialogTitle>
        </DialogHeader>

        <div className="space-y-4 py-4">
          <div className="space-y-2">
            <Label>Servizio *</Label>
            <Select value={selectedServiceId} onValueChange={setSelectedServiceId}>
              <SelectTrigger>
                <SelectValue placeholder="Seleziona un servizio" />
              </SelectTrigger>
              <SelectContent>
                {services.map((service) => (
                  <SelectItem key={service.id} value={service.id}>
                    {service.service_code} - {service.service_name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {selectedService && (
            <div className="p-3 bg-muted rounded-md text-sm">
              <p><strong>Ricorrenza:</strong> {selectedService.recurrence}</p>
              <p><strong>Prezzo unitario:</strong> € {selectedService.unit_price.toFixed(2)}</p>
            </div>
          )}

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Data Inizio</Label>
              <Input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label>Data Fine</Label>
              <Input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
              />
            </div>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Annulla
          </Button>
          <Button
            onClick={handleGenerate}
            disabled={!selectedServiceId || generatePlanning.isPending}
          >
            {generatePlanning.isPending ? "Generazione..." : "Genera"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
