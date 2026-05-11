import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { 
  Plus, 
  FileText, 
  Edit, 
  Trash2, 
  Copy, 
  Star, 
  StarOff,
  LayoutTemplate,
  Palette,
  Type
} from "lucide-react";
import {
  useInvoiceTemplates,
  useDeleteInvoiceTemplate,
  useUpdateInvoiceTemplate,
  useCreateInvoiceTemplate,
  InvoiceTemplate,
} from "@/hooks/useInvoiceTemplates";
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

interface InvoiceTemplatesListProps {
  onEdit: (template: InvoiceTemplate) => void;
  onCreate: () => void;
}

const layoutStyleLabels: Record<string, string> = {
  modern: "Moderno",
  classic: "Classico",
  minimal: "Minimal",
  corporate: "Corporate",
};

export function InvoiceTemplatesList({ onEdit, onCreate }: InvoiceTemplatesListProps) {
  const { data: templates, isLoading } = useInvoiceTemplates();
  const deleteTemplate = useDeleteInvoiceTemplate();
  const updateTemplate = useUpdateInvoiceTemplate();
  const createTemplate = useCreateInvoiceTemplate();
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [templateToDelete, setTemplateToDelete] = useState<string | null>(null);

  const handleDelete = (id: string) => {
    setTemplateToDelete(id);
    setDeleteDialogOpen(true);
  };

  const confirmDelete = () => {
    if (templateToDelete) {
      deleteTemplate.mutate(templateToDelete);
    }
    setDeleteDialogOpen(false);
    setTemplateToDelete(null);
  };

  const handleSetDefault = (template: InvoiceTemplate) => {
    updateTemplate.mutate({ id: template.id, is_default: !template.is_default });
  };

  const handleDuplicate = (template: InvoiceTemplate) => {
    const { id, created_at, updated_at, ...rest } = template;
    createTemplate.mutate({
      ...rest,
      name: `${template.name} (Copia)`,
      is_default: false,
    });
  };

  if (isLoading) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {[1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-48" />
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <div>
          <h3 className="text-lg font-semibold">Template PDF Fatture</h3>
          <p className="text-sm text-muted-foreground">
            Gestisci i layout delle fatture PDF
          </p>
        </div>
        <Button onClick={onCreate}>
          <Plus className="h-4 w-4 mr-2" />
          Nuovo Template
        </Button>
      </div>

      {templates?.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center justify-center py-12">
            <LayoutTemplate className="h-12 w-12 text-muted-foreground mb-4" />
            <h3 className="text-lg font-semibold mb-2">Nessun template</h3>
            <p className="text-sm text-muted-foreground mb-4">
              Crea il tuo primo template per personalizzare le fatture
            </p>
            <Button onClick={onCreate}>
              <Plus className="h-4 w-4 mr-2" />
              Crea Template
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {templates?.map((template) => (
            <Card 
              key={template.id} 
              className={`relative overflow-hidden hover:shadow-md transition-shadow ${
                template.is_default ? "ring-2 ring-primary" : ""
              }`}
            >
              {/* Color preview bar */}
              <div 
                className="h-2 w-full"
                style={{ backgroundColor: template.header_bg_color || "#0f172a" }}
              />
              <div 
                className="h-1 w-full"
                style={{ backgroundColor: template.header_accent_color || "#eab308" }}
              />
              
              <CardHeader className="pb-2">
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-2">
                    <FileText className="h-5 w-5 text-muted-foreground" />
                    <CardTitle className="text-base">{template.name}</CardTitle>
                  </div>
                  {template.is_default && (
                    <Badge variant="secondary" className="text-xs">
                      <Star className="h-3 w-3 mr-1 fill-current" />
                      Default
                    </Badge>
                  )}
                </div>
              </CardHeader>
              
              <CardContent className="space-y-3">
                {template.description && (
                  <p className="text-sm text-muted-foreground line-clamp-2">
                    {template.description}
                  </p>
                )}
                
                <div className="flex flex-wrap gap-2">
                  <Badge variant="outline" className="text-xs">
                    <LayoutTemplate className="h-3 w-3 mr-1" />
                    {layoutStyleLabels[template.layout_style || "modern"]}
                  </Badge>
                  <Badge variant="outline" className="text-xs">
                    <Type className="h-3 w-3 mr-1" />
                    {template.font_family}
                  </Badge>
                  <Badge variant="outline" className="text-xs flex items-center gap-1">
                    <Palette className="h-3 w-3" />
                    <div 
                      className="w-3 h-3 rounded-full border"
                      style={{ backgroundColor: template.primary_color || "#1e40af" }}
                    />
                  </Badge>
                </div>
                
                <div className="flex gap-1 pt-2">
                  <Button 
                    variant="ghost" 
                    size="sm"
                    onClick={() => onEdit(template)}
                  >
                    <Edit className="h-4 w-4" />
                  </Button>
                  <Button 
                    variant="ghost" 
                    size="sm"
                    onClick={() => handleDuplicate(template)}
                  >
                    <Copy className="h-4 w-4" />
                  </Button>
                  <Button 
                    variant="ghost" 
                    size="sm"
                    onClick={() => handleSetDefault(template)}
                  >
                    {template.is_default ? (
                      <StarOff className="h-4 w-4" />
                    ) : (
                      <Star className="h-4 w-4" />
                    )}
                  </Button>
                  <Button 
                    variant="ghost" 
                    size="sm"
                    onClick={() => handleDelete(template.id)}
                    disabled={template.is_default === true}
                  >
                    <Trash2 className="h-4 w-4 text-destructive" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Eliminare il template?</AlertDialogTitle>
            <AlertDialogDescription>
              Questa azione non può essere annullata. Il template verrà eliminato permanentemente.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annulla</AlertDialogCancel>
            <AlertDialogAction onClick={confirmDelete}>
              Elimina
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
