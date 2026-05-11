import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useCompanyContext } from "@/contexts/CompanyContext";
import { startOfMonth, endOfMonth, subMonths, format, addMonths } from "date-fns";

export interface CashFlowMetrics {
  mrr: number;
  mrrTrend: number;
  arr: number;
  netCashFlow: number;
  cashFlowTrend: number;
  pendingInvoices: number;
  pendingInvoicesCount: number;
  activeContracts: number;
  activeClients: number;
  avgContractValue: number;
  churnRate: number;
}

export interface MonthlyRevenue {
  month: string;
  income: number;
  expense: number;
  netFlow: number;
}

export interface ContractDistribution {
  type: string;
  count: number;
  value: number;
}

export interface TopClient {
  id: string;
  name: string;
  totalRevenue: number;
  activeContracts: number;
  machines: number;
  trend: "up" | "down" | "stable";
}

export interface ForecastData {
  month: string;
  projected: number;
  contracts: number;
}

export interface ExpiringContract {
  id: string;
  contractNumber: string;
  clientName: string;
  endDate: string;
  monthlyFee: number;
  daysUntilExpiry: number;
}

export function useCashFlowMetrics() {
  const { currentCompany } = useCompanyContext();

  return useQuery({
    queryKey: ["cash-flow-metrics", currentCompany?.id],
    queryFn: async (): Promise<CashFlowMetrics> => {
      const now = new Date();
      const currentMonthStart = startOfMonth(now);
      const currentMonthEnd = endOfMonth(now);
      const lastMonthStart = startOfMonth(subMonths(now, 1));
      const lastMonthEnd = endOfMonth(subMonths(now, 1));

      // Get current MRR from active contracts
      let contractsQuery = supabase
        .from("contracts")
        .select("monthly_fee")
        .eq("status", "attivo");

      if (currentCompany?.id) {
        contractsQuery = contractsQuery.eq("company_id", currentCompany.id);
      }

      const { data: activeContracts } = await contractsQuery;
      const mrr = activeContracts?.reduce((sum, c) => sum + (c.monthly_fee || 0), 0) || 0;

      // Get last month MRR for trend calculation
      let lastMonthContractsQuery = supabase
        .from("contracts")
        .select("monthly_fee")
        .eq("status", "attivo")
        .lte("start_date", format(lastMonthEnd, "yyyy-MM-dd"));

      if (currentCompany?.id) {
        lastMonthContractsQuery = lastMonthContractsQuery.eq("company_id", currentCompany.id);
      }

      const { data: lastMonthContracts } = await lastMonthContractsQuery;
      const lastMrr = lastMonthContracts?.reduce((sum, c) => sum + (c.monthly_fee || 0), 0) || 0;
      const mrrTrend = lastMrr > 0 ? ((mrr - lastMrr) / lastMrr) * 100 : 0;

      // Get pending invoices
      let invoicesQuery = supabase
        .from("invoices")
        .select("total_amount")
        .neq("status", "pagata");

      if (currentCompany?.id) {
        invoicesQuery = invoicesQuery.eq("company_id", currentCompany.id);
      }

      const { data: pendingInvoicesData } = await invoicesQuery;
      const pendingInvoices = pendingInvoicesData?.reduce((sum, i) => sum + (i.total_amount || 0), 0) || 0;

      // Get paid invoices this month (income)
      let paidInvoicesQuery = supabase
        .from("invoices")
        .select("total_amount")
        .eq("status", "pagata")
        .gte("payment_date", format(currentMonthStart, "yyyy-MM-dd"))
        .lte("payment_date", format(currentMonthEnd, "yyyy-MM-dd"));

      if (currentCompany?.id) {
        paidInvoicesQuery = paidInvoicesQuery.eq("company_id", currentCompany.id);
      }

      const { data: paidInvoices } = await paidInvoicesQuery;
      const monthlyIncome = paidInvoices?.reduce((sum, i) => sum + (i.total_amount || 0), 0) || 0;

      // Get reimbursed expenses this month
      const { data: expenses } = await supabase
        .from("expense_reports")
        .select("total_amount")
        .eq("status", "rimborsata")
        .gte("reimbursed_at", format(currentMonthStart, "yyyy-MM-dd"))
        .lte("reimbursed_at", format(currentMonthEnd, "yyyy-MM-dd"));

      const monthlyExpenses = expenses?.reduce((sum, e) => sum + (e.total_amount || 0), 0) || 0;
      const netCashFlow = monthlyIncome - monthlyExpenses;

      // Get last month cash flow for trend
      let lastMonthPaidQuery = supabase
        .from("invoices")
        .select("total_amount")
        .eq("status", "pagata")
        .gte("payment_date", format(lastMonthStart, "yyyy-MM-dd"))
        .lte("payment_date", format(lastMonthEnd, "yyyy-MM-dd"));

      if (currentCompany?.id) {
        lastMonthPaidQuery = lastMonthPaidQuery.eq("company_id", currentCompany.id);
      }

      const { data: lastMonthPaid } = await lastMonthPaidQuery;
      const lastMonthIncome = lastMonthPaid?.reduce((sum, i) => sum + (i.total_amount || 0), 0) || 0;

      const { data: lastMonthExpenses } = await supabase
        .from("expense_reports")
        .select("total_amount")
        .eq("status", "rimborsata")
        .gte("reimbursed_at", format(lastMonthStart, "yyyy-MM-dd"))
        .lte("reimbursed_at", format(lastMonthEnd, "yyyy-MM-dd"));

      const lastMonthExpenseTotal = lastMonthExpenses?.reduce((sum, e) => sum + (e.total_amount || 0), 0) || 0;
      const lastNetCashFlow = lastMonthIncome - lastMonthExpenseTotal;
      const cashFlowTrend = lastNetCashFlow !== 0 ? ((netCashFlow - lastNetCashFlow) / Math.abs(lastNetCashFlow)) * 100 : 0;

      // Get active contracts count
      let activeContractsCountQuery = supabase
        .from("contracts")
        .select("id", { count: "exact" })
        .eq("status", "attivo");

      if (currentCompany?.id) {
        activeContractsCountQuery = activeContractsCountQuery.eq("company_id", currentCompany.id);
      }

      const { count: activeContractsCount } = await activeContractsCountQuery;

      // Get active clients count
      let clientsQuery = supabase
        .from("clients")
        .select("id", { count: "exact" })
        .eq("status", "attivo");

      if (currentCompany?.id) {
        clientsQuery = clientsQuery.eq("company_id", currentCompany.id);
      }

      const { count: activeClientsCount } = await clientsQuery;

      // Calculate average contract value
      const avgContractValue = activeContractsCount ? mrr / activeContractsCount : 0;

      // Calculate churn rate (contracts ended this year / total contracts)
      const yearStart = new Date(now.getFullYear(), 0, 1);
      
      let endedContractsQuery = supabase
        .from("contracts")
        .select("id", { count: "exact" })
        .in("status", ["scaduto", "cessato"])
        .gte("end_date", format(yearStart, "yyyy-MM-dd"));

      if (currentCompany?.id) {
        endedContractsQuery = endedContractsQuery.eq("company_id", currentCompany.id);
      }

      const { count: endedContracts } = await endedContractsQuery;

      let totalContractsQuery = supabase
        .from("contracts")
        .select("id", { count: "exact" });

      if (currentCompany?.id) {
        totalContractsQuery = totalContractsQuery.eq("company_id", currentCompany.id);
      }

      const { count: totalContracts } = await totalContractsQuery;

      const churnRate = totalContracts ? ((endedContracts || 0) / totalContracts) * 100 : 0;

      return {
        mrr,
        mrrTrend,
        arr: mrr * 12,
        netCashFlow,
        cashFlowTrend,
        pendingInvoices,
        pendingInvoicesCount: pendingInvoicesData?.length || 0,
        activeContracts: activeContractsCount || 0,
        activeClients: activeClientsCount || 0,
        avgContractValue,
        churnRate,
      };
    },
    enabled: true,
  });
}

