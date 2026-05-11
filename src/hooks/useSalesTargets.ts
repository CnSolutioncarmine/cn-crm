import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useCompanyContext } from "@/contexts/CompanyContext";
import { toast } from "sonner";
import { format } from "date-fns";

export interface SalesTarget {
  id: string;
  company_id: string | null;
  employee_id: string;
  period_type: string;
  period_start: string;
  period_end: string;
  target_amount: number;
  notes: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface SalesPrize {
  id: string;
  company_id: string | null;
  employee_id: string | null;
  name: string;
  description: string | null;
  target_threshold: number;
  prize_type: string;
  prize_value: number;
  period_type: string;
  period_start: string;
  period_end: string;
  awarded: boolean;
  awarded_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface SalesCommissionLog {
  id: string;
  company_id: string | null;
  employee_id: string;
  commission_id: string | null;
  amount: number;
  percentage: number | null;
  description: string | null;
  period_start: string | null;
  period_end: string | null;
  status: string;
  created_at: string;
  updated_at: string;
}

export interface SalesAgentRevenue {
  employee_id: string;
  employee_name: string;
  total_revenue: number;
  total_costs: number;
  margin: number;
}

export interface SaleCostBreakdown {
  id: string;
  company_id: string | null;
  reference_type: string;
  reference_id: string;
  agent_id: string | null;
  product_cost: number;
  technician_cost: number;
  vehicle_cost: number;
  km_cost: number;
  parts_cost: number;
  other_cost: number;
  notes: string | null;
  total_cost: number;
  created_at: string;
  updated_at: string;
}

// ─── Quarter helpers ────────────────────────────────────────

export type QuarterKey = "Q1" | "Q2" | "Q3" | "Q4";

export const QUARTERS: { key: QuarterKey; label: string; months: string }[] = [
  { key: "Q1", label: "Q1", months: "Gen – Mar" },
  { key: "Q2", label: "Q2", months: "Apr – Giu" },
  { key: "Q3", label: "Q3", months: "Lug – Set" },
  { key: "Q4", label: "Q4", months: "Ott – Dic" },
];

export function getQuarterDates(quarter: QuarterKey, year: number) {
  const qMap: Record<QuarterKey, [number, number]> = {
    Q1: [0, 2], Q2: [3, 5], Q3: [6, 8], Q4: [9, 11],
  };
  const [startMonth, endMonth] = qMap[quarter];
  const start = new Date(year, startMonth, 1);
  const end = new Date(year, endMonth + 1, 0); // last day of end month
  return {
    start: format(start, "yyyy-MM-dd"),
    end: format(end, "yyyy-MM-dd"),
  };
}

export function getCurrentQuarter(): QuarterKey {
  const m = new Date().getMonth();
  if (m < 3) return "Q1";
  if (m < 6) return "Q2";
  if (m < 9) return "Q3";
  return "Q4";
}

// ─── Targets ────────────────────────────────────────────────

export function useSalesTargets(periodType?: string) {
  const { currentCompany } = useCompanyContext();

  return useQuery({
    queryKey: ["sales-targets", currentCompany?.id, periodType],
    queryFn: async () => {
      let query = supabase
        .from("sales_targets")
        .select("*")
        .eq("company_id", currentCompany!.id)
        .order("period_start", { ascending: false });

      if (periodType) query = query.eq("period_type", periodType);

      const { data, error } = await query;
      if (error) throw error;
      return data as SalesTarget[];
    },
    enabled: !!currentCompany?.id,
  });
}

export function useUpsertSalesTarget() {
  const qc = useQueryClient();
  const { currentCompany } = useCompanyContext();

  return useMutation({
    mutationFn: async (input: Omit<SalesTarget, "id" | "created_at" | "updated_at" | "company_id">) => {
      const { data, error } = await supabase
        .from("sales_targets")
        .upsert({ ...input, company_id: currentCompany?.id } as any)
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["sales-targets"] });
      toast.success("Target salvato");
    },
    onError: () => toast.error("Errore nel salvataggio del target"),
  });
}

export function useDeleteSalesTarget() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("sales_targets").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["sales-targets"] });
      toast.success("Target eliminato");
    },
    onError: () => toast.error("Errore nell'eliminazione"),
  });
}

// ─── Prizes ─────────────────────────────────────────────────

export function useSalesPrizes() {
  const { currentCompany } = useCompanyContext();

  return useQuery({
    queryKey: ["sales-prizes", currentCompany?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("sales_prizes")
        .select("*")
        .eq("company_id", currentCompany!.id)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data as SalesPrize[];
    },
    enabled: !!currentCompany?.id,
  });
}

