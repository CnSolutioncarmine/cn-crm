import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

export interface PrinterQrLabel {
  id: string;
  company_id: string;
  short_code: string;
  access_token: string;
  status: "libero" | "assegnato" | "disattivo" | "sostituito";
  machine_id: string | null;
  client_id: string | null;
  client_location_id: string | null;
  contract_id: string | null;
  template_id: string | null;
  notes: string | null;
  scan_count: number;
  last_scan_at: string | null;
  assigned_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface PrinterQrTemplate {
  id: string;
  company_id: string;
  name: string;
  is_default: boolean;
  format: string;
  width_mm: number;
  height_mm: number;
  bleed_mm: number;
  logo_url: string | null;
  brand_color: string;
  title_text: string;
  subtitle_text: string;
  phone_text: string | null;
  qr_size_pct: number;
  show_short_code: boolean;
}

export function usePrinterQrLabels() {
  return useQuery({
    queryKey: ["printer-qr-labels"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("printer_qr_labels")
        .select("*, machines(brand,model,serial_number), clients(company_name), client_locations(location_name,city)")
        .order("created_at", { ascending: false })
        .limit(1000);
      if (error) throw error;
      return data as any[];
    },
  });
}

export function usePrinterQrTemplates() {
  return useQuery({
    queryKey: ["printer-qr-templates"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("printer_qr_label_templates")
        .select("*")
        .order("is_default", { ascending: false })
        .order("name");
      if (error) throw error;
      return data as PrinterQrTemplate[];
    },
  });
}

export function useBulkCreateLabels() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ count, templateId, notes }: { count: number; templateId?: string | null; notes?: string; silent?: boolean }) => {
      const { data, error } = await supabase.rpc("bulk_create_printer_qr_labels", {
        p_count: count,
        p_template_id: templateId || null,
        p_notes: notes || null,
      });
      if (error) throw error;
      return data;
    },
    onSuccess: (data: any, variables: any) => {
      qc.invalidateQueries({ queryKey: ["printer-qr-labels"] });
      if (!variables?.silent) {
        toast.success(`${(data || []).length} etichette generate`);
      }
    },
    onError: (e: any, variables: any) => {
      if (!variables?.silent) toast.error(e.message);
    },
  });
}

export function useAssignLabel() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: {
      id: string;
      machine_id: string;
      client_id: string;
      client_location_id?: string | null;
      contract_id?: string | null;
    }) => {
      const { error } = await supabase
        .from("printer_qr_labels")
        .update({
          machine_id: input.machine_id,
          client_id: input.client_id,
          client_location_id: input.client_location_id || null,
          contract_id: input.contract_id || null,
          status: "assegnato",
          assigned_at: new Date().toISOString(),
        })
        .eq("id", input.id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["printer-qr-labels"] });
      toast.success("Etichetta assegnata");
    },
    onError: (e: any) => toast.error(e.message),
  });
}

export function useUpdateLabelStatus() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, status }: { id: string; status: "libero"|"assegnato"|"disattivo" }) => {
      const update: any = { status };
      if (status === "libero") {
        update.machine_id = null;
        update.client_id = null;
        update.client_location_id = null;
        update.contract_id = null;
        update.assigned_at = null;
      }
      const { error } = await supabase.from("printer_qr_labels").update(update).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["printer-qr-labels"] });
      toast.success("Stato aggiornato");
    },
    onError: (e: any) => toast.error(e.message),
  });
}

export function useDeleteLabel() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("printer_qr_labels").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["printer-qr-labels"] });
      toast.success("Etichetta eliminata");
    },
    onError: (e: any) => toast.error(e.message),
  });
}

export function useUpsertTemplate() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (t: Partial<PrinterQrTemplate> & { company_id?: string }) => {
      const companyId = t.company_id;
      if (!companyId) throw new Error("Azienda non trovata");
      const payload = { ...t, company_id: companyId } as any;
      if (t.id) {
        const { error } = await supabase.from("printer_qr_label_templates").update(payload).eq("id", t.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("printer_qr_label_templates").insert(payload);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["printer-qr-templates"] });
      toast.success("Template salvato");
    },
    onError: (e: any) => toast.error(e.message),
  });
}
