import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Mail, MessageCircle, Loader2, Send, CheckCheck, AlertCircle } from "lucide-react";
import { format } from "date-fns";
import { it } from "date-fns/locale";
import { useState } from "react";
import { Button } from "@/components/ui/button";

interface DeviceCommunicationsLogProps {
  machineId: string | null;
  serialNumber: string | null;
}

type CommType = "all" | "email" | "whatsapp";

interface Communication {
  id: string;
  type: "email" | "whatsapp";
  direction: "outbound" | "inbound";
  recipient: string;
  subject: string;
  status: string;
  timestamp: string;
  preview: string;
}

export function DeviceCommunicationsLog({ machineId, serialNumber }: DeviceCommunicationsLogProps) {
  const [filter, setFilter] = useState<CommType>("all");

  const { data: communications = [], isLoading } = useQuery({
    queryKey: ["device-communications", machineId, serialNumber],
    queryFn: async () => {
      if (!machineId) return [];

      // Get client_id from machine
      const { data: machine } = await supabase
        .from("machines")
        .select("client_id")
        .eq("id", machineId)
        .maybeSingle();

      if (!machine?.client_id) return [];

      const results: Communication[] = [];
      const since = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000).toISOString();

      // Get tickets for this machine to filter relevant communications
      const { data: tickets } = await supabase
        .from("tickets")
        .select("id, ticket_number")
        .eq("machine_id", machineId);

      const ticketNumbers = (tickets || []).map((t) => t.ticket_number).filter(Boolean);

      // Email sends - filter by client + reference to serial/ticket if possible
      const { data: emails } = await supabase
        .from("email_sends")
        .select("id, recipient_email, recipient_name, subject, status, sent_at, created_at, metadata")
        .gte("created_at", since)
        .order("created_at", { ascending: false })
        .limit(100);

      (emails || []).forEach((e) => {
        const meta = (e.metadata as any) || {};
        const subject = e.subject || "";
        const isRelevant =
          (serialNumber && (subject.includes(serialNumber) || JSON.stringify(meta).includes(serialNumber))) ||
          ticketNumbers.some((tn) => subject.includes(tn) || JSON.stringify(meta).includes(tn)) ||
          meta.machine_id === machineId;

        if (isRelevant) {
          results.push({
            id: `email-${e.id}`,
            type: "email",
            direction: "outbound",
            recipient: e.recipient_email,
            subject: e.subject,
            status: e.status,
            timestamp: e.sent_at || e.created_at,
            preview: e.recipient_name ? `A: ${e.recipient_name}` : "",
          });
        }
      });

      // WhatsApp - get conversations for this client
      const { data: convos } = await supabase
        .from("whatsapp_customer_conversations")
        .select("id, phone_number")
        .eq("client_id", machine.client_id);

      if (convos && convos.length > 0) {
        const convoIds = convos.map((c) => c.id);
        const { data: msgs } = await supabase
          .from("whatsapp_messages")
          .select("id, conversation_id, direction, content, status, created_at")
          .in("conversation_id", convoIds)
          .gte("created_at", since)
          .order("created_at", { ascending: false })
          .limit(50);

        (msgs || []).forEach((m) => {
          const content = m.content || "";
          const isRelevant =
            !serialNumber ||
            content.includes(serialNumber) ||
            ticketNumbers.some((tn) => content.includes(tn));

          if (isRelevant) {
            const convo = convos.find((c) => c.id === m.conversation_id);
            results.push({
              id: `wa-${m.id}`,
              type: "whatsapp",
              direction: m.direction === "outbound" ? "outbound" : "inbound",
              recipient: convo?.phone_number || "—",
              subject: content.slice(0, 80),
              status: m.status || "sent",
              timestamp: m.created_at,
              preview: content,
            });
          }
        });
      }

      return results.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
    },
    enabled: !!machineId,
  });

  const filtered = filter === "all" ? communications : communications.filter((c) => c.type === filter);

  const getStatusBadge = (status: string) => {
    if (["delivered", "opened", "clicked", "read"].includes(status)) {
      return <Badge className="bg-green-600 text-white text-[10px]"><CheckCheck className="h-2.5 w-2.5 mr-0.5" />{status}</Badge>;
    }
    if (["failed", "bounced"].includes(status)) {
      return <Badge variant="destructive" className="text-[10px]"><AlertCircle className="h-2.5 w-2.5 mr-0.5" />{status}</Badge>;
    }
    return <Badge variant="outline" className="text-[10px]">{status}</Badge>;
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between flex-wrap gap-2">
          <CardTitle className="flex items-center gap-2">
            <Send className="h-5 w-5" />
            Comunicazioni inviate
          </CardTitle>
          <div className="flex gap-1">
            {(["all", "email", "whatsapp"] as const).map((t) => (
              <Button
                key={t}
                variant={filter === t ? "default" : "outline"}
                size="sm"
                onClick={() => setFilter(t)}
                className="h-7 text-xs"
              >
                {t === "all" ? "Tutti" : t === "email" ? "Email" : "WhatsApp"}
              </Button>
            ))}
          </div>
        </div>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className="flex justify-center py-6">
            <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
          </div>
        ) : filtered.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground">
            <Send className="h-10 w-10 mx-auto mb-2 opacity-30" />
            <p className="text-sm">Nessuna comunicazione collegata a questa macchina</p>
            <p className="text-xs mt-1">Email e WhatsApp con riferimento a S/N o ticket appariranno qui</p>
          </div>
        ) : (
          <div className="space-y-2 max-h-96 overflow-y-auto">
            {filtered.slice(0, 30).map((c) => {
              const Icon = c.type === "email" ? Mail : MessageCircle;
              return (
                <div
                  key={c.id}
                  className="flex items-start gap-3 p-2.5 rounded-md border hover:bg-muted/30 transition-colors"
                >
                  <div className={`p-1.5 rounded-md shrink-0 ${
                    c.type === "email"
                      ? "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400"
                      : "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400"
                  }`}>
                    <Icon className="h-4 w-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="text-sm font-medium truncate">{c.subject || "(senza oggetto)"}</div>
                      {getStatusBadge(c.status)}
                    </div>
                    <div className="text-xs text-muted-foreground truncate">
                      {c.direction === "outbound" ? "→" : "←"} {c.recipient}
                    </div>
                    <div className="text-[10px] text-muted-foreground mt-0.5">
                      {format(new Date(c.timestamp), "dd MMM yyyy HH:mm", { locale: it })}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
