import { useMemo, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  Briefcase,
  Loader2,
  Upload,
  FileText,
  Download,
  Plus,
  Lock,
} from "lucide-react";
import { toast } from "sonner";
import {
  useDottorePratiche,
  useDottoreAttachments,
  useUploadPraticaAttachment,
  getAttachmentSignedUrl,
  PRATICA_STATUS_LABELS,
  type DottorePratica,
  type PraticaStatus,
} from "@/hooks/dottore/useDottorePratiche";
import { PraticaMessagesThread } from "@/components/dottore/pratiche/PraticaMessagesThread";
import { useDottorePreventivi } from "@/hooks/dottore/useDottorePreventivi";
import { useCreatePraticaFromPreventivo } from "@/hooks/dottore/useDottorePratiche";

const STATUS_COLORS: Record<PraticaStatus, string> = {
  in_attesa_documenti: "bg-slate-100 text-slate-700",
  documenti_ricevuti: "bg-blue-100 text-blue-700",
  invio_finanziaria: "bg-blue-100 text-blue-700",
  in_valutazione_finanziaria: "bg-amber-100 text-amber-800",
  approvata_finanziaria: "bg-emerald-100 text-emerald-800",
  rifiutata_finanziaria: "bg-rose-100 text-rose-800",
  ordine_macchina: "bg-indigo-100 text-indigo-700",
  macchina_in_arrivo: "bg-indigo-100 text-indigo-700",
  macchina_disponibile: "bg-emerald-100 text-emerald-700",
  installazione_pianificata: "bg-purple-100 text-purple-700",
  installata: "bg-emerald-100 text-emerald-800",
  collaudo: "bg-amber-100 text-amber-800",
  attiva: "bg-emerald-100 text-emerald-800",
  sospesa: "bg-amber-100 text-amber-800",
  chiusa: "bg-slate-200 text-slate-700",
};

