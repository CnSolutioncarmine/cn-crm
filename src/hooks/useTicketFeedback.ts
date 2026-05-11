import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useCompanyContext } from '@/contexts/CompanyContext';
import { toast } from 'sonner';

export interface TicketFeedback {
  id: string;
  ticket_id: string;
  overall_rating: number | null;
  response_time_rating: number | null;
  resolution_quality_rating: number | null;
  technician_rating: number | null;
  communication_rating: number | null;
  feedback_text: string | null;
  improvement_suggestions: string | null;
  would_recommend: boolean | null;
  issue_resolved_first_contact: boolean | null;
  submitted_by_customer: boolean;
  submitted_at: string;
}

export function useTicketFeedback(ticketId: string | undefined) {
  return useQuery({
    queryKey: ['ticket-feedback', ticketId],
    queryFn: async () => {
      if (!ticketId) return null;
      
      const { data, error } = await supabase
        .from('ticket_feedback')
        .select('*')
        .eq('ticket_id', ticketId)
        .maybeSingle();
      
      if (error) throw error;
      return data as TicketFeedback | null;
    },
    enabled: !!ticketId,
  });
}

export function useSubmitTicketFeedback() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async (data: Partial<TicketFeedback> & { ticket_id: string }) => {
      const { data: result, error } = await supabase
        .from('ticket_feedback')
        .upsert([{
          ...data,
          submitted_at: new Date().toISOString(),
        }], { onConflict: 'ticket_id' })
        .select()
        .single();
      
      if (error) throw error;
      
      // Log activity
      await supabase.from('ticket_activity_log').insert([{
        ticket_id: data.ticket_id,
        action: 'feedback_received',
        actor_type: data.submitted_by_customer ? 'customer' : 'user',
        metadata: { rating: data.overall_rating },
      }]);
      
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['ticket-feedback'] });
      queryClient.invalidateQueries({ queryKey: ['ticket-feedback-stats'] });
      toast.success('Grazie per il tuo feedback!');
    },
    onError: (error: Error) => {
      toast.error(`Errore: ${error.message}`);
    },
  });
}

export function useTicketFeedbackStats() {
  const { currentCompany } = useCompanyContext();
  
  return useQuery({
    queryKey: ['ticket-feedback-stats', currentCompany?.id],
    queryFn: async () => {
      if (!currentCompany?.id) return null;
      
      // Get tickets for this company first
      const { data: companyTickets } = await supabase
        .from('tickets')
        .select('id')
        .eq('company_id', currentCompany.id);
      
      if (!companyTickets || companyTickets.length === 0) {
        return {
          totalFeedbacks: 0,
          avgOverallRating: 0,
          avgResponseRating: 0,
          avgResolutionRating: 0,
          avgTechnicianRating: 0,
          avgCommunicationRating: 0,
          recommendRate: 0,
          firstContactResolutionRate: 0,
          csat: 0,
        };
      }
      
      const ticketIds = companyTickets.map(t => t.id);
      
      const { data, error } = await supabase
        .from('ticket_feedback')
        .select('*')
        .in('ticket_id', ticketIds);
      
      if (error) throw error;
      
      if (!data || data.length === 0) {
        return {
          totalFeedbacks: 0,
          avgOverallRating: 0,
          avgResponseRating: 0,
          avgResolutionRating: 0,
          avgTechnicianRating: 0,
          avgCommunicationRating: 0,
          recommendRate: 0,
          firstContactResolutionRate: 0,
          csat: 0,
        };
      }
      
      const validRecommend = data.filter(d => d.would_recommend !== null);
      const validFCR = data.filter(d => d.issue_resolved_first_contact !== null);
      
      const avg = (arr: any[], key: string) => {
        const valid = arr.filter(d => d[key] !== null);
        if (valid.length === 0) return 0;
        return valid.reduce((sum, d) => sum + d[key], 0) / valid.length;
      };
      
      const avgOverall = avg(data, 'overall_rating');
      
      return {
        totalFeedbacks: data.length,
        avgOverallRating: avgOverall,
        avgResponseRating: avg(data, 'response_time_rating'),
        avgResolutionRating: avg(data, 'resolution_quality_rating'),
        avgTechnicianRating: avg(data, 'technician_rating'),
        avgCommunicationRating: avg(data, 'communication_rating'),
        recommendRate: validRecommend.length > 0 
          ? (validRecommend.filter(d => d.would_recommend).length / validRecommend.length) * 100 
          : 0,
        firstContactResolutionRate: validFCR.length > 0
          ? (validFCR.filter(d => d.issue_resolved_first_contact).length / validFCR.length) * 100
          : 0,
        csat: avgOverall > 0 ? (avgOverall / 5) * 100 : 0, // CSAT as percentage
      };
    },
    enabled: !!currentCompany?.id,
  });
}

// NPS calculation (based on would_recommend)
export function useTicketNPS() {
  const { currentCompany } = useCompanyContext();
  
  return useQuery({
    queryKey: ['ticket-nps', currentCompany?.id],
    queryFn: async () => {
      if (!currentCompany?.id) return null;
      
      // Get tickets for this company first
      const { data: companyTickets } = await supabase
        .from('tickets')
        .select('id')
        .eq('company_id', currentCompany.id);
      
      if (!companyTickets || companyTickets.length === 0) {
        return { nps: 0, promoters: 0, passives: 0, detractors: 0, total: 0 };
      }
      
      const ticketIds = companyTickets.map(t => t.id);
      
      const { data, error } = await supabase
        .from('ticket_feedback')
        .select('overall_rating, would_recommend')
        .in('ticket_id', ticketIds);
      
      if (error) throw error;
      
      if (!data || data.length === 0) return { nps: 0, promoters: 0, passives: 0, detractors: 0, total: 0 };
      
      // Using overall_rating as NPS proxy (4-5 = promoters, 3 = passive, 1-2 = detractors)
      const validRatings = data.filter(d => d.overall_rating !== null);
      
      const promoters = validRatings.filter(d => d.overall_rating! >= 4).length;
      const passives = validRatings.filter(d => d.overall_rating === 3).length;
      const detractors = validRatings.filter(d => d.overall_rating! <= 2).length;
      
      const total = validRatings.length;
      const nps = total > 0 
        ? Math.round(((promoters - detractors) / total) * 100) 
        : 0;
      
      return { nps, promoters, passives, detractors, total };
    },
    enabled: !!currentCompany?.id,
  });
}
