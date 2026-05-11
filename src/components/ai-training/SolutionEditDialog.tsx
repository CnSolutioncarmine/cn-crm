import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ScrollArea } from "@/components/ui/scroll-area";
import { X, Plus, Loader2, Cpu, Tag, FileText } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useCompanyContext } from "@/contexts/CompanyContext";
import { Json } from "@/integrations/supabase/types";

interface Machine {
  brand: string;
  model: string;
}

interface SolutionData {
  id: string;
  machine_brand: string;
  machine_model: string;
  problem_description: string;
  solution_summary: string;
  detailed_steps: string | null;
  problem_keywords: string[] | null;
  applicable_machines?: Json | null;
}

interface SolutionEditDialogProps {
  solution: SolutionData | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSave: (solution: SolutionData) => void;
  isSaving: boolean;
}

export function SolutionEditDialog({
  solution,
  open,
  onOpenChange,
  onSave,
  isSaving,
}: SolutionEditDialogProps) {
  const { currentCompany } = useCompanyContext();
  
  // Form state
  const [problemDescription, setProblemDescription] = useState("");
  const [solutionSummary, setSolutionSummary] = useState("");
  const [detailedSteps, setDetailedSteps] = useState("");
  const [keywords, setKeywords] = useState<string[]>([]);
  const [newKeyword, setNewKeyword] = useState("");
  const [machines, setMachines] = useState<Machine[]>([]);
  
  // Machine selection state
  const [tempBrand, setTempBrand] = useState("");
  const [tempModel, setTempModel] = useState("");
  const [customBrand, setCustomBrand] = useState(false);
  const [customModel, setCustomModel] = useState(false);

  // Fetch available machines from machine_models catalog first, then fallback to machines
  const { data: modelCatalog = [] } = useQuery({
    queryKey: ["machine-models-catalog-edit", currentCompany?.id],
    queryFn: async () => {
      if (!currentCompany?.id) return [];
      
      // First try machine_models table (model catalog)
      const { data: models, error } = await supabase
        .from("machine_models")
        .select("id, brand, model")
        .or(`company_id.eq.${currentCompany.id},company_id.is.null`)
        .order("brand")
        .order("model");
      
      if (error) {
        console.error("Error fetching machine_models:", error);
      }
      
      if (models && models.length > 0) {
        return models;
      }
      
      // Fallback to machines table if no models in catalog
      const { data: machines } = await supabase
        .from("machines")
        .select("brand, model")
        .eq("company_id", currentCompany.id)
        .not("brand", "is", null);
      
      if (machines) {
        // Deduplicate and format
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
    enabled: !!currentCompany?.id && open,
  });

  const uniqueBrands = [...new Set(modelCatalog.map(m => m.brand).filter(Boolean) || [])].sort();
  
  const modelsForBrand = modelCatalog
    .filter(m => m.brand === tempBrand)
    .map(m => m.model)
    .filter((v, i, a) => v && a.indexOf(v) === i)
    .sort();

  // Initialize form when solution changes
  useEffect(() => {
    if (solution) {
      setProblemDescription(solution.problem_description);
      setSolutionSummary(solution.solution_summary);
      setDetailedSteps(solution.detailed_steps || "");
      setKeywords(solution.problem_keywords || []);
      
      // Initialize machines from applicable_machines or main machine
      const rawMachines = solution.applicable_machines;
      if (Array.isArray(rawMachines) && rawMachines.length > 0) {
        // Cast and validate each item
        const validMachines = rawMachines
          .filter((m): m is { brand: string; model: string } => 
            typeof m === 'object' && m !== null && 'brand' in m && 'model' in m
          );
        if (validMachines.length > 0) {
          setMachines(validMachines);
        } else {
          setMachines([{ brand: solution.machine_brand, model: solution.machine_model }]);
        }
      } else {
        setMachines([{ brand: solution.machine_brand, model: solution.machine_model }]);
      }
    }
  }, [solution]);

  // Reset temp state
  const resetTempState = () => {
    setTempBrand("");
    setTempModel("");
    setCustomBrand(false);
    setCustomModel(false);
  };

  const handleBrandChange = (value: string) => {
    if (value === "__custom__") {
      setCustomBrand(true);
      setTempBrand("");
      setTempModel("");
      setCustomModel(false);
    } else {
      setCustomBrand(false);
      setTempBrand(value);
      setTempModel("");
      setCustomModel(false);
    }
  };

  const handleModelChange = (value: string) => {
    if (value === "__custom__") {
      setCustomModel(true);
      setTempModel("");
    } else {
      setCustomModel(false);
      setTempModel(value);
    }
  };

  const addMachine = () => {
    if (tempBrand && tempModel) {
      // Check if already exists
      const exists = machines.some(m => m.brand === tempBrand && m.model === tempModel);
      if (!exists) {
        setMachines([...machines, { brand: tempBrand, model: tempModel }]);
      }
      resetTempState();
    }
  };

  const removeMachine = (index: number) => {
    if (machines.length > 1) {
      setMachines(machines.filter((_, i) => i !== index));
    }
  };

  const addKeyword = () => {
    const kw = newKeyword.trim().toLowerCase();
    if (kw && !keywords.includes(kw)) {
      setKeywords([...keywords, kw]);
      setNewKeyword("");
    }
  };

  const removeKeyword = (kw: string) => {
    setKeywords(keywords.filter(k => k !== kw));
  };

  const handleKeywordKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      e.preventDefault();
      addKeyword();
    }
  };

  // Validation for sensitive/inappropriate content
  const validateContent = (text: string): string | null => {
    const lowerText = text.toLowerCase();
    
    // Check minimum length
    if (text.trim().length < 10) {
      return 'Il testo deve contenere almeno 10 caratteri';
    }
    
    // Check for sensitive keywords
    const sensitiveWords = ['crack', 'serial', 'keygen', 'pirat', 'warez', 'torrent'];
    for (const word of sensitiveWords) {
      if (lowerText.includes(word)) {
        return `Contenuto non ammesso: "${word}" non è consentito`;
      }
    }
    
    // Check for non-technical entries (HR/attendance data)
    const nonTechnicalWords = ['permesso', 'riunione', 'malattia', 'ferie', 'assenza'];
    if (nonTechnicalWords.includes(lowerText.trim())) {
      return 'Questo non sembra essere un contenuto tecnico valido';
    }
    
    return null;
  };

  const [validationError, setValidationError] = useState<string | null>(null);

  const handleSave = () => {
    if (!solution || machines.length === 0) return;

    // Validate content before saving
    const summaryError = validateContent(solutionSummary);
    if (summaryError) {
      setValidationError(summaryError);
      return;
    }
    
    const descError = validateContent(problemDescription);
    if (descError) {
      setValidationError(descError);
      return;
    }
    
    setValidationError(null);

    const primaryMachine = machines[0];
    
    // Convert machines to plain objects to satisfy Json type
    const machinesAsJson = machines.length > 1 
      ? machines.map(m => ({ brand: m.brand, model: m.model })) as unknown as Json
      : null;
    
    onSave({
      ...solution,
      machine_brand: primaryMachine.brand,
      machine_model: primaryMachine.model,
      problem_description: problemDescription,
      solution_summary: solutionSummary,
      detailed_steps: detailedSteps || null,
      problem_keywords: keywords.length > 0 ? keywords : null,
      applicable_machines: machinesAsJson,
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[90vh]">
        <DialogHeader>
          <DialogTitle>Modifica Soluzione</DialogTitle>
        </DialogHeader>
        
        <Tabs defaultValue="content" className="w-full">
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="content" className="flex items-center gap-2">
              <FileText className="h-4 w-4" />
              <span className="hidden sm:inline">Contenuto</span>
            </TabsTrigger>
            <TabsTrigger value="machines" className="flex items-center gap-2">
              <Cpu className="h-4 w-4" />
              <span className="hidden sm:inline">Macchine</span>
              <Badge variant="secondary" className="ml-1">{machines.length}</Badge>
            </TabsTrigger>
            <TabsTrigger value="keywords" className="flex items-center gap-2">
              <Tag className="h-4 w-4" />
              <span className="hidden sm:inline">Keywords</span>
              <Badge variant="secondary" className="ml-1">{keywords.length}</Badge>
            </TabsTrigger>
          </TabsList>

          <ScrollArea className="h-[50vh] mt-4 pr-4">
            <TabsContent value="content" className="mt-0 space-y-4">
              <div>
                <Label>Descrizione Problema *</Label>
                <Textarea
                  value={problemDescription}
                  onChange={(e) => setProblemDescription(e.target.value)}
                  placeholder="Descrivi il problema che questa soluzione risolve..."
                  rows={3}
                />
              </div>
              
              <div>
                <Label>Soluzione *</Label>
                <Textarea
                  value={solutionSummary}
                  onChange={(e) => setSolutionSummary(e.target.value)}
                  placeholder="Descrivi la soluzione in modo conciso..."
                  rows={3}
                />
              </div>
              
              <div>
                <Label>Passi Dettagliati (opzionale)</Label>
                <Textarea
                  value={detailedSteps}
                  onChange={(e) => setDetailedSteps(e.target.value)}
                  placeholder="1. Primo passo&#10;2. Secondo passo&#10;3. ..."
                  rows={6}
                  className="font-mono text-sm"
                />
                <p className="text-xs text-muted-foreground mt-1">
                  Inserisci i passi dettagliati uno per riga
                </p>
              </div>
            </TabsContent>

            <TabsContent value="machines" className="mt-0 space-y-4">
              <div className="bg-muted/50 rounded-lg p-4 space-y-4">
                <Label className="text-base">Aggiungi Macchina</Label>
                
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {/* Brand selector */}
                  <div>
                    <Label className="text-sm text-muted-foreground">Marca</Label>
                    {customBrand ? (
                      <div className="flex gap-2">
                        <Input
                          placeholder="es. Kyocera"
                          value={tempBrand}
                          onChange={(e) => setTempBrand(e.target.value)}
                          className="flex-1"
                        />
                        <Button
                          type="button"
                          variant="outline"
                          size="icon"
                          onClick={() => {
                            setCustomBrand(false);
                            setTempBrand("");
                          }}
                        >
                          <X className="h-4 w-4" />
                        </Button>
                      </div>
                    ) : (
                      <Select onValueChange={handleBrandChange} value={tempBrand || undefined}>
                        <SelectTrigger>
                          <SelectValue placeholder="Seleziona marca..." />
                        </SelectTrigger>
                        <SelectContent>
                          {uniqueBrands.map((brand) => (
                            <SelectItem key={brand} value={brand}>{brand}</SelectItem>
                          ))}
                          <SelectItem value="__custom__">➕ Altro...</SelectItem>
                        </SelectContent>
                      </Select>
                    )}
                  </div>

                  {/* Model selector */}
                  <div>
                    <Label className="text-sm text-muted-foreground">Modello</Label>
                    {customBrand || customModel || modelsForBrand.length === 0 ? (
                      <div className="flex gap-2">
                        <Input
                          placeholder="es. TASKalfa 3253ci"
                          value={tempModel}
                          onChange={(e) => setTempModel(e.target.value)}
                          disabled={!tempBrand}
                          className="flex-1"
                        />
                        {customModel && modelsForBrand.length > 0 && (
                          <Button
                            type="button"
                            variant="outline"
                            size="icon"
                            onClick={() => {
                              setCustomModel(false);
                              setTempModel("");
                            }}
                          >
                            <X className="h-4 w-4" />
                          </Button>
                        )}
                      </div>
                    ) : (
                      <Select 
                        onValueChange={handleModelChange} 
                        value={tempModel || undefined} 
                        disabled={!tempBrand}
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="Seleziona modello..." />
                        </SelectTrigger>
                        <SelectContent>
                          {modelsForBrand.map((model) => (
                            <SelectItem key={model} value={model}>{model}</SelectItem>
                          ))}
                          <SelectItem value="__custom__">➕ Altro modello...</SelectItem>
                        </SelectContent>
                      </Select>
                    )}
                  </div>
                </div>

                <Button
                  type="button"
                  variant="secondary"
                  onClick={addMachine}
                  disabled={!tempBrand || !tempModel}
                  className="w-full"
                >
                  <Plus className="h-4 w-4 mr-2" />
                  Aggiungi Macchina
                </Button>
              </div>

              {/* Selected machines list */}
              <div>
                <Label className="text-base">Macchine Associate ({machines.length})</Label>
                <div className="mt-2 space-y-2">
                  {machines.map((machine, index) => (
                    <div 
                      key={`${machine.brand}-${machine.model}-${index}`}
                      className="flex items-center justify-between p-3 bg-background border rounded-lg"
                    >
                      <div className="flex items-center gap-2">
                        <Cpu className="h-4 w-4 text-muted-foreground" />
                        <span className="font-medium">{machine.brand}</span>
                        <span className="text-muted-foreground">-</span>
                        <span>{machine.model}</span>
                        {index === 0 && (
                          <Badge variant="outline" className="ml-2">Principale</Badge>
                        )}
                      </div>
                      {machines.length > 1 && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() => removeMachine(index)}
                          className="h-8 w-8 text-destructive hover:text-destructive"
                        >
                          <X className="h-4 w-4" />
                        </Button>
                      )}
                    </div>
                  ))}
                </div>
                <p className="text-xs text-muted-foreground mt-2">
                  La prima macchina sarà quella principale visualizzata. Devi avere almeno una macchina.
                </p>
              </div>
            </TabsContent>

            <TabsContent value="keywords" className="mt-0 space-y-4">
              <div className="bg-muted/50 rounded-lg p-4 space-y-3">
                <Label>Aggiungi Parola Chiave</Label>
                <div className="flex gap-2">
                  <Input
                    placeholder="es. inceppamento, toner, errore..."
                    value={newKeyword}
                    onChange={(e) => setNewKeyword(e.target.value)}
                    onKeyDown={handleKeywordKeyDown}
                  />
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={addKeyword}
                    disabled={!newKeyword.trim()}
                  >
                    <Plus className="h-4 w-4" />
                  </Button>
                </div>
                <p className="text-xs text-muted-foreground">
                  Premi Invio per aggiungere rapidamente
                </p>
              </div>

              <div>
                <Label className="text-base">Parole Chiave ({keywords.length})</Label>
                {keywords.length > 0 ? (
                  <div className="flex flex-wrap gap-2 mt-3">
                    {keywords.map((kw) => (
                      <Badge
                        key={kw}
                        variant="secondary"
                        className="px-3 py-1.5 text-sm cursor-pointer hover:bg-destructive/10 group"
                        onClick={() => removeKeyword(kw)}
                      >
                        {kw}
                        <X className="h-3 w-3 ml-2 opacity-50 group-hover:opacity-100" />
                      </Badge>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground mt-2">
                    Nessuna parola chiave. Aggiungi parole chiave per migliorare la ricerca.
                  </p>
                )}
              </div>
            </TabsContent>
          </ScrollArea>
        </Tabs>

        <DialogFooter className="mt-4 flex-col sm:flex-row gap-2">
          {validationError && (
            <p className="text-sm text-destructive mr-auto">{validationError}</p>
          )}
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              Annulla
            </Button>
            <Button 
              onClick={handleSave}
              disabled={isSaving || !problemDescription || !solutionSummary || machines.length === 0}
            >
              {isSaving && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Salva Modifiche
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
