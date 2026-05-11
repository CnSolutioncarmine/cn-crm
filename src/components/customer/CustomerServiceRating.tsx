import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { Star, MessageSquare, Loader2, CheckCircle } from 'lucide-react';
import { format } from 'date-fns';
import { it } from 'date-fns/locale';

interface Ticket {
  id: string;
  ticket_number: string;
  subject: string;
  status: string;
  created_at: string;
  machines?: { brand: string; model: string } | null;
}

interface CustomerServiceRatingProps {
  clientId: string;
  customerUserId: string;
  companyId?: string;
  tickets: Ticket[];
}

function StarRating({ value, onChange, size = 'md' }: { value: number; onChange: (v: number) => void; size?: 'sm' | 'md' }) {
  const iconSize = size === 'sm' ? 'h-4 w-4' : 'h-6 w-6';
  return (
    <div className="flex gap-0.5">
      {[1, 2, 3, 4, 5].map(star => (
        <button
          key={star}
          type="button"
          onClick={() => onChange(star)}
          className="focus:outline-none transition-transform hover:scale-110 active:scale-95"
        >
          <Star
            className={`${iconSize} ${star <= value ? 'text-yellow-400 fill-yellow-400' : 'text-muted-foreground/30'}`}
          />
        </button>
      ))}
    </div>
  );
}

function ReadOnlyStars({ value, size = 'sm' }: { value: number; size?: 'sm' | 'md' }) {
  const iconSize = size === 'sm' ? 'h-3 w-3' : 'h-4 w-4';
  return (
    <div className="flex gap-0.5">
      {[1, 2, 3, 4, 5].map(star => (
        <Star
          key={star}
          className={`${iconSize} ${star <= value ? 'text-yellow-400 fill-yellow-400' : 'text-muted-foreground/20'}`}
        />
      ))}
    </div>
  );
}

