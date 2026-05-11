import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

// Server-side MPS message translation (subset of src/lib/mpsAlertCodes.ts)
const mpsTextTranslations: Record<string, string> = {
  "ready": "Pronta", "idle": "Inattiva", "printing": "In stampa",
  "warming up": "In riscaldamento", "power save": "Risparmio energetico",
  "sleep": "In sospensione", "offline": "Non in linea", "online": "In linea",
  "busy": "Occupata", "stopped": "Ferma", "error": "Errore",
  "jam": "Inceppamento carta", "paper jam": "Inceppamento carta",
  "cover open": "Coperchio aperto", "door open": "Sportello aperto",
  "toner empty": "Toner esaurito", "toner low": "Toner in esaurimento",
  "paper empty": "Carta esaurita", "replace toner": "Sostituire toner",
  "replace drum": "Sostituire tamburo", "maintenance required": "Manutenzione necessaria",
  "service required": "Assistenza necessaria", "fatal error": "Errore critico",
  "waste toner full": "Vaschetta recupero toner piena",
  "drum life over": "Tamburo esaurito", "fuser life over": "Fusore esaurito",
};

function translateMPSMessageServer(message: string | null | undefined): string {
  if (!message) return "";
  const trimmed = message.trim();
  if (!trimmed) return "";
  const lower = trimmed.toLowerCase();
  return mpsTextTranslations[lower] || trimmed;
}

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

interface AlertConfig {
  id: string;
  alert_type: string;
  threshold: number;
  severity: string;
  notify_email: boolean;
  notify_app: boolean;
  auto_create_ticket: boolean;
  auto_create_order: boolean;
  recipients: string[];
  enabled: boolean;
  company_id: string;
}

interface DeviceCache {
  id: string;
  device_id: string;
  serial_number: string;
  model: string;
  brand: string;
  customer_name: string;
  office_description: string;
  is_offline: boolean;
  toner_black: number | null;
  toner_cyan: number | null;
  toner_magenta: number | null;
  toner_yellow: number | null;
  last_error_message: string | null;
  device_status: string | null;
  machine_id: string | null;
  company_id: string;
}

