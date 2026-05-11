import { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

interface Props {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  sourceContractId: string | null;
  toClientId: string;
  machineId: string;
  startDate: string; // YYYY-MM-DD
  onCreated: (newContractId: string) => void;
}

export function QuickContractCloneDialog({
  open, onOpenChange, sourceContractId, toClientId, machineId, startDate, onCreated,
}: Props) {
  const [contractNumber, setContractNumber] = useState("");
  const [monthlyFee, setMonthlyFee] = useState<string>("");
  const [endDate, setEndDate] = useState<string>("");
  const [contractType, setContractType] = useState<string>("");
  const [companyId, setCompanyId] = useState<string>("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open || !sourceContractId) return;
    (async () => {
      const { data, error } = await supabase
        .from("contracts")
        .select("contract_number, monthly_fee, contract_type, end_date, company_id")
        .eq("id", sourceContractId)
        .maybeSingle();
      if (error) return;
      if (data) {
        setContractNumber((data.contract_number || "") + "-T");
        setMonthlyFee(String(data.monthly_fee ?? ""));
        setEndDate(data.end_date || "");
        setContractType(data.contract_type || "noleggio_diretto");
        setCompanyId(data.company_id || "");
      }
    })();
  }, [open, sourceContractId]);

  const handleCreate = async () => {
    if (!contractNumber.trim()) return toast.error("Inserisci numero contratto");
    if (!toClientId) return toast.error("Cliente destinazione mancante");
    setLoading(true);
    try {
      const { data: newContract, error } = await supabase
        .from("contracts")
        .insert([{
          contract_number: contractNumber,
          client_id: toClientId,
          company_id: companyId,
          contract_type: contractType as any,
          monthly_fee: monthlyFee ? Number(monthlyFee) : null,
          start_date: startDate,
          end_date: endDate || null,
          status: "active" as any,
          predecessor_contract_id: sourceContractId,
        }])
        .select("id")
        .single();
      if (error) throw error;

      // Link machine to new contract
      const { error: cmErr } = await supabase.from("contract_machines").insert([{
        contract_id: newContract.id,
        machine_id: machineId,
        company_id: companyId,
      }]);
      if (cmErr) throw cmErr;

      toast.success("Nuovo contratto creato");
      onCreated(newContract.id);
      onOpenChange(false);
    } catch (e: any) {
      toast.error("Errore creazione contratto: " + (e?.message || ""));
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Crea contratto successore</DialogTitle>
          <DialogDescription>Clona le condizioni del contratto originario sul nuovo cliente.</DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div className="space-y-2">
            <Label>Numero contratto *</Label>
            <Input value={contractNumber} onChange={(e) => setContractNumber(e.target.value)} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label>Canone mensile</Label>
              <Input type="number" step="0.01" value={monthlyFee} onChange={(e) => setMonthlyFee(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label>Data fine</Label>
              <Input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
            </div>
          </div>
          <div className="space-y-2">
            <Label>Tipo contratto</Label>
            <Input value={contractType} onChange={(e) => setContractType(e.target.value)} />
          </div>
          <p className="text-xs text-muted-foreground">
            Data inizio: <strong>{startDate}</strong>. La macchina verrà collegata automaticamente.
          </p>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={loading}>Annulla</Button>
          <Button onClick={handleCreate} disabled={loading}>
            {loading ? "Creazione..." : "Crea contratto"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}