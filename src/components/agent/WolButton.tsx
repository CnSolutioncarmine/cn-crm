import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useCompanyContext } from "@/contexts/CompanyContext";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { Zap, Loader2 } from "lucide-react";

interface WolButtonProps {
  mpsDeviceId: string;
  macAddress: string | null;
  isOffline: boolean;
}

export default function WolButton({ mpsDeviceId, macAddress, isOffline }: WolButtonProps) {
  const { currentCompany } = useCompanyContext();
  const queryClient = useQueryClient();

  const sendWol = useMutation({
    mutationFn: async () => {
      if (!macAddress) throw new Error("Indirizzo MAC non disponibile");
      if (!currentCompany?.id) throw new Error("Azienda non selezionata");

      const { error } = await supabase.from("wol_commands").insert({
        company_id: currentCompany.id,
        mps_device_id: mpsDeviceId,
        mac_address: macAddress,
        status: "pending",
      });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["wol-commands"] });
      toast.success("Comando Wake-on-LAN inviato! L'agent lo eseguirà alla prossima sincronizzazione.");
    },
    onError: (e: any) => toast.error(e.message),
  });

  if (!isOffline || !macAddress) return null;

  return (
    <Button
      size="sm"
      variant="outline"
      onClick={(e) => { e.stopPropagation(); sendWol.mutate(); }}
      disabled={sendWol.isPending}
      title="Invia Wake-on-LAN"
    >
      {sendWol.isPending ? <Loader2 className="h-4 w-4 mr-1 animate-spin" /> : <Zap className="h-4 w-4 mr-1" />}
      WoL
    </Button>
  );
}
