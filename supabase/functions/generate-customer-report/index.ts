import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

interface ReportRequest {
  clientId: string;
  month?: string; // YYYY-MM format, defaults to previous month
  sendEmail?: boolean;
}

interface MachineReport {
  id: string;
  brand: string;
  model: string;
  serialNumber: string;
  status: string;
  mpsData?: {
    tonerBlack?: number;
    tonerCyan?: number;
    tonerMagenta?: number;
    tonerYellow?: number;
    counterBw?: number;
    counterColor?: number;
  };
  ticketCount: number;
  lastTicketDate?: string;
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    const { clientId, month, sendEmail = false }: ReportRequest = await req.json();

    if (!clientId) {
      return new Response(
        JSON.stringify({ error: "clientId is required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Calculate report period
    const reportDate = month ? new Date(`${month}-01`) : new Date();
    if (!month) {
      reportDate.setMonth(reportDate.getMonth() - 1);
    }
    const periodStart = new Date(reportDate.getFullYear(), reportDate.getMonth(), 1);
    const periodEnd = new Date(reportDate.getFullYear(), reportDate.getMonth() + 1, 0);
    const periodStartStr = periodStart.toISOString().split('T')[0];
    const periodEndStr = periodEnd.toISOString().split('T')[0];

    // Get client info
    const { data: client, error: clientError } = await supabase
      .from("clients")
      .select("company_name, email, address, city, phone")
      .eq("id", clientId)
      .single();

    if (clientError || !client) {
      return new Response(
        JSON.stringify({ error: "Client not found" }),
        { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Get machines with MPS data
    const { data: machines } = await supabase
      .from("machines")
      .select("id, brand, model, serial_number, status")
      .eq("client_id", clientId);

    const machineReports: MachineReport[] = [];

    for (const machine of machines || []) {
      // Get latest MPS reading
      const { data: mpsReading } = await supabase
        .from("mps_readings")
        .select("*")
        .eq("machine_id", machine.id)
        .order("read_at", { ascending: false })
        .limit(1)
        .single();

      // Get ticket count for period
      const { count: ticketCount } = await supabase
        .from("tickets")
        .select("id", { count: "exact" })
        .eq("machine_id", machine.id)
        .gte("created_at", periodStartStr)
        .lte("created_at", periodEndStr);

      // Get last ticket date
      const { data: lastTicket } = await supabase
        .from("tickets")
        .select("created_at")
        .eq("machine_id", machine.id)
        .order("created_at", { ascending: false })
        .limit(1)
        .single();

      machineReports.push({
        id: machine.id,
        brand: machine.brand,
        model: machine.model,
        serialNumber: machine.serial_number,
        status: machine.status,
        mpsData: mpsReading ? {
          tonerBlack: mpsReading.toner_black,
          tonerCyan: mpsReading.toner_cyan,
          tonerMagenta: mpsReading.toner_magenta,
          tonerYellow: mpsReading.toner_yellow,
          counterBw: mpsReading.counter_bw,
          counterColor: mpsReading.counter_color,
        } : undefined,
        ticketCount: ticketCount || 0,
        lastTicketDate: lastTicket?.created_at,
      });
    }

    // Get contracts summary
    const { data: contracts } = await supabase
      .from("contracts")
      .select("id, contract_number, contract_type, status, end_date, monthly_fee")
      .eq("client_id", clientId)
      .eq("status", "active");

    // Get invoices for period
    const { data: invoices } = await supabase
      .from("invoices")
      .select("id, invoice_number, invoice_date, total_amount, status")
      .eq("client_id", clientId)
      .gte("invoice_date", periodStartStr)
      .lte("invoice_date", periodEndStr);

    // Get tickets for period
    const { data: tickets } = await supabase
      .from("tickets")
      .select("id, ticket_number, subject, status, priority, created_at, resolved_at")
      .eq("client_id", clientId)
      .gte("created_at", periodStartStr)
      .lte("created_at", periodEndStr);

    // Calculate summary stats
    const totalTickets = tickets?.length || 0;
    const resolvedTickets = tickets?.filter(t => t.status === "risolto" || t.status === "chiuso").length || 0;
    const avgResolutionTime = tickets?.filter(t => t.resolved_at)
      .reduce((sum, t) => {
        const created = new Date(t.created_at).getTime();
        const resolved = new Date(t.resolved_at!).getTime();
        return sum + (resolved - created) / (1000 * 60 * 60); // hours
      }, 0) / (resolvedTickets || 1);

    const totalInvoiceAmount = invoices?.reduce((sum, inv) => sum + inv.total_amount, 0) || 0;
    const machinesWithLowToner = machineReports.filter(m => 
      m.mpsData && (
        (m.mpsData.tonerBlack && m.mpsData.tonerBlack < 20) ||
        (m.mpsData.tonerCyan && m.mpsData.tonerCyan < 20) ||
        (m.mpsData.tonerMagenta && m.mpsData.tonerMagenta < 20) ||
        (m.mpsData.tonerYellow && m.mpsData.tonerYellow < 20)
      )
    );

    // Build report data
    const reportData = {
      generatedAt: new Date().toISOString(),
      period: {
        start: periodStartStr,
        end: periodEndStr,
        monthName: periodStart.toLocaleDateString("it-IT", { month: "long", year: "numeric" }),
      },
      client: {
        name: client.company_name,
        email: client.email,
        address: client.address,
        city: client.city,
        phone: client.phone,
      },
      summary: {
        totalMachines: machineReports.length,
        activeMachines: machineReports.filter(m => m.status === "installed").length,
        totalTickets,
        resolvedTickets,
        resolutionRate: totalTickets > 0 ? Math.round((resolvedTickets / totalTickets) * 100) : 100,
        avgResolutionTimeHours: Math.round(avgResolutionTime * 10) / 10,
        totalInvoiceAmount,
        machinesWithLowToner: machinesWithLowToner.length,
      },
      machines: machineReports,
      contracts: contracts || [],
      invoices: invoices || [],
      tickets: tickets || [],
      alerts: [
        ...machinesWithLowToner.map(m => ({
          type: "low_toner",
          message: `${m.brand} ${m.model} (${m.serialNumber}) - Toner in esaurimento`,
          severity: "warning",
        })),
        ...(contracts || [])
          .filter(c => {
            const endDate = new Date(c.end_date);
            const daysUntilExpiry = Math.ceil((endDate.getTime() - Date.now()) / (1000 * 60 * 60 * 24));
            return daysUntilExpiry <= 60 && daysUntilExpiry > 0;
          })
          .map(c => ({
            type: "contract_expiring",
            message: `Contratto ${c.contract_number} in scadenza`,
            severity: "info",
          })),
      ],
    };

    // If email requested, send via Resend
    if (sendEmail && client.email) {
      const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY");
      if (RESEND_API_KEY) {
        try {
          await fetch("https://api.resend.com/emails", {
            method: "POST",
            headers: {
              "Authorization": `Bearer ${RESEND_API_KEY}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              from: "CN Solution <no-reply@cnsolution.it>",
              to: [client.email],
              subject: `Report Mensile Parco Macchine - ${reportData.period.monthName}`,
              html: generateEmailHTML(reportData),
            }),
          });
        } catch (emailError) {
          console.error("Error sending email:", emailError);
        }
      }
    }

    return new Response(
      JSON.stringify(reportData),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("Error generating report:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});

function generateEmailHTML(report: any): string {
  return `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <style>
        body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
        .header { background: #1e40af; color: white; padding: 20px; text-align: center; }
        .content { padding: 20px; max-width: 600px; margin: 0 auto; }
        .stats { display: flex; flex-wrap: wrap; gap: 10px; margin: 20px 0; }
        .stat { background: #f3f4f6; padding: 15px; border-radius: 8px; flex: 1; min-width: 120px; text-align: center; }
        .stat-value { font-size: 24px; font-weight: bold; color: #1e40af; }
        .stat-label { font-size: 12px; color: #6b7280; }
        .alert { padding: 10px; border-radius: 6px; margin: 5px 0; }
        .alert-warning { background: #fef3c7; border-left: 4px solid #f59e0b; }
        .alert-info { background: #dbeafe; border-left: 4px solid #3b82f6; }
        .footer { background: #f3f4f6; padding: 15px; text-align: center; font-size: 12px; color: #6b7280; }
      </style>
    </head>
    <body>
      <div class="header">
        <h1>📊 Report Mensile</h1>
        <p>${report.period.monthName}</p>
      </div>
      <div class="content">
        <p>Gentile ${report.client.name},</p>
        <p>Ecco il riepilogo mensile del vostro parco macchine.</p>
        
        <div class="stats">
          <div class="stat">
            <div class="stat-value">${report.summary.totalMachines}</div>
            <div class="stat-label">Macchine</div>
          </div>
          <div class="stat">
            <div class="stat-value">${report.summary.totalTickets}</div>
            <div class="stat-label">Ticket</div>
          </div>
          <div class="stat">
            <div class="stat-value">${report.summary.resolutionRate}%</div>
            <div class="stat-label">Risoluzione</div>
          </div>
          <div class="stat">
            <div class="stat-value">€${report.summary.totalInvoiceAmount.toFixed(0)}</div>
            <div class="stat-label">Fatturato</div>
          </div>
        </div>
        
        ${report.alerts.length > 0 ? `
          <h3>⚠️ Avvisi</h3>
          ${report.alerts.map((a: any) => `
            <div class="alert alert-${a.severity}">${a.message}</div>
          `).join('')}
        ` : ''}
        
        <p style="margin-top: 20px;">Per maggiori dettagli, accedi al <a href="https://crmcnsolution.lovable.app/cliente">Portale Clienti</a>.</p>
      </div>
      <div class="footer">
        CN Solution S.r.l. - Assistenza e Servizi IT
      </div>
    </body>
    </html>
  `;
}
