import { useState, useEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { CalendarIcon, Loader2, ScanLine } from "lucide-react";
import { format } from "date-fns";
import { it } from "date-fns/locale";
import { cn } from "@/lib/utils";
import { supabase } from "@/integrations/supabase/client";
import { useCompanyContext } from "@/contexts/CompanyContext";
import { toast } from "sonner";
import { useMutation } from "@tanstack/react-query";
import { useRecalculateCopyBillingRows } from "@/hooks/useCopyBillingMeterReadings";

interface BillingQuickReadingDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  machineId: string;
  machineInfo: {
    brand: string;
    model: string;
    serialNumber: string;
  };
  showColorCounter: boolean;
  onSuccess?: () => void;
  defaultDate?: Date;
}

export function BillingQuickReadingDialog({
  open,
  onOpenChange,
  machineId,
  machineInfo,
  showColorCounter,
  onSuccess,
  defaultDate,
}: BillingQuickReadingDialogProps) {
  const { currentCompany } = useCompanyContext();
  const recalcCopyRows = useRecalculateCopyBillingRows();
  const [readingDate, setReadingDate] = useState<Date>(defaultDate ?? new Date());

  useEffect(() => {
    if (open) setReadingDate(defaultDate ?? new Date());
  }, [open, defaultDate]);
  const [counterBw, setCounterBw] = useState("");
  const [counterColor, setCounterColor] = useState("");
  const [notes, setNotes] = useState("");

  const createReading = useMutation({
    mutationFn: async () => {
      if (!currentCompany?.id) throw new Error("Azienda non selezionata");
      if (!counterBw || isNaN(Number(counterBw))) throw new Error("Inserisci un contatore B/N valido");
      if (showColorCounter && counterColor && isNaN(Number(counterColor))) {
        throw new Error("Inserisci un contatore colore valido");
      }

      const bwValue = parseInt(counterBw, 10);
      const colorValue = showColorCounter && counterColor ? parseInt(counterColor, 10) : 0;

      // Find active contract for this machine via contract_machines (sync MIF)
      let contractId: string | null = null;
      const today = format(new Date(), 'yyyy-MM-dd');
      const { data: cm } = await supabase
        .from('contract_machines')
        .select('contract_id, end_date')
        .eq('machine_id', machineId)
        .or(`end_date.is.null,end_date.gte.${today}`)
        .limit(1)
        .maybeSingle();
      if (cm?.contract_id) contractId = cm.contract_id;

      // Create reading
      const readingAt = new Date(readingDate);
      readingAt.setHours(12, 0, 0, 0);

      const { error: readingError } = await supabase
        .from('meter_readings')
        .insert({
          machine_id: machineId,
          contract_id: contractId,
          counter_bw: bwValue,
          counter_color: colorValue,
          reading_date: format(readingDate, 'yyyy-MM-dd'),
          reading_at: readingAt.toISOString(),
          source: 'manuale',
          notes: notes || null
        });

      if (readingError) throw readingError;

      // Update machine counters
      const { error: machineError } = await supabase
        .from('machines')
        .update({
          current_counter_bw: bwValue,
          current_counter_color: colorValue,
          last_reading_date: format(readingDate, 'yyyy-MM-dd')
        })
        .eq('id', machineId);

      if (machineError) throw machineError;

      return {
        readingDate: format(readingDate, "dd/MM/yyyy"),
        bw: bwValue,
        color: showColorCounter ? colorValue : null,
        serial: machineInfo.serialNumber,
        contractId,
      };
    },
    onSuccess: async (data) => {
      const parts = [
        `📅 ${data.readingDate}`,
        `B/N: ${data.bw.toLocaleString("it-IT")}`,
      ];
      if (data.color !== null) parts.push(`Colore: ${data.color.toLocaleString("it-IT")}`);
      if (data.serial) parts.push(`S/N: ${data.serial}`);
      toast.success("Lettura registrata con successo", {
        description: parts.join(" • "),
        duration: 6000,
      });
      onOpenChange(false);
      resetForm();
      // Auto-recalc copy_billing_rows for the active contract so MIF copies stay in sync
      if (data.contractId) {
        try {
          await recalcCopyRows.mutateAsync(data.contractId);
        } catch (e) {
          // toast already handled inside the hook
          console.error("Recalc copy_billing_rows failed", e);
        }
      }
      onSuccess?.();
    },
    onError: (error: Error) => {
      toast.error("Errore durante la registrazione", {
        description: error.message || "Riprova o controlla i dati inseriti.",
        duration: 6000,
      });
    }
  });

  const resetForm = () => {
    setReadingDate(new Date());
    setCounterBw("");
    setCounterColor("");
    setNotes("");
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    createReading.mutate();
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ScanLine className="h-5 w-5" />
            Inserisci Lettura
          </DialogTitle>
          <DialogDescription>
            {machineInfo.brand} {machineInfo.model}
            {machineInfo.serialNumber && ` • ${machineInfo.serialNumber}`}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Data Lettura */}
          <div className="space-y-2">
            <Label>Data Lettura</Label>
            <Popover>
              <PopoverTrigger asChild>
                <Button
                  variant="outline"
                  className={cn(
                    "w-full justify-start text-left font-normal",
                    !readingDate && "text-muted-foreground"
                  )}
                >
                  <CalendarIcon className="mr-2 h-4 w-4" />
                  {readingDate ? format(readingDate, "dd MMMM yyyy", { locale: it }) : "Seleziona data"}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0" align="start">
                <Calendar
                  mode="single"
                  selected={readingDate}
                  onSelect={(date) => date && setReadingDate(date)}
                  locale={it}
                  disabled={(date) => date > new Date()}
                  initialFocus
                />
              </PopoverContent>
            </Popover>
          </div>

          {/* Contatore B/N */}
          <div className="space-y-2">
            <Label htmlFor="counterBw">Contatore B/N *</Label>
            <Input
              id="counterBw"
              type="number"
              min="0"
              value={counterBw}
              onChange={(e) => setCounterBw(e.target.value)}
              placeholder="Es. 125000"
              required
            />
          </div>

          {/* Contatore Colore */}
          {showColorCounter && (
            <div className="space-y-2">
              <Label htmlFor="counterColor">Contatore Colore</Label>
              <Input
                id="counterColor"
                type="number"
                min="0"
                value={counterColor}
                onChange={(e) => setCounterColor(e.target.value)}
                placeholder="Es. 45000"
              />
            </div>
          )}

          {/* Note */}
          <div className="space-y-2">
            <Label htmlFor="notes">Note (opzionale)</Label>
            <Textarea
              id="notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Eventuali note sulla lettura..."
              rows={2}
            />
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              Annulla
            </Button>
            <Button type="submit" disabled={createReading.isPending}>
              {createReading.isPending && (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              )}
              Registra Lettura
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
