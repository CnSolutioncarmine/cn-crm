import { useMemo } from "react";
import { useClients } from "./useClients";
import { useMachines } from "./useMachines";
import { useContracts } from "./useContracts";
import { useRentalQuotes } from "./useRentalQuotes";
import { useSalesQuotes } from "./useSalesQuotes";
import { useMPSFleetStats } from "./useMPSFleetStats";
import { startOfMonth, subMonths, isAfter } from "date-fns";

export interface DashboardStats {
  // MRR (Monthly Recurring Revenue)
  mrr: number;
  mrrChange: { value: string; trend: "up" | "down" } | null;
  
  // Preventivi
  quotesCount: number;
  quotesThisMonth: number;
  
  // Clienti
  clientsCount: number;
  activeClientsCount: number;
  newClientsThisMonth: number;
  
  // Macchine
  machinesCount: number;
  activeMachinesCount: number;
  newMachinesThisMonth: number;
  
  // MPS Fleet
  mpsDevicesTotal: number;
  mpsDevicesOnline: number;
  mpsDevicesOffline: number;
  mpsCriticalToner: number;
  mpsLowToner: number;
  mpsTotalPages: number;
  mpsAvgToner: number;
  
  // Loading state
  isLoading: boolean;
}

export function useDashboardStats(): DashboardStats {
  const { data: clients, isLoading: loadingClients } = useClients();
  const { data: machines, isLoading: loadingMachines } = useMachines();
  const { data: contracts, isLoading: loadingContracts } = useContracts();
  const { data: rentalQuotes, isLoading: loadingRental } = useRentalQuotes();
  const { data: salesQuotes, isLoading: loadingSales } = useSalesQuotes();
  const { stats: mpsStats, isLoading: loadingMPS } = useMPSFleetStats();
  
  const isLoading = loadingClients || loadingMachines || loadingContracts || loadingRental || loadingSales || loadingMPS;
  
  const stats = useMemo(() => {
    const now = new Date();
    const thisMonthStart = startOfMonth(now);
    
    // MRR: somma monthly_fee contratti attivi
    const activeContracts = (contracts || []).filter(c => c.status === "attivo");
    const mrr = activeContracts.reduce((sum, c) => sum + (c.monthly_fee || 0), 0);
    
    // MRR mese precedente
    const lastMonthContracts = activeContracts.filter(c => 
      new Date(c.created_at) < thisMonthStart
    );
    const lastMonthMrr = lastMonthContracts.reduce((sum, c) => sum + (c.monthly_fee || 0), 0);
    
    let mrrChange: { value: string; trend: "up" | "down" } | null = null;
    if (lastMonthMrr > 0) {
      const changePercent = ((mrr - lastMonthMrr) / lastMonthMrr) * 100;
      mrrChange = {
        value: `${changePercent > 0 ? "+" : ""}${changePercent.toFixed(1)}%`,
        trend: changePercent >= 0 ? "up" : "down"
      };
    }
    
    // Preventivi
    const allQuotes = [...(rentalQuotes || []), ...(salesQuotes || [])];
    const quotesCount = allQuotes.length;
    const quotesThisMonth = allQuotes.filter(q => 
      isAfter(new Date(q.created_at), thisMonthStart)
    ).length;
    
    // Clienti
    const clientsList = clients || [];
    const clientsCount = clientsList.length;
    const activeClientsCount = clientsList.filter(c => c.status === "attivo").length;
    const newClientsThisMonth = clientsList.filter(c => 
      isAfter(new Date(c.created_at), thisMonthStart)
    ).length;
    
    // Macchine
    const machinesList = machines || [];
    const machinesCount = machinesList.length;
    const activeMachinesCount = machinesList.filter(m => m.status === "attiva").length;
    const newMachinesThisMonth = machinesList.filter(m => 
      isAfter(new Date(m.created_at), thisMonthStart)
    ).length;
    
    return {
      mrr,
      mrrChange,
      quotesCount,
      quotesThisMonth,
      clientsCount,
      activeClientsCount,
      newClientsThisMonth,
      machinesCount,
      activeMachinesCount,
      newMachinesThisMonth,
      // MPS Fleet stats
      mpsDevicesTotal: mpsStats.totalDevices,
      mpsDevicesOnline: mpsStats.onlineDevices,
      mpsDevicesOffline: mpsStats.offlineDevices,
      mpsCriticalToner: mpsStats.criticalToner,
      mpsLowToner: mpsStats.lowToner,
      mpsTotalPages: mpsStats.totalPages,
      mpsAvgToner: mpsStats.avgTonerLevel,
      isLoading,
    };
  }, [clients, machines, contracts, rentalQuotes, salesQuotes, mpsStats, isLoading]);
  
  return stats;
}
