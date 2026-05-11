import { useRef, useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import {
  Pencil, Trash2, MoreVertical, Download, BarChart3, ExternalLink, Copy, FileImage, FileCode, FileType,
} from "lucide-react";
import { QrCodePreview } from "./QrCodePreview";
import {
  buildQrPayloadString, useDeleteQrCode, useUpdateQrCode, type QrCode,
} from "@/hooks/useQrCodes";
import { format } from "date-fns";
import { it } from "date-fns/locale";
import { toast } from "sonner";
import jsPDF from "jspdf";

interface Props {
  items: QrCode[];
  onEdit: (qr: QrCode) => void;
  onAnalytics: (qr: QrCode) => void;
}

export function QrCodeList({ items, onEdit, onAnalytics }: Props) {
  const del = useDeleteQrCode();
  const update = useUpdateQrCode();

  if (items.length === 0) {
    return (
      <Card className="p-12 text-center">
        <p className="text-sm text-muted-foreground">Nessun QR Code. Clicca "Nuovo QR" per iniziare.</p>
      </Card>
    );
  }

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
      {items.map((qr) => (
        <QrCard
          key={qr.id}
          qr={qr}
          onEdit={() => onEdit(qr)}
          onAnalytics={() => onAnalytics(qr)}
          onDelete={() => del.mutate(qr.id)}
          onToggleActive={(v) => update.mutate({ id: qr.id, is_active: v } as any)}
        />
      ))}
    </div>
  );
}

function QrCard({
  qr, onEdit, onAnalytics, onDelete, onToggleActive,
}: {
  qr: QrCode;
  onEdit: () => void;
  onAnalytics: () => void;
  onDelete: () => void;
  onToggleActive: (v: boolean) => void;
}) {
  const previewRef = useRef<HTMLDivElement>(null);
  const [downloading, setDownloading] = useState(false);
  const value = buildQrPayloadString(qr);

  const downloadPng = async () => {
    setDownloading(true);
    try {
      const canvas = previewRef.current?.querySelector("canvas") as HTMLCanvasElement | null;
      if (!canvas) return;
      // Re-render at higher resolution
      const big = document.createElement("canvas");
      big.width = 1024; big.height = 1024;
      const ctx = big.getContext("2d")!;
      ctx.fillStyle = qr.style?.bg || "#FFFFFF";
      ctx.fillRect(0, 0, big.width, big.height);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(canvas, 0, 0, big.width, big.height);
      const url = big.toDataURL("image/png");
      const a = document.createElement("a");
      a.href = url; a.download = `${qr.name}.png`; a.click();
    } finally { setDownloading(false); }
  };

  const downloadSvg = () => {
    const svgEl = previewRef.current?.querySelector("svg") as SVGSVGElement | null;
    if (!svgEl) { toast.error("SVG non disponibile"); return; }
    const data = new XMLSerializer().serializeToString(svgEl);
    const blob = new Blob([data], { type: "image/svg+xml" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = `${qr.name}.svg`; a.click();
    URL.revokeObjectURL(url);
  };

  const downloadPdf = () => {
    const canvas = previewRef.current?.querySelector("canvas") as HTMLCanvasElement | null;
    if (!canvas) return;
    const pdf = new jsPDF({ unit: "mm", format: "a4" });
    const img = canvas.toDataURL("image/png");
    const size = 100;
    const x = (210 - size) / 2;
    pdf.addImage(img, "PNG", x, 40, size, size);
    pdf.setFontSize(16);
    pdf.text(qr.name, 105, 160, { align: "center" });
    if (qr.description) {
      pdf.setFontSize(10);
      pdf.text(qr.description, 105, 170, { align: "center", maxWidth: 160 });
    }
    pdf.save(`${qr.name}.pdf`);
  };

  const copyLink = () => {
    if (qr.is_dynamic && qr.slug) {
      navigator.clipboard.writeText(`https://crm.cnsolution.it/q/${qr.slug}`);
      toast.success("Link copiato");
    } else {
      navigator.clipboard.writeText(value);
      toast.success("Contenuto copiato");
    }
  };

  return (
    <Card className="overflow-hidden flex flex-col">
      <div className="p-4 bg-muted/30 flex justify-center" ref={previewRef}>
        <div className="hidden">
          <QrCodePreview value={value} style={qr.style} size={200} asSvg />
        </div>
        <QrCodePreview value={value} style={qr.style} size={140} />
      </div>

      <div className="p-3 space-y-2 flex-1 flex flex-col">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            <h3 className="font-semibold text-sm truncate">{qr.name}</h3>
            <p className="text-[11px] text-muted-foreground truncate">{qr.description || "—"}</p>
          </div>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="h-7 w-7 shrink-0">
                <MoreVertical className="w-4 h-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={onEdit}><Pencil className="w-4 h-4 mr-2" /> Modifica</DropdownMenuItem>
              <DropdownMenuItem onClick={onAnalytics}><BarChart3 className="w-4 h-4 mr-2" /> Analytics</DropdownMenuItem>
              <DropdownMenuItem onClick={copyLink}><Copy className="w-4 h-4 mr-2" /> Copia {qr.is_dynamic ? "link" : "contenuto"}</DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={downloadPng} disabled={downloading}><FileImage className="w-4 h-4 mr-2" /> Scarica PNG</DropdownMenuItem>
              <DropdownMenuItem onClick={downloadSvg}><FileCode className="w-4 h-4 mr-2" /> Scarica SVG</DropdownMenuItem>
              <DropdownMenuItem onClick={downloadPdf}><FileType className="w-4 h-4 mr-2" /> Scarica PDF</DropdownMenuItem>
              {qr.is_dynamic && qr.slug && (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={() => window.open(`/q/${qr.slug}`, "_blank")}>
                    <ExternalLink className="w-4 h-4 mr-2" /> Apri redirect
                  </DropdownMenuItem>
                </>
              )}
              <DropdownMenuSeparator />
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <DropdownMenuItem onSelect={(e) => e.preventDefault()} className="text-destructive">
                    <Trash2 className="w-4 h-4 mr-2" /> Elimina
                  </DropdownMenuItem>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Eliminare il QR Code?</AlertDialogTitle>
                    <AlertDialogDescription>
                      L'azione è irreversibile. Se il QR è dinamico, smetterà di funzionare immediatamente.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Annulla</AlertDialogCancel>
                    <AlertDialogAction onClick={onDelete} className="bg-destructive text-destructive-foreground">Elimina</AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          <Badge variant="outline" className="text-[10px]">{qr.type}</Badge>
          <Badge variant={qr.is_dynamic ? "default" : "secondary"} className="text-[10px]">
            {qr.is_dynamic ? "Dinamico" : "Statico"}
          </Badge>
          {qr.is_dynamic && (
            <Badge variant="outline" className="text-[10px]">{qr.scan_count} scan</Badge>
          )}
        </div>

        <div className="flex items-center justify-between pt-1 mt-auto border-t">
          <span className="text-[10px] text-muted-foreground">
            {format(new Date(qr.created_at), "d MMM yyyy", { locale: it })}
          </span>
          <div className="flex items-center gap-1.5">
            <span className="text-[10px] text-muted-foreground">{qr.is_active ? "Attivo" : "Disatt."}</span>
            <Switch checked={qr.is_active} onCheckedChange={onToggleActive} />
          </div>
        </div>
      </div>
    </Card>
  );
}