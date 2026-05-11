import { useMemo } from "react";
import { Link } from "react-router-dom";
import { format, differenceInDays, isPast, isFuture } from "date-fns";
import { it } from "date-fns/locale";
import { 
  FileText, 
  CreditCard, 
  Shield, 
  Clock, 
  AlertTriangle, 
  CheckCircle2, 
  ExternalLink,
  Package,
  Wrench,
  Palette
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { cn } from "@/lib/utils";
import type { Contract } from "@/hooks/useContracts";

interface Machine {
  id: string;
  brand?: string;
  model?: string;
  warranty_end_date?: string | null;
  warranty_type?: string | null;
  warranty_notes?: string | null;
}

interface BillingClassInfoProps {
  contracts: Contract[];
  machine?: Machine | null;
  selectedContractId?: string | null;
  onContractSelect?: (contractId: string | null) => void;
  compact?: boolean;
}

type BillingClass = 'contract' | 'warranty' | 'billable';

export function BillingClassInfo({ 
  contracts, 
  machine, 
  selectedContractId,
  onContractSelect,
  compact = false 
}: BillingClassInfoProps) {
  // Filter active contracts
  const activeContracts = useMemo(() => 
    contracts.filter(c => c.status === 'attivo'), 
    [contracts]
  );

  // Check warranty status
  const warrantyInfo = useMemo(() => {
    if (!machine?.warranty_end_date) return null;
    
    const endDate = new Date(machine.warranty_end_date);
    const isActive = isFuture(endDate);
    const daysRemaining = differenceInDays(endDate, new Date());
    
    return {
      isActive,
      endDate,
      daysRemaining,
      type: machine.warranty_type || 'Garanzia Produttore',
      notes: machine.warranty_notes
    };
  }, [machine]);

  // Determine billing class
  const billingClass: BillingClass = useMemo(() => {
    if (selectedContractId && activeContracts.find(c => c.id === selectedContractId)) {
      return 'contract';
    }
    if (activeContracts.length > 0) {
      return 'contract';
    }
    if (warrantyInfo?.isActive) {
      return 'warranty';
    }
    return 'billable';
  }, [activeContracts, warrantyInfo, selectedContractId]);

  // Get selected or primary contract
  const primaryContract = useMemo(() => {
    if (selectedContractId) {
      return activeContracts.find(c => c.id === selectedContractId);
    }
    return activeContracts[0];
  }, [activeContracts, selectedContractId]);

  // Calculate days until expiry for contracts
  const contractExpiryInfo = useMemo(() => {
    if (!primaryContract?.end_date) return null;
    
    const endDate = new Date(primaryContract.end_date);
    const daysRemaining = differenceInDays(endDate, new Date());
    const isExpiring = daysRemaining <= 30 && daysRemaining > 0;
    const isExpired = isPast(endDate);
    
    return { endDate, daysRemaining, isExpiring, isExpired };
  }, [primaryContract]);

  // Estimate cost for billable
  const estimatedCost = useMemo(() => {
    // Basic estimate - can be enhanced with price list data
    return {
      callFee: 35,
      hourlyRate: 45,
      kmRate: 0.50,
      note: "Costi indicativi - il preventivo finale dipenderà dal tipo di intervento"
    };
  }, []);

  const getContractTypeLabel = (type: string) => {
    const labels: Record<string, string> = {
      'noleggio': 'Noleggio',
      'full_service': 'Full Service',
      'pay_per_copy': 'Pay per Copy',
      'assistenza': 'Assistenza',
      'noleggio_finanziato': 'Noleggio Finanziato',
      'noleggio_diretto': 'Noleggio Diretto',
      'carnet_ore': 'Carnet Ore'
    };
    return labels[type] || type;
  };

  const getIncludedServices = (contract: Contract) => {
    const included: string[] = [];
    if (contract.toner_included) included.push('Toner');
    if (contract.assistance_included) included.push('Assistenza');
    if (contract.parts_included) included.push('Ricambi');
    return included;
  };

  if (compact) {
    // Compact version for wizard/forms
    return (
      <Card className={cn(
        "border-2 transition-all",
        billingClass === 'contract' && "border-green-500/50 bg-green-500/5",
        billingClass === 'warranty' && "border-blue-500/50 bg-blue-500/5",
        billingClass === 'billable' && "border-amber-500/50 bg-amber-500/5"
      )}>
        <CardContent className="p-4">
          <div className="flex items-start gap-3">
            <div className={cn(
              "p-2 rounded-lg",
              billingClass === 'contract' && "bg-green-500/10 text-green-600",
              billingClass === 'warranty' && "bg-blue-500/10 text-blue-600",
              billingClass === 'billable' && "bg-amber-500/10 text-amber-600"
            )}>
              {billingClass === 'contract' && <FileText className="h-5 w-5" />}
              {billingClass === 'warranty' && <Shield className="h-5 w-5" />}
              {billingClass === 'billable' && <CreditCard className="h-5 w-5" />}
            </div>
            
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-semibold text-sm">
                  {billingClass === 'contract' && 'In Contratto'}
                  {billingClass === 'warranty' && 'In Garanzia'}
                  {billingClass === 'billable' && 'A Pagamento'}
                </span>
                <Badge variant={
                  billingClass === 'contract' ? 'default' :
                  billingClass === 'warranty' ? 'secondary' : 'outline'
                } className={cn(
                  "text-[10px] h-5",
                  billingClass === 'contract' && "bg-green-600",
                  billingClass === 'warranty' && "bg-blue-600 text-white"
                )}>
                  {billingClass === 'contract' && (primaryContract ? getContractTypeLabel(primaryContract.contract_type) : 'Contratto')}
                  {billingClass === 'warranty' && warrantyInfo?.type}
                  {billingClass === 'billable' && 'Preventivo'}
                </Badge>
              </div>

              {/* Contract Info */}
              {billingClass === 'contract' && primaryContract && (
                <div className="mt-2 space-y-1.5">
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <Clock className="h-3 w-3" />
                    Scade: {format(new Date(primaryContract.end_date), "dd MMM yyyy", { locale: it })}
                    {contractExpiryInfo?.isExpiring && (
                      <Badge variant="outline" className="text-[10px] h-4 border-amber-500 text-amber-600">
                        {contractExpiryInfo.daysRemaining}g
                      </Badge>
                    )}
                  </div>
                  
                  {getIncludedServices(primaryContract).length > 0 && (
                    <div className="flex items-center gap-1.5 flex-wrap">
                      {primaryContract.toner_included && (
                        <Badge variant="outline" className="text-[10px] h-5 gap-1">
                          <Palette className="h-3 w-3" /> Toner
                        </Badge>
                      )}
                      {primaryContract.assistance_included && (
                        <Badge variant="outline" className="text-[10px] h-5 gap-1">
                          <Wrench className="h-3 w-3" /> Assistenza
                        </Badge>
                      )}
                      {primaryContract.parts_included && (
                        <Badge variant="outline" className="text-[10px] h-5 gap-1">
                          <Package className="h-3 w-3" /> Ricambi
                        </Badge>
                      )}
                    </div>
                  )}

                  {primaryContract.contract_type === 'carnet_ore' && (
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 text-xs">
                        <Clock className="h-3 w-3 text-primary" />
                        <span>Ore rimanenti: <strong>{primaryContract.carnet_hours_remaining || 0}h</strong></span>
                      </div>
                      <div className="text-[10px] text-muted-foreground">
                        Diritto chiamata: NA esente / Fuori prov. 1 min/km (A+½R)
                      </div>
                    </div>
                  )}

                  <Button
                    variant="ghost"
                    size="sm"
                    asChild
                    className="h-6 px-2 text-xs text-primary hover:text-primary"
                  >
                    <Link to={`/contratti/${primaryContract.id}`}>
                      Vedi contratto <ExternalLink className="h-3 w-3 ml-1" />
                    </Link>
                  </Button>

                  {activeContracts.length > 1 && (
                    <div className="pt-1 border-t mt-2">
                      <p className="text-[10px] text-muted-foreground mb-1">Altri contratti attivi:</p>
                      <div className="flex flex-wrap gap-1">
                        {activeContracts.filter(c => c.id !== primaryContract.id).map(contract => (
                          <Button
                            key={contract.id}
                            variant={selectedContractId === contract.id ? "default" : "outline"}
                            size="sm"
                            className="h-6 text-[10px] px-2"
                            onClick={() => onContractSelect?.(contract.id)}
                          >
                            {contract.contract_number}
                          </Button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Warranty Info */}
              {billingClass === 'warranty' && warrantyInfo && (
                <div className="mt-2 space-y-1.5">
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <Clock className="h-3 w-3" />
                    Scade: {format(warrantyInfo.endDate, "dd MMM yyyy", { locale: it })}
                    {warrantyInfo.daysRemaining <= 30 && (
                      <Badge variant="outline" className="text-[10px] h-4 border-amber-500 text-amber-600">
                        {warrantyInfo.daysRemaining}g
                      </Badge>
                    )}
                  </div>
                  {warrantyInfo.notes && (
                    <p className="text-xs text-muted-foreground">
                      <CheckCircle2 className="h-3 w-3 inline mr-1 text-green-500" />
                      {warrantyInfo.notes}
                    </p>
                  )}
                </div>
              )}

              {/* Billable Info */}
              {billingClass === 'billable' && (
                <div className="mt-2 space-y-1.5">
                  <div className="flex items-center gap-2 text-xs text-amber-600">
                    <AlertTriangle className="h-3 w-3" />
                    Intervento a pagamento
                  </div>
                  <div className="text-[10px] text-muted-foreground bg-muted/50 rounded p-2 space-y-0.5">
                    <p>Stima indicativa costi:</p>
                    <div className="grid grid-cols-2 gap-x-4">
                      <span>Diritto di chiamata:</span>
                      <span className="font-medium">€{estimatedCost.callFee}</span>
                      <span>Tariffa oraria:</span>
                      <span className="font-medium">€{estimatedCost.hourlyRate}/h</span>
                      <span>Costo km:</span>
                      <span className="font-medium">€{estimatedCost.kmRate}/km</span>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </CardContent>
      </Card>
    );
  }

  // Full version
  return (
    <Card className={cn(
      "border-2",
      billingClass === 'contract' && "border-green-500/30",
      billingClass === 'warranty' && "border-blue-500/30",
      billingClass === 'billable' && "border-amber-500/30"
    )}>
      <CardContent className="p-6">
        <div className="flex items-center gap-4 mb-4">
          <div className={cn(
            "p-3 rounded-xl",
            billingClass === 'contract' && "bg-green-500/10 text-green-600",
            billingClass === 'warranty' && "bg-blue-500/10 text-blue-600",
            billingClass === 'billable' && "bg-amber-500/10 text-amber-600"
          )}>
            {billingClass === 'contract' && <FileText className="h-6 w-6" />}
            {billingClass === 'warranty' && <Shield className="h-6 w-6" />}
            {billingClass === 'billable' && <CreditCard className="h-6 w-6" />}
          </div>
          
          <div>
            <h3 className="font-semibold text-lg">
              {billingClass === 'contract' && 'Coperto da Contratto'}
              {billingClass === 'warranty' && 'Coperto da Garanzia'}
              {billingClass === 'billable' && 'Intervento a Pagamento'}
            </h3>
            <p className="text-sm text-muted-foreground">
              {billingClass === 'contract' && `${activeContracts.length} contratt${activeContracts.length === 1 ? 'o' : 'i'} attiv${activeContracts.length === 1 ? 'o' : 'i'}`}
              {billingClass === 'warranty' && warrantyInfo?.type}
              {billingClass === 'billable' && 'Sarà necessario un preventivo'}
            </p>
          </div>
        </div>

        <Separator className="my-4" />

        {/* Contract Details */}
        {billingClass === 'contract' && primaryContract && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <p className="text-xs text-muted-foreground">Contratto</p>
                <p className="font-medium">{primaryContract.contract_number}</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Tipo</p>
                <p className="font-medium">{getContractTypeLabel(primaryContract.contract_type)}</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Scadenza</p>
                <div className="flex items-center gap-2">
                  <p className="font-medium">
                    {format(new Date(primaryContract.end_date), "dd MMMM yyyy", { locale: it })}
                  </p>
                  {contractExpiryInfo?.isExpiring && (
                    <Badge variant="outline" className="border-amber-500 text-amber-600">
                      <AlertTriangle className="h-3 w-3 mr-1" />
                      {contractExpiryInfo.daysRemaining} giorni
                    </Badge>
                  )}
                </div>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">SLA</p>
                <p className="font-medium">{primaryContract.sla || 'Non definito'}</p>
              </div>
            </div>

            <div>
              <p className="text-xs text-muted-foreground mb-2">Incluso nel contratto</p>
              <div className="flex flex-wrap gap-2">
                {primaryContract.toner_included && (
                  <Badge className="gap-1 bg-green-100 text-green-700 hover:bg-green-100">
                    <Palette className="h-3 w-3" /> Toner incluso
                  </Badge>
                )}
                {primaryContract.assistance_included && (
                  <Badge className="gap-1 bg-green-100 text-green-700 hover:bg-green-100">
                    <Wrench className="h-3 w-3" /> Assistenza inclusa
                  </Badge>
                )}
                {primaryContract.parts_included && (
                  <Badge className="gap-1 bg-green-100 text-green-700 hover:bg-green-100">
                    <Package className="h-3 w-3" /> Ricambi inclusi
                  </Badge>
                )}
                {!primaryContract.toner_included && !primaryContract.assistance_included && !primaryContract.parts_included && (
                  <span className="text-sm text-muted-foreground">Nessun servizio incluso</span>
                )}
              </div>
            </div>

            {primaryContract.contract_type === 'carnet_ore' && (
              <div className="bg-primary/5 rounded-lg p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-sm">Ore rimanenti</span>
                  <span className="text-lg font-bold text-primary">
                    {primaryContract.carnet_hours_remaining || 0}h
                  </span>
                </div>
                <div className="text-xs text-muted-foreground">
                  su {primaryContract.carnet_hours || 0}h totali
                </div>
                <div className="text-xs text-muted-foreground border-t pt-2 mt-1">
                  <strong>Diritto di chiamata:</strong> Napoli e prov. esente / Fuori prov. 1 min/km (A + ½R)
                </div>
              </div>
            )}

            <Button variant="outline" asChild className="w-full">
              <Link to={`/contratti/${primaryContract.id}`}>
                <FileText className="h-4 w-4 mr-2" />
                Apri contratto
                <ExternalLink className="h-4 w-4 ml-auto" />
              </Link>
            </Button>
          </div>
        )}

        {/* Warranty Details */}
        {billingClass === 'warranty' && warrantyInfo && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <p className="text-xs text-muted-foreground">Tipo garanzia</p>
                <p className="font-medium">{warrantyInfo.type}</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Scadenza</p>
                <div className="flex items-center gap-2">
                  <p className="font-medium">
                    {format(warrantyInfo.endDate, "dd MMMM yyyy", { locale: it })}
                  </p>
                  {warrantyInfo.daysRemaining <= 30 && (
                    <Badge variant="outline" className="border-amber-500 text-amber-600">
                      {warrantyInfo.daysRemaining} giorni
                    </Badge>
                  )}
                </div>
              </div>
            </div>

            {warrantyInfo.notes && (
              <div>
                <p className="text-xs text-muted-foreground mb-1">Cosa è incluso</p>
                <p className="text-sm bg-blue-50 dark:bg-blue-950/30 p-3 rounded-lg">
                  {warrantyInfo.notes}
                </p>
              </div>
            )}
          </div>
        )}

        {/* Billable Details */}
        {billingClass === 'billable' && (
          <div className="space-y-4">
            <div className="bg-amber-50 dark:bg-amber-950/30 p-4 rounded-lg">
              <div className="flex items-start gap-3">
                <AlertTriangle className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <p className="font-medium text-amber-800 dark:text-amber-200">
                    Nessun contratto o garanzia attivi
                  </p>
                  <p className="text-sm text-amber-700 dark:text-amber-300 mt-1">
                    L'intervento sarà fatturato secondo il listino prezzi del cliente.
                  </p>
                </div>
              </div>
            </div>

            <div>
              <p className="text-xs text-muted-foreground mb-2">Stima costi indicativi</p>
              <div className="grid grid-cols-3 gap-3">
                <div className="text-center p-3 bg-muted/50 rounded-lg">
                  <p className="text-lg font-bold">€{estimatedCost.callFee}</p>
                  <p className="text-[10px] text-muted-foreground">Dir. chiamata</p>
                </div>
                <div className="text-center p-3 bg-muted/50 rounded-lg">
                  <p className="text-lg font-bold">€{estimatedCost.hourlyRate}/h</p>
                  <p className="text-[10px] text-muted-foreground">Manodopera</p>
                </div>
                <div className="text-center p-3 bg-muted/50 rounded-lg">
                  <p className="text-lg font-bold">€{estimatedCost.kmRate}/km</p>
                  <p className="text-[10px] text-muted-foreground">Trasferta</p>
                </div>
              </div>
              <p className="text-[10px] text-muted-foreground text-center mt-2">
                {estimatedCost.note}
              </p>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
