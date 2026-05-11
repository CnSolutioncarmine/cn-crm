import { useState, useMemo, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuthContext } from "@/contexts/AuthContext";
import { useCompanyContext } from "@/contexts/CompanyContext";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Target, Trophy, TrendingUp, Medal, Plus, Trash2, Award, ChevronLeft, ChevronRight, FileText, ScrollText, Pencil, DollarSign, Percent, Calculator } from "lucide-react";
import { format } from "date-fns";
import {
  useSalesTargets,
  useUpsertSalesTarget,
  useDeleteSalesTarget,
  useSalesPrizes,
  useUpsertSalesPrize,
  useDeleteSalesPrize,
  useSalesCommissionsLog,
  useAgentRevenue,
  useCommercialEmployees,
  useAgentContracts,
  useAgentSalesDocuments,
  useSalesCommissionRules,
  useUpsertCommissionRule,
  useDeleteCommissionRule,
  QUARTERS,
  QuarterKey,
  getQuarterDates,
  getCurrentQuarter,
} from "@/hooks/useSalesTargets";
import { CostManagementSection } from "@/components/vendite/CostManagementSection";

const fmt = (n: number) => new Intl.NumberFormat("it-IT", { style: "currency", currency: "EUR" }).format(n);

// ─── Quarter Target Grid (Manager) ────────────────────────────

