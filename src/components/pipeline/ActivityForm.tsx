import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormMessage,
} from "@/components/ui/form";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { useCreateActivity } from "@/hooks/useOpportunityActivities";
import { Plus, ChevronDown } from "lucide-react";

const formSchema = z.object({
  activity_type: z.enum(['chiamata', 'email', 'meeting', 'demo', 'nota', 'task']),
  title: z.string().min(1, "Titolo obbligatorio"),
  description: z.string().optional(),
  scheduled_at: z.string().optional(),
});

type FormData = z.infer<typeof formSchema>;

const ACTIVITY_TYPES = [
  { value: 'chiamata', label: '📞 Chiamata' },
  { value: 'email', label: '✉️ Email' },
  { value: 'meeting', label: '👥 Meeting' },
  { value: 'demo', label: '🖥️ Demo' },
  { value: 'nota', label: '📝 Nota' },
  { value: 'task', label: '✅ Task' },
];

interface ActivityFormProps {
  opportunityId: string;
}

export function ActivityForm({ opportunityId }: ActivityFormProps) {
  const [isOpen, setIsOpen] = useState(false);
  const createActivity = useCreateActivity();

  const form = useForm<FormData>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      activity_type: 'nota',
      title: "",
      description: "",
      scheduled_at: "",
    },
  });

  const onSubmit = async (data: FormData) => {
    await createActivity.mutateAsync({
      opportunity_id: opportunityId,
      activity_type: data.activity_type,
      title: data.title,
      description: data.description || undefined,
      scheduled_at: data.scheduled_at || undefined,
    });
    form.reset();
    setIsOpen(false);
  };

  return (
    <Collapsible open={isOpen} onOpenChange={setIsOpen}>
      <CollapsibleTrigger asChild>
        <Button variant="outline" className="w-full justify-between">
          <div className="flex items-center gap-2">
            <Plus className="w-4 h-4" />
            Aggiungi Attività
          </div>
          <ChevronDown className={`w-4 h-4 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
        </Button>
      </CollapsibleTrigger>
      <CollapsibleContent className="pt-4">
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <FormField
                control={form.control}
                name="activity_type"
                render={({ field }) => (
                  <FormItem>
                    <Select onValueChange={field.onChange} value={field.value}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {ACTIVITY_TYPES.map((type) => (
                          <SelectItem key={type.value} value={type.value}>
                            {type.label}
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
                name="scheduled_at"
                render={({ field }) => (
                  <FormItem>
                    <FormControl>
                      <Input 
                        type="datetime-local" 
                        placeholder="Pianifica..."
                        {...field} 
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <FormField
              control={form.control}
              name="title"
              render={({ field }) => (
                <FormItem>
                  <FormControl>
                    <Input placeholder="Titolo attività..." {...field} />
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
                  <FormControl>
                    <Textarea 
                      placeholder="Descrizione (opzionale)..." 
                      rows={2}
                      {...field} 
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setIsOpen(false)}
              >
                Annulla
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={createActivity.isPending}
              >
                {createActivity.isPending ? "Salvataggio..." : "Aggiungi"}
              </Button>
            </div>
          </form>
        </Form>
      </CollapsibleContent>
    </Collapsible>
  );
}
