import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';

interface Appointment {
  id: string;
  client_id: string;
  customer_user_id: string;
  machine_id: string;
  appointment_date: string;
  time_slot: string;
  problem_type: string;
  problem_description: string | null;
  urgency: string;
  status: string;
  assigned_technician_id: string | null;
  ticket_id: string | null;
  created_at: string;
  machines?: { brand: string; model: string; serial_number: string };
  employees?: { first_name: string; last_name: string };
}

interface CreateAppointmentData {
  client_id: string;
  customer_user_id: string;
  machine_id: string;
  company_id: string;
  appointment_date: string;
  time_slot: string;
  problem_type: string;
  problem_description?: string;
  urgency?: string;
}

export function useCustomerAppointments(clientId: string) {
  const queryClient = useQueryClient();

  const { data: appointments = [], isLoading, error } = useQuery({
    queryKey: ['customer-appointments', clientId],
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from('customer_appointments')
        .select(`
          *,
          machines(brand, model, serial_number),
          employees(first_name, last_name)
        `)
        .eq('client_id', clientId)
        .order('appointment_date', { ascending: true });

      if (error) throw error;
      return (data as unknown as Appointment[]) || [];
    },
    enabled: !!clientId,
  });

  const createAppointment = useMutation({
    mutationFn: async (appointmentData: CreateAppointmentData) => {
      const { data: appointment, error } = await (supabase as any)
        .from('customer_appointments')
        .insert(appointmentData)
        .select()
        .single();

      if (error) throw error;
      return appointment;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['customer-appointments', clientId] });
    },
  });

  const cancelAppointment = useMutation({
    mutationFn: async (appointmentId: string) => {
      const { error } = await (supabase as any)
        .from('customer_appointments')
        .update({
          status: 'cancelled',
          cancelled_at: new Date().toISOString(),
          cancellation_reason: 'Annullato dal cliente',
        })
        .eq('id', appointmentId);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['customer-appointments', clientId] });
    },
  });

  // Realtime subscription
  useEffect(() => {
    if (!clientId) return;

    const channel = supabase
      .channel('customer-appointments-realtime')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'customer_appointments',
          filter: `client_id=eq.${clientId}`,
        },
        () => {
          queryClient.invalidateQueries({ queryKey: ['customer-appointments', clientId] });
        }
      )
      .subscribe();

    return () => {
      channel.unsubscribe();
    };
  }, [clientId, queryClient]);

  const upcomingAppointments = appointments.filter(
    a => a.status !== 'cancelled' && a.status !== 'completed'
  );

  const pastAppointments = appointments.filter(
    a => a.status === 'cancelled' || a.status === 'completed'
  );

  return {
    appointments,
    upcomingAppointments,
    pastAppointments,
    isLoading,
    error,
    createAppointment,
    cancelAppointment,
  };
}
