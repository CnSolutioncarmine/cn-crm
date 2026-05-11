import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { DPIType, useCreateDPIAssignment } from "@/hooks/useDPI";
import { addMonths, format } from "date-fns";

interface Employee { id: string; first_name: string; last_name: string; }

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  companyId: string;
  dpiTypes: DPIType[];
  employees: Employee[];
}

export function DPIAssignmentDialog({ open, onOpenChange, companyId, dpiTypes, employees }: Props) {
  const [employeeId, setEmployeeId] = useState("");
  const [dpiTypeId, setDpiTypeId] = useState("");
  const [deliveryDate, setDeliveryDate] = useState(format(new Date(), "yyyy-MM-dd"));
  const [size, setSize] = useState("");
  const [quantity, setQuantity] = useState("1");
  const [serialNumber, setSerialNumber] = useState("");
  const [assetTag, setAssetTag] = useState("");
  const [condition, setCondition] = useState("nuovo");
  const [notes, setNotes] = useState("");

  const createMut = useCreateDPIAssignment();

  const selectedType = dpiTypes.find(t => t.id === dpiTypeId);
  const expiryDate = selectedType?.requires_expiry && selectedType.validity_months
    ? format(addMonths(new Date(deliveryDate), selectedType.validity_months), "yyyy-MM-dd")
    : null;

  useEffect(() => {
    if (open) {
      setEmployeeId(""); setDpiTypeId(""); setDeliveryDate(format(new Date(), "yyyy-MM-dd"));
      setSize(""); setQuantity("1"); setSerialNumber(""); setAssetTag("");
      setCondition("nuovo"); setNotes("");
    }
  }, [open]);

  // When type changes, set default condition
  useEffect(() => {
    if (selectedType?.default_condition) {
      setCondition(selectedType.default_condition);
    }
  }, [selectedType]);

  const handleSubmit = async () => {
    const { data: { user } } = await (await import("@/integrations/supabase/client")).supabase.auth.getUser();
    createMut.mutate({
      company_id: companyId,
      employee_id: employeeId,
      dpi_type_id: dpiTypeId,
      delivery_date: deliveryDate,
      expiry_date: expiryDate,
      size: size || null,
      quantity: parseInt(quantity) || 1,
      serial_number: serialNumber || null,
      asset_tag: assetTag || null,
      condition,
      delivered_by: user?.id || null,
      notes: notes || null,
    }, { onSuccess: () => onOpenChange(false) });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Assegna Dotazione a Dipendente</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div>
            <Label>Dipendente *</Label>
            <Select value={employeeId} onValueChange={setEmployeeId}>
              <SelectTrigger><SelectValue placeholder="Seleziona dipendente" /></SelectTrigger>
              <SelectContent>
                {employees.map(e => (
                  <SelectItem key={e.id} value={e.id}>{e.first_name} {e.last_name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>Dotazione *</Label>
            <Select value={dpiTypeId} onValueChange={setDpiTypeId}>
              <SelectTrigger><SelectValue placeholder="Seleziona dotazione" /></SelectTrigger>
              <SelectContent>
                {dpiTypes.map(t => (
                  <SelectItem key={t.id} value={t.id}>
                    {t.name} {t.brand ? `(${t.brand})` : ""}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Serial number & asset tag */}
          {selectedType && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Matricola / S/N {selectedType.requires_serial ? "*" : ""}</Label>
                <Input
                  value={serialNumber}
                  onChange={e => setSerialNumber(e.target.value)}
                  placeholder="Es. SN-12345678"
                  required={selectedType.requires_serial}
                />
              </div>
              <div>
                <Label>Codice Cespite</Label>
                <Input value={assetTag} onChange={e => setAssetTag(e.target.value)} placeholder="Es. AST-001" />
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Data consegna</Label>
              <Input type="date" value={deliveryDate} onChange={e => setDeliveryDate(e.target.value)} />
            </div>
            <div>
              <Label>Condizione</Label>
              <Select value={condition} onValueChange={setCondition}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="nuovo">Nuovo</SelectItem>
                  <SelectItem value="ricondizionato">Ricondizionato</SelectItem>
                  <SelectItem value="usato">Usato</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Taglia / Misura</Label>
              <Input value={size} onChange={e => setSize(e.target.value)} placeholder="Es. 42, L, 15.6''" />
            </div>
            <div>
              <Label>Quantità</Label>
              <Input type="number" min={1} value={quantity} onChange={e => setQuantity(e.target.value)} />
            </div>
          </div>

          {expiryDate && (
            <p className="text-sm text-muted-foreground">
              Scadenza calcolata: <span className="font-medium text-foreground">{format(new Date(expiryDate), "dd/MM/yyyy")}</span>
            </p>
          )}

          {selectedType && (selectedType.brand || selectedType.model) && (
            <div className="p-3 bg-muted/50 rounded-lg text-sm">
              <p className="font-medium text-foreground">{selectedType.brand} {selectedType.model}</p>
              {selectedType.description && <p className="text-muted-foreground mt-1">{selectedType.description}</p>}
            </div>
          )}

          <div>
            <Label>Note</Label>
            <Textarea value={notes} onChange={e => setNotes(e.target.value)} />
          </div>
          <Button
            onClick={handleSubmit}
            disabled={!employeeId || !dpiTypeId || createMut.isPending || (selectedType?.requires_serial && !serialNumber)}
            className="w-full"
          >
            Assegna Dotazione
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
