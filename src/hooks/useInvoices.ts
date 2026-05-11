import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useCompanyContext } from "@/contexts/CompanyContext";
import { toast } from "sonner";

export type InvoiceStatus = "bozza" | "emessa" | "inviata" | "pagata" | "annullata" | "scaduta";
export type InvoiceType = "canone" | "copie_extra" | "intervento" | "vendita" | "misto";
export type LineType = "canone" | "copie_bw" | "copie_color" | "intervento" | "materiale" | "prodotto" | "altro";

export interface Invoice {
  id: string;
  company_id: string | null;
  client_id: string;
  contract_id: string | null;
  invoice_number: string;
  invoice_date: string;
  due_date: string;
  invoice_type?: string | null;
  period_start?: string | null;
  period_end?: string | null;
  subtotal: number;
  vat_rate: number;
  vat_amount: number;
  total_amount: number;
  status: InvoiceStatus;
  payment_method?: string | null;
  payment_date?: string | null;
  payment_reference?: string | null;
  generated_automatically?: boolean | null;
  generation_batch_id?: string | null;
  notes?: string | null;
  internal_notes?: string | null;
  created_at: string;
  updated_at: string;
  created_by?: string | null;
  // ERP match fields
  erp_document_id?: string | null;
  erp_match_status?: string | null;
  erp_match_notes?: string | null;
  // Joined
  client?: {
    id: string;
    company_name: string;
  } | null;
  contract?: {
    id: string;
    contract_number: string;
  } | null;
  erp_document?: {
    id: string;
    document_number: string;
  } | null;
}

export interface InvoiceLine {
  id: string;
  invoice_id: string;
  contract_id: string | null;
  machine_id: string | null;
  ticket_id: string | null;
  meter_reading_id: string | null;
  line_type: LineType;
  description: string;
  quantity: number;
  unit_price: number;
  discount_percent: number;
  line_total: number;
  copies_from: number | null;
  copies_to: number | null;
  included_copies: number | null;
  excess_copies: number | null;
  position: number;
  metadata: Record<string, unknown> | null;
  created_at: string;
}

export interface CreateInvoiceData {
  client_id: string;
  contract_id?: string | null;
  invoice_date?: string;
  due_date: string;
  invoice_type: InvoiceType;
  period_start?: string | null;
  period_end?: string | null;
  vat_rate?: number;
  notes?: string | null;
  internal_notes?: string | null;
}

export interface CreateInvoiceLineData {
  invoice_id: string;
  contract_id?: string | null;
  machine_id?: string | null;
  ticket_id?: string | null;
  meter_reading_id?: string | null;
  line_type: LineType;
  description: string;
  quantity: number;
  unit_price: number;
  discount_percent?: number;
  copies_from?: number | null;
  copies_to?: number | null;
  included_copies?: number | null;
  excess_copies?: number | null;
  position?: number;
  metadata?: Record<string, unknown> | null;
}

export const useInvoices = () => {
  const { currentCompany } = useCompanyContext();

  return useQuery({
    queryKey: ["invoices", currentCompany?.id],
    queryFn: async () => {
      if (!currentCompany?.id) return [];

      const { data, error } = await supabase
        .from("invoices")
        .select(`
          *,
          client:clients(id, company_name),
          contract:contracts(id, contract_number),
          erp_document:erp_documents(id, document_number)
        `)
        .eq("company_id", currentCompany.id)
        .order("invoice_date", { ascending: false });

      if (error) throw error;
      return data as Invoice[];
    },
    enabled: !!currentCompany?.id,
  });
};

export const useInvoice = (id: string | null) => {
  return useQuery({
    queryKey: ["invoice", id],
    queryFn: async () => {
      if (!id) return null;

      const { data, error } = await supabase
        .from("invoices")
        .select(`
          *,
          client:clients(id, company_name),
          contract:contracts(id, contract_number),
          erp_document:erp_documents(id, document_number)
        `)
        .eq("id", id)
        .single();

      if (error) throw error;
      return data as Invoice;
    },
    enabled: !!id,
  });
};

export const useInvoicesByClient = (clientId: string | null) => {
  return useQuery({
    queryKey: ["invoices", "client", clientId],
    queryFn: async () => {
      if (!clientId) return [];

      const { data, error } = await supabase
        .from("invoices")
        .select(`
          *,
          contract:contracts(id, contract_number),
          erp_document:erp_documents(id, document_number)
        `)
        .eq("client_id", clientId)
        .order("invoice_date", { ascending: false });

      if (error) throw error;
      return data as Invoice[];
    },
    enabled: !!clientId,
  });
};

