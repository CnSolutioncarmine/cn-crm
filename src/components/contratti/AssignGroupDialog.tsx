import { useState } from "react";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Package, Plus, Euro } from "lucide-react";
import { toast } from "sonner";
import { useContractGroups, useContractsByGroup, useCreateContractGroup } from "@/hooks/useContractGroups";
import { useUpdateContract } from "@/hooks/useContracts";
import { useQueryClient } from "@tanstack/react-query";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  contractId: string;
  clientId: string;
  currentGroupId?: string | null;
}

export function AssignGroupDialog({ open, onOpenChange, contractId, clientId, currentGroupId }: Props) {
  const [mode, setMode] = useState<"existing" | "new">(currentGroupId ? "existing" : "new");
  const [selectedGroupId, setSelectedGroupId] = useState(currentGroupId || "");
  const [feeShare, setFeeShare] = useState(0);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // New group fields
  const [newName, setNewName] = useState("");
  const [newTotalFee, setNewTotalFee] = useState(0);
  const [newFinancingType, setNewFinancingType] = useState("diretto");
  const [newBankPractice, setNewBankPractice] = useState("");
  const [newBankAmount, setNewBankAmount] = useState(0);

  const { data: existingGroups = [] } = useContractGroups(clientId);
  const { data: groupContracts = [] } = useContractsByGroup(
    mode === "existing" && selectedGroupId ? selectedGroupId : undefined
  );
  const createGroup = useCreateContractGroup();
  const updateContract = useUpdateContract();
  const queryClient = useQueryClient();

  const selectedGroup = existingGroups.find(g => g.id === selectedGroupId);
  const usedFee = groupContracts.reduce((sum: number, c: any) => sum + (c.group_fee_share || 0), 0);
  const availableFee = selectedGroup ? selectedGroup.total_monthly_fee - usedFee : 0;

  const handleSubmit = async () => {
    setIsSubmitting(true);
    try {
      let groupId: string;

      if (mode === "new") {
        if (!newName || newTotalFee <= 0) {
          toast.error("Inserisci nome e canone totale del gruppo");
          setIsSubmitting(false);
          return;
        }
        const newGroup = await createGroup.mutateAsync({
          client_id: clientId,
          group_name: newName,
          total_monthly_fee: newTotalFee,
          financing_type: newFinancingType,
          bank_practice_number: newBankPractice || null,
          bank_received_amount: newBankAmount || 0,
          duration_months: 0,
          billing_type: null,
          payment_terms: null,
          start_date: null,
          end_date: null,
          notes: null,
        });
        groupId = newGroup.id;
      } else {
        if (!selectedGroupId) {
          toast.error("Seleziona un gruppo");
          setIsSubmitting(false);
          return;
        }
        groupId = selectedGroupId;
      }

      await updateContract.mutateAsync({
        id: contractId,
        contract_group_id: groupId,
        group_fee_share: feeShare > 0 ? feeShare : null,
      } as any);

      queryClient.invalidateQueries({ queryKey: ["contract"] });
      queryClient.invalidateQueries({ queryKey: ["contract-groups"] });
      queryClient.invalidateQueries({ queryKey: ["contracts-by-group"] });
      toast.success("Contratto associato al gruppo!");
      onOpenChange(false);
    } catch (error) {
      console.error(error);
      toast.error("Errore durante l'associazione");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRemoveGroup = async () => {
    setIsSubmitting(true);
    try {
      await updateContract.mutateAsync({
        id: contractId,
        contract_group_id: null,
        group_fee_share: null,
      } as any);
      queryClient.invalidateQueries({ queryKey: ["contract"] });
      queryClient.invalidateQueries({ queryKey: ["contract-groups"] });
      toast.success("Contratto rimosso dal gruppo");
      onOpenChange(false);
    } catch (error) {
      toast.error("Errore durante la rimozione");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Package className="h-5 w-5" />
            {currentGroupId ? "Gestisci Gruppo Contratto" : "Assegna a Gruppo Contratto"}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          {/* Mode selector */}
          <div className="flex gap-2">
            <Button
              variant={mode === "existing" ? "default" : "outline"}
              size="sm"
              onClick={() => setMode("existing")}
              disabled={existingGroups.length === 0}
            >
              Gruppo Esistente
            </Button>
            <Button
              variant={mode === "new" ? "default" : "outline"}
              size="sm"
              onClick={() => setMode("new")}
            >
              <Plus className="h-3 w-3 mr-1" />
              Nuovo Gruppo
            </Button>
          </div>

          {mode === "existing" ? (
            <div className="space-y-3">
              <div className="space-y-1">
                <Label>Gruppo</Label>
                <Select value={selectedGroupId} onValueChange={(v) => { setSelectedGroupId(v); setFeeShare(0); }}>
                  <SelectTrigger>
                    <SelectValue placeholder="Seleziona gruppo..." />
                  </SelectTrigger>
                  <SelectContent>
                    {existingGroups.map((g) => (
                      <SelectItem key={g.id} value={g.id}>
                        {g.group_name} — € {g.total_monthly_fee.toFixed(2)}/mese
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {selectedGroup && (
                <div className="space-y-2">
                  <Label className="flex items-center gap-2">
                    <Euro className="h-4 w-4" />
                    Quota Canone per questo contratto (€/mese)
                  </Label>
                  <Input
                    type="number"
                    step="0.01"
                    min="0"
                    max={availableFee}
                    value={feeShare || ""}
                    onChange={(e) => setFeeShare(parseFloat(e.target.value) || 0)}
                    placeholder={`Max disponibile: € ${availableFee.toFixed(2)}`}
                  />
                  <p className="text-xs text-muted-foreground">
                    Canone totale: € {selectedGroup.total_monthly_fee.toFixed(2)} — 
                    Assegnato: € {usedFee.toFixed(2)} — 
                    Disponibile: € {availableFee.toFixed(2)}
                  </p>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-3 p-3 border border-dashed border-primary/30 rounded-lg bg-primary/5">
              <div className="grid gap-3 md:grid-cols-2">
                <div className="space-y-1">
                  <Label className="text-xs">Nome Gruppo *</Label>
                  <Input value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="Es: Bundle Rossi Srl" />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Canone Totale (€/mese) *</Label>
                  <Input type="number" step="0.01" min="0" value={newTotalFee || ""} onChange={(e) => setNewTotalFee(parseFloat(e.target.value) || 0)} />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Tipo Finanziamento</Label>
                  <Select value={newFinancingType} onValueChange={setNewFinancingType}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="diretto">Diretto</SelectItem>
                      <SelectItem value="finanziato">Finanziato</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Pratica Banca</Label>
                  <Input value={newBankPractice} onChange={(e) => setNewBankPractice(e.target.value)} placeholder="Opzionale" />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Importo Banca (€)</Label>
                  <Input type="number" step="0.01" min="0" value={newBankAmount || ""} onChange={(e) => setNewBankAmount(parseFloat(e.target.value) || 0)} />
                </div>
              </div>

              {newTotalFee > 0 && (
                <div className="space-y-1 pt-2 border-t">
                  <Label className="flex items-center gap-2 text-xs">
                    <Euro className="h-3 w-3" />
                    Quota Canone per questo contratto (€/mese)
                  </Label>
                  <Input
                    type="number"
                    step="0.01"
                    min="0"
                    max={newTotalFee}
                    value={feeShare || ""}
                    onChange={(e) => setFeeShare(parseFloat(e.target.value) || 0)}
                    placeholder={`Max: € ${newTotalFee.toFixed(2)}`}
                  />
                </div>
              )}
            </div>
          )}
        </div>

        <DialogFooter className="flex-col sm:flex-row gap-2">
          {currentGroupId && (
            <Button variant="destructive" size="sm" onClick={handleRemoveGroup} disabled={isSubmitting} className="mr-auto">
              Rimuovi dal gruppo
            </Button>
          )}
          <Button variant="outline" onClick={() => onOpenChange(false)}>Annulla</Button>
          <Button onClick={handleSubmit} disabled={isSubmitting}>
            {isSubmitting ? "Salvataggio..." : currentGroupId ? "Aggiorna" : "Assegna"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
