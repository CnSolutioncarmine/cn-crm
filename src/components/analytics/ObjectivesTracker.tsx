import { useState } from "react";
import { format } from "date-fns";
import { it } from "date-fns/locale";
import {
  Target,
  Plus,
  CheckCircle2,
  AlertCircle,
  Clock,
  Trash2,
  Edit,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  useCompanyObjectives,
  useCreateCompanyObjective,
  useUpdateCompanyObjective,
  useDeleteCompanyObjective,
  OBJECTIVE_AREAS,
  OBJECTIVE_STATUS,
  type CompanyObjective,
} from "@/hooks/useCompanyObjectives";

const formSchema = z.object({
  area: z.string().min(1, "Area richiesta"),
  objective: z.string().min(1, "Obiettivo richiesto"),
  metric: z.string().optional(),
  target_value: z.coerce.number().optional(),
  current_value: z.coerce.number().optional(),
  target_date: z.string().optional(),
  status: z.string().default("in_progress"),
  priority: z.coerce.number().default(1),
});

type FormValues = z.infer<typeof formSchema>;

interface ObjectiveFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  objective?: CompanyObjective | null;
}

function ObjectiveFormDialog({ open, onOpenChange, objective }: ObjectiveFormDialogProps) {
  const createObjective = useCreateCompanyObjective();
  const updateObjective = useUpdateCompanyObjective();

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: objective
      ? {
          area: objective.area,
          objective: objective.objective,
          metric: objective.metric || "",
          target_value: objective.target_value || undefined,
          current_value: objective.current_value || undefined,
          target_date: objective.target_date || "",
          status: objective.status,
          priority: objective.priority || 1,
        }
      : {
          area: "generale",
          objective: "",
          metric: "",
          target_value: undefined,
          current_value: undefined,
          target_date: "",
          status: "in_progress",
          priority: 1,
        },
  });

  const onSubmit = async (values: FormValues) => {
    const data = {
      area: values.area as CompanyObjective["area"],
      objective: values.objective,
      metric: values.metric || null,
      target_value: values.target_value || null,
      current_value: values.current_value || null,
      target_date: values.target_date || null,
      status: values.status as CompanyObjective["status"],
      priority: values.priority,
    };

    if (objective) {
      await updateObjective.mutateAsync({ id: objective.id, ...data });
    } else {
      await createObjective.mutateAsync(data);
    }

    onOpenChange(false);
    form.reset();
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>{objective ? "Modifica Obiettivo" : "Nuovo Obiettivo"}</DialogTitle>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="area"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Area</FormLabel>
                  <Select value={field.value} onValueChange={field.onChange}>
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="Seleziona area..." />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {OBJECTIVE_AREAS.map((area) => (
                        <SelectItem key={area.value} value={area.value}>
                          {area.icon} {area.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="objective"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Obiettivo</FormLabel>
                  <FormControl>
                    <Textarea placeholder="Descrivi l'obiettivo..." {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="metric"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Metrica di Misurazione</FormLabel>
                  <FormControl>
                    <Input placeholder="es. EBITDA, Fatturato, N° Clienti..." {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="grid grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="target_value"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Valore Target</FormLabel>
                    <FormControl>
                      <Input type="number" placeholder="120000" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="current_value"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Valore Attuale</FormLabel>
                    <FormControl>
                      <Input type="number" placeholder="80000" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="target_date"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Data Target</FormLabel>
                    <FormControl>
                      <Input type="date" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="status"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Stato</FormLabel>
                    <Select value={field.value} onValueChange={field.onChange}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {OBJECTIVE_STATUS.map((status) => (
                          <SelectItem key={status.value} value={status.value}>
                            {status.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <div className="flex justify-end gap-2 pt-4">
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                Annulla
              </Button>
              <Button type="submit" disabled={createObjective.isPending || updateObjective.isPending}>
                {objective ? "Salva" : "Crea"}
              </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}

export function ObjectivesTracker() {
  const { data: objectives, isLoading } = useCompanyObjectives();
  const deleteObjective = useDeleteCompanyObjective();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingObjective, setEditingObjective] = useState<CompanyObjective | null>(null);

  if (isLoading) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {[...Array(3)].map((_, i) => (
          <Skeleton key={i} className="h-48" />
        ))}
      </div>
    );
  }

  const objectivesByArea = OBJECTIVE_AREAS.map((area) => ({
    ...area,
    objectives: objectives?.filter((o) => o.area === area.value) || [],
  }));

  const handleEdit = (objective: CompanyObjective) => {
    setEditingObjective(objective);
    setDialogOpen(true);
  };

  const handleAdd = () => {
    setEditingObjective(null);
    setDialogOpen(true);
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case "completed":
        return <CheckCircle2 className="w-4 h-4 text-emerald-600" />;
      case "blocked":
        return <AlertCircle className="w-4 h-4 text-red-600" />;
      default:
        return <Clock className="w-4 h-4 text-blue-600" />;
    }
  };

  return (
    <>
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-lg font-semibold flex items-center gap-2">
          <Target className="w-5 h-5" />
          Obiettivi Aziendali
        </h2>
        <Button size="sm" onClick={handleAdd}>
          <Plus className="w-4 h-4 mr-1" />
          Nuovo Obiettivo
        </Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {objectivesByArea.map((area) => (
          <Card key={area.value}>
            <CardHeader className="pb-2">
              <CardTitle className="text-base flex items-center gap-2">
                <span>{area.icon}</span>
                {area.label}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {area.objectives.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-4">
                  Nessun obiettivo
                </p>
              ) : (
                area.objectives.map((obj) => {
                  const progress = obj.target_value && obj.current_value
                    ? Math.min(100, (obj.current_value / obj.target_value) * 100)
                    : 0;

                  return (
                    <div
                      key={obj.id}
                      className="p-2 rounded-lg border bg-card hover:bg-muted/50 transition-colors group"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-start gap-2 flex-1 min-w-0">
                          {getStatusIcon(obj.status)}
                          <span className="text-sm font-medium line-clamp-2">{obj.objective}</span>
                        </div>
                        <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                          <Button
                            size="icon"
                            variant="ghost"
                            className="h-6 w-6"
                            onClick={() => handleEdit(obj)}
                          >
                            <Edit className="w-3 h-3" />
                          </Button>
                          <Button
                            size="icon"
                            variant="ghost"
                            className="h-6 w-6"
                            onClick={() => deleteObjective.mutate(obj.id)}
                          >
                            <Trash2 className="w-3 h-3" />
                          </Button>
                        </div>
                      </div>

                      {obj.target_value && (
                        <div className="mt-2 space-y-1">
                          <div className="flex justify-between text-xs">
                            <span className="text-muted-foreground">{obj.metric || "Progresso"}</span>
                            <span>{progress.toFixed(0)}%</span>
                          </div>
                          <Progress value={progress} className="h-1.5" />
                        </div>
                      )}

                      {obj.target_date && (
                        <p className="text-xs text-muted-foreground mt-1">
                          Target: {format(new Date(obj.target_date), "d MMM yyyy", { locale: it })}
                        </p>
                      )}
                    </div>
                  );
                })
              )}
            </CardContent>
          </Card>
        ))}
      </div>

      <ObjectiveFormDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        objective={editingObjective}
      />
    </>
  );
}
