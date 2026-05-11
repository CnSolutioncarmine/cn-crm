import { useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Loader2, Ticket, AlertTriangle } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

interface CreateTicketFromChatDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  conversationId: string;
  triggeredBy: 'customer' | 'ai' | 'operator';
  operatorId?: string;
  defaultSubject?: string;
  defaultDescription?: string;
  onSuccess?: (ticketNumber: string) => void;
}

export function CreateTicketFromChatDialog({
  open,
  onOpenChange,
  conversationId,
  triggeredBy,
  operatorId,
  defaultSubject = '',
  defaultDescription = '',
  onSuccess,
}: CreateTicketFromChatDialogProps) {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [subject, setSubject] = useState(defaultSubject);
  const [description, setDescription] = useState(defaultDescription);
  const [priority, setPriority] = useState<string>('normale');

  const handleSubmit = async () => {
    if (!conversationId) return;
    
    setIsSubmitting(true);
    try {
      const response = await supabase.functions.invoke('create-ticket-from-chat', {
        body: {
          conversationId,
          priority,
          subject: subject || undefined,
          description: description || undefined,
          triggeredBy,
          operatorId,
        },
      });

      if (response.error) {
        throw new Error(response.error.message);
      }

      const { ticket } = response.data;
      toast.success(`Ticket ${ticket.ticket_number} creato con successo!`);
      onSuccess?.(ticket.ticket_number);
      onOpenChange(false);
    } catch (error) {
      console.error('Error creating ticket:', error);
      toast.error('Errore nella creazione del ticket');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Ticket className="h-5 w-5" />
            Crea Ticket di Assistenza
          </DialogTitle>
          <DialogDescription>
            {triggeredBy === 'customer' && 'Verrà creato un ticket collegato a questa conversazione.'}
            {triggeredBy === 'ai' && 'L\'AI ha suggerito di aprire un ticket per questa richiesta.'}
            {triggeredBy === 'operator' && 'Stai creando un ticket per conto del cliente.'}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          <div className="space-y-2">
            <Label htmlFor="subject">Oggetto</Label>
            <Input
              id="subject"
              placeholder="Breve descrizione del problema"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
            />
            <p className="text-xs text-muted-foreground">
              Lascia vuoto per generazione automatica
            </p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="description">Descrizione</Label>
            <Textarea
              id="description"
              placeholder="Dettagli aggiuntivi..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={4}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="priority">Priorità</Label>
            <Select value={priority} onValueChange={setPriority}>
              <SelectTrigger>
                <SelectValue placeholder="Seleziona priorità" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="bassa">Bassa</SelectItem>
                <SelectItem value="normale">Normale</SelectItem>
                <SelectItem value="alta">Alta</SelectItem>
                <SelectItem value="fermo_macchina">
                  <span className="flex items-center gap-2 text-destructive">
                    <AlertTriangle className="h-4 w-4" />
                    Fermo Macchina
                  </span>
                </SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Annulla
          </Button>
          <Button onClick={handleSubmit} disabled={isSubmitting}>
            {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Crea Ticket
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
