import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Plus, Trash2, Wrench, Package } from "lucide-react";
import { useContractExcludedParts, ContractExcludedPart } from "@/hooks/useContractExcludedParts";

interface ContractExcludedPartsTabProps {
  contractId: string;
}

export function ContractExcludedPartsTab({ contractId }: ContractExcludedPartsTabProps) {
  const { spareParts, consumables, isLoading, createExcludedPart, deleteExcludedPart, isCreating } = useContractExcludedParts(contractId);
  const [activeTab, setActiveTab] = useState<'spare' | 'consumable'>('spare');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [formData, setFormData] = useState({
    part_code: '',
    part_name: '',
    description: '',
    extended_description: '',
  });

  const handleSubmit = () => {
    createExcludedPart({
      contract_id: contractId,
      company_id: null,
      part_type: activeTab,
      part_code: formData.part_code,
      part_name: formData.part_name || null,
      description: formData.description || null,
      extended_description: formData.extended_description || null,
    });
    setDialogOpen(false);
    setFormData({ part_code: '', part_name: '', description: '', extended_description: '' });
  };

  const renderTable = (items: ContractExcludedPart[], type: 'spare' | 'consumable') => (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Codice</TableHead>
          <TableHead>Tipo {type === 'spare' ? 'Ricambio' : 'Consumabile'}</TableHead>
          <TableHead>Descrizione</TableHead>
          <TableHead>Descrizione Estesa</TableHead>
          <TableHead className="w-[50px]"></TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {items.length === 0 ? (
          <TableRow>
            <TableCell colSpan={5} className="text-center text-muted-foreground py-8">
              Nessun {type === 'spare' ? 'ricambio' : 'consumabile'} in addebito
            </TableCell>
          </TableRow>
        ) : (
          items.map((item) => (
            <TableRow key={item.id}>
              <TableCell className="font-mono">{item.part_code}</TableCell>
              <TableCell>{item.part_name}</TableCell>
              <TableCell>{item.description}</TableCell>
              <TableCell className="max-w-[200px] truncate">{item.extended_description}</TableCell>
              <TableCell>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => deleteExcludedPart(item.id)}
                >
                  <Trash2 className="h-4 w-4 text-destructive" />
                </Button>
              </TableCell>
            </TableRow>
          ))
        )}
      </TableBody>
    </Table>
  );

  if (isLoading) {
    return <div className="flex items-center justify-center p-8">Caricamento...</div>;
  }

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle className="flex items-center gap-2">
          <Package className="h-5 w-5" />
          Ricambi \ Consumabili
        </CardTitle>
      </CardHeader>
      <CardContent>
        <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as 'spare' | 'consumable')}>
          <div className="flex items-center justify-between mb-4">
            <TabsList>
              <TabsTrigger value="spare" className="flex items-center gap-2">
                <Wrench className="h-4 w-4" />
                Ricambi ({spareParts.length})
              </TabsTrigger>
              <TabsTrigger value="consumable" className="flex items-center gap-2">
                <Package className="h-4 w-4" />
                Consumabili ({consumables.length})
              </TabsTrigger>
            </TabsList>
            <Button onClick={() => setDialogOpen(true)} size="sm">
              <Plus className="h-4 w-4 mr-2" />
              Aggiungi {activeTab === 'spare' ? 'Ricambio' : 'Consumabile'}
            </Button>
          </div>

          <TabsContent value="spare">
            <div className="border rounded-lg">
              {renderTable(spareParts, 'spare')}
            </div>
          </TabsContent>

          <TabsContent value="consumable">
            <div className="border rounded-lg">
              {renderTable(consumables, 'consumable')}
            </div>
          </TabsContent>
        </Tabs>

        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>
                Aggiungi {activeTab === 'spare' ? 'Ricambio' : 'Consumabile'}
              </DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div>
                <Label>Codice *</Label>
                <Input
                  value={formData.part_code}
                  onChange={(e) => setFormData({ ...formData, part_code: e.target.value })}
                  placeholder="Codice articolo"
                />
              </div>
              <div>
                <Label>Tipo {activeTab === 'spare' ? 'Ricambio' : 'Consumabile'}</Label>
                <Input
                  value={formData.part_name}
                  onChange={(e) => setFormData({ ...formData, part_name: e.target.value })}
                  placeholder="Nome/tipo"
                />
              </div>
              <div>
                <Label>Descrizione</Label>
                <Input
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  placeholder="Descrizione breve"
                />
              </div>
              <div>
                <Label>Descrizione Estesa</Label>
                <Textarea
                  value={formData.extended_description}
                  onChange={(e) => setFormData({ ...formData, extended_description: e.target.value })}
                  placeholder="Descrizione dettagliata"
                  rows={3}
                />
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setDialogOpen(false)}>
                Annulla
              </Button>
              <Button onClick={handleSubmit} disabled={!formData.part_code || isCreating}>
                Aggiungi
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </CardContent>
    </Card>
  );
}
