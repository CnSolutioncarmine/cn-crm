import { useMemo } from "react";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { CheckCircle2, XCircle, HelpCircle, Database } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useCompanyContext } from "@/contexts/CompanyContext";
import { getUniqueBrands, getUniqueModels, normalizeForComparison } from "@/lib/brand-model-normalizer";

interface ColumnMapping {
  problem_description: string | null;
  solution_summary: string | null;
  machine_brand: string | null;
  machine_model: string | null;
  status: string | null;
}

interface ColumnMappingStepProps {
  headers: string[];
  mapping: ColumnMapping;
  onMappingChange: (mapping: ColumnMapping) => void;
  filterClosedOnly: boolean;
  onFilterClosedChange: (value: boolean) => void;
  filterWithResolution: boolean;
  onFilterResolutionChange: (value: boolean) => void;
  sampleRows?: Record<string, string>[];
}

const FIELD_CONFIG = [
  {
    key: "problem_description" as const,
    label: "Oggetto/Descrizione Problema",
    description: "Il campo che contiene la descrizione del problema",
    required: true,
    type: "column",
  },
  {
    key: "solution_summary" as const,
    label: "Risoluzione/Soluzione",
    description: "Il campo con la risoluzione o le note di chiusura",
    required: true,
    type: "column",
  },
  {
    key: "machine_brand" as const,
    label: "Marca Macchina",
    description: "Mappa da colonna o seleziona dal catalogo",
    required: false,
    type: "hybrid",
  },
  {
    key: "machine_model" as const,
    label: "Modello Macchina",
    description: "Mappa da colonna o seleziona dal catalogo",
    required: false,
    type: "hybrid",
  },
  {
    key: "status" as const,
    label: "Stato Ticket",
    description: "Il campo con lo stato (per filtrare solo i chiusi)",
    required: false,
    type: "column",
  },
];

