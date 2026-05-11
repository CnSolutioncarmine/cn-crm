import { useState, useEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Plus } from "lucide-react";

interface AddCustomClauseDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onAdd: (text: string, category: "included" | "paid" | "article") => void;
  defaultCategory?: "included" | "paid" | "article";
}

export function AddCustomClauseDialog({
  open,
  onOpenChange,
  onAdd,
  defaultCategory = "included",
}: AddCustomClauseDialogProps) {
  const [text, setText] = useState("");
  const [category, setCategory] = useState<"included" | "paid" | "article">(defaultCategory);

  // Update category when defaultCategory changes
  useEffect(() => {
    setCategory(defaultCategory);
  }, [defaultCategory]);

  const handleOpenChange = (isOpen: boolean) => {
    if (!isOpen) {
      setText("");
      setCategory(defaultCategory);
    }
    onOpenChange(isOpen);
  };

  const handleAdd = () => {
    if (text.trim()) {
      onAdd(text.trim(), category);
      handleOpenChange(false);
    }
  };

  const getTitle = () => {
    switch (category) {
      case "article":
        return "Nuovo Articolo Personalizzato";
      default:
        return "Nuova Clausola Personalizzata";
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>{getTitle()}</DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-2">
            <Label>Categoria</Label>
            <Select
              value={category}
              onValueChange={(v) => setCategory(v as "included" | "paid" | "article")}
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
            <Label>Testo {category === "article" ? "Articolo" : "Clausola"}</Label>
            <Textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={category === "article" 
                ? "Inserisci il testo del nuovo articolo (es: Art. 31 - Titolo: Contenuto dell'articolo...)"
                : "Inserisci il testo della nuova clausola..."
              }
              className="min-h-[120px]"
            />
          </div>
        </div>

        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => handleOpenChange(false)}>
            Annulla
          </Button>
          <Button onClick={handleAdd} disabled={!text.trim()}>
            <Plus className="h-4 w-4 mr-2" />
            Aggiungi
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
