import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { toast } from "sonner";
import { format } from "date-fns";
import { MessageSquare } from "lucide-react";

interface PlanningNotesDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  ticketId: string;
  companyId: string;
}

export function PlanningNotesDialog({ open, onOpenChange, ticketId, companyId }: PlanningNotesDialogProps) {
  const queryClient = useQueryClient();
  const [noteText, setNoteText] = useState("");
  const [noteCode, setNoteCode] = useState("");
  const [isInternal, setIsInternal] = useState(true);
  const [showOnOpen, setShowOnOpen] = useState(false);

  const { data: notes = [], isLoading } = useQuery({
    queryKey: ["ticket-notes", ticketId],
    queryFn: async () => {
      const { data } = await supabase
        .from("ticket_notes")
        .select("*")
        .eq("ticket_id", ticketId)
        .order("created_at", { ascending: false });
      return data || [];
    },
    enabled: open && !!ticketId,
  });

  const addNote = useMutation({
    mutationFn: async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Non autenticato");

      const { error } = await supabase.from("ticket_notes").insert({
        ticket_id: ticketId,
        company_id: companyId,
        user_id: user.id,
        note_text: noteText,
        note_code: noteCode || null,
        is_internal: isInternal,
        show_on_open: showOnOpen,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["ticket-notes", ticketId] });
      setNoteText("");
      setNoteCode("");
      toast.success("Nota aggiunta");
    },
    onError: () => toast.error("Errore nel salvataggio"),
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[80vh] flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <MessageSquare className="h-5 w-5" />
            Note Ticket
          </DialogTitle>
        </DialogHeader>

        {/* Add note form */}
        <div className="space-y-2 border rounded-lg p-3 bg-muted/30">
          <div className="flex gap-2">
            <div className="flex-1">
              <Label className="text-xs">Testo nota *</Label>
              <Textarea value={noteText} onChange={(e) => setNoteText(e.target.value)} rows={2} placeholder="Scrivi una nota..." />
            </div>
            <div className="w-24">
              <Label className="text-xs">Codice</Label>
              <Input value={noteCode} onChange={(e) => setNoteCode(e.target.value)} placeholder="COD" />
            </div>
          </div>
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-1.5">
              <Checkbox id="internal" checked={isInternal} onCheckedChange={(v) => setIsInternal(!!v)} />
              <Label htmlFor="internal" className="text-xs">Interna</Label>
            </div>
            <div className="flex items-center gap-1.5">
              <Checkbox id="showopen" checked={showOnOpen} onCheckedChange={(v) => setShowOnOpen(!!v)} />
              <Label htmlFor="showopen" className="text-xs">Mostra all'apertura</Label>
            </div>
            <Button size="sm" className="ml-auto" disabled={!noteText || addNote.isPending} onClick={() => addNote.mutate()}>
              Aggiungi
            </Button>
          </div>
        </div>

        {/* Notes list */}
        <div className="flex-1 overflow-auto space-y-2 mt-2">
          {isLoading && <div className="text-sm text-muted-foreground text-center py-4">Caricamento...</div>}
          {notes.map((n: any) => (
            <div key={n.id} className="border rounded-md p-2.5 text-sm">
              <div className="flex items-center justify-between text-xs text-muted-foreground mb-1">
                <div className="flex items-center gap-2">
                  {n.note_code && <span className="font-mono bg-muted px-1 rounded">{n.note_code}</span>}
                  {n.is_internal && <span className="text-amber-600">Interna</span>}
                  {n.show_on_open && <span className="text-blue-600">Vis. apertura</span>}
                </div>
                <span>{format(new Date(n.created_at), "dd/MM/yyyy HH:mm")}</span>
              </div>
              <div>{n.note_text}</div>
            </div>
          ))}
          {!isLoading && notes.length === 0 && (
            <div className="text-sm text-muted-foreground text-center py-4">Nessuna nota</div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
