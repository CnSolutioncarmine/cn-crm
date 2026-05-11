import { SignedImage } from "@/components/ui/SignedImage";
import { useRef, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  ImageIcon,
  FileText,
  Video,
  Upload,
  ZoomIn,
  Download,
  Trash2,
  Loader2,
  ExternalLink,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useCompanyContext } from "@/contexts/CompanyContext";
import { compressImage } from "@/utils/imageCompression";
import { toast } from "sonner";
import { format } from "date-fns";
import { it } from "date-fns/locale";
import { Link } from "react-router-dom";

interface MediaItem {
  id: string;
  type: "image";
  url: string;
  name: string;
  uploadedAt: string;
  ticket_id: string | null;
  ticket_number?: string | null;
  description?: string | null;
}

interface MachineMediaGalleryProps {
  machineId: string;
  machineName: string;
  className?: string;
}

export function MachineMediaGallery({ machineId, machineName, className = "" }: MachineMediaGalleryProps) {
  const { currentCompany } = useCompanyContext();
  const queryClient = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [selectedMedia, setSelectedMedia] = useState<MediaItem | null>(null);
  const [filter, setFilter] = useState<"all" | "image" | "document" | "video">("all");
  const [isUploading, setIsUploading] = useState(false);

  const { data: media = [], isLoading } = useQuery({
    queryKey: ["machine-media", machineId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("ticket_photos")
        .select("id, photo_url, photo_type, taken_at, description, ticket_id, ticket:tickets(ticket_number)")
        .eq("machine_id", machineId)
        .order("taken_at", { ascending: false });
      if (error) throw error;
      return (data || []).map((row: any) => ({
        id: row.id,
        type: "image" as const,
        url: row.photo_url,
        name: row.photo_type || "Foto",
        uploadedAt: row.taken_at,
        ticket_id: row.ticket_id,
        ticket_number: row.ticket?.ticket_number || null,
        description: row.description,
      })) as MediaItem[];
    },
    enabled: !!machineId,
  });

  const uploadMutation = useMutation({
    mutationFn: async (file: File) => {
      const compressed = await compressImage(file, {
        maxWidth: 1920,
        maxHeight: 1920,
        quality: 0.8,
        outputFormat: "image/jpeg",
      });
      const path = `manual/${machineId}/${Date.now()}_${Math.random().toString(36).slice(2, 8)}.jpg`;
      const { uploadAndGetSignedUrl } = await import("@/lib/storageSignedUrl");
      const signedUrl = await uploadAndGetSignedUrl("intervention-photos", path, compressed, {
        contentType: "image/jpeg",
      });

      const { error } = await supabase.from("ticket_photos").insert({
        machine_id: machineId,
        company_id: currentCompany?.id,
        photo_url: signedUrl,
        photo_type: "manual",
        taken_at: new Date().toISOString(),
      } as any);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Foto caricata");
      queryClient.invalidateQueries({ queryKey: ["machine-media", machineId] });
    },
    onError: (e: any) => toast.error(`Upload fallito: ${e.message}`),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("ticket_photos").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Foto eliminata");
      setSelectedMedia(null);
      queryClient.invalidateQueries({ queryKey: ["machine-media", machineId] });
    },
    onError: (e: any) => toast.error(`Eliminazione fallita: ${e.message}`),
  });

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    setIsUploading(true);
    try {
      for (const f of files) {
        await uploadMutation.mutateAsync(f);
      }
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const filteredMedia = filter === "all" ? media : media.filter((m) => m.type === filter);

  const getIcon = (type: MediaItem["type"]) => {
    switch (type) {
      case "image":
      default:
        return <ImageIcon className="h-8 w-8" />;
    }
  };

  const formatDate = (iso: string) => {
    try {
      return format(new Date(iso), "d MMM yyyy HH:mm", { locale: it });
    } catch {
      return iso;
    }
  };

  return (
    <>
      <Card className={className}>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2 text-base">
                <ImageIcon className="h-4 w-4" />
                Galleria Multimediale
              </CardTitle>
              <CardDescription className="text-xs">
                Foto provenienti da interventi e caricamenti manuali
              </CardDescription>
            </div>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              multiple
              className="hidden"
              onChange={handleFileSelect}
            />
            <Button
              size="sm"
              variant="outline"
              className="gap-1"
              onClick={() => fileInputRef.current?.click()}
              disabled={isUploading}
            >
              {isUploading ? <Loader2 className="h-3 w-3 animate-spin" /> : <Upload className="h-3 w-3" />}
              <span className="hidden sm:inline">Carica</span>
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex gap-2 overflow-x-auto pb-1">
            {(["all", "image"] as const).map((f) => (
              <Button
                key={f}
                variant={filter === f ? "default" : "outline"}
                size="sm"
                onClick={() => setFilter(f)}
                className="whitespace-nowrap"
              >
                {f === "all" ? "Tutti" : "Foto"}
                <span className="ml-1 text-xs opacity-70">({media.length})</span>
              </Button>
            ))}
          </div>

          {isLoading ? (
            <div className="text-center py-8 text-muted-foreground text-sm">
              <Loader2 className="h-5 w-5 animate-spin mx-auto" />
            </div>
          ) : filteredMedia.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <ImageIcon className="h-12 w-12 mx-auto mb-2 opacity-50" />
              <p className="text-sm">Nessuna foto disponibile</p>
              <Button
                variant="link"
                size="sm"
                className="mt-2"
                onClick={() => fileInputRef.current?.click()}
              >
                Carica la prima foto
              </Button>
            </div>
          ) : (
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
              {filteredMedia.map((item) => (
                <div
                  key={item.id}
                  className={cn(
                    "relative group rounded-lg border overflow-hidden cursor-pointer",
                    "hover:ring-2 hover:ring-primary transition-all"
                  )}
                  onClick={() => setSelectedMedia(item)}
                >
                  <div className="aspect-square bg-muted">
                    <SignedImage
                      src={item.url}
                      alt={item.name}
                      loading="lazy"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="absolute inset-0 bg-black/0 group-hover:bg-black/50 transition-colors flex items-center justify-center opacity-0 group-hover:opacity-100">
                    <ZoomIn className="h-6 w-6 text-white" />
                  </div>
                  <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/70 to-transparent p-2">
                    <p className="text-white text-xs truncate">{item.name}</p>
                    <p className="text-white/70 text-[10px]">{formatDate(item.uploadedAt)}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={!!selectedMedia} onOpenChange={() => setSelectedMedia(null)}>
        <DialogContent className="max-w-3xl max-h-[90vh]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 pr-8">
              {selectedMedia && getIcon(selectedMedia.type)}
              <span className="truncate">{selectedMedia?.name}</span>
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-4">
            {selectedMedia && (
              <div className="flex justify-center bg-muted rounded-lg overflow-hidden">
                <SignedImage
                  src={selectedMedia.url}
                  alt={selectedMedia.name}
                  className="max-h-[60vh] object-contain"
                />
              </div>
            )}

            {selectedMedia?.description && (
              <p className="text-sm text-muted-foreground">{selectedMedia.description}</p>
            )}

            <div className="flex justify-between items-center flex-wrap gap-2">
              <div className="text-sm text-muted-foreground space-y-1">
                <div>Caricato il {selectedMedia ? formatDate(selectedMedia.uploadedAt) : ""}</div>
                {selectedMedia?.ticket_number && (
                  <Link
                    to={`/ticket/${selectedMedia.ticket_id}`}
                    className="text-primary hover:underline inline-flex items-center gap-1"
                  >
                    <ExternalLink className="h-3 w-3" />
                    Ticket {selectedMedia.ticket_number}
                  </Link>
                )}
              </div>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" asChild>
                  <a href={selectedMedia?.url} target="_blank" rel="noreferrer" download>
                    <Download className="h-4 w-4 mr-1" />
                    Scarica
                  </a>
                </Button>
                <Button
                  variant="destructive"
                  size="sm"
                  onClick={() => selectedMedia && deleteMutation.mutate(selectedMedia.id)}
                  disabled={deleteMutation.isPending}
                >
                  <Trash2 className="h-4 w-4 mr-1" />
                  Elimina
                </Button>
              </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
