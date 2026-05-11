import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { DPIType, useCreateDPIRequest, DPI_CATEGORIES } from "@/hooks/useDPI";
import { useCurrentEmployee } from "@/hooks/useCurrentEmployee";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  dpiTypes: DPIType[];
}

export function DPIRequestDialog({ open, onOpenChange, dpiTypes }: Props) {
  const [dpiTypeId, setDpiTypeId] = useState("");
  const [requestType, setRequestType] = useState("nuovo");
  const [urgency, setUrgency] = useState("normale");
  const [preferredSize, setPreferredSize] = useState("");
  const [reason, setReason] = useState("");
  const [description, setDescription] = useState("");

  const { data: employee } = useCurrentEmployee();
  const createMut = useCreateDPIRequest();

  useEffect(() => {
    if (open) { setDpiTypeId(""); setRequestType("nuovo"); setUrgency("normale"); setPreferredSize(""); setReason(""); setDescription(""); }
  }, [open]);

  const selectedType = dpiTypes.find(t => t.id === dpiTypeId);

  const handleSubmit = () => {
    if (!employee) return;
    createMut.mutate({
      company_id: employee.company_id,
      employee_id: employee.id,
      dpi_type_id: dpiTypeId || null,
      request_type: requestType,
      urgency,
      preferred_size: preferredSize || null,
      reason: reason || null,
      description: description || null,
    }, { onSuccess: () => onOpenChange(false) });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Richiedi Dotazione</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Tipo richiesta</Label>
              <Select value={requestType} onValueChange={setRequestType}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="nuovo">Nuova Dotazione</SelectItem>
                  <SelectItem value="sostituzione">Sostituzione</SelectItem>
                  <SelectItem value="riparazione">Riparazione</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Urgenza</Label>
              <Select value={urgency} onValueChange={setUrgency}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="bassa">Bassa</SelectItem>
                  <SelectItem value="normale">Normale</SelectItem>
                  <SelectItem value="alta">Alta</SelectItem>
                  <SelectItem value="urgente">Urgente</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <div>
            <Label>Dotazione</Label>
            <Select value={dpiTypeId} onValueChange={setDpiTypeId}>
              <SelectTrigger><SelectValue placeholder="Seleziona (opzionale)" /></SelectTrigger>
              <SelectContent>
                {dpiTypes.map(t => (
                  <SelectItem key={t.id} value={t.id}>
                    {t.name} {t.brand ? `(${t.brand})` : ""}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {selectedType && (selectedType.brand || selectedType.model) && (
            <div className="p-3 bg-muted/50 rounded-lg text-sm">
              <p className="font-medium text-foreground">{selectedType.brand} {selectedType.model}</p>
              <p className="text-xs text-muted-foreground">{DPI_CATEGORIES[selectedType.category] || selectedType.category}</p>
            </div>
          )}

          <div>
            <Label>Taglia / Misura preferita</Label>
            <Input value={preferredSize} onChange={e => setPreferredSize(e.target.value)} placeholder="Es. 42, L, 15.6''" />
          </div>
          <div>
            <Label>Descrizione</Label>
            <Textarea value={description} onChange={e => setDescription(e.target.value)} placeholder="Descrivi la dotazione di cui hai bisogno" />
          </div>
          <div>
            <Label>Motivo</Label>
            <Textarea value={reason} onChange={e => setReason(e.target.value)} placeholder="Motivo della richiesta" />
          </div>
          <Button onClick={handleSubmit} disabled={createMut.isPending} className="w-full">
            Invia Richiesta
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
