import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Progress } from "@/components/ui/progress";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { 
  Building2, 
  MapPin, 
  Phone, 
  Mail, 
  FileText, 
  Calendar, 
  CheckCircle, 
  XCircle,
  Clock,
  Percent,
  RefreshCw,
  Printer,
  TrendingUp,
  AlertTriangle,
  Monitor,
} from "lucide-react";
import { format, differenceInDays } from "date-fns";
import { it } from "date-fns/locale";
import { Contract, useUpdateContract } from "@/hooks/useContracts";
import { EditableField } from "@/components/ui/EditableField";
import { toast } from "sonner";

interface ContractSummaryTabProps {
  contract: Contract;
  client?: {
    id: string;
    company_name: string;
    legal_address?: string | null;
    installation_address?: string | null;
    vat_number?: string | null;
    fiscal_code?: string | null;
    decision_maker_phone?: string | null;
    decision_maker_email?: string | null;
  } | null;
  machine?: {
    id: string;
    brand: string;
    model: string;
    serial_number: string;
    installation_address?: string | null;
  } | null;
}

const frequencyLabels: Record<string, string> = {
  mensile: "Mensile",
  trimestrale: "Trimestrale",
  semestrale: "Semestrale",
  annuale: "Annuale",
  biennale: "Biennale",
  quinquennale: "Quinquennale",
};

const frequencyOptions = Object.entries(frequencyLabels).map(([value, label]) => ({ value, label }));

const slaLabels: Record<string, string> = {
  "8h": "8 ore",
  "24h": "24 ore",
  "48h": "48 ore",
};

const slaOptions = Object.entries(slaLabels).map(([value, label]) => ({ value, label }));

