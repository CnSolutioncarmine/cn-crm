import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Building2,
  Phone,
  Mail,
  History,
  Cpu,
  Clock,
  AlertTriangle,
  Hourglass,
  ChevronRight,
} from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { it } from "date-fns/locale";
import { useNavigate } from "react-router-dom";

interface TecnicoClientHistoryProps {
  clientId: string;
  currentTicketId?: string;
}

/**
 * Storico completo del cliente:
 * - Ultimi 5 interventi sulla sede
 * - Macchine in contratto
 * - Carnet ore residue (se applicabile)
 * - Contatti rapidi (telefono / email referente)
 * - Problemi ricorrenti (rilevati dai subject ripetuti)
 */
export function TecnicoClientHistory({
  clientId,
  currentTicketId,
}: TecnicoClientHistoryProps) {
  const navigate = useNavigate();

  // 1. Cliente + contatti
  const { data: client, isLoading: loadingClient } = useQuery({
    queryKey: ["tecnico-client-info", clientId],
    queryFn: async () => {
      const { data } = await supabase
        .from("clients")
        .select(
          "id, company_name, phone, email, tech_contact_name, tech_contact_phone, tech_contact_email, installation_address, legal_address"
        )
        .eq("id", clientId)
        .maybeSingle();
      return data;
    },
    enabled: !!clientId,
  });

  // 2. Ultimi 5 ticket
  const { data: tickets, isLoading: loadingTickets } = useQuery({
    queryKey: ["tecnico-client-tickets", clientId, currentTicketId],
    queryFn: async () => {
      const { data } = await supabase
        .from("tickets")
        .select(
          "id, ticket_number, subject, status, priority, ticket_type, created_at, resolved_at, machine:machines(brand, model)"
        )
        .eq("client_id", clientId)
        .neq("id", currentTicketId ?? "")
        .order("created_at", { ascending: false })
        .limit(5);
      return data ?? [];
    },
    enabled: !!clientId,
  });

  // 3. Macchine
  const { data: machines, isLoading: loadingMachines } = useQuery({
    queryKey: ["tecnico-client-machines", clientId],
    queryFn: async () => {
      const { data } = await supabase
        .from("machines")
        .select("id, brand, model, serial_number, status")
        .eq("client_id", clientId)
        .eq("status", "attiva")
        .limit(10);
      return data ?? [];
    },
    enabled: !!clientId,
  });

  // 4. Carnet ore residue (se attivo per il cliente)
  const { data: carnet } = useQuery({
    queryKey: ["tecnico-client-carnet", clientId],
    queryFn: async () => {
      const { data } = await (supabase as any)
        .from("contracts")
        .select("id, contract_number, hours_balance, hours_total, status, contract_type")
        .eq("client_id", clientId)
        .eq("status", "active")
        .not("hours_total", "is", null)
        .limit(3);
      return data ?? [];
    },
    enabled: !!clientId,
  });

  // 5. Problemi ricorrenti (heuristica: subject simili nei recenti)
  const recurringIssues = (() => {
    if (!tickets || tickets.length < 2) return [];
    const counts = new Map<string, number>();
    for (const t of tickets) {
      // Estrai prime 3 parole come signature
      const sig = (t.subject || "").toLowerCase().split(/\s+/).slice(0, 3).join(" ");
      if (sig.length < 5) continue;
      counts.set(sig, (counts.get(sig) ?? 0) + 1);
    }
    return Array.from(counts.entries())
      .filter(([, c]) => c >= 2)
      .map(([k]) => k)
      .slice(0, 3);
  })();

  return (
    <div className="space-y-3">
      {/* Contatti rapidi */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base flex items-center gap-2">
            <Building2 className="h-4 w-4" />
            Contatti Cliente
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {loadingClient ? (
            <Skeleton className="h-16 w-full" />
          ) : client ? (
            <>
              <p className="font-semibold text-sm">{client.company_name}</p>
              {client.tech_contact_name && (
                <p className="text-xs text-muted-foreground">
                  Referente: {client.tech_contact_name}
                </p>
              )}
              <div className="flex gap-2 flex-wrap">
                {(client.tech_contact_phone || client.phone) && (
                  <Button asChild variant="outline" size="sm" className="h-9">
                    <a href={`tel:${client.tech_contact_phone || client.phone}`}>
                      <Phone className="h-3.5 w-3.5 mr-1.5" />
                      Chiama
                    </a>
                  </Button>
                )}
                {(client.tech_contact_email || client.email) && (
                  <Button asChild variant="outline" size="sm" className="h-9">
                    <a href={`mailto:${client.tech_contact_email || client.email}`}>
                      <Mail className="h-3.5 w-3.5 mr-1.5" />
                      Email
                    </a>
                  </Button>
                )}
              </div>
            </>
          ) : (
            <p className="text-sm text-muted-foreground">Cliente non trovato</p>
          )}
        </CardContent>
      </Card>

      {/* Carnet ore residue */}
      {carnet && carnet.length > 0 && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base flex items-center gap-2">
              <Hourglass className="h-4 w-4 text-blue-600" />
              Carnet Ore
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {carnet.map((c: any) => {
              const remaining = Number(c.hours_balance ?? 0);
              const total = Number(c.hours_total ?? 0);
              const pct = total > 0 ? (remaining / total) * 100 : 0;
              const lowBalance = remaining < total * 0.2;
              return (
                <div key={c.id} className="text-xs space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-medium">{c.contract_number}</span>
                    <Badge
                      variant={lowBalance ? "destructive" : "secondary"}
                      className="text-[10px]"
                    >
                      {remaining.toFixed(1)}h / {total.toFixed(0)}h
                    </Badge>
                  </div>
                  <div className="h-1.5 bg-muted rounded-full overflow-hidden">
                    <div
                      className={`h-full transition-all ${lowBalance ? "bg-destructive" : "bg-primary"}`}
                      style={{ width: `${Math.min(100, Math.max(0, pct))}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>
      )}

      {/* Problemi ricorrenti */}
      {recurringIssues.length > 0 && (
        <Card className="border-orange-500/30 bg-orange-500/5">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm flex items-center gap-2 text-orange-700 dark:text-orange-400">
              <AlertTriangle className="h-4 w-4" />
              Problemi ricorrenti rilevati
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="text-xs space-y-0.5">
              {recurringIssues.map((issue) => (
                <li key={issue} className="capitalize">
                  • {issue}…
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}

      {/* Macchine in dotazione */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base flex items-center gap-2">
            <Cpu className="h-4 w-4" />
            Macchine ({machines?.length ?? 0})
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-1">
          {loadingMachines ? (
            <Skeleton className="h-12 w-full" />
          ) : machines && machines.length > 0 ? (
            machines.map((m) => (
              <button
                key={m.id}
                onClick={() => navigate(`/tecnico/macchina/${m.id}`)}
                className="w-full flex items-center justify-between text-left text-xs p-2 rounded hover:bg-muted/60 transition-colors"
              >
                <div className="min-w-0 flex-1">
                  <p className="font-medium truncate">
                    {m.brand} {m.model}
                  </p>
                  <p className="text-muted-foreground text-[11px] truncate">
                    SN: {m.serial_number || "—"}
                  </p>
                </div>
                <ChevronRight className="h-4 w-4 text-muted-foreground shrink-0" />
              </button>
            ))
          ) : (
            <p className="text-sm text-muted-foreground">Nessuna macchina attiva</p>
          )}
        </CardContent>
      </Card>

      {/* Ultimi interventi */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base flex items-center gap-2">
            <History className="h-4 w-4" />
            Ultimi Interventi
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-1.5">
          {loadingTickets ? (
            <Skeleton className="h-20 w-full" />
          ) : tickets && tickets.length > 0 ? (
            tickets.map((t: any) => (
              <button
                key={t.id}
                onClick={() => navigate(`/tecnico/ticket/${t.id}`)}
                className="w-full text-left p-2 rounded border bg-card hover:bg-muted/40 transition-colors space-y-1"
              >
                <div className="flex items-center gap-2">
                  <Badge
                    variant={t.status === "risolto" || t.status === "chiuso" ? "secondary" : "outline"}
                    className="text-[10px] py-0 px-1.5 h-5"
                  >
                    {t.status}
                  </Badge>
                  <span className="text-[11px] text-muted-foreground font-mono">
                    {t.ticket_number}
                  </span>
                  <Clock className="h-3 w-3 text-muted-foreground ml-auto" />
                  <span className="text-[11px] text-muted-foreground">
                    {formatDistanceToNow(new Date(t.created_at), {
                      addSuffix: false,
                      locale: it,
                    })}
                  </span>
                </div>
                <p className="text-xs font-medium line-clamp-1">{t.subject}</p>
                {t.machine && (
                  <p className="text-[11px] text-muted-foreground line-clamp-1">
                    {t.machine.brand} {t.machine.model}
                  </p>
                )}
              </button>
            ))
          ) : (
            <p className="text-sm text-muted-foreground">Nessun intervento precedente</p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