export function useUpsertSalesPrize() {
  const qc = useQueryClient();
  const { currentCompany } = useCompanyContext();

  return useMutation({
    mutationFn: async (input: Partial<SalesPrize> & { name: string; target_threshold: number; prize_type: string; prize_value: number; period_type: string; period_start: string; period_end: string }) => {
      const { data, error } = await supabase
        .from("sales_prizes")
        .upsert({ ...input, company_id: currentCompany?.id } as any)
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["sales-prizes"] });
      toast.success("Premio salvato");
    },
    onError: () => toast.error("Errore nel salvataggio del premio"),
  });
}

export function useDeleteSalesPrize() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("sales_prizes").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["sales-prizes"] });
      toast.success("Premio eliminato");
    },
    onError: () => toast.error("Errore nell'eliminazione"),
  });
}

// ─── Commissions Log ────────────────────────────────────────

export function useSalesCommissionsLog(employeeId?: string) {
  const { currentCompany } = useCompanyContext();

  return useQuery({
    queryKey: ["sales-commissions-log", currentCompany?.id, employeeId],
    queryFn: async () => {
      let query = supabase
        .from("sales_commissions_log")
        .select("*")
        .eq("company_id", currentCompany!.id)
        .order("created_at", { ascending: false });

      if (employeeId) query = query.eq("employee_id", employeeId);

      const { data, error } = await query;
      if (error) throw error;
      return data as SalesCommissionLog[];
    },
    enabled: !!currentCompany?.id,
  });
}

// ─── Revenue aggregation: Vendite + Contratti diretti/carnet + Noleggi finanziati ─

export interface AgentRevenueBreakdown {
  sales_documents: number;
  commissions: number;
  contracts_direct: number;
  contracts_financed: number;
}

export interface AgentCostBreakdown {
  product_cost: number;
  technician_cost: number;
  vehicle_cost: number;
  km_cost: number;
  parts_cost: number;
}

