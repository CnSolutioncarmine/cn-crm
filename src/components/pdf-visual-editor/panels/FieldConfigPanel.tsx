import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Plus, Trash2, Settings2, Shield, Calculator, Link } from "lucide-react";
import { FieldConditionsPanel } from "./FieldConditionsPanel";
import type {
  FieldConfig, FieldDataType, FieldValidation, FieldFormula, InputMask, INPUT_MASKS,
} from "../types/fieldTypes";

const DATA_TYPES: { value: FieldDataType; label: string }[] = [
  { value: "text", label: "Testo" },
  { value: "number", label: "Numero" },
  { value: "date", label: "Data" },
  { value: "time", label: "Ora" },
  { value: "email", label: "Email" },
  { value: "phone", label: "Telefono" },
  { value: "currency", label: "Importo €" },
  { value: "percentage", label: "Percentuale" },
  { value: "boolean", label: "Sì/No" },
  { value: "select", label: "Selezione" },
  { value: "textarea", label: "Testo lungo" },
];

const MASK_TYPES = [
  { value: "none", label: "Nessuna" },
  { value: "phone", label: "Telefono" },
  { value: "fiscal_code", label: "Codice Fiscale" },
  { value: "vat", label: "Partita IVA" },
  { value: "iban", label: "IBAN" },
  { value: "date", label: "Data GG/MM/AAAA" },
  { value: "time", label: "Ora HH:MM" },
  { value: "currency", label: "Valuta" },
  { value: "custom", label: "Personalizzata" },
];

interface FieldConfigPanelProps {
  config: FieldConfig;
  availableFields: string[];
  onChange: (config: FieldConfig) => void;
}

