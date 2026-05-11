import { useState, useEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { 
  useCreateSLAPolicy, 
  useUpdateSLAPolicy,
  SLAPolicy 
} from "@/hooks/useSLAPolicies";

interface SLAPolicyFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  policy: SLAPolicy | null;
}

export function SLAPolicyFormDialog({ open, onOpenChange, policy }: SLAPolicyFormDialogProps) {
  const createPolicy = useCreateSLAPolicy();
  const updatePolicy = useUpdateSLAPolicy();

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  
  // Response times in minutes
  const [responseTimeLow, setResponseTimeLow] = useState(480);
  const [responseTimeNormal, setResponseTimeNormal] = useState(240);
  const [responseTimeHigh, setResponseTimeHigh] = useState(60);
  const [responseTimeCritical, setResponseTimeCritical] = useState(30);
  
  // Resolution times in minutes
  const [resolutionTimeLow, setResolutionTimeLow] = useState(2880);
  const [resolutionTimeNormal, setResolutionTimeNormal] = useState(1440);
  const [resolutionTimeHigh, setResolutionTimeHigh] = useState(480);
  const [resolutionTimeCritical, setResolutionTimeCritical] = useState(240);
  
  // Business hours
  const [businessHoursOnly, setBusinessHoursOnly] = useState(true);
  const [businessStart, setBusinessStart] = useState("09:00");
  const [businessEnd, setBusinessEnd] = useState("18:00");

  useEffect(() => {
    if (policy) {
      setName(policy.name);
      setDescription(policy.description || "");
      setResponseTimeLow(policy.response_time_low);
      setResponseTimeNormal(policy.response_time_normal);
      setResponseTimeHigh(policy.response_time_high);
      setResponseTimeCritical(policy.response_time_critical);
      setResolutionTimeLow(policy.resolution_time_low);
      setResolutionTimeNormal(policy.resolution_time_normal);
      setResolutionTimeHigh(policy.resolution_time_high);
      setResolutionTimeCritical(policy.resolution_time_critical);
      setBusinessHoursOnly(policy.business_hours_only);
      setBusinessStart(policy.business_start);
      setBusinessEnd(policy.business_end);
    } else {
      setName("");
      setDescription("");
      setResponseTimeLow(480);
      setResponseTimeNormal(240);
      setResponseTimeHigh(60);
      setResponseTimeCritical(30);
      setResolutionTimeLow(2880);
      setResolutionTimeNormal(1440);
      setResolutionTimeHigh(480);
      setResolutionTimeCritical(240);
      setBusinessHoursOnly(true);
      setBusinessStart("09:00");
      setBusinessEnd("18:00");
    }
  }, [policy, open]);

  const handleSubmit = () => {
    const data = {
      name,
      description,
      response_time_low: responseTimeLow,
      response_time_normal: responseTimeNormal,
      response_time_high: responseTimeHigh,
      response_time_critical: responseTimeCritical,
      resolution_time_low: resolutionTimeLow,
      resolution_time_normal: resolutionTimeNormal,
      resolution_time_high: resolutionTimeHigh,
      resolution_time_critical: resolutionTimeCritical,
      business_hours_only: businessHoursOnly,
      business_start: businessStart,
      business_end: businessEnd,
      is_active: true
    };

    if (policy) {
      updatePolicy.mutate({ id: policy.id, ...data }, {
        onSuccess: () => onOpenChange(false)
      });
    } else {
      createPolicy.mutate(data, {
        onSuccess: () => onOpenChange(false)
      });
    }
  };

  const TimeInput = ({ 
    label, 
    value, 
    onChange 
  }: { 
    label: string; 
    value: number; 
    onChange: (v: number) => void;
  }) => {
    const hours = Math.floor(value / 60);
    const minutes = value % 60;
    
    return (
      <div className="space-y-1">
        <Label className="text-xs">{label}</Label>
        <div className="flex gap-1">
          <div className="flex-1">
            <Input
              type="number"
              min={0}
              value={hours}
              onChange={(e) => onChange(parseInt(e.target.value || '0') * 60 + minutes)}
              className="text-center"
            />
            <span className="text-xs text-muted-foreground text-center block">ore</span>
          </div>
          <div className="flex-1">
            <Input
              type="number"
              min={0}
              max={59}
              value={minutes}
              onChange={(e) => onChange(hours * 60 + parseInt(e.target.value || '0'))}
              className="text-center"
            />
            <span className="text-xs text-muted-foreground text-center block">min</span>
          </div>
        </div>
      </div>
    );
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            {policy ? "Modifica Policy SLA" : "Nuova Policy SLA"}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Nome policy</Label>
              <Input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Es: Standard, Premium, VIP"
              />
            </div>
            <div className="space-y-2">
              <Label>Descrizione</Label>
              <Input
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Descrizione opzionale"
              />
            </div>
          </div>

          <div className="space-y-3">
            <Label className="text-base">Tempi di Prima Risposta</Label>
            <div className="grid grid-cols-4 gap-4">
              <TimeInput
                label="Priorità Bassa"
                value={responseTimeLow}
                onChange={setResponseTimeLow}
              />
              <TimeInput
                label="Priorità Normale"
                value={responseTimeNormal}
                onChange={setResponseTimeNormal}
              />
              <TimeInput
                label="Priorità Alta"
                value={responseTimeHigh}
                onChange={setResponseTimeHigh}
              />
              <TimeInput
                label="Priorità Critica"
                value={responseTimeCritical}
                onChange={setResponseTimeCritical}
              />
            </div>
          </div>

          <div className="space-y-3">
            <Label className="text-base">Tempi di Risoluzione</Label>
            <div className="grid grid-cols-4 gap-4">
              <TimeInput
                label="Priorità Bassa"
                value={resolutionTimeLow}
                onChange={setResolutionTimeLow}
              />
              <TimeInput
                label="Priorità Normale"
                value={resolutionTimeNormal}
                onChange={setResolutionTimeNormal}
              />
              <TimeInput
                label="Priorità Alta"
                value={resolutionTimeHigh}
                onChange={setResolutionTimeHigh}
              />
              <TimeInput
                label="Priorità Critica"
                value={resolutionTimeCritical}
                onChange={setResolutionTimeCritical}
              />
            </div>
          </div>

          <div className="space-y-3 p-4 border rounded-lg">
            <div className="flex items-center justify-between">
              <div>
                <Label>Solo orario lavorativo</Label>
                <p className="text-sm text-muted-foreground">
                  I tempi SLA vengono calcolati solo durante l'orario di lavoro
                </p>
              </div>
              <Switch
                checked={businessHoursOnly}
                onCheckedChange={setBusinessHoursOnly}
              />
            </div>

            {businessHoursOnly && (
              <div className="grid grid-cols-2 gap-4 pt-2">
                <div className="space-y-2">
                  <Label>Inizio orario</Label>
                  <Input
                    type="time"
                    value={businessStart}
                    onChange={(e) => setBusinessStart(e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label>Fine orario</Label>
                  <Input
                    type="time"
                    value={businessEnd}
                    onChange={(e) => setBusinessEnd(e.target.value)}
                  />
                </div>
              </div>
            )}
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Annulla
          </Button>
          <Button onClick={handleSubmit} disabled={!name}>
            {policy ? "Salva Modifiche" : "Crea Policy"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
