import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Loader2, Plus, X, Gift, Info } from "lucide-react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { AIGiftAuthorization, GIFT_TYPE_CONFIG } from "./AIGiftsManager";

interface AIGiftFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  gift: AIGiftAuthorization | null;
}

const GIFT_TYPES = [
  { value: 'intervento_gratuito', label: 'Intervento Gratuito' },
  { value: 'ore_bonus', label: 'Ore Bonus' },
  { value: 'sconto_percentuale', label: 'Sconto Percentuale' },
  { value: 'sconto_fisso', label: 'Sconto Fisso (€)' },
  { value: 'materiale_gratuito', label: 'Materiale Gratuito' },
  { value: 'spedizione_gratuita', label: 'Spedizione Gratuita' },
  { value: 'estensione_garanzia', label: 'Estensione Garanzia' },
  { value: 'upgrade_servizio', label: 'Upgrade Servizio' },
  { value: 'altro', label: 'Altro' },
];

const VALUE_TYPES = [
  { value: 'hours', label: 'Ore' },
  { value: 'percentage', label: 'Percentuale (%)' },
  { value: 'fixed_amount', label: 'Importo Fisso (€)' },
  { value: 'custom', label: 'Personalizzato' },
];

const CONTRACT_STATUS_OPTIONS = [
  { value: 'active', label: 'Contratto Attivo' },
  { value: 'expired', label: 'Contratto Scaduto' },
  { value: 'none', label: 'Nessun Contratto' },
];

const CLIENT_TIER_OPTIONS = [
  { value: 'standard', label: 'Standard' },
  { value: 'premium', label: 'Premium' },
  { value: 'vip', label: 'VIP' },
];

