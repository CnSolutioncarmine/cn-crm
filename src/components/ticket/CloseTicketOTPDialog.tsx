import { useState, useEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp";
import { Euro, Shield, Mail, Loader2, CheckCircle, AlertCircle, Clock, User, Users } from "lucide-react";
import { useCloseTicketOTP } from "@/hooks/useCloseTicketOTP";
import { useClientContacts } from "@/hooks/useClientContacts";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";

interface CloseTicketOTPDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  ticketId: string;
  clientName: string;
  clientId?: string | null;
  adminContactEmail?: string | null;
  adminContactName?: string | null;
  closeNotes: string;
  onCloseNotesChange: (notes: string) => void;
  onConfirmClose: () => void;
  isClosing?: boolean;
}

export function CloseTicketOTPDialog({
  open,
  onOpenChange,
  ticketId,
  clientName,
  clientId,
  adminContactEmail,
  adminContactName,
  closeNotes,
  onCloseNotesChange,
  onConfirmClose,
  isClosing = false,
}: CloseTicketOTPDialogProps) {
  const { sendOTP, verifyOTP, otpExpiresAt, otpVerified, recipientInfo, reset } = useCloseTicketOTP();
  const [otpValue, setOtpValue] = useState("");
  const [newAdminName, setNewAdminName] = useState("");
  const [newAdminEmail, setNewAdminEmail] = useState("");
  const [countdown, setCountdown] = useState(0);
  const [selectedContactId, setSelectedContactId] = useState<string>("manual");

  // Fetch client contacts from anagrafica
  const { data: clientContacts = [] } = useClientContacts(clientId || undefined);
  const contactsWithEmail = clientContacts.filter(c => !!c.email);

  const hasAdminEmail = !!adminContactEmail;
  const otpSent = !!otpExpiresAt;

  // Determine the effective email/name based on selection
  const getEffectiveRecipient = () => {
    if (hasAdminEmail) return { email: adminContactEmail!, name: adminContactName || "Amministratore" };
    if (selectedContactId !== "manual") {
      const contact = contactsWithEmail.find(c => c.id === selectedContactId);
      if (contact) return { email: contact.email!, name: `${contact.first_name} ${contact.last_name}` };
    }
    return { email: newAdminEmail, name: newAdminName };
  };

  // Countdown timer
  useEffect(() => {
    if (!otpExpiresAt) { setCountdown(0); return; }
    const tick = () => {
      const remaining = Math.max(0, Math.floor((otpExpiresAt.getTime() - Date.now()) / 1000));
      setCountdown(remaining);
    };
    tick();
    const interval = setInterval(tick, 1000);
    return () => clearInterval(interval);
  }, [otpExpiresAt]);

  // Reset on close
  useEffect(() => {
    if (!open) {
      setOtpValue("");
      setNewAdminName("");
      setNewAdminEmail("");
      setSelectedContactId("manual");
      reset();
    }
  }, [open]);

  // Auto-select first contact if available and no admin email
  useEffect(() => {
    if (!hasAdminEmail && contactsWithEmail.length > 0 && selectedContactId === "manual") {
      setSelectedContactId(contactsWithEmail[0].id);
    }
  }, [contactsWithEmail, hasAdminEmail]);

  const handleSendOTP = () => {
    if (hasAdminEmail) {
      sendOTP.mutate({ ticketId });
    } else {
      const recipient = getEffectiveRecipient();
      if (!recipient.email || !recipient.email.includes("@")) return;
      sendOTP.mutate({ ticketId, adminEmail: recipient.email, adminName: recipient.name });
    }
  };

  const handleVerifyOTP = () => {
    if (otpValue.length === 6) {
      verifyOTP.mutate({ ticketId, otpCode: otpValue });
    }
  };

  const maskEmail = (email: string) => {
    const [local, domain] = email.split("@");
    if (!domain) return email;
    return `${local.substring(0, 2)}***@${domain}`;
  };

  const formatCountdown = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${m}:${s.toString().padStart(2, "0")}`;
  };

  const canSendOTP = hasAdminEmail || (selectedContactId !== "manual" ? true : (newAdminEmail && newAdminEmail.includes("@")));

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Shield className="h-5 w-5 text-primary" />
            Firma Remota OTP
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          {/* Client info */}
          <div className="flex items-center justify-between bg-muted/40 rounded-lg px-3 py-2">
            <span className="text-sm font-medium">{clientName}</span>
            <Badge variant="secondary" className="text-xs">
              <Shield className="h-3 w-3 mr-1" />
              Verifica OTP
            </Badge>
          </div>

          {/* Admin email section */}
          {hasAdminEmail ? (
            <div className="bg-muted/20 rounded-lg p-3 space-y-1">
              <p className="text-xs text-muted-foreground">OTP sarà inviato a:</p>
              <div className="flex items-center gap-2">
                <User className="h-4 w-4 text-muted-foreground" />
                <span className="text-sm font-medium">
                  {adminContactName || "Amministratore"}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <Mail className="h-4 w-4 text-muted-foreground" />
                <span className="text-sm">{maskEmail(adminContactEmail!)}</span>
              </div>
            </div>
          ) : !otpSent ? (
            <div className="space-y-3 border rounded-lg p-3">
              {/* Show contacts from anagrafica if available */}
              {contactsWithEmail.length > 0 ? (
                <div className="space-y-2">
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <Users className="h-4 w-4" />
                    <span>Seleziona un referente dall'anagrafica</span>
                  </div>
                  <RadioGroup value={selectedContactId} onValueChange={setSelectedContactId}>
                    {contactsWithEmail.map((contact) => (
                      <div key={contact.id} className="flex items-center space-x-2 p-2 rounded-md hover:bg-muted/40">
                        <RadioGroupItem value={contact.id} id={`contact-${contact.id}`} />
                        <Label htmlFor={`contact-${contact.id}`} className="flex-1 cursor-pointer">
                          <div className="text-sm font-medium">
                            {contact.first_name} {contact.last_name}
                            {contact.role && <span className="text-muted-foreground ml-1">({contact.role})</span>}
                          </div>
                          <div className="text-xs text-muted-foreground">{contact.email}</div>
                        </Label>
                      </div>
                    ))}
                    <div className="flex items-center space-x-2 p-2 rounded-md hover:bg-muted/40">
                      <RadioGroupItem value="manual" id="contact-manual" />
                      <Label htmlFor="contact-manual" className="text-sm cursor-pointer text-muted-foreground">
                        Inserisci manualmente
                      </Label>
                    </div>
                  </RadioGroup>
                </div>
              ) : (
                <div className="flex items-start gap-2 text-amber-600 dark:text-amber-400 text-xs">
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>Nessun contatto configurato. Inserisci i dati dell'amministratore del cliente.</span>
                </div>
              )}

              {/* Manual input - show when "manual" selected or no contacts */}
              {(selectedContactId === "manual") && (
                <div className="space-y-2">
                  <div>
                    <Label htmlFor="adminName" className="text-xs">Nome amministratore</Label>
                    <Input
                      id="adminName"
                      value={newAdminName}
                      onChange={(e) => setNewAdminName(e.target.value)}
                      placeholder="Nome e cognome"
                      className="h-9"
                    />
                  </div>
                  <div>
                    <Label htmlFor="adminEmail" className="text-xs">Email amministratore *</Label>
                    <Input
                      id="adminEmail"
                      type="email"
                      value={newAdminEmail}
                      onChange={(e) => setNewAdminEmail(e.target.value)}
                      placeholder="admin@azienda.it"
                      className="h-9"
                    />
                  </div>
                </div>
              )}
            </div>
          ) : null}

          {/* Recipient info after send (when email was entered manually) */}
          {otpSent && recipientInfo && !hasAdminEmail && (
            <div className="bg-muted/20 rounded-lg p-3 space-y-1">
              <p className="text-xs text-muted-foreground">OTP inviato a:</p>
              <div className="flex items-center gap-2">
                <Mail className="h-4 w-4 text-muted-foreground" />
                <span className="text-sm">{recipientInfo.email}</span>
              </div>
            </div>
          )}

          {/* Send OTP button */}
          {!otpSent && (
            <Button
              onClick={handleSendOTP}
              disabled={sendOTP.isPending || !canSendOTP}
              className="w-full"
            >
              {sendOTP.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin mr-2" />
              ) : (
                <Mail className="h-4 w-4 mr-2" />
              )}
              Invia OTP all'amministratore
            </Button>
          )}

          {/* OTP Input */}
          {otpSent && !otpVerified && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <Label className="text-sm">Inserisci codice OTP</Label>
                {countdown > 0 && (
                  <span className="text-xs text-muted-foreground flex items-center gap-1">
                    <Clock className="h-3 w-3" />
                    {formatCountdown(countdown)}
                  </span>
                )}
              </div>
              <div className="flex justify-center">
                <InputOTP maxLength={6} value={otpValue} onChange={setOtpValue}>
                  <InputOTPGroup>
                    <InputOTPSlot index={0} />
                    <InputOTPSlot index={1} />
                    <InputOTPSlot index={2} />
                    <InputOTPSlot index={3} />
                    <InputOTPSlot index={4} />
                    <InputOTPSlot index={5} />
                  </InputOTPGroup>
                </InputOTP>
              </div>

              <div className="flex gap-2">
                <Button
                  onClick={handleVerifyOTP}
                  disabled={otpValue.length !== 6 || verifyOTP.isPending}
                  className="flex-1"
                >
                  {verifyOTP.isPending ? (
                    <Loader2 className="h-4 w-4 animate-spin mr-2" />
                  ) : (
                    <Shield className="h-4 w-4 mr-2" />
                  )}
                  Verifica
                </Button>
                <Button
                  variant="outline"
                  onClick={handleSendOTP}
                  disabled={sendOTP.isPending || countdown > 240}
                  size="sm"
                >
                  Reinvia
                </Button>
              </div>
            </div>
          )}

          {/* Verified badge */}
          {otpVerified && (
            <div className="flex items-center gap-2 p-3 rounded-lg bg-green-50 dark:bg-green-950/20 border border-green-200 dark:border-green-800 text-green-700 dark:text-green-300">
              <CheckCircle className="h-5 w-5" />
              <span className="text-sm font-medium">OTP verificato con successo</span>
            </div>
          )}

          {/* Close notes */}
          <div>
            <Label className="text-sm">Note Intervento</Label>
            <Textarea
              value={closeNotes}
              onChange={(e) => onCloseNotesChange(e.target.value)}
              placeholder="Descrivi l'intervento effettuato..."
              className="mt-1"
              rows={3}
            />
          </div>
        </div>

        <DialogFooter className="flex-col sm:flex-row gap-2">
          <Button variant="outline" onClick={() => onOpenChange(false)} className="w-full sm:w-auto">
            Annulla
          </Button>
          <Button
            onClick={onConfirmClose}
            disabled={!otpVerified || isClosing}
            className="w-full sm:w-auto"
          >
            {isClosing ? (
              <Loader2 className="h-4 w-4 animate-spin mr-2" />
            ) : (
              <CheckCircle className="h-4 w-4 mr-2" />
            )}
            Conferma Firma
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
