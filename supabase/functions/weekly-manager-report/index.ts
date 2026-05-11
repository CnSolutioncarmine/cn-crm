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
    const resendKey = Deno.env.get('RESEND_API_KEY');
    const supabase = createClient(supabaseUrl, supabaseKey);

    const now = new Date();
    const weekAgo = new Date(now.getTime() - 7 * 86400000);
    const weekAgoStr = weekAgo.toISOString();

    // Get report recipient from app_settings
    const { data: emailSetting } = await supabase
      .from('app_settings')
      .select('value')
      .eq('key', 'weekly_report_email')
      .maybeSingle();

    const recipientEmail = emailSetting?.value;

    // 1. Tickets closed this week
    const { data: closedTickets, count: closedCount } = await supabase
      .from('tickets')
      .select('id, subject, priority, closed_at, assigned_to', { count: 'exact' })
      .in('status', ['chiuso', 'risolto'])
      .gte('closed_at', weekAgoStr);

    // 2. Tickets opened this week
    const { count: openedCount } = await supabase
      .from('tickets')
      .select('id', { count: 'exact' })
      .gte('created_at', weekAgoStr);

    // 3. Fleet stats
    const { data: fleetStats } = await supabase
      .from('vehicle_daily_stats')
      .select('daily_distance_km, estimated_fuel_cost')
      .gte('stat_date', weekAgo.toISOString().split('T')[0]);

    const totalKm = (fleetStats || []).reduce((s, f) => s + (f.daily_distance_km || 0), 0);
    const totalFuelCost = (fleetStats || []).reduce((s, f) => s + (f.estimated_fuel_cost || 0), 0);

    // 4. Fleet alerts
    const { count: alertCount } = await supabase
      .from('fleet_alerts')
      .select('id', { count: 'exact' })
      .gte('created_at', weekAgoStr)
      .eq('severity', 'critical');

    // 5. Revenue (invoices issued this week)
    const { data: weekInvoices } = await supabase
      .from('invoices')
      .select('total_amount')
      .gte('invoice_date', weekAgo.toISOString().split('T')[0]);

    const totalRevenue = (weekInvoices || []).reduce((s, i) => s + (i.total_amount || 0), 0);

    // 6. Contracts expiring in next 30 days
    const in30days = new Date(now.getTime() + 30 * 86400000).toISOString().split('T')[0];
    const { count: expiringContracts } = await supabase
      .from('contracts')
      .select('id', { count: 'exact' })
      .eq('status', 'attivo')
      .lte('end_date', in30days)
      .gte('end_date', now.toISOString().split('T')[0]);

    const formatCurrency = (n: number) => `€ ${n.toFixed(2).replace('.', ',')}`;
    const formatDate = (d: Date) => `${d.getDate().toString().padStart(2,'0')}/${(d.getMonth()+1).toString().padStart(2,'0')}/${d.getFullYear()}`;

    const htmlReport = `
<!DOCTYPE html>
<html><head><meta charset="utf-8"><style>
  body { font-family: Arial, sans-serif; margin: 0; padding: 20px; background: #f5f5f5; }
  .container { max-width: 600px; margin: 0 auto; background: white; border-radius: 12px; overflow: hidden; box-shadow: 0 2px 8px rgba(0,0,0,0.1); }
  .header { background: linear-gradient(135deg, #1e40af, #3b82f6); color: white; padding: 24px; text-align: center; }
  .header h1 { margin: 0; font-size: 22px; }
  .header p { margin: 8px 0 0; opacity: 0.9; }
  .content { padding: 24px; }
  .kpi-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-bottom: 24px; }
  .kpi { background: #f8fafc; border-radius: 8px; padding: 16px; text-align: center; }
  .kpi .value { font-size: 28px; font-weight: bold; color: #1e40af; }
  .kpi .label { font-size: 12px; color: #64748b; margin-top: 4px; }
  .section { margin-bottom: 20px; }
  .section h3 { color: #1e293b; margin-bottom: 8px; font-size: 16px; border-bottom: 2px solid #e2e8f0; padding-bottom: 8px; }
  .stat-row { display: flex; justify-content: space-between; padding: 8px 0; border-bottom: 1px solid #f1f5f9; }
  .alert { background: #fef2f2; border-left: 4px solid #ef4444; padding: 12px; border-radius: 4px; margin-top: 12px; }
  .footer { text-align: center; padding: 16px; color: #94a3b8; font-size: 12px; }
</style></head><body>
<div class="container">
  <div class="header">
    <h1>📊 Report Settimanale</h1>
    <p>${formatDate(weekAgo)} — ${formatDate(now)}</p>
  </div>
  <div class="content">
    <div class="kpi-grid">
      <div class="kpi"><div class="value">${closedCount || 0}</div><div class="label">Ticket Chiusi</div></div>
      <div class="kpi"><div class="value">${openedCount || 0}</div><div class="label">Ticket Aperti</div></div>
      <div class="kpi"><div class="value">${formatCurrency(totalRevenue)}</div><div class="label">Fatturato</div></div>
      <div class="kpi"><div class="value">${expiringContracts || 0}</div><div class="label">Contratti in Scadenza</div></div>
    </div>
    <div class="section">
      <h3>🚗 Flotta</h3>
      <div class="stat-row"><span>Km totali percorsi</span><strong>${totalKm.toFixed(0)} km</strong></div>
      <div class="stat-row"><span>Costo carburante stimato</span><strong>${formatCurrency(totalFuelCost)}</strong></div>
      <div class="stat-row"><span>Alert critici</span><strong>${alertCount || 0}</strong></div>
    </div>
    ${(expiringContracts || 0) > 0 ? `<div class="alert">⚠️ ${expiringContracts} contratti in scadenza nei prossimi 30 giorni</div>` : ''}
  </div>
  <div class="footer">Report generato automaticamente — CRM CN Solution</div>
</div>
</body></html>`;

    // Send via Resend if configured
    if (resendKey && recipientEmail) {
      const emailRes = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${resendKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          from: 'CRM <no-reply@cnsolution.it>',
          to: [recipientEmail],
          subject: `📊 Report Settimanale ${formatDate(weekAgo)} - ${formatDate(now)}`,
          html: htmlReport,
        }),
      });
      console.log(`Email sent: ${emailRes.status}`);
    }

    return new Response(JSON.stringify({
      success: true,
      report: {
        period: { from: weekAgo.toISOString(), to: now.toISOString() },
        tickets: { closed: closedCount || 0, opened: openedCount || 0 },
        fleet: { total_km: totalKm, fuel_cost: totalFuelCost, critical_alerts: alertCount || 0 },
        revenue: totalRevenue,
        expiring_contracts: expiringContracts || 0,
      },
      email_sent: !!(resendKey && recipientEmail),
      html: htmlReport,
    }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });
  } catch (error: any) {
    console.error('[weekly-manager-report] Error:', error);
    return new Response(JSON.stringify({ success: false, error: error.message }), {
      status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });
  }
});
