import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Plus, Trash2, Edit, Settings2 } from "lucide-react";
import { useContractCustomProperties, ContractCustomProperty } from "@/hooks/useContractCustomProperties";

interface ContractCustomPropertiesTabProps {
  contractId: string;
}

export function ContractCustomPropertiesTab({ contractId }: ContractCustomPropertiesTabProps) {
  const { customProperties, isLoading, createCustomProperty, updateCustomProperty, deleteCustomProperty, isCreating } = useContractCustomProperties(contractId);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingProperty, setEditingProperty] = useState<ContractCustomProperty | null>(null);
  const [formData, setFormData] = useState({
    name: '',
    property_type: 'text' as 'text' | 'number' | 'date' | 'boolean',
    value: '',
    default_level: '',
    value_level: '',
    description: '',
  });

  const handleOpenDialog = (property?: ContractCustomProperty) => {
    if (property) {
      setEditingProperty(property);
      setFormData({
        name: property.name,
        property_type: property.property_type,
        value: property.value || '',
        default_level: property.default_level || '',
        value_level: property.value_level || '',
        description: property.description || '',
      });
    } else {
      setEditingProperty(null);
      setFormData({
        name: '',
        property_type: 'text',
        value: '',
        default_level: '',
        value_level: '',
        description: '',
      });
    }
    setDialogOpen(true);
  };

  const handleSubmit = () => {
    if (editingProperty) {
      updateCustomProperty({
        id: editingProperty.id,
        ...formData,
      });
    } else {
      createCustomProperty({
        contract_id: contractId,
        company_id: null,
        ...formData,
      });
    }
    setDialogOpen(false);
  };

  const getTypeLabel = (type: string) => {
    switch (type) {
      case 'text': return 'Testo';
      case 'number': return 'Numero';
      case 'date': return 'Data';
      case 'boolean': return 'Si/No';
      default: return type;
    }
  };

  if (isLoading) {
    return <div className="flex items-center justify-center p-8">Caricamento...</div>;
  }

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle className="flex items-center gap-2">
          <Settings2 className="h-5 w-5" />
          Caratteristiche Specifiche
        </CardTitle>
        <Button onClick={() => handleOpenDialog()} size="sm">
          <Plus className="h-4 w-4 mr-2" />
          Nuova Caratteristica
        </Button>
      </CardHeader>
      <CardContent>
        <div className="border rounded-lg">
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/50">
                <TableHead>Nome</TableHead>
                <TableHead>Tipo</TableHead>
                <TableHead>Valore</TableHead>
                <TableHead>Livello def.</TableHead>
                <TableHead>Livello val.</TableHead>
                <TableHead>Descrizione</TableHead>
                <TableHead className="w-[80px]"></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {customProperties.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="text-center text-muted-foreground py-8">
                    Nessuna caratteristica specifica definita
                  </TableCell>
                </TableRow>
              ) : (
                customProperties.map((prop) => (
                  <TableRow key={prop.id}>
                    <TableCell className="font-medium">{prop.name}</TableCell>
                    <TableCell>{getTypeLabel(prop.property_type)}</TableCell>
                    <TableCell>{prop.value || '-'}</TableCell>
                    <TableCell>{prop.default_level || '-'}</TableCell>
                    <TableCell>{prop.value_level || '-'}</TableCell>
                    <TableCell className="max-w-[200px] truncate">{prop.description || '-'}</TableCell>
                    <TableCell>
                      <div className="flex gap-1">
                        <Button variant="ghost" size="icon" onClick={() => handleOpenDialog(prop)}>
                          <Edit className="h-4 w-4" />
                        </Button>
                        <Button variant="ghost" size="icon" onClick={() => deleteCustomProperty(prop.id)}>
                          <Trash2 className="h-4 w-4 text-destructive" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>

        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>
                {editingProperty ? 'Modifica Caratteristica' : 'Nuova Caratteristica'}
              </DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div>
                <Label>Nome *</Label>
                <Input
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="Nome caratteristica"
                />
              </div>
              <div>
                <Label>Tipo</Label>
                <Select
                  value={formData.property_type}
                  onValueChange={(v) => setFormData({ ...formData, property_type: v as any })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="text">Testo</SelectItem>
                    <SelectItem value="number">Numero</SelectItem>
                    <SelectItem value="date">Data</SelectItem>
                    <SelectItem value="boolean">Si/No</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Valore</Label>
                <Input
                  value={formData.value}
                  onChange={(e) => setFormData({ ...formData, value: e.target.value })}
                  placeholder="Valore"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label>Livello Definizione</Label>
                  <Input
                    value={formData.default_level}
                    onChange={(e) => setFormData({ ...formData, default_level: e.target.value })}
                  />
                </div>
                <div>
                  <Label>Livello Valorizzazione</Label>
                  <Input
                    value={formData.value_level}
                    onChange={(e) => setFormData({ ...formData, value_level: e.target.value })}
                  />
                </div>
              </div>
              <div>
                <Label>Descrizione</Label>
                <Textarea
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  placeholder="Descrizione opzionale"
                  rows={2}
                />
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setDialogOpen(false)}>
                Annulla
              </Button>
              <Button onClick={handleSubmit} disabled={!formData.name || isCreating}>
                {editingProperty ? 'Salva' : 'Aggiungi'}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </CardContent>
    </Card>
  );
}
