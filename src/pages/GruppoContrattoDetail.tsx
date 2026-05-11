import { useParams, useNavigate } from "react-router-dom";
import { useContractGroup, useContractsByGroup, useUpdateContractGroup } from "@/hooks/useContractGroups";
import { useQueries } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { ContractCostAnalytics } from "@/hooks/useContractCostAnalytics";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Separator } from "@/components/ui/separator";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  ArrowLeft, Package, Euro, Calendar, FileText, Landmark, TrendingUp, TrendingDown,
  Monitor, Printer, Shield, Cpu, ChevronRight, BarChart3, AlertTriangle, Wrench, Pencil, Check, X, Save
} from "lucide-react";
import { format } from "date-fns";
import { it } from "date-fns/locale";
import { cn } from "@/lib/utils";
import { useState, useEffect, useCallback } from "react";
import { toast } from "sonner";

// Inline editable field
function EditableField({ label, value, onSave, type = "text", suffix, options }: {
  label: string;
  value: string | number | null;
  onSave: (val: string) => void;
  type?: "text" | "number" | "date" | "select" | "textarea";
  suffix?: string;
  options?: { value: string; label: string }[];
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(String(value ?? ""));

  useEffect(() => { setDraft(String(value ?? "")); }, [value]);

  const save = () => {
    onSave(draft);
    setEditing(false);
  };
  const cancel = () => { setDraft(String(value ?? "")); setEditing(false); };

  if (!editing) {
    return (
      <div className="group cursor-pointer" onClick={() => setEditing(true)}>
        <p className="text-muted-foreground text-xs">{label}</p>
        <div className="flex items-center gap-1">
          <p className="font-semibold">
            {type === "date" && value ? format(new Date(value as string), "dd/MM/yyyy", { locale: it }) :
              type === "number" ? `${Number(value || 0).toLocaleString("it-IT", { minimumFractionDigits: 2 })}${suffix ? ` ${suffix}` : ""}` :
                type === "select" ? (options?.find(o => o.value === value)?.label || value || "-") :
                  (value || "-")}
          </p>
          <Pencil className="h-3 w-3 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
        </div>
      </div>
    );
  }

  if (type === "select" && options) {
    return (
      <div>
        <p className="text-muted-foreground text-xs mb-1">{label}</p>
        <div className="flex items-center gap-1">
          <Select value={draft} onValueChange={(v) => { setDraft(v); }}>
            <SelectTrigger className="h-8 text-sm w-40">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {options.map(o => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
            </SelectContent>
          </Select>
          <Button size="icon" variant="ghost" className="h-7 w-7" onClick={save}><Check className="h-3 w-3" /></Button>
          <Button size="icon" variant="ghost" className="h-7 w-7" onClick={cancel}><X className="h-3 w-3" /></Button>
        </div>
      </div>
    );
  }

  if (type === "textarea") {
    return (
      <div>
        <p className="text-muted-foreground text-xs mb-1">{label}</p>
        <Textarea value={draft} onChange={e => setDraft(e.target.value)} className="text-sm min-h-[60px]" autoFocus />
        <div className="flex gap-1 mt-1">
          <Button size="sm" variant="outline" className="h-7 text-xs" onClick={save}><Check className="h-3 w-3 mr-1" />Salva</Button>
          <Button size="sm" variant="ghost" className="h-7 text-xs" onClick={cancel}><X className="h-3 w-3 mr-1" />Annulla</Button>
        </div>
      </div>
    );
  }

  return (
    <div>
      <p className="text-muted-foreground text-xs mb-1">{label}</p>
      <div className="flex items-center gap-1">
        <Input
          type={type === "number" ? "number" : type === "date" ? "date" : "text"}
          value={draft}
          onChange={e => setDraft(e.target.value)}
          className="h-8 text-sm w-40"
          step={type === "number" ? "0.01" : undefined}
          autoFocus
          onKeyDown={e => { if (e.key === "Enter") save(); if (e.key === "Escape") cancel(); }}
        />
        {suffix && <span className="text-xs text-muted-foreground">{suffix}</span>}
        <Button size="icon" variant="ghost" className="h-7 w-7" onClick={save}><Check className="h-3 w-3" /></Button>
        <Button size="icon" variant="ghost" className="h-7 w-7" onClick={cancel}><X className="h-3 w-3" /></Button>
      </div>
    </div>
  );
}

function KpiCard({ label, value, icon: Icon, variant, suffix }: {
  label: string; value: string | number; icon: React.ElementType; variant?: "default" | "success" | "danger" | "warning"; suffix?: string;
}) {
  const colorMap = { default: "text-foreground", success: "text-green-600", danger: "text-destructive", warning: "text-yellow-600" };
  return (
    <Card>
      <CardContent className="pt-4 pb-3 px-4">
        <div className="flex items-center gap-2 mb-1">
          <Icon className="h-4 w-4 text-muted-foreground" />
          <span className="text-xs text-muted-foreground">{label}</span>
        </div>
        <p className={cn("text-lg font-bold", colorMap[variant || "default"])}>
          {typeof value === "number" ? value.toLocaleString("it-IT", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : value}
          {suffix && <span className="text-sm font-normal text-muted-foreground ml-1">{suffix}</span>}
        </p>
      </CardContent>
    </Card>
  );
}

const categoryIcons: Record<string, React.ElementType> = {
  multifunzione: Printer, stampante: Printer, firewall: Shield, pc: Monitor, notebook: Monitor, all_in_one: Monitor, server: Cpu,
};

const contractTypeLabels: Record<string, string> = {
  noleggio_diretto: "Noleggio Diretto", noleggio_finanziato: "Noleggio Finanziato",
  assistenza_stampante: "Assistenza Stampante", assistenza_firewall: "Assistenza Firewall",
  assistenza_pc: "Assistenza PC", carnet_ore: "Carnet Ore",
};

export default function GruppoContrattoDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { data: group, isLoading: groupLoading } = useContractGroup(id);
  const { data: contracts = [], isLoading: contractsLoading } = useContractsByGroup(id);
  const updateGroup = useUpdateContractGroup();

  const contractIds = contracts.map((c: any) => c.id);

  const handleUpdate = useCallback((field: string, value: string) => {
    if (!group) return;
    const numericFields = ["total_monthly_fee", "bank_received_amount", "duration_months", "top_up"];
    const parsed = numericFields.includes(field) ? Number(value) || 0 : value || null;

    // Auto-calculate end_date when duration_months or start_date changes
    const updates: Record<string, any> = { [field]: parsed };
    if (field === "duration_months" && group.start_date) {
      const start = new Date(group.start_date);
      start.setMonth(start.getMonth() + (Number(value) || 0));
      updates.end_date = start.toISOString().split("T")[0];
    }
    if (field === "start_date" && value && group.duration_months) {
      const start = new Date(value);
      start.setMonth(start.getMonth() + group.duration_months);
      updates.end_date = start.toISOString().split("T")[0];
    }

    updateGroup.mutate(
      { id: group.id, ...updates } as any,
      { onSuccess: () => toast.success("Aggiornato"), onError: (e) => toast.error("Errore: " + e.message) }
    );
  }, [group, updateGroup]);

  if (groupLoading) {
    return (
      <div className="container mx-auto py-6 space-y-6">
        <Skeleton className="h-10 w-64" />
        <div className="grid gap-4 md:grid-cols-4"><Skeleton className="h-24" /><Skeleton className="h-24" /><Skeleton className="h-24" /><Skeleton className="h-24" /></div>
        <Skeleton className="h-64" />
      </div>
    );
  }

  if (!group) {
    return (
      <div className="container mx-auto py-6">
        <p className="text-muted-foreground">Gruppo contratto non trovato.</p>
        <Button variant="outline" onClick={() => navigate("/gruppi-contratto")} className="mt-4">
          <ArrowLeft className="h-4 w-4 mr-2" /> Torna ai gruppi
        </Button>
      </div>
    );
  }

  const usedFee = contracts.reduce((sum: number, c: any) => sum + (c.group_fee_share || 0), 0);
  const remaining = group.total_monthly_fee - usedFee;
  const activeContracts = contracts.filter((c: any) => c.status === "attivo").length;
  const machines = contracts.filter((c: any) => c.machine).map((c: any) => c.machine);

  return (
    <div className="container mx-auto py-6 space-y-6">
      {/* Header */}
      <div className="flex items-start gap-4">
        <Button variant="ghost" size="icon" onClick={() => navigate("/gruppi-contratto")}>
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <div className="flex-1">
          <div className="flex items-center gap-3 flex-wrap">
            <Package className="h-6 w-6 text-primary" />
            {group.group_number && (
              <Badge variant="outline" className="font-mono text-sm">{group.group_number}</Badge>
            )}
            <EditableField label="" value={group.group_name} onSave={v => handleUpdate("group_name", v)} />
            <Badge variant={group.financing_type === "finanziato" ? "default" : "secondary"}>
              {group.financing_type === "finanziato" ? "Finanziato" : "Diretto"}
            </Badge>
          </div>
        </div>
      </div>

      {/* KPI principali */}
      <div className="grid gap-3 grid-cols-2 md:grid-cols-4">
        <KpiCard label="Canone Totale" value={group.total_monthly_fee} icon={Euro} suffix="€/mese" />
        <KpiCard label="Quota Assegnata" value={usedFee} icon={BarChart3} suffix="€/mese" />
        <KpiCard label="Quota Disponibile" value={remaining} icon={remaining < 0 ? AlertTriangle : TrendingUp} variant={remaining < 0 ? "danger" : remaining === 0 ? "default" : "success"} suffix="€/mese" />
        <KpiCard label="Contratti Attivi" value={`${activeContracts}/${contracts.length}`} icon={FileText} />
      </div>

      {/* Informazioni Gruppo - Editabili */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <Pencil className="h-4 w-4" />
            Informazioni Gruppo
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 grid-cols-2 md:grid-cols-4 text-sm">
            <EditableField label="Canone Mensile Totale" value={group.total_monthly_fee} onSave={v => handleUpdate("total_monthly_fee", v)} type="number" suffix="€" />
            <EditableField label="Tipo Finanziamento" value={group.financing_type} onSave={v => handleUpdate("financing_type", v)} type="select" options={[{ value: "diretto", label: "Diretto" }, { value: "finanziato", label: "Finanziato" }]} />
            <EditableField label="Durata (mesi)" value={group.duration_months} onSave={v => handleUpdate("duration_months", v)} type="number" />
            <EditableField label="Tipo Fatturazione" value={group.billing_type} onSave={v => handleUpdate("billing_type", v)} type="select" options={[{ value: "mensile", label: "Mensile" }, { value: "trimestrale", label: "Trimestrale" }, { value: "semestrale", label: "Semestrale" }, { value: "annuale", label: "Annuale" }]} />
            <EditableField label="Termini Pagamento" value={group.payment_terms} onSave={v => handleUpdate("payment_terms", v)} type="text" />
            <EditableField label="Data Inizio" value={group.start_date} onSave={v => handleUpdate("start_date", v)} type="date" />
            <EditableField label="Data Fine" value={group.end_date} onSave={v => handleUpdate("end_date", v)} type="date" />
            <EditableField label="Top-Up" value={group.top_up || 0} onSave={v => handleUpdate("top_up", v)} type="number" suffix="€" />
          </div>
        </CardContent>
      </Card>

      {/* Dettagli Finanziamento */}
      {group.financing_type === "finanziato" && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <Landmark className="h-4 w-4" />
              Dettagli Finanziamento
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid gap-4 grid-cols-2 md:grid-cols-3 text-sm">
              <EditableField label="Importo Banca" value={group.bank_received_amount} onSave={v => handleUpdate("bank_received_amount", v)} type="number" suffix="€" />
              <EditableField label="Pratica Banca" value={group.bank_practice_number} onSave={v => handleUpdate("bank_practice_number", v)} type="text" />
            </div>
          </CardContent>
        </Card>
      )}

      {/* Note - Editabili */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Note</CardTitle>
        </CardHeader>
        <CardContent>
          <EditableField label="" value={group.notes} onSave={v => handleUpdate("notes", v)} type="textarea" />
        </CardContent>
      </Card>

      {/* Contratti collegati */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <FileText className="h-4 w-4" />
            Contratti nel Bundle ({contracts.length})
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {contractsLoading ? (
            <div className="p-6"><Skeleton className="h-32" /></div>
          ) : contracts.length === 0 ? (
            <p className="p-6 text-sm text-muted-foreground">Nessun contratto associato a questo gruppo.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Contratto</TableHead>
                  <TableHead>Tipo</TableHead>
                  <TableHead>Dispositivo</TableHead>
                  <TableHead className="text-right">Quota Canone</TableHead>
                  <TableHead>Stato</TableHead>
                  <TableHead className="w-10"></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {contracts.map((c: any) => (
                  <TableRow key={c.id} className="cursor-pointer hover:bg-muted/50" onClick={() => navigate(`/contratti/${c.id}`)}>
                    <TableCell className="font-medium">{c.contract_number}</TableCell>
                    <TableCell><span className="text-sm">{contractTypeLabels[c.contract_type] || c.contract_type}</span></TableCell>
                    <TableCell>
                      {c.machine ? (
                        <div className="flex items-center gap-2">
                          {(() => { const Icon = categoryIcons[c.machine.category] || Monitor; return <Icon className="h-4 w-4 text-muted-foreground" />; })()}
                          <span className="text-sm">{c.machine.brand} {c.machine.model}</span>
                          <span className="text-xs text-muted-foreground">({c.machine.serial_number})</span>
                        </div>
                      ) : <span className="text-xs text-muted-foreground">-</span>}
                    </TableCell>
                    <TableCell className="text-right font-mono">{(c.group_fee_share || 0).toLocaleString("it-IT", { minimumFractionDigits: 2 })} €</TableCell>
                    <TableCell><Badge variant={c.status === "attivo" ? "default" : "secondary"} className="text-xs">{c.status}</Badge></TableCell>
                    <TableCell><ChevronRight className="h-4 w-4 text-muted-foreground" /></TableCell>
                  </TableRow>
                ))}
                <TableRow className="bg-muted/30 font-semibold">
                  <TableCell colSpan={3} className="text-right">Totale Quote Assegnate</TableCell>
                  <TableCell className="text-right font-mono">{usedFee.toLocaleString("it-IT", { minimumFractionDigits: 2 })} €</TableCell>
                  <TableCell colSpan={2}></TableCell>
                </TableRow>
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Dispositivi inclusi */}
      {machines.length > 0 && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <Monitor className="h-4 w-4" />
              Dispositivi Inclusi ({machines.length})
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Tipo</TableHead>
                  <TableHead>Marca / Modello</TableHead>
                  <TableHead>Numero di Serie</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {machines.map((m: any) => {
                  const Icon = categoryIcons[m.category] || Monitor;
                  return (
                    <TableRow key={m.id} className="cursor-pointer hover:bg-muted/50" onClick={() => navigate(`/macchine/${m.id}`)}>
                      <TableCell><div className="flex items-center gap-2"><Icon className="h-4 w-4 text-muted-foreground" /><span className="capitalize text-sm">{m.category || "-"}</span></div></TableCell>
                      <TableCell className="font-medium">{m.brand} {m.model}</TableCell>
                      <TableCell className="font-mono text-sm">{m.serial_number}</TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      {/* Analytics aggregate */}
      <GroupAnalyticsSection contractIds={contractIds} totalMonthlyFee={group.total_monthly_fee} groupTopUp={group.top_up || 0} financingType={group.financing_type} bankReceivedAmount={group.bank_received_amount || 0} />
    </div>
  );
}

function GroupAnalyticsSection({ contractIds, totalMonthlyFee, groupTopUp, financingType, bankReceivedAmount }: { contractIds: string[]; totalMonthlyFee: number; groupTopUp: number; financingType: string | null; bankReceivedAmount: number }) {
  const analyticsQueries = useQueries({
    queries: contractIds.map(id => ({
      queryKey: ['contract-cost-analytics', id],
      queryFn: async () => {
        const { data, error } = await supabase.rpc('get_contract_cost_analytics', { p_contract_id: id });
        if (error) throw error;
        return data as unknown as ContractCostAnalytics;
      },
    })),
  });
  const isLoading = analyticsQueries.some(q => q.isLoading);
  const allAnalytics = analyticsQueries.map(q => q.data).filter(Boolean) as ContractCostAnalytics[];

  if (contractIds.length === 0) return null;

  if (isLoading) {
    return (
      <Card>
        <CardHeader className="pb-3"><CardTitle className="text-base flex items-center gap-2"><BarChart3 className="h-4 w-4" /> Analisi Economica Aggregata</CardTitle></CardHeader>
        <CardContent><Skeleton className="h-32" /></CardContent>
      </Card>
    );
  }

  const rawRevenue = allAnalytics.reduce((s, a) => s + (a?.revenue || 0), 0);
  // Per i finanziati, il ricavo reale è l'importo banca
  const revenue = financingType === "finanziato" && bankReceivedAmount > 0 ? bankReceivedAmount : rawRevenue;

  const totals = {
    interventionCost: allAnalytics.reduce((s, a) => s + (a?.total_intervention_cost || 0), 0),
    ddtCost: allAnalytics.reduce((s, a) => s + (a?.total_ddt_cost || 0), 0),
    machineCost: allAnalytics.reduce((s, a) => s + (a?.total_machine_cost || 0), 0),
    topUp: allAnalytics.reduce((s, a) => s + (a?.total_top_up || 0), 0) + groupTopUp,
    totalCosts: allAnalytics.reduce((s, a) => s + (a?.total_costs || 0), 0) + groupTopUp,
    revenue,
    margin: revenue - (allAnalytics.reduce((s, a) => s + (a?.total_costs || 0), 0) + groupTopUp),
    interventionCount: allAnalytics.reduce((s, a) => s + (a?.intervention_count || 0), 0),
  };

  const marginPercent = totals.revenue > 0 ? (totals.margin / totals.revenue) * 100 : 0;

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base flex items-center gap-2"><BarChart3 className="h-4 w-4" /> Analisi Economica Aggregata</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-3 grid-cols-2 md:grid-cols-4">
          <KpiCard label="Ricavi Totali" value={totals.revenue} icon={Euro} suffix="€" variant="default" />
          <KpiCard label="Costi Totali" value={totals.totalCosts} icon={Wrench} suffix="€" variant="danger" />
          <KpiCard label="Margine" value={totals.margin} icon={totals.margin >= 0 ? TrendingUp : TrendingDown} suffix={`€ (${marginPercent.toFixed(1)}%)`} variant={totals.margin >= 0 ? "success" : "danger"} />
          <KpiCard label="Interventi" value={totals.interventionCount.toString()} icon={Wrench} />
        </div>

        <Separator />

        <div className="grid gap-4 md:grid-cols-2">
          <div className="space-y-2 text-sm">
            <h4 className="font-semibold text-muted-foreground text-xs uppercase tracking-wide">Dettaglio Costi</h4>
            <div className="flex justify-between"><span className="text-muted-foreground">Costo Interventi</span><span className="font-mono">{totals.interventionCost.toLocaleString("it-IT", { minimumFractionDigits: 2 })} €</span></div>
            <div className="flex justify-between"><span className="text-muted-foreground">Costo DDT / Materiali</span><span className="font-mono">{totals.ddtCost.toLocaleString("it-IT", { minimumFractionDigits: 2 })} €</span></div>
            <div className="flex justify-between"><span className="text-muted-foreground">Costo Macchine</span><span className="font-mono">{totals.machineCost.toLocaleString("it-IT", { minimumFractionDigits: 2 })} €</span></div>
            {totals.topUp > 0 && (
              <div className="flex justify-between"><span className="text-muted-foreground">Top-Up (Contratti + Gruppo)</span><span className="font-mono">{totals.topUp.toLocaleString("it-IT", { minimumFractionDigits: 2 })} €</span></div>
            )}
            <Separator />
            <div className="flex justify-between font-semibold"><span>Totale Costi</span><span className="font-mono">{totals.totalCosts.toLocaleString("it-IT", { minimumFractionDigits: 2 })} €</span></div>
          </div>

          <div className="space-y-2 text-sm">
            <h4 className="font-semibold text-muted-foreground text-xs uppercase tracking-wide">Riepilogo per Contratto</h4>
            {allAnalytics.map((a, i) => {
              const contract = contractIds[i];
              const contractData = analyticsQueries[i]?.data;
              return (
                <div key={contract} className="flex justify-between">
                  <span className="text-muted-foreground truncate max-w-[200px]">Contratto {i + 1}</span>
                  <span className={cn("font-mono", (contractData?.margin || 0) >= 0 ? "text-green-600" : "text-destructive")}>
                    {(contractData?.margin || 0).toLocaleString("it-IT", { minimumFractionDigits: 2 })} €
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
