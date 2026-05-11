import { useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Save, Info } from "lucide-react";
import { CopyCounterGroup } from "@/hooks/useCopyCounterGroups";
import { toast } from "sonner";
import { addDays, format, subDays } from "date-fns";
import { it } from "date-fns/locale";

interface CounterGroupReadingValidityTabProps {
  group: CopyCounterGroup;
  onUpdate: (data: Partial<CopyCounterGroup>) => void;
}

export function CounterGroupReadingValidityTab({ group, onUpdate }: CounterGroupReadingValidityTabProps) {
  const [formData, setFormData] = useState({
    reading_validity_days: group.reading_validity_days ?? 5,
    reading_acceptance_days: group.reading_acceptance_days ?? 3,
    reading_post_validity_days: group.reading_post_validity_days ?? 5,
  });

  const handleSave = () => {
    onUpdate(formData as Partial<CopyCounterGroup>);
    toast.success("Giorni validità salvati");
  };

  // Example calculation based on a sample period ending date
  const periodEndDate = new Date(2026, 2, 31); // 31 March 2026
  const acceptableStart = subDays(periodEndDate, formData.reading_validity_days + formData.reading_acceptance_days);
  const acceptableEnd = subDays(periodEndDate, formData.reading_validity_days);
  const validStart = subDays(periodEndDate, formData.reading_validity_days);
  const validEnd = addDays(periodEndDate, formData.reading_post_validity_days);

  return (
    <div className="space-y-6">
      <Card>
        <CardContent className="pt-4">
          <h4 className="font-medium mb-6">Validità letture</h4>
          
          <div className="space-y-6">
            {/* Reading validity days */}
            <div className="flex items-center gap-4">
              <div className="h-4 w-4 rounded-full bg-green-500" />
              <div className="flex-1">
                <Label>N° giorni limite di validità lettura</Label>
              </div>
              <Input
                type="number"
                value={formData.reading_validity_days}
                onChange={(e) => setFormData({ ...formData, reading_validity_days: parseInt(e.target.value) || 0 })}
                className="w-24"
              />
            </div>

            {/* Acceptance days */}
            <div className="flex items-center gap-4">
              <div className="h-4 w-4 rounded-full bg-yellow-500" />
              <div className="flex-1">
                <Label>N° giorni per accettare una lettura</Label>
              </div>
              <Input
                type="number"
                value={formData.reading_acceptance_days}
                onChange={(e) => setFormData({ ...formData, reading_acceptance_days: parseInt(e.target.value) || 0 })}
                className="w-24"
              />
            </div>

            {/* Post validity days */}
            <div className="flex items-center gap-4">
              <div className="h-4 w-4 rounded-full bg-green-500" />
              <div className="flex-1">
                <Label>N° giorni dopo il limite di validità</Label>
              </div>
              <Input
                type="number"
                value={formData.reading_post_validity_days}
                onChange={(e) => setFormData({ ...formData, reading_post_validity_days: parseInt(e.target.value) || 0 })}
                className="w-24"
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Visual Example */}
      <Card>
        <CardContent className="pt-4">
          <h4 className="font-medium mb-4 flex items-center gap-2">
            <Info className="h-4 w-4" />
            Esempio: Periodo di competenza 01/01/2026 - 31/03/2026
          </h4>
          
          <div className="bg-muted rounded-lg p-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="border rounded-lg p-4 bg-yellow-50 dark:bg-yellow-900/20">
                <div className="font-medium text-yellow-700 dark:text-yellow-400 mb-2">
                  Letture accettabili
                </div>
                <div className="text-sm text-muted-foreground">
                  {format(acceptableStart, "dd/MM/yyyy", { locale: it })} - {format(acceptableEnd, "dd/MM/yyyy", { locale: it })}
                </div>
              </div>
              <div className="border rounded-lg p-4 bg-green-50 dark:bg-green-900/20">
                <div className="font-medium text-green-700 dark:text-green-400 mb-2">
                  Letture valide
                </div>
                <div className="text-sm text-muted-foreground">
                  dal {format(validStart, "dd/MM/yyyy", { locale: it })} al {format(validEnd, "dd/MM/yyyy", { locale: it })}
                </div>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="flex justify-end">
        <Button onClick={handleSave}>
          <Save className="h-4 w-4 mr-2" />
          Salva Configurazione
        </Button>
      </div>
    </div>
  );
}
