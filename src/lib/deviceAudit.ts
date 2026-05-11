import { supabase } from "@/integrations/supabase/client";

export type DeviceAuditAction =
  | "view"
  | "export_excel"
  | "export_qr"
  | "ai_suggestions_view"
  | "cve_check"
  | "privacy_toggle"
  | "remote_command"
  | "delivery_create"
  | "config_change"
  | "preference_update"
  | "bookmark_add"
  | "bookmark_delete";

export interface LogDeviceActionInput {
  mpsDeviceId: string;
  companyId?: string | null;
  action: DeviceAuditAction;
  details?: Record<string, unknown>;
}

/**
 * Log a device-related user action for compliance/audit.
 * Best-effort: never throws to caller.
 */
export async function logDeviceAction(input: LogDeviceActionInput): Promise<void> {
  try {
    const { data: userRes } = await supabase.auth.getUser();
    const user = userRes?.user;
    const row = {
      mps_device_id: input.mpsDeviceId,
      company_id: input.companyId ?? null,
      user_id: user?.id ?? null,
      user_email: user?.email ?? null,
      action: input.action,
      details: (input.details ?? null) as any,
      user_agent: typeof navigator !== "undefined" ? navigator.userAgent : null,
    };
    await supabase.from("device_audit_log").insert(row);
  } catch (e) {
    // Silent — audit must never break UX
    console.warn("[deviceAudit] log failed", e);
  }
}
