import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuthContext } from '@/contexts/AuthContext';
import { useCompanyContext } from '@/contexts/CompanyContext';
import { useEffect, useState } from 'react';

interface SidebarBadges {
  openTickets: number;
  overdueInvoices: number;
  unreadMessages: number;
  unreadNotifications: number;
}

export function useSidebarBadges() {
  const { user, employee } = useAuthContext();
  const { currentCompany } = useCompanyContext();
  const [realtimeBadges, setRealtimeBadges] = useState<Partial<SidebarBadges>>({});

  // Query for open tickets assigned to current user
  const { data: openTickets = 0 } = useQuery({
    queryKey: ['sidebar-badges', 'open-tickets', employee?.id],
    queryFn: async () => {
      if (!employee?.id) return 0;
      
      const { count, error } = await supabase
        .from('tickets')
        .select('id', { count: 'exact', head: true })
        .eq('assigned_to', employee.id)
        .in('status', ['aperto', 'assegnato', 'in_lavorazione', 'in_attesa_ricambi']);
      
      if (error) {
        console.error('Error fetching open tickets count:', error);
        return 0;
      }
      
      return count || 0;
    },
    enabled: !!employee?.id,
    staleTime: 60000, // 1 minute
    refetchInterval: 60000,
  });

  // Query for overdue invoices (next 7 days)
  const { data: overdueInvoices = 0 } = useQuery({
    queryKey: ['sidebar-badges', 'overdue-invoices', currentCompany?.id],
    queryFn: async () => {
      if (!currentCompany?.id) return 0;
      
      const today = new Date();
      const nextWeek = new Date(today.getTime() + 7 * 24 * 60 * 60 * 1000);
      
      const { count, error } = await supabase
        .from('invoices')
        .select('id', { count: 'exact', head: true })
        .eq('company_id', currentCompany.id)
        .eq('status', 'emessa')
        .lte('due_date', nextWeek.toISOString())
        .gte('due_date', today.toISOString());
      
      if (error) {
        console.error('Error fetching overdue invoices count:', error);
        return 0;
      }
      
      return count || 0;
    },
    enabled: !!currentCompany?.id,
    staleTime: 300000, // 5 minutes
    refetchInterval: 300000,
  });

  // Unread messages - skip for now as messages table may have complex types
  const unreadMessages = 0;

  // Query for unread notifications
  const { data: unreadNotifications = 0 } = useQuery({
    queryKey: ['sidebar-badges', 'unread-notifications', user?.id],
    queryFn: async () => {
      if (!user?.id) return 0;
      
      const { count, error } = await supabase
        .from('user_notifications')
        .select('id', { count: 'exact', head: true })
        .eq('user_id', user.id)
        .eq('is_read', false);
      
      if (error) {
        console.error('Error fetching unread notifications count:', error);
        return 0;
      }
      
      return count || 0;
    },
    enabled: !!user?.id,
    staleTime: 30000,
    refetchInterval: 30000,
  });

  // Setup realtime subscription for notifications
  useEffect(() => {
    if (!user?.id) return;

    const channel = supabase
      .channel('sidebar-badges')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'user_notifications',
          filter: `user_id=eq.${user.id}`,
        },
        () => {
          // Trigger refetch by updating realtime state
          setRealtimeBadges(prev => ({ ...prev }));
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user?.id]);

  const badges: SidebarBadges = {
    openTickets: realtimeBadges.openTickets ?? openTickets,
    overdueInvoices: realtimeBadges.overdueInvoices ?? overdueInvoices,
    unreadMessages: realtimeBadges.unreadMessages ?? unreadMessages,
    unreadNotifications: realtimeBadges.unreadNotifications ?? unreadNotifications,
  };

  const totalBadges = Object.values(badges).reduce((a, b) => a + b, 0);

  return {
    badges,
    totalBadges,
    hasAnyBadge: totalBadges > 0,
  };
}