export function ColumnMappingStep({
  headers,
  mapping,
  onMappingChange,
  filterClosedOnly,
  onFilterClosedChange,
  filterWithResolution,
  onFilterResolutionChange,
  sampleRows,
}: ColumnMappingStepProps) {
  const { currentCompany } = useCompanyContext();

  // Fetch models from catalog
  const { data: modelCatalog = [] } = useQuery({
    queryKey: ["machine-models-catalog-mapping", currentCompany?.id],
    queryFn: async () => {
      if (!currentCompany?.id) return [];
      
      const { data: models } = await supabase
        .from("machine_models")
        .select("id, brand, model")
        .or(`company_id.eq.${currentCompany.id},company_id.is.null`)
        .order("brand")
        .order("model");
      
      if (models && models.length > 0) {
        return models;
      }
      
      // Fallback to machines table
      const { data: machines } = await supabase
        .from("machines")
        .select("brand, model")
        .eq("company_id", currentCompany.id)
        .not("brand", "is", null);
      
      if (machines) {
        const uniqueModels = new Map<string, { brand: string; model: string }>();
        machines.forEach(m => {
          if (m.brand && m.model) {
            const key = `${m.brand}-${m.model}`;
            if (!uniqueModels.has(key)) {
              uniqueModels.set(key, { brand: m.brand, model: m.model });
            }
          }
        });
        return Array.from(uniqueModels.values()).map((m, idx) => ({
          id: `machine-${idx}`,
          brand: m.brand,
          model: m.model,
        }));
      }
      
      return [];
    },
    enabled: !!currentCompany?.id,
  });

  // Use normalized unique brands from catalog
  const catalogBrands = useMemo(() => {
    const brands = modelCatalog.map(m => m.brand).filter(Boolean);
    return getUniqueBrands(brands);
  }, [modelCatalog]);

  // Use normalized unique models from catalog (optionally filtered by brand)
  const catalogModels = useMemo(() => {
    const brandValue = mapping.machine_brand;
    
    // If a brand is selected from catalog, filter models by that brand (normalized comparison)
    if (brandValue?.startsWith("@catalog:")) {
      const selectedBrand = brandValue.replace("@catalog:", "");
      const normalizedSelectedBrand = normalizeForComparison(selectedBrand);
      const models = modelCatalog
        .filter(m => normalizeForComparison(m.brand) === normalizedSelectedBrand)
        .map(m => m.model);
      return getUniqueModels(models);
    }
    
    // Otherwise show ALL unique models from catalog
    const allModels = modelCatalog.map(m => m.model);
    return getUniqueModels(allModels);
  }, [modelCatalog, mapping.machine_brand]);

  const updateMapping = (key: keyof ColumnMapping, value: string | null) => {
    const newMapping = {
      ...mapping,
      [key]: value === "__none__" ? null : value,
    };
    
    // Reset model if brand changes
    if (key === "machine_brand" && value?.startsWith("@catalog:")) {
      // Keep model if it's also from catalog and valid
      if (!mapping.machine_model?.startsWith("@catalog:")) {
        newMapping.machine_model = null;
      }
    }
    
    onMappingChange(newMapping);
  };

  const getMappingStatus = (key: keyof ColumnMapping, required: boolean) => {
    const value = mapping[key];
    if (value) {
      const isCatalog = value.startsWith("@catalog:");
      return (
        <Badge variant="outline" className="gap-1 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800">
          {isCatalog && <Database className="h-3 w-3" />}
          <CheckCircle2 className="h-3 w-3" />
          {isCatalog ? "Catalogo" : "Mappato"}
        </Badge>
      );
    }
    if (required) {
      return (
        <Badge variant="outline" className="gap-1 bg-red-50 dark:bg-red-950/30 text-red-700 dark:text-red-400 border-red-200 dark:border-red-800">
          <XCircle className="h-3 w-3" />
          Richiesto
        </Badge>
      );
    }
    return (
      <Badge variant="outline" className="gap-1 text-muted-foreground">
        <HelpCircle className="h-3 w-3" />
        Opzionale
      </Badge>
    );
  };

  const renderFieldSelector = (field: typeof FIELD_CONFIG[0]) => {
    if (field.type === "hybrid" && (field.key === "machine_brand" || field.key === "machine_model")) {
      // Hybrid selector for brand/model
      const isBrand = field.key === "machine_brand";
      const catalogOptions = isBrand ? catalogBrands : catalogModels;
      const currentValue = mapping[field.key];
      
      return (
        <Select
          value={currentValue || "__none__"}
          onValueChange={(value) => updateMapping(field.key, value)}
        >
          <SelectTrigger>
            <SelectValue placeholder="Seleziona colonna o catalogo..." />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="__none__">
              <span className="text-muted-foreground">-- Non mappare --</span>
            </SelectItem>
            
            {/* Catalog options */}
            {catalogOptions.length > 0 && (
              <>
                <div className="px-2 py-1.5 text-xs font-medium text-muted-foreground bg-muted/50">
                  📚 Dal Catalogo Modelli
                </div>
                {catalogOptions.map((opt) => (
                  <SelectItem key={`catalog-${opt}`} value={`@catalog:${opt}`}>
                    <span className="flex items-center gap-2">
                      <Database className="h-3 w-3 text-primary" />
                      {opt}
                    </span>
                  </SelectItem>
                ))}
              </>
            )}
            
            {/* Column options */}
            {headers.length > 0 && (
              <>
                <div className="px-2 py-1.5 text-xs font-medium text-muted-foreground bg-muted/50">
                  📄 Da Colonna File
                </div>
                {headers.map((header) => (
                  <SelectItem key={`col-${header}`} value={header}>
                    {header}
                  </SelectItem>
                ))}
              </>
            )}
          </SelectContent>
        </Select>
      );
    }
    
    // Standard column selector
    return (
      <Select
        value={mapping[field.key] || "__none__"}
        onValueChange={(value) => updateMapping(field.key, value)}
      >
        <SelectTrigger>
          <SelectValue placeholder="Seleziona colonna..." />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="__none__">
            <span className="text-muted-foreground">-- Non mappare --</span>
          </SelectItem>
          {headers.map((header) => (
            <SelectItem key={header} value={header}>
              {header}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    );
  };

  return (
    <div className="space-y-6">
      <div className="text-center pb-4 border-b">
        <h3 className="font-medium mb-1">Mapping Colonne</h3>
        <p className="text-sm text-muted-foreground">
          Associa le colonne del tuo file ai campi dell'AI Training
        </p>
      </div>

      <div className="space-y-4">
        {FIELD_CONFIG.map((field) => (
          <div key={field.key} className="grid gap-2">
            <div className="flex items-center justify-between">
              <Label className="flex items-center gap-2">
                {field.label}
                {field.required && <span className="text-destructive">*</span>}
              </Label>
              {getMappingStatus(field.key, field.required)}
            </div>
            {renderFieldSelector(field)}
            <p className="text-xs text-muted-foreground">{field.description}</p>
          </div>
        ))}
      </div>

      <div className="pt-4 border-t space-y-4">
        <h4 className="font-medium">Filtri Importazione</h4>
        
        <div className="flex items-center justify-between">
          <div className="space-y-0.5">
            <Label htmlFor="filter-closed">Importa solo ticket chiusi</Label>
            <p className="text-xs text-muted-foreground">
              Salta i ticket ancora aperti o in lavorazione
            </p>
          </div>
          <Switch
            id="filter-closed"
            checked={filterClosedOnly}
            onCheckedChange={onFilterClosedChange}
          />
        </div>

        <div className="flex items-center justify-between">
          <div className="space-y-0.5">
            <Label htmlFor="filter-resolution">Solo con risoluzione</Label>
            <p className="text-xs text-muted-foreground">
              Salta i ticket senza note di risoluzione
            </p>
          </div>
          <Switch
            id="filter-resolution"
            checked={filterWithResolution}
            onCheckedChange={onFilterResolutionChange}
          />
        </div>
      </div>

      {(!mapping.problem_description || !mapping.solution_summary) && (
        <div className="p-3 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 rounded-lg text-sm">
          <p className="text-amber-800 dark:text-amber-200">
            ⚠️ Devi mappare almeno "Oggetto/Descrizione" e "Risoluzione" per procedere.
          </p>
        </div>
      )}
    </div>
  );
}
