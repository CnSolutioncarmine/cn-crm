import { useState, useEffect, useCallback } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { Switch } from "@/components/ui/switch";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import { ArrowLeft, Save, Send, FileDown, CheckCircle2, AlertCircle } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useCompanyContext } from "@/contexts/CompanyContext";
import { usePdfVisualTemplate } from "../hooks/usePdfVisualTemplates";
import type { FieldConfig } from "../types/fieldTypes";
import { evaluateCondition, evaluateFormula, validateField } from "../types/fieldTypes";
import { PdfSignatureDialog } from "./PdfSignatureDialog";

export function PdfCompilationView() {
  const { templateId, compilationId } = useParams<{ templateId: string; compilationId?: string }>();
  const navigate = useNavigate();
  const { currentCompany } = useCompanyContext();
  const { data: template } = usePdfVisualTemplate(templateId || null);

  const [fieldValues, setFieldValues] = useState<Record<string, string>>({});
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [fieldConfigs, setFieldConfigs] = useState<FieldConfig[]>([]);
  const [hiddenFields, setHiddenFields] = useState<Set<string>>(new Set());
  const [requiredOverrides, setRequiredOverrides] = useState<Record<string, boolean>>({});
  const [isSaving, setIsSaving] = useState(false);
  const [showSignature, setShowSignature] = useState(false);
  const [status, setStatus] = useState<string>("draft");

  // Extract field configs from template pages
  useEffect(() => {
    if (!template?.pages) return;
    const configs: FieldConfig[] = [];
    for (const page of template.pages as any[]) {
      for (const el of page.elements || []) {
        if (el.__fieldConfig) {
          configs.push(el.__fieldConfig);
        }
      }
      // Also extract from canvasData objects
      if (page.canvasData?.objects) {
        for (const obj of page.canvasData.objects) {
          if (obj.__fieldConfig) {
            configs.push(obj.__fieldConfig);
          }
        }
      }
    }
    setFieldConfigs(configs);
    // Set default values
    const defaults: Record<string, string> = {};
    configs.forEach((c) => {
      if (c.defaultValue) defaults[c.fieldName] = c.defaultValue;
    });
    setFieldValues((prev) => ({ ...defaults, ...prev }));
  }, [template]);

  // Load existing compilation
  useEffect(() => {
    if (!compilationId) return;
    supabase
      .from("pdf_template_compilations")
      .select("*")
      .eq("id", compilationId)
      .single()
      .then(({ data }) => {
        if (data) {
          setFieldValues((data.field_values as Record<string, string>) || {});
          setStatus(data.status);
        }
      });
  }, [compilationId]);

  // Evaluate conditions whenever values change
  useEffect(() => {
    const hidden = new Set<string>();
    const reqOverrides: Record<string, boolean> = {};
    
    fieldConfigs.forEach((config) => {
      config.conditions.forEach((cond) => {
        const met = evaluateCondition(cond, fieldValues);
        if (met) {
          switch (cond.action) {
            case "hide": hidden.add(config.fieldName); break;
            case "show": hidden.delete(config.fieldName); break;
            case "require": reqOverrides[config.fieldName] = true; break;
            case "unrequire": reqOverrides[config.fieldName] = false; break;
            case "set_value":
              if (cond.actionValue) {
                setFieldValues((prev) => ({ ...prev, [config.fieldName]: cond.actionValue! }));
              }
              break;
          }
        }
      });

      // Evaluate formulas
      if (config.formula?.expression) {
        const result = evaluateFormula(config.formula, fieldValues);
        setFieldValues((prev) => {
          if (prev[config.fieldName] !== result) {
            return { ...prev, [config.fieldName]: result };
          }
          return prev;
        });
      }

      // Evaluate concatenations
      if (config.concatenation?.fields?.length) {
        const result = config.concatenation.fields
          .map((f) => fieldValues[f] || "")
          .filter(Boolean)
          .join(config.concatenation.separator || " ");
        setFieldValues((prev) => {
          if (prev[config.fieldName] !== result) {
            return { ...prev, [config.fieldName]: result };
          }
          return prev;
        });
      }
    });

    setHiddenFields(hidden);
    setRequiredOverrides(reqOverrides);
  }, [fieldValues, fieldConfigs]);

  const updateFieldValue = (fieldName: string, value: string) => {
    setFieldValues((prev) => ({ ...prev, [fieldName]: value }));
    // Clear error on change
    setFieldErrors((prev) => {
      const next = { ...prev };
      delete next[fieldName];
      return next;
    });
  };

  const validateAll = (): boolean => {
    const errors: Record<string, string> = {};
    fieldConfigs.forEach((config) => {
      if (hiddenFields.has(config.fieldName)) return;
      const isRequired = requiredOverrides[config.fieldName] ?? config.required;
      const value = fieldValues[config.fieldName] || "";
      
      if (isRequired && (!value || !value.trim())) {
        errors[config.fieldName] = "Campo obbligatorio";
        return;
      }
      const error = validateField(value, config);
      if (error) errors[config.fieldName] = error;
    });
    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSave = async (newStatus?: string) => {
    setIsSaving(true);
    try {
      const payload = {
        template_id: templateId!,
        company_id: currentCompany?.id,
        field_values: fieldValues,
        status: newStatus || status,
      };

      if (compilationId) {
        await supabase.from("pdf_template_compilations")
          .update(payload).eq("id", compilationId);
      } else {
        const { data } = await supabase.from("pdf_template_compilations")
          .insert(payload).select().single();
        if (data) {
          navigate(`/impostazioni/editor-pdf/${templateId}/compila/${data.id}`, { replace: true });
        }
      }
      toast.success("Salvato");
    } catch {
      toast.error("Errore nel salvataggio");
    } finally {
      setIsSaving(false);
    }
  };

  const handleSubmit = () => {
    if (!validateAll()) {
      toast.error("Correggi gli errori nei campi");
      return;
    }
    handleSave("completed");
  };

  const renderField = (config: FieldConfig) => {
    if (hiddenFields.has(config.fieldName)) return null;
    const value = fieldValues[config.fieldName] || "";
    const error = fieldErrors[config.fieldName];
    const isRequired = requiredOverrides[config.fieldName] ?? config.required;
    const isFormula = !!config.formula?.expression;
    const isConcat = !!(config.concatenation?.fields?.length);
    const isReadonly = config.readonly || isFormula || isConcat;

    return (
      <div key={config.fieldName} className="space-y-1">
        <div className="flex items-center gap-1">
          <Label className="text-xs">
            {config.label}
            {isRequired && <span className="text-destructive ml-0.5">*</span>}
          </Label>
          {isFormula && <Badge variant="outline" className="text-[8px] h-4">Formula</Badge>}
          {isConcat && <Badge variant="outline" className="text-[8px] h-4">Concat</Badge>}
        </div>

        {config.dataType === "textarea" ? (
          <Textarea className="text-xs min-h-[60px]" value={value}
            onChange={(e) => updateFieldValue(config.fieldName, e.target.value)}
            placeholder={config.placeholder} readOnly={isReadonly} />
        ) : config.dataType === "boolean" ? (
          <Switch checked={value === "true"}
            onCheckedChange={(v) => updateFieldValue(config.fieldName, String(v))}
            disabled={isReadonly} />
        ) : config.dataType === "select" ? (
          <Select value={value} onValueChange={(v) => updateFieldValue(config.fieldName, v)}
            disabled={isReadonly}>
            <SelectTrigger className="h-8 text-xs"><SelectValue placeholder={config.placeholder} /></SelectTrigger>
            <SelectContent>
              {(config.selectOptions || []).map((opt) => (
                <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        ) : (
          <Input
            className="h-8 text-xs"
            type={config.dataType === "number" || config.dataType === "currency" ? "number" : 
                  config.dataType === "date" ? "date" : 
                  config.dataType === "time" ? "time" : 
                  config.dataType === "email" ? "email" : "text"}
            value={value}
            onChange={(e) => updateFieldValue(config.fieldName, e.target.value)}
            placeholder={config.placeholder || config.inputMask?.placeholder}
            readOnly={isReadonly}
          />
        )}

        {error && (
          <p className="text-[10px] text-destructive flex items-center gap-1">
            <AlertCircle className="h-3 w-3" />{error}
          </p>
        )}
      </div>
    );
  };

  if (!template) return null;

  return (
    <div className="flex flex-col h-full bg-background">
      <div className="flex items-center gap-3 px-4 py-3 border-b">
        <Button variant="ghost" size="icon" className="h-8 w-8"
          onClick={() => navigate(`/impostazioni/editor-pdf`)}>
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <div className="flex-1">
          <h2 className="font-semibold text-sm">Compila: {template.name}</h2>
          <Badge variant={status === "completed" ? "default" : "secondary"} className="text-[10px]">
            {status === "draft" ? "Bozza" : status === "completed" ? "Completato" : status}
          </Badge>
        </div>
        <Button variant="outline" size="sm" onClick={() => handleSave()} disabled={isSaving}>
          <Save className="h-3.5 w-3.5 mr-1" />Salva bozza
        </Button>
        <Button variant="outline" size="sm" onClick={() => setShowSignature(true)}>
          <Send className="h-3.5 w-3.5 mr-1" />Firma
        </Button>
        <Button size="sm" onClick={handleSubmit}>
          <CheckCircle2 className="h-3.5 w-3.5 mr-1" />Completa
        </Button>
      </div>

      <div className="flex flex-1 min-h-0">
        <ScrollArea className="flex-1 p-6">
          <div className="max-w-2xl mx-auto space-y-4">
            {fieldConfigs.map(renderField)}
            {fieldConfigs.length === 0 && (
              <Card>
                <CardContent className="p-8 text-center">
                  <p className="text-muted-foreground">
                    Questo template non ha campi compilabili. Aggiungili dall'editor visuale.
                  </p>
                </CardContent>
              </Card>
            )}
          </div>
        </ScrollArea>
      </div>

      {showSignature && compilationId && (
        <PdfSignatureDialog
          compilationId={compilationId}
          companyId={currentCompany?.id || ""}
          open={showSignature}
          onClose={() => setShowSignature(false)}
        />
      )}
    </div>
  );
}
