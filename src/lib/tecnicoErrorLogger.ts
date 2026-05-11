/**
 * Centralizzato error logger per l'app tecnico.
 * Salva su tabella `tecnico_error_log` per visibilità back-office.
 * Non lancia mai eccezioni: best-effort, ma NON silenzia in console.
 */
import { supabase } from "@/integrations/supabase/client";

export type TecnicoErrorPhase =
  | "start_intervention"
  | "close_intervention"
  | "pdf_generation"
  | "photo_upload"
  | "signature_save"
  | "paper_recovery"
  | "sync_offline"
  | "materials_save"
  | "rpc_call"
  | "closure_replay"
  | "other";

interface LogTecnicoErrorOpts {
  phase: TecnicoErrorPhase;
  error: unknown;
  ticketId?: string | null;
  logId?: string | null;
  context?: Record<string, unknown>;
}

export async function logTecnicoError(opts: LogTecnicoErrorOpts): Promise<void> {
  const { phase, error, ticketId, logId, context = {} } = opts;
  const message =
    error instanceof Error ? error.message : typeof error === "string" ? error : JSON.stringify(error);
  const code = (error as any)?.code ?? null;

  // Sempre log in console per debug locale
  console.error(`[tecnico:${phase}]`, message, { ticketId, logId, context, error });

  try {
    const { data: auth } = await supabase.auth.getUser();
    const userId = auth.user?.id;
    if (!userId) return;

    // Recupera company_id dal profilo employee
    const { data: emp } = await supabase
      .from("employees")
      .select("company_id")
      .eq("user_id", userId)
      .maybeSingle();

    const companyId = emp?.company_id;
    if (!companyId) return;

    await supabase.from("tecnico_error_log").insert({
      company_id: companyId,
      user_id: userId,
      ticket_id: ticketId ?? null,
      log_id: logId ?? null,
      phase,
      error_message: message.slice(0, 2000),
      error_code: code ? String(code).slice(0, 100) : null,
      context: context as any,
      user_agent: typeof navigator !== "undefined" ? navigator.userAgent.slice(0, 500) : null,
      online_status: typeof navigator !== "undefined" ? navigator.onLine : true,
    });
  } catch (e) {
    // Mai propagare errori del logger
    console.warn("[tecnico:logger] failed to persist error log", e);
  }
}