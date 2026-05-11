import React from 'react';
import { Camera, Check, AlertTriangle, AlertCircle, HelpCircle } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';

export interface PhotoAnalysis {
  identified: boolean;
  errorCode?: string;
  problemArea?: string;
  visibleComponents?: string[];
  confidence: 'high' | 'medium' | 'low';
  conditionAssessment?: 'good' | 'warning' | 'critical';
}

interface PhotoAnalysisResultProps {
  analysis: PhotoAnalysis;
  className?: string;
}

const confidenceConfig = {
  high: { label: 'Alta', color: 'bg-green-500/10 text-green-700 dark:text-green-400' },
  medium: { label: 'Media', color: 'bg-amber-500/10 text-amber-700 dark:text-amber-400' },
  low: { label: 'Bassa', color: 'bg-red-500/10 text-red-700 dark:text-red-400' },
};

const conditionConfig = {
  good: { icon: Check, label: 'Normale', color: 'text-green-600' },
  warning: { icon: AlertTriangle, label: 'Attenzione', color: 'text-amber-600' },
  critical: { icon: AlertCircle, label: 'Critico', color: 'text-red-600' },
};

export function PhotoAnalysisResult({ analysis, className }: PhotoAnalysisResultProps) {
  if (!analysis.identified) {
    return (
      <Card className={cn("p-3 bg-muted/50 border-dashed", className)}>
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <HelpCircle className="h-4 w-4" />
          <span>Non sono riuscito a identificare elementi specifici nella foto</span>
        </div>
      </Card>
    );
  }

  const confidence = confidenceConfig[analysis.confidence];
  const condition = analysis.conditionAssessment 
    ? conditionConfig[analysis.conditionAssessment] 
    : null;

  return (
    <Card className={cn("p-3 bg-primary/5 border-primary/20", className)}>
      <div className="flex items-center gap-2 mb-2 text-sm font-medium">
        <Camera className="h-4 w-4 text-primary" />
        <span>Nella foto ho identificato:</span>
      </div>

      <div className="space-y-1.5 text-sm">
        {analysis.errorCode && (
          <div className="flex items-center gap-2">
            <Check className="h-3 w-3 text-primary shrink-0" />
            <span>Codice errore: </span>
            <code className="bg-warning/20 text-warning-foreground px-1.5 py-0.5 rounded text-xs font-mono">
              {analysis.errorCode}
            </code>
          </div>
        )}

        {analysis.problemArea && (
          <div className="flex items-center gap-2">
            <Check className="h-3 w-3 text-primary shrink-0" />
            <span>Area problema: <strong>{analysis.problemArea}</strong></span>
          </div>
        )}

        {analysis.visibleComponents && analysis.visibleComponents.length > 0 && (
          <div className="flex items-start gap-2">
            <Check className="h-3 w-3 text-primary shrink-0 mt-0.5" />
            <span>Componenti visibili: {analysis.visibleComponents.join(', ')}</span>
          </div>
        )}

        {condition && (
          <div className="flex items-center gap-2">
            <condition.icon className={cn("h-3 w-3 shrink-0", condition.color)} />
            <span>Stato: <strong className={condition.color}>{condition.label}</strong></span>
          </div>
        )}
      </div>

      <div className="flex items-center gap-2 mt-3 pt-2 border-t">
        <span className="text-xs text-muted-foreground">Confidenza:</span>
        <Badge variant="secondary" className={cn("text-[10px]", confidence.color)}>
          {confidence.label}
        </Badge>
      </div>
    </Card>
  );
}