export function FieldConfigPanel({ config, availableFields, onChange }: FieldConfigPanelProps) {
  const update = (updates: Partial<FieldConfig>) => {
    onChange({ ...config, ...updates });
  };

  const addValidation = () => {
    update({
      validations: [
        ...config.validations,
        { type: "required", value: "", message: "Campo obbligatorio" },
      ],
    });
  };

  const updateValidation = (index: number, v: Partial<FieldValidation>) => {
    const newValidations = [...config.validations];
    newValidations[index] = { ...newValidations[index], ...v };
    update({ validations: newValidations });
  };

  const removeValidation = (index: number) => {
    update({ validations: config.validations.filter((_, i) => i !== index) });
  };

  return (
    <Tabs defaultValue="general" className="w-full">
      <TabsList className="w-full h-8 grid grid-cols-4">
        <TabsTrigger value="general" className="text-[10px] h-7">
          <Settings2 className="h-3 w-3 mr-1" />
          Base
        </TabsTrigger>
        <TabsTrigger value="validation" className="text-[10px] h-7">
          <Shield className="h-3 w-3 mr-1" />
          Valid.
        </TabsTrigger>
        <TabsTrigger value="logic" className="text-[10px] h-7">
          <Calculator className="h-3 w-3 mr-1" />
          Logica
        </TabsTrigger>
        <TabsTrigger value="formula" className="text-[10px] h-7">
          <Link className="h-3 w-3 mr-1" />
          Formula
        </TabsTrigger>
      </TabsList>

      {/* General tab */}
      <TabsContent value="general" className="space-y-3 mt-3">
        <div>
          <Label className="text-[10px]">Nome campo</Label>
          <Input className="h-7 text-xs mt-1" value={config.fieldName}
            onChange={(e) => update({ fieldName: e.target.value })} />
        </div>
        <div>
          <Label className="text-[10px]">Etichetta</Label>
          <Input className="h-7 text-xs mt-1" value={config.label}
            onChange={(e) => update({ label: e.target.value })} />
        </div>
        <div>
          <Label className="text-[10px]">Tipo dato</Label>
          <Select value={config.dataType} onValueChange={(v) => update({ dataType: v as FieldDataType })}>
            <SelectTrigger className="h-7 text-xs mt-1"><SelectValue /></SelectTrigger>
            <SelectContent>
              {DATA_TYPES.map((t) => (
                <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div>
          <Label className="text-[10px]">Placeholder</Label>
          <Input className="h-7 text-xs mt-1" value={config.placeholder || ""}
            onChange={(e) => update({ placeholder: e.target.value })} />
        </div>
        <div>
          <Label className="text-[10px]">Valore predefinito</Label>
          <Input className="h-7 text-xs mt-1" value={config.defaultValue || ""}
            onChange={(e) => update({ defaultValue: e.target.value })} />
        </div>
        <div className="flex items-center justify-between">
          <Label className="text-[10px]">Obbligatorio</Label>
          <Switch checked={config.required} onCheckedChange={(v) => update({ required: v })} />
        </div>
        <div className="flex items-center justify-between">
          <Label className="text-[10px]">Solo lettura</Label>
          <Switch checked={config.readonly} onCheckedChange={(v) => update({ readonly: v })} />
        </div>

        {/* Select options */}
        {config.dataType === "select" && (
          <>
            <Separator />
            <div>
              <div className="flex items-center justify-between mb-2">
                <Label className="text-[10px]">Opzioni</Label>
                <Button variant="outline" size="sm" className="h-6 text-[10px]"
                  onClick={() => update({
                    selectOptions: [...(config.selectOptions || []), { label: "", value: "" }]
                  })}>
                  <Plus className="h-2.5 w-2.5 mr-1" />Aggiungi
                </Button>
              </div>
              {(config.selectOptions || []).map((opt, i) => (
                <div key={i} className="flex items-center gap-1 mb-1">
                  <Input className="h-6 text-[10px] flex-1" placeholder="Label" value={opt.label}
                    onChange={(e) => {
                      const opts = [...(config.selectOptions || [])];
                      opts[i] = { ...opts[i], label: e.target.value, value: e.target.value };
                      update({ selectOptions: opts });
                    }} />
                  <Button variant="ghost" size="icon" className="h-5 w-5"
                    onClick={() => update({
                      selectOptions: (config.selectOptions || []).filter((_, idx) => idx !== i)
                    })}>
                    <Trash2 className="h-2.5 w-2.5 text-destructive" />
                  </Button>
                </div>
              ))}
            </div>
          </>
        )}

        {/* Input Mask */}
        <Separator />
        <div>
          <Label className="text-[10px]">Maschera di input</Label>
          <Select
            value={config.inputMask?.type || "none"}
            onValueChange={(v) => update({
              inputMask: v === "none" ? undefined : { type: v as any }
            })}
          >
            <SelectTrigger className="h-7 text-xs mt-1"><SelectValue /></SelectTrigger>
            <SelectContent>
              {MASK_TYPES.map((m) => (
                <SelectItem key={m.value} value={m.value}>{m.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          {config.inputMask?.type === "custom" && (
            <Input className="h-7 text-xs mt-1" placeholder="Pattern regex..."
              value={config.inputMask?.pattern || ""}
              onChange={(e) => update({ inputMask: { ...config.inputMask!, pattern: e.target.value } })} />
          )}
        </div>

        {/* CRM Variable */}
        <div>
          <Label className="text-[10px]">Variabile CRM collegata</Label>
          <Input className="h-7 text-xs mt-1" placeholder="es. cliente_nome"
            value={config.crmVariable || ""}
            onChange={(e) => update({ crmVariable: e.target.value })} />
        </div>
      </TabsContent>

      {/* Validation tab */}
      <TabsContent value="validation" className="space-y-3 mt-3">
        <div className="flex items-center justify-between">
          <Label className="text-xs font-semibold">Regole di validazione</Label>
          <Button variant="outline" size="sm" className="h-7 text-xs" onClick={addValidation}>
            <Plus className="h-3 w-3 mr-1" />Aggiungi
          </Button>
        </div>
        {config.validations.length === 0 ? (
          <p className="text-[10px] text-muted-foreground italic">Nessuna regola di validazione</p>
        ) : (
          config.validations.map((v, i) => (
            <div key={i} className="space-y-1 p-2 border rounded">
              <div className="flex items-center justify-between">
                <Select value={v.type} onValueChange={(val) => updateValidation(i, { type: val as any })}>
                  <SelectTrigger className="h-6 text-[10px] flex-1"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="required">Obbligatorio</SelectItem>
                    <SelectItem value="min_length">Lunghezza min</SelectItem>
                    <SelectItem value="max_length">Lunghezza max</SelectItem>
                    <SelectItem value="min_value">Valore minimo</SelectItem>
                    <SelectItem value="max_value">Valore massimo</SelectItem>
                    <SelectItem value="regex">Pattern regex</SelectItem>
                  </SelectContent>
                </Select>
                <Button variant="ghost" size="icon" className="h-5 w-5 ml-1"
                  onClick={() => removeValidation(i)}>
                  <Trash2 className="h-3 w-3 text-destructive" />
                </Button>
              </div>
              {v.type !== "required" && (
                <Input className="h-6 text-[10px]" placeholder="Valore..." value={v.value}
                  onChange={(e) => updateValidation(i, { value: e.target.value })} />
              )}
              <Input className="h-6 text-[10px]" placeholder="Messaggio errore"
                value={v.message} onChange={(e) => updateValidation(i, { message: e.target.value })} />
            </div>
          ))
        )}
      </TabsContent>

      {/* Logic tab */}
      <TabsContent value="logic" className="mt-3">
        <FieldConditionsPanel
          conditions={config.conditions}
          availableFields={availableFields}
          onChange={(conditions) => update({ conditions })}
        />
      </TabsContent>

      {/* Formula tab */}
      <TabsContent value="formula" className="space-y-3 mt-3">
        <div>
          <Label className="text-[10px] font-semibold">Formula di calcolo</Label>
          <p className="text-[9px] text-muted-foreground mb-2">
            Usa {"{nome_campo}"} per riferimento. Es: {"{prezzo}"} * {"{quantita}"}
          </p>
          <Textarea
            className="text-xs min-h-[60px]"
            placeholder="{prezzo} * {quantita} * (1 + {iva} / 100)"
            value={config.formula?.expression || ""}
            onChange={(e) => update({
              formula: {
                expression: e.target.value,
                resultType: config.formula?.resultType || "number",
                format: config.formula?.format,
              }
            })}
          />
          {config.formula?.expression && (
            <Select
              value={config.formula.resultType}
              onValueChange={(v) => update({
                formula: { ...config.formula!, resultType: v as FieldDataType }
              })}
            >
              <SelectTrigger className="h-7 text-xs mt-1"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="number">Numero</SelectItem>
                <SelectItem value="currency">Valuta €</SelectItem>
                <SelectItem value="percentage">Percentuale</SelectItem>
                <SelectItem value="text">Testo</SelectItem>
              </SelectContent>
            </Select>
          )}
        </div>

        <Separator />

        {/* Concatenation */}
        <div>
          <Label className="text-[10px] font-semibold">Concatenazione campi</Label>
          <p className="text-[9px] text-muted-foreground mb-2">
            Unisci più campi in uno solo
          </p>
          <div className="flex items-center gap-1 mb-1">
            <Label className="text-[10px] w-16">Separatore</Label>
            <Input className="h-6 text-[10px]" placeholder=" - "
              value={config.concatenation?.separator || ""}
              onChange={(e) => update({
                concatenation: {
                  fields: config.concatenation?.fields || [],
                  separator: e.target.value,
                }
              })} />
          </div>
          <div className="flex items-center justify-between mb-1">
            <Label className="text-[10px]">Campi da unire</Label>
            <Button variant="outline" size="sm" className="h-5 text-[9px]"
              onClick={() => update({
                concatenation: {
                  fields: [...(config.concatenation?.fields || []), ""],
                  separator: config.concatenation?.separator || " ",
                }
              })}>
              <Plus className="h-2.5 w-2.5" />
            </Button>
          </div>
          {(config.concatenation?.fields || []).map((f, i) => (
            <div key={i} className="flex items-center gap-1 mb-1">
              <Select value={f} onValueChange={(v) => {
                const fields = [...(config.concatenation?.fields || [])];
                fields[i] = v;
                update({ concatenation: { ...config.concatenation!, fields } });
              }}>
                <SelectTrigger className="h-6 text-[10px] flex-1"><SelectValue placeholder="Campo..." /></SelectTrigger>
                <SelectContent>
                  {availableFields.map((af) => (
                    <SelectItem key={af} value={af}>{af}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button variant="ghost" size="icon" className="h-5 w-5"
                onClick={() => {
                  const fields = (config.concatenation?.fields || []).filter((_, idx) => idx !== i);
                  update({ concatenation: { ...config.concatenation!, fields } });
                }}>
                <Trash2 className="h-2.5 w-2.5 text-destructive" />
              </Button>
            </div>
          ))}
        </div>
      </TabsContent>
    </Tabs>
  );
}
