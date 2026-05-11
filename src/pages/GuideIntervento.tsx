import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { 
  Plus, 
  Search, 
  BookOpen,
  MoreHorizontal,
  Trash2,
  Edit,
  Loader2,
  AlertTriangle,
  Wrench,
  Package,
  Download,
  ClipboardCheck
} from "lucide-react";
import { 
  useInterventionTemplates, 
  useCreateInterventionTemplate, 
  useUpdateInterventionTemplate, 
  useDeleteInterventionTemplate,
  type InterventionStep,
  type CreateTemplateData 
} from "@/hooks/useInterventionTemplates";
import { KBToolsManager } from "@/components/knowledge/KBToolsManager";
import { ChecklistTemplateManager } from "@/components/guide/ChecklistTemplateManager";
import { toast } from "sonner";

interface TemplateFormData {
  name: string;
  machine_brand: string;
  machine_model: string;
  fault_type: string;
  steps: InterventionStep[];
  required_parts: string[];
  estimated_duration_minutes: number;
  documentation_links: string[];
}

const defaultFormData: TemplateFormData = {
  name: "",
  machine_brand: "",
  machine_model: "",
  fault_type: "",
  steps: [],
  required_parts: [],
  estimated_duration_minutes: 60,
  documentation_links: [],
};

