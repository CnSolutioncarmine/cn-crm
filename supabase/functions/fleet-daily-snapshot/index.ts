import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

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

    const verizonUsername = Deno.env.get('VERIZON_USERNAME')!;
    const verizonPassword = Deno.env.get('VERIZON_PASSWORD')!;
    const verizonAppId = Deno.env.get('VERIZON_APP_ID')!;

    // 1. Get token
    const credentials = btoa(`${verizonUsername}:${verizonPassword}`);
    const tokenRes = await fetch('https://fim.api.eu.fleetmatics.com/token', {
      headers: { 'Authorization': `Basic ${credentials}` },
    });
    if (!tokenRes.ok) throw new Error(`Token failed: ${tokenRes.status}`);
    const token = (await tokenRes.text()).replace(/"/g, '').trim();
    const authHeader = `Atmosphere atmosphere_app_id=${verizonAppId}, Bearer ${token}`;

    // 2. Get all mappings
    const { data: mappings, error: mErr } = await supabase
      .from('verizon_vehicle_mappings')
      .select('*, vehicle:company_vehicles(id, license_plate, km_cost, avg_consumption_km_per_liter, fuel_cost_per_liter, current_km, next_service_km)');
    if (mErr) throw mErr;
    if (!mappings || mappings.length === 0) {
      return new Response(JSON.stringify({ success: true, message: 'No mappings found' }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const BASE_URL = 'https://fim.api.eu.fleetmatics.com/rad/v1';
    const today = new Date().toISOString().split('T')[0];
    const stats: any[] = [];
    const alerts: any[] = [];

    // 3. Fetch location + status for each vehicle
    for (const mapping of mappings) {
      if (!mapping.vehicle_id || !mapping.vehicle) continue;
      const vn = mapping.verizon_vehicle_number;

      try {
        const [locRes, statusRes] = await Promise.all([
          fetch(`${BASE_URL}/vehicles/${encodeURIComponent(vn)}/location`, {
            headers: { 'Authorization': authHeader, 'Accept': 'application/json' },
          }),
          fetch(`${BASE_URL}/vehicles/${encodeURIComponent(vn)}/status`, {
            headers: { 'Authorization': authHeader, 'Accept': 'application/json' },
          }),
        ]);

        const locData = locRes.ok ? await locRes.json() : null;
        const statusData = statusRes.ok ? await statusRes.json() : null;

        const odometer = statusData?.CurrentOdometer ?? null;
        const engineMin = statusData?.EngineMinutes ?? null;
        const idleMin = statusData?.IdleTime ?? null;
        const deltaDistance = locData?.DeltaDistance ?? null;
        const vehicle = mapping.vehicle;

        // Calculate fuel cost
        let fuelCost: number | null = null;
        const crmKm = vehicle.current_km ?? 0;
        const deltaKm = odometer != null ? Math.max(0, odometer - crmKm) : null;

        if (deltaKm != null && deltaKm > 0) {
          if (vehicle.km_cost) {
            fuelCost = deltaKm * vehicle.km_cost;
          } else if (vehicle.avg_consumption_km_per_liter && vehicle.fuel_cost_per_liter) {
            const liters = deltaKm / vehicle.avg_consumption_km_per_liter;
            fuelCost = liters * vehicle.fuel_cost_per_liter;
          }
        }

        stats.push({
          company_id: mapping.company_id,
          vehicle_id: mapping.vehicle_id,
          stat_date: today,
          odometer_km: odometer,
          daily_distance_km: deltaDistance,
          engine_minutes: engineMin,
          idle_minutes: idleMin,
          estimated_fuel_cost: fuelCost ? Number(fuelCost.toFixed(2)) : null,
          verizon_vehicle_number: vn,
        });

        // Check for idle engine > 30 min alert
        if (idleMin != null && idleMin > 30) {
          alerts.push({
            company_id: mapping.company_id,
            vehicle_id: mapping.vehicle_id,
            alert_type: 'idle_engine',
            title: `Motore al minimo: ${vehicle.license_plate}`,
            message: `Fermo a motore acceso da ${idleMin} minuti`,
            severity: idleMin > 60 ? 'critical' : 'warning',
            metadata: { idle_minutes: idleMin, date: today },
          });
        }

        // Check anomalous daily km (> 500 km in a day)
        if (deltaDistance != null && deltaDistance > 500) {
          alerts.push({
            company_id: mapping.company_id,
            vehicle_id: mapping.vehicle_id,
            alert_type: 'anomalous_km',
            title: `Km anomali: ${vehicle.license_plate}`,
            message: `${deltaDistance.toFixed(0)} km percorsi oggi, possibile anomalia`,
            severity: 'warning',
            metadata: { daily_km: deltaDistance, date: today },
          });
        }

        // Predictive maintenance: check if next_service_km is approaching
        if (vehicle.next_service_km && odometer) {
          const kmToService = vehicle.next_service_km - odometer;
          if (kmToService <= 0) {
            alerts.push({
              company_id: mapping.company_id,
              vehicle_id: mapping.vehicle_id,
              alert_type: 'maintenance_overdue',
              title: `Manutenzione scaduta: ${vehicle.license_plate}`,
              message: `Superato il tagliando di ${Math.abs(kmToService).toFixed(0)} km`,
              severity: 'critical',
              metadata: { km_overdue: Math.abs(kmToService), date: today },
            });
          } else if (kmToService <= 2000) {
            alerts.push({
              company_id: mapping.company_id,
              vehicle_id: mapping.vehicle_id,
              alert_type: 'maintenance_due',
              title: `Manutenzione imminente: ${vehicle.license_plate}`,
              message: `Mancano ${kmToService.toFixed(0)} km al prossimo tagliando`,
              severity: 'warning',
              metadata: { km_remaining: kmToService, date: today },
            });
          }
        }

        // Update cached location in mapping
        if (locData) {
          await supabase
            .from('verizon_vehicle_mappings')
            .update({
              last_lat: locData.Latitude,
              last_lon: locData.Longitude,
              last_speed: locData.Speed,
              last_heading: locData.Heading,
              last_address: typeof locData.Address === 'string' ? locData.Address : JSON.stringify(locData.Address),
              last_sync_at: new Date().toISOString(),
            })
            .eq('id', mapping.id);
        }
      } catch (e) {
        console.error(`Error fetching data for ${vn}:`, e);
      }
    }

    // 4. Upsert daily stats
    if (stats.length > 0) {
      const { error: upsertErr } = await supabase
        .from('vehicle_daily_stats')
        .upsert(stats, { onConflict: 'vehicle_id,stat_date' });
      if (upsertErr) console.error('Stats upsert error:', upsertErr);
    }

    // 5. Insert alerts (avoid duplicates for today)
    if (alerts.length > 0) {
      for (const alert of alerts) {
        // Check if similar alert already exists today
        const { data: existing } = await supabase
          .from('fleet_alerts')
          .select('id')
          .eq('vehicle_id', alert.vehicle_id)
          .eq('alert_type', alert.alert_type)
          .gte('created_at', today + 'T00:00:00')
          .limit(1);

        if (!existing || existing.length === 0) {
          await supabase.from('fleet_alerts').insert([alert]);
        }
      }
    }

    // 6. Send push + email for critical alerts
    const criticalAlerts = alerts.filter(a => a.severity === 'critical');
    if (criticalAlerts.length > 0) {
      // Get notification email and admin users
      const { data: emailSetting } = await supabase
        .from('app_settings')
        .select('value')
        .eq('key', 'fleet_alert_email')
        .maybeSingle();

      if (emailSetting?.value) {
        const alertSummary = criticalAlerts
          .map(a => `⚠️ ${a.title}: ${a.message}`)
          .join('\n');
        console.log(`Would send email to ${emailSetting.value}:\n${alertSummary}`);
      }

      // Send web push to all admin users
      const { data: adminUsers } = await supabase
        .from('user_roles')
        .select('user_id')
        .eq('role', 'admin');

      if (adminUsers?.length) {
        const adminIds = adminUsers.map(u => u.user_id);
        try {
          await fetch(`${supabaseUrl}/functions/v1/send-push-notification`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'Authorization': `Bearer ${supabaseKey}`,
            },
            body: JSON.stringify({
              userIds: adminIds,
              title: `🚗 ${criticalAlerts.length} Alert Critici Flotta`,
              body: criticalAlerts.map(a => a.title).join(', '),
              tag: 'fleet-critical',
              data: { url: '/automezzi' },
            }),
          });
        } catch (pushErr) {
          console.error('Push notification failed:', pushErr);
        }
      }
    }

    return new Response(JSON.stringify({
      success: true,
      stats_saved: stats.length,
      alerts_created: alerts.length,
      critical_alerts: criticalAlerts.length,
    }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (error) {
    console.error('Fleet daily snapshot error:', error);
    return new Response(JSON.stringify({ success: false, error: error.message }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