export function AIGiftFormDialog({ open, onOpenChange, gift }: AIGiftFormDialogProps) {
  const [isDirty, setIsDirty] = useState(false);
  const queryClient = useQueryClient();
  const isEditing = !!gift;

  const [formData, setFormData] = useState({
    name: '',
    description: '',
    gift_type: 'intervento_gratuito',
    gift_value: '',
    gift_value_type: 'hours',
    max_value: '',
    applies_to_contract_status: [] as string[],
    applies_to_client_tiers: [] as string[],
    min_client_age_months: '',
    trigger_phrases: [] as string[],
    ai_instructions: '',
    max_uses_per_client: '',
    max_uses_per_month: '',
    valid_until: '',
    is_active: true,
    priority: '0',
  });

  const [newPhrase, setNewPhrase] = useState('');

  useEffect(() => {
    if (gift) {
      setFormData({
        name: gift.name,
        description: gift.description || '',
        gift_type: gift.gift_type,
        gift_value: gift.gift_value?.toString() || '',
        gift_value_type: gift.gift_value_type || 'hours',
        max_value: gift.max_value?.toString() || '',
        applies_to_contract_status: gift.applies_to_contract_status || [],
        applies_to_client_tiers: gift.applies_to_client_tiers || [],
        min_client_age_months: gift.min_client_age_months?.toString() || '',
        trigger_phrases: gift.trigger_phrases || [],
        ai_instructions: gift.ai_instructions,
        max_uses_per_client: gift.max_uses_per_client?.toString() || '',
        max_uses_per_month: gift.max_uses_per_month?.toString() || '',
        valid_until: gift.valid_until || '',
        is_active: gift.is_active,
        priority: gift.priority.toString(),
      });
    } else {
      setFormData({
        name: '',
        description: '',
        gift_type: 'intervento_gratuito',
        gift_value: '',
        gift_value_type: 'hours',
        max_value: '',
        applies_to_contract_status: [],
        applies_to_client_tiers: [],
        min_client_age_months: '',
        trigger_phrases: [],
        ai_instructions: '',
        max_uses_per_client: '',
        max_uses_per_month: '',
        valid_until: '',
        is_active: true,
        priority: '0',
      });
    }
    setIsDirty(false);
  }, [gift, open]);

  const saveMutation = useMutation({
    mutationFn: async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Non autenticato');

      const { data: membership } = await supabase
        .from('company_memberships')
        .select('company_id')
        .eq('user_id', user.id)
        .limit(1)
        .single();

      const payload = {
        company_id: membership?.company_id,
        name: formData.name,
        description: formData.description || null,
        gift_type: formData.gift_type,
        gift_value: formData.gift_value ? parseFloat(formData.gift_value) : null,
        gift_value_type: formData.gift_value_type,
        max_value: formData.max_value ? parseFloat(formData.max_value) : null,
        applies_to_contract_status: formData.applies_to_contract_status.length > 0 ? formData.applies_to_contract_status : null,
        applies_to_client_tiers: formData.applies_to_client_tiers.length > 0 ? formData.applies_to_client_tiers : null,
        min_client_age_months: formData.min_client_age_months ? parseInt(formData.min_client_age_months) : null,
        trigger_phrases: formData.trigger_phrases.length > 0 ? formData.trigger_phrases : null,
        ai_instructions: formData.ai_instructions,
        max_uses_per_client: formData.max_uses_per_client ? parseInt(formData.max_uses_per_client) : null,
        max_uses_per_month: formData.max_uses_per_month ? parseInt(formData.max_uses_per_month) : null,
        valid_until: formData.valid_until || null,
        is_active: formData.is_active,
        priority: parseInt(formData.priority) || 0,
      };

      if (isEditing && gift) {
        const { error } = await supabase
          .from('ai_gift_authorizations')
          .update(payload)
          .eq('id', gift.id);
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from('ai_gift_authorizations')
          .insert({ ...payload, created_by: user.id });
        if (error) throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['ai-gifts'] });
      toast.success(isEditing ? 'Omaggio aggiornato' : 'Omaggio creato');
      onOpenChange(false);
    },
    onError: (error) => {
      console.error('Error saving gift:', error);
      toast.error('Errore nel salvataggio');
    }
  });

  const toggleContractStatus = (status: string) => {
    setFormData(prev => ({
      ...prev,
      applies_to_contract_status: prev.applies_to_contract_status.includes(status)
        ? prev.applies_to_contract_status.filter(s => s !== status)
        : [...prev.applies_to_contract_status, status]
    }));
  };

  const toggleClientTier = (tier: string) => {
    setFormData(prev => ({
      ...prev,
      applies_to_client_tiers: prev.applies_to_client_tiers.includes(tier)
        ? prev.applies_to_client_tiers.filter(t => t !== tier)
        : [...prev.applies_to_client_tiers, tier]
    }));
  };

  const addPhrase = () => {
    if (newPhrase.trim()) {
      setFormData(prev => ({
        ...prev,
        trigger_phrases: [...prev.trigger_phrases, newPhrase.trim()]
      }));
      setNewPhrase('');
    }
  };

  const removePhrase = (phrase: string) => {
    setFormData(prev => ({
      ...prev,
      trigger_phrases: prev.trigger_phrases.filter(p => p !== phrase)
    }));
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh]" isDirty={isDirty}>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Gift className="h-5 w-5" />
            {isEditing ? 'Modifica Omaggio' : 'Nuovo Omaggio'}
          </DialogTitle>
          <DialogDescription>
            Configura le condizioni e le istruzioni per l'AI su quando e come proporre questo omaggio
          </DialogDescription>
        </DialogHeader>

        <ScrollArea className="max-h-[calc(90vh-150px)] pr-4">
          <div className="space-y-6 py-4" onChange={() => setIsDirty(true)}>
            {/* Basic Info */}
            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="name">Nome Omaggio *</Label>
                <Input
                  id="name"
                  value={formData.name}
                  onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
                  placeholder="es. Intervento Omaggio con Bonifico"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="description">Descrizione</Label>
                <Textarea
                  id="description"
                  value={formData.description}
                  onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))}
                  placeholder="Breve descrizione dell'omaggio..."
                  rows={2}
                />
              </div>
            </div>

            <Separator />

            {/* Gift Type and Value */}
            <div className="space-y-4">
              <h4 className="font-medium">Tipo e Valore</h4>
              
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Tipo Omaggio *</Label>
                  <Select
                    value={formData.gift_type}
                    onValueChange={(value) => setFormData(prev => ({ ...prev, gift_type: value }))}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {GIFT_TYPES.map(type => (
                        <SelectItem key={type.value} value={type.value}>
                          {type.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label>Tipo Valore</Label>
                  <Select
                    value={formData.gift_value_type}
                    onValueChange={(value) => setFormData(prev => ({ ...prev, gift_value_type: value }))}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {VALUE_TYPES.map(type => (
                        <SelectItem key={type.value} value={type.value}>
                          {type.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="gift_value">Valore</Label>
                  <Input
                    id="gift_value"
                    type="number"
                    step="0.5"
                    value={formData.gift_value}
                    onChange={(e) => setFormData(prev => ({ ...prev, gift_value: e.target.value }))}
                    placeholder="es. 1, 10, 50"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="max_value">Valore Massimo</Label>
                  <Input
                    id="max_value"
                    type="number"
                    value={formData.max_value}
                    onChange={(e) => setFormData(prev => ({ ...prev, max_value: e.target.value }))}
                    placeholder="Limite massimo (opzionale)"
                  />
                </div>
              </div>
            </div>

            <Separator />

            {/* Conditions */}
            <div className="space-y-4">
              <h4 className="font-medium">Condizioni di Applicabilità</h4>
              <p className="text-sm text-muted-foreground">
                Lascia vuoto per applicare a tutti i clienti
              </p>
              
              <div className="space-y-2">
                <Label>Stato Contratto</Label>
                <div className="flex flex-wrap gap-2">
                  {CONTRACT_STATUS_OPTIONS.map(option => (
                    <Badge
                      key={option.value}
                      variant={formData.applies_to_contract_status.includes(option.value) ? "default" : "outline"}
                      className="cursor-pointer"
                      onClick={() => toggleContractStatus(option.value)}
                    >
                      {option.label}
                    </Badge>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <Label>Tier Cliente</Label>
                <div className="flex flex-wrap gap-2">
                  {CLIENT_TIER_OPTIONS.map(option => (
                    <Badge
                      key={option.value}
                      variant={formData.applies_to_client_tiers.includes(option.value) ? "default" : "outline"}
                      className="cursor-pointer"
                      onClick={() => toggleClientTier(option.value)}
                    >
                      {option.label}
                    </Badge>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="min_age">Anzianità Minima Cliente (mesi)</Label>
                <Input
                  id="min_age"
                  type="number"
                  value={formData.min_client_age_months}
                  onChange={(e) => setFormData(prev => ({ ...prev, min_client_age_months: e.target.value }))}
                  placeholder="es. 24 per clienti con 2+ anni"
                />
              </div>
            </div>

            <Separator />

            {/* Trigger Phrases */}
            <div className="space-y-4">
              <div className="space-y-2">
                <Label>Frasi Trigger (opzionale)</Label>
                <p className="text-sm text-muted-foreground">
                  Parole chiave che attivano questo omaggio quando menzionate dal cliente
                </p>
                <div className="flex gap-2">
                  <Input
                    value={newPhrase}
                    onChange={(e) => setNewPhrase(e.target.value)}
                    placeholder="es. bonifico anticipato"
                    onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), addPhrase())}
                  />
                  <Button type="button" variant="outline" size="icon" onClick={addPhrase}>
                    <Plus className="h-4 w-4" />
                  </Button>
                </div>
                {formData.trigger_phrases.length > 0 && (
                  <div className="flex flex-wrap gap-1 mt-2">
                    {formData.trigger_phrases.map(phrase => (
                      <Badge key={phrase} variant="secondary" className="gap-1">
                        {phrase}
                        <X className="h-3 w-3 cursor-pointer" onClick={() => removePhrase(phrase)} />
                      </Badge>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <Separator />

            {/* AI Instructions */}
            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="ai_instructions">Istruzioni per l'AI *</Label>
                <div className="flex items-start gap-2 p-3 bg-blue-50 dark:bg-blue-950 rounded-lg mb-2">
                  <Info className="h-4 w-4 text-blue-600 mt-0.5" />
                  <p className="text-xs text-blue-700 dark:text-blue-300">
                    Scrivi istruzioni chiare per l'AI su <strong>QUANDO</strong> proporre l'omaggio, 
                    <strong> COME</strong> presentarlo e quali <strong>CONDIZIONI</strong> verificare.
                  </p>
                </div>
                <Textarea
                  id="ai_instructions"
                  value={formData.ai_instructions}
                  onChange={(e) => setFormData(prev => ({ ...prev, ai_instructions: e.target.value }))}
                  placeholder={`## 🎁 OFFERTA [NOME]

QUANDO [condizione]:

**PROPONI:**
"[frase da usare con il cliente]"

### Condizioni:
- [condizione 1]
- [condizione 2]

### Flusso:
1. [passo 1]
2. [passo 2]`}
                  rows={10}
                  className="font-mono text-sm"
                />
              </div>
            </div>

            <Separator />

            {/* Limits */}
            <div className="space-y-4">
              <h4 className="font-medium">Limiti e Validità</h4>
              
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="max_client">Max Utilizzi per Cliente</Label>
                  <Input
                    id="max_client"
                    type="number"
                    value={formData.max_uses_per_client}
                    onChange={(e) => setFormData(prev => ({ ...prev, max_uses_per_client: e.target.value }))}
                    placeholder="Illimitato"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="max_month">Max Utilizzi al Mese</Label>
                  <Input
                    id="max_month"
                    type="number"
                    value={formData.max_uses_per_month}
                    onChange={(e) => setFormData(prev => ({ ...prev, max_uses_per_month: e.target.value }))}
                    placeholder="Illimitato"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="valid_until">Valido Fino a</Label>
                  <Input
                    id="valid_until"
                    type="date"
                    value={formData.valid_until}
                    onChange={(e) => setFormData(prev => ({ ...prev, valid_until: e.target.value }))}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="priority">Priorità</Label>
                  <Input
                    id="priority"
                    type="number"
                    value={formData.priority}
                    onChange={(e) => setFormData(prev => ({ ...prev, priority: e.target.value }))}
                    placeholder="0"
                  />
                  <p className="text-xs text-muted-foreground">Più alto = proposto prima</p>
                </div>
              </div>

              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label>Attivo</Label>
                  <p className="text-sm text-muted-foreground">L'AI può proporre questo omaggio</p>
                </div>
                <Switch
                  checked={formData.is_active}
                  onCheckedChange={(checked) => setFormData(prev => ({ ...prev, is_active: checked }))}
                />
              </div>
            </div>
          </div>
        </ScrollArea>

        <div className="flex justify-end gap-2 pt-4 border-t">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Annulla
          </Button>
          <Button 
            onClick={() => saveMutation.mutate()}
            disabled={!formData.name || !formData.ai_instructions || saveMutation.isPending}
          >
            {saveMutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {isEditing ? 'Salva Modifiche' : 'Crea Omaggio'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