export const useInvoiceLines = (invoiceId: string | null) => {
  return useQuery({
    queryKey: ["invoice-lines", invoiceId],
    queryFn: async () => {
      if (!invoiceId) return [];

      const { data, error } = await supabase
        .from("invoice_lines")
        .select("*")
        .eq("invoice_id", invoiceId)
        .order("position", { ascending: true });

      if (error) throw error;
      return data as InvoiceLine[];
    },
    enabled: !!invoiceId,
  });
};

export const useCreateInvoice = () => {
  const queryClient = useQueryClient();
  const { currentCompany } = useCompanyContext();

  return useMutation({
    mutationFn: async (invoiceData: CreateInvoiceData) => {
      // Generate a temporary invoice number (will be replaced by trigger)
      const tempNumber = `TEMP-${Date.now()}`;
      const { data, error } = await supabase
        .from("invoices")
        .insert([{
          client_id: invoiceData.client_id,
          contract_id: invoiceData.contract_id || null,
          invoice_number: tempNumber,
          invoice_date: invoiceData.invoice_date,
          due_date: invoiceData.due_date,
          invoice_type: invoiceData.invoice_type as string,
          period_start: invoiceData.period_start || null,
          period_end: invoiceData.period_end || null,
          vat_rate: invoiceData.vat_rate,
          notes: invoiceData.notes || null,
          internal_notes: invoiceData.internal_notes || null,
          company_id: currentCompany?.id || null,
        }])
        .select()
        .single();

      if (error) throw error;
      return data as Invoice;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["invoices"] });
      toast.success("Fattura creata con successo");
    },
    onError: (error) => {
      toast.error("Errore nella creazione della fattura");
      console.error(error);
    },
  });
};

export const useUpdateInvoice = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, ...invoiceData }: Partial<Invoice> & { id: string }) => {
      const { data, error } = await supabase
        .from("invoices")
        .update(invoiceData)
        .eq("id", id)
        .select()
        .single();

      if (error) throw error;
      return data as Invoice;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["invoices"] });
      queryClient.invalidateQueries({ queryKey: ["invoice"] });
      toast.success("Fattura aggiornata con successo");
    },
    onError: (error) => {
      toast.error("Errore nell'aggiornamento della fattura");
      console.error(error);
    },
  });
};

export const useDeleteInvoice = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, companyId }: { id: string; companyId: string | null }) => {
      // First delete invoice lines
      const { error: linesError } = await supabase
        .from("invoice_lines")
        .delete()
        .eq("invoice_id", id);

      if (linesError) throw linesError;

      // Then delete the invoice
      const { error } = await supabase
        .from("invoices")
        .delete()
        .eq("id", id);

      if (error) throw error;

      // Renumber remaining invoices
      if (companyId) {
        const { error: renumberError } = await supabase
          .rpc("renumber_invoices_after_delete", { p_company_id: companyId });
        if (renumberError) {
          console.error("Renumber error:", renumberError);
        }
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["invoices"] });
      toast.success("Fattura eliminata e numerazione aggiornata");
    },
    onError: (error) => {
      toast.error("Errore nell'eliminazione della fattura");
      console.error(error);
    },
  });
};

export const useCreateInvoiceLine = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (lineData: CreateInvoiceLineData) => {
      const { data, error } = await supabase
        .from("invoice_lines")
        .insert(lineData as any)
        .select()
        .single();

      if (error) throw error;
      return data as InvoiceLine;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["invoice-lines", variables.invoice_id] });
      queryClient.invalidateQueries({ queryKey: ["invoices"] });
      queryClient.invalidateQueries({ queryKey: ["invoice"] });
    },
    onError: (error) => {
      toast.error("Errore nell'aggiunta della riga");
      console.error(error);
    },
  });
};

export const useDeleteInvoiceLine = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, invoiceId }: { id: string; invoiceId: string }) => {
      const { error } = await supabase
        .from("invoice_lines")
        .delete()
        .eq("id", id);

      if (error) throw error;
      return invoiceId;
    },
    onSuccess: (invoiceId) => {
      queryClient.invalidateQueries({ queryKey: ["invoice-lines", invoiceId] });
      queryClient.invalidateQueries({ queryKey: ["invoices"] });
      queryClient.invalidateQueries({ queryKey: ["invoice"] });
    },
    onError: (error) => {
      toast.error("Errore nella rimozione della riga");
      console.error(error);
    },
  });
};

