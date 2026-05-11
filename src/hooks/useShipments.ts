import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { useCompanyContext } from "@/contexts/CompanyContext";

export interface ShipmentItem {
  modello: string;
  quantita: number;
}

export interface Shipment {
  id: string;
  cliente: string;
  indirizzo: string;
  citta: string;
  cap?: string;
  provincia: string;
  zona_id: number | null;
  giorno: string | null;
  items: ShipmentItem[];
  priorita: "normale" | "urgente";
  ordine_giro: number;
  distanza_km: number;
  alert: boolean;
  note: string | null;
  ddt: string | null;
  telefono: string | null;
  email: string | null;
  client_id: string | null;
  created_by: string | null;
  assigned_to: string | null;
  created_at: string;
  updated_at: string;
  tipo_spedizione: "toner" | "cancelleria";
  matricola?: string | null;
  modello?: string | null;
  // Toner fields
  toner_nero_livello?: number | null;
  toner_nero_data_esaurimento?: string | null;
  toner_nero_copertura?: number | null;
  toner_nero_scorta?: number;
  toner_nero_da_spedire?: boolean;
  toner_magenta_livello?: number | null;
  toner_magenta_data_esaurimento?: string | null;
  toner_magenta_copertura?: number | null;
  toner_magenta_scorta?: number;
  toner_magenta_da_spedire?: boolean;
  toner_giallo_livello?: number | null;
  toner_giallo_data_esaurimento?: string | null;
  toner_giallo_copertura?: number | null;
  toner_giallo_scorta?: number;
  toner_giallo_da_spedire?: boolean;
  toner_ciano_livello?: number | null;
  toner_ciano_data_esaurimento?: string | null;
  toner_ciano_copertura?: number | null;
  toner_ciano_scorta?: number;
  toner_ciano_da_spedire?: boolean;
  vaschetta_livello?: number | null;
  vaschetta_data_esaurimento?: string | null;
  vaschetta_scorta?: number;
  vaschetta_da_spedire?: boolean;
  tamburo_livello?: number | null;
  tamburo_data_esaurimento?: string | null;
  tamburo_scorta?: number;
  tamburo_da_spedire?: boolean;
  copertura_non_disponibile?: boolean;
  shipping_zones?: {
    id: number;
    nome: string;
    colore: string;
    giorno: string;
  } | null;
}

export interface ShipmentHistory {
  id: string;
  shipment_id: string | null;
  cliente: string;
  indirizzo: string;
  citta: string;
  provincia: string;
  zona_id: number | null;
  giorno: string | null;
  items: ShipmentItem[];
  priorita: "normale" | "urgente";
  ordine_giro: number;
  distanza_km: number;
  note: string | null;
  ddt: string | null;
  telefono: string | null;
  email: string | null;
  client_id: string | null;
  completed_by: string | null;
  delivery_date: string;
  created_at: string;
  tipo_spedizione?: string;
  matricola?: string | null;
  modello?: string | null;
  // Toner fields
  toner_nero_livello?: number | null;
  toner_nero_da_spedire?: boolean;
  toner_magenta_livello?: number | null;
  toner_magenta_da_spedire?: boolean;
  toner_giallo_livello?: number | null;
  toner_giallo_da_spedire?: boolean;
  toner_ciano_livello?: number | null;
  toner_ciano_da_spedire?: boolean;
  vaschetta_livello?: number | null;
  vaschetta_da_spedire?: boolean;
  tamburo_livello?: number | null;
  tamburo_da_spedire?: boolean;
  shipping_zones?: {
    id: number;
    nome: string;
    colore: string;
  } | null;
}

