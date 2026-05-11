import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { useCreateStage, useUpdateStage } from "@/hooks/usePipelineStages";
import { PipelineStage } from "@/hooks/usePipelines";
import { useEffect } from "react";

const formSchema = z.object({
  name: z.string().min(1, "Nome obbligatorio"),
  color: z.string().default("#6B7280"),
  is_won_stage: z.boolean().default(false),
  is_lost_stage: z.boolean().default(false),
});

type FormData = z.infer<typeof formSchema>;

const COLOR_PRESETS = [
  "#6B7280", // Gray
  "#3B82F6", // Blue
  "#10B981", // Green
  "#F59E0B", // Amber
  "#EF4444", // Red
  "#8B5CF6", // Purple
  "#EC4899", // Pink
  "#06B6D4", // Cyan
];

interface StageFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  pipelineId: string;
  stage?: PipelineStage | null;
  nextPosition?: number;
}

export function StageFormDialog({
  open,
  onOpenChange,
  pipelineId,
  stage,
  nextPosition = 0,
}: StageFormDialogProps) {
  const createStage = useCreateStage();
  const updateStage = useUpdateStage();

  const form = useForm<FormData>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      name: "",
      color: "#6B7280",
      is_won_stage: false,
      is_lost_stage: false,
    },
  });

  useEffect(() => {
    if (stage) {
      form.reset({
        name: stage.name,
        color: stage.color || "#6B7280",
        is_won_stage: stage.is_won_stage || false,
        is_lost_stage: stage.is_lost_stage || false,
      });
    } else {
      form.reset({
        name: "",
        color: "#6B7280",
        is_won_stage: false,
        is_lost_stage: false,
      });
    }
  }, [stage, form]);

  const onSubmit = async (data: FormData) => {
    // Can't be both won and lost
    if (data.is_won_stage && data.is_lost_stage) {
      form.setError("is_won_stage", { message: "Non può essere sia vittoria che perdita" });
      return;
    }

    if (stage) {
      await updateStage.mutateAsync({
        id: stage.id,
        pipeline_id: pipelineId,
        name: data.name,
        color: data.color,
        is_won_stage: data.is_won_stage,
        is_lost_stage: data.is_lost_stage,
      });
    } else {
      await createStage.mutateAsync({
        pipeline_id: pipelineId,
        position: nextPosition,
        name: data.name,
        color: data.color,
        is_won_stage: data.is_won_stage,
        is_lost_stage: data.is_lost_stage,
      });
    }
    onOpenChange(false);
  };

  const isLoading = createStage.isPending || updateStage.isPending;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{stage ? "Modifica Stato" : "Nuovo Stato"}</DialogTitle>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Nome *</FormLabel>
                  <FormControl>
                    <Input placeholder="es. Lead, Qualificato, Vinto..." {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="color"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Colore</FormLabel>
                  <div className="flex items-center gap-2">
                    <div className="flex gap-2">
                      {COLOR_PRESETS.map((color) => (
                        <button
                          key={color}
                          type="button"
                          className={`w-8 h-8 rounded-full border-2 transition-all ${
                            field.value === color ? "border-primary scale-110" : "border-transparent"
                          }`}
                          style={{ backgroundColor: color }}
                          onClick={() => field.onChange(color)}
                        />
                      ))}
                    </div>
                    <FormControl>
                      <Input
                        type="color"
                        className="w-12 h-8 p-0 border-0"
                        {...field}
                      />
                    </FormControl>
                  </div>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="is_won_stage"
              render={({ field }) => (
                <FormItem className="flex flex-row items-center justify-between rounded-lg border p-3">
                  <div className="space-y-0.5">
                    <FormLabel>Stato Vittoria</FormLabel>
                    <FormDescription>
                      Le opportunità in questo stato sono considerate vinte
                    </FormDescription>
                  </div>
                  <FormControl>
                    <Switch
                      checked={field.value}
                      onCheckedChange={(checked) => {
                        field.onChange(checked);
                        if (checked) {
                          form.setValue("is_lost_stage", false);
                        }
                      }}
                    />
                  </FormControl>
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="is_lost_stage"
              render={({ field }) => (
                <FormItem className="flex flex-row items-center justify-between rounded-lg border p-3">
                  <div className="space-y-0.5">
                    <FormLabel>Stato Perdita</FormLabel>
                    <FormDescription>
                      Le opportunità in questo stato sono considerate perse
                    </FormDescription>
                  </div>
                  <FormControl>
                    <Switch
                      checked={field.value}
                      onCheckedChange={(checked) => {
                        field.onChange(checked);
                        if (checked) {
                          form.setValue("is_won_stage", false);
                        }
                      }}
                    />
                  </FormControl>
                </FormItem>
              )}
            />

            <div className="flex justify-end gap-3">
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
              >
                Annulla
              </Button>
              <Button type="submit" disabled={isLoading}>
                {isLoading ? "Salvataggio..." : stage ? "Salva" : "Crea"}
              </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
