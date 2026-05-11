import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "@/hooks/use-toast";

export interface CommissionAttachment {
  id: string;
  commission_id: string;
  category: string;
  file_name: string;
  file_url: string;
  file_type: string | null;
  file_size: number | null;
  uploaded_at: string;
}

export const ATTACHMENT_CATEGORIES = [
  { value: "carta_identita", label: "Carta d'Identità" },
  { value: "codice_fiscale", label: "Codice Fiscale" },
  { value: "visura_camerale", label: "Visura Camerale" },
  { value: "altro", label: "Altro Allegato" },
] as const;

export function useCommissionAttachments(commissionId: string | null) {
  return useQuery({
    queryKey: ["commission-attachments", commissionId],
    queryFn: async () => {
      if (!commissionId) return [];
      const { data, error } = await supabase
        .from("commission_attachments")
        .select("*")
        .eq("commission_id", commissionId)
        .order("uploaded_at", { ascending: false });
      if (error) throw error;
      return data as CommissionAttachment[];
    },
    enabled: !!commissionId,
  });
}

export function useDeleteCommissionAttachment() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, fileUrl, commissionId }: { id: string; fileUrl: string; commissionId: string }) => {
      // Delete from storage
      const urlParts = fileUrl.split("/commission-attachments/");
      if (urlParts.length > 1) {
        const filePath = decodeURIComponent(urlParts[1]);
        await supabase.storage.from("commission-attachments").remove([filePath]);
      }
      // Delete record
      const { error } = await supabase.from("commission_attachments").delete().eq("id", id);
      if (error) throw error;
      return { commissionId };
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["commission-attachments", data.commissionId] });
      toast({ title: "Allegato eliminato" });
    },
    onError: () => {
      toast({ title: "Errore", description: "Impossibile eliminare l'allegato", variant: "destructive" });
    },
  });
}

export function useGenerateUploadToken() {
  return useMutation({
    mutationFn: async (commissionId: string) => {
      const { data, error } = await supabase.functions.invoke("generate-commission-upload-token", {
        body: { commission_id: commissionId },
      });
      if (error) throw error;
      if (!data?.success) throw new Error(data?.error || "Errore generazione token");
      return data as { token: string; expires_at: string };
    },
  });
}
