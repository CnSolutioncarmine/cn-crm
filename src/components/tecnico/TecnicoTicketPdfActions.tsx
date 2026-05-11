import { useState } from "react";
import { Button } from "@/components/ui/button";
import { FileDown, FileCheck2, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { downloadBlankRapportino } from "@/lib/blankRapportinoGenerator";
import { TecnicoReportPrint } from "./TecnicoReportPrint";
import { cn } from "@/lib/utils";

interface TecnicoTicketPdfActionsProps {
  ticketId: string;
  /** Stato del ticket: se 'chiuso' abilita il download del rapportino compilato. */
  ticketStatus?: string;
  /** Layout: card (verticale, default per il dettaglio) o inline (orizzontale, per drawer). */
  layout?: "card" | "inline";
  className?: string;
}

/**
 * Pulsanti tecnico per scaricare:
 *  1. PDF rapportino "in bianco" (sempre, anche prima dell'intervento)
 *  2. PDF rapportino chiuso/compilato (solo a ticket chiuso)
 *
 * Usato in anteprima, dettaglio ticket e all'interno del ticket aperto.
 */
export function TecnicoTicketPdfActions({
  ticketId,
  ticketStatus,
  layout = "card",
  className,
}: TecnicoTicketPdfActionsProps) {
  const [downloadingBlank, setDownloadingBlank] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const isClosed = ticketStatus === "chiuso";

  const handleBlank = async (e?: React.MouseEvent) => {
    e?.stopPropagation();
    if (downloadingBlank) return;
    setDownloadingBlank(true);
    const tid = toast.loading("Generazione PDF rapportino in bianco…");
    try {
      await downloadBlankRapportino(ticketId);
      toast.success("PDF scaricato", { id: tid });
    } catch (err: any) {
      toast.error(err?.message || "Errore generazione PDF", { id: tid });
    } finally {
      setDownloadingBlank(false);
    }
  };

  const handleClosed = (e?: React.MouseEvent) => {
    e?.stopPropagation();
    setReportOpen(true);
  };

  const wrapperClass =
    layout === "inline"
      ? "flex flex-wrap gap-2"
      : "grid grid-cols-1 sm:grid-cols-2 gap-2";

  return (
    <>
      <div className={cn(wrapperClass, className)}>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={handleBlank}
          disabled={downloadingBlank}
          className="justify-start gap-2"
        >
          {downloadingBlank ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <FileDown className="h-4 w-4" />
          )}
          PDF in bianco
        </Button>

        <Button
          type="button"
          variant={isClosed ? "default" : "outline"}
          size="sm"
          onClick={handleClosed}
          disabled={!isClosed}
          title={
            isClosed
              ? "Scarica il rapportino compilato"
              : "Disponibile a ticket chiuso"
          }
          className="justify-start gap-2"
        >
          <FileCheck2 className="h-4 w-4" />
          PDF compilato
        </Button>
      </div>

      {reportOpen && (
        <TecnicoReportPrint
          ticketId={ticketId}
          open={reportOpen}
          onOpenChange={setReportOpen}
          autoAction="download"
        />
      )}
    </>
  );
}