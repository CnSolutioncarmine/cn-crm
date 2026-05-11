import { useState, useEffect } from "react";
import { usePipelines } from "@/hooks/usePipelines";
import { usePipelineStages } from "@/hooks/usePipelineStages";
import { 
  usePipelineAutomations, 
  useCreateAutomation, 
  useUpdateAutomation,
  type AutomationAction,
  type PipelineAutomation 
} from "@/hooks/usePipelineAutomations";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { 
  Plus, 
  Trash2, 
  Mail, 
  CheckSquare, 
  Bell, 
  RefreshCw, 
  Webhook,
  GripVertical
} from "lucide-react";
import { ScrollArea } from "@/components/ui/scroll-area";
import type { Json } from "@/integrations/supabase/types";

interface AutomationFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  automationId?: string | null;
  defaultPipelineId?: string | null;
}

type TriggerType = PipelineAutomation['trigger_type'];
type ActionType = AutomationAction['action_type'];

interface ActionConfig {
  id?: string;
  action_type: ActionType;
  action_config: Record<string, unknown>;
  position: number;
}

const triggerTypeOptions: { value: TriggerType; label: string }[] = [
  { value: 'stage_enter', label: 'Entra in stage' },
  { value: 'stage_exit', label: 'Esce da stage' },
  { value: 'won', label: 'Opportunità vinta' },
  { value: 'lost', label: 'Opportunità persa' },
];

const actionTypeOptions: { value: ActionType; label: string; icon: React.ReactNode }[] = [
  { value: 'create_task', label: 'Crea Task', icon: <CheckSquare className="h-4 w-4" /> },
  { value: 'notify_user', label: 'Notifica Utente', icon: <Bell className="h-4 w-4" /> },
  { value: 'update_field', label: 'Aggiorna Campo', icon: <RefreshCw className="h-4 w-4" /> },
  { value: 'send_email', label: 'Invia Email', icon: <Mail className="h-4 w-4" /> },
  { value: 'webhook', label: 'Webhook', icon: <Webhook className="h-4 w-4" /> },
];

