import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders })
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    const supabase = createClient(supabaseUrl, supabaseServiceKey)

    const now = new Date()
    const warningThreshold = 30 // minutes before breach to send warning

    // Find tickets at risk of SLA breach (response)
    const { data: atRiskTickets } = await supabase
      .from('tickets')
      .select('*, clients(company_name), assigned_employee:employees!tickets_assigned_to_fkey(id, first_name, last_name, user_id)')
      .in('status', ['open', 'in_progress', 'pending'])
      .is('sla_response_met_at', null)
      .not('sla_response_due_at', 'is', null)
      .lt('sla_response_due_at', new Date(now.getTime() + warningThreshold * 60000).toISOString())

    const notifications: any[] = []
    const updates: any[] = []

    for (const ticket of atRiskTickets || []) {
      const dueAt = new Date(ticket.sla_response_due_at)
      const isBreached = dueAt < now

      if (isBreached && !ticket.sla_response_breached) {
        // Mark as breached
        updates.push({
          id: ticket.id,
          sla_response_breached: true
        })

        // Log breach
        await supabase.from('ticket_activity_log').insert({
          ticket_id: ticket.id,
          action: 'sla_breached',
          actor_type: 'system',
          metadata: {
            type: 'response',
            due_at: ticket.sla_response_due_at,
            breached_at: now.toISOString()
          }
        })

        // Notify assigned employee
        if (ticket.assigned_employee?.user_id) {
          notifications.push({
            user_id: ticket.assigned_employee.user_id,
            company_id: ticket.company_id,
            title: '🚨 SLA Violato',
            message: `Il ticket #${ticket.id.slice(0, 8)} ha violato lo SLA di prima risposta`,
            notification_type: 'error',
            link: `/ticket/${ticket.id}`
          })
        }

        // Check escalation rules
        const { data: escalationRules } = await supabase
          .from('ticket_escalation_rules')
          .select('*')
          .eq('company_id', ticket.company_id)
          .eq('is_active', true)
          .eq('trigger_type', 'sla_breach')

        for (const rule of escalationRules || []) {
          // Execute escalation action
          if (rule.action_type === 'escalate') {
            const newLevel = (ticket.escalation_level || 0) + 1
            await supabase
              .from('tickets')
              .update({
                escalation_level: newLevel,
                escalated_at: now.toISOString(),
                escalated_to: rule.action_config?.escalate_to || null
              })
              .eq('id', ticket.id)

            await supabase.from('ticket_activity_log').insert({
              ticket_id: ticket.id,
              action: 'escalated',
              actor_type: 'system',
              metadata: {
                reason: 'sla_breach',
                new_level: newLevel,
                rule_id: rule.id
              }
            })
          }

          if (rule.action_type === 'notify' && rule.action_config?.notify_user_id) {
            notifications.push({
              user_id: rule.action_config.notify_user_id,
              company_id: ticket.company_id,
              title: '⚠️ Escalation SLA',
              message: `Ticket #${ticket.id.slice(0, 8)} escalato per violazione SLA`,
              notification_type: 'warning',
              link: `/ticket/${ticket.id}`
            })
          }

          if (rule.action_type === 'change_priority') {
            await supabase
              .from('tickets')
              .update({ priority: rule.action_config?.new_priority || 'critical' })
              .eq('id', ticket.id)
          }
        }

      } else if (!isBreached) {
        // Send warning notification
        const minutesRemaining = Math.round((dueAt.getTime() - now.getTime()) / 60000)
        
        if (ticket.assigned_employee?.user_id) {
          // Check if we already sent a warning recently
          const { data: recentWarnings } = await supabase
            .from('user_notifications')
            .select('id')
            .eq('user_id', ticket.assigned_employee.user_id)
            .eq('link', `/ticket/${ticket.id}`)
            .gte('created_at', new Date(now.getTime() - 15 * 60000).toISOString())
            .limit(1)

          if (!recentWarnings?.length) {
            notifications.push({
              user_id: ticket.assigned_employee.user_id,
              company_id: ticket.company_id,
              title: '⏰ SLA a rischio',
              message: `Il ticket #${ticket.id.slice(0, 8)} scade tra ${minutesRemaining} minuti`,
              notification_type: 'warning',
              link: `/ticket/${ticket.id}`
            })
          }
        }
      }
    }

    // Apply updates
    for (const update of updates) {
      await supabase
        .from('tickets')
        .update({ sla_response_breached: update.sla_response_breached })
        .eq('id', update.id)
    }

    // Send notifications
    if (notifications.length > 0) {
      await supabase.from('user_notifications').insert(notifications)

      // Send web push for SLA breaches
      const breachNotifs = notifications.filter((n: any) => n.title?.includes('Violato') || n.title?.includes('rischio'))
      for (const notif of breachNotifs) {
        try {
          await fetch(`${supabaseUrl}/functions/v1/send-push-notification`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'Authorization': `Bearer ${supabaseServiceKey}`,
            },
            body: JSON.stringify({
              userId: notif.user_id,
              title: notif.title,
              body: notif.message,
              tag: 'sla-alert',
              data: { url: notif.link },
            }),
          })
        } catch (pushErr) {
          console.error('Push notification failed:', pushErr)
        }
      }
    }

    return new Response(
      JSON.stringify({
        success: true,
        processed: atRiskTickets?.length || 0,
        breached: updates.length,
        notifications: notifications.length
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )

  } catch (err: any) {
    console.error('monitor-sla error:', err)
    return new Response(
      JSON.stringify({ error: err?.message || 'Unknown error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  }
})
