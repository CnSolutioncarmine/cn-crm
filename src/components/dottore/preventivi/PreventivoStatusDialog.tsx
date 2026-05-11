import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useUpdateDottorePreventivoStatus, type DottorePreventivo } from "@/hooks/dottore/useDottorePreventivi";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";

const STATUS_OPTIONS: { value: DottorePreventivo["status"]; label: string }[] = [
  { value: "bozza", label: "Bozza" },
  { value: "inviato", label: "Inviato (in attesa)" },
  { value: "accettato", label: "Accettato" },
  { value: "rifiutato", label: "Rifiutato" },
  { value: "perso", label: "Perso" },
  { value: "archiviato", label: "Archiviato" },
];

interface Props {
  preventivo: DottorePreventivo | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function PreventivoStatusDialog({ preventivo, open, onOpenChange }: Props) {
  const update = useUpdateDottorePreventivoStatus();
  const [status, setStatus] = useState<DottorePreventivo["status"]>("bozza");
  const [reason, setReason] = useState("");
  const [note, setNote] = useState("");

  useEffect(() => {
    if (preventivo) {
      setStatus(preventivo.status);
      setReason(preventivo.perdita_reason ?? "");
      setNote(preventivo.perdita_note ?? "");
    }
  }, [preventivo]);

  const requiresReason = status === "perso" || status === "rifiutato";

  const handleSave = async () => {
    if (!preventivo) return;
    try {
      await update.mutateAsync({
        id: preventivo.id,
        status,
        perdita_reason: requiresReason ? reason || null : null,
        perdita_note: requiresReason ? note || null : null,
      });
      toast.success("Stato aggiornato");
      onOpenChange(false);
    } catch (err: any) {
      toast.error(err?.message ?? "Errore");
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Cambia stato {preventivo?.numero}</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <div>
            <Label>Stato</Label>
            <Select value={status} onValueChange={(v) => setStatus(v as DottorePreventivo["status"])}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {STATUS_OPTIONS.map((s) => (
                  <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {requiresReason && (
            <>
              <div>
                <Label>Motivo</Label>
                <Select value={reason} onValueChange={setReason}>
                  <SelectTrigger><SelectValue placeholder="Seleziona motivo" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="prezzo">Prezzo</SelectItem>
                    <SelectItem value="concorrenza">Concorrenza</SelectItem>
                    <SelectItem value="tempi">Tempi</SelectItem>
                    <SelectItem value="cliente_non_pronto">Cliente non pronto</SelectItem>
                    <SelectItem value="altro">Altro</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Note</Label>
                <Textarea rows={3} value={note} onChange={(e) => setNote(e.target.value)} />
              </div>
            </>
          )}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Annulla</Button>
          <Button onClick={handleSave} disabled={update.isPending}>
            {update.isPending && <Loader2 className="w-4 h-4 mr-1 animate-spin" />}
            Conferma
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}