export function useShipments(filters?: {
  zona_id?: number;
  priorita?: "normale" | "urgente";
  giorno?: string;
  citta?: string;
}) {
  const { currentCompany } = useCompanyContext();

  return useQuery({
    queryKey: ["shipments", currentCompany?.id, filters],
    queryFn: async () => {
      if (!currentCompany?.id) return [];
      
      let query = supabase
        .from("shipments")
        .select(`*, shipping_zones (id, nome, colore, giorno)`)
        .eq("company_id", currentCompany.id)
        .order("ordine_giro");

      if (filters?.zona_id) query = query.eq("zona_id", filters.zona_id);
      if (filters?.priorita) query = query.eq("priorita", filters.priorita);
      if (filters?.giorno) query = query.eq("giorno", filters.giorno);
      if (filters?.citta) query = query.ilike("citta", `%${filters.citta}%`);

      const { data, error } = await query;
      if (error) throw error;
      return data as unknown as Shipment[];
    },
    enabled: !!currentCompany?.id,
  });
}

export function useTodayShipments() {
  const { currentCompany } = useCompanyContext();
  const dayNames = ["domenica", "lunedi", "martedi", "mercoledi", "giovedi", "venerdi", "sabato"];
  const todayName = dayNames[new Date().getDay()];

  return useQuery({
    queryKey: ["shipments", "today", currentCompany?.id, todayName],
    queryFn: async () => {
      if (!currentCompany?.id) return [];
      
      const { data, error } = await supabase
        .from("shipments")
        .select(`*, shipping_zones (id, nome, colore, giorno)`)
        .eq("company_id", currentCompany.id)
        .eq("giorno", todayName)
        .order("ordine_giro");
      if (error) throw error;
      return data as unknown as Shipment[];
    },
    enabled: !!currentCompany?.id,
  });
}

export function useShipmentHistory(filters?: { cliente?: string; from?: string; to?: string }) {
  const { currentCompany } = useCompanyContext();

  return useQuery({
    queryKey: ["shipment-history", currentCompany?.id, filters],
    queryFn: async () => {
      if (!currentCompany?.id) return [];
      
      let query = supabase
        .from("shipment_history")
        .select(`*, shipping_zones (id, nome, colore)`)
        .eq("company_id", currentCompany.id)
        .order("delivery_date", { ascending: false });

      if (filters?.cliente) query = query.ilike("cliente", `%${filters.cliente}%`);
      if (filters?.from) query = query.gte("delivery_date", filters.from);
      if (filters?.to) query = query.lte("delivery_date", filters.to);

      const { data, error } = await query;
      if (error) throw error;
      return data as unknown as ShipmentHistory[];
    },
    enabled: !!currentCompany?.id,
  });
}

