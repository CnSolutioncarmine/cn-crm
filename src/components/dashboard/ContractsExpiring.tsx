import { useMemo } from "react";
import { AlertTriangle, Calendar, ArrowRight, FileCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useExpiringContracts } from "@/hooks/useContracts";
import { differenceInDays } from "date-fns";
import { useNavigate } from "react-router-dom";
import { Skeleton } from "@/components/ui/skeleton";

interface ContractDisplay {
  id: string;
  contractNumber: string;
  client: string;
  machine: string;
  expiresIn: number;
  monthlyFee: string;
}

const formatCurrency = (value: number) => {
  return new Intl.NumberFormat("it-IT", {
    style: "currency",
    currency: "EUR",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(value);
};

interface ContractsExpiringProps {
  daysAhead?: number;
  maxItems?: number;
}

export function ContractsExpiring({ daysAhead = 30, maxItems = 5 }: ContractsExpiringProps) {
  const navigate = useNavigate();
  const { data: expiringContracts, isLoading } = useExpiringContracts(daysAhead);
  
  const contracts = useMemo<ContractDisplay[]>(() => {
    if (!expiringContracts) return [];
    
    return expiringContracts
      .slice(0, maxItems)
      .map(c => ({
        id: c.id,
        contractNumber: c.contract_number,
        client: c.client?.company_name || "N/D",
        machine: c.machine ? `${c.machine.brand} ${c.machine.model}` : "N/D",
        expiresIn: differenceInDays(new Date(c.end_date), new Date()),
        monthlyFee: formatCurrency(c.monthly_fee),
      }));
  }, [expiringContracts]);

  return (
    <div className="bg-card rounded-xl shadow-card overflow-hidden animate-slide-up" style={{ animationDelay: "0.2s" }}>
      <div className="flex items-center justify-between p-6 border-b border-border">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-lg bg-warning/10">
            <AlertTriangle className="w-5 h-5 text-warning" />
          </div>
          <div>
            <h3 className="font-heading font-semibold text-foreground">Contratti in Scadenza</h3>
            <p className="text-sm text-muted-foreground">Prossimi {daysAhead} giorni</p>
          </div>
        </div>
        {!isLoading && contracts.length > 0 && (
          <span className="px-2.5 py-1 rounded-full bg-warning/10 text-warning text-xs font-medium">
            {contracts.length} contratti
          </span>
        )}
      </div>
      
      <div className="divide-y divide-border">
        {isLoading ? (
          Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="p-4">
              <div className="flex items-center justify-between mb-2">
                <Skeleton className="w-40 h-4" />
                <Skeleton className="w-20 h-5 rounded-full" />
              </div>
              <div className="flex items-center justify-between">
                <Skeleton className="w-32 h-3" />
                <Skeleton className="w-16 h-3" />
              </div>
            </div>
          ))
        ) : contracts.length === 0 ? (
          <div className="p-8 text-center text-muted-foreground">
            <FileCheck className="w-12 h-12 mx-auto mb-3 opacity-30 text-success" />
            <p>Nessun contratto in scadenza</p>
            <p className="text-xs mt-1">nei prossimi {daysAhead} giorni</p>
          </div>
        ) : (
          contracts.map((contract) => (
            <div 
              key={contract.id}
              className="p-4 hover:bg-muted/50 transition-colors cursor-pointer group"
              onClick={() => navigate(`/contratti/${contract.id}`)}
            >
              <div className="flex items-center justify-between mb-2">
                <p className="font-medium text-foreground group-hover:text-primary transition-colors">
                  {contract.client}
                </p>
                <div className={cn(
                  "flex items-center gap-1.5 px-2 py-0.5 rounded-full text-xs font-medium",
                  contract.expiresIn <= 7 
                    ? "bg-destructive/10 text-destructive"
                    : contract.expiresIn <= 14
                    ? "bg-warning/10 text-warning"
                    : "bg-muted text-muted-foreground"
                )}>
                  <Calendar className="w-3 h-3" />
                  {contract.expiresIn} giorni
                </div>
              </div>
              <div className="flex items-center justify-between">
                <p className="text-sm text-muted-foreground">{contract.machine}</p>
                <p className="text-sm font-medium text-foreground">{contract.monthlyFee}/mese</p>
              </div>
            </div>
          ))
        )}
      </div>
      
      <div className="p-4 border-t border-border bg-muted/30">
        <Button 
          variant="ghost" 
          size="sm" 
          className="w-full justify-center gap-2"
          onClick={() => navigate("/contratti?filter=expiring")}
        >
          Gestisci Rinnovi
          <ArrowRight className="w-4 h-4" />
        </Button>
      </div>
    </div>
  );
}
