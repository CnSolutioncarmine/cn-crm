import { useState, useCallback } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Loader2, Upload, FileText, Trash2, Check, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useBulkCreateModelSpecs } from "@/hooks/useModelSpecs";
import { toast } from "sonner";
import { useDropzone } from "react-dropzone";

interface ExtractedSpec {
  spec_group: string;
  spec_key: string;
  spec_value: string;
  included: boolean;
}

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  modelId: string;
  companyId: string;
}

export function ImportSpecsFromPdfDialog({ open, onOpenChange, modelId, companyId }: Props) {
  const [file, setFile] = useState<File | null>(null);
  const [extracting, setExtracting] = useState(false);
  const [specs, setSpecs] = useState<ExtractedSpec[]>([]);
  const [step, setStep] = useState<"upload" | "review">("upload");
  const bulkCreate = useBulkCreateModelSpecs();

  const onDrop = useCallback((files: File[]) => {
    if (files[0]) setFile(files[0]);
  }, []);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: { "application/pdf": [".pdf"] },
    maxFiles: 1,
    maxSize: 10 * 1024 * 1024,
  });

  const handleExtract = async () => {
    if (!file) return;
    setExtracting(true);
    try {
      // Upload PDF to temp storage
      const filePath = `temp/spec-import-${Date.now()}.pdf`;
      const { error: uploadError } = await supabase.storage
        .from("model-documents")
        .upload(filePath, file);

      if (uploadError) throw uploadError;

      // Call edge function
      const { data, error } = await supabase.functions.invoke("extract-specs-from-pdf", {
        body: { filePath, bucket: "model-documents" },
      });

      if (error) throw error;

      const extracted = (data?.specs || []).map((s: any) => ({
        ...s,
        included: true,
      }));

      if (!extracted.length) {
        toast.warning("Nessuna specifica trovata nel PDF");
        return;
      }

      setSpecs(extracted);
      setStep("review");

      // Cleanup temp file
      await supabase.storage.from("model-documents").remove([filePath]);
    } catch (err: any) {
      toast.error("Errore nell'estrazione: " + (err.message || "Errore sconosciuto"));
    } finally {
      setExtracting(false);
    }
  };

  const toggleSpec = (idx: number) => {
    setSpecs(prev => prev.map((s, i) => i === idx ? { ...s, included: !s.included } : s));
  };

  const updateSpec = (idx: number, field: keyof ExtractedSpec, value: string) => {
    setSpecs(prev => prev.map((s, i) => i === idx ? { ...s, [field]: value } : s));
  };

  const handleSave = () => {
    const toSave = specs
      .filter(s => s.included)
      .map((s, idx) => ({
        model_id: modelId,
        company_id: companyId,
        spec_group: s.spec_group,
        spec_key: s.spec_key,
        spec_value: s.spec_value,
        sort_order: idx,
      }));

    if (!toSave.length) {
      toast.warning("Nessuna specifica selezionata");
      return;
    }

    bulkCreate.mutate(toSave, {
      onSuccess: () => {
        onOpenChange(false);
        setStep("upload");
        setFile(null);
        setSpecs([]);
      },
    });
  };

  const handleClose = () => {
    onOpenChange(false);
    setStep("upload");
    setFile(null);
    setSpecs([]);
  };

  const includedCount = specs.filter(s => s.included).length;

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-2xl max-h-[85vh]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileText className="w-5 h-5" />
            Importa Specifiche da PDF
          </DialogTitle>
        </DialogHeader>

        {step === "upload" ? (
          <div className="space-y-4">
            <div
              {...getRootProps()}
              className={`border-2 border-dashed rounded-lg p-8 text-center cursor-pointer transition-colors
                ${isDragActive ? "border-primary bg-primary/5" : "border-muted-foreground/25 hover:border-primary/50"}`}
            >
              <input {...getInputProps()} />
              <Upload className="w-10 h-10 mx-auto text-muted-foreground mb-3" />
              {file ? (
                <div>
                  <p className="font-medium">{file.name}</p>
                  <p className="text-sm text-muted-foreground">{(file.size / 1024).toFixed(0)} KB</p>
                </div>
              ) : (
                <div>
                  <p className="font-medium">Trascina un PDF qui</p>
                  <p className="text-sm text-muted-foreground">o clicca per selezionare (max 10MB)</p>
                </div>
              )}
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={handleClose}>Annulla</Button>
              <Button onClick={handleExtract} disabled={!file || extracting}>
                {extracting && <Loader2 className="w-4 h-4 mr-1 animate-spin" />}
                {extracting ? "Analisi in corso..." : "Analizza PDF"}
              </Button>
            </DialogFooter>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <p className="text-sm text-muted-foreground">
                Trovate <strong>{specs.length}</strong> specifiche – <strong>{includedCount}</strong> selezionate
              </p>
              <Badge variant="outline">{file?.name}</Badge>
            </div>
            <ScrollArea className="max-h-[50vh] pr-3">
              <div className="space-y-1">
                {specs.map((spec, idx) => (
                  <div
                    key={idx}
                    className={`flex items-center gap-2 px-3 py-2 rounded-md text-sm transition-colors
                      ${spec.included ? "bg-muted/30" : "opacity-50"}`}
                  >
                    <Button variant="ghost" size="icon" className="h-6 w-6 shrink-0" onClick={() => toggleSpec(idx)}>
                      {spec.included ? <Check className="w-3.5 h-3.5 text-green-600" /> : <X className="w-3.5 h-3.5" />}
                    </Button>
                    <Badge variant="outline" className="text-xs shrink-0 w-24 justify-center">{spec.spec_group}</Badge>
                    <Input
                      value={spec.spec_key}
                      onChange={e => updateSpec(idx, "spec_key", e.target.value)}
                      className="h-7 text-xs flex-1"
                    />
                    <Input
                      value={spec.spec_value}
                      onChange={e => updateSpec(idx, "spec_value", e.target.value)}
                      className="h-7 text-xs flex-1"
                    />
                  </div>
                ))}
              </div>
            </ScrollArea>
            <DialogFooter>
              <Button variant="outline" onClick={() => setStep("upload")}>Indietro</Button>
              <Button onClick={handleSave} disabled={includedCount === 0 || bulkCreate.isPending}>
                {bulkCreate.isPending && <Loader2 className="w-4 h-4 mr-1 animate-spin" />}
                Importa {includedCount} specifiche
              </Button>
            </DialogFooter>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