export function useCreateShipment() {
  const queryClient = useQueryClient();
  const { currentCompany } = useCompanyContext();

  return useMutation({
    mutationFn: async (shipment: Omit<Shipment, "id" | "created_at" | "updated_at" | "shipping_zones" | "created_by">) => {
      if (!currentCompany?.id) throw new Error("Nessuna azienda selezionata");
      
      const { data: userData } = await supabase.auth.getUser();
      const insertData: Record<string, unknown> = {
        company_id: currentCompany.id,
        cliente: shipment.cliente,
        indirizzo: shipment.indirizzo,
        citta: shipment.citta,
        provincia: shipment.provincia,
        zona_id: shipment.zona_id,
        giorno: shipment.giorno,
        items: shipment.items as unknown as object,
        priorita: shipment.priorita,
        ordine_giro: shipment.ordine_giro,
        distanza_km: shipment.distanza_km,
        alert: shipment.alert,
        note: shipment.note,
        ddt: shipment.ddt,
        telefono: shipment.telefono,
        email: shipment.email,
        client_id: shipment.client_id,
        assigned_to: shipment.assigned_to,
        created_by: userData.user?.id,
        tipo_spedizione: shipment.tipo_spedizione || "toner",
        matricola: shipment.matricola,
        modello: shipment.modello,
        // Toner fields
        toner_nero_livello: shipment.toner_nero_livello,
        toner_nero_data_esaurimento: shipment.toner_nero_data_esaurimento,
        toner_nero_copertura: shipment.toner_nero_copertura,
        toner_nero_scorta: shipment.toner_nero_scorta,
        toner_magenta_livello: shipment.toner_magenta_livello,
        toner_magenta_data_esaurimento: shipment.toner_magenta_data_esaurimento,
        toner_magenta_copertura: shipment.toner_magenta_copertura,
        toner_magenta_scorta: shipment.toner_magenta_scorta,
        toner_giallo_livello: shipment.toner_giallo_livello,
        toner_giallo_data_esaurimento: shipment.toner_giallo_data_esaurimento,
        toner_giallo_copertura: shipment.toner_giallo_copertura,
        toner_giallo_scorta: shipment.toner_giallo_scorta,
        toner_ciano_livello: shipment.toner_ciano_livello,
        toner_ciano_data_esaurimento: shipment.toner_ciano_data_esaurimento,
        toner_ciano_copertura: shipment.toner_ciano_copertura,
        toner_ciano_scorta: shipment.toner_ciano_scorta,
        vaschetta_livello: shipment.vaschetta_livello,
        vaschetta_data_esaurimento: shipment.vaschetta_data_esaurimento,
        vaschetta_scorta: shipment.vaschetta_scorta,
        tamburo_livello: shipment.tamburo_livello,
        tamburo_data_esaurimento: shipment.tamburo_data_esaurimento,
        tamburo_scorta: shipment.tamburo_scorta,
        copertura_non_disponibile: shipment.copertura_non_disponibile,
        // Da spedire fields
        toner_nero_da_spedire: shipment.toner_nero_da_spedire,
        toner_magenta_da_spedire: shipment.toner_magenta_da_spedire,
        toner_giallo_da_spedire: shipment.toner_giallo_da_spedire,
        toner_ciano_da_spedire: shipment.toner_ciano_da_spedire,
        vaschetta_da_spedire: shipment.vaschetta_da_spedire,
        tamburo_da_spedire: shipment.tamburo_da_spedire,
      };
      const { data, error } = await (supabase.from("shipments") as any).insert(insertData).select().single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["shipments"] }); toast.success("Spedizione creata"); },
    onError: (error: any) => { toast.error("Errore: " + error.message); },
  });
}

