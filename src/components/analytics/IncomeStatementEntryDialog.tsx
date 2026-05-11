import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { useCreateIncomeStatementEntry, INCOME_CATEGORIES, MONTHS } from "@/hooks/useIncomeStatement";
import { toast } from "sonner";

interface IncomeStatementEntryDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  year: number;
  isBudget: boolean;
  defaultCategory?: "revenue" | "variable_cost" | "fixed_cost" | "depreciation";
}

type CategoryKey = "revenue" | "variable_cost" | "fixed_cost" | "depreciation";

export function IncomeStatementEntryDialog({
  open,
  onOpenChange,
  year,
  isBudget,
  defaultCategory,
}: IncomeStatementEntryDialogProps) {
  const createEntry = useCreateIncomeStatementEntry();
  
  const [category, setCategory] = useState<CategoryKey>(defaultCategory || "revenue");
  const [subcategory, setSubcategory] = useState<string>("");
  const [customSubcategory, setCustomSubcategory] = useState("");
  const [useCustom, setUseCustom] = useState(false);
  const [monthlyValues, setMonthlyValues] = useState<number[]>(Array(12).fill(0));
  const [applyToAll, setApplyToAll] = useState(false);
  const [singleValue, setSingleValue] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleCategoryChange = (value: CategoryKey) => {
    setCategory(value);
    setSubcategory("");
    setUseCustom(false);
    setCustomSubcategory("");
  };

  const handleMonthValueChange = (monthIdx: number, value: string) => {
    const numValue = parseFloat(value.replace(/[^\d.-]/g, "")) || 0;
    const newValues = [...monthlyValues];
    newValues[monthIdx] = numValue;
    setMonthlyValues(newValues);
  };

  const handleApplyToAllChange = (checked: boolean) => {
    setApplyToAll(checked);
    if (checked && singleValue) {
      const numValue = parseFloat(singleValue.replace(/[^\d.-]/g, "")) || 0;
      setMonthlyValues(Array(12).fill(numValue));
    }
  };

  const handleSingleValueChange = (value: string) => {
    setSingleValue(value);
    if (applyToAll) {
      const numValue = parseFloat(value.replace(/[^\d.-]/g, "")) || 0;
      setMonthlyValues(Array(12).fill(numValue));
    }
  };

  const handleSubmit = async () => {
    const finalSubcategory = useCustom 
      ? customSubcategory.toLowerCase().replace(/\s+/g, "_") 
      : subcategory;
    
    if (!finalSubcategory) {
      toast.error("Seleziona o inserisci una sottocategoria");
      return;
    }

    const hasValues = monthlyValues.some(v => v !== 0);
    if (!hasValues) {
      toast.error("Inserisci almeno un valore mensile");
      return;
    }

    setIsSubmitting(true);

    try {
      // Create entries for each month with a value
      for (let month = 1; month <= 12; month++) {
        const amount = monthlyValues[month - 1];
        if (amount !== 0) {
          await createEntry.mutateAsync({
            year,
            month,
            category,
            subcategory: finalSubcategory,
            description: useCustom ? customSubcategory : null,
            amount,
            is_budget: isBudget,
          });
        }
      }

      toast.success("Voci aggiunte con successo");
      onOpenChange(false);
      
      // Reset form
      setSubcategory("");
      setCustomSubcategory("");
      setUseCustom(false);
      setMonthlyValues(Array(12).fill(0));
      setApplyToAll(false);
      setSingleValue("");
    } catch (error) {
      console.error("Error creating entries:", error);
      toast.error("Errore nel creare le voci");
    } finally {
      setIsSubmitting(false);
    }
  };

  const categoryConfig = INCOME_CATEGORIES[category];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Aggiungi Voce Conto Economico</DialogTitle>
        </DialogHeader>

        <div className="space-y-4 py-4">
          {/* Category Selection */}
          <div className="space-y-2">
            <Label>Categoria</Label>
            <Select value={category} onValueChange={(v) => handleCategoryChange(v as CategoryKey)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="revenue">Fatturato</SelectItem>
                <SelectItem value="variable_cost">Costi Variabili</SelectItem>
                <SelectItem value="fixed_cost">Costi Fissi</SelectItem>
                <SelectItem value="depreciation">Ammortamenti e Rateizzi</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Subcategory Selection */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label>Sottocategoria</Label>
              <div className="flex items-center gap-2">
                <Checkbox 
                  id="useCustom" 
                  checked={useCustom} 
                  onCheckedChange={(checked) => setUseCustom(checked as boolean)}
                />
                <Label htmlFor="useCustom" className="text-sm cursor-pointer">
                  Voce personalizzata
                </Label>
              </div>
            </div>
            
            {useCustom ? (
              <Input
                placeholder="Nome della nuova voce..."
                value={customSubcategory}
                onChange={(e) => setCustomSubcategory(e.target.value)}
              />
            ) : (
              <Select value={subcategory} onValueChange={setSubcategory}>
                <SelectTrigger>
                  <SelectValue placeholder="Seleziona sottocategoria..." />
                </SelectTrigger>
                <SelectContent>
                  {categoryConfig.subcategories.map((sub) => (
                    <SelectItem key={sub.value} value={sub.value}>
                      {sub.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </div>

          {/* Apply same value to all months */}
          <div className="flex items-center gap-4 p-3 bg-muted/50 rounded-lg">
            <Checkbox 
              id="applyToAll" 
              checked={applyToAll} 
              onCheckedChange={(checked) => handleApplyToAllChange(checked as boolean)}
            />
            <Label htmlFor="applyToAll" className="cursor-pointer flex-1">
              Applica lo stesso valore a tutti i mesi
            </Label>
            {applyToAll && (
              <Input
                type="text"
                placeholder="Valore"
                value={singleValue}
                onChange={(e) => handleSingleValueChange(e.target.value)}
                className="w-32"
              />
            )}
          </div>

          {/* Monthly Values Grid */}
          <div className="space-y-2">
            <Label>Valori Mensili</Label>
            <div className="grid grid-cols-4 gap-2">
              {MONTHS.map((month, idx) => (
                <div key={month} className="space-y-1">
                  <Label className="text-xs text-muted-foreground">{month}</Label>
                  <Input
                    type="text"
                    value={monthlyValues[idx] === 0 ? "" : monthlyValues[idx].toString()}
                    onChange={(e) => handleMonthValueChange(idx, e.target.value)}
                    placeholder="0"
                    disabled={applyToAll}
                    className="text-right"
                  />
                </div>
              ))}
            </div>
          </div>

          {/* Summary */}
          <div className="p-3 bg-muted rounded-lg">
            <div className="flex justify-between items-center">
              <span className="text-sm text-muted-foreground">Totale Annuo:</span>
              <span className="font-bold">
                {new Intl.NumberFormat("it-IT", {
                  style: "currency",
                  currency: "EUR",
                  minimumFractionDigits: 0,
                }).format(monthlyValues.reduce((a, b) => a + b, 0))}
              </span>
            </div>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Annulla
          </Button>
          <Button onClick={handleSubmit} disabled={isSubmitting}>
            {isSubmitting ? "Salvataggio..." : "Salva"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
