import { useState, useRef } from "react";
import { Upload, FileSpreadsheet, AlertCircle, CheckCircle } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { parseCSV, parseExcel } from "@/utils/exportUtils";
import { toast } from "sonner";

interface ImportMovementsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onImport: (data: ImportedMovement[]) => void;
}

export interface ImportedMovement {
  tipo: string;
  magazzino: string;
  articolo_sku: string;
  quantita: number;
  note?: string;
}

export function ImportMovementsDialog({ open, onOpenChange, onImport }: ImportMovementsDialogProps) {
  const [importing, setImporting] = useState(false);
  const [preview, setPreview] = useState<ImportedMovement[]>([]);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setError(null);
    setImporting(true);

    try {
      let data: Record<string, string>[];
      
      if (file.name.endsWith('.csv')) {
        data = await parseCSV(file);
      } else if (file.name.endsWith('.xlsx') || file.name.endsWith('.xls')) {
        data = await parseExcel(file);
      } else {
        throw new Error('Formato file non supportato. Usa CSV o Excel.');
      }

      // Map to expected format
      const mapped: ImportedMovement[] = data.map(row => ({
        tipo: row['Tipo'] || row['tipo'] || 'in',
        magazzino: row['Magazzino'] || row['magazzino'] || '',
        articolo_sku: row['SKU'] || row['sku'] || row['Articolo SKU'] || '',
        quantita: parseInt(row['Quantità'] || row['quantita'] || '0', 10),
        note: row['Note'] || row['note'] || '',
      }));

      setPreview(mapped.slice(0, 5)); // Preview first 5 rows
      
      if (mapped.length === 0) {
        throw new Error('Nessun dato trovato nel file');
      }

      toast.success(`${mapped.length} righe pronte per l'importazione`);
      
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Errore durante la lettura del file');
    } finally {
      setImporting(false);
    }
  };

  const handleImport = async () => {
    if (preview.length === 0) return;
    
    // In a real implementation, this would call the API
    onImport(preview);
    toast.success('Importazione completata');
    onOpenChange(false);
    setPreview([]);
  };

  const downloadTemplate = () => {
    const template = [
      { 'Tipo': 'in', 'Magazzino': 'Magazzino Principale', 'SKU': 'TNR-001', 'Quantità': '10', 'Note': 'Carico iniziale' },
      { 'Tipo': 'out', 'Magazzino': 'Magazzino Principale', 'SKU': 'TNR-002', 'Quantità': '5', 'Note': 'Scarico per intervento' },
    ];
    
    const csv = [
      Object.keys(template[0]).join(';'),
      ...template.map(row => Object.values(row).join(';'))
    ].join('\n');

    const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = 'template_movimenti.csv';
    link.click();
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Importa Movimenti</DialogTitle>
          <DialogDescription>
            Carica un file CSV o Excel con i movimenti da importare
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="border-2 border-dashed rounded-lg p-6 text-center">
            <input
              type="file"
              ref={fileInputRef}
              onChange={handleFileSelect}
              accept=".csv,.xlsx,.xls"
              className="hidden"
            />
            <FileSpreadsheet className="h-10 w-10 mx-auto text-muted-foreground mb-2" />
            <Button 
              variant="secondary" 
              onClick={() => fileInputRef.current?.click()}
              disabled={importing}
            >
              <Upload className="h-4 w-4 mr-2" />
              Seleziona File
            </Button>
            <p className="text-xs text-muted-foreground mt-2">
              Formati supportati: CSV, Excel (.xlsx, .xls)
            </p>
          </div>

          {error && (
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          {preview.length > 0 && (
            <Alert>
              <CheckCircle className="h-4 w-4" />
              <AlertDescription>
                {preview.length} righe pronte. Anteprima:
                <ul className="mt-2 text-xs space-y-1">
                  {preview.slice(0, 3).map((row, i) => (
                    <li key={i}>
                      {row.tipo.toUpperCase()} - {row.articolo_sku} x{row.quantita}
                    </li>
                  ))}
                </ul>
              </AlertDescription>
            </Alert>
          )}

          <div className="flex justify-between">
            <Button variant="link" size="sm" onClick={downloadTemplate}>
              Scarica template
            </Button>
            <div className="space-x-2">
              <Button variant="outline" onClick={() => onOpenChange(false)}>
                Annulla
              </Button>
              <Button 
                onClick={handleImport} 
                disabled={preview.length === 0}
              >
                Importa
              </Button>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
