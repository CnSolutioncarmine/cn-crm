import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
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
import { Users, Plus, Loader2, TrendingUp, Euro, Target, BadgeCheck, Search, Check } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useQueryClient } from "@tanstack/react-query";
import {
  useDottoreVendors,
  useUpdateDottoreVendor,
  useDottoreVendorCommissions,
  type DottoreVendor,
} from "@/hooks/dottore/useDottoreVendors";

export default function DottoreAdminVendors() {
  const { data: vendors = [], isLoading } = useDottoreVendors();
  const { data: commissions = [] } = useDottoreVendorCommissions();
  const updateVendor = useUpdateDottoreVendor();
  const [showCreate, setShowCreate] = useState(false);
  const [editing, setEditing] = useState<DottoreVendor | null>(null);

  const totalProvAcc = commissions.reduce((s, c) => s + c.provvigioni_accettate, 0);
  const totalProvPratica = commissions.reduce((s, c) => s + c.provvigioni_in_pratica, 0);
  const totalAccettati = commissions.reduce((s, c) => s + c.preventivi_accettati, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Users className="w-6 h-6 text-primary" />
            Vendor &amp; Provvigioni
          </h1>
          <p className="text-sm text-muted-foreground">
            {vendors.length} venditori · {vendors.filter((v) => v.active).length} attivi
          </p>
        </div>
        <Button onClick={() => setShowCreate(true)}>
          <Plus className="w-4 h-4 mr-1.5" /> Nuovo vendor
        </Button>
      </div>

      {/* KPI */}
      <div className="grid gap-3 md:grid-cols-3">
        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center">
              <Euro className="w-5 h-5" />
            </div>
            <div>
              <div className="text-xs text-muted-foreground">Provvigioni accettate</div>
              <div className="text-xl font-bold">€ {totalProvAcc.toFixed(2)}</div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-indigo-100 text-indigo-700 flex items-center justify-center">
              <BadgeCheck className="w-5 h-5" />
            </div>
            <div>
              <div className="text-xs text-muted-foreground">Provvigioni in pratica</div>
              <div className="text-xl font-bold">€ {totalProvPratica.toFixed(2)}</div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-amber-100 text-amber-700 flex items-center justify-center">
              <Target className="w-5 h-5" />
            </div>
            <div>
              <div className="text-xs text-muted-foreground">Preventivi accettati</div>
              <div className="text-xl font-bold">{totalAccettati}</div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Classifica */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-1.5">
            <TrendingUp className="w-4 h-4 text-primary" />
            Classifica vendor
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0 overflow-x-auto">
          {isLoading ? (
            <div className="py-12 flex justify-center">
              <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
            </div>
          ) : (
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-600">
                <tr>
                  <th className="px-3 py-2 text-left">Vendor</th>
                  <th className="px-3 py-2 text-left">Zona</th>
                  <th className="px-3 py-2 text-center">Inviati</th>
                  <th className="px-3 py-2 text-center">Accettati</th>
                  <th className="px-3 py-2 text-center">Hit rate</th>
                  <th className="px-3 py-2 text-right">Provv. tot.</th>
                  <th className="px-3 py-2 text-center">Stato</th>
                  <th className="px-3 py-2 text-center w-24">Azioni</th>
                </tr>
              </thead>
              <tbody>
                {vendors.map((v) => {
                  const stats = commissions.find((c) => c.vendor_id === v.id);
                  return (
                    <tr key={v.id} className="border-t hover:bg-slate-50">
                      <td className="px-3 py-2">
                        <div className="font-medium">{v.display_name}</div>
                        <div className="text-xs text-muted-foreground">{v.email}</div>
                      </td>
                      <td className="px-3 py-2">{v.zone ?? "—"}</td>
                      <td className="px-3 py-2 text-center">{stats?.preventivi_inviati ?? 0}</td>
                      <td className="px-3 py-2 text-center font-medium text-emerald-700">
                        {stats?.preventivi_accettati ?? 0}
                      </td>
                      <td className="px-3 py-2 text-center">
                        {stats && stats.preventivi_inviati > 0
                          ? `${stats.hit_rate.toFixed(0)}%`
                          : "—"}
                      </td>
                      <td className="px-3 py-2 text-right font-semibold text-emerald-700">
                        € {(stats?.provvigioni_totali ?? 0).toFixed(2)}
                      </td>
                      <td className="px-3 py-2 text-center">
                        {v.active ? (
                          <Badge variant="outline" className="border-emerald-300 text-emerald-700">
                            Attivo
                          </Badge>
                        ) : (
                          <Badge variant="outline" className="border-slate-300 text-slate-500">
                            Disattivo
                          </Badge>
                        )}
                      </td>
                      <td className="px-3 py-2 text-center">
                        <Button size="sm" variant="ghost" onClick={() => setEditing(v)}>
                          Modifica
                        </Button>
                      </td>
                    </tr>
                  );
                })}
                {vendors.length === 0 && (
                  <tr>
                    <td colSpan={8} className="text-center py-8 text-muted-foreground">
                      Nessun vendor registrato.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>

      <CreateVendorDialog
        open={showCreate}
        onOpenChange={setShowCreate}
      />

      <EditVendorDialog
        vendor={editing}
        onClose={() => setEditing(null)}
        onSubmit={async (id, patch) => {
          try {
            await updateVendor.mutateAsync({ id, patch });
            toast.success("Vendor aggiornato");
            setEditing(null);
          } catch (e: any) {
            toast.error(e?.message ?? "Errore");
          }
        }}
        isPending={updateVendor.isPending}
      />
    </div>
  );
}

/* ------------- Dialog creazione vendor ------------- */
function CreateVendorDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
}) {
  const qc = useQueryClient();
  const [mode, setMode] = useState<"existing" | "new">("existing");
  const [submitting, setSubmitting] = useState(false);
  const [createdPassword, setCreatedPassword] = useState<string | null>(null);
  const [draft, setDraft] = useState({
    user_id: "",
    display_name: "",
    email: "",
    phone: "",
    zone: "",
    partner_di: "",
    default_listino: "DLL" as "DLL" | "GRENKE",
    extra_commission_pct: "0",
    notes: "",
  });
  const [search, setSearch] = useState("");
  const [results, setResults] = useState<Array<{ user_id: string; email: string; display_name: string }>>([]);
  const [searching, setSearching] = useState(false);
  const [showResults, setShowResults] = useState(false);

  // Debounced search via RPC
  useEffect(() => {
    if (!open || mode !== "existing") return;
    if (search.trim().length < 2) {
      setResults([]);
      return;
    }
    const t = setTimeout(async () => {
      setSearching(true);
      const { data, error } = await supabase.rpc("dottore_search_users" as any, {
        _search: search.trim(),
      });
      setSearching(false);
      if (error) {
        toast.error(error.message);
        return;
      }
      setResults((data ?? []) as any);
      setShowResults(true);
    }, 300);
    return () => clearTimeout(t);
  }, [search, open, mode]);

  // Reset alla chiusura
  useEffect(() => {
    if (!open) {
      setDraft({
        user_id: "",
        display_name: "",
        email: "",
        phone: "",
        zone: "",
        partner_di: "",
        default_listino: "DLL",
        extra_commission_pct: "0",
        notes: "",
      });
      setSearch("");
      setResults([]);
      setShowResults(false);
      setMode("existing");
      setCreatedPassword(null);
      setSubmitting(false);
    }
  }, [open]);

  const pickUser = (u: { user_id: string; email: string; display_name: string }) => {
    setDraft((d) => ({
      ...d,
      user_id: u.user_id,
      email: u.email,
      display_name: u.display_name || u.email,
    }));
    setSearch(u.display_name || u.email);
    setShowResults(false);
  };

  const handleSubmit = async () => {
    if (mode === "existing") {
      const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
      if (!draft.user_id || !uuidRe.test(draft.user_id)) {
        toast.error("Seleziona un utente esistente dalla ricerca");
        return;
      }
    }
    if (!draft.display_name?.trim() || !draft.email?.trim()) {
      toast.error("Nome ed email sono obbligatori");
      return;
    }
    if (mode === "new" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(draft.email)) {
      toast.error("Email non valida");
      return;
    }

    setSubmitting(true);
    try {
      const { data, error } = await supabase.functions.invoke("dottore-create-vendor", {
        body: {
          mode,
          user_id: mode === "existing" ? draft.user_id : undefined,
          display_name: draft.display_name.trim(),
          email: draft.email.trim(),
          phone: draft.phone || null,
          zone: draft.zone || null,
          partner_di: draft.partner_di || null,
          default_listino: draft.default_listino,
          extra_commission_pct: Number(draft.extra_commission_pct) || 0,
          notes: draft.notes || null,
        },
      });
      if (error) {
        // supabase-js wraps non-2xx responses in a generic error.
        // Try to extract the real server message from the response body.
        let serverMsg: string | null = null;
        try {
          const ctx = (error as any)?.context;
          if (ctx && typeof ctx.json === "function") {
            const body = await ctx.json();
            serverMsg = body?.error ?? null;
          } else if (ctx && typeof ctx.text === "function") {
            const txt = await ctx.text();
            try {
              serverMsg = JSON.parse(txt)?.error ?? txt;
            } catch {
              serverMsg = txt;
            }
          }
        } catch {
          // ignore
        }
        throw new Error(serverMsg || error.message || "Errore edge function");
      }
      if ((data as any)?.error) throw new Error((data as any).error);

      qc.invalidateQueries({ queryKey: ["dottore", "vendors"] });
      qc.invalidateQueries({ queryKey: ["dottore", "vendor-commissions"] });

      const tempPwd = (data as any)?.temp_password as string | null;
      if (tempPwd) {
        setCreatedPassword(tempPwd);
        toast.success("Vendor creato. Annota la password temporanea.");
      } else {
        toast.success("Vendor creato");
        onOpenChange(false);
      }
    } catch (e: any) {
      toast.error(e?.message ?? "Errore");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>Nuovo vendor</DialogTitle>
          <DialogDescription>
            Crea un nuovo vendor del Dottore. Puoi cercare un utente già registrato oppure crearne uno nuovo: gli verrà assegnato automaticamente il ruolo <code className="text-xs">vendor_esterno</code>.
          </DialogDescription>
        </DialogHeader>

        {createdPassword ? (
          <div className="space-y-3">
            <div className="rounded-md border border-emerald-300 bg-emerald-50 p-3 text-sm">
              <p className="font-medium text-emerald-900 mb-1">Vendor creato con successo</p>
              <p className="text-emerald-800">
                Comunica al vendor le credenziali di accesso. Questa password non sarà più mostrata.
              </p>
              <div className="mt-2 grid grid-cols-1 gap-1 text-xs">
                <div><span className="text-muted-foreground">Email:</span> <code className="font-mono">{draft.email}</code></div>
                <div className="flex items-center gap-2">
                  <span className="text-muted-foreground">Password:</span>
                  <code className="font-mono px-1.5 py-0.5 rounded bg-white border">{createdPassword}</code>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      navigator.clipboard.writeText(createdPassword);
                      toast.success("Copiata");
                    }}
                  >
                    Copia
                  </Button>
                </div>
              </div>
            </div>
            <div className="flex justify-end">
              <Button onClick={() => onOpenChange(false)}>Chiudi</Button>
            </div>
          </div>
        ) : (
        <>
        {/* Tab switcher */}
        <div className="grid grid-cols-2 rounded-lg bg-muted p-1 text-sm">
          <button
            type="button"
            onClick={() => {
              setMode("existing");
              setDraft((d) => ({ ...d, user_id: "", email: "", display_name: "" }));
              setSearch("");
            }}
            className={`py-1.5 rounded-md transition ${mode === "existing" ? "bg-background shadow-sm font-medium" : "text-muted-foreground"}`}
          >
            Utente esistente
          </button>
          <button
            type="button"
            onClick={() => {
              setMode("new");
              setDraft((d) => ({ ...d, user_id: "", email: "", display_name: "" }));
              setSearch("");
              setShowResults(false);
            }}
            className={`py-1.5 rounded-md transition ${mode === "new" ? "bg-background shadow-sm font-medium" : "text-muted-foreground"}`}
          >
            Crea nuovo utente
          </button>
        </div>

        <div className="grid gap-3">
          {mode === "existing" ? (
          <div className="relative">
            <Label>Cerca utente *</Label>
            <div className="relative">
              <Search className="w-4 h-4 absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <Input
                className="pl-8"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setDraft((d) => ({ ...d, user_id: "" }));
                }}
                onFocus={() => results.length > 0 && setShowResults(true)}
                placeholder="email o nome (min. 2 caratteri)"
              />
              {searching && (
                <Loader2 className="w-4 h-4 absolute right-2.5 top-1/2 -translate-y-1/2 animate-spin text-muted-foreground" />
              )}
            </div>
            {showResults && results.length > 0 && (
              <div className="absolute z-50 left-0 right-0 mt-1 max-h-56 overflow-y-auto rounded-md border bg-popover shadow-lg">
                {results.map((u) => (
                  <button
                    key={u.user_id}
                    type="button"
                    onClick={() => pickUser(u)}
                    className="w-full text-left px-3 py-2 hover:bg-accent flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-medium truncate">{u.display_name}</div>
                      <div className="text-xs text-muted-foreground truncate">{u.email}</div>
                    </div>
                    {draft.user_id === u.user_id && <Check className="w-4 h-4 text-primary shrink-0" />}
                  </button>
                ))}
              </div>
            )}
            {showResults && !searching && results.length === 0 && search.trim().length >= 2 && (
              <div className="absolute z-50 left-0 right-0 mt-1 rounded-md border bg-popover shadow-lg px-3 py-2 text-sm text-muted-foreground">
                Nessun utente trovato. Passa a "Crea nuovo utente" per registrarlo.
              </div>
            )}
            {draft.user_id && (
              <p className="text-xs text-emerald-700 mt-1">
                ✓ Utente selezionato: <code className="text-[10px]">{draft.user_id.slice(0, 8)}…</code>
              </p>
            )}
          </div>
          ) : (
          <div className="rounded-md border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900">
            Verrà creato un nuovo utente con email confermata e una password temporanea generata automaticamente. Dovrai comunicarla al vendor (la password sarà mostrata una sola volta).
          </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Nome visualizzato *</Label>
              <Input
                value={draft.display_name}
                onChange={(e) => setDraft({ ...draft, display_name: e.target.value })}
                placeholder="Es. Mario Rossi"
              />
            </div>
            <div>
              <Label>Email *</Label>
              <Input
                type="email"
                value={draft.email}
                onChange={(e) => setDraft({ ...draft, email: e.target.value })}
                placeholder="vendor@esempio.it"
              />
            </div>
            <div>
              <Label>Telefono</Label>
              <Input
                value={draft.phone}
                onChange={(e) => setDraft({ ...draft, phone: e.target.value })}
              />
            </div>
            <div>
              <Label>Zona</Label>
              <Input
                value={draft.zone}
                onChange={(e) => setDraft({ ...draft, zone: e.target.value })}
                placeholder="Lombardia, Centro, …"
              />
            </div>
            <div>
              <Label>Partner di</Label>
              <Input
                value={draft.partner_di}
                onChange={(e) => setDraft({ ...draft, partner_di: e.target.value })}
              />
            </div>
            <div>
              <Label>Listino preferito</Label>
              <Select
                value={draft.default_listino}
                onValueChange={(v) => setDraft({ ...draft, default_listino: v as any })}
              >
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="DLL">DLL</SelectItem>
                  <SelectItem value="GRENKE">GRENKE</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="col-span-2">
              <Label>Extra provvigione %</Label>
              <Input
                type="number"
                step="0.5"
                value={draft.extra_commission_pct}
                onChange={(e) => setDraft({ ...draft, extra_commission_pct: e.target.value })}
              />
            </div>
          </div>
          <div>
            <Label>Note</Label>
            <Textarea
              rows={2}
              value={draft.notes}
              onChange={(e) => setDraft({ ...draft, notes: e.target.value })}
            />
          </div>
        </div>
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={() => onOpenChange(false)}>Annulla</Button>
          <Button onClick={handleSubmit} disabled={submitting}>
            {submitting ? "Creazione…" : mode === "new" ? "Crea utente + vendor" : "Crea vendor"}
          </Button>
        </div>
        </>
        )}
      </DialogContent>
    </Dialog>
  );
}

/* ------------- Dialog modifica vendor ------------- */
function EditVendorDialog({
  vendor,
  onClose,
  onSubmit,
  isPending,
}: {
  vendor: DottoreVendor | null;
  onClose: () => void;
  onSubmit: (id: string, patch: Partial<DottoreVendor>) => Promise<void>;
  isPending: boolean;
}) {
  const [draft, setDraft] = useState<DottoreVendor | null>(null);

  useEffect(() => {
    if (vendor) setDraft(vendor);
    else setDraft(null);
  }, [vendor]);

  if (!vendor || !draft) return null;

  return (
    <Dialog open={!!vendor} onOpenChange={(o) => !o && (onClose(), setDraft(null))}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>Modifica {vendor.display_name}</DialogTitle>
        </DialogHeader>
        <div className="grid gap-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Nome</Label>
              <Input
                value={draft.display_name}
                onChange={(e) => setDraft({ ...draft, display_name: e.target.value })}
              />
            </div>
            <div>
              <Label>Email</Label>
              <Input
                value={draft.email}
                onChange={(e) => setDraft({ ...draft, email: e.target.value })}
              />
            </div>
            <div>
              <Label>Telefono</Label>
              <Input
                value={draft.phone ?? ""}
                onChange={(e) => setDraft({ ...draft, phone: e.target.value })}
              />
            </div>
            <div>
              <Label>Zona</Label>
              <Input
                value={draft.zone ?? ""}
                onChange={(e) => setDraft({ ...draft, zone: e.target.value })}
              />
            </div>
            <div>
              <Label>Listino</Label>
              <Select
                value={draft.default_listino}
                onValueChange={(v) => setDraft({ ...draft, default_listino: v as any })}
              >
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="DLL">DLL</SelectItem>
                  <SelectItem value="GRENKE">GRENKE</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Extra provv. %</Label>
              <Input
                type="number"
                step="0.5"
                value={draft.extra_commission_pct}
                onChange={(e) =>
                  setDraft({ ...draft, extra_commission_pct: Number(e.target.value) || 0 })
                }
              />
            </div>
          </div>
          <div className="flex items-center gap-2 pt-1">
            <Switch
              checked={draft.active}
              onCheckedChange={(v) => setDraft({ ...draft, active: v })}
            />
            <Label>Attivo</Label>
          </div>
          <div>
            <Label>Note</Label>
            <Textarea
              rows={2}
              value={draft.notes ?? ""}
              onChange={(e) => setDraft({ ...draft, notes: e.target.value })}
            />
          </div>
        </div>
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={() => { onClose(); setDraft(null); }}>Annulla</Button>
          <Button
            onClick={() => {
              onSubmit(draft.id, {
                display_name: draft.display_name,
                email: draft.email,
                phone: draft.phone,
                zone: draft.zone,
                default_listino: draft.default_listino,
                extra_commission_pct: draft.extra_commission_pct,
                active: draft.active,
                notes: draft.notes,
              });
              setDraft(null);
            }}
            disabled={isPending}
          >
            {isPending ? "Salvataggio…" : "Salva"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}