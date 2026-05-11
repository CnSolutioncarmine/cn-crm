import { format } from "date-fns";
import { it } from "date-fns/locale";
import { Loader2, History, Mail, MessageCircle, Pencil, KeyRound, Link2, Send, XCircle, CheckCircle, CloudOff, Cloud } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { useSignatureActivityLog, actionLabels, type SignatureAction } from "@/hooks/useSignatureActivityLog";

interface SignatureActivityLogProps {
  signatureId: string;
}

const actionIcons: Record<SignatureAction, React.ElementType> = {
  request_created: Send,
  email_sent: Mail,
  link_opened: Link2,
  otp_email_requested: Mail,
  otp_whatsapp_requested: MessageCircle,
  otp_verified: KeyRound,
  signed_graphic: Pencil,
  signed_otp_email: CheckCircle,
  signed_otp_whatsapp: CheckCircle,
  signature_offline_collected: CloudOff,
  signature_offline_synced: Cloud,
  cancelled: XCircle,
};

const actionColors: Record<SignatureAction, string> = {
  request_created: "bg-blue-500",
  email_sent: "bg-indigo-500",
  link_opened: "bg-purple-500",
  otp_email_requested: "bg-amber-500",
  otp_whatsapp_requested: "bg-green-500",
  otp_verified: "bg-teal-500",
  signed_graphic: "bg-emerald-600",
  signed_otp_email: "bg-emerald-600",
  signed_otp_whatsapp: "bg-emerald-600",
  signature_offline_collected: "bg-orange-500",
  signature_offline_synced: "bg-cyan-500",
  cancelled: "bg-red-500",
};

export function SignatureActivityLog({ signatureId }: SignatureActivityLogProps) {
  const { data: logs = [], isLoading } = useSignatureActivityLog(signatureId);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-8">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (logs.length === 0) {
    return (
      <div className="text-center py-6 text-muted-foreground">
        <History className="h-8 w-8 mx-auto mb-2 opacity-50" />
        <p className="text-sm">Nessuna attività registrata</p>
      </div>
    );
  }

  return (
    <div className="space-y-1">
      <div className="flex items-center gap-2 mb-4">
        <History className="h-4 w-4 text-muted-foreground" />
        <span className="text-sm font-medium text-muted-foreground">Storico Attività</span>
      </div>
      
      <div className="relative pl-6 space-y-4">
        {/* Vertical line */}
        <div className="absolute left-2 top-2 bottom-2 w-px bg-border" />

        {logs.map((log, index) => {
          const action = log.action as SignatureAction;
          const Icon = actionIcons[action] || History;
          const colorClass = actionColors[action] || "bg-gray-500";
          const label = actionLabels[action] || log.action;

          return (
            <div key={log.id} className="relative flex gap-3">
              {/* Icon dot */}
              <div className={`absolute -left-4 w-4 h-4 rounded-full ${colorClass} flex items-center justify-center`}>
                <Icon className="h-2.5 w-2.5 text-white" />
              </div>

              {/* Content */}
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-sm font-medium">{label}</span>
                  {log.method && (
                    <Badge variant="outline" className="text-xs">
                      {log.method === "otp_whatsapp" && <MessageCircle className="h-3 w-3 mr-1 text-green-600" />}
                      {log.method === "otp_email" && <Mail className="h-3 w-3 mr-1 text-blue-600" />}
                      {log.method === "graphic" && <Pencil className="h-3 w-3 mr-1" />}
                      {log.method}
                    </Badge>
                  )}
                </div>
                
                <p className="text-xs text-muted-foreground mt-0.5">
                  {format(new Date(log.created_at), "dd MMM yyyy 'alle' HH:mm:ss", { locale: it })}
                </p>

                {log.ip_address && (
                  <p className="text-xs text-muted-foreground mt-0.5">
                    IP: {log.ip_address}
                  </p>
                )}

                {log.metadata && Object.keys(log.metadata).length > 0 && (
                  <div className="text-xs text-muted-foreground mt-1 space-x-2">
                    {log.metadata.signer_name && (
                      <span>Firmatario: {log.metadata.signer_name}</span>
                    )}
                    {log.metadata.phone && (
                      <span>Tel: {log.metadata.phone}</span>
                    )}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
