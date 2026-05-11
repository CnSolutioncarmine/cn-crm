import React, { useState } from 'react';
import { ThumbsUp, ThumbsDown } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

interface MessageRatingProps {
  messageId: string;
  onRate: (rating: 'positive' | 'negative') => void;
  className?: string;
}

export function MessageRating({ messageId, onRate, className }: MessageRatingProps) {
  const [rated, setRated] = useState<'positive' | 'negative' | null>(null);

  const handleRate = (rating: 'positive' | 'negative') => {
    if (rated) return;
    setRated(rating);
    onRate(rating);
  };

  if (rated) {
    return (
      <span className={cn("text-xs text-muted-foreground", className)}>
        {rated === 'positive' ? '👍 Grazie!' : '👎 Grazie per il feedback'}
      </span>
    );
  }

  return (
    <div className={cn("flex gap-1", className)}>
      <Button
        variant="ghost"
        size="icon"
        className="h-6 w-6 text-muted-foreground hover:text-green-600 hover:bg-green-50"
        onClick={() => handleRate('positive')}
        title="Risposta utile"
      >
        <ThumbsUp className="h-3 w-3" />
      </Button>
      <Button
        variant="ghost"
        size="icon"
        className="h-6 w-6 text-muted-foreground hover:text-red-600 hover:bg-red-50"
        onClick={() => handleRate('negative')}
        title="Risposta non utile"
      >
        <ThumbsDown className="h-3 w-3" />
      </Button>
    </div>
  );
}
