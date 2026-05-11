import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuthContext } from "@/contexts/AuthContext";
import { useCompanyContext } from "@/contexts/CompanyContext";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

export interface SimulationData {
  id?: string;
  client_name: string;
  printer_model: string;
  printer_brand?: string;
  contract_type: string;
  duration_months: number;
  billing_type: string;
  payment_terms: string;
  monthly_mono: number;
  monthly_color: number;
  fee: number;
  printer_cost: number;
  accessory_cost: number;
  total_service_cost: number;
  capitale_netto: number;
  margin: number;
  margin_percent: number;
  accessories?: any[];
  cost_settings?: Record<string, any>;
  scenarios?: any[];
  notes?: string;
  created_at?: string;
}

export interface StoredSimulation extends SimulationData {
  id: string;
  company_id: string;
  user_id: string;
  created_at: string;
}

export function useCalculatorSimulations() {
  const { user } = useAuthContext();
  const { currentCompany } = useCompanyContext();
  const queryClient = useQueryClient();
  const [simulations, setSimulations] = useState<StoredSimulation[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const fetchSimulations = async () => {
    if (!user) {
      setSimulations([]);
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    try {
      let query = supabase
        .from("calculator_simulations")
        .select("*")
        .order("created_at", { ascending: false });

      if (currentCompany?.id) {
        query = query.eq("company_id", currentCompany.id);
      }

      const { data, error } = await query;

      if (error) throw error;
      
      // Transform JSONB fields
      const transformed = (data || []).map(sim => ({
        ...sim,
        accessories: Array.isArray(sim.accessories) ? sim.accessories : [],
        cost_settings: typeof sim.cost_settings === 'object' ? sim.cost_settings : {},
        scenarios: Array.isArray(sim.scenarios) ? sim.scenarios : [],
      })) as StoredSimulation[];
      
      setSimulations(transformed);
    } catch (error: any) {
      console.error("Error fetching simulations:", error);
      toast.error("Errore nel caricamento delle simulazioni");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchSimulations();
  }, [user, currentCompany?.id]);

  const saveSimulation = async (data: SimulationData): Promise<StoredSimulation | null> => {
    if (!user) {
      toast.error("Devi effettuare il login per salvare");
      return null;
    }

    try {
      const insertData = {
        user_id: user.id,
        company_id: currentCompany?.id || null,
        client_name: data.client_name || "Cliente",
        printer_model: data.printer_model,
        printer_brand: data.printer_brand,
        contract_type: data.contract_type,
        duration_months: data.duration_months,
        billing_type: data.billing_type,
        payment_terms: data.payment_terms,
        monthly_mono: data.monthly_mono,
        monthly_color: data.monthly_color,
        fee: data.fee,
        printer_cost: data.printer_cost,
        accessory_cost: data.accessory_cost,
        total_service_cost: data.total_service_cost,
        capitale_netto: data.capitale_netto,
        margin: data.margin,
        margin_percent: data.margin_percent,
        accessories: data.accessories || [],
        cost_settings: data.cost_settings || {},
        scenarios: data.scenarios || [],
        notes: data.notes,
      };

      const { data: inserted, error } = await supabase
        .from("calculator_simulations")
        .insert(insertData)
        .select()
        .single();

      if (error) throw error;

      toast.success("Simulazione salvata con successo");
      await fetchSimulations();
      
      return inserted as StoredSimulation;
    } catch (error: any) {
      console.error("Error saving simulation:", error);
      toast.error("Errore nel salvataggio della simulazione");
      return null;
    }
  };

  const deleteSimulation = async (id: string): Promise<boolean> => {
    try {
      const { error } = await supabase
        .from("calculator_simulations")
        .delete()
        .eq("id", id);

      if (error) throw error;

      toast.success("Simulazione eliminata");
      await fetchSimulations();
      return true;
    } catch (error: any) {
      console.error("Error deleting simulation:", error);
      toast.error("Errore nell'eliminazione della simulazione");
      return false;
    }
  };

  return {
    simulations,
    isLoading,
    saveSimulation,
    deleteSimulation,
    refetch: fetchSimulations,
  };
}
