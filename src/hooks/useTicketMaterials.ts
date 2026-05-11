import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useCompanyContext } from "@/contexts/CompanyContext";
import { useToast } from "@/hooks/use-toast";

export interface TicketMaterial {
  id: string;
  ticket_id: string;
  company_id: string | null;
  material_name: string;
  material_code: string | null;
  quantity: number | null;
  unit_cost: number | null;
  total_cost: number | null;
  from_stock: boolean | null;
  notes: string | null;
  created_at: string | null;
}

export interface CreateTicketMaterialData {
  ticket_id: string;
  material_name: string;
  material_code?: string;
  quantity?: number;
  unit_cost?: number;
  from_stock?: boolean;
  notes?: string;
}

export function useTicketMaterials(ticketId: string | undefined) {
  const { currentCompany } = useCompanyContext();

  return useQuery({
    queryKey: ["ticket_materials", ticketId],
    queryFn: async () => {
      if (!ticketId) return [];
      
      const { data, error } = await supabase
        .from("ticket_materials")
        .select("*")
        .eq("ticket_id", ticketId)
        .order("created_at", { ascending: false });

      if (error) throw error;
      return data as TicketMaterial[];
    },
    enabled: !!ticketId,
  });
}

export function useAddTicketMaterial() {
  const queryClient = useQueryClient();
  const { currentCompany } = useCompanyContext();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async (data: CreateTicketMaterialData) => {
      const totalCost = (data.quantity || 1) * (data.unit_cost || 0);
      
      const { data: result, error } = await supabase
        .from("ticket_materials")
        .insert({
          ...data,
          company_id: currentCompany?.id,
          total_cost: totalCost,
        })
        .select()
        .single();

      if (error) throw error;
      return result;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["ticket_materials", variables.ticket_id] });
      toast({
        title: "Materiale aggiunto",
        description: "Il materiale è stato registrato correttamente",
      });
    },
    onError: (error) => {
      console.error("Error adding material:", error);
      toast({
        title: "Errore",
        description: "Impossibile aggiungere il materiale",
        variant: "destructive",
      });
    },
  });
}

export function useRemoveTicketMaterial() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async ({ id, ticketId }: { id: string; ticketId: string }) => {
      const { error } = await supabase
        .from("ticket_materials")
        .delete()
        .eq("id", id);

      if (error) throw error;
      return ticketId;
    },
    onSuccess: (ticketId) => {
      queryClient.invalidateQueries({ queryKey: ["ticket_materials", ticketId] });
      toast({
        title: "Materiale rimosso",
        description: "Il materiale è stato eliminato",
      });
    },
    onError: (error) => {
      console.error("Error removing material:", error);
      toast({
        title: "Errore",
        description: "Impossibile rimuovere il materiale",
        variant: "destructive",
      });
    },
  });
}

// Hook to get consumables from stock for quick selection
export function useConsumables() {
  const { currentCompany } = useCompanyContext();

  return useQuery({
    queryKey: ["consumables", currentCompany?.id],
    queryFn: async () => {
      if (!currentCompany?.id) return [];
      
      const { data, error } = await supabase
        .from("consumables")
        .select("*")
        .eq("company_id", currentCompany.id)
        .gt("quantity", 0)
        .order("name");

      if (error) throw error;
      return data;
    },
    enabled: !!currentCompany?.id,
  });
}
