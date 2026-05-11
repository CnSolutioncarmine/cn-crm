import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export interface DottoreProspect {
  id: string;
  vendor_id: string;
  ragione_sociale: string;
  forma_giuridica: string | null;
  partita_iva: string | null;
  codice_fiscale: string | null;
  email: string | null;
  telefono: string | null;
  referente: string | null;
  indirizzo: string | null;
  cap: string | null;
  citta: string | null;
  provincia: string | null;
  settore: string | null;
  notes: string | null;
  created_at: string;
}

/**
 * Schema reale (EN):
 *   business_name, vat_number, fiscal_code, legal_form, sector,
 *   address, city, province, zip_code, contact_name, contact_email, contact_phone
 * vendor_id referenzia dottore_vendors.id (NON auth.users.id)
 */
interface DbProspect {
  id: string;
  vendor_id: string;
  business_name: string;
  legal_form: string | null;
  vat_number: string | null;
  fiscal_code: string | null;
  contact_email: string | null;
  contact_phone: string | null;
  contact_name: string | null;
  address: string | null;
  zip_code: string | null;
  city: string | null;
  province: string | null;
  sector: string | null;
  notes: string | null;
  created_at: string;
}

function mapFromDb(r: DbProspect): DottoreProspect {
  return {
    id: r.id,
    vendor_id: r.vendor_id,
    ragione_sociale: r.business_name,
    forma_giuridica: r.legal_form,
    partita_iva: r.vat_number,
    codice_fiscale: r.fiscal_code,
    email: r.contact_email,
    telefono: r.contact_phone,
    referente: r.contact_name,
    indirizzo: r.address,
    cap: r.zip_code,
    citta: r.city,
    provincia: r.province,
    settore: r.sector,
    notes: r.notes,
    created_at: r.created_at,
  };
}

/**
 * Mappa la forma_giuridica del wizard (srl/spa/snc/sas/ditta_individuale/professionista/ente_pubblico)
 * sui valori ammessi dal CHECK constraint del DB (societa/professionista/ditta_individuale).
 */
function mapLegalForm(v: string | null | undefined): string | null {
  if (!v) return null;
  const x = v.toLowerCase();
  if (x === "professionista") return "professionista";
  if (x === "ditta_individuale") return "ditta_individuale";
  return "societa";
}

export function useDottoreProspects() {
  return useQuery({
    queryKey: ["dottore", "prospects"],
    queryFn: async (): Promise<DottoreProspect[]> => {
      const { data, error } = await supabase
        .from("dottore_prospects" as any)
        .select("*")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return ((data ?? []) as unknown as DbProspect[]).map(mapFromDb);
    },
  });
}

export function useCreateDottoreProspect() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (
      input: Omit<DottoreProspect, "id" | "vendor_id" | "created_at">
    ): Promise<DottoreProspect> => {
      const { data: userData } = await supabase.auth.getUser();
      if (!userData.user) throw new Error("Utente non autenticato");

      // Risolve vendor_id (dottore_vendors.id) dall'utente loggato.
      // Per staff (admin/responsabile/backoffice) potrebbe non esistere un record vendor:
      // in quel caso si tenta comunque l'insert e l'RLS staff_full_access permetterà il bypass
      // se il vendor_id è di un vendor esistente. Per ora risolviamo con la RPC.
      const { data: vendorRow, error: vendorErr } = await supabase
        .from("dottore_vendors" as any)
        .select("id")
        .eq("user_id", userData.user.id)
        .maybeSingle();
      if (vendorErr) throw vendorErr;
      const vendorId = (vendorRow as any)?.id;
      if (!vendorId) {
        throw new Error(
          "Nessun profilo vendor associato. Contatta l'amministratore per essere abilitato."
        );
      }

      const payload = {
        vendor_id: vendorId,
        business_name: input.ragione_sociale,
        legal_form: mapLegalForm(input.forma_giuridica),
        vat_number: input.partita_iva,
        fiscal_code: input.codice_fiscale,
        contact_email: input.email,
        contact_phone: input.telefono,
        contact_name: input.referente,
        address: input.indirizzo,
        zip_code: input.cap,
        city: input.citta,
        province: input.provincia,
        sector: input.settore,
        notes: input.notes,
      };

      const { data, error } = await supabase
        .from("dottore_prospects" as any)
        .insert(payload as any)
        .select()
        .single();
      if (error) throw error;
      return mapFromDb(data as unknown as DbProspect);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["dottore", "prospects"] }),
  });
}

export function useUpdateDottoreProspect() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (
      input: Partial<Omit<DottoreProspect, "id" | "vendor_id" | "created_at">> & { id: string }
    ): Promise<DottoreProspect> => {
      const { id, ...rest } = input;
      const payload: Record<string, unknown> = {};
      if (rest.ragione_sociale !== undefined) payload.business_name = rest.ragione_sociale;
      if (rest.forma_giuridica !== undefined)
        payload.legal_form = mapLegalForm(rest.forma_giuridica);
      if (rest.partita_iva !== undefined) payload.vat_number = rest.partita_iva;
      if (rest.codice_fiscale !== undefined) payload.fiscal_code = rest.codice_fiscale;
      if (rest.email !== undefined) payload.contact_email = rest.email;
      if (rest.telefono !== undefined) payload.contact_phone = rest.telefono;
      if (rest.referente !== undefined) payload.contact_name = rest.referente;
      if (rest.indirizzo !== undefined) payload.address = rest.indirizzo;
      if (rest.cap !== undefined) payload.zip_code = rest.cap;
      if (rest.citta !== undefined) payload.city = rest.citta;
      if (rest.provincia !== undefined) payload.province = rest.provincia;
      if (rest.settore !== undefined) payload.sector = rest.settore;
      if (rest.notes !== undefined) payload.notes = rest.notes;

      const { data, error } = await supabase
        .from("dottore_prospects" as any)
        .update(payload as any)
        .eq("id", id)
        .select()
        .single();
      if (error) throw error;
      return mapFromDb(data as unknown as DbProspect);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["dottore", "prospects"] }),
  });
}