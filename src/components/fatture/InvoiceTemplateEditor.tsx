import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  ArrowLeft,
  Save,
  Palette,
  Type,
  LayoutTemplate,
  Eye,
  EyeOff,
  FileText,
  Settings,
} from "lucide-react";
import {
  InvoiceTemplate,
  useCreateInvoiceTemplate,
  useUpdateInvoiceTemplate,
} from "@/hooks/useInvoiceTemplates";

interface InvoiceTemplateEditorProps {
  template?: InvoiceTemplate | null;
  onBack: () => void;
}

const defaultTemplate: Partial<InvoiceTemplate> = {
  name: "Nuovo Template",
  description: "",
  template_type: "pdf",
  is_default: false,
  is_active: true,
  layout_style: "modern",
  header_bg_color: "#0f172a",
  header_text_color: "#ffffff",
  header_accent_color: "#eab308",
  primary_color: "#1e40af",
  secondary_color: "#64748b",
  text_color: "#1e293b",
  background_color: "#ffffff",
  table_header_color: "#0f172a",
  table_stripe_color: "#f1f5f9",
  font_family: "helvetica",
  title_font_size: 24,
  body_font_size: 9,
  show_vat_number: true,
  show_fiscal_code: true,
  show_sdi: true,
  show_pec: true,
  show_payment_terms: true,
  show_due_date: true,
  show_period_reference: true,
  show_notes: true,
  show_footer: true,
  show_company_logo: true,
  logo_position: "left",
  logo_size: "medium",
  header_text: "",
  footer_text: "",
  terms_and_conditions: "",
  payment_instructions: "",
};

