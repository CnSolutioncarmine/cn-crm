import React, { useState } from 'react';
import { ThumbsUp, ThumbsDown, Check, RefreshCw, User, Clock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { supabase } from '@/integrations/supabase/client';
import { EnrichedMessageV2 } from './EnrichedMessageV2';
import { SourcesPanel, Source } from './SourcesPanel';
import { PhotoAnalysisResult, PhotoAnalysis } from './PhotoAnalysisResult';
import { MessageAttachments } from './MessageAttachments';
import { MessageErrorReport } from './MessageErrorReport';
import { ProductRecommendation } from './ProductRecommendationCard';
import { format } from 'date-fns';
import saraAvatar from '@/assets/sara-avatar.png';
import { it } from 'date-fns/locale';

interface CustomerChatMessageProps {
  id: string;
  content: string;
  role: 'user' | 'assistant';
  timestamp: Date;
  attachments?: string[];
  isStreaming?: boolean;
  conversationId?: string | null;
  primaryColor?: string;
  showRating?: boolean;
  sources?: Source[];
  photoAnalysis?: PhotoAnalysis;
  onAction?: (action: string) => void;
  failed?: boolean;
  onRetry?: () => void;
  assistantName?: string;
  companyId?: string | null;
  onAddToCart?: (product: ProductRecommendation) => void;
}

export function CustomerChatMessage({
  id,
  content,
  role,
  timestamp,
  attachments,
  isStreaming,
  conversationId,
  primaryColor,
  showRating = true,
  sources,
  photoAnalysis,
  onAction,
  failed,
  onRetry,
  assistantName = 'Sara',
  companyId,
  onAddToCart,
}: CustomerChatMessageProps) {
  const [rating, setRating] = useState<'positive' | 'negative' | null>(null);
  const [isRating, setIsRating] = useState(false);

  const handleRate = async (newRating: 'positive' | 'negative') => {
    if (rating || isRating) return;
    
    setIsRating(true);
    setRating(newRating);

    try {
      await supabase.functions.invoke('customer-support-ai', {
        body: {
          action: 'rate_message',
          messageId: id,
          aiConversationId: conversationId,
          rating: newRating,
        },
      });
    } catch (error) {
      console.error('Error saving rating:', error);
    } finally {
      setIsRating(false);
    }
  };

  const handleAction = (action: string) => {
    if (onAction) {
      onAction(action);
    }
  };

  const formattedTime = format(timestamp, 'HH:mm', { locale: it });

  return (
    <div
      className={cn(
        "flex gap-2.5 group animate-in slide-in-from-bottom-1 duration-300",
        role === 'user' ? 'flex-row-reverse' : 'flex-row'
      )}
    >
      {/* Avatar */}
      {role === 'user' ? (
        <div 
          className="flex-shrink-0 w-9 h-9 rounded-full flex items-center justify-center shadow-md ring-2 ring-background bg-primary text-primary-foreground"
          style={primaryColor ? { backgroundColor: primaryColor } : undefined}
        >
          <User className="h-4 w-4" />
        </div>
      ) : (
        <img 
          src={saraAvatar} 
          alt={assistantName}
          className="flex-shrink-0 w-9 h-9 rounded-full object-cover shadow-md ring-2 ring-background"
        />
      )}

      <div className={cn(
        "flex flex-col max-w-[80%]",
        role === 'user' ? 'items-end' : 'items-start'
      )}>
        {/* Name and time */}
        <div className={cn(
          "flex items-center gap-2 mb-1 text-[10px] text-muted-foreground",
          role === 'user' ? 'flex-row-reverse' : 'flex-row'
        )}>
          <span className="font-medium">
            {role === 'user' ? 'Tu' : assistantName}
          </span>
          <span className="opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-0.5">
            <Clock className="h-2.5 w-2.5" />
            {formattedTime}
          </span>
        </div>

        {/* Photo Analysis Result (for assistant messages with photo analysis) */}
        {role === 'assistant' && photoAnalysis && (
          <PhotoAnalysisResult analysis={photoAnalysis} className="mb-2" />
        )}

        <div
          className={cn(
            "rounded-2xl px-4 py-3 text-sm shadow-sm transition-all",
            role === 'user'
              ? 'bg-primary text-primary-foreground rounded-tr-sm'
              : 'bg-gradient-to-br from-card to-muted/30 border border-border/50 rounded-tl-sm backdrop-blur-sm',
            failed && 'border-2 border-destructive/50 bg-destructive/10'
          )}
          style={role === 'user' && primaryColor && !failed ? { backgroundColor: primaryColor } : undefined}
        >
          {/* Attachments using new component */}
          {attachments && attachments.length > 0 && (
            <MessageAttachments attachments={attachments} className="mb-2" />
          )}
          
          {/* Content with EnrichedMessageV2 for assistant, simple text for user */}
          {role === 'assistant' ? (
            <EnrichedMessageV2 
              content={content} 
              onAction={handleAction}
              onAddToCart={onAddToCart}
            />
          ) : (
            <div className="whitespace-pre-wrap break-words">{content}</div>
          )}
          
          {isStreaming && (
            <span className="inline-block w-1.5 h-4 bg-current animate-pulse ml-0.5 rounded-full" />
          )}
          
          {/* Failed message indicator */}
          {failed && (
            <div className="flex items-center gap-2 mt-2 text-destructive text-xs">
              <span>Invio fallito</span>
              {onRetry && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-6 px-2 text-xs text-destructive hover:text-destructive"
                  onClick={onRetry}
                >
                  <RefreshCw className="h-3 w-3 mr-1" />
                  Riprova
                </Button>
              )}
            </div>
          )}
        </div>

        {/* Sources Panel for assistant messages */}
        {role === 'assistant' && sources && sources.length > 0 && !isStreaming && (
          <SourcesPanel sources={sources} className="mt-1" />
        )}

        {/* Rating and error report buttons for assistant messages */}
        {role === 'assistant' && showRating && !isStreaming && content && (
          <div className="flex items-center gap-1.5 mt-2">
            {rating ? (
              <span className="text-[10px] text-muted-foreground flex items-center gap-1.5 bg-primary/10 text-primary px-2.5 py-1 rounded-full font-medium">
                <Check className="h-3 w-3" />
                {rating === 'positive' ? 'Utile!' : 'Grazie per il feedback'}
              </span>
            ) : (
              <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-all duration-200">
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-7 px-2.5 text-xs text-muted-foreground hover:text-primary hover:bg-primary/10 rounded-full gap-1"
                  onClick={() => handleRate('positive')}
                  disabled={isRating}
                >
                  <ThumbsUp className="h-3 w-3" />
                  Utile
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-7 px-2.5 text-xs text-muted-foreground hover:text-muted-foreground hover:bg-muted rounded-full gap-1"
                  onClick={() => handleRate('negative')}
                  disabled={isRating}
                >
                  <ThumbsDown className="h-3 w-3" />
                </Button>
                {/* Error report button */}
                <MessageErrorReport
                  messageId={id}
                  messageContent={content}
                  conversationId={conversationId}
                  companyId={companyId}
                />
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
