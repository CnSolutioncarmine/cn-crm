import { useState, useRef, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { 
  Plus, 
  Image, 
  Trash2, 
  Upload,
  Eye,
  FileImage,
  FileText,
  Loader2,
  GripVertical
} from "lucide-react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

interface ExplodedView {
  id: string;
  model_id: string;
  company_id: string;
  title: string;
  description: string | null;
  file_name: string;
  file_path: string;
  file_type: string | null;
  file_size: number | null;
  display_order: number;
  created_at: string;
}

interface ModelExplodedViewsTabProps {
  modelId: string;
  companyId: string;
}

export function ModelExplodedViewsTab({ modelId, companyId }: ModelExplodedViewsTabProps) {
  const queryClient = useQueryClient();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [viewingImage, setViewingImage] = useState<ExplodedView | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Fetch exploded views
  const { data: explodedViews, isLoading } = useQuery({
    queryKey: ["model-exploded-views", modelId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("model_exploded_views")
        .select("*")
        .eq("model_id", modelId)
        .order("display_order");
      
      if (error) throw error;
      return data as ExplodedView[];
    },
  });

  // Add mutation
  const addMutation = useMutation({
    mutationFn: async (data: Omit<ExplodedView, "id" | "created_at" | "updated_at">) => {
      const { data: result, error } = await supabase
        .from("model_exploded_views")
        .insert(data)
        .select()
        .single();
      if (error) throw error;
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["model-exploded-views", modelId] });
      toast.success("Esploso aggiunto con successo");
    },
    onError: (error: Error) => {
      toast.error("Errore: " + error.message);
    },
  });

  // Delete mutation
  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from("model_exploded_views")
        .delete()
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["model-exploded-views", modelId] });
      toast.success("Esploso eliminato");
    },
    onError: (error: Error) => {
      toast.error("Errore: " + error.message);
    },
  });

  const formatFileSize = (bytes: number | null) => {
    if (!bytes) return "-";
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const allowedTypes = ["image/jpeg", "image/png", "image/webp", "application/pdf"];
    if (!allowedTypes.includes(file.type)) {
      toast.error("Tipo file non supportato. Usa JPG, PNG, WebP o PDF.");
      return;
    }

    if (file.size > 20 * 1024 * 1024) {
      toast.error("File troppo grande. Massimo 20MB.");
      return;
    }

    setSelectedFile(file);
    
    // Generate preview for images
    if (file.type.startsWith("image/")) {
      const url = URL.createObjectURL(file);
      setPreviewUrl(url);
    } else {
      setPreviewUrl(null);
    }
  };

  const handleUpload = async () => {
    if (!selectedFile || !title.trim()) return;

    setIsUploading(true);
    try {
      const filePath = `exploded-views/${modelId}/${Date.now()}_${selectedFile.name}`;
      const { error: uploadError } = await supabase.storage
        .from("model-documents")
        .upload(filePath, selectedFile);

      if (uploadError) throw uploadError;

      await addMutation.mutateAsync({
        model_id: modelId,
        company_id: companyId,
        title: title.trim(),
        description: description.trim() || null,
        file_name: selectedFile.name,
        file_path: filePath,
        file_type: selectedFile.type.startsWith("image/") ? "image" : "pdf",
        file_size: selectedFile.size,
        display_order: (explodedViews?.length || 0) + 1,
      });

      handleCloseDialog();
    } catch (error: any) {
      toast.error("Errore upload: " + error.message);
    } finally {
      setIsUploading(false);
    }
  };

  const handleDelete = async (view: ExplodedView) => {
    if (!confirm(`Eliminare "${view.title}"?`)) return;
    
    // Delete file from storage
    await supabase.storage.from("model-documents").remove([view.file_path]);
    await deleteMutation.mutateAsync(view.id);
  };

  const handleView = async (view: ExplodedView) => {
    if (view.file_type === "pdf") {
      // Download and open PDF
      const { data } = await supabase.storage
        .from("model-documents")
        .createSignedUrl(view.file_path, 3600);
      
      if (data?.signedUrl) {
        window.open(data.signedUrl, "_blank");
      }
    } else {
      setViewingImage(view);
    }
  };

  const handleCloseDialog = () => {
    setIsDialogOpen(false);
    setSelectedFile(null);
    setTitle("");
    setDescription("");
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const getImageUrl = async (filePath: string): Promise<string | null> => {
    const { data } = await supabase.storage
      .from("model-documents")
      .createSignedUrl(filePath, 3600);
    return data?.signedUrl || null;
  };

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <Skeleton className="h-6 w-48" />
          <Skeleton className="h-4 w-64" />
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
            {[1, 2, 3, 4].map(i => (
              <Skeleton key={i} className="aspect-square rounded-lg" />
            ))}
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <>
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <FileImage className="w-5 h-5" />
              Esplosi e Schemi
            </CardTitle>
            <CardDescription>
              Immagini e PDF degli esplosi per i tecnici
            </CardDescription>
          </div>
          <Button onClick={() => setIsDialogOpen(true)}>
            <Plus className="w-4 h-4 mr-2" />
            Aggiungi Esploso
          </Button>
        </CardHeader>
        <CardContent>
          {!explodedViews?.length ? (
            <div className="text-center py-12">
              <FileImage className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
              <h3 className="text-lg font-medium mb-2">Nessun esploso caricato</h3>
              <p className="text-muted-foreground mb-4">
                Carica immagini o PDF degli esplosi per i tecnici
              </p>
              <Button variant="outline" onClick={() => setIsDialogOpen(true)}>
                <Upload className="w-4 h-4 mr-2" />
                Carica Primo Esploso
              </Button>
            </div>
          ) : (
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
              {explodedViews.map((view) => (
                <ExplodedViewCard
                  key={view.id}
                  view={view}
                  onView={() => handleView(view)}
                  onDelete={() => handleDelete(view)}
                  getImageUrl={getImageUrl}
                />
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Upload Dialog */}
      <Dialog open={isDialogOpen} onOpenChange={handleCloseDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Aggiungi Esploso</DialogTitle>
          </DialogHeader>

          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>Titolo *</Label>
              <Input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="es. Esploso Unità Fusore"
              />
            </div>

            <div className="space-y-2">
              <Label>Descrizione</Label>
              <Input
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Descrizione opzionale"
              />
            </div>

            <div className="space-y-2">
              <Label>File (Immagine o PDF)</Label>
              <Input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,application/pdf"
                onChange={handleFileSelect}
              />
              {selectedFile && (
                <p className="text-sm text-muted-foreground">
                  {selectedFile.name} ({formatFileSize(selectedFile.size)})
                </p>
              )}
            </div>

            {previewUrl && (
              <div className="border rounded-lg overflow-hidden">
                <img
                  src={previewUrl}
                  alt="Preview"
                  className="w-full h-48 object-contain bg-muted"
                />
              </div>
            )}
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={handleCloseDialog}>
              Annulla
            </Button>
            <Button
              onClick={handleUpload}
              disabled={!selectedFile || !title.trim() || isUploading}
            >
              {isUploading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Carica
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Image Viewer */}
      {viewingImage && (
        <Dialog open={!!viewingImage} onOpenChange={() => setViewingImage(null)}>
          <DialogContent className="max-w-4xl">
            <DialogHeader>
              <DialogTitle>{viewingImage.title}</DialogTitle>
            </DialogHeader>
            <ImageViewer view={viewingImage} getImageUrl={getImageUrl} />
          </DialogContent>
        </Dialog>
      )}
    </>
  );
}

// Sub-component for exploded view card
function ExplodedViewCard({
  view,
  onView,
  onDelete,
  getImageUrl,
}: {
  view: ExplodedView;
  onView: () => void;
  onDelete: () => void;
  getImageUrl: (path: string) => Promise<string | null>;
}) {
  const [imageUrl, setImageUrl] = useState<string | null>(null);

  useEffect(() => {
    if (view.file_type === "image") {
      getImageUrl(view.file_path).then(setImageUrl);
    }
  }, [view.file_path, view.file_type, getImageUrl]);

  return (
    <div className="group relative border rounded-lg overflow-hidden bg-muted/30 hover:shadow-md transition-shadow">
      <div 
        className="aspect-square flex items-center justify-center cursor-pointer"
        onClick={onView}
      >
        {view.file_type === "image" && imageUrl ? (
          <img
            src={imageUrl}
            alt={view.title}
            className="w-full h-full object-contain"
          />
        ) : (
          <div className="flex flex-col items-center text-muted-foreground">
            {view.file_type === "pdf" ? (
              <FileText className="w-12 h-12" />
            ) : (
              <Image className="w-12 h-12" />
            )}
            <span className="text-xs mt-2">
              {view.file_type === "pdf" ? "PDF" : "Immagine"}
            </span>
          </div>
        )}
      </div>

      {/* Overlay on hover */}
      <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
        <Button size="icon" variant="secondary" onClick={onView}>
          <Eye className="h-4 w-4" />
        </Button>
        <Button size="icon" variant="destructive" onClick={onDelete}>
          <Trash2 className="h-4 w-4" />
        </Button>
      </div>

      <div className="p-2 border-t">
        <p className="text-sm font-medium truncate">{view.title}</p>
        {view.description && (
          <p className="text-xs text-muted-foreground truncate">{view.description}</p>
        )}
      </div>
    </div>
  );
}

// Image viewer component
function ImageViewer({
  view,
  getImageUrl,
}: {
  view: ExplodedView;
  getImageUrl: (path: string) => Promise<string | null>;
}) {
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getImageUrl(view.file_path).then((url) => {
      setImageUrl(url);
      setLoading(false);
    });
  }, [view.file_path, getImageUrl]);

  if (loading) {
    return (
      <div className="h-96 flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="max-h-[70vh] overflow-auto">
      {imageUrl ? (
        <img
          src={imageUrl}
          alt={view.title}
          className="w-full object-contain"
        />
      ) : (
        <div className="h-96 flex items-center justify-center text-muted-foreground">
          Impossibile caricare l'immagine
        </div>
      )}
    </div>
  );
}
