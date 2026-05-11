import { useState, useEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Loader2, Ban, ShieldOff } from "lucide-react";
import { useUpdateClient, type Client } from "@/hooks/useClients";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

export type ClientBlockType = 'none' | 'administrative' | 'payment_due' | 'other';

interface ClientBlockDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  client: Client | null;
}

export function ClientBlockDialog({ open, onOpenChange, client }: ClientBlockDialogProps) {
  const [blockType, setBlockType] = useState<ClientBlockType>('none');
  const [blockReason, setBlockReason] = useState('');
  const [blockAmount, setBlockAmount] = useState<string>('');
  const [outstandingAmount, setOutstandingAmount] = useState<number | null>(null);
  const [isLoadingAmount, setIsLoadingAmount] = useState(false);
  const updateClient = useUpdateClient();

  // Reset form when client changes
  useEffect(() => {
    if (client && open) {
      setBlockType((client as any).block_type || 'none');
      setBlockReason((client as any).block_reason || '');
      setBlockAmount((client as any).block_amount?.toString() || '');
    }
  }, [client, open]);

  // Fetch outstanding amount when payment_due is selected
  useEffect(() => {
    async function fetchOutstandingAmount() {
      if (!client?.id || blockType !== 'payment_due') return;
      
      setIsLoadingAmount(true);
      try {
        const { data, error } = await supabase
          .rpc('get_client_outstanding_amount', { p_client_id: client.id });
        
        if (error) throw error;
        setOutstandingAmount(data || 0);
        setBlockAmount(data?.toString() || '0');
      } catch (error) {
        console.error('Error fetching outstanding amount:', error);
        setOutstandingAmount(null);
      } finally {
        setIsLoadingAmount(false);
      }
    }
    
    fetchOutstandingAmount();
  }, [client?.id, blockType]);

  const handleSave = async () => {
    if (!client) return;
    
    try {
      await updateClient.mutateAsync({
        id: client.id,
        block_type: blockType,
        block_reason: blockReason || null,
        block_amount: blockType === 'payment_due' ? parseFloat(blockAmount) || null : null,
        blocked_at: blockType !== 'none' ? new Date().toISOString() : null,
      } as any);
      
      toast.success(blockType === 'none' ? 'Blocco rimosso' : 'Blocco applicato');
      onOpenChange(false);
    } catch (error) {
      toast.error('Errore nel salvataggio del blocco');
      console.error(error);
    }
  };

  const handleRemoveBlock = async () => {
    if (!client) return;
    
    try {
      await updateClient.mutateAsync({
        id: client.id,
        block_type: 'none',
        block_reason: null,
        block_amount: null,
        blocked_at: null,
      } as any);
      
      toast.success('Blocco rimosso');
      onOpenChange(false);
    } catch (error) {
      toast.error('Errore nella rimozione del blocco');
      console.error(error);
    }
  };

  const isBlocked = blockType && blockType !== 'none';
  const currentlyBlocked = client && (client as any).block_type && (client as any).block_type !== 'none';

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Ban className="h-5 w-5" />
            Gestione Blocco Cliente
          </DialogTitle>
          <DialogDescription>
            {client?.company_name}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          <div className="space-y-2">
            <Label>Tipo di Blocco</Label>
            <Select value={blockType} onValueChange={(v) => setBlockType(v as ClientBlockType)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">Nessun blocco</SelectItem>
                <SelectItem value="administrative">Blocco Amministrativo</SelectItem>
                <SelectItem value="payment_due">Blocco per Insoluto</SelectItem>
                <SelectItem value="other">Altro</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {blockType === 'payment_due' && (
            <div className="space-y-2">
              <Label>Importo Insoluto</Label>
              <div className="relative">
                <span className="absolute left-3 top-2.5 text-muted-foreground">€</span>
                <Input
                  type="number"
                  step="0.01"
                  value={blockAmount}
                  onChange={(e) => setBlockAmount(e.target.value)}
                  className="pl-7"
                  placeholder="0.00"
                />
              </div>
              {isLoadingAmount && (
                <p className="text-xs text-muted-foreground flex items-center gap-1">
                  <Loader2 className="h-3 w-3 animate-spin" />
                  Calcolo importo scaduto...
                </p>
              )}
              {outstandingAmount !== null && !isLoadingAmount && (
                <p className="text-xs text-muted-foreground">
                  Importo scaduto calcolato: €{outstandingAmount.toLocaleString('it-IT', { minimumFractionDigits: 2 })}
                </p>
              )}
            </div>
          )}

          {isBlocked && (
            <div className="space-y-2">
              <Label>Motivo del Blocco</Label>
              <Textarea
                value={blockReason}
                onChange={(e) => setBlockReason(e.target.value)}
                placeholder="Inserisci il motivo del blocco..."
                rows={3}
              />
            </div>
          )}
        </div>

        <DialogFooter className="gap-2">
          {currentlyBlocked && (
            <Button 
              variant="outline" 
              onClick={handleRemoveBlock}
              disabled={updateClient.isPending}
              className="mr-auto"
            >
              <ShieldOff className="h-4 w-4 mr-2" />
              Rimuovi Blocco
            </Button>
          )}
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Annulla
          </Button>
          <Button 
            onClick={handleSave} 
            disabled={updateClient.isPending}
            variant={isBlocked ? "destructive" : "default"}
          >
            {updateClient.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
            {isBlocked ? 'Applica Blocco' : 'Salva'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
