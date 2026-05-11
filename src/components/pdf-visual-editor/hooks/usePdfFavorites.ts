import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

export function usePdfFavorites(userId: string | undefined) {
  const queryClient = useQueryClient();

  const favoritesQuery = useQuery({
    queryKey: ["pdf-template-favorites", userId],
    queryFn: async () => {
      if (!userId) return [];
      const { data, error } = await supabase
        .from("pdf_template_favorites")
        .select("template_id")
        .eq("user_id", userId);
      if (error) throw error;
      return data.map((f) => f.template_id);
    },
    enabled: !!userId,
  });

  const toggleFavorite = useMutation({
    mutationFn: async (templateId: string) => {
      if (!userId) throw new Error("User required");
      const isFav = favoritesQuery.data?.includes(templateId);
      if (isFav) {
        const { error } = await supabase
          .from("pdf_template_favorites")
          .delete()
          .eq("template_id", templateId)
          .eq("user_id", userId);
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from("pdf_template_favorites")
          .insert({ template_id: templateId, user_id: userId });
        if (error) throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["pdf-template-favorites"] });
    },
    onError: () => toast.error("Errore nell'aggiornamento preferiti"),
  });

  return {
    favorites: favoritesQuery.data || [],
    isLoading: favoritesQuery.isLoading,
    toggleFavorite,
    isFavorite: (templateId: string) => favoritesQuery.data?.includes(templateId) || false,
  };
}
