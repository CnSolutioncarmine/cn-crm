import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { 
  Plus, 
  Route, 
  Trash2, 
  Edit, 
  ArrowUp, 
  ArrowDown,
  Filter,
  Zap
} from "lucide-react";
import { 
  useRoutingRules, 
  useDeleteRoutingRule, 
  useToggleRoutingRule,
  RoutingRule 
} from "@/hooks/useRoutingRules";
import { RoutingRuleFormDialog } from "./RoutingRuleFormDialog";
import { Skeleton } from "@/components/ui/skeleton";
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

export function RoutingRulesManager() {
  const { data: rules, isLoading } = useRoutingRules();
  const deleteRule = useDeleteRoutingRule();
  const toggleRule = useToggleRoutingRule();
  
  const [showForm, setShowForm] = useState(false);
  const [editingRule, setEditingRule] = useState<RoutingRule | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);

  const handleEdit = (rule: RoutingRule) => {
    setEditingRule(rule);
    setShowForm(true);
  };

  const handleDelete = (id: string) => {
    deleteRule.mutate(id);
    setDeleteConfirm(null);
  };

  const handleToggle = (id: string, currentState: boolean) => {
    toggleRule.mutate({ id, is_active: !currentState });
  };

  const getConditionLabel = (condition: any) => {
    const fieldLabels: Record<string, string> = {
      'ticket_type': 'Tipo',
      'priority': 'Priorità',
      'channel': 'Canale',
      'category': 'Categoria',
      'clients.sector': 'Settore cliente',
      'machines.brand': 'Marca macchina'
    };
    
    const operatorLabels: Record<string, string> = {
      'equals': '=',
      'contains': 'contiene',
      'in': 'in',
      'not_in': 'non in'
    };

    return `${fieldLabels[condition.field] || condition.field} ${operatorLabels[condition.operator] || condition.operator} "${condition.value}"`;
  };

  const getActionLabel = (action: any) => {
    const actionLabels: Record<string, string> = {
      'assign': 'Assegna a',
      'set_priority': 'Imposta priorità',
      'add_tags': 'Aggiungi tag',
      'set_category': 'Imposta categoria',
      'notify': 'Notifica',
      'apply_sla': 'Applica SLA'
    };

    return actionLabels[action.type] || action.type;
  };

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Route className="h-5 w-5" />
            Regole di Routing
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {[1, 2, 3].map(i => (
            <Skeleton key={i} className="h-24 w-full" />
          ))}
        </CardContent>
      </Card>
    );
  }

  return (
    <>
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="flex items-center gap-2">
            <Route className="h-5 w-5" />
            Regole di Routing
          </CardTitle>
          <Button onClick={() => { setEditingRule(null); setShowForm(true); }}>
            <Plus className="h-4 w-4 mr-2" />
            Nuova Regola
          </Button>
        </CardHeader>
        <CardContent>
          {rules?.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <Filter className="h-12 w-12 mx-auto mb-4 opacity-50" />
              <p>Nessuna regola di routing configurata</p>
              <p className="text-sm">Crea una regola per automatizzare l'assegnazione dei ticket</p>
            </div>
          ) : (
            <div className="space-y-3">
              {rules?.map((rule, index) => (
                <div
                  key={rule.id}
                  className={`border rounded-lg p-4 ${rule.is_active ? 'bg-background' : 'bg-muted/50 opacity-60'}`}
                >
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-2">
                        <Badge variant="outline">#{rule.priority}</Badge>
                        <span className="font-medium">{rule.name}</span>
                        {rule.times_matched > 0 && (
                          <Badge variant="secondary" className="text-xs">
                            <Zap className="h-3 w-3 mr-1" />
                            {rule.times_matched} match
                          </Badge>
                        )}
                      </div>
                      
                      {rule.description && (
                        <p className="text-sm text-muted-foreground mb-2">{rule.description}</p>
                      )}

                      <div className="flex flex-wrap gap-2 mb-2">
                        <span className="text-xs text-muted-foreground">SE:</span>
                        {rule.conditions.map((condition, i) => (
                          <Badge key={i} variant="outline" className="text-xs">
                            {getConditionLabel(condition)}
                          </Badge>
                        ))}
                      </div>

                      <div className="flex flex-wrap gap-2">
                        <span className="text-xs text-muted-foreground">ALLORA:</span>
                        {rule.actions.map((action, i) => (
                          <Badge key={i} className="text-xs">
                            {getActionLabel(action)}
                          </Badge>
                        ))}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 ml-4">
                      <Switch
                        checked={rule.is_active}
                        onCheckedChange={() => handleToggle(rule.id, rule.is_active)}
                      />
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => handleEdit(rule)}
                      >
                        <Edit className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => setDeleteConfirm(rule.id)}
                      >
                        <Trash2 className="h-4 w-4 text-destructive" />
                      </Button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <RoutingRuleFormDialog
        open={showForm}
        onOpenChange={setShowForm}
        rule={editingRule}
      />

      <AlertDialog open={!!deleteConfirm} onOpenChange={() => setDeleteConfirm(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Eliminare questa regola?</AlertDialogTitle>
            <AlertDialogDescription>
              Questa azione non può essere annullata. La regola verrà eliminata permanentemente.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annulla</AlertDialogCancel>
            <AlertDialogAction onClick={() => deleteConfirm && handleDelete(deleteConfirm)}>
              Elimina
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
