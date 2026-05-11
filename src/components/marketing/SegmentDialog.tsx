import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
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
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useCreateContactSegment, useUpdateContactSegment } from "@/hooks/useMarketing";

const formSchema = z.object({
  name: z.string().min(1, "Nome richiesto"),
  description: z.string().optional(),
  segment_type: z.enum(["static", "dynamic"]),
  is_active: z.boolean().default(true),
});

type FormData = z.infer<typeof formSchema>;

interface SegmentDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  segment?: any;
}

export function SegmentDialog({ open, onOpenChange, segment }: SegmentDialogProps) {
  const createSegment = useCreateContactSegment();
  const updateSegment = useUpdateContactSegment();

  const form = useForm<FormData>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      name: "",
      description: "",
      segment_type: "static",
      is_active: true,
    },
  });

  useEffect(() => {
    if (segment) {
      form.reset({
        name: segment.name,
        description: segment.description || "",
        segment_type: segment.segment_type,
        is_active: segment.is_active,
      });
    } else {
      form.reset({
        name: "",
        description: "",
        segment_type: "static",
        is_active: true,
      });
    }
  }, [segment, form]);

  const onSubmit = async (data: FormData) => {
    try {
      if (segment) {
        await updateSegment.mutateAsync({ id: segment.id, ...data });
      } else {
        await createSegment.mutateAsync({ ...data, name: data.name });
      }
      onOpenChange(false);
    } catch (error) {
      console.error("Error saving segment:", error);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle>
            {segment ? "Modifica Segmento" : "Nuovo Segmento"}
          </DialogTitle>
          <DialogDescription>
            {segment
              ? "Modifica i dettagli del segmento"
              : "Crea un nuovo segmento per targettizzare le campagne"}
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Nome Segmento</FormLabel>
                  <FormControl>
                    <Input placeholder="Es. Clienti Premium" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="description"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Descrizione</FormLabel>
                  <FormControl>
                    <Textarea 
                      placeholder="Descrizione del segmento..."
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="segment_type"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Tipo Segmento</FormLabel>
                  <Select onValueChange={field.onChange} value={field.value}>
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="Seleziona tipo" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value="static">
                        Statico - Contatti aggiunti manualmente
                      </SelectItem>
                      <SelectItem value="dynamic">
                        Dinamico - Basato su regole
                      </SelectItem>
                    </SelectContent>
                  </Select>
                  <FormDescription>
                    I segmenti statici richiedono l'aggiunta manuale dei contatti.
                    I segmenti dinamici si aggiornano automaticamente in base ai criteri.
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="is_active"
              render={({ field }) => (
                <FormItem className="flex flex-row items-center justify-between rounded-lg border p-4">
                  <div className="space-y-0.5">
                    <FormLabel className="text-base">Attivo</FormLabel>
                    <FormDescription>
                      Rendi il segmento disponibile per le campagne
                    </FormDescription>
                  </div>
                  <FormControl>
                    <Switch
                      checked={field.value}
                      onCheckedChange={field.onChange}
                    />
                  </FormControl>
                </FormItem>
              )}
            />

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                Annulla
              </Button>
              <Button type="submit" disabled={createSegment.isPending || updateSegment.isPending}>
                {segment ? "Salva" : "Crea Segmento"}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
