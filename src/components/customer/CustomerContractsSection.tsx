import { format, differenceInDays, differenceInCalendarDays, addMonths, startOfMonth, endOfMonth, addQuarters, startOfQuarter, endOfQuarter, addYears, startOfYear, endOfYear, isBefore } from 'date-fns';
import { it } from 'date-fns/locale';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import {
  FileText,
  Calendar,
  TrendingUp,
  CheckCircle,
  XCircle,
  Clock,
  CreditCard,
  RefreshCw,
  AlertTriangle,
  Shield,
  Wrench,
  Printer,
  PenTool,
  StickyNote,
  Timer,
  Euro,
  Layers,
  BarChart3,
  CalendarClock,
  ArrowRight,
} from 'lucide-react';

interface Contract {
  id: string;
  contract_number: string;
  contract_type: string;
  start_date: string;
  end_date: string;
  duration_months: number;
  status: string;
  monthly_fee: number;
  machine_id: string | null;
  included_copies_bw: number | null;
  included_copies_color: number | null;
  extra_copy_cost_bw: number | null;
  extra_copy_cost_color: number | null;
  toner_included: boolean | null;
  assistance_included: boolean | null;
  parts_included: boolean | null;
  sla: string | null;
  auto_renewal: boolean | null;
  renewal_months: number | null;
  notice_period_client_months: number | null;
  notice_period_company_months: number | null;
  billing_day: number | null;
  fee_billing_frequency: string | null;
  copies_billing_frequency_mono: string | null;
  copies_billing_frequency_color: string | null;
  excess_copies_billing_frequency: string | null;
  payment_method: string | null;
  iban: string | null;
  notes: string | null;
  signature_status: string | null;
  signed_at: string | null;
  signed_by_name: string | null;
  threshold_type: string | null;
  absolute_threshold_mono: number | null;
  absolute_threshold_color: number | null;
  carnet_hours: number | null;
  carnet_hours_remaining: number | null;
  carnet_alert_threshold: number | null;
  carnet_hourly_rate: number | null;
  carnet_is_gift: boolean | null;
  is_gift?: boolean | null;
  istat_indexed: boolean | null;
  istat_percentage: number | null;
  annotation_1: string | null;
  annotation_2: string | null;
  annotation_3: string | null;
  machines?: { brand: string; model: string; serial_number: string };
}

interface ContractExcess {
  contractId: string;
  periodStart: string;
  periodEnd: string;
  totalCopiesBw: number;
  totalCopiesColor: number;
  includedBw: number;
  includedColor: number;
  excessBw: number;
  excessColor: number;
  excessCostBw: number;
  excessCostColor: number;
  totalExcessCost: number;
}

interface CustomerContractsSectionProps {
  contracts: Contract[];
  contractExcesses: Record<string, ContractExcess>;
  getStatusBadge: (status: string) => React.ReactNode;
}

function maskIban(iban: string | null): string {
  if (!iban || iban.length < 8) return '****';
  return iban.slice(0, 4) + ' **** **** ' + iban.slice(-4);
}

function getFrequencyLabel(freq: string | null): string {
  const map: Record<string, string> = {
    mensile: 'Mensile',
    bimestrale: 'Bimestrale',
    trimestrale: 'Trimestrale',
    quadrimestrale: 'Quadrimestrale',
    semestrale: 'Semestrale',
    annuale: 'Annuale',
  };
  return freq ? map[freq] || freq : 'N/D';
}

function getPaymentMethodLabel(method: string | null): string {
  const map: Record<string, string> = {
    bonifico: 'Bonifico',
    rid: 'RID/SDD',
    contanti: 'Contanti',
    assegno: 'Assegno',
    carta: 'Carta',
    riba: 'Ri.Ba.',
  };
  return method ? map[method] || method : 'N/D';
}

function getContractTypeLabel(type: string): string {
  const map: Record<string, string> = {
    noleggio: 'Noleggio',
    assistenza: 'Assistenza',
    full_service: 'Full Service',
    solo_copie: 'Solo Copie',
    carnet: 'Carnet Ore',
    carnet_ore: 'Carnet Ore',
  };
  return map[type] || type.replace(/_/g, ' ');
}

