import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { useCopyCounterGroups, CopyCounterGroup } from "@/hooks/useCopyCounterGroups";
import { useContractMachines } from "@/hooks/useContractMachines";
import { useEffect } from "react";

const formSchema = z.object({
  name: z.string().min(1, "Nome richiesto"),
  counter_type: z.enum(["bw", "color"]),
  machine_id: z.string().optional(),
  page_format: z.enum(["a4", "a5"]),
  processing_frequency: z.string(),
  billing_frequency: z.string(),
  solar_year: z.boolean(),
  threshold_type: z.string(),
  absolute_threshold: z.number().min(0).optional(),
  adjustment_type: z.string(),
  start_date: z.string(),
  end_date: z.string().optional(),
  description: z.string().optional(),
});

type FormData = z.infer<typeof formSchema>;

interface CounterGroupDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  contractId: string;
  group: CopyCounterGroup | null;
}

export function CounterGroupDialog({ open, onOpenChange, contractId, group }: CounterGroupDialogProps) {
  const { createGroup, updateGroup } = useCopyCounterGroups(contractId);
  const { data: contractMachines = [] } = useContractMachines(contractId);

  const form = useForm<FormData>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      name: "",
      counter_type: "bw",
      machine_id: "__all__",
      page_format: "a4",
      processing_frequency: "semestrale",
      billing_frequency: "semestrale",
      solar_year: false,
      threshold_type: "period",
      absolute_threshold: 0,
      adjustment_type: "none",
      start_date: new Date().toISOString().split("T")[0],
      end_date: "",
      description: "",
    },
  });

  useEffect(() => {
    if (group) {
      form.reset({
        name: group.name,
        counter_type: group.counter_type,
        machine_id: group.machine_id || "__all__",
        page_format: ((group as any).page_format === "a5" ? "a5" : "a4"),
        processing_frequency: group.processing_frequency,
        billing_frequency: group.billing_frequency,
        solar_year: group.solar_year,
        threshold_type: group.threshold_type,
        absolute_threshold: group.absolute_threshold || 0,
        adjustment_type: group.adjustment_type,
        start_date: group.start_date,
        end_date: group.end_date || "",
        description: group.description || "",
      });
    } else {
      form.reset({
        name: "",
        counter_type: "bw",
        machine_id: "__all__",
        page_format: "a4",
        processing_frequency: "semestrale",
        billing_frequency: "semestrale",
        solar_year: false,
        threshold_type: "period",
        absolute_threshold: 0,
        adjustment_type: "none",
        start_date: new Date().toISOString().split("T")[0],
        end_date: "",
        description: "",
      });
    }
  }, [group, form]);

  const onSubmit = async (data: FormData) => {
    const payload = {
      ...data,
      contract_id: contractId,
      machine_id: data.machine_id === "__all__" ? null : data.machine_id,
      end_date: data.end_date || null,
      description: data.description || null,
      absolute_threshold: data.threshold_type === "absolute" ? (data.absolute_threshold || 0) : 0,
    };

    if (group) {
      await updateGroup.mutateAsync({ id: group.id, ...payload });
    } else {
      await createGroup.mutateAsync(payload as any);
    }
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {group ? "Modifica Gruppo Contatori" : "Nuovo Gruppo Contatori"}
          </DialogTitle>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Nome Gruppo</FormLabel>
                    <FormControl>
                      <Input placeholder="es. Copie B/N" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="counter_type"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Tipo Contatore</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="bw">Bianco/Nero</SelectItem>
                        <SelectItem value="color">Colore</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            {/* Machine selector */}
            <FormField
              control={form.control}
              name="page_format"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Formato di conteggio</FormLabel>
                  <Select onValueChange={field.onChange} value={field.value}>
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value="a4">A4 (standard, 1 click MFP = 1 copia)</SelectItem>
                      <SelectItem value="a5">A5 (1 click MFP = 2 copie A5)</SelectItem>
                    </SelectContent>
                  </Select>
                  <p className="text-xs text-muted-foreground">
                    Se A5, copie incluse, soglie e prezzi del gruppo saranno espressi in pagine A5. La conversione dai contatori MFP (sempre A4) è automatica.
                  </p>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="machine_id"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Macchina di riferimento</FormLabel>
                  <Select onValueChange={field.onChange} value={field.value || "__all__"}>
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value="__all__">Tutte le macchine</SelectItem>
                      {contractMachines.filter(m => !m.end_date).map((cm) => (
                        <SelectItem key={cm.id} value={cm.id}>
                          {cm.machine?.brand} {cm.machine?.model} — {cm.machine?.serial_number || "N/D"}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <p className="text-xs text-muted-foreground">
                    Seleziona una macchina specifica per applicare questo contatore solo ad essa
                  </p>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="grid grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="processing_frequency"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Frequenza Elaborazione</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="mensile">Mensile</SelectItem>
                        <SelectItem value="bimestrale">Bimestrale</SelectItem>
                        <SelectItem value="trimestrale">Trimestrale</SelectItem>
                        <SelectItem value="quadrimestrale">Quadrimestrale</SelectItem>
                        <SelectItem value="semestrale">Semestrale</SelectItem>
                        <SelectItem value="annuale">Annuale</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="billing_frequency"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Frequenza Fatturazione</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="mensile">Mensile</SelectItem>
                        <SelectItem value="bimestrale">Bimestrale</SelectItem>
                        <SelectItem value="trimestrale">Trimestrale</SelectItem>
                        <SelectItem value="quadrimestrale">Quadrimestrale</SelectItem>
                        <SelectItem value="semestrale">Semestrale</SelectItem>
                        <SelectItem value="annuale">Annuale</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="threshold_type"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Tipo Soglia</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="period">Per Periodo</SelectItem>
                        <SelectItem value="absolute">Soglia Assoluta</SelectItem>
                        <SelectItem value="none">Nessuna (ogni copia)</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {form.watch("threshold_type") === "absolute" && (
                <FormField
                  control={form.control}
                  name="absolute_threshold"
                  render={({ field }) => (
                    <FormItem className="col-span-2">
                      <FormLabel>
                        Soglia Assoluta (copie totali contratto{form.watch("page_format") === "a5" ? " — A5" : ""})
                      </FormLabel>
                      <FormControl>
                        <Input
                          type="number"
                          min={0}
                          value={field.value || ""}
                          onChange={(e) => field.onChange(parseInt(e.target.value) || 0)}
                          placeholder="es. 100000"
                        />
                      </FormControl>
                      <p className="text-xs text-muted-foreground">
                        Le copie fino a questa soglia sono incluse nel canone. Le copie eccedenti vengono fatturate secondo le fasce prezzo.
                      </p>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              )}

              <FormField
                control={form.control}
                name="adjustment_type"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Tipo Conguaglio</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="none">Nessuno</SelectItem>
                        <SelectItem value="positive">Solo Positivo</SelectItem>
                        <SelectItem value="negative">Solo Negativo</SelectItem>
                        <SelectItem value="both">Entrambi</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="start_date"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Data Inizio</FormLabel>
                    <FormControl>
                      <Input type="date" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="end_date"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Data Fine</FormLabel>
                    <FormControl>
                      <Input type="date" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <FormField
              control={form.control}
              name="solar_year"
              render={({ field }) => (
                <FormItem className="flex items-center gap-2">
                  <FormControl>
                    <Switch checked={field.value} onCheckedChange={field.onChange} />
                  </FormControl>
                  <FormLabel className="!mt-0">Anno Solare</FormLabel>
                </FormItem>
              )}
            />

            <div className="flex justify-end gap-2 pt-4">
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                Annulla
              </Button>
              <Button type="submit">
                {group ? "Salva" : "Crea"}
              </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
