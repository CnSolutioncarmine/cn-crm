import { useState, useEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Plus, Trash2 } from "lucide-react";
import { 
  useCreateRoutingRule, 
  useUpdateRoutingRule,
  RoutingRule,
  RoutingCondition,
  RoutingAction
} from "@/hooks/useRoutingRules";
import { useEmployees } from "@/hooks/useEmployees";

interface RoutingRuleFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  rule: RoutingRule | null;
}

const fieldOptions = [
  { value: 'ticket_type', label: 'Tipo Ticket' },
  { value: 'priority', label: 'Priorità' },
  { value: 'channel', label: 'Canale' },
  { value: 'category', label: 'Categoria' },
];

const operatorOptions = [
  { value: 'equals', label: 'Uguale a' },
  { value: 'not_equals', label: 'Diverso da' },
  { value: 'contains', label: 'Contiene' },
  { value: 'in', label: 'È tra' },
];

const actionTypeOptions = [
  { value: 'assign_to', label: 'Assegna a tecnico' },
  { value: 'set_priority', label: 'Imposta priorità' },
  { value: 'add_tag', label: 'Aggiungi tag' },
  { value: 'set_category', label: 'Imposta categoria' },
  { value: 'notify', label: 'Invia notifica' },
];

export function RoutingRuleFormDialog({ open, onOpenChange, rule }: RoutingRuleFormDialogProps) {
  const createRule = useCreateRoutingRule();
  const updateRule = useUpdateRoutingRule();
  const { data: employees } = useEmployees();

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [priority, setPriority] = useState(1);
  const [conditions, setConditions] = useState<RoutingCondition[]>([
    { field: 'ticket_type', operator: 'equals', value: '' }
  ]);
  const [actions, setActions] = useState<RoutingAction[]>([
    { type: 'assign_to', value: '' }
  ]);

  useEffect(() => {
    if (rule) {
      setName(rule.name);
      setDescription(rule.description || "");
      setPriority(rule.priority);
      setConditions(rule.conditions);
      setActions(rule.actions);
    } else {
      setName("");
      setDescription("");
      setPriority(1);
      setConditions([{ field: 'ticket_type', operator: 'equals', value: '' }]);
      setActions([{ type: 'assign_to', value: '' }]);
    }
  }, [rule, open]);

  const handleSubmit = () => {
    const data = {
      name,
      description,
      priority,
      conditions,
      actions,
      is_active: true
    };

    if (rule) {
      updateRule.mutate({ id: rule.id, ...data }, {
        onSuccess: () => onOpenChange(false)
      });
    } else {
      createRule.mutate(data, {
        onSuccess: () => onOpenChange(false)
      });
    }
  };

  const addCondition = () => {
    setConditions([...conditions, { field: 'ticket_type', operator: 'equals', value: '' }]);
  };

  const removeCondition = (index: number) => {
    setConditions(conditions.filter((_, i) => i !== index));
  };

  const updateCondition = (index: number, updates: Partial<RoutingCondition>) => {
    setConditions(conditions.map((c, i) => i === index ? { ...c, ...updates } : c));
  };

  const addAction = () => {
    setActions([...actions, { type: 'assign_to', value: '' }]);
  };

  const removeAction = (index: number) => {
    setActions(actions.filter((_, i) => i !== index));
  };

  const updateAction = (index: number, updates: Partial<RoutingAction>) => {
    setActions(actions.map((a, i) => i === index ? { ...a, ...updates } : a));
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            {rule ? "Modifica Regola di Routing" : "Nuova Regola di Routing"}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Nome regola</Label>
              <Input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Es: Ticket urgenti hardware"
              />
            </div>
            <div className="space-y-2">
              <Label>Priorità (ordine)</Label>
              <Input
                type="number"
                min={1}
                value={priority}
                onChange={(e) => setPriority(parseInt(e.target.value) || 1)}
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label>Descrizione</Label>
            <Textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Descrizione opzionale della regola"
            />
          </div>

          {/* Conditions */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <Label className="text-base">Condizioni (SE)</Label>
              <Button variant="outline" size="sm" onClick={addCondition}>
                <Plus className="h-4 w-4 mr-1" /> Aggiungi
              </Button>
            </div>
            
            {conditions.map((condition, index) => (
              <div key={index} className="flex items-center gap-2 p-3 border rounded-lg bg-muted/30">
                <Select
                  value={condition.field}
                  onValueChange={(value) => updateCondition(index, { field: value })}
                >
                  <SelectTrigger className="w-40">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {fieldOptions.map(opt => (
                      <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                <Select
                  value={condition.operator}
                  onValueChange={(value) => updateCondition(index, { operator: value as RoutingCondition['operator'] })}
                >
                  <SelectTrigger className="w-32">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {operatorOptions.map(opt => (
                      <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                <Input
                  className="flex-1"
                  value={typeof condition.value === 'string' ? condition.value : condition.value.join(', ')}
                  onChange={(e) => updateCondition(index, { value: e.target.value })}
                  placeholder="Valore"
                />

                {conditions.length > 1 && (
                  <Button variant="ghost" size="icon" onClick={() => removeCondition(index)}>
                    <Trash2 className="h-4 w-4 text-destructive" />
                  </Button>
                )}
              </div>
            ))}
          </div>

          {/* Actions */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <Label className="text-base">Azioni (ALLORA)</Label>
              <Button variant="outline" size="sm" onClick={addAction}>
                <Plus className="h-4 w-4 mr-1" /> Aggiungi
              </Button>
            </div>

            {actions.map((action, index) => (
              <div key={index} className="flex items-start gap-2 p-3 border rounded-lg bg-muted/30">
                <Select
                  value={action.type}
                  onValueChange={(value) => updateAction(index, { type: value as RoutingAction['type'], value: '' })}
                >
                  <SelectTrigger className="w-48">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {actionTypeOptions.map(opt => (
                      <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                <div className="flex-1">
                  {action.type === 'assign_to' && (
                    <Select
                      value={typeof action.value === 'string' ? action.value : ''}
                      onValueChange={(value) => updateAction(index, { value })}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Seleziona tecnico" />
                      </SelectTrigger>
                      <SelectContent>
                        {employees?.map(emp => (
                          <SelectItem key={emp.id} value={emp.id}>
                            {emp.first_name} {emp.last_name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}

                  {action.type === 'set_priority' && (
                    <Select
                      value={typeof action.value === 'string' ? action.value : ''}
                      onValueChange={(value) => updateAction(index, { value })}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Seleziona priorità" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="low">Bassa</SelectItem>
                        <SelectItem value="normal">Normale</SelectItem>
                        <SelectItem value="high">Alta</SelectItem>
                        <SelectItem value="critical">Critica</SelectItem>
                      </SelectContent>
                    </Select>
                  )}

                  {action.type === 'add_tag' && (
                    <Input
                      value={typeof action.value === 'string' ? action.value : action.value.join(', ')}
                      onChange={(e) => updateAction(index, { value: e.target.value })}
                      placeholder="Tag separati da virgola"
                    />
                  )}

                  {action.type === 'set_category' && (
                    <Select
                      value={typeof action.value === 'string' ? action.value : ''}
                      onValueChange={(value) => updateAction(index, { value })}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Seleziona categoria" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="hardware">Hardware</SelectItem>
                        <SelectItem value="software">Software</SelectItem>
                        <SelectItem value="consumabili">Consumabili</SelectItem>
                        <SelectItem value="rete">Rete</SelectItem>
                        <SelectItem value="configurazione">Configurazione</SelectItem>
                      </SelectContent>
                    </Select>
                  )}

                  {action.type === 'notify' && (
                    <Input
                      value={typeof action.value === 'string' ? action.value : ''}
                      onChange={(e) => updateAction(index, { value: e.target.value })}
                      placeholder="User ID da notificare"
                    />
                  )}
                </div>

                {actions.length > 1 && (
                  <Button variant="ghost" size="icon" onClick={() => removeAction(index)}>
                    <Trash2 className="h-4 w-4 text-destructive" />
                  </Button>
                )}
              </div>
            ))}
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Annulla
          </Button>
          <Button onClick={handleSubmit} disabled={!name || conditions.length === 0 || actions.length === 0}>
            {rule ? "Salva Modifiche" : "Crea Regola"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
