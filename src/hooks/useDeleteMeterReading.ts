import { useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

export function useDeleteMeterReading() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (readingId: string) => {
      const { error } = await supabase
        .from("meter_readings")
        .delete()
        .eq("id", readingId);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["meter-readings"] });
      queryClient.invalidateQueries({ queryKey: ["machines"] });
      toast.success("Lettura eliminata con successo");
    },
    onError: (error) => {
      toast.error(error instanceof Error ? error.message : "Errore nell'eliminazione");
    },
  });
}
