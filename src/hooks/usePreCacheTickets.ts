import { useState, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { addDays, format } from 'date-fns';

const CACHED_TICKETS_KEY = 'tecnico_cached_tickets';
const CACHED_TICKET_DETAIL_KEY = 'tecnico_cached_ticket_';
const PRECACHE_STATUS_KEY = 'tecnico_precache_status';

interface PreCacheStatus {
  lastPreCache: number;
  ticketsCached: number;
  date: string;
}

export function usePreCacheTickets(employeeId?: string) {
  const [isPreCaching, setIsPreCaching] = useState(false);
  const [preCacheProgress, setPreCacheProgress] = useState(0);
  const { toast } = useToast();

  const getPreCacheStatus = useCallback((): PreCacheStatus | null => {
    try {
      const stored = localStorage.getItem(PRECACHE_STATUS_KEY);
      if (stored) {
        return JSON.parse(stored);
      }
    } catch (e) {
      console.error('Error reading precache status:', e);
    }
    return null;
  }, []);

  const preCacheTomorrowTickets = useCallback(async () => {
    if (!employeeId || isPreCaching) return;

    setIsPreCaching(true);
    setPreCacheProgress(0);

    try {
      const tomorrow = addDays(new Date(), 1);
      const tomorrowStr = format(tomorrow, 'yyyy-MM-dd');

      // Fetch tickets scheduled for tomorrow
      const { data: tickets, error } = await supabase
        .from('tickets')
        .select(`
          id,
          ticket_number,
          subject,
          description,
          priority,
          status,
          ticket_type,
          ticket_category,
          parent_ticket_id,
          created_at,
          opened_at,
          notes,
          contract_id,
          sla_response_due_at,
          sla_due_at,
          first_response_at,
          resolved_at,
          closed_at,
          scheduled_date,
          scheduled_time,
          scheduled_order,
          estimated_duration_minutes,
          appointment_confirmed,
          appointment_notes,
          client:clients(id, company_name, installation_address, phone, tech_contact_name, tech_contact_phone, admin_contact_name, admin_contact_phone),
          machine:machines(id, brand, model, serial_number, current_counter_bw, current_counter_color, last_reading_date)
        `)
        .eq('assigned_to', employeeId)
        .eq('scheduled_date', tomorrowStr)
        .in('status', ['aperto', 'assegnato', 'in_lavorazione', 'in_attesa_ricambi']);

      if (error) throw error;

      if (!tickets || tickets.length === 0) {
        toast({
          title: "Nessun ticket domani",
          description: "Non hai ticket schedulati per domani",
        });
        setIsPreCaching(false);
        setPreCacheProgress(0);
        return;
      }

      // Cache each ticket individually
      for (let i = 0; i < tickets.length; i++) {
        const ticket = tickets[i];
        
        // Cache individual ticket
        localStorage.setItem(
          CACHED_TICKET_DETAIL_KEY + ticket.id,
          JSON.stringify({
            data: ticket,
            timestamp: Date.now(),
          })
        );

        setPreCacheProgress(Math.round(((i + 1) / tickets.length) * 100));
        
        // Small delay to show progress
        await new Promise(resolve => setTimeout(resolve, 100));
      }

      // Also update the main tickets cache with these tickets
      const existingCache = localStorage.getItem(CACHED_TICKETS_KEY);
      let existingTickets: any[] = [];
      
      if (existingCache) {
        try {
          const { data } = JSON.parse(existingCache);
          existingTickets = data || [];
        } catch (e) {
          console.error('Error parsing existing cache:', e);
        }
      }

      // Merge tomorrow's tickets with existing ones (avoiding duplicates)
      const ticketIds = new Set(tickets.map(t => t.id));
      const mergedTickets = [
        ...existingTickets.filter(t => !ticketIds.has(t.id)),
        ...tickets,
      ];

      localStorage.setItem(CACHED_TICKETS_KEY, JSON.stringify({
        data: mergedTickets,
        timestamp: Date.now(),
      }));

      // Save precache status
      localStorage.setItem(PRECACHE_STATUS_KEY, JSON.stringify({
        lastPreCache: Date.now(),
        ticketsCached: tickets.length,
        date: tomorrowStr,
      }));

      toast({
        title: "Pre-cache completato",
        description: `${tickets.length} ticket di domani salvati offline`,
      });

    } catch (error) {
      console.error('Error pre-caching tickets:', error);
      toast({
        title: "Errore pre-cache",
        description: "Impossibile scaricare i ticket di domani",
        variant: "destructive",
      });
    } finally {
      setIsPreCaching(false);
      setPreCacheProgress(0);
    }
  }, [employeeId, isPreCaching, toast]);

  return {
    preCacheTomorrowTickets,
    isPreCaching,
    preCacheProgress,
    getPreCacheStatus,
  };
}
