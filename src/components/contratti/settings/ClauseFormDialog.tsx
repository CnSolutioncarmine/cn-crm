import { useState, useEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  ContractDefaultClause,
  CreateDefaultClauseData,
  ClauseCategory,
  CONTRACT_TYPES_OPTIONS,
} from "@/hooks/useContractDefaultClauses";

interface ClauseFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  clause?: ContractDefaultClause | null;
  onSave: (data: CreateDefaultClauseData) => void;
  isLoading?: boolean;
  defaultCategory?: ClauseCategory;
}

export function ClauseFormDialog({
  open,
  onOpenChange,
  clause,
  onSave,
  isLoading,
  defaultCategory = "included",
}: ClauseFormDialogProps) {
  const [text, setText] = useState("");
  const [category, setCategory] = useState<ClauseCategory>(defaultCategory);
  const [defaultEnabled, setDefaultEnabled] = useState(true);
  const [selectedTypes, setSelectedTypes] = useState<string[]>([]);

  useEffect(() => {
    if (clause) {
      setText(clause.text);
      setCategory(clause.category);
      setDefaultEnabled(clause.default_enabled);
      setSelectedTypes(clause.contract_types || []);
    } else {
      setText("");
      setCategory(defaultCategory);
      setDefaultEnabled(true);
      setSelectedTypes([]);
    }
  }, [clause, open, defaultCategory]);

  const handleTypeToggle = (type: string) => {
    setSelectedTypes((prev) =>
      prev.includes(type)
        ? prev.filter((t) => t !== type)
        : [...prev, type]
    );
  };

  const handleSubmit = () => {
    if (!text.trim()) return;

    onSave({
      text: text.trim(),
      category,
      default_enabled: defaultEnabled,
      contract_types: selectedTypes,
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {clause 
              ? (category === "article" ? "Modifica Articolo" : "Modifica Clausola")
              : (category === "article" ? "Nuovo Articolo" : "Nuova Clausola")
            }
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4 py-4">
          <div className="space-y-2">
            <Label>Categoria</Label>
            <Select
              value={category}
              onValueChange={(v) => setCategory(v as ClauseCategory)}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="included">Servizi Inclusi</SelectItem>
                <SelectItem value="paid">Servizi a Pagamento</SelectItem>
                <SelectItem value="article">Articolo Contrattuale</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label>{category === "article" ? "Testo Articolo" : "Testo Clausola"}</Label>
            <Textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={category === "article" 
                ? "Es: Art. 31 - Titolo: Contenuto dell'articolo..."
                : "Inserisci il testo della clausola..."
              }
              rows={4}
            />
          </div>

          <div className="space-y-2">
            <Label>Tipi di Contratto</Label>
            <p className="text-xs text-muted-foreground mb-2">
              Seleziona i tipi di contratto a cui si applica questa clausola.
              Se non selezioni nessuno, si applicherà a tutti.
            </p>
            <div className="grid grid-cols-2 gap-2">
              {CONTRACT_TYPES_OPTIONS.map((option) => (
                <div
                  key={option.value}
                  className="flex items-center space-x-2"
                >
                  <Checkbox
                    id={option.value}
                    checked={selectedTypes.includes(option.value)}
                    onCheckedChange={() => handleTypeToggle(option.value)}
                  />
                  <label
                    htmlFor={option.value}
                    className="text-sm cursor-pointer"
                  >
                    {option.label}
                  </label>
                </div>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between">
            <div>
              <Label>Attiva di default</Label>
              <p className="text-xs text-muted-foreground">
                Se attiva, sarà inclusa automaticamente nei nuovi contratti
              </p>
            </div>
            <Switch
              checked={defaultEnabled}
              onCheckedChange={setDefaultEnabled}
            />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Annulla
          </Button>
          <Button onClick={handleSubmit} disabled={!text.trim() || isLoading}>
            {clause 
              ? "Salva Modifiche" 
              : (category === "article" ? "Crea Articolo" : "Crea Clausola")
            }
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
