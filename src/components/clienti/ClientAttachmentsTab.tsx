import { useState, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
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
  Loader2,
  FolderOpen,
  Building2,
  Receipt,
  Mail,
  Folder,
} from "lucide-react";
import { format } from "date-fns";
import { it } from "date-fns/locale";
import { cn } from "@/lib/utils";
import {
  useClientAttachments,
  useUploadClientAttachment,
  useUpdateClientAttachment,
  useDeleteClientAttachment,
  ATTACHMENT_CATEGORIES,
  type ClientAttachment,
} from "@/hooks/useClientAttachments";

interface ClientAttachmentsTabProps {
  clientId: string;
}

const getFileIcon = (fileType: string | null) => {
  if (!fileType) return File;
  if (fileType.startsWith("image/")) return Image;
  if (fileType === "application/pdf") return FileText;
  return File;
};

const getCategoryIcon = (category: string) => {
  switch (category) {
    case "societari":
      return Building2;
    case "fiscali":
      return Receipt;
    case "corrispondenza":
      return Mail;
    case "contratti":
      return FileText;
    default:
      return Folder;
  }
};

const formatFileSize = (bytes: number | null) => {
  if (!bytes) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

export function ClientAttachmentsTab({ clientId }: ClientAttachmentsTabProps) {
  const { data: attachments = [], isLoading } = useClientAttachments(clientId);
  const uploadAttachment = useUploadClientAttachment();
  const updateAttachment = useUpdateClientAttachment();
  const deleteAttachment = useDeleteClientAttachment();

  const [isDragging, setIsDragging] = useState(false);
  const [uploadDialogOpen, setUploadDialogOpen] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("generale");
  const [deleteId, setDeleteId] = useState<{ id: string; fileUrl: string } | null>(null);
  const [filterCategory, setFilterCategory] = useState<string>("all");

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
      clientId,
      file: selectedFile,
      description: description || undefined,
      category,
    });
    setUploadDialogOpen(false);
    setSelectedFile(null);
    setDescription("");
    setCategory("generale");
  };

  const handleDelete = async () => {
    if (!deleteId) return;
    await deleteAttachment.mutateAsync({
      id: deleteId.id,
      fileUrl: deleteId.fileUrl,
      clientId,
    });
    setDeleteId(null);
  };

  const filteredAttachments = filterCategory === "all"
    ? attachments
    : attachments.filter((a) => a.category === filterCategory);

  // Group by category
  const groupedAttachments = filteredAttachments.reduce((acc, attachment) => {
    const cat = attachment.category || "generale";
    if (!acc[cat]) acc[cat] = [];
    acc[cat].push(attachment);
    return acc;
  }, {} as Record<string, ClientAttachment[]>);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h3 className="font-semibold text-lg">Documenti</h3>
          <p className="text-sm text-muted-foreground">
            Gestisci i documenti del cliente
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Select value={filterCategory} onValueChange={setFilterCategory}>
            <SelectTrigger className="w-[180px]">
              <SelectValue placeholder="Filtra categoria" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Tutte le categorie</SelectItem>
              {ATTACHMENT_CATEGORIES.map((cat) => (
                <SelectItem key={cat.value} value={cat.value}>
                  {cat.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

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
            <FolderOpen className="h-12 w-12 mx-auto mb-4 text-muted-foreground/50" />
            <p className="text-muted-foreground">Nessun documento</p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-6">
          {Object.entries(groupedAttachments).map(([cat, files]) => {
            const CategoryIcon = getCategoryIcon(cat);
            const categoryLabel = ATTACHMENT_CATEGORIES.find((c) => c.value === cat)?.label || cat;
            
            return (
              <div key={cat} className="space-y-3">
                <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
                  <CategoryIcon className="h-4 w-4" />
                  {categoryLabel}
                  <span className="text-xs bg-muted px-2 py-0.5 rounded-full">
                    {files.length}
                  </span>
                </div>
                {files.map((attachment) => {
                  const FileIcon = getFileIcon(attachment.file_type);
                  return (
                    <Card key={attachment.id} className="overflow-hidden">
                      <CardContent className="p-4">
                        <div className="flex items-center gap-4">
                          <div className="w-10 h-10 rounded-lg bg-muted flex items-center justify-center shrink-0">
                            <FileIcon className="h-5 w-5 text-muted-foreground" />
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
                            <Button
                              variant="ghost"
                              size="icon"
                              asChild
                            >
                              <a href={attachment.file_url} target="_blank" rel="noopener noreferrer" download>
                                <Download className="h-4 w-4" />
                              </a>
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
            );
          })}
        </div>
      )}

      {/* Upload Dialog */}
      <Dialog open={uploadDialogOpen} onOpenChange={setUploadDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Carica Documento</DialogTitle>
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
              <Label>Categoria</Label>
              <Select value={category} onValueChange={setCategory}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {ATTACHMENT_CATEGORIES.map((cat) => (
                    <SelectItem key={cat.value} value={cat.value}>
                      {cat.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Descrizione (opzionale)</Label>
              <Input
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Aggiungi una descrizione..."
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
            <AlertDialogTitle>Eliminare documento?</AlertDialogTitle>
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
