import { useMemo } from "react";
import { Users, Building2, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useClients } from "@/hooks/useClients";
import { useMachines } from "@/hooks/useMachines";
import { formatDistanceToNow } from "date-fns";
import { it } from "date-fns/locale";
import { useNavigate } from "react-router-dom";
import { Skeleton } from "@/components/ui/skeleton";

interface ClientDisplay {
  id: string;
  name: string;
  sector: string;
  status: "lead" | "prospect" | "active" | "suspended" | "ceased";
  machines: number;
  lastContact: string;
}

const statusStyles = {
  lead: { bg: "bg-status-lead", label: "Lead" },
  prospect: { bg: "bg-status-prospect", label: "Prospect" },
  active: { bg: "bg-status-active", label: "Attivo" },
  suspended: { bg: "bg-status-suspended", label: "Sospeso" },
  ceased: { bg: "bg-status-ceased", label: "Cessato" },
};

interface ClientsOverviewProps {
  maxItems?: number;
}

export function ClientsOverview({ maxItems = 5 }: ClientsOverviewProps) {
  const navigate = useNavigate();
  const { data: clients, isLoading: loadingClients } = useClients();
  const { data: machines, isLoading: loadingMachines } = useMachines();
  
  const isLoading = loadingClients || loadingMachines;
  
  const displayClients = useMemo<ClientDisplay[]>(() => {
    if (!clients) return [];
    
    // Count machines per client
    const machineCountByClient: Record<string, number> = {};
    (machines || []).forEach(m => {
      if (m.client_id) {
        machineCountByClient[m.client_id] = (machineCountByClient[m.client_id] || 0) + 1;
      }
    });
    
    return clients
      .sort((a, b) => new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime())
      .slice(0, maxItems)
      .map(c => ({
        id: c.id,
        name: c.business_sign ? `${c.company_name} (${c.business_sign})` : c.company_name,
        sector: c.sector || "Non specificato",
        status: c.status as ClientDisplay["status"],
        machines: machineCountByClient[c.id] || 0,
        lastContact: formatDistanceToNow(new Date(c.updated_at), { addSuffix: false, locale: it }),
      }));
  }, [clients, machines]);

  return (
    <div className="bg-card rounded-xl shadow-card overflow-hidden animate-slide-up" style={{ animationDelay: "0.1s" }}>
      <div className="flex items-center justify-between p-6 border-b border-border">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-lg bg-muted">
            <Users className="w-5 h-5 text-muted-foreground" />
          </div>
          <div>
            <h3 className="font-heading font-semibold text-foreground">Clienti</h3>
            <p className="text-sm text-muted-foreground">Ultimi aggiornamenti</p>
          </div>
        </div>
        <Button variant="ghost" size="sm" onClick={() => navigate("/clienti")}>
          Vedi tutti
        </Button>
      </div>
      
      <div className="divide-y divide-border">
        {isLoading ? (
          Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="flex items-center justify-between p-4">
              <div className="flex items-center gap-4">
                <Skeleton className="w-10 h-10 rounded-lg" />
                <div>
                  <Skeleton className="w-32 h-4 mb-2" />
                  <Skeleton className="w-20 h-3" />
                </div>
              </div>
              <div className="flex items-center gap-4">
                <Skeleton className="w-24 h-4" />
                <Skeleton className="w-16 h-4" />
              </div>
            </div>
          ))
        ) : displayClients.length === 0 ? (
          <div className="p-8 text-center text-muted-foreground">
            <Users className="w-12 h-12 mx-auto mb-3 opacity-30" />
            <p>Nessun cliente presente</p>
            <Button 
              variant="outline" 
              size="sm" 
              className="mt-3"
              onClick={() => navigate("/clienti/nuovo")}
            >
              Aggiungi il primo cliente
            </Button>
          </div>
        ) : (
          displayClients.map((client) => (
            <div 
              key={client.id}
              className="flex items-center justify-between p-4 hover:bg-muted/50 transition-colors cursor-pointer group"
              onClick={() => navigate(`/clienti/${client.id}`)}
            >
              <div className="flex items-center gap-4">
                <div className="w-10 h-10 rounded-lg bg-muted flex items-center justify-center">
                  <Building2 className="w-5 h-5 text-muted-foreground" />
                </div>
                <div>
                  <p className="font-medium text-foreground group-hover:text-primary transition-colors">
                    {client.name}
                  </p>
                  <p className="text-sm text-muted-foreground">{client.sector}</p>
                </div>
              </div>
              
              <div className="flex items-center gap-4">
                <div className="text-right">
                  <p className="text-sm text-foreground">
                    {client.machines > 0 ? `${client.machines} macchine` : "Nessuna macchina"}
                  </p>
                  <p className="text-xs text-muted-foreground">{client.lastContact}</p>
                </div>
                
                <div className="flex items-center gap-2">
                  <span className={cn(
                    "w-2 h-2 rounded-full",
                    statusStyles[client.status]?.bg || "bg-muted"
                  )} />
                  <span className="text-xs text-muted-foreground w-16">
                    {statusStyles[client.status]?.label || client.status}
                  </span>
                </div>
                
                <ArrowRight className="w-4 h-4 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
