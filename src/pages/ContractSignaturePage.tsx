import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import {
  InputOTP,
  InputOTPGroup,
  InputOTPSlot,
  InputOTPSeparator,
} from "@/components/ui/input-otp";
import {
  FileSignature,
  FileText,
  Calendar,
  Euro,
  Clock,
  Building2,
  CheckCircle,
  AlertTriangle,
  Loader2,
  ArrowLeft,
  Mail,
  RefreshCw,
  MessageCircle,
  Phone,
  Upload,
  FileCheck,
  Eye,
} from "lucide-react";
import { format } from "date-fns";
import { it } from "date-fns/locale";
import logoImage from "@/assets/logo-cn-solution.png";
import { useSignatureByToken, useSignedContractByToken, useSignContract } from "@/hooks/useContractSignatures";
import { useSignatureOTP } from "@/hooks/useSignatureOTP";
import SignatureThankYouPage from "@/components/contracts/SignatureThankYouPage";
import { generateRentalContractPdf, ContractPdfData } from "@/lib/rentalContractPdfGenerator";
import { toast } from "sonner";

export default function ContractSignaturePage() {
  const { token } = useParams<{ token: string }>();
  const navigate = useNavigate();
  const { data: signatureData, isLoading: pendingLoading, error: pendingError } = useSignatureByToken(token || null);
  const { data: signedData, isLoading: signedLoading } = useSignedContractByToken(token || null);
  
  const isLoading = pendingLoading || signedLoading;
  const error = pendingError;
  const signContract = useSignContract();
  const { requestOTP, requestWhatsAppOTP, verifyOTP, otpExpiresAt, otpMethod, clearOTPExpiration } = useSignatureOTP();

  const [accepted, setAccepted] = useState(false);
  const [legalClauseAccepted, setLegalClauseAccepted] = useState(false);
  const [signed, setSigned] = useState(false);
  const [signatureMethod, setSignatureMethod] = useState<"otp_email" | "otp_whatsapp">("otp_email");
  const [otpValue, setOtpValue] = useState("");
  const [otpRequested, setOtpRequested] = useState(false);
  const [otpCountdown, setOtpCountdown] = useState(0);
  
  // Identity document upload
  const [identityDocument, setIdentityDocument] = useState<File | null>(null);
  const [identityDocumentPreview, setIdentityDocumentPreview] = useState<string | null>(null);
  
  // Result data after signing
  const [signedContractUrl, setSignedContractUrl] = useState<string | null>(null);
  
  // Preserve contract data for thank you page (since signatureData becomes invalid after signing)
  const [preservedContractData, setPreservedContractData] = useState<any>(null);
  const [documentHash, setDocumentHash] = useState<string | null>(null);
  const [isPreviewLoading, setIsPreviewLoading] = useState(false);
  
  const hasWhatsApp = signatureData?.signer_phone;
  
  // Function to preview contract PDF - downloads directly to avoid blob URL blocking
  const handlePreviewContract = async () => {
    if (!signatureData) return;
    
    const contract = signatureData?.contracts as any;
    const client = contract?.clients as any;
    const machine = contract?.machines as any;
    const company = contract?.companies as any;
    
    if (!contract) {
      toast.error("Dati contratto non disponibili");
      return;
    }

    setIsPreviewLoading(true);

    try {
      const pdfData: ContractPdfData = {
        contract: {
          id: contract.id || "",
          contract_number: contract.contract_number || "N/D",
          contract_type: contract.contract_type || "noleggio",
          status: "bozza",
          monthly_fee: contract.monthly_fee || 0,
          duration_months: contract.duration_months || 60,
          start_date: contract.start_date || new Date().toISOString(),
          end_date: contract.end_date || new Date().toISOString(),
          fee_billing_frequency: contract.fee_billing_frequency || "mensile",
          copies_billing_frequency_mono: contract.copies_billing_frequency_mono || "mensile",
          copies_billing_frequency_color: contract.copies_billing_frequency_color || "mensile",
          penalty_mono: contract.penalty_mono || 0,
          penalty_color: contract.penalty_color || 0,
          client_id: client?.id || "",
          machine_id: machine?.id || "",
          company_id: contract.company_id || "",
          created_at: contract.created_at || new Date().toISOString(),
          updated_at: contract.updated_at || new Date().toISOString(),
          included_copies_bw: contract.included_copies_bw || 0,
          included_copies_color: contract.included_copies_color || 0,
          extra_copy_cost_bw: contract.extra_copy_cost_bw || 0,
          extra_copy_cost_color: contract.extra_copy_cost_color || 0,
          toner_included: contract.toner_included ?? true,
          assistance_included: contract.assistance_included ?? true,
          parts_included: contract.parts_included ?? true,
          sla: contract.sla || null,
          istat_indexed: contract.istat_indexed ?? false,
          istat_percentage: contract.istat_percentage || 0,
          early_termination_penalty: contract.early_termination_penalty || 0,
          auto_renewal: contract.auto_renewal ?? true,
          renewal_months: contract.renewal_months || 12,
          billing_day: contract.billing_day || 1,
          last_billing_date: contract.last_billing_date || null,
          notes: contract.notes || null,
          installation_cost: contract.installation_cost || 0,
          threshold_type: contract.threshold_type || "relative",
          absolute_threshold_mono: contract.absolute_threshold_mono || null,
          absolute_threshold_color: contract.absolute_threshold_color || null,
          excess_copies_billing_frequency: contract.excess_copies_billing_frequency || "mensile",
          carnet_hours: contract.carnet_hours || 0,
          carnet_hours_remaining: contract.carnet_hours_remaining || 0,
          carnet_hourly_rate: contract.carnet_hourly_rate || 0,
          client: client
            ? {
                id: client.id,
                company_name: client.company_name,
                legal_address: client.legal_address,
                installation_address: client.installation_address,
                vat_number: client.vat_number,
                fiscal_code: client.fiscal_code,
              }
            : null,
          machine: machine
            ? {
                id: machine.id,
                brand: machine.brand || "",
                model: machine.model || "",
                serial_number: machine.serial_number || "",
                machine_type: machine.machine_type,
              }
            : null,
        } as any,
        companyInfo: company ? {
          name: company.name || "CN SOLUTION S.R.L.",
          address: company.address || "Viale della resistenza 227 - Napoli (NA)",
          phone: company.phone || "Tel. 081.18 499 499",
          email: company.email || "info@cnsolution.it",
          capitaleSociale: "Euro 4.500 interamente versato",
          logo_url: company.logo_url || null,
        } : undefined,
      };

      const doc = await generateRentalContractPdf(pdfData);
      
      // Download directly instead of opening blob URL (avoids ERR_BLOCKED_BY_CLIENT)
      const filename = `anteprima-contratto-${contract.contract_number || "N-D"}.pdf`;
      doc.save(filename);
      
      toast.success("PDF scaricato con successo");
    } catch (error) {
      console.error("Error generating preview:", error);
      toast.error("Errore nella generazione dell'anteprima");
    } finally {
      setIsPreviewLoading(false);
    }
  };
  // Legal consent text (stored for audit trail)
  const consentText = "Dichiaro di aver letto e compreso i termini e le condizioni del contratto e accetto integralmente quanto in esso contenuto. Confermo che i dati forniti sono corretti e che sono autorizzato/a a firmare per conto dell'azienda indicata.";
  const eidasClauseText = "Le Parti convengono che la sottoscrizione del presente contratto mediante codice OTP costituisce valida firma elettronica ai sensi del Regolamento UE 910/2014 (eIDAS) e dell'art. 2702 c.c., con pieno valore probatorio.";

  // Countdown timer for OTP
  useEffect(() => {
    if (otpExpiresAt) {
      const updateCountdown = () => {
        const remaining = Math.max(0, Math.floor((otpExpiresAt.getTime() - Date.now()) / 1000));
        setOtpCountdown(remaining);
        if (remaining <= 0) {
          clearOTPExpiration();
          setOtpRequested(false);
        }
      };
      updateCountdown();
      const interval = setInterval(updateCountdown, 1000);
      return () => clearInterval(interval);
    }
  }, [otpExpiresAt, clearOTPExpiration]);

  const handleIdentityDocumentChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setIdentityDocument(file);
      if (file.type.startsWith("image/")) {
        const reader = new FileReader();
        reader.onload = () => setIdentityDocumentPreview(reader.result as string);
        reader.readAsDataURL(file);
      } else {
        setIdentityDocumentPreview(null);
      }
    }
  };

  const handleRequestEmailOTP = async () => {
    if (!signatureData) return;

    const contract = signatureData.contracts as any;

    console.log("[OTP Debug] Requesting EMAIL OTP", {
      signatureId: signatureData.id,
      signerEmail: signatureData.signer_email,
      signerName: signatureData.signer_name,
    });

    try {
      await requestOTP.mutateAsync({
        signatureId: signatureData.id,
        signerName: signatureData.signer_name,
        signerEmail: signatureData.signer_email,
        contractNumber: contract?.contract_number || "N/A",
      });

      setOtpRequested(true);
    } catch (err) {
      console.error("[OTP Debug] EMAIL OTP request failed", err);
      setOtpRequested(false);
    }
  };

  const handleRequestWhatsAppOTP = async () => {
    if (!signatureData || !signatureData.signer_phone) return;

    const contract = signatureData.contracts as any;
    await requestWhatsAppOTP.mutateAsync({
      signatureId: signatureData.id,
      signerName: signatureData.signer_name,
      signerPhone: signatureData.signer_phone,
      contractNumber: contract?.contract_number || "N/A",
    });

    setOtpRequested(true);
  };

  const handleOTPSign = async (method: "otp_email" | "otp_whatsapp") => {
    if (!signatureData || otpValue.length !== 6 || !identityDocument) return;

    const contract = signatureData.contracts as any;
    const client = contract?.clients;
    const machine = contract?.machines;

    // Preserve all contract data BEFORE signing (since signatureData will become invalid after RLS update)
    setPreservedContractData({
      id: signatureData.id,
      signer_name: signatureData.signer_name,
      signer_email: signatureData.signer_email,
      signer_phone: signatureData.signer_phone,
      contracts: {
        contract_number: contract?.contract_number,
        contract_type: contract?.contract_type,
        monthly_fee: contract?.monthly_fee,
        duration_months: contract?.duration_months,
        start_date: contract?.start_date,
        end_date: contract?.end_date,
        clients: client ? {
          company_name: client.company_name,
          legal_address: client.legal_address,
          vat_number: client.vat_number,
          fiscal_code: client.fiscal_code,
        } : undefined,
        machines: machine ? {
          brand: machine.brand,
          model: machine.model,
          serial_number: machine.serial_number,
        } : undefined,
      },
    });

    // Clean and validate OTP value before sending
    const cleanedOtp = otpValue.trim().replace(/\s/g, '');
    console.log("[OTP Debug] Frontend sending OTP:", { 
      original: otpValue, 
      cleaned: cleanedOtp, 
      length: cleanedOtp.length,
      charCodes: cleanedOtp.split('').map(c => c.charCodeAt(0))
    });

    try {
      await verifyOTP.mutateAsync({
        signatureId: signatureData.id,
        otpCode: cleanedOtp,
      });

      // OTP verified, now sign the contract with identity document
      const result = await signContract.mutateAsync({
        signatureId: signatureData.id,
        signatureData: `OTP_VERIFIED:${otpValue}:${new Date().toISOString()}`,
        contractId: signatureData.contract_id,
        signatureMethod: method,
        consentText,
        eidasClauseText,
        identityDocument,
        contractData: {
          contract_number: contract?.contract_number || "",
          contract_type: contract?.contract_type || "",
          monthly_fee: contract?.monthly_fee,
          duration_months: contract?.duration_months,
          start_date: contract?.start_date,
          end_date: contract?.end_date,
          client: client ? {
            company_name: client.company_name,
            legal_address: client.legal_address,
            vat_number: client.vat_number,
            fiscal_code: client.fiscal_code,
          } : undefined,
          machine: machine ? {
            brand: machine.brand,
            model: machine.model,
            serial_number: machine.serial_number,
          } : undefined,
        },
        signerName: signatureData.signer_name,
        signerEmail: signatureData.signer_email,
        signerPhone: signatureData.signer_phone,
      });

      setSignedContractUrl(result.signed_contract_url || null);
      setDocumentHash(result.document_hash || null);
      setSigned(true);
    } catch (e) {
      // Error already handled in hook
      setOtpValue("");
    }
  };

  // Check if all requirements are met for signing
  const canSign = accepted && legalClauseAccepted && identityDocument !== null;

  // Priority 1: Check local signed state (just completed signing in this session)
  if (signed && preservedContractData) {
    return (
      <SignatureThankYouPage 
        signatureData={{
          id: preservedContractData.id,
          signer_name: preservedContractData.signer_name,
          signer_email: preservedContractData.signer_email,
          signed_at: new Date().toISOString(),
          signature_method: signatureMethod,
          document_hash: documentHash,
          signed_contract_url: signedContractUrl,
          contracts: preservedContractData.contracts,
        }} 
      />
    );
  }

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  // Priority 2: If contract was already signed (user revisiting), show thank you page
  if (signedData) {
    return <SignatureThankYouPage signatureData={signedData as any} />;
  }

  if (error || !signatureData) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background p-4">
        <Card className="max-w-md w-full">
          <CardContent className="py-12 text-center">
            <AlertTriangle className="h-12 w-12 mx-auto mb-4 text-amber-500" />
            <h2 className="text-xl font-bold mb-2">Link non valido</h2>
            <p className="text-muted-foreground mb-4">
              Questo link di firma potrebbe essere scaduto o non valido.
            </p>
            <Button variant="outline" onClick={() => navigate("/")}>
              <ArrowLeft className="h-4 w-4 mr-2" />
              Torna alla home
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const contract = signatureData.contracts as any;
  const client = contract?.clients;
  const machine = contract?.machines;

  const formatCountdown = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, "0")}`;
  };

  return (
    <div className="min-h-screen bg-muted/30">
      {/* Header */}
      <header className="bg-background border-b sticky top-0 z-10">
        <div className="container mx-auto px-4 py-4 flex items-center justify-between">
          <img src={logoImage} alt="Logo" className="h-10" />
          <Badge variant="outline" className="gap-1">
            <FileSignature className="h-3 w-3" />
            Firma Digitale
          </Badge>
        </div>
      </header>

      <main className="container mx-auto px-4 py-8 max-w-3xl">
        <div className="space-y-6">
          {/* Contract Info */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <FileText className="h-5 w-5" />
                Dettagli Contratto
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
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
                    <p className="text-xs text-muted-foreground">Canone</p>
                    <p className="text-sm font-medium">
                      {contract?.monthly_fee 
                        ? `€ ${contract.monthly_fee.toLocaleString("it-IT", { minimumFractionDigits: 2 })} /mese`
                        : "N/D"}
                    </p>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="flex items-center gap-2">
                  <Clock className="h-4 w-4 text-muted-foreground" />
                  <div>
                    <p className="text-xs text-muted-foreground">Inizio</p>
                    <p className="text-sm">
                      {contract?.start_date ? format(new Date(contract.start_date), "dd/MM/yyyy") : "N/D"}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Clock className="h-4 w-4 text-muted-foreground" />
                  <div>
                    <p className="text-xs text-muted-foreground">Fine</p>
                    <p className="text-sm">
                      {contract?.end_date ? format(new Date(contract.end_date), "dd/MM/yyyy") : "N/D"}
                    </p>
                  </div>
                </div>
              </div>
              
              <Separator />
              
              {/* Contract Preview Button */}
              <div className="pt-2">
                <Button
                  variant="outline"
                  className="w-full"
                  onClick={handlePreviewContract}
                  disabled={isPreviewLoading}
                >
                  {isPreviewLoading ? (
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  ) : (
                    <Eye className="h-4 w-4 mr-2" />
                  )}
                  Visualizza Anteprima Contratto (PDF)
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Signer Info */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Firmatario</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center">
                  <FileSignature className="h-6 w-6 text-primary" />
                </div>
                <div>
                  <p className="font-medium">{signatureData.signer_name}</p>
                  <p className="text-sm text-muted-foreground">{signatureData.signer_email}</p>
                  {signatureData.signer_phone && (
                    <p className="text-xs text-muted-foreground">{signatureData.signer_phone}</p>
                  )}
                  <p className="text-xs text-muted-foreground capitalize">
                    {signatureData.signer_role?.replace(/_/g, " ")}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Terms Acceptance */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-lg flex items-center gap-2">
                <FileText className="h-5 w-5" />
                Accettazione Condizioni
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* Main consent checkbox */}
              <div className="flex items-start gap-3">
                <Checkbox
                  id="accept-terms"
                  checked={accepted}
                  onCheckedChange={(checked) => setAccepted(!!checked)}
                />
                <label htmlFor="accept-terms" className="text-sm leading-relaxed cursor-pointer">
                  {consentText}
                </label>
              </div>

              {/* eIDAS legal clause checkbox */}
              <div className="flex items-start gap-3 pt-2 border-t">
                <Checkbox
                  id="accept-eidas"
                  checked={legalClauseAccepted}
                  onCheckedChange={(checked) => setLegalClauseAccepted(!!checked)}
                />
                <label htmlFor="accept-eidas" className="text-sm leading-relaxed cursor-pointer">
                  <span className="font-medium">Clausola di validità legale:</span>{" "}
                  {eidasClauseText}
                </label>
              </div>
              
              {/* Legal info box */}
              <div className="bg-muted/50 rounded-lg p-3 mt-3">
                <p className="text-xs text-muted-foreground leading-relaxed">
                  <strong>📋 Informativa sulla firma elettronica:</strong> La firma verrà registrata con marca temporale, indirizzo IP, identificativo del dispositivo e hash crittografico del documento per garantire l'integrità e l'opponibilità legale ai sensi del Regolamento eIDAS (UE) n. 910/2014.
                </p>
              </div>
            </CardContent>
          </Card>

          {/* Identity Document Upload */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-lg flex items-center gap-2">
                <FileCheck className="h-5 w-5" />
                Documento di Identità
                <Badge variant="destructive" className="ml-2">Obbligatorio</Badge>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-sm text-muted-foreground">
                Carica un documento di identità valido (Carta d'Identità, Patente o Passaporto) 
                per completare la procedura di firma. Il documento sarà conservato come parte dell'audit trail.
              </p>
              
              <div className="border-2 border-dashed border-muted-foreground/30 rounded-lg p-4 text-center hover:border-primary/50 transition-colors">
                <Input
                  type="file"
                  accept="image/*,.pdf"
                  onChange={handleIdentityDocumentChange}
                  className="hidden"
                  id="identity-doc-input"
                />
                <label htmlFor="identity-doc-input" className="cursor-pointer">
                  {!identityDocument ? (
                    <div className="space-y-2">
                      <Upload className="h-8 w-8 mx-auto text-muted-foreground" />
                      <p className="text-sm text-muted-foreground">
                        Clicca per caricare o trascina il file qui
                      </p>
                      <p className="text-xs text-muted-foreground">
                        Formati supportati: JPG, PNG, PDF (max 10MB)
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <CheckCircle className="h-8 w-8 mx-auto text-emerald-500" />
                      <p className="text-sm font-medium text-foreground">
                        {identityDocument.name}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        Clicca per sostituire
                      </p>
                    </div>
                  )}
                </label>
              </div>

              {identityDocumentPreview && (
                <div className="mt-4 border rounded-lg p-2 bg-muted/30">
                  <img 
                    src={identityDocumentPreview} 
                    alt="Anteprima documento" 
                    className="max-h-48 mx-auto rounded"
                  />
                </div>
              )}
            </CardContent>
          </Card>

          {/* Signature Methods - OTP Only */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <FileSignature className="h-5 w-5" />
                Firma il Contratto
              </CardTitle>
            </CardHeader>
            <CardContent>
              {!canSign ? (
                <div className="text-center py-8 text-muted-foreground">
                  <AlertTriangle className="h-8 w-8 mx-auto mb-2 text-amber-500" />
                  <p className="font-medium mb-2">Completa i passaggi precedenti per procedere</p>
                  <ul className="text-sm space-y-1">
                    {!accepted && <li>• Accetta i termini e le condizioni</li>}
                    {!legalClauseAccepted && <li>• Accetta la clausola di validità legale</li>}
                    {!identityDocument && <li>• Carica il documento di identità</li>}
                  </ul>
                </div>
              ) : (
                <Tabs value={signatureMethod} onValueChange={(v) => {
                  setSignatureMethod(v as "otp_email" | "otp_whatsapp");
                  setOtpRequested(false);
                  setOtpValue("");
                }}>
                  <TabsList className={`grid w-full mb-6 ${hasWhatsApp ? "grid-cols-2" : "grid-cols-1"}`}>
                    <TabsTrigger value="otp_email" className="flex items-center gap-2">
                      <Mail className="h-4 w-4" />
                      OTP Email
                    </TabsTrigger>
                    {hasWhatsApp && (
                      <TabsTrigger value="otp_whatsapp" className="flex items-center gap-2">
                        <MessageCircle className="h-4 w-4" />
                        OTP WhatsApp
                      </TabsTrigger>
                    )}
                  </TabsList>

                  {/* Email OTP Tab */}
                  <TabsContent value="otp_email" className="space-y-6">
                    {!otpRequested || otpMethod !== "email" ? (
                      <div className="text-center py-8">
                        <Mail className="h-12 w-12 mx-auto mb-4 text-primary" />
                        <h3 className="text-lg font-semibold mb-2">Firma con Codice OTP via Email</h3>
                        <p className="text-muted-foreground mb-6">
                          Ti invieremo un codice di verifica a 6 cifre all'indirizzo email:<br />
                          <span className="font-medium text-foreground">{signatureData.signer_email}</span>
                        </p>
                        <Button 
                          onClick={handleRequestEmailOTP} 
                          disabled={requestOTP.isPending}
                          size="lg"
                        >
                          {requestOTP.isPending ? (
                            <>
                              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                              Invio in corso...
                            </>
                          ) : (
                            <>
                              <Mail className="h-4 w-4 mr-2" />
                              Invia Codice via Email
                            </>
                          )}
                        </Button>
                      </div>
                    ) : (
                      <div className="text-center space-y-6">
                        <div>
                          <h3 className="text-lg font-semibold mb-2">Inserisci il Codice</h3>
                          <p className="text-sm text-muted-foreground">
                            Abbiamo inviato un codice a 6 cifre a {signatureData.signer_email}
                          </p>
                        </div>

                        <div className="flex justify-center">
                          <InputOTP
                            maxLength={6}
                            value={otpValue}
                            onChange={setOtpValue}
                          >
                            <InputOTPGroup>
                              <InputOTPSlot index={0} />
                              <InputOTPSlot index={1} />
                              <InputOTPSlot index={2} />
                            </InputOTPGroup>
                            <InputOTPSeparator />
                            <InputOTPGroup>
                              <InputOTPSlot index={3} />
                              <InputOTPSlot index={4} />
                              <InputOTPSlot index={5} />
                            </InputOTPGroup>
                          </InputOTP>
                        </div>

                        {otpCountdown > 0 && (
                          <div className="flex items-center justify-center gap-2 text-sm">
                            <Clock className="h-4 w-4 text-muted-foreground" />
                            <span className="text-muted-foreground">
                              Codice valido per{" "}
                              <span className="font-mono font-semibold text-foreground">
                                {formatCountdown(otpCountdown)}
                              </span>
                            </span>
                          </div>
                        )}

                        <div className="flex flex-col sm:flex-row gap-3 justify-center">
                          <Button
                            onClick={() => handleOTPSign("otp_email")}
                            disabled={otpValue.length !== 6 || verifyOTP.isPending || signContract.isPending}
                            size="lg"
                          >
                            {verifyOTP.isPending || signContract.isPending ? (
                              <>
                                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                                Verifica in corso...
                              </>
                            ) : (
                              <>
                                <CheckCircle className="h-4 w-4 mr-2" />
                                Firma con OTP
                              </>
                            )}
                          </Button>

                          <Button
                            variant="outline"
                            onClick={handleRequestEmailOTP}
                            disabled={requestOTP.isPending || otpCountdown > 240}
                          >
                            <RefreshCw className="h-4 w-4 mr-2" />
                            Reinvia Codice
                          </Button>
                        </div>

                        <p className="text-xs text-muted-foreground">
                          Non hai ricevuto il codice? Controlla la cartella spam o richiedi un nuovo codice.
                        </p>
                      </div>
                    )}
                  </TabsContent>

                  {/* WhatsApp OTP Tab */}
                  {hasWhatsApp && (
                    <TabsContent value="otp_whatsapp" className="space-y-6">
                      {!otpRequested || otpMethod !== "whatsapp" ? (
                        <div className="text-center py-8">
                          <div className="w-16 h-16 rounded-full bg-[#25D366]/10 flex items-center justify-center mx-auto mb-4">
                            <MessageCircle className="h-8 w-8 text-[#25D366]" />
                          </div>
                          <h3 className="text-lg font-semibold mb-2">Firma con Codice OTP via WhatsApp</h3>
                          <p className="text-muted-foreground mb-6">
                            Ti invieremo un codice di verifica a 6 cifre su WhatsApp al numero:<br />
                            <span className="font-medium text-foreground flex items-center justify-center gap-2 mt-2">
                              <Phone className="h-4 w-4" />
                              {signatureData.signer_phone}
                            </span>
                          </p>
                          <Button 
                            onClick={handleRequestWhatsAppOTP} 
                            disabled={requestWhatsAppOTP.isPending}
                            size="lg"
                            className="bg-[#25D366] hover:bg-[#20BD5A] text-white"
                          >
                            {requestWhatsAppOTP.isPending ? (
                              <>
                                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                                Invio in corso...
                              </>
                            ) : (
                              <>
                                <MessageCircle className="h-4 w-4 mr-2" />
                                Invia Codice via WhatsApp
                              </>
                            )}
                          </Button>
                        </div>
                      ) : (
                        <div className="text-center space-y-6">
                          <div>
                            <h3 className="text-lg font-semibold mb-2">Inserisci il Codice</h3>
                            <p className="text-sm text-muted-foreground flex items-center justify-center gap-2">
                              <MessageCircle className="h-4 w-4 text-[#25D366]" />
                              Abbiamo inviato un codice a 6 cifre su WhatsApp a {signatureData.signer_phone}
                            </p>
                          </div>

                          <div className="flex justify-center">
                            <InputOTP
                              maxLength={6}
                              value={otpValue}
                              onChange={setOtpValue}
                            >
                              <InputOTPGroup>
                                <InputOTPSlot index={0} />
                                <InputOTPSlot index={1} />
                                <InputOTPSlot index={2} />
                              </InputOTPGroup>
                              <InputOTPSeparator />
                              <InputOTPGroup>
                                <InputOTPSlot index={3} />
                                <InputOTPSlot index={4} />
                                <InputOTPSlot index={5} />
                              </InputOTPGroup>
                            </InputOTP>
                          </div>

                          {otpCountdown > 0 && (
                            <div className="flex items-center justify-center gap-2 text-sm">
                              <Clock className="h-4 w-4 text-muted-foreground" />
                              <span className="text-muted-foreground">
                                Codice valido per{" "}
                                <span className="font-mono font-semibold text-foreground">
                                  {formatCountdown(otpCountdown)}
                                </span>
                              </span>
                            </div>
                          )}

                          <div className="flex flex-col sm:flex-row gap-3 justify-center">
                            <Button
                              onClick={() => handleOTPSign("otp_whatsapp")}
                              disabled={otpValue.length !== 6 || verifyOTP.isPending || signContract.isPending}
                              size="lg"
                              className="bg-[#25D366] hover:bg-[#20BD5A] text-white"
                            >
                              {verifyOTP.isPending || signContract.isPending ? (
                                <>
                                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                                  Verifica in corso...
                                </>
                              ) : (
                                <>
                                  <CheckCircle className="h-4 w-4 mr-2" />
                                  Firma con OTP
                                </>
                              )}
                            </Button>

                            <Button
                              variant="outline"
                              onClick={handleRequestWhatsAppOTP}
                              disabled={requestWhatsAppOTP.isPending || otpCountdown > 240}
                            >
                              <RefreshCw className="h-4 w-4 mr-2" />
                              Reinvia Codice
                            </Button>
                          </div>

                          <p className="text-xs text-muted-foreground">
                            Non hai ricevuto il messaggio? Verifica il numero e riprova.
                          </p>
                        </div>
                      )}
                    </TabsContent>
                  )}
                </Tabs>
              )}
            </CardContent>
          </Card>

          {/* Notes */}
          {signatureData.notes && (
            <Card>
              <CardContent className="py-4">
                <p className="text-sm text-muted-foreground italic">
                  Nota: {signatureData.notes}
                </p>
              </CardContent>
            </Card>
          )}
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t bg-background mt-12">
        <div className="container mx-auto px-4 py-6 text-center text-sm text-muted-foreground">
          <p className="font-medium">
            Firma elettronica valida ai sensi del Regolamento eIDAS (UE) n. 910/2014 e dell'art. 2702 c.c.
          </p>
          <p className="mt-2 text-xs">
            Dati registrati: indirizzo IP, data/ora (timestamp), identificativo dispositivo, hash SHA-256 del documento, documento d'identità.
            <br />
            Questi dati costituiscono l'audit trail opponibile a terzi per la validità legale della firma.
          </p>
        </div>
      </footer>
    </div>
  );
}
