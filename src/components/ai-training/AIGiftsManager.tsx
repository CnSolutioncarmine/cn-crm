import { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Input } from "@/components/ui/input";
import { 
  DropdownMenu, 
  DropdownMenuContent, 
  DropdownMenuItem, 
  DropdownMenuTrigger 
} from "@/components/ui/dropdown-menu";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { 
  Gift, 
  Plus, 
  Search, 
  MoreVertical, 
  Pencil, 
  Trash2, 
  Loader2,
  AlertCircle,
  Clock,
  Percent,
  Euro,
  Package,
  Truck,
  Shield,
  ArrowUpCircle,
  HelpCircle,
  BarChart3
} from "lucide-react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { AIGiftFormDialog } from "./AIGiftFormDialog";

// Types
export interface AIGiftAuthorization {
  id: string;
  company_id: string | null;
  name: string;
  description: string | null;
  gift_type: string;
  gift_value: number | null;
  gift_value_type: string | null;
  max_value: number | null;
  applies_to_contract_types: string[] | null;
  applies_to_contract_status: string[] | null;
  applies_to_client_tiers: string[] | null;
  min_client_age_months: number | null;
  trigger_conditions: Record<string, unknown>;
  trigger_phrases: string[] | null;
  ai_instructions: string;
  max_uses_per_client: number | null;
  max_uses_per_month: number | null;
  current_month_uses: number;
  valid_from: string;
  valid_until: string | null;
  is_active: boolean;
  priority: number;
  times_offered: number;
  times_accepted: number;
  created_at: string;
  updated_at: string;
}

export const GIFT_TYPE_CONFIG: Record<string, { label: string; icon: React.ReactNode; color: string }> = {
  intervento_gratuito: { label: 'Intervento Gratuito', icon: <Clock className="h-4 w-4" />, color: 'bg-green-500' },
  ore_bonus: { label: 'Ore Bonus', icon: <Clock className="h-4 w-4" />, color: 'bg-blue-500' },
  sconto_percentuale: { label: 'Sconto %', icon: <Percent className="h-4 w-4" />, color: 'bg-purple-500' },
  sconto_fisso: { label: 'Sconto Fisso', icon: <Euro className="h-4 w-4" />, color: 'bg-amber-500' },
  materiale_gratuito: { label: 'Materiale Gratuito', icon: <Package className="h-4 w-4" />, color: 'bg-cyan-500' },
  spedizione_gratuita: { label: 'Spedizione Gratuita', icon: <Truck className="h-4 w-4" />, color: 'bg-orange-500' },
  estensione_garanzia: { label: 'Estensione Garanzia', icon: <Shield className="h-4 w-4" />, color: 'bg-indigo-500' },
  upgrade_servizio: { label: 'Upgrade Servizio', icon: <ArrowUpCircle className="h-4 w-4" />, color: 'bg-pink-500' },
  altro: { label: 'Altro', icon: <HelpCircle className="h-4 w-4" />, color: 'bg-gray-500' },
};