export function useMonthlyRevenue(months: number = 12) {
  const { currentCompany } = useCompanyContext();

  return useQuery({
    queryKey: ["monthly-revenue", currentCompany?.id, months],
    queryFn: async (): Promise<MonthlyRevenue[]> => {
      const result: MonthlyRevenue[] = [];
      const now = new Date();

      for (let i = months - 1; i >= 0; i--) {
        const monthDate = subMonths(now, i);
        const monthStart = startOfMonth(monthDate);
        const monthEnd = endOfMonth(monthDate);
        const monthLabel = format(monthDate, "MMM yyyy");

        // Get income from paid invoices
        let incomeQuery = supabase
          .from("invoices")
          .select("total_amount")
          .eq("status", "pagata")
          .gte("payment_date", format(monthStart, "yyyy-MM-dd"))
          .lte("payment_date", format(monthEnd, "yyyy-MM-dd"));

        if (currentCompany?.id) {
          incomeQuery = incomeQuery.eq("company_id", currentCompany.id);
        }

        const { data: incomeData } = await incomeQuery;
        const income = incomeData?.reduce((sum, i) => sum + (i.total_amount || 0), 0) || 0;

        // Get expenses from reimbursed expense reports
        const { data: expenseData } = await supabase
          .from("expense_reports")
          .select("total_amount")
          .eq("status", "rimborsata")
          .gte("reimbursed_at", format(monthStart, "yyyy-MM-dd"))
          .lte("reimbursed_at", format(monthEnd, "yyyy-MM-dd"));

        const expense = expenseData?.reduce((sum, e) => sum + (e.total_amount || 0), 0) || 0;

        result.push({
          month: monthLabel,
          income,
          expense,
          netFlow: income - expense,
        });
      }

      return result;
    },
  });
}