export default function DottorePratiche() {
  const [statusFilter, setStatusFilter] = useState<PraticaStatus | "all">("all");
  const { data: pratiche = [], isLoading } = useDottorePratiche(statusFilter);
  const { data: preventivi = [] } = useDottorePreventivi("accettato");
  const createPratica = useCreatePraticaFromPreventivo();
  const [selected, setSelected] = useState<DottorePratica | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [pickedPrevId, setPickedPrevId] = useState<string>("");

  const counts = useMemo(() => {
    const m: Record<string, number> = {};
    for (const p of pratiche) m[p.status] = (m[p.status] ?? 0) + 1;
    return m;
  }, [pratiche]);

  const handleCreatePratica = async () => {
    if (!pickedPrevId) return toast.error("Scegli un preventivo");
    try {
      const created = await createPratica.mutateAsync(pickedPrevId);
      toast.success(`Pratica ${created.numero} creata`);
      setShowCreate(false);
      setPickedPrevId("");
      setSelected(created);
    } catch (e: any) {
      toast.error(e?.message ?? "Errore");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Briefcase className="w-6 h-6 text-primary" />
            Pratiche
          </h1>
          <p className="text-sm text-muted-foreground">
            {pratiche.length} pratiche · gestione documenti e stati operativi
          </p>
        </div>
        <div className="flex items-center gap-2 w-full sm:w-auto">
          <Select value={statusFilter} onValueChange={(v) => setStatusFilter(v as any)}>
            <SelectTrigger className="flex-1 sm:w-56">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Tutti gli stati ({pratiche.length})</SelectItem>
              {(Object.keys(PRATICA_STATUS_LABELS) as PraticaStatus[]).map((s) => (
                <SelectItem key={s} value={s}>
                  {PRATICA_STATUS_LABELS[s]} ({counts[s] ?? 0})
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button onClick={() => setShowCreate(true)} size="sm" className="shrink-0">
            <Plus className="w-4 h-4 mr-1.5" />
            <span className="hidden xs:inline sm:inline">Apri pratica</span>
            <span className="xs:hidden sm:hidden">Nuova</span>
          </Button>
        </div>
      </div>

      {isLoading ? (
        <Card><CardContent className="py-12 flex justify-center">
          <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
        </CardContent></Card>
      ) : pratiche.length === 0 ? (
        <Card><CardContent className="py-16 text-center text-muted-foreground">
          <Briefcase className="w-10 h-10 mx-auto mb-3 opacity-30" />
          Nessuna pratica trovata.
        </CardContent></Card>
      ) : (
        <>
          {/* Tabella desktop */}
          <Card className="hidden md:block">
            <CardContent className="p-0 overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 text-xs uppercase text-slate-600">
                  <tr>
                    <th className="px-3 py-2 text-left">Numero</th>
                    <th className="px-3 py-2 text-left">Stato</th>
                    <th className="px-3 py-2 text-left">Consegna prevista</th>
                    <th className="px-3 py-2 text-left">Installazione</th>
                    <th className="px-3 py-2 text-left">Aggiornata</th>
                  </tr>
                </thead>
                <tbody>
                  {pratiche.map((p) => (
                    <tr
                      key={p.id}
                      onClick={() => setSelected(p)}
                      className="border-t hover:bg-slate-50 cursor-pointer"
                    >
                      <td className="px-3 py-2 font-medium">{p.numero}</td>
                      <td className="px-3 py-2">
                        <Badge className={STATUS_COLORS[p.status]}>
                          {PRATICA_STATUS_LABELS[p.status]}
                        </Badge>
                      </td>
                      <td className="px-3 py-2">
                        {p.expected_delivery_date
                          ? new Date(p.expected_delivery_date).toLocaleDateString("it-IT")
                          : "—"}
                      </td>
                      <td className="px-3 py-2">
                        {p.actual_install_date
                          ? `✅ ${new Date(p.actual_install_date).toLocaleDateString("it-IT")}`
                          : p.expected_install_date
                          ? new Date(p.expected_install_date).toLocaleDateString("it-IT")
                          : "—"}
                      </td>
                      <td className="px-3 py-2 text-muted-foreground">
                        {new Date(p.updated_at).toLocaleString("it-IT")}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardContent>
          </Card>

          {/* Card mobile */}
          <div className="md:hidden space-y-2">
            {pratiche.map((p) => (
              <Card
                key={p.id}
                onClick={() => setSelected(p)}
                className="cursor-pointer active:scale-[0.99] transition-transform"
              >
                <CardContent className="p-3 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono font-semibold text-sm break-all">{p.numero}</span>
                    <Badge className={`${STATUS_COLORS[p.status]} shrink-0`}>
                      {PRATICA_STATUS_LABELS[p.status]}
                    </Badge>
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div>
                      <div className="text-[10px] uppercase text-muted-foreground">Consegna</div>
                      <div className="font-medium">
                        {p.expected_delivery_date
                          ? new Date(p.expected_delivery_date).toLocaleDateString("it-IT")
                          : "—"}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] uppercase text-muted-foreground">Installazione</div>
                      <div className="font-medium">
                        {p.actual_install_date
                          ? `✅ ${new Date(p.actual_install_date).toLocaleDateString("it-IT")}`
                          : p.expected_install_date
                          ? new Date(p.expected_install_date).toLocaleDateString("it-IT")
                          : "—"}
                      </div>
                    </div>
                  </div>
                  <div className="text-[10px] text-muted-foreground pt-1 border-t">
                    Aggiornata: {new Date(p.updated_at).toLocaleString("it-IT")}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </>
      )}

      {/* Dialog creazione */}
      <Dialog open={showCreate} onOpenChange={setShowCreate}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Apri nuova pratica</DialogTitle>
            <DialogDescription>
              Seleziona un preventivo accettato. Verrà creata una pratica e il preventivo passerà in stato “in pratica”.
            </DialogDescription>
          </DialogHeader>
          {preventivi.length === 0 ? (
            <p className="text-sm text-muted-foreground py-4">
              Nessun preventivo accettato disponibile.
            </p>
          ) : (
            <Select value={pickedPrevId} onValueChange={setPickedPrevId}>
              <SelectTrigger>
                <SelectValue placeholder="Scegli preventivo accettato" />
              </SelectTrigger>
              <SelectContent>
                {preventivi.map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    {p.numero} — {p.recommended_model_code} · € {Number(p.monthly_fee).toFixed(2)}/mese
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="ghost" onClick={() => setShowCreate(false)}>
              Annulla
            </Button>
            <Button onClick={handleCreatePratica} disabled={createPratica.isPending || !pickedPrevId}>
              {createPratica.isPending ? "Creazione…" : "Crea pratica"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Dialog dettaglio */}
      <PraticaDetailDialog pratica={selected} onClose={() => setSelected(null)} />
    </div>
  );
}

function PraticaDetailDialog({
  pratica,
  onClose,
}: {
  pratica: DottorePratica | null;
  onClose: () => void;
}) {
  const { data: attachments = [] } = useDottoreAttachments(pratica?.id);
  const upload = useUploadPraticaAttachment();
  const [docType, setDocType] = useState("contratto_firmato");
  const [uploading, setUploading] = useState(false);
  if (!pratica) return null;

  const handleUpload = async (file: File) => {
    setUploading(true);
    try {
      await upload.mutateAsync({ praticaId: pratica.id, file, docType });
      toast.success("Documento caricato");
    } catch (e: any) {
      toast.error(e?.message ?? "Errore upload");
    } finally {
      setUploading(false);
    }
  };

  const handleDownload = async (path: string, name: string) => {
    try {
      const url = await getAttachmentSignedUrl(path);
      const a = document.createElement("a");
      a.href = url;
      a.download = name;
      a.target = "_blank";
      a.click();
    } catch (e: any) {
      toast.error(e?.message ?? "Errore download");
    }
  };

  const fmtDate = (d: string | null) =>
    d ? new Date(d).toLocaleDateString("it-IT") : "—";

  return (
    <Dialog open={!!pratica} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-3xl w-[calc(100vw-1rem)] max-h-[92vh] overflow-y-auto p-4 sm:p-6">
        <DialogHeader>
          <DialogTitle>Pratica {pratica.numero}</DialogTitle>
          <DialogDescription>
            Aperta il {new Date(pratica.created_at).toLocaleDateString("it-IT")}
          </DialogDescription>
        </DialogHeader>

        {/* Riepilogo gestionale: SOLO LETTURA per il vendor */}
        <div className="rounded-md border bg-slate-50/60 p-3">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 mb-2">
            <Lock className="w-3.5 h-3.5" />
            Stato pratica · gestito dal backoffice CRM
          </div>
          <div className="grid gap-3 md:grid-cols-2 text-sm">
            <div>
              <div className="text-[11px] uppercase text-muted-foreground">Stato</div>
              <Badge className={STATUS_COLORS[pratica.status]}>
                {PRATICA_STATUS_LABELS[pratica.status]}
              </Badge>
            </div>
            <div>
              <div className="text-[11px] uppercase text-muted-foreground">Consegna prevista</div>
              <div className="font-medium">{fmtDate(pratica.expected_delivery_date)}</div>
            </div>
            <div>
              <div className="text-[11px] uppercase text-muted-foreground">Installazione prevista</div>
              <div className="font-medium">{fmtDate(pratica.expected_install_date)}</div>
            </div>
            <div>
              <div className="text-[11px] uppercase text-muted-foreground">Installazione effettiva</div>
              <div className="font-medium">
                {pratica.actual_install_date ? `✅ ${fmtDate(pratica.actual_install_date)}` : "—"}
              </div>
            </div>
          </div>
        </div>

        {/* Conversazione bidirezionale Vendor <-> Backoffice */}
        <PraticaMessagesThread
          praticaId={pratica.id}
          role="vendor"
          legacyVendorNote={pratica.vendor_notes}
          legacyBackofficeNote={pratica.backoffice_notes}
        />

        <div className="border-t pt-4">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <h3 className="font-semibold flex items-center gap-1.5">
              <FileText className="w-4 h-4" /> Documenti ({attachments.length})
            </h3>
            <div className="flex items-center gap-2 w-full sm:w-auto">
              <Select value={docType} onValueChange={setDocType}>
                <SelectTrigger className="flex-1 sm:w-44 h-9 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="contratto_firmato">Contratto firmato</SelectItem>
                  <SelectItem value="documento_identita">Documento identità</SelectItem>
                  <SelectItem value="visura">Visura camerale</SelectItem>
                  <SelectItem value="bilancio">Bilancio</SelectItem>
                  <SelectItem value="ddt">DDT</SelectItem>
                  <SelectItem value="altro">Altro</SelectItem>
                </SelectContent>
              </Select>
              <label className="cursor-pointer shrink-0">
                <input
                  type="file"
                  className="hidden"
                  onChange={(e) => e.target.files?.[0] && handleUpload(e.target.files[0])}
                  disabled={uploading}
                />
                <Button size="sm" asChild disabled={uploading}>
                  <span>
                    <Upload className="w-3.5 h-3.5 mr-1.5" />
                    {uploading ? "Caricamento…" : "Carica"}
                  </span>
                </Button>
              </label>
            </div>
          </div>
          {attachments.length === 0 ? (
            <p className="text-xs text-muted-foreground italic">Nessun documento caricato.</p>
          ) : (
            <ul className="divide-y border rounded-md">
              {attachments.map((a) => (
                <li key={a.id} className="flex items-center justify-between gap-2 px-3 py-2 text-sm">
                  <div className="min-w-0 flex-1">
                    <div className="font-medium truncate">{a.file_name}</div>
                    <div className="text-xs text-muted-foreground">
                      {a.doc_type} · {new Date(a.uploaded_at).toLocaleString("it-IT")}
                    </div>
                  </div>
                  <Button size="sm" variant="ghost" className="shrink-0" onClick={() => handleDownload(a.file_path, a.file_name)}>
                    <Download className="w-3.5 h-3.5" />
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}