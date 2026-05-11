import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { 
  Plus, 
  Wrench, 
  Trash2, 
  Clock,
  FileText
} from "lucide-react";
import { 
  useModelInterventionTypes, 
  useAddModelInterventionType,
  useDeleteModelInterventionType 
} from "@/hooks/useMachineModels";

interface ModelInterventionTypesTabProps {
  modelId: string;
  companyId: string;
}

export function ModelInterventionTypesTab({ modelId, companyId }: ModelInterventionTypesTabProps) {
  const { data: interventions, isLoading } = useModelInterventionTypes(modelId);
  const addIntervention = useAddModelInterventionType();
  const deleteIntervention = useDeleteModelInterventionType();

  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [formData, setFormData] = useState({
    intervention_code: "",
    intervention_name: "",
    description: "",
    estimated_minutes: "",
    suggested_report_text: "",
    required_skills: "",
  });

  const handleAdd = async () => {
    const skills = formData.required_skills
      .split(",")
      .map(s => s.trim())
      .filter(s => s.length > 0);

    await addIntervention.mutateAsync({
      model_id: modelId,
      company_id: companyId,
      intervention_code: formData.intervention_code || null,
      intervention_name: formData.intervention_name,
      description: formData.description || null,
      estimated_minutes: formData.estimated_minutes ? parseInt(formData.estimated_minutes) : null,
      suggested_report_text: formData.suggested_report_text || null,
      required_skills: skills.length > 0 ? skills : null,
    });

    setIsDialogOpen(false);
    resetForm();
  };

  const resetForm = () => {
    setFormData({
      intervention_code: "",
      intervention_name: "",
      description: "",
      estimated_minutes: "",
      suggested_report_text: "",
      required_skills: "",
    });
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Rimuovere questa tipologia di intervento?")) return;
    await deleteIntervention.mutateAsync({ id, modelId });
  };

  const formatDuration = (minutes: number | null) => {
    if (!minutes) return "-";
    if (minutes < 60) return `${minutes} min`;
    const hours = Math.floor(minutes / 60);
    const mins = minutes % 60;
    return mins > 0 ? `${hours}h ${mins}m` : `${hours}h`;
  };

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <Skeleton className="h-6 w-48" />
          <Skeleton className="h-4 w-64" />
        </CardHeader>
        <CardContent>
          <Skeleton className="h-48 w-full" />
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <div>
          <CardTitle className="flex items-center gap-2">
            <Wrench className="w-5 h-5" />
            Tipologie di Intervento
          </CardTitle>
          <CardDescription>
            Operazioni standard ammesse per questo modello
          </CardDescription>
        </div>
        <Button onClick={() => setIsDialogOpen(true)}>
          <Plus className="w-4 h-4 mr-2" />
          Aggiungi Tipologia
        </Button>
      </CardHeader>
      <CardContent>
        {interventions?.length === 0 ? (
          <div className="text-center py-12">
            <Wrench className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
            <h3 className="text-lg font-medium mb-2">Nessuna tipologia configurata</h3>
            <p className="text-muted-foreground mb-4">
              Definisci le tipologie di intervento ammesse per questo modello
            </p>
            <Button variant="outline" onClick={() => setIsDialogOpen(true)}>
              <Plus className="w-4 h-4 mr-2" />
              Aggiungi Prima Tipologia
            </Button>
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Codice</TableHead>
                <TableHead>Nome</TableHead>
                <TableHead>Descrizione</TableHead>
                <TableHead>Durata Stimata</TableHead>
                <TableHead>Competenze</TableHead>
                <TableHead className="text-right">Azioni</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {interventions?.map((intervention) => (
                <TableRow key={intervention.id}>
                  <TableCell className="font-mono text-sm">
                    {intervention.intervention_code || "-"}
                  </TableCell>
                  <TableCell className="font-medium">
                    {intervention.intervention_name}
                  </TableCell>
                  <TableCell className="max-w-xs truncate">
                    {intervention.description || "-"}
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-1">
                      <Clock className="w-4 h-4 text-muted-foreground" />
                      {formatDuration(intervention.estimated_minutes)}
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-wrap gap-1">
                      {intervention.required_skills?.slice(0, 2).map((skill, i) => (
                        <Badge key={i} variant="outline" className="text-xs">
                          {skill}
                        </Badge>
                      ))}
                      {intervention.required_skills && intervention.required_skills.length > 2 && (
                        <Badge variant="outline" className="text-xs">
                          +{intervention.required_skills.length - 2}
                        </Badge>
                      )}
                    </div>
                  </TableCell>
                  <TableCell className="text-right">
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => handleDelete(intervention.id)}
                    >
                      <Trash2 className="w-4 h-4 text-destructive" />
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>

      {/* Add Intervention Dialog */}
      <Dialog open={isDialogOpen} onOpenChange={(open) => {
        setIsDialogOpen(open);
        if (!open) resetForm();
      }}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Aggiungi Tipologia Intervento</DialogTitle>
          </DialogHeader>
          
          <div className="space-y-4 py-4">
            <div className="grid grid-cols-3 gap-4">
              <div className="space-y-2">
                <Label>Codice</Label>
                <Input
                  value={formData.intervention_code}
                  onChange={(e) => setFormData({ ...formData, intervention_code: e.target.value })}
                  placeholder="es. MAN01"
                />
              </div>
              <div className="space-y-2 col-span-2">
                <Label>Nome Intervento *</Label>
                <Input
                  value={formData.intervention_name}
                  onChange={(e) => setFormData({ ...formData, intervention_name: e.target.value })}
                  placeholder="es. Manutenzione Preventiva"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label>Descrizione</Label>
              <Textarea
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                placeholder="Descrizione dell'intervento..."
                rows={2}
              />
            </div>

            <div className="space-y-2">
              <Label>Durata Stimata (minuti)</Label>
              <Input
                type="number"
                value={formData.estimated_minutes}
                onChange={(e) => setFormData({ ...formData, estimated_minutes: e.target.value })}
                placeholder="es. 60"
              />
            </div>

            <div className="space-y-2">
              <Label>Testo Report Suggerito</Label>
              <Textarea
                value={formData.suggested_report_text}
                onChange={(e) => setFormData({ ...formData, suggested_report_text: e.target.value })}
                placeholder="Testo precompilato per il rapporto di intervento..."
                rows={3}
              />
            </div>

            <div className="space-y-2">
              <Label>Competenze Richieste</Label>
              <Input
                value={formData.required_skills}
                onChange={(e) => setFormData({ ...formData, required_skills: e.target.value })}
                placeholder="Competenza 1, Competenza 2, ..."
              />
              <p className="text-xs text-muted-foreground">
                Separa le competenze con virgole
              </p>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setIsDialogOpen(false)}>
              Annulla
            </Button>
            <Button 
              onClick={handleAdd}
              disabled={!formData.intervention_name || addIntervention.isPending}
            >
              {addIntervention.isPending ? "Aggiunta..." : "Aggiungi"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