export function useUpdateShipment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...shipment }: Partial<Omit<Shipment, "shipping_zones">> & { id: string }) => {
      const updateData: Record<string, unknown> = {};
      if (shipment.cliente !== undefined) updateData.cliente = shipment.cliente;
      if (shipment.indirizzo !== undefined) updateData.indirizzo = shipment.indirizzo;
      if (shipment.citta !== undefined) updateData.citta = shipment.citta;
      if (shipment.provincia !== undefined) updateData.provincia = shipment.provincia;
      if (shipment.zona_id !== undefined) updateData.zona_id = shipment.zona_id;
      if (shipment.giorno !== undefined) updateData.giorno = shipment.giorno;
      if (shipment.items !== undefined) updateData.items = shipment.items as unknown as object;
      if (shipment.priorita !== undefined) updateData.priorita = shipment.priorita;
      if (shipment.ordine_giro !== undefined) updateData.ordine_giro = shipment.ordine_giro;
      if (shipment.distanza_km !== undefined) updateData.distanza_km = shipment.distanza_km;
      if (shipment.alert !== undefined) updateData.alert = shipment.alert;
      if (shipment.note !== undefined) updateData.note = shipment.note;
      if (shipment.ddt !== undefined) updateData.ddt = shipment.ddt;
      if (shipment.telefono !== undefined) updateData.telefono = shipment.telefono;
      if (shipment.email !== undefined) updateData.email = shipment.email;
      if (shipment.tipo_spedizione !== undefined) updateData.tipo_spedizione = shipment.tipo_spedizione;
      if (shipment.matricola !== undefined) updateData.matricola = shipment.matricola;
      if (shipment.modello !== undefined) updateData.modello = shipment.modello;
      // Toner fields
      if (shipment.toner_nero_livello !== undefined) updateData.toner_nero_livello = shipment.toner_nero_livello;
      if (shipment.toner_nero_data_esaurimento !== undefined) updateData.toner_nero_data_esaurimento = shipment.toner_nero_data_esaurimento;
      if (shipment.toner_nero_copertura !== undefined) updateData.toner_nero_copertura = shipment.toner_nero_copertura;
      if (shipment.toner_nero_scorta !== undefined) updateData.toner_nero_scorta = shipment.toner_nero_scorta;
      if (shipment.toner_magenta_livello !== undefined) updateData.toner_magenta_livello = shipment.toner_magenta_livello;
      if (shipment.toner_magenta_data_esaurimento !== undefined) updateData.toner_magenta_data_esaurimento = shipment.toner_magenta_data_esaurimento;
      if (shipment.toner_magenta_copertura !== undefined) updateData.toner_magenta_copertura = shipment.toner_magenta_copertura;
      if (shipment.toner_magenta_scorta !== undefined) updateData.toner_magenta_scorta = shipment.toner_magenta_scorta;
      if (shipment.toner_giallo_livello !== undefined) updateData.toner_giallo_livello = shipment.toner_giallo_livello;
      if (shipment.toner_giallo_data_esaurimento !== undefined) updateData.toner_giallo_data_esaurimento = shipment.toner_giallo_data_esaurimento;
      if (shipment.toner_giallo_copertura !== undefined) updateData.toner_giallo_copertura = shipment.toner_giallo_copertura;
      if (shipment.toner_giallo_scorta !== undefined) updateData.toner_giallo_scorta = shipment.toner_giallo_scorta;
      if (shipment.toner_ciano_livello !== undefined) updateData.toner_ciano_livello = shipment.toner_ciano_livello;
      if (shipment.toner_ciano_data_esaurimento !== undefined) updateData.toner_ciano_data_esaurimento = shipment.toner_ciano_data_esaurimento;
      if (shipment.toner_ciano_copertura !== undefined) updateData.toner_ciano_copertura = shipment.toner_ciano_copertura;
      if (shipment.toner_ciano_scorta !== undefined) updateData.toner_ciano_scorta = shipment.toner_ciano_scorta;
      if (shipment.vaschetta_livello !== undefined) updateData.vaschetta_livello = shipment.vaschetta_livello;
      if (shipment.vaschetta_data_esaurimento !== undefined) updateData.vaschetta_data_esaurimento = shipment.vaschetta_data_esaurimento;
      if (shipment.vaschetta_scorta !== undefined) updateData.vaschetta_scorta = shipment.vaschetta_scorta;
      if (shipment.tamburo_livello !== undefined) updateData.tamburo_livello = shipment.tamburo_livello;
      if (shipment.tamburo_data_esaurimento !== undefined) updateData.tamburo_data_esaurimento = shipment.tamburo_data_esaurimento;
      if (shipment.tamburo_scorta !== undefined) updateData.tamburo_scorta = shipment.tamburo_scorta;
      if (shipment.copertura_non_disponibile !== undefined) updateData.copertura_non_disponibile = shipment.copertura_non_disponibile;
      // Da spedire fields
      if (shipment.toner_nero_da_spedire !== undefined) updateData.toner_nero_da_spedire = shipment.toner_nero_da_spedire;
      if (shipment.toner_magenta_da_spedire !== undefined) updateData.toner_magenta_da_spedire = shipment.toner_magenta_da_spedire;
      if (shipment.toner_giallo_da_spedire !== undefined) updateData.toner_giallo_da_spedire = shipment.toner_giallo_da_spedire;
      if (shipment.toner_ciano_da_spedire !== undefined) updateData.toner_ciano_da_spedire = shipment.toner_ciano_da_spedire;
      if (shipment.vaschetta_da_spedire !== undefined) updateData.vaschetta_da_spedire = shipment.vaschetta_da_spedire;
      if (shipment.tamburo_da_spedire !== undefined) updateData.tamburo_da_spedire = shipment.tamburo_da_spedire;
      
      const { data, error } = await (supabase.from("shipments") as any).update(updateData).eq("id", id).select().single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["shipments"] }); toast.success("Spedizione aggiornata"); },
    onError: (error: any) => { toast.error("Errore: " + error.message); },
  });
}

