import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Mail, Loader2, RefreshCw, AlertCircle, CheckCircle2 } from "lucide-react";
import { format } from "date-fns";
import { it } from "date-fns/locale";
import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

interface ClientEmailCommunicationsPanelProps {
  /** Filtra per azienda (consigliato) */
  companyId?: string | null;
  /** Filtra per cliente specifico */
  clientId?: string | null;
  /** Filtra per tipo email (es. 'agent_noncomunicante') */
  emailType?: string | null;
  /** Limite record */
  limit?: number;
  /** Titolo personalizzato */
  title?: string;
}

interface EmailRow {
  id: string;
  recipient_email: string;
  subject: string;
  email_type: string;
  status: string;
  error_message: string | null;
  sent_at: string;
  details: any;
  related_agent_instance_ids: string[] | null;
}

const EMAIL_TYPE_LABEL: Record<string, string> = {
  agent_noncomunicante: "Agent non comunicante",
};

export function ClientEmailCommunicationsPanel({
  companyId,
  clientId,
  emailType,
  limit = 50,
  title = "Storico Email Cliente",
}: ClientEmailCommunicationsPanelProps) {
  const [selected, setSelected] = useState<EmailRow | null>(null);

  const { data: rows = [], isLoading, refetch, isFetching } = useQuery({
    queryKey: ["client-email-communications", companyId, clientId, emailType, limit],
    queryFn: async () => {
      let q = supabase
        .from("client_email_communications")
        .select("*")
        .order("sent_at", { ascending: false })
        .limit(limit);
      if (companyId) q = q.eq("company_id", companyId);
      if (clientId) q = q.eq("client_id", clientId);
      if (emailType) q = q.eq("email_type", emailType);
      const { data, error } = await q;
      if (error) throw error;
      return (data || []) as EmailRow[];
    },
  });

  const statusBadge = (status: string) => {
    const cfg: Record<string, { variant: any; icon: any; label: string }> = {
      sent: { variant: "default", icon: CheckCircle2, label: "Inviata" },
      failed: { variant: "destructive", icon: AlertCircle, label: "Fallita" },
      bounced: { variant: "destructive", icon: AlertCircle, label: "Respinta" },
    };
    const c = cfg[status] || { variant: "secondary", icon: Mail, label: status };
    const Icon = c.icon;
    return (
      <Badge variant={c.variant} className="gap-1">
        <Icon className="h-3 w-3" />
        {c.label}
      </Badge>
    );
  };

  return (
    <>
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
          <CardTitle className="text-sm font-semibold flex items-center gap-2">
            <Mail className="h-4 w-4 text-primary" />
            {title}
            {rows.length > 0 && (
              <Badge variant="secondary" className="ml-2">
                {rows.length}
              </Badge>
            )}
          </CardTitle>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => refetch()}
            disabled={isFetching}
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isFetching ? "animate-spin" : ""}`} />
          </Button>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
            </div>
          ) : rows.length === 0 ? (
            <div className="text-center py-8 text-sm text-muted-foreground">
              Nessuna email inviata al cliente
            </div>
          ) : (
            <ScrollArea className="h-[420px] pr-3">
              <div className="space-y-2">
                {rows.map((r) => (
                  <button
                    key={r.id}
                    onClick={() => setSelected(r)}
                    className="w-full text-left p-3 rounded-lg border bg-card hover:bg-accent/50 transition-colors"
                  >
                    <div className="flex items-start justify-between gap-2 mb-1">
                      <div className="font-medium text-sm line-clamp-1">
                        {r.subject}
                      </div>
                      {statusBadge(r.status)}
                    </div>
                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                      <span className="font-mono">{r.recipient_email}</span>
                      <span>•</span>
                      <span>
                        {format(new Date(r.sent_at), "dd MMM yyyy HH:mm", { locale: it })}
                      </span>
                    </div>
                    <div className="mt-1">
                      <Badge variant="outline" className="text-[10px] h-5">
                        {EMAIL_TYPE_LABEL[r.email_type] || r.email_type}
                      </Badge>
                    </div>
                    {r.error_message && (
                      <div className="mt-1 text-xs text-destructive line-clamp-2">
                        {r.error_message}
                      </div>
                    )}
                  </button>
                ))}
              </div>
            </ScrollArea>
          )}
        </CardContent>
      </Card>

      <Dialog open={!!selected} onOpenChange={(o) => !o && setSelected(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Mail className="h-4 w-4" />
              {selected?.subject}
            </DialogTitle>
            <DialogDescription className="flex items-center gap-2 flex-wrap pt-1">
              <span className="font-mono text-xs">{selected?.recipient_email}</span>
              <span>•</span>
              <span>
                {selected &&
                  format(new Date(selected.sent_at), "dd MMM yyyy HH:mm:ss", { locale: it })}
              </span>
              {selected && statusBadge(selected.status)}
            </DialogDescription>
          </DialogHeader>
          {selected?.error_message && (
            <div className="rounded-md bg-destructive/10 border border-destructive/20 p-3 text-sm text-destructive">
              <strong>Errore:</strong> {selected.error_message}
            </div>
          )}
          {selected?.details && Object.keys(selected.details).length > 0 && (
            <div className="space-y-2">
              <div className="text-xs font-semibold text-muted-foreground">
                Dettagli
              </div>
              {selected.details.devices?.length > 0 && (
                <div className="rounded-md border overflow-hidden">
                  <table className="w-full text-xs">
                    <thead className="bg-muted">
                      <tr>
                        <th className="px-2 py-1.5 text-left">Dispositivo</th>
                        <th className="px-2 py-1.5 text-left">Ultima comunicazione</th>
                        <th className="px-2 py-1.5 text-right">Offline da</th>
                      </tr>
                    </thead>
                    <tbody>
                      {selected.details.devices.map((d: any, i: number) => (
                        <tr key={i} className="border-t">
                          <td className="px-2 py-1.5 font-mono">{d.hostname}</td>
                          <td className="px-2 py-1.5">
                            {format(new Date(d.last_heartbeat), "dd/MM/yy HH:mm", {
                              locale: it,
                            })}
                          </td>
                          <td className="px-2 py-1.5 text-right font-semibold text-destructive">
                            {d.days_offline} gg
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              <details className="text-xs">
                <summary className="cursor-pointer text-muted-foreground hover:text-foreground">
                  JSON completo
                </summary>
                <pre className="mt-2 p-2 rounded bg-muted overflow-auto text-[10px]">
                  {JSON.stringify(selected.details, null, 2)}
                </pre>
              </details>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