function QuarterTargetForm() {
  const { data: employees } = useCommercialEmployees();
  const { data: targets } = useSalesTargets("trimestrale");
  const upsertTarget = useUpsertSalesTarget();
  const deleteTarget = useDeleteSalesTarget();

  const [year, setYear] = useState(new Date().getFullYear());
  const [selectedEmployee, setSelectedEmployee] = useState("");
  const [amounts, setAmounts] = useState<Record<QuarterKey, string>>({ Q1: "", Q2: "", Q3: "", Q4: "" });

  // Pre-fill amounts when employee or year changes
  const existingForEmployee = useMemo(() => {
    if (!selectedEmployee || !targets) return {};
    const map: Record<string, { id: string; amount: number }> = {};
    targets.forEach(t => {
      if (t.employee_id !== selectedEmployee) return;
      const startYear = new Date(t.period_start).getFullYear();
      if (startYear !== year) return;
      const startMonth = new Date(t.period_start).getMonth();
      const qKey = startMonth < 3 ? "Q1" : startMonth < 6 ? "Q2" : startMonth < 9 ? "Q3" : "Q4";
      map[qKey] = { id: t.id, amount: t.target_amount };
    });
    return map;
  }, [targets, selectedEmployee, year]);

  const handleLoadExisting = () => {
    const newAmounts: Record<QuarterKey, string> = { Q1: "", Q2: "", Q3: "", Q4: "" };
    QUARTERS.forEach(q => {
      const existing = existingForEmployee[q.key];
      if (existing) newAmounts[q.key] = existing.amount.toString();
    });
    setAmounts(newAmounts);
  };

  // Load on employee change
  const handleEmployeeChange = (empId: string) => {
    setSelectedEmployee(empId);
    setTimeout(() => {
      // Will load on next render via effect
    }, 0);
  };

  // Recalculate when existingForEmployee changes
  useMemo(() => {
    if (selectedEmployee) handleLoadExisting();
  }, [existingForEmployee]);

  const annualTotal = QUARTERS.reduce((sum, q) => sum + (parseFloat(amounts[q.key]) || 0), 0);

  // Smart distribution: Q3 (summer) gets less, Q1/Q4 get more
  // Weights: Q1=27%, Q2=26%, Q3=20%, Q4=27%
  const QUARTER_WEIGHTS: Record<QuarterKey, number> = { Q1: 0.27, Q2: 0.26, Q3: 0.20, Q4: 0.27 };
  const [annualInput, setAnnualInput] = useState("");

  const handleDistributeFromAnnual = () => {
    const total = parseFloat(annualInput);
    if (!total || total <= 0) return;
    const newAmounts: Record<QuarterKey, string> = { Q1: "", Q2: "", Q3: "", Q4: "" };
    QUARTERS.forEach(q => {
      newAmounts[q.key] = Math.round(total * QUARTER_WEIGHTS[q.key]).toString();
    });
    setAmounts(newAmounts);
  };

  const handleSaveAll = async () => {
    for (const q of QUARTERS) {
      const amount = parseFloat(amounts[q.key]);
      if (!amount || amount <= 0) continue;
      const dates = getQuarterDates(q.key, year);
      await upsertTarget.mutateAsync({
        employee_id: selectedEmployee,
        period_type: "trimestrale",
        period_start: dates.start,
        period_end: dates.end,
        target_amount: amount,
        notes: `Target ${q.key} ${year}`,
        created_by: null,
      });
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Target className="h-5 w-5" /> Target per Quarter
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Year selector */}
        <div className="flex items-center gap-3">
          <Label className="whitespace-nowrap">Anno:</Label>
          <div className="flex items-center gap-1">
            <Button variant="ghost" size="icon" onClick={() => setYear(y => y - 1)}>
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <span className="font-bold text-lg w-16 text-center">{year}</span>
            <Button variant="ghost" size="icon" onClick={() => setYear(y => y + 1)}>
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>

        {/* Employee selector */}
        <div>
          <Label>Commerciale</Label>
          <Select value={selectedEmployee} onValueChange={handleEmployeeChange}>
            <SelectTrigger><SelectValue placeholder="Seleziona commerciale..." /></SelectTrigger>
            <SelectContent>
              {(employees || []).map(e => (
                <SelectItem key={e.id} value={e.id}>{e.first_name} {e.last_name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Quarter grid */}
        {selectedEmployee && (
          <>
            {/* Smart annual distribution */}
            <div className="p-3 rounded-lg border border-dashed border-primary/30 bg-primary/5 space-y-2">
              <Label className="text-sm font-semibold">Distribuzione intelligente da target annuale</Label>
              <p className="text-xs text-muted-foreground">
                Inserisci il target annuale e distribuirà automaticamente: Q1 27%, Q2 26%, Q3 20% (estate), Q4 27%
              </p>
              <div className="flex gap-2">
                <Input
                  type="number"
                  placeholder="Target annuale €"
                  value={annualInput}
                  onChange={e => setAnnualInput(e.target.value)}
                  className="flex-1"
                />
                <Button variant="outline" onClick={handleDistributeFromAnnual} disabled={!annualInput}>
                  Distribuisci
                </Button>
              </div>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              {QUARTERS.map(q => (
                <div key={q.key} className="space-y-1">
                  <Label className="text-xs font-semibold">
                    {q.label} <span className="text-muted-foreground font-normal">({q.months})</span>
                    <span className="ml-1 text-muted-foreground font-normal">{Math.round(QUARTER_WEIGHTS[q.key] * 100)}%</span>
                  </Label>
                  <Input
                    type="number"
                    placeholder="€ 0"
                    value={amounts[q.key]}
                    onChange={e => setAmounts(a => ({ ...a, [q.key]: e.target.value }))}
                  />
                  {existingForEmployee[q.key] && (
                    <p className="text-xs text-muted-foreground">Attuale: {fmt(existingForEmployee[q.key].amount)}</p>
                  )}
                </div>
              ))}
            </div>

            <div className="flex items-center justify-between p-3 rounded-lg bg-muted/50 border">
              <span className="font-medium">Totale Annuale:</span>
              <span className="text-xl font-bold">{fmt(annualTotal)}</span>
            </div>

            <Button onClick={handleSaveAll} disabled={!annualTotal || upsertTarget.isPending} className="w-full">
              Salva Target {year}
            </Button>
          </>
        )}
      </CardContent>
    </Card>
  );
}

// ─── Manager Overview: All agents × Q1-Q4 ────────────────────

function ManagerQuarterOverview() {
  const [year, setYear] = useState(new Date().getFullYear());
  const { data: employees } = useCommercialEmployees();
  const { data: targets } = useSalesTargets("trimestrale");

  // Get revenue for full year
  const yearStart = `${year}-01-01`;
  const yearEnd = `${year}-12-31`;
  const { data: revenues } = useAgentRevenue(yearStart, yearEnd);

  // Get per-quarter revenue
  const quarterRevenues = useMemo(() => {
    // We need per-quarter revenue - use the annual data as approximation
    // For now, show annual data split proportionally
    return QUARTERS.map(q => {
      const dates = getQuarterDates(q.key, year);
      return { key: q.key, start: dates.start, end: dates.end };
    });
  }, [year]);

  // Q-specific revenues
  const q1Rev = useAgentRevenue(getQuarterDates("Q1", year).start, getQuarterDates("Q1", year).end);
  const q2Rev = useAgentRevenue(getQuarterDates("Q2", year).start, getQuarterDates("Q2", year).end);
  const q3Rev = useAgentRevenue(getQuarterDates("Q3", year).start, getQuarterDates("Q3", year).end);
  const q4Rev = useAgentRevenue(getQuarterDates("Q4", year).start, getQuarterDates("Q4", year).end);

  const qRevMap: Record<QuarterKey, typeof q1Rev> = { Q1: q1Rev, Q2: q2Rev, Q3: q3Rev, Q4: q4Rev };

  const empMap = useMemo(() => new Map((employees || []).map(e => [e.id, `${e.first_name} ${e.last_name}`])), [employees]);

  // Build target map: employee_id -> quarter -> target
  const targetMap = useMemo(() => {
    const map = new Map<string, Record<QuarterKey, number>>();
    (targets || []).forEach(t => {
      const startYear = new Date(t.period_start).getFullYear();
      if (startYear !== year) return;
      const startMonth = new Date(t.period_start).getMonth();
      const qKey: QuarterKey = startMonth < 3 ? "Q1" : startMonth < 6 ? "Q2" : startMonth < 9 ? "Q3" : "Q4";
      if (!map.has(t.employee_id)) map.set(t.employee_id, { Q1: 0, Q2: 0, Q3: 0, Q4: 0 });
      map.get(t.employee_id)![qKey] = t.target_amount;
    });
    return map;
  }, [targets, year]);

  const allEmployeeIds = useMemo(() => {
    const ids = new Set<string>();
    targetMap.forEach((_, id) => ids.add(id));
    (employees || []).forEach(e => ids.add(e.id));
    return Array.from(ids);
  }, [targetMap, employees]);

  const getProgressBadge = (revenue: number, target: number) => {
    if (!target) return <Badge variant="outline" className="text-xs">N/A</Badge>;
    const pct = (revenue / target) * 100;
    if (pct >= 120) return <Badge className="bg-yellow-500 text-xs">🏆 {pct.toFixed(0)}%</Badge>;
    if (pct >= 100) return <Badge className="bg-green-600 text-xs">✓ {pct.toFixed(0)}%</Badge>;
    if (pct >= 50) return <Badge className="bg-yellow-600 text-xs">{pct.toFixed(0)}%</Badge>;
    return <Badge variant="destructive" className="text-xs">{pct.toFixed(0)}%</Badge>;
  };

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle className="flex items-center gap-2"><Medal className="h-5 w-5" /> Riepilogo {year}</CardTitle>
        <div className="flex items-center gap-1">
          <Button variant="ghost" size="icon" onClick={() => setYear(y => y - 1)}>
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <span className="font-bold">{year}</span>
          <Button variant="ghost" size="icon" onClick={() => setYear(y => y + 1)}>
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Commerciale</TableHead>
                {QUARTERS.map(q => (
                  <TableHead key={q.key} className="text-center">{q.label}<br /><span className="text-xs font-normal">{q.months}</span></TableHead>
                ))}
                <TableHead className="text-center">Totale</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {allEmployeeIds.map(empId => {
                const empTargets = targetMap.get(empId) || { Q1: 0, Q2: 0, Q3: 0, Q4: 0 };
                let totalRev = 0;
                let totalTarget = 0;
                return (
                  <TableRow key={empId}>
                    <TableCell className="font-medium">{empMap.get(empId) || "—"}</TableCell>
                    {QUARTERS.map(q => {
                      const qData = qRevMap[q.key].data;
                      const rev = qData?.find(r => r.employee_id === empId)?.total_revenue || 0;
                      const tgt = empTargets[q.key];
                      totalRev += rev;
                      totalTarget += tgt;
                      return (
                        <TableCell key={q.key} className="text-center">
                          <div className="text-sm font-semibold">{fmt(rev)}</div>
                          {tgt > 0 && <div className="text-xs text-muted-foreground">/ {fmt(tgt)}</div>}
                          {getProgressBadge(rev, tgt)}
                        </TableCell>
                      );
                    })}
                    <TableCell className="text-center">
                      <div className="text-sm font-bold">{fmt(totalRev)}</div>
                      {totalTarget > 0 && <div className="text-xs text-muted-foreground">/ {fmt(totalTarget)}</div>}
                      {getProgressBadge(totalRev, totalTarget)}
                    </TableCell>
                  </TableRow>
                );
              })}
              {allEmployeeIds.length === 0 && (
                <TableRow><TableCell colSpan={6} className="text-center text-muted-foreground">Nessun target configurato</TableCell></TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  );
}

// ─── Bonus / Super Bonus Section (Manager) ───────────────────

function BonusSuperBonusSection() {
  const { data: employees } = useCommercialEmployees();
  const { data: prizes } = useSalesPrizes();
  const { data: targets } = useSalesTargets("trimestrale");
  const upsertPrize = useUpsertSalesPrize();
  const deletePrize = useDeleteSalesPrize();
  const [dialog, setDialog] = useState(false);
  const [editingPrizeId, setEditingPrizeId] = useState<string | null>(null);
  const [form, setForm] = useState({
    employee_id: "__all__",
    prize_level: "bonus" as "bonus" | "super_bonus",
    target_threshold: "",
    prize_type: "bonus_fisso",
    prize_value: "",
    period_type: "trimestrale",
    quarter: getCurrentQuarter(),
    year: new Date().getFullYear(),
    description: "",
  });

  const empMap = useMemo(() => new Map((employees || []).map(e => [e.id, `${e.first_name} ${e.last_name}`])), [employees]);

  // Auto-fill target_threshold from existing quarter targets
  const autoThreshold = useMemo(() => {
    if (!targets) return null;
    const dates = getQuarterDates(form.quarter, form.year);
    if (form.employee_id && form.employee_id !== "__all__") {
      const match = targets.find(t =>
        t.employee_id === form.employee_id &&
        t.period_start === dates.start
      );
      return match?.target_amount ?? null;
    }
    const quarterTargets = targets.filter(t => t.period_start === dates.start);
    if (quarterTargets.length === 1) return quarterTargets[0].target_amount;
    return null;
  }, [targets, form.quarter, form.year, form.employee_id]);

  // When quarter/year/employee/prize_level changes, auto-fill threshold
  useEffect(() => {
    if (editingPrizeId) return; // Don't auto-fill when editing
    if (autoThreshold !== null) {
      const threshold = form.prize_level === "super_bonus"
        ? Math.round(autoThreshold * 1.2)
        : autoThreshold;
      setForm(f => ({ ...f, target_threshold: String(threshold) }));
    }
  }, [autoThreshold, form.prize_level, editingPrizeId]);

  const openCreateDialog = () => {
    setEditingPrizeId(null);
    setForm({ employee_id: "__all__", prize_level: "bonus", target_threshold: "", prize_type: "bonus_fisso", prize_value: "", period_type: "trimestrale", quarter: getCurrentQuarter(), year: new Date().getFullYear(), description: "" });
    setDialog(true);
  };

  const openEditDialog = (p: any) => {
    const isSuper = p.name.toLowerCase().includes("super");
    const startDate = new Date(p.period_start);
    const sm = startDate.getMonth();
    const qk: QuarterKey = sm < 3 ? "Q1" : sm < 6 ? "Q2" : sm < 9 ? "Q3" : "Q4";
    setEditingPrizeId(p.id);
    setForm({
      employee_id: p.employee_id || "__all__",
      prize_level: isSuper ? "super_bonus" : "bonus",
      target_threshold: String(p.target_threshold),
      prize_type: p.prize_type,
      prize_value: String(p.prize_value),
      period_type: "trimestrale",
      quarter: qk,
      year: startDate.getFullYear(),
      description: p.description || "",
    });
    setDialog(true);
  };

  const handleSave = () => {
    const dates = getQuarterDates(form.quarter, form.year);
    const name = form.prize_level === "bonus"
      ? `Bonus ${form.quarter} ${form.year}`
      : `Super Bonus ${form.quarter} ${form.year}`;

    const payload: any = {
      employee_id: form.employee_id === "__all__" ? null : form.employee_id || null,
      name,
      description: form.description || (form.prize_level === "super_bonus" ? "Superamento soglia 120%" : "Raggiungimento 100% target"),
      target_threshold: parseFloat(form.target_threshold) || 0,
      prize_type: form.prize_type,
      prize_value: parseFloat(form.prize_value) || 0,
      period_type: "trimestrale",
      period_start: dates.start,
      period_end: dates.end,
    };

    if (editingPrizeId) payload.id = editingPrizeId;

    upsertPrize.mutate(payload, {
      onSuccess: () => {
        setDialog(false);
        setEditingPrizeId(null);
      },
    });
  };

  const bonusPrizes = (prizes || []).filter(p => !p.name.toLowerCase().includes("super"));
  const superBonusPrizes = (prizes || []).filter(p => p.name.toLowerCase().includes("super"));

  const renderPrizeItem = (p: any, isSuper: boolean) => (
    <div key={p.id} className="flex items-center justify-between p-2 rounded border bg-muted/30">
      <div>
        <p className="text-sm font-medium">{p.name}</p>
        <p className="text-xs text-muted-foreground">
          {p.employee_id ? empMap.get(p.employee_id) : "Tutti"} · Soglia: {fmt(p.target_threshold)} · Premio: {p.prize_type === "bonus_fisso" ? fmt(p.prize_value) : `${p.prize_value}%`}
        </p>
      </div>
      <div className="flex items-center gap-1">
        {p.awarded
          ? (isSuper ? <Badge className="bg-yellow-500 text-xs">🏆</Badge> : <Badge className="bg-green-600 text-xs">✓</Badge>)
          : <Badge variant="outline" className="text-xs">In corso</Badge>}
        <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => openEditDialog(p)}>
          <Pencil className="h-3 w-3" />
        </Button>
        <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => deletePrize.mutate(p.id)}>
          <Trash2 className="h-3 w-3 text-destructive" />
        </Button>
      </div>
    </div>
  );

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      <Card className="border-green-200 dark:border-green-800">
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-lg">
            <Trophy className="h-5 w-5 text-green-600" /> Bonus
            <Badge variant="outline" className="ml-auto text-xs">100% target</Badge>
          </CardTitle>
        </CardHeader>
        <CardContent>
          {bonusPrizes.length === 0 ? (
            <p className="text-muted-foreground text-sm">Nessun bonus configurato</p>
          ) : (
            <div className="space-y-2">{bonusPrizes.map(p => renderPrizeItem(p, false))}</div>
          )}
        </CardContent>
      </Card>

      <Card className="border-yellow-300 dark:border-yellow-700">
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-lg">
            <Award className="h-5 w-5 text-yellow-500" /> Super Bonus
            <Badge variant="outline" className="ml-auto text-xs">≥120% target</Badge>
          </CardTitle>
        </CardHeader>
        <CardContent>
          {superBonusPrizes.length === 0 ? (
            <p className="text-muted-foreground text-sm">Nessun super bonus configurato</p>
          ) : (
            <div className="space-y-2">{superBonusPrizes.map(p => renderPrizeItem(p, true))}</div>
          )}
        </CardContent>
      </Card>

      {/* New / Edit Prize Dialog */}
      <div className="col-span-full">
        <Dialog open={dialog} onOpenChange={(open) => { setDialog(open); if (!open) setEditingPrizeId(null); }}>
          <DialogTrigger asChild>
            <Button variant="outline" className="w-full" onClick={openCreateDialog}><Plus className="h-4 w-4 mr-1" /> Nuovo Bonus / Super Bonus</Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader><DialogTitle>{editingPrizeId ? "Modifica Premio" : "Configura Premio"}</DialogTitle></DialogHeader>
            <div className="space-y-4">
              <div>
                <Label>Tipo</Label>
                <Select value={form.prize_level} onValueChange={(v: "bonus" | "super_bonus") => setForm(f => ({ ...f, prize_level: v }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="bonus">Bonus (100% target)</SelectItem>
                    <SelectItem value="super_bonus">Super Bonus (≥120% target)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Commerciale (vuoto = tutti)</Label>
                <Select value={form.employee_id} onValueChange={v => setForm(f => ({ ...f, employee_id: v }))}>
                  <SelectTrigger><SelectValue placeholder="Tutti i commerciali" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__all__">Tutti</SelectItem>
                    {(employees || []).map(e => (
                      <SelectItem key={e.id} value={e.id}>{e.first_name} {e.last_name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label>Quarter</Label>
                  <Select value={form.quarter} onValueChange={(v: QuarterKey) => setForm(f => ({ ...f, quarter: v }))}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {QUARTERS.map(q => <SelectItem key={q.key} value={q.key}>{q.label} ({q.months})</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>Anno</Label>
                  <Input type="number" value={form.year} onChange={e => setForm(f => ({ ...f, year: parseInt(e.target.value) || new Date().getFullYear() }))} />
                </div>
              </div>
              <div>
                <Label>Soglia Fatturato (€) {form.prize_level === "super_bonus" && autoThreshold ? `— auto 120% di ${fmt(autoThreshold)}` : ""}</Label>
                <Input type="number" value={form.target_threshold} onChange={e => setForm(f => ({ ...f, target_threshold: e.target.value }))} />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label>Tipo Premio</Label>
                  <Select value={form.prize_type} onValueChange={v => setForm(f => ({ ...f, prize_type: v }))}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="bonus_fisso">Bonus Fisso €</SelectItem>
                      <SelectItem value="percentuale">Percentuale %</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>Valore</Label>
                  <Input type="number" value={form.prize_value} onChange={e => setForm(f => ({ ...f, prize_value: e.target.value }))} />
                </div>
              </div>
              <div>
                <Label>Descrizione</Label>
                <Textarea value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} placeholder="Opzionale..." />
              </div>
              <Button onClick={handleSave} disabled={!form.target_threshold || !form.prize_value} className="w-full">
                {editingPrizeId ? "Aggiorna Premio" : "Salva Premio"}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>
    </div>
  );
}

// ─── Ranking Card ────────────────────────────────────────────

function RankingCard({ isManager }: { isManager: boolean }) {
  const year = new Date().getFullYear();
  const { data: revenues, isLoading } = useAgentRevenue(`${year}-01-01`, `${year}-12-31`);
  const { employee } = useAuthContext();

  const sorted = useMemo(() =>
    [...(revenues || [])].sort((a, b) => b.total_revenue - a.total_revenue),
    [revenues]
  );

  const myRank = sorted.findIndex(r => r.employee_id === employee?.id) + 1;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2"><Medal className="h-5 w-5" /> Classifica {year}</CardTitle>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <p className="text-muted-foreground text-sm">Caricamento...</p>
        ) : sorted.length === 0 ? (
          <p className="text-muted-foreground text-sm">Nessun dato disponibile</p>
        ) : (
          <div className="space-y-3">
            {sorted.map((r, i) => {
              const isMe = r.employee_id === employee?.id;
              const name = isManager ? r.employee_name : (isMe ? r.employee_name : `Commerciale #${i + 1}`);
              return (
                <div key={r.employee_id} className={`flex items-center justify-between p-3 rounded-lg border ${isMe ? "bg-primary/5 border-primary/30" : "bg-muted/30"}`}>
                  <div className="flex items-center gap-3">
                    <span className={`text-lg font-bold w-8 text-center ${i === 0 ? "text-yellow-500" : i === 1 ? "text-gray-400" : i === 2 ? "text-amber-700" : "text-muted-foreground"}`}>
                      {i + 1}°
                    </span>
                    <span className="font-medium">{name}</span>
                    {isMe && <Badge variant="secondary" className="text-xs">Tu</Badge>}
                  </div>
                  <span className="font-semibold">{fmt(r.total_revenue)}</span>
                </div>
              );
            })}
            {!isManager && myRank > 0 && (
              <p className="text-sm text-muted-foreground text-center mt-2">La tua posizione: {myRank}° su {sorted.length}</p>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

// ─── Commercial Dashboard: Q1-Q4 Progress ────────────────────

function MyQuarterDashboard() {
  const { employee } = useAuthContext();
  const { data: targets } = useSalesTargets("trimestrale");
  const { data: prizes } = useSalesPrizes();
  const { data: commRules } = useSalesCommissionRules();
  const year = new Date().getFullYear();
  const currentQ = getCurrentQuarter();

  const q1Rev = useAgentRevenue(getQuarterDates("Q1", year).start, getQuarterDates("Q1", year).end);
  const q2Rev = useAgentRevenue(getQuarterDates("Q2", year).start, getQuarterDates("Q2", year).end);
  const q3Rev = useAgentRevenue(getQuarterDates("Q3", year).start, getQuarterDates("Q3", year).end);
  const q4Rev = useAgentRevenue(getQuarterDates("Q4", year).start, getQuarterDates("Q4", year).end);

  const qRevMap: Record<QuarterKey, typeof q1Rev> = { Q1: q1Rev, Q2: q2Rev, Q3: q3Rev, Q4: q4Rev };

  const myTargets = useMemo(() => {
    const map: Record<QuarterKey, number> = { Q1: 0, Q2: 0, Q3: 0, Q4: 0 };
    (targets || []).forEach(t => {
      if (t.employee_id !== employee?.id) return;
      const sy = new Date(t.period_start).getFullYear();
      if (sy !== year) return;
      const sm = new Date(t.period_start).getMonth();
      const qk: QuarterKey = sm < 3 ? "Q1" : sm < 6 ? "Q2" : sm < 9 ? "Q3" : "Q4";
      map[qk] = t.target_amount;
    });
    return map;
  }, [targets, employee?.id, year]);

  const myPrizes = useMemo(() =>
    (prizes || []).filter(p => !p.employee_id || p.employee_id === employee?.id),
    [prizes, employee?.id]
  );

  // Get commission rules applicable to me
  const myRules = useMemo(() =>
    (commRules || []).filter(r => !r.employee_id || r.employee_id === employee?.id),
    [commRules, employee?.id]
  );

  const getColor = (pct: number) => {
    if (pct >= 120) return "bg-yellow-500";
    if (pct >= 100) return "bg-green-500";
    if (pct >= 50) return "bg-yellow-500";
    return "bg-destructive";
  };

  const getBadge = (pct: number) => {
    if (pct >= 120) return <Badge className="bg-yellow-500 text-xs">🏆 Super Bonus!</Badge>;
    if (pct >= 100) return <Badge className="bg-green-600 text-xs">✓ Bonus!</Badge>;
    if (pct >= 50) return <Badge className="bg-yellow-600 text-xs">{pct.toFixed(0)}%</Badge>;
    return <Badge variant="destructive" className="text-xs">{pct.toFixed(0)}%</Badge>;
  };

  // Calculate totals across quarters
  let totalRev = 0;
  let totalTarget = 0;
  const quarterRevenues: Record<QuarterKey, number> = { Q1: 0, Q2: 0, Q3: 0, Q4: 0 };

  QUARTERS.forEach(q => {
    const revData = qRevMap[q.key].data;
    const rev = revData?.find(r => r.employee_id === employee?.id)?.total_revenue || 0;
    quarterRevenues[q.key] = rev;
    totalRev += rev;
    totalTarget += myTargets[q.key];
  });

  // Calculate real earnings
  const earningsBreakdown = useMemo(() => {
    let bonusTotal = 0;
    let superBonusTotal = 0;
    const unlockedPrizes: { name: string; value: number; isSuper: boolean }[] = [];

    myPrizes.forEach(p => {
      const isSuper = p.name.toLowerCase().includes("super");
      const unlocked = totalRev >= p.target_threshold;
      if (unlocked) {
        let value = 0;
        if (p.prize_type === "bonus_fisso") {
          value = p.prize_value;
        } else {
          // Percentage on amount exceeding threshold
          value = (totalRev - p.target_threshold) * (p.prize_value / 100);
        }
        if (isSuper) superBonusTotal += value;
        else bonusTotal += value;
        unlockedPrizes.push({ name: p.name, value, isSuper });
      }
    });

    // Commission rules earnings
    let commissionEarnings = 0;
    const annualRevData = q1Rev.data?.find(r => r.employee_id === employee?.id) as any;
    const breakdown = annualRevData?.breakdown;
    const agentMargin = annualRevData?.margin || 0;
    const agentTotalRev = annualRevData?.total_revenue || 0;
    
    myRules.forEach(rule => {
      let revenue = 0;
      if (rule.rule_type === "vendita" && breakdown) revenue = breakdown.sales_documents || 0;
      else if (rule.rule_type === "noleggio_diretto" && breakdown) revenue = breakdown.contracts_direct || 0;
      else if (rule.rule_type === "noleggio_finanziato" && breakdown) revenue = breakdown.contracts_financed || 0;
      
      let base = revenue;
      if (rule.calc_basis === "margine" && agentTotalRev > 0) {
        base = agentMargin * (revenue / agentTotalRev);
      }
      commissionEarnings += base * (rule.percentage / 100);
    });

    return { bonusTotal, superBonusTotal, commissionEarnings, unlockedPrizes, grandTotal: bonusTotal + superBonusTotal + commissionEarnings };
  }, [myPrizes, myRules, totalRev, q1Rev.data, employee?.id]);

  return (
    <div className="space-y-6">
      {/* Quarter Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {QUARTERS.map(q => {
          const rev = quarterRevenues[q.key];
          const target = myTargets[q.key];
          const pct = target > 0 ? (rev / target) * 100 : 0;
          const isCurrent = q.key === currentQ;

          return (
            <Card key={q.key} className={isCurrent ? "ring-2 ring-primary" : ""}>
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center justify-between text-base">
                  <span>{q.label}</span>
                  <span className="text-xs text-muted-foreground font-normal">{q.months}</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="text-2xl font-bold">{fmt(rev)}</div>
                {target > 0 ? (
                  <>
                    <div className="text-xs text-muted-foreground">Target: {fmt(target)}</div>
                    <div className="relative h-3 w-full overflow-hidden rounded-full bg-secondary">
                      <div className={`h-full transition-all duration-700 rounded-full ${getColor(pct)}`} style={{ width: `${Math.min(pct, 100)}%` }} />
                    </div>
                    {getBadge(pct)}
                  </>
                ) : (
                  <p className="text-xs text-muted-foreground">Nessun target</p>
                )}
                {isCurrent && <Badge variant="secondary" className="text-xs">Quarter corrente</Badge>}
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Annual Summary */}
      <Card>
        <CardContent className="pt-6">
          <div className="flex justify-between items-center mb-2">
            <span className="font-medium">Totale Annuale {year}</span>
            <span className="text-sm text-muted-foreground">{fmt(totalRev)} / {fmt(totalTarget)}</span>
          </div>
          {totalTarget > 0 && (
            <div className="relative h-4 w-full overflow-hidden rounded-full bg-secondary">
              <div className={`h-full transition-all duration-700 rounded-full ${getColor((totalRev / totalTarget) * 100)}`} style={{ width: `${Math.min((totalRev / totalTarget) * 100, 100)}%` }} />
            </div>
          )}
        </CardContent>
      </Card>

      {/* Earnings Summary */}
      <Card className="border-primary/30">
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><DollarSign className="h-5 w-5" /> Guadagno Reale Stimato</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-4">
            <div className="p-3 rounded-lg bg-muted/50 text-center">
              <p className="text-xs text-muted-foreground mb-1">Provvigioni</p>
              <p className="text-lg font-bold">{fmt(earningsBreakdown.commissionEarnings)}</p>
            </div>
            <div className="p-3 rounded-lg bg-green-50 dark:bg-green-950/20 text-center">
              <p className="text-xs text-muted-foreground mb-1">Bonus</p>
              <p className="text-lg font-bold text-green-600">{fmt(earningsBreakdown.bonusTotal)}</p>
            </div>
            <div className="p-3 rounded-lg bg-yellow-50 dark:bg-yellow-950/20 text-center">
              <p className="text-xs text-muted-foreground mb-1">Super Bonus</p>
              <p className="text-lg font-bold text-yellow-600">{fmt(earningsBreakdown.superBonusTotal)}</p>
            </div>
            <div className="p-3 rounded-lg bg-primary/10 text-center">
              <p className="text-xs text-muted-foreground mb-1">Totale Guadagno</p>
              <p className="text-xl font-bold text-primary">{fmt(earningsBreakdown.grandTotal)}</p>
            </div>
          </div>
          {earningsBreakdown.unlockedPrizes.length > 0 && (
            <div className="space-y-1">
              <p className="text-xs font-medium text-muted-foreground">Premi sbloccati:</p>
              {earningsBreakdown.unlockedPrizes.map((p, i) => (
                <div key={i} className="flex justify-between text-sm">
                  <span className="flex items-center gap-1">
                    {p.isSuper ? <Award className="h-3 w-3 text-yellow-500" /> : <Trophy className="h-3 w-3 text-green-600" />}
                    {p.name}
                  </span>
                  <span className="font-medium">{fmt(p.value)}</span>
                </div>
              ))}
            </div>
          )}
          {myRules.length > 0 && (
            <div className="mt-3 space-y-1">
              <p className="text-xs font-medium text-muted-foreground">Regole provvigione attive:</p>
              {myRules.map(r => (
                <div key={r.id} className="flex justify-between text-xs text-muted-foreground">
                  <span>{r.rule_type === "vendita" ? "Vendite" : r.rule_type === "noleggio_diretto" ? "Noleggio Diretto" : "Noleggio Finanziato"} ({r.calc_basis})</span>
                  <span>{r.percentage}%</span>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Prizes */}
      {myPrizes.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><Trophy className="h-5 w-5" /> I Miei Premi</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {myPrizes.map(p => {
                const isSuper = p.name.toLowerCase().includes("super");
                const prizeProgress = totalTarget > 0 ? Math.min((totalRev / p.target_threshold) * 100, 100) : 0;
                const unlocked = totalRev >= p.target_threshold;
                const earnedValue = unlocked
                  ? (p.prize_type === "bonus_fisso" ? p.prize_value : (totalRev - p.target_threshold) * (p.prize_value / 100))
                  : 0;
                return (
                  <div key={p.id} className={`p-4 rounded-lg border ${unlocked ? (isSuper ? "bg-yellow-50 border-yellow-200 dark:bg-yellow-950/20 dark:border-yellow-800" : "bg-green-50 border-green-200 dark:bg-green-950/20 dark:border-green-800") : "bg-muted/30"}`}>
                    <div className="flex justify-between items-center mb-2">
                      <div className="flex items-center gap-2">
                        {isSuper ? <Award className="h-4 w-4 text-yellow-500" /> : <Trophy className="h-4 w-4 text-green-600" />}
                        <span className="font-medium">{p.name}</span>
                        {isSuper && <Badge className="bg-yellow-500 text-xs">Super</Badge>}
                      </div>
                      <div className="flex items-center gap-2">
                        {unlocked && <span className="text-sm font-bold text-green-600">{fmt(earnedValue)}</span>}
                        <Badge variant={unlocked ? "default" : "outline"}>
                          {unlocked ? "Sbloccato!" : `${prizeProgress.toFixed(0)}%`}
                        </Badge>
                      </div>
                    </div>
                    {p.description && <p className="text-sm text-muted-foreground mb-2">{p.description}</p>}
                    <div className="flex justify-between text-xs text-muted-foreground mb-1">
                      <span>Soglia: {fmt(p.target_threshold)}</span>
                      <span>Premio: {p.prize_type === "bonus_fisso" ? fmt(p.prize_value) : `${p.prize_value}%`}</span>
                    </div>
                    <div className="relative h-2 w-full overflow-hidden rounded-full bg-secondary">
                      <div className={`h-full transition-all rounded-full ${unlocked ? (isSuper ? "bg-yellow-500" : "bg-green-500") : "bg-primary"}`} style={{ width: `${prizeProgress}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Agent Activity */}
      <AgentActivitySection isManager={false} />

      {/* Commissions */}
      <CommissionsSection />
    </div>
  );
}

// ─── Agent Activity: Contracts + Sales Docs ──────────────────

function AgentActivitySection({ employeeId, isManager }: { employeeId?: string; isManager: boolean }) {
  const { employee } = useAuthContext();
  const { currentCompany } = useCompanyContext();
  const { data: employees } = useCommercialEmployees();
  const [selectedAgent, setSelectedAgent] = useState(employeeId || "");
  const [year, setYear] = useState(new Date().getFullYear());

  const agentId = isManager ? selectedAgent : employee?.id;
  const periodStart = `${year}-01-01`;
  const periodEnd = `${year}-12-31`;

  const { data: contracts, isLoading: loadingContracts } = useAgentContracts(agentId, periodStart, periodEnd);
  const { data: salesDocs, isLoading: loadingDocs } = useAgentSalesDocuments(agentId, periodStart, periodEnd);

  // Fetch invoices for direct/carnet contracts to show actual billed amounts
  const directContractIds = (contracts || [])
    .filter((c: any) => !["noleggio_finanziato"].includes(c.contract_type) && c.financing_type !== "finanziato")
    .map((c: any) => c.id);

  const { data: contractInvoices } = useQuery({
    queryKey: ["agent-contract-invoices", currentCompany?.id, directContractIds, periodStart, periodEnd],
    queryFn: async () => {
      if (directContractIds.length === 0) return [];
      let q = supabase
        .from("invoices")
        .select("id, contract_id, total_amount, invoice_date, status")
        .eq("company_id", currentCompany!.id)
        .in("contract_id", directContractIds)
        .in("status", ["emessa", "pagata", "inviata"]);
      if (periodStart) q = q.gte("invoice_date", periodStart);
      if (periodEnd) q = q.lte("invoice_date", periodEnd);
      const { data } = await q;
      return data || [];
    },
    enabled: !!currentCompany?.id && directContractIds.length > 0,
  });

  // Build a map: contract_id -> total invoiced amount
  const contractInvoiceTotalMap = useMemo(() => {
    const map = new Map<string, number>();
    (contractInvoices || []).forEach((inv: any) => {
      map.set(inv.contract_id, (map.get(inv.contract_id) || 0) + (inv.total_amount || 0));
    });
    return map;
  }, [contractInvoices]);

  const contractTypeLabels: Record<string, string> = {
    noleggio: "Noleggio",
    noleggio_diretto: "Noleggio Diretto",
    noleggio_finanziato: "Noleggio Finanziato",
    noleggio_computer: "Noleggio Computer",
    assistenza_firewall: "Assistenza Firewall",
    carnet_ore: "Carnet Ore",
    assistenza: "Assistenza",
  };

  const docTypeLabels: Record<string, string> = {
    preventivo: "Preventivo",
    ordine: "Ordine",
    ddt: "DDT",
    fattura: "Fattura",
  };

  const statusBadge = (status: string) => {
    const map: Record<string, { variant: "default" | "secondary" | "destructive" | "outline"; label: string }> = {
      attivo: { variant: "default", label: "Attivo" },
      scaduto: { variant: "destructive", label: "Scaduto" },
      sospeso: { variant: "secondary", label: "Sospeso" },
      cessato: { variant: "destructive", label: "Cessato" },
      bozza: { variant: "outline", label: "Bozza" },
      confermato: { variant: "default", label: "Confermato" },
      inviato: { variant: "secondary", label: "Inviato" },
      evaso: { variant: "default", label: "Evaso" },
    };
    const s = map[status] || { variant: "outline" as const, label: status };
    return <Badge variant={s.variant} className="text-xs">{s.label}</Badge>;
  };

  const getContractValue = (c: any) => {
    if (c.contract_type === "noleggio_finanziato" || c.financing_type === "finanziato") {
      return c.bank_received_amount || 0;
    }
    // For direct/carnet contracts, use invoiced total
    return contractInvoiceTotalMap.get(c.id) || 0;
  };

  const contractsTotal = (contracts || []).reduce((sum, c: any) => sum + getContractValue(c), 0);

  const salesTotal = (salesDocs || []).reduce((sum, d: any) => sum + (d.total_amount || 0), 0);

  return (
    <div className="space-y-4">
      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3">
        {isManager && (
          <div className="min-w-[200px]">
            <Select value={selectedAgent} onValueChange={setSelectedAgent}>
              <SelectTrigger><SelectValue placeholder="Seleziona commerciale..." /></SelectTrigger>
              <SelectContent>
                {(employees || []).map(e => (
                  <SelectItem key={e.id} value={e.id}>{e.first_name} {e.last_name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}
        <div className="flex items-center gap-1">
          <Button variant="ghost" size="icon" onClick={() => setYear(y => y - 1)}><ChevronLeft className="h-4 w-4" /></Button>
          <span className="font-bold w-14 text-center">{year}</span>
          <Button variant="ghost" size="icon" onClick={() => setYear(y => y + 1)}><ChevronRight className="h-4 w-4" /></Button>
        </div>
      </div>

      {!agentId ? (
        <p className="text-muted-foreground text-sm">Seleziona un commerciale per visualizzare l'attività.</p>
      ) : (
        <>
          {/* Contracts */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center justify-between text-base">
                <span className="flex items-center gap-2"><ScrollText className="h-4 w-4" /> Contratti</span>
                <span className="text-sm font-normal text-muted-foreground">{contracts?.length || 0} contratti · {fmt(contractsTotal)}</span>
              </CardTitle>
            </CardHeader>
            <CardContent>
              {loadingContracts ? (
                <p className="text-muted-foreground text-sm">Caricamento...</p>
              ) : !contracts || contracts.length === 0 ? (
                <p className="text-muted-foreground text-sm">Nessun contratto nel periodo</p>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>N°</TableHead>
                        <TableHead>Cliente</TableHead>
                        <TableHead>Tipo</TableHead>
                        <TableHead>Inizio</TableHead>
                        <TableHead className="text-right">Valore</TableHead>
                        <TableHead>Stato</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {contracts.map((c: any) => {
                        const value = getContractValue(c);
                        return (
                          <TableRow key={c.id}>
                            <TableCell className="font-mono text-sm">{c.contract_number || "—"}</TableCell>
                            <TableCell>{(c.clients as any)?.company_name || "—"}</TableCell>
                            <TableCell className="text-sm">{contractTypeLabels[c.contract_type] || c.contract_type}</TableCell>
                            <TableCell className="text-sm">{c.start_date ? format(new Date(c.start_date), "dd/MM/yyyy") : "—"}</TableCell>
                            <TableCell className="text-right font-semibold">{fmt(value)}</TableCell>
                            <TableCell>{statusBadge(c.status)}</TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Sales Documents */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center justify-between text-base">
                <span className="flex items-center gap-2"><FileText className="h-4 w-4" /> Documenti di Vendita</span>
                <span className="text-sm font-normal text-muted-foreground">{salesDocs?.length || 0} documenti · {fmt(salesTotal)}</span>
              </CardTitle>
            </CardHeader>
            <CardContent>
              {loadingDocs ? (
                <p className="text-muted-foreground text-sm">Caricamento...</p>
              ) : !salesDocs || salesDocs.length === 0 ? (
                <p className="text-muted-foreground text-sm">Nessun documento nel periodo</p>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>N°</TableHead>
                        <TableHead>Cliente</TableHead>
                        <TableHead>Tipo</TableHead>
                        <TableHead>Data</TableHead>
                        <TableHead className="text-right">Importo</TableHead>
                        <TableHead>Stato</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {salesDocs.map((d: any) => (
                        <TableRow key={d.id}>
                          <TableCell className="font-mono text-sm">{d.document_number || "—"}</TableCell>
                          <TableCell>{(d.clients as any)?.company_name || "—"}</TableCell>
                          <TableCell className="text-sm">{docTypeLabels[d.document_type] || d.document_type}</TableCell>
                          <TableCell className="text-sm">{d.document_date ? format(new Date(d.document_date), "dd/MM/yyyy") : "—"}</TableCell>
                          <TableCell className="text-right font-semibold">{fmt(d.total_amount || 0)}</TableCell>
                          <TableCell>{statusBadge(d.status)}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}

// ─── Commissions Section ─────────────────────────────────────

function CommissionsSection() {
  const { employee } = useAuthContext();
  const { data: commLog } = useSalesCommissionsLog(employee?.id);
  const { data: commRules } = useSalesCommissionRules();
  const year = new Date().getFullYear();
  const yearRevenue = useAgentRevenue(`${year}-01-01`, `${year}-12-31`);

  const myRules = useMemo(() =>
    (commRules || []).filter(r => !r.employee_id || r.employee_id === employee?.id),
    [commRules, employee?.id]
  );

  const revenueData = useMemo(() => {
    const revData = yearRevenue.data?.find(r => r.employee_id === employee?.id);
    return revData as any;
  }, [yearRevenue.data, employee?.id]);

  const breakdown = revenueData?.breakdown || { sales_documents: 0, contracts_direct: 0, contracts_financed: 0 };
  const agentMargin = revenueData?.margin || 0;

  const ruleTypeLabels: Record<string, string> = {
    vendita: "Vendite",
    noleggio_diretto: "Noleggio Diretto",
    noleggio_finanziato: "Noleggio Finanziato",
  };

  const getRuleBase = (rule: { rule_type: string; calc_basis: string }) => {
    const revenue = (() => {
      if (rule.rule_type === "vendita") return breakdown.sales_documents || 0;
      if (rule.rule_type === "noleggio_diretto") return breakdown.contracts_direct || 0;
      if (rule.rule_type === "noleggio_finanziato") return breakdown.contracts_financed || 0;
      return 0;
    })();
    // When calc_basis is 'margine', use overall margin proportionally
    if (rule.calc_basis === "margine") {
      const totalRev = revenueData?.total_revenue || 0;
      if (totalRev <= 0) return 0;
      // Proportional margin for this rule type
      return agentMargin * (revenue / totalRev);
    }
    return revenue;
  };

  const totalCommissionEarnings = myRules.reduce((sum, r) => sum + getRuleBase(r) * (r.percentage / 100), 0);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2"><TrendingUp className="h-5 w-5" /> Le Mie Provvigioni</CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Commission Rules with calculated earnings */}
        {myRules.length > 0 && (
          <div>
            <p className="text-sm font-medium mb-3">Provvigioni su Fatturato {year}</p>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Tipo</TableHead>
                  <TableHead>Base Calcolo</TableHead>
                  <TableHead className="text-right">Fatturato</TableHead>
                  <TableHead className="text-right">%</TableHead>
                  <TableHead className="text-right">Guadagno</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {myRules.map(r => {
                  const base = getRuleBase(r);
                  const earning = base * (r.percentage / 100);
                  return (
                    <TableRow key={r.id}>
                      <TableCell>{ruleTypeLabels[r.rule_type] || r.rule_type}</TableCell>
                      <TableCell><Badge variant="outline" className="text-xs">{r.calc_basis === "margine" ? "Margine" : "Fatturato"}</Badge></TableCell>
                      <TableCell className="text-right">{fmt(base)}</TableCell>
                      <TableCell className="text-right font-semibold">{r.percentage}%</TableCell>
                      <TableCell className="text-right font-bold text-primary">{fmt(earning)}</TableCell>
                    </TableRow>
                  );
                })}
                <TableRow className="border-t-2">
                  <TableCell colSpan={4} className="font-semibold text-right">Totale Provvigioni</TableCell>
                  <TableCell className="text-right font-bold text-primary text-base">{fmt(totalCommissionEarnings)}</TableCell>
                </TableRow>
              </TableBody>
            </Table>
          </div>
        )}

        {/* Historical commission log */}
        <div>
          <p className="text-sm font-medium mb-3">Storico Provvigioni</p>
          {(!commLog || commLog.length === 0) ? (
            <p className="text-muted-foreground text-sm">Nessuna provvigione registrata</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Descrizione</TableHead>
                  <TableHead>Importo</TableHead>
                  <TableHead>%</TableHead>
                  <TableHead>Stato</TableHead>
                  <TableHead>Data</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {commLog.map(c => (
                  <TableRow key={c.id}>
                    <TableCell>{c.description || "—"}</TableCell>
                    <TableCell className="font-semibold">{fmt(c.amount)}</TableCell>
                    <TableCell>{c.percentage != null ? `${c.percentage}%` : "—"}</TableCell>
                    <TableCell>
                      <Badge variant={c.status === "pagata" ? "default" : "outline"}>
                        {c.status === "pagata" ? "Pagata" : "Maturata"}
                      </Badge>
                    </TableCell>
                    <TableCell>{format(new Date(c.created_at), "dd/MM/yyyy")}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

// ─── Commission Rules Section (Manager) ─────────────────────

function CommissionRulesSection() {
  const { data: employees } = useCommercialEmployees();
  const { data: rules } = useSalesCommissionRules();
  const upsertRule = useUpsertCommissionRule();
  const deleteRule = useDeleteCommissionRule();
  const [dialog, setDialog] = useState(false);
  const [form, setForm] = useState({
    id: "" as string,
    employee_id: "__all__",
    rule_type: "vendita",
    calc_basis: "fatturato",
    percentage: "",
  });

  const empMap = useMemo(() => new Map((employees || []).map(e => [e.id, `${e.first_name} ${e.last_name}`])), [employees]);

  const ruleTypeLabels: Record<string, string> = {
    vendita: "Vendite (Documenti)",
    noleggio_diretto: "Noleggio Diretto/Carnet",
    noleggio_finanziato: "Noleggio Finanziato",
  };

  const openEdit = (r: any) => {
    setForm({
      id: r.id,
      employee_id: r.employee_id || "__all__",
      rule_type: r.rule_type,
      calc_basis: r.calc_basis,
      percentage: String(r.percentage),
    });
    setDialog(true);
  };

  const handleSave = () => {
    const payload: any = {
      employee_id: form.employee_id === "__all__" ? null : form.employee_id,
      rule_type: form.rule_type,
      calc_basis: form.calc_basis,
      percentage: parseFloat(form.percentage) || 0,
    };
    if (form.id) payload.id = form.id;
    upsertRule.mutate(payload, {
      onSuccess: () => {
        setDialog(false);
        setForm({ id: "", employee_id: "__all__", rule_type: "vendita", calc_basis: "fatturato", percentage: "" });
      },
    });
  };

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle className="flex items-center gap-2"><Percent className="h-5 w-5" /> Regole Provvigione</CardTitle>
        <Dialog open={dialog} onOpenChange={setDialog}>
          <DialogTrigger asChild>
            <Button variant="outline" size="sm" onClick={() => setForm({ id: "", employee_id: "__all__", rule_type: "vendita", calc_basis: "fatturato", percentage: "" })}>
              <Plus className="h-4 w-4 mr-1" /> Nuova Regola
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader><DialogTitle>{form.id ? "Modifica Regola" : "Nuova Regola Provvigione"}</DialogTitle></DialogHeader>
            <div className="space-y-4">
              <div>
                <Label>Commerciale (vuoto = tutti)</Label>
                <Select value={form.employee_id} onValueChange={v => setForm(f => ({ ...f, employee_id: v }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__all__">Tutti</SelectItem>
                    {(employees || []).map(e => (
                      <SelectItem key={e.id} value={e.id}>{e.first_name} {e.last_name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Tipo</Label>
                <Select value={form.rule_type} onValueChange={v => setForm(f => ({ ...f, rule_type: v }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="vendita">Vendite (Documenti)</SelectItem>
                    <SelectItem value="noleggio_diretto">Noleggio Diretto / Carnet</SelectItem>
                    <SelectItem value="noleggio_finanziato">Noleggio Finanziato</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Base di Calcolo</Label>
                <Select value={form.calc_basis} onValueChange={v => setForm(f => ({ ...f, calc_basis: v }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="fatturato">Sul Fatturato</SelectItem>
                    <SelectItem value="margine">Sul Margine</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Percentuale (%)</Label>
                <Input type="number" step="0.01" value={form.percentage} onChange={e => setForm(f => ({ ...f, percentage: e.target.value }))} placeholder="es. 5.00" />
              </div>
              <Button onClick={handleSave} disabled={!form.percentage} className="w-full">
                {form.id ? "Aggiorna" : "Salva"} Regola
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </CardHeader>
      <CardContent>
        {(!rules || rules.length === 0) ? (
          <p className="text-muted-foreground text-sm">Nessuna regola provvigione configurata. Aggiungi le percentuali per calcolare i guadagni dei commerciali.</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Commerciale</TableHead>
                <TableHead>Tipo</TableHead>
                <TableHead>Base</TableHead>
                <TableHead className="text-right">%</TableHead>
                <TableHead></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rules.map(r => (
                <TableRow key={r.id}>
                  <TableCell>{r.employee_id ? empMap.get(r.employee_id) || "—" : "Tutti"}</TableCell>
                  <TableCell>{ruleTypeLabels[r.rule_type] || r.rule_type}</TableCell>
                  <TableCell><Badge variant="outline" className="text-xs">{r.calc_basis === "margine" ? "Margine" : "Fatturato"}</Badge></TableCell>
                  <TableCell className="text-right font-semibold">{r.percentage}%</TableCell>
                  <TableCell className="text-right">
                    <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => openEdit(r)}>
                      <Pencil className="h-3 w-3" />
                    </Button>
                    <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => deleteRule.mutate(r.id)}>
                      <Trash2 className="h-3 w-3 text-destructive" />
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}

// ─── Main Page ───────────────────────────────────────────────

export default function VenditeTarget() {
  const { isAdmin, employee } = useAuthContext();
  const isManager = isAdmin || employee?.company_role === "direzione";

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Target Vendite</h1>
        <p className="text-muted-foreground">Gestione target trimestrali, classifica, bonus e provvigioni</p>
      </div>

      {isManager ? (
        <Tabs defaultValue="gestione">
          <TabsList className="flex-wrap">
            <TabsTrigger value="gestione">Target & Bonus</TabsTrigger>
            <TabsTrigger value="provvigioni">Provvigioni</TabsTrigger>
            <TabsTrigger value="costi">Costi / Margine</TabsTrigger>
            <TabsTrigger value="riepilogo">Riepilogo Quarter</TabsTrigger>
            <TabsTrigger value="attivita">Attività Commerciali</TabsTrigger>
            <TabsTrigger value="mio">Il Mio Target</TabsTrigger>
          </TabsList>
          <TabsContent value="gestione" className="space-y-6">
            <QuarterTargetForm />
            <BonusSuperBonusSection />
          </TabsContent>
          <TabsContent value="provvigioni" className="space-y-6">
            <CommissionRulesSection />
          </TabsContent>
          <TabsContent value="costi" className="space-y-6">
            <CostManagementSection />
          </TabsContent>
          <TabsContent value="riepilogo" className="space-y-6">
            <ManagerQuarterOverview />
            <RankingCard isManager />
          </TabsContent>
          <TabsContent value="attivita" className="space-y-6">
            <AgentActivitySection isManager />
          </TabsContent>
          <TabsContent value="mio">
            <MyQuarterDashboard />
            <div className="mt-6">
              <RankingCard isManager />
            </div>
          </TabsContent>
        </Tabs>
      ) : (
        <>
          <MyQuarterDashboard />
          <RankingCard isManager={false} />
        </>
      )}
    </div>
  );
}
