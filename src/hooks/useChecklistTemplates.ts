import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useCompanyContext } from "@/contexts/CompanyContext";

export interface ChecklistTemplate {
  id: string;
  company_id: string;
  ticket_type: string;
  item_id: string;
  label: string;
  is_required: boolean;
  sort_order: number;
  is_active: boolean;
}

export function useChecklistTemplates(ticketType?: string) {
  const { currentCompany } = useCompanyContext();

  return useQuery({
    queryKey: ["checklist-templates", currentCompany?.id, ticketType],
    queryFn: async () => {
      if (!currentCompany?.id) return [];
      let query = supabase
        .from("checklist_templates")
        .select("*")
        .eq("company_id", currentCompany.id)
        .eq("is_active", true)
        .order("sort_order", { ascending: true });

      if (ticketType) {
        query = query.eq("ticket_type", ticketType);
      }

      const { data, error } = await query;
      if (error) throw error;
      return data as ChecklistTemplate[];
    },
    enabled: !!currentCompany?.id,
  });
}

export function useUpsertChecklistItems() {
  const queryClient = useQueryClient();
  const { currentCompany } = useCompanyContext();

  return useMutation({
    mutationFn: async ({
      ticketType,
    items,
  }: {
    ticketType: string;
    items: { item_id: string; label: string; is_required: boolean; sort_order: number }[];
  }) => {
      if (!currentCompany?.id) throw new Error("No company");

      // Delete existing items for this type
      await supabase
        .from("checklist_templates")
        .delete()
        .eq("company_id", currentCompany.id)
        .eq("ticket_type", ticketType);

      if (items.length === 0) return;

      // Insert new items
      const rows = items.map((item) => ({
        company_id: currentCompany.id,
        ticket_type: ticketType,
        item_id: item.item_id,
        label: item.label,
        is_required: item.is_required,
        sort_order: item.sort_order,
        is_active: true,
      }));

      const { error } = await supabase.from("checklist_templates").insert(rows);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["checklist-templates"] });
    },
  });
}
