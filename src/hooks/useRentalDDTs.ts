import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useCompanyContext } from "@/contexts/CompanyContext";

export interface RentalDDT {
  id: string;
  company_id: string;
  ddt_number: string;
  external_ddt_number: string | null;
  ddt_date: string;
  client_id: string | null;
  client_location_id: string | null;
  contract_id: string | null;
  machine_id: string | null;
  causale: string;
  transport_reason: string | null;
  transport_notes: string | null;
  notes: string | null;
  total_amount: number;
  status: "draft" | "confirmed" | "cancelled";
  pdf_url: string | null;
  contract_ddt_cost_id: string | null;
  created_by: string | null;
  confirmed_at: string | null;
  created_at: string;
  updated_at: string;
  client?: { id: string; company_name: string } | null;
  contract?: { id: string; contract_number: string } | null;
  machine?: { id: string; brand: string | null; model: string | null; serial_number: string | null } | null;
  client_location?: { id: string; address: string | null; city: string | null; postal_code: string | null; province: string | null } | null;
}

export interface RentalDDTLine {
  id: string;
  ddt_id: string;
  product_id: string | null;
  description: string;
  quantity: number;
  unit_cost: number;
  line_total: number;
  position: number;
  created_at: string;
  updated_at: string;
}

export function useRentalDDTs(filters?: { status?: string; clientId?: string; contractId?: string }) {
  const { currentCompany } = useCompanyContext();
  return useQuery({
    queryKey: ["rental-ddts", currentCompany?.id, filters],
    queryFn: async () => {
      if (!currentCompany?.id) return [];
      let q = supabase
        .from("rental_ddts" as any)
        .select(`
          *,
          client:clients(id, company_name),
          contract:contracts(id, contract_number),
          machine:machines(id, brand, model, serial_number),
          client_location:client_locations(id, address, city, postal_code, province)
        `)
        .eq("company_id", currentCompany.id)
        .order("ddt_date", { ascending: false });
      if (filters?.status) q = q.eq("status", filters.status);
      if (filters?.clientId) q = q.eq("client_id", filters.clientId);
      if (filters?.contractId) q = q.eq("contract_id", filters.contractId);
      const { data, error } = await q;
      if (error) throw error;
      return (data || []) as unknown as RentalDDT[];
    },
    enabled: !!currentCompany?.id,
  });
}

export function useRentalDDT(id: string | undefined) {
  return useQuery({
    queryKey: ["rental-ddt", id],
    queryFn: async () => {
      if (!id) return null;
      const { data, error } = await supabase
        .from("rental_ddts" as any)
        .select(`
          *,
          client:clients(id, company_name, vat_number, address, city, postal_code, province),
          contract:contracts(id, contract_number, contract_type),
          machine:machines(id, brand, model, serial_number),
          client_location:client_locations(id, address, city, postal_code, province, location_name)
        `)
        .eq("id", id)
        .maybeSingle();
      if (error) throw error;
      return data as unknown as RentalDDT | null;
    },
    enabled: !!id,
  });
}

export function useRentalDDTLines(ddtId: string | undefined) {
  return useQuery({
    queryKey: ["rental-ddt-lines", ddtId],
    queryFn: async () => {
      if (!ddtId) return [];
      const { data, error } = await supabase
        .from("rental_ddt_lines" as any)
        .select("*")
        .eq("ddt_id", ddtId)
        .order("position", { ascending: true });
      if (error) throw error;
      return (data || []) as unknown as RentalDDTLine[];
    },
    enabled: !!ddtId,
  });
}

export function useCreateRentalDDT() {
  const qc = useQueryClient();
  const { currentCompany } = useCompanyContext();
  return useMutation({
    mutationFn: async (input: {
      ddt_date: string;
      client_id: string | null;
      client_location_id: string | null;
      contract_id: string | null;
      machine_id: string | null;
      transport_reason: string | null;
      transport_notes?: string | null;
      notes?: string | null;
      external_ddt_number?: string | null;
      lines: Array<Omit<RentalDDTLine, "id" | "ddt_id" | "line_total" | "created_at" | "updated_at">>;
    }) => {
      if (!currentCompany?.id) throw new Error("Azienda non selezionata");
      const { data: { user } } = await supabase.auth.getUser();
      const { data: header, error: hErr } = await (supabase
        .from("rental_ddts" as any)
        .insert({
          company_id: currentCompany.id,
          ddt_date: input.ddt_date,
          client_id: input.client_id,
          client_location_id: input.client_location_id,
          contract_id: input.contract_id,
          machine_id: input.machine_id,
          transport_reason: input.transport_reason,
          transport_notes: input.transport_notes ?? null,
          notes: input.notes ?? null,
          external_ddt_number: input.external_ddt_number ?? null,
          created_by: user?.id ?? null,
          status: "draft",
        } as any)
        .select()
        .single());
      if (hErr) throw hErr;
      const ddt = header as any;
      if (input.lines.length > 0) {
        const { error: lErr } = await supabase.from("rental_ddt_lines" as any).insert(
          input.lines.map((l, idx) => ({
            ddt_id: ddt.id,
            product_id: l.product_id,
            description: l.description,
            quantity: l.quantity,
            unit_cost: l.unit_cost,
            position: idx,
          }))
        );
        if (lErr) throw lErr;
      }
      return ddt as RentalDDT;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["rental-ddts"] });
    },
  });
}

export function useUpdateRentalDDT() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...patch }: Partial<RentalDDT> & { id: string }) => {
      const { error } = await supabase.from("rental_ddts" as any).update(patch as any).eq("id", id);
      if (error) throw error;
      return id;
    },
    onSuccess: (_d, vars) => {
      qc.invalidateQueries({ queryKey: ["rental-ddts"] });
      qc.invalidateQueries({ queryKey: ["rental-ddt", vars.id] });
      qc.invalidateQueries({ queryKey: ["contract-cost-analytics"] });
      qc.invalidateQueries({ queryKey: ["contract-ddt-costs"] });
    },
  });
}

export function useDeleteRentalDDT() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("rental_ddts" as any).delete().eq("id", id);
      if (error) throw error;
      return id;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["rental-ddts"] });
      qc.invalidateQueries({ queryKey: ["contract-cost-analytics"] });
      qc.invalidateQueries({ queryKey: ["contract-ddt-costs"] });
    },
  });
}

export function useReplaceRentalDDTLines() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      ddt_id,
      lines,
    }: {
      ddt_id: string;
      lines: Array<Omit<RentalDDTLine, "id" | "ddt_id" | "line_total" | "created_at" | "updated_at">>;
    }) => {
      const { error: dErr } = await supabase.from("rental_ddt_lines" as any).delete().eq("ddt_id", ddt_id);
      if (dErr) throw dErr;
      if (lines.length > 0) {
        const { error: iErr } = await supabase.from("rental_ddt_lines" as any).insert(
          lines.map((l, idx) => ({
            ddt_id,
            product_id: l.product_id,
            description: l.description,
            quantity: l.quantity,
            unit_cost: l.unit_cost,
            position: idx,
          }))
        );
        if (iErr) throw iErr;
      }
      return ddt_id;
    },
    onSuccess: (ddt_id) => {
      qc.invalidateQueries({ queryKey: ["rental-ddt-lines", ddt_id] });
      qc.invalidateQueries({ queryKey: ["rental-ddt", ddt_id] });
      qc.invalidateQueries({ queryKey: ["rental-ddts"] });
      qc.invalidateQueries({ queryKey: ["contract-cost-analytics"] });
      qc.invalidateQueries({ queryKey: ["contract-ddt-costs"] });
    },
  });
}
