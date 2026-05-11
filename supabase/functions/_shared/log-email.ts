// Centralized email send logging for the email_send_log table.
// All transactional edge functions should call this both before send (pending)
// and after send (sent | failed). Dedup is performed in queries via message_id.

export type EmailLogStatus =
  | "pending" | "sent" | "failed" | "bounced"
  | "complained" | "suppressed" | "dlq";

export interface LogEmailArgs {
  supabase: any;
  template_name: string;
  recipient_email: string;
  status: EmailLogStatus;
  message_id?: string | null;
  error_message?: string | null;
  metadata?: Record<string, any>;
  function_name?: string;
  related_ticket_id?: string | null;
  company_id?: string | null;
}

export async function logEmail(a: LogEmailArgs): Promise<void> {
  try {
    await a.supabase.from("email_send_log").insert({
      template_name: a.template_name,
      recipient_email: a.recipient_email,
      status: a.status,
      message_id: a.message_id ?? null,
      error_message: a.error_message ?? null,
      metadata: a.metadata ?? {},
      function_name: a.function_name ?? null,
      related_ticket_id: a.related_ticket_id ?? null,
      company_id: a.company_id ?? null,
    });
  } catch (e) {
    console.warn("logEmail failed (non-blocking):", e);
  }
}