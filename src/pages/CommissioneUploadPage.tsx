import { useState, useEffect, useCallback } from "react";
import { useParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Upload, CheckCircle, FileText, AlertCircle, Loader2, X } from "lucide-react";
import { ATTACHMENT_CATEGORIES } from "@/hooks/useCommissionAttachments";

interface CommissionInfo {
  commission_id: string;
  commission_number: string;
  ragione_sociale: string;
}

interface UploadedFile {
  category: string;
  fileName: string;
}

export default function CommissioneUploadPage() {
  const { token } = useParams<{ token: string }>();
  const [commissionInfo, setCommissionInfo] = useState<CommissionInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [invalid, setInvalid] = useState(false);
  const [uploading, setUploading] = useState<string | null>(null);
  const [uploadedFiles, setUploadedFiles] = useState<UploadedFile[]>([]);
  const [allDone, setAllDone] = useState(false);

  useEffect(() => {
    if (!token) { setInvalid(true); setLoading(false); return; }
    
    supabase.rpc("validate_commission_upload_token", { p_token: token })
      .then(({ data, error }) => {
        if (error || !data || data.length === 0) {
          setInvalid(true);
        } else {
          const row = data[0] as any;
          setCommissionInfo({
            commission_id: row.commission_id || row.id,
            commission_number: row.commission_number,
            ragione_sociale: row.ragione_sociale,
          });
        }
        setLoading(false);
      });
  }, [token]);

  const handleUpload = useCallback(async (file: File, category: string) => {
    if (!commissionInfo || !token) return;
    setUploading(category);
    
    try {
      const ext = file.name.split(".").pop();
      const storagePath = `${commissionInfo.commission_id}/${category}/${Date.now()}.${ext}`;
      
      const { error: uploadError } = await supabase.storage
        .from("commission-attachments")
        .upload(storagePath, file, { upsert: true });
      if (uploadError) throw uploadError;

      const { data: urlData } = supabase.storage
        .from("commission-attachments")
        .getPublicUrl(storagePath);

      const { error: insertError } = await supabase
        .from("commission_attachments")
        .insert({
          commission_id: commissionInfo.commission_id,
          category,
          file_name: file.name,
          file_url: urlData.publicUrl,
          file_type: file.type,
          file_size: file.size,
        });
      if (insertError) throw insertError;

      setUploadedFiles(prev => [...prev, { category, fileName: file.name }]);
    } catch (e: any) {
      alert("Errore durante il caricamento: " + e.message);
    } finally {
      setUploading(null);
    }
  }, [commissionInfo, token]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>, category: string) => {
    const file = e.target.files?.[0];
    if (file) handleUpload(file, category);
    e.target.value = "";
  };

  const isUploaded = (category: string) => uploadedFiles.some(f => f.category === category);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-muted/30">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  if (invalid) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-muted/30 p-4">
        <Card className="max-w-md w-full">
          <CardContent className="pt-6 text-center space-y-3">
            <AlertCircle className="w-12 h-12 text-destructive mx-auto" />
            <h2 className="text-lg font-semibold">Link non valido o scaduto</h2>
            <p className="text-sm text-muted-foreground">
              Il link per il caricamento documenti non è più attivo. Contatti il suo referente per riceverne uno nuovo.
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (allDone) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-muted/30 p-4">
        <Card className="max-w-md w-full">
          <CardContent className="pt-6 text-center space-y-3">
            <CheckCircle className="w-12 h-12 text-green-600 mx-auto" />
            <h2 className="text-lg font-semibold">Documenti caricati con successo!</h2>
            <p className="text-sm text-muted-foreground">
              Grazie, i documenti sono stati ricevuti correttamente. Può chiudere questa pagina.
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-muted/30 p-4">
      <div className="max-w-2xl mx-auto space-y-6">
        {/* Header */}
        <div className="bg-primary text-primary-foreground rounded-lg p-5">
          <h1 className="text-lg font-bold">CN SOLUTION S.R.L.</h1>
          <p className="text-xs opacity-80 mt-0.5">Viale della Resistenza 227 — 80145 Napoli (NA)</p>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Caricamento Documenti</CardTitle>
            <p className="text-sm text-muted-foreground">
              Commissione <strong>{commissionInfo?.commission_number}</strong>
              {commissionInfo?.ragione_sociale && <> — {commissionInfo.ragione_sociale}</>}
            </p>
            <p className="text-xs text-muted-foreground mt-1">
              Carichi i documenti richiesti cliccando su ciascuna sezione. I formati accettati sono PDF, JPG, PNG.
            </p>
          </CardHeader>
          <CardContent className="space-y-4">
            {ATTACHMENT_CATEGORIES.map(cat => {
              const uploaded = isUploaded(cat.value);
              const isLoading = uploading === cat.value;
              const uploadedFile = uploadedFiles.find(f => f.category === cat.value);

              return (
                <div
                  key={cat.value}
                  className={`border rounded-lg p-4 transition-colors ${uploaded ? "bg-green-50 border-green-200 dark:bg-green-950/20 dark:border-green-800" : "hover:border-primary/50"}`}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      {uploaded ? (
                        <CheckCircle className="w-5 h-5 text-green-600 shrink-0" />
                      ) : (
                        <FileText className="w-5 h-5 text-muted-foreground shrink-0" />
                      )}
                      <div>
                        <p className="text-sm font-medium">{cat.label}</p>
                        {uploaded && uploadedFile && (
                          <p className="text-xs text-muted-foreground">{uploadedFile.fileName}</p>
                        )}
                      </div>
                    </div>
                    <div>
                      {isLoading ? (
                        <Loader2 className="w-5 h-5 animate-spin text-primary" />
                      ) : (
                        <label className="cursor-pointer">
                          <input
                            type="file"
                            className="hidden"
                            accept=".pdf,.jpg,.jpeg,.png"
                            onChange={(e) => handleFileChange(e, cat.value)}
                            disabled={!!uploading}
                          />
                          <Badge variant={uploaded ? "secondary" : "default"} className="cursor-pointer">
                            <Upload className="w-3 h-3 mr-1" />
                            {uploaded ? "Sostituisci" : "Carica"}
                          </Badge>
                        </label>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}

            <div className="pt-4">
              <Button 
                onClick={() => setAllDone(true)}
                disabled={uploadedFiles.length === 0}
                className="w-full"
              >
                <CheckCircle className="w-4 h-4 mr-2" />
                Ho finito — Conferma caricamento
              </Button>
              <p className="text-xs text-center text-muted-foreground mt-2">
                {uploadedFiles.length} documento/i caricato/i
              </p>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
