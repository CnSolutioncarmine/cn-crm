import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { useCompanyContext } from "@/contexts/CompanyContext";

export type VehicleStatus = 'attivo' | 'manutenzione' | 'dismesso';
export type FuelType = 'benzina' | 'diesel' | 'gpl' | 'metano' | 'elettrico' | 'ibrido';
export type VehicleType = 'auto' | 'furgone' | 'moto';

export interface Vehicle {
  id: string;
  company_id: string | null;
  license_plate: string;
  brand: string;
  model: string;
  year: number | null;
  vehicle_type: string;
  fuel_type: string;
  fuel_cost_per_liter: number | null;
  km_cost: number | null;
  avg_consumption_km_per_liter: number | null;
  daily_cost: number | null;
  current_km: number | null;
  insurance_expiry: string | null;
  tax_expiry: string | null;
  revision_expiry: string | null;
  last_service_date: string | null;
  next_service_km: number | null;
  assigned_employee_id: string | null;
  status: VehicleStatus;
  notes: string | null;
  is_rental: boolean;
  monthly_rental_fee: number | null;
  created_at: string;
  updated_at: string;
  assigned_employee?: {
    first_name: string;
    last_name: string;
  };
}

export interface VehicleMaintenanceLog {
  id: string;
  vehicle_id: string;
  maintenance_type: string;
  maintenance_date: string;
  km_at_maintenance: number | null;
  cost: number | null;
  description: string | null;
  next_maintenance_date: string | null;
  next_maintenance_km: number | null;
  performed_by: string | null;
  invoice_number: string | null;
  created_at: string;
}

export interface VehicleFuelLog {
  id: string;
  vehicle_id: string;
  employee_id: string | null;
  refuel_date: string;
  km_at_refuel: number;
  liters: number;
  cost_per_liter: number | null;
  total_cost: number;
  fuel_type: string | null;
  station: string | null;
  is_full_tank: boolean;
  notes: string | null;
  created_at: string;
  employee?: {
    first_name: string;
    last_name: string;
  };
}

export function useVehicles() {
  const { currentCompany } = useCompanyContext();

  return useQuery({
    queryKey: ["vehicles", currentCompany?.id],
    queryFn: async () => {
      if (!currentCompany?.id) return [];
      
      const { data, error } = await supabase
        .from("company_vehicles")
        .select(`
          *,
          assigned_employee:employees!company_vehicles_assigned_employee_id_fkey(first_name, last_name)
        `)
        .eq("company_id", currentCompany.id)
        .order("license_plate", { ascending: true });

      if (error) throw error;
      return data as Vehicle[];
    },
    enabled: !!currentCompany?.id,
  });
}

export function useVehicle(id: string | undefined) {
  return useQuery({
    queryKey: ["vehicles", id],
    queryFn: async () => {
      if (!id) return null;
      const { data, error } = await supabase
        .from("company_vehicles")
        .select(`
          *,
          assigned_employee:employees!company_vehicles_assigned_employee_id_fkey(first_name, last_name)
        `)
        .eq("id", id)
        .single();

      if (error) throw error;
      return data as Vehicle;
    },
    enabled: !!id,
  });
}

export interface VehicleCreateData {
  license_plate: string;
  brand: string;
  model: string;
  year?: number | null;
  vehicle_type?: string;
  fuel_type?: string;
  fuel_cost_per_liter?: number | null;
  km_cost?: number | null;
  avg_consumption_km_per_liter?: number | null;
  current_km?: number | null;
  insurance_expiry?: string | null;
  tax_expiry?: string | null;
  revision_expiry?: string | null;
  last_service_date?: string | null;
  next_service_km?: number | null;
  assigned_employee_id?: string | null;
  status?: VehicleStatus;
  notes?: string | null;
}

