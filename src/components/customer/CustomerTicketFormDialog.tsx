import { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { Loader2 } from 'lucide-react';

interface Machine {
  id: string;
  brand: string;
  model: string;
  serial_number: string;
}

interface CustomerTicketFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  clientId: string;
  machines: Machine[];
  onTicketCreated: () => void;
}

export function CustomerTicketFormDialog({
  open,
  onOpenChange,
  clientId,
  machines,
  onTicketCreated,
}: CustomerTicketFormDialogProps) {
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    subject: '',
    description: '',
    priority: 'normale' as 'bassa' | 'normale' | 'alta' | 'fermo_macchina',
    machine_id: '',
    requester_name: '',
    requester_phone: '',
    requester_email: '',
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!formData.subject || !formData.description) {
      toast.error('Compila oggetto e descrizione');
      return;
    }

    setLoading(true);

    try {
      // Generate ticket number
      const ticketNumber = `TKT-${Date.now().toString(36).toUpperCase()}`;

      const { error } = await supabase.from('tickets').insert([{
        client_id: clientId,
        machine_id: formData.machine_id || null,
        ticket_number: ticketNumber,
        subject: formData.subject,
        description: formData.description,
        priority: formData.priority,
        status: 'aperto' as const,
        ticket_type: 'guasto' as const,
        requester_name: formData.requester_name || null,
        requester_phone: formData.requester_phone || null,
        requester_email: formData.requester_email || null,
      }]);

      if (error) throw error;

      toast.success('Ticket creato con successo');
      onTicketCreated();
      onOpenChange(false);
      setFormData({
        subject: '',
        description: '',
        priority: 'normale',
        machine_id: '',
        requester_name: '',
        requester_phone: '',
        requester_email: '',
      });
    } catch (error: any) {
      console.error('Error creating ticket:', error);
      toast.error(error.message || 'Errore nella creazione del ticket');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[calc(100vw-2rem)] sm:max-w-md max-h-[90vh] overflow-y-auto z-[60]" onClick={(e) => e.stopPropagation()}>
        <DialogHeader className="pb-2">
          <DialogTitle className="text-base sm:text-lg">Nuovo Ticket Assistenza</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-3 sm:space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="subject" className="text-xs sm:text-sm">Oggetto *</Label>
            <Input
              id="subject"
              value={formData.subject}
              onChange={(e) => setFormData({ ...formData, subject: e.target.value })}
              placeholder="Breve descrizione del problema"
              className="text-sm"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="description" className="text-xs sm:text-sm">Descrizione *</Label>
            <Textarea
              id="description"
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              placeholder="Descrivi in dettaglio il problema..."
              rows={3}
              className="text-sm resize-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label className="text-xs sm:text-sm">Priorità</Label>
              <Select
                value={formData.priority}
                onValueChange={(value: 'bassa' | 'normale' | 'alta' | 'fermo_macchina') => 
                  setFormData({ ...formData, priority: value })
                }
              >
                <SelectTrigger className="text-sm">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="bassa">Bassa</SelectItem>
                  <SelectItem value="normale">Normale</SelectItem>
                  <SelectItem value="alta">Alta</SelectItem>
                  <SelectItem value="fermo_macchina">Fermo Macchina</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs sm:text-sm">Macchina</Label>
              <Select
                value={formData.machine_id || "none"}
                onValueChange={(value) => setFormData({ ...formData, machine_id: value === "none" ? "" : value })}
              >
                <SelectTrigger className="text-sm">
                  <SelectValue placeholder="Seleziona..." />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Nessuna</SelectItem>
                  {machines.map((machine) => (
                    <SelectItem key={machine.id} value={machine.id}>
                      {machine.brand} {machine.model}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="requester_name" className="text-xs sm:text-sm">Nome richiedente</Label>
            <Input
              id="requester_name"
              value={formData.requester_name}
              onChange={(e) => setFormData({ ...formData, requester_name: e.target.value })}
              placeholder="Chi segnala il problema"
              className="text-sm"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="requester_phone" className="text-xs sm:text-sm">Telefono</Label>
              <Input
                id="requester_phone"
                value={formData.requester_phone}
                onChange={(e) => setFormData({ ...formData, requester_phone: e.target.value })}
                placeholder="Recapito"
                className="text-sm"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="requester_email" className="text-xs sm:text-sm">Email</Label>
              <Input
                id="requester_email"
                type="email"
                value={formData.requester_email}
                onChange={(e) => setFormData({ ...formData, requester_email: e.target.value })}
                placeholder="Email"
                className="text-sm"
              />
            </div>
          </div>

          <DialogFooter className="flex-col sm:flex-row gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} className="w-full sm:w-auto order-2 sm:order-1">
              Annulla
            </Button>
            <Button type="submit" disabled={loading} className="w-full sm:w-auto order-1 sm:order-2">
              {loading && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Crea Ticket
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
