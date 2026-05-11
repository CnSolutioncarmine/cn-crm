import { useState, useRef } from "react";
import { Camera, ImagePlus, X, Trash2, MapPin, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useTicketPhotos, useUploadPhoto, useDeletePhoto, TicketPhoto } from "@/hooks/useTecnicoDocumentation";
import { cn } from "@/lib/utils";
import { useTechnicianGPS } from "@/contexts/TechnicianGPSContext";

interface TecnicoPhotoCaptureProps {
  ticketId: string;
  onComplete?: () => void;
}

export function TecnicoPhotoCapture({ ticketId, onComplete }: TecnicoPhotoCaptureProps) {
  const [activeTab, setActiveTab] = useState<TicketPhoto['photo_type']>('before');
  const [description, setDescription] = useState('');
  const [isCapturing, setIsCapturing] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const gps = useTechnicianGPS();

  const { data: photos = [], isLoading } = useTicketPhotos(ticketId);
  const uploadPhoto = useUploadPhoto();
  const deletePhoto = useDeletePhoto();

  const photoTypes: { type: TicketPhoto['photo_type']; label: string; description: string }[] = [
    { type: 'before', label: 'Prima', description: 'Stato iniziale della macchina' },
    { type: 'issue', label: 'Problema', description: 'Dettaglio del guasto/problema' },
    { type: 'during', label: 'Durante', description: 'Foto durante l\'intervento' },
    { type: 'solution', label: 'Soluzione', description: 'Riparazione effettuata' },
    { type: 'after', label: 'Dopo', description: 'Stato finale della macchina' },
  ];

  const handleFileSelect = async (file: File) => {
    setIsCapturing(true);
    try {
      const fix = await gps.requestFreshFix(5000);
      
      await uploadPhoto.mutateAsync({
        ticketId,
        photoType: activeTab,
        file,
        description: description || undefined,
        latitude: fix?.latitude,
        longitude: fix?.longitude,
      });
      
      setDescription('');
    } finally {
      setIsCapturing(false);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      handleFileSelect(file);
    }
    e.target.value = '';
  };

  const handleDeletePhoto = (photo: TicketPhoto) => {
    deletePhoto.mutate({
      photoId: photo.id,
      photoUrl: photo.photo_url,
      ticketId,
    });
  };

  const filteredPhotos = photos.filter(p => p.photo_type === activeTab);
  const photoCountByType = photoTypes.map(pt => ({
    ...pt,
    count: photos.filter(p => p.photo_type === pt.type).length,
  }));

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-8">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as TicketPhoto['photo_type'])}>
        <TabsList className="w-full grid grid-cols-5 h-auto">
          {photoCountByType.map(({ type, label, count }) => (
            <TabsTrigger 
              key={type} 
              value={type}
              className="flex flex-col py-2 px-1 text-xs relative"
            >
              <span className="font-medium">{label}</span>
              {count > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 bg-primary text-primary-foreground text-[10px] font-bold rounded-full flex items-center justify-center">
                  {count}
                </span>
              )}
            </TabsTrigger>
          ))}
        </TabsList>

        {photoTypes.map(({ type, description: typeDesc }) => (
          <TabsContent key={type} value={type} className="space-y-4 mt-4">
            <p className="text-sm text-muted-foreground">{typeDesc}</p>

            {/* Photo Grid */}
            {filteredPhotos.length > 0 && (
              <div className="grid grid-cols-2 gap-2">
                {filteredPhotos.map((photo) => (
                  <Card key={photo.id} className="relative overflow-hidden">
                    <img 
                      src={photo.photo_url} 
                      alt={photo.description || type}
                      className="w-full h-32 object-cover"
                    />
                    <Button
                      variant="destructive"
                      size="icon"
                      className="absolute top-1 right-1 h-7 w-7"
                      onClick={() => handleDeletePhoto(photo)}
                      disabled={deletePhoto.isPending}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                    {photo.latitude && photo.longitude && (
                      <div className="absolute bottom-1 left-1 bg-black/60 text-white text-[10px] px-1.5 py-0.5 rounded flex items-center gap-1">
                        <MapPin className="h-3 w-3" />
                        GPS
                      </div>
                    )}
                    {photo.description && (
                      <div className="absolute bottom-0 left-0 right-0 bg-black/60 text-white text-xs p-1 truncate">
                        {photo.description}
                      </div>
                    )}
                  </Card>
                ))}
              </div>
            )}

            {/* Capture Controls */}
            <Card>
              <CardContent className="p-4 space-y-3">
                <div>
                  <Label htmlFor="description" className="text-sm">Descrizione (opzionale)</Label>
                  <Input
                    id="description"
                    placeholder="Es: Tamburo usurato..."
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    className="mt-1"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <Button
                    variant="outline"
                    className="h-20 flex-col gap-2"
                    onClick={() => cameraInputRef.current?.click()}
                    disabled={isCapturing || uploadPhoto.isPending}
                  >
                    {isCapturing ? (
                      <Loader2 className="h-6 w-6 animate-spin" />
                    ) : (
                      <Camera className="h-6 w-6" />
                    )}
                    <span className="text-xs">Scatta Foto</span>
                  </Button>

                  <Button
                    variant="outline"
                    className="h-20 flex-col gap-2"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={isCapturing || uploadPhoto.isPending}
                  >
                    {isCapturing ? (
                      <Loader2 className="h-6 w-6 animate-spin" />
                    ) : (
                      <ImagePlus className="h-6 w-6" />
                    )}
                    <span className="text-xs">Da Galleria</span>
                  </Button>
                </div>

                <input
                  ref={cameraInputRef}
                  type="file"
                  accept="image/*"
                  capture="environment"
                  className="hidden"
                  onChange={handleFileChange}
                />
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={handleFileChange}
                />
              </CardContent>
            </Card>
          </TabsContent>
        ))}
      </Tabs>

      {/* Summary */}
      <Card className="bg-muted/50">
        <CardContent className="p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="font-medium">{photos.length} foto totali</p>
              <p className="text-sm text-muted-foreground">
                {photoCountByType.filter(p => p.count > 0).map(p => `${p.count} ${p.label.toLowerCase()}`).join(', ') || 'Nessuna foto'}
              </p>
            </div>
            {onComplete && photos.length > 0 && (
              <Button onClick={onComplete}>
                Continua
              </Button>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
