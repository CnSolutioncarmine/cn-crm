import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { RotateCcw, Save } from "lucide-react";
import { CombinedClause } from "@/hooks/useContractClauses";

interface ClauseEditDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  clause: CombinedClause | null;
  onSave: (clauseId: string, newText: string) => void;
  onReset: (clauseId: string) => void;
}

export function ClauseEditDialog({
  open,
  onOpenChange,
  clause,
  onSave,
  onReset,
}: ClauseEditDialogProps) {
  const [editedText, setEditedText] = useState("");

  // Reset text when clause changes
  const handleOpenChange = (isOpen: boolean) => {
    if (isOpen && clause) {
      setEditedText(clause.text);
    }
    onOpenChange(isOpen);
  };

  if (!clause) return null;

  const handleSave = () => {
    onSave(clause.id, editedText);
    onOpenChange(false);
  };

  const handleReset = () => {
    if (!clause.isCustom) {
      onReset(clause.id);
      setEditedText(clause.originalText);
    }
  };

  const isTextChanged = editedText !== clause.text;
  const canReset = !clause.isCustom && clause.isModified;

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>
            {clause.isCustom ? "Modifica Clausola Personalizzata" : "Modifica Clausola"}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          {/* Original text (only for non-custom clauses) */}
          {!clause.isCustom && (
            <div className="space-y-2">
              <Label className="text-muted-foreground">Testo Originale</Label>
              <div className="p-3 bg-muted rounded-md text-sm text-muted-foreground">
                {clause.originalText}
              </div>
            </div>
          )}

          {/* Editable text */}
          <div className="space-y-2">
            <Label>
              {clause.isCustom ? "Testo Clausola" : "Testo Personalizzato"}
            </Label>
            <Textarea
              value={editedText}
              onChange={(e) => setEditedText(e.target.value)}
              placeholder="Inserisci il testo della clausola..."
              className="min-h-[120px]"
            />
          </div>
        </div>

        <DialogFooter className="flex gap-2">
          {canReset && (
            <Button
              type="button"
              variant="outline"
              onClick={handleReset}
              className="mr-auto"
            >
              <RotateCcw className="h-4 w-4 mr-2" />
              Ripristina Originale
            </Button>
          )}
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Annulla
          </Button>
          <Button onClick={handleSave} disabled={!editedText.trim()}>
            <Save className="h-4 w-4 mr-2" />
            Salva
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
