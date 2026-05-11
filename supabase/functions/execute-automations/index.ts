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

    const { opportunityId, oldStageId, newStageId } = await req.json()

    if (!opportunityId || !newStageId) {
      return new Response(
        JSON.stringify({ error: 'Missing required fields' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    // Get opportunity details
    const { data: opportunity, error: oppError } = await supabase
      .from('sales_opportunities')
      .select('*, clients(company_name)')
      .eq('id', opportunityId)
      .single()

    if (oppError || !opportunity) {
      return new Response(
        JSON.stringify({ error: 'Opportunity not found' }),
        { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    // Get stage info
    const { data: newStage } = await supabase
      .from('pipeline_stages')
      .select('is_won, is_lost')
      .eq('id', newStageId)
      .single()

    // Find matching automations
    const { data: automations } = await supabase
      .from('pipeline_automations')
      .select('*, automation_actions(*)')
      .eq('is_active', true)
      .eq('company_id', opportunity.company_id)

    const matchingAutomations = (automations || []).filter((a: any) => {
      if (a.trigger_type === 'stage_enter' && a.trigger_stage_id === newStageId) return true
      if (a.trigger_type === 'stage_exit' && a.trigger_stage_id === oldStageId) return true
      if (a.trigger_type === 'won' && newStage?.is_won) return true
      if (a.trigger_type === 'lost' && newStage?.is_lost) return true
      return false
    })

    const executionResults: any[] = []

    for (const automation of matchingAutomations) {
      const sortedActions = (automation.automation_actions || []).sort((a: any, b: any) => a.position - b.position)

      for (const action of sortedActions) {
        try {
          let result: any = { skipped: true }

          if (action.action_type === 'create_task') {
            const config = action.action_config || {}
            const dueDays = config.due_days || 0
            const dueDate = new Date()
            dueDate.setDate(dueDate.getDate() + dueDays)

            const { data, error } = await supabase.from('opportunity_activities').insert({
              opportunity_id: opportunity.id,
              activity_type: 'task',
              subject: config.title || 'Task automatico',
              description: config.description || '',
              due_date: dueDate.toISOString(),
              status: 'pending',
              created_by: opportunity.assigned_to
            }).select().single()

            if (error) throw error
            result = { taskId: data?.id, status: 'success' }
          }

          if (action.action_type === 'notify_user') {
            const config = action.action_config || {}
            const userId = config.user_id || opportunity.assigned_to
            if (userId) {
              await supabase.from('user_notifications').insert({
                user_id: userId,
                company_id: opportunity.company_id,
                title: config.title || 'Notifica automazione',
                message: config.message || `Opportunità aggiornata`,
                notification_type: 'info',
                link: `/pipeline?opportunity=${opportunity.id}`
              })
              result = { notified: userId, status: 'success' }
            }
          }

          if (action.action_type === 'update_field') {
            const config = action.action_config || {}
            if (config.probability !== undefined) {
              await supabase
                .from('sales_opportunities')
                .update({ probability: config.probability })
                .eq('id', opportunity.id)
              result = { updated: 'probability', status: 'success' }
            }
          }

          await supabase.from('automation_logs').insert({
            automation_id: automation.id,
            opportunity_id: opportunityId,
            action_type: action.action_type,
            status: 'success',
            result
          })

          executionResults.push({ action: action.action_type, status: 'success' })
        } catch (err: any) {
          await supabase.from('automation_logs').insert({
            automation_id: automation.id,
            opportunity_id: opportunityId,
            action_type: action.action_type,
            status: 'failed',
            result: { error: err?.message || 'Unknown error' }
          })
          executionResults.push({ action: action.action_type, status: 'failed' })
        }
      }
    }

    return new Response(
      JSON.stringify({ success: true, automationsExecuted: matchingAutomations.length, results: executionResults }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  } catch (err: any) {
    return new Response(
      JSON.stringify({ error: err?.message || 'Unknown error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  }
})
