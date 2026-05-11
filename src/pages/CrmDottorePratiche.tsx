import { useMemo, useState, useEffect } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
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
  FileText,
  Download,
  PenLine,
  RefreshCw,
} from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  PRATICA_STATUS_LABELS,
  type DottorePratica,
  type PraticaStatus,
  useUpdatePratica,
  useDottoreAttachments,
  getAttachmentSignedUrl,
} from "@/hooks/dottore/useDottorePratiche";
import { PraticaMessagesThread } from "@/components/dottore/pratiche/PraticaMessagesThread";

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

interface PraticaWithProspect extends DottorePratica {
  prospect_name?: string | null;
  vendor_email?: string | null;
  preventivo_numero?: string | null;
  vendor_name?: string | null;
  vendor_compensation?: number | null;
}

/**
 * Pagina CRM "Pratiche Dottore" — visibile a admin / responsabile_commerciale /
 * backoffice_dottore. Permette di vedere tutte le pratiche aperte dai vendor
 * esterni, cambiarne lo stato e consultare i documenti caricati.
 */
export default function CrmDottorePratiche() {
  const qc = useQueryClient();
  const [statusFilter, setStatusFilter] = useState<PraticaStatus | "all">("all");
  const [selected, setSelected] = useState<PraticaWithProspect | null>(null);
  const updatePratica = useUpdatePratica();

  const { data: pratiche = [], isLoading, refetch } = useQuery({
    queryKey: ["crm", "dottore-pratiche", statusFilter],
    queryFn: async (): Promise<PraticaWithProspect[]> => {
      let q = supabase
        .from("dottore_pratiche" as any)
        .select(
          "*, dottore_prospects(business_name), dottore_preventivi(numero, vendor_compensation)"
        )
        .order("updated_at", { ascending: false });
      if (statusFilter !== "all") q = q.eq("status", statusFilter);
      const { data, error } = await q;
      if (error) throw error;
      const rows = (data ?? []).map((row: any) => ({
        ...(row as DottorePratica),
        prospect_name: row.dottore_prospects?.business_name ?? null,
        preventivo_numero: row.dottore_preventivi?.numero ?? null,
        vendor_compensation: row.dottore_preventivi?.vendor_compensation ?? null,
        vendor_name: null as string | null,
      }));
      // Lookup vendor names in batch (no guaranteed FK relation in PostgREST cache)
      const uids = Array.from(new Set(rows.map((r) => r.vendor_id).filter(Boolean)));
      if (uids.length) {
        const { data: vrows } = await supabase
          .from("dottore_vendors" as any)
          .select("user_id, display_name, email")
          .in("user_id", uids);
        const map = new Map<string, string>();
        for (const v of (vrows ?? []) as any[]) {
          map.set(v.user_id, v.display_name || v.email || "—");
        }
        for (const r of rows) {
          r.vendor_name = map.get(r.vendor_id) ?? null;
        }
      }
      return rows;
    },
  });

  const counts = useMemo(() => {
    const m: Record<string, number> = {};
    for (const p of pratiche) m[p.status] = (m[p.status] ?? 0) + 1;
    return m;
  }, [pratiche]);

  const handleStatusChange = async (
    pratica: PraticaWithProspect,
    nextStatus: PraticaStatus
  ) => {
    try {
      await updatePratica.mutateAsync({
        id: pratica.id,
        patch: { status: nextStatus },
      });
      toast.success("Stato aggiornato");
      qc.invalidateQueries({ queryKey: ["crm", "dottore-pratiche"] });
      setSelected({ ...pratica, status: nextStatus });
    } catch (e: any) {
      toast.error(e?.message ?? "Errore aggiornamento");
    }
  };

  return (
    <div className="space-y-5 p-4 md:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Briefcase className="w-6 h-6 text-primary" />
            Pratiche Dottore
          </h1>
          <p className="text-sm text-muted-foreground">
            Pratiche di noleggio aperte dai vendor di "Il Dottore delle Stampanti"
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Select
            value={statusFilter}
            onValueChange={(v) => setStatusFilter(v as any)}
          >
            <SelectTrigger className="w-60">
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
          <Button variant="outline" size="sm" onClick={() => refetch()}>
            <RefreshCw className="w-4 h-4" />
          </Button>
        </div>
      </div>

      <Card>
        <CardContent className="p-0 overflow-x-auto">
          {isLoading ? (
            <div className="py-12 flex justify-center">
              <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
            </div>
          ) : pratiche.length === 0 ? (
            <div className="py-16 text-center text-muted-foreground">
              <Briefcase className="w-10 h-10 mx-auto mb-3 opacity-30" />
              Nessuna pratica trovata.
            </div>
          ) : (
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-600">
                <tr>
                  <th className="px-3 py-2 text-left">Pratica</th>
                  <th className="px-3 py-2 text-left">Cliente</th>
                  <th className="px-3 py-2 text-left">Preventivo</th>
                  <th className="px-3 py-2 text-left">Vendor</th>
                  <th className="px-3 py-2 text-right">Provv.</th>
                  <th className="px-3 py-2 text-left">Stato</th>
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
                    <td className="px-3 py-2">{p.prospect_name ?? "—"}</td>
                    <td className="px-3 py-2 font-mono text-xs">
                      {p.preventivo_numero ?? "—"}
                    </td>
                    <td className="px-3 py-2 text-xs">{p.vendor_name ?? "—"}</td>
                    <td className="px-3 py-2 text-right text-xs font-semibold text-emerald-700">
                      {p.vendor_compensation != null
                        ? `€ ${Number(p.vendor_compensation).toFixed(2)}`
                        : "—"}
                    </td>
                    <td className="px-3 py-2">
                      <Badge className={STATUS_COLORS[p.status]}>
                        {PRATICA_STATUS_LABELS[p.status]}
                      </Badge>
                    </td>
                    <td className="px-3 py-2 text-muted-foreground text-xs">
                      {new Date(p.updated_at).toLocaleString("it-IT")}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>

      <PraticaCrmDialog
        pratica={selected}
        onClose={() => setSelected(null)}
        onStatusChange={handleStatusChange}
      />
    </div>
  );
}

function PraticaCrmDialog({
  pratica,
  onClose,
  onStatusChange,
}: {
  pratica: PraticaWithProspect | null;
  onClose: () => void;
  onStatusChange: (p: PraticaWithProspect, s: PraticaStatus) => void;
}) {
  const updatePratica = useUpdatePratica();
  const { data: attachments = [] } = useDottoreAttachments(pratica?.id);
  const [internalNotes, setInternalNotes] = useState("");

  useEffect(() => {
    setInternalNotes(pratica?.internal_notes ?? "");
  }, [pratica?.id]);

  if (!pratica) return null;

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

  const saveNotes = async () => {
    try {
      await updatePratica.mutateAsync({
        id: pratica.id,
        patch: { internal_notes: internalNotes || null },
      });
      toast.success("Note interne salvate");
    } catch (e: any) {
      toast.error(e?.message ?? "Errore");
    }
  };

  return (
    <Dialog open={!!pratica} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            Pratica {pratica.numero}
            <Badge className={STATUS_COLORS[pratica.status]}>
              {PRATICA_STATUS_LABELS[pratica.status]}
            </Badge>
          </DialogTitle>
          <DialogDescription>
            Cliente: <strong>{pratica.prospect_name ?? "—"}</strong> · Preventivo{" "}
            <span className="font-mono">{pratica.preventivo_numero ?? "—"}</span>
            <br />
            Vendor: <strong>{pratica.vendor_name ?? "—"}</strong>
            {pratica.vendor_compensation != null && (
              <>
                {" "}· Provvigione:{" "}
                <strong className="text-emerald-700">
                  € {Number(pratica.vendor_compensation).toFixed(2)}
                </strong>
              </>
            )}
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-4 md:grid-cols-2">
          <div>
            <label className="text-xs font-medium text-muted-foreground">
              Stato
            </label>
            <Select
              value={pratica.status}
              onValueChange={(v) => onStatusChange(pratica, v as PraticaStatus)}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {(Object.keys(PRATICA_STATUS_LABELS) as PraticaStatus[]).map(
                  (s) => (
                    <SelectItem key={s} value={s}>
                      {PRATICA_STATUS_LABELS[s]}
                    </SelectItem>
                  )
                )}
              </SelectContent>
            </Select>
          </div>
          <div>
            <label className="text-xs font-medium text-muted-foreground">
              Consegna prevista
            </label>
            <Input
              type="date"
              defaultValue={pratica.expected_delivery_date ?? ""}
              onBlur={(e) =>
                updatePratica.mutateAsync({
                  id: pratica.id,
                  patch: { expected_delivery_date: e.target.value || null },
                })
              }
            />
          </div>
          <div>
            <label className="text-xs font-medium text-muted-foreground">
              Installazione prevista
            </label>
            <Input
              type="date"
              defaultValue={pratica.expected_install_date ?? ""}
              onBlur={(e) =>
                updatePratica.mutateAsync({
                  id: pratica.id,
                  patch: { expected_install_date: e.target.value || null },
                })
              }
            />
          </div>
          <div>
            <label className="text-xs font-medium text-muted-foreground">
              Installazione effettiva
            </label>
            <Input
              type="date"
              defaultValue={pratica.actual_install_date ?? ""}
              onBlur={(e) =>
                updatePratica.mutateAsync({
                  id: pratica.id,
                  patch: { actual_install_date: e.target.value || null },
                })
              }
            />
          </div>

          {/* Firma cliente — sblocca la provvigione del vendor */}
          <div className="md:col-span-2 rounded-md border bg-emerald-50/40 border-emerald-200 p-3">
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <div className="flex items-center gap-2 text-sm font-medium text-emerald-900">
                <PenLine className="w-4 h-4" />
                Firma del cliente
                {pratica.customer_signed_at ? (
                  <span className="text-xs font-normal text-emerald-700">
                    · firmata il{" "}
                    {new Date(pratica.customer_signed_at).toLocaleDateString("it-IT")}
                    {pratica.customer_signature_name
                      ? ` da ${pratica.customer_signature_name}`
                      : ""}
                  </span>
                ) : (
                  <span className="text-xs font-normal text-amber-700">
                    · in attesa firma — provvigione vendor non maturata
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2">
                <Input
                  placeholder="Nome firmatario"
                  defaultValue={pratica.customer_signature_name ?? ""}
                  className="h-8 w-44"
                  onBlur={(e) =>
                    updatePratica.mutateAsync({
                      id: pratica.id,
                      patch: { customer_signature_name: e.target.value || null },
                    })
                  }
                />
                {pratica.customer_signed_at ? (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      updatePratica.mutateAsync({
                        id: pratica.id,
                        patch: { customer_signed_at: null },
                      })
                    }
                  >
                    Annulla firma
                  </Button>
                ) : (
                  <Button
                    size="sm"
                    onClick={() =>
                      updatePratica.mutateAsync({
                        id: pratica.id,
                        patch: { customer_signed_at: new Date().toISOString() },
                      })
                    }
                  >
                    Conferma firma
                  </Button>
                )}
              </div>
            </div>
          </div>
          <div className="md:col-span-2">
            <label className="text-xs font-medium text-muted-foreground">
              Note interne (responsabile vendite)
            </label>
            <Textarea
              value={internalNotes}
              onChange={(e) => setInternalNotes(e.target.value)}
              rows={3}
            />
            <Button
              size="sm"
              variant="outline"
              className="mt-2"
              onClick={saveNotes}
              disabled={updatePratica.isPending}
            >
              Salva note
            </Button>
          </div>

          <div className="md:col-span-2">
            <PraticaMessagesThread
              praticaId={pratica.id}
              role="backoffice"
              legacyVendorNote={pratica.vendor_notes}
              legacyBackofficeNote={pratica.backoffice_notes}
            />
          </div>
        </div>

        <div className="border-t pt-4">
          <h3 className="font-semibold flex items-center gap-1.5 mb-3">
            <FileText className="w-4 h-4" /> Documenti caricati ({attachments.length})
          </h3>
          {attachments.length === 0 ? (
            <p className="text-xs text-muted-foreground italic">
              Nessun documento caricato dal vendor.
            </p>
          ) : (
            <ul className="divide-y border rounded-md">
              {attachments.map((a) => (
                <li
                  key={a.id}
                  className="flex items-center justify-between px-3 py-2 text-sm"
                >
                  <div className="min-w-0">
                    <div className="font-medium truncate">{a.file_name}</div>
                    <div className="text-xs text-muted-foreground">
                      {a.doc_type} ·{" "}
                      {new Date(a.uploaded_at).toLocaleString("it-IT")}
                    </div>
                  </div>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => handleDownload(a.file_path, a.file_name)}
                  >
                    <Download className="w-4 h-4" />
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </div>

        {pratica.status_history && pratica.status_history.length > 0 && (
          <div className="border-t pt-4">
            <h3 className="font-semibold mb-2 text-sm">Cronologia stati</h3>
            <ul className="text-xs text-muted-foreground space-y-1 max-h-48 overflow-y-auto">
              {[...pratica.status_history].reverse().map((h: any, i) => (
                <li key={i}>
                  <span className="font-mono">
                    {new Date(h.at).toLocaleString("it-IT")}
                  </span>{" "}
                  · {PRATICA_STATUS_LABELS[h.from as PraticaStatus] ?? h.from} →{" "}
                  <strong>
                    {PRATICA_STATUS_LABELS[h.to as PraticaStatus] ?? h.to}
                  </strong>
                </li>
              ))}
            </ul>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}