import { useState } from "react";
import { 
  Plus, 
  FileText, 
  Trash2, 
  Copy, 
  Edit, 
  MoreHorizontal,
  Check,
  Loader2,
  LayoutGrid,
  Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { usePdfTemplates } from "@/hooks/usePdfTemplates";
import { PdfTemplateEditor } from "./PdfTemplateEditor";
import { CreateTemplateDialog } from "./CreateTemplateDialog";
import { 
  PDF_TEMPLATE_TYPE_LABELS, 
} from "@/types/pdfTemplate";
import type { PdfTemplate, PdfTemplateType } from "@/types/pdfTemplate";
import { format } from "date-fns";
import { it } from "date-fns/locale";

export function PdfTemplateSettings() {
  const { 
    templates, 
    modules, 
    assignments,
    isLoading, 
    createTemplate, 
    updateTemplate, 
    deleteTemplate, 
    duplicateTemplate,
    setDefaultTemplate,
  } = usePdfTemplates();
  
  const [editingTemplate, setEditingTemplate] = useState<PdfTemplate | null>(null);
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [showDeleteDialog, setShowDeleteDialog] = useState<string | null>(null);

  const handleCreateTemplate = async (templateData: Partial<PdfTemplate>) => {
    await createTemplate.mutateAsync(templateData);
    setShowCreateDialog(false);
  };

  const handleDeleteTemplate = async (id: string) => {
    await deleteTemplate.mutateAsync(id);
    setShowDeleteDialog(null);
  };

  const handleSaveTemplate = async (updates: Partial<PdfTemplate>) => {
    if (!updates.id) return;
    await updateTemplate.mutateAsync(updates as Partial<PdfTemplate> & { id: string });
    setEditingTemplate(null);
  };

  if (editingTemplate) {
    return (
      <PdfTemplateEditor
        template={editingTemplate}
        modules={modules}
        onSave={handleSaveTemplate}
        onBack={() => setEditingTemplate(null)}
      />
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold">Template Stampe PDF</h2>
          <p className="text-muted-foreground">
            Crea e gestisci template personalizzati per contratti, verbali e altri documenti
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={() => window.location.href = "/impostazioni/editor-pdf"}>
            <LayoutGrid className="h-4 w-4 mr-2" />
            Editor Visuale
          </Button>
          <Button onClick={() => setShowCreateDialog(true)}>
            <Plus className="h-4 w-4 mr-2" />
            Nuovo Template
          </Button>
        </div>
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
        </div>
      ) : templates.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12">
            <FileText className="h-12 w-12 text-muted-foreground mb-4" />
            <h3 className="text-lg font-semibold mb-2">Nessun template</h3>
            <p className="text-muted-foreground text-center mb-4">
              Crea il tuo primo template PDF personalizzato
            </p>
            <Button onClick={() => setShowCreateDialog(true)}>
              <Plus className="h-4 w-4 mr-2" />
              Crea Template
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {templates.map((template) => {
            const isDefault = assignments.some(
              a => a.template_id === template.id && !a.client_id
            );
            
            return (
              <Card key={template.id} className="group hover:shadow-md transition-shadow">
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between">
                    <div className="flex-1 min-w-0">
                      <CardTitle className="text-base truncate">
                        {template.name}
                      </CardTitle>
                      <CardDescription className="truncate">
                        {template.description || "Nessuna descrizione"}
                      </CardDescription>
                    </div>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon" className="h-8 w-8">
                          <MoreHorizontal className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onClick={() => setEditingTemplate(template)}>
                          <Edit className="h-4 w-4 mr-2" />
                          Modifica
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => duplicateTemplate.mutate(template.id)}>
                          <Copy className="h-4 w-4 mr-2" />
                          Duplica
                        </DropdownMenuItem>
                        <DropdownMenuItem 
                          onClick={() => setDefaultTemplate.mutate({ 
                            templateId: template.id, 
                            templateType: template.template_type 
                          })}
                        >
                          <Check className="h-4 w-4 mr-2" />
                          Imposta come predefinito
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem 
                          className="text-destructive"
                          onClick={() => setShowDeleteDialog(template.id)}
                        >
                          <Trash2 className="h-4 w-4 mr-2" />
                          Elimina
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="flex flex-wrap gap-2 mb-3">
                    <Badge variant="outline">
                      {PDF_TEMPLATE_TYPE_LABELS[template.template_type]}
                    </Badge>
                    {isDefault && (
                      <Badge variant="default" className="bg-green-600">
                        Predefinito
                      </Badge>
                    )}
                    {!template.is_active && (
                      <Badge variant="secondary">Disattivato</Badge>
                    )}
                  </div>
                  <div className="text-xs text-muted-foreground">
                    Modificato: {format(new Date(template.updated_at), "dd MMM yyyy", { locale: it })}
                  </div>
                  
                  {/* Color Preview */}
                  <div className="flex gap-1 mt-3">
                    <div 
                      className="w-6 h-6 rounded-full border"
                      style={{ backgroundColor: template.style_config?.primaryColor || "#2962FF" }}
                      title="Colore primario"
                    />
                    <div 
                      className="w-6 h-6 rounded-full border"
                      style={{ backgroundColor: template.style_config?.secondaryColor || "#1E40AF" }}
                      title="Colore secondario"
                    />
                    <div 
                      className="w-6 h-6 rounded-full border"
                      style={{ backgroundColor: template.style_config?.headerBgColor || "#F5F5F5" }}
                      title="Sfondo header"
                    />
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Create Dialog */}
      <CreateTemplateDialog
        open={showCreateDialog}
        onOpenChange={setShowCreateDialog}
        onCreateTemplate={handleCreateTemplate}
        isCreating={createTemplate.isPending}
      />

      {/* Delete Dialog */}
      <Dialog open={!!showDeleteDialog} onOpenChange={() => setShowDeleteDialog(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Elimina Template</DialogTitle>
            <DialogDescription>
              Sei sicuro di voler eliminare questo template? L'azione non può essere annullata.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowDeleteDialog(null)}>
              Annulla
            </Button>
            <Button 
              variant="destructive" 
              onClick={() => showDeleteDialog && handleDeleteTemplate(showDeleteDialog)}
              disabled={deleteTemplate.isPending}
            >
              {deleteTemplate.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Elimina
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
