import React, { useState } from 'react';
import { ChevronDown, ChevronUp, BookOpen, FileText, Lightbulb, Ticket } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';

export interface Source {
  type: 'manual' | 'kb' | 'learned_solution' | 'ticket';
  title: string;
  excerpt?: string;
  page?: number;
  solutionId?: string;
}

interface SourcesPanelProps {
  sources: Source[];
  className?: string;
}

const sourceIcons: Record<Source['type'], React.ReactNode> = {
  manual: <BookOpen className="h-3 w-3" />,
  kb: <FileText className="h-3 w-3" />,
  learned_solution: <Lightbulb className="h-3 w-3" />,
  ticket: <Ticket className="h-3 w-3" />,
};

const sourceLabels: Record<Source['type'], string> = {
  manual: 'Manuale',
  kb: 'Knowledge Base',
  learned_solution: 'Soluzione appresa',
  ticket: 'Ticket',
};

export function SourcesPanel({ sources, className }: SourcesPanelProps) {
  const [isOpen, setIsOpen] = useState(false);

  if (!sources.length) return null;

  return (
    <Collapsible 
      open={isOpen} 
      onOpenChange={setIsOpen}
      className={cn("mt-2", className)}
    >
      <CollapsibleTrigger className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground transition-colors">
        {isOpen ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
        <span>Come ho trovato la risposta</span>
        <Badge variant="secondary" className="text-[10px] ml-1">
          {sources.length}
        </Badge>
      </CollapsibleTrigger>
      
      <CollapsibleContent className="mt-2 space-y-2">
        {sources.map((source, i) => (
          <div 
            key={i}
            className="flex items-start gap-2 p-2 bg-muted/50 rounded-lg text-xs"
          >
            <div className="flex items-center justify-center w-5 h-5 rounded bg-background shrink-0">
              {sourceIcons[source.type]}
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-1">
                <span className="font-medium truncate">{source.title}</span>
                {source.page && (
                  <span className="text-muted-foreground">(pag. {source.page})</span>
                )}
              </div>
              {source.excerpt && (
                <p className="text-muted-foreground mt-0.5 line-clamp-2">
                  {source.excerpt}
                </p>
              )}
              <Badge variant="outline" className="text-[9px] mt-1">
                {sourceLabels[source.type]}
              </Badge>
            </div>
          </div>
        ))}
      </CollapsibleContent>
    </Collapsible>
  );
}

// Helper function to parse sources from message content
export function parseSourcesFromContent(content: string): { cleanContent: string; sources: Source[] } {
  const sourcesMatch = content.match(/<!--SOURCES:(.*?)-->/s);
  
  if (!sourcesMatch) {
    return { cleanContent: content, sources: [] };
  }

  try {
    const sourcesData = JSON.parse(sourcesMatch[1]);
    const cleanContent = content.replace(/<!--SOURCES:.*?-->/s, '').trim();
    return { 
      cleanContent, 
      sources: sourcesData.sources || [] 
    };
  } catch {
    return { cleanContent: content, sources: [] };
  }
}
