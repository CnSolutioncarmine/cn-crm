import { useState, useEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp";
import {
  Loader2,
  CheckCircle,
  Mail,
  MessageSquare,
  Shield,
  Clock,
  Send,
  AlertTriangle,
} from "lucide-react";
import { useReportSignature, hasExtras } from "@/hooks/useReportSignature";
import { useLogSignatureActivity } from "@/hooks/useSignatureActivityLog";
import { useCompanyContext } from "@/contexts/CompanyContext";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

const ROLES = [
  "IT",
  "Amministrazione",
  "Acquisti",
  "Reception",
  "Magazzino",
  "Collaboratore",
  "Altro",
];

const ATTESTATION_TEXT =
  "Il sottoscritto, in qualità di personale presente presso la sede del Cliente, dichiara di aver preso visione del presente rapportino e attesta l'avvenuta esecuzione dell'intervento alle condizioni tecniche indicate.";

interface ClientContact {
  label: string;
  name: string;
  role: string;
  email?: string;
  phone?: string;
}

interface TecnicoReportSignatureDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  ticketId: string;
  ticketNumber: string;
  clientId?: string;
  onSignatureComplete: (hasExtras: boolean) => void;
}

export function TecnicoReportSignatureDialog({
  open,
  onOpenChange,
  ticketId,
  ticketNumber,
  clientId,
  onSignatureComplete,
}: TecnicoReportSignatureDialogProps) {
  const { currentCompany } = useCompanyContext();
  const {
    signatureId,
    otpExpiresAt,
    createSignature,
    sendOTP,
    verifyOTP,
    clearOTPExpiration,
  } = useReportSignature();
  const logActivity = useLogSignatureActivity();

  const [step, setStep] = useState<"form" | "otp" | "done">("form");
  const [signerName, setSignerName] = useState("");
  const [signerRole, setSignerRole] = useState("");
  const [contactType, setContactType] = useState<"email" | "phone">("email");
  const [signerContact, setSignerContact] = useState("");
  const [attestationAccepted, setAttestationAccepted] = useState(false);
  const [otpValue, setOtpValue] = useState("");
  const [countdown, setCountdown] = useState(0);
  const [ticketHasExtras, setTicketHasExtras] = useState(false);
  const [clientContacts, setClientContacts] = useState<ClientContact[]>([]);
  const [selectedContactIdx, setSelectedContactIdx] = useState<string>("new");

  // Fetch client contacts from anagrafica
  useEffect(() => {
    if (!open || !clientId) return;
    const fetchContacts = async () => {
      const { data: client } = await supabase
        .from("clients")
        .select(
          "tech_contact_name, tech_contact_email, tech_contact_phone, admin_contact_name, admin_contact_email, admin_contact_phone, decision_maker_name, decision_maker_email, decision_maker_phone, economic_referent_name, economic_referent_email, economic_referent_phone"
        )
        .eq("id", clientId)
        .single();
      if (!client) return;

      const contacts: ClientContact[] = [];
      if (client.tech_contact_name) {
        contacts.push({
          label: `${client.tech_contact_name} (Contatto Tecnico)`,
          name: client.tech_contact_name,
          role: "IT",
          email: client.tech_contact_email || undefined,
          phone: client.tech_contact_phone || undefined,
        });
      }
      if (client.admin_contact_name) {
        contacts.push({
          label: `${client.admin_contact_name} (Amministrazione)`,
          name: client.admin_contact_name,
          role: "Amministrazione",
          email: client.admin_contact_email || undefined,
          phone: client.admin_contact_phone || undefined,
        });
      }
      if (client.decision_maker_name) {
        contacts.push({
          label: `${client.decision_maker_name} (Referente Decisionale)`,
          name: client.decision_maker_name,
          role: "Amministrazione",
          email: client.decision_maker_email || undefined,
          phone: client.decision_maker_phone || undefined,
        });
      }
      if (client.economic_referent_name) {
        contacts.push({
          label: `${client.economic_referent_name} (Referente Economico)`,
          name: client.economic_referent_name,
          role: "Amministrazione",
          email: client.economic_referent_email || undefined,
          phone: client.economic_referent_phone || undefined,
        });
      }
      setClientContacts(contacts);
    };
    fetchContacts();
  }, [open, clientId]);

  // Check for extras
  useEffect(() => {
    if (!open || !ticketId) return;
    const check = async () => {
      const { data: ticket } = await supabase
        .from("tickets")
        .select("billable, contract_id, call_fee, travel_cost, total_cost")
        .eq("id", ticketId)
        .single();
      const { data: materials } = await supabase
        .from("ticket_materials")
        .select("is_extra")
        .eq("ticket_id", ticketId);
      if (ticket) {
        setTicketHasExtras(hasExtras(ticket, (materials || []) as any));
      }
    };
    check();
  }, [open, ticketId]);

  // Handle contact selection
  const handleContactSelect = (value: string) => {
    setSelectedContactIdx(value);
    if (value === "new") {
      setSignerName("");
      setSignerRole("");
      setSignerContact("");
      setContactType("email");
      return;
    }
    const idx = parseInt(value, 10);
    const contact = clientContacts[idx];
    if (!contact) return;
    setSignerName(contact.name);
    setSignerRole(contact.role);
    if (contact.email) {
      setContactType("email");
      setSignerContact(contact.email);
    } else if (contact.phone) {
      setContactType("phone");
      setSignerContact(contact.phone);
    } else {
      setSignerContact("");
    }
  };

  // Countdown timer
  useEffect(() => {
    if (!otpExpiresAt) return;
    const update = () => {
      const remaining = Math.max(0, Math.floor((otpExpiresAt.getTime() - Date.now()) / 1000));
      setCountdown(remaining);
    };
    update();
    const interval = setInterval(update, 1000);
    return () => clearInterval(interval);
  }, [otpExpiresAt]);

  const handleReset = () => {
    setStep("form");
    setSignerName("");
    setSignerRole("");
    setSignerContact("");
    setContactType("email");
    setAttestationAccepted(false);
    setOtpValue("");
    setSelectedContactIdx("new");
    clearOTPExpiration();
  };

  const handleCreateAndSendOTP = async () => {
    if (!currentCompany?.id) return;

    try {
      const result = await createSignature.mutateAsync({
        ticketId,
        companyId: currentCompany.id,
        signatureType: "presa_visione",
        signerName,
        signerRole,
        signerContact,
        otpMethod: contactType === "email" ? "email" : "whatsapp",
        attestationText: ATTESTATION_TEXT,
        attestationAccepted,
      });

      // Log: request created
      await logActivity.mutateAsync({
        signatureId: result.id,
        action: "request_created",
        metadata: { signerName, signerRole, ticketNumber },
      });

      const method = contactType === "email" ? "email" : "whatsapp";
      await sendOTP.mutateAsync({
        reportSignatureId: result.id,
        signerName,
        signerEmail: contactType === "email" ? signerContact : undefined,
        signerPhone: contactType === "phone" ? signerContact : undefined,
        ticketNumber,
        signatureType: "presa_visione",
        method,
      });

      // Log: OTP requested
      await logActivity.mutateAsync({
        signatureId: result.id,
        action: method === "email" ? "otp_email_requested" : "otp_whatsapp_requested",
        method,
      });

      setStep("otp");
    } catch {
      // errors handled by hook
    }
  };

  const handleResendOTP = async () => {
    if (!signatureId) return;
    await sendOTP.mutateAsync({
      reportSignatureId: signatureId,
      signerName,
      signerEmail: contactType === "email" ? signerContact : undefined,
      signerPhone: contactType === "phone" ? signerContact : undefined,
      ticketNumber,
      signatureType: "presa_visione",
      method: contactType === "email" ? "email" : "whatsapp",
    });
  };

  const handleVerifyOTP = async () => {
    if (!signatureId || otpValue.length !== 6) return;
    try {
      await verifyOTP.mutateAsync({
        reportSignatureId: signatureId,
        otpCode: otpValue,
      });

      // Log: OTP verified
      const method = contactType === "email" ? "email" : "whatsapp";
      await logActivity.mutateAsync({
        signatureId,
        action: "otp_verified",
        method,
      });

      // Log: signed
      await logActivity.mutateAsync({
        signatureId,
        action: method === "email" ? "signed_otp_email" : "signed_otp_whatsapp",
        method,
        metadata: { ticketNumber, signerName, signerRole },
      });

      setStep("done");
      toast.success("Firma OTP completata con successo!");

      // If extras, update ticket status and trigger economic referent
      if (ticketHasExtras) {
        await supabase
          .from("tickets")
          .update({ status: "in_attesa_approvazione_extra" } as any)
          .eq("id", ticketId);
      }

      onSignatureComplete(ticketHasExtras);
    } catch {
      // error handled by hook
    }
  };

  const isFormValid = signerName.trim() && signerRole && signerContact.trim() && attestationAccepted;

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (!o) handleReset();
        onOpenChange(o);
      }}
    >
      <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Shield className="h-5 w-5 text-primary" />
            Firma OTP Rapportino
          </DialogTitle>
          <DialogDescription>
            Presa visione intervento — {ticketNumber}
          </DialogDescription>
        </DialogHeader>

        {step === "form" && (
          <div className="space-y-4">
            {/* Contact selector from anagrafica */}
            {clientContacts.length > 0 && (
              <div className="space-y-2">
                <Label>Seleziona contatto</Label>
                <Select value={selectedContactIdx} onValueChange={handleContactSelect}>
                  <SelectTrigger>
                    <SelectValue placeholder="Scegli un contatto" />
                  </SelectTrigger>
                  <SelectContent>
                    {clientContacts.map((c, i) => (
                      <SelectItem key={i} value={String(i)}>{c.label}</SelectItem>
                    ))}
                    <SelectItem value="new">+ Nuovo contatto</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            )}

            {/* Signer Name */}
            <div className="space-y-2">
              <Label>Nome e Cognome *</Label>
              <Input
                value={signerName}
                onChange={(e) => setSignerName(e.target.value)}
                placeholder="Mario Rossi"
              />
            </div>

            {/* Role */}
            <div className="space-y-2">
              <Label>Ruolo *</Label>
              <Select value={signerRole} onValueChange={setSignerRole}>
                <SelectTrigger>
                  <SelectValue placeholder="Seleziona ruolo" />
                </SelectTrigger>
                <SelectContent>
                  {ROLES.map((r) => (
                    <SelectItem key={r} value={r}>{r}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Contact */}
            <div className="space-y-2">
              <Label>Contatto per OTP *</Label>
              <div className="flex gap-2">
                <Select value={contactType} onValueChange={(v) => setContactType(v as "email" | "phone")}>
                  <SelectTrigger className="w-[130px]">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="email">
                      <span className="flex items-center gap-1"><Mail className="h-3 w-3" /> Email</span>
                    </SelectItem>
                    <SelectItem value="phone">
                      <span className="flex items-center gap-1"><MessageSquare className="h-3 w-3" /> WhatsApp</span>
                    </SelectItem>
                  </SelectContent>
                </Select>
                <Input
                  value={signerContact}
                  onChange={(e) => setSignerContact(e.target.value)}
                  placeholder={contactType === "email" ? "email@esempio.it" : "+39 333 1234567"}
                  className="flex-1"
                />
              </div>
            </div>

            {/* Attestation */}
            <Card className="bg-muted/50">
              <CardContent className="p-4">
                <div className="flex items-start gap-3">
                  <Checkbox
                    id="attestation"
                    checked={attestationAccepted}
                    onCheckedChange={(c) => setAttestationAccepted(!!c)}
                    className="mt-1"
                  />
                  <label htmlFor="attestation" className="text-xs leading-relaxed cursor-pointer">
                    {ATTESTATION_TEXT}
                  </label>
                </div>
              </CardContent>
            </Card>

            {/* GDPR Privacy notice */}
            <p className="text-[10px] text-muted-foreground leading-relaxed px-1">
              I dati personali forniti (nome, contatto, indirizzo IP, dispositivo) saranno trattati ai sensi del Reg. UE 2016/679 (GDPR) esclusivamente per la gestione e conservazione della firma digitale del rapportino di intervento. Titolare del trattamento: {currentCompany?.name || "l'azienda"}.
            </p>

            {ticketHasExtras && (
              <Card className="border-amber-200 bg-amber-50 dark:bg-amber-950/20">
                <CardContent className="p-3 flex items-start gap-2">
                  <AlertTriangle className="h-4 w-4 text-amber-600 mt-0.5 shrink-0" />
                  <p className="text-xs text-amber-800 dark:text-amber-200">
                    Questo ticket contiene voci extra fuori canone. Dopo questa firma, verrà inviata una richiesta di approvazione economica al referente del cliente.
                  </p>
                </CardContent>
              </Card>
            )}

            <Button
              className="w-full"
              onClick={handleCreateAndSendOTP}
              disabled={!isFormValid || createSignature.isPending || sendOTP.isPending}
            >
              {(createSignature.isPending || sendOTP.isPending) ? (
                <Loader2 className="h-4 w-4 animate-spin mr-2" />
              ) : (
                <Send className="h-4 w-4 mr-2" />
              )}
              Invia codice OTP
            </Button>
          </div>
        )}

        {step === "otp" && (
          <div className="space-y-6">
            <div className="text-center space-y-2">
              <p className="text-sm text-muted-foreground">
                Codice inviato a <strong>{signerContact}</strong>
              </p>
              {countdown > 0 && (
                <Badge variant="outline" className="gap-1">
                  <Clock className="h-3 w-3" />
                  {Math.floor(countdown / 60)}:{(countdown % 60).toString().padStart(2, "0")}
                </Badge>
              )}
              {countdown === 0 && otpExpiresAt && (
                <Badge variant="destructive">Codice scaduto</Badge>
              )}
            </div>

            <div className="flex justify-center">
              <InputOTP maxLength={6} value={otpValue} onChange={setOtpValue}>
                <InputOTPGroup>
                  {[0, 1, 2, 3, 4, 5].map((i) => (
                    <InputOTPSlot key={i} index={i} />
                  ))}
                </InputOTPGroup>
              </InputOTP>
            </div>

            <div className="flex gap-2">
              <Button
                variant="outline"
                className="flex-1"
                onClick={handleResendOTP}
                disabled={sendOTP.isPending}
              >
                {sendOTP.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : "Reinvia codice"}
              </Button>
              <Button
                className="flex-1"
                onClick={handleVerifyOTP}
                disabled={otpValue.length !== 6 || verifyOTP.isPending}
              >
                {verifyOTP.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin mr-2" />
                ) : (
                  <CheckCircle className="h-4 w-4 mr-2" />
                )}
                Verifica
              </Button>
            </div>
          </div>
        )}

        {step === "done" && (
          <div className="text-center space-y-4 py-4">
            <CheckCircle className="h-16 w-16 text-green-500 mx-auto" />
            <div>
              <h3 className="font-semibold text-lg">Firma completata</h3>
              <p className="text-sm text-muted-foreground mt-1">
                {signerName} — {signerRole}
              </p>
              <p className="text-xs text-muted-foreground">
                {new Date().toLocaleString("it-IT")}
              </p>
            </div>
            {ticketHasExtras && (
              <Card className="border-blue-200 bg-blue-50 dark:bg-blue-950/20">
                <CardContent className="p-3">
                  <p className="text-sm text-blue-800 dark:text-blue-200">
                    📩 Richiesta di approvazione economica inviata al referente del cliente.
                  </p>
                </CardContent>
              </Card>
            )}
            <Button onClick={() => onOpenChange(false)} className="w-full">
              Chiudi
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
