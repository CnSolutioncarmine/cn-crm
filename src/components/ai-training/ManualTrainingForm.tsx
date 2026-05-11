import { useState, useMemo } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { X, Plus, Loader2, CheckCircle, Lightbulb, Cpu } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useCompanyContext } from "@/contexts/CompanyContext";
import { toast } from "sonner";
import { useQuery } from "@tanstack/react-query";

// Schema without machine fields (handled separately)
const formSchema = z.object({
  problem_description: z.string().min(10, "Descrivi il problema in almeno 10 caratteri"),
  solution_summary: z.string().min(10, "Riassumi la soluzione in almeno 10 caratteri"),
  detailed_steps: z.string().optional(),
  source: z.enum(["experience", "manual", "vendor"]),
});

type FormValues = z.infer<typeof formSchema>;

interface SelectedMachine {
  brand: string;
  model: string;
  allModels?: boolean;
}

export function ManualTrainingForm() {
  const { currentCompany } = useCompanyContext();
  const [keywords, setKeywords] = useState<string[]>([]);
  const [keywordInput, setKeywordInput] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  
  // Multi-machine state
  const [selectedMachines, setSelectedMachines] = useState<SelectedMachine[]>([]);
  const [tempBrand, setTempBrand] = useState("");
  const [tempModel, setTempModel] = useState("");
  const [customBrand, setCustomBrand] = useState(false);
  const [customModel, setCustomModel] = useState(false);
  const [allModelsChecked, setAllModelsChecked] = useState(false);

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      problem_description: "",
      solution_summary: "",
      detailed_steps: "",
      source: "experience",
    },
  });

  // Fetch brands from machine_models table (consolidated catalog)
  const { data: modelCatalog = [] } = useQuery({
    queryKey: ["machine-models-catalog", currentCompany?.id],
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
    enabled: !!currentCompany?.id,
  });

  // Extract unique brands
  const brands = useMemo(() => {
    const uniqueBrands = [...new Set(modelCatalog.map(m => m.brand).filter(Boolean))];
    return uniqueBrands.sort();
  }, [modelCatalog]);

  // Filter models by selected brand
  const modelsForBrand = useMemo(() => {
    if (!tempBrand || tempBrand === "__other__") return [];
    return modelCatalog
      .filter(m => m.brand?.toLowerCase() === tempBrand.toLowerCase())
      .map(m => m.model)
      .filter(Boolean)
      .sort();
  }, [modelCatalog, tempBrand]);

  const addKeyword = () => {
    const trimmed = keywordInput.trim().toLowerCase();
    if (trimmed && !keywords.includes(trimmed)) {
      setKeywords([...keywords, trimmed]);
      setKeywordInput("");
    }
  };

  const removeKeyword = (keyword: string) => {
    setKeywords(keywords.filter(k => k !== keyword));
  };

  const handleKeywordKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" || e.key === ",") {
      e.preventDefault();
      addKeyword();
    }
  };

  const handleBrandChange = (value: string) => {
    if (value === "__other__") {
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
    setAllModelsChecked(false);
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

  // Add machine to list
  const addMachine = () => {
    if (!tempBrand) {
      toast.error("Seleziona una marca");
      return;
    }
    
    if (!allModelsChecked && !tempModel) {
      toast.error("Seleziona un modello o scegli 'Tutti i modelli'");
      return;
    }
    
    const newMachine: SelectedMachine = {
      brand: tempBrand,
      model: allModelsChecked ? "*" : tempModel,
      allModels: allModelsChecked,
    };
    
    // Check for duplicates
    const exists = selectedMachines.some(
      m => m.brand.toLowerCase() === newMachine.brand.toLowerCase() && 
           m.model.toLowerCase() === newMachine.model.toLowerCase()
    );
    
    if (exists) {
      toast.error("Questa macchina è già stata aggiunta");
      return;
    }
    
    setSelectedMachines([...selectedMachines, newMachine]);
    
    // Reset temp fields
    setTempBrand("");
    setTempModel("");
    setCustomBrand(false);
    setCustomModel(false);
    setAllModelsChecked(false);
  };

  // Remove machine from list
  const removeMachine = (index: number) => {
    setSelectedMachines(machines => machines.filter((_, i) => i !== index));
  };

  const onSubmit = async (values: FormValues) => {
    if (selectedMachines.length === 0) {
      toast.error("Aggiungi almeno una macchina");
      return;
    }

    if (keywords.length === 0) {
      toast.error("Aggiungi almeno una parola chiave");
      return;
    }

    if (!currentCompany?.id) {
      toast.error("Nessuna azienda selezionata");
      return;
    }

    setIsSubmitting(true);

    try {
      const { data: { user } } = await supabase.auth.getUser();

      // First machine as primary (backward compatibility)
      const primaryMachine = selectedMachines[0];
      
      // Format applicable_machines for JSONB
      const applicableMachines = selectedMachines.map(m => ({
        brand: m.brand,
        model: m.model === "*" ? "*" : m.model,
      }));

      const { error } = await supabase.from("ai_learned_solutions").insert({
        company_id: currentCompany.id,
        machine_brand: primaryMachine.brand,
        machine_model: primaryMachine.model === "*" ? "Tutti i modelli" : primaryMachine.model,
        applicable_machines: applicableMachines,
        problem_description: values.problem_description,
        solution_summary: values.solution_summary,
        detailed_steps: values.detailed_steps || null,
        problem_keywords: keywords,
        source_type: "manual_training",
        is_verified: true,
        created_by: user?.id,
        confidence_score: 1.0,
        success_count: 0,
        failure_count: 0,
      });

      if (error) throw error;

      toast.success("Soluzione salvata con successo!", {
        description: `Applicabile a ${selectedMachines.length} macchina/e.`,
      });

      // Reset form
      form.reset();
      setKeywords([]);
      setSelectedMachines([]);
      setCustomBrand(false);
      setCustomModel(false);
      setTempBrand("");
      setTempModel("");
      setAllModelsChecked(false);
    } catch (error: any) {
      console.error("Error saving solution:", error);
      toast.error("Errore nel salvare la soluzione", {
        description: error.message,
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  // Get display text for a machine
  const getMachineDisplayText = (machine: SelectedMachine) => {
    if (machine.model === "*") {
      return `${machine.brand} (tutti i modelli)`;
    }
    return `${machine.brand} ${machine.model}`;
  };

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
        {/* Machine Selection - Multi-select */}
        <div className="space-y-4">
          <div className="flex items-center gap-2">
            <Cpu className="h-4 w-4 text-primary" />
            <Label className="text-base font-medium">Macchine Applicabili *</Label>
          </div>
          
          <div className="p-4 border rounded-lg bg-muted/30 space-y-4">
            {/* Brand/Model selectors */}
            <div className="grid gap-3 md:grid-cols-[1fr,1fr,auto]">
              {/* Brand selector */}
              <div className="space-y-1">
                <Label className="text-xs text-muted-foreground">Marca</Label>
                {customBrand ? (
                  <div className="flex gap-2">
                    <Input 
                      placeholder="Inserisci marca..." 
                      value={tempBrand}
                      onChange={(e) => setTempBrand(e.target.value)}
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
                      {brands.map((brand) => (
                        <SelectItem key={brand} value={brand!}>
                          {brand}
                        </SelectItem>
                      ))}
                      <SelectItem value="__other__">➕ Altra marca...</SelectItem>
                    </SelectContent>
                  </Select>
                )}
              </div>

              {/* Model selector */}
              <div className="space-y-1">
                <Label className="text-xs text-muted-foreground">Modello</Label>
                {allModelsChecked ? (
                  <Input 
                    value="Tutti i modelli" 
                    disabled 
                    className="bg-muted"
                  />
                ) : customBrand || customModel || modelsForBrand.length === 0 ? (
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
                  <Select onValueChange={handleModelChange} value={tempModel || undefined} disabled={!tempBrand}>
                    <SelectTrigger>
                      <SelectValue placeholder="Seleziona modello..." />
                    </SelectTrigger>
                    <SelectContent>
                      {modelsForBrand.map((model) => (
                        <SelectItem key={model} value={model!}>
                          {model}
                        </SelectItem>
                      ))}
                      <SelectItem value="__custom__">➕ Altro modello...</SelectItem>
                    </SelectContent>
                  </Select>
                )}
              </div>

              {/* Add button */}
              <div className="flex items-end">
                <Button 
                  type="button" 
                  onClick={addMachine}
                  disabled={!tempBrand || (!allModelsChecked && !tempModel)}
                  className="gap-1"
                >
                  <Plus className="h-4 w-4" />
                  Aggiungi
                </Button>
              </div>
            </div>

            {/* All models checkbox */}
            <div className="flex items-center space-x-2">
              <Checkbox 
                id="allModels" 
                checked={allModelsChecked}
                onCheckedChange={(checked) => {
                  setAllModelsChecked(checked === true);
                  if (checked) {
                    setTempModel("");
                  }
                }}
                disabled={!tempBrand}
              />
              <Label 
                htmlFor="allModels" 
                className="text-sm font-normal cursor-pointer"
              >
                Applicabile a tutti i modelli di questa marca
              </Label>
            </div>

            {/* Selected machines list */}
            {selectedMachines.length > 0 && (
              <div className="space-y-2">
                <Label className="text-xs text-muted-foreground">
                  Macchine selezionate ({selectedMachines.length}):
                </Label>
                <div className="flex flex-wrap gap-2">
                  {selectedMachines.map((machine, index) => (
                    <Badge 
                      key={index} 
                      variant={machine.model === "*" ? "default" : "secondary"}
                      className="gap-1 py-1 px-2"
                    >
                      {getMachineDisplayText(machine)}
                      <button
                        type="button"
                        onClick={() => removeMachine(index)}
                        className="ml-1 hover:text-destructive"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </Badge>
                  ))}
                </div>
              </div>
            )}

            {/* Helper text */}
            <p className="text-xs text-muted-foreground flex items-center gap-1">
              <Lightbulb className="h-3 w-3" />
              Aggiungi tutte le macchine a cui si applica questa soluzione. L'AI la suggerirà per problemi simili.
            </p>
          </div>
        </div>

        {/* Keywords */}
        <div className="space-y-2">
          <Label>Parole Chiave *</Label>
          <div className="flex gap-2">
            <Input
              placeholder="es. inceppamento, errore J100..."
              value={keywordInput}
              onChange={(e) => setKeywordInput(e.target.value)}
              onKeyDown={handleKeywordKeyPress}
              className="flex-1"
            />
            <Button type="button" variant="outline" onClick={addKeyword}>
              <Plus className="h-4 w-4" />
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">
            Premi Invio o virgola per aggiungere. Queste parole aiutano l'AI a trovare la soluzione.
          </p>
          {keywords.length > 0 && (
            <div className="flex flex-wrap gap-2 mt-2">
              {keywords.map((keyword) => (
                <Badge key={keyword} variant="secondary" className="gap-1">
                  {keyword}
                  <button
                    type="button"
                    onClick={() => removeKeyword(keyword)}
                    className="hover:text-destructive"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </Badge>
              ))}
            </div>
          )}
        </div>

        {/* Problem Description */}
        <FormField
          control={form.control}
          name="problem_description"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Descrizione Problema *</FormLabel>
              <FormControl>
                <Textarea
                  placeholder="Descrivi il problema che il cliente potrebbe riportare..."
                  rows={3}
                  {...field}
                />
              </FormControl>
              <FormDescription>
                Come descriverebbe il problema un cliente? Es. "La stampante mostra errore J100 e inceppa la carta"
              </FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />

        {/* Solution Summary */}
        <FormField
          control={form.control}
          name="solution_summary"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Soluzione (Riassunto) *</FormLabel>
              <FormControl>
                <Textarea
                  placeholder="Riassumi la soluzione in poche frasi..."
                  rows={2}
                  {...field}
                />
              </FormControl>
              <FormDescription>
                Una breve descrizione della soluzione che l'AI mostrerà al cliente.
              </FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />

        {/* Detailed Steps */}
        <FormField
          control={form.control}
          name="detailed_steps"
          render={({ field }) => (
            <FormItem>
              <FormLabel className="flex items-center gap-2">
                <Lightbulb className="h-4 w-4 text-amber-500" />
                Passi Dettagliati (opzionale)
              </FormLabel>
              <FormControl>
                <Textarea
                  placeholder={`1. Spegnere la macchina
2. Aprire il cassetto laterale destro
3. Rimuovere delicatamente la carta inceppata
4. Controllare i rulli del fusore
5. Riaccendere e verificare`}
                  rows={6}
                  {...field}
                />
              </FormControl>
              <FormDescription>
                Istruzioni passo-passo per risolvere il problema. Numerale per chiarezza.
              </FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />

        {/* Source */}
        <FormField
          control={form.control}
          name="source"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Fonte della Soluzione</FormLabel>
              <FormControl>
                <RadioGroup
                  onValueChange={field.onChange}
                  defaultValue={field.value}
                  className="flex flex-wrap gap-4"
                >
                  <div className="flex items-center space-x-2">
                    <RadioGroupItem value="experience" id="experience" />
                    <Label htmlFor="experience" className="font-normal cursor-pointer">
                      Esperienza personale
                    </Label>
                  </div>
                  <div className="flex items-center space-x-2">
                    <RadioGroupItem value="manual" id="manual" />
                    <Label htmlFor="manual" className="font-normal cursor-pointer">
                      Manuale tecnico
                    </Label>
                  </div>
                  <div className="flex items-center space-x-2">
                    <RadioGroupItem value="vendor" id="vendor" />
                    <Label htmlFor="vendor" className="font-normal cursor-pointer">
                      Fornitore/Produttore
                    </Label>
                  </div>
                </RadioGroup>
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        {/* Submit */}
        <div className="flex justify-end">
          <Button type="submit" disabled={isSubmitting} className="gap-2">
            {isSubmitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Salvataggio...
              </>
            ) : (
              <>
                <CheckCircle className="h-4 w-4" />
                Salva Soluzione
              </>
            )}
          </Button>
        </div>
      </form>
    </Form>
  );
}
