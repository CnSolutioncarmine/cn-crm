import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DollarSign,
  FileText,
  Clock,
  Package,
  Check,
  X,
  AlertCircle,
  Loader2,
  ShieldCheck,
  Timer,
  Ban,
  Receipt,
  RotateCcw,
} from "lucide-react";
import { useUpdateTicket, Ticket } from "@/hooks/useTickets";
import { useCarnetBalance } from "@/hooks/useCarnetTransactions";
import { toast } from "sonner";
import { useDefaultPriceList } from "@/hooks/useServicePriceLists";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { cn } from "@/lib/utils";

interface BillingItem {
  id: string;
  type: 'labor' | 'material' | 'other';
  description: string;
  quantity: number;
  unitCost: number;
  total: number;
  selected: boolean;
}

interface TicketBillingPanelProps {
  ticket: Ticket;
  laborData?: Array<{ id: string; duration_minutes: number; hourly_rate: number; labor_type: string }>;
  materialsData?: Array<{ id: string; consumable_name: string; quantity: number; unit_cost: number }>;
}

type ContractType = 'full_service' | 'noleggio' | 'manutenzione' | 'carnet_ore' | string;

const COVERED_CONTRACT_TYPES: ContractType[] = ['full_service', 'noleggio', 'manutenzione', 'noleggio_finanziato'];

