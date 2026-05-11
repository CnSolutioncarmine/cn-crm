import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useCompanyContext } from "@/contexts/CompanyContext";
import { toast } from "sonner";

interface Machine {
  id: string;
  serial_number: string;
  brand: string;
  model: string;
  mps_device_id: string | null;
  mps_last_sync: string | null;
  client_id: string;
  clients?: { company_name: string } | null;
}

interface MPSDevice {
  id: string;
  serialNumber: string;
  model: string;
  brand: string;
  customerName: string;
}

export function useMachinesWithMPS() {
  const { currentCompany } = useCompanyContext();
  const companyId = currentCompany?.id;
  return useQuery({
    queryKey: ["machines-mps", companyId],
    queryFn: async () => {
      if (!companyId) return [];
      const { data, error } = await supabase
        .from("machines")
        .select(`
          id,
          serial_number,
          brand,
          model,
          mps_device_id,
          mps_last_sync,
          client_id,
          clients(company_name)
        `)
        .eq("company_id", companyId)
        .order("serial_number");
      
      if (error) throw error;
      return data as Machine[];
    },
    enabled: !!companyId,
  });
}

export function useLinkMPSDevice() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async ({ machineId, mpsDeviceId }: { machineId: string; mpsDeviceId: string }) => {
      const { error } = await supabase
        .from("machines")
        .update({ 
          mps_device_id: mpsDeviceId,
          mps_last_sync: new Date().toISOString()
        })
        .eq("id", machineId);
      
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["machines-mps"] });
      toast.success("Dispositivo MPS collegato con successo");
    },
    onError: (error) => {
      toast.error("Errore durante il collegamento: " + error.message);
    },
  });
}

export function useUnlinkMPSDevice() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async (machineId: string) => {
      const { error } = await supabase
        .from("machines")
        .update({ 
          mps_device_id: null,
          mps_last_sync: null
        })
        .eq("id", machineId);
      
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["machines-mps"] });
      toast.success("Collegamento MPS rimosso");
    },
    onError: (error) => {
      toast.error("Errore: " + error.message);
    },
  });
}

export function useAutoLinkMPSDevices() {
  const queryClient = useQueryClient();
  const { currentCompany } = useCompanyContext();
  const companyId = currentCompany?.id;
  
  return useMutation({
    mutationFn: async (mpsDevices: MPSDevice[]) => {
      if (!companyId) throw new Error("Company not found");
      
      // Get all machines without MPS link
      const { data: machines, error: fetchError } = await supabase
        .from("machines")
        .select("id, serial_number")
        .eq("company_id", companyId)
        .is("mps_device_id", null);
      
      if (fetchError) throw fetchError;
      
      let linkedCount = 0;
      
      // Match by serial number (case-insensitive)
      for (const machine of machines || []) {
        const matchingDevice = mpsDevices.find(
          d => d.serialNumber.toLowerCase() === machine.serial_number.toLowerCase()
        );
        
        if (matchingDevice) {
          const { error } = await supabase
            .from("machines")
            .update({ 
              mps_device_id: matchingDevice.id,
              mps_last_sync: new Date().toISOString()
            })
            .eq("id", machine.id);
          
          if (!error) linkedCount++;
        }
      }
      
      return linkedCount;
    },
    onSuccess: (linkedCount) => {
      queryClient.invalidateQueries({ queryKey: ["machines-mps"] });
      if (linkedCount > 0) {
        toast.success(`${linkedCount} dispositivi collegati automaticamente`);
      } else {
        toast.info("Nessuna nuova corrispondenza trovata");
      }
    },
    onError: (error) => {
      toast.error("Errore durante l'auto-collegamento: " + error.message);
    },
  });
}
