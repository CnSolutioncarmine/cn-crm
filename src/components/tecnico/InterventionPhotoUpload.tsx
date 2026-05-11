import { useState, useRef, useCallback, forwardRef } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Camera, ImagePlus, X, AlertCircle, Loader2, RefreshCw, CheckCircle2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { compressImage, formatBytes } from "@/utils/imageCompression";
import { logTecnicoEvent } from "@/lib/tecnicoTelemetry";
import { syncTicketPhotoToMachine } from "@/lib/ticketPhotoSync";

const PHOTO_INSTRUCTIONS: Record<string, { title: string; description: string; minPhotos: number }> = {
  on_site: {
    title: "Foto Intervento On-Site",
    description: "Scatta foto della macchina dopo l'intervento, dei componenti sostituiti e del display contatori.",
    minPhotos: 1,
  },
  remote: {
    title: "Foto Intervento Remoto",
    description: "Screenshot della sessione remota o della schermata risolta.",
    minPhotos: 1,
  },
  hotline: {
    title: "Foto Assistenza Telefonica",
    description: "Screenshot o foto della problematica segnalata dal cliente (se disponibile).",
    minPhotos: 1,
  },
  laboratory: {
    title: "Foto Laboratorio",
    description: "Foto del dispositivo in laboratorio, dei pezzi sostituiti e dello stato finale prima della riconsegna.",
    minPhotos: 1,
  },
};

const DEFAULT_INSTRUCTION = {
  title: "Foto Intervento",
  description: "Documenta l'intervento con almeno una foto.",
  minPhotos: 1,
};

const MAX_PHOTOS = 8;
const UPLOAD_CONCURRENCY = 3;
const COMPRESS_OPTS = { maxWidth: 1920, maxHeight: 1920, quality: 0.75, outputFormat: "image/jpeg" as const };

type UploadStatus = "compressing" | "uploading" | "done" | "failed";

interface UploadItem {
  id: string;
  file?: File;
  url?: string;        // public URL once done
  previewUrl?: string; // local objectURL during compression/upload
  status: UploadStatus;
  error?: string;
  originalBytes?: number;
  compressedBytes?: number;
}

interface InterventionPhotoUploadProps {
  ticketId: string;
  interventionType?: string;
  photos: string[];
  onPhotosChange: (photos: string[]) => void;
}

