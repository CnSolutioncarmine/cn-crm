import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";

export type ModuleKey = 
  | 'dashboard'
  | 'clienti'
  | 'preventivi'
  | 'contratti'
  | 'mif'
  | 'prodotti'
  | 'ticket'
  | 'spedizioni'
  | 'hr'
  | 'report'
  | 'impostazioni'
  | 'chat'
  | 'analytics';

export interface ModulePermission {
  id: string;
  user_id: string;
  module_key: ModuleKey;
  can_view: boolean;
  can_edit: boolean;
  created_at: string;
  updated_at: string;
}

export const MODULE_LABELS: Record<ModuleKey, string> = {
  dashboard: 'Dashboard',
  clienti: 'Clienti',
  preventivi: 'Preventivi',
  contratti: 'Contratti',
  mif: 'Macchine (MIF)',
  prodotti: 'Prodotti',
  ticket: 'Ticket',
  spedizioni: 'Spedizioni',
  hr: 'Risorse Umane',
  report: 'Report',
  impostazioni: 'Impostazioni',
  chat: 'Chat',
  analytics: 'Analytics',
};

export const ALL_MODULES: ModuleKey[] = [
  'dashboard',
  'clienti',
  'preventivi',
  'contratti',
  'mif',
  'prodotti',
  'ticket',
  'spedizioni',
  'hr',
  'report',
  'impostazioni',
  'chat',
  'analytics',
];

// Role presets - default permissions for each role
export type RolePreset = 'admin' | 'hr' | 'user' | 'commerciale' | 'responsabile_commerciale';

export interface PresetPermission {
  module_key: ModuleKey;
  can_view: boolean;
  can_edit: boolean;
}

export const ROLE_PRESETS: Record<RolePreset, PresetPermission[]> = {
  admin: ALL_MODULES.map(module => ({
    module_key: module,
    can_view: true,
    can_edit: true,
  })),
  hr: [
    { module_key: 'dashboard', can_view: true, can_edit: false },
    { module_key: 'hr', can_view: true, can_edit: true },
    { module_key: 'chat', can_view: true, can_edit: true },
    { module_key: 'report', can_view: true, can_edit: false },
    { module_key: 'analytics', can_view: true, can_edit: false },
  ],
  user: [
    { module_key: 'dashboard', can_view: true, can_edit: false },
    { module_key: 'chat', can_view: true, can_edit: true },
  ],
  commerciale: [
    { module_key: 'dashboard', can_view: true, can_edit: false },
    { module_key: 'clienti', can_view: true, can_edit: true },
    { module_key: 'preventivi', can_view: true, can_edit: true },
    { module_key: 'contratti', can_view: true, can_edit: true },
    { module_key: 'mif', can_view: true, can_edit: false },
    { module_key: 'prodotti', can_view: true, can_edit: false },
    { module_key: 'chat', can_view: true, can_edit: true },
  ],
  responsabile_commerciale: [
    { module_key: 'dashboard', can_view: true, can_edit: true },
    { module_key: 'clienti', can_view: true, can_edit: true },
    { module_key: 'preventivi', can_view: true, can_edit: true },
    { module_key: 'contratti', can_view: true, can_edit: true },
    { module_key: 'mif', can_view: true, can_edit: true },
    { module_key: 'prodotti', can_view: true, can_edit: true },
    { module_key: 'chat', can_view: true, can_edit: true },
    { module_key: 'report', can_view: true, can_edit: true },
    { module_key: 'analytics', can_view: true, can_edit: true },
  ],
};

export const ROLE_PRESET_LABELS: Record<RolePreset, string> = {
  admin: 'Amministratore (accesso completo)',
  hr: 'HR (Dashboard, Risorse Umane, Chat, Report)',
  user: 'Utente Base (Dashboard, Chat)',
  commerciale: 'Commerciale (Clienti, Preventivi, Contratti, MIF, Prodotti)',
  responsabile_commerciale: 'Resp. Commerciale (Vendite completo, Report, Analytics)',
};

// Hook to get permissions for a specific user
export function useUserModulePermissions(userId: string | undefined) {
  return useQuery({
    queryKey: ["module-permissions", userId],
    queryFn: async () => {
      if (!userId) return [];
      
      const { data, error } = await supabase
        .from("module_permissions")
        .select("*")
        .eq("user_id", userId);

      if (error) throw error;
      return data as ModulePermission[];
    },
    enabled: !!userId,
  });
}

// Hook to get current user's permissions
export function useCurrentUserPermissions() {
  return useQuery({
    queryKey: ["current-user-permissions"],
    queryFn: async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return [];
      
      const { data, error } = await supabase
        .from("module_permissions")
        .select("*")
        .eq("user_id", user.id);

      if (error) throw error;
      return data as ModulePermission[];
    },
  });
}

// Mutation to set permissions for a user
export function useSetModulePermissions() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async ({ 
      userId, 
      permissions 
    }: { 
      userId: string; 
      permissions: { module_key: ModuleKey; can_view: boolean; can_edit: boolean }[];
    }) => {
      // Delete existing permissions for this user
      const { error: deleteError } = await supabase
        .from("module_permissions")
        .delete()
        .eq("user_id", userId);

      if (deleteError) throw deleteError;

      // Insert new permissions
      if (permissions.length > 0) {
        const toInsert = permissions.map(p => ({
          user_id: userId,
          module_key: p.module_key,
          can_view: p.can_view,
          can_edit: p.can_edit,
        }));

        const { error: insertError } = await supabase
          .from("module_permissions")
          .insert(toInsert);

        if (insertError) throw insertError;
      }
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["module-permissions", variables.userId] });
      queryClient.invalidateQueries({ queryKey: ["current-user-permissions"] });
      toast({
        title: "Permessi aggiornati",
        description: "I permessi del modulo sono stati salvati con successo.",
      });
    },
    onError: (error) => {
      toast({
        title: "Errore",
        description: "Impossibile aggiornare i permessi: " + error.message,
        variant: "destructive",
      });
    },
  });
}

// Helper function to check if user has permission for a module
export function hasModuleAccess(
  permissions: ModulePermission[] | undefined,
  moduleKey: ModuleKey,
  type: 'view' | 'edit' = 'view'
): boolean {
  if (!permissions) return false;
  
  const permission = permissions.find(p => p.module_key === moduleKey);
  if (!permission) return false;
  
  return type === 'edit' ? permission.can_edit : permission.can_view;
}