export function useContractDistribution() {
  const { currentCompany } = useCompanyContext();

  return useQuery({
    queryKey: ["contract-distribution", currentCompany?.id],
    queryFn: async (): Promise<ContractDistribution[]> => {
      let query = supabase
        .from("contracts")
        .select("contract_type, monthly_fee")
        .eq("status", "attivo");

      if (currentCompany?.id) {
        query = query.eq("company_id", currentCompany.id);
      }

      const { data } = await query;

      const distribution: Record<string, { count: number; value: number }> = {};

      data?.forEach((contract) => {
        const type = contract.contract_type || "altro";
        if (!distribution[type]) {
          distribution[type] = { count: 0, value: 0 };
        }
        distribution[type].count++;
        distribution[type].value += contract.monthly_fee || 0;
      });

      const typeLabels: Record<string, string> = {
        noleggio: "Noleggio",
        full_service: "Full Service",
        pay_per_copy: "Pay per Copy",
        assistenza: "Assistenza",
        altro: "Altro",
      };

      return Object.entries(distribution).map(([type, data]) => ({
        type: typeLabels[type] || type,
        count: data.count,
        value: data.value,
      }));
    },
  });
}

export function useTopClients(limit: number = 10) {
  const { currentCompany } = useCompanyContext();

  return useQuery({
    queryKey: ["top-clients", currentCompany?.id, limit],
    queryFn: async (): Promise<TopClient[]> => {
      // Get all clients with their invoices and contracts
      let clientsQuery = supabase
        .from("clients")
        .select(`
          id,
          company_name,
          contracts!contracts_client_id_fkey(id, monthly_fee, status),
          machines!machines_client_id_fkey(id),
          invoices!invoices_client_id_fkey(total_amount, status)
        `)
        .eq("status", "attivo");

      if (currentCompany?.id) {
        clientsQuery = clientsQuery.eq("company_id", currentCompany.id);
      }

      const { data: clients } = await clientsQuery;

      const topClients: TopClient[] = (clients || [])
        .map((client) => {
          const activeContracts = (client.contracts || []).filter(
            (c: { status: string }) => c.status === "attivo"
          ).length;
          
          const paidInvoices = (client.invoices || []).filter(
            (i: { status: string }) => i.status === "pagata"
          );
          
          const totalRevenue = paidInvoices.reduce(
            (sum: number, i: { total_amount: number }) => sum + (i.total_amount || 0),
            0
          );

          return {
            id: client.id,
            name: client.company_name,
            totalRevenue,
            activeContracts,
            machines: (client.machines || []).length,
            trend: "stable" as const,
          };
        })
        .sort((a, b) => b.totalRevenue - a.totalRevenue)
        .slice(0, limit);

      return topClients;
    },
  });
}

export function useForecast(months: number = 6) {
  const { currentCompany } = useCompanyContext();

  return useQuery({
    queryKey: ["revenue-forecast", currentCompany?.id, months],
    queryFn: async (): Promise<ForecastData[]> => {
      const now = new Date();
      const result: ForecastData[] = [];

      // Get current MRR
      let contractsQuery = supabase
        .from("contracts")
        .select("monthly_fee, end_date")
        .eq("status", "attivo");

      if (currentCompany?.id) {
        contractsQuery = contractsQuery.eq("company_id", currentCompany.id);
      }

      const { data: contracts } = await contractsQuery;

      for (let i = 1; i <= months; i++) {
        const futureDate = addMonths(now, i);
        const monthLabel = format(futureDate, "MMM yyyy");

        // Calculate projected revenue based on contracts still active at that date
        const activeAtDate = contracts?.filter((c) => {
          const endDate = new Date(c.end_date);
          return endDate >= futureDate;
        }) || [];

        const projected = activeAtDate.reduce((sum, c) => sum + (c.monthly_fee || 0), 0);

        result.push({
          month: monthLabel,
          projected,
          contracts: activeAtDate.length,
        });
      }

      return result;
    },
  });
}

export function useExpiringContracts(days: number = 90) {
  const { currentCompany } = useCompanyContext();

  return useQuery({
    queryKey: ["expiring-contracts", currentCompany?.id, days],
    queryFn: async (): Promise<ExpiringContract[]> => {
      const now = new Date();
      const futureDate = addMonths(now, Math.ceil(days / 30));

      let query = supabase
        .from("contracts")
        .select(`
          id,
          contract_number,
          end_date,
          monthly_fee,
          clients!contracts_client_id_fkey(company_name)
        `)
        .eq("status", "attivo")
        .gte("end_date", format(now, "yyyy-MM-dd"))
        .lte("end_date", format(futureDate, "yyyy-MM-dd"))
        .order("end_date", { ascending: true });

      if (currentCompany?.id) {
        query = query.eq("company_id", currentCompany.id);
      }

      const { data } = await query;

      return (data || []).map((contract) => {
        const endDate = new Date(contract.end_date);
        const daysUntilExpiry = Math.ceil((endDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));

        return {
          id: contract.id,
          contractNumber: contract.contract_number,
          clientName: (contract.clients as { company_name: string })?.company_name || "N/A",
          endDate: contract.end_date,
          monthlyFee: contract.monthly_fee,
          daysUntilExpiry,
        };
      });
    },
  });
}
