import React, { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import {
  useAssistancePackages,
  useCreateAssistancePackage,
  useUpdateAssistancePackage,
  useDeleteAssistancePackage,
  type AssistancePackage,
  type CreateAssistancePackageData,
} from '@/hooks/useAssistancePackages';
import { Plus, Pencil, Trash2, Star, Loader2, GripVertical, Package, X } from 'lucide-react';

export function AssistancePackageTemplates() {
  const { data: packages, isLoading } = useAssistancePackages();
  const createPackage = useCreateAssistancePackage();
  const updatePackage = useUpdateAssistancePackage();
  const deletePackage = useDeleteAssistancePackage();

  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingPackage, setEditingPackage] = useState<AssistancePackage | null>(null);
  const [formData, setFormData] = useState<CreateAssistancePackageData>({
    name: '',
    description: '',
    features: [],
    price_display: '',
    is_highlighted: false,
    is_active: true,
  });
  const [newFeature, setNewFeature] = useState('');

  const resetForm = () => {
    setFormData({
      name: '',
      description: '',
      features: [],
      price_display: '',
      is_highlighted: false,
      is_active: true,
    });
    setNewFeature('');
    setEditingPackage(null);
  };

  const openCreateDialog = () => {
    resetForm();
    setIsDialogOpen(true);
  };

  const openEditDialog = (pkg: AssistancePackage) => {
    setEditingPackage(pkg);
    setFormData({
      name: pkg.name,
      description: pkg.description || '',
      features: pkg.features || [],
      price_display: pkg.price_display || '',
      is_highlighted: pkg.is_highlighted,
      is_active: pkg.is_active,
    });
    setIsDialogOpen(true);
  };

  const handleAddFeature = () => {
    if (newFeature.trim()) {
      setFormData(prev => ({
        ...prev,
        features: [...(prev.features || []), newFeature.trim()],
      }));
      setNewFeature('');
    }
  };

  const handleRemoveFeature = (index: number) => {
    setFormData(prev => ({
      ...prev,
      features: prev.features?.filter((_, i) => i !== index) || [],
    }));
  };

  const handleSave = async () => {
    if (!formData.name.trim()) return;

    if (editingPackage) {
      await updatePackage.mutateAsync({
        id: editingPackage.id,
        ...formData,
      });
    } else {
      await createPackage.mutateAsync(formData);
    }

    setIsDialogOpen(false);
    resetForm();
  };

  const handleDelete = async (id: string) => {
    if (confirm('Eliminare questo pacchetto?')) {
      await deletePackage.mutateAsync(id);
    }
  };

  const handleToggleActive = async (pkg: AssistancePackage) => {
    await updatePackage.mutateAsync({
      id: pkg.id,
      is_active: !pkg.is_active,
    });
  };

  if (isLoading) {
    return (
      <Card>
        <CardContent className="flex items-center justify-center py-8">
          <Loader2 className="w-6 h-6 animate-spin" />
        </CardContent>
      </Card>
    );
  }

  return (
    <>
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Package className="w-5 h-5" />
                Pacchetti Assistenza
              </CardTitle>
              <CardDescription>
                Configura i pacchetti da proporre ai clienti senza contratto nella chat AI
              </CardDescription>
            </div>
            <Button onClick={openCreateDialog} size="sm">
              <Plus className="w-4 h-4 mr-2" />
              Nuovo Pacchetto
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {packages?.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <Package className="w-12 h-12 mx-auto mb-4 opacity-50" />
              <p>Nessun pacchetto configurato</p>
              <p className="text-sm">Crea il primo pacchetto per proporlo ai clienti senza contratto</p>
            </div>
          ) : (
            <div className="space-y-3">
              {packages?.map((pkg) => (
                <div
                  key={pkg.id}
                  className={`p-4 rounded-lg border ${
                    pkg.is_active ? 'bg-card' : 'bg-muted/50 opacity-60'
                  } ${pkg.is_highlighted ? 'ring-2 ring-primary' : ''}`}
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex items-start gap-3 flex-1">
                      <GripVertical className="w-5 h-5 text-muted-foreground mt-0.5 cursor-move" />
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-1">
                          <h4 className="font-medium">{pkg.name}</h4>
                          {pkg.is_highlighted && (
                            <Badge variant="default" className="gap-1">
                              <Star className="w-3 h-3" />
                              Consigliato
                            </Badge>
                          )}
                          {!pkg.is_active && (
                            <Badge variant="secondary">Disattivo</Badge>
                          )}
                        </div>
                        {pkg.description && (
                          <p className="text-sm text-muted-foreground mb-2">{pkg.description}</p>
                        )}
                        {pkg.features && pkg.features.length > 0 && (
                          <ul className="text-sm space-y-1 mb-2">
                            {pkg.features.map((feature, i) => (
                              <li key={i} className="flex items-center gap-2">
                                <span className="text-primary">✓</span>
                                {feature}
                              </li>
                            ))}
                          </ul>
                        )}
                        {pkg.price_display && (
                          <p className="text-sm font-medium text-primary">{pkg.price_display}</p>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Switch
                        checked={pkg.is_active}
                        onCheckedChange={() => handleToggleActive(pkg)}
                      />
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => openEditDialog(pkg)}
                      >
                        <Pencil className="w-4 h-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => handleDelete(pkg.id)}
                      >
                        <Trash2 className="w-4 h-4 text-destructive" />
                      </Button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Dialog Create/Edit */}
      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>
              {editingPackage ? 'Modifica Pacchetto' : 'Nuovo Pacchetto'}
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-4 py-4">
            <div>
              <Label>Nome *</Label>
              <Input
                value={formData.name}
                onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
                placeholder="Es: Standard, Premium..."
                className="mt-1"
              />
            </div>

            <div>
              <Label>Descrizione</Label>
              <Textarea
                value={formData.description}
                onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))}
                placeholder="Descrizione breve del pacchetto..."
                className="mt-1"
                rows={2}
              />
            </div>

            <div>
              <Label>Caratteristiche</Label>
              <div className="flex gap-2 mt-1">
                <Input
                  value={newFeature}
                  onChange={(e) => setNewFeature(e.target.value)}
                  placeholder="Es: Interventi illimitati"
                  onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), handleAddFeature())}
                />
                <Button type="button" variant="outline" onClick={handleAddFeature}>
                  <Plus className="w-4 h-4" />
                </Button>
              </div>
              {formData.features && formData.features.length > 0 && (
                <div className="flex flex-wrap gap-2 mt-2">
                  {formData.features.map((feature, i) => (
                    <Badge key={i} variant="secondary" className="gap-1">
                      {feature}
                      <button
                        type="button"
                        onClick={() => handleRemoveFeature(i)}
                        className="ml-1 hover:text-destructive"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </Badge>
                  ))}
                </div>
              )}
            </div>

            <div>
              <Label>Prezzo visualizzato</Label>
              <Input
                value={formData.price_display}
                onChange={(e) => setFormData(prev => ({ ...prev, price_display: e.target.value }))}
                placeholder="Es: da €49/mese, Chiedi preventivo..."
                className="mt-1"
              />
            </div>

            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Switch
                  checked={formData.is_highlighted}
                  onCheckedChange={(checked) => setFormData(prev => ({ ...prev, is_highlighted: checked }))}
                />
                <Label className="cursor-pointer">Pacchetto consigliato</Label>
              </div>
            </div>

            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Switch
                  checked={formData.is_active}
                  onCheckedChange={(checked) => setFormData(prev => ({ ...prev, is_active: checked }))}
                />
                <Label className="cursor-pointer">Attivo</Label>
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setIsDialogOpen(false)}>
              Annulla
            </Button>
            <Button
              onClick={handleSave}
              disabled={!formData.name.trim() || createPackage.isPending || updatePackage.isPending}
            >
              {(createPackage.isPending || updatePackage.isPending) && (
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              )}
              Salva
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
