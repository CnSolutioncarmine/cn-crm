import { useState, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useUpdateMachineModel } from "@/hooks/useMachineModels";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { Camera, Trash2, Upload, Loader2 } from "lucide-react";

interface ModelImageUploadProps {
  modelId: string;
  companyId: string;
  currentImageUrl: string | null;
  /** Compact mode for the header icon */
  compact?: boolean;
}

export function ModelImageUpload({ modelId, companyId, currentImageUrl, compact }: ModelImageUploadProps) {
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const updateModel = useUpdateMachineModel();

  const handleUpload = async (file: File) => {
    if (!file.type.startsWith("image/")) {
      toast.error("Seleziona un file immagine valido");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error("L'immagine non può superare i 5MB");
      return;
    }

    setUploading(true);
    try {
      const ext = file.name.split(".").pop() || "jpg";
      const filePath = `${companyId}/${modelId}.${ext}`;

      // Remove old file if exists
      if (currentImageUrl) {
        const oldPath = currentImageUrl.split("/model-images/")[1];
        if (oldPath) {
          await supabase.storage.from("model-images").remove([oldPath]);
        }
      }

      const { error: uploadError } = await supabase.storage
        .from("model-images")
        .upload(filePath, file, { cacheControl: "3600", upsert: true });

      if (uploadError) throw uploadError;

      const { data: { publicUrl } } = supabase.storage
        .from("model-images")
        .getPublicUrl(filePath);

      await updateModel.mutateAsync({
        id: modelId,
        data: { image_url: publicUrl },
      });

      toast.success("Immagine caricata con successo");
    } catch (err: any) {
      toast.error("Errore nel caricamento: " + err.message);
    } finally {
      setUploading(false);
    }
  };

  const handleRemove = async () => {
    if (!currentImageUrl) return;
    setUploading(true);
    try {
      const oldPath = currentImageUrl.split("/model-images/")[1];
      if (oldPath) {
        await supabase.storage.from("model-images").remove([oldPath]);
      }
      await updateModel.mutateAsync({
        id: modelId,
        data: { image_url: null },
      });
      toast.success("Immagine rimossa");
    } catch (err: any) {
      toast.error("Errore nella rimozione: " + err.message);
    } finally {
      setUploading(false);
    }
  };

  const onFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) handleUpload(file);
    e.target.value = "";
  };

  // Compact mode: clickable image/icon for header
  if (compact) {
    return (
      <>
        <input ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={onFileChange} />
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          disabled={uploading}
          className="relative h-16 w-16 rounded-2xl overflow-hidden shadow-lg group cursor-pointer border-0 bg-gradient-to-br from-primary to-primary/60 flex items-center justify-center"
        >
          {uploading ? (
            <Loader2 className="w-6 h-6 text-primary-foreground animate-spin" />
          ) : currentImageUrl ? (
            <>
              <img src={currentImageUrl} alt="Modello" className="h-full w-full object-cover" />
              <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                <Camera className="w-5 h-5 text-white" />
              </div>
            </>
          ) : (
            <>
              <Camera className="w-7 h-7 text-primary-foreground opacity-60" />
              <div className="absolute inset-0 bg-black/20 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                <Upload className="w-5 h-5 text-white" />
              </div>
            </>
          )}
        </button>
      </>
    );
  }

  // Full mode: for general tab
  return (
    <div className="space-y-3">
      <input ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={onFileChange} />
      
      <div className="flex items-start gap-4">
        <div
          onClick={() => fileInputRef.current?.click()}
          className="relative h-32 w-32 rounded-xl overflow-hidden border-2 border-dashed border-muted-foreground/30 hover:border-primary/50 cursor-pointer transition-colors flex items-center justify-center bg-muted/30 group"
        >
          {uploading ? (
            <Loader2 className="w-8 h-8 text-muted-foreground animate-spin" />
          ) : currentImageUrl ? (
            <>
              <img src={currentImageUrl} alt="Modello" className="h-full w-full object-cover" />
              <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                <Camera className="w-6 h-6 text-white" />
              </div>
            </>
          ) : (
            <div className="flex flex-col items-center gap-1 text-muted-foreground">
              <Upload className="w-6 h-6" />
              <span className="text-xs">Carica foto</span>
            </div>
          )}
        </div>

        {currentImageUrl && (
          <Button variant="outline" size="sm" onClick={handleRemove} disabled={uploading}>
            <Trash2 className="w-4 h-4 mr-1" />
            Rimuovi
          </Button>
        )}
      </div>
    </div>
  );
}
