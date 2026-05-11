// Esegue le azioni di scrittura confermate dall'utente
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "";
const ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY") ?? "";

function userClient(authHeader: string | null) {
  return createClient(SUPABASE_URL, ANON_KEY, {
    global: { headers: { Authorization: authHeader ?? "" } },
  });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(JSON.stringify({ error: "Autenticazione richiesta" }), {
        status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supa = userClient(authHeader);
    const { data: userData } = await supa.auth.getUser();
    const userId = userData?.user?.id;
    if (!userId) {
      return new Response(JSON.stringify({ error: "Utente non valido" }), {
        status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { action_type, payload, conversation_id } = await req.json();
    if (!action_type) {
      return new Response(JSON.stringify({ error: "action_type richiesto" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Recupera company_id dell'utente per insert obbligatorie
    let companyId: string | null = null;
    if (payload?.client_id) {
      const { data: client } = await supa.from("clients").select("company_id").eq("id", payload.client_id).maybeSingle();
      companyId = client?.company_id ?? null;
    }
    if (!companyId) {
      const { data: anyClient } = await supa.from("clients").select("company_id").limit(1).maybeSingle();
      companyId = anyClient?.company_id ?? null;
    }

    let resultEntity: any = null;
    let entityId: string | null = null;

    if (action_type === "draft_quote") {
      const isRental = payload.quote_type !== "sales";
      const tableName = isRental ? "rental_quotes" : "sales_quotes";
      const insert: any = {
        client_id: payload.client_id ?? null,
        client_name: payload.client_name ?? null,
        brand: payload.brand ?? null,
        model: payload.model ?? null,
        notes: payload.notes ?? `Bozza generata da Jarvis`,
        status: "draft",
        company_id: companyId,
      };
      if (isRental) {
        insert.monthly_fee = payload.monthly_fee ?? 0;
        insert.duration_months = payload.duration_months ?? 60;
        insert.included_copies_bw = payload.included_copies_bw ?? 0;
        insert.included_copies_color = payload.included_copies_color ?? 0;
        insert.copy_cost_bw = payload.copy_cost_bw ?? 0;
        insert.copy_cost_color = payload.copy_cost_color ?? 0;
      } else {
        insert.list_price = payload.list_price ?? 0;
        insert.final_price = payload.list_price ?? 0;
      }
      const { data, error } = await supa.from(tableName).insert(insert).select("id").maybeSingle();
      if (error) throw error;
      resultEntity = data;
      entityId = data?.id ?? null;
    } else if (action_type === "draft_email") {
      if (!payload.client_id) throw new Error("client_id richiesto per salvare la bozza email");
      const { data, error } = await supa.from("client_interactions").insert({
        client_id: payload.client_id,
        interaction_type: "email",
        subject: payload.subject,
        description: payload.body,
        company_id: companyId,
        user_id: userId,
      }).select("id").maybeSingle();
      if (error) throw error;
      resultEntity = data;
      entityId = data?.id ?? null;
    } else if (action_type === "create_followup_task") {
      if (!payload.client_id) throw new Error("client_id richiesto per creare un follow-up");
      const { data, error } = await supa.from("client_interactions").insert({
        client_id: payload.client_id,
        interaction_type: payload.category === "tecnico" ? "task_tech" : "task_followup",
        subject: payload.title,
        description: payload.notes ?? null,
        scheduled_at: payload.due_date ?? null,
        company_id: companyId,
        user_id: userId,
      }).select("id").maybeSingle();
      if (error) throw error;
      resultEntity = data;
      entityId = data?.id ?? null;
    } else if (action_type === "start_cura_checklist") {
      // Salva come ticket nota / interazione perché non esiste ancora una tabella dedicata
      const items = [
        { phase: "Controllo", items: ["Verifica stato fisico", "Lettura contatori", "Stato consumabili"] },
        { phase: "Utilizzo", items: ["Formazione utente", "Configurazione driver", "Setup cartelle scansione"] },
        { phase: "Riparazione", items: ["Diagnostica errori", "Sostituzione parti usurate", "Pulizia interna"] },
        { phase: "Assistenza", items: ["Stampe di prova", "Scatti prova", "Firma cliente"] },
      ];
      if (!payload.client_id) throw new Error("client_id richiesto per avviare una checklist CURA");
      const { data, error } = await supa.from("client_interactions").insert({
        client_id: payload.client_id,
        interaction_type: "checklist_cura",
        subject: `Checklist CURA${payload.focus ? ` – ${payload.focus}` : ""}`,
        description: JSON.stringify({ items, machine_id: payload.machine_id, ticket_id: payload.ticket_id }),
        company_id: companyId,
        user_id: userId,
      }).select("id").maybeSingle();
      if (error) throw error;
      resultEntity = { ...data, items };
      entityId = data?.id ?? null;
    } else if (action_type === "send_email") {
      const RESEND = Deno.env.get("RESEND_API_KEY") ?? "";
      if (!RESEND) throw new Error("RESEND_API_KEY non configurata");
      if (!payload.to || !payload.subject || !payload.body_html) throw new Error("Campi to/subject/body_html obbligatori");
      const r = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${RESEND}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          from: "Jarvis <noreply@cnsolution.it>",
          to: [payload.to],
          subject: payload.subject,
          html: payload.body_html,
        }),
      });
      if (!r.ok) throw new Error(`Resend ${r.status}: ${(await r.text()).slice(0, 200)}`);
      const j = await r.json();
      // Traccia anche come interazione
      if (payload.client_id) {
        await supa.from("client_interactions").insert({
          client_id: payload.client_id, interaction_type: "email",
          subject: payload.subject, description: payload.body_html.slice(0, 4000),
          company_id: companyId, user_id: userId,
        });
      }
      resultEntity = { resend_id: j.id };
      entityId = j.id ?? null;
    } else if (action_type === "create_ticket") {
      if (!payload.client_id || !payload.subject) throw new Error("client_id e subject obbligatori");
      const priorityMap: Record<string, string> = { bassa: "low", media: "medium", alta: "high", urgente: "urgent" };
      const { data, error } = await supa.from("tickets").insert({
        client_id: payload.client_id,
        machine_id: payload.machine_id ?? null,
        subject: payload.subject,
        description: payload.description ?? "Creato da Jarvis",
        priority: priorityMap[payload.priority] ?? "medium",
        ticket_type: payload.ticket_type ?? "intervention",
        status: "open",
        company_id: companyId,
        created_by: userId,
        opened_at: new Date().toISOString(),
      }).select("id, ticket_number").maybeSingle();
      if (error) throw error;
      resultEntity = data;
      entityId = data?.id ?? null;
    } else if (action_type === "book_intervention") {
      if (!payload.ticket_id || !payload.scheduled_at) throw new Error("ticket_id e scheduled_at obbligatori");
      // Assegna tecnico se passato
      if (payload.technician_id) {
        await supa.from("ticket_assignments").insert({
          ticket_id: payload.ticket_id,
          employee_id: payload.technician_id,
          role: "technician",
        } as any);
      }
      // Registra programmazione come nota su client_interactions tramite ticket
      const { data: tk } = await supa.from("tickets").select("client_id, company_id").eq("id", payload.ticket_id).maybeSingle();
      const { data, error } = await supa.from("client_interactions").insert({
        client_id: tk?.client_id ?? payload.client_id ?? null,
        interaction_type: "intervention_scheduled",
        subject: `Intervento programmato per ${new Date(payload.scheduled_at).toLocaleString("it-IT")}`,
        description: JSON.stringify({ ticket_id: payload.ticket_id, technician_id: payload.technician_id, duration_minutes: payload.duration_minutes, notes: payload.notes }),
        scheduled_at: payload.scheduled_at,
        company_id: tk?.company_id ?? companyId,
        user_id: userId,
      }).select("id").maybeSingle();
      if (error) throw error;
      resultEntity = data;
      entityId = data?.id ?? null;
    } else if (action_type === "discharge_carnet_hours") {
      if (!payload.client_id || !payload.hours) throw new Error("client_id e hours obbligatori");
      // Inseriamo come interaction tracker; la logica reale di scarico carnet vive nel ticket_labor
      const { data, error } = await supa.from("client_interactions").insert({
        client_id: payload.client_id,
        interaction_type: "carnet_discharge",
        subject: `Scarico ${payload.hours}h carnet`,
        description: JSON.stringify({ ticket_id: payload.ticket_id, hours: payload.hours, description: payload.description }),
        company_id: companyId, user_id: userId,
      }).select("id").maybeSingle();
      if (error) throw error;
      resultEntity = data;
      entityId = data?.id ?? null;
    } else if (action_type === "schedule_followup") {
      if (!payload.remind_at || !payload.message) throw new Error("remind_at e message obbligatori");
      const { data, error } = await supa.from("client_interactions").insert({
        client_id: payload.client_id ?? null,
        interaction_type: "followup_reminder",
        subject: payload.message.slice(0, 200),
        description: JSON.stringify({ channel: payload.channel ?? "in_app", message: payload.message }),
        scheduled_at: payload.remind_at,
        company_id: companyId, user_id: userId,
      }).select("id").maybeSingle();
      if (error) throw error;
      resultEntity = data;
      entityId = data?.id ?? null;
    } else if (action_type === "update_ticket_status") {
      if (!payload.ticket_id || !payload.status) throw new Error("ticket_id e status obbligatori");
      const allowed = ["aperto", "assegnato", "in_lavorazione", "in_attesa_ricambi", "risolto", "chiuso"];
      if (!allowed.includes(payload.status)) throw new Error("Stato non valido");
      const patch: any = { status: payload.status };
      if (payload.status === "chiuso") patch.closed_at = new Date().toISOString();
      const { data, error } = await supa.from("tickets").update(patch).eq("id", payload.ticket_id).select("id, ticket_number, status").maybeSingle();
      if (error) throw error;
      // Optional: log motivation as a ticket note (internal)
      if (payload.reason && data) {
        const { data: tk } = await supa.from("tickets").select("company_id").eq("id", payload.ticket_id).maybeSingle();
        if (tk?.company_id) {
          await supa.from("ticket_notes").insert({
            ticket_id: payload.ticket_id,
            company_id: tk.company_id,
            user_id: userId,
            note_text: `[Cambio stato → ${payload.status}] ${payload.reason}`,
            is_internal: true,
            show_on_open: false,
          });
        }
      }
      resultEntity = data;
      entityId = data?.id ?? null;
    } else if (action_type === "add_ticket_note") {
      if (!payload.ticket_id || !payload.note_text) throw new Error("ticket_id e note_text obbligatori");
      const { data: tk } = await supa.from("tickets").select("company_id").eq("id", payload.ticket_id).maybeSingle();
      if (!tk?.company_id) throw new Error("Ticket non trovato");
      const { data, error } = await supa.from("ticket_notes").insert({
        ticket_id: payload.ticket_id,
        company_id: tk.company_id,
        user_id: userId,
        note_text: payload.note_text,
        is_internal: payload.is_internal ?? true,
        show_on_open: payload.show_on_open ?? false,
      }).select("id").maybeSingle();
      if (error) throw error;
      resultEntity = data;
      entityId = data?.id ?? null;
    } else if (action_type === "attach_file_to_ticket") {
      if (!payload.ticket_id || !payload.file_name || !payload.file_url) {
        throw new Error("ticket_id, file_name e file_url obbligatori");
      }
      const { data, error } = await supa.from("ticket_attachments").insert({
        ticket_id: payload.ticket_id,
        file_name: payload.file_name,
        file_url: payload.file_url,
        file_type: payload.file_type ?? null,
        file_size: payload.file_size ?? null,
        uploaded_by_customer: false,
        attachment_category: "general",
      }).select("id").maybeSingle();
      if (error) throw error;
      resultEntity = data;
      entityId = data?.id ?? null;
    } else {
      return new Response(JSON.stringify({ error: `action_type sconosciuto: ${action_type}` }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Audit log
    await supa.from("jarvis_action_log").insert({
      user_id: userId,
      conversation_id: conversation_id ?? null,
      action_type,
      payload,
      status: "executed",
      executed_entity_id: entityId,
      result: resultEntity,
    });

    return new Response(JSON.stringify({ success: true, entity: resultEntity, entity_id: entityId }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("jarvis-execute-action error", e);
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : "Errore" }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
