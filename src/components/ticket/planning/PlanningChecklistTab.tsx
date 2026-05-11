import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Plus, Package, ListChecks } from "lucide-react";
import { toast } from "sonner";

interface PlanningChecklistTabProps {
  ticketId: string;
  companyId: string;
}

export function PlanningChecklistTab({ ticketId, companyId }: PlanningChecklistTabProps) {
  const queryClient = useQueryClient();
  const [newItem, setNewItem] = useState("");

  // Fetch checklist items
  const { data: checklistItems = [] } = useQuery({
    queryKey: ["ticket-checklist", ticketId],
    queryFn: async () => {
      const { data } = await supabase
        .from("ticket_checklist_items")
        .select("*")
        .eq("ticket_id", ticketId)
        .order("position", { ascending: true });
      return data || [];
    },
    enabled: !!ticketId,
  });

  // Fetch intervention template required_parts if linked
  const { data: templateParts } = useQuery({
    queryKey: ["ticket-template-parts", ticketId],
    queryFn: async () => {
      const { data: ticket } = await supabase
        .from("tickets")
        .select("intervention_template_id")
        .eq("id", ticketId)
        .single();
      if (!ticket?.intervention_template_id) return null;
      const { data: template } = await supabase
        .from("intervention_templates")
        .select("required_parts, steps, name")
        .eq("id", ticket.intervention_template_id)
        .single();
      return template;
    },
    enabled: !!ticketId,
  });

  // Toggle checklist item
  const toggleMutation = useMutation({
    mutationFn: async ({ id, completed }: { id: string; completed: boolean }) => {
      const { error } = await supabase
        .from("ticket_checklist_items")
        .update({ is_completed: completed })
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["ticket-checklist", ticketId] }),
  });

  // Add checklist item
  const addMutation = useMutation({
    mutationFn: async (description: string) => {
      const { error } = await supabase
        .from("ticket_checklist_items")
        .insert({
          ticket_id: ticketId,
          description,
          position: checklistItems.length,
          company_id: companyId,
        });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["ticket-checklist", ticketId] });
      setNewItem("");
      toast.success("Voce aggiunta");
    },
  });

  const requiredParts = (templateParts as any)?.required_parts as string[] | null;
  const steps = (templateParts as any)?.steps as any[] | null;

  return (
    <div className="p-4 space-y-4 text-sm">
      {/* Template required parts */}
      {requiredParts && requiredParts.length > 0 && (
        <div className="space-y-2">
          <div className="flex items-center gap-2 text-xs font-semibold">
            <Package className="h-3.5 w-3.5 text-muted-foreground" />
            Materiali richiesti (template)
          </div>
          <div className="space-y-1 pl-5">
            {requiredParts.map((part, i) => (
              <div key={i} className="text-xs text-muted-foreground flex items-center gap-2">
                <div className="w-1.5 h-1.5 rounded-full bg-primary/50" />
                {part}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Template steps */}
      {steps && steps.length > 0 && (
        <div className="space-y-2">
          <div className="flex items-center gap-2 text-xs font-semibold">
            <ListChecks className="h-3.5 w-3.5 text-muted-foreground" />
            Passi intervento
          </div>
          <div className="space-y-1 pl-5">
            {steps.map((step: any, i: number) => (
              <div key={i} className="text-xs text-muted-foreground">
                {i + 1}. {typeof step === "string" ? step : step?.description || step?.title || JSON.stringify(step)}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Checklist items */}
      <div className="space-y-2">
        <div className="flex items-center gap-2 text-xs font-semibold">
          <ListChecks className="h-3.5 w-3.5 text-muted-foreground" />
          Checklist ({checklistItems.filter((i: any) => i.is_completed).length}/{checklistItems.length})
        </div>
        {checklistItems.map((item: any) => (
          <div key={item.id} className="flex items-center gap-2 pl-5">
            <Checkbox
              checked={item.is_completed}
              onCheckedChange={(checked) =>
                toggleMutation.mutate({ id: item.id, completed: !!checked })
              }
            />
            <span className={item.is_completed ? "line-through text-muted-foreground text-xs" : "text-xs"}>
              {item.description}
            </span>
          </div>
        ))}
        {checklistItems.length === 0 && !requiredParts?.length && !steps?.length && (
          <div className="text-center text-muted-foreground text-xs py-4">Nessuna checklist configurata</div>
        )}
      </div>

      {/* Add new item */}
      <div className="flex gap-2">
        <Input
          placeholder="Aggiungi voce..."
          value={newItem}
          onChange={(e) => setNewItem(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter" && newItem.trim()) addMutation.mutate(newItem.trim()); }}
          className="h-7 text-xs"
        />
        <Button
          size="sm"
          variant="outline"
          className="h-7 px-2"
          disabled={!newItem.trim()}
          onClick={() => addMutation.mutate(newItem.trim())}
        >
          <Plus className="h-3 w-3" />
        </Button>
      </div>
    </div>
  );
}