export function ContractSummaryTab({ contract, client, machine }: ContractSummaryTabProps) {
  const isCarnet = contract.contract_type === "carnet_ore";
  const isComputer = (contract.contract_type as string) === "noleggio_computer" || (contract.contract_type as string) === "assistenza_firewall";
  const updateContract = useUpdateContract();

  // Fetch contract machines with MPS data
  const { data: contractMachinesWithMps } = useQuery({
    queryKey: ["contract-machines-mps", contract.id],
    queryFn: async () => {
      const { data: cms, error } = await supabase
        .from("contract_machines")
        .select(`
          id,
          machine:machines(id, brand, model, serial_number, machine_type)
        `)
        .eq("contract_id", contract.id)
        .is("end_date", null);

      if (error) throw error;
      if (!cms || cms.length === 0) return [];

      // Fetch MPS data for these machines
      const machineIds = cms.map((cm: any) => cm.machine?.id).filter(Boolean);
      const { data: mpsData } = await supabase
        .from("mps_device_cache")
        .select("machine_id, counter_mono, counter_color, monthly_mono_volume, monthly_color_volume, toner_black, toner_cyan, toner_magenta, toner_yellow, alerts_data, product_brand, product_model, last_update, page_coverage, color_coverage")
        .in("machine_id", machineIds);

      return cms.map((cm: any) => {
        const mps = (mpsData || []).find((m: any) => m.machine_id === cm.machine?.id);
        const totalCopies = (mps?.counter_mono || 0) + (mps?.counter_color || 0);
        const monthlyTotal = (mps?.monthly_mono_volume || 0) + (mps?.monthly_color_volume || 0);
        
        // Calculate average PAGE coverage: prefer page_coverage from MPS cache, fallback to alert calculation
        let avgCoverage: number | null = mps?.page_coverage ?? null;
        if (avgCoverage == null && mps?.alerts_data && Array.isArray(mps.alerts_data)) {
          const tonerAlerts = mps.alerts_data.filter((a: any) => a.SupplyType === 3 || a.SupplyTypeDescription === 'Toner');
          const coverages: number[] = [];
          
          for (const alert of tonerAlerts) {
            const a = alert as any;
            const initialPct = a.InitialResidualPercentage;
            const actualPct = a.ActualResidualPercentage;
            const initialTotal = (a.InitialMono || 0) + (a.InitialColor || 0);
            const actualTotal = (a.ActualMono || 0) + (a.ActualColor || 0);
            const pagesPrinted = actualTotal - initialTotal;
            const tonerConsumedPct = (initialPct || 0) - (actualPct || 0);
            
            if (pagesPrinted > 100 && tonerConsumedPct > 1) {
              const brand = mps.product_brand || cm.machine?.brand || '';
              const model = mps.product_model || cm.machine?.model || '';
              const fullName = `${brand} ${model}`.toUpperCase();
              let nominalYield = 12000;
              const yieldMap: Record<string, number> = {
                'EPSON WF-M5799': 40000, 'EPSON WF-C5790': 10000,
                'KYOCERA ECOSYS': 15000, 'KYOCERA TASKalfa': 25000,
                'RICOH IM C': 22000, 'RICOH MP C': 18000,
              };
              for (const [key, y] of Object.entries(yieldMap)) {
                if (fullName.includes(key.toUpperCase())) { nominalYield = y; break; }
              }
              
              const estimatedPagesAt5 = nominalYield * (tonerConsumedPct / 100);
              const cov = 5 * (estimatedPagesAt5 / pagesPrinted);
              if (cov > 0 && cov < 100) coverages.push(cov);
            }
          }
          
          if (coverages.length > 0) {
            avgCoverage = coverages.reduce((a, b) => a + b, 0) / coverages.length;
          }
        }

        // Determine if machine is color based on machine_type field
        const isColor = cm.machine?.machine_type === 'colore';

        return {
          id: cm.id,
          machine: cm.machine,
          isColor,
          mps: mps ? {
            counterMono: mps.counter_mono,
            counterColor: mps.counter_color,
            totalCopies,
            monthlyMono: mps.monthly_mono_volume,
            monthlyColor: mps.monthly_color_volume,
            monthlyTotal,
            avgCoverage,
            colorCoverage: mps.color_coverage as number | null,
            lastUpdate: mps.last_update,
            tonerBlack: mps.toner_black,
            tonerCyan: mps.toner_cyan,
            tonerMagenta: mps.toner_magenta,
            tonerYellow: mps.toner_yellow,
            isColor,
          } : null,
        };
      });
    },
    enabled: !!contract.id,
  });

  // Calculate contract progress
  const totalDays = differenceInDays(new Date(contract.end_date), new Date(contract.start_date));
  const elapsedDays = differenceInDays(new Date(), new Date(contract.start_date));
  const progressPercent = Math.min(100, Math.max(0, (elapsedDays / totalDays) * 100));
  const daysRemaining = Math.max(0, totalDays - elapsedDays);
  const isExpiring = daysRemaining > 0 && daysRemaining <= 30;

  const handleUpdateField = async (field: string, value: any) => {
    try {
      await updateContract.mutateAsync({
        id: contract.id,
        [field]: value,
      });
      toast.success("Campo aggiornato");
    } catch (error) {
      console.error(error);
      toast.error("Errore durante l'aggiornamento");
      throw error;
    }
  };

  return (
    <div className="space-y-6">
      {/* Contract Progress Card */}
      <Card className="bg-gradient-to-r from-primary/5 to-primary/10 border-primary/20">
        <CardContent className="pt-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <h3 className="font-semibold text-lg">Stato Contratto</h3>
              <p className="text-sm text-muted-foreground">
                {format(new Date(contract.start_date), "dd MMMM yyyy", { locale: it })} - {format(new Date(contract.end_date), "dd MMMM yyyy", { locale: it })}
              </p>
            </div>
            <div className="flex items-center gap-4">
              <div className="text-right">
                <p className="text-2xl font-bold text-primary">{Math.round(progressPercent)}%</p>
                <p className="text-xs text-muted-foreground">completato</p>
              </div>
              {isExpiring && (
                <Badge variant="outline" className="bg-amber-500/10 text-amber-600 border-amber-500/20">
                  <AlertTriangle className="h-3 w-3 mr-1" />
                  Scade tra {daysRemaining} giorni
                </Badge>
              )}
            </div>
          </div>
          <Progress value={progressPercent} className="mt-4 h-2" />
          <div className="flex justify-between mt-2 text-xs text-muted-foreground">
            <span>{elapsedDays} giorni trascorsi</span>
            <span>{daysRemaining} giorni rimanenti</span>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {/* Client Info */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <Building2 className="h-5 w-5" />
              Cliente
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <p className="font-semibold text-lg">{client?.company_name || "Non specificato"}</p>
              {client?.vat_number && (
                <p className="text-sm text-muted-foreground">P.IVA: {client.vat_number}</p>
              )}
              {client?.fiscal_code && (
                <p className="text-sm text-muted-foreground">C.F.: {client.fiscal_code}</p>
              )}
            </div>

            <Separator />

            <div className="space-y-2">
              {client?.legal_address && (
                <div className="flex items-start gap-2">
                  <MapPin className="h-4 w-4 text-muted-foreground mt-0.5" />
                  <div>
                    <p className="text-sm text-muted-foreground">Sede Legale</p>
                    <p className="text-sm">{client.legal_address}</p>
                  </div>
                </div>
              )}
              {client?.decision_maker_phone && (
                <div className="flex items-center gap-2">
                  <Phone className="h-4 w-4 text-muted-foreground" />
                  <p className="text-sm">{client.decision_maker_phone}</p>
                </div>
              )}
              {client?.decision_maker_email && (
                <div className="flex items-center gap-2">
                  <Mail className="h-4 w-4 text-muted-foreground" />
                  <p className="text-sm">{client.decision_maker_email}</p>
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Machine Info */}
        {machine && (
          <Card>
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <Printer className="h-5 w-5" />
                Macchina
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <p className="font-semibold text-lg">{machine.brand} {machine.model}</p>
                <p className="text-sm text-muted-foreground font-mono">S/N: {machine.serial_number}</p>
              </div>
              {machine.installation_address && (
                <>
                  <Separator />
                  <div className="flex items-start gap-2">
                    <MapPin className="h-4 w-4 text-muted-foreground mt-0.5" />
                    <div>
                      <p className="text-sm text-muted-foreground">Indirizzo installazione</p>
                      <p className="text-sm">{machine.installation_address}</p>
                    </div>
                  </div>
                </>
              )}
            </CardContent>
          </Card>
        )}

        {/* Contract Details */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <FileText className="h-5 w-5" />
              Dettagli Contratto
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <EditableField
                label="Data Inizio"
                value={contract.start_date}
                type="date"
                onSave={(value) => handleUpdateField("start_date", value)}
              />
              <EditableField
                label="Data Fine"
                value={contract.end_date}
                type="date"
                onSave={(value) => handleUpdateField("end_date", value)}
              />
            </div>

            <Separator />

            {/* Included Services - adapted for computer */}
            <div>
              <p className="text-sm font-medium mb-2">Servizi Inclusi</p>
              <div className="flex flex-wrap gap-2">
                {!isComputer && (
                  <>
                    {contract.toner_included ? (
                      <Badge variant="outline" className="gap-1 bg-emerald-500/10 text-emerald-600 border-emerald-500/20">
                        <CheckCircle className="h-3 w-3" /> Toner
                      </Badge>
                    ) : (
                      <Badge variant="outline" className="gap-1 bg-red-500/10 text-red-600 border-red-500/20">
                        <XCircle className="h-3 w-3" /> Toner
                      </Badge>
                    )}
                  </>
                )}
                {contract.assistance_included ? (
                  <Badge variant="outline" className="gap-1 bg-emerald-500/10 text-emerald-600 border-emerald-500/20">
                    <CheckCircle className="h-3 w-3" /> Assistenza
                  </Badge>
                ) : (
                  <Badge variant="outline" className="gap-1 bg-red-500/10 text-red-600 border-red-500/20">
                    <XCircle className="h-3 w-3" /> Assistenza
                  </Badge>
                )}
                {!isComputer && (
                  <>
                    {contract.parts_included ? (
                      <Badge variant="outline" className="gap-1 bg-emerald-500/10 text-emerald-600 border-emerald-500/20">
                        <CheckCircle className="h-3 w-3" /> Ricambi
                      </Badge>
                    ) : (
                      <Badge variant="outline" className="gap-1 bg-red-500/10 text-red-600 border-red-500/20">
                        <XCircle className="h-3 w-3" /> Ricambi
                      </Badge>
                    )}
                  </>
                )}
              </div>
            </div>

            <Separator />

            {/* SLA & Options */}
            <div className="grid grid-cols-2 gap-4">
              <EditableField
                label="SLA"
                value={contract.sla || ""}
                type="select"
                options={slaOptions}
                onSave={(value) => handleUpdateField("sla", value)}
              />
              {contract.auto_renewal && (
                <div>
                  <p className="text-sm text-muted-foreground">Rinnovo Automatico</p>
                  <p className="font-medium flex items-center gap-1">
                    <RefreshCw className="h-4 w-4 text-muted-foreground" />
                    {contract.renewal_months} mesi
                  </p>
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Pricing */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <TrendingUp className="h-5 w-5" />
              Condizioni Economiche
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {isCarnet ? (
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <EditableField
                  label="Ore Totali"
                  value={contract.carnet_hours || 0}
                  type="number"
                  onSave={(value) => handleUpdateField("carnet_hours", value)}
                />
                <div>
                  <p className="text-sm text-muted-foreground">Ore Rimanenti</p>
                  <p className="text-xl font-bold text-primary">{contract.carnet_hours_remaining}</p>
                </div>
                <EditableField
                  label="Tariffa Oraria €"
                  value={contract.carnet_hourly_rate || 0}
                  type="number"
                  onSave={(value) => handleUpdateField("carnet_hourly_rate", value)}
                />
              </div>
            ) : (
              <>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  <EditableField
                    label="Canone €"
                    value={contract.monthly_fee}
                    type="number"
                    onSave={(value) => handleUpdateField("monthly_fee", value)}
                  />
                  <EditableField
                    label="Frequenza Fatturazione"
                    value={contract.fee_billing_frequency || "mensile"}
                    type="select"
                    options={frequencyOptions}
                    onSave={(value) => handleUpdateField("fee_billing_frequency", value)}
                  />
                  <EditableField
                    label="Giorno Fatturazione"
                    value={contract.billing_day || 1}
                    type="number"
                    onSave={(value) => handleUpdateField("billing_day", value)}
                  />
                  {contract.istat_indexed && (
                    <div>
                      <p className="text-sm text-muted-foreground">ISTAT</p>
                      <p className="font-medium flex items-center gap-1">
                        <Percent className="h-4 w-4 text-muted-foreground" />
                        {contract.istat_percentage}%
                      </p>
                    </div>
                  )}
                </div>

                {!isComputer && (
                <>
                <Separator />

                <div>
                  <div className="flex items-center gap-2 mb-3">
                    <p className="text-sm font-medium">
                      {contract.threshold_type === "absolute" ? "Soglia Assoluta" : "Copie Incluse"}
                    </p>
                    {contract.threshold_type === "absolute" && (
                      <Badge variant="secondary" className="text-[10px]">Soglia sull'intera durata contrattuale</Badge>
                    )}
                  </div>
                  {contract.threshold_type === "absolute" ? (
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                      <div className="p-3 rounded-lg bg-muted/50">
                        <p className="text-xs text-muted-foreground mb-1">Soglia B/N</p>
                        <p className="font-medium">{contract.absolute_threshold_mono?.toLocaleString("it-IT") || 0}</p>
                      </div>
                      <div className="p-3 rounded-lg bg-muted/50">
                        <p className="text-xs text-muted-foreground mb-1">Costo Extra B/N €</p>
                        <p className="font-medium">{contract.extra_copy_cost_bw || 0}</p>
                      </div>
                      <div className="p-3 rounded-lg bg-muted/50">
                        <p className="text-xs text-muted-foreground mb-1">Soglia Colore</p>
                        <p className="font-medium">{contract.absolute_threshold_color?.toLocaleString("it-IT") || 0}</p>
                      </div>
                      <div className="p-3 rounded-lg bg-muted/50">
                        <p className="text-xs text-muted-foreground mb-1">Costo Extra Colore €</p>
                        <p className="font-medium">{contract.extra_copy_cost_color || 0}</p>
                      </div>
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                      <div className="p-3 rounded-lg bg-muted/50">
                        <EditableField
                          label="B/N Incluse"
                          value={contract.included_copies_bw || 0}
                          type="number"
                          onSave={(value) => handleUpdateField("included_copies_bw", value)}
                        />
                      </div>
                      <div className="p-3 rounded-lg bg-muted/50">
                        <EditableField
                          label="Costo Extra B/N €"
                          value={contract.extra_copy_cost_bw || 0}
                          type="number"
                          onSave={(value) => handleUpdateField("extra_copy_cost_bw", value)}
                        />
                      </div>
                      <div className="p-3 rounded-lg bg-muted/50">
                        <EditableField
                          label="Colore Incluse"
                          value={contract.included_copies_color || 0}
                          type="number"
                          onSave={(value) => handleUpdateField("included_copies_color", value)}
                        />
                      </div>
                      <div className="p-3 rounded-lg bg-muted/50">
                        <EditableField
                          label="Costo Extra Colore €"
                          value={contract.extra_copy_cost_color || 0}
                          type="number"
                          onSave={(value) => handleUpdateField("extra_copy_cost_color", value)}
                        />
                      </div>
                    </div>
                  )}
                </div>
                </>
                )}
              </>
            )}

            {contract.installation_cost > 0 && (
              <>
                <Separator />
                <EditableField
                  label="Costo Installazione €"
                  value={contract.installation_cost}
                  type="number"
                  onSave={(value) => handleUpdateField("installation_cost", value)}
                />
                {(contract as any).installation_invoiced_at ? (
                  <p className="text-xs text-green-600 dark:text-green-400 -mt-2">
                    ✓ Installazione fatturata il {new Date((contract as any).installation_invoiced_at).toLocaleDateString("it-IT")}
                    {(contract as any).installation_invoice_number ? ` (${(contract as any).installation_invoice_number})` : ""}
                  </p>
                ) : (
                  <p className="text-xs text-amber-600 dark:text-amber-400 -mt-2">
                    ⚠ Installazione da fatturare — verrà aggiunta al primo canone
                  </p>
                )}
              </>
            )}
          </CardContent>
        </Card>

        {/* Notes */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Note</CardTitle>
          </CardHeader>
          <CardContent>
            <EditableField
              label=""
              value={contract.notes || ""}
              type="textarea"
              onSave={(value) => handleUpdateField("notes", value)}
            />
          </CardContent>
        </Card>
      </div>

      {/* Contract Machines with MPS Data - hide for computer */}
      {!isComputer && contractMachinesWithMps && contractMachinesWithMps.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <Monitor className="h-5 w-5" />
              Macchine in Contratto
              <Badge variant="secondary" className="ml-auto">{contractMachinesWithMps.length}</Badge>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Macchina</TableHead>
                  <TableHead>Seriale</TableHead>
                  <TableHead className="text-right">Media Mensile</TableHead>
                  <TableHead className="text-right">Copie Totali</TableHead>
                  <TableHead className="text-right">Copertura Media</TableHead>
                  <TableHead className="text-right">Toner</TableHead>
                  <TableHead className="text-right">Ultima Comunicazione</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {contractMachinesWithMps.map((cm: any) => (
                  <TableRow key={cm.id}>
                    <TableCell className="font-medium">
                      {cm.machine?.brand} {cm.machine?.model}
                    </TableCell>
                    <TableCell className="font-mono text-sm text-muted-foreground">
                      {cm.machine?.serial_number}
                    </TableCell>
                    <TableCell className="text-right">
                      {cm.mps ? (
                        <div className="space-y-0.5">
                          <div className="font-medium">B/N: {(cm.mps.monthlyMono || 0).toLocaleString("it-IT")}</div>
                          {cm.mps.isColor && (
                            <div className="text-xs text-muted-foreground">
                              Col: {(cm.mps.monthlyColor || 0).toLocaleString("it-IT")}
                            </div>
                          )}
                        </div>
                      ) : (
                        <span className="text-muted-foreground text-sm">N/D</span>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      {cm.mps ? (
                        <div className="space-y-0.5">
                          <div className="font-medium">B/N: {(cm.mps.counterMono || 0).toLocaleString("it-IT")}</div>
                          {cm.mps.isColor && (
                            <div className="text-xs text-muted-foreground">
                              Col: {(cm.mps.counterColor || 0).toLocaleString("it-IT")}
                            </div>
                          )}
                        </div>
                      ) : (
                        <span className="text-muted-foreground text-sm">N/D</span>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      {cm.mps && (cm.mps.avgCoverage != null || cm.mps.colorCoverage != null) ? (
                        <div className="space-y-0.5">
                          {cm.mps.avgCoverage != null && (
                            <div className="font-medium text-sm">B/N: {cm.mps.avgCoverage.toFixed(1)}%</div>
                          )}
                          {cm.mps.colorCoverage != null && (
                            <div className="font-medium text-sm text-blue-600">Col: {cm.mps.colorCoverage.toFixed(1)}%</div>
                          )}
                        </div>
                      ) : (
                        <span className="text-muted-foreground text-sm">N/D</span>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      {cm.mps ? (
                        <div className="flex items-center justify-end gap-1.5 flex-wrap">
                          {cm.mps.tonerBlack != null && (
                            <div className="flex items-center gap-1">
                              <div className="w-2.5 h-2.5 rounded-full bg-gray-900 dark:bg-gray-100" />
                              <span className="text-xs font-medium">{cm.mps.tonerBlack}%</span>
                            </div>
                          )}
                          {cm.mps.tonerCyan != null && (
                            <div className="flex items-center gap-1">
                              <div className="w-2.5 h-2.5 rounded-full bg-cyan-500" />
                              <span className="text-xs font-medium">{cm.mps.tonerCyan}%</span>
                            </div>
                          )}
                          {cm.mps.tonerMagenta != null && (
                            <div className="flex items-center gap-1">
                              <div className="w-2.5 h-2.5 rounded-full bg-pink-500" />
                              <span className="text-xs font-medium">{cm.mps.tonerMagenta}%</span>
                            </div>
                          )}
                          {cm.mps.tonerYellow != null && (
                            <div className="flex items-center gap-1">
                              <div className="w-2.5 h-2.5 rounded-full bg-yellow-400" />
                              <span className="text-xs font-medium">{cm.mps.tonerYellow}%</span>
                            </div>
                          )}
                          {cm.mps.tonerBlack == null && cm.mps.tonerCyan == null && cm.mps.tonerMagenta == null && cm.mps.tonerYellow == null && (
                            <span className="text-muted-foreground text-sm">N/D</span>
                          )}
                        </div>
                      ) : (
                        <span className="text-muted-foreground text-sm">N/D</span>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      {cm.mps?.lastUpdate ? (
                        <span className="text-sm">{new Date(cm.mps.lastUpdate).toLocaleDateString("it-IT", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" })}</span>
                      ) : (
                        <span className="text-muted-foreground text-sm">N/D</span>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            {contractMachinesWithMps.some((cm: any) => !cm.mps) && (
              <p className="text-xs text-muted-foreground mt-3 flex items-center gap-1">
                <AlertTriangle className="h-3 w-3" />
                N/D = Dati MPS Monitor non disponibili per questa macchina
              </p>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}