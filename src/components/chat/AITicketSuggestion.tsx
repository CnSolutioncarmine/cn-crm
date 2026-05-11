import { useState } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Ticket, X, ArrowRight, Loader2 } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

interface AITicketSuggestionProps {
  conversationId: string;
  reason: string;
  summary: string;
  urgency: 'low' | 'medium' | 'high';
  onAccept: (ticketNumber: string) => void;
  onDecline: () => void;
}

export function AITicketSuggestion({
  conversationId,
  reason,
  summary,
  urgency,
  onAccept,
  onDecline,
}: AITicketSuggestionProps) {
  const [isCreating, setIsCreating] = useState(false);

  const urgencyConfig = {
    low: { label: 'Bassa', priority: 'bassa' as const, color: 'text-green-600' },
    medium: { label: 'Media', priority: 'normale' as const, color: 'text-yellow-600' },
    high: { label: 'Alta', priority: 'alta' as const, color: 'text-red-600' },
  };

  const config = urgencyConfig[urgency];

  const handleAccept = async () => {
    setIsCreating(true);
    try {
      const response = await supabase.functions.invoke('create-ticket-from-chat', {
        body: {
          conversationId,
          priority: config.priority,
          description: summary,
          triggeredBy: 'ai',
        },
      });

      if (response.error) {
        throw new Error(response.error.message);
      }

      const { ticket } = response.data;
      toast.success(`Ticket ${ticket.ticket_number} creato!`);
      onAccept(ticket.ticket_number);
    } catch (error) {
      console.error('Error creating ticket:', error);
      toast.error('Errore nella creazione del ticket');
    } finally {
      setIsCreating(false);
    }
  };

  return (
    <Card className="border-primary/30 bg-primary/5">
      <CardContent className="p-4">
        <div className="flex items-start gap-3">
          <div className="p-2 rounded-full bg-primary/10">
            <Ticket className="h-5 w-5 text-primary" />
          </div>
          <div className="flex-1 space-y-3">
            <div>
              <h4 className="font-medium text-sm">
                📋 Ti consiglio di aprire un ticket
              </h4>
              <p className="text-sm text-muted-foreground mt-1">
                {reason}
              </p>
            </div>

            <div className="text-xs bg-muted/50 rounded p-2">
              <span className="font-medium">Riepilogo: </span>
              {summary}
            </div>

            <div className="flex items-center gap-2">
              <span className="text-xs text-muted-foreground">Priorità suggerita:</span>
              <span className={`text-xs font-medium ${config.color}`}>
                {config.label}
              </span>
            </div>

            <div className="flex gap-2">
              <Button
                size="sm"
                onClick={handleAccept}
                disabled={isCreating}
                className="flex-1"
              >
                {isCreating ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : (
                  <ArrowRight className="mr-2 h-4 w-4" />
                )}
                Sì, apri ticket
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={onDecline}
                disabled={isCreating}
              >
                <X className="mr-2 h-4 w-4" />
                No, continua chat
              </Button>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
