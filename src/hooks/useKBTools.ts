import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

export interface KBTool {
  id: string;
  name: string;
  description: string | null;
  file_name: string;
  file_url: string;
  file_size: number | null;
  file_type: string | null;
  category: string | null;
  download_count: number;
  is_active: boolean;
  created_at: string;
}

export function useKBTools(companyId?: string) {
  return useQuery({
    queryKey: ['kb-tools', companyId],
    queryFn: async () => {
      const q = (supabase as any).from('kb_tools')
        .select('*')
        .eq('is_active', true)
        .order('created_at', { ascending: false });
      if (companyId) q.eq('company_id', companyId);
      const { data, error } = await q;
      if (error) throw error;
      return (data ?? []) as KBTool[];
    },
  });
}

export function useKBToolsAdmin(companyId?: string) {
  return useQuery({
    queryKey: ['kb-tools-admin', companyId],
    queryFn: async () => {
      const q = (supabase as any).from('kb_tools')
        .select('*')
        .order('created_at', { ascending: false });
      if (companyId) q.eq('company_id', companyId);
      const { data, error } = await q;
      if (error) throw error;
      return (data ?? []) as KBTool[];
    },
  });
}

export function useCreateKBTool() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (tool: {
      name: string;
      description?: string;
      file_name: string;
      file_url: string;
      file_size?: number;
      file_type?: string;
      category?: string;
      company_id: string;
    }) => {
      const { error } = await (supabase as any).from('kb_tools').insert(tool);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['kb-tools'] });
      qc.invalidateQueries({ queryKey: ['kb-tools-admin'] });
      toast.success('Tool aggiunto con successo');
    },
    onError: () => toast.error('Errore durante l\'aggiunta del tool'),
  });
}

export function useDeleteKBTool() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await (supabase as any).from('kb_tools').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['kb-tools'] });
      qc.invalidateQueries({ queryKey: ['kb-tools-admin'] });
      toast.success('Tool eliminato');
    },
    onError: () => toast.error('Errore durante l\'eliminazione'),
  });
}

export function useIncrementToolDownload() {
  return useMutation({
    mutationFn: async (id: string) => {
      // Simple increment via RPC-less approach
      const { data } = await (supabase as any).from('kb_tools').select('download_count').eq('id', id).single();
      if (data) {
        await (supabase as any).from('kb_tools').update({ download_count: (data.download_count || 0) + 1 }).eq('id', id);
      }
    },
  });
}