serve(async (req) => {
  // Handle CORS preflight
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    const { company_id } = await req.json();

    if (!company_id) {
      return new Response(
        JSON.stringify({ success: false, error: "company_id is required" }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 400 }
      );
    }

    console.log(`[mps-check-alerts] Starting alert check for company: ${company_id}`);

    // Fetch alert configurations
    const { data: alertConfigs, error: configError } = await supabase
      .from("mps_alerts_config")
      .select("*")
      .eq("company_id", company_id)
      .eq("enabled", true);

    if (configError) {
      console.error("[mps-check-alerts] Error fetching alert configs:", configError);
      throw configError;
    }

    if (!alertConfigs || alertConfigs.length === 0) {
      console.log("[mps-check-alerts] No alert configurations found");
      return new Response(
        JSON.stringify({ success: true, message: "No alert configurations", alerts_created: 0 }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Fetch all devices from cache
    const { data: devices, error: devicesError } = await supabase
      .from("mps_device_cache")
      .select("*")
      .eq("company_id", company_id);

    if (devicesError) {
      console.error("[mps-check-alerts] Error fetching devices:", devicesError);
      throw devicesError;
    }

    console.log(`[mps-check-alerts] Found ${devices?.length || 0} devices to check`);

    const alertsToCreate: {
      alert_type: string;
      device_id: string;
      machine_id: string | null;
      message: string;
      severity: string;
      device_name: string;
      company_id: string;
    }[] = [];
    const ordersToCreate: {
      device_cache_id: string;
      machine_id: string | null;
      client_id: string | null;
      supply_type: string;
      supply_level: number;
      priority: string;
      auto_generated: boolean;
      company_id: string;
    }[] = [];

    // Check each device against each alert configuration
    for (const device of devices || []) {
      for (const config of alertConfigs as AlertConfig[]) {
        const alerts = checkDeviceForAlerts(device, config);
        alertsToCreate.push(...alerts.map(a => ({ ...a, company_id })));

        // Check for auto-order creation
        if (config.auto_create_order && config.alert_type === "toner_critical") {
          const orders = checkDeviceForAutoOrder(device, config, company_id);
          ordersToCreate.push(...orders);
        }
      }
    }

    // Filter out duplicate alerts (same device + alert_type within last 24 hours)
    const { data: recentAlerts } = await supabase
      .from("mps_alert_log")
      .select("device_id, alert_type")
      .eq("company_id", company_id)
      .gte("created_at", new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString());

    const recentAlertKeys = new Set(
      (recentAlerts || []).map(a => `${a.device_id}:${a.alert_type}`)
    );

    const newAlerts = alertsToCreate.filter(
      a => !recentAlertKeys.has(`${a.device_id}:${a.alert_type}`)
    );

    console.log(`[mps-check-alerts] Creating ${newAlerts.length} new alerts (filtered from ${alertsToCreate.length})`);

    // Insert new alerts
    if (newAlerts.length > 0) {
      const { error: insertError } = await supabase
        .from("mps_alert_log")
        .insert(newAlerts);

      if (insertError) {
        console.error("[mps-check-alerts] Error inserting alerts:", insertError);
        throw insertError;
      }
    }

    // Filter out duplicate orders (same device + supply_type pending)
    const { data: pendingOrders } = await supabase
      .from("toner_orders")
      .select("device_cache_id, supply_type")
      .eq("company_id", company_id)
      .in("status", ["pending", "approved", "ordered"]);

    const pendingOrderKeys = new Set(
      (pendingOrders || []).map(o => `${o.device_cache_id}:${o.supply_type}`)
    );

    const newOrders = ordersToCreate.filter(
      o => !pendingOrderKeys.has(`${o.device_cache_id}:${o.supply_type}`)
    );

    console.log(`[mps-check-alerts] Creating ${newOrders.length} new toner orders (filtered from ${ordersToCreate.length})`);

    // Insert new orders
    if (newOrders.length > 0) {
      const { error: orderError } = await supabase
        .from("toner_orders")
        .insert(newOrders);

      if (orderError) {
        console.error("[mps-check-alerts] Error inserting orders:", orderError);
        throw orderError;
      }
    }

    // Send web push for critical alerts
    const criticalMPSAlerts = newAlerts.filter(a => a.severity === 'critical' || a.severity === 'high');
    if (criticalMPSAlerts.length > 0) {
      const { data: adminUsers } = await supabase
        .from('user_roles')
        .select('user_id')
        .eq('role', 'admin');

      if (adminUsers?.length) {
        try {
          await fetch(`${supabaseUrl}/functions/v1/send-push-notification`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'Authorization': `Bearer ${supabaseKey}`,
            },
            body: JSON.stringify({
              userIds: adminUsers.map(u => u.user_id),
              title: `🖨️ ${criticalMPSAlerts.length} Alert MPS Critici`,
              body: criticalMPSAlerts.map(a => a.message).slice(0, 3).join('; '),
              tag: 'mps-critical',
              data: { url: '/mps-monitor' },
            }),
          });
        } catch (pushErr) {
          console.error('Push notification failed:', pushErr);
        }
      }
    }

    return new Response(
      JSON.stringify({
        success: true,
        alerts_created: newAlerts.length,
        orders_created: newOrders.length,
        devices_checked: devices?.length || 0,
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error: unknown) {
    console.error("[mps-check-alerts] Error:", error);
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    return new Response(
      JSON.stringify({ success: false, error: errorMessage }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 500 }
    );
  }
});

function checkDeviceForAlerts(device: DeviceCache, config: AlertConfig): {
  alert_type: string;
  device_id: string;
  machine_id: string | null;
  message: string;
  severity: string;
  device_name: string;
}[] {
  const alerts: {
    alert_type: string;
    device_id: string;
    machine_id: string | null;
    message: string;
    severity: string;
    device_name: string;
  }[] = [];
  const deviceName = `${device.model || ""} - ${device.serial_number}`;

  switch (config.alert_type) {
    case "device_offline":
      if (device.is_offline) {
        alerts.push({
          alert_type: "device_offline",
          device_id: device.device_id,
          machine_id: device.machine_id,
          message: `Dispositivo offline: ${deviceName}`,
          severity: config.severity,
          device_name: deviceName,
        });
      }
      break;

    case "toner_critical":
      const tonerLevels = [
        { type: "toner_black", level: device.toner_black, name: "Nero" },
        { type: "toner_cyan", level: device.toner_cyan, name: "Ciano" },
        { type: "toner_magenta", level: device.toner_magenta, name: "Magenta" },
        { type: "toner_yellow", level: device.toner_yellow, name: "Giallo" },
      ];

      for (const toner of tonerLevels) {
        if (toner.level !== null && toner.level <= config.threshold) {
          alerts.push({
            alert_type: "toner_critical",
            device_id: device.device_id,
            machine_id: device.machine_id,
            message: `Toner ${toner.name} al ${toner.level}% su ${deviceName}`,
            severity: toner.level <= 5 ? "critical" : config.severity,
            device_name: deviceName,
          });
        }
      }
      break;

    case "device_error":
      if (device.last_error_message) {
        const translatedError = translateMPSMessageServer(device.last_error_message);
        alerts.push({
          alert_type: "device_error",
          device_id: device.device_id,
          machine_id: device.machine_id,
          message: `Errore su ${deviceName}: ${translatedError}`,
          severity: config.severity,
          device_name: deviceName,
        });
      }
      break;

    case "counter_anomaly":
      // This would need historical data to detect anomalies
      // For now, we skip this type
      break;
  }

  return alerts;
}

function checkDeviceForAutoOrder(
  device: DeviceCache,
  config: AlertConfig,
  companyId: string
): {
  device_cache_id: string;
  machine_id: string | null;
  client_id: string | null;
  supply_type: string;
  supply_level: number;
  priority: string;
  auto_generated: boolean;
  company_id: string;
}[] {
  const orders: {
    device_cache_id: string;
    machine_id: string | null;
    client_id: string | null;
    supply_type: string;
    supply_level: number;
    priority: string;
    auto_generated: boolean;
    company_id: string;
  }[] = [];

  const tonerLevels = [
    { type: "toner_black", level: device.toner_black },
    { type: "toner_cyan", level: device.toner_cyan },
    { type: "toner_magenta", level: device.toner_magenta },
    { type: "toner_yellow", level: device.toner_yellow },
  ];

  for (const toner of tonerLevels) {
    if (toner.level !== null && toner.level <= config.threshold) {
      let priority = "normal";
      if (toner.level <= 5) priority = "critical";
      else if (toner.level <= 10) priority = "high";
      else if (toner.level <= 15) priority = "normal";
      else priority = "low";

      orders.push({
        device_cache_id: device.id,
        machine_id: device.machine_id,
        client_id: null, // Will be linked via machine_id
        supply_type: toner.type,
        supply_level: toner.level,
        priority,
        auto_generated: true,
        company_id: companyId,
      });
    }
  }

  return orders;
}
