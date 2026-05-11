import { useState } from 'react';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Droplet, Loader2, CheckCircle } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';

interface TonerRequestDialogProps {
  machine: {
    id: string;
    brand: string;
    model: string;
    serial_number: string;
  };
  clientId?: string;
  companyId?: string;
  availableColors: {
    black?: boolean;
    cyan?: boolean;
    magenta?: boolean;
    yellow?: boolean;
  };
  children?: React.ReactNode;
}

interface TonerSelection {
  black: boolean;
  cyan: boolean;
  magenta: boolean;
  yellow: boolean;
}

export function TonerRequestDialog({ 
  machine, 
  clientId, 
  companyId,
  availableColors,
  children 
}: TonerRequestDialogProps) {
  const [open, setOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [selection, setSelection] = useState<TonerSelection>({
    black: false,
    cyan: false,
    magenta: false,
    yellow: false,
  });
  const [notes, setNotes] = useState('');
  const { toast } = useToast();

  const handleToggle = (color: keyof TonerSelection) => {
    setSelection(prev => ({ ...prev, [color]: !prev[color] }));
  };

  const hasSelection = Object.values(selection).some(v => v);

  const handleSubmit = async () => {
    if (!hasSelection) return;
    
    setIsSubmitting(true);
    try {
      // Build description with selected toners
      const selectedToners = Object.entries(selection)
        .filter(([_, selected]) => selected)
        .map(([color]) => {
          switch(color) {
            case 'black': return 'Nero';
            case 'cyan': return 'Ciano';
            case 'magenta': return 'Magenta';
            case 'yellow': return 'Giallo';
            default: return color;
          }
        });

      const description = `Richiesta toner dal portale cliente.\n\nMacchina: ${machine.brand} ${machine.model}\nMatricola: ${machine.serial_number}\n\nToner richiesti: ${selectedToners.join(', ')}${notes ? `\n\nNote: ${notes}` : ''}`;

      // Create ticket with required fields
      const ticketNumber = `TKT-${Date.now().toString(36).toUpperCase()}`;
      const ticketTitle = `Richiesta Toner - ${machine.brand} ${machine.model}`;
      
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
        description: 'La tua richiesta di toner è stata inviata con successo.',
      });

      // Reset after delay
      setTimeout(() => {
        setOpen(false);
        setSubmitted(false);
        setSelection({ black: false, cyan: false, magenta: false, yellow: false });
        setNotes('');
      }, 2000);

    } catch (error) {
      console.error('Error submitting toner request:', error);
      toast({
        title: 'Errore',
        description: 'Impossibile inviare la richiesta. Riprova più tardi.',
        variant: 'destructive',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const colorConfig = [
    { key: 'black' as const, label: 'Nero', bgClass: 'bg-gray-800', available: availableColors.black },
    { key: 'cyan' as const, label: 'Ciano', bgClass: 'bg-cyan-500', available: availableColors.cyan },
    { key: 'magenta' as const, label: 'Magenta', bgClass: 'bg-pink-500', available: availableColors.magenta },
    { key: 'yellow' as const, label: 'Giallo', bgClass: 'bg-yellow-500', available: availableColors.yellow },
  ].filter(c => c.available);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {children || (
          <Button variant="default" size="sm" className="w-full h-8 text-xs gap-1.5">
            <Droplet className="h-3 w-3" />
            Richiedi Toner
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Droplet className="h-5 w-5 text-primary" />
            Richiedi Toner
          </DialogTitle>
          <DialogDescription>
            Seleziona i toner da richiedere per {machine.brand} {machine.model}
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
              {/* Toner selection */}
              <div className="space-y-3">
                <Label className="text-sm font-medium">Seleziona i toner necessari</Label>
                <div className="grid grid-cols-2 gap-3">
                  {colorConfig.map(({ key, label, bgClass }) => (
                    <label
                      key={key}
                      className={`
                        flex items-center gap-3 p-3 rounded-lg border-2 cursor-pointer transition-all
                        ${selection[key] 
                          ? 'border-primary bg-primary/5' 
                          : 'border-border hover:border-primary/50'
                        }
                      `}
                    >
                      <Checkbox
                        checked={selection[key]}
                        onCheckedChange={() => handleToggle(key)}
                      />
                      <div className={`w-4 h-4 rounded-full ${bgClass}`} />
                      <span className="text-sm font-medium">{label}</span>
                    </label>
                  ))}
                </div>
              </div>

              {/* Notes */}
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
