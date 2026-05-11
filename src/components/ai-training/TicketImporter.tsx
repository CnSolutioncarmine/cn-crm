import { useState, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { 
  Upload, FileSpreadsheet, AlertCircle, CheckCircle2, 
  ArrowRight, ArrowLeft, Loader2, RefreshCw 
} from "lucide-react";
import { useDropzone } from "react-dropzone";
import * as XLSX from "xlsx";
import { ColumnMappingStep } from "./ColumnMappingStep";
import { supabase } from "@/integrations/supabase/client";
import { useCompanyContext } from "@/contexts/CompanyContext";
import { toast } from "sonner";
import { normalizeBrand, normalizeModel, extractBrandFromModel } from "@/lib/brand-model-normalizer";
import { lookupBrand } from "@/lib/brand-lookup-service";

interface ParsedData {
  headers: string[];
  rows: Record<string, string>[];
  fileName: string;
  fileType: string;
}

interface ColumnMapping {
  problem_description: string | null;
  solution_summary: string | null;
  machine_brand: string | null;
  machine_model: string | null;
  status: string | null;
}

interface ImportResult {
  total: number;
  created: number;
  updated: number;
  skipped: number;
  errors: string[];
}

type Step = "upload" | "preview" | "mapping" | "processing" | "complete";

export function TicketImporter() {
  const { currentCompany } = useCompanyContext();
  const [step, setStep] = useState<Step>("upload");
  const [parsedData, setParsedData] = useState<ParsedData | null>(null);
  const [mapping, setMapping] = useState<ColumnMapping>({
    problem_description: null,
    solution_summary: null,
    machine_brand: null,
    machine_model: null,
    status: null,
  });
  const [filterClosedOnly, setFilterClosedOnly] = useState(true);
  const [filterWithResolution, setFilterWithResolution] = useState(true);
  const [processing, setProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState<ImportResult | null>(null);

  const parseFile = async (file: File): Promise<ParsedData> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        try {
          const data = e.target?.result;
          let workbook: XLSX.WorkBook;
          
          if (file.name.endsWith(".csv")) {
            workbook = XLSX.read(data, { type: "string" });
          } else {
            workbook = XLSX.read(data, { type: "binary" });
          }

          const sheetName = workbook.SheetNames[0];
          const sheet = workbook.Sheets[sheetName];
          const jsonData = XLSX.utils.sheet_to_json<Record<string, string>>(sheet, { 
            header: undefined,
            defval: "" 
          });

          if (jsonData.length === 0) {
            reject(new Error("Il file è vuoto"));
            return;
          }

          const headers = Object.keys(jsonData[0]);
          
          resolve({
            headers,
            rows: jsonData,
            fileName: file.name,
            fileType: file.name.split(".").pop() || "unknown",
          });
        } catch (error) {
          reject(error);
        }
      };
      reader.onerror = () => reject(new Error("Errore nella lettura del file"));
      
      if (file.name.endsWith(".csv")) {
        reader.readAsText(file);
      } else {
        reader.readAsBinaryString(file);
      }
    });
  };

  const onDrop = useCallback(async (acceptedFiles: File[]) => {
    const file = acceptedFiles[0];
    if (!file) return;

    try {
      const data = await parseFile(file);
      setParsedData(data);
      setStep("preview");
      
      // Auto-suggest mapping
      autoSuggestMapping(data.headers);
    } catch (error: any) {
      toast.error("Errore nel parsing del file", {
        description: error.message,
      });
    }
  }, []);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      "text/csv": [".csv"],
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": [".xlsx"],
      "application/vnd.ms-excel": [".xls"],
    },
    maxFiles: 1,
  });

  const autoSuggestMapping = (headers: string[]) => {
    const lowercaseHeaders = headers.map(h => h.toLowerCase());
    
    const findMatch = (patterns: string[]): string | null => {
      for (const pattern of patterns) {
        const idx = lowercaseHeaders.findIndex(h => h.includes(pattern));
        if (idx >= 0) return headers[idx];
      }
      return null;
    };

    setMapping({
      problem_description: findMatch(["oggetto", "subject", "titolo", "problema", "descrizione"]),
      solution_summary: findMatch(["risoluzione", "soluzione", "chiusura", "resolution", "note"]),
      machine_brand: findMatch(["marca", "brand", "produttore", "manufacturer"]),
      machine_model: findMatch(["modello", "model", "tipo"]),
      status: findMatch(["stato", "status"]),
    });
  };

  const processImport = async () => {
    if (!parsedData || !currentCompany?.id) return;
    
    setProcessing(true);
    setStep("processing");
    setProgress(0);

    const results: ImportResult = {
      total: parsedData.rows.length,
      created: 0,
      updated: 0,
      skipped: 0,
      errors: [],
    };

    try {
      const { data: { user } } = await supabase.auth.getUser();

      // Create import job record
      const { data: importJob, error: jobError } = await supabase
        .from("ai_import_jobs")
        .insert({
          company_id: currentCompany.id,
          file_name: parsedData.fileName,
          file_type: parsedData.fileType as "csv" | "xlsx" | "xls",
          column_mapping: mapping as any,
          total_rows: parsedData.rows.length,
          status: "processing",
          created_by: user?.id,
        })
        .select()
        .single();

      if (jobError) throw jobError;

      // Process rows
      for (let i = 0; i < parsedData.rows.length; i++) {
        const row = parsedData.rows[i];
        setProgress(Math.round(((i + 1) / parsedData.rows.length) * 100));

        // Skip if filtering by status
        if (filterClosedOnly && mapping.status) {
          const status = row[mapping.status]?.toLowerCase() || "";
          if (!status.includes("chius") && !status.includes("closed") && !status.includes("risolt")) {
            results.skipped++;
            continue;
          }
        }

        // Skip if no resolution
        const resolution = mapping.solution_summary ? row[mapping.solution_summary] : null;
        if (filterWithResolution && (!resolution || resolution.trim().length < 5)) {
          results.skipped++;
          continue;
        }

        const problemDesc = mapping.problem_description ? row[mapping.problem_description] : null;
        
        // Handle brand - can be from catalog (@catalog:Brand) or from column
        let brand = "Generico";
        let model = "Generico";
        
        if (mapping.machine_brand) {
          if (mapping.machine_brand.startsWith("@catalog:")) {
            brand = mapping.machine_brand.replace("@catalog:", "");
          } else {
            brand = row[mapping.machine_brand] || "Generico";
          }
        }
        
        // Handle model - can be from catalog (@catalog:Model) or from column
        if (mapping.machine_model) {
          if (mapping.machine_model.startsWith("@catalog:")) {
            model = mapping.machine_model.replace("@catalog:", "");
          } else {
            model = row[mapping.machine_model] || "Generico";
          }
        }
        
        // Normalize brand and model names
        brand = normalizeBrand(brand);
        model = normalizeModel(model);
        
        // If brand is still "Generico" but we have a model, try to extract/lookup brand
        if (brand === "GENERICO" && model !== "GENERICO") {
          const extracted = extractBrandFromModel(model);
          if (extracted.brand) {
            brand = extracted.brand;
            model = normalizeModel(extracted.model);
          } else {
            // Try AI lookup for unknown models (only for first few rows to avoid rate limits)
            if (i < 10) {
              try {
                const lookedUpBrand = await lookupBrand(model);
                if (lookedUpBrand) {
                  brand = lookedUpBrand;
                }
              } catch (err) {
                console.warn("Brand lookup failed for:", model, err);
              }
            }
          }
        }

        if (!problemDesc || problemDesc.trim().length < 5) {
          results.skipped++;
          continue;
        }

        // Extract keywords from problem description (simple tokenization)
        const keywords = extractKeywords(problemDesc);

        try {
          const { error: insertError } = await supabase.from("ai_learned_solutions").insert({
            company_id: currentCompany.id,
            machine_brand: brand,
            machine_model: model,
            problem_description: problemDesc,
            solution_summary: resolution || "",
            problem_keywords: keywords,
            source_type: "imported",
            source_import_id: importJob.id,
            is_verified: false, // Needs validation
            created_by: user?.id,
            confidence_score: 0.7,
            success_count: 0,
            failure_count: 0,
          });

          if (insertError) {
            if (insertError.code === "23505") {
              results.updated++;
            } else {
              results.errors.push(`Riga ${i + 1}: ${insertError.message}`);
            }
          } else {
            results.created++;
          }
        } catch (err: any) {
          results.errors.push(`Riga ${i + 1}: ${err.message}`);
        }
      }

      // Update import job
      await supabase
        .from("ai_import_jobs")
        .update({
          status: "completed",
          processed_rows: parsedData.rows.length,
          solutions_created: results.created,
          solutions_updated: results.updated,
          skipped_rows: results.skipped,
          error_log: results.errors.length > 0 ? results.errors as any : null,
          completed_at: new Date().toISOString(),
        })
        .eq("id", importJob.id);

      setResult(results);
      setStep("complete");
      toast.success("Importazione completata!");
    } catch (error: any) {
      console.error("Import error:", error);
      toast.error("Errore durante l'importazione", {
        description: error.message,
      });
      setStep("mapping");
    } finally {
      setProcessing(false);
    }
  };

  const extractKeywords = (text: string): string[] => {
    const stopWords = new Set([
      "il", "lo", "la", "i", "gli", "le", "un", "uno", "una",
      "di", "a", "da", "in", "con", "su", "per", "tra", "fra",
      "e", "o", "ma", "che", "non", "si", "è", "sono", "ha",
      "the", "a", "an", "is", "are", "was", "were", "be", "been",
      "and", "or", "but", "in", "on", "at", "to", "for", "of"
    ]);

    const words = text
      .toLowerCase()
      .replace(/[^a-zA-Z0-9àèéìòùÀÈÉÌÒÙ\s]/g, " ")
      .split(/\s+/)
      .filter(w => w.length > 2 && !stopWords.has(w));

    // Get unique words, prioritize longer ones
    const unique = [...new Set(words)];
    return unique.slice(0, 10);
  };

  const reset = () => {
    setStep("upload");
    setParsedData(null);
    setMapping({
      problem_description: null,
      solution_summary: null,
      machine_brand: null,
      machine_model: null,
      status: null,
    });
    setResult(null);
    setProgress(0);
  };

  // Render steps
  if (step === "upload") {
    return (
      <div
        {...getRootProps()}
        className={`
          border-2 border-dashed rounded-lg p-8 md:p-12 text-center cursor-pointer
          transition-colors
          ${isDragActive ? "border-primary bg-primary/5" : "border-muted-foreground/25 hover:border-primary/50"}
        `}
      >
        <input {...getInputProps()} />
        <FileSpreadsheet className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
        <p className="text-lg font-medium mb-2">
          {isDragActive ? "Rilascia il file qui..." : "Trascina qui il file CSV o Excel"}
        </p>
        <p className="text-sm text-muted-foreground mb-4">
          oppure clicca per selezionare
        </p>
        <div className="flex justify-center gap-2">
          <Badge variant="outline">.csv</Badge>
          <Badge variant="outline">.xlsx</Badge>
          <Badge variant="outline">.xls</Badge>
        </div>
      </div>
    );
  }

  if (step === "preview" && parsedData) {
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="font-medium">{parsedData.fileName}</h3>
            <p className="text-sm text-muted-foreground">
              {parsedData.rows.length} righe • {parsedData.headers.length} colonne
            </p>
          </div>
          <Button variant="outline" onClick={reset}>
            <RefreshCw className="h-4 w-4 mr-2" />
            Cambia File
          </Button>
        </div>

        <div className="border rounded-lg overflow-hidden">
          <div className="overflow-x-auto max-h-64">
            <table className="w-full text-sm">
              <thead className="bg-muted sticky top-0">
                <tr>
                  {parsedData.headers.map((header) => (
                    <th key={header} className="px-3 py-2 text-left font-medium whitespace-nowrap">
                      {header}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {parsedData.rows.slice(0, 5).map((row, idx) => (
                  <tr key={idx} className="border-t">
                    {parsedData.headers.map((header) => (
                      <td key={header} className="px-3 py-2 max-w-[200px] truncate">
                        {row[header]}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {parsedData.rows.length > 5 && (
            <div className="px-3 py-2 bg-muted text-sm text-muted-foreground text-center">
              ... e altre {parsedData.rows.length - 5} righe
            </div>
          )}
        </div>

        <div className="flex justify-end">
          <Button onClick={() => setStep("mapping")}>
            Continua al Mapping
            <ArrowRight className="h-4 w-4 ml-2" />
          </Button>
        </div>
      </div>
    );
  }

  if (step === "mapping" && parsedData) {
    return (
      <div className="space-y-6">
        <ColumnMappingStep
          headers={parsedData.headers}
          mapping={mapping}
          onMappingChange={setMapping}
          filterClosedOnly={filterClosedOnly}
          onFilterClosedChange={setFilterClosedOnly}
          filterWithResolution={filterWithResolution}
          onFilterResolutionChange={setFilterWithResolution}
        />

        <div className="flex justify-between">
          <Button variant="outline" onClick={() => setStep("preview")}>
            <ArrowLeft className="h-4 w-4 mr-2" />
            Indietro
          </Button>
          <Button 
            onClick={processImport}
            disabled={!mapping.problem_description || !mapping.solution_summary}
          >
            Avvia Importazione
            <Upload className="h-4 w-4 ml-2" />
          </Button>
        </div>
      </div>
    );
  }

  if (step === "processing") {
    return (
      <div className="space-y-6 py-8">
        <div className="text-center">
          <Loader2 className="h-12 w-12 animate-spin mx-auto text-primary mb-4" />
          <h3 className="text-lg font-medium mb-2">Elaborazione in corso...</h3>
          <p className="text-muted-foreground">
            L'AI sta analizzando i ticket e estraendo le soluzioni
          </p>
        </div>

        <div className="max-w-md mx-auto space-y-2">
          <div className="flex justify-between text-sm">
            <span>Progresso</span>
            <span>{progress}%</span>
          </div>
          <Progress value={progress} />
        </div>
      </div>
    );
  }

  if (step === "complete" && result) {
    return (
      <div className="space-y-6 py-8">
        <div className="text-center">
          <CheckCircle2 className="h-12 w-12 mx-auto text-emerald-500 mb-4" />
          <h3 className="text-lg font-medium mb-2">Importazione Completata!</h3>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 max-w-2xl mx-auto">
          <div className="text-center p-4 bg-muted rounded-lg">
            <div className="text-2xl font-bold">{result.total}</div>
            <div className="text-sm text-muted-foreground">Totale righe</div>
          </div>
          <div className="text-center p-4 bg-emerald-50 dark:bg-emerald-950/30 rounded-lg">
            <div className="text-2xl font-bold text-emerald-600">{result.created}</div>
            <div className="text-sm text-muted-foreground">Nuove soluzioni</div>
          </div>
          <div className="text-center p-4 bg-blue-50 dark:bg-blue-950/30 rounded-lg">
            <div className="text-2xl font-bold text-blue-600">{result.updated}</div>
            <div className="text-sm text-muted-foreground">Aggiornate</div>
          </div>
          <div className="text-center p-4 bg-muted rounded-lg">
            <div className="text-2xl font-bold text-muted-foreground">{result.skipped}</div>
            <div className="text-sm text-muted-foreground">Saltate</div>
          </div>
        </div>

        {result.errors.length > 0 && (
          <Alert variant="destructive" className="max-w-2xl mx-auto">
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>
              {result.errors.length} errori durante l'importazione. 
              Verifica i dati e riprova.
            </AlertDescription>
          </Alert>
        )}

        <div className="flex justify-center gap-4">
          <Button variant="outline" onClick={reset}>
            Importa un altro file
          </Button>
          <Button onClick={() => window.location.reload()}>
            Visualizza Soluzioni
          </Button>
        </div>
      </div>
    );
  }

  return null;
}
