import { useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  FileText, Users, Printer, Plus, Eye, Edit, ChevronRight,
  CheckCircle, Clock, XCircle, Euro, FileSignature, Briefcase, ShoppingCart
} from "lucide-react";
import { useSalesCommissions } from "@/hooks/useSalesCommissions";
import { useClients } from "@/hooks/useClients";
import { useContracts } from "@/hooks/useContracts";
import { useMachines } from "@/hooks/useMachines";
import { useRentalQuotes } from "@/hooks/useRentalQuotes";
import { useSalesQuotes } from "@/hooks/useSalesQuotes";
import { useAuthContext } from "@/contexts/AuthContext";
import { format } from "date-fns";
import { it } from "date-fns/locale";

const statusConfig: Record<string, { label: string; color: string; icon: React.ElementType }> = {
  bozza: { label: "Bozza", color: "bg-muted text-muted-foreground", icon: Clock },
  compilata: { label: "Compilata", color: "bg-accent text-accent-foreground", icon: FileText },
  firmata: { label: "Firmata", color: "bg-primary/10 text-primary", icon: CheckCircle },
  annullata: { label: "Annullata", color: "bg-destructive/10 text-destructive", icon: XCircle },
};

const quoteStatusConfig: Record<string, { label: string; color: string; icon: React.ElementType }> = {
  bozza: { label: "Bozza", color: "bg-muted text-muted-foreground", icon: Clock },
  inviato: { label: "Inviato", color: "bg-blue-500/10 text-blue-600", icon: FileText },
  accettato: { label: "Accettato", color: "bg-primary/10 text-primary", icon: CheckCircle },
  rifiutato: { label: "Rifiutato", color: "bg-destructive/10 text-destructive", icon: XCircle },
};

const contractStatusConfig: Record<string, { label: string; variant: "default" | "secondary" | "destructive" | "outline" }> = {
  bozza: { label: "Bozza", variant: "outline" },
  attivo: { label: "Attivo", variant: "default" },
  sospeso: { label: "Sospeso", variant: "secondary" },
  scaduto: { label: "Scaduto", variant: "destructive" },
  cessato: { label: "Cessato", variant: "destructive" },
};

