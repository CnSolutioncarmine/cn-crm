import { useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useCompanyContext } from "@/contexts/CompanyContext";
import { useToast } from "@/hooks/use-toast";

export interface AnnouncementInput {
  title: string;
  content: string;
  priority: "info" | "warning" | "urgent";
  category?: string | null;
  is_pinned?: boolean;
  expires_at?: string | null;
  target_departments?: string[];
  requires_ack?: boolean;
  attachment_url?: string | null;
  attachment_name?: string | null;
}

export function useCreateAnnouncement() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { currentCompany } = useCompanyContext();

  return useMutation({
    mutationFn: async (data: AnnouncementInput) => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Non autenticato");

      // Get employee name for denormalization
      const { data: emp } = await supabase
        .from("employees")
        .select("first_name, last_name")
        .eq("user_id", user.id)
        .maybeSingle();

      const publishedByName = emp ? `${emp.first_name} ${emp.last_name}` : user.email;

      const { data: result, error } = await (supabase as any)
        .from("company_announcements")
        .insert({
          ...data,
          company_id: currentCompany?.id,
          published_by: user.id,
          published_by_name: publishedByName,
        })
        .select()
        .single();

      if (error) throw error;
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["announcements"] });
      toast({ title: "Annuncio pubblicato con successo" });
    },
    onError: (error: Error) => {
      toast({ title: "Errore", description: error.message, variant: "destructive" });
    },
  });
}

export function useUpdateAnnouncement() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async ({ id, ...data }: AnnouncementInput & { id: string }) => {
      const { data: result, error } = await (supabase as any)
        .from("company_announcements")
        .update({ ...data, updated_at: new Date().toISOString() })
        .eq("id", id)
        .select()
        .single();

      if (error) throw error;
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["announcements"] });
      toast({ title: "Annuncio aggiornato" });
    },
    onError: (error: Error) => {
      toast({ title: "Errore", description: error.message, variant: "destructive" });
    },
  });
}

export function useDeleteAnnouncement() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await (supabase as any)
        .from("company_announcements")
        .delete()
        .eq("id", id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["announcements"] });
      toast({ title: "Annuncio eliminato" });
    },
    onError: (error: Error) => {
      toast({ title: "Errore", description: error.message, variant: "destructive" });
    },
  });
}
