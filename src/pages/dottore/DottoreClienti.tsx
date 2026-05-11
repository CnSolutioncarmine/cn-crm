import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { UsersRound, FilePlus2, FileText, Briefcase, Search, Pencil, Loader2 } from "lucide-react";
import { toast } from "sonner";
import {
  useDottoreProspects,
  useUpdateDottoreProspect,
  type DottoreProspect,
} from "@/hooks/dottore/useDottoreProspects";
import { useDottorePreventivi } from "@/hooks/dottore/useDottorePreventivi";
import { useDottorePratiche } from "@/hooks/dottore/useDottorePratiche";

/**
 * Pagina "I miei clienti" — elenco persistente dei prospect del vendor loggato.
 * RLS: vendor_id = get_dottore_vendor_id(auth.uid()).
 */
export default function DottoreClienti() {
  const navigate = useNavigate();
  const { data: prospects = [], isLoading } = useDottoreProspects();
  const { data: preventivi = [] } = useDottorePreventivi();
  const { data: pratiche = [] } = useDottorePratiche();
  const [search, setSearch] = useState("");
  const [editing, setEditing] = useState<DottoreProspect | null>(null);

  const counts = useMemo(() => {
    const m = new Map<string, { preventivi: number; pratiche: number }>();
    for (const p of preventivi) {
      if (!p.prospect_id) continue;
      const c = m.get(p.prospect_id) ?? { preventivi: 0, pratiche: 0 };
      c.preventivi += 1;
      m.set(p.prospect_id, c);
    }
    for (const pr of pratiche) {
      if (!pr.prospect_id) continue;
      const c = m.get(pr.prospect_id) ?? { preventivi: 0, pratiche: 0 };
      c.pratiche += 1;
      m.set(pr.prospect_id, c);
    }
    return m;
  }, [preventivi, pratiche]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return prospects;
    return prospects.filter((p) =>
      [p.ragione_sociale, p.partita_iva, p.email, p.referente, p.citta]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q))
    );
  }, [prospects, search]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <UsersRound className="w-6 h-6 text-primary" />I miei clienti
          </h1>
          <p className="text-sm text-muted-foreground">
            {prospects.length} clienti in portafoglio
          </p>
        </div>
        <Button onClick={() => navigate("/dottore/nuovo-preventivo")} size="sm">
          <FilePlus2 className="w-4 h-4 mr-1.5" /> Nuovo preventivo
        </Button>
      </div>

      <div className="relative max-w-md">
        <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
        <Input
          placeholder="Cerca cliente, P.IVA, email…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="pl-9"
        />
      </div>

      {isLoading && (
        <div className="text-sm text-muted-foreground">Caricamento…</div>
      )}

      {!isLoading && filtered.length === 0 && (
        <Card>
          <CardContent className="py-12 text-center text-sm text-muted-foreground">
            <UsersRound className="w-10 h-10 mx-auto mb-3 opacity-30" />
            {prospects.length === 0
              ? "Nessun cliente ancora. Apri un nuovo preventivo per crearne uno."
              : "Nessun risultato per la ricerca."}
          </CardContent>
        </Card>
      )}

      <div className="grid gap-2 sm:grid-cols-2">
        {filtered.map((p) => {
          const c = counts.get(p.id) ?? { preventivi: 0, pratiche: 0 };
          return (
            <Card
              key={p.id}
              className="hover:shadow-md transition-shadow cursor-pointer"
              onClick={() => setEditing(p)}
            >
              <CardContent className="py-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-semibold truncate">{p.ragione_sociale}</div>
                    <div className="text-xs text-muted-foreground space-x-2">
                      {p.partita_iva && <span>P.IVA {p.partita_iva}</span>}
                      {p.citta && <span>· {p.citta}</span>}
                    </div>
                    <div className="text-xs text-muted-foreground mt-0.5 space-x-2">
                      {p.referente && <span>{p.referente}</span>}
                      {p.email && <span>· {p.email}</span>}
                      {p.telefono && <span>· {p.telefono}</span>}
                    </div>
                  </div>
                  <div className="flex flex-col items-end gap-1 shrink-0">
                    {c.preventivi > 0 && (
                      <Badge variant="outline" className="text-xs">
                        <FileText className="w-3 h-3 mr-1" />
                        {c.preventivi} prev.
                      </Badge>
                    )}
                    {c.pratiche > 0 && (
                      <Badge variant="outline" className="text-xs">
                        <Briefcase className="w-3 h-3 mr-1" />
                        {c.pratiche} prat.
                      </Badge>
                    )}
                    <Pencil className="w-3.5 h-3.5 text-muted-foreground/60 mt-1" />
                  </div>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <ProspectEditDialog
        prospect={editing}
        onClose={() => setEditing(null)}
      />
    </div>
  );
}

interface EditDialogProps {
  prospect: DottoreProspect | null;
  onClose: () => void;
}

function ProspectEditDialog({ prospect, onClose }: EditDialogProps) {
  const update = useUpdateDottoreProspect();
  const [form, setForm] = useState<Partial<DottoreProspect>>({});

  // Sync form when prospect changes
  useMemo(() => {
    if (prospect) setForm(prospect);
  }, [prospect]);

  if (!prospect) return null;

  const set = (k: keyof DottoreProspect, v: string) =>
    setForm((f) => ({ ...f, [k]: v }));

  const handleSave = async () => {
    try {
      await update.mutateAsync({
        id: prospect.id,
        ragione_sociale: form.ragione_sociale ?? prospect.ragione_sociale,
        partita_iva: form.partita_iva ?? null,
        codice_fiscale: form.codice_fiscale ?? null,
        email: form.email ?? null,
        telefono: form.telefono ?? null,
        referente: form.referente ?? null,
        indirizzo: form.indirizzo ?? null,
        cap: form.cap ?? null,
        citta: form.citta ?? null,
        provincia: form.provincia ?? null,
        settore: form.settore ?? null,
        notes: form.notes ?? null,
      });
      toast.success("Cliente aggiornato");
      onClose();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Errore aggiornamento");
    }
  };

  return (
    <Dialog open={!!prospect} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Modifica cliente</DialogTitle>
        </DialogHeader>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <Label>Ragione sociale *</Label>
            <Input
              value={form.ragione_sociale ?? ""}
              onChange={(e) => set("ragione_sociale", e.target.value)}
            />
          </div>
          <div>
            <Label>P.IVA</Label>
            <Input
              value={form.partita_iva ?? ""}
              onChange={(e) => set("partita_iva", e.target.value)}
            />
          </div>
          <div>
            <Label>Codice fiscale</Label>
            <Input
              value={form.codice_fiscale ?? ""}
              onChange={(e) => set("codice_fiscale", e.target.value)}
            />
          </div>
          <div>
            <Label>Referente</Label>
            <Input
              value={form.referente ?? ""}
              onChange={(e) => set("referente", e.target.value)}
            />
          </div>
          <div>
            <Label>Settore</Label>
            <Input
              value={form.settore ?? ""}
              onChange={(e) => set("settore", e.target.value)}
            />
          </div>
          <div>
            <Label>Email</Label>
            <Input
              type="email"
              value={form.email ?? ""}
              onChange={(e) => set("email", e.target.value)}
            />
          </div>
          <div>
            <Label>Telefono</Label>
            <Input
              value={form.telefono ?? ""}
              onChange={(e) => set("telefono", e.target.value)}
            />
          </div>
          <div className="sm:col-span-2">
            <Label>Indirizzo</Label>
            <Input
              value={form.indirizzo ?? ""}
              onChange={(e) => set("indirizzo", e.target.value)}
            />
          </div>
          <div>
            <Label>CAP</Label>
            <Input
              value={form.cap ?? ""}
              onChange={(e) => set("cap", e.target.value)}
            />
          </div>
          <div>
            <Label>Città</Label>
            <Input
              value={form.citta ?? ""}
              onChange={(e) => set("citta", e.target.value)}
            />
          </div>
          <div>
            <Label>Provincia</Label>
            <Input
              value={form.provincia ?? ""}
              maxLength={2}
              onChange={(e) => set("provincia", e.target.value.toUpperCase())}
            />
          </div>
          <div className="sm:col-span-2">
            <Label>Note</Label>
            <Textarea
              rows={3}
              value={form.notes ?? ""}
              onChange={(e) => set("notes", e.target.value)}
            />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={update.isPending}>
            Annulla
          </Button>
          <Button onClick={handleSave} disabled={update.isPending}>
            {update.isPending && <Loader2 className="w-4 h-4 mr-1.5 animate-spin" />}
            Salva
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}