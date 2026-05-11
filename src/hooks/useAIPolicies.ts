import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

export type AIPolicyType = 'instruction' | 'restriction' | 'escalation' | 'response_template';

export interface AIPolicy {
  id: string;
  company_id: string | null;
  name: string;
  description: string | null;
  is_active: boolean;
  priority: number;
  applies_to_contract_types: string[] | null;
  applies_to_contract_status: string[] | null;
  applies_to_brands: string[] | null;
  applies_to_models: string[] | null;
  applies_to_serials: string[] | null;
  policy_type: AIPolicyType;
  policy_content: string;
  category: string;
  created_at: string;
  updated_at: string;
  created_by: string | null;
}

export interface CreateAIPolicyInput {
  name: string;
  description?: string;
  is_active?: boolean;
  priority?: number;
  applies_to_contract_types?: string[];
  applies_to_contract_status?: string[];
  applies_to_brands?: string[];
  applies_to_models?: string[];
  applies_to_serials?: string[];
  policy_type: AIPolicyType;
  policy_content: string;
  category?: string;
}

export interface UpdateAIPolicyInput extends Partial<CreateAIPolicyInput> {
  id: string;
}

// Get user's company_id
async function getCompanyId(): Promise<string | null> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;

  const { data } = await supabase
    .from('company_memberships')
    .select('company_id')
    .eq('user_id', user.id)
    .limit(1)
    .single();

  return data?.company_id || null;
}

// Fetch all policies for the company
export function useAIPolicies() {
  return useQuery({
    queryKey: ['ai-policies'],
    queryFn: async () => {
      const companyId = await getCompanyId();
      if (!companyId) return [];

      const { data, error } = await supabase
        .from('ai_chat_policies')
        .select('*')
        .eq('company_id', companyId)
        .order('priority', { ascending: true });

      if (error) throw error;
      return data as AIPolicy[];
    }
  });
}

// Create a new policy
export function useCreateAIPolicy() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: CreateAIPolicyInput) => {
      const companyId = await getCompanyId();
      if (!companyId) throw new Error('Company not found');

      const { data: { user } } = await supabase.auth.getUser();

      const { data, error } = await supabase
        .from('ai_chat_policies')
        .insert({
          ...input,
          company_id: companyId,
          created_by: user?.id
        })
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['ai-policies'] });
      toast.success('Policy creata con successo');
    },
    onError: (error) => {
      console.error('Error creating policy:', error);
      toast.error('Errore nella creazione della policy');
    }
  });
}

// Update an existing policy
export function useUpdateAIPolicy() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, ...input }: UpdateAIPolicyInput) => {
      const { data, error } = await supabase
        .from('ai_chat_policies')
        .update({
          ...input,
          updated_at: new Date().toISOString()
        })
        .eq('id', id)
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['ai-policies'] });
      toast.success('Policy aggiornata');
    },
    onError: (error) => {
      console.error('Error updating policy:', error);
      toast.error('Errore nell\'aggiornamento della policy');
    }
  });
}

// Delete a policy
export function useDeleteAIPolicy() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from('ai_chat_policies')
        .delete()
        .eq('id', id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['ai-policies'] });
      toast.success('Policy eliminata');
    },
    onError: (error) => {
      console.error('Error deleting policy:', error);
      toast.error('Errore nell\'eliminazione della policy');
    }
  });
}

// Toggle policy active status
export function useToggleAIPolicy() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, is_active }: { id: string; is_active: boolean }) => {
      const { data, error } = await supabase
        .from('ai_chat_policies')
        .update({ is_active, updated_at: new Date().toISOString() })
        .eq('id', id)
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['ai-policies'] });
      toast.success(data.is_active ? 'Policy attivata' : 'Policy disattivata');
    },
    onError: (error) => {
      console.error('Error toggling policy:', error);
      toast.error('Errore nel cambio stato');
    }
  });
}

// Reorder policies (update priorities)
export function useReorderPolicies() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (orderedIds: string[]) => {
      const updates = orderedIds.map((id, index) => ({
        id,
        priority: index
      }));

      for (const update of updates) {
        const { error } = await supabase
          .from('ai_chat_policies')
          .update({ priority: update.priority })
          .eq('id', update.id);

        if (error) throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['ai-policies'] });
    },
    onError: (error) => {
      console.error('Error reordering policies:', error);
      toast.error('Errore nel riordino');
    }
  });
}

// Policy type labels
export const POLICY_TYPE_LABELS: Record<AIPolicyType, { label: string; description: string; icon: string }> = {
  instruction: {
    label: 'Istruzione',
    description: 'Indica all\'AI come comportarsi',
    icon: '📝'
  },
  restriction: {
    label: 'Restrizione',
    description: 'Vieta all\'AI determinate azioni',
    icon: '🚫'
  },
  escalation: {
    label: 'Escalation',
    description: 'Definisce quando passare a un operatore',
    icon: '📞'
  },
  response_template: {
    label: 'Template Risposta',
    description: 'Fornisce risposte predefinite',
    icon: '📋'
  }
};

// Category options
export const POLICY_CATEGORIES = [
  { value: 'generale', label: 'Generale' },
  { value: 'supporto_tecnico', label: 'Supporto Tecnico' },
  { value: 'commerciale', label: 'Commerciale' },
  { value: 'amministrativo', label: 'Amministrativo' },
  { value: 'logistica', label: 'Logistica' }
];

// Contract type options
export const CONTRACT_TYPES = [
  { value: 'noleggio', label: 'Noleggio' },
  { value: 'noleggio_finanziato', label: 'Noleggio Finanziato' },
  { value: 'noleggio_diretto', label: 'Noleggio Diretto' },
  { value: 'full_service', label: 'Full Service' },
  { value: 'costo_copia', label: 'Costo Copia' },
  { value: 'manutenzione', label: 'Manutenzione' },
  { value: 'carnet_ore', label: 'Carnet Ore' }
];

// Contract status options
export const CONTRACT_STATUS = [
  { value: 'attivo', label: 'Attivo' },
  { value: 'scaduto', label: 'Scaduto' },
  { value: 'none', label: 'Nessun contratto' }
];
