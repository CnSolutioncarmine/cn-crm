import { useState, useEffect } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Loader2, Save, Plus, Pencil, Trash2 } from "lucide-react";
import { EcommerceSettings, useUpdateEcommerceSettings } from "@/hooks/useEcommerceSettings";
import { 
  useEcommerceMarkupRules, 
  useCreateMarkupRule, 
  useUpdateMarkupRule, 
  useDeleteMarkupRule,
  EcommerceMarkupRule 
} from "@/hooks/useEcommerceMarkupRules";

interface Props {
  settings: EcommerceSettings;
}

export function EcommerceMarkupSettings({ settings }: Props) {
  const updateSettings = useUpdateEcommerceSettings();
  const { data: rules = [], isLoading } = useEcommerceMarkupRules();
  const createRule = useCreateMarkupRule();
  const updateRule = useUpdateMarkupRule();
  const deleteRule = useDeleteMarkupRule();
  
  const [defaultMarkup, setDefaultMarkup] = useState(settings.default_markup_percent);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingRule, setEditingRule] = useState<EcommerceMarkupRule | null>(null);
  
  // Form state
  const [ruleName, setRuleName] = useState("");
  const [ruleType, setRuleType] = useState<"category" | "brand" | "sku">("category");
  const [ruleValue, setRuleValue] = useState("");
  const [ruleMarkup, setRuleMarkup] = useState("25");
  const [rulePriority, setRulePriority] = useState("0");
  const [ruleActive, setRuleActive] = useState(true);

  useEffect(() => {
    setDefaultMarkup(settings.default_markup_percent);
  }, [settings]);

  const handleSaveDefault = async () => {
    await updateSettings.mutateAsync({
      id: settings.id,
      default_markup_percent: defaultMarkup,
    });
  };

  const openCreateDialog = () => {
    setEditingRule(null);
    setRuleName("");
    setRuleType("category");
    setRuleValue("");
    setRuleMarkup("25");
    setRulePriority("0");
    setRuleActive(true);
    setIsDialogOpen(true);
  };

  const openEditDialog = (rule: EcommerceMarkupRule) => {
    setEditingRule(rule);
    setRuleName(rule.name);
    setRuleType(rule.rule_type);
    setRuleValue(rule.rule_value);
    setRuleMarkup(rule.markup_percent.toString());
    setRulePriority(rule.priority.toString());
    setRuleActive(rule.is_active);
    setIsDialogOpen(true);
  };

  const handleSaveRule = async () => {
    const ruleData = {
      name: ruleName,
      rule_type: ruleType,
      rule_value: ruleValue,
      markup_percent: parseFloat(ruleMarkup) || 0,
      priority: parseInt(rulePriority) || 0,
      is_active: ruleActive,
    };

    if (editingRule) {
      await updateRule.mutateAsync({ id: editingRule.id, ...ruleData });
    } else {
      await createRule.mutateAsync(ruleData);
    }
    setIsDialogOpen(false);
  };

  const handleDeleteRule = async (id: string) => {
    if (confirm("Eliminare questa regola?")) {
      await deleteRule.mutateAsync(id);
    }
  };

  return (
    <div className="space-y-6">
      {/* Default Markup Slider */}
      <div className="p-4 border rounded-lg space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <Label className="text-base font-medium">Ricarico Default</Label>
            <p className="text-sm text-muted-foreground">
              Percentuale di ricarico applicata quando nessuna regola specifica corrisponde
            </p>
          </div>
          <div className="text-2xl font-bold text-primary">{defaultMarkup}%</div>
        </div>
        <Slider
          value={[defaultMarkup]}
          onValueChange={(value) => setDefaultMarkup(value[0])}
          min={0}
          max={100}
          step={1}
          className="w-full"
        />
        <div className="flex justify-between text-xs text-muted-foreground">
          <span>0%</span>
          <span>50%</span>
          <span>100%</span>
        </div>
        <div className="flex justify-end">
          <Button 
            size="sm" 
            onClick={handleSaveDefault} 
            disabled={updateSettings.isPending}
          >
            {updateSettings.isPending ? (
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
            ) : (
              <Save className="w-4 h-4 mr-2" />
            )}
            Salva Default
          </Button>
        </div>
      </div>

      {/* Custom Rules */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-lg font-medium">Regole Personalizzate</h3>
            <p className="text-sm text-muted-foreground">
              Le regole con priorità più alta vengono applicate per prime
            </p>
          </div>
          <Button onClick={openCreateDialog}>
            <Plus className="w-4 h-4 mr-2" />
            Nuova Regola
          </Button>
        </div>

        {isLoading ? (
          <div className="flex justify-center py-8">
            <Loader2 className="w-6 h-6 animate-spin" />
          </div>
        ) : rules.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground border rounded-lg">
            Nessuna regola personalizzata. Clicca "Nuova Regola" per aggiungerne una.
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Priorità</TableHead>
                <TableHead>Nome</TableHead>
                <TableHead>Tipo</TableHead>
                <TableHead>Valore</TableHead>
                <TableHead>Markup</TableHead>
                <TableHead>Stato</TableHead>
                <TableHead className="w-24">Azioni</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rules.map((rule) => (
                <TableRow key={rule.id}>
                  <TableCell className="font-mono">{rule.priority}</TableCell>
                  <TableCell className="font-medium">{rule.name}</TableCell>
                  <TableCell>
                    <span className="px-2 py-1 text-xs rounded-full bg-muted">
                      {rule.rule_type}
                    </span>
                  </TableCell>
                  <TableCell className="font-mono text-sm">{rule.rule_value}</TableCell>
                  <TableCell className="font-bold text-primary">{rule.markup_percent}%</TableCell>
                  <TableCell>
                    <span className={`px-2 py-1 text-xs rounded-full ${
                      rule.is_active 
                        ? "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400" 
                        : "bg-gray-100 text-gray-500 dark:bg-gray-800 dark:text-gray-400"
                    }`}>
                      {rule.is_active ? "Attiva" : "Inattiva"}
                    </span>
                  </TableCell>
                  <TableCell>
                    <div className="flex gap-1">
                      <Button variant="ghost" size="icon" onClick={() => openEditDialog(rule)}>
                        <Pencil className="w-4 h-4" />
                      </Button>
                      <Button 
                        variant="ghost" 
                        size="icon" 
                        className="text-destructive" 
                        onClick={() => handleDeleteRule(rule.id)}
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </div>

      {/* Rule Dialog */}
      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {editingRule ? "Modifica Regola" : "Nuova Regola Markup"}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>Nome Regola</Label>
              <Input
                value={ruleName}
                onChange={(e) => setRuleName(e.target.value)}
                placeholder="Es: Toner HP Premium"
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Tipo</Label>
                <Select value={ruleType} onValueChange={(v) => setRuleType(v as typeof ruleType)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="category">Categoria</SelectItem>
                    <SelectItem value="brand">Brand</SelectItem>
                    <SelectItem value="sku">SKU</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Valore</Label>
                <Input
                  value={ruleValue}
                  onChange={(e) => setRuleValue(e.target.value)}
                  placeholder={ruleType === "category" ? "12-191" : ruleType === "brand" ? "HP" : "ABC123"}
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Markup (%)</Label>
                <Input
                  type="number"
                  min="0"
                  max="100"
                  value={ruleMarkup}
                  onChange={(e) => setRuleMarkup(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label>Priorità</Label>
                <Input
                  type="number"
                  min="0"
                  value={rulePriority}
                  onChange={(e) => setRulePriority(e.target.value)}
                />
                <p className="text-xs text-muted-foreground">Valori più alti = priorità maggiore</p>
              </div>
            </div>
            <div className="flex items-center justify-between">
              <Label>Regola Attiva</Label>
              <Switch checked={ruleActive} onCheckedChange={setRuleActive} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsDialogOpen(false)}>
              Annulla
            </Button>
            <Button 
              onClick={handleSaveRule} 
              disabled={!ruleName || !ruleValue || createRule.isPending || updateRule.isPending}
            >
              {(createRule.isPending || updateRule.isPending) && (
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              )}
              {editingRule ? "Aggiorna" : "Crea"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
