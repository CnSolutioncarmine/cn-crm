import { sanitizeHtml } from '@/lib/sanitize';
import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import {
  ArrowLeft,
  Save,
  Mail,
  Code,
  Eye,
  Info,
  Paperclip,
} from "lucide-react";
import {
  InvoiceEmailTemplate,
  useCreateInvoiceEmailTemplate,
  useUpdateInvoiceEmailTemplate,
  useInvoiceTemplates,
} from "@/hooks/useInvoiceTemplates";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

interface EmailTemplateEditorProps {
  template?: InvoiceEmailTemplate | null;
  onBack: () => void;
}

const defaultEmailTemplate: Partial<InvoiceEmailTemplate> = {
  name: "Nuovo Template Email",
  description: "",
  email_type: "invoice",
  is_default: false,
  is_active: true,
  subject: "Fattura n. {{invoice_number}} - {{company_name}}",
  body_html: `<p>Gentile {{client_name}},</p>
<p>In allegato trova la fattura n. <strong>{{invoice_number}}</strong> del {{invoice_date}}.</p>
<p><strong>Importo totale:</strong> {{total_amount}}<br>
<strong>Scadenza:</strong> {{due_date}}</p>
<p>Per qualsiasi chiarimento non esiti a contattarci.</p>
<p>Cordiali saluti,<br>
{{company_name}}</p>`,
  body_plain: "",
  from_name: "",
  from_email: "",
  reply_to: "",
  cc_emails: [],
  bcc_emails: [],
  attach_pdf: true,
  pdf_template_id: null,
};

const availableVariables = [
  { key: "{{invoice_number}}", desc: "Numero fattura" },
  { key: "{{invoice_date}}", desc: "Data fattura" },
  { key: "{{due_date}}", desc: "Data scadenza" },
  { key: "{{total_amount}}", desc: "Importo totale" },
  { key: "{{subtotal}}", desc: "Imponibile" },
  { key: "{{vat_amount}}", desc: "Importo IVA" },
  { key: "{{client_name}}", desc: "Nome cliente" },
  { key: "{{client_email}}", desc: "Email cliente" },
  { key: "{{client_vat}}", desc: "P.IVA cliente" },
  { key: "{{company_name}}", desc: "Nome azienda" },
  { key: "{{company_email}}", desc: "Email azienda" },
  { key: "{{company_phone}}", desc: "Telefono azienda" },
  { key: "{{period_start}}", desc: "Inizio periodo" },
  { key: "{{period_end}}", desc: "Fine periodo" },
];

