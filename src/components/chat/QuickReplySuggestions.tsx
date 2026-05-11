import React from 'react';
import { Sparkles, MessageSquare, HelpCircle, CheckCircle, ArrowRight, RefreshCw, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { QuickReply } from '@/hooks/useQuickReplySuggestions';

interface QuickReplySuggestionsProps {
  suggestions: QuickReply[];
  onSelect: (text: string) => void;
  isLoading?: boolean;
  onRefresh?: () => void;
  className?: string;
}

const typeIcons: Record<string, React.ReactNode> = {
  greeting: <MessageSquare className="h-3 w-3" />,
  question: <HelpCircle className="h-3 w-3" />,
  solution: <CheckCircle className="h-3 w-3" />,
  followup: <ArrowRight className="h-3 w-3" />,
  closing: <MessageSquare className="h-3 w-3" />,
};

const typeColors: Record<string, string> = {
  greeting: 'bg-blue-50 hover:bg-blue-100 border-blue-200 text-blue-700 dark:bg-blue-950 dark:hover:bg-blue-900 dark:border-blue-800 dark:text-blue-300',
  question: 'bg-amber-50 hover:bg-amber-100 border-amber-200 text-amber-700 dark:bg-amber-950 dark:hover:bg-amber-900 dark:border-amber-800 dark:text-amber-300',
  solution: 'bg-green-50 hover:bg-green-100 border-green-200 text-green-700 dark:bg-green-950 dark:hover:bg-green-900 dark:border-green-800 dark:text-green-300',
  followup: 'bg-purple-50 hover:bg-purple-100 border-purple-200 text-purple-700 dark:bg-purple-950 dark:hover:bg-purple-900 dark:border-purple-800 dark:text-purple-300',
  closing: 'bg-gray-50 hover:bg-gray-100 border-gray-200 text-gray-700 dark:bg-gray-800 dark:hover:bg-gray-700 dark:border-gray-600 dark:text-gray-300',
};

export function QuickReplySuggestions({
  suggestions,
  onSelect,
  isLoading,
  onRefresh,
  className,
}: QuickReplySuggestionsProps) {
  if (suggestions.length === 0 && !isLoading) {
    return null;
  }

  return (
    <div className={cn("px-3 pb-2", className)}>
      <div className="flex items-center gap-2 mb-2">
        <Sparkles className="h-3.5 w-3.5 text-primary" />
        <span className="text-xs font-medium text-muted-foreground">
          Risposte suggerite
        </span>
        {isLoading ? (
          <Loader2 className="h-3 w-3 animate-spin text-muted-foreground ml-auto" />
        ) : onRefresh && (
          <Button
            variant="ghost"
            size="icon"
            className="h-5 w-5 ml-auto"
            onClick={onRefresh}
            title="Aggiorna suggerimenti"
          >
            <RefreshCw className="h-3 w-3" />
          </Button>
        )}
      </div>

      <div className="flex flex-wrap gap-1.5">
        {suggestions.map((suggestion, index) => (
          <button
            key={index}
            onClick={() => onSelect(suggestion.text)}
            className={cn(
              "inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-xs border transition-colors",
              "max-w-full",
              typeColors[suggestion.type] || typeColors.greeting
            )}
          >
            {typeIcons[suggestion.type] || typeIcons.greeting}
            <span className="truncate max-w-[250px]">{suggestion.text}</span>
          </button>
        ))}
        
        {isLoading && suggestions.length === 0 && (
          <div className="flex items-center gap-2 text-xs text-muted-foreground py-1">
            <Loader2 className="h-3 w-3 animate-spin" />
            Generazione suggerimenti...
          </div>
        )}
      </div>
    </div>
  );
}
