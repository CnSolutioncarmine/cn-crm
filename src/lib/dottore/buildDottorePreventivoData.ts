import { supabase } from "@/integrations/supabase/client";
import type { PreventivoData } from "@/lib/preventivoPdfGenerator";

/**
 * Recupera dalla edge function `generate-dottore-preventivo-pdf` il payload
 * `PreventivoData` pronto per il generatore client `generatePreventivoPdf`.
 * Il PDF generato avrà lo stesso layout Navy del "Preventivo Noleggio" CRM.
 */
export async function buildPreventivoDataFromDottore(
  preventivoId: string
): Promise<{ data: PreventivoData; numero: string }> {
  const { data, error } = await supabase.functions.invoke(
    "generate-dottore-preventivo-pdf",
    { body: { preventivo_id: preventivoId } }
  );
  if (error) throw error;
  if (!data?.data) throw new Error("Risposta non valida");
  return { data: data.data as PreventivoData, numero: data.numero };
}