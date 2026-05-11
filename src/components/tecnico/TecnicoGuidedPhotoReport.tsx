import { SignedImage } from "@/components/ui/SignedImage";
import { useState, useRef } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Progress } from "@/components/ui/progress";
import { Camera, CheckCircle2, ChevronRight, Image as ImageIcon, Loader2, BookOpen } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { useQuery } from "@tanstack/react-query";
import { compressImage } from "@/utils/imageCompression";
import { syncTicketPhotoToMachine } from "@/lib/ticketPhotoSync";

interface PhotoStep {
  label: string;
  description: string;
  required: boolean;
  icon?: string;
}

interface TecnicoGuidedPhotoReportProps {
  sessionId: string;
  interventionType?: string;
  companyId?: string;
  ticketId?: string;
}

export function TecnicoGuidedPhotoReport({ sessionId, interventionType, companyId, ticketId }: TecnicoGuidedPhotoReportProps) {
  const [currentStep, setCurrentStep] = useState(0);
  const [completedSteps, setCompletedSteps] = useState<Record<number, { photoUrl: string; notes: string }>>({});
  const [isUploading, setIsUploading] = useState(false);
  const [stepNotes, setStepNotes] = useState("");
  const [isOpen, setIsOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();

  // Fetch template for this intervention type
  const { data: template } = useQuery({
    queryKey: ['photo_report_template', interventionType, companyId],
    queryFn: async () => {
      let query = supabase
        .from('photo_report_templates')
        .select('*')
        .eq('is_active', true);

      if (interventionType) {
        query = query.eq('intervention_type', interventionType);
      }
      if (companyId) {
        query = query.or(`company_id.eq.${companyId},company_id.is.null`);
      }

      const { data, error } = await query.order('created_at', { ascending: false }).limit(1).maybeSingle();
      if (error) throw error;
      return data;
    },
    enabled: !!interventionType || !!companyId,
  });

  if (!template) return null;

  const steps: PhotoStep[] = (template.steps as any) || [];
  if (steps.length === 0) return null;

  const progress = (Object.keys(completedSteps).length / steps.length) * 100;
  const currentStepData = steps[currentStep];
  const isStepCompleted = !!completedSteps[currentStep];

  const handleCapture = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setIsUploading(true);
    try {
      const compressed = await compressImage(file, { maxWidth: 1920, maxHeight: 1920, quality: 0.8, outputFormat: 'image/jpeg' });
      const timestamp = Date.now();
      const filename = `guided-reports/${sessionId}/${currentStep}-${timestamp}.jpg`;

      const { uploadAndGetSignedUrl } = await import('@/lib/storageSignedUrl');
      const photoUrl = await uploadAndGetSignedUrl(
        'intervention-photos',
        filename,
        compressed,
        { contentType: 'image/jpeg' }
      );

      // Save entry to DB
      await supabase.from('photo_report_entries').insert({
        session_id: sessionId,
        template_id: template.id,
        step_index: currentStep,
        step_label: currentStepData.label,
        photo_url: photoUrl,
        notes: stepNotes || null,
      });

      if (ticketId) {
        void syncTicketPhotoToMachine({
          ticketId,
          photoUrl,
          photoType: `guided:${currentStepData.label || currentStep}`,
          description: stepNotes || undefined,
        });
      }

      setCompletedSteps(prev => ({
        ...prev,
        [currentStep]: { photoUrl, notes: stepNotes },
      }));

      setStepNotes("");

      // Auto-advance to next incomplete step
      if (currentStep < steps.length - 1) {
        const nextIncomplete = steps.findIndex((_, i) => i > currentStep && !completedSteps[i]);
        if (nextIncomplete !== -1) setCurrentStep(nextIncomplete);
        else setCurrentStep(currentStep + 1);
      }

      toast({ title: "Foto salvata", description: `Step ${currentStep + 1}/${steps.length} completato` });
    } catch (err: any) {
      toast({ title: "Errore upload", description: err.message, variant: "destructive" });
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  if (!isOpen) {
    return (
      <Button variant="outline" className="w-full" onClick={() => setIsOpen(true)}>
        <BookOpen className="h-4 w-4 mr-2" />
        Report Fotografico Guidato ({Object.keys(completedSteps).length}/{steps.length})
      </Button>
    );
  }

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base flex items-center justify-between">
          <span className="flex items-center gap-2">
            <BookOpen className="h-4 w-4" />
            {template.name}
          </span>
          <Badge variant="outline">{Object.keys(completedSteps).length}/{steps.length}</Badge>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <Progress value={progress} className="h-2" />

        {/* Step navigation */}
        <div className="flex gap-1 overflow-x-auto pb-1">
          {steps.map((step, i) => (
            <Button
              key={i}
              size="sm"
              variant={i === currentStep ? "default" : completedSteps[i] ? "secondary" : "outline"}
              className="flex-shrink-0 h-8 text-xs"
              onClick={() => setCurrentStep(i)}
            >
              {completedSteps[i] ? <CheckCircle2 className="h-3 w-3 mr-1" /> : null}
              {i + 1}
            </Button>
          ))}
        </div>

        {/* Current step */}
        {currentStepData && (
          <div className="space-y-3">
            <div className="text-center p-4 bg-muted/50 rounded-lg">
              <p className="font-medium text-sm">
                Foto {currentStep + 1}/{steps.length}: {currentStepData.label}
              </p>
              <p className="text-xs text-muted-foreground mt-1">{currentStepData.description}</p>
              {currentStepData.required && (
                <Badge variant="destructive" className="mt-2 text-xs">Obbligatoria</Badge>
              )}
            </div>

            {/* Preview if completed */}
            {isStepCompleted && (
              <div className="relative aspect-video rounded-lg overflow-hidden">
                <SignedImage src={completedSteps[currentStep].photoUrl} alt={currentStepData.label} className="w-full h-full object-cover" />
                <Badge className="absolute top-2 right-2 bg-green-600">✓ Completata</Badge>
              </div>
            )}

            {/* Notes */}
            <Textarea
              placeholder="Note per questa foto (opzionale)..."
              value={stepNotes}
              onChange={(e) => setStepNotes(e.target.value)}
              rows={2}
              className="text-sm"
            />

            {/* Capture button */}
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              className="hidden"
              onChange={handleCapture}
            />
            <Button
              className="w-full h-12"
              onClick={() => fileInputRef.current?.click()}
              disabled={isUploading}
            >
              {isUploading ? (
                <Loader2 className="h-5 w-5 animate-spin mr-2" />
              ) : (
                <Camera className="h-5 w-5 mr-2" />
              )}
              {isStepCompleted ? "Ripeti Foto" : "Scatta Foto"}
            </Button>
          </div>
        )}

        <Button variant="ghost" size="sm" className="w-full" onClick={() => setIsOpen(false)}>
          Chiudi report guidato
        </Button>
      </CardContent>
    </Card>
  );
}