export default function GuideIntervento() {
  const [searchTerm, setSearchTerm] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState<any>(null);
  const [formData, setFormData] = useState<TemplateFormData>(defaultFormData);
  const [stepsText, setStepsText] = useState("");
  const [partsText, setPartsText] = useState("");

  const { data: templates = [], isLoading } = useInterventionTemplates();
  const createTemplate = useCreateInterventionTemplate();
  const updateTemplate = useUpdateInterventionTemplate();
  const deleteTemplate = useDeleteInterventionTemplate();

  const filteredTemplates = templates.filter((template) => {
    const matchesSearch = 
      (template.name?.toLowerCase() || "").includes(searchTerm.toLowerCase()) ||
      (template.machine_brand?.toLowerCase() || "").includes(searchTerm.toLowerCase()) ||
      (template.machine_model?.toLowerCase() || "").includes(searchTerm.toLowerCase()) ||
      (template.fault_type?.toLowerCase() || "").includes(searchTerm.toLowerCase());
    return matchesSearch;
  });

  const handleEdit = (template: any) => {
    setEditingTemplate(template);
    setFormData({
      name: template.name || "",
      machine_brand: template.machine_brand || "",
      machine_model: template.machine_model || "",
      fault_type: template.fault_type || "",
      steps: template.steps || [],
      required_parts: template.required_parts || [],
      estimated_duration_minutes: template.estimated_duration_minutes || 60,
      documentation_links: template.documentation_links || [],
    });
    setStepsText(template.steps?.map((s: InterventionStep) => s.description).join("\n") || "");
    setPartsText(template.required_parts?.join("\n") || "");
    setFormOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      // Convert text to steps array
      const steps: InterventionStep[] = stepsText
        .split("\n")
        .filter(s => s.trim())
        .map((s, i) => ({
          order: i + 1,
          title: `Passo ${i + 1}`,
          description: s.trim(),
          estimated_minutes: Math.round(formData.estimated_duration_minutes / (stepsText.split("\n").filter(x => x.trim()).length || 1)),
        }));

      const parts = partsText.split("\n").filter(p => p.trim());

      const submitData: CreateTemplateData = {
        name: formData.name,
        machine_brand: formData.machine_brand || undefined,
        machine_model: formData.machine_model || undefined,
        fault_type: formData.fault_type || undefined,
        steps,
        required_parts: parts,
        estimated_duration_minutes: formData.estimated_duration_minutes,
        documentation_links: formData.documentation_links,
      };

      if (editingTemplate) {
        await updateTemplate.mutateAsync({ 
          id: editingTemplate.id, 
          ...submitData,
        });
        toast.success("Template aggiornato");
      } else {
        await createTemplate.mutateAsync(submitData);
        toast.success("Template creato");
      }
      handleCloseForm();
    } catch (error) {
      toast.error("Errore nel salvataggio del template");
    }
  };

  const handleCloseForm = () => {
    setFormOpen(false);
    setEditingTemplate(null);
    setFormData(defaultFormData);
    setStepsText("");
    setPartsText("");
  };

  const handleDelete = async (id: string) => {
    if (confirm("Sei sicuro di voler disattivare questo template?")) {
      try {
        await deleteTemplate.mutateAsync(id);
        toast.success("Template disattivato");
      } catch (error) {
        toast.error("Errore nella disattivazione");
      }
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Guide Tecniche</h1>
          <p className="text-muted-foreground">Guide intervento e tool per i tecnici</p>
        </div>
      </div>

      <Tabs defaultValue="guide" className="space-y-4">
        <TabsList>
          <TabsTrigger value="guide" className="gap-2">
            <BookOpen className="h-4 w-4" />
            Guide Intervento
          </TabsTrigger>
          <TabsTrigger value="checklist" className="gap-2">
            <ClipboardCheck className="h-4 w-4" />
            Checklist
          </TabsTrigger>
          <TabsTrigger value="tools" className="gap-2">
            <Download className="h-4 w-4" />
            Tool
          </TabsTrigger>
        </TabsList>

        <TabsContent value="guide" className="space-y-6">
          <div className="flex justify-end">
            <Button onClick={() => setFormOpen(true)}>
              <Plus className="w-4 h-4 mr-2" />
              Nuova Guida
            </Button>
          </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-primary" />
              <span className="text-sm text-muted-foreground">Totale Guide</span>
            </div>
            <p className="text-2xl font-bold mt-1">{templates.length}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center gap-2">
              <Wrench className="w-4 h-4 text-green-500" />
              <span className="text-sm text-muted-foreground">Attive</span>
            </div>
            <p className="text-2xl font-bold mt-1">{templates.filter(t => t.is_active).length}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-orange-500" />
              <span className="text-sm text-muted-foreground">Tipi Guasto</span>
            </div>
            <p className="text-2xl font-bold mt-1">{new Set(templates.map(t => t.fault_type).filter(Boolean)).size}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center gap-2">
              <Package className="w-4 h-4 text-blue-500" />
              <span className="text-sm text-muted-foreground">Marche</span>
            </div>
            <p className="text-2xl font-bold mt-1">{new Set(templates.map(t => t.machine_brand).filter(Boolean)).size}</p>
          </CardContent>
        </Card>
      </div>

      {/* Search */}
      <Card>
        <CardContent className="pt-4">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground w-4 h-4" />
            <Input
              placeholder="Cerca per nome, marca, modello o tipo guasto..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-10"
            />
          </div>
        </CardContent>
      </Card>

      {/* Table */}
      <Card>
        <CardHeader>
          <CardTitle>Elenco Guide</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Nome</TableHead>
                <TableHead>Marca</TableHead>
                <TableHead>Modello</TableHead>
                <TableHead>Tipo Guasto</TableHead>
                <TableHead>Tempo Stimato</TableHead>
                <TableHead>Passi</TableHead>
                <TableHead className="text-right">Azioni</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredTemplates.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="text-center text-muted-foreground py-8">
                    Nessuna guida trovata
                  </TableCell>
                </TableRow>
              ) : (
                filteredTemplates.map((template) => (
                  <TableRow key={template.id}>
                    <TableCell className="font-medium">{template.name}</TableCell>
                    <TableCell>{template.machine_brand || "-"}</TableCell>
                    <TableCell>{template.machine_model || "-"}</TableCell>
                    <TableCell>{template.fault_type || "-"}</TableCell>
                    <TableCell>{template.estimated_duration_minutes || 0} min</TableCell>
                    <TableCell>
                      <Badge variant="outline">{template.steps?.length || 0} passi</Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon">
                            <MoreHorizontal className="w-4 h-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onClick={() => handleEdit(template)}>
                            <Edit className="w-4 h-4 mr-2" />
                            Modifica
                          </DropdownMenuItem>
                          <DropdownMenuItem 
                            onClick={() => handleDelete(template.id)}
                            className="text-destructive"
                          >
                            <Trash2 className="w-4 h-4 mr-2" />
                            Disattiva
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Form Dialog */}
      <Dialog open={formOpen} onOpenChange={(open) => !open && handleCloseForm()}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {editingTemplate ? "Modifica Guida" : "Nuova Guida Intervento"}
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label>Nome Guida *</Label>
              <Input
                value={formData.name}
                onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
                placeholder="Es. Riparazione fusore bizhub C258"
                required
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Marca Macchina</Label>
                <Input
                  value={formData.machine_brand}
                  onChange={(e) => setFormData(prev => ({ ...prev, machine_brand: e.target.value }))}
                  placeholder="Es. Konica Minolta"
                />
              </div>
              <div className="space-y-2">
                <Label>Modello</Label>
                <Input
                  value={formData.machine_model}
                  onChange={(e) => setFormData(prev => ({ ...prev, machine_model: e.target.value }))}
                  placeholder="Es. bizhub C258"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Tipo Guasto</Label>
                <Input
                  value={formData.fault_type}
                  onChange={(e) => setFormData(prev => ({ ...prev, fault_type: e.target.value }))}
                  placeholder="Es. Inceppamento carta"
                />
              </div>
              <div className="space-y-2">
                <Label>Tempo Stimato (minuti)</Label>
                <Input
                  type="number"
                  value={formData.estimated_duration_minutes}
                  onChange={(e) => setFormData(prev => ({ ...prev, estimated_duration_minutes: parseInt(e.target.value) || 60 }))}
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label>Passi dell'intervento (uno per riga)</Label>
              <Textarea
                value={stepsText}
                onChange={(e) => setStepsText(e.target.value)}
                placeholder="1. Spegnere la macchina&#10;2. Aprire il pannello laterale&#10;3. Verificare i sensori..."
                rows={6}
              />
            </div>

            <div className="space-y-2">
              <Label>Materiali Necessari (uno per riga)</Label>
              <Textarea
                value={partsText}
                onChange={(e) => setPartsText(e.target.value)}
                placeholder="Rulli di trascinamento&#10;Kit pulizia&#10;Fusore di ricambio..."
                rows={4}
              />
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={handleCloseForm}>
                Annulla
              </Button>
              <Button type="submit" disabled={createTemplate.isPending || updateTemplate.isPending}>
                {(createTemplate.isPending || updateTemplate.isPending) && (
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                )}
                {editingTemplate ? "Salva Modifiche" : "Crea Guida"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
        </TabsContent>

        <TabsContent value="checklist">
          <ChecklistTemplateManager />
        </TabsContent>

        <TabsContent value="tools">
          <KBToolsManager />
        </TabsContent>
      </Tabs>
    </div>
  );
}
