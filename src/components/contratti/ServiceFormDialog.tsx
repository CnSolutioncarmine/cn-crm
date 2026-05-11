import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { ContractService, PreferredDays, CreateContractServiceInput, useCreateContractService, useUpdateContractService } from "@/hooks/useContractServices";

interface ServiceFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  contractId: string;
  service?: ContractService | null;
}

const defaultPreferredDays: PreferredDays = {
  mon: false,
  tue: false,
  wed: false,
  thu: false,
  fri: false,
  sat: false,
  sun: false,
  holiday: false,
};

export function ServiceFormDialog({ open, onOpenChange, contractId, service }: ServiceFormDialogProps) {
  const createService = useCreateContractService();
  const updateService = useUpdateContractService();
  
  const [formData, setFormData] = useState<CreateContractServiceInput>({
    contract_id: contractId,
    service_code: "",
    service_code_2: "",
    service_name: "",
    quantity: 1,
    recurrence: "monthly",
    preferred_days: defaultPreferredDays,
    alert_days: 5,
    billing_type: "per_service",
    payment_method: "",
    single_charge: false,
    service_delivery_on: "machine",
    unit_price: 0,
    is_active: true,
  });

  useEffect(() => {
    if (service) {
      setFormData({
        contract_id: contractId,
        service_code: service.service_code,
        service_code_2: service.service_code_2 || "",
        service_name: service.service_name,
        quantity: service.quantity,
        recurrence: service.recurrence,
        preferred_days: service.preferred_days || defaultPreferredDays,
        alert_days: service.alert_days,
        billing_type: service.billing_type,
        payment_method: service.payment_method || "",
        single_charge: service.single_charge,
        service_delivery_on: service.service_delivery_on,
        unit_price: service.unit_price,
        is_active: service.is_active,
      });
    } else {
      setFormData({
        contract_id: contractId,
        service_code: "",
        service_code_2: "",
        service_name: "",
        quantity: 1,
        recurrence: "monthly",
        preferred_days: defaultPreferredDays,
        alert_days: 5,
        billing_type: "per_service",
        payment_method: "",
        single_charge: false,
        service_delivery_on: "machine",
        unit_price: 0,
        is_active: true,
      });
    }
  }, [service, contractId, open]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (service) {
      await updateService.mutateAsync({
        id: service.id,
        contractId,
        ...formData,
      });
    } else {
      await createService.mutateAsync(formData);
    }
    
    onOpenChange(false);
  };

  const updatePreferredDay = (day: keyof PreferredDays, checked: boolean) => {
    setFormData({
      ...formData,
      preferred_days: {
        ...formData.preferred_days!,
        [day]: checked,
      },
    });
  };

  const isLoading = createService.isPending || updateService.isPending;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>{service ? "Modifica Servizio" : "Nuovo Servizio"}</DialogTitle>
        </DialogHeader>
        
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label>Codice Servizio *</Label>
              <Input
                value={formData.service_code}
                onChange={(e) => setFormData({ ...formData, service_code: e.target.value })}
                required
              />
            </div>
            <div className="space-y-2">
              <Label>Codice Servizio II</Label>
              <Input
                value={formData.service_code_2 || ""}
                onChange={(e) => setFormData({ ...formData, service_code_2: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label>Quantità</Label>
              <Input
                type="number"
                min={1}
                value={formData.quantity}
                onChange={(e) => setFormData({ ...formData, quantity: parseInt(e.target.value) || 1 })}
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label>Nome Servizio *</Label>
            <Input
              value={formData.service_name}
              onChange={(e) => setFormData({ ...formData, service_name: e.target.value })}
              required
            />
          </div>

          <div className="grid grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label>Ricorrenza</Label>
              <Select
                value={formData.recurrence}
                onValueChange={(value) => setFormData({ ...formData, recurrence: value })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="daily">Giornaliero</SelectItem>
                  <SelectItem value="weekly">Settimanale</SelectItem>
                  <SelectItem value="monthly">Mensile</SelectItem>
                  <SelectItem value="quarterly">Trimestrale</SelectItem>
                  <SelectItem value="yearly">Annuale</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Tipo Fatturazione</Label>
              <Select
                value={formData.billing_type}
                onValueChange={(value) => setFormData({ ...formData, billing_type: value })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="per_service">Per servizio</SelectItem>
                  <SelectItem value="fixed">Fisso</SelectItem>
                  <SelectItem value="included">Incluso</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Erogazione su</Label>
              <Select
                value={formData.service_delivery_on}
                onValueChange={(value) => setFormData({ ...formData, service_delivery_on: value })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="machine">Macchina</SelectItem>
                  <SelectItem value="contract">Contratto</SelectItem>
                  <SelectItem value="client">Cliente</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-2">
            <Label>Giorni Preferiti</Label>
            <div className="flex flex-wrap gap-4">
              {[
                { key: "mon" as const, label: "Lun" },
                { key: "tue" as const, label: "Mar" },
                { key: "wed" as const, label: "Mer" },
                { key: "thu" as const, label: "Gio" },
                { key: "fri" as const, label: "Ven" },
                { key: "sat" as const, label: "Sab" },
                { key: "sun" as const, label: "Dom" },
                { key: "holiday" as const, label: "Festivo" },
              ].map((day) => (
                <div key={day.key} className="flex items-center gap-2">
                  <Checkbox
                    id={`day-${day.key}`}
                    checked={formData.preferred_days?.[day.key] || false}
                    onCheckedChange={(checked) => updatePreferredDay(day.key, !!checked)}
                  />
                  <Label htmlFor={`day-${day.key}`} className="cursor-pointer">
                    {day.label}
                  </Label>
                </div>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label>GG Alert</Label>
              <Input
                type="number"
                min={0}
                value={formData.alert_days}
                onChange={(e) => setFormData({ ...formData, alert_days: parseInt(e.target.value) || 0 })}
              />
            </div>
            <div className="space-y-2">
              <Label>Prezzo Unitario (€)</Label>
              <Input
                type="number"
                step="0.01"
                min={0}
                value={formData.unit_price}
                onChange={(e) => setFormData({ ...formData, unit_price: parseFloat(e.target.value) || 0 })}
              />
            </div>
            <div className="space-y-2">
              <Label>Metodo Pagamento</Label>
              <Input
                value={formData.payment_method || ""}
                onChange={(e) => setFormData({ ...formData, payment_method: e.target.value })}
              />
            </div>
          </div>

          <div className="flex items-center gap-6">
            <div className="flex items-center gap-2">
              <Checkbox
                id="single_charge"
                checked={formData.single_charge}
                onCheckedChange={(checked) => setFormData({ ...formData, single_charge: !!checked })}
              />
              <Label htmlFor="single_charge" className="cursor-pointer">Addebito singolo</Label>
            </div>
            <div className="flex items-center gap-2">
              <Checkbox
                id="is_active"
                checked={formData.is_active}
                onCheckedChange={(checked) => setFormData({ ...formData, is_active: !!checked })}
              />
              <Label htmlFor="is_active" className="cursor-pointer">Attivo</Label>
            </div>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Annulla
            </Button>
            <Button type="submit" disabled={isLoading}>
              {isLoading ? "Salvataggio..." : service ? "Salva Modifiche" : "Crea Servizio"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
