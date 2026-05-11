import { useState, useRef } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Camera, X, Upload, Loader2, Image as ImageIcon, WifiOff } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import { compressImage, getBase64SizeKB, formatBytes } from "@/utils/imageCompression";
import { syncTicketPhotoToMachine } from "@/lib/ticketPhotoSync";

interface TecnicoPhotoUploadProps {
  sessionId: string;
  photos: string[];
  onPhotosChange: (photos: string[]) => void;
  disabled?: boolean;
  maxPhotos?: number;
  ticketId?: string;
}

// Offline photo storage key
const OFFLINE_PHOTOS_KEY = 'tecnico_offline_photos_';

export function TecnicoPhotoUpload({
  sessionId,
  photos,
  onPhotosChange,
  disabled,
  maxPhotos = 10,
  ticketId,
}: TecnicoPhotoUploadProps) {
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [compressionStats, setCompressionStats] = useState<{ original: number; compressed: number } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();
  const isOnline = navigator.onLine;

  // Compress image with offline-optimized settings
  const compressImageForUpload = async (file: File): Promise<{ blob: Blob; base64?: string }> => {
    // Use stricter compression for offline mode
    const quality = isOnline ? 0.8 : 0.6;
    const maxDimension = isOnline ? 1920 : 1280;

    const compressedBlob = await compressImage(file, {
      maxWidth: maxDimension,
      maxHeight: maxDimension,
      quality,
      outputFormat: 'image/jpeg',
    });

    // If offline, also create base64 for local storage
    if (!isOnline) {
      const base64 = await blobToBase64(compressedBlob);
      return { blob: compressedBlob, base64 };
    }

    return { blob: compressedBlob };
  };

  const blobToBase64 = (blob: Blob): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result as string);
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  };

  const handleFileSelect = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = event.target.files;
    if (!files || files.length === 0) return;

    const remainingSlots = maxPhotos - photos.length;
    if (remainingSlots <= 0) {
      toast({
        title: "Limite raggiunto",
        description: `Puoi caricare massimo ${maxPhotos} foto`,
        variant: "destructive",
      });
      return;
    }

    const filesToUpload = Array.from(files).slice(0, remainingSlots);
    setIsUploading(true);
    setUploadProgress(0);

    const newPhotos: string[] = [];
    let totalOriginalSize = 0;
    let totalCompressedSize = 0;
    
    for (let i = 0; i < filesToUpload.length; i++) {
      const file = filesToUpload[i];
      totalOriginalSize += file.size;
      
      try {
        // Compress image with offline-aware settings
        const { blob: compressedBlob, base64 } = await compressImageForUpload(file);
        totalCompressedSize += compressedBlob.size;

        if (isOnline) {
          // Upload to Supabase Storage
          const timestamp = Date.now();
          const randomId = Math.random().toString(36).substring(7);
          const filename = `${sessionId}/${timestamp}-${randomId}.jpg`;
          
          const { uploadAndGetSignedUrl } = await import('@/lib/storageSignedUrl');
          const signedUrl = await uploadAndGetSignedUrl(
            'intervention-photos',
            filename,
            compressedBlob,
            { contentType: 'image/jpeg' }
          );

          newPhotos.push(signedUrl);
          // Mirror into ticket_photos for the MIF gallery
          if (ticketId) {
            void syncTicketPhotoToMachine({
              ticketId,
              photoUrl: signedUrl,
              photoType: "general",
            });
          }
        } else if (base64) {
          // Offline: store as base64 in localStorage
          const offlinePhotos = JSON.parse(localStorage.getItem(OFFLINE_PHOTOS_KEY + sessionId) || '[]');
          const photoId = `offline_${Date.now()}_${Math.random().toString(36).substring(7)}`;
          
          offlinePhotos.push({
            id: photoId,
            base64,
            timestamp: Date.now(),
          });
          
          localStorage.setItem(OFFLINE_PHOTOS_KEY + sessionId, JSON.stringify(offlinePhotos));
          newPhotos.push(base64);
        }
        
        setUploadProgress(((i + 1) / filesToUpload.length) * 100);
      } catch (error) {
        console.error('Error uploading photo:', error);
        toast({
          title: "Errore upload",
          description: `Impossibile caricare ${file.name}`,
          variant: "destructive",
        });
      }
    }

    // Show compression stats
    if (totalOriginalSize > 0) {
      setCompressionStats({
        original: totalOriginalSize,
        compressed: totalCompressedSize,
      });
      setTimeout(() => setCompressionStats(null), 5000);
    }

    if (newPhotos.length > 0) {
      onPhotosChange([...photos, ...newPhotos]);
      toast({
        title: isOnline ? "Foto caricate" : "Foto salvate offline",
        description: isOnline 
          ? `${newPhotos.length} foto caricate con successo`
          : `${newPhotos.length} foto salvate localmente`,
      });
    }

    setIsUploading(false);
    setUploadProgress(0);
    
    // Reset input
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleRemovePhoto = (index: number) => {
    const newPhotos = photos.filter((_, i) => i !== index);
    onPhotosChange(newPhotos);
  };

  const openCamera = () => {
    fileInputRef.current?.click();
  };

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base flex items-center justify-between">
          <span className="flex items-center gap-2">
            <Camera className="h-4 w-4" />
            Foto Intervento
            {!isOnline && (
              <Badge variant="outline" className="text-xs">
                <WifiOff className="h-3 w-3 mr-1" />
                Offline
              </Badge>
            )}
          </span>
          <span className="text-sm font-normal text-muted-foreground">
            {photos.length}/{maxPhotos}
          </span>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Compression stats */}
        {compressionStats && (
          <div className="p-2 bg-green-50 dark:bg-green-950/30 rounded-lg text-xs text-green-700 dark:text-green-400">
            📦 Compresse: {formatBytes(compressionStats.original)} → {formatBytes(compressionStats.compressed)}
            {' '}({Math.round((1 - compressionStats.compressed / compressionStats.original) * 100)}% risparmiato)
          </div>
        )}
        {/* Hidden file input */}
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          multiple
          className="hidden"
          onChange={handleFileSelect}
          disabled={disabled || isUploading}
        />

        {/* Photo grid */}
        {photos.length > 0 && (
          <div className="grid grid-cols-3 gap-2">
            {photos.map((photo, index) => (
              <div key={index} className="relative aspect-square group">
                <img
                  src={photo}
                  alt={`Foto ${index + 1}`}
                  className="w-full h-full object-cover rounded-lg"
                />
                <button
                  onClick={() => handleRemovePhoto(index)}
                  className="absolute top-1 right-1 p-1 bg-red-500 text-white rounded-full opacity-0 group-hover:opacity-100 transition-opacity"
                  disabled={disabled}
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            ))}
          </div>
        )}

        {/* Empty state */}
        {photos.length === 0 && !isUploading && (
          <div className="border-2 border-dashed border-muted-foreground/25 rounded-lg p-8 text-center">
            <ImageIcon className="h-12 w-12 mx-auto text-muted-foreground/50 mb-3" />
            <p className="text-sm text-muted-foreground">
              Nessuna foto ancora
            </p>
          </div>
        )}

        {/* Upload progress */}
        {isUploading && (
          <div className="space-y-2">
            <div className="flex items-center justify-center gap-2">
              <Loader2 className="h-4 w-4 animate-spin" />
              <span className="text-sm">Caricamento in corso...</span>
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
        <div className="grid grid-cols-2 gap-2">
          <Button
            size="lg"
            className="h-14"
            onClick={openCamera}
            disabled={disabled || isUploading || photos.length >= maxPhotos}
          >
            <Camera className="h-5 w-5 mr-2" />
            Scatta Foto
          </Button>
          <Button
            size="lg"
            variant="outline"
            className="h-14"
            onClick={() => {
              const input = fileInputRef.current;
              if (input) {
                input.removeAttribute('capture');
                input.click();
                // Restore capture attribute
                setTimeout(() => input.setAttribute('capture', 'environment'), 100);
              }
            }}
            disabled={disabled || isUploading || photos.length >= maxPhotos}
          >
            <Upload className="h-5 w-5 mr-2" />
            Galleria
          </Button>
        </div>

        <p className="text-xs text-muted-foreground text-center">
          Le foto documentano l'intervento e vengono allegate al ticket
        </p>
      </CardContent>
    </Card>
  );
}
