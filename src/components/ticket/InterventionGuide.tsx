import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Checkbox } from "@/components/ui/checkbox";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  ClipboardList,
  Clock,
  Play,
  Pause,
  RotateCcw,
  CheckCircle,
  ExternalLink,
  FileText,
  Wrench,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import {
  useInterventionTemplate,
  useInterventionTemplates,
  useSuggestedTemplate,
  useAssignTemplateToTicket,
  InterventionStep,
} from "@/hooks/useInterventionTemplates";
import { cn } from "@/lib/utils";

interface InterventionGuideProps {
  ticketId: string;
  templateId?: string | null;
  machineModel?: string;
  machineBrand?: string;
  faultType?: string;
  onStepComplete?: (stepIndex: number, completed: boolean) => void;
}

export function InterventionGuide({
  ticketId,
  templateId,
  machineModel,
  machineBrand,
  faultType,
  onStepComplete,
}: InterventionGuideProps) {
  const [selectedTemplateId, setSelectedTemplateId] = useState<string | null>(templateId || null);
  const [completedSteps, setCompletedSteps] = useState<Set<number>>(new Set());
  const [activeStep, setActiveStep] = useState<number | null>(null);
  const [elapsedTime, setElapsedTime] = useState(0);
  const [isTimerRunning, setIsTimerRunning] = useState(false);
  const [expandedStep, setExpandedStep] = useState<number | null>(null);

  const { data: template, isLoading: templateLoading } = useInterventionTemplate(selectedTemplateId);
  const { data: templates } = useInterventionTemplates();
  const { data: suggestedTemplate } = useSuggestedTemplate(machineModel, machineBrand, faultType);
  const assignTemplate = useAssignTemplateToTicket();

  // Timer effect
  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (isTimerRunning) {
      interval = setInterval(() => {
        setElapsedTime((prev) => prev + 1);
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [isTimerRunning]);

  // Suggest template if none selected
  useEffect(() => {
    if (!selectedTemplateId && suggestedTemplate) {
      setSelectedTemplateId(suggestedTemplate.id);
    }
  }, [suggestedTemplate, selectedTemplateId]);

  const handleTemplateSelect = (id: string) => {
    setSelectedTemplateId(id);
    assignTemplate.mutate({ ticketId, templateId: id });
    setCompletedSteps(new Set());
    setActiveStep(null);
    setElapsedTime(0);
    setIsTimerRunning(false);
  };

  const handleStepToggle = (stepIndex: number) => {
    const newCompleted = new Set(completedSteps);
    if (newCompleted.has(stepIndex)) {
      newCompleted.delete(stepIndex);
    } else {
      newCompleted.add(stepIndex);
    }
    setCompletedSteps(newCompleted);
    onStepComplete?.(stepIndex, newCompleted.has(stepIndex));
  };

  const handleStartStep = (stepIndex: number) => {
    setActiveStep(stepIndex);
    setIsTimerRunning(true);
  };

  const formatTime = (seconds: number) => {
    const hrs = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;
    if (hrs > 0) {
      return `${hrs}:${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
    }
    return `${mins}:${String(secs).padStart(2, "0")}`;
  };

  const steps: InterventionStep[] = template?.steps || [];
  const progress = steps.length > 0 ? (completedSteps.size / steps.length) * 100 : 0;
  const totalEstimatedMinutes = steps.reduce((sum, s) => sum + (s.estimated_minutes || 0), 0);

  if (templateLoading && selectedTemplateId) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ClipboardList className="h-5 w-5" />
            Guida Intervento
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-16" />
            ))}
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ClipboardList className="h-5 w-5" />
            Guida Intervento
          </div>
          {template && (
            <Badge variant="outline">
              {completedSteps.size}/{steps.length} completati
            </Badge>
          )}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Template Selector */}
        <div className="space-y-2">
          <label className="text-sm font-medium">Template Intervento</label>
          <Select
            value={selectedTemplateId || ""}
            onValueChange={handleTemplateSelect}
          >
            <SelectTrigger>
              <SelectValue placeholder="Seleziona un template..." />
            </SelectTrigger>
            <SelectContent>
              {(templates || []).map((t) => (
                <SelectItem key={t.id} value={t.id}>
                  {t.name}
                  {t.machine_model && ` (${t.machine_model})`}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {suggestedTemplate && !selectedTemplateId && (
            <p className="text-xs text-muted-foreground">
              Suggerito: {suggestedTemplate.name}
            </p>
          )}
        </div>

        {template && (
          <>
            {/* Progress and Timer */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-sm">
                <span>Progresso</span>
                <span className="text-muted-foreground">
                  Stima: {totalEstimatedMinutes} min
                </span>
              </div>
              <Progress value={progress} className="h-2" />
            </div>

            {/* Timer Controls */}
            <div className="flex items-center justify-between p-3 bg-muted rounded-lg">
              <div className="flex items-center gap-2">
                <Clock className="h-4 w-4" />
                <span className="font-mono text-lg">{formatTime(elapsedTime)}</span>
              </div>
              <div className="flex items-center gap-1">
                <Button
                  size="icon"
                  variant="ghost"
                  onClick={() => setIsTimerRunning(!isTimerRunning)}
                >
                  {isTimerRunning ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                </Button>
                <Button
                  size="icon"
                  variant="ghost"
                  onClick={() => {
                    setElapsedTime(0);
                    setIsTimerRunning(false);
                  }}
                >
                  <RotateCcw className="h-4 w-4" />
                </Button>
              </div>
            </div>

            {/* Steps */}
            <ScrollArea className="h-[300px]">
              <div className="space-y-2">
                {steps.map((step, index) => {
                  const isCompleted = completedSteps.has(index);
                  const isActive = activeStep === index;
                  const isExpanded = expandedStep === index;

                  return (
                    <div
                      key={index}
                      className={cn(
                        "border rounded-lg transition-all",
                        isCompleted && "bg-green-50 dark:bg-green-950/20 border-green-200 dark:border-green-800",
                        isActive && !isCompleted && "ring-2 ring-primary"
                      )}
                    >
                      <div
                        className="flex items-center gap-3 p-3 cursor-pointer"
                        onClick={() => setExpandedStep(isExpanded ? null : index)}
                      >
                        <Checkbox
                          checked={isCompleted}
                          onCheckedChange={() => handleStepToggle(index)}
                          onClick={(e) => e.stopPropagation()}
                        />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <span
                              className={cn(
                                "font-medium text-sm",
                                isCompleted && "line-through text-muted-foreground"
                              )}
                            >
                              {step.order}. {step.title}
                            </span>
                            {isActive && !isCompleted && (
                              <Badge variant="default" className="text-xs">
                                In corso
                              </Badge>
                            )}
                          </div>
                          <p className="text-xs text-muted-foreground">
                            ~{step.estimated_minutes} min
                          </p>
                        </div>
                        <div className="flex items-center gap-1">
                          {!isCompleted && !isActive && (
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleStartStep(index);
                              }}
                            >
                              <Play className="h-3 w-3" />
                            </Button>
                          )}
                          {isExpanded ? (
                            <ChevronUp className="h-4 w-4 text-muted-foreground" />
                          ) : (
                            <ChevronDown className="h-4 w-4 text-muted-foreground" />
                          )}
                        </div>
                      </div>

                      {isExpanded && (
                        <div className="px-3 pb-3 pt-0">
                          <div className="pl-7 text-sm text-muted-foreground border-t pt-2">
                            {step.description}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </ScrollArea>

            {/* Required Parts */}
            {template.required_parts && template.required_parts.length > 0 && (
              <div className="space-y-2">
                <h4 className="text-sm font-medium flex items-center gap-2">
                  <Wrench className="h-4 w-4" />
                  Parti Necessarie
                </h4>
                <div className="flex flex-wrap gap-1">
                  {template.required_parts.map((part, i) => (
                    <Badge key={i} variant="secondary" className="text-xs">
                      {part}
                    </Badge>
                  ))}
                </div>
              </div>
            )}

            {/* Documentation Links */}
            {template.documentation_links && template.documentation_links.length > 0 && (
              <div className="space-y-2">
                <h4 className="text-sm font-medium flex items-center gap-2">
                  <FileText className="h-4 w-4" />
                  Documentazione
                </h4>
                <div className="space-y-1">
                  {template.documentation_links.map((link, i) => (
                    <a
                      key={i}
                      href={link}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-1 text-sm text-primary hover:underline"
                    >
                      <ExternalLink className="h-3 w-3" />
                      {link.split("/").pop() || link}
                    </a>
                  ))}
                </div>
              </div>
            )}

            {/* Completion */}
            {progress === 100 && (
              <div className="flex items-center gap-2 p-3 bg-green-50 dark:bg-green-950/30 rounded-lg text-green-700 dark:text-green-400">
                <CheckCircle className="h-5 w-5" />
                <span className="font-medium">Intervento completato!</span>
                <span className="text-sm">Tempo: {formatTime(elapsedTime)}</span>
              </div>
            )}
          </>
        )}

        {!template && !selectedTemplateId && (
          <div className="text-center py-6 text-muted-foreground">
            <ClipboardList className="h-8 w-8 mx-auto mb-2 opacity-50" />
            <p className="text-sm">Seleziona un template per iniziare</p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
