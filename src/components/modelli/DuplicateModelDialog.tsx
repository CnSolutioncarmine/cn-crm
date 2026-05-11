import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Loader2, Copy } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  model: {
    id: string;
    brand: string;
    model: string;
    company_id: string;
    full_name: string | null;
    technology: string | null;
    format: string | null;
    is_color: boolean;
    machine_category: string | null;
    usage_type: string | null;
    technical_notes: string | null;
    image_url: string | null;
  };
}

const SECTIONS = [
  { key: "specs", label: "Specifiche Tecniche", table: "model_specs" },
  { key: "parts", label: "Part-List (Ricambi)", table: "model_parts" },
  { key: "software", label: "Software", table: "model_software" },
  { key: "wear", label: "Componenti Usura", table: "model_wear_components" },
  { key: "interventions", label: "Tipologie Intervento", table: "model_intervention_types" },
  { key: "rules", label: "Regole Operative", table: "model_rules" },
  { key: "notes", label: "Note Tecniche", table: "model_technical_notes" },
];

export function DuplicateModelDialog({ open, onOpenChange, model }: Props) {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [newBrand, setNewBrand] = useState(model.brand);
  const [newModel, setNewModel] = useState(model.model + " (copia)");
  const [selected, setSelected] = useState<Record<string, boolean>>(
    Object.fromEntries(SECTIONS.map(s => [s.key, true]))
  );
  const [loading, setLoading] = useState(false);

  const toggle = (key: string) => setSelected(p => ({ ...p, [key]: !p[key] }));

  const handleDuplicate = async () => {
    setLoading(true);
    try {
      // 1. Create new model
      const { data: newModelData, error: modelError } = await supabase
        .from("machine_models")
        .insert({
          company_id: model.company_id,
          brand: newBrand,
          model: newModel,
          full_name: model.full_name,
          technology: model.technology,
          format: model.format,
          is_color: model.is_color,
          machine_category: model.machine_category,
          usage_type: model.usage_type,
          technical_notes: model.technical_notes,
          image_url: model.image_url,
          is_active: true,
        })
        .select()
        .single();

      if (modelError) throw modelError;
      const newId = newModelData.id;

      // 2. Copy selected sections
      for (const section of SECTIONS) {
        if (!selected[section.key]) continue;

        const { data: rows, error: fetchError } = await supabase
          .from(section.table as any)
          .select("*")
          .eq("model_id", model.id);

        if (fetchError) {
          console.error(`Error fetching ${section.table}:`, fetchError);
          continue;
        }
        if (!rows?.length) continue;

        const newRows = rows.map((row: any) => {
          const { id, created_at, updated_at, ...rest } = row;
          return { ...rest, model_id: newId };
        });

        const { error: insertError } = await supabase
          .from(section.table as any)
          .insert(newRows);

        if (insertError) {
          console.error(`Error copying ${section.table}:`, insertError);
        }
      }

      qc.invalidateQueries({ queryKey: ["machine-models"] });
      toast.success("Modello duplicato con successo");
      onOpenChange(false);
      navigate(`/modelli/${newId}`);
    } catch (err: any) {
      toast.error("Errore nella duplicazione: " + err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Copy className="w-5 h-5" /> Duplica Modello
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Brand</Label>
              <Input value={newBrand} onChange={e => setNewBrand(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>Modello</Label>
              <Input value={newModel} onChange={e => setNewModel(e.target.value)} />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label>Dati da copiare</Label>
            <div className="space-y-2 border rounded-lg p-3">
              {SECTIONS.map(s => (
                <div key={s.key} className="flex items-center space-x-2">
                  <Checkbox id={s.key} checked={selected[s.key]} onCheckedChange={() => toggle(s.key)} />
                  <Label htmlFor={s.key} className="text-sm cursor-pointer">{s.label}</Label>
                </div>
              ))}
            </div>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Annulla</Button>
          <Button onClick={handleDuplicate} disabled={loading || !newBrand.trim() || !newModel.trim()}>
            {loading && <Loader2 className="w-4 h-4 mr-1 animate-spin" />}
            Duplica
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
