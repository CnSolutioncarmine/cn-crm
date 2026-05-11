import { useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import {
  FileSignature,
  Send,
  Clock,
  CheckCircle,
  XCircle,
  Copy,
  Trash2,
  Loader2,
  RefreshCw,
  User,
  Mail,
  Calendar,
  KeyRound,
  Pencil,
  MessageCircle,
  ChevronDown,
  Phone,
} from "lucide-react";
import { format, differenceInDays } from "date-fns";
import { it } from "date-fns/locale";
import { toast } from "sonner";
import {
  useContractSignatures,
  useCancelSignatureRequest,
  useResendSignatureEmail,
  type ContractSignature,
} from "@/hooks/useContractSignatures";
import { useAppSetting } from "@/hooks/useAppSettings";
import { SignatureRequestDialog } from "../SignatureRequestDialog";
import { SignatureActivityLog } from "../SignatureActivityLog";

interface ContractSignaturesTabProps {
  contractId: string;
  contractNumber: string;
  clientName?: string;
  clientEmail?: string;
}

const statusConfig: Record<string, { label: string; icon: React.ElementType; className: string }> = {
  pending: { label: "In Attesa", icon: Clock, className: "bg-amber-500/10 text-amber-600 border-amber-500/20" },
  signed: { label: "Firmato", icon: CheckCircle, className: "bg-emerald-500/10 text-emerald-600 border-emerald-500/20" },
  rejected: { label: "Rifiutato", icon: XCircle, className: "bg-red-500/10 text-red-600 border-red-500/20" },
  expired: { label: "Scaduto", icon: Clock, className: "bg-gray-500/10 text-gray-600 border-gray-500/20" },
};

const methodConfig: Record<string, { label: string; icon: React.ElementType; className: string }> = {
  graphic: { label: "Grafica", icon: Pencil, className: "" },
  otp: { label: "OTP Email", icon: Mail, className: "text-blue-600" },
  otp_whatsapp: { label: "OTP WhatsApp", icon: MessageCircle, className: "text-green-600" },
};

export function ContractSignaturesTab({
  contractId,
  contractNumber,
  clientName,
  clientEmail,
}: ContractSignaturesTabProps) {
  const { data: signatures = [], isLoading } = useContractSignatures(contractId);
  const cancelRequest = useCancelSignatureRequest();
  const resendEmail = useResendSignatureEmail();

  const [requestDialogOpen, setRequestDialogOpen] = useState(false);
  const [cancelId, setCancelId] = useState<string | null>(null);
  const [expandedLogs, setExpandedLogs] = useState<string | null>(null);

  const publicAppUrl = useAppSetting("public_app_url");

  const copySignatureLink = async (token: string) => {
    const baseUrl = (publicAppUrl || window.location.origin).replace(/\/$/, "");
    const link = `${baseUrl}/contratto/firma/${token}`;

    try {
      await navigator.clipboard.writeText(link);
      toast.success("Link copiato negli appunti");
    } catch {
      // Fallback: mostra il link (alcuni browser bloccano clipboard senza HTTPS/permessi)
      toast.message("Copia questo link:", { description: link });
    }
  };

  const handleResendEmail = async (signature: ContractSignature) => {
    await resendEmail.mutateAsync({
      signatureId: signature.id,
      signatureToken: signature.token,
      signerName: signature.signer_name,
      signerEmail: signature.signer_email,
      contractNumber,
      clientName: clientName || "",
      expiresAt: signature.token_expires_at,
      notes: signature.notes || undefined,
    });
  };

  const handleCancel = async () => {
    if (!cancelId) return;
    await cancelRequest.mutateAsync({ id: cancelId, contractId });
    setCancelId(null);
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h3 className="font-semibold text-lg flex items-center gap-2">
            <FileSignature className="h-5 w-5" />
            Firme Digitali
          </h3>
          <p className="text-sm text-muted-foreground">
            Gestisci le richieste di firma per questo contratto
          </p>
        </div>
        <Button onClick={() => setRequestDialogOpen(true)}>
          <Send className="h-4 w-4 mr-2" />
          Richiedi Firma
        </Button>
      </div>

      {/* Signatures List */}
      {signatures.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="py-12 text-center">
            <FileSignature className="h-12 w-12 mx-auto mb-4 text-muted-foreground/50" />
            <p className="text-muted-foreground mb-4">Nessuna richiesta di firma</p>
            <Button variant="outline" onClick={() => setRequestDialogOpen(true)}>
              <Send className="h-4 w-4 mr-2" />
              Invia prima richiesta
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {signatures.map((signature) => {
            const status = statusConfig[signature.status];
            const StatusIcon = status.icon;
            const isExpired = new Date(signature.token_expires_at) < new Date();
            const daysRemaining = differenceInDays(new Date(signature.token_expires_at), new Date());
            const signatureMethod = (signature as any).signature_method;
            const emailSentAt = (signature as any).email_sent_at;
            const method = methodConfig[signatureMethod] || null;

            return (
              <Card key={signature.id}>
                <CardContent className="p-4">
                  <div className="flex items-start gap-4">
                    <div className="w-12 h-12 rounded-full bg-muted flex items-center justify-center shrink-0">
                      <User className="h-6 w-6 text-muted-foreground" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="font-medium">{signature.signer_name}</p>
                        <Badge variant="outline" className={status.className}>
                          <StatusIcon className="h-3 w-3 mr-1" />
                          {status.label}
                        </Badge>
                        {signature.status === "signed" && method && (
                          <Badge variant="secondary" className="gap-1">
                            <method.icon className={`h-3 w-3 ${method.className}`} />
                            {method.label}
                          </Badge>
                        )}
                      </div>
                      <p className="text-sm text-muted-foreground flex items-center gap-1 mt-1">
                        <Mail className="h-3 w-3" />
                        {signature.signer_email}
                      </p>
                      {signature.signer_phone && (
                        <p className="text-sm text-muted-foreground flex items-center gap-1">
                          <Phone className="h-3 w-3" />
                          {signature.signer_phone}
                        </p>
                      )}
                      <p className="text-sm text-muted-foreground">
                        Ruolo: {signature.signer_role}
                      </p>

                      {signature.status === "signed" && signature.signed_at && (
                        <p className="text-sm text-emerald-600 flex items-center gap-1 mt-2">
                          <CheckCircle className="h-3 w-3" />
                          Firmato il {format(new Date(signature.signed_at), "dd MMMM yyyy 'alle' HH:mm", { locale: it })}
                        </p>
                      )}

                      {signature.status === "pending" && (
                        <div className="mt-2 space-y-1">
                          <p className="text-sm text-muted-foreground flex items-center gap-1">
                            <Calendar className="h-3 w-3" />
                            Scade il {format(new Date(signature.token_expires_at), "dd MMMM yyyy", { locale: it })}
                            {isExpired ? (
                              <Badge variant="destructive" className="ml-2">Scaduto</Badge>
                            ) : daysRemaining <= 3 ? (
                              <Badge variant="outline" className="ml-2 bg-amber-500/10 text-amber-600 border-amber-500/20">
                                {daysRemaining} {daysRemaining === 1 ? "giorno" : "giorni"}
                              </Badge>
                            ) : null}
                          </p>
                          {emailSentAt && (
                            <p className="text-xs text-muted-foreground flex items-center gap-1">
                              <Mail className="h-3 w-3" />
                              Email inviata il {format(new Date(emailSentAt), "dd/MM/yyyy HH:mm")}
                            </p>
                          )}
                        </div>
                      )}

                      {signature.notes && (
                        <p className="text-sm text-muted-foreground mt-2 italic">
                          "{signature.notes}"
                        </p>
                      )}

                      {/* Activity Log Collapsible */}
                      <Collapsible 
                        open={expandedLogs === signature.id}
                        onOpenChange={(open) => setExpandedLogs(open ? signature.id : null)}
                        className="mt-4"
                      >
                        <CollapsibleTrigger asChild>
                          <Button variant="ghost" size="sm" className="p-0 h-auto text-muted-foreground hover:text-foreground">
                            <ChevronDown className={`h-4 w-4 mr-1 transition-transform ${expandedLogs === signature.id ? 'rotate-180' : ''}`} />
                            Storico attività
                          </Button>
                        </CollapsibleTrigger>
                        <CollapsibleContent className="mt-3 pt-3 border-t">
                          <SignatureActivityLog signatureId={signature.id} />
                        </CollapsibleContent>
                      </Collapsible>
                    </div>

                    {signature.status === "pending" && !isExpired && (
                      <div className="flex items-center gap-2 flex-wrap justify-end">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleResendEmail(signature)}
                          disabled={resendEmail.isPending}
                        >
                          {resendEmail.isPending ? (
                            <Loader2 className="h-4 w-4 mr-1 animate-spin" />
                          ) : (
                            <RefreshCw className="h-4 w-4 mr-1" />
                          )}
                          Reinvia Email
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => copySignatureLink(signature.token)}
                        >
                          <Copy className="h-4 w-4 mr-1" />
                          Copia Link
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="text-destructive hover:text-destructive"
                          onClick={() => setCancelId(signature.id)}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Request Dialog */}
      <SignatureRequestDialog
        open={requestDialogOpen}
        onOpenChange={setRequestDialogOpen}
        contractId={contractId}
        contractNumber={contractNumber}
        clientName={clientName}
        clientEmail={clientEmail}
      />

      {/* Cancel Confirmation */}
      <AlertDialog open={!!cancelId} onOpenChange={() => setCancelId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Annullare richiesta di firma?</AlertDialogTitle>
            <AlertDialogDescription>
              Il link di firma non sarà più valido.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annulla</AlertDialogCancel>
            <AlertDialogAction onClick={handleCancel} className="bg-destructive text-destructive-foreground">
              Conferma
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
