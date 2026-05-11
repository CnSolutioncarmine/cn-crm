import { useState, useCallback } from "react";
import { Upload, FileSpreadsheet, AlertCircle, CheckCircle2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ScrollArea } from "@/components/ui/scroll-area";
import { parseExcelFile, type ExcelParseResult } from "@/lib/excelParser";
import { useBulkUpsertIncomeStatement } from "@/hooks/useIncomeStatement";
import { useCreateCoachingSession, useCreateCoachingAction } from "@/hooks/useCoachingSessions";

interface ExcelImportDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function ExcelImportDialog({ open, onOpenChange }: ExcelImportDialogProps) {
  const [file, setFile] = useState<File | null>(null);
  const [parsing, setParsing] = useState(false);
  const [importing, setImporting] = useState(false);
  const [parseResult, setParseResult] = useState<ExcelParseResult | null>(null);
  const [importProgress, setImportProgress] = useState(0);
  const [importComplete, setImportComplete] = useState(false);

  const bulkUpsert = useBulkUpsertIncomeStatement();
  const createSession = useCreateCoachingSession();
  const createAction = useCreateCoachingAction();

  const handleFileChange = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0];
    if (!selectedFile) return;

    setFile(selectedFile);
    setParsing(true);
    setParseResult(null);
    setImportComplete(false);

    try {
      const result = await parseExcelFile(selectedFile);
      setParseResult(result);
    } catch (error) {
      setParseResult({
        incomeStatements: [],
        coachingSessions: [],
        years: [],
        errors: [`Errore nel parsing del file: ${error instanceof Error ? error.message : "Errore sconosciuto"}`],
      });
    } finally {
      setParsing(false);
    }
  }, []);

  const handleImport = async () => {
    if (!parseResult) return;

    setImporting(true);
    setImportProgress(0);

    try {
      // Import income statement entries
      if (parseResult.incomeStatements.length > 0) {
        await bulkUpsert.mutateAsync(parseResult.incomeStatements);
        setImportProgress(50);
      }

      // Import coaching sessions
      if (parseResult.coachingSessions.length > 0) {
        for (let i = 0; i < parseResult.coachingSessions.length; i++) {
          const session = parseResult.coachingSessions[i];
          
          const createdSession = await createSession.mutateAsync({
            session_number: session.session_number,
            week_start: session.week_start,
            week_end: session.week_end,
            successes: session.successes,
            next_appointment: null,
            evaluation_approaching: null,
            evaluation_rating: null,
            notes: null,
          });

          // Create actions for the session
          for (const action of session.actions) {
            await createAction.mutateAsync({
              session_id: createdSession.id,
              area: action.area,
              description: action.description,
              completed: false,
              completed_at: null,
            });
          }

          setImportProgress(50 + ((i + 1) / parseResult.coachingSessions.length) * 50);
        }
      }

      setImportProgress(100);
      setImportComplete(true);
    } catch (error) {
      console.error("Import error:", error);
    } finally {
      setImporting(false);
    }
  };

  const handleClose = () => {
    setFile(null);
    setParseResult(null);
    setImportProgress(0);
    setImportComplete(false);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileSpreadsheet className="w-5 h-5" />
            Importa da Excel
          </DialogTitle>
          <DialogDescription>
            Carica il foglio di coaching per importare automaticamente Conto Economico e Sessioni
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {/* File Upload */}
          {!file && (
            <div className="border-2 border-dashed rounded-lg p-8 text-center hover:border-primary transition-colors">
              <input
                type="file"
                accept=".xlsx,.xls"
                onChange={handleFileChange}
                className="hidden"
                id="excel-upload"
              />
              <label htmlFor="excel-upload" className="cursor-pointer">
                <Upload className="w-12 h-12 mx-auto mb-4 text-muted-foreground" />
                <p className="font-medium">Clicca per caricare o trascina il file</p>
                <p className="text-sm text-muted-foreground mt-1">
                  Supporta file .xlsx e .xls
                </p>
              </label>
            </div>
          )}

          {/* Parsing */}
          {parsing && (
            <div className="text-center py-8">
              <div className="animate-spin w-8 h-8 border-2 border-primary border-t-transparent rounded-full mx-auto mb-4" />
              <p>Analisi del file in corso...</p>
            </div>
          )}

          {/* Parse Results */}
          {parseResult && !importComplete && (
            <>
              {/* Errors */}
              {parseResult.errors.length > 0 && (
                <Alert variant="destructive">
                  <AlertCircle className="w-4 h-4" />
                  <AlertDescription>
                    {parseResult.errors.map((err, i) => (
                      <p key={i}>{err}</p>
                    ))}
                  </AlertDescription>
                </Alert>
              )}

              {/* Preview */}
              <Tabs defaultValue="income" className="w-full">
                <TabsList className="grid w-full grid-cols-2">
                  <TabsTrigger value="income">
                    Conto Economico
                    <Badge variant="secondary" className="ml-2">
                      {parseResult.incomeStatements.length}
                    </Badge>
                  </TabsTrigger>
                  <TabsTrigger value="coaching">
                    Coaching
                    <Badge variant="secondary" className="ml-2">
                      {parseResult.coachingSessions.length}
                    </Badge>
                  </TabsTrigger>
                </TabsList>

                <TabsContent value="income">
                  <ScrollArea className="h-[200px] border rounded-md p-4">
                    {parseResult.years.length > 0 ? (
                      <div className="space-y-2">
                        <p className="font-medium">Anni trovati: {parseResult.years.join(", ")}</p>
                        <p className="text-sm text-muted-foreground">
                          {parseResult.incomeStatements.length} voci del conto economico verranno importate
                        </p>
                        <div className="grid grid-cols-4 gap-2 mt-4">
                          {["revenue", "variable_cost", "fixed_cost", "depreciation"].map((cat) => (
                            <div key={cat} className="text-center p-2 bg-muted rounded">
                              <p className="text-xs text-muted-foreground capitalize">
                                {cat.replace("_", " ")}
                              </p>
                              <p className="font-semibold">
                                {parseResult.incomeStatements.filter((e) => e.category === cat).length}
                              </p>
                            </div>
                          ))}
                        </div>
                      </div>
                    ) : (
                      <p className="text-muted-foreground text-center">
                        Nessun dato del conto economico trovato
                      </p>
                    )}
                  </ScrollArea>
                </TabsContent>

                <TabsContent value="coaching">
                  <ScrollArea className="h-[200px] border rounded-md p-4">
                    {parseResult.coachingSessions.length > 0 ? (
                      <div className="space-y-2">
                        {parseResult.coachingSessions.map((session, i) => (
                          <div key={i} className="p-2 bg-muted rounded">
                            <p className="font-medium">Sessione n.{session.session_number}</p>
                            <p className="text-sm text-muted-foreground">
                              {session.actions.length} azioni
                            </p>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-muted-foreground text-center">
                        Nessuna sessione di coaching trovata
                      </p>
                    )}
                  </ScrollArea>
                </TabsContent>
              </Tabs>

              {/* Import Progress */}
              {importing && (
                <div className="space-y-2">
                  <p className="text-sm">Importazione in corso...</p>
                  <Progress value={importProgress} />
                </div>
              )}

              {/* Actions */}
              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={handleClose}>
                  Annulla
                </Button>
                <Button
                  onClick={handleImport}
                  disabled={
                    importing ||
                    (parseResult.incomeStatements.length === 0 &&
                      parseResult.coachingSessions.length === 0)
                  }
                >
                  Importa Dati
                </Button>
              </div>
            </>
          )}

          {/* Import Complete */}
          {importComplete && (
            <div className="text-center py-8">
              <CheckCircle2 className="w-12 h-12 text-emerald-600 mx-auto mb-4" />
              <p className="font-medium text-lg">Importazione completata!</p>
              <p className="text-muted-foreground">
                I dati sono stati importati correttamente
              </p>
              <Button onClick={handleClose} className="mt-4">
                Chiudi
              </Button>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
