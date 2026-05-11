import { useState } from 'react';
import { Star, Send, ThumbsUp, MessageSquare } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';
import { useTicketFeedback, useSubmitTicketFeedback } from '@/hooks/useTicketFeedback';
import { toast } from 'sonner';

interface TicketFeedbackWidgetProps {
  ticketId: string;
  isResolved: boolean;
  className?: string;
}

export function TicketFeedbackWidget({ ticketId, isResolved, className }: TicketFeedbackWidgetProps) {
  const { data: existingFeedback, isLoading } = useTicketFeedback(ticketId);
  const submitFeedback = useSubmitTicketFeedback();
  
  const [rating, setRating] = useState(0);
  const [responseRating, setResponseRating] = useState(0);
  const [resolutionRating, setResolutionRating] = useState(0);
  const [feedbackText, setFeedbackText] = useState('');
  const [wouldRecommend, setWouldRecommend] = useState<boolean | null>(null);
  const [hoveredRating, setHoveredRating] = useState(0);

  if (!isResolved) {
    return null;
  }

  if (isLoading) {
    return (
      <Card className={className}>
        <CardContent className="py-6">
          <div className="text-center text-muted-foreground">Caricamento...</div>
        </CardContent>
      </Card>
    );
  }

  if (existingFeedback) {
    return (
      <Card className={className}>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-medium flex items-center gap-2">
            <ThumbsUp className="h-4 w-4" />
            Feedback Cliente
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex items-center gap-2">
            <span className="text-sm text-muted-foreground">Valutazione:</span>
            <div className="flex">
              {[1, 2, 3, 4, 5].map(starNum => (
                <Star
                  key={starNum}
                  className={cn(
                    "h-4 w-4",
                    starNum <= (existingFeedback.overall_rating || 0)
                      ? "text-yellow-500 fill-yellow-500"
                      : "text-muted-foreground"
                  )}
                />
              ))}
            </div>
          </div>
          {existingFeedback.feedback_text && (
            <div className="text-sm bg-muted/50 rounded-lg p-3">
              <MessageSquare className="h-4 w-4 text-muted-foreground mb-1" />
              {existingFeedback.feedback_text}
            </div>
          )}
          {existingFeedback.would_recommend !== null && (
            <div className="text-sm text-muted-foreground">
              {existingFeedback.would_recommend 
                ? "✓ Raccomanderebbe il servizio" 
                : "✗ Non raccomanderebbe il servizio"}
            </div>
          )}
        </CardContent>
      </Card>
    );
  }

  const handleSubmit = async () => {
    if (rating === 0) {
      toast.error('Seleziona una valutazione');
      return;
    }

    try {
      await submitFeedback.mutateAsync({
        ticket_id: ticketId,
        overall_rating: rating,
        response_time_rating: responseRating || undefined,
        resolution_quality_rating: resolutionRating || undefined,
        feedback_text: feedbackText || undefined,
        would_recommend: wouldRecommend ?? undefined,
      });
      toast.success('Grazie per il tuo feedback!');
    } catch (error) {
      toast.error('Errore nell\'invio del feedback');
    }
  };

  const StarRating = ({ 
    value, 
    onChange, 
    label 
  }: { 
    value: number; 
    onChange: (v: number) => void; 
    label: string;
  }) => (
    <div className="space-y-1">
      <Label className="text-xs text-muted-foreground">{label}</Label>
      <div className="flex gap-1">
        {[1, 2, 3, 4, 5].map(star => (
          <button
            key={star}
            type="button"
            onClick={() => onChange(star)}
            onMouseEnter={() => setHoveredRating(star)}
            onMouseLeave={() => setHoveredRating(0)}
            className="p-0.5 hover:scale-110 transition-transform"
          >
            <Star
              className={cn(
                "h-5 w-5 transition-colors",
                star <= (hoveredRating || value)
                  ? "text-yellow-500 fill-yellow-500"
                  : "text-muted-foreground"
              )}
            />
          </button>
        ))}
      </div>
    </div>
  );

  return (
    <Card className={className}>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-medium flex items-center gap-2">
          <Star className="h-4 w-4" />
          Lascia un Feedback
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <StarRating
          value={rating}
          onChange={setRating}
          label="Valutazione generale *"
        />

        <div className="grid grid-cols-2 gap-4">
          <StarRating
            value={responseRating}
            onChange={setResponseRating}
            label="Tempo di risposta"
          />
          <StarRating
            value={resolutionRating}
            onChange={setResolutionRating}
            label="Qualità risoluzione"
          />
        </div>

        <div className="space-y-2">
          <Label className="text-xs text-muted-foreground">Commento (opzionale)</Label>
          <Textarea
            value={feedbackText}
            onChange={e => setFeedbackText(e.target.value)}
            placeholder="Racconta la tua esperienza..."
            className="min-h-[80px]"
          />
        </div>

        <div className="space-y-2">
          <Label className="text-xs text-muted-foreground">Raccomanderesti il nostro servizio?</Label>
          <div className="flex gap-2">
            <Button
              type="button"
              variant={wouldRecommend === true ? "default" : "outline"}
              size="sm"
              onClick={() => setWouldRecommend(true)}
            >
              <ThumbsUp className="h-4 w-4 mr-1" />
              Sì
            </Button>
            <Button
              type="button"
              variant={wouldRecommend === false ? "default" : "outline"}
              size="sm"
              onClick={() => setWouldRecommend(false)}
            >
              <ThumbsUp className="h-4 w-4 mr-1 rotate-180" />
              No
            </Button>
          </div>
        </div>

        <Button 
          onClick={handleSubmit} 
          disabled={rating === 0 || submitFeedback.isPending}
          className="w-full"
        >
          <Send className="h-4 w-4 mr-2" />
          Invia Feedback
        </Button>
      </CardContent>
    </Card>
  );
}
