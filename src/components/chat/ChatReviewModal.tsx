import { useState } from 'react';
import { Star, ThumbsUp, ThumbsDown, Send, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { StarRating } from './StarRating';
import { cn } from '@/lib/utils';

interface ChatReview {
  overallRating: number;
  clarityRating?: number;
  usefulnessRating?: number;
  comment?: string;
  wouldRecommend?: boolean;
}

interface ChatReviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (review: ChatReview) => Promise<void>;
  aiAssistantName: string;
  primaryColor?: string;
}

export function ChatReviewModal({ 
  isOpen, 
  onClose, 
  onSubmit, 
  aiAssistantName,
  primaryColor 
}: ChatReviewModalProps) {
  const [overallRating, setOverallRating] = useState(0);
  const [clarityRating, setClarityRating] = useState(0);
  const [usefulnessRating, setUsefulnessRating] = useState(0);
  const [comment, setComment] = useState('');
  const [wouldRecommend, setWouldRecommend] = useState<boolean | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showDetails, setShowDetails] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = async () => {
    if (overallRating === 0) return;
    
    setIsSubmitting(true);
    try {
      await onSubmit({
        overallRating,
        clarityRating: clarityRating || undefined,
        usefulnessRating: usefulnessRating || undefined,
        comment: comment.trim() || undefined,
        wouldRecommend: wouldRecommend ?? undefined,
      });
      onClose();
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleOverallRatingChange = (rating: number) => {
    setOverallRating(rating);
    if (!showDetails && rating > 0) {
      // Show details after selecting overall rating
      setTimeout(() => setShowDetails(true), 300);
    }
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 backdrop-blur-sm animate-in fade-in duration-200">
      <div 
        className="w-full max-w-md mx-4 bg-background rounded-xl shadow-2xl border overflow-hidden animate-in zoom-in-95 duration-200"
        style={{ maxHeight: '90vh' }}
      >
        {/* Header */}
        <div 
          className="px-6 py-4 text-center text-white relative"
          style={{ backgroundColor: primaryColor || 'hsl(var(--primary))' }}
        >
          <button
            onClick={onClose}
            className="absolute right-4 top-4 p-1 rounded-full bg-white/20 hover:bg-white/30 transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
          <div className="flex items-center justify-center gap-2 mb-1">
            <Star className="h-5 w-5 fill-white" />
            <Star className="h-5 w-5 fill-white" />
            <Star className="h-5 w-5 fill-white" />
          </div>
          <h2 className="text-lg font-semibold">Com'è stata la tua esperienza?</h2>
          <p className="text-sm opacity-90">con {aiAssistantName}</p>
        </div>

        {/* Content */}
        <div className="p-6 space-y-5 overflow-y-auto" style={{ maxHeight: 'calc(90vh - 180px)' }}>
          {/* Overall Rating */}
          <div className="text-center space-y-2">
            <p className="text-sm font-medium text-muted-foreground">Valutazione generale</p>
            <div className="flex justify-center">
              <StarRating
                value={overallRating}
                onChange={handleOverallRatingChange}
                size="lg"
                showLabel={false}
              />
            </div>
            {overallRating > 0 && (
              <p className="text-xs text-muted-foreground animate-in fade-in">
                {overallRating === 5 ? 'Eccellente! 🎉' : 
                 overallRating === 4 ? 'Molto bene! 😊' :
                 overallRating === 3 ? 'Nella media' :
                 overallRating === 2 ? 'Potrebbe migliorare' :
                 'Ci dispiace 😔'}
              </p>
            )}
          </div>

          {/* Detailed ratings (shown after overall rating) */}
          {showDetails && (
            <div className="space-y-4 animate-in slide-in-from-top duration-300">
              <div className="grid grid-cols-2 gap-4">
                <div className="bg-muted/50 rounded-lg p-3 text-center">
                  <p className="text-xs text-muted-foreground mb-2">Chiarezza</p>
                  <div className="flex justify-center">
                    <StarRating
                      value={clarityRating}
                      onChange={setClarityRating}
                      size="sm"
                      showLabel={false}
                    />
                  </div>
                </div>
                <div className="bg-muted/50 rounded-lg p-3 text-center">
                  <p className="text-xs text-muted-foreground mb-2">Utilità</p>
                  <div className="flex justify-center">
                    <StarRating
                      value={usefulnessRating}
                      onChange={setUsefulnessRating}
                      size="sm"
                      showLabel={false}
                    />
                  </div>
                </div>
              </div>

              {/* Comment */}
              <div className="space-y-2">
                <p className="text-sm font-medium text-muted-foreground">Commento (opzionale)</p>
                <Textarea
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="Racconta la tua esperienza..."
                  className="min-h-[80px] resize-none"
                  maxLength={500}
                />
              </div>

              {/* Would recommend */}
              <div className="space-y-2">
                <p className="text-sm font-medium text-muted-foreground">
                  Consiglieresti il nostro assistente?
                </p>
                <div className="flex gap-2">
                  <Button
                    type="button"
                    variant={wouldRecommend === true ? "default" : "outline"}
                    size="sm"
                    onClick={() => setWouldRecommend(true)}
                    className="flex-1"
                  >
                    <ThumbsUp className="h-4 w-4 mr-2" />
                    Sì
                  </Button>
                  <Button
                    type="button"
                    variant={wouldRecommend === false ? "destructive" : "outline"}
                    size="sm"
                    onClick={() => setWouldRecommend(false)}
                    className="flex-1"
                  >
                    <ThumbsDown className="h-4 w-4 mr-2" />
                    No
                  </Button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t bg-muted/30 flex gap-3">
          <Button
            variant="ghost"
            onClick={onClose}
            className="flex-1"
            disabled={isSubmitting}
          >
            Salta
          </Button>
          <Button
            onClick={handleSubmit}
            disabled={overallRating === 0 || isSubmitting}
            className="flex-1"
            style={{ backgroundColor: primaryColor }}
          >
            {isSubmitting ? (
              'Invio...'
            ) : (
              <>
                <Send className="h-4 w-4 mr-2" />
                Invia
              </>
            )}
          </Button>
        </div>
      </div>
    </div>
  );
}
