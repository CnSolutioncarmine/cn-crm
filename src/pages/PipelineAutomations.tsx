import { useState } from "react";
import { usePipelines } from "@/hooks/usePipelines";
import { usePipelineAutomations, useToggleAutomation, useDeleteAutomation } from "@/hooks/usePipelineAutomations";
import { usePipelineStages } from "@/hooks/usePipelineStages";
import { AutomationFormDialog } from "@/components/automations/AutomationFormDialog";
import { AutomationLogsDialog } from "@/components/automations/AutomationLogsDialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { 
  Plus, 
  Zap, 
  MoreVertical, 
  Pencil, 
  Trash2, 
  History,
  Mail,
  CheckSquare,
  Bell,
  RefreshCw,
  Webhook,
  ArrowRight
} from "lucide-react";

const triggerTypeLabels: Record<string, string> = {
  stage_enter: "Entra in stage",
  stage_exit: "Esce da stage",
  won: "Opportunità vinta",
  lost: "Opportunità persa",
  days_in_stage: "Giorni in stage",
  value_threshold: "Soglia valore",
};

const actionTypeIcons: Record<string, React.ReactNode> = {
  send_email: <Mail className="h-4 w-4" />,
  create_task: <CheckSquare className="h-4 w-4" />,
  notify_user: <Bell className="h-4 w-4" />,
  update_field: <RefreshCw className="h-4 w-4" />,
  webhook: <Webhook className="h-4 w-4" />,
};

const actionTypeLabels: Record<string, string> = {
  send_email: "Email",
  create_task: "Task",
  notify_user: "Notifica",
  update_field: "Aggiorna",
  webhook: "Webhook",
};

export default function PipelineAutomations() {
  const [selectedPipelineId, setSelectedPipelineId] = useState<string | null>(null);
  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const [editingAutomation, setEditingAutomation] = useState<string | null>(null);
  const [logsDialogOpen, setLogsDialogOpen] = useState(false);
  const [selectedAutomationId, setSelectedAutomationId] = useState<string | null>(null);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [automationToDelete, setAutomationToDelete] = useState<string | null>(null);

  const { data: pipelines, isLoading: pipelinesLoading } = usePipelines();
  const { data: automations, isLoading: automationsLoading } = usePipelineAutomations(selectedPipelineId);
  const { data: stages } = usePipelineStages(selectedPipelineId || undefined);
  
  const toggleAutomation = useToggleAutomation();
  const deleteAutomation = useDeleteAutomation();

  const handleToggle = (id: string, currentState: boolean) => {
    toggleAutomation.mutate({ id, is_active: !currentState });
  };

  const handleDelete = () => {
    if (automationToDelete) {
      deleteAutomation.mutate(automationToDelete);
      setDeleteDialogOpen(false);
      setAutomationToDelete(null);
    }
  };

  const getStageNameById = (stageId: string | null) => {
    if (!stageId) return null;
    return stages?.find((s) => s.id === stageId)?.name;
  };

  if (pipelinesLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-10 w-48" />
        <Skeleton className="h-[400px]" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Zap className="h-6 w-6 text-primary" />
            Automazioni Pipeline
          </h1>
          <p className="text-muted-foreground">
            Workflow automatici per email, task e notifiche
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Select
            value={selectedPipelineId || "all"}
            onValueChange={(v) => setSelectedPipelineId(v === "all" ? null : v)}
          >
            <SelectTrigger className="w-[200px]">
              <SelectValue placeholder="Tutte le pipeline" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Tutte le pipeline</SelectItem>
              {pipelines?.map((p) => (
                <SelectItem key={p.id} value={p.id}>
                  {p.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button onClick={() => setCreateDialogOpen(true)}>
            <Plus className="h-4 w-4 mr-2" />
            Nuova Automazione
          </Button>
        </div>
      </div>

      {/* Automations List */}
      {automationsLoading ? (
        <div className="grid gap-4">
          {[...Array(3)].map((_, i) => (
            <Skeleton key={i} className="h-32" />
          ))}
        </div>
      ) : automations?.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12">
            <Zap className="h-12 w-12 text-muted-foreground mb-4" />
            <h3 className="text-lg font-semibold mb-2">Nessuna automazione</h3>
            <p className="text-muted-foreground text-center mb-4">
              Crea la tua prima automazione per automatizzare il workflow della pipeline
            </p>
            <Button onClick={() => setCreateDialogOpen(true)}>
              <Plus className="h-4 w-4 mr-2" />
              Crea Automazione
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4">
          {automations?.map((automation) => (
            <Card key={automation.id} className={!automation.is_active ? "opacity-60" : ""}>
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-3">
                    <Switch
                      checked={automation.is_active}
                      onCheckedChange={() => handleToggle(automation.id, automation.is_active)}
                    />
                    <div>
                      <CardTitle className="text-lg">{automation.name}</CardTitle>
                      {automation.description && (
                        <CardDescription>{automation.description}</CardDescription>
                      )}
                    </div>
                  </div>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="icon">
                        <MoreVertical className="h-4 w-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem onClick={() => setEditingAutomation(automation.id)}>
                        <Pencil className="h-4 w-4 mr-2" />
                        Modifica
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        onClick={() => {
                          setSelectedAutomationId(automation.id);
                          setLogsDialogOpen(true);
                        }}
                      >
                        <History className="h-4 w-4 mr-2" />
                        Storico
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        className="text-destructive"
                        onClick={() => {
                          setAutomationToDelete(automation.id);
                          setDeleteDialogOpen(true);
                        }}
                      >
                        <Trash2 className="h-4 w-4 mr-2" />
                        Elimina
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              </CardHeader>
              <CardContent>
                <div className="flex flex-wrap items-center gap-2">
                  {/* Trigger */}
                  <Badge variant="outline" className="gap-1">
                    <Zap className="h-3 w-3" />
                    {triggerTypeLabels[automation.trigger_type]}
                    {automation.trigger_stage_id && (
                      <span className="font-semibold ml-1">
                        "{getStageNameById(automation.trigger_stage_id)}"
                      </span>
                    )}
                  </Badge>

                  <ArrowRight className="h-4 w-4 text-muted-foreground" />

                  {/* Actions */}
                  {automation.automation_actions?.map((action, index) => (
                    <Badge key={action.id || index} variant="secondary" className="gap-1">
                      {actionTypeIcons[action.action_type]}
                      {actionTypeLabels[action.action_type]}
                    </Badge>
                  ))}

                  {/* Pipeline badge */}
                  <Badge variant="outline" className="ml-auto">
                    {automation.pipelines?.name || "Pipeline"}
                  </Badge>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Create/Edit Dialog */}
      <AutomationFormDialog
        open={createDialogOpen || !!editingAutomation}
        onOpenChange={(open) => {
          if (!open) {
            setCreateDialogOpen(false);
            setEditingAutomation(null);
          }
        }}
        automationId={editingAutomation}
        defaultPipelineId={selectedPipelineId}
      />

      {/* Logs Dialog */}
      <AutomationLogsDialog
        open={logsDialogOpen}
        onOpenChange={setLogsDialogOpen}
        automationId={selectedAutomationId}
      />

      {/* Delete Confirmation */}
      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Eliminare l'automazione?</AlertDialogTitle>
            <AlertDialogDescription>
              Questa azione non può essere annullata. L'automazione e tutto lo storico
              delle esecuzioni verranno eliminati.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annulla</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} className="bg-destructive text-destructive-foreground">
              Elimina
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
