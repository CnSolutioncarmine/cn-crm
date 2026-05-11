import React from 'react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { Sparkles, ArrowRight } from 'lucide-react';

export interface SuggestionItem {
  label: string;
  value: string;
}

interface DynamicSuggestionsProps {
  suggestions: SuggestionItem[];
  onSelect: (value: string) => void;
  disabled?: boolean;
  className?: string;
  title?: string;
}

export function DynamicSuggestions({
  suggestions,
  onSelect,
  disabled,
  className,
  title = "Suggerimenti",
}: DynamicSuggestionsProps) {
  if (!suggestions.length) return null;

  return (
    <div className={cn("space-y-2", className)}>
      <div className="flex items-center gap-1.5 text-[10px] text-muted-foreground font-medium">
        <Sparkles className="h-3 w-3 text-primary" />
        {title}
      </div>
      <div className="flex flex-wrap gap-1.5">
        {suggestions.map((suggestion, index) => (
          <Button
            key={index}
            variant="outline"
            size="sm"
            className={cn(
              "h-auto py-1.5 px-3 text-xs font-normal",
              "bg-background hover:bg-primary/5 hover:text-primary hover:border-primary/30",
              "transition-all duration-200 group"
            )}
            onClick={() => onSelect(suggestion.value)}
            disabled={disabled}
          >
            <span>{suggestion.label}</span>
            <ArrowRight className="h-3 w-3 ml-1.5 opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition-all" />
          </Button>
        ))}
      </div>
    </div>
  );
}
