import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

interface ReminderSettings {
  id: string
  company_id: string
  is_enabled: boolean
  level1_days: number
  level2_days: number
  level3_days: number
  level4_days: number
  level1_subject: string
  level1_body: string
  level2_subject: string
  level2_body: string
  level3_subject: string
  level3_body: string
  level4_subject: string
  level4_body: string
  sender_email: string | null
  sender_name: string | null
  cc_email: string | null
  min_amount: number
  excluded_clients: string[]
}

interface OverdueEntry {
  id: string
  company_id: string
  client_id: string
  document_number: string
  document_date: string
  due_date: string
  amount: number
  balance: number
  reminder_count: number
  last_reminder_date: string | null
  client: {
    id: string
    company_name: string
    email: string | null
    admin_contact_email: string | null
  }
}

function replaceTemplateVars(template: string, entry: OverdueEntry): string {
  return template
    .replace(/\{\{invoice_number\}\}/g, entry.document_number || '')
    .replace(/\{\{invoice_date\}\}/g, new Date(entry.document_date).toLocaleDateString('it-IT'))
    .replace(/\{\{due_date\}\}/g, new Date(entry.due_date).toLocaleDateString('it-IT'))
    .replace(/\{\{amount\}\}/g, entry.balance.toLocaleString('it-IT', { minimumFractionDigits: 2 }))
    .replace(/\{\{client_name\}\}/g, entry.client.company_name || '')
}

function determineReminderLevel(daysOverdue: number, settings: ReminderSettings): number {
  if (daysOverdue >= settings.level4_days) return 4
  if (daysOverdue >= settings.level3_days) return 3
  if (daysOverdue >= settings.level2_days) return 2
  if (daysOverdue >= settings.level1_days) return 1
  return 0
}

