import { useState, useEffect } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { CalendarIcon, Save, Info } from "lucide-react";
import { format } from "date-fns";
import { it } from "date-fns/locale";
import { cn } from "@/lib/utils";
import { CopyCounterGroup } from "@/hooks/useCopyCounterGroups";
import { toast } from "sonner";

interface CounterGroupOptionsTabProps {
  group: CopyCounterGroup;
  onUpdate: (data: Partial<CopyCounterGroup>) => void;
}

export function CounterGroupOptionsTab({ group, onUpdate }: CounterGroupOptionsTabProps) {
  const [formData, setFormData] = useState({
    externally_billed_qty: group.externally_billed_qty || 0,
    externally_billed_amount: group.externally_billed_amount || 0,
    adjustment_method: group.adjustment_method || "none",
    copy_discount_type: group.copy_discount_type || "percentage",
    copy_discount_value: group.copy_discount_value || 0,
    apply_discount_to: group.apply_discount_to || "period",
    min_billable_copies: group.min_billable_copies || 0,
    min_billable_description: group.min_billable_description || "",
    reference_date: group.reference_date ? new Date(group.reference_date) : undefined,
  });

  const handleSave = () => {
    onUpdate({
      ...formData,
      reference_date: formData.reference_date ? format(formData.reference_date, "yyyy-MM-dd") : null,
    } as Partial<CopyCounterGroup>);
    toast.success("Opzioni di calcolo salvate");
  };

  return (
    <div className="space-y-6">
      {/* Fatturato esternamente */}
      <Card>
        <CardContent className="pt-4">
          <h4 className="font-medium mb-4">Fatturato esternamente</h4>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label>Qta elaborate</Label>
              <Input
                type="number"
                value={formData.externally_billed_qty}
                onChange={(e) => setFormData({ ...formData, externally_billed_qty: parseInt(e.target.value) || 0 })}
              />
            </div>
            <div>
              <Label>Fatturato €</Label>
              <Input
                type="number"
                step="0.01"
                value={formData.externally_billed_amount}
                onChange={(e) => setFormData({ ...formData, externally_billed_amount: parseFloat(e.target.value) || 0 })}
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Conguaglio soglia */}
      <Card>
        <CardContent className="pt-4">
          <h4 className="font-medium mb-4">Conguaglio soglia</h4>
          <Select
            value={formData.adjustment_method}
            onValueChange={(v) => setFormData({ ...formData, adjustment_method: v })}
          >
            <SelectTrigger>
              <SelectValue placeholder="Seleziona metodo" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="none">Nessun conguaglio</SelectItem>
              <SelectItem value="positive">Solo conguaglio positivo</SelectItem>
              <SelectItem value="negative">Solo conguaglio negativo</SelectItem>
              <SelectItem value="both">Conguaglio positivo e negativo</SelectItem>
            </SelectContent>
          </Select>
        </CardContent>
      </Card>

      {/* Sconto copie */}
      <Card>
        <CardContent className="pt-4">
          <h4 className="font-medium mb-4">Sconto copie</h4>
          <div className="space-y-4">
            <RadioGroup
              value={formData.copy_discount_type}
              onValueChange={(v) => setFormData({ ...formData, copy_discount_type: v })}
              className="flex gap-4"
            >
              <div className="flex items-center space-x-2">
                <RadioGroupItem value="percentage" id="discount-pct" />
                <Label htmlFor="discount-pct">%</Label>
              </div>
              <div className="flex items-center space-x-2">
                <RadioGroupItem value="copies" id="discount-copies" />
                <Label htmlFor="discount-copies">N° Copie</Label>
              </div>
            </RadioGroup>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>Sconto</Label>
                <Input
                  type="number"
                  step="0.01"
                  value={formData.copy_discount_value}
                  onChange={(e) => setFormData({ ...formData, copy_discount_value: parseFloat(e.target.value) || 0 })}
                />
              </div>
              <div>
                <Label>Applica lo sconto:</Label>
                <RadioGroup
                  value={formData.apply_discount_to}
                  onValueChange={(v) => setFormData({ ...formData, apply_discount_to: v })}
                  className="flex flex-col gap-2 mt-2"
                >
                  <div className="flex items-center space-x-2">
                    <RadioGroupItem value="period" id="apply-period" />
                    <Label htmlFor="apply-period">Ogni periodo</Label>
                  </div>
                  <div className="flex items-center space-x-2">
                    <RadioGroupItem value="total" id="apply-total" />
                    <Label htmlFor="apply-total">Sul totale contratto</Label>
                  </div>
                </RadioGroup>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Minimo fatturabile */}
      <Card>
        <CardContent className="pt-4">
          <h4 className="font-medium mb-4">Minimo fatturabile per periodo</h4>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label>Copie Min. Fatt.</Label>
              <Input
                type="number"
                value={formData.min_billable_copies}
                onChange={(e) => setFormData({ ...formData, min_billable_copies: parseInt(e.target.value) || 0 })}
              />
            </div>
            <div>
              <Label>Desc. Agg. Fatt.</Label>
              <Input
                value={formData.min_billable_description}
                onChange={(e) => setFormData({ ...formData, min_billable_description: e.target.value })}
                placeholder="Descrizione aggiuntiva fattura"
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Data riferimento */}
      <Card>
        <CardContent className="pt-4">
          <h4 className="font-medium mb-4">Data Riferimento elaborazioni</h4>
          <div className="flex items-center gap-4">
            <Popover>
              <PopoverTrigger asChild>
                <Button
                  variant="outline"
                  className={cn(
                    "w-[240px] justify-start text-left font-normal",
                    !formData.reference_date && "text-muted-foreground"
                  )}
                >
                  <CalendarIcon className="mr-2 h-4 w-4" />
                  {formData.reference_date
                    ? format(formData.reference_date, "dd/MM/yyyy", { locale: it })
                    : "Seleziona data"}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0" align="start">
                <Calendar
                  mode="single"
                  selected={formData.reference_date}
                  onSelect={(date) => setFormData({ ...formData, reference_date: date })}
                  locale={it}
                />
              </PopoverContent>
            </Popover>
            <div className="flex items-center text-sm text-muted-foreground">
              <Info className="h-4 w-4 mr-2" />
              Se non indicato varranno le regole standard
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="flex justify-end">
        <Button onClick={handleSave}>
          <Save className="h-4 w-4 mr-2" />
          Salva Opzioni
        </Button>
      </div>
    </div>
  );
}
