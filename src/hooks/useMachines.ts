import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { useCompanyContext } from "@/contexts/CompanyContext";

export type MachineStatus = "attiva" | "sospesa" | "dismessa" | "in_magazzino";
export type MachineOwnership = "noleggio" | "vendita" | "comodato" | "demo";
export type MachineType = "mono" | "colore" | "mfp";
export type MachineCategory = "stampante" | "multifunzione" | "plotter" | "computer" | "server" | "accessorio" | "software" | "altro" | "all_in_one" | "notebook" | "workstation" | "switch" | "firewall" | "access_point" | "router" | "nas" | "monitor" | "ups" | "proiettore" | "scanner" | "fax";

// Categories that have counters (printing devices)
export const CATEGORIES_WITH_COUNTERS: MachineCategory[] = ["stampante", "multifunzione", "plotter"];

export const hasCounters = (category: MachineCategory | string | null | undefined): boolean => {
  return CATEGORIES_WITH_COUNTERS.includes((category || "stampante") as MachineCategory);
};

export const machineHasColorCounter = (machineType: MachineType | string | null | undefined): boolean => {
  return machineType !== "mono";
};

export interface Machine {
  id: string;
  company_id: string | null;
  client_id: string | null;
  client_location_id: string | null;
  model_id: string | null;
  brand: string;
  model: string;
  serial_number: string;
  machine_type: MachineType;
  category: MachineCategory;
  has_color_counter: boolean;
  installation_date: string | null;
  installation_address: string | null;
  installation_city: string | null;
  installation_province: string | null;
  installation_cap: string | null;
  status: MachineStatus;
  ownership: MachineOwnership;
  ownership_bank_id: string | null;
  bank_practice_number: string | null;
  initial_counter_bw: number;
  initial_counter_color: number;
  current_counter_bw: number;
  current_counter_color: number;
  last_reading_date: string | null;
  mps_device_id: string | null;
  mps_last_sync: string | null;
  purchase_cost: number;
  residual_value: number;
  notes: string | null;
  warranty_id: string | null;
  warranty_start_date: string | null;
  warranty_end_date: string | null;
  warranty_type: string | null;
  warranty_notes: string | null;
  created_at: string;
  updated_at: string;
  client?: {
    id: string;
    company_name: string;
  } | null;
  financing_bank?: {
    id: string;
    name: string;
  } | null;
  machine_model?: {
    id: string;
    brand: string;
    model: string;
    full_name: string | null;
  } | null;
}

export interface CreateMachineData {
  client_id?: string | null;
  client_location_id?: string | null;
  model_id?: string | null;
  brand: string;
  model: string;
  serial_number: string;
  machine_type?: MachineType;
  category?: MachineCategory;
  has_color_counter?: boolean;
  installation_date?: string | null;
  installation_address?: string | null;
  installation_city?: string | null;
  installation_province?: string | null;
  installation_cap?: string | null;
  status?: MachineStatus;
  ownership?: MachineOwnership;
  ownership_bank_id?: string | null;
  bank_practice_number?: string | null;
  initial_counter_bw?: number;
  initial_counter_color?: number;
  current_counter_bw?: number;
  current_counter_color?: number;
  mps_device_id?: string | null;
  purchase_cost?: number;
  residual_value?: number;
  notes?: string | null;
}

export const useMachines = () => {
  const { currentCompany } = useCompanyContext();

  return useQuery({
    queryKey: ["machines", currentCompany?.id],
    queryFn: async () => {
      if (!currentCompany?.id) return [];
      
      const { data, error } = await supabase
        .from("machines")
        .select(`
          *,
          client:clients(id, company_name),
          financing_bank:financing_banks(id, name),
          machine_model:machine_models(id, brand, model, full_name)
        `)
        .eq("company_id", currentCompany.id)
        .order("created_at", { ascending: false });

      if (error) throw error;
      return data as Machine[];
    },
    enabled: !!currentCompany?.id,
  });
};

export const useMachine = (id: string | null) => {
  return useQuery({
    queryKey: ["machine", id],
    queryFn: async () => {
      if (!id) return null;
      const { data, error } = await supabase
        .from("machines")
        .select(`
          *,
          client:clients(id, company_name),
          financing_bank:financing_banks(id, name),
          machine_model:machine_models(id, brand, model, full_name)
        `)
        .eq("id", id)
        .single();

      if (error) throw error;
      return data as Machine;
    },
    enabled: !!id,
  });
};

export const useMachinesByClient = (clientId: string | null) => {
  return useQuery({
    queryKey: ["machines", "client", clientId],
    queryFn: async () => {
      if (!clientId) return [];
      const { data, error } = await supabase
        .from("machines")
        .select("*")
        .eq("client_id", clientId)
        .order("created_at", { ascending: false });

      if (error) throw error;
      return data as Machine[];
    },
    enabled: !!clientId,
  });
};

export const useCreateMachine = () => {
  const queryClient = useQueryClient();
  const { currentCompany } = useCompanyContext();

  return useMutation({
    mutationFn: async (machineData: CreateMachineData) => {
      if (!currentCompany?.id) throw new Error("Nessuna azienda selezionata");
      
      const { data, error } = await supabase
        .from("machines")
        .insert({ ...machineData, company_id: currentCompany.id })
        .select()
        .single();

      if (error) throw error;
      return data as Machine;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["machines"] });
      toast.success("Macchina creata con successo");
    },
    onError: (error: Error) => {
      if (error.message.includes("duplicate key")) {
        toast.error("Numero di serie già esistente");
      } else {
        toast.error("Errore nella creazione della macchina");
      }
      console.error(error);
    },
  });
};

export const useUpdateMachine = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, ...machineData }: Partial<Machine> & { id: string }) => {
      const { data, error } = await supabase
        .from("machines")
        .update(machineData)
        .eq("id", id)
        .select()
        .single();

      if (error) throw error;
      return data as Machine;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["machines"] });
      queryClient.invalidateQueries({ queryKey: ["machine", data.id] });
      toast.success("Macchina aggiornata con successo");
    },
    onError: (error) => {
      toast.error("Errore nell'aggiornamento della macchina");
      console.error(error);
    },
  });
};

export const useDeleteMachine = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("machines").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["machines"] });
      toast.success("Macchina eliminata con successo");
    },
    onError: (error) => {
      toast.error("Errore nell'eliminazione della macchina");
      console.error(error);
    },
  });
};
