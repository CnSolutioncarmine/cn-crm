import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Loader2 } from "lucide-react";
import { PayslipDispute, useRespondToDispute } from "@/hooks/usePayslipDisputes";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  dispute: PayslipDispute | null;
}

const STATUS_LABELS: Record<string, string> = {
  in_lavorazione: "In lavorazione",
  risolta: "Risolta",
  chiusa: "Chiusa",
};

export function PayslipDisputeResponseDialog({ open, onOpenChange, dispute }: Props) {
  const [response, setResponse] = useState("");
  const [status, setStatus] = useState<"in_lavorazione" | "risolta" | "chiusa">("risolta");
  const respond = useRespondToDispute();

  const handleSubmit = async () => {
    if (!dispute || !response.trim()) return;
    await respond.mutateAsync({
      disputeId: dispute.id,
      hrResponse: response.trim(),
      status,
    });
    setResponse("");
    onOpenChange(false);
  };

  if (!dispute) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Rispondi alla richiesta</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div className="rounded-md border p-3 bg-muted/50 space-y-1">
            <div className="flex items-center gap-2">
              <Badge variant={dispute.type === "contestazione" ? "destructive" : "secondary"}>
                {dispute.type === "contestazione" ? "Contestazione" : "Chiarimento"}
              </Badge>
              <span className="font-medium text-sm">{dispute.subject}</span>
            </div>
            <p className="text-sm text-muted-foreground">{dispute.message}</p>
          </div>
          <div>
            <Label>Stato</Label>
            <Select value={status} onValueChange={(v) => setStatus(v as typeof status)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {Object.entries(STATUS_LABELS).map(([k, v]) => (
                  <SelectItem key={k} value={k}>{v}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>Risposta</Label>
            <Textarea
              value={response}
              onChange={(e) => setResponse(e.target.value)}
              placeholder="Scrivi la risposta al dipendente..."
              rows={4}
            />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Annulla</Button>
          <Button onClick={handleSubmit} disabled={!response.trim() || respond.isPending}>
            {respond.isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
            Invia risposta
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
