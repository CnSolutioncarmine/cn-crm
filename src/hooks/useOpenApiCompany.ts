import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "@/hooks/use-toast";

export interface OpenApiSearchResult {
  companyName: string;
  vatCode: string;
  taxCode: string;
  province: string;
  town: string;
}

export interface SedeOperativa {
  nome: string;
  via: string;
  numero: string;
  cap: string;
  citta: string;
  provincia: string;
  telefono?: string;
}

export interface OpenApiCompanyData {
  ragione_sociale: string;
  partita_iva: string;
  codice_fiscale: string;
  sede_legale_via: string;
  sede_legale_nr: string;
  sede_legale_cap: string;
  sede_legale_citta: string;
  sede_legale_prov: string;
  pec: string;
  codice_univoco: string;
  telefono: string;
  email: string;
  website: string;
  fax: string;
  codice_ateco: string;
  descrizione_ateco: string;
  numero_dipendenti: number | null;
  fatturato: number | null;
  data_costituzione: string;
  sedi_operative: SedeOperativa[];
}

export function useOpenApiCompany() {
  const [isSearching, setIsSearching] = useState(false);
  const [isLooking, setIsLooking] = useState(false);
  const [searchResults, setSearchResults] = useState<OpenApiSearchResult[]>([]);

  const searchByName = async (query: string) => {
    if (!query || query.length < 3) {
      setSearchResults([]);
      return [];
    }
    setIsSearching(true);
    try {
      const { data, error } = await supabase.functions.invoke("openapi-company", {
        body: { action: "search", query },
      });
      if (error) throw error;
      const results = data?.results || [];
      setSearchResults(results);
      return results as OpenApiSearchResult[];
    } catch (err: any) {
      console.error("OpenAPI search error:", err);
      toast({ title: "Errore ricerca", description: err.message || "Impossibile cercare l'azienda", variant: "destructive" });
      return [];
    } finally {
      setIsSearching(false);
    }
  };

  const lookupByVat = async (vatCode: string): Promise<OpenApiCompanyData | null> => {
    if (!vatCode || vatCode.length < 5) {
      toast({ title: "P.IVA troppo corta", description: "Inserisci una P.IVA valida", variant: "destructive" });
      return null;
    }
    setIsLooking(true);
    try {
      const { data, error } = await supabase.functions.invoke("openapi-company", {
        body: { action: "lookup", vatCode },
      });
      if (error) throw error;
      if (!data?.company) {
        toast({ title: "Nessun risultato", description: "Nessuna azienda trovata con questa P.IVA" });
        return null;
      }
      const sediCount = data.company.sedi_operative?.length || 0;
      const msg = sediCount > 0
        ? `${data.company.ragione_sociale} caricata con ${sediCount} sed${sediCount === 1 ? 'e' : 'i'} operativ${sediCount === 1 ? 'a' : 'e'}`
        : `${data.company.ragione_sociale} caricata con successo`;
      toast({ title: "Dati trovati", description: msg });
      return data.company as OpenApiCompanyData;
    } catch (err: any) {
      console.error("OpenAPI lookup error:", err);
      toast({ title: "Errore ricerca", description: err.message || "Impossibile cercare per P.IVA", variant: "destructive" });
      return null;
    } finally {
      setIsLooking(false);
    }
  };

  const clearResults = () => setSearchResults([]);

  return { searchByName, lookupByVat, searchResults, clearResults, isSearching, isLooking };
}
