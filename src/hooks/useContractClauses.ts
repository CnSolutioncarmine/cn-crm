import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useUpdateContract } from "@/hooks/useContracts";
import { toast } from "sonner";

// Types for the new clause structure
export interface DefaultClause {
  id: string;
  text: string;
  category: "included" | "paid" | "article";
  default_enabled: boolean;
  sort_order: number;
}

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

export interface CombinedClause {
  id: string;
  text: string;
  originalText: string;
  category: "included" | "paid" | "article";
  enabled: boolean;
  isCustom: boolean;
  isModified: boolean;
  sortOrder: number;
}

// Legacy format support
interface LegacyClauseState {
  id: string;
  enabled: boolean;
}

function isLegacyFormat(data: unknown): data is LegacyClauseState[] {
  return Array.isArray(data) && data.length > 0 && 'id' in data[0] && !('clauses' in data[0]);
}

function isNewFormat(data: unknown): data is ContractClausesData {
  return typeof data === 'object' && data !== null && 'clauses' in data;
}

export function useContractClauses(
  contractId: string,
  companyId: string | null | undefined,
  contractType: string
) {
  const queryClient = useQueryClient();
  const updateContract = useUpdateContract();

  // Fetch default clauses from database
  const defaultClausesQuery = useQuery({
    queryKey: ["contract-default-clauses", companyId, contractType],
    queryFn: async () => {
      if (!companyId) return [];
      
      const { data, error } = await supabase
        .from("contract_default_clauses")
        .select("id, text, category, default_enabled, sort_order, contract_types")
        .eq("company_id", companyId)
        .order("sort_order", { ascending: true });

      if (error) throw error;

      // Filter by contract type
      const filtered = (data || []).filter((clause) => {
        const types = clause.contract_types as string[] | null;
        return !types || types.length === 0 || types.includes(contractType);
      });

      return filtered.map((c) => ({
        id: c.id,
        text: c.text,
        category: c.category as "included" | "paid",
        default_enabled: c.default_enabled ?? true,
        sort_order: c.sort_order ?? 0,
      }));
    },
    enabled: !!companyId,
  });

  // Parse saved clauses from contract
  const parseSavedClauses = (contractClauses: unknown): ContractClausesData => {
    if (!contractClauses) {
      return { clauses: [] };
    }

    // Handle legacy format
    if (isLegacyFormat(contractClauses)) {
      return {
        clauses: contractClauses.map((c) => ({
          id: c.id,
          enabled: c.enabled,
        })),
      };
    }

    // Handle new format
    if (isNewFormat(contractClauses)) {
      return contractClauses;
    }

    return { clauses: [] };
  };

  // Combine default clauses with saved overrides
  const getCombinedClauses = (
    defaults: DefaultClause[],
    saved: ContractClausesData
  ): CombinedClause[] => {
    const result: CombinedClause[] = [];

    // Process default clauses
    for (const defaultClause of defaults) {
      const override = saved.clauses.find(
        (c) => c.id === defaultClause.id && !('is_custom' in c)
      ) as SavedClauseOverride | undefined;

      result.push({
        id: defaultClause.id,
        text: override?.text_override || defaultClause.text,
        originalText: defaultClause.text,
        category: defaultClause.category,
        enabled: override?.enabled ?? defaultClause.default_enabled,
        isCustom: false,
        isModified: !!override?.text_override,
        sortOrder: defaultClause.sort_order,
      });
    }

    // Add custom clauses
    const customClauses = saved.clauses.filter(
      (c): c is CustomClause => 'is_custom' in c && c.is_custom
    );

    for (const custom of customClauses) {
      result.push({
        id: custom.id,
        text: custom.text,
        originalText: custom.text,
        category: custom.category,
        enabled: custom.enabled,
        isCustom: true,
        isModified: false,
        sortOrder: 1000 + result.length, // Put custom clauses at the end
      });
    }

    return result.sort((a, b) => a.sortOrder - b.sortOrder);
  };

  // Generate save format from combined clauses
  const generateSaveFormat = (clauses: CombinedClause[]): ContractClausesData => {
    const result: ContractClausesData = { clauses: [] };

    for (const clause of clauses) {
      if (clause.isCustom) {
        result.clauses.push({
          id: clause.id,
          enabled: clause.enabled,
          text: clause.text,
          category: clause.category,
          is_custom: true,
        });
      } else {
        const override: SavedClauseOverride = {
          id: clause.id,
          enabled: clause.enabled,
        };
        if (clause.isModified) {
          override.text_override = clause.text;
        }
        result.clauses.push(override);
      }
    }

    return result;
  };

  // Save mutation
  const saveMutation = useMutation({
    mutationFn: async (clauses: CombinedClause[]) => {
      const saveData = generateSaveFormat(clauses);
      await updateContract.mutateAsync({
        id: contractId,
        contract_clauses: saveData,
      } as any);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["contracts"] });
      toast.success("Clausole salvate con successo");
    },
    onError: () => {
      toast.error("Errore nel salvataggio delle clausole");
    },
  });

  return {
    defaultClauses: defaultClausesQuery.data || [],
    isLoading: defaultClausesQuery.isLoading,
    parseSavedClauses,
    getCombinedClauses,
    generateSaveFormat,
    saveClauses: saveMutation.mutate,
    isSaving: saveMutation.isPending,
  };
}

// Helper to get clauses for PDF generation
export function getClausesForPdf(
  defaultClauses: DefaultClause[],
  contractClauses: unknown
): { included: { text: string }[]; paid: { text: string }[]; article: { text: string }[] } {
  const saved = parseContractClauses(contractClauses);
  
  const included: { text: string }[] = [];
  const paid: { text: string }[] = [];
  const article: { text: string }[] = [];

  // Process default clauses
  for (const defaultClause of defaultClauses) {
    const override = saved.clauses.find(
      (c) => c.id === defaultClause.id && !('is_custom' in c)
    ) as SavedClauseOverride | undefined;

    const enabled = override?.enabled ?? defaultClause.default_enabled;
    if (!enabled) continue;

    const text = override?.text_override || defaultClause.text;
    
    if (defaultClause.category === "included") {
      included.push({ text });
    } else if (defaultClause.category === "paid") {
      paid.push({ text });
    } else if (defaultClause.category === "article") {
      article.push({ text });
    }
  }

  // Add custom clauses
  const customClauses = saved.clauses.filter(
    (c): c is CustomClause => 'is_custom' in c && c.is_custom && c.enabled
  );

  for (const custom of customClauses) {
    if (custom.category === "included") {
      included.push({ text: custom.text });
    } else if (custom.category === "paid") {
      paid.push({ text: custom.text });
    } else if (custom.category === "article") {
      article.push({ text: custom.text });
    }
  }

  return { included, paid, article };
}

function parseContractClauses(data: unknown): ContractClausesData {
  if (!data) return { clauses: [] };
  
  if (isLegacyFormat(data)) {
    return {
      clauses: data.map((c) => ({
        id: c.id,
        enabled: c.enabled,
      })),
    };
  }
  
  if (isNewFormat(data)) {
    return data;
  }
  
  return { clauses: [] };
}
