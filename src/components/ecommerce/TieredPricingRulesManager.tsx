import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Plus, Play, Eye, Trash2, Sparkles } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { TieredPricingRuleDialog } from "./TieredPricingRuleDialog";
import { TieredPricingPreviewDialog } from "./TieredPricingPreviewDialog";

const COMPANY_ID = 'aaf43813-6d3c-471f-abe2-eeb95dd743aa';

interface TieredPricingRule {
  id: string;
  name: string;
  description: string | null;
  is_active: boolean;
  criteria: Record<string, any>;
  tiers_template: Record<string, any>;
  min_margin_percent: number;
  created_at: string;
}

export function TieredPricingRulesManager() {
  const [ruleDialogOpen, setRuleDialogOpen] = useState(false);
  const [editingRule, setEditingRule] = useState<TieredPricingRule | null>(null);
  const [previewData, setPreviewData] = useState<any>(null);
  const [previewRuleId, setPreviewRuleId] = useState<string | null>(null);
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const { data: rules = [], isLoading } = useQuery({
    queryKey: ['tiered-pricing-rules'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('tiered_pricing_rules')
        .select('*')
        .eq('company_id', COMPANY_ID)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data as TieredPricingRule[];
    }
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('tiered_pricing_rules').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tiered-pricing-rules'] });
      toast({ title: "Regola eliminata" });
    }
  });

  const generateMutation = useMutation({
    mutationFn: async ({ ruleId, previewOnly }: { ruleId: string; previewOnly: boolean }) => {
      const { data, error } = await supabase.functions.invoke('generate-tiered-pricing', {
        body: { rule_id: ruleId, company_id: COMPANY_ID, preview_only: previewOnly }
      });
      if (error) throw error;
      return data;
    },
    onSuccess: (data, variables) => {
      if (variables.previewOnly) {
        setPreviewData(data);
        setPreviewRuleId(variables.ruleId);
      } else {
        toast({
          title: "Scaglioni applicati",
          description: `${data.total_products} prodotti aggiornati (${data.method})`,
        });
        queryClient.invalidateQueries({ queryKey: ['tiered-pricing-rules'] });
      }
    },
    onError: (error) => {
      toast({ title: "Errore generazione", description: String(error), variant: "destructive" });
    }
  });

  const handleEdit = (rule: TieredPricingRule) => {
    setEditingRule(rule);
    setRuleDialogOpen(true);
  };

  const handleCreate = () => {
    setEditingRule(null);
    setRuleDialogOpen(true);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-semibold">Regole Scaglioni Automatici</h3>
          <p className="text-sm text-muted-foreground">
            Definisci criteri e template per generare scaglioni prezzo con AI
          </p>
        </div>
        <Button onClick={handleCreate}>
          <Plus className="w-4 h-4 mr-2" />
          Nuova Regola
        </Button>
      </div>

      {isLoading ? (
        <div className="text-center py-8 text-muted-foreground">Caricamento...</div>
      ) : rules.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <Sparkles className="w-12 h-12 text-muted-foreground/30 mx-auto mb-4" />
            <p className="text-muted-foreground">Nessuna regola configurata</p>
            <p className="text-sm text-muted-foreground mt-1">
              Crea una regola per generare automaticamente fasce di prezzo per quantità
            </p>
            <Button className="mt-4" onClick={handleCreate}>
              <Plus className="w-4 h-4 mr-2" /> Crea prima regola
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4">
          {rules.map(rule => {
            const criteria = rule.criteria || {};
            const template = rule.tiers_template || {};
            const thresholds = template.quantity_thresholds || [];
            const discounts = template.discount_steps || [];

            return (
              <Card key={rule.id} className={!rule.is_active ? 'opacity-60' : ''}>
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <CardTitle className="text-base">{rule.name}</CardTitle>
                      <Badge variant={rule.is_active ? "default" : "secondary"}>
                        {rule.is_active ? "Attiva" : "Disattivata"}
                      </Badge>
                    </div>
                    <div className="flex gap-1">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => generateMutation.mutate({ ruleId: rule.id, previewOnly: true })}
                        disabled={generateMutation.isPending}
                      >
                        <Eye className="w-4 h-4 mr-1" /> Anteprima
                      </Button>
                      <Button
                        variant="default"
                        size="sm"
                        onClick={() => generateMutation.mutate({ ruleId: rule.id, previewOnly: false })}
                        disabled={generateMutation.isPending}
                      >
                        <Play className="w-4 h-4 mr-1" /> Genera
                      </Button>
                      <Button variant="ghost" size="icon" onClick={() => handleEdit(rule)}>
                        <Sparkles className="w-4 h-4" />
                      </Button>
                      <Button variant="ghost" size="icon" onClick={() => deleteMutation.mutate(rule.id)}>
                        <Trash2 className="w-4 h-4 text-destructive" />
                      </Button>
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  {rule.description && (
                    <p className="text-sm text-muted-foreground mb-3">{rule.description}</p>
                  )}
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-sm">
                    <div className="bg-muted/50 rounded p-2">
                      <span className="text-muted-foreground block text-xs">Categorie</span>
                      <span className="font-medium">{criteria.categories?.join(', ') || 'Tutte'}</span>
                    </div>
                    <div className="bg-muted/50 rounded p-2">
                      <span className="text-muted-foreground block text-xs">Range prezzo</span>
                      <span className="font-medium">
                        {criteria.min_purchase_price ? `€${criteria.min_purchase_price}` : '—'} 
                        {' → '}
                        {criteria.max_purchase_price ? `€${criteria.max_purchase_price}` : '∞'}
                      </span>
                    </div>
                    <div className="bg-muted/50 rounded p-2">
                      <span className="text-muted-foreground block text-xs">Fasce</span>
                      <span className="font-medium">
                        {thresholds.length > 0 ? thresholds.join(', ') + ' pz' : `${template.num_tiers || 4} fasce`}
                      </span>
                    </div>
                    <div className="bg-muted/50 rounded p-2">
                      <span className="text-muted-foreground block text-xs">Margine min.</span>
                      <span className="font-medium">{rule.min_margin_percent}%</span>
                    </div>
                  </div>
                  {discounts.length > 0 && (
                    <div className="mt-2 flex gap-1">
                      {discounts.map((d: number, i: number) => (
                        <Badge key={i} variant="outline" className="text-xs">
                          {thresholds[i] || '?'}+ pz: -{d}%
                        </Badge>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      <TieredPricingRuleDialog
        open={ruleDialogOpen}
        onOpenChange={setRuleDialogOpen}
        rule={editingRule}
        companyId={COMPANY_ID}
      />

      <TieredPricingPreviewDialog
        open={!!previewData}
        onOpenChange={(open) => { if (!open) setPreviewData(null); }}
        data={previewData}
        ruleId={previewRuleId}
        onApply={() => {
          if (previewRuleId) {
            generateMutation.mutate({ ruleId: previewRuleId, previewOnly: false });
            setPreviewData(null);
          }
        }}
      />
    </div>
  );
}
