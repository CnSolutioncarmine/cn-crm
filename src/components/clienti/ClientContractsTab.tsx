import { useNavigate } from "react-router-dom";
import { FileText, Plus, Loader2, Calendar, Euro, AlertTriangle, TrendingUp, Clock, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";
import { useContractsByClient, type Contract } from "@/hooks/useContracts";
import { format, differenceInDays, differenceInMonths } from "date-fns";
import { it } from "date-fns/locale";

const statusConfig: Record<string, { bg: string; text: string; label: string; border: string }> = {
  bozza: { bg: "bg-muted", text: "text-muted-foreground", label: "Bozza", border: "border-l-muted-foreground" },
  attivo: { bg: "bg-status-active/10", text: "text-status-active", label: "Attivo", border: "border-l-status-active" },
  sospeso: { bg: "bg-status-suspended/10", text: "text-status-suspended", label: "Sospeso", border: "border-l-status-suspended" },
  scaduto: { bg: "bg-status-ceased/10", text: "text-status-ceased", label: "Scaduto", border: "border-l-status-ceased" },
  cessato: { bg: "bg-destructive/10", text: "text-destructive", label: "Cessato", border: "border-l-destructive" },
};

const typeConfig: Record<string, { label: string; icon: string; color: string }> = {
  noleggio: { label: "Noleggio", icon: "🖨️", color: "bg-blue-500" },
  noleggio_finanziato: { label: "Noleggio Finanziato", icon: "💳", color: "bg-purple-500" },
  noleggio_diretto: { label: "Noleggio Diretto", icon: "📦", color: "bg-indigo-500" },
  full_service: { label: "Full Service", icon: "⚙️", color: "bg-emerald-500" },
  pay_per_copy: { label: "Costo Copia", icon: "📄", color: "bg-amber-500" },
  assistenza: { label: "Assistenza", icon: "🔧", color: "bg-cyan-500" },
  carnet_ore: { label: "Carnet Ore", icon: "⏱️", color: "bg-orange-500" },
};

interface ClientContractsTabProps {
  clientId: string;
}

export function ClientContractsTab({ clientId }: ClientContractsTabProps) {
  const navigate = useNavigate();
  const { data: contracts = [], isLoading } = useContractsByClient(clientId);

  const getEffectiveStatus = (contract: Contract) => {
    if (contract.status === "attivo") {
      const daysUntilExpiry = differenceInDays(new Date(contract.end_date), new Date());
      if (daysUntilExpiry < 0) return "scaduto";
    }
    return contract.status;
  };

  const getContractProgress = (contract: Contract) => {
    const start = new Date(contract.start_date);
    const end = new Date(contract.end_date);
    const now = new Date();
    const totalDays = differenceInDays(end, start);
    const elapsed = differenceInDays(now, start);
    return Math.min(100, Math.max(0, (elapsed / totalDays) * 100));
  };

  const activeContracts = contracts.filter(c => c.status === "attivo");
  const expiringContracts = activeContracts.filter(c => {
    const days = differenceInDays(new Date(c.end_date), new Date());
    return days > 0 && days <= 30;
  });
  const totalMonthlyFee = activeContracts.reduce((sum, c) => sum + (c.monthly_fee || 0), 0);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-8">
        <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Header Actions */}
      <div className="flex items-center justify-between">
        <div>
          <h3 className="font-semibold text-lg">Contratti</h3>
          <p className="text-sm text-muted-foreground">
            {contracts.length} contratti • {activeContracts.length} attivi • €{totalMonthlyFee.toLocaleString()}/mese
          </p>
        </div>
        <Button size="sm" onClick={() => navigate("/contratti")} className="gap-2">
          <Plus className="w-4 h-4" />
          Nuovo Contratto
        </Button>
      </div>

      {contracts.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="py-12 text-center">
            <div className="w-16 h-16 rounded-full bg-muted mx-auto mb-4 flex items-center justify-center">
              <FileText className="w-8 h-8 text-muted-foreground/50" />
            </div>
            <h4 className="font-medium text-foreground mb-1">Nessun contratto</h4>
            <p className="text-sm text-muted-foreground mb-4">
              Inizia creando il primo contratto per questo cliente
            </p>
            <Button 
              variant="outline" 
              onClick={() => navigate("/contratti")}
            >
              <Plus className="w-4 h-4 mr-2" />
              Crea contratto
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {contracts.map((contract) => {
            const effectiveStatus = getEffectiveStatus(contract);
            const config = statusConfig[effectiveStatus] || statusConfig.bozza;
            const typeInfo = typeConfig[contract.contract_type] || { label: contract.contract_type, icon: "📄", color: "bg-gray-500" };
            const daysUntilExpiry = differenceInDays(new Date(contract.end_date), new Date());
            const isExpiringSoon = daysUntilExpiry > 0 && daysUntilExpiry <= 30;
            const progress = getContractProgress(contract);
            const monthsRemaining = differenceInMonths(new Date(contract.end_date), new Date());

            return (
              <Card 
                key={contract.id} 
                className={cn(
                  "cursor-pointer hover:shadow-lg transition-all duration-200 border-l-4 overflow-hidden group",
                  config.border,
                  isExpiringSoon && "ring-2 ring-amber-500/20"
                )}
                onClick={() => navigate(`/contratti`)}
              >
                <CardContent className="p-0">
                  {/* Type Header */}
                  <div className={cn(
                    "px-4 py-2 flex items-center justify-between",
                    "bg-gradient-to-r from-muted/50 to-transparent"
                  )}>
                    <div className="flex items-center gap-2">
                      <span className="text-lg">{typeInfo.icon}</span>
                      <span className="text-sm font-medium text-foreground">
                        {typeInfo.label}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge 
                        variant="outline"
                        className={cn("text-[10px] font-medium", config.bg, config.text)}
                      >
                        {config.label}
                      </Badge>
                      {isExpiringSoon && (
                        <Badge variant="outline" className="text-[10px] bg-amber-500/10 text-amber-600 animate-pulse">
                          <AlertTriangle className="w-3 h-3 mr-1" />
                          Scade tra {daysUntilExpiry}gg
                        </Badge>
                      )}
                    </div>
                  </div>

                  {/* Main Content */}
                  <div className="p-4 space-y-4">
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex-1 min-w-0">
                        <p className="font-bold text-lg text-foreground">
                          {contract.contract_number}
                        </p>
                        {contract.machine && (
                          <p className="text-sm text-muted-foreground mt-1 flex items-center gap-1">
                            🖨️ <span className="font-medium">{contract.machine.brand} {contract.machine.model}</span>
                            <span className="text-xs">• S/N: {contract.machine.serial_number}</span>
                          </p>
                        )}
                      </div>
                      
                      <div className="text-right shrink-0">
                        <p className="text-2xl font-bold text-foreground">
                          €{contract.monthly_fee?.toLocaleString() || 0}
                        </p>
                        <p className="text-xs text-muted-foreground">/mese</p>
                      </div>
                    </div>

                    {/* Duration Progress */}
                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-muted-foreground flex items-center gap-1">
                          <Calendar className="w-3 h-3" />
                          {format(new Date(contract.start_date), "dd/MM/yyyy")}
                        </span>
                        <span className="font-medium text-foreground">
                          {progress.toFixed(0)}% completato
                        </span>
                        <span className="text-muted-foreground">
                          {format(new Date(contract.end_date), "dd/MM/yyyy")}
                        </span>
                      </div>
                      <Progress 
                        value={progress} 
                        className="h-2"
                      />
                      <div className="flex items-center justify-center">
                        <span className={cn(
                          "text-xs px-2 py-0.5 rounded-full",
                          monthsRemaining > 6 ? "bg-status-active/10 text-status-active" :
                          monthsRemaining > 0 ? "bg-amber-500/10 text-amber-600" :
                          "bg-red-500/10 text-red-600"
                        )}>
                          {monthsRemaining > 0 ? `${monthsRemaining} mesi rimanenti` : "Scaduto"}
                        </span>
                      </div>
                    </div>

                    {/* Copies/Hours Info */}
                    <div className="grid grid-cols-2 gap-3 pt-3 border-t">
                      {contract.contract_type === "carnet_ore" ? (
                        <>
                          <div className="bg-muted/50 rounded-lg p-3">
                            <p className="text-xs text-muted-foreground mb-1">Ore Totali</p>
                            <p className="font-bold text-lg">{contract.carnet_hours || 0}h</p>
                          </div>
                          <div className="bg-orange-500/10 rounded-lg p-3">
                            <p className="text-xs text-orange-600 mb-1">Ore Rimanenti</p>
                            <p className="font-bold text-lg text-orange-600">
                              {contract.carnet_hours_remaining || 0}h
                            </p>
                          </div>
                        </>
                      ) : (
                        <>
                          <div className="bg-muted/50 rounded-lg p-3">
                            <p className="text-xs text-muted-foreground mb-1">Copie B/N Incluse</p>
                            <p className="font-bold text-lg">{contract.included_copies_bw?.toLocaleString() || 0}</p>
                            {contract.extra_copy_cost_bw && (
                              <p className="text-xs text-muted-foreground">
                                Ecc: €{contract.extra_copy_cost_bw?.toFixed(4)}/copia
                              </p>
                            )}
                          </div>
                          <div className="bg-cyan-500/10 rounded-lg p-3">
                            <p className="text-xs text-cyan-600 mb-1">Copie Colore Incluse</p>
                            <p className="font-bold text-lg text-cyan-700">{contract.included_copies_color?.toLocaleString() || 0}</p>
                            {contract.extra_copy_cost_color && (
                              <p className="text-xs text-cyan-600">
                                Ecc: €{contract.extra_copy_cost_color?.toFixed(4)}/copia
                              </p>
                            )}
                          </div>
                        </>
                      )}
                    </div>

                    {/* Quick Action */}
                    <div className="flex items-center justify-end pt-2 opacity-0 group-hover:opacity-100 transition-opacity">
                      <span className="text-xs text-primary flex items-center gap-1">
                        Visualizza dettagli <ArrowRight className="w-3 h-3" />
                      </span>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
