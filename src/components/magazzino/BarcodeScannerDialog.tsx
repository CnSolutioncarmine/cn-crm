import { useState, useEffect, useRef } from "react";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Scan, Package, MapPin, Tag, Loader2 } from "lucide-react";
import { useBarcodeLookup } from "@/hooks/useWarehouseAdvanced";

interface BarcodeScannerDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onScan?: (result: any) => void;
}

export function BarcodeScannerDialog({ 
  open, 
  onOpenChange, 
  onScan 
}: BarcodeScannerDialogProps) {
  const [barcode, setBarcode] = useState('');
  const [lastResult, setLastResult] = useState<any>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const barcodeLookup = useBarcodeLookup();

  useEffect(() => {
    if (open) {
      setTimeout(() => inputRef.current?.focus(), 100);
    }
  }, [open]);

  const handleScan = async () => {
    if (!barcode.trim()) return;
    
    try {
      const result = await barcodeLookup.mutateAsync(barcode.trim());
      setLastResult(result);
      onScan?.(result);
    } catch (error) {
      setLastResult(null);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      handleScan();
    }
  };

  const getEntityIcon = (type: string) => {
    switch (type) {
      case 'consumable': return <Package className="h-5 w-5" />;
      case 'location': return <MapPin className="h-5 w-5" />;
      case 'lot': return <Tag className="h-5 w-5" />;
      default: return <Scan className="h-5 w-5" />;
    }
  };

  const getEntityLabel = (type: string) => {
    switch (type) {
      case 'consumable': return 'Articolo';
      case 'location': return 'Ubicazione';
      case 'lot': return 'Lotto';
      case 'warehouse': return 'Magazzino';
      default: return type;
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Scan className="h-5 w-5" />
            Scanner Barcode
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          <div className="flex gap-2">
            <Input
              ref={inputRef}
              value={barcode}
              onChange={(e) => setBarcode(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Scansiona o inserisci barcode..."
              className="font-mono"
              autoFocus
            />
            <Button 
              onClick={handleScan}
              disabled={barcodeLookup.isPending || !barcode.trim()}
            >
              {barcodeLookup.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Scan className="h-4 w-4" />
              )}
            </Button>
          </div>

          <p className="text-sm text-muted-foreground text-center">
            Scansiona un barcode o inseriscilo manualmente e premi Invio
          </p>

          {barcodeLookup.isError && (
            <Card className="border-destructive">
              <CardContent className="pt-4">
                <p className="text-destructive text-center">
                  Barcode non trovato nel sistema
                </p>
              </CardContent>
            </Card>
          )}

          {lastResult && (
            <Card>
              <CardContent className="pt-4">
                <div className="flex items-start gap-3">
                  <div className="p-2 bg-primary/10 rounded-lg">
                    {getEntityIcon(lastResult.entity_type)}
                  </div>
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-1">
                      <Badge variant="outline">
                        {getEntityLabel(lastResult.entity_type)}
                      </Badge>
                    </div>
                    <p className="font-medium text-lg">{lastResult.entity_name}</p>
                    
                    {lastResult.entity_details && (
                      <div className="mt-2 space-y-1 text-sm text-muted-foreground">
                        {lastResult.entity_type === 'consumable' && (
                          <>
                            <p>SKU: {lastResult.entity_details.sku}</p>
                            <p>Tipo: {lastResult.entity_details.type}</p>
                            <p>Quantità: {lastResult.entity_details.quantity}</p>
                          </>
                        )}
                        {lastResult.entity_type === 'lot' && (
                          <>
                            <p>Batch: {lastResult.entity_details.batch}</p>
                            <p>Scadenza: {lastResult.entity_details.expiry}</p>
                            <p>Rimanenti: {lastResult.entity_details.remaining}</p>
                          </>
                        )}
                        {lastResult.entity_type === 'location' && (
                          <>
                            <p>Corridoio: {lastResult.entity_details.aisle}</p>
                            <p>Scaffale: {lastResult.entity_details.rack}</p>
                            <p>Ripiano: {lastResult.entity_details.shelf}</p>
                          </>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              Chiudi
            </Button>
            {lastResult && onScan && (
              <Button onClick={() => {
                onScan(lastResult);
                setBarcode('');
                setLastResult(null);
                inputRef.current?.focus();
              }}>
                Usa e Continua
              </Button>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
