import React, { useState, useCallback } from 'react';
import { CheckCircle2, Circle, ClipboardList, Send } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { supabase } from '@/integrations/supabase/client';
import { cn } from '@/lib/utils';

interface ProcedureStep {
  id: string;
  text: string;
  completed: boolean;
}

interface InteractiveProcedureProps {
  title: string;
  steps: string[];
  conversationId: string;
  onComplete?: () => void;
  className?: string;
}

export function InteractiveProcedure({
  title,
  steps: initialSteps,
  conversationId,
  onComplete,
  className,
}: InteractiveProcedureProps) {
  const [steps, setSteps] = useState<ProcedureStep[]>(() =>
    initialSteps.map((text, index) => ({
      id: `step-${index}`,
      text,
      completed: false,
    }))
  );

  const completedCount = steps.filter(s => s.completed).length;
  const allCompleted = completedCount === steps.length;
  const progress = (completedCount / steps.length) * 100;

  const toggleStep = useCallback(async (stepId: string) => {
    setSteps(prev => {
      const updated = prev.map(step =>
        step.id === stepId
          ? { ...step, completed: !step.completed }
          : step
      );

      // Broadcast progress to operator
      const newCompleted = updated.filter(s => s.completed).length;
      supabase.channel(`procedure:${conversationId}`)
        .send({
          type: 'broadcast',
          event: 'procedure_progress',
          payload: {
            conversationId,
            title,
            completedSteps: newCompleted,
            totalSteps: updated.length,
            steps: updated.map(s => ({ text: s.text, completed: s.completed })),
          },
        });

      return updated;
    });
  }, [conversationId, title]);

  const handleComplete = () => {
    if (!allCompleted) return;
    
    // Notify completion
    supabase.channel(`procedure:${conversationId}`)
      .send({
        type: 'broadcast',
        event: 'procedure_completed',
        payload: {
          conversationId,
          title,
        },
      });

    onComplete?.();
  };

  return (
    <div className={cn(
      "bg-gradient-to-br from-primary/5 to-primary/10 rounded-xl p-4 border border-primary/20",
      className
    )}>
      {/* Header */}
      <div className="flex items-center gap-2 mb-3">
        <div className="bg-primary/20 rounded-full p-1.5">
          <ClipboardList className="h-4 w-4 text-primary" />
        </div>
        <h3 className="font-semibold text-sm">{title}</h3>
      </div>

      {/* Progress bar */}
      <div className="mb-4">
        <div className="flex items-center justify-between text-xs text-muted-foreground mb-1">
          <span>Progresso</span>
          <span>{completedCount}/{steps.length} completati</span>
        </div>
        <div className="h-2 bg-muted rounded-full overflow-hidden">
          <div 
            className="h-full bg-primary transition-all duration-300 ease-out"
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>

      {/* Steps */}
      <div className="space-y-2">
        {steps.map((step, index) => (
          <button
            key={step.id}
            onClick={() => toggleStep(step.id)}
            className={cn(
              "w-full flex items-start gap-3 p-3 rounded-lg text-left transition-all",
              "hover:bg-background/50",
              step.completed 
                ? "bg-green-50 dark:bg-green-900/20" 
                : "bg-background/30"
            )}
          >
            <div className="flex-shrink-0 mt-0.5">
              {step.completed ? (
                <CheckCircle2 className="h-5 w-5 text-green-600" />
              ) : (
                <Circle className="h-5 w-5 text-muted-foreground" />
              )}
            </div>
            <div className="flex-1 min-w-0">
              <span className={cn(
                "text-sm",
                step.completed && "line-through text-muted-foreground"
              )}>
                <span className="font-medium">{index + 1}.</span> {step.text}
              </span>
            </div>
          </button>
        ))}
      </div>

      {/* Complete button */}
      {allCompleted && (
        <div className="mt-4 pt-3 border-t border-primary/20">
          <Button 
            onClick={handleComplete}
            className="w-full"
            size="sm"
          >
            <Send className="h-4 w-4 mr-2" />
            Conferma completamento
          </Button>
          <p className="text-xs text-muted-foreground text-center mt-2">
            ✨ Ottimo lavoro! Hai completato tutti i passaggi.
          </p>
        </div>
      )}

      {/* Hint for incomplete */}
      {!allCompleted && (
        <p className="text-xs text-muted-foreground text-center mt-3">
          Tocca ogni passaggio quando lo hai completato
        </p>
      )}
    </div>
  );
}

// Helper to parse procedure from message content
export function parseProcedureFromMessage(content: string): { 
  title: string; 
  steps: string[] 
} | null {
  // Look for procedure markers in the message
  const procedureMatch = content.match(/📋\s*\*?\*?Procedura:\s*(.+?)\*?\*?\n([\s\S]+?)(?:\n\n|$)/i);
  
  if (!procedureMatch) return null;
  
  const title = procedureMatch[1].trim();
  const stepsText = procedureMatch[2];
  
  // Parse steps (look for numbered or checkbox items)
  const stepLines = stepsText.split('\n').filter(line => {
    const trimmed = line.trim();
    return /^(\[\s*\]|\d+\.|\-)\s+/.test(trimmed);
  });
  
  const steps = stepLines.map(line => {
    return line.replace(/^(\[\s*\]|\d+\.|\-)\s+/, '').trim();
  }).filter(Boolean);
  
  if (steps.length === 0) return null;
  
  return { title, steps };
}
