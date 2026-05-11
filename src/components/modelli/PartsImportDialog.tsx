import { useState, useRef } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Upload, FileSpreadsheet, Loader2, AlertCircle, Sparkles } from "lucide-react";
import { useAddModelPart } from "@/hooks/useMachineModels";
import { toast } from "sonner";

interface ParsedPart {
  part_number: string;
  description: string;
  part_type: string;
  ref_no: string;
  specification: string;
  manufacturer_code: string;
  quantity: number;
  sales_price: number | null;
  remark: string;
  is_critical: boolean;
  is_frequent: boolean;
  usage_notes: string;
  selected: boolean;
}

interface PartsImportDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  modelId: string;
  companyId: string;
  onImportComplete?: () => void;
}

export function PartsImportDialog({
  open,
  onOpenChange,
  modelId,
  companyId,
  onImportComplete,
}: PartsImportDialogProps) {
  const [step, setStep] = useState<"upload" | "preview" | "importing">("upload");
  const [parsedParts, setParsedParts] = useState<ParsedPart[]>([]);
  const [importProgress, setImportProgress] = useState(0);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const addPart = useAddModelPart();

  const parseCSVLine = (line: string): string[] => {
    const result: string[] = [];
    let current = "";
    let inQuotes = false;
    
    for (let i = 0; i < line.length; i++) {
      const char = line[i];
      
      if (char === '"') {
        inQuotes = !inQuotes;
      } else if ((char === ',' || char === ';' || char === '\t') && !inQuotes) {
        result.push(current.trim().replace(/^"|"$/g, ""));
        current = "";
      } else {
        current += char;
      }
    }
    result.push(current.trim().replace(/^"|"$/g, ""));
    
    return result;
  };

  const parseCSV = (content: string): ParsedPart[] => {
    const lines = content.split(/\r?\n/).filter(line => line.trim());
    if (lines.length < 2) return [];

    // Get headers (first line)
    const headers = parseCSVLine(lines[0]).map(h => h.trim().toLowerCase());
    
    // Map column names - support both English and Italian
    const colMap = {
      product_name: headers.findIndex(h => 
        h.includes("product") || h.includes("prodotto") || h.includes("modello")
      ),
      part_category: headers.findIndex(h => 
        h.includes("category") || h.includes("categoria") || h.includes("tipo")
      ),
      ref_no: headers.findIndex(h => 
        h.includes("refno") || h.includes("ref") || h.includes("rif") || h === "refno."
      ),
      part_code: headers.findIndex(h => 
        h.includes("part code") || h.includes("codice") || h.includes("code") || h === "part code"
      ),
      part_name: headers.findIndex(h => 
        h.includes("part name") || h.includes("nome") || h.includes("descrizione") || h === "part name"
      ),
      specification: headers.findIndex(h => 
        h.includes("specification") || h.includes("specifica")
      ),
      manufacturer_code: headers.findIndex(h => 
        h.includes("manufacturer") || h.includes("produttore") || h.includes("oem")
      ),
      quantity: headers.findIndex(h => 
        h === "qty" || h.includes("quantity") || h.includes("quantità") || h.includes("qta")
      ),
      sales_price: headers.findIndex(h => 
        h.includes("price") || h.includes("prezzo") || h.includes("sales")
      ),
      remark: headers.findIndex(h => 
        h.includes("remark") || h.includes("note") || h.includes("commento")
      ),
    };

    // Parse data rows
    const parts: ParsedPart[] = [];
    for (let i = 1; i < lines.length; i++) {
      const values = parseCSVLine(lines[i]);
      if (values.length < 2) continue;
      
      // Get part name/description - this is required
      const description = colMap.part_name >= 0 ? values[colMap.part_name] : 
                         colMap.part_code >= 0 ? values[colMap.part_code + 1] : values[4] || "";
      if (!description?.trim()) continue;

      // Parse quantity
      let quantity = 1;
      if (colMap.quantity >= 0 && values[colMap.quantity]) {
        const parsed = parseInt(values[colMap.quantity], 10);
        if (!isNaN(parsed) && parsed > 0) quantity = parsed;
      }

      // Parse price
      let salesPrice: number | null = null;
      if (colMap.sales_price >= 0 && values[colMap.sales_price]) {
        const priceStr = values[colMap.sales_price].replace(/[€$,]/g, "").trim();
        const parsed = parseFloat(priceStr);
        if (!isNaN(parsed)) salesPrice = parsed;
      }

      // Map category to part type
      const category = colMap.part_category >= 0 ? values[colMap.part_category] : "";
      
      parts.push({
        part_number: colMap.part_code >= 0 ? values[colMap.part_code] : values[3] || "",
        description: description.trim(),
        part_type: mapPartType(category),
        ref_no: colMap.ref_no >= 0 ? values[colMap.ref_no]?.replace(/'/g, "") : "",
        specification: colMap.specification >= 0 ? values[colMap.specification] : "",
        manufacturer_code: colMap.manufacturer_code >= 0 ? values[colMap.manufacturer_code] : "",
        quantity,
        sales_price: salesPrice,
        remark: colMap.remark >= 0 ? values[colMap.remark] : "",
        is_critical: false,
        is_frequent: false,
        usage_notes: "",
        selected: true,
      });
    }

    return parts;
  };

  const mapPartType = (type: string): string => {
    const lower = (type || "").toLowerCase();
    if (lower.includes("accessori")) return "accessory";
    if (lower.includes("consumab")) return "consumable";
    if (lower.includes("kit")) return "kit";
    if (lower.includes("adf") || lower.includes("document feeder")) return "spare_part";
    if (lower.includes("drum") || lower.includes("tamburo")) return "consumable";
    if (lower.includes("toner")) return "consumable";
    return "spare_part";
  };

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.name.endsWith(".csv")) {
      toast.error("Seleziona un file CSV");
      return;
    }

    try {
      const content = await file.text();
      const parts = parseCSV(content);
      
      if (parts.length === 0) {
        toast.error("Nessun dato trovato nel CSV");
        return;
      }

      setParsedParts(parts);
      setStep("preview");
      toast.success(`Trovati ${parts.length} ricambi`);
    } catch (error) {
      toast.error("Errore nella lettura del file");
    }
  };

  const toggleSelectAll = (checked: boolean) => {
    setParsedParts(parts => parts.map(p => ({ ...p, selected: checked })));
  };

  const toggleSelect = (index: number) => {
    setParsedParts(parts => 
      parts.map((p, i) => i === index ? { ...p, selected: !p.selected } : p)
    );
  };

  const handleImport = async () => {
    const toImport = parsedParts.filter(p => p.selected);
    if (toImport.length === 0) {
      toast.error("Seleziona almeno un ricambio da importare");
      return;
    }

    setStep("importing");
    setImportProgress(0);

    let imported = 0;
    let failed = 0;

    for (const part of toImport) {
      try {
        await addPart.mutateAsync({
          model_id: modelId,
          company_id: companyId,
          part_type: part.part_type,
          part_number: part.part_number || null,
          description: part.description,
          consumable_id: null,
          is_critical: part.is_critical,
          is_frequent: part.is_frequent,
          usage_notes: part.usage_notes || null,
          ref_no: part.ref_no || null,
          specification: part.specification || null,
          manufacturer_code: part.manufacturer_code || null,
          quantity: part.quantity,
          sales_price: part.sales_price,
          remark: part.remark || null,
        });
        imported++;
      } catch {
        failed++;
      }
      setImportProgress(Math.round(((imported + failed) / toImport.length) * 100));
    }

    toast.success(`Importati ${imported} ricambi${failed > 0 ? `, ${failed} errori` : ""}`);
    onImportComplete?.();
    handleClose();
  };

  const handleClose = () => {
    setStep("upload");
    setParsedParts([]);
    setImportProgress(0);
    if (fileInputRef.current) fileInputRef.current.value = "";
    onOpenChange(false);
  };

  const selectedCount = parsedParts.filter(p => p.selected).length;

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-5xl max-h-[85vh]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileSpreadsheet className="h-5 w-5 text-primary" />
            Importa Part-List da CSV
          </DialogTitle>
          <DialogDescription>
            Supporta formato completo: Product Name, Part Category, RefNo, Part Code, Part Name, Specification, Manufacturer Code, Qty, Sales Price, Remark
          </DialogDescription>
        </DialogHeader>

        {step === "upload" && (
          <div className="py-8">
            <div 
              className="border-2 border-dashed rounded-lg p-12 text-center hover:border-primary/50 transition-colors cursor-pointer"
              onClick={() => fileInputRef.current?.click()}
            >
              <Upload className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
              <p className="text-lg font-medium mb-2">Trascina qui il file CSV</p>
              <p className="text-sm text-muted-foreground mb-4">oppure clicca per selezionare</p>
              <Button variant="outline" type="button">
                Seleziona File
              </Button>
              <input
                ref={fileInputRef}
                type="file"
                accept=".csv"
                className="hidden"
                onChange={handleFileSelect}
              />
            </div>
            
            <div className="mt-6 p-4 bg-muted/50 rounded-lg">
              <h4 className="font-medium mb-2 flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-primary" />
                Colonne supportate
              </h4>
              <div className="flex flex-wrap gap-2 text-sm">
                {["Product Name", "Part Category", "RefNo", "Part Code", "Part Name", "Specification", "Manufacturer Code", "Qty", "Sales Price", "Remark"].map(col => (
                  <Badge key={col} variant="secondary" className="font-mono text-xs">
                    {col}
                  </Badge>
                ))}
              </div>
            </div>
          </div>
        )}

        {step === "preview" && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Checkbox
                  checked={selectedCount === parsedParts.length}
                  onCheckedChange={(checked) => toggleSelectAll(checked as boolean)}
                />
                <Label>Seleziona tutti</Label>
              </div>
              <Badge variant="secondary">
                {selectedCount} di {parsedParts.length} selezionati
              </Badge>
            </div>

            <ScrollArea className="h-[400px] border rounded-lg">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-10 sticky left-0 bg-background"></TableHead>
                    <TableHead className="min-w-[80px]">RefNo</TableHead>
                    <TableHead className="min-w-[100px]">Codice</TableHead>
                    <TableHead className="min-w-[200px]">Descrizione</TableHead>
                    <TableHead className="min-w-[120px]">Categoria</TableHead>
                    <TableHead className="min-w-[150px]">Specifica</TableHead>
                    <TableHead className="min-w-[120px]">Cod. Prod.</TableHead>
                    <TableHead className="w-16 text-center">Qtà</TableHead>
                    <TableHead className="min-w-[80px] text-right">Prezzo</TableHead>
                    <TableHead className="min-w-[100px]">Note</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {parsedParts.map((part, index) => (
                    <TableRow key={index} className={!part.selected ? "opacity-50" : ""}>
                      <TableCell className="sticky left-0 bg-background">
                        <Checkbox
                          checked={part.selected}
                          onCheckedChange={() => toggleSelect(index)}
                        />
                      </TableCell>
                      <TableCell className="font-mono text-xs text-muted-foreground">
                        {part.ref_no || "-"}
                      </TableCell>
                      <TableCell className="font-mono text-sm font-medium">
                        {part.part_number || "-"}
                      </TableCell>
                      <TableCell className="max-w-[250px]">
                        <span className="line-clamp-2">{part.description}</span>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className="text-xs">
                          {part.part_type}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground max-w-[150px]">
                        <span className="line-clamp-1">{part.specification || "-"}</span>
                      </TableCell>
                      <TableCell className="font-mono text-xs">
                        {part.manufacturer_code || "-"}
                      </TableCell>
                      <TableCell className="text-center">
                        {part.quantity}
                      </TableCell>
                      <TableCell className="text-right font-mono text-sm">
                        {part.sales_price ? `€${part.sales_price.toFixed(2)}` : "-"}
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {part.remark || "-"}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </ScrollArea>

            <DialogFooter>
              <Button variant="outline" onClick={handleClose}>
                Annulla
              </Button>
              <Button onClick={handleImport} disabled={selectedCount === 0}>
                Importa {selectedCount} ricambi
              </Button>
            </DialogFooter>
          </div>
        )}

        {step === "importing" && (
          <div className="py-12 text-center">
            <Loader2 className="h-12 w-12 mx-auto text-primary animate-spin mb-4" />
            <p className="text-lg font-medium mb-2">Importazione in corso...</p>
            <div className="w-full max-w-xs mx-auto bg-muted rounded-full h-2 overflow-hidden">
              <div 
                className="h-full bg-primary transition-all duration-300"
                style={{ width: `${importProgress}%` }}
              />
            </div>
            <p className="text-sm text-muted-foreground mt-2">{importProgress}%</p>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
