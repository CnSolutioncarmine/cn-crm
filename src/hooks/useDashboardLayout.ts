import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useCompanyContext } from "@/contexts/CompanyContext";
import { useAuthContext } from "@/contexts/AuthContext";
import { toast } from "sonner";
import { Json } from "@/integrations/supabase/types";

export interface WidgetSettings {
  maxItems?: number;
  compact?: boolean;
  daysAhead?: number;
  unreadOnly?: boolean;
  filters?: Record<string, any>;
}

export interface WidgetConfig {
  id: string;
  visible: boolean;
  position: number;
  column: 'left' | 'right' | 'full';
  settings?: WidgetSettings;
}

export interface SavedFilter {
  id: string;
  name: string;
  type: 'clients' | 'contracts' | 'tickets' | 'quotes';
  config: Record<string, any>;
}

export interface DashboardLayoutConfig {
  widgets: WidgetConfig[];
  savedFilters: SavedFilter[];
  preferences: {
    statsRowVisible: boolean;
    theme?: 'compact' | 'default';
  };
}

export const AVAILABLE_WIDGETS = [
  { id: 'ticket-trends', name: 'Trend Ticket', icon: 'TrendingUp', defaultColumn: 'full' as const },
  { id: 'recent-quotes', name: 'Preventivi Recenti', icon: 'FileText', defaultColumn: 'left' as const },
  { id: 'clients-overview', name: 'Clienti Recenti', icon: 'Users', defaultColumn: 'left' as const },
  { id: 'quick-actions', name: 'Azioni Rapide', icon: 'Zap', defaultColumn: 'right' as const },
  { id: 'warehouse', name: 'Magazzino', icon: 'Package', defaultColumn: 'right' as const },
  { id: 'payments-due', name: 'Pagamenti', icon: 'CreditCard', defaultColumn: 'right' as const },
  { id: 'alerts', name: 'Alert Sistema', icon: 'Bell', defaultColumn: 'right' as const },
  { id: 'decision-support', name: 'Supporto Decisionale', icon: 'Lightbulb', defaultColumn: 'right' as const },
  { id: 'contracts-expiring', name: 'Contratti in Scadenza', icon: 'Calendar', defaultColumn: 'right' as const },
];

export const DEFAULT_LAYOUT: DashboardLayoutConfig = {
  widgets: [
    { id: 'ticket-trends', visible: true, position: 0, column: 'full' },
    { id: 'recent-quotes', visible: true, position: 1, column: 'left' },
    { id: 'clients-overview', visible: true, position: 2, column: 'left' },
    { id: 'quick-actions', visible: true, position: 3, column: 'right' },
    { id: 'warehouse', visible: true, position: 4, column: 'right' },
    { id: 'payments-due', visible: true, position: 5, column: 'right' },
    { id: 'alerts', visible: true, position: 6, column: 'right' },
    { id: 'decision-support', visible: true, position: 7, column: 'right' },
    { id: 'contracts-expiring', visible: true, position: 8, column: 'right' },
  ],
  savedFilters: [],
  preferences: {
    statsRowVisible: true,
    theme: 'default',
  },
};

export function useDashboardLayout() {
  const queryClient = useQueryClient();
  const { currentCompany } = useCompanyContext();
  const { user } = useAuthContext();

  const { data: layout, isLoading } = useQuery({
    queryKey: ['dashboard-layout', user?.id, currentCompany?.id],
    queryFn: async () => {
      if (!user?.id || !currentCompany?.id) return DEFAULT_LAYOUT;

      const { data, error } = await supabase
        .from('dashboard_layouts')
        .select('*')
        .eq('user_id', user.id)
        .eq('company_id', currentCompany.id)
        .maybeSingle();

      if (error) {
        console.error('Error fetching dashboard layout:', error);
        return DEFAULT_LAYOUT;
      }

      if (!data) return DEFAULT_LAYOUT;

      // Parse the layout_config JSON
      const config = data.layout_config as unknown as DashboardLayoutConfig;
      return config || DEFAULT_LAYOUT;
    },
    enabled: !!user?.id && !!currentCompany?.id,
  });

  const saveLayoutMutation = useMutation({
    mutationFn: async (newLayout: DashboardLayoutConfig) => {
      if (!user?.id || !currentCompany?.id) throw new Error('User or company not found');

      const { data: existing } = await supabase
        .from('dashboard_layouts')
        .select('id')
        .eq('user_id', user.id)
        .eq('company_id', currentCompany.id)
        .maybeSingle();

      if (existing) {
        const { error } = await supabase
          .from('dashboard_layouts')
          .update({ 
            layout_config: newLayout as unknown as Json,
            updated_at: new Date().toISOString()
          })
          .eq('id', existing.id);

        if (error) throw error;
      } else {
        const { error } = await supabase
          .from('dashboard_layouts')
          .insert({
            user_id: user.id,
            company_id: currentCompany.id,
            layout_config: newLayout as unknown as Json,
          });

        if (error) throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['dashboard-layout'] });
      toast.success('Layout salvato con successo');
    },
    onError: (error) => {
      console.error('Error saving layout:', error);
      toast.error('Errore nel salvataggio del layout');
    },
  });

  const resetLayoutMutation = useMutation({
    mutationFn: async () => {
      if (!user?.id || !currentCompany?.id) throw new Error('User or company not found');

      const { error } = await supabase
        .from('dashboard_layouts')
        .delete()
        .eq('user_id', user.id)
        .eq('company_id', currentCompany.id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['dashboard-layout'] });
      toast.success('Layout resettato');
    },
    onError: (error) => {
      console.error('Error resetting layout:', error);
      toast.error('Errore nel reset del layout');
    },
  });

  return {
    layout: layout || DEFAULT_LAYOUT,
    isLoading,
    saveLayout: saveLayoutMutation.mutate,
    resetLayout: resetLayoutMutation.mutate,
    isSaving: saveLayoutMutation.isPending,
    isResetting: resetLayoutMutation.isPending,
  };
}
