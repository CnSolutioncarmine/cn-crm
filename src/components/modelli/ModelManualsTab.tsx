import { useState, useRef } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { Progress } from "@/components/ui/progress";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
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
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { 
  Plus, 
  FileText, 
  Download, 
  Trash2, 
  Upload,
  Book,
  Wrench,
  FileImage,
  FileArchive,
  FileCheck,
  Loader2,
  Images,
  RefreshCw
} from "lucide-react";
import { format } from "date-fns";
import { it } from "date-fns/locale";
import { cn } from "@/lib/utils";
import {
  useModelManualsWithExtraction,
  useUploadModelManual,
  useDeleteModelManualWithStorage,
  useUpdateModelManualContent,
  useExtractModelManualContent,
  getModelManualSignedUrl,
  type ModelManualWithExtraction
} from "@/hooks/useModelManualsWithExtraction";
import { ExtractedImagesGallery } from "@/components/modelli/ExtractedImagesGallery";
import { toast } from "sonner";

const MANUAL_TYPES = [
  { value: "user", label: "Manuale Utente", icon: Book, color: "bg-blue-100 text-blue-800" },
  { value: "service", label: "Manuale di Servizio", icon: Wrench, color: "bg-green-100 text-green-800" },
  { value: "parts", label: "Catalogo Ricambi", icon: FileImage, color: "bg-purple-100 text-purple-800" },
  { value: "schematic", label: "Schema Tecnico", icon: FileImage, color: "bg-orange-100 text-orange-800" },
];

interface ModelManualsTabProps {
  modelId: string;
  companyId: string;
}