// Hook per fatture da generare - legge da fee_billing_rows e copy_billing_rows pre-calcolate
export const usePendingBilling = (periodStart?: string, periodEnd?: string) => {
  const { currentCompany } = useCompanyContext();

  return useQuery({
    queryKey: ["pending-billing", currentCompany?.id, periodStart, periodEnd],
    queryFn: async () => {
      if (!currentCompany?.id || !periodStart || !periodEnd) return [];

      // 1. Fetch fee_billing_rows (canoni) che si sovrappongono al periodo, escluse bank_billed.
      // Usiamo un filtro di OVERLAP (period_from <= end AND period_to >= start)
      // per non perdere righe a cavallo del periodo selezionato.
      const { data: feeRows, error: feeError } = await supabase
        .from("fee_billing_rows")
        .select(`
          id, contract_id, period_from, period_to, fee_amount, financial_amount, service_amount,
          contractual_fee, status, description, notes, is_bank_billed,
          contracts:contract_id(
            id, contract_number, contract_type, monthly_fee,
            extra_copy_cost_bw, extra_copy_cost_color,
            included_copies_bw, included_copies_color,
            threshold_type, absolute_threshold_mono, absolute_threshold_color,
            installation_cost, installation_invoiced_at, installation_invoice_number, start_date,
            client:clients!contracts_client_id_fkey(id, company_name),
            machine:machines(id, brand, model, serial_number)
          )
        `)
        .eq("company_id", currentCompany.id)
        .in("status", ["to_process", "draft"])
        .or("is_bank_billed.is.null,is_bank_billed.eq.false")
        .lte("period_from", periodEnd)
        .gte("period_to", periodStart)
        .order("period_from", { ascending: true })
        .limit(5000);

      if (feeError) throw feeError;

      // 2. Fetch copy_billing_rows (copie eccedenti) che si sovrappongono al periodo
      const { data: copyRows, error: copyError } = await supabase
        .from("copy_billing_rows")
        .select(`
          id, contract_id, counter_group_id, counter_type, period_from, period_to,
          copies_produced, copies_included, copies_excess, price_per_copy, total_amount,
          status, description, notes, is_bank_billed, is_estimated,
          contracts:contract_id(
            id, contract_number, contract_type, monthly_fee,
            extra_copy_cost_bw, extra_copy_cost_color,
            included_copies_bw, included_copies_color,
            threshold_type, absolute_threshold_mono, absolute_threshold_color,
            installation_cost, installation_invoiced_at, installation_invoice_number, start_date,
            client:clients!contracts_client_id_fkey(id, company_name),
            machine:machines(id, brand, model, serial_number)
          )
        `)
        .eq("company_id", currentCompany.id)
        .in("status", ["to_process", "draft"])
        .lte("period_from", periodEnd)
        .gte("period_to", periodStart)
        .order("period_to", { ascending: true })
        .limit(5000);

      if (copyError) throw copyError;

      // 3. Raggruppa per contract_id
      const contractMap = new Map<string, any>();

      // Process fee rows
      for (const row of (feeRows || [])) {
        const contract = row.contracts as any;
        if (!contract || contract.contract_type === 'carnet_ore') continue;

        if (!contractMap.has(row.contract_id)) {
          contractMap.set(row.contract_id, {
            id: contract.id,
            contract_number: contract.contract_number,
            contract_type: contract.contract_type,
            monthly_fee: contract.monthly_fee,
            extra_copy_cost_bw: contract.extra_copy_cost_bw,
            extra_copy_cost_color: contract.extra_copy_cost_color,
            included_copies_bw: contract.included_copies_bw,
            included_copies_color: contract.included_copies_color,
            threshold_type: contract.threshold_type,
            client: contract.client,
            machine: contract.machine,
            feeAmount: 0,
            feeRows: [],
            copyRows: [],
            excessBw: 0,
            excessColor: 0,
            excessCostBw: 0,
            excessCostColor: 0,
            totalExcessCost: 0,
            totalDeltaBw: 0,
            totalDeltaColor: 0,
            thresholdBw: contract.included_copies_bw || 0,
            thresholdColor: contract.included_copies_color || 0,
            isFinanced: contract.contract_type === 'noleggio_finanziato',
            installationCost: Number(contract.installation_cost) || 0,
            installationInvoicedAt: contract.installation_invoiced_at || null,
            installationPending: (Number(contract.installation_cost) || 0) > 0 && !contract.installation_invoiced_at,
            contractStartDate: contract.start_date || null,
            hasPendingBilling: false,
          });
        }

        const entry = contractMap.get(row.contract_id)!;
        entry.feeAmount += row.fee_amount || 0;
        entry.feeRows.push(row);
      }

      // Process copy rows
      for (const row of (copyRows || [])) {
        const contract = row.contracts as any;
        if (!contract || contract.contract_type === 'carnet_ore') continue;

        if (!contractMap.has(row.contract_id)) {
          contractMap.set(row.contract_id, {
            id: contract.id,
            contract_number: contract.contract_number,
            contract_type: contract.contract_type,
            monthly_fee: contract.monthly_fee,
            extra_copy_cost_bw: contract.extra_copy_cost_bw,
            extra_copy_cost_color: contract.extra_copy_cost_color,
            included_copies_bw: contract.included_copies_bw,
            included_copies_color: contract.included_copies_color,
            threshold_type: contract.threshold_type,
            client: contract.client,
            machine: contract.machine,
            feeAmount: 0,
            feeRows: [],
            copyRows: [],
            excessBw: 0,
            excessColor: 0,
            excessCostBw: 0,
            excessCostColor: 0,
            totalExcessCost: 0,
            totalDeltaBw: 0,
            totalDeltaColor: 0,
            thresholdBw: contract.included_copies_bw || 0,
            thresholdColor: contract.included_copies_color || 0,
            isFinanced: contract.contract_type === 'noleggio_finanziato',
            installationCost: Number(contract.installation_cost) || 0,
            installationInvoicedAt: contract.installation_invoiced_at || null,
            installationPending: (Number(contract.installation_cost) || 0) > 0 && !contract.installation_invoiced_at,
            contractStartDate: contract.start_date || null,
            hasPendingBilling: false,
          });
        }

        const entry = contractMap.get(row.contract_id)!;
        entry.copyRows.push(row);

        const isBw = row.counter_type === 'bw' || row.counter_type === 'mono';
        if (isBw) {
          entry.excessBw += row.copies_excess || 0;
          entry.excessCostBw += Number(row.total_amount) || 0;
          entry.totalDeltaBw += row.copies_produced || 0;
          // Use copies_included from billing row (already pro-rated) if available
          if (row.copies_included != null) {
            entry.thresholdBw = row.copies_included;
          }
        } else {
          entry.excessColor += row.copies_excess || 0;
          entry.excessCostColor += Number(row.total_amount) || 0;
          entry.totalDeltaColor += row.copies_produced || 0;
          if (row.copies_included != null) {
            entry.thresholdColor = row.copies_included;
          }
        }
      }

      // Calcola totali e filtra
      const result: any[] = [];
      for (const entry of contractMap.values()) {
        entry.totalExcessCost = entry.excessCostBw + entry.excessCostColor;
        entry.hasPendingBilling = entry.feeAmount > 0 || entry.totalExcessCost > 0 || entry.copyRows.length > 0 || entry.installationPending;
        if (entry.hasPendingBilling) {
          result.push(entry);
        }
      }

      // 4. Aggiungi contratti FINANZIATI attivi senza copy_billing_rows nel periodo,
      // così l'utente può comunque vedere e fatturare eventuali eccedenze.
      const existingIds = new Set(result.map((c) => c.id));
      const { data: financed } = await supabase
        .from("contracts")
        .select(`
          id, contract_number, contract_type, monthly_fee,
          extra_copy_cost_bw, extra_copy_cost_color,
          included_copies_bw, included_copies_color,
          threshold_type,
          installation_cost, installation_invoiced_at, installation_invoice_number, start_date,
          client:clients!contracts_client_id_fkey(id, company_name),
          machine:machines(id, brand, model, serial_number)
        `)
        .eq("company_id", currentCompany.id)
        .eq("contract_type", "noleggio_finanziato")
        .eq("status", "attivo");

      for (const c of financed || []) {
        if (existingIds.has(c.id)) continue;
        result.push({
          id: c.id,
          contract_number: c.contract_number,
          contract_type: c.contract_type,
          monthly_fee: c.monthly_fee,
          extra_copy_cost_bw: c.extra_copy_cost_bw,
          extra_copy_cost_color: c.extra_copy_cost_color,
          included_copies_bw: c.included_copies_bw,
          included_copies_color: c.included_copies_color,
          threshold_type: c.threshold_type,
          client: c.client,
          machine: c.machine,
          feeAmount: 0,
          feeRows: [],
          copyRows: [],
          excessBw: 0,
          excessColor: 0,
          excessCostBw: 0,
          excessCostColor: 0,
          totalExcessCost: 0,
          totalDeltaBw: 0,
          totalDeltaColor: 0,
          thresholdBw: c.included_copies_bw || 0,
          thresholdColor: c.included_copies_color || 0,
          isFinanced: true,
          installationCost: Number((c as any).installation_cost) || 0,
          installationInvoicedAt: (c as any).installation_invoiced_at || null,
          installationPending: (Number((c as any).installation_cost) || 0) > 0 && !(c as any).installation_invoiced_at,
          contractStartDate: (c as any).start_date || null,
          hasPendingBilling: false,
          _financedNeedsCheck: true,
        });
      }

      return result;
    },
    enabled: !!currentCompany?.id,
  });
};

// Hook per redditività contratti
export const useContractProfitability = (contractId: string | null) => {
  return useQuery({
    queryKey: ["contract-profitability", contractId],
    queryFn: async () => {
      if (!contractId) return null;

      const { data, error } = await supabase
        .from("contract_profitability")
        .select("*")
        .eq("contract_id", contractId)
        .single();

      if (error) throw error;
      return data;
    },
    enabled: !!contractId,
  });
};