export function AutomationFormDialog({
  open,
  onOpenChange,
  automationId,
  defaultPipelineId,
}: AutomationFormDialogProps) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [pipelineId, setPipelineId] = useState<string>("");
  const [triggerType, setTriggerType] = useState<TriggerType>("stage_enter");
  const [triggerStageId, setTriggerStageId] = useState<string>("");
  const [actions, setActions] = useState<ActionConfig[]>([]);

  const { data: pipelines } = usePipelines();
  const { data: stages } = usePipelineStages(pipelineId || undefined);
  const { data: automations } = usePipelineAutomations();
  
  const createAutomation = useCreateAutomation();
  const updateAutomation = useUpdateAutomation();

  const isEditing = !!automationId;
  const existingAutomation = automations?.find((a) => a.id === automationId);

  // Load existing automation data
  useEffect(() => {
    if (existingAutomation) {
      setName(existingAutomation.name);
      setDescription(existingAutomation.description || "");
      setPipelineId(existingAutomation.pipeline_id);
      setTriggerType(existingAutomation.trigger_type);
      setTriggerStageId(existingAutomation.trigger_stage_id || "");
      setActions(
        existingAutomation.automation_actions?.map((a, i) => ({
          id: a.id,
          action_type: a.action_type,
          action_config: (typeof a.action_config === 'object' && a.action_config !== null && !Array.isArray(a.action_config) 
            ? a.action_config 
            : {}) as Record<string, unknown>,
          position: a.position ?? i,
        })) || []
      );
    } else {
      // Reset form for new automation
      setName("");
      setDescription("");
      setPipelineId(defaultPipelineId || "");
      setTriggerType("stage_enter");
      setTriggerStageId("");
      setActions([]);
    }
  }, [existingAutomation, defaultPipelineId, open]);

  const handleAddAction = (type: ActionType) => {
    const newAction: ActionConfig = {
      action_type: type,
      action_config: getDefaultActionConfig(type),
      position: actions.length,
    };
    setActions([...actions, newAction]);
  };

  const handleRemoveAction = (index: number) => {
    setActions(actions.filter((_, i) => i !== index));
  };

  const handleUpdateActionConfig = (index: number, config: Record<string, unknown>) => {
    const updated = [...actions];
    updated[index] = { ...updated[index], action_config: config };
    setActions(updated);
  };

  const handleSubmit = () => {
    if (!name || !pipelineId) return;

    const needsStage = triggerType === 'stage_enter' || triggerType === 'stage_exit';

    const data = {
      pipeline_id: pipelineId,
      name,
      description: description || undefined,
      trigger_type: triggerType,
      trigger_stage_id: needsStage ? triggerStageId : null,
      actions: actions.map((a, i) => ({
        id: a.id,
        action_type: a.action_type,
        action_config: a.action_config as Json,
        position: i,
      })),
    };

    if (isEditing && automationId) {
      updateAutomation.mutate({ id: automationId, ...data }, {
        onSuccess: () => onOpenChange(false),
      });
    } else {
      createAutomation.mutate(data, {
        onSuccess: () => onOpenChange(false),
      });
    }
  };

  const needsStage = triggerType === 'stage_enter' || triggerType === 'stage_exit';

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh]">
        <DialogHeader>
          <DialogTitle>
            {isEditing ? "Modifica Automazione" : "Nuova Automazione"}
          </DialogTitle>
          <DialogDescription>
            Configura trigger e azioni per automatizzare il workflow
          </DialogDescription>
        </DialogHeader>

        <ScrollArea className="max-h-[60vh] pr-4">
          <div className="space-y-6">
            {/* Basic Info */}
            <div className="grid gap-4">
              <div className="grid gap-2">
                <Label htmlFor="name">Nome *</Label>
                <Input
                  id="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Es: Benvenuto nuovo lead"
                />
              </div>

              <div className="grid gap-2">
                <Label htmlFor="description">Descrizione</Label>
                <Textarea
                  id="description"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Descrivi cosa fa questa automazione..."
                  rows={2}
                />
              </div>

              <div className="grid gap-2">
                <Label>Pipeline *</Label>
                <Select value={pipelineId} onValueChange={setPipelineId}>
                  <SelectTrigger>
                    <SelectValue placeholder="Seleziona pipeline" />
                  </SelectTrigger>
                  <SelectContent>
                    {pipelines?.map((p) => (
                      <SelectItem key={p.id} value={p.id}>
                        {p.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* Trigger */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base">Trigger</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid gap-2">
                  <Label>Quando</Label>
                  <Select 
                    value={triggerType} 
                    onValueChange={(v) => setTriggerType(v as TriggerType)}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {triggerTypeOptions.map((opt) => (
                        <SelectItem key={opt.value} value={opt.value}>
                          {opt.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {needsStage && pipelineId && (
                  <div className="grid gap-2">
                    <Label>Stage</Label>
                    <Select value={triggerStageId} onValueChange={setTriggerStageId}>
                      <SelectTrigger>
                        <SelectValue placeholder="Seleziona stage" />
                      </SelectTrigger>
                      <SelectContent>
                        {stages?.map((s) => (
                          <SelectItem key={s.id} value={s.id}>
                            {s.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Actions */}
            <Card>
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-base">Azioni</CardTitle>
                  <div className="flex gap-1">
                    {actionTypeOptions.map((opt) => (
                      <Button
                        key={opt.value}
                        variant="outline"
                        size="sm"
                        onClick={() => handleAddAction(opt.value)}
                        title={opt.label}
                      >
                        {opt.icon}
                      </Button>
                    ))}
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                {actions.length === 0 ? (
                  <p className="text-sm text-muted-foreground text-center py-4">
                    Aggiungi almeno un'azione usando i pulsanti sopra
                  </p>
                ) : (
                  actions.map((action, index) => (
                    <ActionConfigCard
                      key={index}
                      action={action}
                      index={index}
                      onRemove={() => handleRemoveAction(index)}
                      onUpdate={(config) => handleUpdateActionConfig(index, config)}
                    />
                  ))
                )}
              </CardContent>
            </Card>
          </div>
        </ScrollArea>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Annulla
          </Button>
          <Button 
            onClick={handleSubmit}
            disabled={!name || !pipelineId || createAutomation.isPending || updateAutomation.isPending}
          >
            {isEditing ? "Salva Modifiche" : "Crea Automazione"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

interface ActionConfigCardProps {
  action: ActionConfig;
  index: number;
  onRemove: () => void;
  onUpdate: (config: Record<string, unknown>) => void;
}

function ActionConfigCard({ action, index, onRemove, onUpdate }: ActionConfigCardProps) {
  const actionInfo = actionTypeOptions.find((a) => a.value === action.action_type);

  return (
    <div className="border rounded-lg p-3 space-y-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <GripVertical className="h-4 w-4 text-muted-foreground cursor-grab" />
          <Badge variant="secondary" className="gap-1">
            {actionInfo?.icon}
            {actionInfo?.label}
          </Badge>
        </div>
        <Button variant="ghost" size="icon" onClick={onRemove}>
          <Trash2 className="h-4 w-4 text-destructive" />
        </Button>
      </div>

      {/* Action-specific config */}
      {action.action_type === 'create_task' && (
        <div className="grid gap-3">
          <div className="grid gap-1">
            <Label className="text-xs">Titolo Task</Label>
            <Input
              value={(action.action_config.title as string) || ""}
              onChange={(e) => onUpdate({ ...action.action_config, title: e.target.value })}
              placeholder="Es: Chiamare il cliente"
            />
          </div>
          <div className="grid gap-1">
            <Label className="text-xs">Descrizione</Label>
            <Input
              value={(action.action_config.description as string) || ""}
              onChange={(e) => onUpdate({ ...action.action_config, description: e.target.value })}
              placeholder="Descrizione del task..."
            />
          </div>
          <div className="grid gap-1">
            <Label className="text-xs">Scadenza (giorni da oggi)</Label>
            <Input
              type="number"
              value={(action.action_config.due_days as number) || 0}
              onChange={(e) => onUpdate({ ...action.action_config, due_days: parseInt(e.target.value) || 0 })}
            />
          </div>
        </div>
      )}

      {action.action_type === 'notify_user' && (
        <div className="grid gap-3">
          <div className="grid gap-1">
            <Label className="text-xs">Titolo Notifica</Label>
            <Input
              value={(action.action_config.title as string) || ""}
              onChange={(e) => onUpdate({ ...action.action_config, title: e.target.value })}
              placeholder="Es: Nuova opportunità"
            />
          </div>
          <div className="grid gap-1">
            <Label className="text-xs">Messaggio</Label>
            <Input
              value={(action.action_config.message as string) || ""}
              onChange={(e) => onUpdate({ ...action.action_config, message: e.target.value })}
              placeholder="Usa {{opportunity.name}} per variabili"
            />
          </div>
        </div>
      )}

      {action.action_type === 'update_field' && (
        <div className="grid gap-3">
          <div className="grid gap-1">
            <Label className="text-xs">Imposta Probabilità (%)</Label>
            <Input
              type="number"
              min={0}
              max={100}
              value={(action.action_config.probability as number) || ""}
              onChange={(e) => onUpdate({ ...action.action_config, probability: parseInt(e.target.value) || undefined })}
              placeholder="Es: 30"
            />
          </div>
        </div>
      )}

      {action.action_type === 'send_email' && (
        <div className="grid gap-3">
          <div className="grid gap-1">
            <Label className="text-xs">Destinatario</Label>
            <Input
              type="email"
              value={(action.action_config.to as string) || ""}
              onChange={(e) => onUpdate({ ...action.action_config, to: e.target.value })}
              placeholder="email@esempio.com"
            />
          </div>
          <div className="grid gap-1">
            <Label className="text-xs">Oggetto</Label>
            <Input
              value={(action.action_config.subject as string) || ""}
              onChange={(e) => onUpdate({ ...action.action_config, subject: e.target.value })}
              placeholder="Es: Nuova opportunità: {{opportunity.name}}"
            />
          </div>
          <div className="grid gap-1">
            <Label className="text-xs">Corpo Email (HTML)</Label>
            <Textarea
              value={(action.action_config.body as string) || ""}
              onChange={(e) => onUpdate({ ...action.action_config, body: e.target.value })}
              placeholder="<p>Ciao, ...</p>"
              rows={3}
            />
          </div>
          <p className="text-xs text-muted-foreground">
            Richiede RESEND_API_KEY configurata
          </p>
        </div>
      )}

      {action.action_type === 'webhook' && (
        <div className="grid gap-1">
          <Label className="text-xs">URL Webhook</Label>
          <Input
            type="url"
            value={(action.action_config.url as string) || ""}
            onChange={(e) => onUpdate({ ...action.action_config, url: e.target.value })}
            placeholder="https://..."
          />
        </div>
      )}
    </div>
  );
}

function getDefaultActionConfig(type: ActionType): Record<string, unknown> {
  switch (type) {
    case 'create_task':
      return { title: '', description: '', due_days: 1 };
    case 'notify_user':
      return { title: '', message: '' };
    case 'update_field':
      return {};
    case 'send_email':
      return { to: '', subject: '', body: '' };
    case 'webhook':
      return { url: '' };
    default:
      return {};
  }
}
