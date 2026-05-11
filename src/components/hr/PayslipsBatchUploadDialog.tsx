import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Loader2,
  Upload,
  FileText,
  CheckCircle2,
  AlertCircle,
  XCircle,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { useQueryClient } from "@tanstack/react-query";

interface PayslipsBatchUploadDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

interface BatchResult {
  extracted: any;
  matched_employee_id: string | null;
  matched_employee_name: string | null;
  confidence: "high" | "medium" | "low";
}

const MONTHS = [
  "Gennaio", "Febbraio", "Marzo", "Aprile", "Maggio", "Giugno",
  "Luglio", "Agosto", "Settembre", "Ottobre", "Novembre", "Dicembre",
];

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result as string;
      const b64 = result.split(",")[1] || "";
      resolve(b64);
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export function PayslipsBatchUploadDialog({
  open,
  onOpenChange,
}: PayslipsBatchUploadDialogProps) {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [file, setFile] = useState<File | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [results, setResults] = useState<BatchResult[] | null>(null);
  const [fileBase64, setFileBase64] = useState<string | null>(null);

  const reset = () => {
    setFile(null);
    setResults(null);
    setFileBase64(null);
    setAnalyzing(false);
    setSaving(false);
  };

  const handleClose = (next: boolean) => {
    if (!next) reset();
    onOpenChange(next);
  };

  const analyze = async () => {
    if (!file) return;
    setAnalyzing(true);
    setResults(null);
    try {
      const b64 = await fileToBase64(file);
      setFileBase64(b64);
      const { data, error } = await supabase.functions.invoke("extract-payslip-batch", {
        body: { file_base64: b64, file_name: file.name, persist: false },
      });
      if (error) throw error;
      if (!data?.success) throw new Error(data?.error || "Estrazione fallita");
      setResults(data.results || []);
      toast({
        title: "Analisi completata",
        description: `Trovate ${data.total_extracted} buste paga`,
      });
    } catch (e: any) {
      toast({
        title: "Errore analisi",
        description: e?.message || "Impossibile estrarre le buste",
        variant: "destructive",
      });
    } finally {
      setAnalyzing(false);
    }
  };

  const persist = async () => {
    if (!file || !fileBase64) return;
    setSaving(true);
    try {
      const { data, error } = await supabase.functions.invoke("extract-payslip-batch", {
        body: { file_base64: fileBase64, file_name: file.name, persist: true },
      });
      if (error) throw error;
      if (!data?.success) throw new Error(data?.error || "Salvataggio fallito");

      qc.invalidateQueries({ queryKey: ["payslips"] });
      qc.invalidateQueries({ queryKey: ["leave-balance"] });

      toast({
        title: "Buste paga salvate",
        description: `${data.saved_count} salvate${
          data.errors?.length ? `, ${data.errors.length} errori` : ""
        }`,
      });
      handleClose(false);
    } catch (e: any) {
      toast({
        title: "Errore salvataggio",
        description: e?.message || "Impossibile salvare",
        variant: "destructive",
      });
    } finally {
      setSaving(false);
    }
  };

  const matchedCount = results?.filter((r) => r.matched_employee_id).length ?? 0;
  const unmatchedCount = (results?.length ?? 0) - matchedCount;

  const confidenceBadge = (c: "high" | "medium" | "low") => {
    if (c === "high")
      return (
        <Badge variant="default" className="gap-1">
          <CheckCircle2 className="w-3 h-3" /> CF
        </Badge>
      );
    if (c === "medium")
      return (
        <Badge variant="secondary" className="gap-1">
          <CheckCircle2 className="w-3 h-3" /> Nome
        </Badge>
      );
    return (
      <Badge variant="destructive" className="gap-1">
        <XCircle className="w-3 h-3" /> No match
      </Badge>
    );
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-2xl max-h-[90vh] flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileText className="w-5 h-5" />
            Carica buste paga in batch
          </DialogTitle>
          <DialogDescription>
            Carica un PDF contenente più buste paga (una per pagina). L'AI estrae
            i saldi ferie/permessi/ROL/ex-festività e li abbina automaticamente
            ai dipendenti per Codice Fiscale o Nome.
          </DialogDescription>
        </DialogHeader>

        <div className="flex-1 overflow-hidden flex flex-col gap-4">
          {!results && (
            <div className="space-y-2">
              <Label htmlFor="batch-file">File PDF multi-dipendente</Label>
              <Input
                id="batch-file"
                type="file"
                accept=".pdf"
                onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                disabled={analyzing}
              />
              {file && (
                <p className="text-sm text-muted-foreground">
                  Selezionato: {file.name} ({(file.size / 1024).toFixed(0)} KB)
                </p>
              )}
            </div>
          )}

          {results && (
            <div className="flex flex-col gap-2 overflow-hidden">
              <div className="flex items-center gap-3 text-sm">
                <Badge variant="default" className="gap-1">
                  <CheckCircle2 className="w-3 h-3" />
                  {matchedCount} abbinati
                </Badge>
                {unmatchedCount > 0 && (
                  <Badge variant="destructive" className="gap-1">
                    <AlertCircle className="w-3 h-3" />
                    {unmatchedCount} non abbinati
                  </Badge>
                )}
              </div>
              <ScrollArea className="flex-1 border rounded-md p-2 max-h-[420px]">
                <div className="space-y-2">
                  {results.map((r, i) => (
                    <div
                      key={i}
                      className="border rounded-md p-3 text-sm space-y-1 bg-card"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="font-medium">
                          {r.extracted.full_name || "—"}
                        </div>
                        {confidenceBadge(r.confidence)}
                      </div>
                      <div className="text-xs text-muted-foreground flex flex-wrap gap-x-3">
                        {r.extracted.fiscal_code && (
                          <span>CF: {r.extracted.fiscal_code}</span>
                        )}
                        {r.extracted.period_month && r.extracted.period_year && (
                          <span>
                            {MONTHS[r.extracted.period_month - 1]}{" "}
                            {r.extracted.period_year}
                          </span>
                        )}
                      </div>
                      {r.matched_employee_name && (
                        <div className="text-xs">
                          → <span className="font-medium">{r.matched_employee_name}</span>
                        </div>
                      )}
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1 text-xs">
                        <div>
                          <div className="text-muted-foreground">Ferie res.</div>
                          <div className="font-medium">
                            {r.extracted.vacation_balance_days ?? "—"} gg
                          </div>
                        </div>
                        <div>
                          <div className="text-muted-foreground">ROL res.</div>
                          <div className="font-medium">
                            {r.extracted.rol_balance_hours ??
                              r.extracted.permission_balance_hours ??
                              "—"}{" "}
                            h
                          </div>
                        </div>
                        <div>
                          <div className="text-muted-foreground">Ex Fest.</div>
                          <div className="font-medium">
                            {r.extracted.ex_festivita_balance_hours ?? "—"} h
                          </div>
                        </div>
                        <div>
                          <div className="text-muted-foreground">Netto</div>
                          <div className="font-medium">
                            {r.extracted.net_amount
                              ? `€ ${Number(r.extracted.net_amount).toFixed(2)}`
                              : "—"}
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </ScrollArea>
              <p className="text-xs text-muted-foreground">
                I dipendenti non abbinati saranno saltati. Verifica che CF/nomi
                anagrafici siano corretti.
              </p>
            </div>
          )}
        </div>

        <DialogFooter>
          {!results ? (
            <>
              <Button
                type="button"
                variant="outline"
                onClick={() => handleClose(false)}
                disabled={analyzing}
              >
                Annulla
              </Button>
              <Button onClick={analyze} disabled={!file || analyzing}>
                {analyzing ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Analisi...
                  </>
                ) : (
                  <>
                    <Upload className="w-4 h-4 mr-2" />
                    Analizza
                  </>
                )}
              </Button>
            </>
          ) : (
            <>
              <Button
                type="button"
                variant="outline"
                onClick={() => setResults(null)}
                disabled={saving}
              >
                Indietro
              </Button>
              <Button onClick={persist} disabled={saving || matchedCount === 0}>
                {saving ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Salvataggio...
                  </>
                ) : (
                  <>Salva {matchedCount} buste paga</>
                )}
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}