import { useState } from "react";
import { Loader2, Sparkles, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { TemplatePresetCard } from "./TemplatePresetCard";
import { TEMPLATE_PRESETS, type TemplatePreset } from "./templatePresets";
import type { PdfTemplate, PdfStyleConfig } from "@/types/pdfTemplate";
import { cn } from "@/lib/utils";
import { useCompanyContext } from "@/contexts/CompanyContext";
import { DEFAULT_STYLE_CONFIG } from "@/types/pdfTemplate";

interface CreateTemplateDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreateTemplate: (data: Partial<PdfTemplate>) => Promise<void>;
  isCreating: boolean;
}

type Step = 'select' | 'customize';

export function CreateTemplateDialog({ 
  open, 
  onOpenChange, 
  onCreateTemplate,
  isCreating 
}: CreateTemplateDialogProps) {
  const { currentCompany } = useCompanyContext();
  const [step, setStep] = useState<Step>('select');
  const [selectedPreset, setSelectedPreset] = useState<TemplatePreset | null>(null);
  const [templateName, setTemplateName] = useState("");
  const [templateDescription, setTemplateDescription] = useState("");

  // Get company branding
  const companyLogo = currentCompany?.logo_url || null;
  const companyPrimaryColor = currentCompany?.primary_color || DEFAULT_STYLE_CONFIG.primaryColor;
  const companySecondaryColor = currentCompany?.secondary_color || DEFAULT_STYLE_CONFIG.secondaryColor;

  const handleSelectPreset = (preset: TemplatePreset) => {
    setSelectedPreset(preset);
    setTemplateName(preset.name);
    setTemplateDescription(preset.description);
  };

  const handleNext = () => {
    if (selectedPreset) {
      setStep('customize');
    }
  };

  const handleBack = () => {
    setStep('select');
  };

  // Merge company branding into style config
  const getStyleConfigWithBranding = (presetStyle: PdfStyleConfig): PdfStyleConfig => {
    return {
      ...presetStyle,
      primaryColor: companyPrimaryColor,
      secondaryColor: companySecondaryColor,
    };
  };

  const handleCreate = async () => {
    if (!selectedPreset || !templateName.trim()) return;

    // Apply company branding to style config
    const brandedStyleConfig = getStyleConfigWithBranding(selectedPreset.styleConfig);

    // Apply company logo to header config
    const brandedHeaderConfig = {
      ...selectedPreset.headerConfig,
      showLogo: !!companyLogo, // Enable logo if company has one
    };

    await onCreateTemplate({
      name: templateName,
      description: templateDescription || null,
      template_type: selectedPreset.templateType,
      layout_config: {
        elements: selectedPreset.elements,
        pageSettings: selectedPreset.pageSettings,
      },
      style_config: brandedStyleConfig,
      header_config: brandedHeaderConfig,
      footer_config: selectedPreset.footerConfig,
    });

    // Reset state
    setStep('select');
    setSelectedPreset(null);
    setTemplateName("");
    setTemplateDescription("");
  };

  const handleOpenChange = (open: boolean) => {
    if (!open) {
      // Reset on close
      setStep('select');
      setSelectedPreset(null);
      setTemplateName("");
      setTemplateDescription("");
    }
    onOpenChange(open);
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className={cn(
        "transition-all duration-200",
        step === 'select' ? "max-w-3xl" : "max-w-md"
      )}>
        <DialogHeader>
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-lg bg-primary/10">
              <Sparkles className="h-5 w-5 text-primary" />
            </div>
            <div>
              <DialogTitle>
                {step === 'select' ? 'Scegli un Template' : 'Personalizza Template'}
              </DialogTitle>
              <DialogDescription>
                {step === 'select' 
                  ? 'Seleziona un template pre-configurato o inizia da zero' 
                  : 'Dai un nome al tuo nuovo template'}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        {step === 'select' ? (
          <>
            <ScrollArea className="max-h-[60vh]">
              <div className="grid grid-cols-2 gap-4 p-1">
                {TEMPLATE_PRESETS.map((preset) => (
                  <TemplatePresetCard
                    key={preset.id}
                    preset={preset}
                    isSelected={selectedPreset?.id === preset.id}
                    onSelect={() => handleSelectPreset(preset)}
                  />
                ))}
              </div>
            </ScrollArea>
            
            <DialogFooter className="mt-4">
              <Button variant="outline" onClick={() => handleOpenChange(false)}>
                Annulla
              </Button>
              <Button 
                onClick={handleNext} 
                disabled={!selectedPreset}
                className="gap-2"
              >
                Continua
                <ChevronRight className="h-4 w-4" />
              </Button>
            </DialogFooter>
          </>
        ) : (
          <>
            <div className="space-y-4 py-4">
              {/* Preview of selected template */}
              {selectedPreset && (
                <div className="p-3 rounded-lg bg-muted/50 border flex items-center gap-3">
                  <div className="w-12 h-12 rounded-lg bg-primary/10 flex items-center justify-center">
                    <Sparkles className="h-6 w-6 text-primary" />
                  </div>
                  <div className="flex-1">
                    <p className="font-medium text-sm">{selectedPreset.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {selectedPreset.elements.length > 0 
                        ? `${selectedPreset.elements.length} moduli preconfigurati`
                        : 'Template vuoto'}
                    </p>
                  </div>
                  <Button variant="ghost" size="sm" onClick={handleBack}>
                    Cambia
                  </Button>
                </div>
              )}

              <div className="space-y-2">
                <Label htmlFor="template-name">Nome Template *</Label>
                <Input
                  id="template-name"
                  value={templateName}
                  onChange={(e) => setTemplateName(e.target.value)}
                  placeholder="Es. Preventivo Standard"
                  className="h-11"
                />
              </div>
              
              <div className="space-y-2">
                <Label htmlFor="template-desc">Descrizione (opzionale)</Label>
                <Textarea
                  id="template-desc"
                  value={templateDescription}
                  onChange={(e) => setTemplateDescription(e.target.value)}
                  placeholder="Breve descrizione del template..."
                  rows={3}
                />
              </div>
            </div>

            <DialogFooter>
              <Button variant="outline" onClick={handleBack}>
                Indietro
              </Button>
              <Button 
                onClick={handleCreate}
                disabled={!templateName.trim() || isCreating}
                className="gap-2"
              >
                {isCreating && <Loader2 className="h-4 w-4 animate-spin" />}
                Crea Template
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
