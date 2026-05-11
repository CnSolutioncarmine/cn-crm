import { useState, useCallback } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter
} from "@/components/ui/dialog";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle
} from "@/components/ui/alert-dialog";
import { Plus, Wrench, Trash2, Download, Upload, FileDown } from "lucide-react";
import { useKBToolsAdmin, useCreateKBTool, useDeleteKBTool, KBTool } from "@/hooks/useKBTools";
import { supabase } from "@/integrations/supabase/client";
import { useDropzone } from "react-dropzone";
import { toast } from "sonner";

export function KBToolsManager() {
  const { data: tools, isLoading } = useKBToolsAdmin();
  const createTool = useCreateKBTool();
  const deleteTool = useDeleteKBTool();

  const [showForm, setShowForm] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);
  const [formData, setFormData] = useState({ name: '', description: '', category: '' });
  const [uploading, setUploading] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);

  const onDrop = useCallback((acceptedFiles: File[]) => {
    if (acceptedFiles.length > 0) {
      setSelectedFile(acceptedFiles[0]);
      if (!formData.name) {
        setFormData(prev => ({ ...prev, name: acceptedFiles[0].name.replace(/\.[^.]+$/, '') }));
      }
    }
  }, [formData.name]);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    multiple: false,
  });

  const handleSubmit = async () => {
    if (!selectedFile || !formData.name) {
      toast.error('Inserisci un nome e seleziona un file');
      return;
    }

    setUploading(true);
    try {
      // Get company_id
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Non autenticato');

      const { data: membership } = await (supabase as any)
        .from('company_memberships')
        .select('company_id')
        .eq('user_id', user.id)
        .limit(1)
        .single();

      if (!membership?.company_id) throw new Error('Company non trovata');

      const filePath = `${membership.company_id}/${Date.now()}_${selectedFile.name}`;
      const { error: uploadError } = await supabase.storage.from('kb-tools').upload(filePath, selectedFile);
      if (uploadError) throw uploadError;

      const { data: urlData } = supabase.storage.from('kb-tools').getPublicUrl(filePath);

      await createTool.mutateAsync({
        name: formData.name,
        description: formData.description || undefined,
        file_name: selectedFile.name,
        file_url: urlData.publicUrl,
        file_size: selectedFile.size,
        file_type: selectedFile.name.split('.').pop() || undefined,
        category: formData.category || undefined,
        company_id: membership.company_id,
      });

      setShowForm(false);
      setFormData({ name: '', description: '', category: '' });
      setSelectedFile(null);
    } catch (err: any) {
      toast.error(err.message || 'Errore durante il caricamento');
    } finally {
      setUploading(false);
    }
  };

  const formatSize = (bytes: number | null) => {
    if (!bytes) return '';
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1048576) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / 1048576).toFixed(1)} MB`;
  };

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><Wrench className="h-5 w-5" /> Tool</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {[1, 2, 3].map(i => <Skeleton key={i} className="h-20 w-full" />)}
        </CardContent>
      </Card>
    );
  }

  return (
    <>
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="flex items-center gap-2">
            <Wrench className="h-5 w-5" /> Tool
          </CardTitle>
          <Button onClick={() => setShowForm(true)}>
            <Plus className="h-4 w-4 mr-2" /> Nuovo Tool
          </Button>
        </CardHeader>
        <CardContent>
          {tools?.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <Wrench className="h-12 w-12 mx-auto mb-4 opacity-50" />
              <p>Nessun tool caricato</p>
              <p className="text-sm">Carica il primo tool per i tecnici</p>
            </div>
          ) : (
            <div className="space-y-3">
              {tools?.map(tool => (
                <div key={tool.id} className="border rounded-lg p-4 hover:bg-muted/30 transition-colors">
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-1">
                        <FileDown className="h-4 w-4 text-primary" />
                        <span className="font-medium">{tool.name}</span>
                        {tool.category && <Badge variant="outline">{tool.category}</Badge>}
                        <Badge variant="secondary" className="text-xs">
                          {tool.file_type?.toUpperCase()}
                        </Badge>
                      </div>
                      {tool.description && (
                        <p className="text-sm text-muted-foreground mb-1">{tool.description}</p>
                      )}
                      <div className="flex items-center gap-4 text-xs text-muted-foreground">
                        <span>{tool.file_name}</span>
                        <span>{formatSize(tool.file_size)}</span>
                        <span className="flex items-center gap-1">
                          <Download className="h-3 w-3" /> {tool.download_count} download
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 ml-4">
                      <Button variant="ghost" size="icon" asChild>
                        <a href={tool.file_url} target="_blank" rel="noopener noreferrer">
                          <Download className="h-4 w-4" />
                        </a>
                      </Button>
                      <Button variant="ghost" size="icon" onClick={() => setDeleteConfirm(tool.id)}>
                        <Trash2 className="h-4 w-4 text-destructive" />
                      </Button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Add Tool Dialog */}
      <Dialog open={showForm} onOpenChange={setShowForm}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Nuovo Tool</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div
              {...getRootProps()}
              className={`border-2 border-dashed rounded-lg p-6 text-center cursor-pointer transition-colors ${
                isDragActive ? 'border-primary bg-primary/5' : 'border-muted-foreground/30 hover:border-primary/50'
              }`}
            >
              <input {...getInputProps()} />
              <Upload className="h-8 w-8 mx-auto mb-2 text-muted-foreground" />
              {selectedFile ? (
                <p className="text-sm font-medium">{selectedFile.name} ({formatSize(selectedFile.size)})</p>
              ) : (
                <p className="text-sm text-muted-foreground">
                  Trascina qui il file o clicca per selezionare
                </p>
              )}
            </div>

            <div>
              <Label>Nome *</Label>
              <Input
                value={formData.name}
                onChange={e => setFormData(prev => ({ ...prev, name: e.target.value }))}
                placeholder="Nome del tool"
              />
            </div>

            <div>
              <Label>Descrizione</Label>
              <Textarea
                value={formData.description}
                onChange={e => setFormData(prev => ({ ...prev, description: e.target.value }))}
                placeholder="Descrizione opzionale..."
                rows={3}
              />
            </div>

            <div>
              <Label>Categoria</Label>
              <Input
                value={formData.category}
                onChange={e => setFormData(prev => ({ ...prev, category: e.target.value }))}
                placeholder="es. Diagnostica, Configurazione..."
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowForm(false)}>Annulla</Button>
            <Button onClick={handleSubmit} disabled={uploading || !selectedFile || !formData.name}>
              {uploading ? 'Caricamento...' : 'Carica Tool'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirm */}
      <AlertDialog open={!!deleteConfirm} onOpenChange={() => setDeleteConfirm(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Eliminare questo tool?</AlertDialogTitle>
            <AlertDialogDescription>
              Il tool verrà eliminato permanentemente.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annulla</AlertDialogCancel>
            <AlertDialogAction onClick={() => deleteConfirm && deleteTool.mutate(deleteConfirm)}>
              Elimina
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
