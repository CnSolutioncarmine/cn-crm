import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';

export type AppRole = 'admin' | 'hr' | 'user' | 'commerciale' | 'responsabile_tecnico' | 'responsabile_commerciale' | 'customer' | 'vendor_esterno' | 'backoffice_dottore';

interface UseUserRoleReturn {
  role: AppRole | null;
  loading: boolean;
  isAdmin: boolean;
  isHR: boolean;
  isEmployee: boolean;
  isCommerciale: boolean;
  isResponsabileTecnico: boolean;
  isResponsabileCommerciale: boolean;
  canAccessHR: boolean;
  canManageEmployees: boolean;
  canApproveRequests: boolean;
  canViewReports: boolean;
  canManageSettings: boolean;
  canAccessCommercial: boolean;
  canEditClosedTickets: boolean;
  canMonitorAIChats: boolean;
  canTakeOverChats: boolean;
  canEditInterventionCosts: boolean;
  canViewContractAnalytics: boolean;
}

export function useUserRole(): UseUserRoleReturn {
  const [role, setRole] = useState<AppRole | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchRole = async () => {
      try {
        const { data: { user } } = await supabase.auth.getUser();
        
        if (!user) {
          setRole(null);
          setLoading(false);
          return;
        }

        const { data, error } = await supabase
          .from('user_roles')
          .select('role')
          .eq('user_id', user.id)
          .single();

        if (error) {
          console.error('Error fetching user role:', error);
          setRole('user'); // Default to user if no role found
        } else {
          setRole(data?.role || 'user');
        }
      } catch (error) {
        console.error('Error in useUserRole:', error);
        setRole('user');
      } finally {
        setLoading(false);
      }
    };

    // Setup listener
    const { data: { subscription } } = supabase.auth.onAuthStateChange(() => {
      fetchRole();
    });

    fetchRole();

    return () => subscription.unsubscribe();
  }, []);

  const isAdmin = role === 'admin';
  const isHR = role === 'hr';
  const isEmployee = role === 'user';
  const isCommerciale = role === 'commerciale';
  const isResponsabileTecnico = role === 'responsabile_tecnico';
  const isResponsabileCommerciale = role === 'responsabile_commerciale';

  return {
    role,
    loading,
    isAdmin,
    isHR,
    isEmployee,
    isCommerciale,
    isResponsabileTecnico,
    isResponsabileCommerciale,
    // Permissions
    canAccessHR: isAdmin || isHR,
    canManageEmployees: isAdmin || isHR,
    canApproveRequests: isAdmin || isHR,
    canViewReports: isAdmin || isHR || isResponsabileCommerciale,
    canManageSettings: isAdmin,
    canAccessCommercial: isAdmin || isCommerciale || isResponsabileCommerciale,
    canEditClosedTickets: isAdmin || isResponsabileTecnico,
    canMonitorAIChats: isAdmin || isResponsabileTecnico,
    canTakeOverChats: isAdmin || isResponsabileTecnico,
    canEditInterventionCosts: isAdmin || isResponsabileTecnico,
    canViewContractAnalytics: isAdmin || isHR || isResponsabileCommerciale,
  };
}