export function CustomerServiceRating({ clientId, customerUserId, companyId, tickets }: CustomerServiceRatingProps) {
  const [ratableTickets, setRatableTickets] = useState<Ticket[]>([]);
  const [existingRatings, setExistingRatings] = useState<Record<string, any>>({});
  const [ratingDialog, setRatingDialog] = useState<Ticket | null>(null);
  const [rating, setRating] = useState(0);
  const [responseTimeRating, setResponseTimeRating] = useState(0);
  const [technicianRating, setTechnicianRating] = useState(0);
  const [resolutionRating, setResolutionRating] = useState(0);
  const [comment, setComment] = useState('');
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadRatings();
  }, [clientId]);

  const loadRatings = async () => {
    setLoading(true);
    const { data: ratings } = await supabase
      .from('service_ratings')
      .select('*')
      .eq('client_id', clientId);

    const ratingsMap: Record<string, any> = {};
    ratings?.forEach(r => { ratingsMap[r.ticket_id] = r; });
    setExistingRatings(ratingsMap);

    // Tickets closed/resolved that can be rated
    const closedTickets = tickets.filter(t => 
      ['chiuso', 'risolto', 'closed', 'resolved'].includes(t.status)
    );
    setRatableTickets(closedTickets);
    setLoading(false);
  };

  const openRatingDialog = (ticket: Ticket) => {
    const existing = existingRatings[ticket.id];
    if (existing) {
      setRating(existing.rating);
      setResponseTimeRating(existing.response_time_rating || 0);
      setTechnicianRating(existing.technician_rating || 0);
      setResolutionRating(existing.resolution_rating || 0);
      setComment(existing.comment || '');
    } else {
      setRating(0);
      setResponseTimeRating(0);
      setTechnicianRating(0);
      setResolutionRating(0);
      setComment('');
    }
    setRatingDialog(ticket);
  };

  const handleSubmit = async () => {
    if (rating === 0) {
      toast.error('Seleziona una valutazione');
      return;
    }
    if (!ratingDialog) return;

    setSaving(true);
    try {
      const payload = {
        ticket_id: ratingDialog.id,
        client_id: clientId,
        customer_user_id: customerUserId,
        company_id: companyId || null,
        rating,
        response_time_rating: responseTimeRating || null,
        technician_rating: technicianRating || null,
        resolution_rating: resolutionRating || null,
        comment: comment || null,
      };

      const existing = existingRatings[ratingDialog.id];
      if (existing) {
        const { error } = await supabase
          .from('service_ratings')
          .update(payload)
          .eq('id', existing.id);
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from('service_ratings')
          .insert(payload);
        if (error) throw error;
      }

      toast.success('Valutazione salvata!');
      setRatingDialog(null);
      loadRatings();
    } catch (err: any) {
      toast.error(err.message || 'Errore nel salvataggio');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <Card>
        <CardContent className="flex items-center justify-center py-12">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </CardContent>
      </Card>
    );
  }

  return (
    <>
      <Card>
        <CardHeader className="p-3 sm:p-4 pb-2">
          <CardTitle className="text-sm sm:text-base flex items-center gap-2">
            <Star className="h-4 w-4 text-yellow-400" />
            Valutazioni Servizio
          </CardTitle>
          <CardDescription className="text-[10px] sm:text-xs">
            Valuta gli interventi completati
          </CardDescription>
        </CardHeader>
        <CardContent className="p-3 sm:p-4 pt-0">
          {ratableTickets.length === 0 ? (
            <p className="text-xs text-muted-foreground text-center py-8">
              Nessun intervento da valutare
            </p>
          ) : (
            <div className="space-y-2 max-h-[400px] overflow-y-auto">
              {ratableTickets.map(ticket => {
                const rated = existingRatings[ticket.id];
                return (
                  <div
                    key={ticket.id}
                    className="p-2.5 rounded-lg border cursor-pointer hover:bg-muted/50 transition-colors"
                    onClick={() => openRatingDialog(ticket)}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <p className="font-medium text-xs sm:text-sm truncate">
                          {ticket.subject || ticket.ticket_number}
                        </p>
                        <p className="text-[9px] text-muted-foreground">
                          {ticket.ticket_number} • {format(new Date(ticket.created_at), 'dd MMM yy', { locale: it })}
                          {ticket.machines && ` • ${ticket.machines.brand} ${ticket.machines.model}`}
                        </p>
                      </div>
                      {rated ? (
                        <div className="flex items-center gap-1.5 shrink-0">
                          <ReadOnlyStars value={rated.rating} />
                          <CheckCircle className="h-3.5 w-3.5 text-primary" />
                        </div>
                      ) : (
                        <Badge variant="outline" className="text-[9px] shrink-0 text-yellow-600 border-yellow-300">
                          Da valutare
                        </Badge>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Rating Dialog */}
      <Dialog open={!!ratingDialog} onOpenChange={() => setRatingDialog(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="text-sm">Valuta Intervento</DialogTitle>
            <DialogDescription className="text-xs">
              {ratingDialog?.ticket_number} - {ratingDialog?.subject}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            {/* Overall */}
            <div className="space-y-1">
              <label className="text-xs font-medium">Valutazione Generale *</label>
              <StarRating value={rating} onChange={setRating} />
            </div>

            {/* Detail ratings */}
            <div className="grid grid-cols-1 gap-3">
              <div className="space-y-1">
                <label className="text-[10px] text-muted-foreground">Tempi di Risposta</label>
                <StarRating value={responseTimeRating} onChange={setResponseTimeRating} size="sm" />
              </div>
              <div className="space-y-1">
                <label className="text-[10px] text-muted-foreground">Tecnico</label>
                <StarRating value={technicianRating} onChange={setTechnicianRating} size="sm" />
              </div>
              <div className="space-y-1">
                <label className="text-[10px] text-muted-foreground">Risoluzione Problema</label>
                <StarRating value={resolutionRating} onChange={setResolutionRating} size="sm" />
              </div>
            </div>

            {/* Comment */}
            <div className="space-y-1">
              <label className="text-xs font-medium flex items-center gap-1">
                <MessageSquare className="h-3 w-3" /> Commento (opzionale)
              </label>
              <Textarea 
                value={comment} 
                onChange={e => setComment(e.target.value)} 
                className="text-sm min-h-[60px]"
                placeholder="Come è stata la tua esperienza?"
              />
            </div>

            <Button onClick={handleSubmit} disabled={saving || rating === 0} className="w-full">
              {saving && <Loader2 className="h-3 w-3 mr-1 animate-spin" />}
              {existingRatings[ratingDialog?.id || ''] ? 'Aggiorna Valutazione' : 'Invia Valutazione'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
