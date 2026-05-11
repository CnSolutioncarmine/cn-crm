import { useState, useEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Loader2,
  CheckCircle,
  XCircle,
  Clock,
  Shield,
  Euro,
} from "lucide-react";
import { useReportSignature } from "@/hooks/useReportSignature";
import { useLogSignatureActivity } from "@/hooks/useSignatureActivityLog";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

interface ExtraItem {
  description: string;
  type: string;
  quantity: number;
  amount: number;
}

interface TecnicoExtraApprovalDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  ticketId: string;
  ticketNumber: string;
  companyId: string;
  onApproved: () => void;
  onRejected: () => void;
}

const APPROVAL_TEXT =
  "Il sottoscritto, referente economico del Cliente, approva gli extra indicati (materiali/manodopera/spese) e autorizza la relativa fatturazione.";

const EXTRA_TYPE_LABELS: Record<string, string> = {
  ricambio_fuori_canone: "Ricambio fuori canone",
  manodopera_extra: "Manodopera extra",
  diritto_chiamata: "Diritto di chiamata",
  km: "Rimborso km",
  pedaggi: "Pedaggi",
  spedizione: "Spedizione",
  altro: "Altro",
};

export function TecnicoExtraApprovalDialog({
  open,
  onOpenChange,
  ticketId,
  ticketNumber,
  companyId,
  onApproved,
  onRejected,
}: TecnicoExtraApprovalDialogProps) {
  const {
    signatureId,
    otpExpiresAt,
    createSignature,
    sendOTP,
    verifyOTP,
    clearOTPExpiration,
  } = useReportSignature();
  const logActivity = useLogSignatureActivity();

  const [step, setStep] = useState<"review" | "otp" | "done">("review");
  const [extras, setExtras] = useState<ExtraItem[]>([]);
  const [totalExtra, setTotalExtra] = useState(0);
  const [approvalAccepted, setApprovalAccepted] = useState(false);
  const [otpValue, setOtpValue] = useState("");
  const [countdown, setCountdown] = useState(0);
  const [referentContact, setReferentContact] = useState<{ name: string; email: string; phone: string; channel: string } | null>(null);

  // Load extras and referent data
  useEffect(() => {
    if (!open || !ticketId) return;
    const load = async () => {
      // Load ticket costs
      const { data: ticket } = await supabase
        .from("tickets")
        .select("call_fee, travel_cost, labor_cost, parts_cost, total_cost, client_id")
        .eq("id", ticketId)
        .single();

      // Load extra materials
      const { data: materials } = await supabase
        .from("ticket_materials")
        .select("material_name, quantity, total_cost, is_extra, extra_type")
        .eq("ticket_id", ticketId);

      const items: ExtraItem[] = [];

      // Materials flagged as extra
      (materials || []).forEach((m: any) => {
        if (m.is_extra) {
          items.push({
            description: m.material_name || "Materiale",
            type: EXTRA_TYPE_LABELS[m.extra_type] || "Ricambio",
            quantity: m.quantity || 1,
            amount: m.total_cost || 0,
          });
        }
      });

      // Add ticket-level costs
      if (ticket?.call_fee && ticket.call_fee > 0) {
        items.push({ description: "Diritto di chiamata", type: "Diritto di chiamata", quantity: 1, amount: ticket.call_fee });
      }
      if (ticket?.travel_cost && ticket.travel_cost > 0) {
        items.push({ description: "Rimborso km / trasferta", type: "Rimborso km", quantity: 1, amount: ticket.travel_cost });
      }
      if (ticket?.labor_cost && ticket.labor_cost > 0) {
        items.push({ description: "Manodopera extra", type: "Manodopera extra", quantity: 1, amount: ticket.labor_cost });
      }

      setExtras(items);
      setTotalExtra(items.reduce((sum, i) => sum + i.amount, 0));

      // Load economic referent
      if (ticket?.client_id) {
        const { data: client } = await supabase
          .from("clients")
          .select("economic_referent_name, economic_referent_email, economic_referent_phone, economic_referent_otp_channel, decision_maker_name, decision_maker_email, decision_maker_phone")
          .eq("id", ticket.client_id)
          .single();

        if (client) {
          setReferentContact({
            name: (client as any).economic_referent_name || (client as any).decision_maker_name || "",
            email: (client as any).economic_referent_email || (client as any).decision_maker_email || "",
            phone: (client as any).economic_referent_phone || (client as any).decision_maker_phone || "",
            channel: (client as any).economic_referent_otp_channel || "email",
          });
        }
      }
    };
    load();
  }, [open, ticketId]);

  // Countdown timer
  useEffect(() => {
    if (!otpExpiresAt) return;
    const update = () => {
      setCountdown(Math.max(0, Math.floor((otpExpiresAt.getTime() - Date.now()) / 1000)));
    };
    update();
    const interval = setInterval(update, 1000);
    return () => clearInterval(interval);
  }, [otpExpiresAt]);

  const handleApproveAndSendOTP = async () => {
    if (!referentContact?.name) {
      toast.error("Referente economico non configurato per questo cliente");
      return;
    }

    const method = referentContact.channel === "whatsapp" ? "whatsapp" : "email";
    const contact = method === "email" ? referentContact.email : referentContact.phone;
    if (!contact) {
      toast.error(`${method === "email" ? "Email" : "Telefono"} referente economico mancante`);
      return;
    }

    try {
      const result = await createSignature.mutateAsync({
        ticketId,
        companyId,
        signatureType: "approvazione_extra",
        signerName: referentContact.name,
        signerRole: "Referente Economico",
        signerContact: contact,
        otpMethod: method,
        attestationText: APPROVAL_TEXT,
        attestationAccepted: true,
      });

      await logActivity.mutateAsync({
        signatureId: result.id,
        action: "request_created",
        metadata: { signerName: referentContact.name, ticketNumber, type: "approvazione_extra" },
      });

      await sendOTP.mutateAsync({
        reportSignatureId: result.id,
        signerName: referentContact.name,
        signerEmail: method === "email" ? contact : undefined,
        signerPhone: method === "whatsapp" ? contact : undefined,
        ticketNumber,
        signatureType: "approvazione_extra",
        method,
      });

      await logActivity.mutateAsync({
        signatureId: result.id,
        action: method === "email" ? "otp_email_requested" : "otp_whatsapp_requested",
        method,
      });

      setStep("otp");
    } catch {
      // errors handled
    }
  };

  const handleVerifyOTP = async () => {
    if (!signatureId || otpValue.length !== 6) return;
    try {
      await verifyOTP.mutateAsync({ reportSignatureId: signatureId, otpCode: otpValue });

      const method = referentContact?.channel === "whatsapp" ? "whatsapp" : "email";
      await logActivity.mutateAsync({
        signatureId,
        action: "otp_verified",
        method,
      });
      await logActivity.mutateAsync({
        signatureId,
        action: method === "email" ? "signed_otp_email" : "signed_otp_whatsapp",
        method,
        metadata: { ticketNumber, type: "approvazione_extra" },
      });

      setStep("done");
      toast.success("Extra approvati con successo!");
      onApproved();
    } catch {
      // error handled
    }
  };

  const handleReject = async () => {
    await supabase
      .from("tickets")
      .update({ status: "extra_rifiutati" } as any)
      .eq("id", ticketId);
    toast.info("Extra rifiutati");
    onRejected();
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Euro className="h-5 w-5 text-primary" />
            Approvazione Extra
          </DialogTitle>
          <DialogDescription>
            Rapportino {ticketNumber}
          </DialogDescription>
        </DialogHeader>

        {step === "review" && (
          <div className="space-y-4">
            {/* Extra summary table */}
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Descrizione</TableHead>
                  <TableHead>Tipo</TableHead>
                  <TableHead className="text-right">Qtà</TableHead>
                  <TableHead className="text-right">Importo</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {extras.map((item, i) => (
                  <TableRow key={i}>
                    <TableCell className="text-sm">{item.description}</TableCell>
                    <TableCell>
                      <Badge variant="outline" className="text-xs">{item.type}</Badge>
                    </TableCell>
                    <TableCell className="text-right">{item.quantity}</TableCell>
                    <TableCell className="text-right font-medium">€ {item.amount.toFixed(2)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>

            <div className="flex justify-between items-center p-3 bg-muted/50 rounded-lg">
              <span className="font-semibold">Totale Extra</span>
              <span className="text-lg font-bold">€ {totalExtra.toFixed(2)}</span>
            </div>

            {/* Referent info */}
            {referentContact?.name && (
              <Card>
                <CardContent className="p-3">
                  <p className="text-xs text-muted-foreground">Referente economico</p>
                  <p className="font-medium">{referentContact.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {referentContact.channel === "whatsapp" ? referentContact.phone : referentContact.email}
                  </p>
                </CardContent>
              </Card>
            )}

            {/* Approval checkbox */}
            <Card className="bg-muted/50">
              <CardContent className="p-4">
                <div className="flex items-start gap-3">
                  <Checkbox
                    id="approval"
                    checked={approvalAccepted}
                    onCheckedChange={(c) => setApprovalAccepted(!!c)}
                    className="mt-1"
                  />
                  <label htmlFor="approval" className="text-xs leading-relaxed cursor-pointer">
                    {APPROVAL_TEXT}
                  </label>
                </div>
              </CardContent>
            </Card>

            {/* GDPR Privacy notice */}
            <p className="text-[10px] text-muted-foreground leading-relaxed px-1">
              I dati personali forniti (nome, contatto, indirizzo IP, dispositivo) saranno trattati ai sensi del Reg. UE 2016/679 (GDPR) esclusivamente per la gestione e conservazione della firma digitale del rapportino di intervento.
            </p>

            <div className="flex gap-2">
              <Button
                variant="destructive"
                className="flex-1"
                onClick={handleReject}
              >
                <XCircle className="h-4 w-4 mr-2" />
                Rifiuta
              </Button>
              <Button
                className="flex-1"
                onClick={handleApproveAndSendOTP}
                disabled={!approvalAccepted || createSignature.isPending || sendOTP.isPending}
              >
                {(createSignature.isPending || sendOTP.isPending) ? (
                  <Loader2 className="h-4 w-4 animate-spin mr-2" />
                ) : (
                  <Shield className="h-4 w-4 mr-2" />
                )}
                Approva con OTP
              </Button>
            </div>
          </div>
        )}

        {step === "otp" && (
          <div className="space-y-6">
            <div className="text-center space-y-2">
              <p className="text-sm text-muted-foreground">
                Codice inviato al referente economico
              </p>
              {countdown > 0 && (
                <Badge variant="outline" className="gap-1">
                  <Clock className="h-3 w-3" />
                  {Math.floor(countdown / 60)}:{(countdown % 60).toString().padStart(2, "0")}
                </Badge>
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

            <Button
              className="w-full"
              onClick={handleVerifyOTP}
              disabled={otpValue.length !== 6 || verifyOTP.isPending}
            >
              {verifyOTP.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin mr-2" />
              ) : (
                <CheckCircle className="h-4 w-4 mr-2" />
              )}
              Verifica e Approva
            </Button>
          </div>
        )}

        {step === "done" && (
          <div className="text-center space-y-4 py-4">
            <CheckCircle className="h-16 w-16 text-green-500 mx-auto" />
            <div>
              <h3 className="font-semibold text-lg">Extra approvati</h3>
              <p className="text-sm text-muted-foreground mt-1">
                Totale approvato: € {totalExtra.toFixed(2)}
              </p>
            </div>
            <Button onClick={() => onOpenChange(false)} className="w-full">
              Chiudi
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
