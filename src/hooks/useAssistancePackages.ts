import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useCompanyContext } from '@/contexts/CompanyContext';
import { toast } from 'sonner';

export interface AssistancePackage {
  id: string;
  company_id: string;
  name: string;
  description: string | null;
  features: string[];
  price_display: string | null;
  is_highlighted: boolean;
  sort_order: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface CreateAssistancePackageData {
  name: string;
  description?: string;
  features?: string[];
  price_display?: string;
  is_highlighted?: boolean;
  sort_order?: number;
  is_active?: boolean;
}

export interface UpdateAssistancePackageData extends Partial<CreateAssistancePackageData> {
  id: string;
}

export function useAssistancePackages() {
  const { currentCompany } = useCompanyContext();

  return useQuery({
    queryKey: ['assistance-packages', currentCompany?.id],
    queryFn: async () => {
      if (!currentCompany?.id) return [];

      const { data, error } = await supabase
        .from('assistance_package_templates')
        .select('*')
        .eq('company_id', currentCompany.id)
        .order('sort_order', { ascending: true });

      if (error) throw error;
      return data as AssistancePackage[];
    },
    enabled: !!currentCompany?.id,
  });
}

// Public fetch for chat widget (no auth required)
export async function fetchActivePackages(companyId?: string): Promise<AssistancePackage[]> {
  let query = supabase
    .from('assistance_package_templates')
    .select('*')
    .eq('is_active', true)
    .order('sort_order', { ascending: true });

  if (companyId) {
    query = query.eq('company_id', companyId);
  }

  const { data, error } = await query.limit(10);
  
  if (error) {
    console.error('Error fetching packages:', error);
    return [];
  }
  
  return data as AssistancePackage[];
}

export function useCreateAssistancePackage() {
  const queryClient = useQueryClient();
  const { currentCompany } = useCompanyContext();

  return useMutation({
    mutationFn: async (data: CreateAssistancePackageData) => {
      if (!currentCompany?.id) throw new Error('No company selected');

      const { data: result, error } = await supabase
        .from('assistance_package_templates')
        .insert({
          ...data,
          company_id: currentCompany.id,
          features: data.features || [],
        })
        .select()
        .single();

      if (error) throw error;
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['assistance-packages'] });
      toast.success('Pacchetto creato con successo');
    },
    onError: (error: Error) => {
      toast.error(`Errore: ${error.message}`);
    },
  });
}

export function useUpdateAssistancePackage() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, ...data }: UpdateAssistancePackageData) => {
      const { data: result, error } = await supabase
        .from('assistance_package_templates')
        .update(data)
        .eq('id', id)
        .select()
        .single();

      if (error) throw error;
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['assistance-packages'] });
      toast.success('Pacchetto aggiornato');
    },
    onError: (error: Error) => {
      toast.error(`Errore: ${error.message}`);
    },
  });
}

export function useDeleteAssistancePackage() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from('assistance_package_templates')
        .delete()
        .eq('id', id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['assistance-packages'] });
      toast.success('Pacchetto eliminato');
    },
    onError: (error: Error) => {
      toast.error(`Errore: ${error.message}`);
    },
  });
}
