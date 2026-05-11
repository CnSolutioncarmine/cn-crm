import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

interface RoutingCondition {
  field: string
  operator: 'equals' | 'contains' | 'starts_with' | 'ends_with' | 'in' | 'not_in' | 'greater_than' | 'less_than'
  value: any
}

interface RoutingAction {
  type: 'assign' | 'set_priority' | 'add_tags' | 'set_category' | 'notify' | 'apply_sla'
  config: Record<string, any>
}

function evaluateCondition(ticket: any, condition: RoutingCondition): boolean {
  const fieldValue = getNestedValue(ticket, condition.field)
  
  switch (condition.operator) {
    case 'equals':
      return fieldValue === condition.value
    case 'contains':
      return String(fieldValue || '').toLowerCase().includes(String(condition.value).toLowerCase())
    case 'starts_with':
      return String(fieldValue || '').toLowerCase().startsWith(String(condition.value).toLowerCase())
    case 'ends_with':
      return String(fieldValue || '').toLowerCase().endsWith(String(condition.value).toLowerCase())
    case 'in':
      return Array.isArray(condition.value) && condition.value.includes(fieldValue)
    case 'not_in':
      return Array.isArray(condition.value) && !condition.value.includes(fieldValue)
    case 'greater_than':
      return Number(fieldValue) > Number(condition.value)
    case 'less_than':
      return Number(fieldValue) < Number(condition.value)
    default:
      return false
  }
}

function getNestedValue(obj: any, path: string): any {
  return path.split('.').reduce((current, key) => current?.[key], obj)
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders })
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    const supabase = createClient(supabaseUrl, supabaseServiceKey)

    const { ticketId } = await req.json()

    if (!ticketId) {
      return new Response(
        JSON.stringify({ error: 'Missing ticketId' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    // Get ticket with related data
    const { data: ticket, error: ticketError } = await supabase
      .from('tickets')
      .select(`
        *,
        clients(id, company_name, sector, company_size),
        machines(id, brand, model),
        contracts(id, contract_type)
      `)
      .eq('id', ticketId)
      .single()

    if (ticketError || !ticket) {
      return new Response(
        JSON.stringify({ error: 'Ticket not found' }),
        { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    // Get active routing rules ordered by priority
    const { data: rules } = await supabase
      .from('ticket_routing_rules')
      .select('*')
      .eq('company_id', ticket.company_id)
      .eq('is_active', true)
      .order('priority', { ascending: true })

    const appliedRules: string[] = []
    const updates: Record<string, any> = {}
    const notifications: any[] = []

    for (const rule of rules || []) {
      const conditions = rule.conditions as RoutingCondition[]
      const actions = rule.actions as RoutingAction[]

      // Check if all conditions match
      const allMatch = conditions.every(condition => evaluateCondition(ticket, condition))

      if (allMatch) {
        appliedRules.push(rule.id)

        // Apply each action
        for (const action of actions) {
          switch (action.type) {
            case 'assign':
              if (action.config.employee_id) {
                updates.assigned_to = action.config.employee_id
              }
              break

            case 'set_priority':
              if (action.config.priority) {
                updates.priority = action.config.priority
              }
              break

            case 'add_tags':
              if (Array.isArray(action.config.tags)) {
                const currentTags = ticket.tags || []
                updates.tags = [...new Set([...currentTags, ...action.config.tags])]
              }
              break

            case 'set_category':
              if (action.config.category) {
                updates.category = action.config.category
              }
              break

            case 'notify':
              if (action.config.user_id) {
                notifications.push({
                  user_id: action.config.user_id,
                  company_id: ticket.company_id,
                  title: action.config.title || 'Nuovo ticket assegnato',
                  message: action.config.message || `Ticket #${ticketId.slice(0, 8)} richiede attenzione`,
                  notification_type: 'info',
                  link: `/ticket/${ticketId}`
                })
              }
              break

            case 'apply_sla':
              if (action.config.sla_policy_id) {
                updates.sla_policy_id = action.config.sla_policy_id
              }
              break
          }
        }

        // Update rule stats
        await supabase
          .from('ticket_routing_rules')
          .update({
            times_matched: (rule.times_matched || 0) + 1,
            last_matched_at: new Date().toISOString()
          })
          .eq('id', rule.id)

        // Stop after first matching rule (first-match-wins)
        break
      }
    }

    // Apply updates to ticket
    if (Object.keys(updates).length > 0) {
      await supabase
        .from('tickets')
        .update(updates)
        .eq('id', ticketId)

      // Log the routing
      await supabase.from('ticket_activity_log').insert({
        ticket_id: ticketId,
        action: 'auto_routed',
        actor_type: 'system',
        metadata: {
          rules_applied: appliedRules,
          updates_applied: Object.keys(updates)
        }
      })
    }

    // Send notifications
    if (notifications.length > 0) {
      await supabase.from('user_notifications').insert(notifications)
    }

    return new Response(
      JSON.stringify({
        success: true,
        rules_matched: appliedRules.length,
        rules_applied: appliedRules,
        updates_applied: Object.keys(updates)
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )

  } catch (err: any) {
    console.error('apply-routing-rules error:', err)
    return new Response(
      JSON.stringify({ error: err?.message || 'Unknown error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  }
})
