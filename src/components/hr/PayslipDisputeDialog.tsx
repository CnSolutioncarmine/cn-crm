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
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Loader2 } from "lucide-react";
import { useCreatePayslipDispute } from "@/hooks/usePayslipDisputes";

interface PayslipDisputeDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  payslipId: string;
  payslipLabel: string;
}

export function PayslipDisputeDialog({
  open,
  onOpenChange,
  payslipId,
  payslipLabel,
}: PayslipDisputeDialogProps) {
  const [type, setType] = useState<"contestazione" | "chiarimento">("chiarimento");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const createDispute = useCreatePayslipDispute();

  const handleSubmit = async () => {
    if (!subject.trim() || !message.trim()) return;
    await createDispute.mutateAsync({
      payslipId,
      type,
      subject: subject.trim(),
      message: message.trim(),
    });
    setType("chiarimento");
    setSubject("");
    setMessage("");
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Richiesta per: {payslipLabel}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div>
            <Label>Tipo richiesta</Label>
            <Select value={type} onValueChange={(v) => setType(v as typeof type)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="chiarimento">Chiarimento</SelectItem>
                <SelectItem value="contestazione">Contestazione</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>Oggetto</Label>
            <Input
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Es. Differenza importo straordinari"
            />
          </div>
          <div>
            <Label>Messaggio</Label>
            <Textarea
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Descrivi in dettaglio la tua richiesta..."
              rows={4}
            />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Annulla
          </Button>
          <Button
            onClick={handleSubmit}
            disabled={!subject.trim() || !message.trim() || createDispute.isPending}
          >
            {createDispute.isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
            Invia
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
