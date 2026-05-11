import { useState } from "react";
import { useNavigate } from "react-router-dom";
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
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Switch } from "@/components/ui/switch";
import { CalendarIcon, Copy, Loader2 } from "lucide-react";
import { format, addMonths } from "date-fns";
import { it } from "date-fns/locale";
import { toast } from "sonner";

import { Contract, useCreateContract } from "@/hooks/useContracts";

interface DuplicateContractDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  contract: Contract;
}

export function DuplicateContractDialog({ open, onOpenChange, contract }: DuplicateContractDialogProps) {
  const navigate = useNavigate();
  const createContract = useCreateContract();

  const [startDate, setStartDate] = useState<Date>(new Date());
  const [durationMonths, setDurationMonths] = useState(contract.duration_months);
  const [keepMachine, setKeepMachine] = useState(true);
  const [adjustPrices, setAdjustPrices] = useState(false);
  const [priceAdjustment, setPriceAdjustment] = useState(0);

  const endDate = addMonths(startDate, durationMonths);

  const handleDuplicate = async () => {
    try {
      const adjustedFee = adjustPrices 
        ? contract.monthly_fee * (1 + priceAdjustment / 100)
        : contract.monthly_fee;

      await createContract.mutateAsync({
        client_id: contract.client_id,
        machine_id: keepMachine ? contract.machine_id : null,
        contract_type: contract.contract_type,
        status: "bozza",
        start_date: format(startDate, "yyyy-MM-dd"),
        end_date: format(endDate, "yyyy-MM-dd"),
        duration_months: durationMonths,
        monthly_fee: adjustedFee,
        included_copies_bw: contract.included_copies_bw,
        included_copies_color: contract.included_copies_color,
        extra_copy_cost_bw: contract.extra_copy_cost_bw,
        extra_copy_cost_color: contract.extra_copy_cost_color,
        toner_included: contract.toner_included,
        assistance_included: contract.assistance_included,
        parts_included: contract.parts_included,
        sla: contract.sla,
        istat_indexed: contract.istat_indexed,
        istat_percentage: contract.istat_percentage,
        early_termination_penalty: contract.early_termination_penalty,
        auto_renewal: contract.auto_renewal,
        renewal_months: contract.renewal_months,
        billing_day: contract.billing_day,
        notes: `Rinnovo del contratto ${contract.contract_number}`,
        installation_cost: 0, // No installation cost for renewal
        fee_billing_frequency: contract.fee_billing_frequency,
        copies_billing_frequency_mono: contract.copies_billing_frequency_mono,
        copies_billing_frequency_color: contract.copies_billing_frequency_color,
        threshold_type: contract.threshold_type,
        absolute_threshold_mono: contract.absolute_threshold_mono,
        absolute_threshold_color: contract.absolute_threshold_color,
        excess_copies_billing_frequency: contract.excess_copies_billing_frequency,
        carnet_hours: contract.carnet_hours,
        carnet_hourly_rate: contract.carnet_hourly_rate,
      });

      toast.success("Contratto duplicato con successo");
      onOpenChange(false);
      navigate("/contratti");
    } catch (error) {
      console.error(error);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Copy className="h-5 w-5" />
            Duplica / Rinnova Contratto
          </DialogTitle>
          <DialogDescription>
            Crea un nuovo contratto basato su {contract.contract_number}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          {/* Start Date */}
          <div className="space-y-2">
            <Label>Data Inizio Nuovo Contratto</Label>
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

          {/* Duration */}
          <div className="space-y-2">
            <Label htmlFor="duration">Durata (mesi)</Label>
            <Input
              id="duration"
              type="number"
              min={1}
              value={durationMonths}
              onChange={(e) => setDurationMonths(parseInt(e.target.value) || 12)}
            />
            <p className="text-xs text-muted-foreground">
              Scadenza: {format(endDate, "dd MMMM yyyy", { locale: it })}
            </p>
          </div>

          {/* Keep Machine */}
          <div className="flex items-center justify-between">
            <div>
              <Label>Mantieni Macchina</Label>
              <p className="text-xs text-muted-foreground">
                {contract.machine?.brand} {contract.machine?.model}
              </p>
            </div>
            <Switch checked={keepMachine} onCheckedChange={setKeepMachine} />
          </div>

          {/* Price Adjustment */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <Label>Adegua Prezzi</Label>
              <Switch checked={adjustPrices} onCheckedChange={setAdjustPrices} />
            </div>
            
            {adjustPrices && (
              <div className="space-y-2">
                <Label htmlFor="adjustment">Variazione %</Label>
                <Input
                  id="adjustment"
                  type="number"
                  step="0.1"
                  value={priceAdjustment}
                  onChange={(e) => setPriceAdjustment(parseFloat(e.target.value) || 0)}
                />
                <p className="text-xs text-muted-foreground">
                  Canone attuale: € {contract.monthly_fee.toFixed(2)} → 
                  Nuovo: € {(contract.monthly_fee * (1 + priceAdjustment / 100)).toFixed(2)}
                </p>
              </div>
            )}
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Annulla
          </Button>
          <Button onClick={handleDuplicate} disabled={createContract.isPending}>
            {createContract.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Crea Nuovo Contratto
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
