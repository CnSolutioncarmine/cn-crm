import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useCreateClient } from "@/hooks/useClients";
import { Loader2 } from "lucide-react";

interface QuickCreateClientDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onClientCreated: (clientId: string) => void;
  initialName?: string;
}

export function QuickCreateClientDialog({
  open,
  onOpenChange,
  onClientCreated,
  initialName = "",
}: QuickCreateClientDialogProps) {
  const [formData, setFormData] = useState({
    company_name: initialName,
    vat_number: "",
    pec: "",
    legal_address: "",
  });

  const createClient = useCreateClient();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.company_name.trim()) return;

    try {
      const newClient = await createClient.mutateAsync({
        company_name: formData.company_name,
        vat_number: formData.vat_number || undefined,
        pec: formData.pec || undefined,
        legal_address: formData.legal_address || undefined,
      });
      
      onClientCreated(newClient.id);
      onOpenChange(false);
      setFormData({ company_name: "", vat_number: "", pec: "", legal_address: "" });
    } catch (error) {
      console.error("Error creating client:", error);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>Nuovo Cliente</DialogTitle>
          <DialogDescription>
            Crea rapidamente un nuovo cliente per il contratto
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="company_name">Ragione Sociale *</Label>
            <Input
              id="company_name"
              value={formData.company_name}
              onChange={(e) => setFormData({ ...formData, company_name: e.target.value })}
              placeholder="Es. Acme S.r.l."
              autoFocus
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="vat_number">Partita IVA</Label>
            <Input
              id="vat_number"
              value={formData.vat_number}
              onChange={(e) => setFormData({ ...formData, vat_number: e.target.value })}
              placeholder="Es. 01234567890"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="pec">PEC</Label>
            <Input
              id="pec"
              type="email"
              value={formData.pec}
              onChange={(e) => setFormData({ ...formData, pec: e.target.value })}
              placeholder="Es. azienda@pec.it"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="legal_address">Indirizzo</Label>
            <Input
              id="legal_address"
              value={formData.legal_address}
              onChange={(e) => setFormData({ ...formData, legal_address: e.target.value })}
              placeholder="Es. Via Roma 1, Milano"
            />
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Annulla
            </Button>
            <Button type="submit" disabled={createClient.isPending || !formData.company_name.trim()}>
              {createClient.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Crea Cliente
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