export function useAgentRevenue(periodStart?: string, periodEnd?: string) {
  const { currentCompany } = useCompanyContext();

  return useQuery({
    queryKey: ["agent-revenue", currentCompany?.id, periodStart, periodEnd],
    queryFn: async () => {
      const companyId = currentCompany!.id;
      const revenueMap = new Map<string, number>();
      const breakdownMap = new Map<string, AgentRevenueBreakdown>();

      const getBreakdown = (id: string) => {
        if (!breakdownMap.has(id)) breakdownMap.set(id, { sales_documents: 0, commissions: 0, contracts_direct: 0, contracts_financed: 0 });
        return breakdownMap.get(id)!;
      };
      const costMap = new Map<string, number>();
      const costBreakdownMap = new Map<string, AgentCostBreakdown>();
      const getCostBreakdown = (id: string) => {
        if (!costBreakdownMap.has(id)) costBreakdownMap.set(id, { product_cost: 0, technician_cost: 0, vehicle_cost: 0, km_cost: 0, parts_cost: 0 });
        return costBreakdownMap.get(id)!;
      };
      const addRevenue = (agentId: string, amount: number) => {
        revenueMap.set(agentId, (revenueMap.get(agentId) || 0) + amount);
      };

      // 1. Sales Documents (fatture/ordini) with agent_id
      {
        let q = supabase
          .from("sales_documents")
          .select("agent_id, total_amount, document_date")
          .eq("company_id", companyId)
          .in("document_type", ["fattura", "ordine"])
          .not("agent_id", "is", null);

        if (periodStart) q = q.gte("document_date", periodStart);
        if (periodEnd) q = q.lte("document_date", periodEnd);

        const { data } = await q;
        (data || []).forEach((doc: any) => {
          if (!doc.agent_id || !doc.total_amount) return;
          addRevenue(doc.agent_id, doc.total_amount);
          getBreakdown(doc.agent_id).sales_documents += doc.total_amount;
        });
      }

      // 2. Commissions (compilata/firmata) → lines totale
      {
        let q = supabase
          .from("sales_commissions")
          .select("id, agent_id, created_at, sales_commission_lines ( totale )")
          .eq("company_id", companyId)
          .in("status", ["compilata", "firmata"]);

        if (periodStart) q = q.gte("created_at", periodStart);
        if (periodEnd) q = q.lte("created_at", periodEnd);

        const { data } = await q;
        (data || []).forEach((c: any) => {
          if (!c.agent_id) return;
          const total = (c.sales_commission_lines || []).reduce(
            (sum: number, l: any) => sum + (l.totale || 0), 0
          );
          addRevenue(c.agent_id, total);
          getBreakdown(c.agent_id).commissions += total;
        });
      }

      // 3. Contracts — noleggio finanziato: bank_received_amount alla data start
      //                noleggio diretto/carnet: somma fatture effettive nel periodo
      {
        // 3a. Noleggi finanziati → erogato banca (al momento dell'attivazione)
        {
          let q = supabase
            .from("contracts")
            .select("id, contract_type, financing_type, bank_received_amount, start_date, client_id")
            .eq("company_id", companyId)
            .in("contract_type", ["noleggio_finanziato"])
            .in("status", ["attivo"]);

          if (periodStart) q = q.gte("start_date", periodStart);
          if (periodEnd) q = q.lte("start_date", periodEnd);

          const { data: finContracts } = await q;

          if (finContracts && finContracts.length > 0) {
            const clientIds = [...new Set(finContracts.map(c => c.client_id).filter(Boolean))];
            const { data: clientAgents } = await supabase
              .from("clients")
              .select("id, agent_id")
              .in("id", clientIds)
              .not("agent_id", "is", null);

            const clientAgentMap = new Map(
              (clientAgents || []).map(c => [c.id, c.agent_id])
            );

            finContracts.forEach((contract: any) => {
              const agentId = clientAgentMap.get(contract.client_id);
              if (!agentId || !contract.bank_received_amount) return;
              addRevenue(agentId, contract.bank_received_amount);
              getBreakdown(agentId).contracts_financed += contract.bank_received_amount;
            });
          }
        }

        // 3b. Noleggi diretti/carnet → fatture effettive nel periodo
        {
          let q = supabase
            .from("invoices")
            .select("id, contract_id, total_amount, invoice_date, status")
            .eq("company_id", companyId)
            .not("contract_id", "is", null)
            .in("status", ["emessa", "pagata", "inviata"]);

          if (periodStart) q = q.gte("invoice_date", periodStart);
          if (periodEnd) q = q.lte("invoice_date", periodEnd);

          const { data: invoices } = await q;

          if (invoices && invoices.length > 0) {
            // Get contract info to filter only direct/carnet
            const contractIds = [...new Set(invoices.map((inv: any) => inv.contract_id).filter(Boolean))];
            const { data: contracts } = await supabase
              .from("contracts")
              .select("id, contract_type, client_id")
              .in("id", contractIds)
              .in("contract_type", ["noleggio_diretto", "carnet_ore", "noleggio_computer", "assistenza_firewall"]);

            if (contracts && contracts.length > 0) {
              const contractMap = new Map(contracts.map((c: any) => [c.id, c]));
              const clientIds = [...new Set(contracts.map((c: any) => c.client_id).filter(Boolean))];

              const { data: clientAgents } = await supabase
                .from("clients")
                .select("id, agent_id")
                .in("id", clientIds)
                .not("agent_id", "is", null);

              const clientAgentMap = new Map(
                (clientAgents || []).map(c => [c.id, c.agent_id])
              );

              invoices.forEach((inv: any) => {
                const contract = contractMap.get(inv.contract_id);
                if (!contract) return;
                const agentId = clientAgentMap.get(contract.client_id);
                if (!agentId || !inv.total_amount) return;
                addRevenue(agentId, inv.total_amount);
                getBreakdown(agentId).contracts_direct += inv.total_amount;
              });
            }
          }
        }
      }

      // Get employee names for all agents found
      const agentIds = Array.from(revenueMap.keys());
      if (agentIds.length === 0) return [] as (SalesAgentRevenue & { breakdown: AgentRevenueBreakdown })[];

      // Auto-calculate costs from tickets linked to agent's clients
      {
        // Get all clients for agents
        const { data: agentClients } = await supabase
          .from("clients")
          .select("id, agent_id")
          .eq("company_id", companyId)
          .in("agent_id", agentIds);

        if (agentClients && agentClients.length > 0) {
          const clientToAgent = new Map(agentClients.map(c => [c.id, c.agent_id!]));
          const allClientIds = agentClients.map(c => c.id);

          // Fetch tickets with costs for these clients in the period
          let ticketQ = supabase
            .from("tickets")
            .select("client_id, labor_cost, travel_cost, km_cost_applied, parts_cost, call_fee_applied")
            .eq("company_id", companyId)
            .in("client_id", allClientIds)
            .in("status", ["chiuso", "risolto", "closed", "resolved"] as any);

          if (periodStart) ticketQ = ticketQ.gte("created_at", periodStart);
          if (periodEnd) ticketQ = ticketQ.lte("created_at", periodEnd);

          const { data: tickets } = await ticketQ;
          (tickets || []).forEach((t: any) => {
            const agentId = clientToAgent.get(t.client_id);
            if (!agentId) return;
            const cb = getCostBreakdown(agentId);
            cb.technician_cost += (t.labor_cost || 0) + (t.call_fee_applied || 0);
            cb.vehicle_cost += (t.travel_cost || 0);
            cb.km_cost += (t.km_cost_applied || 0);
            cb.parts_cost += (t.parts_cost || 0);
          });
        }

        // Product costs from sales document lines
        const docAgentIds = [...revenueMap.keys()];
        if (docAgentIds.length > 0) {
          let docQ = supabase
            .from("sales_documents")
            .select("id, agent_id")
            .eq("company_id", companyId)
            .in("document_type", ["fattura", "ordine"])
            .in("agent_id", docAgentIds);
          if (periodStart) docQ = docQ.gte("document_date", periodStart);
          if (periodEnd) docQ = docQ.lte("document_date", periodEnd);

          const { data: docs } = await docQ;
          if (docs && docs.length > 0) {
            const docIds = docs.map(d => d.id);
            const docAgentLookup = new Map(docs.map((d: any) => [d.id, d.agent_id]));

            const { data: lines } = await supabase
              .from("sales_document_lines")
              .select("document_id, product_id, quantity")
              .in("document_id", docIds)
              .not("product_id", "is", null);

            if (lines && lines.length > 0) {
              const productIds = [...new Set(lines.map((l: any) => l.product_id).filter(Boolean))];
              const { data: products } = await supabase
                .from("products")
                .select("id, purchase_price")
                .in("id", productIds);

              const purchasePriceMap = new Map(
                (products || []).map((p: any) => [p.id, p.purchase_price || 0])
              );

              lines.forEach((line: any) => {
                const agentId = docAgentLookup.get(line.document_id);
                if (!agentId) return;
                const pp = purchasePriceMap.get(line.product_id) || 0;
                getCostBreakdown(agentId).product_cost += pp * (line.quantity || 1);
              });
            }
          }
        }

        // Aggregate cost breakdowns into costMap
        costBreakdownMap.forEach((cb, agentId) => {
          const total = cb.product_cost + cb.technician_cost + cb.vehicle_cost + cb.km_cost + cb.parts_cost;
          costMap.set(agentId, total);
        });
      }

      const { data: employees } = await supabase
        .from("employees")
        .select("id, first_name, last_name")
        .in("id", agentIds);

      const employeeMap = new Map(
        (employees || []).map((e) => [e.id, `${e.first_name} ${e.last_name}`])
      );

      return agentIds.map((id) => {
        const revenue = revenueMap.get(id) || 0;
        const costs = costMap.get(id) || 0;
        return {
          employee_id: id,
          employee_name: employeeMap.get(id) || "Sconosciuto",
          total_revenue: revenue,
          total_costs: costs,
          margin: revenue - costs,
          breakdown: breakdownMap.get(id) || { sales_documents: 0, commissions: 0, contracts_direct: 0, contracts_financed: 0 },
          cost_breakdown: costBreakdownMap.get(id) || { product_cost: 0, technician_cost: 0, vehicle_cost: 0, km_cost: 0, parts_cost: 0 },
        };
      });
    },
    enabled: !!currentCompany?.id,
  });
}