export const InterventionPhotoUpload = forwardRef<HTMLDivElement, InterventionPhotoUploadProps>(function InterventionPhotoUpload({
  ticketId,
  interventionType,
  photos,
  onPhotosChange,
}, ref) {
  // `pending` tracks files currently being processed (compression + upload).
  // Already-uploaded URLs live in `photos` (parent state) so we don't lose them on remount.
  const [pending, setPending] = useState<UploadItem[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);

  const instruction = PHOTO_INSTRUCTIONS[interventionType || ""] || DEFAULT_INSTRUCTION;
  const hasMinPhotos = photos.length >= instruction.minPhotos;
  const totalCount = photos.length + pending.filter((p) => p.status !== "failed").length;
  const isBusy = pending.some((p) => p.status === "compressing" || p.status === "uploading");

  const updateItem = useCallback((id: string, patch: Partial<UploadItem>) => {
    setPending((prev) => prev.map((it) => (it.id === id ? { ...it, ...patch } : it)));
  }, []);

  const uploadOne = useCallback(
    async (item: UploadItem): Promise<string> => {
      if (!item.file) throw new Error("File mancante");
      const originalBytes = item.file.size;
      updateItem(item.id, { status: "compressing", originalBytes });

      let blob: Blob;
      try {
        blob = await compressImage(item.file, COMPRESS_OPTS);
      } catch (e: any) {
        // Se la compressione fallisce (es. HEIC su Android vecchio), proviamo l'upload del file originale
        blob = item.file;
      }
      const compressedBytes = blob.size;
      updateItem(item.id, { status: "uploading", compressedBytes });

      const path = `${ticketId}/${Date.now()}_${Math.random().toString(36).slice(2, 8)}.jpg`;
      const { uploadAndGetSignedUrl } = await import("@/lib/storageSignedUrl");
      const signedUrl = await uploadAndGetSignedUrl("intervention-photos", path, blob, {
        contentType: "image/jpeg",
      });

      void logTecnicoEvent({
        event_name: "photo.upload.success",
        event_category: "ticket",
        metadata: { originalBytes, compressedBytes, ratio: Math.round((1 - compressedBytes / originalBytes) * 100) },
      });

      // Mirror into ticket_photos so it surfaces in the MIF gallery (if ticket has a machine)
      void syncTicketPhotoToMachine({
        ticketId,
        photoUrl: signedUrl,
        photoType: interventionType || "intervention",
      });

      return signedUrl;
    },
    [ticketId, updateItem, interventionType]
  );

  // Pool con concorrenza limitata
  const runPool = useCallback(
    async (items: UploadItem[]) => {
      const queue = [...items];
      const completedUrls: string[] = [];

      const worker = async () => {
        while (queue.length > 0) {
          const item = queue.shift();
          if (!item) break;
          try {
            const url = await uploadOne(item);
            updateItem(item.id, { status: "done", url });
            completedUrls.push(url);
          } catch (err: any) {
            const msg = err?.message || "Errore di rete";
            updateItem(item.id, { status: "failed", error: msg });
            void logTecnicoEvent({
              event_name: "photo.upload.failed",
              event_category: "error",
              metadata: { reason: msg, originalBytes: item.originalBytes },
            });
          }
        }
      };

      const workers = Array.from({ length: Math.min(UPLOAD_CONCURRENCY, items.length) }, () => worker());
      await Promise.all(workers);

      if (completedUrls.length > 0) {
        onPhotosChange([...photos, ...completedUrls]);
      }

      // Rimuovi gli item completati con successo dalla lista pending dopo un breve delay (UX feedback)
      setTimeout(() => {
        setPending((prev) => prev.filter((p) => p.status !== "done"));
      }, 400);
    },
    [uploadOne, updateItem, onPhotosChange, photos]
  );

  const handleFiles = useCallback(
    async (files: FileList | null) => {
      if (!files || files.length === 0) return;
      const arr = Array.from(files);

      const slotsLeft = MAX_PHOTOS - totalCount;
      if (slotsLeft <= 0) {
        toast.error(`Massimo ${MAX_PHOTOS} foto per intervento`);
        return;
      }
      const accepted = arr.slice(0, slotsLeft);
      if (arr.length > slotsLeft) {
        toast.warning(`Caricate solo ${slotsLeft} foto (limite ${MAX_PHOTOS})`);
      }

      const items: UploadItem[] = accepted.map((file) => ({
        id: `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
        file,
        previewUrl: URL.createObjectURL(file),
        status: "compressing" as UploadStatus,
        originalBytes: file.size,
      }));

      void logTecnicoEvent({
        event_name: "photo.upload.start",
        event_category: "ticket",
        metadata: { count: items.length, totalAfter: totalCount + items.length },
      });

      setPending((prev) => [...prev, ...items]);
      await runPool(items);
    },
    [totalCount, runPool]
  );

  const retryItem = useCallback(
    async (id: string) => {
      const item = pending.find((p) => p.id === id);
      if (!item) return;
      await runPool([{ ...item, status: "compressing" }]);
    },
    [pending, runPool]
  );

  const removePhoto = (index: number) => {
    onPhotosChange(photos.filter((_, i) => i !== index));
  };

  const removePending = (id: string) => {
    setPending((prev) => {
      const item = prev.find((p) => p.id === id);
      if (item?.previewUrl) URL.revokeObjectURL(item.previewUrl);
      return prev.filter((p) => p.id !== id);
    });
  };

  return (
    <Card ref={ref} className={cn(
      "border-2",
      !hasMinPhotos ? "border-destructive/50 bg-destructive/5" : "border-primary/30 bg-primary/5"
    )}>
      <CardContent className="p-3 space-y-3">
        <div className="flex items-start gap-2">
          <Camera className={cn("h-4 w-4 mt-0.5 shrink-0", !hasMinPhotos ? "text-destructive" : "text-primary")} />
          <div className="text-xs flex-1">
            <p className="font-medium">
              {instruction.title}
              <span className="ml-1 text-muted-foreground font-normal">
                ({photos.length}/{MAX_PHOTOS})
              </span>
            </p>
            <p className="text-muted-foreground mt-0.5">{instruction.description}</p>
            {!hasMinPhotos && (
              <p className="text-destructive font-medium mt-1 flex items-center gap-1">
                <AlertCircle className="h-3 w-3" />
                Obbligatorio: almeno {instruction.minPhotos} foto
              </p>
            )}
          </div>
        </div>

        {/* Photo grid */}
        {(photos.length > 0 || pending.length > 0) && (
          <div className="grid grid-cols-3 gap-2">
            {photos.map((url, i) => (
              <div key={i} className="relative aspect-square rounded-lg overflow-hidden bg-muted">
                <img
                  src={url}
                  alt={`Foto ${i + 1}`}
                  className="w-full h-full object-cover"
                  loading="lazy"
                  decoding="async"
                />
                <button
                  type="button"
                  onClick={() => removePhoto(i)}
                  className="absolute top-1 right-1 bg-destructive text-destructive-foreground rounded-full p-0.5"
                  aria-label="Rimuovi foto"
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            ))}
            {pending.map((it) => (
              <div
                key={it.id}
                className={cn(
                  "relative aspect-square rounded-lg overflow-hidden bg-muted border",
                  it.status === "failed" ? "border-destructive" : "border-primary/30"
                )}
              >
                {it.previewUrl && (
                  <img
                    src={it.previewUrl}
                    alt="In caricamento"
                    className={cn("w-full h-full object-cover", it.status !== "done" && "opacity-50")}
                    loading="lazy"
                    decoding="async"
                  />
                )}
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-1 text-[10px] text-center px-1">
                  {it.status === "compressing" && (
                    <>
                      <Loader2 className="h-5 w-5 animate-spin text-primary" />
                      <span className="text-foreground/80 font-medium">Ottimizzo…</span>
                    </>
                  )}
                  {it.status === "uploading" && (
                    <>
                      <Loader2 className="h-5 w-5 animate-spin text-primary" />
                      <span className="text-foreground/80 font-medium">
                        Invio {it.compressedBytes ? formatBytes(it.compressedBytes) : ""}
                      </span>
                    </>
                  )}
                  {it.status === "done" && <CheckCircle2 className="h-6 w-6 text-green-600" />}
                  {it.status === "failed" && (
                    <>
                      <AlertCircle className="h-5 w-5 text-destructive" />
                      <button
                        type="button"
                        onClick={() => retryItem(it.id)}
                        className="bg-destructive text-destructive-foreground rounded px-1.5 py-0.5 flex items-center gap-1 font-medium"
                      >
                        <RefreshCw className="h-3 w-3" /> Riprova
                      </button>
                    </>
                  )}
                </div>
                {it.status !== "compressing" && it.status !== "uploading" && (
                  <button
                    type="button"
                    onClick={() => removePending(it.id)}
                    className="absolute top-1 right-1 bg-destructive text-destructive-foreground rounded-full p-0.5"
                    aria-label="Rimuovi"
                  >
                    <X className="h-3 w-3" />
                  </button>
                )}
              </div>
            ))}
          </div>
        )}

        {/* Upload buttons */}
        <div className="flex gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="flex-1 h-10"
            onClick={() => cameraInputRef.current?.click()}
            disabled={isBusy || totalCount >= MAX_PHOTOS}
          >
            <Camera className="h-4 w-4 mr-1.5" />
            {isBusy ? "Caricamento…" : "Scatta Foto"}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="flex-1 h-10"
            onClick={() => fileInputRef.current?.click()}
            disabled={isBusy || totalCount >= MAX_PHOTOS}
          >
            <ImagePlus className="h-4 w-4 mr-1.5" />
            Galleria
          </Button>
        </div>

        <input
          ref={cameraInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          className="hidden"
          onChange={(e) => {
            handleFiles(e.target.files);
            // Reset così la stessa foto può essere riselezionata se rifiutata
            e.target.value = "";
          }}
        />
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          multiple
          className="hidden"
          onChange={(e) => {
            handleFiles(e.target.files);
            e.target.value = "";
          }}
        />
      </CardContent>
    </Card>
  );
});

export function getMinPhotosForType(interventionType?: string): number {
  return (PHOTO_INSTRUCTIONS[interventionType || ""] || DEFAULT_INSTRUCTION).minPhotos;
}