export function InvoiceTemplateEditor({ template, onBack }: InvoiceTemplateEditorProps) {
  const [formData, setFormData] = useState<Partial<InvoiceTemplate>>(defaultTemplate);
  const createTemplate = useCreateInvoiceTemplate();
  const updateTemplate = useUpdateInvoiceTemplate();
  const isEditing = !!template;

  useEffect(() => {
    if (template) {
      setFormData(template);
    } else {
      setFormData(defaultTemplate);
    }
  }, [template]);

  const handleChange = (field: keyof InvoiceTemplate, value: unknown) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  const handleSave = () => {
    if (!formData.name) {
      return;
    }
    if (isEditing && template) {
      updateTemplate.mutate({ id: template.id, ...formData }, { onSuccess: onBack });
    } else {
      createTemplate.mutate({ ...formData, name: formData.name }, { onSuccess: onBack });
    }
  };

  const ColorInput = ({ 
    label, 
    field, 
    value 
  }: { 
    label: string; 
    field: keyof InvoiceTemplate; 
    value: string;
  }) => (
    <div className="space-y-2">
      <Label className="text-sm">{label}</Label>
      <div className="flex gap-2">
        <Input
          type="color"
          value={value}
          onChange={(e) => handleChange(field, e.target.value)}
          className="w-12 h-10 p-1 cursor-pointer"
        />
        <Input
          type="text"
          value={value}
          onChange={(e) => handleChange(field, e.target.value)}
          className="flex-1 font-mono text-sm"
          placeholder="#000000"
        />
      </div>
    </div>
  );

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="sm" onClick={onBack}>
            <ArrowLeft className="h-4 w-4 mr-2" />
            Indietro
          </Button>
          <div>
            <h2 className="text-xl font-semibold">
              {isEditing ? "Modifica Template" : "Nuovo Template"}
            </h2>
            <p className="text-sm text-muted-foreground">
              Personalizza l'aspetto delle tue fatture
            </p>
          </div>
        </div>
        <Button onClick={handleSave} disabled={createTemplate.isPending || updateTemplate.isPending}>
          <Save className="h-4 w-4 mr-2" />
          {isEditing ? "Salva Modifiche" : "Crea Template"}
        </Button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Editor Panel */}
        <div className="lg:col-span-2">
          <Card>
            <Tabs defaultValue="general">
              <CardHeader className="pb-0">
                <TabsList className="w-full justify-start">
                  <TabsTrigger value="general">
                    <Settings className="h-4 w-4 mr-2" />
                    Generale
                  </TabsTrigger>
                  <TabsTrigger value="colors">
                    <Palette className="h-4 w-4 mr-2" />
                    Colori
                  </TabsTrigger>
                  <TabsTrigger value="typography">
                    <Type className="h-4 w-4 mr-2" />
                    Tipografia
                  </TabsTrigger>
                  <TabsTrigger value="visibility">
                    <Eye className="h-4 w-4 mr-2" />
                    Visibilità
                  </TabsTrigger>
                  <TabsTrigger value="content">
                    <FileText className="h-4 w-4 mr-2" />
                    Contenuti
                  </TabsTrigger>
                </TabsList>
              </CardHeader>

              <CardContent className="pt-6">
                <TabsContent value="general" className="space-y-6 m-0">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label>Nome Template</Label>
                      <Input
                        value={formData.name || ""}
                        onChange={(e) => handleChange("name", e.target.value)}
                        placeholder="Es. Template Moderno"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Stile Layout</Label>
                      <Select
                        value={formData.layout_style || "modern"}
                        onValueChange={(v) => handleChange("layout_style", v)}
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="modern">Moderno</SelectItem>
                          <SelectItem value="classic">Classico</SelectItem>
                          <SelectItem value="minimal">Minimal</SelectItem>
                          <SelectItem value="corporate">Corporate</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                  
                  <div className="space-y-2">
                    <Label>Descrizione</Label>
                    <Textarea
                      value={formData.description || ""}
                      onChange={(e) => handleChange("description", e.target.value)}
                      placeholder="Descrizione opzionale del template..."
                      rows={2}
                    />
                  </div>

                  <Separator />

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div className="flex items-center justify-between p-3 border rounded-lg">
                      <div>
                        <Label>Template Default</Label>
                        <p className="text-xs text-muted-foreground">Usa per nuove fatture</p>
                      </div>
                      <Switch
                        checked={formData.is_default || false}
                        onCheckedChange={(v) => handleChange("is_default", v)}
                      />
                    </div>
                    <div className="flex items-center justify-between p-3 border rounded-lg">
                      <div>
                        <Label>Attivo</Label>
                        <p className="text-xs text-muted-foreground">Template utilizzabile</p>
                      </div>
                      <Switch
                        checked={formData.is_active !== false}
                        onCheckedChange={(v) => handleChange("is_active", v)}
                      />
                    </div>
                    <div className="flex items-center justify-between p-3 border rounded-lg">
                      <div>
                        <Label>Mostra Logo</Label>
                        <p className="text-xs text-muted-foreground">Logo aziendale</p>
                      </div>
                      <Switch
                        checked={formData.show_company_logo !== false}
                        onCheckedChange={(v) => handleChange("show_company_logo", v)}
                      />
                    </div>
                  </div>
                </TabsContent>

                <TabsContent value="colors" className="space-y-6 m-0">
                  <div>
                    <h4 className="font-medium mb-4">Header</h4>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      <ColorInput 
                        label="Sfondo Header" 
                        field="header_bg_color" 
                        value={formData.header_bg_color || "#0f172a"} 
                      />
                      <ColorInput 
                        label="Testo Header" 
                        field="header_text_color" 
                        value={formData.header_text_color || "#ffffff"} 
                      />
                      <ColorInput 
                        label="Accento" 
                        field="header_accent_color" 
                        value={formData.header_accent_color || "#eab308"} 
                      />
                    </div>
                  </div>

                  <Separator />

                  <div>
                    <h4 className="font-medium mb-4">Corpo Documento</h4>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      <ColorInput 
                        label="Colore Primario" 
                        field="primary_color" 
                        value={formData.primary_color || "#1e40af"} 
                      />
                      <ColorInput 
                        label="Colore Secondario" 
                        field="secondary_color" 
                        value={formData.secondary_color || "#64748b"} 
                      />
                      <ColorInput 
                        label="Colore Testo" 
                        field="text_color" 
                        value={formData.text_color || "#1e293b"} 
                      />
                    </div>
                  </div>

                  <Separator />

                  <div>
                    <h4 className="font-medium mb-4">Tabella</h4>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <ColorInput 
                        label="Header Tabella" 
                        field="table_header_color" 
                        value={formData.table_header_color || "#0f172a"} 
                      />
                      <ColorInput 
                        label="Righe Alternate" 
                        field="table_stripe_color" 
                        value={formData.table_stripe_color || "#f1f5f9"} 
                      />
                    </div>
                  </div>
                </TabsContent>

                <TabsContent value="typography" className="space-y-6 m-0">
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div className="space-y-2">
                      <Label>Font</Label>
                      <Select
                        value={formData.font_family || "helvetica"}
                        onValueChange={(v) => handleChange("font_family", v)}
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="helvetica">Helvetica</SelectItem>
                          <SelectItem value="times">Times New Roman</SelectItem>
                          <SelectItem value="courier">Courier</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label>Dimensione Titolo</Label>
                      <Input
                        type="number"
                        value={formData.title_font_size || 24}
                        onChange={(e) => handleChange("title_font_size", parseInt(e.target.value))}
                        min={12}
                        max={36}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Dimensione Testo</Label>
                      <Input
                        type="number"
                        value={formData.body_font_size || 9}
                        onChange={(e) => handleChange("body_font_size", parseInt(e.target.value))}
                        min={6}
                        max={14}
                      />
                    </div>
                  </div>

                  <Separator />

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label>Posizione Logo</Label>
                      <Select
                        value={formData.logo_position || "left"}
                        onValueChange={(v) => handleChange("logo_position", v)}
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="left">Sinistra</SelectItem>
                          <SelectItem value="center">Centro</SelectItem>
                          <SelectItem value="right">Destra</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label>Dimensione Logo</Label>
                      <Select
                        value={formData.logo_size || "medium"}
                        onValueChange={(v) => handleChange("logo_size", v)}
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="small">Piccolo</SelectItem>
                          <SelectItem value="medium">Medio</SelectItem>
                          <SelectItem value="large">Grande</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                </TabsContent>

                <TabsContent value="visibility" className="m-0">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {[
                      { field: "show_vat_number", label: "Partita IVA", desc: "Mostra P.IVA cliente/azienda" },
                      { field: "show_fiscal_code", label: "Codice Fiscale", desc: "Mostra CF cliente" },
                      { field: "show_sdi", label: "Codice SDI", desc: "Codice destinatario" },
                      { field: "show_pec", label: "PEC", desc: "Email certificata" },
                      { field: "show_payment_terms", label: "Termini Pagamento", desc: "Condizioni di pagamento" },
                      { field: "show_due_date", label: "Data Scadenza", desc: "Scadenza fattura" },
                      { field: "show_period_reference", label: "Periodo Riferimento", desc: "Periodo fatturazione" },
                      { field: "show_notes", label: "Note", desc: "Note aggiuntive" },
                      { field: "show_footer", label: "Footer", desc: "Piè di pagina" },
                    ].map((item) => (
                      <div 
                        key={item.field} 
                        className="flex items-center justify-between p-3 border rounded-lg"
                      >
                        <div>
                          <Label>{item.label}</Label>
                          <p className="text-xs text-muted-foreground">{item.desc}</p>
                        </div>
                        <Switch
                          checked={formData[item.field as keyof InvoiceTemplate] !== false}
                          onCheckedChange={(v) => handleChange(item.field as keyof InvoiceTemplate, v)}
                        />
                      </div>
                    ))}
                  </div>
                </TabsContent>

                <TabsContent value="content" className="space-y-6 m-0">
                  <div className="space-y-2">
                    <Label>Testo Header Personalizzato</Label>
                    <Textarea
                      value={formData.header_text || ""}
                      onChange={(e) => handleChange("header_text", e.target.value)}
                      placeholder="Testo aggiuntivo nell'header..."
                      rows={2}
                    />
                  </div>

                  <div className="space-y-2">
                    <Label>Istruzioni di Pagamento</Label>
                    <Textarea
                      value={formData.payment_instructions || ""}
                      onChange={(e) => handleChange("payment_instructions", e.target.value)}
                      placeholder="Es. Bonifico su IBAN IT00X0000000000000000000000..."
                      rows={3}
                    />
                  </div>

                  <div className="space-y-2">
                    <Label>Termini e Condizioni</Label>
                    <Textarea
                      value={formData.terms_and_conditions || ""}
                      onChange={(e) => handleChange("terms_and_conditions", e.target.value)}
                      placeholder="Condizioni generali di vendita..."
                      rows={4}
                    />
                  </div>

                  <div className="space-y-2">
                    <Label>Testo Footer Personalizzato</Label>
                    <Textarea
                      value={formData.footer_text || ""}
                      onChange={(e) => handleChange("footer_text", e.target.value)}
                      placeholder="Testo personalizzato nel footer (sostituisce i contatti predefiniti)..."
                      rows={2}
                    />
                  </div>
                </TabsContent>
              </CardContent>
            </Tabs>
          </Card>
        </div>

        {/* Preview Panel */}
        <div className="lg:col-span-1">
          <Card className="sticky top-4">
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <LayoutTemplate className="h-4 w-4" />
                Anteprima
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div 
                className="border rounded-lg overflow-hidden shadow-sm"
                style={{ aspectRatio: "210/297" }}
              >
                {/* Mini preview */}
                <div className="h-full flex flex-col text-[6px]">
                  {/* Header preview */}
                  <div 
                    className="p-2"
                    style={{ backgroundColor: formData.header_bg_color || "#0f172a" }}
                  >
                    <div 
                      className="font-bold"
                      style={{ 
                        color: formData.header_text_color || "#ffffff",
                        fontSize: "8px" 
                      }}
                    >
                      AZIENDA SRL
                    </div>
                    <div 
                      className="text-[5px] opacity-70"
                      style={{ color: formData.header_text_color || "#ffffff" }}
                    >
                      Via Example, 123 - 00100 Roma
                    </div>
                  </div>
                  <div 
                    className="h-[2px]"
                    style={{ backgroundColor: formData.header_accent_color || "#eab308" }}
                  />
                  
                  {/* Body preview */}
                  <div className="flex-1 p-2 space-y-2" style={{ backgroundColor: formData.background_color || "#ffffff" }}>
                    {/* Client box */}
                    <div 
                      className="p-1 rounded flex gap-1"
                      style={{ backgroundColor: formData.table_stripe_color || "#f1f5f9" }}
                    >
                      <div 
                        className="w-[2px] rounded"
                        style={{ backgroundColor: formData.primary_color || "#1e40af" }}
                      />
                      <div>
                        <div className="text-[4px] opacity-50">CLIENTE</div>
                        <div style={{ color: formData.text_color || "#1e293b" }}>
                          Cliente Example SRL
                        </div>
                      </div>
                    </div>
                    
                    {/* Table header */}
                    <div 
                      className="p-1 rounded text-white text-[4px]"
                      style={{ backgroundColor: formData.table_header_color || "#0f172a" }}
                    >
                      Descrizione | Qtà | Prezzo | Totale
                    </div>
                    
                    {/* Table rows */}
                    <div className="space-y-[2px]">
                      {[1, 2, 3].map((i) => (
                        <div 
                          key={i}
                          className="p-1 rounded text-[4px]"
                          style={{ 
                            backgroundColor: i % 2 === 0 ? "transparent" : (formData.table_stripe_color || "#f1f5f9"),
                            color: formData.text_color || "#1e293b"
                          }}
                        >
                          Voce {i} | 1 | €100 | €100
                        </div>
                      ))}
                    </div>
                    
                    {/* Totals */}
                    <div className="flex justify-end">
                      <div 
                        className="p-1 rounded text-[5px]"
                        style={{ backgroundColor: formData.table_stripe_color || "#f1f5f9" }}
                      >
                        <div style={{ color: formData.secondary_color || "#64748b" }}>Imponibile: €300</div>
                        <div style={{ color: formData.secondary_color || "#64748b" }}>IVA 22%: €66</div>
                        <div 
                          className="font-bold pt-1 border-t"
                          style={{ color: formData.primary_color || "#1e40af" }}
                        >
                          Totale: €366
                        </div>
                      </div>
                    </div>
                  </div>
                  
                  {/* Footer */}
                  {formData.show_footer !== false && (
                    <div 
                      className="p-1 text-center text-[4px] border-t"
                      style={{ color: formData.secondary_color || "#64748b" }}
                    >
                      info@azienda.it • +39 000 0000000
                    </div>
                  )}
                </div>
              </div>
              <p className="text-xs text-muted-foreground text-center mt-3">
                Anteprima semplificata del layout
              </p>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
