import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { AlertTriangle, ArrowRight } from "lucide-react";
import { Contract, ContractType, useUpdateContract } from "@/hooks/useContracts";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";

interface Props {
  contract: Contract;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const CONTRACT_TYPE_OPTIONS: { value: ContractType; label: string }[] = [
  { value: "noleggio_diretto", label: "Noleggio Diretto" },
  { value: "noleggio_finanziato", label: "Noleggio Finanziato" },
  { value: "noleggio", label: "Noleggio (legacy)" },
  { value: "full_service", label: "Full Service" },
  { value: "pay_per_copy", label: "Pay per Copy" },
  { value: "assistenza", label: "Assistenza" },
  { value: "carnet_ore", label: "Carnet Ore" },
  { value: "noleggio_computer", label: "Noleggio Computer" },
  { value: "assistenza_firewall", label: "Assistenza Firewall" },
];

export function ChangeContractTypeDialog({ contract, open, onOpenChange }: Props) {
  const updateContract = useUpdateContract();
  const queryClient = useQueryClient();

  const [newType, setNewType] = useState<ContractType>(contract.contract_type);
  const [newFee, setNewFee] = useState<number>(contract.monthly_fee || 0);
  const [bankName, setBankName] = useState<string>((contract as any).bank_name || "");
  const [bankBranch, setBankBranch] = useState<string>((contract as any).bank_branch || "");
  const [bankPractice, setBankPractice] = useState<string>((contract as any).bank_practice_number || "");
  const [bankAmount, setBankAmount] = useState<number>((contract as any).bank_received_amount || 0);
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);

  const isFinanziato = newType === "noleggio_finanziato";
  const wasFinanziato = contract.contract_type === "noleggio_finanziato";
  const willClearBank = wasFinanziato && !isFinanziato;
  const typeChanged = newType !== contract.contract_type;
  const feeChanged = Number(newFee) !== Number(contract.monthly_fee || 0);

  const handleSave = async () => {
    if (!reason.trim()) {
      toast.error("Inserisci la motivazione del cambio");
      return;
    }
    if (!typeChanged && !feeChanged) {
      toast.info("Nessuna modifica da salvare");
      return;
    }
    setSaving(true);
    try {
      const payload: any = {
        id: contract.id,
        contract_type: newType,
        monthly_fee: newFee,
      };
      if (isFinanziato) {
        payload.bank_name = bankName || null;
        payload.bank_branch = bankBranch || null;
        payload.bank_practice_number = bankPractice || null;
        payload.bank_received_amount = bankAmount || null;
      } else if (willClearBank) {
        payload.bank_name = null;
        payload.bank_branch = null;
        payload.bank_practice_number = null;
        payload.bank_received_amount = null;
      }

      await updateContract.mutateAsync(payload);

      // Audit log
      await supabase.from("contract_type_changes").insert({
        contract_id: contract.id,
        from_type: contract.contract_type,
        to_type: newType,
        from_monthly_fee: contract.monthly_fee || 0,
        to_monthly_fee: newFee,
        from_bank_received_amount: (contract as any).bank_received_amount || null,
        to_bank_received_amount: isFinanziato ? bankAmount || null : null,
        reason,
      });

      queryClient.invalidateQueries({ queryKey: ["contracts"] });
      queryClient.invalidateQueries({ queryKey: ["contract", contract.id] });
      toast.success("Tipo contratto aggiornato");
      onOpenChange(false);
    } catch (e: any) {
      console.error(e);
      toast.error("Errore: " + (e?.message || "imprevisto"));
    } finally {
      setSaving(false);
    }
  };

  const fromLabel = CONTRACT_TYPE_OPTIONS.find(o => o.value === contract.contract_type)?.label || contract.contract_type;
  const toLabel = CONTRACT_TYPE_OPTIONS.find(o => o.value === newType)?.label || newType;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Modifica tipo contratto</DialogTitle>
          <DialogDescription>
            Le righe di fatturazione già emesse non saranno modificate. La modifica vale per i canoni futuri.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="flex items-center gap-3 p-3 rounded-md bg-muted">
            <span className="font-medium">{fromLabel}</span>
            <ArrowRight className="h-4 w-4" />
            <span className="font-medium">{toLabel}</span>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Nuovo Tipo Contratto</Label>
              <Select value={newType} onValueChange={(v) => setNewType(v as ContractType)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {CONTRACT_TYPE_OPTIONS.map(o => (
                    <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Nuovo Canone Mensile (€)</Label>
              <Input
                type="number"
                step="0.01"
                value={newFee}
                onChange={(e) => setNewFee(parseFloat(e.target.value) || 0)}
              />
              <p className="text-xs text-muted-foreground">
                Precedente: € {Number(contract.monthly_fee || 0).toFixed(2)}
              </p>
            </div>
          </div>

          {isFinanziato && (
            <div className="space-y-3 p-3 rounded-md border">
              <p className="text-sm font-medium">Dati Banca / Finanziamento</p>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                  <Label>Banca</Label>
                  <Input value={bankName} onChange={(e) => setBankName(e.target.value)} />
                </div>
                <div className="space-y-2">
                  <Label>Filiale</Label>
                  <Input value={bankBranch} onChange={(e) => setBankBranch(e.target.value)} />
                </div>
                <div className="space-y-2">
                  <Label>N° Pratica</Label>
                  <Input value={bankPractice} onChange={(e) => setBankPractice(e.target.value)} />
                </div>
                <div className="space-y-2">
                  <Label>Importo Riconosciuto Banca (€)</Label>
                  <Input
                    type="number"
                    step="0.01"
                    value={bankAmount}
                    onChange={(e) => setBankAmount(parseFloat(e.target.value) || 0)}
                  />
                </div>
              </div>
            </div>
          )}

          {willClearBank && (
            <Alert>
              <AlertTriangle className="h-4 w-4" />
              <AlertDescription>
                I dati banca e l'importo riconosciuto saranno rimossi dal contratto.
              </AlertDescription>
            </Alert>
          )}

          <div className="space-y-2">
            <Label>Motivazione *</Label>
            <Textarea
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Es. Subentro banca, conversione contratto, errore di registrazione..."
              rows={3}
            />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>Annulla</Button>
          <Button onClick={handleSave} disabled={saving}>
            {saving ? "Salvataggio..." : "Conferma modifica"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}