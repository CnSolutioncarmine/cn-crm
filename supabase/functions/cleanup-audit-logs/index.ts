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
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    
    const supabase = createClient(supabaseUrl, serviceRoleKey)

    const BATCH_SIZE = 5000
    const MAX_ITERATIONS = 5 // ~25K per invocation, faster with Mini instance
    let totalDeleted = 0
    let iteration = 0

    while (iteration < MAX_ITERATIONS) {
      iteration++
      
      const { data, error } = await supabase.rpc('delete_audit_logs_batch', {
        p_table_name: 'products',
        p_batch_size: BATCH_SIZE
      })

      if (error) {
        console.error(`Iteration ${iteration} error:`, error)
        break
      }

      const deletedCount = data ?? 0
      totalDeleted += deletedCount
      console.log(`Iteration ${iteration}: deleted ${deletedCount} rows (total: ${totalDeleted})`)

      if (deletedCount === 0) {
        console.log('No more rows to delete. Done!')
        return new Response(
          JSON.stringify({ success: true, totalDeleted, iterations: iteration, completed: true, moreToDelete: false }),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        )
      }

      await new Promise(resolve => setTimeout(resolve, 200))
    }

    // Self-invoke to continue cleanup if there are more rows
    if (totalDeleted > 0) {
      console.log(`Batch done (${totalDeleted} deleted). Scheduling next run...`)
      
      // Fire-and-forget: call ourselves again after a short delay
      const selfUrl = `${supabaseUrl}/functions/v1/cleanup-audit-logs`
      fetch(selfUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${serviceRoleKey}`,
        },
        body: JSON.stringify({ continuation: true })
      }).catch(err => console.error('Self-invoke error:', err))
    }

    return new Response(
      JSON.stringify({ 
        success: true, 
        totalDeleted, 
        iterations: iteration,
        moreToDelete: totalDeleted > 0 
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  } catch (err) {
    console.error('Cleanup error:', err)
    return new Response(
      JSON.stringify({ error: err.message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  }
})
