import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import {
  CheckCircle2,
  AlertCircle,
  FileText,
  Mail,
  Cloud,
  Loader2,
} from "lucide-react";

export type CloseStepStatus = "pending" | "ok" | "error" | "skipped";

interface CloseSummary {
  ticketNumber: string;
  pdfStatus: CloseStepStatus;
  pdfUrl?: string | null;
  emailStatus: CloseStepStatus;
  emailRecipient?: string | null;
  syncStatus: CloseStepStatus;
}

interface TecnicoCloseSuccessDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  summary: CloseSummary;
  onRetryPdf?: () => void;
  onRetryEmail?: () => void;
  onClose: () => void;
}

/**
 * Mostra al tecnico l'esito completo della chiusura ticket:
 * - generazione PDF rapportino (con link se disponibile)
 * - invio email cliente (con possibilità di retry)
 * - stato sincronizzazione operazioni in coda
 *
 * Permette retry granulare sui passi falliti senza riaprire il wizard.
 */
export function TecnicoCloseSuccessDialog({
  open,
  onOpenChange,
  summary,
  onRetryPdf,
  onRetryEmail,
  onClose,
}: TecnicoCloseSuccessDialogProps) {
  const allOk =
    summary.pdfStatus !== "error" &&
    summary.emailStatus !== "error" &&
    summary.syncStatus !== "error";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            {allOk ? (
              <CheckCircle2 className="h-5 w-5 text-green-600" />
            ) : (
              <AlertCircle className="h-5 w-5 text-amber-500" />
            )}
            {allOk ? "Ticket chiuso" : "Chiusura parziale"}
          </DialogTitle>
          <DialogDescription>
            Ticket{" "}
            <span className="font-mono font-medium text-foreground">
              {summary.ticketNumber}
            </span>{" "}
            chiuso con successo. Verifica gli esiti qui sotto.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-2">
          <StatusRow
            icon={<FileText className="h-4 w-4" />}
            label="PDF rapportino"
            status={summary.pdfStatus}
            detail={
              summary.pdfStatus === "ok"
                ? "Generato e salvato"
                : summary.pdfStatus === "error"
                ? "Errore generazione"
                : summary.pdfStatus === "pending"
                ? "In corso..."
                : "—"
            }
            actionLabel="Riprova"
            onAction={summary.pdfStatus === "error" ? onRetryPdf : undefined}
            link={summary.pdfUrl ?? undefined}
          />
          <StatusRow
            icon={<Mail className="h-4 w-4" />}
            label="Email cliente"
            status={summary.emailStatus}
            detail={
              summary.emailStatus === "ok"
                ? `Inviata a ${summary.emailRecipient || "cliente"}`
                : summary.emailStatus === "error"
                ? "Invio fallito"
                : summary.emailStatus === "pending"
                ? "Invio in corso..."
                : "Non richiesta"
            }
            actionLabel="Riprova invio"
            onAction={summary.emailStatus === "error" ? onRetryEmail : undefined}
          />
          <StatusRow
            icon={<Cloud className="h-4 w-4" />}
            label="Sincronizzazione"
            status={summary.syncStatus}
            detail={
              summary.syncStatus === "ok"
                ? "Tutto sincronizzato"
                : summary.syncStatus === "error"
                ? "Operazioni in coda — riprova online"
                : summary.syncStatus === "pending"
                ? "In corso..."
                : "—"
            }
          />
        </div>

        {!allOk && (
          <div className="flex items-start gap-2 p-2.5 rounded-lg bg-amber-50 dark:bg-amber-950/20 border border-amber-200/60 dark:border-amber-800/40 text-amber-700 dark:text-amber-300 text-[11px]">
            <AlertCircle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
            <span>
              Alcuni passaggi hanno avuto problemi. Il ticket è chiuso, ma puoi
              riprovare singoli passi prima di uscire.
            </span>
          </div>
        )}

        <DialogFooter>
          <Button onClick={onClose} className="w-full">
            Continua
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function StatusRow({
  icon,
  label,
  status,
  detail,
  actionLabel,
  onAction,
  link,
}: {
  icon: React.ReactNode;
  label: string;
  status: CloseStepStatus;
  detail: string;
  actionLabel?: string;
  onAction?: () => void;
  link?: string;
}) {
  const colors: Record<CloseStepStatus, string> = {
    ok: "text-green-600",
    error: "text-destructive",
    pending: "text-muted-foreground",
    skipped: "text-muted-foreground/60",
  };
  const StatusIcon =
    status === "ok"
      ? CheckCircle2
      : status === "error"
      ? AlertCircle
      : status === "pending"
      ? Loader2
      : CheckCircle2;

  return (
    <div className="flex items-center gap-3 rounded-lg border px-3 py-2.5">
      <div className={`shrink-0 ${colors[status]}`}>{icon}</div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium leading-tight">{label}</p>
        <p className="text-[11px] text-muted-foreground truncate">{detail}</p>
      </div>
      <div className="flex items-center gap-1.5">
        <StatusIcon
          className={`h-4 w-4 ${colors[status]} ${
            status === "pending" ? "animate-spin" : ""
          }`}
        />
        {link && status === "ok" && (
          <Button
            variant="outline"
            size="sm"
            className="h-7 text-[11px]"
            asChild
          >
            <a href={link} target="_blank" rel="noreferrer">
              Apri
            </a>
          </Button>
        )}
        {onAction && actionLabel && (
          <Button
            variant="outline"
            size="sm"
            className="h-7 text-[11px]"
            onClick={onAction}
          >
            {actionLabel}
          </Button>
        )}
      </div>
    </div>
  );
}
