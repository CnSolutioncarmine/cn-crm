import { useEffect } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuthorizedTechnicians } from "@/hooks/useAuthorizedTechnicians";
import { Wrench, Info } from "lucide-react";
import type { ContractFormData } from "./ContractWizard";

interface Props {
  formData: ContractFormData;
  updateFormData: (updates: Partial<ContractFormData>) => void;
}

export function FirewallStepTecnici({ formData, updateFormData }: Props) {
  const { technicians, isLoading } = useAuthorizedTechnicians();
  const activeTechs = technicians.filter(t => t.is_active);

  // Auto-select all active technicians
  useEffect(() => {
    if (!isLoading && activeTechs.length > 0) {
      const ids = activeTechs.map(t => t.id);
      const current = formData.firewall_selected_technician_ids || [];
      if (JSON.stringify(ids.sort()) !== JSON.stringify([...current].sort())) {
        updateFormData({ firewall_selected_technician_ids: ids });
      }
    }
  }, [isLoading, activeTechs.length]);

  if (isLoading) return <Skeleton className="h-48" />;

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 mb-2">
        <Wrench className="h-5 w-5 text-primary" />
        <h2 className="text-lg font-semibold">Tecnici Autorizzati</h2>
      </div>

      <div className="flex items-start gap-2 p-3 rounded-md bg-muted/50 border">
        <Info className="h-4 w-4 text-muted-foreground mt-0.5 shrink-0" />
        <p className="text-sm text-muted-foreground">
          I tecnici vengono sincronizzati automaticamente dall'anagrafica dipendenti del CRM. 
          Tutti i tecnici attivi sono inclusi nel contratto.
        </p>
      </div>

      {activeTechs.length === 0 && (
        <p className="text-sm text-muted-foreground italic">
          Nessun tecnico attivo presente nel CRM. Aggiungi dipendenti con ruolo "Tecnico" dall'area HR.
        </p>
      )}

      <div className="space-y-2">
        {activeTechs.map(tech => (
          <Card key={tech.id} className="border-primary/30">
            <CardContent className="py-3 flex items-center gap-3">
              <div className="h-2 w-2 rounded-full bg-green-500 shrink-0" />
              <div className="flex-1">
                <p className="font-medium text-sm">{tech.name}</p>
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <Badge variant="outline" className="text-xs capitalize">{tech.technician_type}</Badge>
                  {tech.role && <span>{tech.role}</span>}
                  {tech.scope && <span>• {tech.scope}</span>}
                  {tech.mfa_enabled && <Badge className="text-xs bg-green-600">MFA</Badge>}
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {activeTechs.length > 0 && (
        <p className="text-sm text-muted-foreground">{activeTechs.length} tecnico/i incluso/i automaticamente</p>
      )}
    </div>
  );
}
