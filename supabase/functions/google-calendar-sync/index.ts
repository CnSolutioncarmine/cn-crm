import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const googleApiKey = Deno.env.get('GOOGLE_CALENDAR_API_KEY');
    const supabase = createClient(supabaseUrl, supabaseKey);

    const { employee_id, company_id, calendar_id, days_ahead = 14 } = await req.json();
    if (!employee_id || !company_id) throw new Error('employee_id and company_id required');

    if (!googleApiKey) {
      return new Response(JSON.stringify({
        success: false,
        error: 'Google Calendar API key not configured',
        message: 'Configurare la chiave API di Google Calendar nelle impostazioni'
      }), {
        status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    const now = new Date();
    const futureDate = new Date(now.getTime() + days_ahead * 86400000);

    // Get scheduled tickets for this employee
    const { data: tickets, error: tErr } = await supabase
      .from('tickets')
      .select('id, subject, description, scheduled_date, scheduled_time, estimated_duration, clients(company_name, address)')
      .eq('assigned_to', employee_id)
      .eq('company_id', company_id)
      .gte('scheduled_date', now.toISOString().split('T')[0])
      .lte('scheduled_date', futureDate.toISOString().split('T')[0])
      .in('status', ['open', 'in_progress', 'pending', 'scheduled']);

    if (tErr) throw tErr;

    const events: any[] = [];
    const errors: string[] = [];

    for (const ticket of tickets || []) {
      try {
        const client = ticket.clients as any;
        const startDate = ticket.scheduled_date;
        const startTime = ticket.scheduled_time || '09:00';
        const duration = ticket.estimated_duration || 60; // minutes

        const startDateTime = new Date(`${startDate}T${startTime}:00`);
        const endDateTime = new Date(startDateTime.getTime() + duration * 60000);

        const event = {
          summary: `🔧 ${ticket.subject}`,
          description: `Ticket: ${ticket.subject}\nCliente: ${client?.company_name || 'N/A'}\n${ticket.description || ''}`,
          location: client?.address || '',
          start: {
            dateTime: startDateTime.toISOString(),
            timeZone: 'Europe/Rome',
          },
          end: {
            dateTime: endDateTime.toISOString(),
            timeZone: 'Europe/Rome',
          },
          reminders: {
            useDefault: false,
            overrides: [
              { method: 'popup', minutes: 30 },
            ],
          },
        };

        // Create event via Google Calendar API
        const calId = calendar_id || 'primary';
        const gcalRes = await fetch(
          `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calId)}/events?key=${googleApiKey}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(event),
          }
        );

        if (gcalRes.ok) {
          const created = await gcalRes.json();
          events.push({ ticket_id: ticket.id, event_id: created.id, subject: ticket.subject });
        } else {
          const errText = await gcalRes.text();
          errors.push(`Ticket ${ticket.id}: ${errText}`);
        }
      } catch (e: any) {
        errors.push(`Ticket ${ticket.id}: ${e.message}`);
      }
    }

    return new Response(JSON.stringify({
      success: true,
      events_created: events.length,
      tickets_processed: tickets?.length || 0,
      events,
      errors: errors.length > 0 ? errors : undefined,
    }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });
  } catch (error: any) {
    console.error('[google-calendar-sync] Error:', error);
    return new Response(JSON.stringify({ success: false, error: error.message }), {
      status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });
  }
});
