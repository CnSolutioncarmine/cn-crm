import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Plus, StickyNote, Trash2, Pin, PinOff, Loader2, Bug, Wrench, AlertTriangle, FileText } from "lucide-react";
import { useModelNotes, useCreateModelNote, useUpdateModelNote, useDeleteModelNote } from "@/hooks/useModelNotes";
import { cn } from "@/lib/utils";
import { format } from "date-fns";
import { it } from "date-fns/locale";
import { useAuthContext } from "@/contexts/AuthContext";

const NOTE_TYPES = [
  { value: "general", label: "Generale", icon: FileText },
  { value: "driver", label: "Driver", icon: StickyNote },
  { value: "known_issue", label: "Problema Noto", icon: Bug },
  { value: "workaround", label: "Workaround", icon: Wrench },
];

const PRIORITIES = [
  { value: "low", label: "Bassa", color: "bg-blue-500/10 text-blue-700 border-blue-500/30" },
  { value: "normal", label: "Normale", color: "bg-muted text-foreground" },
  { value: "high", label: "Alta", color: "bg-orange-500/10 text-orange-700 border-orange-500/30" },
  { value: "critical", label: "Critica", color: "bg-destructive/10 text-destructive border-destructive/30" },
];

interface ModelNotesTabProps {
  modelId: string;
  companyId: string;
}

export function ModelNotesTab({ modelId, companyId }: ModelNotesTabProps) {
  const { user } = useAuthContext();
  const { data: notes = [], isLoading } = useModelNotes(modelId);
  const createNote = useCreateModelNote();
  const updateNote = useUpdateModelNote();
  const deleteNote = useDeleteModelNote();

  const [addOpen, setAddOpen] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [noteType, setNoteType] = useState("general");
  const [priority, setPriority] = useState("normal");

  const handleAdd = () => {
    if (!title.trim()) return;
    createNote.mutate({
      model_id: modelId,
      company_id: companyId,
      title: title.trim(),
      content: content.trim() || null,
      note_type: noteType,
      priority,
      created_by: user?.id || null,
    }, {
      onSuccess: () => {
        setAddOpen(false);
        setTitle("");
        setContent("");
        setNoteType("general");
        setPriority("normal");
      },
    });
  };

  const togglePin = (note: { id: string; is_pinned: boolean }) => {
    updateNote.mutate({ id: note.id, is_pinned: !note.is_pinned });
  };

  const confirmDelete = () => {
    if (!deleteId) return;
    deleteNote.mutate({ id: deleteId, modelId }, { onSuccess: () => setDeleteId(null) });
  };

  if (isLoading) {
    return <Card><CardContent className="p-6 space-y-4">{[...Array(3)].map((_, i) => <Skeleton key={i} className="h-20 w-full rounded-lg" />)}</CardContent></Card>;
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="font-semibold flex items-center gap-2">
            <StickyNote className="w-5 h-5" /> Note Tecniche
          </h3>
          <p className="text-sm text-muted-foreground">Annotazioni interne: problemi noti, workaround, driver</p>
        </div>
        <Button size="sm" onClick={() => setAddOpen(true)}>
          <Plus className="w-4 h-4 mr-1" /> Aggiungi Nota
        </Button>
      </div>

      {notes.length === 0 ? (
        <Card>
          <CardContent className="py-16 text-center">
            <StickyNote className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
            <h3 className="text-lg font-semibold mb-1">Nessuna nota tecnica</h3>
            <p className="text-sm text-muted-foreground mb-4">Aggiungi annotazioni per tenere traccia di problemi noti e soluzioni.</p>
            <Button size="sm" onClick={() => setAddOpen(true)}>
              <Plus className="w-4 h-4 mr-1" /> Prima Nota
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {notes.map(note => {
            const typeInfo = NOTE_TYPES.find(t => t.value === note.note_type);
            const prioInfo = PRIORITIES.find(p => p.value === note.priority);
            const TypeIcon = typeInfo?.icon || FileText;
            return (
              <Card key={note.id} className={cn("transition-shadow hover:shadow-md", note.is_pinned && "border-primary/40 bg-primary/5")}>
                <CardContent className="p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3 flex-1 min-w-0">
                      <div className="h-9 w-9 rounded-lg bg-muted flex items-center justify-center shrink-0 mt-0.5">
                        <TypeIcon className="w-4 h-4 text-muted-foreground" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 flex-wrap mb-1">
                          <h4 className="font-medium text-sm">{note.title}</h4>
                          {note.is_pinned && <Pin className="w-3 h-3 text-primary" />}
                          <Badge variant="outline" className={cn("text-xs", prioInfo?.color)}>{prioInfo?.label}</Badge>
                          <Badge variant="outline" className="text-xs">{typeInfo?.label}</Badge>
                        </div>
                        {note.content && <p className="text-sm text-muted-foreground whitespace-pre-wrap">{note.content}</p>}
                        <p className="text-xs text-muted-foreground mt-2">
                          {format(new Date(note.created_at), "d MMM yyyy HH:mm", { locale: it })}
                        </p>
                      </div>
                    </div>
                    <div className="flex gap-1 shrink-0">
                      <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => togglePin(note)}>
                        {note.is_pinned ? <PinOff className="w-3.5 h-3.5" /> : <Pin className="w-3.5 h-3.5" />}
                      </Button>
                      <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => setDeleteId(note.id)}>
                        <Trash2 className="w-3.5 h-3.5 text-destructive" />
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Add Dialog */}
      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader><DialogTitle>Nuova Nota Tecnica</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <Input placeholder="Titolo della nota..." value={title} onChange={e => setTitle(e.target.value)} />
            <div className="grid grid-cols-2 gap-3">
              <Select value={noteType} onValueChange={setNoteType}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {NOTE_TYPES.map(t => <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>)}
                </SelectContent>
              </Select>
              <Select value={priority} onValueChange={setPriority}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {PRIORITIES.map(p => <SelectItem key={p.value} value={p.value}>{p.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <Textarea placeholder="Descrizione dettagliata..." value={content} onChange={e => setContent(e.target.value)} rows={4} />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAddOpen(false)}>Annulla</Button>
            <Button onClick={handleAdd} disabled={!title.trim() || createNote.isPending}>
              {createNote.isPending && <Loader2 className="w-4 h-4 mr-1 animate-spin" />}
              Aggiungi
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete confirm */}
      <AlertDialog open={!!deleteId} onOpenChange={() => setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Eliminare la nota?</AlertDialogTitle>
            <AlertDialogDescription>Questa azione non può essere annullata.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annulla</AlertDialogCancel>
            <AlertDialogAction onClick={confirmDelete}>Elimina</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
