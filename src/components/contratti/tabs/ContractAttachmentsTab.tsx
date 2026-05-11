import { useState, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Upload,
  FileText,
  Image,
  File,
  Download,
  Trash2,
  Eye,
  EyeOff,
  Loader2,
  Paperclip,
} from "lucide-react";
import { format } from "date-fns";
import { it } from "date-fns/locale";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import {
  useContractAttachments,
  useUploadContractAttachment,
  useUpdateContractAttachment,
  useDeleteContractAttachment,
  type ContractAttachment,
} from "@/hooks/useContractAttachments";

function getStoragePathFromFileUrl(fileUrl: string) {
  // If the URL is a full public URL, extract the path
  const marker = "/contract-attachments/";
  const idx = fileUrl.indexOf(marker);
  if (idx !== -1) return fileUrl.slice(idx + marker.length);
  // Otherwise it's already a storage path
  return fileUrl;
}


interface ContractAttachmentsTabProps {
  contractId: string;
}

const getFileIcon = (fileType: string | null) => {
  if (!fileType) return File;
  if (fileType.startsWith("image/")) return Image;
  if (fileType === "application/pdf") return FileText;
  return File;
};

const formatFileSize = (bytes: number | null) => {
  if (!bytes) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

export function ContractAttachmentsTab({ contractId }: ContractAttachmentsTabProps) {
  const { data: attachments = [], isLoading } = useContractAttachments(contractId);
  const uploadAttachment = useUploadContractAttachment();
  const updateAttachment = useUpdateContractAttachment();
  const deleteAttachment = useDeleteContractAttachment();

  const [isDragging, setIsDragging] = useState(false);
  const [uploadDialogOpen, setUploadDialogOpen] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [description, setDescription] = useState("");
  const [visibleToCustomer, setVisibleToCustomer] = useState(false);
  const [deleteId, setDeleteId] = useState<{ id: string; fileUrl: string } | null>(null);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const files = Array.from(e.dataTransfer.files);
    if (files.length > 0) {
      setSelectedFile(files[0]);
      setUploadDialogOpen(true);
    }
  }, []);

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (files && files.length > 0) {
      setSelectedFile(files[0]);
      setUploadDialogOpen(true);
    }
  };

  const handleUpload = async () => {
    if (!selectedFile) return;
    await uploadAttachment.mutateAsync({
      contractId,
      file: selectedFile,
      description: description || undefined,
      visibleToCustomer,
    });
    setUploadDialogOpen(false);
    setSelectedFile(null);
    setDescription("");
    setVisibleToCustomer(false);
  };

  const handleToggleVisibility = async (attachment: ContractAttachment) => {
    await updateAttachment.mutateAsync({
      id: attachment.id,
      visible_to_customer: !attachment.visible_to_customer,
    });
  };

  const handleDelete = async () => {
    if (!deleteId) return;
    await deleteAttachment.mutateAsync({
      id: deleteId.id,
      fileUrl: deleteId.fileUrl,
      contractId,
    });
    setDeleteId(null);
  };

  const handleDownload = async (attachment: ContractAttachment) => {
    const path = getStoragePathFromFileUrl(attachment.file_url);

    try {
      const { data, error } = await supabase.storage
        .from("contract-attachments")
        .download(path);

      if (error) throw error;

      const blobUrl = URL.createObjectURL(data);
      const link = document.createElement("a");
      link.href = blobUrl;
      link.download = attachment.file_name || "allegato";
      document.body.appendChild(link);
      link.click();
      link.remove();

      setTimeout(() => URL.revokeObjectURL(blobUrl), 30_000);
    } catch (e) {
      console.error("Download error:", e);
      toast.error("Errore durante il download");
      window.open(attachment.file_url, "_blank", "noopener,noreferrer");
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Drop Zone */}
      <div
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={cn(
          "border-2 border-dashed rounded-lg p-8 text-center transition-colors",
          isDragging
            ? "border-primary bg-primary/5"
            : "border-muted-foreground/25 hover:border-muted-foreground/50"
        )}
      >
        <Upload className="h-10 w-10 mx-auto mb-4 text-muted-foreground" />
        <p className="text-sm text-muted-foreground mb-2">
          Trascina qui i file o
        </p>
        <label>
          <input
            type="file"
            className="hidden"
            onChange={handleFileSelect}
          />
          <Button variant="outline" asChild>
            <span className="cursor-pointer">Seleziona File</span>
          </Button>
        </label>
      </div>

      {/* Attachments List */}
      {attachments.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="py-12 text-center">
            <Paperclip className="h-12 w-12 mx-auto mb-4 text-muted-foreground/50" />
            <p className="text-muted-foreground">Nessun allegato</p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {attachments.map((attachment) => {
            const FileIcon = getFileIcon(attachment.file_type);
            return (
              <Card key={attachment.id} className="overflow-hidden">
                <CardContent className="p-4">
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 rounded-lg bg-muted flex items-center justify-center shrink-0">
                      <FileIcon className="h-6 w-6 text-muted-foreground" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-medium truncate">{attachment.file_name}</p>
                      <p className="text-sm text-muted-foreground">
                        {formatFileSize(attachment.file_size)} •{" "}
                        {format(new Date(attachment.created_at), "dd MMM yyyy", { locale: it })}
                      </p>
                      {attachment.description && (
                        <p className="text-sm text-muted-foreground mt-1">
                          {attachment.description}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="flex items-center gap-2 mr-4">
                        <Switch
                          checked={attachment.visible_to_customer}
                          onCheckedChange={() => handleToggleVisibility(attachment)}
                          id={`visible-${attachment.id}`}
                        />
                        <Label
                          htmlFor={`visible-${attachment.id}`}
                          className="text-xs text-muted-foreground cursor-pointer"
                        >
                          {attachment.visible_to_customer ? (
                            <span className="flex items-center gap-1 text-primary">
                              <Eye className="h-3 w-3" /> Visibile
                            </span>
                          ) : (
                            <span className="flex items-center gap-1">
                              <EyeOff className="h-3 w-3" /> Interno
                            </span>
                          )}
                        </Label>
                      </div>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => handleDownload(attachment)}
                        title="Scarica"
                      >
                        <Download className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="text-destructive hover:text-destructive"
                        onClick={() => setDeleteId({ id: attachment.id, fileUrl: attachment.file_url })}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Upload Dialog */}
      <Dialog open={uploadDialogOpen} onOpenChange={setUploadDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Carica Allegato</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            {selectedFile && (
              <div className="p-3 bg-muted rounded-lg">
                <p className="font-medium">{selectedFile.name}</p>
                <p className="text-sm text-muted-foreground">
                  {formatFileSize(selectedFile.size)}
                </p>
              </div>
            )}
            <div className="space-y-2">
              <Label>Descrizione (opzionale)</Label>
              <Input
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Aggiungi una descrizione..."
              />
            </div>
            <div className="flex items-center justify-between">
              <div>
                <Label>Visibile al cliente</Label>
                <p className="text-xs text-muted-foreground">
                  Il cliente potrà vedere questo file nel portale
                </p>
              </div>
              <Switch
                checked={visibleToCustomer}
                onCheckedChange={setVisibleToCustomer}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setUploadDialogOpen(false)}>
              Annulla
            </Button>
            <Button onClick={handleUpload} disabled={uploadAttachment.isPending}>
              {uploadAttachment.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Carica
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation */}
      <AlertDialog open={!!deleteId} onOpenChange={() => setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Eliminare allegato?</AlertDialogTitle>
            <AlertDialogDescription>
              Questa azione non può essere annullata.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annulla</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} className="bg-destructive text-destructive-foreground">
              Elimina
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