// ─── Commercial employees ───────────────────────────────────

export function useCommercialEmployees() {
  const { currentCompany } = useCompanyContext();

  return useQuery({
    queryKey: ["commercial-employees", currentCompany?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("employees")
        .select("id, first_name, last_name, company_role")
        .eq("company_id", currentCompany!.id)
        .eq("company_role", "commerciale")
        .eq("status", "attivo")
        .order("last_name");
      if (error) throw error;
      return data;
    },
    enabled: !!currentCompany?.id,
  });
}

// ─── Agent Contracts ────────────────────────────────────────

export function useAgentContracts(employeeId?: string, periodStart?: string, periodEnd?: string) {
  const { currentCompany } = useCompanyContext();

  return useQuery({
    queryKey: ["agent-contracts", currentCompany?.id, employeeId, periodStart, periodEnd],
    queryFn: async () => {
      // Get clients assigned to this agent
      let clientQuery = supabase
        .from("clients")
        .select("id")
        .eq("company_id", currentCompany!.id);

      if (employeeId) clientQuery = clientQuery.eq("agent_id", employeeId);

      const { data: clients } = await clientQuery;
      if (!clients || clients.length === 0) return [];

      const clientIds = clients.map(c => c.id);

      let q = supabase
        .from("contracts")
        .select("id, contract_number, contract_type, status, start_date, end_date, monthly_fee, duration_months, financing_type, bank_received_amount, client_id, clients(company_name)")
        .eq("company_id", currentCompany!.id)
        .in("client_id", clientIds)
        .order("start_date", { ascending: false });

      if (periodStart) q = q.gte("start_date", periodStart);
      if (periodEnd) q = q.lte("start_date", periodEnd);

      const { data, error } = await q;
      if (error) throw error;
      return data || [];
    },
    enabled: !!currentCompany?.id,
  });
}