export function TicketBillingPanel({ ticket, laborData = [], materialsData = [] }: TicketBillingPanelProps) {
  const updateTicket = useUpdateTicket();
  const ticketData = ticket as any;
  const directContractId = ticketData.contract_id as string | null;
  const machineId = ticketData.machine_id as string | null;
  const clientId = ticketData.client_id as string | null;
  const billable = ticketData.billable as boolean | null;
  const laborHours = ticketData.labor_hours as number | null;
  const forceBillableOverride = ticketData.force_billable_override === true;
  const forceBillableReason = (ticketData.force_billable_reason || "") as string;

  // Resolve contract: direct > contract_machines > legacy machine_id > carnet client
  const { data: resolvedContractId } = useQuery({
    queryKey: ["resolve_contract_for_billing", directContractId, machineId, clientId],
    queryFn: async () => {
      if (directContractId) return directContractId;

      // Check contract_machines junction
      if (machineId) {
        const { data: cmData } = await supabase
          .from("contract_machines")
          .select("contracts!inner(id, status)")
          .eq("machine_id", machineId)
          .is("end_date", null)
          .limit(1);

        if (cmData && cmData.length > 0) {
          const c = (cmData[0] as any).contracts;
          if (c && ["attivo", "bozza"].includes(c.status)) return c.id as string;
        }

        // Legacy contracts.machine_id
        const { data: legacyData } = await supabase
          .from("contracts")
          .select("id")
          .eq("machine_id", machineId)
          .in("status", ["attivo", "bozza"])
          .limit(1)
          .maybeSingle();
        if (legacyData) return legacyData.id;
      }

      // Carnet ore client-level
      if (clientId) {
        const { data: carnet } = await supabase
          .from("contracts")
          .select("id")
          .eq("client_id", clientId)
          .eq("contract_type", "carnet_ore")
          .eq("status", "attivo")
          .is("machine_id", null)
          .limit(1)
          .maybeSingle();
        if (carnet) return carnet.id;
      }

      return null;
    },
    enabled: !!(directContractId || machineId || clientId),
    staleTime: 30_000,
  });

  const contractId = resolvedContractId ?? null;

  // Fetch contract info if contract_id exists
  const { data: contract } = useQuery({
    queryKey: ["contract_for_billing", contractId],
    queryFn: async () => {
      if (!contractId) return null;
      const { data, error } = await supabase
        .from("contracts")
        .select("id, contract_type, contract_number, carnet_hours, carnet_hours_remaining")
        .eq("id", contractId)
        .single();
      if (error) throw error;
      return data;
    },
    enabled: !!contractId,
  });

  const { data: carnetBalance } = useCarnetBalance(
    contract?.contract_type === 'carnet_ore' ? contractId : null
  );
  const { data: defaultPriceList } = useDefaultPriceList();

  // Determine billing scenario
  const contractType = contract?.contract_type as ContractType | undefined;
  const isCoveredByContract = contractId && contractType && COVERED_CONTRACT_TYPES.includes(contractType) && !forceBillableOverride;
  const isCarnet = contractId && contractType === 'carnet_ore' && !forceBillableOverride;
  const isForcedOverContract = forceBillableOverride && contractId && contractType;
  const isNotBillable = billable === false && !contractId;
  const isBillable = billable !== false && !contractId;

  // Carnet excess calculation
  const carnetExcessHours = (() => {
    if (!isCarnet || !carnetBalance || !laborHours) return 0;
    const excess = laborHours - carnetBalance.remaining;
    return excess > 0 ? excess : 0;
  })();

  const hourlyRate = defaultPriceList
    ? (ticketData.intervention_type === 'remote'
        ? defaultPriceList.hourly_rate_remote
        : defaultPriceList.hourly_rate_onsite)
    : 35;

  const carnetExcessCost = carnetExcessHours * hourlyRate;

  // ---- Covered by contract ----
  if (isCoveredByContract) {
    return (
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <DollarSign className="h-5 w-5" />
              Fatturazione Ticket
            </div>
            <Badge className="bg-green-600 hover:bg-green-700 text-white">In Contratto</Badge>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center gap-3 p-4 bg-green-50 dark:bg-green-950/30 rounded-lg border border-green-200 dark:border-green-900">
            <ShieldCheck className="h-6 w-6 text-green-600 dark:text-green-400 shrink-0" />
            <div>
              <p className="font-medium text-green-700 dark:text-green-300">
                Intervento coperto da contratto
              </p>
              <p className="text-sm text-green-600 dark:text-green-400 mt-0.5">
                Contratto {contract?.contract_number || contractType} — nessuna fatturazione necessaria
              </p>
            </div>
          </div>
          <ForceBillableToggle
            ticketId={ticket.id}
            currentOverride={false}
            currentReason=""
            contractLabel={contract?.contract_number || contractType || "contratto"}
          />
        </CardContent>
      </Card>
    );
  }

  // ---- Carnet ----
  if (isCarnet) {
    const usedFromCarnet = laborHours ? Math.min(laborHours, carnetBalance?.remaining || 0) : 0;
    
    return (
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <DollarSign className="h-5 w-5" />
              Fatturazione Ticket
            </div>
            <Badge variant={carnetExcessHours > 0 ? "destructive" : "secondary"} className={carnetExcessHours > 0 ? "" : "bg-blue-600 hover:bg-blue-700 text-white"}>
              {carnetExcessHours > 0 ? "Eccedenza Carnet" : "Carnet Ore"}
            </Badge>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Carnet balance summary */}
          <div className="p-3 bg-muted/50 rounded-lg space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Ore totali carnet:</span>
              <span>{carnetBalance?.total || 0}h</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Ore già consumate:</span>
              <span>{carnetBalance?.used || 0}h</span>
            </div>
            <div className="flex justify-between font-medium">
              <span>Ore residue:</span>
              <span>{carnetBalance?.remaining || 0}h</span>
            </div>
            <Separator />
            <div className="flex justify-between">
              <span className="text-muted-foreground">Ore intervento corrente:</span>
              <span>{laborHours || 0}h</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Scalate dal carnet:</span>
              <span className="text-green-600">-{usedFromCarnet}h</span>
            </div>
          </div>

          {carnetExcessHours > 0 ? (
            <>
              <div className="flex items-center gap-3 p-3 bg-amber-50 dark:bg-amber-950/30 rounded-lg border border-amber-200 dark:border-amber-900">
                <Timer className="h-5 w-5 text-amber-600 dark:text-amber-400 shrink-0" />
                <div>
                  <p className="font-medium text-amber-700 dark:text-amber-300 text-sm">
                    Eccedenza: {carnetExcessHours.toFixed(2)}h da fatturare
                  </p>
                  <p className="text-xs text-amber-600 dark:text-amber-400 mt-0.5">
                    {carnetExcessHours.toFixed(2)}h × €{hourlyRate.toFixed(2)}/h = €{carnetExcessCost.toFixed(2)}
                  </p>
                </div>
              </div>

              <div className="bg-muted rounded-lg p-3">
                <div className="flex justify-between font-medium">
                  <span>Totale da fatturare (eccedenza):</span>
                  <span className="text-lg">€{carnetExcessCost.toFixed(2)}</span>
                </div>
              </div>
            </>
          ) : (
            <div className="flex items-center gap-3 p-3 bg-green-50 dark:bg-green-950/30 rounded-lg border border-green-200 dark:border-green-900">
              <ShieldCheck className="h-5 w-5 text-green-600 dark:text-green-400 shrink-0" />
              <div>
                <p className="font-medium text-green-700 dark:text-green-300 text-sm">
                  Ore scalate dal carnet — nessun costo aggiuntivo
                </p>
              </div>
            </div>
          )}
          <ForceBillableToggle
            ticketId={ticket.id}
            currentOverride={false}
            currentReason=""
            contractLabel={`carnet ${contract?.contract_number || ""}`.trim()}
          />
        </CardContent>
      </Card>
    );
  }

  // ---- Not billable (no contract) ----
  if (isNotBillable) {
    return (
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <DollarSign className="h-5 w-5" />
              Fatturazione Ticket
            </div>
            <Badge variant="secondary">Non a pagamento</Badge>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center gap-3 p-4 bg-muted/50 rounded-lg">
            <Ban className="h-5 w-5 text-muted-foreground shrink-0" />
            <p className="text-sm text-muted-foreground">
              Intervento non a pagamento — nessuna fatturazione prevista
            </p>
          </div>
        </CardContent>
      </Card>
    );
  }

  // ---- Forzato su contratto: comportamento billable ma con banner override ----
  // Cade nel ramo standard più sotto, costruendo voci anche dai dati del ticket

  // ---- Standard billable (no contract) — original behavior ----
  const initialItems: BillingItem[] = [
    ...laborData.map((l) => ({
      id: `labor-${l.id}`,
      type: 'labor' as const,
      description: `Manodopera: ${l.labor_type || 'Intervento'}`,
      quantity: l.duration_minutes / 60,
      unitCost: l.hourly_rate || 35,
      total: ((l.duration_minutes / 60) * (l.hourly_rate || 35)),
      selected: true,
    })),
    ...materialsData.map((m) => ({
      id: `material-${m.id}`,
      type: 'material' as const,
      description: m.consumable_name,
      quantity: m.quantity,
      unitCost: m.unit_cost || 0,
      total: (m.quantity * (m.unit_cost || 0)),
      selected: true,
    })),
  ];

  if (ticket.labor_hours && ticket.labor_hours > 0) {
    const laborCost = ticket.labor_cost || ticket.labor_hours * 35;
    initialItems.push({
      id: 'ticket-labor',
      type: 'labor',
      description: 'Manodopera (da ticket)',
      quantity: ticket.labor_hours,
      unitCost: laborCost / ticket.labor_hours,
      total: laborCost,
      selected: true,
    });
  }

  if (ticket.parts_cost && ticket.parts_cost > 0) {
    initialItems.push({
      id: 'ticket-parts',
      type: 'material',
      description: 'Ricambi (da ticket)',
      quantity: 1,
      unitCost: ticket.parts_cost,
      total: ticket.parts_cost,
      selected: true,
    });
  }

  // Se forzato e nessun costo trovato, mostra una riga placeholder modificabile
  // (il tecnico/fatturazione può poi aggiungere voci reali via altri pannelli)
  if (isForcedOverContract && initialItems.length === 0) {
    const fallbackHours = ticketData.labor_hours || 1;
    initialItems.push({
      id: 'forced-labor-placeholder',
      type: 'labor',
      description: 'Manodopera intervento (addebito forzato)',
      quantity: fallbackHours,
      unitCost: hourlyRate,
      total: fallbackHours * hourlyRate,
      selected: true,
    });
  }

  return (
    <BillableItemsList
      ticket={ticket}
      initialItems={initialItems}
      forcedOverride={forceBillableOverride}
      forcedReason={forceBillableReason}
      contractLabel={contract?.contract_number || contractType || null}
    />
  );
}

