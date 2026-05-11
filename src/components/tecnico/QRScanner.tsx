import { useState, useEffect, useRef } from "react";
import { Html5Qrcode } from "html5-qrcode";
import { X, Camera, QrCode, AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";

interface QRScannerProps {
  onScan: (machineId: string) => void;
  onClose: () => void;
}

export function QRScanner({ onScan, onClose }: QRScannerProps) {
  const [error, setError] = useState<string | null>(null);
  const [isScanning, setIsScanning] = useState(false);
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let mounted = true;

    const startScanner = async () => {
      if (!containerRef.current) return;

      try {
        const scanner = new Html5Qrcode("qr-reader");
        scannerRef.current = scanner;

        const cameras = await Html5Qrcode.getCameras();
        if (cameras.length === 0) {
          setError("Nessuna fotocamera trovata");
          return;
        }

        // Prefer back camera
        const backCamera = cameras.find(c => 
          c.label.toLowerCase().includes('back') || 
          c.label.toLowerCase().includes('rear') ||
          c.label.toLowerCase().includes('posteriore')
        );
        const cameraId = backCamera?.id || cameras[0].id;

        await scanner.start(
          cameraId,
          {
            fps: 10,
            qrbox: { width: 250, height: 250 },
            aspectRatio: 1,
          },
          (decodedText) => {
            if (mounted) {
              // Parse the QR code - could be machine ID or URL with machine ID
              let machineId = decodedText;
              
              // If it's a URL, try to extract the machine ID
              // Support multiple URL patterns
              if (decodedText.includes('/tecnico/macchina/')) {
                const match = decodedText.match(/\/tecnico\/macchina\/([a-f0-9-]+)/i);
                if (match) machineId = match[1];
              } else if (decodedText.includes('/machine/')) {
                const match = decodedText.match(/\/machine\/([a-f0-9-]+)/i);
                if (match) machineId = match[1];
              } else if (decodedText.includes('machineId=')) {
                const match = decodedText.match(/machineId=([a-f0-9-]+)/i);
                if (match) machineId = match[1];
              }

              // Stop scanner before callback
              scanner.stop().then(() => {
                onScan(machineId);
              }).catch(console.error);
            }
          },
          () => {
            // QR code not detected - this is normal, ignore
          }
        );

        if (mounted) setIsScanning(true);
      } catch (err) {
        console.error("Scanner error:", err);
        if (mounted) {
          if (err instanceof Error && err.message.includes('Permission')) {
            setError("Permesso fotocamera negato. Abilita l'accesso alla fotocamera nelle impostazioni.");
          } else {
            setError("Errore nell'avvio dello scanner");
          }
        }
      }
    };

    startScanner();

    return () => {
      mounted = false;
      if (scannerRef.current?.isScanning) {
        scannerRef.current.stop().catch(console.error);
      }
    };
  }, [onScan]);

  return (
    <div className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center p-4">
      <Card className="w-full max-w-sm">
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-2 text-lg">
              <QrCode className="h-5 w-5" />
              Scansiona QR Macchina
            </CardTitle>
            <Button variant="ghost" size="icon" onClick={onClose}>
              <X className="h-5 w-5" />
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {error ? (
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          ) : (
            <>
              <div 
                ref={containerRef}
                id="qr-reader" 
                className="rounded-lg overflow-hidden bg-muted aspect-square"
              />
              {!isScanning && (
                <div className="flex items-center justify-center py-8">
                  <Camera className="h-8 w-8 animate-pulse text-muted-foreground" />
                </div>
              )}
              <p className="text-sm text-center text-muted-foreground">
                Inquadra il codice QR sulla macchina
              </p>
            </>
          )}
          
          <Button variant="outline" onClick={onClose} className="w-full">
            Annulla
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
