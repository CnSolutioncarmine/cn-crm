import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    );

    const today = new Date().toISOString().split('T')[0];

    // Get all active schedules where next_occurrence <= today
    const { data: schedules, error: fetchError } = await supabase
      .from('recurring_ticket_schedules')
      .select('*')
      .eq('is_active', true)
      .lte('next_occurrence', today);

    if (fetchError) throw fetchError;
    if (!schedules || schedules.length === 0) {
      return new Response(JSON.stringify({ message: 'No schedules due', count: 0 }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }

    let created = 0;

    for (const schedule of schedules) {
      // Create ticket
      const { error: insertError } = await supabase.from('tickets').insert({
        company_id: schedule.company_id,
        client_id: schedule.client_id,
        machine_id: schedule.machine_id,
        assigned_to: schedule.assigned_to,
        subject: schedule.subject,
        description: schedule.description || `Intervento ricorrente: ${schedule.subject}`,
        ticket_type: schedule.ticket_type || 'on_site',
        priority: schedule.priority || 'normale',
        estimated_duration_minutes: schedule.estimated_duration || 60,
        scheduled_date: schedule.next_occurrence,
        scheduled_time: schedule.preferred_time || '09:00',
        status: schedule.assigned_to ? 'assegnato' : 'aperto',
        ticket_category: 'attivita',
        channel: 'scheduled',
      });

      if (insertError) {
        console.error(`Error creating ticket for schedule ${schedule.id}:`, insertError);
        continue;
      }

      created++;

      // Calculate next occurrence
      const current = new Date(schedule.next_occurrence);
      let next: Date;
      switch (schedule.frequency) {
        case 'weekly': next = new Date(current.getTime() + 7 * 86400000); break;
        case 'biweekly': next = new Date(current.getTime() + 14 * 86400000); break;
        case 'monthly': next = new Date(current.getFullYear(), current.getMonth() + 1, schedule.day_of_month || 1); break;
        case 'quarterly': next = new Date(current.getFullYear(), current.getMonth() + 3, schedule.day_of_month || 1); break;
        case 'semiannual': next = new Date(current.getFullYear(), current.getMonth() + 6, schedule.day_of_month || 1); break;
        case 'annual': next = new Date(current.getFullYear() + 1, current.getMonth(), schedule.day_of_month || 1); break;
        default: next = new Date(current.getFullYear(), current.getMonth() + 1, schedule.day_of_month || 1);
      }

      await supabase.from('recurring_ticket_schedules').update({
        next_occurrence: next.toISOString().split('T')[0],
        last_generated_at: new Date().toISOString(),
      }).eq('id', schedule.id);
    }

    return new Response(JSON.stringify({ message: `Created ${created} tickets`, count: created }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (error) {
    console.error('Error:', error);
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
