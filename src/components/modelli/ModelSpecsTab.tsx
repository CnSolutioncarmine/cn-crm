import { useState, useMemo, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Plus,
  Trash2,
  FileDown,
  Pencil,
  Check,
  X,
  ClipboardList,
  Loader2,
  History,
  FileText,
  Download,
  Save,
  Sparkles,
} from "lucide-react";
import { toast } from "sonner";
import {
  useModelSpecs,
  useCreateModelSpec,
  useBulkCreateModelSpecs,
  useUpdateModelSpec,
  useDeleteModelSpec,
  type ModelSpec,
} from "@/hooks/useModelSpecs";
import { SPEC_TEMPLATES, type SpecTemplateDef } from "@/lib/modelCategories";
import { ModelSpecsHistoryDialog } from "./ModelSpecsHistoryDialog";
import { ImportSpecsFromPdfDialog } from "./ImportSpecsFromPdfDialog";
import { generateModelSpecsPdf } from "@/lib/generateModelSpecsPdf";
import { supabase } from "@/integrations/supabase/client";

interface ModelSpecsTabProps {
  modelId: string;
  companyId: string;
  modelCategory?: string | null;
  modelBrand?: string;
  modelName?: string;
  modelFullName?: string | null;
  quoteDescription?: string | null;
  quoteSpecsSummary?: string | null;
}

