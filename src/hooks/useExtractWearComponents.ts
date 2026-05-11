import { useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

interface ExtractWearComponentsParams {
  modelId: string;
  companyId: string;
}

interface ExtractWearComponentsResult {
  success: boolean;
  count: number;
  components: Array<{
    component_name: string;
    component_type: string;
    lifecycle_pages: number | null;
    lifecycle_months: number | null;
  }>;
  message?: string;
}

export function useExtractWearComponents() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ modelId, companyId }: ExtractWearComponentsParams): Promise<ExtractWearComponentsResult> => {
      const { data, error } = await supabase.functions.invoke('extract-wear-components', {
        body: { modelId, companyId }
      });

      if (error) {
        console.error('Error extracting wear components:', error);
        throw new Error(error.message || 'Errore durante l\'estrazione');
      }

      return data as ExtractWearComponentsResult;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['model-wear-components'] });
      
      if (data.count > 0) {
        toast.success(`${data.count} componenti estratti dal manuale`, {
          description: "I componenti sono stati aggiunti alla lista"
        });
      } else {
        // Show specific message from backend if available
        const description = data.message || "Prova a ri-estrarre il contenuto del manuale dalla scheda Manuali";
        toast.info('Nessun nuovo componente trovato', {
          description
        });
      }
    },
    onError: (error: Error) => {
      toast.error('Errore estrazione AI', {
        description: error.message
      });
    }
  });
}
