import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useCompanyContext } from "@/contexts/CompanyContext";
import { toast } from "sonner";

export interface ClientAttachment {
  id: string;
  client_id: string;
  company_id: string | null;
  file_name: string;
  file_url: string;
  file_type: string | null;
  file_size: number | null;
  description: string | null;
  category: string;
  uploaded_by: string | null;
  created_at: string;
}

export const ATTACHMENT_CATEGORIES = [
  { value: "generale", label: "Generale" },
  { value: "societari", label: "Documenti Societari" },
  { value: "fiscali", label: "Documenti Fiscali" },
  { value: "corrispondenza", label: "Corrispondenza" },
  { value: "contratti", label: "Contratti" },
  { value: "altro", label: "Altro" },
];

export function useClientAttachments(clientId: string | null) {
  return useQuery({
    queryKey: ["client-attachments", clientId],
    queryFn: async () => {
      if (!clientId) return [];
      
      const { data, error } = await supabase
        .from("client_attachments")
        .select("*")
        .eq("client_id", clientId)
        .order("created_at", { ascending: false });

      if (error) throw error;
      return data as ClientAttachment[];
    },
    enabled: !!clientId,
  });
}

export function useUploadClientAttachment() {
  const queryClient = useQueryClient();
  const { currentCompany } = useCompanyContext();

  return useMutation({
    mutationFn: async ({
      clientId,
      file,
      description,
      category = "generale",
    }: {
      clientId: string;
      file: File;
      description?: string;
      category?: string;
    }) => {
      const { data: { user } } = await supabase.auth.getUser();
      
      // Upload file to storage
      const fileName = `clients/${clientId}/${Date.now()}-${file.name}`;
      
      const { data: uploadData, error: uploadError } = await supabase.storage
        .from("contract-attachments")
        .upload(fileName, file);

      if (uploadError) throw uploadError;

      // Store storage path (bucket is now private)
      const storagePath = fileName;

      // Create attachment record
      const { data, error } = await supabase
        .from("client_attachments")
        .insert({
          client_id: clientId,
          company_id: currentCompany?.id,
          file_name: file.name,
          file_url: storagePath,
          file_type: file.type,
          file_size: file.size,
          description,
          category,
          uploaded_by: user?.id,
        })
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["client-attachments", variables.clientId] });
      toast.success("Documento caricato");
    },
    onError: (error) => {
      console.error("Upload error:", error);
      toast.error("Errore nel caricamento");
    },
  });
}

export function useUpdateClientAttachment() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      id,
      description,
      category,
    }: {
      id: string;
      description?: string;
      category?: string;
    }) => {
      const { data, error } = await supabase
        .from("client_attachments")
        .update({ description, category })
        .eq("id", id)
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["client-attachments", data.client_id] });
      toast.success("Documento aggiornato");
    },
    onError: () => {
      toast.error("Errore nell'aggiornamento");
    },
  });
}

export function useDeleteClientAttachment() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, fileUrl, clientId }: { id: string; fileUrl: string; clientId: string }) => {
      // Extract file path from URL
      const urlParts = fileUrl.split("/contract-attachments/");
      if (urlParts.length > 1) {
        const filePath = urlParts[1];
        await supabase.storage.from("contract-attachments").remove([filePath]);
      }

      const { error } = await supabase
        .from("client_attachments")
        .delete()
        .eq("id", id);

      if (error) throw error;
      return { clientId };
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["client-attachments", data.clientId] });
      toast.success("Documento eliminato");
    },
    onError: () => {
      toast.error("Errore nell'eliminazione");
    },
  });
}
