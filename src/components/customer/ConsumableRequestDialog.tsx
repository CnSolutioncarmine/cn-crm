import { useState } from 'react';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { 
  Package, 
  Loader2, 
  CheckCircle, 
  Droplet, 
  Disc, 
  Trash2, 
  Flame, 
  Wrench,
  ArrowRightLeft
} from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';

interface ConsumableRequestDialogProps {
  machine: {
    id: string;
    brand: string;
    model: string;
    serial_number: string;
  };
  clientId?: string;
  companyId?: string;
  availableToners: {
    black?: boolean;
    cyan?: boolean;
    magenta?: boolean;
    yellow?: boolean;
  };
  availableConsumables: {
    wasteToner?: boolean;
    fuser?: boolean;
    maintenanceKit?: boolean;
    drumBlack?: boolean;
    drumCyan?: boolean;
    drumMagenta?: boolean;
    drumYellow?: boolean;
    transferBelt?: boolean;
    transferRoller?: boolean;
  };
  children?: React.ReactNode;
}

interface Selection {
  // Toners
  tonerBlack: boolean;
  tonerCyan: boolean;
  tonerMagenta: boolean;
  tonerYellow: boolean;
  // Drums
  drumBlack: boolean;
  drumCyan: boolean;
  drumMagenta: boolean;
  drumYellow: boolean;
  // Maintenance
  wasteToner: boolean;
  fuser: boolean;
  maintenanceKit: boolean;
  transferBelt: boolean;
  transferRoller: boolean;
}

const initialSelection: Selection = {
  tonerBlack: false,
  tonerCyan: false,
  tonerMagenta: false,
  tonerYellow: false,
  drumBlack: false,
  drumCyan: false,
  drumMagenta: false,
  drumYellow: false,
  wasteToner: false,
  fuser: false,
  maintenanceKit: false,
  transferBelt: false,
  transferRoller: false,
};

const selectionLabels: Record<keyof Selection, string> = {
  tonerBlack: 'Toner Nero',
  tonerCyan: 'Toner Ciano',
  tonerMagenta: 'Toner Magenta',
  tonerYellow: 'Toner Giallo',
  drumBlack: 'Tamburo Nero',
  drumCyan: 'Tamburo Ciano',
  drumMagenta: 'Tamburo Magenta',
  drumYellow: 'Tamburo Giallo',
  wasteToner: 'Vaschetta Recupero',
  fuser: 'Fusore',
  maintenanceKit: 'Kit Manutenzione',
  transferBelt: 'Cinghia Trasferimento',
  transferRoller: 'Rullo Trasferimento',
};

