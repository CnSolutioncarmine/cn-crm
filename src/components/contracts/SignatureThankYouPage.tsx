import { useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import {
  CheckCircle,
  Download,
  Printer,
  Shield,
  FileText,
  Calendar,
  Euro,
  Building2,
  Loader2,
} from "lucide-react";
import { format } from "date-fns";
import { it } from "date-fns/locale";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import logoImage from "@/assets/logo-cn-solution.png";

interface SignatureThankYouPageProps {
  signatureData: {
    id: string;
    signer_name: string;
    signer_email: string;
    signed_at?: string | null;
    signature_method?: string | null;
    document_hash?: string | null;
    signed_contract_url?: string | null;
    contracts?: {
      contract_number?: string;
      contract_type?: string;
      monthly_fee?: number;
      duration_months?: number;
      start_date?: string;
      end_date?: string;
      clients?: {
        company_name?: string;
        legal_address?: string;
        vat_number?: string;
        fiscal_code?: string;
      };
      machines?: {
        brand?: string;
        model?: string;
        serial_number?: string;
      };
    };
  };
}

export default function SignatureThankYouPage({ signatureData }: SignatureThankYouPageProps) {
  const [isDownloading, setIsDownloading] = useState(false);
  const contract = signatureData.contracts;
  const client = contract?.clients;
  const machine = contract?.machines;

  // Download via blob per evitare link diretti a Supabase
  const handleDownload = async () => {
    if (!signatureData.signed_contract_url) return;
    
    setIsDownloading(true);
    try {
      // Estrai il path dal URL completo
      const url = new URL(signatureData.signed_contract_url);
      const pathMatch = url.pathname.match(/\/storage\/v1\/object\/public\/contract-attachments\/(.+)/);
      
      if (!pathMatch) {
        // Fallback: apri il link diretto se non è un URL di storage
        window.open(signatureData.signed_contract_url, "_blank");
        return;
      }
      
      const filePath = decodeURIComponent(pathMatch[1]);
      
      const { data, error } = await supabase.storage
        .from("contract-attachments")
        .download(filePath);
      
      if (error) throw error;
      
      // Crea blob URL e scarica
      const blobUrl = URL.createObjectURL(data);
      const link = document.createElement("a");
      link.href = blobUrl;
      link.download = `contratto-firmato-${contract?.contract_number || "documento"}.pdf`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(blobUrl);
      
      toast.success("Download completato!");
    } catch (error) {
      console.error("Errore download:", error);
      toast.error("Errore nel download. Riprova.");
      // Fallback al link diretto
      window.open(signatureData.signed_contract_url, "_blank");
    } finally {
      setIsDownloading(false);
    }
  };

  return (
    <div className="min-h-screen bg-muted/30">
      {/* Header */}
      <header className="bg-background border-b">
        <div className="container mx-auto px-4 py-4 flex items-center justify-between">
          <img src={logoImage} alt="Logo" className="h-10" />
          <Badge variant="outline" className="gap-1 bg-emerald-500/10 text-emerald-600 border-emerald-500/20">
            <CheckCircle className="h-3 w-3" />
            Contratto Firmato
          </Badge>
        </div>
      </header>

      <main className="container mx-auto px-4 py-8 max-w-2xl space-y-6">
        {/* Success Message */}
        <Card>
          <CardContent className="py-10 text-center">
            <div className="w-20 h-20 rounded-full bg-emerald-500/10 flex items-center justify-center mx-auto mb-6">
              <CheckCircle className="h-10 w-10 text-emerald-500" />
            </div>
            <h2 className="text-2xl font-bold mb-2">Contratto Firmato con Successo!</h2>
            <p className="text-muted-foreground mb-2">
              Grazie <strong>{signatureData.signer_name}</strong> per aver firmato il contratto.
            </p>
            <p className="text-sm text-muted-foreground">
              La firma elettronica è stata registrata e certificata secondo il Regolamento eIDAS.
            </p>
          </CardContent>
        </Card>

        {/* Contract Summary */}
        <Card>
          <CardContent className="py-6">
            <h3 className="font-semibold mb-4 flex items-center gap-2">
              <FileText className="h-5 w-5 text-primary" />
              Riepilogo Contratto
            </h3>

            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-sm text-muted-foreground">Numero Contratto</p>
                  <p className="font-mono font-bold">{contract?.contract_number || "N/D"}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Tipo</p>
                  <p className="font-medium capitalize">{contract?.contract_type?.replace(/_/g, " ") || "N/D"}</p>
                </div>
              </div>

              <Separator />

              <div className="flex items-center gap-2">
                <Building2 className="h-5 w-5 text-muted-foreground" />
                <div>
                  <p className="text-sm text-muted-foreground">Cliente</p>
                  <p className="font-medium">{client?.company_name || "N/D"}</p>
                  {client?.legal_address && (
                    <p className="text-xs text-muted-foreground">{client.legal_address}</p>
                  )}
                </div>
              </div>

              {client?.vat_number && (
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-xs text-muted-foreground">P.IVA</p>
                    <p className="text-sm font-mono">{client.vat_number}</p>
                  </div>
                  {client?.fiscal_code && (
                    <div>
                      <p className="text-xs text-muted-foreground">Cod. Fiscale</p>
                      <p className="text-sm font-mono">{client.fiscal_code}</p>
                    </div>
                  )}
                </div>
              )}

              {machine && (
                <>
                  <Separator />
                  <div>
                    <p className="text-sm text-muted-foreground mb-1">Macchina</p>
                    <p className="text-sm">
                      {[machine.brand, machine.model].filter(Boolean).join(" ")}
                      {machine.serial_number && (
                        <span className="text-muted-foreground ml-2">(S/N: {machine.serial_number})</span>
                      )}
                    </p>
                  </div>
                </>
              )}

              <Separator />

              <div className="grid grid-cols-2 gap-4">
                <div className="flex items-center gap-2">
                  <Calendar className="h-4 w-4 text-muted-foreground" />
                  <div>
                    <p className="text-xs text-muted-foreground">Durata</p>
                    <p className="text-sm">
                      {contract?.duration_months ? `${contract.duration_months} mesi` : "N/D"}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Euro className="h-4 w-4 text-muted-foreground" />
                  <div>
                    <p className="text-xs text-muted-foreground">Canone Mensile</p>
                    <p className="text-sm font-medium">
                      {contract?.monthly_fee
                        ? `€ ${contract.monthly_fee.toLocaleString("it-IT", { minimumFractionDigits: 2 })}`
                        : "N/D"}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Audit Trail */}
        <Card>
          <CardContent className="py-6">
            <h3 className="font-semibold mb-4 flex items-center gap-2">
              <Shield className="h-5 w-5 text-primary" />
              Certificazione Firma
            </h3>

            <div className="bg-muted/50 rounded-lg p-4 text-sm space-y-3">
              {signatureData.document_hash && (
                <div className="flex items-start gap-2">
                  <CheckCircle className="h-4 w-4 text-emerald-500 mt-0.5 flex-shrink-0" />
                  <span>
                    <strong>Hash SHA-256:</strong>{" "}
                    <span className="font-mono text-xs break-all">{signatureData.document_hash.substring(0, 40)}...</span>
                  </span>
                </div>
              )}
              <div className="flex items-start gap-2">
                <CheckCircle className="h-4 w-4 text-emerald-500 mt-0.5 flex-shrink-0" />
                <span>
                  <strong>Data Firma:</strong>{" "}
                  {signatureData.signed_at
                    ? format(new Date(signatureData.signed_at), "dd MMMM yyyy 'alle' HH:mm:ss", { locale: it })
                    : "N/D"}
                </span>
              </div>
              <div className="flex items-start gap-2">
                <CheckCircle className="h-4 w-4 text-emerald-500 mt-0.5 flex-shrink-0" />
                <span>
                  <strong>Metodo:</strong> OTP via{" "}
                  {signatureData.signature_method === "otp_whatsapp" ? "WhatsApp" : "Email"}
                </span>
              </div>
              <div className="flex items-start gap-2">
                <CheckCircle className="h-4 w-4 text-emerald-500 mt-0.5 flex-shrink-0" />
                <span>Documento di identità allegato e verificato</span>
              </div>
              <div className="flex items-start gap-2">
                <CheckCircle className="h-4 w-4 text-emerald-500 mt-0.5 flex-shrink-0" />
                <span>IP e device fingerprint registrati</span>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Download Section */}
        <Card>
          <CardContent className="py-6">
            <h3 className="font-semibold mb-4">Scarica il tuo contratto</h3>
            
            <div className="flex flex-col sm:flex-row gap-3">
              {signatureData.signed_contract_url ? (
                <Button 
                  size="lg" 
                  className="flex-1" 
                  onClick={handleDownload}
                  disabled={isDownloading}
                >
                  {isDownloading ? (
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  ) : (
                    <Download className="h-4 w-4 mr-2" />
                  )}
                  Scarica Contratto Firmato (PDF)
                </Button>
              ) : (
                <p className="text-sm text-muted-foreground">
                  Il contratto firmato verrà inviato all'indirizzo: <strong>{signatureData.signer_email}</strong>
                </p>
              )}
              <Button variant="outline" size="lg" onClick={() => window.print()}>
                <Printer className="h-4 w-4 mr-2" />
                Stampa Pagina
              </Button>
            </div>
          </CardContent>
        </Card>
      </main>

      <footer className="border-t bg-background mt-8">
        <div className="container mx-auto px-4 py-6 text-center text-sm text-muted-foreground">
          <p className="mb-1">
            Firma elettronica valida ai sensi del Regolamento eIDAS (UE) n. 910/2014
          </p>
          <p className="text-xs">
            Una copia del contratto è stata inviata automaticamente a <strong>{signatureData.signer_email}</strong>
          </p>
        </div>
      </footer>
    </div>
  );
}