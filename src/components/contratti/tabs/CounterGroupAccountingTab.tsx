import { useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Save } from "lucide-react";
import { CopyCounterGroup } from "@/hooks/useCopyCounterGroups";
import { toast } from "sonner";

interface CounterGroupAccountingTabProps {
  group: CopyCounterGroup;
  onUpdate: (data: Partial<CopyCounterGroup>) => void;
}

export function CounterGroupAccountingTab({ group, onUpdate }: CounterGroupAccountingTabProps) {
  const [formData, setFormData] = useState({
    article_code: group.article_code || "",
    article_description: group.article_description || "",
    variant_code: group.variant_code || "",
    variant_description: group.variant_description || "",
    revenue_account: group.revenue_account || "",
    revenue_description: group.revenue_description || "",
    unit_of_measure: group.unit_of_measure || "",
  });

  const handleSave = () => {
    onUpdate(formData as Partial<CopyCounterGroup>);
    toast.success("Dati gestionale salvati");
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardContent className="pt-4">
          <h4 className="font-medium mb-6">Dati Gestionale</h4>
          
          <div className="space-y-4">
            {/* Article Code */}
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>Codice articolo</Label>
                <Input
                  value={formData.article_code}
                  onChange={(e) => setFormData({ ...formData, article_code: e.target.value })}
                  placeholder="Codice articolo"
                />
              </div>
              <div>
                <Label>Descrizione</Label>
                <Input
                  value={formData.article_description}
                  onChange={(e) => setFormData({ ...formData, article_description: e.target.value })}
                  placeholder="Descrizione articolo"
                />
              </div>
            </div>

            {/* Variant Code */}
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>Codice Variante</Label>
                <Input
                  value={formData.variant_code}
                  onChange={(e) => setFormData({ ...formData, variant_code: e.target.value })}
                  placeholder="Codice variante"
                />
              </div>
              <div>
                <Label>Descrizione</Label>
                <Input
                  value={formData.variant_description}
                  onChange={(e) => setFormData({ ...formData, variant_description: e.target.value })}
                  placeholder="Descrizione variante"
                />
              </div>
            </div>

            {/* Revenue Account */}
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>Contropartita ricavi</Label>
                <Input
                  value={formData.revenue_account}
                  onChange={(e) => setFormData({ ...formData, revenue_account: e.target.value })}
                  placeholder="Codice contropartita"
                />
              </div>
              <div>
                <Label>Descrizione</Label>
                <Input
                  value={formData.revenue_description}
                  onChange={(e) => setFormData({ ...formData, revenue_description: e.target.value })}
                  placeholder="Descrizione contropartita"
                />
              </div>
            </div>

            {/* Unit of measure */}
            <div className="w-1/2">
              <Label>Unità Misura</Label>
              <Input
                value={formData.unit_of_measure}
                onChange={(e) => setFormData({ ...formData, unit_of_measure: e.target.value })}
                placeholder="Es: PZ, NR, CP"
              />
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="flex justify-end">
        <Button onClick={handleSave}>
          <Save className="h-4 w-4 mr-2" />
          Salva Dati Gestionale
        </Button>
      </div>
    </div>
  );
}
