import { useEffect, useMemo, useRef, useState } from "react";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Loader2, FileText, ChevronLeft, ChevronRight, CheckCircle2, Download, ExternalLink } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { generateInvoiceWithTemplate } from "@/lib/invoiceTemplateHelper";
import { format } from "date-fns";
import { toast } from "sonner";
import * as pdfjsLib from "pdfjs-dist";

pdfjsLib.GlobalWorkerOptions.workerSrc = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version}/pdf.worker.min.mjs`;

interface RenderedPdfPage {
  dataUrl: string;
  width: number;
  height: number;
  pageNumber: number;
}

async function renderPdfBlobAsPages(blob: Blob, scale = 1.5): Promise<RenderedPdfPage[]> {
  const arrayBuffer = await blob.arrayBuffer();
  const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
  const pages: RenderedPdfPage[] = [];

  for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
    const page = await pdf.getPage(pageNumber);
    const viewport = page.getViewport({ scale });
    const canvas = document.createElement("canvas");
    canvas.width = viewport.width;
    canvas.height = viewport.height;

    const canvasContext = canvas.getContext("2d");
    if (!canvasContext) continue;

    await page.render({ canvasContext, viewport }).promise;
    pages.push({
      dataUrl: canvas.toDataURL("image/png"),
      width: viewport.width,
      height: viewport.height,
      pageNumber,
    });
  }

  return pages;
}

export interface PreviewContractData {
  contractId: string;
  clientId: string;
  clientName: string;
  contractNumber: string;
  machineId?: string | null;
  feeRows: any[];
  copyRows: any[];
  lines: any[];
  /** Motivazione fornita dall'utente per fatturare nonostante letture mancanti. */
  overrideReason?: string;
}

interface Props {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  contracts: PreviewContractData[];
  invoiceDate: Date;
  periodStart: Date;
  periodEnd: Date;
  includeCanone: boolean;
  includeCopie: boolean;
  isGenerating: boolean;
  generatedCount: number;
  onConfirm: () => void;
}

export function InvoicePdfPreviewDrawer({
  open,
  onOpenChange,
  contracts,
  invoiceDate,
  periodStart,
  periodEnd,
  includeCanone,
  includeCopie,
  isGenerating,
  generatedCount,
  onConfirm,
}: Props) {
  const [activeIdx, setActiveIdx] = useState(0);
  const [pdfUrl, setPdfUrl] = useState<string | null>(null);
  const [pdfPages, setPdfPages] = useState<RenderedPdfPage[]>([]);
  const [building, setBuilding] = useState(false);
  const urlRef = useRef<string | null>(null);

  const active = contracts[activeIdx];

  const total = useMemo(
    () => contracts.reduce((s, c) => s + c.lines.reduce((a, l) => a + (l.line_total || 0), 0), 0),
    [contracts],
  );

  useEffect(() => {
    if (!open) {
      setActiveIdx(0);
    }
  }, [open]);

  useEffect(() => {
    if (!open || !active) return;
    let cancelled = false;
    setBuilding(true);
    setPdfPages([]);
    setPdfUrl(null);
    (async () => {
      try {
        const fakeInvoice: any = {
          id: "preview",
          company_id: undefined,
          client_id: active.clientId,
          contract_id: active.contractId,
          invoice_number: "BOZZA",
          invoice_date: format(invoiceDate, "yyyy-MM-dd"),
          due_date: format(invoiceDate, "yyyy-MM-dd"),
          invoice_type: includeCanone && includeCopie ? "misto" : includeCanone ? "canone" : "copie_extra",
          period_start: format(periodStart, "yyyy-MM-dd"),
          period_end: format(periodEnd, "yyyy-MM-dd"),
          vat_rate: 22,
          subtotal: active.lines.reduce((a, l) => a + (l.line_total || 0), 0),
          vat_amount: active.lines.reduce((a, l) => a + (l.line_total || 0), 0) * 0.22,
          total_amount: active.lines.reduce((a, l) => a + (l.line_total || 0), 0) * 1.22,
          status: "bozza",
        };
        const fakeLines = active.lines.map((l, i) => ({
          id: `preview-${i}`,
          invoice_id: "preview",
          contract_id: active.contractId,
          machine_id: active.machineId || null,
          line_type: l.line_type,
          description: l.description,
          quantity: l.quantity,
          unit_price: l.unit_price,
          discount_percent: l.discount_percent || 0,
          line_total: l.line_total,
          included_copies: l.includedCopies ?? null,
          excess_copies: l.excessCopies ?? null,
          metadata: {
            ...(l.machineDetails ? { machineDetails: l.machineDetails } : {}),
            ...(l.copiesSummary ? { copiesSummary: l.copiesSummary } : {}),
          },
        }));
        const blob = (await generateInvoiceWithTemplate(
          fakeInvoice,
          fakeLines as any,
          { id: active.clientId, company_name: active.clientName },
          null,
          { previewMode: true },
        )) as Blob;
        if (cancelled) return;
        if (urlRef.current) URL.revokeObjectURL(urlRef.current);
        const url = URL.createObjectURL(blob);
        urlRef.current = url;
        setPdfUrl(url);
        const pages = await renderPdfBlobAsPages(blob);
        if (cancelled) return;
        setPdfPages(pages);
      } catch (e: any) {
        console.error(e);
        if (!cancelled) toast.error("Errore generazione anteprima PDF");
      } finally {
        if (!cancelled) setBuilding(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [open, activeIdx, active, includeCanone, includeCopie, invoiceDate, periodStart, periodEnd]);

  useEffect(() => {
    return () => {
      if (urlRef.current) {
        URL.revokeObjectURL(urlRef.current);
        urlRef.current = null;
      }
    };
  }, []);

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full sm:max-w-3xl p-0 flex flex-col">
        <SheetHeader className="p-4 border-b">
          <SheetTitle className="flex items-center gap-2">
            <FileText className="h-5 w-5" />
            Anteprima fatture ({contracts.length})
          </SheetTitle>
          <div className="flex items-center justify-between text-sm">
            <span className="text-muted-foreground">
              Totale imponibile: <strong className="text-foreground">{total.toLocaleString("it-IT", { style: "currency", currency: "EUR" })}</strong>
            </span>
            {active && (
              <Badge variant="outline" className="text-xs">
                {activeIdx + 1} / {contracts.length}
              </Badge>
            )}
          </div>
        </SheetHeader>

        {/* Tabs cliente */}
        <div className="border-b px-4 py-2">
          <ScrollArea className="w-full whitespace-nowrap">
            <div className="flex gap-1.5">
              {contracts.map((c, i) => (
                <button
                  key={c.contractId}
                  onClick={() => setActiveIdx(i)}
                  className={cn(
                    "px-3 py-1.5 rounded-md text-xs border shrink-0 transition-colors",
                    i === activeIdx
                      ? "bg-primary text-primary-foreground border-primary"
                      : "bg-card hover:bg-muted border-border",
                  )}
                >
                  {c.clientName} · {c.contractNumber}
                </button>
              ))}
            </div>
          </ScrollArea>
        </div>

        {/* PDF viewer */}
        <div className="flex-1 bg-muted/30 relative overflow-hidden">
          {building && (
            <div className="absolute inset-0 flex items-center justify-center bg-background/60 backdrop-blur-sm z-10">
              <Loader2 className="h-6 w-6 animate-spin text-primary" />
            </div>
          )}
          {pdfUrl ? (
            <ScrollArea className="h-full">
              <div className="min-h-full bg-muted/40 px-4 py-5">
                <div className="mx-auto flex max-w-3xl flex-col gap-5">
                  <div className="flex items-center justify-end gap-2">
                    <Button variant="outline" size="sm" asChild>
                      <a href={pdfUrl} target="_blank" rel="noreferrer">
                        <ExternalLink className="mr-2 h-4 w-4" />
                        Apri PDF
                      </a>
                    </Button>
                    <Button variant="outline" size="sm" asChild>
                      <a href={pdfUrl} download={`Anteprima_${active?.contractNumber || "fattura"}.pdf`}>
                        <Download className="mr-2 h-4 w-4" />
                        Scarica
                      </a>
                    </Button>
                  </div>
                  {pdfPages.length > 0 ? (
                    pdfPages.map((page) => (
                      <img
                        key={page.pageNumber}
                        src={page.dataUrl}
                        alt={`Pagina ${page.pageNumber} anteprima fattura`}
                        className="w-full rounded border bg-background shadow-sm"
                        style={{ aspectRatio: `${page.width} / ${page.height}` }}
                      />
                    ))
                  ) : (
                    <div className="flex min-h-96 items-center justify-center rounded border bg-background text-sm text-muted-foreground">
                      Preparazione anteprima…
                    </div>
                  )}
                </div>
              </div>
            </ScrollArea>
          ) : (
            <div className="flex items-center justify-center h-full text-sm text-muted-foreground">
              Nessuna anteprima
            </div>
          )}
        </div>

        {/* Footer actions */}
        <div className="border-t p-3 flex items-center gap-2">
          <Button
            variant="outline"
            size="icon"
            onClick={() => setActiveIdx((i) => Math.max(0, i - 1))}
            disabled={activeIdx === 0}
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <Button
            variant="outline"
            size="icon"
            onClick={() => setActiveIdx((i) => Math.min(contracts.length - 1, i + 1))}
            disabled={activeIdx >= contracts.length - 1}
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
          <div className="ml-auto flex items-center gap-2">
            <Button variant="ghost" onClick={() => onOpenChange(false)} disabled={isGenerating}>
              Chiudi
            </Button>
            <Button onClick={onConfirm} disabled={isGenerating || contracts.length === 0}>
              {isGenerating ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Generazione… ({generatedCount}/{contracts.length})
                </>
              ) : (
                <>
                  <CheckCircle2 className="h-4 w-4 mr-2" />
                  Conferma e genera {contracts.length} fatture
                </>
              )}
            </Button>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}