export function useCreateVehicle() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { currentCompany } = useCompanyContext();

  return useMutation({
    mutationFn: async (data: VehicleCreateData) => {
      if (!currentCompany?.id) throw new Error("Nessuna azienda selezionata");
      
      const { data: result, error } = await supabase
        .from("company_vehicles")
        .insert({
          license_plate: data.license_plate,
          brand: data.brand,
          model: data.model,
          year: data.year,
          vehicle_type: data.vehicle_type,
          fuel_type: data.fuel_type,
          fuel_cost_per_liter: data.fuel_cost_per_liter,
          km_cost: data.km_cost,
          avg_consumption_km_per_liter: data.avg_consumption_km_per_liter,
          current_km: data.current_km,
          insurance_expiry: data.insurance_expiry,
          tax_expiry: data.tax_expiry,
          revision_expiry: data.revision_expiry,
          last_service_date: data.last_service_date,
          next_service_km: data.next_service_km,
          assigned_employee_id: data.assigned_employee_id,
          status: data.status,
          notes: data.notes,
          company_id: currentCompany.id,
        })
        .select()
        .single();

      if (error) throw error;
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["vehicles"] });
      toast({
        title: "Veicolo creato",
        description: "Il veicolo è stato aggiunto con successo.",
      });
    },
    onError: (error) => {
      toast({
        title: "Errore",
        description: "Impossibile creare il veicolo: " + error.message,
        variant: "destructive",
      });
    },
  });
}

export function useUpdateVehicle() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async ({ id, ...data }: Partial<Vehicle> & { id: string }) => {
      const { data: result, error } = await supabase
        .from("company_vehicles")
        .update(data)
        .eq("id", id)
        .select()
        .single();

      if (error) throw error;
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["vehicles"] });
      toast({
        title: "Veicolo aggiornato",
        description: "Le modifiche sono state salvate.",
      });
    },
    onError: (error) => {
      toast({
        title: "Errore",
        description: "Impossibile aggiornare il veicolo: " + error.message,
        variant: "destructive",
      });
    },
  });
}

export function useDeleteVehicle() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from("company_vehicles")
        .delete()
        .eq("id", id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["vehicles"] });
      toast({
        title: "Veicolo eliminato",
        description: "Il veicolo è stato rimosso.",
      });
    },
    onError: (error) => {
      toast({
        title: "Errore",
        description: "Impossibile eliminare il veicolo: " + error.message,
        variant: "destructive",
      });
    },
  });
}

// Maintenance logs
export function useVehicleMaintenanceLogs(vehicleId: string | undefined) {
  return useQuery({
    queryKey: ["vehicle_maintenance", vehicleId],
    queryFn: async () => {
      if (!vehicleId) return [];
      const { data, error } = await supabase
        .from("vehicle_maintenance_log")
        .select("*")
        .eq("vehicle_id", vehicleId)
        .order("maintenance_date", { ascending: false });

      if (error) throw error;
      return data as VehicleMaintenanceLog[];
    },
    enabled: !!vehicleId,
  });
}

export function useCreateMaintenanceLog() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async (data: { vehicle_id: string; maintenance_type: string; maintenance_date: string } & Partial<Omit<VehicleMaintenanceLog, 'id' | 'created_at' | 'vehicle_id' | 'maintenance_type' | 'maintenance_date'>>) => {
      const { data: result, error } = await supabase
        .from("vehicle_maintenance_log")
        .insert([data])
        .select()
        .single();

      if (error) throw error;
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["vehicle_maintenance"] });
      toast({
        title: "Manutenzione registrata",
        description: "Il record di manutenzione è stato salvato.",
      });
    },
    onError: (error) => {
      toast({
        title: "Errore",
        description: error.message,
        variant: "destructive",
      });
    },
  });
}

// Fuel logs
export function useVehicleFuelLogs(vehicleId: string | undefined) {
  return useQuery({
    queryKey: ["vehicle_fuel", vehicleId],
    queryFn: async () => {
      if (!vehicleId) return [];
      const { data, error } = await supabase
        .from("vehicle_fuel_log")
        .select(`
          *,
          employee:employees!vehicle_fuel_log_employee_id_fkey(first_name, last_name)
        `)
        .eq("vehicle_id", vehicleId)
        .order("refuel_date", { ascending: false });

      if (error) throw error;
      return data as VehicleFuelLog[];
    },
    enabled: !!vehicleId,
  });
}

export function useCreateFuelLog() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async (data: { vehicle_id: string; refuel_date: string; km_at_refuel: number; liters: number; total_cost: number } & Partial<Omit<VehicleFuelLog, 'id' | 'created_at' | 'employee' | 'vehicle_id' | 'refuel_date' | 'km_at_refuel' | 'liters' | 'total_cost'>>) => {
      const { data: result, error } = await supabase
        .from("vehicle_fuel_log")
        .insert([data])
        .select()
        .single();

      if (error) throw error;
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["vehicle_fuel"] });
      toast({
        title: "Rifornimento registrato",
        description: "Il rifornimento è stato salvato.",
      });
    },
    onError: (error) => {
      toast({
        title: "Errore",
        description: error.message,
        variant: "destructive",
      });
    },
  });
}
