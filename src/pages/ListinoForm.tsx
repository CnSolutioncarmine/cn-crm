import { useState, useEffect } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Loader2, Save } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useServicePriceList, useCreateServicePriceList, useUpdateServicePriceList } from "@/hooks/useServicePriceLists";
import { useKmPriceTiers, useSaveKmPriceTiers, KmPriceTier } from "@/hooks/useKmPriceTiers";
import { KmTiersEditor } from "@/components/pricing/KmTiersEditor";

export default function ListinoForm() {
  const navigate = useNavigate();
  const { id } = useParams();
  const isEditing = !!id;
  
  const { data: priceList, isLoading: isLoadingPriceList } = useServicePriceList(id);
  const { data: existingTiers } = useKmPriceTiers(id);
  const createPriceList = useCreateServicePriceList();
  const updatePriceList = useUpdateServicePriceList();
  const saveKmTiers = useSaveKmPriceTiers();
  
  const [formData, setFormData] = useState({
    name: "",
    description: "",
    is_default: false,
    is_active: true,
    call_fee: 0,
    call_fee_applies_lab: false,
    hourly_rate_onsite: 0,
    hourly_rate_lab: 0,
    hourly_rate_remote: 0,
    daily_rate: 0,
    activity_rate: 0,
    km_rate: 0,
    km_threshold_free: 0,
    round_trip: true,
    use_km_tiers: false,
    overtime_multiplier: 1.5,
    weekend_multiplier: 2.0,
    holiday_multiplier: 2.0,
    min_billable_hours: 1,
    min_billable_km: 0,
    billing_rounding: 'hour_fraction' as 'exact' | 'hour_fraction' | 'half_hour',
  });

  const [kmTiers, setKmTiers] = useState<Omit<KmPriceTier, 'id' | 'created_at' | 'company_id' | 'price_list_id' | 'position'>[]>([]);

  useEffect(() => {
    if (priceList) {
      setFormData({
        name: priceList.name,
        description: priceList.description || "",
        is_default: priceList.is_default,
        is_active: priceList.is_active,
        call_fee: priceList.call_fee,
        call_fee_applies_lab: priceList.call_fee_applies_lab,
        hourly_rate_onsite: priceList.hourly_rate_onsite,
        hourly_rate_lab: priceList.hourly_rate_lab,
        hourly_rate_remote: priceList.hourly_rate_remote,
        daily_rate: priceList.daily_rate,
        activity_rate: priceList.activity_rate,
        km_rate: priceList.km_rate,
        km_threshold_free: priceList.km_threshold_free,
        round_trip: priceList.round_trip,
        use_km_tiers: priceList.use_km_tiers ?? false,
        overtime_multiplier: priceList.overtime_multiplier,
        weekend_multiplier: priceList.weekend_multiplier,
        holiday_multiplier: priceList.holiday_multiplier,
        min_billable_hours: priceList.min_billable_hours,
        min_billable_km: priceList.min_billable_km,
        billing_rounding: priceList.billing_rounding || 'exact',
      });
    }
  }, [priceList]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    let savedPriceListId: string;
    
    if (isEditing && id) {
      await updatePriceList.mutateAsync({ id, ...formData });
      savedPriceListId = id;
    } else {
      const result = await createPriceList.mutateAsync(formData);
      savedPriceListId = result.id;
    }
    
    // Save km tiers if using tiers mode
    if (formData.use_km_tiers && kmTiers.length > 0) {
      await saveKmTiers.mutateAsync({
        priceListId: savedPriceListId,
        tiers: kmTiers.map((t, i) => ({ ...t, position: i })),
      });
    }
    
    navigate("/assistenza/listini");
  };

  const isLoading = createPriceList.isPending || updatePriceList.isPending || saveKmTiers.isPending;

  if (isEditing && isLoadingPriceList) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" onClick={() => navigate("/assistenza/listini")}>
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <div>
          <h1 className="text-3xl font-bold tracking-tight">
            {isEditing ? "Modifica Listino" : "Nuovo Listino"}
          </h1>
          <p className="text-muted-foreground">
            {isEditing ? `Modifica "${priceList?.name}"` : "Crea un nuovo listino prezzi per l'assistenza"}
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Dati Generali */}
        <Card>
          <CardHeader>
            <CardTitle>Informazioni Generali</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Nome Listino *</Label>
                <Input 
                  value={formData.name} 
                  onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))} 
                  placeholder="es. Listino Standard"
                  required 
                />
              </div>
              <div className="flex items-center gap-6 pt-6">
                <div className="flex items-center gap-2">
                  <Switch 
                    checked={formData.is_default} 
                    onCheckedChange={(v) => setFormData(prev => ({ ...prev, is_default: v }))} 
                  />
                  <Label>Listino Predefinito</Label>
                </div>
                <div className="flex items-center gap-2">
                  <Switch 
                    checked={formData.is_active} 
                    onCheckedChange={(v) => setFormData(prev => ({ ...prev, is_active: v }))} 
                  />
                  <Label>Attivo</Label>
                </div>
              </div>
            </div>
            <div className="space-y-2">
              <Label>Descrizione</Label>
              <Textarea 
                value={formData.description} 
                onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))} 
                placeholder="Descrizione del listino..."
                rows={2}
              />
            </div>
          </CardContent>
        </Card>

        {/* Tabs per le diverse sezioni */}
        <Tabs defaultValue="tariffe">
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="tariffe">Tariffe Orarie</TabsTrigger>
            <TabsTrigger value="km">Chilometri</TabsTrigger>
            <TabsTrigger value="maggiorazioni">Maggiorazioni</TabsTrigger>
          </TabsList>

          <TabsContent value="tariffe" className="mt-4">
            <Card>
              <CardHeader>
                <CardTitle>Tariffe e Diritto di Chiamata</CardTitle>
                <CardDescription>
                  Configura le tariffe orarie per tipologia di intervento
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>Diritto di Chiamata (€)</Label>
                    <Input 
                      type="number" 
                      step="0.01" 
                      value={formData.call_fee} 
                      onChange={(e) => setFormData(prev => ({ ...prev, call_fee: parseFloat(e.target.value) || 0 }))} 
                    />
                  </div>
                  <div className="flex items-center gap-2 pt-6">
                    <Switch 
                      checked={formData.call_fee_applies_lab} 
                      onCheckedChange={(v) => setFormData(prev => ({ ...prev, call_fee_applies_lab: v }))} 
                    />
                    <Label>Applica anche a interventi in Laboratorio</Label>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="space-y-2">
                    <Label>Tariffa Oraria On-Site (€)</Label>
                    <Input 
                      type="number" 
                      step="0.01" 
                      value={formData.hourly_rate_onsite} 
                      onChange={(e) => setFormData(prev => ({ ...prev, hourly_rate_onsite: parseFloat(e.target.value) || 0 }))} 
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Tariffa Oraria Laboratorio (€)</Label>
                    <Input 
                      type="number" 
                      step="0.01" 
                      value={formData.hourly_rate_lab} 
                      onChange={(e) => setFormData(prev => ({ ...prev, hourly_rate_lab: parseFloat(e.target.value) || 0 }))} 
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Tariffa Oraria Remoto (€)</Label>
                    <Input 
                      type="number" 
                      step="0.01" 
                      value={formData.hourly_rate_remote} 
                      onChange={(e) => setFormData(prev => ({ ...prev, hourly_rate_remote: parseFloat(e.target.value) || 0 }))} 
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="space-y-2">
                    <Label>Tariffa Giornaliera (€)</Label>
                    <Input 
                      type="number" 
                      step="0.01" 
                      value={formData.daily_rate} 
                      onChange={(e) => setFormData(prev => ({ ...prev, daily_rate: parseFloat(e.target.value) || 0 }))} 
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Tariffa per Attività (€)</Label>
                    <Input 
                      type="number" 
                      step="0.01" 
                      value={formData.activity_rate} 
                      onChange={(e) => setFormData(prev => ({ ...prev, activity_rate: parseFloat(e.target.value) || 0 }))} 
                    />
                  </div>
                   <div className="space-y-2">
                     <Label>Ore Minime Fatturabili</Label>
                     <Input 
                       type="number" 
                       step="0.5" 
                       value={formData.min_billable_hours} 
                       onChange={(e) => setFormData(prev => ({ ...prev, min_billable_hours: parseFloat(e.target.value) || 0 }))} 
                     />
                   </div>
                   <div className="space-y-2">
                     <Label>Arrotondamento Ore</Label>
                     <Select 
                       value={formData.billing_rounding} 
                       onValueChange={(v) => setFormData(prev => ({ ...prev, billing_rounding: v as 'exact' | 'hour_fraction' | 'half_hour' }))}
                     >
                       <SelectTrigger>
                         <SelectValue />
                       </SelectTrigger>
                       <SelectContent>
                         <SelectItem value="exact">Esatto (nessun arrotondamento)</SelectItem>
                         <SelectItem value="hour_fraction">Ora o frazione</SelectItem>
                         <SelectItem value="half_hour">Mezz'ora o frazione</SelectItem>
                       </SelectContent>
                     </Select>
                     <p className="text-xs text-muted-foreground">
                       "Ora o frazione": 1h 11min → 2h fatturate
                     </p>
                   </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="km" className="mt-4">
            <Card>
              <CardHeader>
                <CardTitle>Costi Chilometrici</CardTitle>
                <CardDescription>
                  Configura i costi per i chilometri percorsi
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="flex items-center gap-2 p-4 bg-muted/50 rounded-lg">
                  <Switch 
                    checked={formData.use_km_tiers} 
                    onCheckedChange={(v) => setFormData(prev => ({ ...prev, use_km_tiers: v }))} 
                  />
                  <div>
                    <Label className="font-medium">Usa fasce chilometriche</Label>
                    <p className="text-sm text-muted-foreground">
                      Definisci tariffe diverse in base alla distanza
                    </p>
                  </div>
                </div>

                {formData.use_km_tiers ? (
                  <KmTiersEditor 
                    tiers={existingTiers || []} 
                    onChange={setKmTiers} 
                  />
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label>Costo per Km (€)</Label>
                      <Input 
                        type="number" 
                        step="0.01" 
                        value={formData.km_rate} 
                        onChange={(e) => setFormData(prev => ({ ...prev, km_rate: parseFloat(e.target.value) || 0 }))} 
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Km Gratuiti</Label>
                      <Input 
                        type="number" 
                        value={formData.km_threshold_free} 
                        onChange={(e) => setFormData(prev => ({ ...prev, km_threshold_free: parseInt(e.target.value) || 0 }))} 
                      />
                    </div>
                  </div>
                )}
                
                <div className="flex items-center gap-2">
                  <Switch 
                    checked={formData.round_trip} 
                    onCheckedChange={(v) => setFormData(prev => ({ ...prev, round_trip: v }))} 
                  />
                  <Label>Calcola Andata e Ritorno</Label>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="maggiorazioni" className="mt-4">
            <Card>
              <CardHeader>
                <CardTitle>Maggiorazioni</CardTitle>
                <CardDescription>
                  Coefficienti moltiplicativi per straordinari, weekend e festivi
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="space-y-2">
                    <Label>Straordinario (x)</Label>
                    <Input 
                      type="number" 
                      step="0.1" 
                      value={formData.overtime_multiplier} 
                      onChange={(e) => setFormData(prev => ({ ...prev, overtime_multiplier: parseFloat(e.target.value) || 1 }))} 
                    />
                    <p className="text-xs text-muted-foreground">es. 1.5 = +50%</p>
                  </div>
                  <div className="space-y-2">
                    <Label>Weekend (x)</Label>
                    <Input 
                      type="number" 
                      step="0.1" 
                      value={formData.weekend_multiplier} 
                      onChange={(e) => setFormData(prev => ({ ...prev, weekend_multiplier: parseFloat(e.target.value) || 1 }))} 
                    />
                    <p className="text-xs text-muted-foreground">es. 2.0 = +100%</p>
                  </div>
                  <div className="space-y-2">
                    <Label>Festivi (x)</Label>
                    <Input 
                      type="number" 
                      step="0.1" 
                      value={formData.holiday_multiplier} 
                      onChange={(e) => setFormData(prev => ({ ...prev, holiday_multiplier: parseFloat(e.target.value) || 1 }))} 
                    />
                    <p className="text-xs text-muted-foreground">es. 2.0 = +100%</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>

        {/* Actions */}
        <div className="flex justify-end gap-4">
          <Button type="button" variant="outline" onClick={() => navigate("/assistenza/listini")}>
            Annulla
          </Button>
          <Button type="submit" disabled={isLoading}>
            {isLoading && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
            <Save className="h-4 w-4 mr-2" />
            {isEditing ? "Salva Modifiche" : "Crea Listino"}
          </Button>
        </div>
      </form>
    </div>
  );
}
