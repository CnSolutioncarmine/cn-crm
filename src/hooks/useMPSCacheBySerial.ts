import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useCompanyContext } from "@/contexts/CompanyContext";
import { MPSDeviceCache } from "./useMPSCache";

export function useMPSDeviceCacheBySerial(serialNumber: string | null) {
  const { currentCompany } = useCompanyContext();
  
  return useQuery({
    queryKey: ["mps-device-cache-by-serial", serialNumber, currentCompany?.id],
    queryFn: async () => {
      if (!serialNumber || !currentCompany?.id) return null;
      
      const { data, error } = await supabase
        .from("mps_device_cache")
        .select("*")
        .eq("serial_number", serialNumber)
        .eq("company_id", currentCompany.id)
        .maybeSingle();
      
      if (error) throw error;
      return data as MPSDeviceCache | null;
    },
    enabled: !!serialNumber && !!currentCompany?.id,
    staleTime: 2 * 60 * 1000, // 2 minutes
  });
}
