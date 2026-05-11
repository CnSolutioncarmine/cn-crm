import { useState, useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { PolicyConditionsBuilder } from "./PolicyConditionsBuilder";
import { 
  AIPolicy, 
  CreateAIPolicyInput, 
  useCreateAIPolicy, 
  useUpdateAIPolicy,
  POLICY_TYPE_LABELS,
  POLICY_CATEGORIES,
  AIPolicyType
} from "@/hooks/useAIPolicies";
import { Loader2, Sparkles, Wand2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

const policyFormSchema = z.object({
  name: z.string().min(1, "Il nome è obbligatorio").max(100),
  description: z.string().max(500).optional(),
  policy_type: z.enum(['instruction', 'restriction', 'escalation', 'response_template']),
  policy_content: z.string().min(10, "Il contenuto deve essere di almeno 10 caratteri"),
  category: z.string()
});

type PolicyFormValues = z.infer<typeof policyFormSchema>;

interface AIPolicyFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  policy?: AIPolicy | null;
  prefillData?: {
    name?: string;
    description?: string;
    policy_type?: AIPolicyType;
    policy_content?: string;
    applies_to_contract_types?: string[];
  };
}

export function AIPolicyFormDialog({ open, onOpenChange, policy, prefillData }: AIPolicyFormDialogProps) {
  const isEditing = !!policy;
  const createPolicy = useCreateAIPolicy();
  const updatePolicy = useUpdateAIPolicy();

  // Conditions state
  const [contractTypes, setContractTypes] = useState<string[]>([]);
  const [contractStatus, setContractStatus] = useState<string[]>([]);
  const [brands, setBrands] = useState<string[]>([]);
  const [models, setModels] = useState<string[]>([]);
  const [serials, setSerials] = useState<string[]>([]);
  const [isEnhancing, setIsEnhancing] = useState(false);

  const form = useForm<PolicyFormValues>({
    resolver: zodResolver(policyFormSchema),
    defaultValues: {
      name: "",
      description: "",
      policy_type: "instruction",
      policy_content: "",
      category: "generale"
    }
  });

  // Reset form when policy or prefillData changes
  useEffect(() => {
    if (policy) {
      form.reset({
        name: policy.name,
        description: policy.description || "",
        policy_type: policy.policy_type,
        policy_content: policy.policy_content,
        category: policy.category || "generale"
      });
      setContractTypes(policy.applies_to_contract_types || []);
      setContractStatus(policy.applies_to_contract_status || []);
      setBrands(policy.applies_to_brands || []);
      setModels(policy.applies_to_models || []);
      setSerials(policy.applies_to_serials || []);
    } else if (prefillData) {
      form.reset({
        name: prefillData.name || "",
        description: prefillData.description || "",
        policy_type: prefillData.policy_type || "instruction",
        policy_content: prefillData.policy_content || "",
        category: "generale"
      });
      setContractTypes(prefillData.applies_to_contract_types || []);
      setContractStatus([]);
      setBrands([]);
      setModels([]);
      setSerials([]);
    } else {
      form.reset({
        name: "",
        description: "",
        policy_type: "instruction",
        policy_content: "",
        category: "generale"
      });
      setContractTypes([]);
      setContractStatus([]);
      setBrands([]);
      setModels([]);
      setSerials([]);
    }
  }, [policy, prefillData, form]);

  // AI enhancement function
  const handleEnhanceWithAI = async () => {
    const currentContent = form.getValues("policy_content");
    const policyType = form.getValues("policy_type");
    
    if (!currentContent || currentContent.length < 10) {
      toast.error("Inserisci almeno 10 caratteri nel contenuto della policy");
      return;
    }

    setIsEnhancing(true);
    try {
      const { data, error } = await supabase.functions.invoke('ai-policy-assistant', {
        body: { 
          action: 'enhance', 
          policyContent: currentContent,
          policyType,
          contractTypes: contractTypes.length > 0 ? contractTypes : undefined
        }
      });

      if (error) throw error;

      if (data.enhancedContent) {
        form.setValue("policy_content", data.enhancedContent);
        toast.success("Contenuto policy migliorato con AI");
      }
    } catch (error) {
      console.error("Error enhancing policy:", error);
      toast.error("Errore nel miglioramento con AI");
    } finally {
      setIsEnhancing(false);
    }
  };

  const onSubmit = async (values: PolicyFormValues) => {
    const input: CreateAIPolicyInput = {
      name: values.name,
      description: values.description,
      policy_type: values.policy_type,
      policy_content: values.policy_content,
      category: values.category,
      applies_to_contract_types: contractTypes.length > 0 ? contractTypes : undefined,
      applies_to_contract_status: contractStatus.length > 0 ? contractStatus : undefined,
      applies_to_brands: brands.length > 0 ? brands : undefined,
      applies_to_models: models.length > 0 ? models : undefined,
      applies_to_serials: serials.length > 0 ? serials : undefined
    };

    try {
      if (isEditing) {
        await updatePolicy.mutateAsync({ id: policy.id, ...input });
      } else {
        await createPolicy.mutateAsync(input);
      }
      onOpenChange(false);
    } catch (error) {
      // Error handled by mutation
    }
  };

  const isLoading = createPolicy.isPending || updatePolicy.isPending;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto" isDirty={form.formState.isDirty}>
        <DialogHeader>
          <DialogTitle>
            {isEditing ? 'Modifica Policy' : 'Nuova Policy AI'}
          </DialogTitle>
          <DialogDescription>
            Definisci una regola di comportamento per l'assistente AI
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
            {/* Name */}
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Nome Policy</FormLabel>
                  <FormControl>
                    <Input placeholder="Es. Clienti Full Service - Priorità" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* Description */}
            <FormField
              control={form.control}
              name="description"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Descrizione (opzionale)</FormLabel>
                  <FormControl>
                    <Input placeholder="Breve descrizione della policy" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="grid grid-cols-2 gap-4">
              {/* Policy Type */}
              <FormField
                control={form.control}
                name="policy_type"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Tipo Policy</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {Object.entries(POLICY_TYPE_LABELS).map(([value, info]) => (
                          <SelectItem key={value} value={value}>
                            <span className="flex items-center gap-2">
                              <span>{info.icon}</span>
                              <span>{info.label}</span>
                            </span>
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormDescription>
                      {POLICY_TYPE_LABELS[field.value as AIPolicyType]?.description}
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {/* Category */}
              <FormField
                control={form.control}
                name="category"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Categoria</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {POLICY_CATEGORIES.map(cat => (
                          <SelectItem key={cat.value} value={cat.value}>
                            {cat.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            {/* Policy Content */}
            <FormField
              control={form.control}
              name="policy_content"
              render={({ field }) => (
                <FormItem>
                  <div className="flex items-center justify-between">
                    <FormLabel>Contenuto della Regola</FormLabel>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={handleEnhanceWithAI}
                      disabled={isEnhancing || !field.value || field.value.length < 10}
                      className="gap-1"
                    >
                      {isEnhancing ? (
                        <>
                          <Loader2 className="h-3 w-3 animate-spin" />
                          Miglioramento...
                        </>
                      ) : (
                        <>
                          <Wand2 className="h-3 w-3" />
                          Migliora con AI
                        </>
                      )}
                    </Button>
                  </div>
                  <FormControl>
                    <Textarea 
                      placeholder="Es. Questo cliente ha un contratto Gold: offri sempre intervento prioritario entro 4 ore lavorative. Menziona i vantaggi del contratto."
                      className="min-h-[180px] font-mono text-sm"
                      {...field} 
                    />
                  </FormControl>
                  <FormDescription>
                    Scrivi la regola base, poi clicca "Migliora con AI" per renderla più strutturata e dettagliata
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* Conditions Builder */}
            <div className="border rounded-lg p-4 bg-muted/30">
              <PolicyConditionsBuilder
                contractTypes={contractTypes}
                contractStatus={contractStatus}
                brands={brands}
                models={models}
                serials={serials}
                onContractTypesChange={setContractTypes}
                onContractStatusChange={setContractStatus}
                onBrandsChange={setBrands}
                onModelsChange={setModels}
                onSerialsChange={setSerials}
              />
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                Annulla
              </Button>
              <Button type="submit" disabled={isLoading}>
                {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                {isEditing ? 'Salva Modifiche' : 'Crea Policy'}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
