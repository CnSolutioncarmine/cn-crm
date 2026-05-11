import React, { useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { WifiOff, Plus, Loader2 } from 'lucide-react';
import { useOfflineTicketCreation, OfflineTicketData } from '@/hooks/useOfflineTicketCreation';

interface CreateOfflineTicketDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export const CreateOfflineTicketDialog: React.FC<CreateOfflineTicketDialogProps> = ({
  open,
  onOpenChange,
}) => {
  const { createOfflineTicket, isCreating } = useOfflineTicketCreation();
  const [formData, setFormData] = useState<OfflineTicketData>({
    clientName: '',
    priority: 'medium',
    problemDescription: '',
    problemType: 'guasto',
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!formData.clientName.trim() || !formData.problemDescription.trim()) {
      return;
    }

    const result = await createOfflineTicket(formData);
    
    if (result.success) {
      // Reset form
      setFormData({
        clientName: '',
        priority: 'medium',
        problemDescription: '',
        problemType: 'guasto',
      });
      onOpenChange(false);
    }
  };

  const updateField = <K extends keyof OfflineTicketData>(
    field: K,
    value: OfflineTicketData[K]
  ) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <WifiOff className="h-5 w-5 text-amber-500" />
            Nuovo Ticket Offline
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="clientName">Cliente *</Label>
            <Input
              id="clientName"
              value={formData.clientName}
              onChange={(e) => updateField('clientName', e.target.value)}
              placeholder="Nome cliente o azienda"
              required
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="location">Ubicazione</Label>
            <Input
              id="location"
              value={formData.location || ''}
              onChange={(e) => updateField('location', e.target.value)}
              placeholder="Indirizzo o sede"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label>Priorità</Label>
              <Select
                value={formData.priority}
                onValueChange={(v) => updateField('priority', v as OfflineTicketData['priority'])}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="low">Bassa</SelectItem>
                  <SelectItem value="medium">Media</SelectItem>
                  <SelectItem value="high">Alta</SelectItem>
                  <SelectItem value="urgent">Urgente</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>Tipo Problema</Label>
              <Select
                value={formData.problemType || 'guasto'}
                onValueChange={(v) => updateField('problemType', v)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="guasto">Guasto</SelectItem>
                  <SelectItem value="manutenzione">Manutenzione</SelectItem>
                  <SelectItem value="installazione">Installazione</SelectItem>
                  <SelectItem value="consulenza">Consulenza</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="problemDescription">Descrizione Problema *</Label>
            <Textarea
              id="problemDescription"
              value={formData.problemDescription}
              onChange={(e) => updateField('problemDescription', e.target.value)}
              placeholder="Descrivi il problema riscontrato..."
              rows={3}
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label htmlFor="contactName">Contatto</Label>
              <Input
                id="contactName"
                value={formData.contactName || ''}
                onChange={(e) => updateField('contactName', e.target.value)}
                placeholder="Nome referente"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="contactPhone">Telefono</Label>
              <Input
                id="contactPhone"
                type="tel"
                value={formData.contactPhone || ''}
                onChange={(e) => updateField('contactPhone', e.target.value)}
                placeholder="Numero"
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="notes">Note aggiuntive</Label>
            <Textarea
              id="notes"
              value={formData.notes || ''}
              onChange={(e) => updateField('notes', e.target.value)}
              placeholder="Eventuali note..."
              rows={2}
            />
          </div>

          <div className="bg-amber-50 dark:bg-amber-950/30 rounded-lg p-3 text-sm">
            <p className="text-amber-700 dark:text-amber-400">
              Il ticket verrà salvato localmente e sincronizzato automaticamente 
              quando tornerai online.
            </p>
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              Annulla
            </Button>
            <Button type="submit" disabled={isCreating}>
              {isCreating ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Salvataggio...
                </>
              ) : (
                <>
                  <Plus className="h-4 w-4 mr-2" />
                  Crea Ticket
                </>
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};
