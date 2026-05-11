import { useState, useEffect, useCallback } from "react";
import { useParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Loader2, Check, Send, ShieldCheck, FileText, Mail, AlertCircle, Upload, CheckCircle, Download, Eye } from "lucide-react";
import { toast } from "@/hooks/use-toast";
import { Toaster } from "@/components/ui/toaster";
import { ATTACHMENT_CATEGORIES } from "@/hooks/useCommissionAttachments";
import { generateCommissionPreviewPdf, generateCommissionPdf } from "@/lib/commissionPdfGenerator";
import { loadCommissionServiceOptions } from "@/lib/commissionPdfServiceLoader";

interface CommissionData {
  valid: boolean;
  error?: string;
  token_id: string;
  commission_id: string;
  commission_number: string;
  ragione_sociale: string;
  referente: string;
  email: string;
  telefono: string;
  partita_iva: string;
  sede_legale_via: string;
  sede_legale_citta: string;
  sede_legale_prov: string;
  sede_legale_cap: string;
  copie_bw_incluse: number;
  copie_colore_incluse: number;
  eccedenza_bw: number;
  eccedenza_colore: number;
  note: string;
  contatore_unico: boolean;
  signer_email: string;
  lines: any[];
  status: string;
  agent_name?: string;
  // Additional fields for PDF generation
  tipo_soggetto?: string;
  codice_fiscale?: string;
  sede_legale_nr?: string;
  cellulare?: string;
  pec?: string;
  codice_univoco?: string;
  iban?: string;
  note_installazione?: string;
  gdpr_consenso?: boolean;
}

interface UploadedDoc {
  category: string;
  fileName: string;
}

const MANDATORY_CATEGORIES = ["carta_identita", "codice_fiscale"];

const GDPR_TEXT = `Ai sensi del Reg. UE 2016/679 (GDPR), i dati personali forniti saranno trattati da CN Solution S.R.L. (P.IVA 10553711218) esclusivamente per la gestione della commissione e degli obblighi contrattuali. I dati saranno conservati per il tempo necessario e non saranno diffusi a terzi, salvo obblighi di legge. L'interessato può esercitare i diritti di accesso, rettifica e cancellazione scrivendo a amministrazione@cnsolution.it.`;

const CLAUSOLE_TEXT = `Il noleggio riguarda esclusivamente il bene hardware fornito. Assistenza software è esclusa salvo diverso accordo scritto. Nel canone è compresa esclusivamente l'assistenza per guasti hardware e difetti meccanici del bene noleggiato.`;

