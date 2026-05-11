import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useCreateEmailTemplate, useUpdateEmailTemplate } from "@/hooks/useMarketing";
import { EmailBuilderEditor } from "./email-builder";
import { Wand2, Code } from "lucide-react";

const formSchema = z.object({
  name: z.string().min(1, "Nome richiesto"),
  description: z.string().optional(),
  category: z.string().default("general"),
  subject: z.string().min(1, "Oggetto richiesto"),
  html_content: z.string().min(1, "Contenuto HTML richiesto"),
  text_content: z.string().optional(),
});

type FormData = z.infer<typeof formSchema>;

interface EmailTemplateDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  template?: any;
}

export function EmailTemplateDialog({ open, onOpenChange, template }: EmailTemplateDialogProps) {
  const [editorMode, setEditorMode] = useState<'simple' | 'visual'>('visual');
  const [showVisualEditor, setShowVisualEditor] = useState(false);
  const createTemplate = useCreateEmailTemplate();
  const updateTemplate = useUpdateEmailTemplate();

  const form = useForm<FormData>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      name: "",
      description: "",
      category: "general",
      subject: "",
      html_content: "",
      text_content: "",
    },
  });

  useEffect(() => {
    if (template) {
      form.reset({
        name: template.name,
        description: template.description || "",
        category: template.category || "general",
        subject: template.subject,
        html_content: template.html_content,
        text_content: template.text_content || "",
      });
    } else {
      form.reset({
        name: "",
        description: "",
        category: "general",
        subject: "",
        html_content: getDefaultTemplate(),
        text_content: "",
      });
    }
  }, [template, form]);

  const onSubmit = async (data: FormData) => {
    try {
      if (template) {
        await updateTemplate.mutateAsync({ id: template.id, ...data });
      } else {
        await createTemplate.mutateAsync({ 
          ...data, 
          name: data.name, 
          subject: data.subject, 
          html_content: data.html_content 
        });
      }
      onOpenChange(false);
    } catch (error) {
      console.error("Error saving template:", error);
    }
  };

  const handleVisualEditorSave = async (templateData: {
    name: string;
    subject: string;
    category: string;
    html_content: string;
    blocks: any[];
  }) => {
    try {
      if (template) {
        await updateTemplate.mutateAsync({ 
          id: template.id, 
          ...templateData,
          description: form.getValues('description')
        });
      } else {
        await createTemplate.mutateAsync(templateData);
      }
      setShowVisualEditor(false);
      onOpenChange(false);
    } catch (error) {
      console.error("Error saving template:", error);
    }
  };

  const openVisualEditor = () => {
    setShowVisualEditor(true);
  };

  if (showVisualEditor) {
    return (
      <EmailBuilderEditor
        open={showVisualEditor}
        onOpenChange={(open) => {
          setShowVisualEditor(open);
          if (!open) onOpenChange(false);
        }}
        initialTemplate={template}
        onSave={handleVisualEditorSave}
      />
    );
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[800px] max-h-[90vh] overflow-y-auto" isDirty={form.formState.isDirty}>
        <DialogHeader>
          <DialogTitle>
            {template ? "Modifica Template" : "Nuovo Template Email"}
          </DialogTitle>
          <DialogDescription>
            {template
              ? "Modifica il template email"
              : "Crea un nuovo template per le tue campagne"}
          </DialogDescription>
        </DialogHeader>

        {/* Mode Selection */}
        <div className="flex gap-2 p-1 bg-muted rounded-lg">
          <Button
            variant={editorMode === 'visual' ? 'default' : 'ghost'}
            size="sm"
            className="flex-1"
            onClick={() => setEditorMode('visual')}
          >
            <Wand2 className="h-4 w-4 mr-2" />
            Editor Visuale
          </Button>
          <Button
            variant={editorMode === 'simple' ? 'default' : 'ghost'}
            size="sm"
            className="flex-1"
            onClick={() => setEditorMode('simple')}
          >
            <Code className="h-4 w-4 mr-2" />
            Editor Codice
          </Button>
        </div>

        {editorMode === 'visual' ? (
          <div className="py-8 text-center">
            <div className="mx-auto w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center mb-4">
              <Wand2 className="h-8 w-8 text-primary" />
            </div>
            <h3 className="text-lg font-semibold mb-2">Editor Visuale Drag & Drop</h3>
            <p className="text-muted-foreground mb-6 max-w-md mx-auto">
              Crea email professionali trascinando blocchi predefiniti. 
              Supporta variabili CRM, anteprima mobile e template predefiniti.
            </p>
            <Button onClick={openVisualEditor} size="lg">
              <Wand2 className="h-5 w-5 mr-2" />
              Apri Editor Visuale
            </Button>
          </div>
        ) : (
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="name"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Nome Template</FormLabel>
                      <FormControl>
                        <Input placeholder="Es. Welcome Email" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="category"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Categoria</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value}>
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="Seleziona categoria" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="general">Generale</SelectItem>
                          <SelectItem value="welcome">Benvenuto</SelectItem>
                          <SelectItem value="newsletter">Newsletter</SelectItem>
                          <SelectItem value="promotional">Promozionale</SelectItem>
                          <SelectItem value="transactional">Transazionale</SelectItem>
                          <SelectItem value="notification">Notifica</SelectItem>
                          <SelectItem value="ticket">Ticket</SelectItem>
                          <SelectItem value="commercial">Commerciale</SelectItem>
                          <SelectItem value="contract">Contratti</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <FormField
                control={form.control}
                name="description"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Descrizione</FormLabel>
                    <FormControl>
                      <Input placeholder="Breve descrizione del template..." {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="subject"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Oggetto Email</FormLabel>
                    <FormControl>
                      <Input placeholder="Oggetto dell'email (puoi usare {{variabili}})" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {/* Variables Helper */}
              <div className="p-3 bg-muted rounded-lg">
                <p className="text-sm font-medium mb-2">Variabili disponibili:</p>
                <div className="flex flex-wrap gap-1">
                  {['nome_cliente', 'azienda', 'numero_ticket', 'numero_preventivo', 'data_intervento', 'tecnico'].map(v => (
                    <code 
                      key={v}
                      className="text-xs bg-background px-2 py-1 rounded cursor-pointer hover:bg-primary/10"
                      onClick={() => {
                        const currentValue = form.getValues('html_content');
                        form.setValue('html_content', currentValue + `{{${v}}}`);
                      }}
                    >
                      {`{{${v}}}`}
                    </code>
                  ))}
                </div>
              </div>

              <FormField
                control={form.control}
                name="html_content"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Contenuto HTML</FormLabel>
                    <FormControl>
                      <Textarea 
                        placeholder="Inserisci il codice HTML del template..."
                        className="min-h-[200px] font-mono text-sm"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="text_content"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Contenuto Testo (opzionale)</FormLabel>
                    <FormControl>
                      <Textarea 
                        placeholder="Versione testuale dell'email..."
                        className="min-h-[100px]"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                  Annulla
                </Button>
                <Button type="submit" disabled={createTemplate.isPending || updateTemplate.isPending}>
                  {template ? "Salva" : "Crea Template"}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        )}
      </DialogContent>
    </Dialog>
  );
}

function getDefaultTemplate() {
  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>{{subject}}</title>
</head>
<body style="font-family: Arial, sans-serif; line-height: 1.6; color: #333;">
  <div style="max-width: 600px; margin: 0 auto; padding: 20px;">
    <h1>Ciao {{nome_cliente}}!</h1>
    <p>Il tuo contenuto qui...</p>
    <p>Cordiali saluti,<br>Il Team CN Solution</p>
  </div>
</body>
</html>`;
}