export function CommercialeDashboard() {
  const navigate = useNavigate();
  const { employee } = useAuthContext();
  const { commissions, isLoading: loadingCommissions } = useSalesCommissions();
  const { data: clients = [], isLoading: loadingClients } = useClients();
  const { data: contracts = [], isLoading: loadingContracts } = useContracts();
  const { data: allMachines = [], isLoading: loadingMachines } = useMachines();
  const { data: allRentalQuotes = [], isLoading: loadingRentalQuotes } = useRentalQuotes();
  const { data: allSalesQuotes = [], isLoading: loadingSalesQuotes } = useSalesQuotes();

  // Filter machines: only those linked to contracts assigned to this commerciale's clients
  const clientIds = useMemo(() => new Set(clients.map(c => c.id)), [clients]);
  const machines = useMemo(() => {
    return allMachines.filter(m => m.client_id && clientIds.has(m.client_id));
  }, [allMachines, clientIds]);

  // Filter quotes by agent or client ownership
  const rentalQuotes = useMemo(() => {
    if (!employee?.id) return [];
    return allRentalQuotes.filter((q: any) =>
      q.agent_id === employee.id || (q.client_id && clientIds.has(q.client_id))
    );
  }, [allRentalQuotes, employee?.id, clientIds]);

  const salesQuotes = useMemo(() => {
    if (!employee?.id) return [];
    return allSalesQuotes.filter((q: any) =>
      q.client_id && clientIds.has(q.client_id)
    );
  }, [allSalesQuotes, employee?.id, clientIds]);

  const totalQuotes = rentalQuotes.length + salesQuotes.length;

  const stats = useMemo(() => ({
    commissioni: commissions.length,
    commissioniFirmate: commissions.filter((c: any) => c.status === "firmata").length,
    clienti: clients.length,
    contratti: contracts.length,
    contrattiAttivi: contracts.filter(c => c.status === "attivo").length,
    macchine: machines.length,
    mrr: contracts.filter(c => c.status === "attivo").reduce((sum, c) => sum + (c.monthly_fee || 0), 0),
    preventivi: totalQuotes,
  }), [commissions, clients, contracts, machines, totalQuotes]);

  const formatCurrency = (v: number) =>
    new Intl.NumberFormat("it-IT", { style: "currency", currency: "EUR", minimumFractionDigits: 0 }).format(v);

  // Merge and sort quotes for display
  const mergedQuotes = useMemo(() => {
    const items: Array<{
      id: string;
      type: "vendita" | "noleggio";
      client_name: string;
      status: string;
      value: number;
      created_at: string;
    }> = [];
    rentalQuotes.forEach((q: any) => {
      items.push({
        id: q.id,
        type: "noleggio",
        client_name: q.client_name || "—",
        status: q.status || "bozza",
        value: Number(q.monthly_fee) || 0,
        created_at: q.created_at,
      });
    });
    salesQuotes.forEach((q: any) => {
      items.push({
        id: q.id,
        type: "vendita",
        client_name: q.client_name || (q.client as any)?.company_name || "—",
        status: q.status || "bozza",
        value: Number(q.final_price) || 0,
        created_at: q.created_at,
      });
    });
    return items.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  }, [rentalQuotes, salesQuotes]);

  return (
    <div className="space-y-6">
      {/* Welcome */}
      <div>
        <h1 className="text-2xl font-bold">
          Ciao, {employee?.first_name || "Commerciale"} 👋
        </h1>
        <p className="text-muted-foreground text-sm mt-1">
          Ecco il riepilogo della tua attività commerciale
        </p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        <StatMini icon={FileSignature} label="Commissioni" value={stats.commissioni} accent />
        <StatMini icon={ShoppingCart} label="Preventivi" value={stats.preventivi} />
        <StatMini icon={Users} label="Clienti" value={stats.clienti} />
        <StatMini icon={Briefcase} label="Contratti Attivi" value={stats.contrattiAttivi} />
        <StatMini icon={Euro} label="MRR" value={formatCurrency(stats.mrr)} accent />
      </div>

      {/* Commissioni Section */}
      <SectionCard
        title="Le mie Commissioni"
        icon={FileSignature}
        action={
          <Button size="sm" onClick={() => navigate("/commissioni/nuova")} className="gap-1.5">
            <Plus className="w-3.5 h-3.5" /> Nuova
          </Button>
        }
        onViewAll={() => navigate("/commissioni")}
        loading={loadingCommissions}
        empty={commissions.length === 0}
        emptyText="Nessuna commissione ancora"
      >
        <div className="space-y-2">
          {commissions.slice(0, 5).map((c: any) => {
            const status = statusConfig[c.status] || statusConfig.bozza;
            const StatusIcon = status.icon;
            const lines = c.sales_commission_lines || [];
            const value = lines.reduce((s: number, l: any) => s + (l.totale || 0), 0);
            return (
              <div
                key={c.id}
                className="flex items-center gap-3 p-3 rounded-lg border border-border/50 hover:border-primary/30 hover:bg-muted/30 cursor-pointer transition-colors group"
                onClick={() => navigate(`/commissioni/${c.id}`)}
              >
                <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${status.color}`}>
                  <StatusIcon className="w-4 h-4" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-medium text-sm truncate">{c.ragione_sociale || "—"}</p>
                  <p className="text-xs text-muted-foreground">{c.commission_number}</p>
                </div>
                <div className="text-right shrink-0">
                  {value > 0 && <p className="text-sm font-semibold">{formatCurrency(value)}</p>}
                  <p className="text-xs text-muted-foreground">
                    {c.created_at ? format(new Date(c.created_at), "dd MMM", { locale: it }) : ""}
                  </p>
                </div>
                <Edit className="w-4 h-4 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity shrink-0" />
              </div>
            );
          })}
        </div>
      </SectionCard>

      {/* Preventivi Section */}
      <SectionCard
        title="I miei Preventivi"
        icon={ShoppingCart}
        action={
          <div className="flex gap-1.5">
            <Button size="sm" variant="outline" onClick={() => navigate("/preventivi/vendita/nuovo")} className="gap-1.5">
              <Plus className="w-3.5 h-3.5" /> Vendita
            </Button>
            <Button size="sm" variant="outline" onClick={() => navigate("/preventivi/noleggio/nuovo")} className="gap-1.5">
              <Plus className="w-3.5 h-3.5" /> Noleggio
            </Button>
          </div>
        }
        onViewAll={() => navigate("/preventivi")}
        loading={loadingRentalQuotes || loadingSalesQuotes}
        empty={mergedQuotes.length === 0}
        emptyText="Nessun preventivo ancora"
      >
        <div className="space-y-2">
          {mergedQuotes.slice(0, 6).map((q) => {
            const qs = quoteStatusConfig[q.status] || quoteStatusConfig.bozza;
            const QIcon = qs.icon;
            return (
              <div
                key={q.id}
                className="flex items-center gap-3 p-3 rounded-lg border border-border/50 hover:border-primary/30 hover:bg-muted/30 cursor-pointer transition-colors group"
                onClick={() => navigate(q.type === "vendita" ? `/preventivi/vendita/${q.id}` : `/preventivi/noleggio/${q.id}`)}
              >
                <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${qs.color}`}>
                  <QIcon className="w-4 h-4" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-medium text-sm truncate">{q.client_name}</p>
                  <div className="flex items-center gap-1.5">
                    <Badge variant="outline" className="text-[10px] px-1.5 py-0">
                      {q.type === "vendita" ? "Vendita" : "Noleggio"}
                    </Badge>
                    <span className="text-xs text-muted-foreground">{qs.label}</span>
                  </div>
                </div>
                <div className="text-right shrink-0">
                  {q.value > 0 && (
                    <p className="text-sm font-semibold">
                      {formatCurrency(q.value)}{q.type === "noleggio" ? "/mese" : ""}
                    </p>
                  )}
                  <p className="text-xs text-muted-foreground">
                    {q.created_at ? format(new Date(q.created_at), "dd MMM", { locale: it }) : ""}
                  </p>
                </div>
                <Eye className="w-4 h-4 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity shrink-0" />
              </div>
            );
          })}
        </div>
      </SectionCard>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Clienti Section */}
        <SectionCard
          title="I miei Clienti"
          icon={Users}
          onViewAll={() => navigate("/clienti")}
          loading={loadingClients}
          empty={clients.length === 0}
          emptyText="Nessun cliente assegnato"
        >
          <div className="space-y-2">
            {clients.slice(0, 5).map(c => (
              <div
                key={c.id}
                className="flex items-center gap-3 p-3 rounded-lg border border-border/50 hover:border-primary/30 hover:bg-muted/30 cursor-pointer transition-colors group"
                onClick={() => navigate(`/clienti/${c.id}`)}
              >
                <div className="w-8 h-8 rounded-lg bg-muted flex items-center justify-center shrink-0">
                  <Users className="w-4 h-4 text-muted-foreground" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-medium text-sm truncate">{c.company_name}</p>
                  <p className="text-xs text-muted-foreground truncate">{c.legal_address || c.installation_address || "—"}</p>
                </div>
                <Badge variant={c.status === "attivo" ? "default" : "secondary"} className="shrink-0 text-xs">
                  {c.status}
                </Badge>
                <Eye className="w-4 h-4 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity shrink-0" />
              </div>
            ))}
          </div>
        </SectionCard>

        {/* Contratti Section */}
        <SectionCard
          title="I miei Contratti"
          icon={Briefcase}
          onViewAll={() => navigate("/contratti")}
          loading={loadingContracts}
          empty={contracts.length === 0}
          emptyText="Nessun contratto assegnato"
        >
          <div className="space-y-2">
            {contracts.slice(0, 5).map(c => {
              const st = contractStatusConfig[c.status] || contractStatusConfig.bozza;
              return (
                <div
                  key={c.id}
                  className="flex items-center gap-3 p-3 rounded-lg border border-border/50 hover:border-primary/30 hover:bg-muted/30 cursor-pointer transition-colors group"
                  onClick={() => navigate(`/contratti/${c.id}`)}
                >
                  <div className="w-8 h-8 rounded-lg bg-muted flex items-center justify-center shrink-0">
                    <Briefcase className="w-4 h-4 text-muted-foreground" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-sm truncate">{c.contract_number}</p>
                    <p className="text-xs text-muted-foreground truncate">
                      {(c as any).client?.company_name || "—"}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <Badge variant={st.variant} className="text-xs">{st.label}</Badge>
                    {c.monthly_fee > 0 && (
                      <p className="text-xs text-muted-foreground mt-0.5">{formatCurrency(c.monthly_fee)}/mese</p>
                    )}
                  </div>
                  <Eye className="w-4 h-4 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity shrink-0" />
                </div>
              );
            })}
          </div>
        </SectionCard>
      </div>

      {/* MIF Section */}
      <SectionCard
        title="Parco Macchine (MIF)"
        icon={Printer}
        onViewAll={() => navigate("/macchine")}
        loading={loadingMachines}
        empty={machines.length === 0}
        emptyText="Nessuna macchina installata"
      >
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
          {machines.slice(0, 6).map(m => (
            <div
              key={m.id}
              className="flex items-center gap-3 p-3 rounded-lg border border-border/50 hover:border-primary/30 hover:bg-muted/30 cursor-pointer transition-colors group"
              onClick={() => navigate(`/macchine/${m.id}`)}
            >
              <div className="w-8 h-8 rounded-lg bg-muted flex items-center justify-center shrink-0">
                <Printer className="w-4 h-4 text-muted-foreground" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-medium text-sm truncate">
                  {m.brand} {m.model}
                </p>
                <p className="text-xs text-muted-foreground truncate">
                  SN: {m.serial_number || "—"} · {(m as any).client?.company_name || "—"}
                </p>
              </div>
              <Badge variant={m.status === "attiva" ? "default" : "secondary"} className="shrink-0 text-xs">
                {m.status}
              </Badge>
              <Eye className="w-4 h-4 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity shrink-0" />
            </div>
          ))}
        </div>
      </SectionCard>
    </div>
  );
}

