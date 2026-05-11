import { AlertTriangle, Save, LogOut, ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";

interface UnsavedChangesDialogProps {
  open: boolean;
  onStay: () => void;
  onLeave: () => void;
  onSaveDraft?: () => void;
  title?: string;
  description?: string;
  stayLabel?: string;
  leaveLabel?: string;
  saveDraftLabel?: string;
}

export function UnsavedChangesDialog({
  open,
  onStay,
  onLeave,
  onSaveDraft,
  title = "Modifiche non salvate",
  description = "Hai delle modifiche non salvate. Sei sicuro di voler uscire? I dati non salvati andranno persi.",
  stayLabel = "Resta e continua",
  leaveLabel = "Esci senza salvare",
  saveDraftLabel = "Salva come bozza",
}: UnsavedChangesDialogProps) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center">
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm animate-in fade-in-0 duration-200" />
      
      {/* Dialog */}
      <div className="relative w-[calc(100vw-2rem)] max-w-md bg-background rounded-xl shadow-2xl border-0 overflow-hidden animate-in zoom-in-95 fade-in-0 duration-200">
        {/* Top accent bar */}
        <div className="h-1.5 w-full bg-gradient-to-r from-amber-400 via-orange-500 to-red-500" />
        
        <div className="p-6 pb-4">
          <div className="flex items-start gap-4">
            <div className="h-12 w-12 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 flex items-center justify-center shrink-0">
              <AlertTriangle className="h-6 w-6 text-amber-500" />
            </div>
            <div className="space-y-1 min-w-0">
              <h2 className="text-lg font-semibold leading-tight">{title}</h2>
              <p className="text-sm text-muted-foreground leading-relaxed">{description}</p>
            </div>
          </div>
        </div>

        {/* Actions */}
        <div className="border-t bg-muted/30 px-6 py-4">
          <div className="flex flex-col gap-2.5">
            {onSaveDraft && (
              <Button onClick={onSaveDraft} className="w-full h-10 gap-2 font-medium">
                <Save className="h-4 w-4" />
                {saveDraftLabel}
              </Button>
            )}
            <div className="flex gap-2.5">
              <Button variant="outline" onClick={onStay} className="flex-1 h-10 gap-2 font-medium">
                <ArrowLeft className="h-4 w-4" />
                {stayLabel}
              </Button>
              <Button
                variant="ghost"
                onClick={onLeave}
                className="flex-1 h-10 gap-2 font-medium text-destructive hover:text-destructive hover:bg-destructive/10"
              >
                <LogOut className="h-4 w-4" />
                {leaveLabel}
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
