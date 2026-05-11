import { useState, useEffect } from "react";
import { ArrowLeft, Play, Pause, RotateCcw, Check, Clock, Wrench, ChevronDown, ChevronUp, Package } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";
import { Progress } from "@/components/ui/progress";
import { Checkbox } from "@/components/ui/checkbox";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { useInterventionTemplate } from "@/hooks/useInterventionTemplates";
import { cn } from "@/lib/utils";

interface TecnicoGuideViewerProps {
  templateId: string;
  onBack: () => void;
}

export function TecnicoGuideViewer({ templateId, onBack }: TecnicoGuideViewerProps) {
  const [completedSteps, setCompletedSteps] = useState<Set<number>>(new Set());
  const [activeStep, setActiveStep] = useState<number | null>(null);
  const [expandedStep, setExpandedStep] = useState<number | null>(null);
  const [elapsedTime, setElapsedTime] = useState(0);
  const [isTimerRunning, setIsTimerRunning] = useState(false);

  const { data: template, isLoading } = useInterventionTemplate(templateId);

  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (isTimerRunning) {
      interval = setInterval(() => setElapsedTime((prev) => prev + 1), 1000);
    }
    return () => clearInterval(interval);
  }, [isTimerRunning]);

  const formatTime = (seconds: number) => {
    const hrs = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;
    return `${hrs.toString().padStart(2, "0")}:${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
  };

  const handleStepToggle = (stepIndex: number) => {
    const newCompleted = new Set(completedSteps);
    if (newCompleted.has(stepIndex)) {
      newCompleted.delete(stepIndex);
    } else {
      newCompleted.add(stepIndex);
    }
    setCompletedSteps(newCompleted);
  };

  const handleReset = () => {
    setCompletedSteps(new Set());
    setActiveStep(null);
    setElapsedTime(0);
    setIsTimerRunning(false);
  };

  if (isLoading) {
    return (
      <div className="flex flex-col h-full bg-background">
        <div className="p-4 border-b border-border bg-card flex items-center gap-2">
          <Button variant="ghost" size="icon" onClick={onBack}><ArrowLeft className="h-5 w-5" /></Button>
          <Skeleton className="h-6 w-48" />
        </div>
        <div className="p-4 space-y-4">
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-24 w-full" />
        </div>
      </div>
    );
  }

  if (!template) {
    return (
      <div className="flex flex-col h-full bg-background">
        <div className="p-4 border-b border-border bg-card flex items-center gap-2">
          <Button variant="ghost" size="icon" onClick={onBack}><ArrowLeft className="h-5 w-5" /></Button>
          <span>Guida non trovata</span>
        </div>
      </div>
    );
  }

  const steps = template.steps || [];
  const progress = steps.length > 0 ? (completedSteps.size / steps.length) * 100 : 0;
  const allCompleted = steps.length > 0 && completedSteps.size === steps.length;
  const requiredParts = (template.required_parts as string[]) || [];

  return (
    <div className="flex flex-col h-full bg-background">
      <div className="p-4 border-b border-border bg-card">
        <div className="flex items-center gap-2 mb-2">
          <Button variant="ghost" size="icon" onClick={onBack}><ArrowLeft className="h-5 w-5" /></Button>
          <h1 className="font-semibold flex-1 line-clamp-1">{template.name}</h1>
        </div>
        {(template.machine_brand || template.fault_type) && (
          <div className="flex flex-wrap gap-2 ml-10">
            {template.machine_brand && <Badge variant="outline" className="text-xs">{template.machine_brand} {template.machine_model}</Badge>}
            {template.fault_type && <Badge variant="secondary" className="text-xs">{template.fault_type}</Badge>}
          </div>
        )}
      </div>

      <div className="p-4 border-b border-border bg-muted/50">
        <div className="flex items-center justify-between mb-2">
          <span className="text-sm font-medium">{completedSteps.size}/{steps.length} passi</span>
          <span className="text-sm text-muted-foreground">{Math.round(progress)}%</span>
        </div>
        <Progress value={progress} className="h-2 mb-4" />
        <div className="flex items-center justify-between">
          <div>
            <p className="text-2xl font-mono font-bold">{formatTime(elapsedTime)}</p>
            {template.estimated_duration_minutes && (
              <p className="text-xs text-muted-foreground flex items-center gap-1">
                <Clock className="h-3 w-3" />Stima: ~{template.estimated_duration_minutes} min
              </p>
            )}
          </div>
          <div className="flex gap-2">
            <Button variant="outline" size="icon" onClick={() => setIsTimerRunning(!isTimerRunning)}>
              {isTimerRunning ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
            </Button>
            <Button variant="outline" size="icon" onClick={handleReset}><RotateCcw className="h-4 w-4" /></Button>
          </div>
        </div>
      </div>

      <ScrollArea className="flex-1">
        <div className="p-4 space-y-4">
          {allCompleted && (
            <Card className="bg-green-500/10 border-green-500/30">
              <CardContent className="p-4 text-center">
                <Check className="h-8 w-8 text-green-500 mx-auto mb-2" />
                <p className="font-medium text-green-700 dark:text-green-400">Tutti i passi completati!</p>
              </CardContent>
            </Card>
          )}

          <div className="space-y-3">
            {steps.map((step, index) => {
              const isCompleted = completedSteps.has(index);
              const isActive = activeStep === index;
              const isExpanded = expandedStep === index;

              return (
                <Collapsible key={index} open={isExpanded} onOpenChange={() => setExpandedStep(isExpanded ? null : index)}>
                  <Card className={cn("transition-all", isActive && "ring-2 ring-primary", isCompleted && "bg-muted/50")}>
                    <CardContent className="p-3">
                      <div className="flex items-start gap-3">
                        <Checkbox checked={isCompleted} onCheckedChange={() => handleStepToggle(index)} className="mt-0.5" />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-2">
                            <h4 className={cn("font-medium text-sm", isCompleted && "line-through text-muted-foreground")}>
                              {index + 1}. {step.title}
                            </h4>
                            {!isCompleted && !isActive && (
                              <Button variant="ghost" size="sm" className="h-7 text-xs" onClick={() => { setActiveStep(index); setIsTimerRunning(true); }}>
                                <Play className="h-3 w-3 mr-1" />Inizia
                              </Button>
                            )}
                            {isActive && <Badge variant="default" className="text-xs animate-pulse">In corso</Badge>}
                          </div>
                          {step.estimated_minutes && (
                            <p className="text-xs text-muted-foreground flex items-center gap-1 mt-1">
                              <Clock className="h-3 w-3" />~{step.estimated_minutes} min
                            </p>
                          )}
                          {step.description && (
                            <CollapsibleTrigger asChild>
                              <Button variant="ghost" size="sm" className="h-6 text-xs mt-1 p-0">
                                {isExpanded ? <><ChevronUp className="h-3 w-3 mr-1" />Nascondi</> : <><ChevronDown className="h-3 w-3 mr-1" />Dettagli</>}
                              </Button>
                            </CollapsibleTrigger>
                          )}
                        </div>
                      </div>
                      <CollapsibleContent>
                        {step.description && <p className="mt-3 pl-7 text-sm text-muted-foreground whitespace-pre-wrap">{step.description}</p>}
                      </CollapsibleContent>
                    </CardContent>
                  </Card>
                </Collapsible>
              );
            })}
          </div>

          {requiredParts.length > 0 && (
            <Card>
              <CardHeader className="p-3 pb-2">
                <CardTitle className="text-sm flex items-center gap-2"><Package className="h-4 w-4" />Materiali necessari</CardTitle>
              </CardHeader>
              <CardContent className="p-3 pt-0">
                <ul className="space-y-1">
                  {requiredParts.map((part, idx) => (
                    <li key={idx} className="text-sm flex items-center gap-2"><Wrench className="h-3 w-3 text-muted-foreground" />{part}</li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          )}
        </div>
      </ScrollArea>
    </div>
  );
}