export default function CommissioneSignPage() {
  const { token } = useParams<{ token: string }>();
  const [loading, setLoading] = useState(true);
  const [commission, setCommission] = useState<CommissionData | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Step 1 state - Identity + Privacy
  const [step, setStep] = useState(1);
  const [signerEmail, setSignerEmail] = useState("");
  const [acceptPrivacy, setAcceptPrivacy] = useState(false);
  const [acceptClausole, setAcceptClausole] = useState(false);
  const [showGdpr, setShowGdpr] = useState(false);
  const [showClausole, setShowClausole] = useState(false);

  // Step 2 state - Email OTP verification
  const [emailOtpCode, setEmailOtpCode] = useState("");
  const [emailOtpSent, setEmailOtpSent] = useState(false);
  const [emailOtpSending, setEmailOtpSending] = useState(false);
  const [emailOtpVerifying, setEmailOtpVerifying] = useState(false);
  const [emailVerified, setEmailVerified] = useState(false);

  // Step 3 state - Preview & Presa Visione
  const [acceptVisione, setAcceptVisione] = useState(false);
  const [downloadedPreview, setDownloadedPreview] = useState(false);

  // Step 4 state - Upload docs
  const [uploadedDocs, setUploadedDocs] = useState<UploadedDoc[]>([]);
  const [uploading, setUploading] = useState<string | null>(null);

  // Step 5 state - Signature OTP
  const [signOtpCode, setSignOtpCode] = useState("");
  const [signOtpSent, setSignOtpSent] = useState(false);
  const [signOtpSending, setSignOtpSending] = useState(false);
  const [signOtpVerifying, setSignOtpVerifying] = useState(false);
  const [signedAt, setSignedAt] = useState<string | null>(null);
  const [documentHash, setDocumentHash] = useState<string | null>(null);
  const [sendingSignedPdf, setSendingSignedPdf] = useState(false);
  const [clientIp, setClientIp] = useState<string>("unknown");

  useEffect(() => {
    if (!token) return;
    loadCommission();
  }, [token]);

  const loadCommission = async () => {
    try {
      const { data, error: rpcError } = await supabase.rpc("validate_commission_sign_token", {
        p_token: token,
      });
      if (rpcError) throw rpcError;

      const result = data as unknown as CommissionData;
      if (!result?.valid) {
        setError(result?.error || "Token non valido o scaduto");
        return;
      }
      // Allow re-signing for commissions that were already signed (e.g. after modifications)
      if (result.status === "annullata") {
        setError("Questa commissione è stata annullata e non può essere firmata.");
        return;
      }
      setCommission(result);
      setSignerEmail(result.signer_email || result.email || "");
    } catch (e: any) {
      setError(e.message || "Errore caricamento");
    } finally {
      setLoading(false);
    }
  };

  // Step 1: Confirm identity and send email authentication OTP
  const handleConfirmIdentity = async () => {
    if (!signerEmail.trim()) {
      toast({ title: "Inserisci la tua email", variant: "destructive" });
      return;
    }
    if (!acceptPrivacy || !acceptClausole) {
      toast({ title: "Accetta tutti i termini per proseguire", variant: "destructive" });
      return;
    }
    setStep(2);
    await sendEmailOtp();
  };

  const sendEmailOtp = async () => {
    setEmailOtpSending(true);
    try {
      const { data, error } = await supabase.functions.invoke("send-commission-otp", {
        body: {
          commission_id: commission!.commission_id,
          email: signerEmail.trim(),
          ragione_sociale: commission!.ragione_sociale,
          commission_number: commission!.commission_number,
        },
      });
      if (error) throw error;
      if (data?.success === false) throw new Error(data.error);
      setEmailOtpSent(true);
      toast({ title: "Codice OTP inviato!", description: `Controlla la casella ${signerEmail}` });
    } catch (e: any) {
      toast({ title: "Errore invio OTP", description: e.message, variant: "destructive" });
    } finally {
      setEmailOtpSending(false);
    }
  };

  // Step 2: Verify email OTP (just authentication, not signing)
  const handleVerifyEmailOtp = async () => {
    if (emailOtpCode.length !== 6) {
      toast({ title: "Inserisci il codice OTP a 6 cifre", variant: "destructive" });
      return;
    }

    setEmailOtpVerifying(true);
    try {
      const { data, error } = await supabase.functions.invoke("verify-commission-email-otp", {
        body: {
          commission_id: commission!.commission_id,
          email: signerEmail.trim(),
          otp_code: emailOtpCode.trim(),
        },
      });

      if (error) throw error;
      if (data?.success === false) throw new Error(data.error);

      setEmailVerified(true);
      setStep(3);
      toast({ title: "Email verificata!", description: "Ora può procedere con la presa visione" });
    } catch (e: any) {
      toast({ title: "Errore verifica OTP", description: e.message, variant: "destructive" });
    } finally {
      setEmailOtpVerifying(false);
    }
  };

  // Step 3: Download preview PDF
  const handleDownloadPreview = async () => {
    if (!commission) return;
    
    const formData = {
      ...commission,
      commission_number: commission.commission_number,
      ragione_sociale: commission.ragione_sociale,
    };
    
    const lines = commission.lines || [];
    const serviceOpts = await loadCommissionServiceOptions(commission.commission_id);
    
    generateCommissionPdf(formData as any, lines, { previewMode: true, ...serviceOpts });
    setDownloadedPreview(true);
  };

  const handleConfirmVisione = () => {
    if (!acceptVisione) {
      toast({ title: "Conferma la presa visione", variant: "destructive" });
      return;
    }
    setStep(4);
  };

  // Step 4: Upload handler
  const handleUpload = useCallback(async (file: File, category: string) => {
    if (!commission) return;
    setUploading(category);
    try {
      const ext = file.name.split(".").pop();
      const storagePath = `${commission.commission_id}/${category}/${Date.now()}.${ext}`;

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
          commission_id: commission.commission_id,
          category,
          file_name: file.name,
          file_url: urlData.publicUrl,
          file_type: file.type,
          file_size: file.size,
        });
      if (insertError) throw insertError;

      setUploadedDocs(prev => [...prev, { category, fileName: file.name }]);
      toast({ title: "Documento caricato", description: file.name });
    } catch (e: any) {
      toast({ title: "Errore caricamento", description: e.message, variant: "destructive" });
    } finally {
      setUploading(null);
    }
  }, [commission]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>, category: string) => {
    const file = e.target.files?.[0];
    if (file) handleUpload(file, category);
    e.target.value = "";
  };

  const isDocUploaded = (category: string) => uploadedDocs.some(d => d.category === category);
  const allMandatoryUploaded = MANDATORY_CATEGORIES.every(cat => isDocUploaded(cat));

  const handleProceedToSign = async () => {
    setStep(5);
    await sendSignOtp();
  };

  // Step 5: Send signature OTP
  const sendSignOtp = async () => {
    setSignOtpSending(true);
    try {
      const { data, error } = await supabase.functions.invoke("send-commission-otp", {
        body: {
          commission_id: commission!.commission_id,
          email: signerEmail.trim(),
          ragione_sociale: commission!.ragione_sociale,
          commission_number: commission!.commission_number,
          sign_token: token,
        },
      });
      if (error) throw error;
      if (data?.success === false) throw new Error(data.error);
      setSignOtpSent(true);
      toast({ title: "Codice OTP di firma inviato!", description: `Controlla la casella ${signerEmail}` });
    } catch (e: any) {
      toast({ title: "Errore invio OTP", description: e.message, variant: "destructive" });
    } finally {
      setSignOtpSending(false);
    }
  };

  const computeDocumentHash = async (): Promise<string> => {
    const content = JSON.stringify({
      commission_id: commission!.commission_id,
      commission_number: commission!.commission_number,
      ragione_sociale: commission!.ragione_sociale,
      lines: commission!.lines,
      signer_email: signerEmail,
      timestamp: new Date().toISOString(),
    });
    const encoder = new TextEncoder();
    const data = encoder.encode(content);
    const hashBuffer = await crypto.subtle.digest("SHA-256", data);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map(b => b.toString(16).padStart(2, "0")).join("");
  };

  // Download signed PDF with audit trail
  const handleDownloadSignedPdf = async () => {
    if (!commission || !signedAt || !documentHash) return;
    
    const signedFormData = {
      ...commission,
      otp_verified: true,
      otp_email: signerEmail,
      document_hash: documentHash,
      signed_at: signedAt,
      signer_name: commission.referente || commission.ragione_sociale,
      device_info: navigator.userAgent,
      ip_address: clientIp,
    };
    
    const serviceOpts = await loadCommissionServiceOptions(commission.commission_id);
    generateCommissionPdf(signedFormData as any, commission.lines || [], { previewMode: false, ...serviceOpts });
  };

  // Step 5: Verify signature OTP and sign
  const handleSign = async () => {
    if (signOtpCode.length !== 6) {
      toast({ title: "Inserisci il codice OTP a 6 cifre", variant: "destructive" });
      return;
    }

    setSignOtpVerifying(true);
    try {
      let ip = "unknown";
      try {
        const ipRes = await fetch("https://api.ipify.org?format=json");
        const ipData = await ipRes.json();
        ip = ipData.ip;
        setClientIp(ip);
      } catch {}

      const docHash = await computeDocumentHash();
      const deviceInfo = navigator.userAgent;
      const now = new Date().toISOString();

      const { data, error } = await supabase.functions.invoke("verify-commission-otp", {
        body: {
          commission_id: commission!.commission_id,
          email: signerEmail.trim(),
          otp_code: signOtpCode.trim(),
          ip_address: ip,
          device_info: deviceInfo,
          document_hash: docHash,
          signer_name: commission!.referente || commission!.ragione_sociale,
          sign_token: token,
        },
      });

      if (error) throw error;
      if (data?.success === false) throw new Error(data.error);

      setSignedAt(data.verified_at || now);
      setDocumentHash(docHash);

      // Now send the signed PDF to the client
      setSendingSignedPdf(true);
      try {
        // Generate the signed PDF with signature data
        const signedFormData = {
          ...commission,
          otp_verified: true,
          otp_email: signerEmail,
          document_hash: docHash,
          signed_at: data.verified_at || now,
          signer_name: commission!.referente || commission!.ragione_sociale,
          device_info: deviceInfo,
          ip_address: ip,
        };
        
        const serviceOpts = await loadCommissionServiceOptions(commission!.commission_id);
        const pdfBase64 = generateCommissionPdf(signedFormData as any, commission!.lines || [], { returnBase64: true, ...serviceOpts }) as string;

        await supabase.functions.invoke("send-commission-signed-pdf", {
          body: {
            to_email: signerEmail.trim(),
            commission_number: commission!.commission_number,
            ragione_sociale: commission!.ragione_sociale,
            pdf_base64: pdfBase64,
            signer_name: commission!.referente || commission!.ragione_sociale,
            signed_at: data.verified_at || now,
            commission_id: commission!.commission_id,
          },
        });
      } catch (pdfErr) {
        console.error("Error sending signed PDF:", pdfErr);
        // Don't fail the whole process, just log
      }
      setSendingSignedPdf(false);

      setStep(6); // Go to success step
    } catch (e: any) {
      toast({ title: "Errore verifica OTP", description: e.message, variant: "destructive" });
    } finally {
      setSignOtpVerifying(false);
      setSendingSignedPdf(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-[#003366]" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-gray-50">
        <div className="bg-gradient-to-r from-[#003366] to-[#004488] p-6">
          <h1 className="text-white text-xl font-bold">CN SOLUTION S.R.L.</h1>
          <p className="text-white/70 text-xs mt-1">Portale Firma Digitale</p>
        </div>
        <div className="max-w-lg mx-auto p-6 mt-8">
          <Card>
            <CardContent className="pt-6 text-center space-y-4">
              <AlertCircle className="w-12 h-12 text-red-500 mx-auto" />
              <h2 className="text-lg font-bold text-red-700">{error}</h2>
              <p className="text-sm text-gray-500">Contatta il commerciale per ricevere un nuovo link di firma.</p>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen min-h-[100dvh] bg-gray-50 pb-safe">
      <Toaster />
      {/* Header */}
      <div className="bg-gradient-to-r from-[#003366] to-[#004488] p-6">
        <h1 className="text-white text-xl font-bold">CN SOLUTION S.R.L.</h1>
        <p className="text-white/70 text-xs mt-1">Portale Firma Digitale Commissione</p>
      </div>

      {/* Progress — 6 steps */}
      <div className="max-w-lg mx-auto px-4 pt-6">
        <div className="flex items-center gap-1 mb-6">
          {[1, 2, 3, 4, 5, 6].map(s => (
            <div key={s} className="flex items-center gap-1 flex-1">
              <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${
                step > s ? "bg-emerald-500 text-white" : step === s ? "bg-[#003366] text-white" : "bg-gray-200 text-gray-500"
              }`}>
                {step > s ? <Check className="w-3 h-3" /> : s}
              </div>
              {s < 6 && <div className={`flex-1 h-1 rounded ${step > s ? "bg-emerald-500" : "bg-gray-200"}`} />}
            </div>
          ))}
        </div>
      </div>

      <div className="max-w-lg mx-auto px-4 pb-8">
        {/* Step 1: Identity & Terms */}
        {step === 1 && (
          <Card>
            <CardContent className="pt-6 space-y-5">
              <div className="text-center space-y-2">
                <ShieldCheck className="w-10 h-10 text-[#003366] mx-auto" />
                <h2 className="text-lg font-bold text-[#003366]">Benvenuto nel Portale di Firma</h2>
                <p className="text-sm text-gray-500">
                  Commissione <strong>{commission?.commission_number}</strong>
                  {commission?.ragione_sociale && <> — <strong>{commission.ragione_sociale}</strong></>}
                </p>
                {commission?.agent_name && (
                  <p className="text-xs text-gray-400">Referente commerciale: {commission.agent_name}</p>
                )}
              </div>

              <Separator />

              <p className="text-sm text-gray-600 leading-relaxed">
                Per procedere alla firma digitale della commissione, confermi la sua identità inserendo il suo indirizzo email e accettando i termini sottostanti.
              </p>

              <div>
                <Label className="text-sm font-medium">Indirizzo Email</Label>
                <Input
                  type="email"
                  value={signerEmail}
                  onChange={e => setSignerEmail(e.target.value)}
                  placeholder="email@esempio.it"
                  className="mt-1"
                />
              </div>

              <div className="space-y-3">
                <div className="flex items-start gap-3">
                  <Checkbox
                    id="privacy"
                    checked={acceptPrivacy}
                    onCheckedChange={v => setAcceptPrivacy(!!v)}
                    className="mt-0.5"
                  />
                  <label htmlFor="privacy" className="text-sm text-gray-700 leading-relaxed cursor-pointer">
                    Dichiaro di aver letto e accettato l'{" "}
                    <button type="button" onClick={() => setShowGdpr(!showGdpr)} className="text-[#003366] underline font-medium">
                      Informativa sulla Privacy (GDPR)
                    </button>
                  </label>
                </div>
                {showGdpr && (
                  <div className="bg-gray-50 border rounded-lg p-3 text-xs text-gray-600 leading-relaxed ml-7 max-h-40 overflow-y-auto">
                    {GDPR_TEXT}
                  </div>
                )}

                <div className="flex items-start gap-3">
                  <Checkbox
                    id="clausole"
                    checked={acceptClausole}
                    onCheckedChange={v => setAcceptClausole(!!v)}
                    className="mt-0.5"
                  />
                  <label htmlFor="clausole" className="text-sm text-gray-700 leading-relaxed cursor-pointer">
                    Dichiaro di aver letto e accettato le{" "}
                    <button type="button" onClick={() => setShowClausole(!showClausole)} className="text-[#003366] underline font-medium">
                      Clausole Particolari
                    </button>
                  </label>
                </div>
                {showClausole && (
                  <div className="bg-gray-50 border rounded-lg p-3 text-xs text-gray-600 leading-relaxed ml-7 max-h-40 overflow-y-auto">
                    {CLAUSOLE_TEXT}
                  </div>
                )}
              </div>

              <Button
                className="w-full bg-[#003366] hover:bg-[#004488]"
                onClick={handleConfirmIdentity}
                disabled={!acceptPrivacy || !acceptClausole || !signerEmail.trim()}
              >
                Conferma Identità e Prosegui
              </Button>
            </CardContent>
          </Card>
        )}

        {/* Step 2: Email OTP Verification */}
        {step === 2 && commission && (
          <Card>
            <CardContent className="pt-6 space-y-5">
              <div className="text-center space-y-2">
                <Mail className="w-10 h-10 text-[#003366] mx-auto" />
                <h2 className="text-lg font-bold text-[#003366]">Verifica Email</h2>
                <p className="text-sm text-gray-500">
                  Inserisci il codice OTP inviato a <strong>{signerEmail}</strong>
                </p>
              </div>

              <Separator />

              {emailOtpSent ? (
                <div className="space-y-4">
                  <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 text-center">
                    <p className="text-sm font-medium text-blue-800">Codice inviato!</p>
                    <p className="text-xs text-blue-600 mt-1">Il codice è valido per 15 minuti</p>
                  </div>

                  <div>
                    <Label className="text-sm">Inserisci il codice OTP a 6 cifre</Label>
                    <Input
                      value={emailOtpCode}
                      onChange={e => setEmailOtpCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                      placeholder="000000"
                      className="text-center text-2xl tracking-[0.5em] font-mono mt-1"
                      maxLength={6}
                    />
                  </div>

                  <button
                    type="button"
                    onClick={() => { setEmailOtpSent(false); setEmailOtpCode(""); sendEmailOtp(); }}
                    className="text-sm text-[#003366] underline w-full text-center"
                  >
                    Non hai ricevuto il codice? Invia nuovamente
                  </button>

                  <Button
                    className="w-full bg-[#003366] hover:bg-[#004488]"
                    onClick={handleVerifyEmailOtp}
                    disabled={emailOtpVerifying || emailOtpCode.length !== 6}
                  >
                    {emailOtpVerifying ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Check className="w-4 h-4 mr-2" />}
                    {emailOtpVerifying ? "Verifica in corso..." : "Verifica Email"}
                  </Button>
                </div>
              ) : (
                <div className="text-center py-4">
                  {emailOtpSending ? (
                    <div className="flex items-center justify-center gap-2 text-sm text-gray-500">
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Invio codice OTP in corso...
                    </div>
                  ) : (
                    <Button onClick={sendEmailOtp} variant="outline">
                      <Send className="w-4 h-4 mr-2" />
                      Invia codice OTP
                    </Button>
                  )}
                </div>
              )}

              <p className="text-xs text-gray-400 text-center">
                Questo codice serve a verificare la tua identità prima di procedere.
              </p>
            </CardContent>
          </Card>
        )}

        {/* Step 3: Preview & Presa Visione */}
        {step === 3 && commission && (
          <div className="space-y-4">
            <Card>
              <CardContent className="pt-6 space-y-4">
                <div className="text-center space-y-1">
                  <Eye className="w-8 h-8 text-[#003366] mx-auto" />
                  <h2 className="text-lg font-bold text-[#003366]">Presa Visione della Commissione</h2>
                  <p className="text-sm text-gray-500">Commissione {commission.commission_number}</p>
                </div>

                <Separator />

                {/* Commission summary */}
                <div className="space-y-3">
                  <div className="bg-gray-50 rounded-lg p-3 space-y-1 text-sm">
                    <p><span className="text-gray-500">Cliente:</span> <strong>{commission.ragione_sociale}</strong></p>
                    {commission.partita_iva && <p><span className="text-gray-500">P.IVA:</span> {commission.partita_iva}</p>}
                    {commission.referente && <p><span className="text-gray-500">Referente:</span> {commission.referente}</p>}
                    {commission.agent_name && <p><span className="text-gray-500">Agente:</span> {commission.agent_name}</p>}
                  </div>

                  {/* Lines */}
                  {commission.lines && commission.lines.length > 0 && (
                    <div className="border rounded-lg p-3 space-y-2">
                      <h3 className="font-semibold text-sm text-[#003366]">Beni in commissione</h3>
                      {commission.lines.map((line: any, i: number) => (
                        <div key={i} className="flex justify-between text-sm border-b last:border-0 pb-1">
                          <span className="truncate pr-2">{line.description} x{line.quantita || 1}</span>
                          <span className="font-medium shrink-0">€ {Number(line.totale || 0).toFixed(2)}</span>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Copies */}
                  {commission.contatore_unico !== false && (commission.copie_bw_incluse || commission.copie_colore_incluse) && (
                    <div className="bg-gray-50 rounded-lg p-3 text-sm space-y-1">
                      <h3 className="font-semibold text-[#003366]">Copie incluse</h3>
                      <p>B/N: {commission.copie_bw_incluse || 0} — Colore: {commission.copie_colore_incluse || 0}</p>
                      <p className="text-gray-500">Eccedenza B/N: € {commission.eccedenza_bw || 0} — Colore: € {commission.eccedenza_colore || 0}</p>
                    </div>
                  )}

                  {/* Notes */}
                  {commission.note && (
                    <div className="bg-gray-50 rounded-lg p-3 text-sm">
                      <h3 className="font-semibold text-[#003366] mb-1">Note e condizioni</h3>
                      <p className="text-gray-600 whitespace-pre-line text-xs">{commission.note}</p>
                    </div>
                  )}
                </div>

                {/* Download Preview Button */}
                <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                  <p className="text-sm text-blue-800 mb-3 text-center">
                    Scarica e visualizza il PDF completo della commissione prima di procedere:
                  </p>
                  <Button
                    className="w-full bg-[#003366] hover:bg-[#004488]"
                    onClick={handleDownloadPreview}
                  >
                    <Download className="w-4 h-4 mr-2" />
                    Scarica PDF Commissione (Anteprima)
                  </Button>
                  {downloadedPreview && (
                    <p className="text-xs text-emerald-600 text-center mt-2">✓ PDF scaricato</p>
                  )}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="pt-6 space-y-4">
                <div className="flex items-start gap-3">
                  <Checkbox
                    id="visione"
                    checked={acceptVisione}
                    onCheckedChange={v => setAcceptVisione(!!v)}
                    className="mt-0.5"
                  />
                  <label htmlFor="visione" className="text-sm text-gray-700 font-medium cursor-pointer">
                    Dichiaro di aver preso visione e di accettare integralmente il contenuto della commissione sopra riportata.
                  </label>
                </div>

                <Button
                  className="w-full bg-[#003366] hover:bg-[#004488]"
                  onClick={handleConfirmVisione}
                  disabled={!acceptVisione}
                >
                  <CheckCircle className="w-4 h-4 mr-2" />
                  Confermo Presa Visione — Prosegui
                </Button>
              </CardContent>
            </Card>
          </div>
        )}

        {/* Step 4: Mandatory Document Upload */}
        {step === 4 && commission && (
          <Card>
            <CardContent className="pt-6 space-y-5">
              <div className="text-center space-y-2">
                <Upload className="w-10 h-10 text-[#003366] mx-auto" />
                <h2 className="text-lg font-bold text-[#003366]">Caricamento Documenti</h2>
                <p className="text-sm text-gray-500">
                  Commissione <strong>{commission.commission_number}</strong>
                </p>
                <p className="text-xs text-gray-400">
                  Carichi i documenti richiesti. I campi contrassegnati con <span className="text-red-500">*</span> sono obbligatori.
                </p>
              </div>

              <Separator />

              <div className="space-y-3">
                {ATTACHMENT_CATEGORIES.map(cat => {
                  const uploaded = isDocUploaded(cat.value);
                  const isLoading = uploading === cat.value;
                  const uploadedFile = uploadedDocs.find(d => d.category === cat.value);
                  const isMandatory = MANDATORY_CATEGORIES.includes(cat.value);

                  return (
                    <div
                      key={cat.value}
                      className={`border rounded-lg p-4 transition-colors ${
                        uploaded
                          ? "bg-emerald-50 border-emerald-200"
                          : isMandatory
                          ? "border-orange-300 bg-orange-50/30"
                          : "hover:border-[#003366]/50"
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          {uploaded ? (
                            <CheckCircle className="w-5 h-5 text-emerald-600 shrink-0" />
                          ) : (
                            <FileText className="w-5 h-5 text-gray-400 shrink-0" />
                          )}
                          <div>
                            <p className="text-sm font-medium">
                              {cat.label}
                              {isMandatory && !uploaded && <span className="text-red-500 ml-1">*</span>}
                            </p>
                            {uploaded && uploadedFile && (
                              <p className="text-xs text-gray-500">{uploadedFile.fileName}</p>
                            )}
                          </div>
                        </div>
                        <div>
                          {isLoading ? (
                            <Loader2 className="w-5 h-5 animate-spin text-[#003366]" />
                          ) : (
                            <label className="cursor-pointer">
                              <input
                                type="file"
                                className="hidden"
                                accept=".pdf,.jpg,.jpeg,.png"
                                onChange={(e) => handleFileChange(e, cat.value)}
                                disabled={!!uploading}
                              />
                              <Badge
                                variant={uploaded ? "secondary" : "default"}
                                className={`cursor-pointer ${!uploaded ? "bg-[#003366] hover:bg-[#004488]" : ""}`}
                              >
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
              </div>

              <div className="pt-2">
                <Button
                  className="w-full bg-[#003366] hover:bg-[#004488]"
                  onClick={handleProceedToSign}
                  disabled={!allMandatoryUploaded}
                >
                  <CheckCircle className="w-4 h-4 mr-2" />
                  Prosegui alla Firma
                </Button>
                {!allMandatoryUploaded && (
                  <p className="text-xs text-center text-orange-600 mt-2">
                    Carica almeno Carta d'Identità e Codice Fiscale per proseguire.
                  </p>
                )}
                <p className="text-xs text-center text-gray-400 mt-1">
                  {uploadedDocs.length} documento/i caricato/i
                </p>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Step 5: Signature OTP */}
        {step === 5 && commission && (
          <Card>
            <CardContent className="pt-6 space-y-5">
              <div className="text-center space-y-2">
                <ShieldCheck className="w-10 h-10 text-[#003366] mx-auto" />
                <h2 className="text-lg font-bold text-[#003366]">Firma Digitale</h2>
                <p className="text-sm text-gray-500">
                  Inserisci il codice OTP per firmare la commissione
                </p>
              </div>

              <Separator />

              {signOtpSent ? (
                <div className="space-y-4">
                  <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-3 text-center">
                    <p className="text-sm font-medium text-emerald-800">Codice OTP di firma inviato a <strong>{signerEmail}</strong></p>
                    <p className="text-xs text-emerald-600 mt-1">Il codice è valido per 15 minuti</p>
                  </div>

                  <div>
                    <Label className="text-sm">Inserisci il codice OTP a 6 cifre</Label>
                    <Input
                      value={signOtpCode}
                      onChange={e => setSignOtpCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                      placeholder="000000"
                      className="text-center text-2xl tracking-[0.5em] font-mono mt-1"
                      maxLength={6}
                    />
                  </div>

                  <button
                    type="button"
                    onClick={() => { setSignOtpSent(false); setSignOtpCode(""); sendSignOtp(); }}
                    className="text-sm text-[#003366] underline w-full text-center"
                  >
                    Non hai ricevuto il codice? Invia nuovamente
                  </button>

                  <Button
                    className="w-full bg-emerald-600 hover:bg-emerald-700"
                    onClick={handleSign}
                    disabled={signOtpVerifying || sendingSignedPdf || signOtpCode.length !== 6}
                  >
                    {(signOtpVerifying || sendingSignedPdf) ? (
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    ) : (
                      <Check className="w-4 h-4 mr-2" />
                    )}
                    {signOtpVerifying ? "Firma in corso..." : sendingSignedPdf ? "Invio PDF..." : "Firma Commissione"}
                  </Button>
                </div>
              ) : (
                <div className="text-center py-4">
                  {signOtpSending ? (
                    <div className="flex items-center justify-center gap-2 text-sm text-gray-500">
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Invio codice OTP di firma in corso...
                    </div>
                  ) : (
                    <Button onClick={sendSignOtp} variant="outline">
                      <Send className="w-4 h-4 mr-2" />
                      Invia codice OTP di firma
                    </Button>
                  )}
                </div>
              )}

              <p className="text-xs text-gray-400 text-center">
                La verifica del codice OTP costituisce firma elettronica avanzata ai sensi del Reg. UE 910/2014 (eIDAS).
              </p>
            </CardContent>
          </Card>
        )}

        {/* Step 6: Success */}
        {step === 6 && (
          <Card>
            <CardContent className="pt-8 pb-8 text-center space-y-5">
              <div className="w-16 h-16 bg-emerald-100 rounded-full flex items-center justify-center mx-auto">
                <Check className="w-8 h-8 text-emerald-600" />
              </div>
              <h2 className="text-xl font-bold text-emerald-700">Commissione Firmata con Successo!</h2>
              <p className="text-sm text-gray-500">
                La commissione <strong>{commission?.commission_number}</strong> è stata firmata digitalmente e i documenti sono stati caricati.
              </p>

              <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
                <p className="text-sm text-blue-800">
                  📧 Il PDF firmato è stato inviato a <strong>{signerEmail}</strong>
                </p>
              </div>

              <Button 
                onClick={handleDownloadSignedPdf}
                className="w-full bg-[#003366] hover:bg-[#004488]"
              >
                <Download className="w-4 h-4 mr-2" />
                Scarica PDF Firmato
              </Button>

              <Separator />

              <div className="bg-gray-50 rounded-lg p-4 text-left space-y-2 text-sm">
                <h3 className="font-semibold text-[#003366]">Audit Trail</h3>
                <p><span className="text-gray-500">Firmatario:</span> {signerEmail}</p>
                <p><span className="text-gray-500">Data e Ora:</span> {signedAt ? new Date(signedAt).toLocaleString("it-IT") : "—"}</p>
                {documentHash && (
                  <p className="break-all"><span className="text-gray-500">Hash SHA-256:</span> <span className="font-mono text-xs">{documentHash}</span></p>
                )}
                <p><span className="text-gray-500">Documenti caricati:</span> {uploadedDocs.length}</p>
              </div>

              <p className="text-xs text-gray-400">
                Può chiudere questa pagina. Ha ricevuto una copia della commissione firmata via email.
              </p>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
