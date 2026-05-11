import { supabase } from "@/integrations/supabase/client";

/**
 * Centralized helper for LOG closure operations.
 * Ensures consistent behavior across all closure paths:
 * - RTCloseTicketWizard (Responsabile Tecnico)
 * - useInterventionSession (Tecnico mobile)
 * - useCloseActivity (da lista attività)
 */

/**
 * Closes all open child activities of a LOG.
 * Should be called BEFORE creating the closure activity record.
 */
export async function closeOpenChildActivities(logId: string): Promise<void> {
  const closedAt = new Date().toISOString();
  
  // First, fetch open activities to preserve their notes
  const { data: openActivities } = await supabase
    .from("tickets")
    .select("id, notes")
    .eq("parent_ticket_id", logId)
    .eq("ticket_category", "attivita")
    .in("status", ["aperto", "assegnato", "in_lavorazione", "in_attesa_ricambi"]);

  if (openActivities && openActivities.length > 0) {
    for (const act of openActivities) {
      const appendedNotes = act.notes 
        ? `${act.notes}\n\n--- Chiusura automatica ---\nChiusa automaticamente alla chiusura del LOG`
        : "Chiusa automaticamente alla chiusura del LOG";
      
      await supabase
        .from("tickets")
        .update({
          status: "chiuso",
          closed_at: closedAt,
          notes: appendedNotes,
        } as any)
        .eq("id", act.id);
    }
  }
}

/**
 * Creates the closure activity record under a LOG.
 */
export async function createClosureActivity(params: {
  companyId: string;
  logId: string;
  clientId?: string | null;
  machineId?: string | null;
  contractId?: string | null;
  subject: string;
  description: string;
  interventionType?: string | null;
  laborHours?: number | null;
  ticketType?: string | null;
  priority?: string | null;
}): Promise<void> {
  await supabase.from("tickets").insert({
    company_id: params.companyId,
    parent_ticket_id: params.logId,
    client_id: params.clientId || null,
    machine_id: params.machineId || null,
    contract_id: params.contractId || null,
    ticket_type: params.ticketType || "guasto",
    priority: params.priority || "normale",
    subject: params.subject,
    description: params.description,
    intervention_type: params.interventionType || null,
    labor_hours: params.laborHours || null,
    ticket_category: "attivita",
    status: "chiuso",
    closed_at: new Date().toISOString(),
  } as any);
}

/**
 * Deletes all child activities of a LOG (for cascading delete).
 */
export async function deleteChildActivities(logId: string): Promise<void> {
  await supabase
    .from("tickets")
    .delete()
    .eq("parent_ticket_id", logId)
    .eq("ticket_category", "attivita");
}
