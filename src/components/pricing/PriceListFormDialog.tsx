import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useCreateServicePriceList, useUpdateServicePriceList, ServicePriceList } from "@/hooks/useServicePriceLists";
import { useKmPriceTiers, useSaveKmPriceTiers, KmPriceTier } from "@/hooks/useKmPriceTiers";
import { KmTiersEditor } from "./KmTiersEditor";
import { Loader2 } from "lucide-react";

interface PriceListFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  priceList?: ServicePriceList | null;
}

export function PriceListFormDialog({ open, onOpenChange, priceList }: PriceListFormDialogProps) {
  const createPriceList = useCreateServicePriceList();
  const updatePriceList = useUpdateServicePriceList();
  const { data: existingTiers } = useKmPriceTiers(priceList?.id);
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
        use_km_tiers: (priceList as any).use_km_tiers ?? false,
        overtime_multiplier: priceList.overtime_multiplier,
        weekend_multiplier: priceList.weekend_multiplier,
        holiday_multiplier: priceList.holiday_multiplier,
        min_billable_hours: priceList.min_billable_hours,
        min_billable_km: priceList.min_billable_km,
      });
    } else {
      setFormData({
        name: "", description: "", is_default: false, is_active: true, call_fee: 0,
        call_fee_applies_lab: false, hourly_rate_onsite: 0, hourly_rate_lab: 0,
        hourly_rate_remote: 0, daily_rate: 0, activity_rate: 0, km_rate: 0,
        km_threshold_free: 0, round_trip: true, use_km_tiers: false, overtime_multiplier: 1.5,
        weekend_multiplier: 2.0, holiday_multiplier: 2.0, min_billable_hours: 1, min_billable_km: 0,
      });
      setKmTiers([]);
    }
  }, [priceList, open]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    let savedPriceListId: string;
    
    if (priceList) {
      await updatePriceList.mutateAsync({ id: priceList.id, ...formData });
      savedPriceListId = priceList.id;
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
    
    onOpenChange(false);
  };

  const isLoading = createPriceList.isPending || updatePriceList.isPending || saveKmTiers.isPending;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{priceList ? "Modifica Listino" : "Nuovo Listino"}</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Nome *</Label>
              <Input value={formData.name} onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))} required />
            </div>
            <div className="flex items-center gap-4 pt-6">
              <div className="flex items-center gap-2">
                <Switch checked={formData.is_default} onCheckedChange={(v) => setFormData(prev => ({ ...prev, is_default: v }))} />
                <Label>Predefinito</Label>
              </div>
              <div className="flex items-center gap-2">
                <Switch checked={formData.is_active} onCheckedChange={(v) => setFormData(prev => ({ ...prev, is_active: v }))} />
                <Label>Attivo</Label>
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <Label>Descrizione</Label>
            <Textarea value={formData.description} onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))} />
          </div>

          <Tabs defaultValue="tariffe" className="mt-6">
            <TabsList className="grid w-full grid-cols-3">
              <TabsTrigger value="tariffe">Tariffe</TabsTrigger>
              <TabsTrigger value="km">Chilometri</TabsTrigger>
              <TabsTrigger value="maggiorazioni">Maggiorazioni</TabsTrigger>
            </TabsList>

            <TabsContent value="tariffe" className="space-y-4 mt-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Diritto Chiamata (€)</Label>
                  <Input type="number" step="0.01" value={formData.call_fee} onChange={(e) => setFormData(prev => ({ ...prev, call_fee: parseFloat(e.target.value) || 0 }))} />
                </div>
                <div className="flex items-center gap-2 pt-6">
                  <Switch checked={formData.call_fee_applies_lab} onCheckedChange={(v) => setFormData(prev => ({ ...prev, call_fee_applies_lab: v }))} />
                  <Label className="text-sm">Applica anche a Laboratorio</Label>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-4">
                <div className="space-y-2">
                  <Label>Tariffa Oraria On-Site (€)</Label>
                  <Input type="number" step="0.01" value={formData.hourly_rate_onsite} onChange={(e) => setFormData(prev => ({ ...prev, hourly_rate_onsite: parseFloat(e.target.value) || 0 }))} />
                </div>
                <div className="space-y-2">
                  <Label>Tariffa Oraria Lab (€)</Label>
                  <Input type="number" step="0.01" value={formData.hourly_rate_lab} onChange={(e) => setFormData(prev => ({ ...prev, hourly_rate_lab: parseFloat(e.target.value) || 0 }))} />
                </div>
                <div className="space-y-2">
                  <Label>Tariffa Oraria Remoto (€)</Label>
                  <Input type="number" step="0.01" value={formData.hourly_rate_remote} onChange={(e) => setFormData(prev => ({ ...prev, hourly_rate_remote: parseFloat(e.target.value) || 0 }))} />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Tariffa Giornaliera (€)</Label>
                  <Input type="number" step="0.01" value={formData.daily_rate} onChange={(e) => setFormData(prev => ({ ...prev, daily_rate: parseFloat(e.target.value) || 0 }))} />
                </div>
                <div className="space-y-2">
                  <Label>Tariffa per Attività (€)</Label>
                  <Input type="number" step="0.01" value={formData.activity_rate} onChange={(e) => setFormData(prev => ({ ...prev, activity_rate: parseFloat(e.target.value) || 0 }))} />
                </div>
              </div>

              <div className="space-y-2">
                <Label>Ore Minime Fatturabili</Label>
                <Input type="number" step="0.5" value={formData.min_billable_hours} onChange={(e) => setFormData(prev => ({ ...prev, min_billable_hours: parseFloat(e.target.value) || 0 }))} />
              </div>
            </TabsContent>

            <TabsContent value="km" className="space-y-4 mt-4">
              <div className="flex items-center gap-2 mb-4 p-3 bg-muted/50 rounded-lg">
                <Switch 
                  checked={formData.use_km_tiers} 
                  onCheckedChange={(v) => setFormData(prev => ({ ...prev, use_km_tiers: v }))} 
                />
                <Label>Usa fasce chilometriche</Label>
              </div>

              {formData.use_km_tiers ? (
                <KmTiersEditor 
                  tiers={existingTiers || []} 
                  onChange={setKmTiers} 
                />
              ) : (
                <>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label>Costo per Km (€)</Label>
                      <Input type="number" step="0.01" value={formData.km_rate} onChange={(e) => setFormData(prev => ({ ...prev, km_rate: parseFloat(e.target.value) || 0 }))} />
                    </div>
                    <div className="space-y-2">
                      <Label>Km Gratuiti</Label>
                      <Input type="number" value={formData.km_threshold_free} onChange={(e) => setFormData(prev => ({ ...prev, km_threshold_free: parseInt(e.target.value) || 0 }))} />
                    </div>
                  </div>
                </>
              )}
              
              <div className="flex items-center gap-2 mt-4">
                <Switch checked={formData.round_trip} onCheckedChange={(v) => setFormData(prev => ({ ...prev, round_trip: v }))} />
                <Label>Calcola Andata e Ritorno</Label>
              </div>
            </TabsContent>

            <TabsContent value="maggiorazioni" className="space-y-4 mt-4">
              <div className="grid grid-cols-3 gap-4">
                <div className="space-y-2">
                  <Label>Straordinario (x)</Label>
                  <Input type="number" step="0.1" value={formData.overtime_multiplier} onChange={(e) => setFormData(prev => ({ ...prev, overtime_multiplier: parseFloat(e.target.value) || 1 }))} />
                </div>
                <div className="space-y-2">
                  <Label>Weekend (x)</Label>
                  <Input type="number" step="0.1" value={formData.weekend_multiplier} onChange={(e) => setFormData(prev => ({ ...prev, weekend_multiplier: parseFloat(e.target.value) || 1 }))} />
                </div>
                <div className="space-y-2">
                  <Label>Festivi (x)</Label>
                  <Input type="number" step="0.1" value={formData.holiday_multiplier} onChange={(e) => setFormData(prev => ({ ...prev, holiday_multiplier: parseFloat(e.target.value) || 1 }))} />
                </div>
              </div>
            </TabsContent>
          </Tabs>

          <div className="flex justify-end gap-2 pt-4">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Annulla</Button>
            <Button type="submit" disabled={isLoading}>
              {isLoading && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              {priceList ? "Salva" : "Crea"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