export function CustomerContractsSection({ contracts, contractExcesses, getStatusBadge }: CustomerContractsSectionProps) {
  return (
    <Card>
      <CardHeader className="p-3 pb-2">
        <CardTitle className="text-sm flex items-center gap-2">
          <FileText className="h-4 w-4 text-primary" />
          I Tuoi Contratti
        </CardTitle>
        <CardDescription className="text-[10px] sm:text-xs">Dettaglio completo di ogni contratto attivo</CardDescription>
      </CardHeader>
      <CardContent className="p-3 pt-0">
        <div className="space-y-4 max-h-[calc(100vh-200px)] overflow-y-auto">
          {contracts.map(contract => (
            <ContractCard
              key={contract.id}
              contract={contract}
              excess={contractExcesses[contract.id]}
              getStatusBadge={getStatusBadge}
            />
          ))}
          {contracts.length === 0 && (
            <p className="text-center text-muted-foreground py-8 text-xs">Nessun contratto</p>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

function ContractCard({
  contract,
  excess,
  getStatusBadge,
}: {
  contract: Contract;
  excess?: ContractExcess;
  getStatusBadge: (status: string) => React.ReactNode;
}) {
  const now = new Date();
  const start = new Date(contract.start_date);
  const end = new Date(contract.end_date);
  const totalDays = differenceInDays(end, start);
  const elapsed = differenceInCalendarDays(now, start);
  const remaining = differenceInCalendarDays(end, now);
  const progressPercent = totalDays > 0 ? Math.min(100, Math.max(0, (elapsed / totalDays) * 100)) : 0;

  const isCarnet = contract.contract_type === 'carnet' || contract.contract_type === 'carnet_ore';
  const isAbsolute = contract.threshold_type === 'absolute';

  return (
    <div className="rounded-lg border overflow-hidden">
      {/* Header */}
      <div className="p-2.5 sm:p-3 bg-muted/30 border-b">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="font-semibold text-xs sm:text-sm truncate flex items-center gap-1.5">
              {contract.contract_number}
              {contract.is_gift && (
                <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[8px] font-semibold">🎁 OMAGGIO</span>
              )}
            </p>
            {contract.machines && (
              <div className="flex items-center gap-1 text-[10px] text-muted-foreground mt-0.5">
                <Printer className="h-3 w-3 shrink-0" />
                <span className="truncate">{contract.machines.brand} {contract.machines.model} — {contract.machines.serial_number}</span>
              </div>
            )}
          </div>
          <div className="flex gap-1 shrink-0">
            <Badge variant="outline" className="text-[8px] sm:text-[10px] capitalize">
              {getContractTypeLabel(contract.contract_type)}
            </Badge>
            {getStatusBadge(contract.status)}
          </div>
        </div>
      </div>

      <div className="p-2.5 sm:p-3 space-y-3">
        {/* Durata e Scadenza */}
        <section>
          <SectionTitle icon={Calendar} title="Durata e Scadenza" />
          <div className="grid grid-cols-3 gap-1.5 text-[10px] sm:text-xs mt-1.5">
            <div>
              <p className="text-muted-foreground text-[9px]">Inizio</p>
              <p className="font-medium">{format(start, 'dd/MM/yyyy')}</p>
            </div>
            <div>
              <p className="text-muted-foreground text-[9px]">Fine</p>
              <p className="font-medium">{format(end, 'dd/MM/yyyy')}</p>
            </div>
            <div>
              <p className="text-muted-foreground text-[9px]">Durata</p>
              <p className="font-medium">{contract.duration_months} mesi</p>
            </div>
          </div>
          <div className="mt-2 space-y-1">
            <div className="flex justify-between text-[9px] text-muted-foreground">
              <span>{progressPercent.toFixed(0)}% trascorso</span>
              <span className={remaining <= 90 ? 'text-warning font-semibold' : ''}>
                {remaining > 0 ? `${remaining} giorni rimanenti` : 'Scaduto'}
              </span>
            </div>
            <Progress
              value={progressPercent}
              className="h-2"
            />
          </div>
          {/* Rinnovo */}
          {contract.auto_renewal && (
            <div className="flex items-center gap-1.5 mt-2 text-[10px] bg-primary/5 border border-primary/20 rounded p-1.5">
              <RefreshCw className="h-3 w-3 text-primary shrink-0" />
              <span>
                Rinnovo automatico di <strong>{contract.renewal_months || contract.duration_months} mesi</strong>
                {contract.notice_period_client_months && (
                  <> — preavviso disdetta: <strong>{contract.notice_period_client_months} mesi</strong></>
                )}
              </span>
            </div>
          )}
        </section>

        {/* Canone e Fatturazione (skip for carnet) */}
        {!isCarnet && (
          <section>
            <SectionTitle icon={Euro} title="Canone e Fatturazione" />
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 text-[10px] sm:text-xs mt-1.5">
              <div>
                <p className="text-muted-foreground text-[9px]">Canone</p>
                <p className="font-semibold text-primary">€{contract.monthly_fee.toFixed(2)}</p>
              </div>
              <div>
                <p className="text-muted-foreground text-[9px]">Frequenza</p>
                <p className="font-medium">{getFrequencyLabel(contract.fee_billing_frequency)}</p>
              </div>
              <div>
                <p className="text-muted-foreground text-[9px]">Giorno billing</p>
                <p className="font-medium">{contract.billing_day ? `${contract.billing_day} del mese` : 'N/D'}</p>
              </div>
              <div>
                <p className="text-muted-foreground text-[9px]">Pagamento</p>
                <p className="font-medium">{getPaymentMethodLabel(contract.payment_method)}</p>
              </div>
            </div>
            {contract.iban && (
              <div className="text-[9px] text-muted-foreground mt-1.5 flex items-center gap-1">
                <CreditCard className="h-3 w-3" />
                IBAN: <span className="font-mono">{maskIban(contract.iban)}</span>
              </div>
            )}
            {contract.istat_indexed && (
              <div className="text-[9px] text-muted-foreground mt-1 flex items-center gap-1">
                <TrendingUp className="h-3 w-3" />
                Indicizzato ISTAT {contract.istat_percentage ? `(${contract.istat_percentage}%)` : ''}
              </div>
            )}
          </section>
        )}

        {/* Copie Incluse / Soglia Assoluta (skip for carnet) */}
        {!isCarnet && (
          <section>
            {isAbsolute ? (
              <>
                <SectionTitle icon={Layers} title="Soglia Assoluta (monte copie)" />
                <div className="grid grid-cols-2 gap-2 mt-1.5">
                  {contract.absolute_threshold_mono != null && contract.absolute_threshold_mono > 0 && (
                    <ThresholdBar
                      label="B/N"
                      total={contract.absolute_threshold_mono}
                      used={excess ? excess.totalCopiesBw : 0}
                    />
                  )}
                  {contract.absolute_threshold_color != null && contract.absolute_threshold_color > 0 && (
                    <ThresholdBar
                      label="Colore"
                      total={contract.absolute_threshold_color}
                      used={excess ? excess.totalCopiesColor : 0}
                    />
                  )}
                </div>
              </>
            ) : (
              <>
                <SectionTitle icon={BarChart3} title="Conteggio Copie" />
                <div className="mt-1.5 space-y-2">
                  {/* Copy progress bars */}
                  <div className="grid grid-cols-1 gap-2">
                    {(contract.included_copies_bw || 0) > 0 && (
                      <CopyProgressBar
                        label="Copie B/N"
                        included={contract.included_copies_bw || 0}
                        used={excess?.totalCopiesBw ?? 0}
                        extraCost={contract.extra_copy_cost_bw || 0}
                      />
                    )}
                    {(contract.included_copies_color || 0) > 0 && (
                      <CopyProgressBar
                        label="Copie Colore"
                        included={contract.included_copies_color || 0}
                        used={excess?.totalCopiesColor ?? 0}
                        extraCost={contract.extra_copy_cost_color || 0}
                      />
                    )}
                  </div>

                  {/* Billing frequencies */}
                  <div className="bg-muted/50 rounded p-2 space-y-1.5">
                    <div className="flex items-center gap-1.5 text-[10px] font-medium">
                      <CalendarClock className="h-3 w-3 text-primary" />
                      Frequenze Fatturazione Copie
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 text-[10px]">
                      {contract.copies_billing_frequency_mono && (
                        <div>
                          <p className="text-muted-foreground text-[8px]">Conteggio B/N</p>
                          <p className="font-medium">{getFrequencyLabel(contract.copies_billing_frequency_mono)}</p>
                        </div>
                      )}
                      {contract.copies_billing_frequency_color && (
                        <div>
                          <p className="text-muted-foreground text-[8px]">Conteggio Colore</p>
                          <p className="font-medium">{getFrequencyLabel(contract.copies_billing_frequency_color)}</p>
                        </div>
                      )}
                      {contract.excess_copies_billing_frequency && (
                        <div>
                          <p className="text-muted-foreground text-[8px]">Fatt. Eccedenze</p>
                          <p className="font-medium">{getFrequencyLabel(contract.excess_copies_billing_frequency)}</p>
                        </div>
                      )}
                    </div>

                    {/* Next billing dates */}
                    <NextBillingDates 
                      contract={contract}
                    />
                  </div>
                </div>
              </>
            )}
          </section>
        )}

        {/* Eccedenze Periodo Corrente */}
        {excess && !isCarnet && (
          <section>
            <div className="bg-warning/10 border border-warning/30 p-2 rounded space-y-1.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5 text-warning">
                  <AlertTriangle className="h-3 w-3" />
                  <p className="font-semibold text-[10px]">
                    Eccedenze {format(new Date(excess.periodStart), 'MMMM yyyy', { locale: it })}
                  </p>
                </div>
                {excess.totalExcessCost > 0 && (
                  <Badge variant="outline" className="text-[8px] border-warning/50 text-warning">
                    €{excess.totalExcessCost.toFixed(2)}
                  </Badge>
                )}
              </div>
              <div className="grid grid-cols-2 gap-1.5 text-[10px]">
                <div className="bg-background/60 rounded p-1.5">
                  <p className="text-muted-foreground text-[8px]">B/N prodotte</p>
                  <div className="flex items-center justify-between">
                    <p className="font-mono font-medium">{excess.totalCopiesBw.toLocaleString()}</p>
                    {excess.excessBw > 0 && (
                      <span className="text-warning font-semibold text-[9px]">+{excess.excessBw.toLocaleString()}</span>
                    )}
                  </div>
                </div>
                <div className="bg-background/60 rounded p-1.5">
                  <p className="text-muted-foreground text-[8px]">Colore prodotte</p>
                  <div className="flex items-center justify-between">
                    <p className="font-mono font-medium">{excess.totalCopiesColor.toLocaleString()}</p>
                    {excess.excessColor > 0 && (
                      <span className="text-warning font-semibold text-[9px]">+{excess.excessColor.toLocaleString()}</span>
                    )}
                  </div>
                </div>
              </div>
              {(excess.excessBw === 0 && excess.excessColor === 0) && (
                <div className="flex items-center gap-1 text-[9px] text-primary">
                  <CheckCircle className="h-3 w-3" />
                  <span>Nessuna eccedenza nel periodo corrente</span>
                </div>
              )}
            </div>
          </section>
        )}

        {/* Carnet Ore */}
        {isCarnet && (
          <section>
            <SectionTitle icon={Timer} title="Carnet Ore" />
            <div className="mt-1.5 space-y-2">
              <div className="grid grid-cols-3 gap-1.5 text-[10px] sm:text-xs">
                <div>
                  <p className="text-muted-foreground text-[9px]">Ore acquistate</p>
                  <p className="font-semibold">{contract.carnet_hours ?? 'N/D'}</p>
                </div>
                <div>
                  <p className="text-muted-foreground text-[9px]">Ore rimanenti</p>
                  <p className={`font-semibold ${(contract.carnet_hours_remaining ?? 0) <= (contract.carnet_alert_threshold ?? 2) ? 'text-warning' : 'text-primary'}`}>
                    {contract.carnet_hours_remaining ?? 'N/D'}
                  </p>
                </div>
                <div>
                  <p className="text-muted-foreground text-[9px]">Tariffa oraria</p>
                  <p className="font-medium">€{contract.carnet_hourly_rate?.toFixed(2) || 'N/D'}</p>
                </div>
              </div>
              {contract.carnet_hours != null && contract.carnet_hours > 0 && (
                <div className="space-y-1">
                  <div className="flex justify-between text-[9px] text-muted-foreground">
                    <span>Consumo</span>
                    <span>
                      {((contract.carnet_hours - (contract.carnet_hours_remaining ?? 0)) / contract.carnet_hours * 100).toFixed(0)}% utilizzato
                    </span>
                  </div>
                  <Progress
                    value={((contract.carnet_hours - (contract.carnet_hours_remaining ?? 0)) / contract.carnet_hours) * 100}
                    className="h-2"
                  />
                </div>
              )}
              {contract.carnet_is_gift && (
                <Badge className="text-[8px] h-5 bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-300 border-0">
                  🎁 Omaggio
                </Badge>
              )}
            </div>
          </section>
        )}

        {/* Servizi Inclusi */}
        <section>
          <SectionTitle icon={Shield} title="Servizi Inclusi" />
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 mt-1.5">
            <ServiceItem label="Toner" included={contract.toner_included} />
            <ServiceItem label="Assistenza" included={contract.assistance_included} />
            <ServiceItem label="Ricambi" included={contract.parts_included} />
            <ServiceItem
              label={contract.sla ? `SLA ${contract.sla}` : 'SLA'}
              included={!!contract.sla}
            />
          </div>
        </section>

        {/* Footer: firma, note, annotazioni */}
        <div className="border-t pt-2 space-y-1.5">
          {/* Stato firma */}
          {contract.signature_status && (
            <div className="flex items-center gap-1.5 text-[10px]">
              <PenTool className="h-3 w-3 text-muted-foreground" />
              {contract.signature_status === 'signed' || contract.signed_at ? (
                <span className="text-primary">
                  Firmato {contract.signed_by_name ? `da ${contract.signed_by_name}` : ''}
                  {contract.signed_at ? ` il ${format(new Date(contract.signed_at), 'dd/MM/yyyy')}` : ''}
                </span>
              ) : (
                <span className="text-warning">In attesa di firma</span>
              )}
            </div>
          )}

          {/* Note contrattuali */}
          {contract.notes && (
            <div className="flex items-start gap-1.5 text-[10px]">
              <StickyNote className="h-3 w-3 text-muted-foreground mt-0.5 shrink-0" />
              <span className="text-muted-foreground">{contract.notes}</span>
            </div>
          )}

          {/* Annotazioni */}
          {[contract.annotation_1, contract.annotation_2, contract.annotation_3]
            .filter(Boolean)
            .map((note, i) => (
              <div key={i} className="flex items-start gap-1.5 text-[10px]">
                <StickyNote className="h-3 w-3 text-muted-foreground mt-0.5 shrink-0" />
                <span className="text-muted-foreground">{note}</span>
              </div>
            ))}
        </div>
      </div>
    </div>
  );
}

function SectionTitle({ icon: Icon, title }: { icon: React.ElementType; title: string }) {
  return (
    <div className="flex items-center gap-1.5 text-[11px] font-semibold text-foreground">
      <Icon className="h-3.5 w-3.5 text-primary" />
      {title}
    </div>
  );
}

function ServiceItem({ label, included }: { label: string; included: boolean | null }) {
  return (
    <div className={`flex items-center gap-1 text-[10px] p-1.5 rounded ${included ? 'bg-primary/5' : 'bg-muted/50'}`}>
      {included ? (
        <CheckCircle className="h-3 w-3 text-primary shrink-0" />
      ) : (
        <XCircle className="h-3 w-3 text-muted-foreground shrink-0" />
      )}
      <span className={included ? 'font-medium' : 'text-muted-foreground'}>{label}</span>
    </div>
  );
}

function ThresholdBar({ label, total, used }: { label: string; total: number; used: number }) {
  const pct = total > 0 ? Math.min(100, (used / total) * 100) : 0;
  const isOver = used > total;

  return (
    <div className="space-y-1">
      <div className="flex justify-between text-[9px]">
        <span className="font-medium">{label}</span>
        <span className={isOver ? 'text-warning font-semibold' : 'text-muted-foreground'}>
          {used.toLocaleString()} / {total.toLocaleString()}
        </span>
      </div>
      <Progress value={pct} className="h-2" />
    </div>
  );
}

function CopyProgressBar({ label, included, used, extraCost }: { label: string; included: number; used: number; extraCost: number }) {
  const pct = included > 0 ? Math.min(100, (used / included) * 100) : 0;
  const excess = Math.max(0, used - included);
  const remaining = Math.max(0, included - used);
  const isOver = used > included;
  const isNearLimit = pct >= 80 && !isOver;

  return (
    <div className="bg-muted/50 rounded p-2 space-y-1">
      <div className="flex items-center justify-between">
        <span className="text-[10px] font-medium">{label}</span>
        <span className={`text-[10px] font-mono font-semibold ${isOver ? 'text-warning' : isNearLimit ? 'text-amber-600 dark:text-amber-400' : 'text-primary'}`}>
          {used.toLocaleString()} / {included.toLocaleString()}
        </span>
      </div>
      <Progress value={pct} className={`h-2 ${isOver ? '[&>div]:bg-warning' : isNearLimit ? '[&>div]:bg-amber-500' : ''}`} />
      <div className="flex items-center justify-between text-[9px] text-muted-foreground">
        {isOver ? (
          <>
            <span className="text-warning font-medium">+{excess.toLocaleString()} eccedenti</span>
            <span>Costo extra: €{(excess * extraCost).toFixed(2)}</span>
          </>
        ) : (
          <>
            <span>{remaining.toLocaleString()} rimanenti</span>
            <span>{pct.toFixed(0)}% utilizzato</span>
          </>
        )}
      </div>
    </div>
  );
}

function getNextBillingDate(frequency: string | null, contractStart: Date): Date | null {
  if (!frequency) return null;
  const now = new Date();
  let candidate: Date;

  switch (frequency) {
    case 'mensile':
      candidate = startOfMonth(now);
      if (isBefore(candidate, now)) candidate = addMonths(candidate, 1);
      return endOfMonth(candidate);
    case 'bimestrale': {
      const monthsSinceStart = Math.floor((now.getTime() - contractStart.getTime()) / (30.44 * 24 * 60 * 60 * 1000));
      const nextPeriod = Math.ceil((monthsSinceStart + 1) / 2) * 2;
      candidate = addMonths(contractStart, nextPeriod);
      return candidate;
    }
    case 'trimestrale':
      candidate = startOfQuarter(now);
      if (isBefore(endOfQuarter(candidate), now)) candidate = addQuarters(candidate, 1);
      return endOfQuarter(candidate);
    case 'quadrimestrale': {
      const ms = Math.floor((now.getTime() - contractStart.getTime()) / (30.44 * 24 * 60 * 60 * 1000));
      const np = Math.ceil((ms + 1) / 4) * 4;
      candidate = addMonths(contractStart, np);
      return candidate;
    }
    case 'semestrale': {
      const ms2 = Math.floor((now.getTime() - contractStart.getTime()) / (30.44 * 24 * 60 * 60 * 1000));
      const np2 = Math.ceil((ms2 + 1) / 6) * 6;
      candidate = addMonths(contractStart, np2);
      return candidate;
    }
    case 'annuale':
      candidate = startOfYear(now);
      if (isBefore(candidate, now)) candidate = addYears(candidate, 1);
      return candidate;
    default:
      return null;
  }
}

function NextBillingDates({ contract }: { contract: { copies_billing_frequency_mono: string | null; excess_copies_billing_frequency: string | null; start_date: string } }) {
  const contractStart = new Date(contract.start_date);
  const nextCopies = getNextBillingDate(contract.copies_billing_frequency_mono, contractStart);
  const nextExcess = getNextBillingDate(contract.excess_copies_billing_frequency, contractStart);

  if (!nextCopies && !nextExcess) return null;

  return (
    <div className="grid grid-cols-2 gap-1.5 mt-1.5">
      {nextCopies && (
        <div className="flex items-center gap-1 text-[9px]">
          <ArrowRight className="h-2.5 w-2.5 text-primary shrink-0" />
          <span className="text-muted-foreground">Pross. conteggio:</span>
          <span className="font-medium">{format(nextCopies, 'dd/MM/yy')}</span>
        </div>
      )}
      {nextExcess && (
        <div className="flex items-center gap-1 text-[9px]">
          <ArrowRight className="h-2.5 w-2.5 text-warning shrink-0" />
          <span className="text-muted-foreground">Pross. eccedenze:</span>
          <span className="font-medium">{format(nextExcess, 'dd/MM/yy')}</span>
        </div>
      )}
    </div>
  );
}