// ─── Agent Sales Documents ──────────────────────────────────

export function useAgentSalesDocuments(employeeId?: string, periodStart?: string, periodEnd?: string) {
  const { currentCompany } = useCompanyContext();

  return useQuery({
    queryKey: ["agent-sales-docs", currentCompany?.id, employeeId, periodStart, periodEnd],
    queryFn: async () => {
      let q = supabase
        .from("sales_documents")
        .select("id, document_number, document_type, document_date, status, total_amount, client_id, clients(company_name)")
        .eq("company_id", currentCompany!.id)
        .order("document_date", { ascending: false });

      if (employeeId) q = q.eq("agent_id", employeeId);
      if (periodStart) q = q.gte("document_date", periodStart);
      if (periodEnd) q = q.lte("document_date", periodEnd);

      const { data, error } = await q;
      if (error) throw error;
      return data || [];
    },
    enabled: !!currentCompany?.id,
  });
}

// ─── Commission Rules ───────────────────────────────────────

export interface SalesCommissionRule {
  id: string;
  company_id: string | null;
  employee_id: string | null;
  rule_type: string;
  calc_basis: string;
  percentage: number;
  created_at: string;
  updated_at: string;
}

export function useSalesCommissionRules() {
  const { currentCompany } = useCompanyContext();

  return useQuery({
    queryKey: ["sales-commission-rules", currentCompany?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("sales_commission_rules" as any)
        .select("*")
        .eq("company_id", currentCompany!.id)
        .order("rule_type");
      if (error) throw error;
      return (data || []) as unknown as SalesCommissionRule[];
    },
    enabled: !!currentCompany?.id,
  });
}

export function useUpsertCommissionRule() {
  const qc = useQueryClient();
  const { currentCompany } = useCompanyContext();

  return useMutation({
    mutationFn: async (input: Partial<SalesCommissionRule> & { rule_type: string; percentage: number }) => {
      const payload = { ...input, company_id: currentCompany?.id };
      const { data, error } = await supabase
        .from("sales_commission_rules" as any)
        .upsert(payload as any)
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["sales-commission-rules"] });
      toast.success("Regola provvigione salvata");
    },
    onError: () => toast.error("Errore nel salvataggio"),
  });
}

// ─── Sale Cost Breakdowns ───────────────────────────────────

export function useSaleCostBreakdowns(agentId?: string) {
  const { currentCompany } = useCompanyContext();

  return useQuery({
    queryKey: ["sale-cost-breakdowns", currentCompany?.id, agentId],
    queryFn: async () => {
      let q = supabase
        .from("sale_cost_breakdown" as any)
        .select("*")
        .eq("company_id", currentCompany!.id)
        .order("created_at", { ascending: false });

      if (agentId) q = q.eq("agent_id", agentId);

      const { data, error } = await q;
      if (error) throw error;
      return (data || []) as unknown as SaleCostBreakdown[];
    },
    enabled: !!currentCompany?.id,
  });
}

export function useUpsertSaleCostBreakdown() {
  const qc = useQueryClient();
  const { currentCompany } = useCompanyContext();

  return useMutation({
    mutationFn: async (input: Partial<SaleCostBreakdown> & { reference_type: string; reference_id: string }) => {
      const payload = { ...input, company_id: currentCompany?.id };
      const { data, error } = await supabase
        .from("sale_cost_breakdown" as any)
        .upsert(payload as any, { onConflict: "company_id,reference_type,reference_id" })
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["sale-cost-breakdowns"] });
      qc.invalidateQueries({ queryKey: ["agent-revenue"] });
      toast.success("Costi salvati");
    },
    onError: () => toast.error("Errore nel salvataggio dei costi"),
  });
}

export function useDeleteCommissionRule() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("sales_commission_rules" as any).delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["sales-commission-rules"] });
      toast.success("Regola eliminata");
    },
    onError: () => toast.error("Errore nell'eliminazione"),
  });
}
