import { ArrowLeft, Phone, Clock, Car, Calendar, Percent, Euro, Package, MapPin, User, Calculator, ChevronDown, ChevronUp, Image as ImageIcon, History, Gift, Minus, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { ScrollArea, ScrollBar } from "@/components/ui/scroll-area";
import { Progress } from "@/components/ui/progress";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useServicePriceLists, ServicePriceList, useDefaultPriceList, calculateTicketCosts } from "@/hooks/useServicePriceLists";
import { useKmPriceTiers, KmPriceTier, calculateKmCostWithTiers } from "@/hooks/useKmPriceTiers";
import { usePriceLists, usePriceListItems, usePriceListCategories } from "@/hooks/usePriceLists";
import { useCarnetContracts, useCarnetTransactions } from "@/hooks/useCarnetContracts";
import { useCarnetPresets } from "@/hooks/useCarnetPresets";
import { calculateEstimatedDistance } from "@/hooks/useActualDistance";
import { useCompanyContext } from "@/contexts/CompanyContext";
import { supabase } from "@/integrations/supabase/client";
import { useState, useEffect, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";

interface TecnicoPriceListsProps {
  onBack?: () => void;
}

const CATEGORY_LABELS: Record<string, string> = {
  ricambi: 'Ricambi',
  noleggio: 'Noleggio',
  computer: 'Computer',
  antivirus: 'Antivirus',
  prodotti_digitali: 'Prodotti Digitali',
  switch: 'Switch',
};

const HIDDEN_CATEGORIES = ['cancelleria'];

function catLabel(cat: string) {
  return CATEGORY_LABELS[cat] || cat.charAt(0).toUpperCase() + cat.slice(1).replace(/_/g, ' ');
}

// ─── Section helpers ───
function SectionTitle({ children }: { children: React.ReactNode }) {
  return <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2 mt-4 first:mt-0">{children}</h3>;
}

function PriceItem({ icon: Icon, label, value }: { icon: React.ElementType; label: string; value: string }) {
  return (
    <div className="bg-muted/50 rounded-lg p-2 text-center">
      <Icon className="h-3.5 w-3.5 mx-auto text-muted-foreground mb-0.5" />
      <p className="text-[10px] text-muted-foreground">{label}</p>
      <p className="text-sm font-semibold">{value}</p>
    </div>
  );
}

// ─── Assistenza Tab ───
function AssistenzaTab() {
  const { data: lists, isLoading } = useServicePriceLists();
  const { data: defaultPriceList } = useDefaultPriceList();

  if (isLoading) return <div className="space-y-3 p-4">{[1, 2, 3].map(i => <Skeleton key={i} className="h-32 w-full" />)}</div>;
  if (!lists?.length) return <p className="text-center text-muted-foreground py-10">Nessun listino assistenza configurato</p>;

  return (
    <div className="space-y-4 p-4">
      {lists.map(pl => <ServicePriceCard key={pl.id} priceList={pl} />)}
      {defaultPriceList && <QuoteSimulator priceList={defaultPriceList} />}
    </div>
  );
}

function ServicePriceCard({ priceList: pl }: { priceList: ServicePriceList }) {
  const { data: kmTiers } = useKmPriceTiers(pl.id);

  return (
    <Card>
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between">
          <CardTitle className="text-base">{pl.name}</CardTitle>
          {pl.is_default && <Badge variant="secondary" className="text-[10px]">Default</Badge>}
        </div>
        {pl.description && <p className="text-xs text-muted-foreground">{pl.description}</p>}
      </CardHeader>
      <CardContent className="space-y-1">
        <SectionTitle>Tariffe Orarie</SectionTitle>
        <div className="grid grid-cols-3 gap-2">
          <PriceItem icon={Clock} label="On-site" value={`€${pl.hourly_rate_onsite}/h`} />
          <PriceItem icon={Clock} label="Lab" value={`€${pl.hourly_rate_lab}/h`} />
          <PriceItem icon={Clock} label="Remoto" value={`€${pl.hourly_rate_remote}/h`} />
        </div>

        <SectionTitle>Diritto di Chiamata</SectionTitle>
        <div className="grid grid-cols-2 gap-2">
          <PriceItem icon={Phone} label="Dir. Chiamata" value={`€${pl.call_fee}`} />
          <PriceItem icon={Calendar} label="Giornaliero" value={`€${pl.daily_rate}`} />
        </div>

        <SectionTitle>Rimborso Km</SectionTitle>
        {pl.use_km_tiers && kmTiers && kmTiers.length > 0 ? (
          <div className="bg-muted/50 rounded-lg overflow-hidden">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-border/50">
                  <th className="text-left px-2 py-1.5 text-muted-foreground font-medium">Fascia</th>
                  <th className="text-right px-2 py-1.5 text-muted-foreground font-medium">Costo</th>
                </tr>
              </thead>
              <tbody>
                {kmTiers.map((tier, i) => (
                  <tr key={tier.id} className={i % 2 === 0 ? '' : 'bg-muted/30'}>
                    <td className="px-2 py-1.5">
                      {tier.to_km ? `${tier.from_km}–${tier.to_km} km` : `oltre ${tier.from_km} km`}
                    </td>
                    <td className="px-2 py-1.5 text-right font-semibold">
                      {tier.fixed_price != null ? `€${tier.fixed_price} fisso` : `€${tier.price_per_km}/km`}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="px-2 py-1 text-[10px] text-muted-foreground border-t border-border/50">
              Km gratis: {pl.km_threshold_free} km · {pl.round_trip ? "A/R calcolato" : "Solo andata"}
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-3 gap-2">
            <PriceItem icon={Car} label="€/km" value={`€${pl.km_rate}`} />
            <PriceItem icon={Car} label="Km gratis" value={`${pl.km_threshold_free} km`} />
            <PriceItem icon={Car} label="A/R" value={pl.round_trip ? "Sì" : "No"} />
          </div>
        )}

        <SectionTitle>Maggiorazioni</SectionTitle>
        <div className="grid grid-cols-3 gap-2">
          <PriceItem icon={Percent} label="Straord." value={`×${pl.overtime_multiplier}`} />
          <PriceItem icon={Percent} label="Weekend" value={`×${pl.weekend_multiplier}`} />
          <PriceItem icon={Percent} label="Festivo" value={`×${pl.holiday_multiplier}`} />
        </div>

        <SectionTitle>Regole Fatturazione</SectionTitle>
        <div className="grid grid-cols-2 gap-2">
          <PriceItem icon={Clock} label="Min. ore" value={`${pl.min_billable_hours}h`} />
          <PriceItem icon={Euro} label="Arroton." value={
            pl.billing_rounding === 'exact' ? 'Esatto' :
              pl.billing_rounding === 'half_hour' ? '30 min' : '1 ora'
          } />
        </div>
      </CardContent>
    </Card>
  );
}

// ─── Quote Simulator ───
function QuoteSimulator({ priceList }: { priceList: ServicePriceList }) {
  const { currentCompany } = useCompanyContext();
  const [open, setOpen] = useState(false);
  const [clientId, setClientId] = useState<string>('');
  const [locationId, setLocationId] = useState<string>('');
  const [interventionType, setInterventionType] = useState<'on_site' | 'laboratory' | 'remote'>('on_site');
  const [hours, setHours] = useState<number>(1);
  const [multiplierType, setMultiplierType] = useState<string>('normale');
  const [estimatedKm, setEstimatedKm] = useState<number | null>(null);
  const [calculatingKm, setCalculatingKm] = useState(false);

  const { data: kmTiers } = useKmPriceTiers(priceList.id);

  // Load clients
  const { data: clients } = useQuery({
    queryKey: ['simulator-clients', currentCompany?.id],
    queryFn: async () => {
      const { data } = await supabase.from('clients').select('id, company_name')
        .eq('company_id', currentCompany!.id).order('company_name').limit(500);
      return data || [];
    },
    enabled: !!currentCompany?.id && open,
  });

  // Load locations for selected client
  const { data: locations } = useQuery({
    queryKey: ['simulator-locations', clientId],
    queryFn: async () => {
      const { data } = await supabase.from('client_locations')
        .select('id, location_name, address, city, province, latitude, longitude')
        .eq('client_id', clientId).order('is_primary', { ascending: false });
      return data || [];
    },
    enabled: !!clientId,
  });

  // Calculate distance when location changes
  useEffect(() => {
    if (!locationId || !currentCompany?.id || interventionType !== 'on_site') {
      setEstimatedKm(null);
      return;
    }
    const loc = locations?.find(l => l.id === locationId);
    if (!loc?.latitude || !loc?.longitude) { setEstimatedKm(null); return; }

    setCalculatingKm(true);
    calculateEstimatedDistance(currentCompany.id, loc.latitude, loc.longitude)
      .then(result => setEstimatedKm(result ? Math.round(result.distanceKm) : null))
      .catch(() => setEstimatedKm(null))
      .finally(() => setCalculatingKm(false));
  }, [locationId, currentCompany?.id, interventionType, locations]);

  // Compute costs
  const costs = useMemo(() => {
    const isOvertime = multiplierType === 'straordinario';
    const isWeekend = multiplierType === 'weekend';
    const isHoliday = multiplierType === 'festivo';
    const distKm = estimatedKm ?? 0;

    const baseCosts = calculateTicketCosts(priceList, interventionType, hours, distKm, isOvertime, isWeekend, isHoliday);

    // Override km cost with tiers if available
    if (priceList.use_km_tiers && kmTiers && kmTiers.length > 0 && interventionType === 'on_site' && distKm > 0) {
      const tierKmCost = calculateKmCostWithTiers(kmTiers, distKm, priceList.round_trip);
      return { ...baseCosts, kmCost: tierKmCost, totalCost: baseCosts.laborCost + baseCosts.callFee + tierKmCost };
    }

    return baseCosts;
  }, [priceList, interventionType, hours, estimatedKm, multiplierType, kmTiers]);

  return (
    <Card className="border-primary/30">
      <CardHeader className="pb-2 cursor-pointer" onClick={() => setOpen(!open)}>
        <div className="flex items-center justify-between">
          <CardTitle className="text-base flex items-center gap-2">
            <Calculator className="h-4 w-4 text-primary" />
            Simulatore Preventivo
          </CardTitle>
          {open ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
        </div>
      </CardHeader>
      {open && (
        <CardContent className="space-y-3">
          {/* Client */}
          <div>
            <label className="text-xs text-muted-foreground mb-1 block">Cliente</label>
            <Select value={clientId} onValueChange={(v) => { setClientId(v); setLocationId(''); setEstimatedKm(null); }}>
              <SelectTrigger className="h-9 text-xs"><SelectValue placeholder="Seleziona cliente" /></SelectTrigger>
              <SelectContent>
                {clients?.map(c => <SelectItem key={c.id} value={c.id} className="text-xs">{c.company_name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>

          {/* Location */}
          {clientId && (
            <div>
              <label className="text-xs text-muted-foreground mb-1 block">Sede</label>
              <Select value={locationId} onValueChange={setLocationId}>
                <SelectTrigger className="h-9 text-xs"><SelectValue placeholder="Seleziona sede" /></SelectTrigger>
                <SelectContent>
                  {locations?.map(l => (
                    <SelectItem key={l.id} value={l.id} className="text-xs">
                      {l.location_name || l.address} {l.city ? `- ${l.city}` : ''}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          {/* Type + Hours */}
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-xs text-muted-foreground mb-1 block">Tipo</label>
              <Select value={interventionType} onValueChange={(v: any) => setInterventionType(v)}>
                <SelectTrigger className="h-9 text-xs"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="on_site" className="text-xs">On-site</SelectItem>
                  <SelectItem value="laboratory" className="text-xs">Laboratorio</SelectItem>
                  <SelectItem value="remote" className="text-xs">Remoto</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="text-xs text-muted-foreground mb-1 block">Ore stimate</label>
              <Input type="number" min={0.5} step={0.5} value={hours} onChange={e => setHours(parseFloat(e.target.value) || 1)} className="h-9 text-xs" />
            </div>
          </div>

          {/* Multiplier */}
          <div>
            <label className="text-xs text-muted-foreground mb-1 block">Maggiorazione</label>
            <Select value={multiplierType} onValueChange={setMultiplierType}>
              <SelectTrigger className="h-9 text-xs"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="normale" className="text-xs">Normale</SelectItem>
                <SelectItem value="straordinario" className="text-xs">Straordinario (×{priceList.overtime_multiplier})</SelectItem>
                <SelectItem value="weekend" className="text-xs">Weekend (×{priceList.weekend_multiplier})</SelectItem>
                <SelectItem value="festivo" className="text-xs">Festivo (×{priceList.holiday_multiplier})</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Distance info */}
          {interventionType === 'on_site' && (
            <div className="text-xs text-muted-foreground flex items-center gap-1">
              <MapPin className="h-3 w-3" />
              {calculatingKm ? 'Calcolo distanza...' : estimatedKm != null ? `Distanza stimata: ~${estimatedKm} km` : 'Seleziona sede per calcolare km'}
            </div>
          )}

          {/* Results */}
          <div className="bg-muted/60 rounded-lg p-3 space-y-1.5">
            <div className="flex justify-between text-xs">
              <span className="text-muted-foreground">Dir. Chiamata</span>
              <span className="font-medium">€{costs.callFee.toFixed(2)}</span>
            </div>
            <div className="flex justify-between text-xs">
              <span className="text-muted-foreground">Manodopera ({costs.billableHours}h)</span>
              <span className="font-medium">€{costs.laborCost.toFixed(2)}</span>
            </div>
            {interventionType === 'on_site' && (
              <div className="flex justify-between text-xs">
                <span className="text-muted-foreground">Rimborso Km</span>
                <span className="font-medium">€{costs.kmCost.toFixed(2)}</span>
              </div>
            )}
            <div className="border-t border-border/50 pt-1.5 flex justify-between text-sm font-bold">
              <span>Totale</span>
              <span className="text-primary">€{costs.totalCost.toFixed(2)}</span>
            </div>
          </div>
        </CardContent>
      )}
    </Card>
  );
}

// ─── Carnet Tab ───
function CarnetTab() {
  const { data: contracts, isLoading } = useCarnetContracts();
  const { data: presets, isLoading: presetsLoading } = useCarnetPresets();
  const [expandedContract, setExpandedContract] = useState<string | null>(null);

  if (isLoading) return <div className="space-y-3 p-4">{[1, 2].map(i => <Skeleton key={i} className="h-24 w-full" />)}</div>;

  return (
    <div className="p-4 space-y-4">
      {/* Presets / Pacchetti disponibili */}
      {presets && presets.length > 0 && (
        <>
          <SectionTitle>Pacchetti Carnet Disponibili</SectionTitle>
          <div className="grid grid-cols-2 gap-2">
            {presets.filter(p => p.is_active).map(p => (
              <Card key={p.id}>
                <CardContent className="py-3 px-3 text-center">
                  <p className="text-lg font-bold text-primary">{p.hours}h</p>
                  <p className="text-sm font-semibold">€{p.price.toFixed(2)}</p>
                  <p className="text-[10px] text-muted-foreground">€{(p.price / p.hours).toFixed(2)}/h</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </>
      )}

      {/* Regole */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Regole Arrotondamento</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="grid grid-cols-2 gap-2">
            <PriceItem icon={Clock} label="Remoto" value="Scatti 15 min" />
            <PriceItem icon={Clock} label="On-site" value="Scatti 30 min" />
          </div>
          <p className="text-xs text-muted-foreground">
            Il carnet ore bypassa il minimo fatturabile di 1 ora. Il tempo viene arrotondato per eccesso allo scatto corrispondente.
          </p>
        </CardContent>
      </Card>

      {/* Carnet attivi */}
      {contracts && contracts.length > 0 && (
        <>
          <SectionTitle>Carnet Attivi Clienti</SectionTitle>
          {contracts.map(c => {
            const total = c.carnet_hours || 0;
            const remaining = c.carnet_hours_remaining || 0;
            const used = total - remaining;
            const pct = total > 0 ? (remaining / total) * 100 : 0;
            const isExpanded = expandedContract === c.id;
            return (
              <Card key={c.id}>
                <CardContent className="py-3 px-4 space-y-2">
                  <div className="flex justify-between items-start">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold truncate">{c.client?.company_name || 'Cliente'}</p>
                      <p className="text-[10px] text-muted-foreground">{c.contract_number}</p>
                    </div>
                    {c.carnet_hourly_rate && (
                      <Badge variant="outline" className="text-[10px] ml-2 flex-shrink-0">€{c.carnet_hourly_rate}/h</Badge>
                    )}
                  </div>
                  <div className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="text-muted-foreground">Rimanenti: {remaining}h / {total}h</span>
                      <span className="text-muted-foreground">Usate: {used}h</span>
                    </div>
                    <Progress value={pct} className="h-2" />
                  </div>
                  {/* Toggle transaction history */}
                  <Button
                    variant="ghost"
                    size="sm"
                    className="w-full h-7 text-xs gap-1"
                    onClick={() => setExpandedContract(isExpanded ? null : c.id)}
                  >
                    <History className="h-3 w-3" />
                    Storico transazioni
                    {isExpanded ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
                  </Button>
                  {isExpanded && <CarnetTransactionHistory contractId={c.id} />}
                </CardContent>
              </Card>
            );
          })}
        </>
      )}

      {(!contracts || contracts.length === 0) && (!presets || presets.length === 0) && (
        <p className="text-center text-muted-foreground py-6">Nessun carnet ore configurato</p>
      )}
    </div>
  );
}

// ─── Carnet Transaction History ───
function CarnetTransactionHistory({ contractId }: { contractId: string }) {
  const { data: transactions, isLoading } = useCarnetTransactions(contractId);

  if (isLoading) return <Skeleton className="h-16 w-full" />;
  if (!transactions?.length) return <p className="text-xs text-muted-foreground text-center py-2">Nessuna transazione</p>;

  return (
    <div className="space-y-1 mt-1">
      {transactions.map(tx => {
        const isConsumption = tx.transaction_type === 'consumption' || tx.transaction_type === 'usage';
        const isAdd = tx.transaction_type === 'purchase' || tx.transaction_type === 'add' || tx.transaction_type === 'recharge';
        const date = tx.created_at ? new Date(tx.created_at).toLocaleDateString('it-IT', { day: '2-digit', month: '2-digit', year: '2-digit' }) : '';
        const mins = Math.round(tx.hours * 60);

        return (
          <div key={tx.id} className="flex items-center gap-2 py-1.5 px-2 rounded bg-muted/40 text-xs">
            {isConsumption ? (
              <Minus className="h-3 w-3 text-destructive flex-shrink-0" />
            ) : isAdd ? (
              <Plus className="h-3 w-3 text-primary flex-shrink-0" />
            ) : tx.is_gift ? (
              <Gift className="h-3 w-3 text-amber-500 flex-shrink-0" />
            ) : (
              <Clock className="h-3 w-3 text-muted-foreground flex-shrink-0" />
            )}
            <div className="min-w-0 flex-1">
              <p className="truncate">{tx.description || tx.transaction_type}</p>
              {tx.is_gift && <span className="text-[10px] text-amber-500">Omaggio</span>}
            </div>
            <div className="text-right flex-shrink-0">
              <span className={`font-medium ${isConsumption ? 'text-destructive' : 'text-primary'}`}>
                {isConsumption ? '-' : '+'}{tx.hours}h
              </span>
              <p className="text-[10px] text-muted-foreground">{mins} min · {date}</p>
            </div>
          </div>
        );
      })}
    </div>
  );
}

// ─── Product Category Tab (with images) ───
function ProductCategoryTab({ category }: { category: string }) {
  const { data: priceLists, isLoading } = usePriceLists(category);
  const [selectedListId, setSelectedListId] = useState<string | null>(null);

  const activeList = selectedListId || priceLists?.[0]?.id || null;
  const { data: items, isLoading: itemsLoading } = usePriceListItems(activeList);

  if (isLoading) return <div className="space-y-3 p-4">{[1, 2].map(i => <Skeleton key={i} className="h-20 w-full" />)}</div>;
  if (!priceLists?.length) return <p className="text-center text-muted-foreground py-10">Nessun listino {catLabel(category)} configurato</p>;

  return (
    <div className="p-4 space-y-4">
      {priceLists.length > 1 && (
        <div className="flex gap-2 overflow-x-auto pb-1">
          {priceLists.map(pl => (
            <Button
              key={pl.id}
              variant={activeList === pl.id ? "default" : "outline"}
              size="sm"
              className="text-xs whitespace-nowrap"
              onClick={() => setSelectedListId(pl.id)}
            >
              {pl.name}
            </Button>
          ))}
        </div>
      )}

      {itemsLoading ? (
        <div className="space-y-2">{[1, 2, 3].map(i => <Skeleton key={i} className="h-20 w-full" />)}</div>
      ) : !items?.length ? (
        <p className="text-center text-muted-foreground py-6">Nessun prodotto in questo listino</p>
      ) : (
        <div className="space-y-2">
          {items.map(item => (
            <Card key={item.id}>
              <CardContent className="py-3 px-4 flex items-center gap-3">
                {/* Product image */}
                {item.product?.image_url ? (
                  <img
                    src={item.product.image_url}
                    alt={item.product?.name || 'Prodotto'}
                    className="h-14 w-14 rounded-md object-cover flex-shrink-0 bg-muted"
                    loading="lazy"
                  />
                ) : (
                  <div className="h-14 w-14 rounded-md bg-muted flex items-center justify-center flex-shrink-0">
                    <Package className="h-6 w-6 text-muted-foreground/40" />
                  </div>
                )}
                {/* Product info */}
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium truncate">{item.product?.name || 'Prodotto'}</p>
                  {item.product?.short_description && (
                    <p className="text-[10px] text-muted-foreground line-clamp-2">{item.product.short_description}</p>
                  )}
                  <div className="flex gap-2 mt-0.5">
                    {item.product?.sku && <span className="text-[10px] text-muted-foreground">{item.product.sku}</span>}
                    {item.min_quantity > 1 && <span className="text-[10px] text-muted-foreground">Min. qtà: {item.min_quantity}</span>}
                  </div>
                </div>
                {/* Price */}
                <div className="text-right flex-shrink-0 ml-2">
                  <p className="text-sm font-bold">€{item.unit_price.toFixed(2)}</p>
                  {item.discount_percent > 0 && (
                    <p className="text-[10px] text-emerald-600 dark:text-emerald-400">-{item.discount_percent}%</p>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

// ─── Main Component ───
export function TecnicoPriceLists({ onBack }: TecnicoPriceListsProps) {
  const { data: categories, isLoading: catLoading } = usePriceListCategories();

  const fixedTabs = [
    { value: 'assistenza', label: 'Assistenza' },
    { value: 'carnet', label: 'Carnet Ore' },
  ];

  const productTabs = (categories || [])
    .filter(cat => !HIDDEN_CATEGORIES.includes(cat))
    .map(cat => ({
      value: `cat-${cat}`,
      label: catLabel(cat),
    }));

  const allTabs = [...fixedTabs, ...productTabs];

  return (
    <div className="pb-4">
      <div className="flex items-center gap-2 px-4 py-3 border-b">
        {onBack && (
          <Button variant="ghost" size="icon" onClick={onBack} className="h-8 w-8">
            <ArrowLeft className="h-4 w-4" />
          </Button>
        )}
        <h2 className="font-semibold text-lg">Listini Prezzi</h2>
      </div>

      <Tabs defaultValue="assistenza" className="w-full">
        <ScrollArea className="w-full px-4 mt-3">
          <TabsList className="w-max flex">
            {allTabs.map(tab => (
              <TabsTrigger key={tab.value} value={tab.value} className="text-xs whitespace-nowrap">
                {tab.label}
              </TabsTrigger>
            ))}
          </TabsList>
          <ScrollBar orientation="horizontal" />
        </ScrollArea>
        <TabsContent value="assistenza"><AssistenzaTab /></TabsContent>
        <TabsContent value="carnet"><CarnetTab /></TabsContent>
        {(categories || []).filter(cat => !HIDDEN_CATEGORIES.includes(cat)).map(cat => (
          <TabsContent key={cat} value={`cat-${cat}`}>
            <ProductCategoryTab category={cat} />
          </TabsContent>
        ))}
      </Tabs>
    </div>
  );
}
