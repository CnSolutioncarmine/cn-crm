import React, { useRef, useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { PenTool, Trash2, Check, WifiOff, Wifi } from 'lucide-react';
import { addItem, getItemsByIndex, OfflineSignature } from '@/utils/indexedDB';
import { toast } from 'sonner';

interface OfflineSignatureCaptureProps {
  ticketId: string;
  onSignatureSaved?: (signature: OfflineSignature) => void;
  existingSignature?: string | null;
}

export const OfflineSignatureCapture: React.FC<OfflineSignatureCaptureProps> = ({
  ticketId,
  onSignatureSaved,
  existingSignature,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [hasSignature, setHasSignature] = useState(false);
  const [signerName, setSignerName] = useState('');
  const [signerRole, setSignerRole] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [pendingSignatures, setPendingSignatures] = useState<number>(0);

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    
    // Check pending signatures
    checkPendingSignatures();

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const checkPendingSignatures = async () => {
    const pending = await getItemsByIndex<OfflineSignature>('signatures', 'synced', 0);
    setPendingSignatures(pending.length);
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Set canvas size
    const rect = canvas.getBoundingClientRect();
    canvas.width = rect.width * 2;
    canvas.height = rect.height * 2;
    ctx.scale(2, 2);
    
    // Set drawing style
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // Draw existing signature if any
    if (existingSignature) {
      const img = new Image();
      img.onload = () => {
        ctx.drawImage(img, 0, 0, rect.width, rect.height);
        setHasSignature(true);
      };
      img.src = existingSignature;
    }
  }, [existingSignature]);

  const getCoordinates = (e: React.TouchEvent | React.MouseEvent) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };

    const rect = canvas.getBoundingClientRect();
    
    if ('touches' in e) {
      return {
        x: e.touches[0].clientX - rect.left,
        y: e.touches[0].clientY - rect.top,
      };
    }
    
    return {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    };
  };

  const startDrawing = (e: React.TouchEvent | React.MouseEvent) => {
    e.preventDefault();
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!ctx) return;

    const { x, y } = getCoordinates(e);
    ctx.beginPath();
    ctx.moveTo(x, y);
    setIsDrawing(true);
  };

  const draw = (e: React.TouchEvent | React.MouseEvent) => {
    if (!isDrawing) return;
    e.preventDefault();
    
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!ctx) return;

    const { x, y } = getCoordinates(e);
    ctx.lineTo(x, y);
    ctx.stroke();
    setHasSignature(true);
  };

  const stopDrawing = () => {
    setIsDrawing(false);
  };

  const clearSignature = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!ctx || !canvas) return;

    const rect = canvas.getBoundingClientRect();
    ctx.clearRect(0, 0, rect.width, rect.height);
    setHasSignature(false);
  };

  const saveSignature = async () => {
    if (!hasSignature || !signerName.trim()) {
      toast.error('Inserisci nome e firma');
      return;
    }

    setIsSaving(true);
    const canvas = canvasRef.current;
    if (!canvas) return;

    try {
      const signatureData = canvas.toDataURL('image/png');
      
      const signature: OfflineSignature = {
        id: `sig_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
        ticketId,
        signatureData,
        signerName: signerName.trim(),
        signerRole: signerRole.trim() || undefined,
        createdAt: new Date().toISOString(),
        synced: 0, // Use 0/1 for IndexedDB compatibility
      };

      await addItem('signatures', signature);
      
      toast.success(
        isOnline 
          ? 'Firma salvata' 
          : 'Firma salvata offline - verrà sincronizzata',
        { duration: 3000 }
      );

      onSignatureSaved?.(signature);
      checkPendingSignatures();
    } catch (error) {
      console.error('Errore salvataggio firma:', error);
      toast.error('Errore nel salvataggio della firma');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center justify-between text-base">
          <div className="flex items-center gap-2">
            <PenTool className="h-4 w-4" />
            Firma Cliente
          </div>
          <div className="flex items-center gap-2 text-sm font-normal">
            {isOnline ? (
              <Wifi className="h-4 w-4 text-green-500" />
            ) : (
              <WifiOff className="h-4 w-4 text-amber-500" />
            )}
            {pendingSignatures > 0 && (
              <span className="text-xs text-muted-foreground">
                {pendingSignatures} da sincronizzare
              </span>
            )}
          </div>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1">
            <Label htmlFor="signerName" className="text-sm">
              Nome *
            </Label>
            <Input
              id="signerName"
              value={signerName}
              onChange={(e) => setSignerName(e.target.value)}
              placeholder="Nome e cognome"
              className="h-9"
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="signerRole" className="text-sm">
              Ruolo
            </Label>
            <Input
              id="signerRole"
              value={signerRole}
              onChange={(e) => setSignerRole(e.target.value)}
              placeholder="es. Responsabile IT"
              className="h-9"
            />
          </div>
        </div>

        <div 
          className="border-2 border-dashed rounded-lg bg-muted/30 touch-none"
          style={{ height: '150px' }}
        >
          <canvas
            ref={canvasRef}
            className="w-full h-full cursor-crosshair rounded-lg"
            onMouseDown={startDrawing}
            onMouseMove={draw}
            onMouseUp={stopDrawing}
            onMouseLeave={stopDrawing}
            onTouchStart={startDrawing}
            onTouchMove={draw}
            onTouchEnd={stopDrawing}
          />
        </div>

        <p className="text-xs text-muted-foreground text-center">
          Firma nell'area sopra con il dito o il mouse
        </p>

        <div className="flex gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={clearSignature}
            disabled={!hasSignature}
            className="flex-1"
          >
            <Trash2 className="h-4 w-4 mr-1" />
            Cancella
          </Button>
          <Button
            size="sm"
            onClick={saveSignature}
            disabled={!hasSignature || !signerName.trim() || isSaving}
            className="flex-1"
          >
            <Check className="h-4 w-4 mr-1" />
            {isSaving ? 'Salvataggio...' : 'Salva Firma'}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
};
