import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, Pencil, Trash2, Save, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { supabase } from '@/integrations/supabase/client';
import { useAuthContext } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';

interface CannedResponse {
  id: string;
  title: string;
  content: string;
  category: string | null;
  shortcut: string | null;
  is_active: boolean;
}

interface CannedResponsesManagerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialContent?: string; // For creating from sent message
}

const CATEGORIES = [
  { value: 'reset', label: '🔄 Reset' },
  { value: 'warranty', label: '📋 Garanzia' },
  { value: 'maintenance', label: '🔧 Manutenzione' },
  { value: 'error', label: '⚠️ Errori' },
  { value: 'toner', label: '🎨 Toner' },
  { value: 'greeting', label: '👋 Saluti' },
  { value: 'closing', label: '✅ Chiusura' },
];

export function CannedResponsesManager({ 
  open, 
  onOpenChange,
  initialContent 
}: CannedResponsesManagerProps) {
  const { user } = useAuthContext();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    title: '',
    content: initialContent || '',
    category: '',
    shortcut: '',
  });

  // Reset form when dialog opens with initial content
  React.useEffect(() => {
    if (open && initialContent) {
      setFormData(prev => ({
        ...prev,
        content: initialContent,
        title: '',
        category: '',
        shortcut: '',
      }));
      setEditingId(null);
    }
  }, [open, initialContent]);

  const { data: companyId } = useQuery({
    queryKey: ['employee-company', user?.id],
    queryFn: async () => {
      if (!user) return null;
      const { data } = await supabase
        .from('employees')
        .select('company_id')
        .eq('user_id', user.id)
        .maybeSingle();
      return data?.company_id;
    },
    enabled: !!user,
  });

  const { data: responses = [], isLoading } = useQuery({
    queryKey: ['canned-responses-all', companyId],
    queryFn: async () => {
      if (!companyId) return [];
      const { data, error } = await supabase
        .from('canned_responses')
        .select('*')
        .eq('company_id', companyId)
        .order('category', { ascending: true })
        .order('title', { ascending: true });

      if (error) throw error;
      return data as CannedResponse[];
    },
    enabled: !!companyId,
  });

  const createMutation = useMutation({
    mutationFn: async (data: typeof formData) => {
      if (!companyId || !user) throw new Error('Manca company_id o user');
      
      const { error } = await supabase
        .from('canned_responses')
        .insert({
          company_id: companyId,
          created_by: user.id,
          title: data.title,
          content: data.content,
          category: data.category || null,
          shortcut: data.shortcut || null,
          is_active: true,
        });

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['canned-responses'] });
      queryClient.invalidateQueries({ queryKey: ['canned-responses-all'] });
      toast({ title: 'Risposta rapida creata' });
      resetForm();
    },
    onError: (error) => {
      toast({ title: 'Errore', description: error.message, variant: 'destructive' });
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: typeof formData }) => {
      const { error } = await supabase
        .from('canned_responses')
        .update({
          title: data.title,
          content: data.content,
          category: data.category || null,
          shortcut: data.shortcut || null,
        })
        .eq('id', id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['canned-responses'] });
      queryClient.invalidateQueries({ queryKey: ['canned-responses-all'] });
      toast({ title: 'Risposta rapida aggiornata' });
      resetForm();
    },
    onError: (error) => {
      toast({ title: 'Errore', description: error.message, variant: 'destructive' });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from('canned_responses')
        .delete()
        .eq('id', id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['canned-responses'] });
      queryClient.invalidateQueries({ queryKey: ['canned-responses-all'] });
      toast({ title: 'Risposta eliminata' });
    },
    onError: (error) => {
      toast({ title: 'Errore', description: error.message, variant: 'destructive' });
    },
  });

  const resetForm = () => {
    setFormData({ title: '', content: '', category: '', shortcut: '' });
    setEditingId(null);
  };

  const handleEdit = (response: CannedResponse) => {
    setEditingId(response.id);
    setFormData({
      title: response.title,
      content: response.content,
      category: response.category || '',
      shortcut: response.shortcut || '',
    });
  };

  const handleSubmit = () => {
    if (!formData.title.trim() || !formData.content.trim()) {
      toast({ title: 'Compila titolo e contenuto', variant: 'destructive' });
      return;
    }

    if (editingId) {
      updateMutation.mutate({ id: editingId, data: formData });
    } else {
      createMutation.mutate(formData);
    }
  };

  const isSubmitting = createMutation.isPending || updateMutation.isPending;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[85vh] overflow-hidden flex flex-col">
        <DialogHeader>
          <DialogTitle>Gestione Risposte Rapide</DialogTitle>
          <DialogDescription>
            Crea e modifica le risposte rapide per velocizzare l'assistenza
          </DialogDescription>
        </DialogHeader>

        {/* Form */}
        <div className="space-y-4 border-b pb-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="title">Titolo *</Label>
              <Input
                id="title"
                placeholder="es. Reset contatori"
                value={formData.title}
                onChange={(e) => setFormData(prev => ({ ...prev, title: e.target.value }))}
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-2">
                <Label htmlFor="category">Categoria</Label>
                <Select 
                  value={formData.category} 
                  onValueChange={(value) => setFormData(prev => ({ ...prev, category: value }))}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Seleziona" />
                  </SelectTrigger>
                  <SelectContent>
                    {CATEGORIES.map((cat) => (
                      <SelectItem key={cat.value} value={cat.value}>
                        {cat.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="shortcut">Shortcut</Label>
                <Input
                  id="shortcut"
                  placeholder="/reset"
                  value={formData.shortcut}
                  onChange={(e) => setFormData(prev => ({ ...prev, shortcut: e.target.value }))}
                />
              </div>
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="content">Contenuto *</Label>
            <Textarea
              id="content"
              placeholder="Scrivi il testo della risposta..."
              value={formData.content}
              onChange={(e) => setFormData(prev => ({ ...prev, content: e.target.value }))}
              rows={3}
            />
          </div>
          <div className="flex gap-2">
            <Button onClick={handleSubmit} disabled={isSubmitting} className="gap-2">
              {editingId ? <Save className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
              {editingId ? 'Salva modifiche' : 'Aggiungi risposta'}
            </Button>
            {editingId && (
              <Button variant="outline" onClick={resetForm}>
                <X className="h-4 w-4 mr-2" />
                Annulla
              </Button>
            )}
          </div>
        </div>

        {/* List */}
        <div className="flex-1 overflow-y-auto mt-4 space-y-2">
          {isLoading ? (
            <p className="text-center text-muted-foreground py-4">Caricamento...</p>
          ) : responses.length === 0 ? (
            <p className="text-center text-muted-foreground py-4">Nessuna risposta configurata</p>
          ) : (
            responses.map((response) => (
              <div 
                key={response.id}
                className="flex items-start justify-between p-3 border rounded-lg bg-muted/30"
              >
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-sm">{response.title}</span>
                    {response.category && (
                      <span className="text-xs text-muted-foreground">
                        {CATEGORIES.find(c => c.value === response.category)?.label || response.category}
                      </span>
                    )}
                    {response.shortcut && (
                      <code className="text-xs bg-muted px-1 rounded">{response.shortcut}</code>
                    )}
                  </div>
                  <p className="text-xs text-muted-foreground line-clamp-2 mt-1">
                    {response.content}
                  </p>
                </div>
                <div className="flex gap-1 ml-2">
                  <Button 
                    variant="ghost" 
                    size="icon" 
                    className="h-8 w-8"
                    onClick={() => handleEdit(response)}
                  >
                    <Pencil className="h-4 w-4" />
                  </Button>
                  <Button 
                    variant="ghost" 
                    size="icon" 
                    className="h-8 w-8 text-destructive"
                    onClick={() => deleteMutation.mutate(response.id)}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            ))
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Chiudi
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