function shouldSendReminder(entry: OverdueEntry, level: number, settings: ReminderSettings): boolean {
  // Skip if below minimum amount
  if (entry.balance < settings.min_amount) return false
  
  // Skip if client is excluded
  if (settings.excluded_clients?.includes(entry.client_id)) return false
  
  // Skip if no email
  const email = entry.client.email || entry.client.admin_contact_email
  if (!email) return false
  
  // Skip if already sent at this level
  if (entry.reminder_count >= level) return false
  
  // Check if enough time has passed since last reminder (at least 7 days)
  if (entry.last_reminder_date) {
    const daysSinceLastReminder = Math.floor(
      (Date.now() - new Date(entry.last_reminder_date).getTime()) / (1000 * 60 * 60 * 24)
    )
    if (daysSinceLastReminder < 7) return false
  }
  
  return true
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders })
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    const resendApiKey = Deno.env.get('RESEND_API_KEY')
    
    const supabase = createClient(supabaseUrl, supabaseServiceKey)
    
    // Parse request body for manual trigger or cron
    let targetCompanyId: string | null = null
    let dryRun = false
    let specificEntryIds: string[] = []
    
    try {
      const body = await req.json()
      targetCompanyId = body.company_id || null
      dryRun = body.dry_run || false
      specificEntryIds = body.entry_ids || []
    } catch {
      // No body, continue with all companies
    }
    
    // Get all enabled reminder settings
    let settingsQuery = supabase
      .from('reminder_settings')
      .select('*')
      .eq('is_enabled', true)
    
    if (targetCompanyId) {
      settingsQuery = settingsQuery.eq('company_id', targetCompanyId)
    }
    
    const { data: allSettings, error: settingsError } = await settingsQuery
    
    if (settingsError) {
      throw new Error(`Failed to fetch settings: ${settingsError.message}`)
    }
    
    if (!allSettings || allSettings.length === 0) {
      return new Response(
        JSON.stringify({ message: 'No enabled reminder settings found', sent: 0 }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }
    
    const results: any[] = []
    const today = new Date()
    today.setHours(0, 0, 0, 0)
    
    for (const settings of allSettings as ReminderSettings[]) {
      // Get overdue entries for this company
      let entriesQuery = supabase
        .from('customer_ledger')
        .select(`
          id,
          company_id,
          client_id,
          document_number,
          document_date,
          due_date,
          amount,
          balance,
          reminder_count,
          last_reminder_date,
          client:clients(id, company_name, email, admin_contact_email)
        `)
        .eq('company_id', settings.company_id)
        .in('status', ['aperto', 'parziale'])
        .gt('balance', 0)
        .lt('due_date', today.toISOString().split('T')[0])
      
      if (specificEntryIds.length > 0) {
        entriesQuery = entriesQuery.in('id', specificEntryIds)
      }
      
      const { data: entries, error: entriesError } = await entriesQuery
      
      if (entriesError) {
        console.error(`Failed to fetch entries for company ${settings.company_id}:`, entriesError)
        continue
      }
      
      if (!entries || entries.length === 0) continue
      
      for (const entry of entries as unknown as OverdueEntry[]) {
        const dueDate = new Date(entry.due_date)
        const daysOverdue = Math.floor((today.getTime() - dueDate.getTime()) / (1000 * 60 * 60 * 24))
        const level = determineReminderLevel(daysOverdue, settings)
        
        if (level === 0) continue
        if (!shouldSendReminder(entry, level, settings)) continue
        
        const recipientEmail = entry.client.email || entry.client.admin_contact_email
        if (!recipientEmail) continue
        
        // Get template for this level
        let subject: string, body: string
        switch (level) {
          case 1:
            subject = settings.level1_subject
            body = settings.level1_body
            break
          case 2:
            subject = settings.level2_subject
            body = settings.level2_body
            break
          case 3:
            subject = settings.level3_subject
            body = settings.level3_body
            break
          case 4:
            subject = settings.level4_subject
            body = settings.level4_body
            break
          default:
            continue
        }
        
        subject = replaceTemplateVars(subject, entry)
        body = replaceTemplateVars(body, entry)
        
        const reminderResult: any = {
          company_id: settings.company_id,
          client_id: entry.client_id,
          ledger_entry_id: entry.id,
          document_number: entry.document_number,
          level,
          days_overdue: daysOverdue,
          amount: entry.balance,
          recipient_email: recipientEmail,
          subject,
        }
        
        if (dryRun) {
          reminderResult.status = 'dry_run'
          results.push(reminderResult)
          continue
        }
        
        // Create payment_reminders record
        const { data: reminder, error: reminderError } = await supabase
          .from('payment_reminders')
          .insert({
            company_id: settings.company_id,
            client_id: entry.client_id,
            ledger_entry_id: entry.id,
            reminder_type: 'email',
            reminder_level: level,
            sent_date: today.toISOString().split('T')[0],
            due_amount: entry.balance,
            notes: `Sollecito automatico livello ${level}`
          })
          .select()
          .single()
        
        if (reminderError) {
          console.error('Failed to create reminder record:', reminderError)
          reminderResult.status = 'failed'
          reminderResult.error = reminderError.message
          results.push(reminderResult)
          continue
        }
        
        // Send email via Resend if API key is available
        let emailStatus = 'pending'
        let emailError = null
        
        if (resendApiKey) {
          try {
            const emailResponse = await fetch('https://api.resend.com/emails', {
              method: 'POST',
              headers: {
                'Authorization': `Bearer ${resendApiKey}`,
                'Content-Type': 'application/json',
              },
              body: JSON.stringify({
                from: settings.sender_email || 'noreply@example.com',
                to: recipientEmail,
                cc: settings.cc_email || undefined,
                subject,
                html: body.replace(/\n/g, '<br>'),
              }),
            })
            
            if (emailResponse.ok) {
              emailStatus = 'sent'
            } else {
              const errorData = await emailResponse.json()
              emailStatus = 'failed'
              emailError = errorData.message || 'Email send failed'
            }
          } catch (e: any) {
            emailStatus = 'failed'
            emailError = e.message
          }
        } else {
          emailStatus = 'no_api_key'
        }
        
        // Log the reminder
        await supabase
          .from('reminder_logs')
          .insert({
            company_id: settings.company_id,
            reminder_id: reminder.id,
            ledger_entry_id: entry.id,
            client_id: entry.client_id,
            reminder_level: level,
            recipient_email: recipientEmail,
            subject,
            status: emailStatus,
            error_message: emailError
          })
        
        // Update ledger entry
        await supabase
          .from('customer_ledger')
          .update({
            last_reminder_date: today.toISOString().split('T')[0],
            reminder_count: level
          })
          .eq('id', entry.id)
        
        reminderResult.status = emailStatus
        reminderResult.reminder_id = reminder.id
        if (emailError) reminderResult.error = emailError
        results.push(reminderResult)
      }
    }
    
    return new Response(
      JSON.stringify({
        message: `Processed ${results.length} reminders`,
        sent: results.filter(r => r.status === 'sent').length,
        failed: results.filter(r => r.status === 'failed').length,
        dry_run: dryRun,
        results
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
    
  } catch (error: any) {
    console.error('Error in send-payment-reminders:', error)
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  }
})