export function ConsumableRequestDialog({ 
  machine, 
  clientId, 
  companyId,
  availableToners,
  availableConsumables,
  children 
}: ConsumableRequestDialogProps) {
  const [open, setOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [selection, setSelection] = useState<Selection>(initialSelection);
  const [notes, setNotes] = useState('');
  const { toast } = useToast();

  const handleToggle = (key: keyof Selection) => {
    setSelection(prev => ({ ...prev, [key]: !prev[key] }));
  };

  const hasSelection = Object.values(selection).some(v => v);

  const handleSubmit = async () => {
    if (!hasSelection) return;
    
    setIsSubmitting(true);
    try {
      // Build description with selected consumables
      const selectedItems = Object.entries(selection)
        .filter(([_, selected]) => selected)
        .map(([key]) => selectionLabels[key as keyof Selection]);

      const description = `Richiesta consumabili dal portale cliente.\n\nMacchina: ${machine.brand} ${machine.model}\nMatricola: ${machine.serial_number}\n\nConsumabili richiesti:\n${selectedItems.map(item => `• ${item}`).join('\n')}${notes ? `\n\nNote: ${notes}` : ''}`;

      const ticketNumber = `TKT-${Date.now().toString(36).toUpperCase()}`;
      const ticketTitle = `Richiesta Consumabili - ${machine.brand} ${machine.model}`;
      
      const ticketData = {
        machine_id: machine.id,
        client_id: clientId || null,
        company_id: companyId || null,
        ticket_type: 'richiesta_materiale' as const,
        priority: 'normale' as const,
        subject: ticketTitle,
        ticket_number: ticketNumber,
        description,
        status: 'aperto' as const,
        channel: 'portale_cliente',
        category: 'consumabili',
      };

      const { error } = await supabase
        .from('tickets')
        .insert([ticketData]);

      if (error) throw error;

      setSubmitted(true);
      toast({
        title: 'Richiesta inviata',
        description: 'La tua richiesta di consumabili è stata inviata con successo.',
      });

      setTimeout(() => {
        setOpen(false);
        setSubmitted(false);
        setSelection(initialSelection);
        setNotes('');
      }, 2000);

    } catch (error) {
      console.error('Error submitting consumable request:', error);
      toast({
        title: 'Errore',
        description: 'Impossibile inviare la richiesta. Riprova più tardi.',
        variant: 'destructive',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  // Build available items
  const tonerItems = [
    { key: 'tonerBlack' as const, label: 'Nero', bgClass: 'bg-gray-800', available: availableToners.black },
    { key: 'tonerCyan' as const, label: 'Ciano', bgClass: 'bg-cyan-500', available: availableToners.cyan },
    { key: 'tonerMagenta' as const, label: 'Magenta', bgClass: 'bg-pink-500', available: availableToners.magenta },
    { key: 'tonerYellow' as const, label: 'Giallo', bgClass: 'bg-yellow-500', available: availableToners.yellow },
  ].filter(t => t.available);

  const drumItems = [
    { key: 'drumBlack' as const, label: 'Nero', bgClass: 'bg-gray-800', available: availableConsumables.drumBlack },
    { key: 'drumCyan' as const, label: 'Ciano', bgClass: 'bg-cyan-500', available: availableConsumables.drumCyan },
    { key: 'drumMagenta' as const, label: 'Magenta', bgClass: 'bg-pink-500', available: availableConsumables.drumMagenta },
    { key: 'drumYellow' as const, label: 'Giallo', bgClass: 'bg-yellow-500', available: availableConsumables.drumYellow },
  ].filter(d => d.available);

  const maintenanceItems = [
    { key: 'wasteToner' as const, label: 'Vaschetta Recupero', icon: Trash2, available: availableConsumables.wasteToner },
    { key: 'fuser' as const, label: 'Fusore', icon: Flame, available: availableConsumables.fuser },
    { key: 'maintenanceKit' as const, label: 'Kit Manutenzione', icon: Wrench, available: availableConsumables.maintenanceKit },
    { key: 'transferBelt' as const, label: 'Cinghia Trasferimento', icon: ArrowRightLeft, available: availableConsumables.transferBelt },
    { key: 'transferRoller' as const, label: 'Rullo Trasferimento', icon: ArrowRightLeft, available: availableConsumables.transferRoller },
  ].filter(m => m.available);

  const hasAnyItems = tonerItems.length > 0 || drumItems.length > 0 || maintenanceItems.length > 0;

  if (!hasAnyItems) return null;

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {children || (
          <Button variant="default" size="sm" className="w-full h-8 text-xs gap-1.5">
            <Package className="h-3 w-3" />
            Richiedi Consumabili
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="sm:max-w-md max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Package className="h-5 w-5 text-primary" />
            Richiedi Consumabili
          </DialogTitle>
          <DialogDescription>
            Seleziona i consumabili da richiedere per {machine.brand} {machine.model}
          </DialogDescription>
        </DialogHeader>

        {submitted ? (
          <div className="py-8 text-center">
            <CheckCircle className="h-12 w-12 mx-auto text-emerald-500 mb-3" />
            <p className="font-medium">Richiesta inviata!</p>
            <p className="text-sm text-muted-foreground mt-1">
              Ti contatteremo al più presto.
            </p>
          </div>
        ) : (
          <>
            <div className="space-y-4 py-4">
              {/* Toner Section */}
              {tonerItems.length > 0 && (
                <div className="space-y-3">
                  <div className="flex items-center gap-2">
                    <Droplet className="h-4 w-4 text-primary" />
                    <Label className="text-sm font-medium">Toner</Label>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {tonerItems.map(({ key, label, bgClass }) => (
                      <label
                        key={key}
                        className={cn(
                          "flex items-center gap-2 p-2.5 rounded-lg border-2 cursor-pointer transition-all",
                          selection[key] 
                            ? "border-primary bg-primary/5" 
                            : "border-border hover:border-primary/50"
                        )}
                      >
                        <Checkbox
                          checked={selection[key]}
                          onCheckedChange={() => handleToggle(key)}
                        />
                        <div className={cn("w-3 h-3 rounded-full", bgClass)} />
                        <span className="text-sm">{label}</span>
                      </label>
                    ))}
                  </div>
                </div>
              )}

              {/* Drums Section */}
              {drumItems.length > 0 && (
                <>
                  {tonerItems.length > 0 && <Separator />}
                  <div className="space-y-3">
                    <div className="flex items-center gap-2">
                      <Disc className="h-4 w-4 text-primary" />
                      <Label className="text-sm font-medium">Tamburi (Drum)</Label>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      {drumItems.map(({ key, label, bgClass }) => (
                        <label
                          key={key}
                          className={cn(
                            "flex items-center gap-2 p-2.5 rounded-lg border-2 cursor-pointer transition-all",
                            selection[key] 
                              ? "border-primary bg-primary/5" 
                              : "border-border hover:border-primary/50"
                          )}
                        >
                          <Checkbox
                            checked={selection[key]}
                            onCheckedChange={() => handleToggle(key)}
                          />
                          <div className={cn("w-3 h-3 rounded-full", bgClass)} />
                          <span className="text-sm">{label}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                </>
              )}

              {/* Maintenance Section */}
              {maintenanceItems.length > 0 && (
                <>
                  {(tonerItems.length > 0 || drumItems.length > 0) && <Separator />}
                  <div className="space-y-3">
                    <div className="flex items-center gap-2">
                      <Wrench className="h-4 w-4 text-primary" />
                      <Label className="text-sm font-medium">Manutenzione</Label>
                    </div>
                    <div className="space-y-2">
                      {maintenanceItems.map(({ key, label, icon: Icon }) => (
                        <label
                          key={key}
                          className={cn(
                            "flex items-center gap-3 p-2.5 rounded-lg border-2 cursor-pointer transition-all",
                            selection[key] 
                              ? "border-primary bg-primary/5" 
                              : "border-border hover:border-primary/50"
                          )}
                        >
                          <Checkbox
                            checked={selection[key]}
                            onCheckedChange={() => handleToggle(key)}
                          />
                          <Icon className="h-4 w-4 text-muted-foreground" />
                          <span className="text-sm">{label}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                </>
              )}

              {/* Notes */}
              <Separator />
              <div className="space-y-2">
                <Label htmlFor="notes" className="text-sm font-medium">
                  Note aggiuntive (opzionale)
                </Label>
                <Textarea
                  id="notes"
                  placeholder="Es: urgente, consegna mattina..."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  rows={2}
                  maxLength={500}
                />
              </div>
            </div>

            <DialogFooter>
              <Button variant="outline" onClick={() => setOpen(false)}>
                Annulla
              </Button>
              <Button 
                onClick={handleSubmit} 
                disabled={!hasSelection || isSubmitting}
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    Invio...
                  </>
                ) : (
                  'Invia Richiesta'
                )}
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
