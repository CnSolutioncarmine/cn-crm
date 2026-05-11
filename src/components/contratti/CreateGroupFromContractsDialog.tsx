import { useState, useMemo } from "react";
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
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Package, Euro, FileText } from "lucide-react";
import { toast } from "sonner";
import { useClients } from "@/hooks/useClients";
import { useContracts } from "@/hooks/useContracts";
import { useCreateContractGroup } from "@/hooks/useContractGroups";
import { useUpdateContract } from "@/hooks/useContracts";
import { useQueryClient } from "@tanstack/react-query";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const typeLabels: Record<string, string> = {
  noleggio: "Noleggio",
  noleggio_finanziato: "Noleggio Fin.",
  noleggio_diretto: "Noleggio Dir.",
  carnet_ore: "Carnet",
  full_service: "Full Service",
  pay_per_copy: "Pay per Copy",
  assistenza: "Assistenza",
  noleggio_computer: "Noleggio PC",
  assistenza_firewall: "Assistenza FW",
};

export function CreateGroupFromContractsDialog({ open, onOpenChange }: Props) {
  const { data: clients = [] } = useClients();
  const { data: allContracts = [] } = useContracts();
  const createGroup = useCreateContractGroup();
  const updateContract = useUpdateContract();
  const queryClient = useQueryClient();

  const [clientId, setClientId] = useState("");
  const [selectedContracts, setSelectedContracts] = useState<string[]>([]);
  const [feeShares, setFeeShares] = useState<Record<string, number>>({});
  const [groupName, setGroupName] = useState("");
  const [totalFee, setTotalFee] = useState(0);
  const [financingType, setFinancingType] = useState("diretto");
  const [bankPractice, setBankPractice] = useState("");
  const [bankAmount, setBankAmount] = useState(0);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Filter contracts: same client, no group, active
  const availableContracts = useMemo(() => {
    if (!clientId) return [];
    return allContracts.filter(
      (c) => c.client_id === clientId && !(c as any).contract_group_id && c.status === "attivo"
    );
  }, [allContracts, clientId]);

  const toggleContract = (id: string) => {
    setSelectedContracts((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleReset = () => {
    setClientId("");
    setSelectedContracts([]);
    setFeeShares({});
    setGroupName("");
    setTotalFee(0);
    setFinancingType("diretto");
    setBankPractice("");
    setBankAmount(0);
  };

  const handleSubmit = async () => {
    if (!groupName || totalFee <= 0) {
      toast.error("Inserisci nome e canone totale");
      return;
    }
    if (selectedContracts.length === 0) {
      toast.error("Seleziona almeno un contratto");
      return;
    }

    setIsSubmitting(true);
    try {
      const newGroup = await createGroup.mutateAsync({
        client_id: clientId,
        group_name: groupName,
        total_monthly_fee: totalFee,
        financing_type: financingType,
        bank_practice_number: bankPractice || null,
        bank_received_amount: bankAmount || 0,
        duration_months: 0,
        billing_type: null,
        payment_terms: null,
        start_date: null,
        end_date: null,
        notes: null,
      });

      // Update each contract
      for (const cId of selectedContracts) {
        await updateContract.mutateAsync({
          id: cId,
          contract_group_id: newGroup.id,
          group_fee_share: feeShares[cId] > 0 ? feeShares[cId] : null,
        } as any);
      }

      queryClient.invalidateQueries({ queryKey: ["contract-groups"] });
      queryClient.invalidateQueries({ queryKey: ["contracts"] });
      queryClient.invalidateQueries({ queryKey: ["contracts-by-group"] });
      toast.success(`Gruppo "${groupName}" creato con ${selectedContracts.length} contratti`);
      handleReset();
      onOpenChange(false);
    } catch (error) {
      console.error(error);
      toast.error("Errore durante la creazione del gruppo");
    } finally {
      setIsSubmitting(false);
    }
  };

  const assignedTotal = Object.values(feeShares).reduce((s, v) => s + (v || 0), 0);

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) handleReset(); onOpenChange(v); }}>
      <DialogContent className="max-w-2xl max-h-[90vh] flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Package className="h-5 w-5" />
            Crea Gruppo da Contratti Esistenti
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4 overflow-y-auto flex-1 pr-1">
          {/* Client selection */}
          <div className="space-y-1">
            <Label>Cliente *</Label>
            <Select value={clientId} onValueChange={(v) => { setClientId(v); setSelectedContracts([]); setFeeShares({}); }}>
              <SelectTrigger>
                <SelectValue placeholder="Seleziona cliente..." />
              </SelectTrigger>
              <SelectContent>
                {clients.map((c) => (
                  <SelectItem key={c.id} value={c.id}>{c.company_name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Contracts selection */}
          {clientId && (
            <div className="space-y-2">
              <Label>Contratti da includere ({selectedContracts.length} selezionati)</Label>
              {availableContracts.length === 0 ? (
                <p className="text-sm text-muted-foreground">Nessun contratto disponibile per questo cliente (già in un gruppo o non attivo)</p>
              ) : (
                <ScrollArea className="h-48 border rounded-lg p-2">
                  <div className="space-y-1">
                    {availableContracts.map((c) => (
                      <label
                        key={c.id}
                        className="flex items-center gap-3 p-2 rounded-md hover:bg-muted/50 cursor-pointer"
                      >
                        <Checkbox
                          checked={selectedContracts.includes(c.id)}
                          onCheckedChange={() => toggleContract(c.id)}
                        />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <FileText className="h-3 w-3 text-muted-foreground shrink-0" />
                            <span className="text-sm font-medium truncate">{c.contract_number}</span>
                            <Badge variant="outline" className="text-[10px] shrink-0">
                              {typeLabels[c.contract_type] || c.contract_type}
                            </Badge>
                          </div>
                          <p className="text-xs text-muted-foreground">
                            Canone: €{(c.monthly_fee || 0).toFixed(2)}/mese
                          </p>
                        </div>
                      </label>
                    ))}
                  </div>
                </ScrollArea>
              )}
            </div>
          )}

          {/* Group details */}
          {selectedContracts.length > 0 && (
            <>
              <div className="space-y-3 p-3 border border-dashed border-primary/30 rounded-lg bg-primary/5">
                <p className="text-sm font-medium text-primary">Dettagli Gruppo</p>
                <div className="grid gap-3 md:grid-cols-2">
                  <div className="space-y-1">
                    <Label className="text-xs">Nome Gruppo *</Label>
                    <Input value={groupName} onChange={(e) => setGroupName(e.target.value)} placeholder="Es: Bundle Rossi Srl" />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Canone Totale (€/mese) *</Label>
                    <Input type="number" step="0.01" min="0" value={totalFee || ""} onChange={(e) => setTotalFee(parseFloat(e.target.value) || 0)} />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Tipo Finanziamento</Label>
                    <Select value={financingType} onValueChange={setFinancingType}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="diretto">Diretto</SelectItem>
                        <SelectItem value="finanziato">Finanziato</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Pratica Banca</Label>
                    <Input value={bankPractice} onChange={(e) => setBankPractice(e.target.value)} placeholder="Opzionale" />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Importo Banca (€)</Label>
                    <Input type="number" step="0.01" min="0" value={bankAmount || ""} onChange={(e) => setBankAmount(parseFloat(e.target.value) || 0)} />
                  </div>
                </div>
              </div>

              {/* Fee share allocation */}
              {totalFee > 0 && (
                <div className="space-y-2">
                  <Label className="flex items-center gap-2">
                    <Euro className="h-4 w-4" />
                    Assegnazione Quote Canone
                  </Label>
                  <div className="space-y-2">
                    {selectedContracts.map((cId) => {
                      const c = allContracts.find((x) => x.id === cId);
                      if (!c) return null;
                      return (
                        <div key={cId} className="flex items-center gap-3 text-sm">
                          <span className="min-w-[140px] truncate font-medium">{c.contract_number}</span>
                          <Input
                            type="number"
                            step="0.01"
                            min="0"
                            className="w-32 h-8"
                            value={feeShares[cId] || ""}
                            onChange={(e) => setFeeShares((p) => ({ ...p, [cId]: parseFloat(e.target.value) || 0 }))}
                            placeholder="€/mese"
                          />
                          <span className="text-xs text-muted-foreground">€/mese</span>
                        </div>
                      );
                    })}
                  </div>
                  <p className={`text-xs ${assignedTotal > totalFee ? "text-destructive" : "text-muted-foreground"}`}>
                    Assegnato: €{assignedTotal.toFixed(2)} / €{totalFee.toFixed(2)} — Disponibile: €{(totalFee - assignedTotal).toFixed(2)}
                  </p>
                </div>
              )}
            </>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => { handleReset(); onOpenChange(false); }}>Annulla</Button>
          <Button onClick={handleSubmit} disabled={isSubmitting || selectedContracts.length === 0}>
            {isSubmitting ? "Creazione..." : "Crea Gruppo"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
