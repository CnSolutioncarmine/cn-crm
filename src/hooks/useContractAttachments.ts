import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useCompanyContext } from "@/contexts/CompanyContext";
import { toast } from "sonner";

export interface ContractAttachment {
  id: string;
  contract_id: string;
  company_id: string | null;
  file_name: string;
  file_url: string;
  file_type: string | null;
  file_size: number | null;
  description: string | null;
  visible_to_customer: boolean;
  uploaded_by: string | null;
  created_at: string;
}

export function useContractAttachments(contractId: string | null) {
  const { currentCompany } = useCompanyContext();

  return useQuery({
    queryKey: ["contract-attachments", contractId],
    queryFn: async () => {
      if (!contractId) return [];
      
      const { data, error } = await supabase
        .from("contract_attachments")
        .select("*")
        .eq("contract_id", contractId)
        .order("created_at", { ascending: false });

      if (error) throw error;
      return data as ContractAttachment[];
    },
    enabled: !!contractId,
  });
}

export function useUploadContractAttachment() {
  const queryClient = useQueryClient();
  const { currentCompany } = useCompanyContext();

  return useMutation({
    mutationFn: async ({
      contractId,
      file,
      description,
      visibleToCustomer = false,
    }: {
      contractId: string;
      file: File;
      description?: string;
      visibleToCustomer?: boolean;
    }) => {
      const { data: { user } } = await supabase.auth.getUser();
      
      // Upload file to storage
      const fileExt = file.name.split(".").pop();
      const fileName = `${contractId}/${Date.now()}-${file.name}`;
      
      const { data: uploadData, error: uploadError } = await supabase.storage
        .from("contract-attachments")
        .upload(fileName, file);

      if (uploadError) throw uploadError;

      // Store the storage path (not public URL since bucket is private)
      const storagePath = fileName;

      // Create attachment record with storage path
      const { data, error } = await supabase
        .from("contract_attachments")
        .insert({
          contract_id: contractId,
          company_id: currentCompany?.id,
          file_name: file.name,
          file_url: storagePath,
          file_type: file.type,
          file_size: file.size,
          description,
          visible_to_customer: visibleToCustomer,
          uploaded_by: user?.id,
        })
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["contract-attachments", variables.contractId] });
      toast.success("Allegato caricato");
    },
    onError: (error) => {
      console.error("Upload error:", error);
      toast.error("Errore nel caricamento");
    },
  });
}

export function useUpdateContractAttachment() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      id,
      description,
      visible_to_customer,
    }: {
      id: string;
      description?: string;
      visible_to_customer?: boolean;
    }) => {
      const { data, error } = await supabase
        .from("contract_attachments")
        .update({ description, visible_to_customer })
        .eq("id", id)
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["contract-attachments", data.contract_id] });
      toast.success("Allegato aggiornato");
    },
    onError: () => {
      toast.error("Errore nell'aggiornamento");
    },
  });
}

export function useDeleteContractAttachment() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, fileUrl, contractId }: { id: string; fileUrl: string; contractId: string }) => {
      // Extract file path from URL
      const urlParts = fileUrl.split("/contract-attachments/");
      if (urlParts.length > 1) {
        const filePath = urlParts[1];
        await supabase.storage.from("contract-attachments").remove([filePath]);
      }

      const { error } = await supabase
        .from("contract_attachments")
        .delete()
        .eq("id", id);

      if (error) throw error;
      return { contractId };
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["contract-attachments", data.contractId] });
      toast.success("Allegato eliminato");
    },
    onError: () => {
      toast.error("Errore nell'eliminazione");
    },
  });
}