export function ModelManualsTab({ modelId, companyId }: ModelManualsTabProps) {
  const { data: manuals = [], isLoading } = useModelManualsWithExtraction(modelId);
  const uploadManual = useUploadModelManual();
  const deleteManual = useDeleteModelManualWithStorage();
  const updateContent = useUpdateModelManualContent();
  const extractContent = useExtractModelManualContent();

  const [extractingManualId, setExtractingManualId] = useState<string | null>(null);

  const handleExtract = async (manual: ModelManualWithExtraction, forceReExtract = false) => {
    if (!manual.file_name.toLowerCase().endsWith('.zip')) {
      toast.error('L\'estrazione è supportata solo per file ZIP');
      return;
    }

    setExtractingManualId(manual.id);
    try {
      await extractContent.mutateAsync({ manualId: manual.id, modelId, forceReExtract });
      if (forceReExtract) {
        toast.success('Ri-estrazione avviata. I dati delle tabelle verranno ora estratti correttamente.');
      }
    } finally {
      setExtractingManualId(null);
    }
  };

  const getExtractionStatus = (manual: ModelManualWithExtraction) => {
    if (extractingManualId === manual.id || manual.extraction_status === 'extracting' || manual.extraction_status === 'processing') {
      return 'extracting';
    }
    if (manual.extraction_status === 'completed' && manual.extracted_images?.length) {
      return 'completed';
    }
    if (manual.extraction_status === 'failed') {
      return 'failed';
    }
    return 'none';
  };

  const [uploadDialogOpen, setUploadDialogOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [selectedManual, setSelectedManual] = useState<ModelManualWithExtraction | null>(null);
  const [parseDialogOpen, setParseDialogOpen] = useState(false);
  const [parsedContent, setParsedContent] = useState("");
  const [imagesGalleryOpen, setImagesGalleryOpen] = useState(false);
  const [galleryManual, setGalleryManual] = useState<ModelManualWithExtraction | null>(null);

  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [manualType, setManualType] = useState("user");
  const [version, setVersion] = useState("");
  const [description, setDescription] = useState("");
  const [uploadProgress, setUploadProgress] = useState(0);
  const [isUploading, setIsUploading] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const formatFileSize = (bytes: number | null) => {
    if (!bytes) return "-";
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
    return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
  };

  const getManualTypeInfo = (type: string) => {
    return MANUAL_TYPES.find(t => t.value === type) || MANUAL_TYPES[0];
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      // Validate file type
      const allowedTypes = ['application/pdf', 'application/zip', 'application/x-zip-compressed'];
      if (!allowedTypes.includes(file.type)) {
        toast.error("Tipo file non supportato. Usa PDF o ZIP.");
        return;
      }

      // Different size limits: 50MB for PDF, 2GB for ZIP
      const isZip = file.type.includes('zip');
      const maxSize = isZip ? 2 * 1024 * 1024 * 1024 : 50 * 1024 * 1024;
      const maxSizeLabel = isZip ? "2GB" : "50MB";

      if (file.size > maxSize) {
        toast.error(`File troppo grande. Massimo ${maxSizeLabel}.`);
        return;
      }
      setUploadFile(file);
    }
  };

  const handleUpload = async () => {
    if (!uploadFile) return;

    setIsUploading(true);
    setUploadProgress(0);

    try {
      await uploadManual.mutateAsync({
        modelId,
        companyId,
        file: uploadFile,
        manualType,
        version: version || undefined,
        description: description || undefined,
        onProgress: (progress) => setUploadProgress(progress),
      });

      // Reset form
      setUploadFile(null);
      setManualType("user");
      setVersion("");
      setDescription("");
      setUploadDialogOpen(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    } finally {
      setIsUploading(false);
      setUploadProgress(0);
    }
  };

  const handleDelete = async () => {
    if (!selectedManual) return;

    await deleteManual.mutateAsync({
      id: selectedManual.id,
      filePath: selectedManual.file_path,
      modelId,
    });

    setDeleteDialogOpen(false);
    setSelectedManual(null);
  };

  const handleDownload = async (manual: ModelManualWithExtraction) => {
    const url = await getModelManualSignedUrl(manual.file_path);
    if (url) {
      window.open(url, '_blank');
    } else {
      toast.error('Impossibile scaricare il file');
    }
  };

  const handleSaveParsedContent = async () => {
    if (!selectedManual) return;

    await updateContent.mutateAsync({
      id: selectedManual.id,
      parsedContent,
    });

    setParseDialogOpen(false);
    setSelectedManual(null);
    setParsedContent("");
  };

  const openParseDialog = (manual: ModelManualWithExtraction) => {
    setSelectedManual(manual);
    setParsedContent(manual.parsed_content || "");
    setParseDialogOpen(true);
  };

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <Skeleton className="h-6 w-48" />
          <Skeleton className="h-4 w-64" />
        </CardHeader>
        <CardContent>
          <Skeleton className="h-48 w-full" />
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader className="pb-3 md:pb-4">
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-2 text-base md:text-lg">
              <FileText className="h-4 w-4" /> Manuali Tecnici
            </CardTitle>
            <CardDescription className="text-xs md:text-sm">
              Documentazione per diagnosi AI
            </CardDescription>
          </div>
          <Button size="sm" onClick={() => setUploadDialogOpen(true)} className="gap-1">
            <Upload className="h-3 w-3" />
            <span className="hidden sm:inline">Carica Manuale</span>
            <span className="sm:hidden">Carica</span>
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        {manuals.length === 0 ? (
          <div className="text-center py-8">
            <FileText className="h-12 w-12 mx-auto text-muted-foreground/30 mb-3" />
            <p className="text-muted-foreground text-sm">Nessun manuale caricato</p>
            <p className="text-xs text-muted-foreground mt-1">
              Carica i manuali tecnici per migliorare le diagnosi AI
            </p>
          </div>
        ) : (
          <ScrollArea className="max-h-[400px]">
            <div className="space-y-3">
              {manuals.map((manual) => {
                const typeConfig = getManualTypeInfo(manual.manual_type);
                const TypeIcon = typeConfig.icon;

                return (
                  <div
                    key={manual.id}
                    className="flex items-start gap-3 p-3 border rounded-lg hover:bg-muted/50 transition-colors"
                  >
                    <div className={cn("p-2 rounded-lg shrink-0", typeConfig.color)}>
                      <TypeIcon className="h-4 w-4" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <p className="font-medium text-sm truncate">{manual.file_name}</p>
                        {manual.parsed_content && (
                          <Badge variant="outline" className="text-xs gap-1 shrink-0">
                            <FileCheck className="h-3 w-3" />
                            AI Ready
                          </Badge>
                        )}
                      </div>
                      <div className="flex items-center gap-2 text-xs text-muted-foreground flex-wrap">
                        <Badge variant="secondary" className="text-xs">
                          {typeConfig.label}
                        </Badge>
                        <span>{formatFileSize(manual.file_size)}</span>
                        {manual.version && (
                          <>
                            <span>•</span>
                            <span>v{manual.version}</span>
                          </>
                        )}
                        <span>•</span>
                        <span>{format(new Date(manual.created_at), 'dd/MM/yyyy', { locale: it })}</span>
                      </div>
                      {manual.description && (
                        <p className="text-xs text-muted-foreground mt-1 line-clamp-1">
                          {manual.description}
                        </p>
                      )}
                      {manual.extracted_images && manual.extracted_images.length > 0 && (
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-auto p-0 gap-1 mt-2 text-green-600 hover:text-green-700 hover:bg-transparent"
                          onClick={(e) => {
                            e.stopPropagation();
                            setGalleryManual(manual);
                            setImagesGalleryOpen(true);
                          }}
                        >
                          <Images className="h-3 w-3" />
                          <span className="text-xs">
                            {manual.extracted_images.length} immagini estratte
                          </span>
                        </Button>
                      )}
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      {manual.file_name.toLowerCase().endsWith('.zip') && (
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8"
                              onClick={() => handleExtract(manual, getExtractionStatus(manual) === 'completed')}
                              disabled={getExtractionStatus(manual) === 'extracting'}
                            >
                              {getExtractionStatus(manual) === 'extracting' ? (
                                <Loader2 className="h-4 w-4 animate-spin" />
                              ) : getExtractionStatus(manual) === 'completed' ? (
                                <RefreshCw className="h-4 w-4 text-orange-600" />
                              ) : (
                                <RefreshCw className="h-4 w-4" />
                              )}
                            </Button>
                          </TooltipTrigger>
                          <TooltipContent>
                            {getExtractionStatus(manual) === 'extracting'
                              ? 'Estrazione in corso...'
                              : getExtractionStatus(manual) === 'completed'
                              ? 'Ri-estrai contenuto (aggiorna dati tabelle)'
                              : 'Estrai contenuto per AI'}
                          </TooltipContent>
                        </Tooltip>
                      )}
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8"
                            onClick={() => openParseDialog(manual)}
                          >
                            <FileCheck className="h-4 w-4" />
                          </Button>
                        </TooltipTrigger>
                        <TooltipContent>
                          {manual.parsed_content ? "Modifica contenuto AI" : "Aggiungi contenuto per AI"}
                        </TooltipContent>
                      </Tooltip>
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8"
                            onClick={() => handleDownload(manual)}
                          >
                            <Download className="h-4 w-4" />
                          </Button>
                        </TooltipTrigger>
                        <TooltipContent>Scarica</TooltipContent>
                      </Tooltip>
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-destructive hover:text-destructive"
                            onClick={() => {
                              setSelectedManual(manual);
                              setDeleteDialogOpen(true);
                            }}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </TooltipTrigger>
                        <TooltipContent>Elimina</TooltipContent>
                      </Tooltip>
                    </div>
                  </div>
                );
              })}
            </div>
          </ScrollArea>
        )}
      </CardContent>

      {/* Upload Dialog */}
      <Dialog open={uploadDialogOpen} onOpenChange={setUploadDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Carica Manuale Tecnico</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            {isUploading ? (
              <div className="space-y-4 py-4">
                <div className="flex items-center gap-3">
                  {uploadFile?.name.toLowerCase().endsWith('.zip') ? (
                    <FileArchive className="h-10 w-10 text-primary" />
                  ) : (
                    <FileText className="h-10 w-10 text-primary" />
                  )}
                  <div className="flex-1 min-w-0">
                    <p className="font-medium truncate">{uploadFile?.name}</p>
                    <p className="text-sm text-muted-foreground">
                      {formatFileSize(uploadFile?.size || 0)}
                    </p>
                  </div>
                </div>
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-sm">
                    <span>Caricamento in corso...</span>
                    <span className="font-medium">{uploadProgress}%</span>
                  </div>
                  <Progress value={uploadProgress} className="h-2" />
                </div>
                {uploadProgress === 100 && (
                  <p className="text-sm text-muted-foreground text-center">
                    Finalizzazione...
                  </p>
                )}
              </div>
            ) : (
              <>
                <div className="space-y-2">
                  <Label>File (PDF max 50MB | ZIP max 2GB)</Label>
                  <Input
                    ref={fileInputRef}
                    type="file"
                    accept=".pdf,.zip"
                    onChange={handleFileSelect}
                  />
                  {uploadFile && (
                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                      {uploadFile.name.toLowerCase().endsWith('.zip') ? (
                        <FileArchive className="h-4 w-4" />
                      ) : (
                        <FileText className="h-4 w-4" />
                      )}
                      <span>{uploadFile.name} ({formatFileSize(uploadFile.size)})</span>
                    </div>
                  )}
                </div>

                <div className="space-y-2">
                  <Label>Tipo Manuale</Label>
                  <Select value={manualType} onValueChange={setManualType}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {MANUAL_TYPES.map(type => (
                        <SelectItem key={type.value} value={type.value}>
                          <div className="flex items-center gap-2">
                            <type.icon className="w-4 h-4" />
                            {type.label}
                          </div>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label>Versione (opzionale)</Label>
                  <Input
                    value={version}
                    onChange={(e) => setVersion(e.target.value)}
                    placeholder="es. 1.0, Rev. A"
                  />
                </div>

                <div className="space-y-2">
                  <Label>Descrizione (opzionale)</Label>
                  <Textarea
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Descrizione del contenuto del manuale..."
                    rows={3}
                  />
                </div>
              </>
            )}
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setUploadDialogOpen(false)}
              disabled={isUploading}
            >
              Annulla
            </Button>
            <Button
              onClick={handleUpload}
              disabled={!uploadFile || isUploading}
            >
              {uploadManual.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Carica
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Parse Content Dialog */}
      <Dialog open={parseDialogOpen} onOpenChange={setParseDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[80vh]">
          <DialogHeader>
            <DialogTitle>Contenuto per Analisi AI</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 overflow-y-auto">
            <p className="text-sm text-muted-foreground">
              Incolla o modifica il contenuto estratto dal manuale. Questo testo verrà usato dall'AI per
              fornire diagnosi e soluzioni accurate basate sulla documentazione ufficiale.
            </p>
            <Textarea
              value={parsedContent}
              onChange={(e) => setParsedContent(e.target.value)}
              placeholder="Incolla qui il contenuto del manuale (sezioni rilevanti per troubleshooting, procedure di riparazione, codici errore, ecc.)..."
              rows={15}
              className="font-mono text-sm"
            />
            <p className="text-xs text-muted-foreground">
              Suggerimento: Includi sezioni su codici errore, procedure di troubleshooting,
              specifiche componenti e istruzioni di manutenzione.
            </p>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setParseDialogOpen(false)}>
              Annulla
            </Button>
            <Button
              onClick={handleSaveParsedContent}
              disabled={updateContent.isPending}
            >
              {updateContent.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Salva Contenuto
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation */}
      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Eliminare il manuale?</AlertDialogTitle>
            <AlertDialogDescription>
              Stai per eliminare "{selectedManual?.file_name}". Questa azione non può essere annullata.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annulla</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {deleteManual.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Elimina
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Images Gallery */}
      {galleryManual && (
        <ExtractedImagesGallery
          images={galleryManual.extracted_images || []}
          manualName={galleryManual.file_name}
          open={imagesGalleryOpen}
          onOpenChange={(open) => {
            setImagesGalleryOpen(open);
            if (!open) setGalleryManual(null);
          }}
        />
      )}
    </Card>
  );
}
