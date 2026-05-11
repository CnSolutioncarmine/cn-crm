import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Package, Loader2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { logTecnicoEvent } from "@/lib/tecnicoTelemetry";

interface PartsRequestDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  ticketId: string;
  companyId: string;
  clientId?: string | null;
  machineId?: string | null;
  defaultShippingAddress?: string | null;
  onCreated?: () => void;
  prefillPart?: {
    partCode?: string;
    partDescription?: string;
    priority?: "low" | "normal" | "urgent";
    notes?: string;
  };
}

/**
 * Dialog per richiesta ricambio self-service dal campo.
 * Crea record in `parts_requests` con stato `pending` per il magazzino.
 */
export function PartsRequestDialog({
  open,
  onOpenChange,
  ticketId,
  companyId,
  clientId,
  machineId,
  defaultShippingAddress,
  onCreated,
  prefillPart,
}: PartsRequestDialogProps) {
  const { toast } = useToast();
  const [partCode, setPartCode] = useState("");
  const [partDescription, setPartDescription] = useState("");
  const [quantity, setQuantity] = useState("1");
  const [priority, setPriority] = useState<"low" | "normal" | "urgent">("normal");
  const [shippingAddress, setShippingAddress] = useState(defaultShippingAddress || "");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (open && prefillPart) {
      if (prefillPart.partCode !== undefined) setPartCode(prefillPart.partCode);
      if (prefillPart.partDescription !== undefined) setPartDescription(prefillPart.partDescription);
      if (prefillPart.priority) setPriority(prefillPart.priority);
      if (prefillPart.notes !== undefined) setNotes(prefillPart.notes);
    }
  }, [open, prefillPart]);

  const reset = () => {
    setPartCode("");
    setPartDescription("");
    setQuantity("1");
    setPriority("normal");
    setNotes("");
  };

  const handleSubmit = async () => {
    if (!partDescription.trim()) {
      toast({ title: "Descrizione obbligatoria", variant: "destructive" });
      return;
    }
    const qty = parseInt(quantity, 10);
    if (!qty || qty <= 0) {
      toast({ title: "Quantità non valida", variant: "destructive" });
      return;
    }
    setSubmitting(true);
    try {
      const { data: auth } = await supabase.auth.getUser();
      const userId = auth.user?.id;
      if (!userId) throw new Error("Non autenticato");

      const { error } = await supabase.from("parts_requests").insert({
        company_id: companyId,
        ticket_id: ticketId,
        client_id: clientId ?? null,
        machine_id: machineId ?? null,
        part_code: partCode.trim() || null,
        part_description: partDescription.trim(),
        quantity: qty,
        priority,
        shipping_address: shippingAddress.trim() || null,
        technician_notes: notes.trim() || null,
        requested_by: userId,
      });
      if (error) throw error;

      void logTecnicoEvent({
        event_name: "parts.request.created",
        event_category: "ticket",
        ticket_id: ticketId,
        metadata: { priority, quantity: qty, has_code: !!partCode.trim() },
      });

      toast({
        title: "Richiesta inviata",
        description: "Il magazzino è stato notificato.",
      });
      reset();
      onCreated?.();
      onOpenChange(false);
    } catch (err) {
      toast({
        title: "Errore invio richiesta",
        description: err instanceof Error ? err.message : String(err),
        variant: "destructive",
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Package className="h-5 w-5" />
            Richiedi ricambio
          </DialogTitle>
          <DialogDescription>
            Invia richiesta al magazzino. Riceverai notifica quando sarà spedito.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          <div>
            <Label htmlFor="pr-desc">Descrizione ricambio *</Label>
            <Textarea
              id="pr-desc"
              value={partDescription}
              onChange={(e) => setPartDescription(e.target.value)}
              placeholder="Es. Toner nero originale Kyocera TK-3160"
              rows={2}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="pr-code">Codice (opz.)</Label>
              <Input
                id="pr-code"
                value={partCode}
                onChange={(e) => setPartCode(e.target.value)}
                placeholder="TK-3160"
              />
            </div>
            <div>
              <Label htmlFor="pr-qty">Quantità</Label>
              <Input
                id="pr-qty"
                type="number"
                min="1"
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
              />
            </div>
          </div>
          <div>
            <Label>Priorità</Label>
            <Select value={priority} onValueChange={(v) => setPriority(v as typeof priority)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="low">Bassa — entro la settimana</SelectItem>
                <SelectItem value="normal">Normale — entro 2-3 giorni</SelectItem>
                <SelectItem value="urgent">Urgente — il prima possibile</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label htmlFor="pr-addr">Indirizzo spedizione</Label>
            <Textarea
              id="pr-addr"
              value={shippingAddress}
              onChange={(e) => setShippingAddress(e.target.value)}
              placeholder="Via, civico, città..."
              rows={2}
            />
          </div>
          <div>
            <Label htmlFor="pr-notes">Note tecnico</Label>
            <Textarea
              id="pr-notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Es. il cliente ha urgenza, intervento in attesa"
              rows={2}
            />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={submitting}>
            Annulla
          </Button>
          <Button onClick={handleSubmit} disabled={submitting}>
            {submitting && <Loader2 className="h-4 w-4 mr-1 animate-spin" />}
            Invia richiesta
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}