// --- Helper components ---

function StatMini({ icon: Icon, label, value, accent }: { icon: React.ElementType; label: string; value: string | number; accent?: boolean }) {
  return (
    <Card>
      <CardContent className="p-4 flex items-center gap-3">
        <div className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${accent ? "bg-primary/10" : "bg-muted"}`}>
          <Icon className={`w-5 h-5 ${accent ? "text-primary" : "text-muted-foreground"}`} />
        </div>
        <div>
          <p className="text-xs text-muted-foreground">{label}</p>
          <p className="text-lg font-bold">{value}</p>
        </div>
      </CardContent>
    </Card>
  );
}

function SectionCard({
  title, icon: Icon, action, onViewAll, loading, empty, emptyText, children
}: {
  title: string;
  icon: React.ElementType;
  action?: React.ReactNode;
  onViewAll?: () => void;
  loading: boolean;
  empty: boolean;
  emptyText: string;
  children: React.ReactNode;
}) {
  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="text-base font-semibold flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center">
              <Icon className="w-4 h-4 text-primary" />
            </div>
            {title}
          </CardTitle>
          <div className="flex items-center gap-2">
            {action}
            {onViewAll && (
              <Button variant="ghost" size="sm" onClick={onViewAll} className="text-xs gap-1">
                Vedi tutti <ChevronRight className="w-3.5 h-3.5" />
              </Button>
            )}
          </div>
        </div>
      </CardHeader>
      <CardContent>
        {loading ? (
          <div className="space-y-3">
            {[...Array(3)].map((_, i) => <Skeleton key={i} className="h-14 w-full rounded-lg" />)}
          </div>
        ) : empty ? (
          <div className="py-8 text-center text-muted-foreground text-sm">{emptyText}</div>
        ) : (
          children
        )}
      </CardContent>
    </Card>
  );
}
