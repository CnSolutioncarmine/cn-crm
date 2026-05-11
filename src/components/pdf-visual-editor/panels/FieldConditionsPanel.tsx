import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Switch } from "@/components/ui/switch";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Plus, Trash2, GitBranch, Eye, EyeOff, Asterisk, Calculator, Palette } from "lucide-react";
import type { FieldCondition, ConditionOperator, ConditionAction } from "../types/fieldTypes";

const OPERATORS: { value: ConditionOperator; label: string }[] = [
  { value: "equals", label: "Uguale a" },
  { value: "not_equals", label: "Diverso da" },
  { value: "contains", label: "Contiene" },
  { value: "not_contains", label: "Non contiene" },
  { value: "greater_than", label: "Maggiore di" },
  { value: "less_than", label: "Minore di" },
  { value: "greater_equal", label: "Maggiore o uguale" },
  { value: "less_equal", label: "Minore o uguale" },
  { value: "is_empty", label: "È vuoto" },
  { value: "is_not_empty", label: "Non è vuoto" },
  { value: "in_list", label: "È nella lista" },
];

const ACTIONS: { value: ConditionAction; label: string; icon: any }[] = [
  { value: "show", label: "Mostra elemento", icon: Eye },
  { value: "hide", label: "Nascondi elemento", icon: EyeOff },
  { value: "require", label: "Rendi obbligatorio", icon: Asterisk },
  { value: "unrequire", label: "Rendi facoltativo", icon: Asterisk },
  { value: "set_value", label: "Imposta valore", icon: Calculator },
  { value: "set_color", label: "Cambia colore", icon: Palette },
];

interface FieldConditionsPanelProps {
  conditions: FieldCondition[];
  availableFields: string[];
  onChange: (conditions: FieldCondition[]) => void;
}

export function FieldConditionsPanel({ conditions, availableFields, onChange }: FieldConditionsPanelProps) {
  const addCondition = () => {
    onChange([
      ...conditions,
      {
        id: `cond-${Date.now()}`,
        sourceFieldName: availableFields[0] || "",
        operator: "equals",
        value: "",
        action: "show",
      },
    ]);
  };

  const updateCondition = (index: number, updates: Partial<FieldCondition>) => {
    const newConditions = [...conditions];
    newConditions[index] = { ...newConditions[index], ...updates };
    onChange(newConditions);
  };

  const removeCondition = (index: number) => {
    onChange(conditions.filter((_, i) => i !== index));
  };

  const noValueOperators: ConditionOperator[] = ["is_empty", "is_not_empty"];

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <GitBranch className="h-4 w-4 text-primary" />
          <Label className="text-xs font-semibold">Logiche Condizionali</Label>
        </div>
        <Button variant="outline" size="sm" className="h-7 text-xs" onClick={addCondition}>
          <Plus className="h-3 w-3 mr-1" />
          Aggiungi
        </Button>
      </div>

      {conditions.length === 0 ? (
        <p className="text-[10px] text-muted-foreground italic">
          Nessuna condizione. Aggiungi regole IF/THEN per questo campo.
        </p>
      ) : (
        <div className="space-y-2">
          {conditions.map((cond, index) => (
            <Card key={cond.id} className="p-2.5 space-y-2">
              <div className="flex items-center justify-between">
                <Badge variant="outline" className="text-[9px]">SE</Badge>
                <Button
                  variant="ghost" size="icon" className="h-5 w-5"
                  onClick={() => removeCondition(index)}
                >
                  <Trash2 className="h-3 w-3 text-destructive" />
                </Button>
              </div>

              <Select
                value={cond.sourceFieldName}
                onValueChange={(v) => updateCondition(index, { sourceFieldName: v })}
              >
                <SelectTrigger className="h-7 text-xs">
                  <SelectValue placeholder="Campo sorgente..." />
                </SelectTrigger>
                <SelectContent>
                  {availableFields.map((f) => (
                    <SelectItem key={f} value={f}>{f}</SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Select
                value={cond.operator}
                onValueChange={(v) => updateCondition(index, { operator: v as ConditionOperator })}
              >
                <SelectTrigger className="h-7 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {OPERATORS.map((op) => (
                    <SelectItem key={op.value} value={op.value}>{op.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>

              {!noValueOperators.includes(cond.operator) && (
                <Input
                  className="h-7 text-xs"
                  placeholder="Valore..."
                  value={cond.value}
                  onChange={(e) => updateCondition(index, { value: e.target.value })}
                />
              )}

              <Separator />
              <Badge variant="outline" className="text-[9px]">ALLORA</Badge>

              <Select
                value={cond.action}
                onValueChange={(v) => updateCondition(index, { action: v as ConditionAction })}
              >
                <SelectTrigger className="h-7 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {ACTIONS.map((a) => (
                    <SelectItem key={a.value} value={a.value}>{a.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>

              {(cond.action === "set_value" || cond.action === "set_color") && (
                <Input
                  className="h-7 text-xs"
                  placeholder={cond.action === "set_color" ? "#FF0000" : "Valore..."}
                  value={cond.actionValue || ""}
                  onChange={(e) => updateCondition(index, { actionValue: e.target.value })}
                  type={cond.action === "set_color" ? "color" : "text"}
                />
              )}
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
