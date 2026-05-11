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
    const supabase = createClient(supabaseUrl, supabaseKey);

    const { company_id, month, year } = await req.json();
    if (!company_id || !month || !year) throw new Error('company_id, month, year required');

    // Get all employees for company
    const { data: employees, error: empErr } = await supabase
      .from('employees')
      .select('id, first_name, last_name, hourly_rate')
      .eq('company_id', company_id)
      .eq('is_active', true);

    if (empErr) throw empErr;
    if (!employees?.length) {
      return new Response(JSON.stringify({ success: true, message: 'No employees', summaries: 0 }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    const startDate = `${year}-${String(month).padStart(2, '0')}-01`;
    const endDate = new Date(year, month, 0).toISOString().split('T')[0]; // last day of month

    let created = 0;
    const errors: string[] = [];

    for (const emp of employees) {
      try {
        // Get daily work summaries for month
        const { data: summaries } = await supabase
          .from('daily_work_summary')
          .select('*')
          .eq('employee_id', emp.id)
          .gte('work_date', startDate)
          .lte('work_date', endDate);

        const totalHours = (summaries || [])
          .filter(s => s.status === 'presente' || s.status === 'lavoro')
          .reduce((sum, s) => sum + (s.total_hours || 0), 0);

        const overtimeHours = (summaries || [])
          .reduce((sum, s) => sum + (s.overtime_hours || 0), 0);

        const leaveDays = (summaries || [])
          .filter(s => s.status === 'ferie').length;

        const sickDays = (summaries || [])
          .filter(s => s.status === 'malattia').length;

        const permissionHours = (summaries || [])
          .filter(s => s.status === 'permesso')
          .reduce((sum, s) => sum + (s.total_hours || 0), 0);

        const hourlyRate = (emp as any).hourly_rate || 0;
        const grossAmount = Number(((totalHours + overtimeHours * 1.25) * hourlyRate).toFixed(2));

        // Upsert payroll summary
        const { error: upsertErr } = await supabase
          .from('payroll_summaries')
          .upsert({
            employee_id: emp.id,
            company_id,
            month,
            year,
            total_hours: Number(totalHours.toFixed(2)),
            overtime_hours: Number(overtimeHours.toFixed(2)),
            leave_days: leaveDays,
            sick_days: sickDays,
            permission_hours: Number(permissionHours.toFixed(2)),
            gross_amount: grossAmount,
            status: 'bozza',
          }, { onConflict: 'employee_id,month,year' });

        if (upsertErr) {
          errors.push(`${emp.first_name} ${emp.last_name}: ${upsertErr.message}`);
        } else {
          created++;
        }
      } catch (e: any) {
        errors.push(`${emp.first_name} ${emp.last_name}: ${e.message}`);
      }
    }

    return new Response(JSON.stringify({
      success: true,
      summaries_created: created,
      employees_processed: employees.length,
      errors: errors.length > 0 ? errors : undefined,
    }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });
  } catch (error: any) {
    console.error('[generate-payroll] Error:', error);
    return new Response(JSON.stringify({ success: false, error: error.message }), {
      status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });
  }
});
