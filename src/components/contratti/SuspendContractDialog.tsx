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
import { Textarea } from "@/components/ui/textarea";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Switch } from "@/components/ui/switch";
import { CalendarIcon, PauseCircle, Loader2 } from "lucide-react";
import { format } from "date-fns";
import { it } from "date-fns/locale";
import { toast } from "sonner";

import { Contract, useUpdateContract } from "@/hooks/useContracts";

interface SuspendContractDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  contract: Contract;
}

export function SuspendContractDialog({ open, onOpenChange, contract }: SuspendContractDialogProps) {
  const updateContract = useUpdateContract();

  const [startDate, setStartDate] = useState<Date>(new Date());
  const [hasEndDate, setHasEndDate] = useState(false);
  const [endDate, setEndDate] = useState<Date | undefined>();
  const [reason, setReason] = useState("");

  const handleSuspend = async () => {
    try {
      await updateContract.mutateAsync({
        id: contract.id,
        status: "sospeso",
        notes: reason ? `Sospeso: ${reason}` : contract.notes,
      } as any);

      toast.success("Contratto sospeso");
      onOpenChange(false);
    } catch (error) {
      console.error(error);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <PauseCircle className="h-5 w-5 text-amber-500" />
            Sospendi Contratto
          </DialogTitle>
          <DialogDescription>
            Sospendi temporaneamente il contratto {contract.contract_number}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          {/* Start Date */}
          <div className="space-y-2">
            <Label>Data Inizio Sospensione</Label>
            <Popover>
              <PopoverTrigger asChild>
                <Button variant="outline" className="w-full justify-start text-left font-normal">
                  <CalendarIcon className="mr-2 h-4 w-4" />
                  {format(startDate, "dd MMMM yyyy", { locale: it })}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0" align="start">
                <Calendar
                  mode="single"
                  selected={startDate}
                  onSelect={(date) => date && setStartDate(date)}
                  locale={it}
                />
              </PopoverContent>
            </Popover>
          </div>

          {/* End Date Toggle */}
          <div className="flex items-center justify-between">
            <div>
              <Label>Data Fine Sospensione</Label>
              <p className="text-xs text-muted-foreground">
                Imposta una data di fine per la riattivazione automatica
              </p>
            </div>
            <Switch checked={hasEndDate} onCheckedChange={setHasEndDate} />
          </div>

          {hasEndDate && (
            <div className="space-y-2">
              <Popover>
                <PopoverTrigger asChild>
                  <Button variant="outline" className="w-full justify-start text-left font-normal">
                    <CalendarIcon className="mr-2 h-4 w-4" />
                    {endDate 
                      ? format(endDate, "dd MMMM yyyy", { locale: it })
                      : "Seleziona data"
                    }
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <Calendar
                    mode="single"
                    selected={endDate}
                    onSelect={setEndDate}
                    disabled={(date) => date < startDate}
                    locale={it}
                  />
                </PopoverContent>
              </Popover>
            </div>
          )}

          {/* Reason */}
          <div className="space-y-2">
            <Label htmlFor="reason">Motivo Sospensione</Label>
            <Textarea
              id="reason"
              placeholder="Es: Blocco amministrativo, Richiesta cliente, Morosità..."
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              rows={3}
            />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Annulla
          </Button>
          <Button 
            onClick={handleSuspend} 
            disabled={updateContract.isPending}
            className="bg-amber-600 hover:bg-amber-700"
          >
            {updateContract.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Sospendi Contratto
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
