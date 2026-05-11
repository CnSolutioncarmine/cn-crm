import { useState, useEffect, useRef, useCallback } from "react";
import { Html5Qrcode } from "html5-qrcode";
import { X, Camera, ScanBarcode, Package, Plus, Search, AlertCircle, CheckCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { useConsumables, useAddTicketMaterial } from "@/hooks/useTicketMaterials";

interface TecnicoBarcodeMaterialScannerProps {
  ticketId: string;
  onClose: () => void;
}

export function TecnicoBarcodeMaterialScanner({ ticketId, onClose }: TecnicoBarcodeMaterialScannerProps) {
  const [error, setError] = useState<string | null>(null);
  const [isScanning, setIsScanning] = useState(false);
  const [scannedCode, setScannedCode] = useState<string | null>(null);
  const [manualCode, setManualCode] = useState("");
  const [matchedParts, setMatchedParts] = useState<any[]>([]);
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const { data: consumables = [] } = useConsumables();
  const addMaterial = useAddTicketMaterial();

  const searchByCode = useCallback((code: string) => {
    setScannedCode(code);
    const matches = consumables.filter(c =>
      c.sku?.toLowerCase() === code.toLowerCase() ||
      c.sku?.toLowerCase().includes(code.toLowerCase()) ||
      c.name?.toLowerCase().includes(code.toLowerCase())
    );
    setMatchedParts(matches);
    
    if (matches.length === 0) {
      toast.info(`Codice "${code}" non trovato nel catalogo`);
    }
  }, [consumables]);

  useEffect(() => {
    let mounted = true;

    const startScanner = async () => {
      if (!containerRef.current) return;

      try {
        const scanner = new Html5Qrcode("barcode-reader");
        scannerRef.current = scanner;

        const cameras = await Html5Qrcode.getCameras();
        if (cameras.length === 0) {
          setError("Nessuna fotocamera trovata");
          return;
        }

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
            qrbox: { width: 280, height: 150 },
            aspectRatio: 1.5,
          },
          (decodedText) => {
            if (mounted) {
              scanner.pause(true);
              searchByCode(decodedText);
            }
          },
          () => {}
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
  }, [searchByCode]);

  const handleAddPart = (part: any) => {
    addMaterial.mutate(
      {
        ticket_id: ticketId,
        material_name: part.name,
        material_code: part.sku,
        quantity: 1,
        unit_cost: part.sale_price || part.purchase_cost || 0,
        from_stock: true,
      },
      {
        onSuccess: () => {
          toast.success(`${part.name} aggiunto ai materiali`);
          setScannedCode(null);
          setMatchedParts([]);
          // Resume scanning
          if (scannerRef.current) {
            try { scannerRef.current.resume(); } catch {}
          }
        },
      }
    );
  };

  const handleManualSearch = () => {
    if (manualCode.trim()) {
      searchByCode(manualCode.trim());
    }
  };

  const handleRescan = () => {
    setScannedCode(null);
    setMatchedParts([]);
    if (scannerRef.current) {
      try { scannerRef.current.resume(); } catch {}
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center p-4">
      <Card className="w-full max-w-sm max-h-[90vh] overflow-y-auto">
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-2 text-lg">
              <ScanBarcode className="h-5 w-5" />
              Scansiona Ricambio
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
              {!scannedCode && (
                <>
                  <div
                    ref={containerRef}
                    id="barcode-reader"
                    className="rounded-lg overflow-hidden bg-muted"
                  />
                  {!isScanning && (
                    <div className="flex items-center justify-center py-8">
                      <Camera className="h-8 w-8 animate-pulse text-muted-foreground" />
                    </div>
                  )}
                  <p className="text-sm text-center text-muted-foreground">
                    Inquadra il barcode o QR del ricambio
                  </p>
                </>
              )}

              {/* Manual search */}
              <div className="flex gap-2">
                <Input
                  placeholder="Codice manuale..."
                  value={manualCode}
                  onChange={(e) => setManualCode(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleManualSearch()}
                />
                <Button size="icon" variant="outline" onClick={handleManualSearch}>
                  <Search className="h-4 w-4" />
                </Button>
              </div>

              {/* Scanned code result */}
              {scannedCode && (
                <div className="space-y-3">
                  <div className="flex items-center gap-2">
                    <Badge variant="secondary" className="font-mono">
                      {scannedCode}
                    </Badge>
                    <Button variant="ghost" size="sm" onClick={handleRescan}>
                      Scansiona altro
                    </Button>
                  </div>

                  {matchedParts.length > 0 ? (
                    <div className="space-y-2">
                      <p className="text-sm font-medium text-muted-foreground">
                        {matchedParts.length} ricambi trovati
                      </p>
                      {matchedParts.map((part) => (
                        <Card key={part.id} className="border">
                          <CardContent className="p-3">
                            <div className="flex items-center justify-between">
                              <div className="flex-1 min-w-0">
                                <p className="text-sm font-medium truncate">{part.name}</p>
                                <p className="text-xs text-muted-foreground font-mono">{part.sku}</p>
                                {part.sale_price && (
                                  <p className="text-xs font-medium text-primary">
                                    €{part.sale_price.toFixed(2)}
                                  </p>
                                )}
                              </div>
                              <Button
                                size="sm"
                                onClick={() => handleAddPart(part)}
                                disabled={addMaterial.isPending}
                              >
                                <Plus className="h-4 w-4 mr-1" />
                                Aggiungi
                              </Button>
                            </div>
                          </CardContent>
                        </Card>
                      ))}
                    </div>
                  ) : (
                    <Alert>
                      <Package className="h-4 w-4" />
                      <AlertDescription>
                        Nessun ricambio trovato per "{scannedCode}". 
                        Puoi aggiungerlo manualmente dai materiali.
                      </AlertDescription>
                    </Alert>
                  )}
                </div>
              )}
            </>
          )}

          <Button variant="outline" onClick={onClose} className="w-full">
            Chiudi
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