export function EmailTemplateEditor({ template, onBack }: EmailTemplateEditorProps) {
  const [formData, setFormData] = useState<Partial<InvoiceEmailTemplate>>(defaultEmailTemplate);
  const [previewMode, setPreviewMode] = useState<"code" | "preview">("code");
  const createTemplate = useCreateInvoiceEmailTemplate();
  const updateTemplate = useUpdateInvoiceEmailTemplate();
  const { data: pdfTemplates } = useInvoiceTemplates();
  const isEditing = !!template;

  useEffect(() => {
    if (template) {
      setFormData(template);
    } else {
      setFormData(defaultEmailTemplate);
    }
  }, [template]);

  const handleChange = (field: keyof InvoiceEmailTemplate, value: unknown) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  const handleSave = () => {
    if (!formData.name || !formData.subject || !formData.body_html) {
      return;
    }
    if (isEditing && template) {
      updateTemplate.mutate({ id: template.id, ...formData }, { onSuccess: onBack });
    } else {
      createTemplate.mutate({ 
        ...formData, 
        name: formData.name, 
        subject: formData.subject, 
        body_html: formData.body_html 
      }, { onSuccess: onBack });
    }
  };

  const insertVariable = (variable: string) => {
    const textarea = document.getElementById("email-body") as HTMLTextAreaElement;
    if (textarea) {
      const start = textarea.selectionStart;
      const end = textarea.selectionEnd;
      const text = formData.body_html || "";
      const newText = text.substring(0, start) + variable + text.substring(end);
      handleChange("body_html", newText);
    }
  };

  // Generate preview HTML with sample data
  const getPreviewHtml = () => {
    let html = formData.body_html || "";
    const sampleData: Record<string, string> = {
      "{{invoice_number}}": "2024/001",
      "{{invoice_date}}": "15/01/2024",
      "{{due_date}}": "15/02/2024",
      "{{total_amount}}": "€1.220,00",
      "{{subtotal}}": "€1.000,00",
      "{{vat_amount}}": "€220,00",
      "{{client_name}}": "Esempio SRL",
      "{{client_email}}": "info@esempio.it",
      "{{client_vat}}": "IT12345678901",
      "{{company_name}}": "La Tua Azienda",
      "{{company_email}}": "info@tuaazienda.it",
      "{{company_phone}}": "+39 02 1234567",
      "{{period_start}}": "01/01/2024",
      "{{period_end}}": "31/01/2024",
    };
    
    Object.entries(sampleData).forEach(([key, value]) => {
      html = html.replace(new RegExp(key.replace(/[{}]/g, "\\$&"), "g"), value);
    });
    
    return html;
  };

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
              {isEditing ? "Modifica Template Email" : "Nuovo Template Email"}
            </h2>
            <p className="text-sm text-muted-foreground">
              Personalizza le email di invio fatture
            </p>
          </div>
        </div>
        <Button onClick={handleSave} disabled={createTemplate.isPending || updateTemplate.isPending}>
          <Save className="h-4 w-4 mr-2" />
          {isEditing ? "Salva Modifiche" : "Crea Template"}
        </Button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Editor */}
        <div className="lg:col-span-2">
          <Card>
            <Tabs defaultValue="content">
              <CardHeader className="pb-0">
                <TabsList>
                  <TabsTrigger value="content">
                    <Mail className="h-4 w-4 mr-2" />
                    Contenuto
                  </TabsTrigger>
                  <TabsTrigger value="settings">
                    Impostazioni
                  </TabsTrigger>
                </TabsList>
              </CardHeader>

              <CardContent className="pt-6">
                <TabsContent value="content" className="space-y-6 m-0">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label>Nome Template</Label>
                      <Input
                        value={formData.name || ""}
                        onChange={(e) => handleChange("name", e.target.value)}
                        placeholder="Es. Email Standard Fatture"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Tipo Email</Label>
                      <Select
                        value={formData.email_type || "invoice"}
                        onValueChange={(v) => handleChange("email_type", v)}
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="invoice">Invio Fattura</SelectItem>
                          <SelectItem value="reminder">Sollecito</SelectItem>
                          <SelectItem value="receipt">Ricevuta Pagamento</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label>Oggetto Email</Label>
                    <Input
                      value={formData.subject || ""}
                      onChange={(e) => handleChange("subject", e.target.value)}
                      placeholder="Es. Fattura n. {{invoice_number}} - {{company_name}}"
                    />
                  </div>

                  <Separator />

                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <Label>Corpo Email (HTML)</Label>
                      <div className="flex gap-1">
                        <Button
                          variant={previewMode === "code" ? "secondary" : "ghost"}
                          size="sm"
                          onClick={() => setPreviewMode("code")}
                        >
                          <Code className="h-4 w-4 mr-1" />
                          Codice
                        </Button>
                        <Button
                          variant={previewMode === "preview" ? "secondary" : "ghost"}
                          size="sm"
                          onClick={() => setPreviewMode("preview")}
                        >
                          <Eye className="h-4 w-4 mr-1" />
                          Anteprima
                        </Button>
                      </div>
                    </div>

                    {previewMode === "code" ? (
                      <Textarea
                        id="email-body"
                        value={formData.body_html || ""}
                        onChange={(e) => handleChange("body_html", e.target.value)}
                        placeholder="<p>Gentile {{client_name}},</p>..."
                        rows={12}
                        className="font-mono text-sm"
                      />
                    ) : (
                      <div 
                        className="border rounded-md p-4 min-h-[280px] prose prose-sm max-w-none"
                        dangerouslySetInnerHTML={{ __html: sanitizeHtml(getPreviewHtml()) }}
                      />
                    )}
                  </div>
                </TabsContent>

                <TabsContent value="settings" className="space-y-6 m-0">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label>Nome Mittente</Label>
                      <Input
                        value={formData.from_name || ""}
                        onChange={(e) => handleChange("from_name", e.target.value)}
                        placeholder="Es. Contabilità Azienda"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Email Mittente</Label>
                      <Input
                        type="email"
                        value={formData.from_email || ""}
                        onChange={(e) => handleChange("from_email", e.target.value)}
                        placeholder="Es. fatture@azienda.it"
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label>Rispondi a (Reply-To)</Label>
                    <Input
                      type="email"
                      value={formData.reply_to || ""}
                      onChange={(e) => handleChange("reply_to", e.target.value)}
                      placeholder="Es. info@azienda.it"
                    />
                  </div>

                  <Separator />

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="flex items-center justify-between p-3 border rounded-lg">
                      <div className="flex items-center gap-2">
                        <Paperclip className="h-4 w-4 text-muted-foreground" />
                        <div>
                          <Label>Allega PDF</Label>
                          <p className="text-xs text-muted-foreground">Allegare fattura PDF</p>
                        </div>
                      </div>
                      <Switch
                        checked={formData.attach_pdf !== false}
                        onCheckedChange={(v) => handleChange("attach_pdf", v)}
                      />
                    </div>

                    <div className="flex items-center justify-between p-3 border rounded-lg">
                      <div>
                        <Label>Template Default</Label>
                        <p className="text-xs text-muted-foreground">Usa come predefinito</p>
                      </div>
                      <Switch
                        checked={formData.is_default || false}
                        onCheckedChange={(v) => handleChange("is_default", v)}
                      />
                    </div>
                  </div>

                  {formData.attach_pdf && (
                    <div className="space-y-2">
                      <Label>Template PDF da usare</Label>
                      <Select
                        value={formData.pdf_template_id || "default"}
                        onValueChange={(v) => handleChange("pdf_template_id", v === "default" ? null : v)}
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="Template predefinito" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="default">Template predefinito</SelectItem>
                          {pdfTemplates?.map((t) => (
                            <SelectItem key={t.id} value={t.id}>
                              {t.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  )}

                  <div className="space-y-2">
                    <Label>Descrizione</Label>
                    <Textarea
                      value={formData.description || ""}
                      onChange={(e) => handleChange("description", e.target.value)}
                      placeholder="Note interne sul template..."
                      rows={2}
                    />
                  </div>
                </TabsContent>
              </CardContent>
            </Tabs>
          </Card>
        </div>

        {/* Variables Panel */}
        <div className="lg:col-span-1">
          <Card className="sticky top-4">
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <Info className="h-4 w-4" />
                Variabili Disponibili
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground mb-4">
                Clicca su una variabile per inserirla nel corpo dell'email
              </p>
              <div className="space-y-2">
                {availableVariables.map((v) => (
                  <TooltipProvider key={v.key}>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <Button
                          variant="outline"
                          size="sm"
                          className="w-full justify-start font-mono text-xs"
                          onClick={() => insertVariable(v.key)}
                        >
                          {v.key}
                        </Button>
                      </TooltipTrigger>
                      <TooltipContent>
                        <p>{v.desc}</p>
                      </TooltipContent>
                    </Tooltip>
                  </TooltipProvider>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
