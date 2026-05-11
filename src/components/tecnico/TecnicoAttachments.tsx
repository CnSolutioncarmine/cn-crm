import { useState, useRef } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { 
  Camera, 
  X, 
  Upload, 
  Loader2, 
  Paperclip, 
  FileText, 
  Image as ImageIcon,
  File,
  Eye
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";

interface TicketAttachment {
  id: string;
  ticket_id: string;
  file_name: string;
  file_url: string;
  file_type: string | null;
  file_size: number | null;
  created_at: string;
}

interface TecnicoAttachmentsProps {
  ticketId: string;
  disabled?: boolean;
}

export function TecnicoAttachments({ ticketId, disabled }: TecnicoAttachmentsProps) {
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const queryClient = useQueryClient();

  // Fetch existing attachments
  const { data: attachments = [], isLoading } = useQuery({
    queryKey: ["ticket-attachments", ticketId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("ticket_attachments")
        .select("*")
        .eq("ticket_id", ticketId)
        .order("created_at", { ascending: false });

      if (error) throw error;
      return data as TicketAttachment[];
    },
  });

  // Delete attachment mutation
  const deleteAttachment = useMutation({
    mutationFn: async (attachment: TicketAttachment) => {
      // Delete from storage
      const filePath = attachment.file_url.split("/ticket-attachments/")[1];
      if (filePath) {
        await supabase.storage.from("ticket-attachments").remove([filePath]);
      }
      
      // Delete from database
      const { error } = await supabase
        .from("ticket_attachments")
        .delete()
        .eq("id", attachment.id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["ticket-attachments", ticketId] });
      toast.success("Allegato eliminato");
    },
    onError: () => {
      toast.error("Errore nell'eliminazione");
    },
  });

  const compressImage = async (file: File): Promise<Blob> => {
    if (!file.type.startsWith("image/")) {
      return file;
    }

    return new Promise((resolve) => {
      const canvas = document.createElement("canvas");
      const ctx = canvas.getContext("2d");
      const img = new Image();

      img.onload = () => {
        const maxSize = 1920;
        let { width, height } = img;

        if (width > height && width > maxSize) {
          height = (height * maxSize) / width;
          width = maxSize;
        } else if (height > maxSize) {
          width = (width * maxSize) / height;
          height = maxSize;
        }

        canvas.width = width;
        canvas.height = height;
        ctx?.drawImage(img, 0, 0, width, height);

        canvas.toBlob((blob) => resolve(blob || file), "image/jpeg", 0.8);
      };

      img.src = URL.createObjectURL(file);
    });
  };

  const handleFileSelect = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = event.target.files;
    if (!files || files.length === 0) return;

    setIsUploading(true);
    setUploadProgress(0);

    const filesToUpload = Array.from(files);
    let successCount = 0;

    for (let i = 0; i < filesToUpload.length; i++) {
      const file = filesToUpload[i];

      try {
        // Compress if image
        const fileToUpload = file.type.startsWith("image/")
          ? await compressImage(file)
          : file;

        // Generate unique filename
        const timestamp = Date.now();
        const randomId = Math.random().toString(36).substring(7);
        const extension = file.name.split(".").pop() || "file";
        const filename = `${ticketId}/${timestamp}-${randomId}.${extension}`;

        // Upload to Supabase Storage
        const { data, error } = await supabase.storage
          .from("ticket-attachments")
          .upload(filename, fileToUpload, {
            contentType: file.type,
            upsert: false,
          });

        if (error) throw error;

        // Get public URL
        const { data: urlData } = supabase.storage
          .from("ticket-attachments")
          .getPublicUrl(data.path);

        // Save to database
        const { error: dbError } = await supabase.from("ticket_attachments").insert({
          ticket_id: ticketId,
          file_name: file.name,
          file_url: urlData.publicUrl,
          file_type: file.type,
          file_size: file.size,
        });

        if (dbError) throw dbError;

        successCount++;
        setUploadProgress(((i + 1) / filesToUpload.length) * 100);
      } catch (error) {
        console.error("Error uploading file:", error);
        toast.error(`Impossibile caricare ${file.name}`);
      }
    }

    if (successCount > 0) {
      queryClient.invalidateQueries({ queryKey: ["ticket-attachments", ticketId] });
      toast.success(`${successCount} file caricati`);
    }

    setIsUploading(false);
    setUploadProgress(0);

    // Reset inputs
    if (fileInputRef.current) fileInputRef.current.value = "";
    if (cameraInputRef.current) cameraInputRef.current.value = "";
  };

  const getFileIcon = (fileType: string | null) => {
    if (!fileType) return <File className="h-8 w-8" />;
    if (fileType.startsWith("image/")) return <ImageIcon className="h-8 w-8" />;
    if (fileType.includes("pdf")) return <FileText className="h-8 w-8 text-red-500" />;
    return <File className="h-8 w-8" />;
  };

  const formatFileSize = (bytes: number | null) => {
    if (!bytes) return "";
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  const isImage = (fileType: string | null) => fileType?.startsWith("image/");

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base flex items-center justify-between">
          <span className="flex items-center gap-2">
            <Paperclip className="h-4 w-4" />
            Foto e Allegati
          </span>
          <span className="text-sm font-normal text-muted-foreground">
            {attachments.length} file
          </span>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Hidden file inputs */}
        <input
          ref={cameraInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          multiple
          className="hidden"
          onChange={handleFileSelect}
          disabled={disabled || isUploading}
        />
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*,.pdf,.doc,.docx,.xls,.xlsx,.txt"
          multiple
          className="hidden"
          onChange={handleFileSelect}
          disabled={disabled || isUploading}
        />

        {/* Photo/Image grid */}
        {attachments.filter((a) => isImage(a.file_type)).length > 0 && (
          <div className="grid grid-cols-3 gap-2">
            {attachments
              .filter((a) => isImage(a.file_type))
              .map((attachment) => (
                <div key={attachment.id} className="relative aspect-square group">
                  <img
                    src={attachment.file_url}
                    alt={attachment.file_name}
                    className="w-full h-full object-cover rounded-lg cursor-pointer"
                    onClick={() => window.open(attachment.file_url, "_blank")}
                  />
                  <button
                    onClick={() => deleteAttachment.mutate(attachment)}
                    className="absolute top-1 right-1 p-1 bg-red-500 text-white rounded-full opacity-0 group-hover:opacity-100 transition-opacity"
                    disabled={disabled || deleteAttachment.isPending}
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              ))}
          </div>
        )}

        {/* Document list */}
        {attachments.filter((a) => !isImage(a.file_type)).length > 0 && (
          <div className="space-y-2">
            {attachments
              .filter((a) => !isImage(a.file_type))
              .map((attachment) => (
                <div
                  key={attachment.id}
                  className="flex items-center gap-3 p-2 border rounded-lg group"
                >
                  {getFileIcon(attachment.file_type)}
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">{attachment.file_name}</p>
                    <p className="text-xs text-muted-foreground">
                      {formatFileSize(attachment.file_size)}
                    </p>
                  </div>
                  <div className="flex items-center gap-1">
                    <Button
                      size="icon"
                      variant="ghost"
                      className="h-8 w-8"
                      onClick={() => window.open(attachment.file_url, "_blank")}
                    >
                      <Eye className="h-4 w-4" />
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      className="h-8 w-8 text-destructive opacity-0 group-hover:opacity-100"
                      onClick={() => deleteAttachment.mutate(attachment)}
                      disabled={disabled || deleteAttachment.isPending}
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              ))}
          </div>
        )}

        {/* Empty state */}
        {attachments.length === 0 && !isUploading && !isLoading && (
          <div className="border-2 border-dashed border-muted-foreground/25 rounded-lg p-6 text-center">
            <Paperclip className="h-10 w-10 mx-auto text-muted-foreground/50 mb-2" />
            <p className="text-sm text-muted-foreground">Nessun allegato</p>
          </div>
        )}

        {/* Upload progress */}
        {isUploading && (
          <div className="space-y-2">
            <div className="flex items-center justify-center gap-2">
              <Loader2 className="h-4 w-4 animate-spin" />
              <span className="text-sm">Caricamento...</span>
            </div>
            <div className="h-2 bg-muted rounded-full overflow-hidden">
              <div
                className="h-full bg-primary transition-all duration-300"
                style={{ width: `${uploadProgress}%` }}
              />
            </div>
          </div>
        )}

        {/* Action buttons */}
        <div className="grid grid-cols-3 gap-2">
          <Button
            size="lg"
            className="h-12 flex-col py-2"
            onClick={() => cameraInputRef.current?.click()}
            disabled={disabled || isUploading}
          >
            <Camera className="h-5 w-5 mb-1" />
            <span className="text-xs">Foto</span>
          </Button>
          <Button
            size="lg"
            variant="outline"
            className="h-12 flex-col py-2"
            onClick={() => {
              const input = cameraInputRef.current;
              if (input) {
                input.removeAttribute("capture");
                input.click();
                setTimeout(() => input.setAttribute("capture", "environment"), 100);
              }
            }}
            disabled={disabled || isUploading}
          >
            <ImageIcon className="h-5 w-5 mb-1" />
            <span className="text-xs">Galleria</span>
          </Button>
          <Button
            size="lg"
            variant="outline"
            className="h-12 flex-col py-2"
            onClick={() => fileInputRef.current?.click()}
            disabled={disabled || isUploading}
          >
            <Upload className="h-5 w-5 mb-1" />
            <span className="text-xs">File</span>
          </Button>
        </div>

        <p className="text-xs text-muted-foreground text-center">
          Formati supportati: immagini, PDF, Word, Excel
        </p>
      </CardContent>
    </Card>
  );
}
