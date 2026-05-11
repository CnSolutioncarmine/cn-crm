import { supabase } from "@/integrations/supabase/client";
import type { CopyRowValidation, ContractValidation } from "./billingValidation";

export interface SnapshotInput {
  companyId: string;
  contractId: string;
  copyBillingRowId?: string | null;
  counterGroupId?: string | null;
  periodFrom: string; // yyyy-mm-dd
  periodTo: string;
  counterType?: "bw" | "color" | null;
  expectedCopies?: number | null;
  actualCopies?: number | null;
  diff?: number | null;
  status: string;
  machineDetails?: unknown;
  messages?: string[];
  source?: "manual" | "auto_generate" | "recalc" | "estimate";
}

export async function logValidationSnapshot(input: SnapshotInput) {
  const { data: { user } } = await supabase.auth.getUser();
  await (supabase.from("billing_validation_snapshots") as any).insert({
    company_id: input.companyId,
    contract_id: input.contractId,
    copy_billing_row_id: input.copyBillingRowId ?? null,
    counter_group_id: input.counterGroupId ?? null,
    period_from: input.periodFrom,
    period_to: input.periodTo,
    counter_type: input.counterType ?? null,
    expected_copies: input.expectedCopies ?? null,
    actual_copies: input.actualCopies ?? null,
    diff: input.diff ?? null,
    status: input.status,
    machine_details: input.machineDetails ?? null,
    messages: input.messages ?? null,
    source: input.source ?? "manual",
    created_by: user?.id ?? null,
  });
}

export async function logValidationSnapshotsBatch(
  companyId: string,
  contractId: string,
  validation: ContractValidation,
  periodFrom: string,
  periodTo: string,
  source: SnapshotInput["source"] = "manual",
  machineDetailsByRow?: Record<string, unknown>,
) {
  const results: CopyRowValidation[] = validation.rowValidations || [];
  const { data: { user } } = await supabase.auth.getUser();
  const rows = results.map((r) => ({
    company_id: companyId,
    contract_id: contractId,
    copy_billing_row_id: r.rowId ?? null,
    counter_group_id: null,
    period_from: periodFrom,
    period_to: periodTo,
    counter_type: r.counterType ?? null,
    expected_copies: r.expectedCopies ?? null,
    actual_copies: r.actualCopies ?? null,
    diff: (r.actualCopies ?? 0) - (r.expectedCopies ?? 0),
    status: r.status,
    machine_details: machineDetailsByRow?.[r.rowId] ?? null,
    messages: r.messages ?? null,
    source,
    created_by: user?.id ?? null,
  }));
  // Always log at least one summary row (useful for financed contracts with no copy rows)
  if (!rows.length) {
    rows.push({
      company_id: companyId,
      contract_id: contractId,
      copy_billing_row_id: null,
      counter_group_id: null,
      period_from: periodFrom,
      period_to: periodTo,
      counter_type: null,
      expected_copies: (validation.computedExcessBw ?? 0) + (validation.computedExcessColor ?? 0),
      actual_copies: null,
      diff: null,
      status: validation.status,
      machine_details: null,
      messages: validation.messages ?? null,
      source,
      created_by: user?.id ?? null,
    });
  }
  await (supabase.from("billing_validation_snapshots") as any).insert(rows);
}

export async function fetchRecentSnapshots(contractId: string, limit = 10) {
  const { data, error } = await (supabase.from("billing_validation_snapshots") as any)
    .select("*")
    .eq("contract_id", contractId)
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) {
    console.error("fetchRecentSnapshots", error);
    return [];
  }
  return data || [];
}

// Helper to extract company_id from a contract row (used by hooks)
export async function getContractCompanyId(contractId: string): Promise<string | null> {
  const { data } = await supabase
    .from("contracts")
    .select("company_id")
    .eq("id", contractId)
    .maybeSingle();
  return (data as any)?.company_id ?? null;
}

export type { CopyRowValidation, ContractValidation };