/**
 * Contract Clauses Configuration
 * Definizione delle clausole predefinite per i contratti di noleggio
 * Supports both legacy format and new dynamic format with overrides
 */

export interface ContractClause {
  id: string;
  text: string;
  category: "included" | "paid" | "article";
  defaultEnabled: boolean;
}

export interface SavedClauseState {
  id: string;
  enabled: boolean;
}

// New format types for dynamic clauses
export interface SavedClauseOverride {
  id: string;
  enabled: boolean;
  text_override?: string | null;
}

export interface CustomClause {
  id: string;
  enabled: boolean;
  text: string;
  category: "included" | "paid" | "article";
  is_custom: true;
}

export interface ContractClausesData {
  clauses: (SavedClauseOverride | CustomClause)[];
}

/**
 * Clausole predefinite per i contratti di noleggio stampanti/multifunzione
 * LEGACY: Questi valori sono ora migrati nella tabella contract_default_clauses
 */
export const DEFAULT_CONTRACT_CLAUSES: ContractClause[] = [
  // ===== SERVIZI INCLUSI (default: enabled) =====
  {
    id: "install_config",
    text: "Prima Installazione & Configurazione della Stampante Multifunzione su tutti i Pc dell'azienda",
    category: "included",
    defaultEnabled: true,
  },
  {
    id: "training",
    text: "Formazione Aziendale sull'utilizzo della Stampante Multifunzione",
    category: "included",
    defaultEnabled: true,
  },
  {
    id: "assistance_onsite",
    text: "Assistenza tecnica On-site e Hotline sulla Stampante Multifunzione GRATUITA per l'intero noleggio entro 12h lavorative dalla chiamata (chiamata da effettuare tramite email, portale di assistenza o telefonata)",
    category: "included",
    defaultEnabled: true,
  },
  {
    id: "consumables",
    text: "Trasporto, materiali di consumo, ricambi e schede elettroniche incluse (eccetto carta)",
    category: "included",
    defaultEnabled: true,
  },
  {
    id: "mps_monitor",
    text: "Installazione di MPS Monitor, sistema di monitoraggio del toner e letture copie in automatico",
    category: "included",
    defaultEnabled: true,
  },
  {
    id: "insurance",
    text: "Stampante Multifunzione assicurata su Furto e atti atmosferici (SOLO NOLEGGIO FINANZIATO)",
    category: "included",
    defaultEnabled: true,
  },
  {
    id: "scan_free",
    text: "Scansione costo 0",
    category: "included",
    defaultEnabled: true,
  },
  {
    id: "loaner",
    text: "Muletto sostitutivo in caso di rottura o non riparazione entro 2gg",
    category: "included",
    defaultEnabled: true,
  },

  // ===== SERVIZI A PAGAMENTO (default: disabled) =====
  {
    id: "urgent_5h",
    text: "Interventi urgenti entro le 5 ore dalla chiamata tecnica €40+iva Extra dal noleggio",
    category: "paid",
    defaultEnabled: false,
  },
  {
    id: "negligence",
    text: "Interventi effettuati per negligenza (spillette non tolte o incuria) €40+iva Extra dal noleggio",
    category: "paid",
    defaultEnabled: false,
  },
  {
    id: "it_issues",
    text: "Interventi effettuati per problematiche informatiche non imputabili alle apparecchiature (non stampa, non scansiona) €40+iva Extra dal noleggio",
    category: "paid",
    defaultEnabled: false,
  },
];

// Type guards for format detection
function isLegacyFormat(data: unknown): data is SavedClauseState[] {
  return Array.isArray(data) && (data.length === 0 || ('id' in data[0] && 'enabled' in data[0] && !('is_custom' in data[0])));
}

function isNewFormat(data: unknown): data is ContractClausesData {
  return typeof data === 'object' && data !== null && 'clauses' in data;
}

/**
 * Restituisce le clausole con lo stato attuale (saved o default)
 * Supports both legacy and new format
 */
export function getClausesWithState(
  savedClauses: SavedClauseState[] | ContractClausesData | null | undefined
): (ContractClause & { enabled: boolean })[] {
  // Handle new format
  if (isNewFormat(savedClauses)) {
    return DEFAULT_CONTRACT_CLAUSES.map((clause) => {
      const saved = savedClauses.clauses.find((c) => c.id === clause.id && !('is_custom' in c)) as SavedClauseOverride | undefined;
      return {
        ...clause,
        text: saved?.text_override || clause.text,
        enabled: saved?.enabled ?? clause.defaultEnabled,
      };
    });
  }
  
  // Handle legacy format
  const legacyClauses = isLegacyFormat(savedClauses) ? savedClauses : null;
  return DEFAULT_CONTRACT_CLAUSES.map((clause) => {
    const saved = legacyClauses?.find((c) => c.id === clause.id);
    return {
      ...clause,
      enabled: saved?.enabled ?? clause.defaultEnabled,
    };
  });
}

/**
 * Restituisce solo le clausole attive, divise per categoria
 * Supports both legacy and new format with text overrides and custom clauses
 */
export function getEnabledClausesByCategory(
  savedClauses: SavedClauseState[] | ContractClausesData | null | undefined
): { included: { text: string }[]; paid: { text: string }[] } {
  const included: { text: string }[] = [];
  const paid: { text: string }[] = [];

  // Handle new format with overrides and custom clauses
  if (isNewFormat(savedClauses)) {
    // Process default clauses with overrides
    for (const clause of DEFAULT_CONTRACT_CLAUSES) {
      const saved = savedClauses.clauses.find((c) => c.id === clause.id && !('is_custom' in c)) as SavedClauseOverride | undefined;
      const enabled = saved?.enabled ?? clause.defaultEnabled;
      if (!enabled) continue;
      
      const text = saved?.text_override || clause.text;
      if (clause.category === "included") {
        included.push({ text });
      } else {
        paid.push({ text });
      }
    }
    
    // Add custom clauses
    const customClauses = savedClauses.clauses.filter(
      (c): c is CustomClause => 'is_custom' in c && c.is_custom && c.enabled
    );
    for (const custom of customClauses) {
      if (custom.category === "included") {
        included.push({ text: custom.text });
      } else {
        paid.push({ text: custom.text });
      }
    }
    
    return { included, paid };
  }

  // Handle legacy format
  const allClauses = getClausesWithState(savedClauses);
  
  return {
    included: allClauses.filter((c) => c.category === "included" && c.enabled).map(c => ({ text: c.text })),
    paid: allClauses.filter((c) => c.category === "paid" && c.enabled).map(c => ({ text: c.text })),
  };
}

/**
 * Genera l'array di stati da salvare nel database (legacy format)
 */
export function generateClauseStates(
  clauseStates: Record<string, boolean>
): SavedClauseState[] {
  return Object.entries(clauseStates).map(([id, enabled]) => ({
    id,
    enabled,
  }));
}
