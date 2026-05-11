import { useState, useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { 
  Search, CheckCircle2, Clock, Trash2, Edit, ThumbsUp, ThumbsDown,
  BookOpen, Upload, MessageSquare, FileText, Filter, ChevronDown, ChevronUp,
  Download, Cpu, AlertCircle
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useCompanyContext } from "@/contexts/CompanyContext";
import { toast } from "sonner";
import { format } from "date-fns";
import { it } from "date-fns/locale";
import { SolutionEditDialog } from "./SolutionEditDialog";
import { getUniqueBrands, getUniqueModels, normalizeBrand, normalizeForComparison } from "@/lib/brand-model-normalizer";

import { Json } from "@/integrations/supabase/types";

interface Solution {
  id: string;
  machine_brand: string;
  machine_model: string;
  problem_description: string;
  solution_summary: string;
  detailed_steps: string | null;
  problem_keywords: string[] | null;
  is_verified: boolean | null;
  source_type: string | null;
  success_count: number | null;
  failure_count: number | null;
  confidence_score: number | null;
  created_at: string | null;
  applicable_machines?: Json | null;
}

const SOURCE_LABELS: Record<string, { label: string; icon: React.ReactNode; color: string }> = {
  manual_training: { 
    label: "Manuale", 
    icon: <BookOpen className="h-3 w-3" />,
    color: "bg-purple-100 text-purple-700 dark:bg-purple-950 dark:text-purple-300"
  },
  imported: { 
    label: "Importato", 
    icon: <Upload className="h-3 w-3" />,
    color: "bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300"
  },
  ticket_learning: { 
    label: "Ticket CRM", 
    icon: <FileText className="h-3 w-3" />,
    color: "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300"
  },
  chat_feedback: { 
    label: "Chat AI", 
    icon: <MessageSquare className="h-3 w-3" />,
    color: "bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300"
  },
};

export function LearnedSolutionsManager() {
  const { currentCompany } = useCompanyContext();
  const queryClient = useQueryClient();
  
  const [search, setSearch] = useState("");
  const [filterSource, setFilterSource] = useState<string>("all");
  const [filterVerified, setFilterVerified] = useState<string>("all");
  const [filterBrand, setFilterBrand] = useState<string>("all");
  const [filterModel, setFilterModel] = useState<string>("all");
  const [editingSolution, setEditingSolution] = useState<Solution | null>(null);
  const [deletingSolution, setDeletingSolution] = useState<Solution | null>(null);
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [selectAllInDatabase, setSelectAllInDatabase] = useState(false);
  const [showBulkConfirmDialog, setShowBulkConfirmDialog] = useState(false);

  // Query for total count (without limit)
  const { data: totalCount = 0 } = useQuery({
    queryKey: ["ai-learned-solutions-count", currentCompany?.id, search, filterSource, filterVerified, filterBrand, filterModel],
    queryFn: async () => {
      if (!currentCompany?.id) return 0;

      let query = supabase
        .from("ai_learned_solutions")
        .select("*", { count: "exact", head: true })
        .eq("company_id", currentCompany.id);

      if (search) {
        query = query.or(`problem_description.ilike.%${search}%,solution_summary.ilike.%${search}%,machine_brand.ilike.%${search}%,machine_model.ilike.%${search}%`);
      }

      if (filterSource !== "all") {
        query = query.eq("source_type", filterSource);
      }

      if (filterVerified === "verified") {
        query = query.eq("is_verified", true);
      } else if (filterVerified === "pending") {
        query = query.eq("is_verified", false);
      }

      if (filterBrand !== "all") {
        query = query.eq("machine_brand", filterBrand);
      }

      if (filterModel !== "all") {
        query = query.eq("machine_model", filterModel);
      }

      const { count, error } = await query;
      if (error) throw error;
      return count || 0;
    },
    enabled: !!currentCompany?.id,
  });

  const { data: solutions, isLoading } = useQuery({
    queryKey: ["ai-learned-solutions", currentCompany?.id, search, filterSource, filterVerified, filterBrand, filterModel],
    queryFn: async () => {
      if (!currentCompany?.id) return [];

      let query = supabase
        .from("ai_learned_solutions")
        .select("*")
        .eq("company_id", currentCompany.id)
        .order("created_at", { ascending: false });

      if (search) {
        query = query.or(`problem_description.ilike.%${search}%,solution_summary.ilike.%${search}%,machine_brand.ilike.%${search}%,machine_model.ilike.%${search}%`);
      }

      if (filterSource !== "all") {
        query = query.eq("source_type", filterSource);
      }

      if (filterVerified === "verified") {
        query = query.eq("is_verified", true);
      } else if (filterVerified === "pending") {
        query = query.eq("is_verified", false);
      }

      if (filterBrand !== "all") {
        query = query.eq("machine_brand", filterBrand);
      }

      if (filterModel !== "all") {
        query = query.eq("machine_model", filterModel);
      }

      const { data, error } = await query.limit(200);
      if (error) throw error;
      return data as Solution[];
    },
    enabled: !!currentCompany?.id,
  });

  // Get models from catalog
  const { data: modelCatalog = [] } = useQuery({
    queryKey: ["machine-models-catalog-filter", currentCompany?.id],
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

  // Get unique brands from catalog + solutions (normalized)
  const uniqueBrands = useMemo(() => {
    const catalogBrands = modelCatalog.map(m => m.brand).filter(Boolean);
    const solutionBrands = solutions?.map(s => s.machine_brand).filter(Boolean) || [];
    // Use normalizer to deduplicate similar brand names
    return getUniqueBrands([...catalogBrands, ...solutionBrands]);
  }, [modelCatalog, solutions]);
  
  // Get unique models (from catalog + solutions, optionally filtered by brand - normalized)
  const uniqueModels = useMemo(() => {
    const normalizedFilterBrand = filterBrand !== "all" ? normalizeForComparison(filterBrand) : null;
    
    const catalogModels = normalizedFilterBrand
      ? modelCatalog.filter(m => normalizeForComparison(m.brand) === normalizedFilterBrand).map(m => m.model)
      : modelCatalog.map(m => m.model);
    
    const solutionModels = normalizedFilterBrand
      ? (solutions?.filter(s => normalizeForComparison(s.machine_brand) === normalizedFilterBrand).map(s => s.machine_model) || [])
      : (solutions?.map(s => s.machine_model) || []);
    
    // Use normalizer to deduplicate similar model names
    return getUniqueModels([...catalogModels, ...solutionModels].filter(Boolean));
  }, [modelCatalog, solutions, filterBrand]);

  const verifyMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from("ai_learned_solutions")
        .update({ is_verified: true })
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["ai-learned-solutions"] });
      toast.success("Soluzione validata");
    },
  });

  const bulkVerifyMutation = useMutation({
    mutationFn: async (ids: string[]) => {
      const { error } = await supabase
        .from("ai_learned_solutions")
        .update({ is_verified: true })
        .in("id", ids);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["ai-learned-solutions"] });
      queryClient.invalidateQueries({ queryKey: ["ai-learned-solutions-count"] });
      setSelectedIds(new Set());
      setSelectAllInDatabase(false);
      toast.success("Soluzioni validate");
    },
  });

  // Bulk verify all filtered solutions using RPC
  const bulkVerifyAllMutation = useMutation({
    mutationFn: async () => {
      if (!currentCompany?.id) throw new Error("Nessuna azienda selezionata");
      
      const { data, error } = await supabase.rpc("bulk_verify_solutions", {
        p_company_id: currentCompany.id,
        p_source_type: filterSource !== "all" ? filterSource : null,
        p_is_verified: filterVerified === "pending" ? false : (filterVerified === "verified" ? true : null),
        p_brand: filterBrand !== "all" ? filterBrand : null,
        p_model: filterModel !== "all" ? filterModel : null,
        p_search: search || null,
      });
      
      if (error) throw error;
      return data as number;
    },
    onSuccess: (count) => {
      queryClient.invalidateQueries({ queryKey: ["ai-learned-solutions"] });
      queryClient.invalidateQueries({ queryKey: ["ai-learned-solutions-count"] });
      setSelectedIds(new Set());
      setSelectAllInDatabase(false);
      setShowBulkConfirmDialog(false);
      toast.success(`${count.toLocaleString()} soluzioni validate`);
    },
    onError: (error) => {
      console.error("Bulk verify error:", error);
      toast.error("Errore durante la validazione massiva");
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from("ai_learned_solutions")
        .delete()
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["ai-learned-solutions"] });
      queryClient.invalidateQueries({ queryKey: ["ai-learned-solutions-count"] });
      setDeletingSolution(null);
      toast.success("Soluzione eliminata");
    },
  });

  const bulkDeleteMutation = useMutation({
    mutationFn: async (ids: string[]) => {
      const { error } = await supabase
        .from("ai_learned_solutions")
        .delete()
        .in("id", ids);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["ai-learned-solutions"] });
      queryClient.invalidateQueries({ queryKey: ["ai-learned-solutions-count"] });
      setSelectedIds(new Set());
      setSelectAllInDatabase(false);
      toast.success("Soluzioni eliminate");
    },
  });

  const updateMutation = useMutation({
    mutationFn: async (solution: {
      id: string;
      machine_brand: string;
      machine_model: string;
      problem_description: string;
      solution_summary: string;
      detailed_steps: string | null;
      problem_keywords: string[] | null;
      applicable_machines?: Json | null;
    }) => {
      const { error } = await supabase
        .from("ai_learned_solutions")
        .update({
          machine_brand: solution.machine_brand,
          machine_model: solution.machine_model,
          problem_description: solution.problem_description,
          solution_summary: solution.solution_summary,
          detailed_steps: solution.detailed_steps,
          problem_keywords: solution.problem_keywords,
          applicable_machines: solution.applicable_machines,
        })
        .eq("id", solution.id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["ai-learned-solutions"] });
      setEditingSolution(null);
      toast.success("Soluzione aggiornata");
    },
  });

  const toggleExpanded = (id: string) => {
    const newSet = new Set(expandedIds);
    if (newSet.has(id)) {
      newSet.delete(id);
    } else {
      newSet.add(id);
    }
    setExpandedIds(newSet);
  };

  const toggleSelected = (id: string) => {
    setSelectAllInDatabase(false);
    const newSet = new Set(selectedIds);
    if (newSet.has(id)) {
      newSet.delete(id);
    } else {
      newSet.add(id);
    }
    setSelectedIds(newSet);
  };

  const selectAllVisible = () => {
    if (selectedIds.size === solutions?.length) {
      setSelectedIds(new Set());
      setSelectAllInDatabase(false);
    } else {
      setSelectedIds(new Set(solutions?.map(s => s.id) || []));
    }
  };

  const handleSelectAllInDatabase = () => {
    setSelectAllInDatabase(true);
    setSelectedIds(new Set(solutions?.map(s => s.id) || []));
  };

  const handleBulkVerify = () => {
    if (selectAllInDatabase) {
      setShowBulkConfirmDialog(true);
    } else {
      bulkVerifyMutation.mutate(Array.from(selectedIds));
    }
  };

  const exportToCSV = () => {
    if (!solutions || solutions.length === 0) return;

    const verifiedSolutions = solutions.filter(s => s.is_verified);
    if (verifiedSolutions.length === 0) {
      toast.error("Nessuna soluzione validata da esportare");
      return;
    }

    const headers = ["Marca", "Modello", "Problema", "Soluzione", "Passi Dettagliati", "Parole Chiave", "Successi", "Fallimenti"];
    const rows = verifiedSolutions.map(s => [
      s.machine_brand,
      s.machine_model,
      `"${s.problem_description.replace(/"/g, '""')}"`,
      `"${s.solution_summary.replace(/"/g, '""')}"`,
      `"${(s.detailed_steps || "").replace(/"/g, '""')}"`,
      (s.problem_keywords || []).join("; "),
      s.success_count || 0,
      s.failure_count || 0,
    ]);

    const csv = [headers.join(","), ...rows.map(r => r.join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `soluzioni-ai-${format(new Date(), "yyyy-MM-dd")}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    toast.success(`Esportate ${verifiedSolutions.length} soluzioni`);
  };

  const getSourceInfo = (sourceType: string | null) => {
    return SOURCE_LABELS[sourceType || "ticket_learning"] || SOURCE_LABELS.ticket_learning;
  };

  // Calculate effective selection count
  const effectiveSelectionCount = selectAllInDatabase ? totalCount : selectedIds.size;
  const showSelectAllBanner = !selectAllInDatabase && selectedIds.size === solutions?.length && totalCount > (solutions?.length || 0);

  return (
    <div className="space-y-4">
      {/* Filters */}
      <Card>
        <CardContent className="pt-4">
          <div className="flex flex-col gap-4">
            {/* Count display */}
            <div className="flex items-center justify-between text-sm text-muted-foreground">
              <span>
                Visualizzate {solutions?.length || 0} di {totalCount.toLocaleString()} soluzioni
              </span>
            </div>

            <div className="flex flex-col md:flex-row gap-4">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Cerca per problema, soluzione, marca..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="pl-10"
                />
              </div>
              <div className="flex gap-2 flex-wrap">
                <Select value={filterBrand} onValueChange={(value) => {
                  setFilterBrand(value);
                  setFilterModel("all"); // Reset model when brand changes
                }}>
                  <SelectTrigger className="w-[140px]">
                    <SelectValue placeholder="Marca" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Tutte le marche</SelectItem>
                    {uniqueBrands.map((brand) => (
                      <SelectItem key={brand} value={brand}>{brand}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Select value={filterModel} onValueChange={setFilterModel}>
                  <SelectTrigger className="w-[160px]">
                    <SelectValue placeholder="Modello" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Tutti i modelli</SelectItem>
                    {uniqueModels.map((model) => (
                      <SelectItem key={model} value={model}>{model}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Select value={filterSource} onValueChange={setFilterSource}>
                  <SelectTrigger className="w-[140px]">
                    <Filter className="h-4 w-4 mr-2" />
                    <SelectValue placeholder="Fonte" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Tutte le fonti</SelectItem>
                    <SelectItem value="manual_training">Manuale</SelectItem>
                    <SelectItem value="imported">Importato</SelectItem>
                    <SelectItem value="ticket_learning">Ticket CRM</SelectItem>
                    <SelectItem value="chat_feedback">Chat AI</SelectItem>
                  </SelectContent>
                </Select>
                <Select value={filterVerified} onValueChange={setFilterVerified}>
                  <SelectTrigger className="w-[140px]">
                    <SelectValue placeholder="Stato" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Tutti gli stati</SelectItem>
                    <SelectItem value="verified">✅ Validati</SelectItem>
                    <SelectItem value="pending">⏳ Da validare</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* Banner: Select all in database */}
            {showSelectAllBanner && (
              <Alert className="bg-primary/10 border-primary/20">
                <AlertCircle className="h-4 w-4" />
                <AlertDescription className="flex items-center justify-between">
                  <span>
                    Hai selezionato tutte le {solutions?.length} soluzioni visibili. 
                    <strong> Vuoi selezionare tutte le {totalCount.toLocaleString()} soluzioni</strong> che corrispondono ai filtri?
                  </span>
                  <Button size="sm" variant="default" onClick={handleSelectAllInDatabase}>
                    Sì, seleziona tutte le {totalCount.toLocaleString()}
                  </Button>
                </AlertDescription>
              </Alert>
            )}
            
            {/* Bulk actions */}
            {(selectedIds.size > 0 || selectAllInDatabase) && (
              <div className="flex items-center gap-4 p-3 bg-muted rounded-lg">
                <span className="text-sm font-medium">
                  {selectAllInDatabase ? (
                    <span className="text-primary font-semibold">
                      Tutte le {totalCount.toLocaleString()} soluzioni selezionate
                    </span>
                  ) : (
                    <>{selectedIds.size} selezionat{selectedIds.size === 1 ? 'a' : 'e'}</>
                  )}
                </span>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={handleBulkVerify}
                  disabled={bulkVerifyMutation.isPending || bulkVerifyAllMutation.isPending}
                >
                  <CheckCircle2 className="h-4 w-4 mr-1" />
                  {selectAllInDatabase ? `Valida tutte le ${totalCount.toLocaleString()}` : "Valida tutte"}
                </Button>
                {!selectAllInDatabase && (
                  <Button
                    size="sm"
                    variant="outline"
                    className="text-destructive hover:text-destructive"
                    onClick={() => {
                      if (confirm(`Eliminare ${selectedIds.size} soluzioni?`)) {
                        bulkDeleteMutation.mutate(Array.from(selectedIds));
                      }
                    }}
                    disabled={bulkDeleteMutation.isPending}
                  >
                    <Trash2 className="h-4 w-4 mr-1" />
                    Elimina tutte
                  </Button>
                )}
                <Button size="sm" variant="ghost" onClick={() => {
                  setSelectedIds(new Set());
                  setSelectAllInDatabase(false);
                }}>
                  Annulla
                </Button>
              </div>
            )}

            {/* Actions row */}
            <div className="flex justify-between items-center">
              <div className="flex items-center gap-2">
                <Checkbox
                  id="selectAll"
                  checked={solutions && solutions.length > 0 && selectedIds.size === solutions.length}
                  onCheckedChange={selectAllVisible}
                />
                <Label htmlFor="selectAll" className="text-sm cursor-pointer">
                  Seleziona tutte le visibili
                </Label>
              </div>
              <Button variant="outline" size="sm" onClick={exportToCSV}>
                <Download className="h-4 w-4 mr-2" />
                Esporta CSV
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Solutions List */}
      {isLoading ? (
        <div className="space-y-4">
          {[1, 2, 3].map((i) => (
            <Card key={i}>
              <CardContent className="pt-4">
                <Skeleton className="h-6 w-48 mb-2" />
                <Skeleton className="h-4 w-full mb-4" />
                <Skeleton className="h-4 w-32" />
              </CardContent>
            </Card>
          ))}
        </div>
      ) : solutions?.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <BookOpen className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
            <h3 className="font-medium mb-2">Nessuna soluzione trovata</h3>
            <p className="text-sm text-muted-foreground">
              Inizia ad insegnare all'AI o importa ticket per popolare la base di conoscenza.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {solutions?.map((solution) => {
            const sourceInfo = getSourceInfo(solution.source_type);
            const isExpanded = expandedIds.has(solution.id);
            const isSelected = selectedIds.has(solution.id);
            const hasDetailedSteps = solution.detailed_steps && solution.detailed_steps.trim().length > 0;
            
            return (
              <Card key={solution.id} className={`transition-shadow ${isSelected ? 'ring-2 ring-primary' : 'hover:shadow-md'}`}>
                <CardContent className="pt-4">
                  <div className="flex items-start gap-3">
                    {/* Checkbox */}
                    <Checkbox
                      checked={isSelected}
                      onCheckedChange={() => toggleSelected(solution.id)}
                      className="mt-1"
                    />
                    
                    <div className="flex-1 min-w-0">
                      {/* Header */}
                      <div className="flex flex-wrap items-center gap-2 mb-2">
                        <span className="font-medium text-primary">
                          {solution.machine_brand} {solution.machine_model}
                        </span>
                        {/* Show additional machines count if applicable */}
                        {Array.isArray(solution.applicable_machines) && solution.applicable_machines.length > 1 && (
                          <Badge variant="secondary" className="flex items-center gap-1">
                            <Cpu className="h-3 w-3" />
                            +{solution.applicable_machines.length - 1} altre
                          </Badge>
                        )}
                        <Badge variant="outline" className={sourceInfo.color}>
                          {sourceInfo.icon}
                          <span className="ml-1">{sourceInfo.label}</span>
                        </Badge>
                        {solution.is_verified ? (
                          <Badge variant="outline" className="bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950 dark:text-emerald-300">
                            <CheckCircle2 className="h-3 w-3 mr-1" />
                            Validata
                          </Badge>
                        ) : (
                          <Badge variant="outline" className="bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950 dark:text-amber-300">
                            <Clock className="h-3 w-3 mr-1" />
                            Da validare
                          </Badge>
                        )}
                      </div>

                      {/* Problem */}
                      <p className="text-sm font-medium mb-1">
                        "{solution.problem_description}"
                      </p>

                      {/* Solution Summary */}
                      <p className="text-sm text-muted-foreground mb-2">
                        💡 {solution.solution_summary}
                      </p>

                      {/* Expandable detailed steps */}
                      {hasDetailedSteps && (
                        <Collapsible open={isExpanded} onOpenChange={() => toggleExpanded(solution.id)}>
                          <CollapsibleTrigger className="flex items-center gap-1 text-sm text-primary hover:underline mb-2">
                            {isExpanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                            {isExpanded ? "Nascondi passi dettagliati" : "Mostra passi dettagliati"}
                          </CollapsibleTrigger>
                          <CollapsibleContent>
                            <div className="bg-muted/50 rounded-lg p-3 text-sm whitespace-pre-wrap mb-2">
                              {solution.detailed_steps}
                            </div>
                          </CollapsibleContent>
                        </Collapsible>
                      )}

                      {/* Keywords */}
                      {solution.problem_keywords && solution.problem_keywords.length > 0 && (
                        <div className="flex flex-wrap gap-1 mb-2">
                          {solution.problem_keywords.slice(0, 5).map((kw) => (
                            <Badge key={kw} variant="secondary" className="text-xs">
                              {kw}
                            </Badge>
                          ))}
                          {solution.problem_keywords.length > 5 && (
                            <Badge variant="secondary" className="text-xs">
                              +{solution.problem_keywords.length - 5}
                            </Badge>
                          )}
                        </div>
                      )}

                      {/* Stats */}
                      <div className="flex items-center gap-4 text-sm text-muted-foreground">
                        <span className="inline-flex items-center gap-1">
                          <ThumbsUp className="h-3 w-3 text-emerald-500" />
                          {solution.success_count || 0}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <ThumbsDown className="h-3 w-3 text-red-500" />
                          {solution.failure_count || 0}
                        </span>
                        {solution.created_at && (
                          <span>
                            {format(new Date(solution.created_at), "d MMM yyyy", { locale: it })}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Actions */}
                    <div className="flex items-center gap-2 flex-shrink-0">
                      {!solution.is_verified && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => verifyMutation.mutate(solution.id)}
                          disabled={verifyMutation.isPending}
                        >
                          <CheckCircle2 className="h-4 w-4 mr-1" />
                          Valida
                        </Button>
                      )}
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => setEditingSolution(solution)}
                      >
                        <Edit className="h-4 w-4" />
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="text-destructive hover:text-destructive"
                        onClick={() => setDeletingSolution(solution)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Edit Dialog */}
      <SolutionEditDialog
        solution={editingSolution}
        open={!!editingSolution}
        onOpenChange={(open) => !open && setEditingSolution(null)}
        onSave={(solution) => updateMutation.mutate(solution)}
        isSaving={updateMutation.isPending}
      />

      {/* Delete Confirmation Dialog */}
      <Dialog open={!!deletingSolution} onOpenChange={() => setDeletingSolution(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Conferma Eliminazione</DialogTitle>
          </DialogHeader>
          <p className="text-muted-foreground">
            Sei sicuro di voler eliminare questa soluzione? L'azione non può essere annullata.
          </p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeletingSolution(null)}>
              Annulla
            </Button>
            <Button 
              variant="destructive"
              onClick={() => deletingSolution && deleteMutation.mutate(deletingSolution.id)}
              disabled={deleteMutation.isPending}
            >
              Elimina
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Bulk Verify All Confirmation Dialog */}
      <Dialog open={showBulkConfirmDialog} onOpenChange={setShowBulkConfirmDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Conferma Validazione Massiva</DialogTitle>
          </DialogHeader>
          <p className="text-muted-foreground">
            Stai per validare <strong>{totalCount.toLocaleString()} soluzioni</strong> che corrispondono ai filtri attuali.
            {filterVerified === "pending" && " (solo quelle da validare)"}
            {filterBrand !== "all" && ` (marca: ${filterBrand})`}
            {filterModel !== "all" && ` (modello: ${filterModel})`}
            {filterSource !== "all" && ` (fonte: ${SOURCE_LABELS[filterSource]?.label || filterSource})`}
            {search && ` (ricerca: "${search}")`}
          </p>
          <p className="text-sm text-muted-foreground">
            Questa operazione non può essere annullata. Continua?
          </p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowBulkConfirmDialog(false)}>
              Annulla
            </Button>
            <Button 
              onClick={() => bulkVerifyAllMutation.mutate()}
              disabled={bulkVerifyAllMutation.isPending}
            >
              {bulkVerifyAllMutation.isPending ? "Validazione in corso..." : `Valida ${totalCount.toLocaleString()} soluzioni`}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
