import React, { useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { 
  BookOpen, 
  Check, 
  ImageIcon, 
  Loader2,
  ChevronDown,
  FileText
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import type { ExtractedImage } from '@/hooks/useModelManualsWithExtraction';

interface ManualImagesPickerProps {
  machineId?: string | null;
  modelId?: string | null;
  onSelectImages: (images: { url: string; name: string }[]) => void;
  disabled?: boolean;
}

interface ManualWithImages {
  id: string;
  file_name: string;
  manual_type: string;
  extracted_images: ExtractedImage[] | null;
}

export function ManualImagesPicker({
  machineId,
  modelId,
  onSelectImages,
  disabled = false,
}: ManualImagesPickerProps) {
  const [open, setOpen] = useState(false);
  const [selectedImages, setSelectedImages] = useState<Set<string>>(new Set());
  const [expandedManual, setExpandedManual] = useState<string | null>(null);

  // Fetch machine's model_id if we only have machineId
  const { data: machine } = useQuery({
    queryKey: ['machine-for-manuals', machineId],
    queryFn: async () => {
      if (!machineId) return null;
      const { data, error } = await supabase
        .from('machines')
        .select('model_id')
        .eq('id', machineId)
        .single();
      if (error) throw error;
      return data;
    },
    enabled: !!machineId && !modelId,
  });

  const effectiveModelId = modelId || machine?.model_id;

  // Fetch model manuals with extracted images
  const { data: modelManuals, isLoading: loadingModel } = useQuery({
    queryKey: ['model-manuals-images', effectiveModelId],
    queryFn: async () => {
      if (!effectiveModelId) return [];
      const { data, error } = await supabase
        .from('model_manuals')
        .select('id, file_name, manual_type, extracted_images')
        .eq('model_id', effectiveModelId)
        .not('extracted_images', 'is', null);
      if (error) throw error;
      return (data || []).filter(m => {
        const images = m.extracted_images as unknown as ExtractedImage[] | null;
        return images && images.length > 0;
      }).map(m => ({
        ...m,
        extracted_images: m.extracted_images as unknown as ExtractedImage[],
      })) as ManualWithImages[];
    },
    enabled: !!effectiveModelId,
  });

  // Fetch machine-specific manuals with extracted images
  const { data: machineManuals, isLoading: loadingMachine } = useQuery({
    queryKey: ['machine-manuals-images', machineId],
    queryFn: async () => {
      if (!machineId) return [];
      const { data, error } = await supabase
        .from('machine_manuals')
        .select('id, file_name, manual_type, extracted_images')
        .eq('machine_id', machineId)
        .not('extracted_images', 'is', null);
      if (error) throw error;
      return (data || []).filter(m => {
        const images = m.extracted_images as unknown as ExtractedImage[] | null;
        return images && images.length > 0;
      }).map(m => ({
        ...m,
        extracted_images: m.extracted_images as unknown as ExtractedImage[],
      })) as ManualWithImages[];
    },
    enabled: !!machineId,
  });

  const allManuals = [...(modelManuals || []), ...(machineManuals || [])];
  const totalImages = allManuals.reduce((acc, m) => acc + (m.extracted_images?.length || 0), 0);
  const isLoading = loadingModel || loadingMachine;
  const hasManuals = allManuals.length > 0;

  const toggleImage = (url: string) => {
    const newSelected = new Set(selectedImages);
    if (newSelected.has(url)) {
      newSelected.delete(url);
    } else {
      newSelected.add(url);
    }
    setSelectedImages(newSelected);
  };

  const handleConfirm = () => {
    const images: { url: string; name: string }[] = [];
    allManuals.forEach(manual => {
      manual.extracted_images?.forEach(img => {
        if (selectedImages.has(img.url)) {
          images.push({ url: img.url, name: img.name });
        }
      });
    });
    onSelectImages(images);
    setSelectedImages(new Set());
    setOpen(false);
  };

  const handleOpen = () => {
    if (!hasManuals && !isLoading) return;
    setOpen(true);
    // Auto-expand first manual
    if (allManuals.length > 0 && !expandedManual) {
      setExpandedManual(allManuals[0].id);
    }
  };

  const getManualTypeLabel = (type: string) => {
    const labels: Record<string, string> = {
      user: 'Manuale Utente',
      service: 'Manuale Servizio',
      parts: 'Catalogo Ricambi',
      installation: 'Guida Installazione',
      general: 'Generale',
    };
    return labels[type] || type;
  };

  if (!machineId && !modelId) {
    return null;
  }

  return (
    <>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className={cn(
              "h-9 w-9 text-muted-foreground hover:text-foreground",
              hasManuals && "text-primary hover:text-primary"
            )}
            onClick={handleOpen}
            disabled={disabled || isLoading || !hasManuals}
            title="Immagini dal manuale"
          >
            {isLoading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <BookOpen className="h-4 w-4" />
            )}
          </Button>
        </TooltipTrigger>
        <TooltipContent>
          {isLoading 
            ? 'Caricamento manuali...'
            : hasManuals 
              ? `Immagini dal manuale (${totalImages})` 
              : 'Nessuna immagine estratta'}
        </TooltipContent>
      </Tooltip>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-3xl max-h-[85vh]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <BookOpen className="h-5 w-5" />
              Seleziona Immagini dal Manuale
            </DialogTitle>
            <DialogDescription>
              Scegli le immagini da inviare al cliente
            </DialogDescription>
          </DialogHeader>

          <ScrollArea className="max-h-[60vh] pr-4">
            <div className="space-y-4">
              {allManuals.map((manual) => (
                <div key={manual.id} className="border rounded-lg overflow-hidden">
                  {/* Manual Header */}
                  <button
                    className="w-full flex items-center justify-between p-3 bg-muted/50 hover:bg-muted transition-colors"
                    onClick={() => setExpandedManual(
                      expandedManual === manual.id ? null : manual.id
                    )}
                  >
                    <div className="flex items-center gap-2">
                      <FileText className="h-4 w-4 text-muted-foreground" />
                      <span className="font-medium text-sm truncate max-w-[300px]">
                        {manual.file_name}
                      </span>
                      <Badge variant="secondary" className="text-xs">
                        {getManualTypeLabel(manual.manual_type)}
                      </Badge>
                      <Badge variant="outline" className="text-xs">
                        {manual.extracted_images?.length || 0} immagini
                      </Badge>
                    </div>
                    <ChevronDown 
                      className={cn(
                        "h-4 w-4 transition-transform",
                        expandedManual === manual.id && "rotate-180"
                      )}
                    />
                  </button>

                  {/* Images Grid */}
                  {expandedManual === manual.id && (
                    <div className="p-3 grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-2">
                      {manual.extracted_images?.map((image) => {
                        const isSelected = selectedImages.has(image.url);
                        return (
                          <div
                            key={image.path}
                            className={cn(
                              "relative aspect-square rounded-lg overflow-hidden cursor-pointer border-2 transition-all",
                              isSelected 
                                ? "border-primary ring-2 ring-primary/30" 
                                : "border-transparent hover:border-muted-foreground/30"
                            )}
                            onClick={() => toggleImage(image.url)}
                          >
                            <img
                              src={image.url}
                              alt={image.name}
                              className="w-full h-full object-cover"
                              loading="lazy"
                              onError={(e) => {
                                e.currentTarget.src = 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100"><rect fill="%23f1f5f9" width="100" height="100"/><text x="50%" y="50%" dominant-baseline="middle" text-anchor="middle" fill="%2394a3b8" font-size="10">Errore</text></svg>';
                              }}
                            />
                            
                            {/* Selection indicator */}
                            {isSelected && (
                              <div className="absolute top-1 right-1 h-5 w-5 bg-primary rounded-full flex items-center justify-center">
                                <Check className="h-3 w-3 text-primary-foreground" />
                              </div>
                            )}

                            {/* Image name tooltip on hover */}
                            <div className="absolute inset-x-0 bottom-0 p-1 bg-gradient-to-t from-black/60 to-transparent opacity-0 hover:opacity-100 transition-opacity">
                              <p className="text-[10px] text-white truncate">
                                {image.name}
                              </p>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </ScrollArea>

          {/* Footer */}
          <div className="flex items-center justify-between pt-4 border-t">
            <p className="text-sm text-muted-foreground">
              {selectedImages.size > 0 
                ? `${selectedImages.size} immagini selezionate`
                : 'Nessuna immagine selezionata'}
            </p>
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => setOpen(false)}>
                Annulla
              </Button>
              <Button 
                onClick={handleConfirm}
                disabled={selectedImages.size === 0}
                className="gap-2"
              >
                <ImageIcon className="h-4 w-4" />
                Allega {selectedImages.size > 0 && `(${selectedImages.size})`}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
