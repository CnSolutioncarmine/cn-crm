import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

export type ModelNote = {
  id: string;
  model_id: string;
  company_id: string;
  title: string;
  content: string | null;
  note_type: string;
  priority: string;
  created_by: string | null;
  is_pinned: boolean;
  created_at: string;
  updated_at: string;
};

export type ModelNoteInsert = {
  model_id: string;
  company_id: string;
  title: string;
  content?: string | null;
  note_type?: string;
  priority?: string;
  created_by?: string | null;
  is_pinned?: boolean;
};

export function useModelNotes(modelId: string | null | undefined) {
  return useQuery({
    queryKey: ["model-notes", modelId],
    queryFn: async () => {
      if (!modelId) return [];
      const { data, error } = await supabase
        .from("model_technical_notes")
        .select("*")
        .eq("model_id", modelId)
        .order("is_pinned", { ascending: false })
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data as ModelNote[];
    },
    enabled: !!modelId,
  });
}

export function useCreateModelNote() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (note: ModelNoteInsert) => {
      const { data, error } = await supabase
        .from("model_technical_notes")
        .insert(note)
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: (d) => {
      qc.invalidateQueries({ queryKey: ["model-notes", d.model_id] });
      toast.success("Nota aggiunta");
    },
    onError: () => toast.error("Errore nel salvataggio della nota"),
  });
}

export function useUpdateModelNote() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...updates }: Partial<ModelNote> & { id: string }) => {
      const { data, error } = await supabase
        .from("model_technical_notes")
        .update({ ...updates, updated_at: new Date().toISOString() })
        .eq("id", id)
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: (d) => {
      qc.invalidateQueries({ queryKey: ["model-notes", d.model_id] });
    },
    onError: () => toast.error("Errore nell'aggiornamento"),
  });
}

export function useDeleteModelNote() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, modelId }: { id: string; modelId: string }) => {
      const { error } = await supabase.from("model_technical_notes").delete().eq("id", id);
      if (error) throw error;
      return modelId;
    },
    onSuccess: (modelId) => {
      qc.invalidateQueries({ queryKey: ["model-notes", modelId] });
      toast.success("Nota eliminata");
    },
    onError: () => toast.error("Errore nell'eliminazione"),
  });
}
