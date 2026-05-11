import React, { useState } from "react";
import {
  useTicketResponseTemplates,
  useCreateTicketResponseTemplate,
  useUpdateTicketResponseTemplate,
  useDeleteTicketResponseTemplate,
  type TicketResponseTemplate,
} from "@/hooks/useTicketResponseTemplates";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Plus, Pencil, Trash2, Zap } from "lucide-react";

const categories = [
  { value: "generale", label: "Generale" },
  { value: "saluto", label: "Saluto" },
  { value: "diagnosi", label: "Diagnosi" },
  { value: "soluzione", label: "Soluzione" },
  { value: "chiusura", label: "Chiusura" },
  { value: "escalation", label: "Escalation" },
];

export function TicketResponseTemplateManager() {
  const { data: templates = [], isLoading } = useTicketResponseTemplates();
  const createTemplate = useCreateTicketResponseTemplate();
  const updateTemplate = useUpdateTicketResponseTemplate();
  const deleteTemplate = useDeleteTicketResponseTemplate();

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState<TicketResponseTemplate | null>(null);
  const [formData, setFormData] = useState({
    name: "",
    category: "generale",
    content: "",
    shortcut: "",
    is_active: true,
  });

  const handleOpenCreate = () => {
    setEditingTemplate(null);
    setFormData({
      name: "",
      category: "generale",
      content: "",
      shortcut: "",
      is_active: true,
    });
    setDialogOpen(true);
  };

  const handleOpenEdit = (template: TicketResponseTemplate) => {
    setEditingTemplate(template);
    setFormData({
      name: template.name,
      category: template.category,
      content: template.content,
      shortcut: template.shortcut || "",
      is_active: template.is_active,
    });
    setDialogOpen(true);
  };

  const handleSubmit = async () => {
    if (editingTemplate) {
      await updateTemplate.mutateAsync({
        id: editingTemplate.id,
        ...formData,
      });
    } else {
      await createTemplate.mutateAsync(formData as any);
    }
    setDialogOpen(false);
  };

  const handleDelete = async (id: string) => {
    if (confirm("Sei sicuro di voler eliminare questo template?")) {
      await deleteTemplate.mutateAsync(id);
    }
  };

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle className="flex items-center gap-2">
          <Zap className="h-5 w-5" />
          Template Risposte Rapide
        </CardTitle>
        <Button onClick={handleOpenCreate} size="sm">
          <Plus className="h-4 w-4 mr-2" />
          Nuovo Template
        </Button>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className="text-center py-8 text-muted-foreground">Caricamento...</div>
        ) : templates.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground">
            <Zap className="h-12 w-12 mx-auto mb-4 opacity-50" />
            <p>Nessun template configurato</p>
            <p className="text-sm mt-1">Crea il primo template per risposte rapide</p>
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Nome</TableHead>
                <TableHead>Categoria</TableHead>
                <TableHead>Shortcut</TableHead>
                <TableHead>Utilizzi</TableHead>
                <TableHead className="text-right">Azioni</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {templates.map((template) => (
                <TableRow key={template.id}>
                  <TableCell className="font-medium">{template.name}</TableCell>
                  <TableCell>
                    <Badge variant="outline">
                      {categories.find((c) => c.value === template.category)?.label || template.category}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    {template.shortcut ? (
                      <Badge variant="secondary">/{template.shortcut}</Badge>
                    ) : (
                      <span className="text-muted-foreground">-</span>
                    )}
                  </TableCell>
                  <TableCell>{template.usage_count}</TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-1">
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={() => handleOpenEdit(template)}
                      >
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={() => handleDelete(template.id)}
                      >
                        <Trash2 className="h-4 w-4 text-destructive" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}

        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogContent className="max-w-lg">
            <DialogHeader>
              <DialogTitle>
                {editingTemplate ? "Modifica Template" : "Nuovo Template"}
              </DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div className="space-y-2">
                <Label>Nome *</Label>
                <Input
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="es. Richiesta informazioni aggiuntive"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Categoria</Label>
                  <Select
                    value={formData.category}
                    onValueChange={(value) => setFormData({ ...formData, category: value })}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {categories.map((cat) => (
                        <SelectItem key={cat.value} value={cat.value}>
                          {cat.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Shortcut (opzionale)</Label>
                  <Input
                    value={formData.shortcut}
                    onChange={(e) => setFormData({ ...formData, shortcut: e.target.value })}
                    placeholder="es. info"
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label>Contenuto *</Label>
                <Textarea
                  value={formData.content}
                  onChange={(e) => setFormData({ ...formData, content: e.target.value })}
                  placeholder="Inserisci il testo del template..."
                  rows={6}
                />
                <p className="text-xs text-muted-foreground">
                  Usa {"{cliente}"} per il nome cliente, {"{ticket}"} per il numero ticket
                </p>
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setDialogOpen(false)}>
                Annulla
              </Button>
              <Button
                onClick={handleSubmit}
                disabled={!formData.name || !formData.content}
              >
                {editingTemplate ? "Salva" : "Crea"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </CardContent>
    </Card>
  );
}
