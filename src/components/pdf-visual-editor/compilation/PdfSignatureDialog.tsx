import { useState, useRef, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Plus, Trash2, Send, PenTool, UserCheck, Clock, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import type { Json } from "@/integrations/supabase/types";

interface Signer {
  name: string;
  email: string;
  role: string;
  order: number;
}

interface PdfSignatureDialogProps {
  compilationId: string;
  companyId: string;
  open: boolean;
  onClose: () => void;
}

const STATUS_CONFIG: Record<string, { label: string; color: string; icon: any }> = {
  pending: { label: "In attesa", color: "bg-amber-100 text-amber-700", icon: Clock },
  signed: { label: "Firmato", color: "bg-green-100 text-green-700", icon: CheckCircle2 },
  declined: { label: "Rifiutato", color: "bg-red-100 text-red-700", icon: Trash2 },
};

export function PdfSignatureDialog({ compilationId, companyId, open, onClose }: PdfSignatureDialogProps) {
  const queryClient = useQueryClient();
  const [signers, setSigners] = useState<Signer[]>([
    { name: "", email: "", role: "firmatario", order: 1 },
  ]);

  // Fetch existing signatures
  const { data: existingSignatures } = useQuery({
    queryKey: ["pdf-signatures", compilationId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("pdf_template_signatures")
        .select("*")
        .eq("compilation_id", compilationId)
        .order("sign_order");
      if (error) throw error;
      return data;
    },
    enabled: !!compilationId,
  });

  const addSigner = () => {
    setSigners([...signers, {
      name: "", email: "", role: "firmatario", order: signers.length + 1,
    }]);
  };

  const updateSigner = (index: number, updates: Partial<Signer>) => {
    const newSigners = [...signers];
    newSigners[index] = { ...newSigners[index], ...updates };
    setSigners(newSigners);
  };

  const removeSigner = (index: number) => {
    if (signers.length <= 1) return;
    setSigners(signers.filter((_, i) => i !== index));
  };

  const sendSignatureRequests = useMutation({
    mutationFn: async () => {
      const validSigners = signers.filter((s) => s.name && s.email);
      if (validSigners.length === 0) throw new Error("Aggiungi almeno un firmatario");

      const inserts = validSigners.map((s) => ({
        compilation_id: compilationId,
        company_id: companyId,
        signer_name: s.name,
        signer_email: s.email,
        signer_role: s.role,
        sign_order: s.order,
      }));

      const { error } = await supabase.from("pdf_template_signatures").insert(inserts);
      if (error) throw error;

      // Update compilation status
      await supabase.from("pdf_template_compilations")
        .update({ status: "pending_signatures" })
        .eq("id", compilationId);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["pdf-signatures"] });
      toast.success("Richieste di firma inviate");
      onClose();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <PenTool className="h-5 w-5 text-primary" />
            Gestione Firme
          </DialogTitle>
        </DialogHeader>

        {/* Existing signatures */}
        {existingSignatures && existingSignatures.length > 0 && (
          <>
            <div>
              <Label className="text-xs font-semibold mb-2 block">Firme esistenti</Label>
              <div className="space-y-2">
                {existingSignatures.map((sig) => {
                  const cfg = STATUS_CONFIG[sig.status] || STATUS_CONFIG.pending;
                  const Icon = cfg.icon;
                  return (
                    <div key={sig.id} className="flex items-center gap-2 p-2 border rounded text-sm">
                      <Icon className="h-4 w-4" />
                      <span className="font-medium flex-1">{sig.signer_name}</span>
                      <span className="text-muted-foreground text-xs">{sig.signer_email}</span>
                      <Badge className={cfg.color} variant="secondary">{cfg.label}</Badge>
                    </div>
                  );
                })}
              </div>
            </div>
            <Separator />
          </>
        )}

        {/* Add new signers */}
        <div>
          <div className="flex items-center justify-between mb-3">
            <Label className="text-xs font-semibold">Nuovi firmatari</Label>
            <Button variant="outline" size="sm" className="h-7 text-xs" onClick={addSigner}>
              <Plus className="h-3 w-3 mr-1" />Aggiungi
            </Button>
          </div>

          <div className="space-y-3">
            {signers.map((signer, index) => (
              <div key={index} className="p-3 border rounded space-y-2">
                <div className="flex items-center justify-between">
                  <Badge variant="outline" className="text-[10px]">
                    <UserCheck className="h-3 w-3 mr-1" />
                    Firmatario {index + 1}
                  </Badge>
                  {signers.length > 1 && (
                    <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => removeSigner(index)}>
                      <Trash2 className="h-3 w-3 text-destructive" />
                    </Button>
                  )}
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <Label className="text-[10px]">Nome</Label>
                    <Input className="h-7 text-xs" placeholder="Nome firmatario"
                      value={signer.name} onChange={(e) => updateSigner(index, { name: e.target.value })} />
                  </div>
                  <div>
                    <Label className="text-[10px]">Email</Label>
                    <Input className="h-7 text-xs" type="email" placeholder="email@esempio.it"
                      value={signer.email} onChange={(e) => updateSigner(index, { email: e.target.value })} />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <Label className="text-[10px]">Ruolo</Label>
                    <Select value={signer.role} onValueChange={(v) => updateSigner(index, { role: v })}>
                      <SelectTrigger className="h-7 text-xs"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="firmatario">Firmatario</SelectItem>
                        <SelectItem value="testimone">Testimone</SelectItem>
                        <SelectItem value="legale_rappresentante">Legale Rappr.</SelectItem>
                        <SelectItem value="responsabile">Responsabile</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label className="text-[10px]">Ordine firma</Label>
                    <Input className="h-7 text-xs" type="number" min={1}
                      value={signer.order} onChange={(e) => updateSigner(index, { order: Number(e.target.value) })} />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Annulla</Button>
          <Button onClick={() => sendSignatureRequests.mutate()} disabled={sendSignatureRequests.isPending}>
            <Send className="h-4 w-4 mr-2" />
            {sendSignatureRequests.isPending ? "Invio..." : "Invia richieste firma"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
