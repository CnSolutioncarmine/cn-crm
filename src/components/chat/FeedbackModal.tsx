import React, { useState } from 'react';
import { ThumbsUp, ThumbsDown, Star, Send } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { StarRating } from './StarRating';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

interface FeedbackModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (
    rating: 'positive' | 'negative',
    options?: {
      comment?: string;
      clarityRating?: number;
      usefulnessRating?: number;
      wouldRecommend?: boolean;
    }
  ) => void;
  primaryColor?: string;
}

export function FeedbackModal({ isOpen, onClose, onSubmit, primaryColor }: FeedbackModalProps) {
  const [overallRating, setOverallRating] = useState(0);
  const [clarityRating, setClarityRating] = useState(0);
  const [usefulnessRating, setUsefulnessRating] = useState(0);
  const [comment, setComment] = useState('');
  const [wouldRecommend, setWouldRecommend] = useState<boolean | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showDetails, setShowDetails] = useState(false);

  const handleOverallRatingChange = (rating: number) => {
    setOverallRating(rating);
    if (!showDetails && rating > 0) {
      setTimeout(() => setShowDetails(true), 300);
    }
  };

  const handleSubmit = async () => {
    if (overallRating === 0) return;
    
    setIsSubmitting(true);
    const rating = overallRating >= 4 ? 'positive' : 'negative';
    
    await onSubmit(rating, {
      comment: comment.trim() || undefined,
      clarityRating: clarityRating || undefined,
      usefulnessRating: usefulnessRating || undefined,
      wouldRecommend: wouldRecommend ?? undefined,
    });
    
    setIsSubmitting(false);
    resetAndClose();
  };

  const resetAndClose = () => {
    setOverallRating(0);
    setClarityRating(0);
    setUsefulnessRating(0);
    setComment('');
    setWouldRecommend(null);
    setShowDetails(false);
    onClose();
  };

  const getRatingLabel = (rating: number) => {
    if (rating === 5) return 'Eccellente! 🎉';
    if (rating === 4) return 'Molto bene! 😊';
    if (rating === 3) return 'Nella media';
    if (rating === 2) return 'Potrebbe migliorare';
    if (rating === 1) return 'Ci dispiace 😔';
    return '';
  };

  return (
    <Dialog open={isOpen} onOpenChange={resetAndClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader className="text-center">
          <div className="flex items-center justify-center gap-2 mb-2">
            <Star className="h-5 w-5 text-yellow-500 fill-yellow-500" />
            <Star className="h-5 w-5 text-yellow-500 fill-yellow-500" />
            <Star className="h-5 w-5 text-yellow-500 fill-yellow-500" />
          </div>
          <DialogTitle>Com'è stata la tua esperienza?</DialogTitle>
          <DialogDescription>
            Il tuo feedback ci aiuta a migliorare il servizio
          </DialogDescription>
        </DialogHeader>

        <div className="py-4 space-y-5">
          {/* Overall Star Rating */}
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
                {getRatingLabel(overallRating)}
              </p>
            )}
          </div>

          {/* Detailed ratings */}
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

        <DialogFooter className="flex gap-2 sm:gap-0">
          <Button variant="ghost" onClick={resetAndClose} disabled={isSubmitting}>
            Salta
          </Button>
          <Button 
            onClick={handleSubmit} 
            disabled={overallRating === 0 || isSubmitting}
            style={primaryColor ? { backgroundColor: primaryColor } : undefined}
          >
            {isSubmitting ? (
              'Invio...'
            ) : (
              <>
                <Send className="h-4 w-4 mr-2" />
                Invia feedback
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