// Extracted standard billing list into sub-component for cleanliness
function BillableItemsList({
  ticket,
  initialItems,
  forcedOverride = false,
  forcedReason = "",
  contractLabel = null,
}: {
  ticket: Ticket;
  initialItems: BillingItem[];
  forcedOverride?: boolean;
  forcedReason?: string;
  contractLabel?: string | null;
}) {
  const updateTicket = useUpdateTicket();
  const [items, setItems] = useState<BillingItem[]>(initialItems);
  const [billingNotes, setBillingNotes] = useState((ticket as any).billing_notes || "");
  const [exclusionReason, setExclusionReason] = useState("");
  const billingStatus = (ticket as any).billing_status || 'pending';

  const toggleItem = (id: string) => {
    setItems(items.map(item =>
      item.id === id ? { ...item, selected: !item.selected } : item
    ));
  };

  const selectedTotal = items.filter(i => i.selected).reduce((sum, i) => sum + i.total, 0);
  const laborTotal = items.filter(i => i.selected && i.type === 'labor').reduce((sum, i) => sum + i.total, 0);
  const materialsTotal = items.filter(i => i.selected && i.type === 'material').reduce((sum, i) => sum + i.total, 0);

  const handleMarkReady = () => {
    const ticketData = ticket as any;
    if (ticketData.billable === true && !ticketData.close_otp_verified_at) {
      toast.error("OTP non ancora verificato. L'OTP deve essere verificato prima di segnare come pronto per la fatturazione.");
      return;
    }
    updateTicket.mutate({ id: ticket.id, billing_status: 'ready', billing_notes: billingNotes } as any);
  };

  const handleExclude = () => {
    if (!exclusionReason.trim()) return;
    updateTicket.mutate({ id: ticket.id, billing_status: 'excluded', billing_notes: exclusionReason } as any);
  };

  const billingStatusConfig: Record<string, { label: string; variant: "default" | "secondary" | "destructive" | "outline" }> = {
    pending: { label: "In attesa", variant: "secondary" },
    ready: { label: "Pronto", variant: "default" },
    billed: { label: "Fatturato", variant: "outline" },
    excluded: { label: "Escluso", variant: "destructive" },
  };
  const currentStatus = billingStatusConfig[billingStatus];

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <DollarSign className="h-5 w-5" />
            Fatturazione Ticket
          </div>
          <div className="flex items-center gap-2">
            {forcedOverride && (
              <Badge className="bg-amber-500 hover:bg-amber-500/90 text-white">Addebito Forzato</Badge>
            )}
            <Badge variant={currentStatus.variant}>{currentStatus.label}</Badge>
          </div>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {forcedOverride && (
          <div className="flex items-start gap-3 p-3 bg-amber-50 dark:bg-amber-950/30 rounded-lg border border-amber-200 dark:border-amber-900">
            <Receipt className="h-5 w-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-amber-700 dark:text-amber-300">
                Addebito forzato (override del contratto{contractLabel ? ` ${contractLabel}` : ""})
              </p>
              {forcedReason && (
                <p className="text-xs text-amber-700/80 dark:text-amber-300/80 mt-0.5 whitespace-pre-wrap">
                  Motivo: {forcedReason}
                </p>
              )}
            </div>
            <Button
              variant="ghost"
              size="sm"
              className="h-7 px-2 text-xs"
              onClick={() =>
                updateTicket.mutate({
                  id: ticket.id,
                  force_billable_override: false,
                  force_billable_reason: null,
                  force_billable_at: null,
                  force_billable_by: null,
                } as any, {
                  onSuccess: () => toast.success("Addebito forzato annullato"),
                })
              }
            >
              <RotateCcw className="h-3.5 w-3.5 mr-1" />
              Annulla
            </Button>
          </div>
        )}
        {items.length > 0 ? (
          <div className="space-y-2">
            <Label className="text-sm font-medium">Voci da fatturare</Label>
            <div className="border rounded-lg divide-y">
              {items.map((item) => (
                <div
                  key={item.id}
                  className={cn(
                    "flex items-center gap-3 p-3 transition-colors",
                    !item.selected && "bg-muted/50 opacity-60"
                  )}
                >
                  <Checkbox
                    checked={item.selected}
                    onCheckedChange={() => toggleItem(item.id)}
                    disabled={billingStatus === 'billed'}
                  />
                  <div className="p-1.5 rounded bg-muted">
                    {item.type === 'labor' ? (
                      <Clock className="h-3.5 w-3.5 text-blue-500" />
                    ) : (
                      <Package className="h-3.5 w-3.5 text-orange-500" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">{item.description}</p>
                    <p className="text-xs text-muted-foreground">
                      {item.quantity.toFixed(2)} x €{item.unitCost.toFixed(2)}
                    </p>
                  </div>
                  <span className={cn(
                    "font-medium",
                    item.selected ? "text-foreground" : "text-muted-foreground line-through"
                  )}>
                    €{item.total.toFixed(2)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="text-center py-4 text-muted-foreground border rounded-lg">
            <AlertCircle className="h-6 w-6 mx-auto mb-2 opacity-50" />
            <p className="text-sm">Nessun costo registrato per questo ticket</p>
          </div>
        )}

        {items.length > 0 && (
          <div className="bg-muted rounded-lg p-3 space-y-1">
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Manodopera:</span>
              <span>€{laborTotal.toFixed(2)}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Materiali:</span>
              <span>€{materialsTotal.toFixed(2)}</span>
            </div>
            <Separator className="my-2" />
            <div className="flex justify-between font-medium">
              <span>Totale selezionato:</span>
              <span className="text-lg">€{selectedTotal.toFixed(2)}</span>
            </div>
          </div>
        )}

        <div className="space-y-2">
          <Label htmlFor="billing-notes">Note fatturazione</Label>
          <Textarea
            id="billing-notes"
            value={billingNotes}
            onChange={(e) => setBillingNotes(e.target.value)}
            placeholder="Note aggiuntive per la fattura..."
            rows={2}
            disabled={billingStatus === 'billed'}
          />
        </div>

        {billingStatus !== 'billed' && (
          <div className="space-y-3">
            {billingStatus !== 'ready' && (
              <Button
                onClick={handleMarkReady}
                disabled={updateTicket.isPending || items.filter(i => i.selected).length === 0}
                className="w-full"
              >
                {updateTicket.isPending ? (
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                ) : (
                  <Check className="h-4 w-4 mr-2" />
                )}
                Segna come pronto per fatturazione
              </Button>
            )}

            {billingStatus !== 'excluded' && (
              <div className="space-y-2">
                <div className="flex gap-2">
                  <Input
                    placeholder="Motivo esclusione..."
                    value={exclusionReason}
                    onChange={(e) => setExclusionReason(e.target.value)}
                    className="flex-1"
                  />
                  <Button
                    variant="outline"
                    onClick={handleExclude}
                    disabled={updateTicket.isPending || !exclusionReason.trim()}
                  >
                    <X className="h-4 w-4 mr-1" />
                    Escludi
                  </Button>
                </div>
              </div>
            )}
          </div>
        )}

        {billingStatus === 'billed' && (
          <div className="flex items-center gap-2 p-3 bg-green-50 dark:bg-green-950/30 rounded-lg text-green-700 dark:text-green-400">
            <FileText className="h-5 w-5" />
            <span className="text-sm font-medium">Ticket già fatturato</span>
          </div>
        )}

        {billingStatus === 'excluded' && (
          <div className="flex items-center gap-2 p-3 bg-red-50 dark:bg-red-950/30 rounded-lg text-red-700 dark:text-red-400">
            <X className="h-5 w-5" />
            <div>
              <span className="text-sm font-medium">Ticket escluso dalla fatturazione</span>
              {billingNotes && (
                <p className="text-xs opacity-80">{billingNotes}</p>
              )}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

// ---------- Force Billable Toggle ----------
function ForceBillableToggle({
  ticketId,
  currentOverride,
  currentReason,
  contractLabel,
}: {
  ticketId: string;
  currentOverride: boolean;
  currentReason: string;
  contractLabel: string;
}) {
  const updateTicket = useUpdateTicket();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState(currentReason || "");

  const handleConfirm = async () => {
    if (!reason.trim() || reason.trim().length < 5) {
      toast.error("Inserisci una motivazione (almeno 5 caratteri)");
      return;
    }
    const { data: sess } = await supabase.auth.getUser();
    updateTicket.mutate(
      {
        id: ticketId,
        force_billable_override: true,
        force_billable_reason: reason.trim(),
        force_billable_at: new Date().toISOString(),
        force_billable_by: sess?.user?.id ?? null,
        billing_status: 'pending',
      } as any,
      {
        onSuccess: () => {
          toast.success("Intervento marcato come da addebitare");
          setOpen(false);
        },
        onError: (e: any) => toast.error(e?.message || "Errore"),
      }
    );
  };

  return (
    <>
      <div className="mt-4 pt-4 border-t flex items-center justify-between gap-3">
        <div className="text-xs text-muted-foreground">
          Vuoi addebitare comunque questo intervento al cliente?
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => setOpen(true)}
          className="border-amber-400 text-amber-700 hover:bg-amber-50 dark:hover:bg-amber-950/30"
        >
          <Receipt className="h-3.5 w-3.5 mr-1.5" />
          Forza addebito
        </Button>
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Forza addebito intervento</DialogTitle>
            <DialogDescription>
              L'intervento è coperto dal {contractLabel}. Confermando, verrà comunque
              addebitato al cliente e gestito come ticket a pagamento. La motivazione
              sarà tracciata nello storico.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="force-reason">Motivazione *</Label>
            <Textarea
              id="force-reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Es. Intervento fuori condizioni contrattuali, danno per uso improprio, richiesta extra cliente..."
              rows={4}
            />
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setOpen(false)}>
              Annulla
            </Button>
            <Button
              onClick={handleConfirm}
              disabled={updateTicket.isPending || reason.trim().length < 5}
              className="bg-amber-500 hover:bg-amber-600 text-white"
            >
              {updateTicket.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Conferma addebito
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
