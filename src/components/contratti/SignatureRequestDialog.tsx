import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { Loader2, Send, Mail, User, Briefcase, Phone, MessageCircle } from "lucide-react";
import { useCreateSignatureRequest } from "@/hooks/useContractSignatures";
import { useWhatsAppSettings } from "@/hooks/useWhatsAppSettings";

interface SignatureRequestDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  contractId: string;
  contractNumber: string;
  clientName?: string;
  clientEmail?: string;
}

const SIGNER_ROLES = [
  { value: "legale_rappresentante", label: "Legale Rappresentante" },
  { value: "delegato", label: "Delegato" },
  { value: "procuratore", label: "Procuratore" },
  { value: "amministratore", label: "Amministratore" },
  { value: "cliente", label: "Cliente" },
];

export function SignatureRequestDialog({
  open,
  onOpenChange,
  contractId,
  contractNumber,
  clientName = "",
  clientEmail = "",
}: SignatureRequestDialogProps) {
  const createRequest = useCreateSignatureRequest();
  const { isFullyConfigured: whatsAppConfigured } = useWhatsAppSettings();

  const [signerName, setSignerName] = useState(clientName);
  const [signerEmail, setSignerEmail] = useState(clientEmail);
  const [signerPhone, setSignerPhone] = useState("");
  const [signerRole, setSignerRole] = useState("legale_rappresentante");
  const [expiresInDays, setExpiresInDays] = useState("7");
  const [notes, setNotes] = useState("");
  const [sendEmail, setSendEmail] = useState(true);
  const [preferredOtpMethod, setPreferredOtpMethod] = useState<"email" | "whatsapp">("email");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!signerName || !signerEmail) return;

    await createRequest.mutateAsync({
      contractId,
      signerName,
      signerEmail,
      signerPhone: signerPhone || undefined,
      signerRole,
      expiresInDays: parseInt(expiresInDays),
      notes: notes || undefined,
      sendEmail,
      contractNumber,
      clientName,
      otpMethod: preferredOtpMethod,
    });

    onOpenChange(false);
    // Reset form
    setSignerName(clientName);
    setSignerEmail(clientEmail);
    setSignerPhone("");
    setSignerRole("legale_rappresentante");
    setExpiresInDays("7");
    setNotes("");
    setSendEmail(true);
    setPreferredOtpMethod("email");
  };

  const showWhatsAppOption = whatsAppConfigured && signerPhone.length >= 10;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Send className="h-5 w-5" />
            Richiedi Firma Contratto
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit}>
          <div className="space-y-4 py-4">
            <div className="p-3 bg-muted rounded-lg">
              <p className="text-sm text-muted-foreground">Contratto</p>
              <p className="font-mono font-medium">{contractNumber}</p>
            </div>

            <div className="space-y-2">
              <Label className="flex items-center gap-2">
                <User className="h-4 w-4" />
                Nome Firmatario *
              </Label>
              <Input
                value={signerName}
                onChange={(e) => setSignerName(e.target.value)}
                placeholder="Mario Rossi"
                required
              />
            </div>

            <div className="space-y-2">
              <Label className="flex items-center gap-2">
                <Mail className="h-4 w-4" />
                Email Firmatario *
              </Label>
              <Input
                type="email"
                value={signerEmail}
                onChange={(e) => setSignerEmail(e.target.value)}
                placeholder="mario.rossi@email.com"
                required
              />
            </div>

            <div className="space-y-2">
              <Label className="flex items-center gap-2">
                <Phone className="h-4 w-4" />
                Telefono Firmatario
                {whatsAppConfigured && (
                  <span className="text-xs text-green-600 flex items-center gap-1">
                    <MessageCircle className="h-3 w-3" />
                    WhatsApp abilitato
                  </span>
                )}
              </Label>
              <Input
                type="tel"
                value={signerPhone}
                onChange={(e) => setSignerPhone(e.target.value)}
                placeholder="+39 333 1234567"
              />
              {!whatsAppConfigured && (
                <p className="text-xs text-muted-foreground">
                  Configura WhatsApp nelle impostazioni per abilitare OTP via WhatsApp
                </p>
              )}
            </div>

            <div className="space-y-2">
              <Label className="flex items-center gap-2">
                <Briefcase className="h-4 w-4" />
                Ruolo
              </Label>
              <Select value={signerRole} onValueChange={setSignerRole}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {SIGNER_ROLES.map((role) => (
                    <SelectItem key={role.value} value={role.value}>
                      {role.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {showWhatsAppOption && (
              <div className="space-y-2">
                <Label>Metodo OTP Preferito</Label>
                <Select 
                  value={preferredOtpMethod} 
                  onValueChange={(v) => setPreferredOtpMethod(v as "email" | "whatsapp")}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="email">
                      <span className="flex items-center gap-2">
                        <Mail className="h-4 w-4" />
                        Email
                      </span>
                    </SelectItem>
                    <SelectItem value="whatsapp">
                      <span className="flex items-center gap-2">
                        <MessageCircle className="h-4 w-4 text-green-600" />
                        WhatsApp
                      </span>
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>
            )}

            <div className="space-y-2">
              <Label>Scadenza Link</Label>
              <Select value={expiresInDays} onValueChange={setExpiresInDays}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="3">3 giorni</SelectItem>
                  <SelectItem value="7">7 giorni</SelectItem>
                  <SelectItem value="14">14 giorni</SelectItem>
                  <SelectItem value="30">30 giorni</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>Note (opzionale)</Label>
              <Textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Aggiungi note per il firmatario..."
                rows={2}
              />
            </div>

            <div className="flex items-center gap-3 p-3 bg-muted rounded-lg">
              <Checkbox
                id="send-email"
                checked={sendEmail}
                onCheckedChange={(checked) => setSendEmail(!!checked)}
              />
              <label htmlFor="send-email" className="text-sm cursor-pointer flex items-center gap-2">
                <Mail className="h-4 w-4" />
                Invia email di notifica al firmatario
              </label>
            </div>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Annulla
            </Button>
            <Button type="submit" disabled={createRequest.isPending || !signerName || !signerEmail}>
              {createRequest.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Invia Richiesta
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