export function useCompleteShipment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ shipment, deliveryDate }: { shipment: Shipment; deliveryDate: string }) => {
      const { data: employee } = await supabase.from("employees").select("id").eq("user_id", (await supabase.auth.getUser()).data.user?.id).single();
      
      const historyData = {
        cliente: shipment.cliente,
        indirizzo: shipment.indirizzo,
        citta: shipment.citta,
        provincia: shipment.provincia,
        zona_id: shipment.zona_id,
        giorno: shipment.giorno,
        items: shipment.items as unknown as object,
        priorita: shipment.priorita,
        ordine_giro: shipment.ordine_giro,
        distanza_km: shipment.distanza_km,
        note: shipment.note,
        ddt: shipment.ddt,
        telefono: shipment.telefono,
        email: shipment.email,
        client_id: shipment.client_id,
        completed_by: employee?.id,
        delivery_date: deliveryDate,
        // Copy toner fields to history
        tipo_spedizione: shipment.tipo_spedizione,
        matricola: shipment.matricola,
        modello: shipment.modello,
        toner_nero_livello: shipment.toner_nero_livello,
        toner_nero_data_esaurimento: shipment.toner_nero_data_esaurimento,
        toner_nero_copertura: shipment.toner_nero_copertura,
        toner_nero_scorta: shipment.toner_nero_scorta,
        toner_nero_da_spedire: shipment.toner_nero_da_spedire,
        toner_magenta_livello: shipment.toner_magenta_livello,
        toner_magenta_data_esaurimento: shipment.toner_magenta_data_esaurimento,
        toner_magenta_copertura: shipment.toner_magenta_copertura,
        toner_magenta_scorta: shipment.toner_magenta_scorta,
        toner_magenta_da_spedire: shipment.toner_magenta_da_spedire,
        toner_giallo_livello: shipment.toner_giallo_livello,
        toner_giallo_data_esaurimento: shipment.toner_giallo_data_esaurimento,
        toner_giallo_copertura: shipment.toner_giallo_copertura,
        toner_giallo_scorta: shipment.toner_giallo_scorta,
        toner_giallo_da_spedire: shipment.toner_giallo_da_spedire,
        toner_ciano_livello: shipment.toner_ciano_livello,
        toner_ciano_data_esaurimento: shipment.toner_ciano_data_esaurimento,
        toner_ciano_copertura: shipment.toner_ciano_copertura,
        toner_ciano_scorta: shipment.toner_ciano_scorta,
        toner_ciano_da_spedire: shipment.toner_ciano_da_spedire,
        vaschetta_livello: shipment.vaschetta_livello,
        vaschetta_data_esaurimento: shipment.vaschetta_data_esaurimento,
        vaschetta_scorta: shipment.vaschetta_scorta,
        vaschetta_da_spedire: shipment.vaschetta_da_spedire,
        tamburo_livello: shipment.tamburo_livello,
        tamburo_data_esaurimento: shipment.tamburo_data_esaurimento,
        tamburo_scorta: shipment.tamburo_scorta,
        tamburo_da_spedire: shipment.tamburo_da_spedire,
        copertura_non_disponibile: shipment.copertura_non_disponibile,
      };
      
      const { error: historyError } = await (supabase.from("shipment_history") as any).insert(historyData);
      if (historyError) throw historyError;
      
      const { error: deleteError } = await (supabase.from("shipments") as any).delete().eq("id", shipment.id);
      if (deleteError) throw deleteError;
    },
    onSuccess: () => { 
      queryClient.invalidateQueries({ queryKey: ["shipments"] }); 
      queryClient.invalidateQueries({ queryKey: ["shipment-history"] }); 
      toast.success("Spedizione completata!"); 
    },
    onError: (error: any) => { toast.error("Errore: " + error.message); },
  });
}

export function useDeleteShipment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => { 
      const { error } = await (supabase.from("shipments") as any).delete().eq("id", id); 
      if (error) throw error; 
    },
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["shipments"] }); toast.success("Spedizione eliminata"); },
    onError: (error: any) => { toast.error("Errore: " + error.message); },
  });
}