function GiftCard({ 
  gift, 
  onEdit, 
  onDelete, 
  onToggle 
}: { 
  gift: AIGiftAuthorization; 
  onEdit: () => void; 
  onDelete: () => void;
  onToggle: (checked: boolean) => void;
}) {
  const typeConfig = GIFT_TYPE_CONFIG[gift.gift_type] || GIFT_TYPE_CONFIG.altro;
  
  const formatValue = () => {
    if (!gift.gift_value) return '';
    switch (gift.gift_value_type) {
      case 'hours': return `${gift.gift_value}h`;
      case 'percentage': return `${gift.gift_value}%`;
      case 'fixed_amount': return `€${gift.gift_value}`;
      default: return gift.gift_value.toString();
    }
  };

  const conditionCount = [
    gift.applies_to_contract_types?.length || 0,
    gift.applies_to_contract_status?.length || 0,
    gift.applies_to_client_tiers?.length || 0,
    gift.min_client_age_months ? 1 : 0
  ].reduce((a, b) => a + b, 0);

  const conversionRate = gift.times_offered > 0 
    ? ((gift.times_accepted / gift.times_offered) * 100).toFixed(1) 
    : '0';

  return (
    <div className={`border rounded-lg p-4 bg-card ${!gift.is_active ? 'opacity-60' : ''}`}>
      <div className="flex items-start gap-3">
        {/* Icon */}
        <div className={`p-2 rounded-lg ${typeConfig.color} text-white`}>
          {typeConfig.icon}
        </div>

        {/* Content */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1">
            <h4 className="font-medium truncate">{gift.name}</h4>
            {gift.gift_value && (
              <Badge variant="secondary" className="text-xs font-mono">
                {formatValue()}
              </Badge>
            )}
            <Badge variant={gift.is_active ? "default" : "secondary"} className="text-xs">
              {gift.is_active ? 'Attivo' : 'Disattivato'}
            </Badge>
          </div>

          {gift.description && (
            <p className="text-sm text-muted-foreground mb-2 line-clamp-1">
              {gift.description}
            </p>
          )}

          <div className="flex flex-wrap gap-1 mb-2">
            <Badge variant="outline" className="text-xs">
              {typeConfig.label}
            </Badge>
            {conditionCount > 0 ? (
              <Badge variant="secondary" className="text-xs">
                {conditionCount} condizioni
              </Badge>
            ) : (
              <Badge variant="secondary" className="text-xs">
                Tutti i clienti
              </Badge>
            )}
            {gift.max_uses_per_month && (
              <Badge variant="outline" className="text-xs">
                Max {gift.max_uses_per_month}/mese
              </Badge>
            )}
          </div>

          {/* Stats */}
          <div className="flex items-center gap-4 text-xs text-muted-foreground">
            <span className="flex items-center gap-1">
              <BarChart3 className="h-3 w-3" />
              Proposto: {gift.times_offered}x
            </span>
            <span>Accettato: {gift.times_accepted}x</span>
            <span className="text-primary font-medium">
              Conversione: {conversionRate}%
            </span>
          </div>
        </div>

        {/* Actions */}
        <div className="flex items-center gap-2">
          <Switch
            checked={gift.is_active}
            onCheckedChange={onToggle}
            aria-label="Toggle gift"
          />
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="h-8 w-8">
                <MoreVertical className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={onEdit}>
                <Pencil className="mr-2 h-4 w-4" />
                Modifica
              </DropdownMenuItem>
              <DropdownMenuItem onClick={onDelete} className="text-destructive">
                <Trash2 className="mr-2 h-4 w-4" />
                Elimina
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
    </div>
  );
}

export function AIGiftsManager() {
  const queryClient = useQueryClient();
  const [searchQuery, setSearchQuery] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [editingGift, setEditingGift] = useState<AIGiftAuthorization | null>(null);
  const [deletingGift, setDeletingGift] = useState<AIGiftAuthorization | null>(null);

  // Fetch gifts
  const { data: gifts = [], isLoading, error } = useQuery({
    queryKey: ['ai-gifts'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('ai_gift_authorizations')
        .select('*')
        .order('priority', { ascending: false })
        .order('created_at', { ascending: false });
      
      if (error) throw error;
      return data as AIGiftAuthorization[];
    }
  });

  // Toggle mutation
  const toggleGift = useMutation({
    mutationFn: async ({ id, is_active }: { id: string; is_active: boolean }) => {
      const { error } = await supabase
        .from('ai_gift_authorizations')
        .update({ is_active })
        .eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['ai-gifts'] });
      toast.success('Stato omaggio aggiornato');
    },
    onError: () => {
      toast.error('Errore nell\'aggiornamento');
    }
  });

  // Delete mutation
  const deleteGift = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from('ai_gift_authorizations')
        .delete()
        .eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['ai-gifts'] });
      toast.success('Omaggio eliminato');
      setDeletingGift(null);
    },
    onError: () => {
      toast.error('Errore nell\'eliminazione');
    }
  });

  const filteredGifts = gifts.filter(g => 
    g.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    g.description?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    g.ai_instructions.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleEdit = (gift: AIGiftAuthorization) => {
    setEditingGift(gift);
    setFormOpen(true);
  };

  const handleCreateNew = () => {
    setEditingGift(null);
    setFormOpen(true);
  };

  if (isLoading) {
    return (
      <Card>
        <CardContent className="flex items-center justify-center py-12">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
        </CardContent>
      </Card>
    );
  }

  if (error) {
    return (
      <Card>
        <CardContent className="flex items-center justify-center py-12 text-destructive">
          <AlertCircle className="h-5 w-5 mr-2" />
          Errore nel caricamento degli omaggi
        </CardContent>
      </Card>
    );
  }

  // Stats summary
  const activeGifts = gifts.filter(g => g.is_active).length;
  const totalOffered = gifts.reduce((sum, g) => sum + g.times_offered, 0);
  const totalAccepted = gifts.reduce((sum, g) => sum + g.times_accepted, 0);

  return (
    <>
      <div className="space-y-6">
        {/* Stats Cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <Card>
            <CardContent className="p-4">
              <div className="text-2xl font-bold">{gifts.length}</div>
              <p className="text-xs text-muted-foreground">Omaggi Configurati</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="text-2xl font-bold text-green-600">{activeGifts}</div>
              <p className="text-xs text-muted-foreground">Attivi</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="text-2xl font-bold">{totalOffered}</div>
              <p className="text-xs text-muted-foreground">Volte Proposto</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="text-2xl font-bold text-primary">{totalAccepted}</div>
              <p className="text-xs text-muted-foreground">Volte Accettato</p>
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <Gift className="h-5 w-5" />
                  Autorizzazioni Omaggi
                </CardTitle>
                <CardDescription>
                  Configura gli omaggi e promozioni che l'AI può proporre automaticamente ai clienti
                </CardDescription>
              </div>
              <Button onClick={handleCreateNew}>
                <Plus className="mr-2 h-4 w-4" />
                Nuovo Omaggio
              </Button>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Search */}
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Cerca omaggi..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9"
              />
            </div>

            {/* Gift List */}
            {filteredGifts.length === 0 ? (
              <div className="text-center py-12 text-muted-foreground">
                {searchQuery ? (
                  <p>Nessun omaggio trovato per "{searchQuery}"</p>
                ) : (
                  <div>
                    <Gift className="h-12 w-12 mx-auto mb-4 opacity-50" />
                    <p className="mb-2">Nessun omaggio configurato</p>
                    <p className="text-sm">
                      Crea il tuo primo omaggio per permettere all'AI di proporre promozioni ai clienti
                    </p>
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-2">
                {filteredGifts.map(gift => (
                  <GiftCard
                    key={gift.id}
                    gift={gift}
                    onEdit={() => handleEdit(gift)}
                    onDelete={() => setDeletingGift(gift)}
                    onToggle={(checked) => toggleGift.mutate({ id: gift.id, is_active: checked })}
                  />
                ))}
              </div>
            )}

            {gifts.length > 0 && (
              <p className="text-xs text-muted-foreground text-center">
                💡 L'AI proporrà gli omaggi quando le condizioni sono soddisfatte durante le conversazioni
              </p>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Form Dialog */}
      <AIGiftFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        gift={editingGift}
      />

      {/* Delete Confirmation */}
      <AlertDialog open={!!deletingGift} onOpenChange={() => setDeletingGift(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Elimina Omaggio</AlertDialogTitle>
            <AlertDialogDescription>
              Sei sicuro di voler eliminare l'omaggio "{deletingGift?.name}"?
              Questa azione non può essere annullata.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annulla</AlertDialogCancel>
            <AlertDialogAction 
              onClick={() => deletingGift && deleteGift.mutate(deletingGift.id)} 
              className="bg-destructive text-destructive-foreground"
            >
              Elimina
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
