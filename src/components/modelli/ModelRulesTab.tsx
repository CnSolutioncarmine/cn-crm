import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { 
  Plus, 
  Shield, 
  Trash2, 
  AlertCircle,
  CheckCircle,
  Lock
} from "lucide-react";
import { 
  useModelRules, 
  useAddModelRule,
  useDeleteModelRule 
} from "@/hooks/useMachineModels";

const RULE_TYPES = [
  { value: "required_field", label: "Campo Obbligatorio", description: "Un campo deve essere compilato" },
  { value: "counter_check", label: "Controllo Contatori", description: "Verifica dei contatori macchina" },
  { value: "closure_rule", label: "Regola di Chiusura", description: "Condizione per chiudere il ticket" },
  { value: "material_required", label: "Materiale Richiesto", description: "Almeno un materiale deve essere inserito" },
  { value: "photo_required", label: "Foto Richiesta", description: "Una o più foto devono essere allegate" },
];

interface ModelRulesTabProps {
  modelId: string;
  companyId: string;
}

export function ModelRulesTab({ modelId, companyId }: ModelRulesTabProps) {
  const { data: rules, isLoading } = useModelRules(modelId);
  const addRule = useAddModelRule();
  const deleteRule = useDeleteModelRule();

  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [formData, setFormData] = useState({
    rule_type: "required_field",
    rule_name: "",
    error_message: "",
    is_blocking: true,
    // Config fields based on rule type
    field_name: "",
    min_photos: "1",
    counter_type: "mono",
    condition: "greater_than_previous",
  });

  const handleAdd = async () => {
    // Build rule config based on type
    let ruleConfig: Record<string, any> = {};
    
    switch (formData.rule_type) {
      case "required_field":
        ruleConfig = { field_name: formData.field_name };
        break;
      case "counter_check":
        ruleConfig = { counter_type: formData.counter_type, condition: formData.condition };
        break;
      case "photo_required":
        ruleConfig = { min_photos: parseInt(formData.min_photos) || 1 };
        break;
      case "material_required":
        ruleConfig = { min_materials: 1 };
        break;
      case "closure_rule":
        ruleConfig = { condition: formData.condition };
        break;
    }

    await addRule.mutateAsync({
      model_id: modelId,
      company_id: companyId,
      rule_type: formData.rule_type,
      rule_name: formData.rule_name || null,
      rule_config: ruleConfig,
      error_message: formData.error_message || null,
      is_blocking: formData.is_blocking,
    });

    setIsDialogOpen(false);
    resetForm();
  };

  const resetForm = () => {
    setFormData({
      rule_type: "required_field",
      rule_name: "",
      error_message: "",
      is_blocking: true,
      field_name: "",
      min_photos: "1",
      counter_type: "mono",
      condition: "greater_than_previous",
    });
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Rimuovere questa regola?")) return;
    await deleteRule.mutateAsync({ id, modelId });
  };

  const getRuleTypeInfo = (type: string) => {
    return RULE_TYPES.find(t => t.value === type);
  };

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <Skeleton className="h-6 w-48" />
          <Skeleton className="h-4 w-64" />
        </CardHeader>
        <CardContent>
          <Skeleton className="h-48 w-full" />
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <div>
          <CardTitle className="flex items-center gap-2">
            <Shield className="w-5 h-5" />
            Regole Operative
          </CardTitle>
          <CardDescription>
            Vincoli e controlli automatici per gli interventi
          </CardDescription>
        </div>
        <Button onClick={() => setIsDialogOpen(true)}>
          <Plus className="w-4 h-4 mr-2" />
          Aggiungi Regola
        </Button>
      </CardHeader>
      <CardContent>
        {rules?.length === 0 ? (
          <div className="text-center py-12">
            <Shield className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
            <h3 className="text-lg font-medium mb-2">Nessuna regola configurata</h3>
            <p className="text-muted-foreground mb-4">
              Definisci regole operative per garantire la qualità degli interventi
            </p>
            <Button variant="outline" onClick={() => setIsDialogOpen(true)}>
              <Plus className="w-4 h-4 mr-2" />
              Aggiungi Prima Regola
            </Button>
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Tipo</TableHead>
                <TableHead>Nome</TableHead>
                <TableHead>Messaggio Errore</TableHead>
                <TableHead className="text-center">Bloccante</TableHead>
                <TableHead className="text-right">Azioni</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rules?.map((rule) => {
                const typeInfo = getRuleTypeInfo(rule.rule_type);
                return (
                  <TableRow key={rule.id}>
                    <TableCell>
                      <Badge variant="secondary">
                        {typeInfo?.label || rule.rule_type}
                      </Badge>
                    </TableCell>
                    <TableCell className="font-medium">
                      {rule.rule_name || typeInfo?.label || "-"}
                    </TableCell>
                    <TableCell className="max-w-xs truncate text-muted-foreground">
                      {rule.error_message || "-"}
                    </TableCell>
                    <TableCell className="text-center">
                      {rule.is_blocking ? (
                        <Lock className="w-4 h-4 text-red-600 mx-auto" />
                      ) : (
                        <AlertCircle className="w-4 h-4 text-yellow-600 mx-auto" />
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => handleDelete(rule.id)}
                      >
                        <Trash2 className="w-4 h-4 text-destructive" />
                      </Button>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        )}

        {/* Legend */}
        {rules && rules.length > 0 && (
          <div className="flex gap-4 mt-4 pt-4 border-t text-sm text-muted-foreground">
            <span className="flex items-center gap-1">
              <Lock className="w-4 h-4 text-red-600" />
              Bloccante (impedisce chiusura)
            </span>
            <span className="flex items-center gap-1">
              <AlertCircle className="w-4 h-4 text-yellow-600" />
              Warning (solo avviso)
            </span>
          </div>
        )}
      </CardContent>

      {/* Add Rule Dialog */}
      <Dialog open={isDialogOpen} onOpenChange={(open) => {
        setIsDialogOpen(open);
        if (!open) resetForm();
      }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Aggiungi Regola Operativa</DialogTitle>
          </DialogHeader>
          
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>Tipo Regola</Label>
              <Select
                value={formData.rule_type}
                onValueChange={(value) => setFormData({ ...formData, rule_type: value })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {RULE_TYPES.map(type => (
                    <SelectItem key={type.value} value={type.value}>
                      <div>
                        <div>{type.label}</div>
                        <div className="text-xs text-muted-foreground">{type.description}</div>
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>Nome Regola (opzionale)</Label>
              <Input
                value={formData.rule_name}
                onChange={(e) => setFormData({ ...formData, rule_name: e.target.value })}
                placeholder="es. Contatori obbligatori"
              />
            </div>

            {/* Dynamic fields based on rule type */}
            {formData.rule_type === "required_field" && (
              <div className="space-y-2">
                <Label>Nome Campo *</Label>
                <Select
                  value={formData.field_name}
                  onValueChange={(value) => setFormData({ ...formData, field_name: value })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Seleziona campo" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="counter_mono">Contatore B/N</SelectItem>
                    <SelectItem value="counter_color">Contatore Colore</SelectItem>
                    <SelectItem value="intervention_notes">Note Intervento</SelectItem>
                    <SelectItem value="resolution_description">Descrizione Risoluzione</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            )}

            {formData.rule_type === "counter_check" && (
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Tipo Contatore</Label>
                  <Select
                    value={formData.counter_type}
                    onValueChange={(value) => setFormData({ ...formData, counter_type: value })}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="mono">B/N</SelectItem>
                      <SelectItem value="color">Colore</SelectItem>
                      <SelectItem value="both">Entrambi</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Condizione</Label>
                  <Select
                    value={formData.condition}
                    onValueChange={(value) => setFormData({ ...formData, condition: value })}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="greater_than_previous">Maggiore del precedente</SelectItem>
                      <SelectItem value="not_zero">Diverso da zero</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            )}

            {formData.rule_type === "photo_required" && (
              <div className="space-y-2">
                <Label>Numero Minimo Foto</Label>
                <Input
                  type="number"
                  min="1"
                  max="10"
                  value={formData.min_photos}
                  onChange={(e) => setFormData({ ...formData, min_photos: e.target.value })}
                />
              </div>
            )}

            <div className="space-y-2">
              <Label>Messaggio di Errore</Label>
              <Input
                value={formData.error_message}
                onChange={(e) => setFormData({ ...formData, error_message: e.target.value })}
                placeholder="es. I contatori sono obbligatori per questo modello"
              />
            </div>

            <div className="flex items-center justify-between pt-2">
              <div className="space-y-0.5">
                <Label>Regola Bloccante</Label>
                <p className="text-xs text-muted-foreground">
                  Se attiva, impedisce la chiusura del ticket
                </p>
              </div>
              <Switch
                checked={formData.is_blocking}
                onCheckedChange={(checked) => setFormData({ ...formData, is_blocking: checked })}
              />
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setIsDialogOpen(false)}>
              Annulla
            </Button>
            <Button 
              onClick={handleAdd}
              disabled={addRule.isPending}
            >
              {addRule.isPending ? "Aggiunta..." : "Aggiungi"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
