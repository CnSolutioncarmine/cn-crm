import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { CalendarIcon, Loader2, Package } from "lucide-react";
import { format } from "date-fns";
import { it } from "date-fns/locale";
import { cn } from "@/lib/utils";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

interface InstallationReadingDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  machineId: string;
  machineInfo: {
    brand: string;
    model: string;
    serialNumber: string;
    installationDate?: string;
  };
  showColorCounter: boolean;
}

export function InstallationReadingDialog({
  open,
  onOpenChange,
  machineId,
  machineInfo,
  showColorCounter,
}: InstallationReadingDialogProps) {
  const queryClient = useQueryClient();
  const [counterBw, setCounterBw] = useState("");
  const [counterColor, setCounterColor] = useState("");
  const [readingDate, setReadingDate] = useState<Date | undefined>(
    machineInfo.installationDate ? new Date(machineInfo.installationDate) : new Date()
  );
  const [notes, setNotes] = useState("Lettura di installazione");

  const createInstallationReading = useMutation({
    mutationFn: async () => {
      // Allow 0 values for new machines - explicitly handle empty string vs 0
      const bwValue = counterBw === "" ? 0 : parseInt(counterBw);
      const colorValue = counterColor === "" ? 0 : parseInt(counterColor);

      // Validate that values are valid numbers (0 is allowed for new machines)
      if (isNaN(bwValue) || bwValue < 0) {
        throw new Error("Inserire un valore valido per il contatore B/N");
      }
      if (showColorCounter && (isNaN(colorValue) || colorValue < 0)) {
        throw new Error("Inserire un valore valido per il contatore Colore");
      }

      if (!readingDate) {
        throw new Error("Selezionare la data di installazione");
      }

      // Set time to start of day for installation reading (it's the baseline)
      const installationDateTime = new Date(readingDate);
      installationDateTime.setHours(0, 0, 0, 0);
      
      const readingDateStr = format(readingDate, "yyyy-MM-dd");
      const readingAt = installationDateTime.toISOString();

      // Find active contract for this machine to link the reading
      const { data: contractMachine } = await supabase
        .from("contract_machines")
        .select("contract_id")
        .eq("machine_id", machineId)
        .is("end_date", null)
        .maybeSingle();

      const contractId = contractMachine?.contract_id || null;

      // First, delete any existing installation reading for this machine
      await supabase
        .from("meter_readings")
        .delete()
        .eq("machine_id", machineId)
        .eq("source", "installazione");

      // Insert the installation reading with contract_id
      const { error: readingError } = await supabase
        .from("meter_readings")
        .insert({
          machine_id: machineId,
          contract_id: contractId,
          reading_date: readingDateStr,
          reading_at: readingAt,
          counter_bw: bwValue,
          counter_color: showColorCounter ? colorValue : 0,
          delta_bw: 0,
          delta_color: 0,
          excess_bw: 0,
          excess_color: 0,
          excess_cost: 0,
          source: "installazione",
          notes: notes || "Lettura di installazione",
        });

      if (readingError) {
        console.error("Error inserting installation reading:", readingError);
        throw new Error(readingError.message || "Errore nel salvataggio della lettura");
      }

      // Update machine counters and installation date
      const { error: updateError } = await supabase
        .from("machines")
        .update({
          current_counter_bw: bwValue,
          current_counter_color: showColorCounter ? colorValue : 0,
          last_reading_date: readingDateStr,
          installation_date: readingDateStr,
        })
        .eq("id", machineId);

      if (updateError) throw updateError;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["machines"] });
      queryClient.invalidateQueries({ queryKey: ["machine", machineId] });
      queryClient.invalidateQueries({ queryKey: ["meter-readings"] });
      toast.success("Lettura di installazione registrata con successo");
      onOpenChange(false);
      // Reset form
      setCounterBw("");
      setCounterColor("");
      setNotes("Lettura di installazione");
    },
    onError: (error) => {
      toast.error(error instanceof Error ? error.message : "Errore nel salvataggio");
    },
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Package className="h-5 w-5 text-primary" />
            Lettura di Installazione
          </DialogTitle>
          <DialogDescription>
            Registra i contatori al momento dell'installazione per{" "}
            <strong>{machineInfo.brand} {machineInfo.model}</strong>
            <br />
            <span className="text-xs">S/N: {machineInfo.serialNumber}</span>
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          {/* Data installazione */}
          <div className="space-y-2">
            <Label>Data Installazione</Label>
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
                  {readingDate ? format(readingDate, "PPP", { locale: it }) : "Seleziona data"}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0" align="start">
                <Calendar
                  mode="single"
                  selected={readingDate}
                  onSelect={setReadingDate}
                  locale={it}
                  initialFocus
                />
              </PopoverContent>
            </Popover>
          </div>

          {/* Contatore B/N */}
          <div className="space-y-2">
            <Label htmlFor="counter-bw">Contatore B/N</Label>
            <Input
              id="counter-bw"
              type="number"
              min="0"
              value={counterBw}
              onChange={(e) => setCounterBw(e.target.value)}
              placeholder="0"
              className="font-mono"
            />
          </div>

          {/* Contatore Colore */}
          {showColorCounter && (
            <div className="space-y-2">
              <Label htmlFor="counter-color">Contatore Colore</Label>
              <Input
                id="counter-color"
                type="number"
                min="0"
                value={counterColor}
                onChange={(e) => setCounterColor(e.target.value)}
                placeholder="0"
                className="font-mono"
              />
            </div>
          )}

          {/* Note */}
          <div className="space-y-2">
            <Label htmlFor="notes">Note</Label>
            <Textarea
              id="notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Note aggiuntive..."
              rows={2}
            />
          </div>
        </div>

        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Annulla
          </Button>
          <Button
            onClick={() => createInstallationReading.mutate()}
            disabled={createInstallationReading.isPending}
          >
            {createInstallationReading.isPending ? (
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
            ) : (
              <Package className="h-4 w-4 mr-2" />
            )}
            Registra Lettura
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
