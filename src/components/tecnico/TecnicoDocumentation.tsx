import { useState } from "react";
import { Camera, PenTool, FileText, ChevronLeft, ChevronRight, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { TecnicoPhotoCapture } from "./TecnicoPhotoCapture";
import { TecnicoSignaturePad } from "./TecnicoSignaturePad";
import { TecnicoReportGenerator } from "./TecnicoReportGenerator";
import { useTicketPhotos, useTicketSignatures, useTicketReports } from "@/hooks/useTecnicoDocumentation";
import { cn } from "@/lib/utils";

interface TecnicoDocumentationProps {
  ticketId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onComplete?: () => void;
}

type Step = 'photos' | 'signature' | 'report';

const steps: { id: Step; label: string; icon: React.ElementType }[] = [
  { id: 'photos', label: 'Foto', icon: Camera },
  { id: 'signature', label: 'Firma', icon: PenTool },
  { id: 'report', label: 'Report', icon: FileText },
];

export function TecnicoDocumentation({ 
  ticketId, 
  open, 
  onOpenChange,
  onComplete 
}: TecnicoDocumentationProps) {
  const [currentStep, setCurrentStep] = useState<Step>('photos');

  const { data: photos = [] } = useTicketPhotos(ticketId);
  const { data: signatures = [] } = useTicketSignatures(ticketId);
  const { data: reports = [] } = useTicketReports(ticketId);

  const currentStepIndex = steps.findIndex(s => s.id === currentStep);

  const getStepStatus = (step: Step): 'completed' | 'current' | 'pending' => {
    const stepIndex = steps.findIndex(s => s.id === step);
    if (stepIndex < currentStepIndex) return 'completed';
    if (stepIndex === currentStepIndex) return 'current';
    return 'pending';
  };

  const getStepCount = (step: Step): number => {
    switch (step) {
      case 'photos': return photos.length;
      case 'signature': return signatures.length;
      case 'report': return reports.length;
      default: return 0;
    }
  };

  const handleNext = () => {
    const nextIndex = currentStepIndex + 1;
    if (nextIndex < steps.length) {
      setCurrentStep(steps[nextIndex].id);
    }
  };

  const handlePrevious = () => {
    const prevIndex = currentStepIndex - 1;
    if (prevIndex >= 0) {
      setCurrentStep(steps[prevIndex].id);
    }
  };

  const handleComplete = () => {
    onOpenChange(false);
    onComplete?.();
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto p-0">
        <DialogHeader className="p-4 pb-0">
          <DialogTitle>Documentazione Intervento</DialogTitle>
        </DialogHeader>

        {/* Step Indicator */}
        <div className="px-4">
          <div className="flex items-center justify-between">
            {steps.map((step, index) => {
              const status = getStepStatus(step.id);
              const count = getStepCount(step.id);
              const Icon = step.icon;

              return (
                <div key={step.id} className="flex items-center flex-1">
                  <button
                    onClick={() => setCurrentStep(step.id)}
                    className={cn(
                      "flex flex-col items-center gap-1 p-2 rounded-lg transition-colors flex-1",
                      status === 'current' && "bg-primary/10",
                      status !== 'current' && "hover:bg-muted"
                    )}
                  >
                    <div className={cn(
                      "w-10 h-10 rounded-full flex items-center justify-center relative",
                      status === 'completed' && "bg-green-100 text-green-600",
                      status === 'current' && "bg-primary text-primary-foreground",
                      status === 'pending' && "bg-muted text-muted-foreground"
                    )}>
                      {status === 'completed' ? (
                        <Check className="h-5 w-5" />
                      ) : (
                        <Icon className="h-5 w-5" />
                      )}
                      {count > 0 && (
                        <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 bg-primary text-primary-foreground text-[10px] font-bold rounded-full flex items-center justify-center">
                          {count}
                        </span>
                      )}
                    </div>
                    <span className={cn(
                      "text-xs font-medium",
                      status === 'current' && "text-primary",
                      status === 'pending' && "text-muted-foreground"
                    )}>
                      {step.label}
                    </span>
                  </button>
                  {index < steps.length - 1 && (
                    <div className={cn(
                      "h-0.5 w-4 mx-1",
                      getStepStatus(steps[index + 1].id) !== 'pending' ? "bg-primary" : "bg-muted"
                    )} />
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Step Content */}
        <div className="p-4 pt-2">
          {currentStep === 'photos' && (
            <TecnicoPhotoCapture 
              ticketId={ticketId} 
              onComplete={handleNext}
            />
          )}
          {currentStep === 'signature' && (
            <TecnicoSignaturePad 
              ticketId={ticketId}
              onComplete={handleNext}
            />
          )}
          {currentStep === 'report' && (
            <TecnicoReportGenerator 
              ticketId={ticketId}
              onComplete={handleComplete}
            />
          )}
        </div>

        {/* Navigation */}
        <div className="flex items-center justify-between p-4 pt-0 border-t mt-2">
          <Button
            variant="outline"
            onClick={handlePrevious}
            disabled={currentStepIndex === 0}
          >
            <ChevronLeft className="h-4 w-4 mr-1" />
            Indietro
          </Button>

          <div className="text-sm text-muted-foreground">
            {currentStepIndex + 1} di {steps.length}
          </div>

          {currentStepIndex < steps.length - 1 ? (
            <Button onClick={handleNext}>
              Avanti
              <ChevronRight className="h-4 w-4 ml-1" />
            </Button>
          ) : (
            <Button onClick={handleComplete}>
              Completa
              <Check className="h-4 w-4 ml-1" />
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