export function ModelSpecsTab({ modelId, companyId, modelCategory, modelBrand, modelName, modelFullName, quoteDescription, quoteSpecsSummary }: ModelSpecsTabProps) {
  const { data: specs = [], isLoading } = useModelSpecs(modelId);
  const createSpec = useCreateModelSpec();
  const bulkCreate = useBulkCreateModelSpecs();
  const updateSpec = useUpdateModelSpec();
  const deleteSpec = useDeleteModelSpec();

  const [addOpen, setAddOpen] = useState(false);
  const [addGroup, setAddGroup] = useState("");
  const [addKey, setAddKey] = useState("");
  const [addValue, setAddValue] = useState("");
  const [customGroup, setCustomGroup] = useState("");

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editKey, setEditKey] = useState("");
  const [editValue, setEditValue] = useState("");

  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [templateConfirm, setTemplateConfirm] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [importPdfOpen, setImportPdfOpen] = useState(false);
  const [quoteDesc, setQuoteDesc] = useState(quoteDescription || "");
  const [savingDesc, setSavingDesc] = useState(false);
  const [generatingDesc, setGeneratingDesc] = useState(false);
  const descChanged = quoteDesc !== (quoteDescription || "");

  const [specsSummary, setSpecsSummary] = useState(quoteSpecsSummary || "");
  const [savingSummary, setSavingSummary] = useState(false);
  const [generatingSummary, setGeneratingSummary] = useState(false);
  const summaryChanged = specsSummary !== (quoteSpecsSummary || "");

  useEffect(() => {
    setQuoteDesc(quoteDescription || "");
  }, [quoteDescription]);

  useEffect(() => {
    setSpecsSummary(quoteSpecsSummary || "");
  }, [quoteSpecsSummary]);

  const saveQuoteDescription = async () => {
    setSavingDesc(true);
    try {
      const { error } = await supabase
        .from('machine_models')
        .update({ quote_description: quoteDesc || null } as any)
        .eq('id', modelId);
      if (error) throw error;
      toast.success("Descrizione preventivo salvata");
    } catch {
      toast.error("Errore nel salvataggio");
    } finally {
      setSavingDesc(false);
    }
  };

  const generateQuoteDescription = async () => {
    if (specs.length === 0) {
      toast.error("Nessuna specifica tecnica da cui generare la descrizione");
      return;
    }
    setGeneratingDesc(true);
    try {
      const specsText = specs.map(s => `${s.spec_group} - ${s.spec_key}: ${s.spec_value}`).join("\n");
      const modelLabel = modelFullName || `${modelBrand || ""} ${modelName || ""}`.trim();

      const { data, error } = await supabase.functions.invoke("generate-specs-summary", {
        body: { modelName: modelLabel, category: modelCategory, specs: specsText, type: "description" },
      });
      if (error) throw error;
      const description = data?.summary || "";
      setQuoteDesc(description);
      // Auto-save
      setSavingDesc(true);
      const { error: saveErr } = await supabase
        .from('machine_models')
        .update({ quote_description: description || null } as any)
        .eq('id', modelId);
      if (saveErr) throw saveErr;
      setSavingDesc(false);
      toast.success("Descrizione generata e salvata");
    } catch (e: any) {
      console.error(e);
      toast.error("Errore nella generazione della descrizione");
    } finally {
      setGeneratingDesc(false);
      setSavingDesc(false);
    }
  };

  const saveSpecsSummary = async (text?: string) => {
    const valueToSave = text ?? specsSummary;
    setSavingSummary(true);
    try {
      const { error } = await supabase
        .from('machine_models')
        .update({ quote_specs_summary: valueToSave || null } as any)
        .eq('id', modelId);
      if (error) throw error;
      toast.success("Sintesi scheda tecnica salvata");
    } catch {
      toast.error("Errore nel salvataggio");
    } finally {
      setSavingSummary(false);
    }
  };

  const generateSpecsSummary = async () => {
    if (specs.length === 0) {
      toast.error("Nessuna specifica tecnica da cui generare la sintesi");
      return;
    }
    setGeneratingSummary(true);
    try {
      const specsText = specs.map(s => `${s.spec_group} - ${s.spec_key}: ${s.spec_value}`).join("\n");
      const modelLabel = modelFullName || `${modelBrand || ""} ${modelName || ""}`.trim();

      const { data, error } = await supabase.functions.invoke("generate-specs-summary", {
        body: { modelName: modelLabel, category: modelCategory, specs: specsText },
      });
      if (error) throw error;
      const summary = data?.summary || "";
      setSpecsSummary(summary);
      await saveSpecsSummary(summary);
      toast.success("Sintesi generata e salvata");
    } catch (e: any) {
      console.error(e);
      toast.error("Errore nella generazione della sintesi");
    } finally {
      setGeneratingSummary(false);
    }
  };

  // Group specs by spec_group
  const grouped = useMemo(() => {
    const map = new Map<string, ModelSpec[]>();
    specs.forEach((s) => {
      const list = map.get(s.spec_group) || [];
      list.push(s);
      map.set(s.spec_group, list);
    });
    return map;
  }, [specs]);

  const groupNames = useMemo(() => Array.from(grouped.keys()), [grouped]);

  // Find matching template for this model's category
  const template: SpecTemplateDef | undefined = useMemo(() => {
    if (!modelCategory) return undefined;
    return SPEC_TEMPLATES.find((t) => t.categories.includes(modelCategory));
  }, [modelCategory]);

  const existingGroups = useMemo(() => {
    const all = new Set(groupNames);
    if (template) template.groups.forEach((g) => g.specs.forEach(() => all.add(g.group)));
    return Array.from(all);
  }, [groupNames, template]);

  // Handle template load
  const handleLoadTemplate = () => {
    if (!template) return;
    const newSpecs: { model_id: string; company_id: string; spec_group: string; spec_key: string; spec_value: string; sort_order: number }[] = [];
    template.groups.forEach((g) => {
      g.specs.forEach((key, idx) => {
        // Skip if already exists
        const exists = specs.some(
          (s) => s.spec_group === g.group && s.spec_key === key
        );
        if (!exists) {
          newSpecs.push({
            model_id: modelId,
            company_id: companyId,
            spec_group: g.group,
            spec_key: key,
            spec_value: "",
            sort_order: idx,
          });
        }
      });
    });
    if (!newSpecs.length) {
      toast.info("Template già caricato, nessuna specifica nuova da aggiungere");
      setTemplateConfirm(false);
      return;
    }
    bulkCreate.mutate(newSpecs, { onSuccess: () => setTemplateConfirm(false) });
  };

  const handleAdd = () => {
    const group = addGroup === "__custom" ? customGroup.trim() : addGroup;
    if (!group || !addKey.trim()) {
      toast.error("Gruppo e campo sono obbligatori");
      return;
    }
    const maxSort = specs
      .filter((s) => s.spec_group === group)
      .reduce((m, s) => Math.max(m, s.sort_order), -1);
    createSpec.mutate(
      {
        model_id: modelId,
        company_id: companyId,
        spec_group: group,
        spec_key: addKey.trim(),
        spec_value: addValue.trim(),
        sort_order: maxSort + 1,
      },
      {
        onSuccess: () => {
          setAddOpen(false);
          setAddGroup("");
          setAddKey("");
          setAddValue("");
          setCustomGroup("");
          toast.success("Specifica aggiunta");
        },
      }
    );
  };

  const startEdit = (spec: ModelSpec) => {
    setEditingId(spec.id);
    setEditKey(spec.spec_key);
    setEditValue(spec.spec_value);
  };

  const saveEdit = () => {
    if (!editingId) return;
    updateSpec.mutate(
      { id: editingId, spec_key: editKey, spec_value: editValue },
      { onSuccess: () => setEditingId(null) }
    );
  };

  const confirmDelete = () => {
    if (!deleteId) return;
    deleteSpec.mutate(
      { id: deleteId, modelId },
      { onSuccess: () => setDeleteId(null) }
    );
  };

  if (isLoading) {
    return (
      <Card>
        <CardContent className="p-6 space-y-4">
          {[...Array(3)].map((_, i) => (
            <Skeleton key={i} className="h-16 w-full rounded-lg" />
          ))}
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" onClick={() => setAddOpen(true)}>
          <Plus className="w-4 h-4 mr-1" /> Aggiungi Specifica
        </Button>
        {template && (
          <Button size="sm" variant="outline" onClick={() => setTemplateConfirm(true)}>
            <FileDown className="w-4 h-4 mr-1" /> Carica Template
          </Button>
        )}
        <Button size="sm" variant="outline" onClick={() => setImportPdfOpen(true)}>
          <FileText className="w-4 h-4 mr-1" /> Importa da PDF
        </Button>
        {specs.length > 0 && (
          <>
            <Button size="sm" variant="outline" onClick={() => generateModelSpecsPdf({
              brand: modelBrand || "",
              model: modelName || "",
              fullName: modelFullName,
              category: modelCategory,
              specs,
            })}>
              <Download className="w-4 h-4 mr-1" /> Esporta PDF
            </Button>
            <Button size="sm" variant="outline" onClick={() => setHistoryOpen(true)}>
              <History className="w-4 h-4 mr-1" /> Storico
            </Button>
          </>
        )}
        <Badge variant="secondary" className="ml-auto">
          {specs.length} specifiche
        </Badge>
      </div>

      {/* Quote Description */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-semibold flex items-center gap-2">
            <FileText className="w-4 h-4" />
            Descrizione Sintetica per Preventivi
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <Textarea
            placeholder="Inserisci una descrizione sintetica del modello da utilizzare nei preventivi (es. 'Multifunzione A4 b/n, 40 ppm, duplex, rete, ADF 100ff')..."
            value={quoteDesc}
            onChange={(e) => setQuoteDesc(e.target.value)}
            rows={3}
            className="text-sm"
          />
          <div className="flex justify-between items-center">
            <Button size="sm" variant="outline" onClick={generateQuoteDescription} disabled={generatingDesc || specs.length === 0}>
              {generatingDesc ? <Loader2 className="w-4 h-4 mr-1 animate-spin" /> : <Sparkles className="w-4 h-4 mr-1" />}
              {generatingDesc ? "Generazione..." : "Genera da Scheda Tecnica"}
            </Button>
            {descChanged && (
              <Button size="sm" onClick={saveQuoteDescription} disabled={savingDesc}>
                {savingDesc ? <Loader2 className="w-4 h-4 mr-1 animate-spin" /> : <Save className="w-4 h-4 mr-1" />}
                Salva Descrizione
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Auto-generated Specs Summary */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-semibold flex items-center gap-2">
            <Sparkles className="w-4 h-4" />
            Sintesi Scheda Tecnica per Preventivi
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <Textarea
            placeholder="Sintesi auto-generata dalle specifiche tecniche del modello..."
            value={specsSummary}
            onChange={(e) => setSpecsSummary(e.target.value)}
            rows={4}
            className="text-sm"
          />
          <div className="flex justify-between items-center">
            <Button size="sm" variant="outline" onClick={generateSpecsSummary} disabled={generatingSummary || specs.length === 0}>
              {generatingSummary ? <Loader2 className="w-4 h-4 mr-1 animate-spin" /> : <Sparkles className="w-4 h-4 mr-1" />}
              {generatingSummary ? "Generazione..." : "Genera da Scheda Tecnica"}
            </Button>
            {summaryChanged && (
              <Button size="sm" onClick={() => saveSpecsSummary()} disabled={savingSummary}>
                {savingSummary ? <Loader2 className="w-4 h-4 mr-1 animate-spin" /> : <Save className="w-4 h-4 mr-1" />}
                Salva Sintesi
              </Button>
            )}
          </div>
          {specs.length === 0 && (
            <p className="text-xs text-muted-foreground">Aggiungi specifiche tecniche per poter generare la sintesi automatica.</p>
          )}
        </CardContent>
      </Card>

      {specs.length === 0 && (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-16 text-center">
            <ClipboardList className="w-12 h-12 text-muted-foreground mb-4" />
            <h3 className="text-lg font-semibold mb-1">Nessuna caratteristica</h3>
            <p className="text-muted-foreground text-sm mb-4 max-w-md">
              Aggiungi le specifiche tecniche del modello oppure carica un
              template precompilato.
            </p>
            <div className="flex gap-2">
              <Button size="sm" onClick={() => setAddOpen(true)}>
                <Plus className="w-4 h-4 mr-1" /> Aggiungi
              </Button>
              {template && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setTemplateConfirm(true)}
                >
                  <FileDown className="w-4 h-4 mr-1" /> Template
                </Button>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Accordion groups */}
      {specs.length > 0 && (
        <Accordion
          type="multiple"
          defaultValue={groupNames}
          className="space-y-2"
        >
          {groupNames.map((group) => (
            <AccordionItem
              key={group}
              value={group}
              className="border rounded-lg overflow-hidden"
            >
              <AccordionTrigger className="px-4 py-3 hover:no-underline bg-muted/30">
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-sm">{group}</span>
                  <Badge variant="outline" className="text-xs">
                    {grouped.get(group)?.length || 0}
                  </Badge>
                </div>
              </AccordionTrigger>
              <AccordionContent className="px-0 pb-0">
                <div className="divide-y">
                  {grouped.get(group)?.map((spec) => (
                    <div
                      key={spec.id}
                      className="flex items-center gap-2 px-4 py-2.5 hover:bg-muted/20 transition-colors group/row"
                    >
                      {editingId === spec.id ? (
                        <>
                          <Input
                            value={editKey}
                            onChange={(e) => setEditKey(e.target.value)}
                            className="h-8 w-1/3 text-sm"
                          />
                          <Input
                            value={editValue}
                            onChange={(e) => setEditValue(e.target.value)}
                            className="h-8 flex-1 text-sm"
                            onKeyDown={(e) => e.key === "Enter" && saveEdit()}
                          />
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7"
                            onClick={saveEdit}
                            disabled={updateSpec.isPending}
                          >
                            {updateSpec.isPending ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <Check className="w-3.5 h-3.5 text-green-600" />
                            )}
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7"
                            onClick={() => setEditingId(null)}
                          >
                            <X className="w-3.5 h-3.5 text-destructive" />
                          </Button>
                        </>
                      ) : (
                        <>
                          <span className="text-sm text-muted-foreground w-1/3 truncate">
                            {spec.spec_key}
                          </span>
                          <span className="text-sm font-medium flex-1 truncate">
                            {spec.spec_value || (
                              <span className="text-muted-foreground/50 italic">
                                Da compilare
                              </span>
                            )}
                          </span>
                          <div className="flex gap-0.5 opacity-0 group-hover/row:opacity-100 transition-opacity">
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-7 w-7"
                              onClick={() => startEdit(spec)}
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-7 w-7"
                              onClick={() => setDeleteId(spec.id)}
                            >
                              <Trash2 className="w-3.5 h-3.5 text-destructive" />
                            </Button>
                          </div>
                        </>
                      )}
                    </div>
                  ))}
                </div>
              </AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      )}

      {/* Add Dialog */}
      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Aggiungi Specifica</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <label className="text-sm font-medium mb-1.5 block">Gruppo</label>
              <Select value={addGroup} onValueChange={setAddGroup}>
                <SelectTrigger>
                  <SelectValue placeholder="Seleziona gruppo..." />
                </SelectTrigger>
                <SelectContent>
                  {existingGroups.map((g) => (
                    <SelectItem key={g} value={g}>
                      {g}
                    </SelectItem>
                  ))}
                  <SelectItem value="__custom">+ Nuovo gruppo...</SelectItem>
                </SelectContent>
              </Select>
              {addGroup === "__custom" && (
                <Input
                  placeholder="Nome del nuovo gruppo"
                  value={customGroup}
                  onChange={(e) => setCustomGroup(e.target.value)}
                  className="mt-2"
                />
              )}
            </div>
            <div>
              <label className="text-sm font-medium mb-1.5 block">Campo</label>
              <Input
                placeholder="es. Pollici, Modello CPU..."
                value={addKey}
                onChange={(e) => setAddKey(e.target.value)}
              />
            </div>
            <div>
              <label className="text-sm font-medium mb-1.5 block">Valore</label>
              <Input
                placeholder="es. 23.8&quot;, Intel Core i5..."
                value={addValue}
                onChange={(e) => setAddValue(e.target.value)}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAddOpen(false)}>
              Annulla
            </Button>
            <Button onClick={handleAdd} disabled={createSpec.isPending}>
              {createSpec.isPending && (
                <Loader2 className="w-4 h-4 mr-1 animate-spin" />
              )}
              Aggiungi
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete confirm */}
      <AlertDialog open={!!deleteId} onOpenChange={() => setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Eliminare la specifica?</AlertDialogTitle>
            <AlertDialogDescription>
              Questa azione non può essere annullata.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annulla</AlertDialogCancel>
            <AlertDialogAction onClick={confirmDelete}>Elimina</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Template confirm */}
      <AlertDialog
        open={templateConfirm}
        onOpenChange={setTemplateConfirm}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Caricare il template?</AlertDialogTitle>
            <AlertDialogDescription>
              Verranno aggiunti i campi suggeriti per la categoria "
              {modelCategory}" (vuoti, pronti da compilare). Le specifiche
              già esistenti non saranno modificate.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annulla</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleLoadTemplate}
              disabled={bulkCreate.isPending}
            >
              {bulkCreate.isPending && (
                <Loader2 className="w-4 h-4 mr-1 animate-spin" />
              )}
              Carica Template
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* History Dialog */}
      <ModelSpecsHistoryDialog modelId={modelId} open={historyOpen} onOpenChange={setHistoryOpen} />

      {/* Import from PDF Dialog */}
      <ImportSpecsFromPdfDialog open={importPdfOpen} onOpenChange={setImportPdfOpen} modelId={modelId} companyId={companyId} />
    </div>
  );
}
