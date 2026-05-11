import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { AlertTriangle, CheckCircle, TrendingUp, TrendingDown, Euro, BarChart3, Package } from "lucide-react";
import { useContractGroup, useContractsByGroup } from "@/hooks/useContractGroups";
import { useContractGroupAnalytics } from "@/hooks/useContractGroupAnalytics";
import { Skeleton } from "@/components/ui/skeleton";
import { useNavigate } from "react-router-dom";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from "recharts";

const typeLabels: Record<string, string> = {
  noleggio: "Noleggio",
  noleggio_finanziato: "Noleggio Finanziato",
  noleggio_diretto: "Noleggio Diretto",
  carnet_ore: "Carnet Ore",
  full_service: "Full Service",
  pay_per_copy: "Pay per Copy",
  assistenza: "Assistenza",
  noleggio_computer: "Noleggio Computer",
  assistenza_firewall: "Assistenza Firewall",
};

interface Props {
  contractGroupId: string;
  currentContractId: string;
}

export function ContractGroupTab({ contractGroupId, currentContractId }: Props) {
  const navigate = useNavigate();
  const { data: group, isLoading: groupLoading } = useContractGroup(contractGroupId);
  const { data: analytics, isLoading: analyticsLoading } = useContractGroupAnalytics(contractGroupId);
  const { data: contracts = [], isLoading: contractsLoading } = useContractsByGroup(contractGroupId);

  if (groupLoading || analyticsLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-32 w-full" />
        <Skeleton className="h-48 w-full" />
      </div>
    );
  }

  if (!group) return <p className="text-muted-foreground">Gruppo non trovato.</p>;

  const marginColor = analytics && analytics.margin >= 0 ? "text-emerald-600" : "text-red-600";
  const marginIcon = analytics && analytics.margin >= 0 ? TrendingUp : TrendingDown;
  const MarginIcon = marginIcon;

  return (
    <div className="space-y-6">
      {/* Group Info */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <Package className="h-5 w-5" />
            {group.group_name}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
            <div>
              <p className="text-muted-foreground">Canone Totale</p>
              <p className="font-semibold text-lg">€ {group.total_monthly_fee.toFixed(2)}/mese</p>
            </div>
            <div>
              <p className="text-muted-foreground">Tipo Finanziamento</p>
              <p className="font-medium capitalize">{group.financing_type || "Diretto"}</p>
            </div>
            {group.bank_practice_number && (
              <div>
                <p className="text-muted-foreground">Pratica Banca</p>
                <p className="font-medium">{group.bank_practice_number}</p>
              </div>
            )}
            {group.bank_received_amount > 0 && (
              <div>
                <p className="text-muted-foreground">Importo Banca</p>
                <p className="font-semibold">€ {group.bank_received_amount.toFixed(2)}</p>
              </div>
            )}
          </div>

          {/* Fee share balance warning */}
          {analytics && !analytics.fee_share_balanced && (
            <div className="mt-4 p-3 bg-amber-500/10 border border-amber-500/20 rounded-lg flex items-center gap-2 text-sm text-amber-700">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>
                La somma delle quote (€ {analytics.fee_share_sum.toFixed(2)}) non corrisponde al canone totale del bundle (€ {group.total_monthly_fee.toFixed(2)}).
              </span>
            </div>
          )}
          {analytics && analytics.fee_share_balanced && (
            <div className="mt-4 p-3 bg-emerald-500/10 border border-emerald-500/20 rounded-lg flex items-center gap-2 text-sm text-emerald-700">
              <CheckCircle className="h-4 w-4 shrink-0" />
              Quote correttamente bilanciate.
            </div>
          )}
        </CardContent>
      </Card>

      {/* KPI Aggregati */}
      {analytics && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <Card>
            <CardContent className="p-4">
              <p className="text-xs text-muted-foreground mb-1">Ricavo Bundle</p>
              <p className="text-lg font-bold">€ {analytics.revenue.toFixed(2)}</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <p className="text-xs text-muted-foreground mb-1">Costi Totali</p>
              <p className="text-lg font-bold">€ {analytics.total_costs.toFixed(2)}</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <p className="text-xs text-muted-foreground mb-1">Margine</p>
              <p className={`text-lg font-bold flex items-center gap-1 ${marginColor}`}>
                <MarginIcon className="h-4 w-4" />
                € {analytics.margin.toFixed(2)}
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <p className="text-xs text-muted-foreground mb-1">Margine %</p>
              <p className={`text-lg font-bold ${marginColor}`}>
                {analytics.margin_percent.toFixed(1)}%
              </p>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Proiezioni */}
      {analytics && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm flex items-center gap-2">
              <BarChart3 className="h-4 w-4" />
              Proiezioni a Fine Contratto
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
              <div>
                <p className="text-muted-foreground">Valore Contratto</p>
                <p className="font-semibold">€ {analytics.contract_value.toFixed(2)}</p>
              </div>
              <div>
                <p className="text-muted-foreground">Costo Proiettato</p>
                <p className="font-semibold">€ {analytics.projected_end_cost.toFixed(2)}</p>
              </div>
              <div>
                <p className="text-muted-foreground">Margine Proiettato</p>
                <p className={`font-semibold ${analytics.projected_end_margin >= 0 ? 'text-emerald-600' : 'text-red-600'}`}>
                  € {analytics.projected_end_margin.toFixed(2)}
                </p>
              </div>
              <div>
                <p className="text-muted-foreground">Interventi Totali</p>
                <p className="font-semibold">{analytics.total_interventions}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Grafico Costi Mensili */}
      {analytics?.monthly_costs && analytics.monthly_costs.length > 0 && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm">Costi Mensili Aggregati</CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={250}>
              <BarChart data={analytics.monthly_costs}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip formatter={(v: number) => `€ ${v.toFixed(2)}`} />
                <Legend />
                <Bar dataKey="intervention_cost" name="Interventi" fill="hsl(var(--primary))" stackId="a" />
                <Bar dataKey="ddt_cost" name="DDT" fill="hsl(var(--muted-foreground))" stackId="a" />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      )}

      {/* Contratti del Gruppo */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm">Contratti nel Bundle ({contracts.length})</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="divide-y">
            {contracts.map((c: any) => (
              <div
                key={c.id}
                className={`py-3 flex items-center justify-between cursor-pointer hover:bg-muted/50 px-2 rounded ${c.id === currentContractId ? 'bg-primary/5 border-l-2 border-primary' : ''}`}
                onClick={() => c.id !== currentContractId && navigate(`/contratti/${c.id}`)}
              >
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium">{c.contract_number}</p>
                  <p className="text-xs text-muted-foreground">{typeLabels[c.contract_type] || c.contract_type}</p>
                </div>
                <div className="text-right flex items-center gap-3">
                  <div>
                    <p className="text-sm font-semibold">
                      € {(c.group_fee_share ?? c.monthly_fee ?? 0).toFixed(2)}/mese
                    </p>
                    <p className="text-xs text-muted-foreground">Quota bundle</p>
                  </div>
                  <Badge variant="outline" className="text-xs">
                    {c.status}
                  </Badge>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
